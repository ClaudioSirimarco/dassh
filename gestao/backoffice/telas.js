// Telas do Back-office. Toda página usa as mesmas peças: medidas, bloco, tabela e pares. O detalhe abre na gaveta lateral.
// Camada nova: uma linha em SECOES. Projeto novo: aparece sozinho quando o vigia passa a medir itens dele.
const SECOES=[
 ['painel','Painel','Operação',[]],['sala','Sala técnica','Operação',[]],['incidentes','Incidentes','Operação',[]],['equipe','Equipe','Operação',[]],
 ['front','Front-end','Infraestrutura',['Site e app','Tela do cliente','Domínio e rede']],
 ['api','API e funções','Infraestrutura',['Entrada e API','Funções']],
 ['banco','Banco de dados','Infraestrutura',['Banco']],
 ['conexoes','Conexões e MCPs','Infraestrutura',['Conexões e MCPs']],
 ['externos','Serviços externos','Infraestrutura',['Serviços externos','Fornecedores']],
 ['seguranca','Segurança','Infraestrutura',['Segurança']],
 ['backoffice','Back-office','Infraestrutura',['Back-office','Vigia']],
 ['maquinas','Máquinas e agentes','Estúdio',['Máquinas e agentes']],['esteiras','Esteiras','Estúdio',['Esteiras']],
 ['robos','Robôs e radar','Talent',['Robô e radar']],['vagas','Vagas','Talent',[]],['clientes','Clientes','Talent',[]],['financeiro','Financeiro','Talent',['Pagamento']],
 ['code','Visão geral','DASSH Code',[]],['codepedidos','Pedidos de teste','DASSH Code',[]],['codeclientes','Clientes e assinaturas','DASSH Code',[]],['codeuso','Utilização','DASSH Code',[]],['codemonitor','Monitoramento','DASSH Code',[]]];
// Isto só esconde a página; quem barra o dado é o banco.
const podeAgir=()=>['proprietario','administrador','gestor'].includes(session?.papel);
const podeVer=id=>CODE_PAGINAS.includes(id)&&!podeCode()?false:id==='equipe'?session?.papel==='proprietario':!['clientes','financeiro','codepedidos','codeclientes'].includes(id)||!['gestor','leitura'].includes(session?.papel);
const DESC={sala:'Integridade da infraestrutura',maquinas:'Capacidade, comunicação e contingência do Estúdio',esteiras:'Supervisão das etapas e agendamentos na nuvem',equipe:'Quem entra aqui, com que nível e em quais projetos',painel:'Situação de todos os projetos',incidentes:'O que quebrou, quem cuida e o que foi feito',front:'O que a pessoa abre: páginas, app e domínio',api:'Login, dados e funções na nuvem',banco:'Espaço, conexões, rotinas e cópia',conexoes:'Login de terceiros, assistentes e homologação',externos:'Sites e fornecedores dos quais dependemos',seguranca:'Travas, administradores e entrada',backoffice:'A infraestrutura desta própria gestão',robos:'Busca, análise e envio de inscrições',vagas:'De quem é a vez e o ritmo de envio',clientes:'Contas, acessos e assinaturas',financeiro:'Pagamentos e consumo',code:'Saúde, clientes, pedidos e uso',codepedidos:'Quem pediu para testar e o que foi respondido',codeclientes:'Teste, pagantes, inadimplentes e vencimentos',codeuso:'Quem está usando, onde e em qual versão',codemonitor:'Páginas, downloads, login, conexão do celular e funções'};
const ANTIGAS={monitoramento:'painel',visao:'painel',busca:'vagas',agentes:'robos',recursos:'robos',aplicacao:'front'};
const slug=t=>String(t).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
const secaoDoGrupo=g=>(SECOES.find(s=>s[3].includes(g))||SECOES.find(s=>s[0]==='backoffice'))[0];
const projetos=()=>[...new Set([...(mon?.itens||[]).map(i=>i.projeto),...(podeCode()&&!(mon?.itens||[]).some(i=>/code/i.test(i.projeto))?[CODE_NOME]:[])])].sort((a,b)=>(b==='Talent')-(a==='Talent')||a.localeCompare(b));
const doProjeto=i=>proj==='todos'||slug(i.projeto)===proj;
const itensDe=sec=>(mon?.itens||[]).filter(i=>doProjeto(i)&&secaoDoGrupo(i.grupo)===sec);
const pior=is=>salaPior(is);
const doTalent=()=>(proj==='todos'||proj==='talent')&&(!session?.projetos||session.projetos.includes('*')||session.projetos.includes('Talent'));

