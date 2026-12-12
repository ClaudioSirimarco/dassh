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
  const isUnconfirmed=r=>!isSent(r)&&!isDiscarded(r);
  const statuses={
    enviada_e_encerrada:'Enviada e encerrada', sem_acao_no_portal:'Sem ação no portal',
    triagem_requisito_nao_confirmado:'Requisito a confirmar', requisito_nao_confirmado:'Requisito a confirmar',
    mapeada_sem_envio:'Mapeada sem envio', triada_sem_envio:'Triada sem envio',
    etapa_verificada:'Etapa verificada', tentativa_sem_recibo:'Tentativa sem recibo',
    aguarda_confirmacao_experiencia:'Experiência a confirmar', acao_do_candidato:'Ação sua',
    formulario_pendente:'Formulário pendente', etapa_pessoal_pendente:'Etapa pessoal pendente',
    anuncio_encerrado:'Anúncio encerrado', anuncio_indisponivel:'Anúncio indisponível',
    triagem_pendente_validacao_portal:'Validação pendente no portal',
    aguarda_validacao_historico:'Histórico a conferir', em_andamento:'Em andamento',
    fora_do_recorte_geografico:'Fora da região', contato_recrutador:'Contato do recrutador'
  };
  function statusLabel(r){
    if(r.status==='enviada_e_encerrada')return statuses[r.status];
    const state=r.dados?.acompanhamento_atual?.estado;
    if(isSent(r))return state==='aguardando_rh'?'Aguardando RH':'Envio confirmado';
    if(state==='processo_existente_sem_novo_envio')return 'Processo existente sem novo envio';
    const text=words(r.status);
    return statuses[r.status]||text.charAt(0).toUpperCase()+text.slice(1)||'Situação não informada';
  }
  function followUp(r){
    const a=r.dados?.acompanhamento_atual;
    return [a?.verificado_em?'Verificado em '+dt(a.verificado_em):'',
      a?.acao_candidato===false?'Nenhuma ação necessária neste momento.':'',
      r.dados?.proxima_acao].filter(Boolean);
  }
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
  let generation=0,state={radar:null,events:null,errors:[],at:'',partial:false},tab='radar',query='',geo='',limit=30;
  function clear(){generation++;state={radar:null,events:null,errors:[],at:'',partial:false};tab='radar';query='';geo='';limit=30;}
  async function pages(nuvem,path,token){
    let rows=[]; const size=500;
    for(let offset=0;offset<10000;offset+=size){const a=await nuvem('GET',path+'&limit='+size+'&offset='+offset,undefined,token);if(!Array.isArray(a))throw Error('Resposta inválida');rows.push(...a);if(a.length<size)return {rows,partial:false};}
    return {rows,partial:true};
  }
  async function load(s,nuvem){
    const g=++generation;state={radar:null,events:null,errors:[],at:'',partial:false};
    const [r,e]=await Promise.allSettled([
      pages(nuvem,'/rest/v1/talent_cloud_radar?select=source_key,portal,empresa,id_vaga,vaga,local,link,triagem,primeira_observacao,ultima_observacao&order=source_key.asc',s.access_token),
      pages(nuvem,'/rest/v1/talent_cloud_eventos?select=source_key,event_key,tipo,dados,created_at&tipo=in.(lote_atribuicao,lote_inicio,lote_resultado,repescagem_revisao)&order=event_key.asc',s.access_token)]);
    if(g!==generation)return;
    if(r.status==='fulfilled'){state.radar=r.value.rows;state.partial||=r.value.partial;}else state.errors.push('Radar indisponível nesta sessão.');
    if(e.status==='fulfilled'){state.events=e.value.rows;state.partial||=e.value.partial;}else state.errors.push('Eventos de operação indisponíveis nesta sessão.');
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
    root.append(node('p','Acompanhe suas oportunidades e atividades. Nenhum anúncio encontrado é somado a candidaturas enviadas.','faint small'));
    if(!state.at){root.append(node('div','Entre com sua conta DASSH para consultar os dados atuais da nuvem. O acesso lembrado por chave abre somente o retrato anterior.','vazio'));return;}
    root.append(node('p','Radar e eventos consultados em '+dt(state.at)+' (Brasília). O diário de candidaturas se atualiza automaticamente na tela inicial.','faint small'));
    for(const err of state.errors)root.append(node('p',err,'erro'));
    if(state.partial||(rows&&rows.length>=1000))root.append(node('p','Limite de leitura atingido: os números desta consulta podem ser parciais.','faint small'));
    if(!rows)root.append(node('p','Diário não consultado: não é possível cruzar anúncios e candidaturas.','faint small'));
    const idx=indexRows(rows||[]),allLots=state.events?lots(state.events,idx):null,review=(rows||[]).filter(reason),dis=(rows||[]).filter(isDiscarded);
    const stats=node('div',null,'ops-kpis');
    for(const [n,v] of [['Anúncios no radar',state.radar?.length],['Atividades registradas',allLots?.length],['Descartes / indisponíveis',rows?dis.length:null],['Para reavaliar',rows?review.length:null]]){
      const k=node('div',null,'kpi');k.append(node('b',v??'—'),node('span',n));stats.append(k);
    }root.append(stats);
    const filters=node('div',null,'filtros'),tabs=[['radar','Radar'],['triagem','Sem envio confirmado'],['enviadas','Enviadas'],['fila','Atividade'],['descartadas','Descartadas'],['repescagem','Repescagem']];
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
      }else if(tab==='enviadas'){
        if(!rows){count.textContent='Histórico indisponível.';more.hidden=true;return;}
        data=rows.filter(isSent).filter(r=>match([r.empresa,r.vaga,r.id_vaga,r.id_candidatura,r.dados?.acompanhamento_atual?.estado]));
        data.sort((a,b)=>String(b.dados?.acompanhamento_atual?.verificado_em||b.data_inscricao||'').localeCompare(String(a.dados?.acompanhamento_atual?.verificado_em||a.data_inscricao||'')));
        for(const r of data.slice(0,limit)){
          card(list,r.empresa,r.vaga,statusLabel(r),r.status==='enviada_e_encerrada'?'encerrada':'avancou',
            [r.data_inscricao?'Inscrição: '+r.data_inscricao:'Data de inscrição não confirmada',
             r.id_candidatura?'ID: '+r.id_candidatura:'', ...followUp(r)],
            r.dados?.acompanhamento_atual?.evidencia_url||r.evidencia_url);
        }
      }else if(tab==='fila'){
        if(!allLots){count.textContent='Eventos indisponíveis.';more.hidden=true;return;}
        data=allLots.filter(x=>match([x.e.dados.empresa,x.e.dados.vaga,x.e.dados.lote_id,x.r?.empresa,x.r?.vaga,x.r?.id_vaga]));
        for(const x of data.slice(0,limit)){const d=x.e.dados,p=x.p?.dados||{},label=x.p?(p.resultado?words(p.resultado):'Iniciada'):'Atribuída · sem resultado';card(list,d.empresa||x.r?.empresa,d.vaga||x.r?.vaga,label,p.resultado==='enviada_comprovada'?'avancou':'analise',['Atividade registrada',p.motivo||d.motivo_prioridade,p.proxima_acao,p.id_candidatura?'ID candidatura: '+p.id_candidatura:'',x.p?'Atualização: '+dt(x.p.created_at):'Atribuição: '+dt(x.e.created_at)],d.link||x.r?.evidencia_url);}
      }else{
        if(!rows){count.textContent='Diário indisponível.';more.hidden=true;return;}
        data=(tab==='descartadas'?dis:tab==='repescagem'?review:rows.filter(isUnconfirmed)).filter(r=>match([r.empresa,r.vaga,r.id_vaga,r.status,r.dados?.observacao]));
        data.sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)));
        for(const r of data.slice(0,limit)){
          const rep=r.dados?.repescagem,dec=r.dados?.decisao_salarial;
          card(list,r.empresa,r.vaga+' · '+r.plataforma+' · '+(r.id_vaga||'ID não informado'),statusLabel(r),isDiscarded(r)?'encerrada':'acao',[r.dados?.observacao,r.dados?.proxima_acao,tab==='repescagem'?reason(r):'',rep?.proxima_revisao?'Próxima revisão: '+dt(rep.proxima_revisao):'',rep?.ultima_revisao?'Última revisão: '+dt(rep.ultima_revisao):'',dec?.valor_sugerido!=null?'Pretensão sugerida: '+dec.valor_sugerido+' '+(dec.moeda||'')+' · '+(dec.regime||''):''],r.evidencia_url);
        }
      }
      count.textContent=data.length+' registros nesta visão'+(tab==='repescagem'?' · candidatos a reavaliação, não novas inscrições.':tab==='fila'?' · atribuições registradas, não total de envios.':'.');
      if(!data.length)list.append(node('div',tab==='fila'?'Nenhum lote registrado nesta consulta.':'Nenhum registro com este filtro.','vazio'));more.hidden=data.length<=limit;
    }
    search.oninput=()=>{query=search.value;limit=30;paint();};region.onchange=()=>{geo=region.value;limit=30;paint();};paint();
  }
  function openSent(root,rows,refresh,openMatch){tab='enviadas';query='';geo='';limit=30;mount(root,rows,refresh,openMatch);}
  return {load,mount,openSent,clear,reason,indexRows,radarState,lots,isDiscarded,isSent,isUnconfirmed,statusLabel,followUp};
})();
