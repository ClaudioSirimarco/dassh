/* DASSH Talent — leitura operacional autenticada, sem persistência de dados privados. */
window.TalentOps = (function createTalentOps(){
  'use strict';
  const confirmed=new Set(['envio_confirmado','enviada_confirmada','enviada_e_encerrada']);
  const discarded=new Set(['descartada','anuncio_encerrado','expirada_sem_envio','encerrada_sem_envio_comprovado','encerrada_sem_envio_confirmado','fora_do_recorte_geografico','mapeada_fora_rota_sem_envio','anuncio_indisponivel']);
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const words=v=>String(v??'').replace(/_/g,' ');
  const dt=v=>v&&!Number.isNaN(Date.parse(v))?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
  const safe=u=>typeof u==='string'&&/^https:\/\//i.test(u)?u:'';
  const isSent=r=>confirmed.has(r?.status);
  const isDiscarded=r=>discarded.has(r?.status);
  function reason(r){
    if(!r||isSent(r)||/^(etapa_|acao_do_candidato|em_andamento|contato_recrutador|tentativa_sem_recibo|envio_relato_sem_recibo|curriculo_recebido|iniciada_sem_envio)/.test(r.status||''))return '';
    if(r.dados?.repescagem?.motivo)return String(r.dados.repescagem.motivo);
    if(/encerrad|expirad|indisponivel/.test(r.status))return 'Reavaliar apenas se houver anúncio ativo/republicação';
    if(/geografico|fora_rota/.test(r.status))return 'Reavaliar se localização ou modalidade mudar';
    if(/requisito|experiencia/.test(r.status))return 'Reavaliar após confirmação de requisito';
    if(/aguarda|pendente/.test(r.status))return 'Reavaliar após confirmação da pendência';
    if(/bloque|login/.test(r.status))return 'Reavaliar quando o acesso ou impedimento for resolvido';
    if(r.status==='descartada')return 'Revisar motivo original; não reenviar automaticamente';
    return '';
  }
  function indexRows(rows){
    const byKey=new Map(),byId=new Map();
    for(const r of rows){byKey.set(r.source_key,r);if(r.id_vaga){const k=norm(r.plataforma)+':'+String(r.id_vaga);const a=byId.get(k)||[];a.push(r);byId.set(k,a);}}
    return {byKey,byId};
  }
  function radarState(job,idx){
    const matches=idx.byId.get(norm(job.portal)+':'+String(job.id_vaga))||[];
    const direct=idx.byKey.get('radar:'+job.source_key);
    const all=Array.from(new Set([...(direct?[direct]:[]),...matches]));
    if(all.length>1)return {label:'Conciliação necessária',kind:'acao',r:null};
    const r=all[0];
    if(!r)return {label:'Sem correspondência no diário',kind:'',r:null};
    if(isSent(r))return {label:'Envio registrado',kind:'avancou',r};
    if(isDiscarded(r))return {label:'Descartada / indisponível',kind:'encerrada',r};
    return {label:words(r.status),kind:reason(r)?'acao':'analise',r};
  }
  function lots(events,idx){
    const assigned=new Map(),progress=new Map();
    for(const e of events){const d=e.dados||{};if(!d.lote_id||d.ordem==null)continue;
      const k=String(d.lote_id)+':'+String(d.ordem).padStart(2,'0')+':'+e.source_key;
      if(e.tipo==='lote_atribuicao')assigned.set(k,e);
      else if(e.tipo==='lote_inicio'||e.tipo==='lote_resultado'){
        const old=progress.get(k);
        if(!old||String(e.created_at)>String(old.created_at)||(e.created_at===old.created_at&&e.tipo==='lote_resultado'))progress.set(k,e);
      }
    }
    return [...assigned.entries()].map(([k,e])=>({e,p:progress.get(k),r:idx.byKey.get(e.source_key)})).sort((a,b)=>String(b.e.dados.lote_id).localeCompare(String(a.e.dados.lote_id))||Number(a.e.dados.ordem)-Number(b.e.dados.ordem));
  }
  let generation=0,state={radar:null,events:null,engine:null,queue:null,finops:null,budget:null,prechecks:null,errors:[],at:'',partial:false},tab='radar',query='',geo='',limit=30;
  function clear(){generation++;state={radar:null,events:null,engine:null,queue:null,finops:null,budget:null,prechecks:null,errors:[],at:'',partial:false};tab='radar';query='';geo='';limit=30;}
  async function pages(nuvem,path,token){
    let rows=[]; const size=500;
    for(let offset=0;offset<10000;offset+=size){const a=await nuvem('GET',path+'&limit='+size+'&offset='+offset,undefined,token);if(!Array.isArray(a))throw Error('Resposta inválida');rows.push(...a);if(a.length<size)return {rows,partial:false};}
    return {rows,partial:true};
  }
  async function load(s,nuvem){
    clear();const g=generation;
    const fim=new Date(),inicio=new Date(fim.getTime()-30*86400000);
    const [r,e,h,f,b]=await Promise.allSettled([
      pages(nuvem,'/rest/v1/talent_cloud_radar?select=source_key,portal,empresa,id_vaga,vaga,local,link,triagem,primeira_observacao,ultima_observacao&order=source_key.asc',s.access_token),
      pages(nuvem,'/rest/v1/talent_cloud_eventos?select=source_key,event_key,tipo,dados,created_at&tipo=in.(lote_atribuicao,lote_inicio,lote_resultado,repescagem_revisao)&order=event_key.asc',s.access_token),
      nuvem('GET','/rest/v1/talent_engine_saude?select=perfil_revisao,atualizado_em,radar_ultima_carga,total_pendente,total_em_analise,total_concluida,total_esgotada,ultima_atribuicao,ultimo_envio&limit=1',undefined,s.access_token),
      nuvem('POST','/rest/v1/rpc/talent_finops_resumo',{p_inicio:inicio.toISOString(),p_fim:fim.toISOString()},s.access_token),
      nuvem('POST','/rest/v1/rpc/talent_finops_orcamento_atual',{},s.access_token)]);
    if(g!==generation)return;
    if(r.status==='fulfilled'){state.radar=r.value.rows;state.partial||=r.value.partial;}else state.errors.push('Radar indisponível nesta sessão.');
    if(e.status==='fulfilled'){state.events=e.value.rows;state.partial||=e.value.partial;}else state.errors.push('Eventos de operação indisponíveis nesta sessão.');
    if(h.status==='fulfilled'&&Array.isArray(h.value)){state.engine=h.value[0]||null;
      if(state.engine?.perfil_revisao){try{
        const q=await pages(nuvem,'/rest/v1/talent_engine_triagem?select=source_key,prioridade,estado,tentativas,disponivel_em,resultado,atualizado_em&perfil_revisao=eq.'+encodeURIComponent(state.engine.perfil_revisao)+'&order=prioridade.asc,source_key.asc',s.access_token);
        if(g!==generation)return;state.queue=q.rows;state.partial||=q.partial;
        try{const pre=await pages(nuvem,'/rest/v1/talent_engine_precheck?select=source_key,estado_fonte,resumo,observado_em&perfil_revisao=eq.'+encodeURIComponent(state.engine.perfil_revisao)+'&order=observado_em.desc,check_id.desc',s.access_token);if(g!==generation)return;state.prechecks=pre.rows;state.partial||=pre.partial;}catch(_){if(g!==generation)return;state.errors.push('Evidências preliminares indisponíveis.');}
      }catch(_){if(g!==generation)return;state.errors.push('Fila do motor indisponível.');}}
    }else state.errors.push('Saúde do motor indisponível.');
    if(g!==generation)return;
    if(f.status==='fulfilled'&&Array.isArray(f.value)){state.finops=f.value;}else state.errors.push('Consumo ainda indisponível nesta sessão.');
    state.budget=b.status==='fulfilled'&&Array.isArray(b.value)?b.value:null;
    state.at=new Date().toISOString();
  }
  function node(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e;}
  function button(text,handler){const b=node('button',text,'btn peq');b.type='button';b.onclick=handler;return b;}
  function link(text,url){if(!safe(url))return null;const a=node('a',text,'tag');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function card(parent,title,subtitle,status,kind,details,url){
    const row=node('div',null,'pr ops-row'),body=node('div',null,'ops-body');body.append(node('b',title||'Empresa não informada'),node('div',subtitle||'','faint'));
    for(const line of details.filter(Boolean))body.append(node('div',line,'faint'));
    const side=node('div',null,'ops-side');if(status)side.append(node('span',status,'tag '+(kind||'')));
    const a=link('Abrir vaga',url);if(a)side.append(a);row.append(body,side);parent.append(row);
  }
  function mount(root,rows,refresh,openMatch){
    if(!root)return;root.replaceChildren();
    const h=node('div',null,'tit-linha ops-heading');h.append(node('h2','Operação na nuvem'),button(state.at?'Atualizar':'Entrar / atualizar',refresh));root.append(h);
    if(openMatch){const b=button('♥ Abrir Talent Match',openMatch);b.classList.add('tm-launch','lime','so-largo');root.append(b);}
    root.append(node('p','Radar, triagem e lotes são indicadores separados. Nenhum anúncio encontrado é somado a candidaturas enviadas.','faint small'));
    if(!state.at){root.append(node('div','Entre com sua conta DASSH para consultar os dados atuais da nuvem. O acesso lembrado por chave abre somente o retrato anterior.','vazio'));return;}
    root.append(node('p','Consulta: '+dt(state.at)+' (Brasília). Atualize com a sessão de conta ativa; se ela expirar, será solicitado novo login.','faint small'));
    for(const err of state.errors)root.append(node('p',err,'erro'));
    if(state.partial||(rows&&rows.length>=1000))root.append(node('p','Limite de leitura atingido: os números desta consulta podem ser parciais.','faint small'));
    if(!rows)root.append(node('p','Diário não consultado: não é possível cruzar anúncios e candidaturas.','faint small'));
    const idx=indexRows(rows||[]),allLots=state.events?lots(state.events,idx):null,review=(rows||[]).filter(reason),dis=(rows||[]).filter(isDiscarded);
    const stats=node('div',null,'ops-kpis');
    for(const [n,v] of [['Anúncios no radar',state.radar?.length],['Atribuições em lotes',allLots?.length],['Descartes / indisponíveis',rows?dis.length:null],['Para reavaliar',rows?review.length:null]]){
      const k=node('div',null,'kpi');k.append(node('b',v??'—'),node('span',n));stats.append(k);
    }root.append(stats);
    if(state.engine){
      const e=state.engine,box=node('section',null,'ops-engine'),head=node('div',null,'tit-linha');head.append(node('h3','Motor de triagem'),node('span',Date.now()-Date.parse(e.atualizado_em)>35*60000?'Atualização atrasada':'Dados do motor','tag'));box.append(head);
      const ks=node('div',null,'ops-kpis');for(const [label,val] of [['Aguardando',e.total_pendente],['Em análise',e.total_em_analise],['Análises registradas',e.total_concluida],['Tentativas esgotadas',e.total_esgotada]]){const k=node('div',null,'kpi');k.append(node('b',val??'—'),node('span',label));ks.append(k);}box.append(ks);
      const radarLag=Date.now()-Date.parse(e.radar_ultima_carga)>90*60000;
      box.append(node('p','Última carga radar: '+dt(e.radar_ultima_carga)+(radarLag?' · atrasada':''),'faint small'),node('p','Última atribuição: '+dt(e.ultima_atribuicao),'faint small'),node('p','Último envio registrado: '+(e.ultimo_envio||'—'),'faint small'),node('p','Pré-triagem persistente. Reserva de trabalho não significa vaga aprovada nem candidatura. Snapshot: '+dt(e.atualizado_em),'faint small'));root.append(box);
    }
    const filters=node('div',null,'filtros'),tabs=[['radar','Radar'],['motor','Motor'],['finops','Consumo'],['triagem','Triagem'],['fila','Lotes / supervisão'],['descartadas','Descartadas'],['repescagem','Repescagem']];
    for(const [id,label] of tabs){const b=button(label,()=>{tab=id;query='';geo='';limit=30;mount(root,rows,refresh,openMatch);});b.classList.add('ops-tab');b.setAttribute('aria-pressed',String(tab===id));filters.append(b);}
    const search=node('input',null,'busca');search.type='search';search.placeholder='Buscar empresa, vaga ou ID';search.setAttribute('aria-label','Buscar operação');search.value=query;
    filters.append(search);root.append(filters);
    const region=node('select',null,'ops-select');region.setAttribute('aria-label','Filtro geográfico do radar');
    for(const [v,label] of [['','Todas as localizações'],['RJ','Rio de Janeiro'],['remoto_BR_a_validar','Remoto a validar'],['outros','Outras classificações']]){const opt=node('option',label);opt.value=v;region.append(opt);}region.value=geo;region.hidden=tab!=='radar';root.append(region);
    const count=node('p',null,'faint small'),list=node('div',null,'proc'),more=button('Mostrar mais',()=>{limit+=40;paint();});more.classList.add('mais');root.append(count,list,more);
    function paint(){
      list.replaceChildren();const q=norm(query);let data=[];
      const match=v=>!q||norm(v.join(' ')).includes(q);
      if(tab==='radar'){
        if(!state.radar){count.textContent='Radar indisponível.';more.hidden=true;return;}
        data=state.radar.filter(j=>(!geo||(geo==='outros'?!['RJ','remoto_BR_a_validar'].includes(j.triagem):j.triagem===geo))&&match([j.empresa,j.vaga,j.id_vaga,j.portal,j.local]));
        data.sort((a,b)=>String(b.ultima_observacao).localeCompare(String(a.ultima_observacao)));
        for(const j of data.slice(0,limit)){const s=rows?radarState(j,idx):{label:'Diário indisponível',kind:'',r:null};card(list,j.empresa,j.vaga+' · '+j.portal+' · '+j.id_vaga,s.label,s.kind,[j.local||'Local não informado','Geografia: '+words(j.triagem),'Última observação: '+dt(j.ultima_observacao),s.r?.dados?.observacao],j.link);}
      }else if(tab==='finops'){
        more.hidden=true;
        if(!state.finops){count.textContent='Consumo indisponível nesta consulta.';return;}
        count.textContent='Últimos 30 dias · somente medições registradas.';
        const budget=node('section',null,'ops-engine');budget.append(node('h3','Orçamento de execução'));
        const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'USD',maximumFractionDigits:6});
        if(!state.budget)budget.append(node('p','Orçamento indisponível nesta consulta.','faint small'));
        else if(!state.budget.length)budget.append(node('p','Nenhum orçamento interno configurado. Novos executores integrados ao controle ficam bloqueados por padrão.','faint small'));
        else{const x=state.budget[0];budget.append(node('p','Mês UTC: '+x.mes.slice(0,7)+' · '+(x.ativo?'Ativo':'Inativo'),'faint small'));
         const ks=node('div',null,'ops-kpis');for(const [label,val] of [['Limite',money(x.limite_usd)],['Reservado',money(x.reservado_usd)],['Conciliado',money(x.conciliado_usd)],['Disponível',money(x.disponivel_usd)]]){const k=node('div',null,'kpi');k.append(node('b',val),node('span',label));ks.append(k);}budget.append(ks,node('p','Operações reservadas: '+x.reservas_ativas+' · limite simultâneo: '+x.max_simultaneas,'faint small'));}
        budget.append(node('p','Controle interno em USD, não cobrança do assinante. Ainda não integrado aos provedores ou agentes legados.','faint small'));list.append(budget);
        const metrics={tempo_reserva_seg:'Tempo de reserva (s)',tempo_navegador_seg:'Tempo de navegador (s)',tokens_entrada:'Tokens de entrada',tokens_saida:'Tokens de saída',bytes_transferidos:'Bytes transferidos',operacoes_cofre:'Operações de cofre',minutos_runner:'Minutos de runner',custo_usd:'Custo faturado (US$)'};
        const components={analista:'Analista',executor:'Executor',supervisor:'Supervisor',navegador:'Navegador',cofre:'Cofre',radar:'Radar',orquestrador:'Orquestrador',push:'Push'};
        const rows=state.finops.filter(x=>match([components[x.componente],metrics[x.metrica],x.origem]));
        list.append(node('p','Tempo reservado não equivale a tempo de IA faturado. Ausência de medição não significa custo zero.','faint small'));
        for(const x of rows){const value=Number(x.quantidade);card(list,components[x.componente]||words(x.componente),metrics[x.metrica]||words(x.metrica),Number.isFinite(value)?value.toLocaleString('pt-BR',{maximumFractionDigits:4}):'—','analise',['Origem: '+words(x.origem),x.eventos+' evento(s)'],null);}
        if(!rows.length)list.append(node('div','Nenhuma medição registrada neste período.','vazio'));
        if(!state.finops.some(x=>x.metrica==='custo_usd'))list.append(node('p','Faturamento de provedores ainda não integrado; não há valor monetário aferido.','faint small'));
        return;
      }else if(tab==='motor'){
        if(!state.queue){count.textContent='Fila persistente ainda não disponível para esta conta.';more.hidden=true;return;}
        const lookup=new Map((state.radar||[]).map(j=>[j.source_key,j]));
        const pre=new Map();for(const x of state.prechecks||[]){if(!pre.has(x.source_key))pre.set(x.source_key,x);}
        const labels={pendente:'Aguardando análise',em_analise:'Reservada para análise',concluida:'Análise registrada',esgotada:'Tentativas esgotadas',superada:'Superada / conciliada'};
        data=state.queue.filter(x=>{const j=lookup.get(x.source_key);return match([j?.empresa,j?.vaga,j?.id_vaga,x.source_key,x.estado]);});
        for(const x of data.slice(0,limit)){const j=lookup.get(x.source_key);card(list,j?.empresa||'Anúncio',j?.vaga||x.source_key,labels[x.estado]||words(x.estado),x.estado==='esgotada'?'acao':'analise',['Prioridade '+x.prioridade+' · '+x.tentativas+' tentativa(s)',x.resultado?words(x.resultado):'',x.estado==='pendente'?'Disponível a partir de: '+dt(x.disponivel_em):'Atualização: '+dt(x.atualizado_em),pre.has(x.source_key)?'Evidência preliminar ('+dt(pre.get(x.source_key).observado_em)+'): '+pre.get(x.source_key).resumo:''],j?.link);}
      }else if(tab==='fila'){
        if(!allLots){count.textContent='Eventos indisponíveis.';more.hidden=true;return;}
        data=allLots.filter(x=>match([x.e.dados.empresa,x.e.dados.vaga,x.e.dados.lote_id,x.r?.empresa,x.r?.vaga,x.r?.id_vaga]));
        for(const x of data.slice(0,limit)){const d=x.e.dados,p=x.p?.dados||{},label=x.p?(p.resultado?words(p.resultado):'Iniciada'):'Atribuída · sem resultado';card(list,d.empresa||x.r?.empresa,d.vaga||x.r?.vaga,label,p.resultado==='enviada_comprovada'?'avancou':'analise',['Lote '+d.lote_id+' · ordem '+d.ordem+' · '+words(d.prioridade),p.motivo||d.motivo_prioridade,p.proxima_acao,p.id_candidatura?'ID candidatura: '+p.id_candidatura:'',x.p?'Atualização: '+dt(x.p.created_at):'Atribuição: '+dt(x.e.created_at)],d.link||x.r?.evidencia_url);}
      }else{
        if(!rows){count.textContent='Diário indisponível.';more.hidden=true;return;}
        data=(tab==='descartadas'?dis:tab==='repescagem'?review:rows.filter(r=>!isSent(r))).filter(r=>match([r.empresa,r.vaga,r.id_vaga,r.status,r.dados?.observacao]));
        data.sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)));
        for(const r of data.slice(0,limit)){
          const rep=r.dados?.repescagem,dec=r.dados?.decisao_salarial;
          card(list,r.empresa,r.vaga+' · '+r.plataforma+' · '+(r.id_vaga||'ID não informado'),words(r.status),isDiscarded(r)?'encerrada':'acao',[r.dados?.observacao,r.dados?.proxima_acao,tab==='repescagem'?reason(r):'',rep?.proxima_revisao?'Próxima revisão: '+dt(rep.proxima_revisao):'',rep?.ultima_revisao?'Última revisão: '+dt(rep.ultima_revisao):'',dec?.valor_sugerido!=null?'Pretensão sugerida: '+dec.valor_sugerido+' '+(dec.moeda||'')+' · '+(dec.regime||''):''],r.evidencia_url);
        }
      }
      count.textContent=data.length+' registros nesta visão'+(tab==='motor'?' · tarefas de pré-triagem, não envios.':tab==='repescagem'?' · candidatos a reavaliação, não novas inscrições.':tab==='fila'?' · atribuições registradas, não total de envios.':'.');
      if(!data.length)list.append(node('div',tab==='fila'?'Nenhum lote registrado nesta consulta.':'Nenhum registro com este filtro.','vazio'));more.hidden=data.length<=limit;
    }
    search.oninput=()=>{query=search.value;limit=30;paint();};region.onchange=()=>{geo=region.value;limit=30;paint();};paint();
  }
  return {load,mount,clear,reason,indexRows,radarState,lots,isDiscarded,isSent};
})();