// ---- peças
const estado=(nivel,txt)=>{const e=n('span',null,'est '+(nivel||'neutro'));e.append(n('i'),n('span',txt||NIVEL[nivel||'neutro']));return e};
function bloco(c,titulo,lado){const b=n('section',null,'bl'),h=n('header',null,'bl-h');h.append(n('h2',titulo));if(lado)h.append(lado instanceof Node?lado:n('span',lado));b.append(h);c.append(b);return b}
function medidas(c,itens){const d=n('dl',null,'med');d.dataset.n=itens.length;for(const [rot,val,sub,nivel] of itens){const x=n('div');x.append(n('dt',rot),n('dd',val,nivel||''));x.append(n('small',sub||''));d.append(x)}c.append(d)}
function pares(b,linhas){const d=n('dl',null,'par');for(const [rot,val] of linhas){const x=n('div'),v=n('dd');v.append(val instanceof Node?val:String(val??'—'));x.append(n('dt',rot),v);d.append(x)}b.append(d);return b}
// colunas: 'Nome' ou ['Nome','classe']; classes: num (à direita), larga, sec (some no celular), curta. Linha: {cel:[…], abre, rotulo}
function tabela(b,colunas,linhas,vazio){
 if(!linhas.length){b.append(n('p',vazio||'Nada por aqui.','vazio'));return b}
 const w=n('div',null,'tb-w'),t=n('table',null,'tb'),cab=n('tr'),tb=n('tbody'),cs=colunas.map(x=>Array.isArray(x)?x:[x,'']);
 for(const [nome,cls] of cs){const h=n('th',nome,cls);h.scope='col';cab.append(h)}
 const th=n('thead');th.append(cab);
 for(const l of linhas){const r=n('tr',null,l.abre?'abre':'');
  l.cel.forEach((v,i)=>{const c=n('td',null,cs[i][1]);if(i===0&&l.abre){const a=button(null,l.abre,'cel');a.append(v instanceof Node?v:String(v));c.append(a)}else c.append(v instanceof Node?v:String(v??'—'));c.dataset.c=cs[i][0];r.append(c)});tb.append(r)}
 t.append(th,tb);w.append(t);b.append(w);return b;
}
const dc=v=>v&&!isNaN(Date.parse(v))?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'—';
const dupla=(a,b)=>{const x=n('span',null,'dup');x.append(n('strong',a),n('small',b));return x};
const lado=c=>{const g=n('div',null,'dois');c.append(g);return g};
function medidor(b,linhas){const d=n('div',null,'mdr');for(const [rot,usado,total,txt] of linhas){const p=total?100*usado/total:0,nv=p>=85?'falha':p>=60?'atencao':'ok',x=n('div');x.append(n('span',rot),barra(p,nv),n('strong',txt));d.append(x)}b.append(d)}
const abrirItem=c=>()=>gavetaAbrir({tipo:'item',id:c}),abrirInc=id=>()=>gavetaAbrir({tipo:'inc',id});

