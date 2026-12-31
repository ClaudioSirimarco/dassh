// O monitor entrega apenas a telemetria autorizada. Nenhum dado de publicação ou cliente.
const doEstudio=()=> (proj==='todos'||proj==='estudio')&&!!mon?.itens.some(x=>x.projeto==='Estúdio');
function dadosInfra(c){
 const foto=mon?.estudio;
 if(!doEstudio()||!foto?.infra||!foto.em||idadeMin(foto.em)>10){
  bloco(c,'Estúdio · telemetria indisponível').append(n('p','Última coleta '+ha(foto?.em)+'. Confira a comunicação entre os bancos em Back-office.','txt'));
  return null;
 }
 return foto.infra;
}
function resumoInfra(c){
 if(!doEstudio())return;
 const i=dadosInfra(c);if(!i)return;
 const b=bloco(c,'Estúdio · infraestrutura',button('Ver máquinas',()=>irPara('maquinas','estudio')));
 const fixas=i.etapas.reduce((v,x)=>v+x.total-x.moveis,0),grupos=i.grupos;
 pares(b,[['Agentes com sinal recente',i.maquinas.filter(x=>x.recente&&!x.pausado).length+' de '+i.maquinas.length],
  ['Grupos com capacidade de reserva',grupos.filter(x=>x.folga_ok).length+' de '+grupos.length],
  ['Rotinas fixas',fixas],['Supervisão',button(i.problemas.length+' com alerta',()=>irPara('esteiras','estudio'))]]);
}
function vMaquinas(c){
 const i=dadosInfra(c);
 if(i){
  const total=k=>i.grupos.reduce((n,x)=>n+Number(x[k]),0);
  medidas(c,[['Agentes elegíveis',total('vivos'),'Mínimo somado de '+total('replicas_min'),i.grupos.some(x=>!x.folga_ok)?'atencao':''],['Carteiras ativas',total('carteiras'),'Unidades de trabalho móveis'],['Sem executor',total('orfas'),'Atribuição ausente ou vencida',total('orfas')?'falha':''],['Comandos na fila',i.comandos.fila,'Última confirmação '+ha(i.comandos.ultimo)]]);
  const b=bloco(c,'Capacidade e contingência',ha(mon.estudio.em));
  tabela(b,[['Grupo','larga'],['Disponíveis / mínimo','curta'],['Limite por agente','num sec'],['Reserva','curta']],i.grupos.map(x=>({cel:[x.nome+' · '+x.regiao,x.vivos+' / '+x.replicas_min,x.max_carteiras_por_agente,estado(x.folga_ok?'ok':'atencao',x.folga_ok?'Suficiente':'Insuficiente')]})));
  if(i.grupos.some(x=>!x.folga_ok))b.append(n('p','A queda de uma máquina pode interromper o serviço. Confira a capacidade do destino antes de iniciar manutenção.','txt'));
  for(const x of i.maquinas){
   const rec=x.recente&&!x.pausado;
   pares(bloco(c,x.nome,estado(x.pausado?'atencao':rec?'ok':'falha',x.pausado?'Pausado':rec?'Sinal recente':'Sem sinal recente')),[
    ['Ambiente',({pc_proprio:'Computador próprio',vps:'VPS',dedicado:'Servidor dedicado'})[x.tipo]||'Sem servidor associado'],['Grupo',x.grupo],['Último sinal',dt(x.visto_em)],['Versão do agente',x.versao],['Modo informado',x.modo],
    ['Serviço do Estúdio',rec?(x.servico||'Sem informação'):'Sem leitura atual'],['RAM livre',rec&&x.ram!=null?num(x.ram)+' MiB':'—'],['Disco livre',rec&&x.disco!=null?num(x.disco)+' GB':'—'],['Reinício pendente',!rec||x.reinicio==null?'Sem leitura':x.reinicio?'Sim':'Não'],['Rotinas fixas',x.fixas],['Carteiras com atribuição válida',x.alocadas]]);
  }
  if(['proprietario','administrador'].includes(session.papel)){
   const a=n('a','Administrar capacidade','botao');a.href='/gestao/backoffice/controle.html';a.target='_blank';a.rel='noopener';
   const v=n('a','Atualizações dos agentes','botao');v.href='/gestao/backoffice/controle.html?versoes=1';v.target='_blank';v.rel='noopener';
   bloco(c,'Versões e pacotes',v).append(n('p','Consulte o histórico, agende a instalação ou libere um pacote assinado para a próxima janela livre.','txt'));
   const cr=n('a','Catálogo de mídia','botao');cr.href='/gestao/backoffice/controle.html?criacao=1';cr.target='_blank';cr.rel='noopener';
   bloco(c,'Catálogo de mídia',cr).append(n('p','Busque, crie, teste e aprove as vozes, os estilos de vídeo e os pacotes que os assinantes escolhem no Estúdio.','txt'));
   bloco(c,'Manutenção',a).append(n('p','Pausas, retomadas e movimentação de carteiras exigem autorização do Estúdio e segundo fator.','txt'));
  }
 }
 tabelaItens(c,'maquinas');
}
function vEsteiras(c){
 const i=dadosInfra(c);
 if(i){
  situacaoMeta(c,i);
  const total=k=>i.etapas.reduce((n,x)=>n+x[k],0);
  medidas(c,[['Rotinas ativas',total('total'),'Inclui pausas temporárias'],['Fixas',total('total')-total('moveis'),'Dependem do agente de origem'],['Com carteira',total('moveis'),'Elegíveis para redistribuição'],['Em pausa',total('pausas'),'Pausas registradas']]);
  tabela(bloco(c,'Etapas com alerta',ha(mon.estudio.em)),[['Etapa','larga'],['Situação','curta'],['Máquina','larga sec'],['Último sucesso','curta']],i.problemas.map(x=>({cel:[x.etapa,estado('atencao',x.estado||'Sem leitura'),x.maquina||'Sem vínculo',ha(x.ultimo)]})),'Nenhuma anomalia de supervisão registrada.');
  const b=bloco(c,'Processamento pelos agentes','Sinal da supervisão');
  tabela(b,[['Função','larga'],['Rotinas','num'],['Pausas','num sec'],['Alertas','num'],['Último sucesso','curta sec'],['Próxima execução','larga sec']],i.etapas.map(x=>({cel:[estado(x.alertas?'atencao':x.pausas===x.total?'neutro':'ok',x.etapa),x.total,x.pausas,x.alertas,ha(x.ultimo),x.proxima?dt(x.proxima):'Sem horário']})));
  b.append(n('p','Cada linha reúne rotinas da mesma função. O último sucesso é o mais recente do grupo. A confirmação de uma postagem ou de acesso à Meta exige evidência da própria API.','txt'));
  tabela(bloco(c,'Agendamentos na nuvem','Últimas 26 horas'),[['Rotina','larga'],['Agenda UTC','curta sec'],['Último sucesso','curta'],['Falhas','num']],i.jobs.map(x=>({cel:[estado(!x.active||x.falhas||!x.sucesso?'atencao':'ok',x.jobname.replace(/^dassh-/,'')),x.active?x.schedule:'Desativada',ha(x.sucesso),x.falhas]})));
 }
 tabelaItens(c,'esteiras');
}
function integridadeApps(c){
 if(!doEstudio())return;
 const m=mon?.estudio?.infra?.meta;
 if(!m||idadeMin(m.consulta)>1.5){
  bloco(c,'APIs do Estúdio',estado('atencao','Sem sinal recente')).append(n('p','O monitor não recebeu uma leitura atual.','txt'));return;
 }
 const motivos={autorizacao:'Autorização expirada ou revogada',desativado:'Aplicativo ou API desativada',cota:'Limite de uso',permissao:'Permissão insuficiente',rede:'Conexão temporariamente indisponível',identidade:'Canal diferente do autorizado',nao_configurado:'Sem conexão configurada',inconclusivo:'Resposta inconclusiva',vencida:'Leitura vencida',sem_acesso:'Acesso recusado',limite:'Limite da API',sem_cota:'Sem cota de publicação',configuracao:'Configuração inválida'};
 const ig=bloco(c,'Meta · Instagram Graph API',estado(m.acesso?'ok':'atencao',m.acesso?'Acesso ativo':'Verificar acesso'));
 pares(ig,[['Autorizações confirmadas',m.lidas==null?'Sem teste':m.lidas+' de '+m.contas],['Teste da API',dt(m.teste_em)],['Bloqueios de envio',m.valido&&idadeMin(m.medido)<=30?num(m.bloqueadas):'Sem leitura recente'],['Último comprovante em 48 h',m.instagram_ultimo_ok?dt(m.instagram_ultimo_ok):'Nenhum']]);
 const info=m.apps?.instagram;
 if(idadeMin(info?.quando)<20)for(const [k,q] of Object.entries(info?.totais||{}))if(k!=='leitura_ok'&&q)ig.append(n('p',(motivos[k]||'Inconclusivo')+' · '+q,'txt'));
 ig.append(link('Gerenciar aplicativos da Meta','https://developers.facebook.com/apps/'));
 for(const [k,nome,api] of [['data','YouTube Data API','youtube.googleapis.com'],['analytics','YouTube Analytics API','youtubeanalytics.googleapis.com']]){
  const x=idadeMin(m.medido)<=30?m.apps?.[k]:null;
  const sem=x?.causas?.nao_configurado||0, parcial=x?.ok>0&&x.ok+sem===x.total;
  const rotulo=({ok:'Ativo',falha:'Falha',parcial:parcial?'Ativo com pendências':'Acesso parcial',atencao:'Verificar conexão'})[x?.estado]||'Sem leitura recente';
  const box=bloco(c,'Google Cloud · '+nome,estado(x?.estado==='ok'?'ok':x?.estado==='falha'?'falha':'atencao',rotulo));
  if(x){
   pares(box,[['Leituras válidas',x.ok+' de '+x.total],['Última verificação',dt(x.ultimo)],['Sem configuração',num(sem)]]);
   if(x.resolvido_em)box.append(n('p','Resolvido em '+dt(x.resolvido_em),'txt'));
   for(const erro of x.falhas||[])box.append(n('p',erro.canal+' · '+(motivos[erro.motivo]||'Resposta inconclusiva'),'txt'));
  }
  box.append(link('Abrir API no Google Cloud','https://console.cloud.google.com/apis/api/'+api+'/overview'));
 }
}
function situacaoMeta(c,i){
 const m=i.meta;if(!m)return;
 const vivo=idadeMin(m.consulta)<=1.5,recente=vivo&&m.valido&&idadeMin(m.medido)<=30;
 const publicou=vivo&&m.instagram_canais_ok>0&&idadeMin(m.instagram_ultimo_ok)<=2880;
 const b=bloco(c,'Instagram · acesso e publicações',estado(!recente?'atencao':m.bloqueadas?'falha':m.acesso?'ok':'atencao',!recente?'Relatório vencido':m.bloqueadas?'Bloqueio em canais afetados':publicou?'Publicações confirmadas':m.acesso?'Acesso confirmado':'Acesso a verificar'));
 const teste=m.teste;
 const f=m.fluxo;
 if(f){
  const status={desatualizado:'Relatório vencido',lacuna:'Intervalo excessivo entre relatórios',formando:'Formando histórico de 1 h',estavel:'Total retido sem mudança há pelo menos 1 h',aumentou:'Retenção em alta',diminuiu:'Retenção em queda',oscilou:'Sem redução líquida',sem_retencao:'Sem retenção informada'};
  const atual=recente&&Date.parse(f.fim)===Date.parse(m.medido)&&f.estado!=='desatualizado';
  pares(b,[['Evolução da retenção',atual?status[f.estado]||'Indisponível':'Sem histórico atual'],['Relatórios distintos',num(f.amostras)],['Início da comparação',dt(f.inicio)],['Variação de peças retidas',atual&&f.saldo!=null&&f.estado!=='lacuna'?(f.saldo>0?'+':'')+num(f.saldo):'Sem comparação']]);
  b.append(n('p','A variação compara relatórios locais. Só o comprovante da rede confirma uma postagem.','txt'));
 }
 pares(b,[['Consulta do Back-office · 30 s',dt(m.consulta)],['Relatório local de envios',dt(m.medido)],['Retidas por bloqueio',recente?num(m.bloqueadas):'Sem leitura atual'],['Problemas de mídia',recente?num(m.midia):'Sem leitura atual'],['Agentes com verificação ativa',vivo?num(m.presentes)+' de '+num(m.esperados):'Sinal vencido'],['Último teste da API',dt(m.teste_em)],['Contas com leitura confirmada',m.contas==null||!vivo?'Sem teste':num(m.lidas)+' de '+num(m.contas)],['Pedido de leitura',teste?teste.estado+' · '+ha(teste.criado_em):'Nenhum pedido'],['Acesso às contas',vivo&&m.acesso?'Leitura confirmada pelo agente':'Sem confirmação recente'],['Última publicação confirmada',publicou?dt(m.instagram_ultimo_ok):'Sem comprovante recente'],['Canais que publicaram em 48 h',vivo?num(m.instagram_canais_ok):'Sem leitura']]);
 b.append(n('p',vivo&&m.presentes?'O teste consulta a autorização sem publicar. A fila precisa respeitar as pausas, os horários e os comprovantes de cada envio.':'O agente ainda não informou suporte ao teste remoto. Confira o serviço local e aguarde a próxima leitura. A ausência de alerta não comprova que houve postagem.','txt'));
 if(['proprietario','administrador'].includes(session.papel)){
  const a=n('a','Revalidar acesso à Meta','botao');a.href='/gestao/backoffice/controle.html?meta=1';a.target='_blank';a.rel='noopener';
  const p=n('p',null,'txt');if(m.presentes&&vivo)p.append(a);else{const d=button('Revalidação indisponível',()=>{});d.disabled=true;p.append(d)}b.append(p)
 }
}