function tabelaItens(c,sec,titulo){
 const is=itensDe(sec),gs=new Map();for(const i of is){gs.has(i.grupo)||gs.set(i.grupo,[]);gs.get(i.grupo).push(i)}
 if(!mon){const b=bloco(c,'Monitoramento');b.append(n('p',monErro||'Carregando…','vazio'));return}
 if(!is.length){const b=bloco(c,titulo||'Monitoramento');b.append(n('p','Este projeto ainda não tem nada medido nesta camada.','vazio'));return}
 for(const [g,l] of gs)tabela(bloco(c,g,l.filter(i=>salaNivel(i)==='ok').length+' de '+l.length+' funcionando'),[['Item','larga'],['Situação','larga'],['Últimas 48 h','fx sec'],['30 dias','num sec'],['Medido','num sec']],
  l.map(i=>({abre:abrirItem(i.codigo),cel:[estado(salaNivel(i),i.nome),salaNivel(i)==='neutro'?'Sem medição atual.':i.texto||'Ainda não medido.',faixa(i),i.dispo30==null?'—':num(i.dispo30)+'%',ha(i.visto_em)]})));
}
function tabelaIncidentes(b,l,vazio){
 return tabela(b,[['Problema','larga'],['O que houve','larga sec'],['Projeto','curta sec'],['Duração','curta'],['Quem cuida','curta']],l.map(x=>{const r=monRoteiro(monItem(x.codigo),x.causa);
  return{abre:abrirInc(x.id),cel:[estado(x.resolvido_em?'ok':x.nivel,r?r.titulo:x.nome),x.nome+': '+x.texto,x.projeto,dura(x.aberto_em,x.resolvido_em),x.resolvido_em?'Encerrado':x.assumido_em?'Assumido':'Ninguém']}}),vazio);
}
const incDoProjeto=()=>(mon?.incidentes||[]).filter(x=>proj==='todos'||slug(x.projeto)===proj).sort((a,b)=>!!a.resolvido_em-!!b.resolvido_em||(NOTA_NIVEL[b.nivel]||0)-(NOTA_NIVEL[a.nivel]||0)||Date.parse(b.aberto_em)-Date.parse(a.aberto_em));

// ---- Operação
function vPainel(c,d,bo){
 if(proj==="dominio"&&mon&&typeof vDominio==='function')return vDominio(c)
 if(/code/.test(proj))return vCode(c)
 if(!mon){const b=bloco(c,'Monitoramento indisponível');b.append(n('p',monErro||'Carregando…','vazio'),button('Tentar de novo',()=>load(true)));return}
 const is=mon.itens.filter(doProjeto),q=k=>is.filter(i=>salaNivel(i)===k).length,f=q('falha'),a=q('atencao'),ab=incDoProjeto().filter(x=>!x.resolvido_em),velho=monErro||idadeMin(mon.medido_em)>12||idadeMin(mon.agora)>2;
 const s=n('div',null,'sit '+(velho||f?'falha':a||q('neutro')||!is.length?'atencao':'ok'));
 s.append(n('i'),n('strong',velho?'Sem atualização do monitor. Confira a última leitura':f?(f===1?'1 item com falha':f+' itens com falha'):a?(a===1?'1 item pede atenção':a+' itens pedem atenção'):!is.length?'Sem itens monitorados':q('neutro')?'Leituras pendentes':'Tudo funcionando'),n('span',q('ok')+' de '+is.length+' funcionando · '+q('neutro')+' sem leitura · medido '+ha(mon.medido_em)),button('Sala técnica',()=>irPara('sala')));c.append(s);
 tabelaIncidentes(bloco(c,'Incidentes abertos',ab.length?ab.filter(x=>!x.assumido_em).length+' sem responsável':''),ab,'Nenhum incidente aberto.');
 const ps=projetos().filter(p=>(proj==='todos'||slug(p)===proj)&&mon.itens.some(i=>i.projeto===p)),m=bloco(c,'Infraestrutura por projeto','funcionando / medidos');
 tabela(m,[['Camada','larga'],...ps.map(p=>[p,'cen'])],SECOES.filter(x=>x[3].length&&(x[2]!=='Talent'||doTalent())&&(x[2]!=='Estúdio'||doEstudio())).map(([id,nome])=>({cel:[nome,...ps.map(p=>{const l=mon.itens.filter(i=>i.projeto===p&&secaoDoGrupo(i.grupo)===id);if(!l.length)return n('span','—','nada');const b=button(null,()=>irPara(id,slug(p)),'cx');b.append(estado(pior(l),l.filter(i=>salaNivel(i)==='ok').length+'/'+l.length));b.setAttribute('aria-label',nome+', '+p+': '+l.filter(i=>salaNivel(i)==='ok').length+' de '+l.length+' funcionando');return b})]})));
 m.querySelector('table')?.classList.add('mapa');
 resumoInfra(c);codeResumoPainel(c);
 if(!bo||!doTalent())return;
 const g=lado(c),cn=bo.banco.conexoes,ex=bo.recursos.executor||{},rb=bo.conexoes.robo||{},o=bo.dono;
 medidor(bloco(g,'Capacidade','uso agora'),[['Conexões do banco',cn.em_uso,cn.limite,num(cn.em_uso)+' de '+num(cn.limite)],['Espaço do banco',bo.banco.bytes,524288000,tam(bo.banco.bytes)+' de 500 MB'],['Minutos do robô no mês',rb.minutos_mes,ex.teto_minutos_mes,num(rb.minutos_mes)+' de '+num(ex.teto_minutos_mes)]]);
 pares(bloco(g,'Talent agora'),[['Vagas em aberto',num(o.em_aberto)],['Esperando você',num(o.voce)],...(bo.acessos?[['Contas',num(bo.acessos.usuarios)]]:[])]);
}
function vIncidentes(c){
 const l=incDoProjeto(),f=l.filter(x=>x.resolvido_em),ab=l.filter(x=>!x.resolvido_em),med=f.length?f.reduce((s,x)=>s+Date.parse(x.resolvido_em)-Date.parse(x.aberto_em),0)/f.length:null;
 medidas(c,[['Abertos',num(ab.length)],['Sem responsável',num(ab.filter(x=>!x.assumido_em).length)],['Encerrados',num(f.length)],['Tempo médio até voltar',med==null?'—':dura(0,new Date(med).toISOString())]]);
 tabelaIncidentes(bloco(c,'Abertos'),ab,'Nenhum incidente aberto.');tabelaIncidentes(bloco(c,'Encerrados','entre os 40 mais recentes'),f,'Nenhum incidente encerrado ainda.');
}

// ---- Infraestrutura
function vFront(c){
 tabelaItens(c,'front');if(!doTalent())return;
 const p=probes,b=bloco(c,'Resposta neste navegador',p?'medido '+ha(new Date(p.em).toISOString()):'medindo…');
 tabela(b,[['Endereço','larga'],['Caminho','larga sec'],['Resposta','curta'],['Tempo','num']],(p?.lista||[]).map(x=>({cel:[estado(x.ok?'ok':'falha',x.nome),x.url,x.status?'HTTP '+x.status:x.erro||'Sem resposta',num(x.ms)+' ms']})),'Medindo…');
 if(p)pares(bloco(c,'Versão publicada do app do Talent'),[['Programa',p.appVersao?'v'+p.appVersao:'Não lida'],['Casco',p.swVersao||'Não lido'],['Casco e programa iguais',!p.appVersao||!p.swAppVersao?'Não deu para comparar':p.appVersao===p.swAppVersao?'Sim':'Não: quem já abriu pode ver a tela antiga'],['Neste navegador',p.swNeste]]);
}
function vApi(c,d,bo){
 tabelaItens(c,'api');if(!bo||!doTalent())return;const h=bo.conexoes.chamadas_http;
 medidas(c,[['Chamadas das rotinas em 24 h',num(h.total_24h)],['Com erro',num(h.erros_24h),'',Number(h.erros_24h)?'atencao':''],['Última chamada',ha(h.ultima)]]);
}
const nivelJob=r=>Number(r.falhas_24h)>0?'falha':!r.ativo?'atencao':'ok';
function vBanco(c,d,bo){
 if(bo&&doTalent()){const b=bo.banco,cn=b.conexoes,cr=b.crescimento||{};
  medidas(c,[['Espaço usado',tam(b.bytes),'de 500 MB'],['Cresceu em 7 dias',sinal(cr.banco_7d),'24 h: '+sinal(cr.banco_24h)],['Conexões',num(cn.em_uso)+' de '+num(cn.limite),num(cn.ativas)+' trabalhando'],['Presas em transação',num(cn.em_transacao_parada),'PostgreSQL '+b.versao]])}
 tabelaItens(c,'banco');if(!bo||!doTalent())return;const b=bo.banco;
 tabela(bloco(c,'Rotinas automáticas','últimas 24 h'),[['Rotina','larga'],['Quando','curta sec'],['Última','curta'],['Execuções','num sec'],['Duração média','num sec'],['Falhas','num']],(b.jobs||[]).map(r=>({cel:[estado(nivelJob(r),r.job),r.ativo?hum(r.quando):'Desligada',ha(r.ultimo_fim||r.ultimo_inicio),num(r.execucoes_24h),seg(r.duracao_media_s),num(r.falhas_24h)]})));
 tabela(bloco(c,'Maiores tabelas'),[['Tabela','larga'],['Linhas','num sec'],['Em 24 h','num sec'],['Tamanho','num']],(b.tabelas||[]).slice(0,10).map(x=>({cel:[x.nome+(x.tipo==='copia'?' (cópia antiga)':''),num(x.linhas),sinal(x.cresc_24h),tam(x.bytes)]})));
 tabela(bloco(c,'Consultas mais lentas'),[['Consulta','larga cod'],['Chamadas','num sec'],['Média','num']],(b.consultas_lentas||[]).map(x=>({cel:[x.consulta,num(x.chamadas),Number(x.media_ms).toLocaleString('pt-BR',{maximumFractionDigits:0})+' ms']})),'Sem consultas medidas ainda.');
 const g=lado(c);tabela(bloco(g,'Arquivos guardados'),[['Pasta','larga'],['Arquivos','num'],['Tamanho','num']],(b.armazenamento||[]).map(x=>({cel:[x.bucket+(x.publico?' (pública)':''),num(x.objetos),tam(x.bytes)]})));
 pares(bloco(g,'Quem usa as conexões'),Object.entries(b.conexoes.por_papel||{}).map(([a,v])=>[a,num(v)]));
}
const vConexoes=c=>{integridadeApps(c);tabelaItens(c,'conexoes')},vExternos=c=>tabelaItens(c,'externos');
function vSeguranca(c,d,bo){
 const dono=session?.papel==='proprietario'||session?.papel==='auditor',e=bloco(c,'Sua entrada',dono?button('Código do autenticador',codigoDialogo):'com código');e.append(n('p',dono?'Você entra com Google, GitHub ou e-mail e senha. O código é opcional para entrar; convidar pessoas, abrir o cofre e mudar assinaturas sempre pedem.':'Quem é convidado sempre entra com o código do autenticador.','txt'));
 tabelaItens(c,'seguranca');if(!doTalent()||!bo?.acessos?.admins)return;
 tabela(bloco(c,'Administradores'),[['Conta','larga'],['Papel','curta'],['Segundo fator','curta sec'],['Último acesso','curta']],(bo.acessos.admins||[]).map(x=>({cel:[estado(x.ativo?'ok':'neutro',x.email),PAPEL[x.papel]||x.papel,x.segundo_fator?'Cadastrado':'Sem cadastro',ha(x.ultimo_acesso)]})));
}
function vBackoffice(c){
 tabelaItens(c,'backoffice');
 pares(bloco(c,'Como ele funciona'),[['Página','GitHub Pages, sem servidor próprio'],['Entrada','a mesma conta do app'],['Números do Talent',last?'gravados '+ha(last.atualizado_em):'—'],['Vigia interno',mon?'mediu '+ha(mon.medido_em):'—'],['Se o banco cair','o vigia de fora manda e-mail'],['Sinal do Estúdio',ha(mon?.estudio?.em)]]);
}

// ---- Talent
const dia=v=>{const [,m,x]=String(v).split('-');return x+'/'+m};
function vVagas(c,d,bo){
 const t=d.retaguarda||{},o=bo?.dono;
 if(o)medidas(c,[['O robô termina',num(o.robo)],['Esperando você',num(o.voce)],['Conferir no portal',num(o.conferir)],['Decidir',num(o.decidir)],['Enviadas',num(o.enviadas)]]);
 const ds=t.por_dia||[],mx=Math.max(1,...ds.map(z=>z.n)),b=bloco(c,'Inscrições por dia','últimos '+ds.length+' dias'),g=n('div',null,'graf');
 ds.forEach((z,i)=>{const x=n('div'),v=n('b',z.n),k=n('i');k.style.height=Math.max(2,Math.round(88*z.n/mx))+'px';if(i===ds.length-1)x.className='hoje';x.title=dia(z.dia)+': '+z.n;x.append(v,k,n('span',dia(z.dia)));g.append(x)});b.append(g);
 const q=lado(c),pt=porPortal(t.por_portal),est=bo?.agentes.executor.fila_por_estado||{};
 tabela(bloco(q,'Inscrições por site'),[['Site','larga'],['Inscrições','num']],pt.slice(0,8).map(([a,v])=>({cel:[a,num(v)]})));
 const ROT={liberada:'Liberada para o robô',pergunta_pendente:'Com pergunta para você',enviada:'Enviada',esgotada:'Tentativas esgotadas',cancelada:'Cancelada'};
 tabela(bloco(q,'Fila do robô'),[['Situação','larga'],['Vagas','num']],[...Object.entries(est).map(([a,v])=>({cel:[ROT[a]||a.replace(/_/g,' '),num(v)]})),...(o?[{cel:['Match sem decisão',num(o.esteira_match)]},{cel:['Perguntas abertas',num(o.perguntas_abertas)]}]:[])]);
 if(t.agentes)tabela(bloco(c,'Atividade recente'),[['O que houve','larga'],['Quando','curta']],(t.agentes||[]).slice(0,10).map(e=>({cel:[dupla(String(e.tipo||'').replace(/_/g,' '),e.texto||''),ha(e.em)]})),'Sem atividade.');
}
function vRobos(c,d,bo){
 tabelaItens(c,'robos');if(!bo)return;
 const ag=bo.agentes,ex=bo.recursos.executor||{},rb=bo.conexoes.robo||{},fp=ag.executor.fila_por_estado||{},J=(...q)=>(bo.banco.jobs||[]).filter(j=>q.includes(j.job)),ult=js=>ha(js.map(j=>j.ultimo_fim||j.ultimo_inicio||'').sort().pop());
 const jr=J('talent-radar'),ja=J('talent-analista','talent-engine-repor-triagem'),jt=J('talent-retomada'),L=(nome,faz,[nv,tx],q,fila)=>({cel:[estado(nv,nome),faz,tx,q,fila]});
 tabela(bloco(c,'Robôs'),[['Robô','larga'],['O que faz','larga sec'],['Situação','larga'],['Última vez','curta'],['Na fila','num sec']],[
  L('Radar','Procura vagas nos sites',nivelJobs(jr),ha(ag.radar.ultima_carga),'—'),L('Analista','Compara a vaga com o perfil',nivelJobs(ja),ult(ja),num(ag.analista.fila)),
  L('Inscrição','Preenche e envia',estadoRobo(ex,rb,ag.executor.ultima_execucao),ha(ag.executor.ultima_execucao),num(fp.liberada??0)),L('Retomada','Devolve formulários pela metade',nivelJobs(jt),ult(jt),num(ag.retomada.na_fila))]);
 const g=lado(c),pl=rb.placar||{};
 pares(bloco(g,'Limites do robô de inscrição'),[['Situação',ex.pausado?'Pausado':'Ligado'],['Vagas por rodada',num(ex.lote_por_execucao)],['Rodadas por dia',num(ex.execucoes_por_dia)],['Horário',ex.hora_inicio+'h às '+ex.hora_fim+'h'],['Minutos no mês',num(rb.minutos_mes)+' de '+num(ex.teto_minutos_mes)]]);
 pares(bloco(g,'Resultado do robô de inscrição'),[['Rodadas',num(pl.execucoes)],['Enviadas',num(pl.enviadas)],['Viraram pergunta',num(pl.perguntas)],['Falhas',num(pl.falhas)],['Anúncio encerrado',num(pl.encerradas)]]);
 tabela(bloco(c,'Últimas rodadas'),[['Quando','larga'],['Vagas','num'],['Minutos','num sec'],['Observação','larga sec'],['Registro','curta']],(rb.ultimas||[]).slice(0,8).map(x=>({cel:[dc(x.quando),num(x.liberados),num(x.minutos),x.observacao||'—',x.run_id?link('Abrir','https://github.com/ClaudioSirimarco/DASSH-talent/actions/runs/'+encodeURIComponent(x.run_id)):'—']})),'Nenhuma rodada registrada.');
}
function vClientes(c,d,bo){
 if(!bo?.acessos)return void bloco(c,'Clientes').append(n('p','Sem dados ainda.','vazio'));const a=bo.acessos;
 medidas(c,[['Contas',num(a.usuarios)],['Entraram em 7 dias',num(a.ativos_7d)],['Entraram em 30 dias',num(a.ativos_30d)],['Com segundo fator',num(a.com_segundo_fator)]]);
 tabela(bloco(c,'Assinaturas'),[['Plano','larga'],['Situação','curta'],['Contas','num']],(a.assinaturas||[]).map(x=>({cel:[x.plano,x.status,num(x.n)]})),'Nenhuma assinatura ainda.');
 tabela(bloco(c,'Contas','as 20 com acesso mais recente'),[['Conta','larga'],['Tipo','curta'],['Segundo fator','curta sec'],['Criada','curta sec'],['Último acesso','curta']],(a.lista||[]).map(x=>({cel:[x.email,x.admin?'Administrador':x.piloto?'Convidado':x.legado?'Titular':'Comum',x.segundo_fator?'Sim':'Não',dt(x.criado).slice(0,10),ha(x.ultimo_acesso)]})));
}
function vFinanceiro(c,d){
 const f=d.financeiro||{},z=v=>v==null?'—':usd(v);
 tabelaItens(c,'financeiro');
 medidas(c,[['Orçamentos ativos',num(f.orcamentos_ativos)],['Limite',z(f.limite_usd)],['Reservado',z(f.reservado_usd)],['Faturado',z(f.faturado_usd)]]);
 tabela(bloco(c,'Consumo medido','últimos 30 dias'),[['Componente','larga'],['Medida','larga'],['Eventos','num sec'],['Quantidade','num']],(f.medicoes||[]).map(x=>({cel:[x.componente,x.metrica,num(x.eventos),num(x.quantidade)]})),'Nada medido ainda.');
 bloco(c,'Receita').append(n('p','A receita aparece aqui quando a cobrança pelo Asaas for ligada.','vazio'));
}
const VISTAS={sala:vSala,maquinas:vMaquinas,esteiras:vEsteiras,painel:vPainel,incidentes:vIncidentes,equipe:vEquipe,front:vFront,api:vApi,banco:vBanco,conexoes:vConexoes,externos:vExternos,seguranca:vSeguranca,backoffice:vBackoffice,robos:vRobos,vagas:vVagas,clientes:vClientes,financeiro:vFinanceiro,code:vCode,codepedidos:vCodePedidos,codeclientes:vCodeClientes,codeuso:vCodeUso,codemonitor:vCodeMonitor};
