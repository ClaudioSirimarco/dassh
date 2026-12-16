/* Perguntas do candidato: respostas privadas, confirmadas e vinculadas ao registro. */
window.TalentQuestions=(()=>{
 const n=(tag,t,cls)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e};
 const endpoint='/rest/v1/talent_respostas_candidato';
 const key=(s,p)=>JSON.stringify([s,p]);
 const exclusive=v=>/^(Nenhum(a)? (desses|dessas)|Não tenho certeza)$/i.test(v);
 function choose(old,v,multi){if(!multi)return [v];if(old.includes(v))return old.filter(x=>x!==v);return exclusive(v)?[v]:[...old.filter(x=>!exclusive(x)),v];}
 function pending(rows){return (rows||[]).flatMap(r=>(Array.isArray(r.dados?.pendencias_candidato)?r.dados.pendencias_candidato:[]).filter(p=>p.status==='aguardando'&&typeof p.pergunta_id==='string').map(p=>({r,p}))).sort((a,b)=>(a.p.prazo||'9999').localeCompare(b.p.prazo||'9999'));}
 // [frente D] Perguntas novas (talent_perguntas, PLANO §2.7): funções puras testadas em Node.
 const RPC_RESPONDER='/rest/v1/rpc/talent_pergunta_responder';
 const ESCOPO={global:['Vale para todas as vagas','Gravamos como resposta padrão: o robô usa em todas as próximas inscrições.'],perfil:['Ajusta a sua busca','A resposta entra numa nova revisão do seu perfil.'],vaga:['Só para esta vaga','A resposta vale apenas para esta inscrição.']};
 const escopo=e=>ESCOPO[e]?e:'vaga';
 function normalizarOpcoes(op){
  let a=op;if(typeof a==='string'){try{a=JSON.parse(a);}catch(_){a=a.split(/[;\n]/);}}
  if(a&&!Array.isArray(a)&&typeof a==='object')a=Object.entries(a).map(([valor,rotulo])=>({valor,rotulo}));
  const out=[],seen=new Set();
  for(const x of Array.isArray(a)?a:[]){const v=typeof x==='object'&&x?(x.valor??x.value??x.id??x.rotulo??x.label):x,r=typeof x==='object'&&x?(x.rotulo??x.label??x.texto??v):x;const vs=String(v??'').trim(),rs=String(r??'').trim();if(vs&&!seen.has(vs)){seen.add(vs);out.push({valor:vs,rotulo:rs||vs});}if(out.length>=40)break;}
  return out;
 }
 function numeroBR(v){if(typeof v==='number')return Number.isFinite(v)?v:NaN;let t=String(v??'').replace(/[^\d.,-]/g,'');if(!t)return NaN;if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');else if(/^-?\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');const x=Number(t);return Number.isFinite(x)?x:NaN;}
 function normalizarResposta(tipo,valor,opcoes){
  const ops=normalizarOpcoes(opcoes).map(o=>o.valor);
  if(tipo==='escolha'){const v=String(valor??'').trim();if(!v)return {ok:false,erro:'Escolha uma opção.'};if(ops.length&&!ops.includes(v))return {ok:false,erro:'Opção inválida.'};return {ok:true,valor:v};}
  if(tipo==='multipla'){const v=[...new Set((Array.isArray(valor)?valor:[valor]).map(x=>String(x??'').trim()).filter(Boolean))];if(!v.length)return {ok:false,erro:'Marque pelo menos uma opção.'};if(ops.length&&v.some(x=>!ops.includes(x)))return {ok:false,erro:'Opção inválida.'};return {ok:true,valor:v};}
  if(tipo==='numero'){const x=numeroBR(valor);if(!Number.isFinite(x))return {ok:false,erro:'Digite um número.'};if(x<0)return {ok:false,erro:'Use um número positivo.'};return {ok:true,valor:x};}
  const t=String(valor??'').replace(/\s+$/,'').trim();if(!t)return {ok:false,erro:'Escreva sua resposta.'};return {ok:true,valor:t.slice(0,2000)};
 }
 const chaveNova=q=>'q:'+q.pergunta_id+'|'+(q.contexto?.source_key||'');
 function garantirCss(){if(document.querySelector('link[href*="escolha.css"]'))return;const l=document.createElement('link');l.rel='stylesheet';l.href='escolha.css?v=1';document.head.append(l);}
 let stop=null,seenAccount=null,seenOpen=null;
 function clear(reset=false){if(stop)stop();stop=null;if(reset){seenAccount=null;seenOpen=null;}}
 async function mount(host,session,api,reauth){
  clear();if(seenAccount!==session?.user_id){seenAccount=session?.user_id;seenOpen=null;}let closed=false,timer=null,loading=false,dirty=false,sending=false,signature=null,latestOpen=new Set();stop=()=>{closed=true;clearInterval(timer);};
  const title=n('h2','Responda aos agentes'),summary=n('p','Consultando pendências…','faint small'),list=n('div',null,'tq-list'),refresh=n('button','Atualizar','btn peq');refresh.type='button';
  const novasBox=n('section',null,'tq-novas'),novasList=n('div',null,'tq-list');novasBox.hidden=true;novasBox.append(n('h3','Perguntas para você','tq-novas-titulo'),novasList);
  const novasCards=new Map(),respondendo=new Set();let novasAbertas=[];garantirCss();
  host.replaceChildren(title,summary,refresh,novasBox,list);
  const valid=()=>!closed&&host.isConnected;
  const request=(method,url,body,extra)=>api(method,url,body,session.access_token,extra);
  if(!session){summary.textContent='Entre com sua conta para responder às perguntas.';refresh.textContent='Entrar';refresh.onclick=reauth;return;}
  async function applyCount(){
   if(!valid())return;
   const open=latestOpen.size,badge=document.querySelector('[data-s="fazer"] .tq-badge');
   if(badge){badge.textContent=open||'';badge.hidden=!open;}
   const home=document.getElementById('app-pending-count');if(home)home.textContent=String(open);
   if(typeof Notification==='undefined'||Notification.permission!=='granted')return;
   try{if(typeof navigator.setAppBadge==='function')await navigator.setAppBadge(open);}catch(_){}
  }
  function cardNova(q){
   const k=chaveNova(q),tipo=['escolha','multipla','texto','numero'].includes(q.tipo)?q.tipo:'texto',esc=escopo(q.escopo),ctx=q.contexto&&typeof q.contexto==='object'?q.contexto:{};
   const card=n('article',null,'tq-card tq-nova');card.dataset.k=k;
   const badge=n('span',ESCOPO[esc][0],'tq-escopo tq-escopo-'+esc);card.append(badge,n('p',q.texto||'Pergunta sem texto','tq-label'));
   const onde=[ctx.empresa,ctx.vaga,ctx.portal].filter(x=>typeof x==='string'&&x.trim()).join(' · ');if(esc==='vaga'&&onde)card.append(n('p',onde,'faint small'));
   if(typeof ctx.texto_original==='string'&&ctx.texto_original.trim()&&ctx.texto_original.trim()!==String(q.texto||'').trim())card.append(n('p','Como o portal perguntou: “'+ctx.texto_original.trim().slice(0,300)+'”','faint small'));
   const ops=normalizarOpcoes(q.opcoes);let valor=tipo==='multipla'?[]:'';
   if((tipo==='escolha'||tipo==='multipla')&&ops.length){
    const choices=n('div',null,'tq-choices'),bs=[];
    for(const o of ops){const b=n('button',o.rotulo,'tq-option');b.type='button';b.onclick=()=>{valor=tipo==='multipla'?choose(valor,o.valor,true):o.valor;paint();};bs.push([b,o.valor]);choices.append(b);}
    const paint=()=>{for(const [b,v] of bs)b.setAttribute('aria-pressed',String(tipo==='multipla'?valor.includes(v):valor===v));};paint();card.append(choices);
   }else if(tipo==='numero'){const i=n('input',null,'campo tq-num');i.type='text';i.inputMode='decimal';i.placeholder='Ex.: 9.000';i.setAttribute('aria-label',q.texto||'Resposta');i.oninput=()=>{valor=i.value;};card.append(i);}
   else{const t=n('textarea',null,'campo');t.rows=2;t.maxLength=2000;t.placeholder='Sua resposta';t.setAttribute('aria-label',q.texto||'Resposta');t.oninput=()=>{valor=t.value;};card.append(t);}
   const save=n('button','Responder','btn lime'),status=n('p','','faint small');save.type='button';status.setAttribute('role','status');
   card.append(n('p',ESCOPO[esc][1],'faint small tq-escopo-nota'),save,status);
   save.onclick=async()=>{
    if(respondendo.has(k))return;const r=normalizarResposta(tipo,valor,q.opcoes);if(!r.ok){status.textContent=r.erro;return;}
    if(Date.now()>=session.expira){status.textContent='Sessão expirada. Entre novamente.';return;}
    // Otimista: some da lista na hora; volta com o motivo se o banco recusar.
    respondendo.add(k);status.textContent='';card.classList.add('tq-saindo');latestOpen.delete(k);seenOpen?.delete(k);applyCount();paintNovas();
    const sumir=setTimeout(()=>{card.hidden=true;},matchMedia('(prefers-reduced-motion: reduce)').matches?0:260);
    try{await request('POST',RPC_RESPONDER,{p_pergunta_id:q.pergunta_id,p_resposta:{valor:r.valor}});if(!valid())return;novasCards.delete(k);novasAbertas=novasAbertas.filter(x=>chaveNova(x)!==k);card.remove();summary.dataset.ok='1';paintNovas();status.textContent='';}
    catch(e){clearTimeout(sumir);if(!valid())return;card.hidden=false;card.classList.remove('tq-saindo');latestOpen.add(k);seenOpen?.add(k);applyCount();paintNovas();status.textContent=e?.status===401||e?.status===403?'Sessão expirada. Entre novamente e responda de novo.':'Não foi possível gravar agora. Sua resposta continua aqui; tente de novo.';}
    finally{respondendo.delete(k);}
   };
   return card;
  }
  function paintNovas(){const vis=novasAbertas.filter(q=>!respondendo.has(chaveNova(q))).length;novasBox.hidden=!novasAbertas.length;novasBox.firstChild.textContent=vis?'Perguntas para você ('+vis+')':'Perguntas para você';}
  // Atualiza no lugar: mantém os cartões existentes (e o que já foi digitado), só entra o novo e sai o que fechou.
  function syncNovas(lista){
   novasAbertas=lista;const keys=new Set(lista.map(chaveNova));
   for(const [k,c] of novasCards)if(!keys.has(k)&&!respondendo.has(k)&&!c.contains(document.activeElement)){c.remove();novasCards.delete(k);}
   for(const q of lista){const k=chaveNova(q);if(!novasCards.has(k)){const c=cardNova(q);novasCards.set(k,c);novasList.append(c);}}
   paintNovas();
  }
  async function loadNovas(){
   try{const a=await request('GET','/rest/v1/talent_perguntas?select=pergunta_id,texto,tipo,opcoes,escopo,contexto,estado,criado_em&estado=eq.aberta&order=criado_em.asc&limit=200');if(!Array.isArray(a))return null;return a.filter(q=>q&&typeof q.pergunta_id==='string');}
   catch(e){return null;}
  }
  async function load(force=false){
   if(!valid()||loading||sending)return;
   if(Date.now()>=session.expira){summary.textContent='Sessão expirada. Entre novamente.';refresh.textContent='Entrar';refresh.onclick=reauth;return;}
   loading=true;
   try{
    const novasP=loadNovas();
    const [rows,answers]=await Promise.all([request('GET','/rest/v1/talent_cloud_registros?select=source_key,empresa,vaga,dados&dados->pendencias_candidato=not.is.null&limit=500'),request('GET',endpoint+'?select=source_key,pergunta_id,resposta,criado_em,resposta_id&order=criado_em.desc,resposta_id.desc&limit=1000')]);
    const novas=await novasP;
    if(!valid())return;if(!Array.isArray(rows)||!Array.isArray(answers))throw Error();
    if(novas)syncNovas(novas);
    const questions=pending(rows),latest=new Map();
    for(const a of answers){const k=key(a.source_key,a.pergunta_id);if(!latest.has(k))latest.set(k,a);}
    latestOpen=new Set(questions.filter(({r,p})=>!latest.has(key(r.source_key,p.pergunta_id))).map(({r,p})=>key(r.source_key,p.pergunta_id)));
    const antigas=latestOpen.size;for(const q of novasAbertas){const k=chaveNova(q);if(!respondendo.has(k))latestOpen.add(k);}
    const open=latestOpen.size;
    summary.textContent=open+' aguardando sua resposta · '+(questions.length-antigas)+' respondidas, aguardando análise'+(rows.length===500||answers.length===1000?' · consulta parcial':'');
    const added=seenOpen===null?0:[...latestOpen].filter(k=>!seenOpen.has(k)).length;
    seenOpen=new Set(latestOpen);
    const info=document.getElementById('app-pending-text');
    if(info){
      info.textContent=open===1?'pergunta pendente':'perguntas pendentes';
      document.getElementById('app-open-tasks').hidden=!open;
    }
    await applyCount();
    if(added&&valid()&&typeof Notification!=='undefined'&&Notification.permission==='granted'&&navigator.serviceWorker){
      try{const reg=await navigator.serviceWorker.getRegistration();if(reg&&valid())await reg.showNotification('DASSH Talent',{body:added===1?'Nova pergunta dos agentes. Abra a aba Fazer para responder.':added+' novas perguntas dos agentes. Abra a aba Fazer para responder.',tag:'talent-perguntas',data:{talent:'fazer'}});}catch(_){}
    }
    const sig=JSON.stringify([questions,answers]);if(!force&&sig===signature)return;
    if(dirty&&!force)return;signature=sig;list.replaceChildren();dirty=false;
    const mobile=document.body.classList.contains('mobile-product');const ordered=mobile?[...questions].sort((a,b)=>Number(latest.has(key(a.r.source_key,a.p.pergunta_id)))-Number(latest.has(key(b.r.source_key,b.p.pergunta_id)))):questions;
    for(const {r,p} of ordered){
     const card=n('article',null,'tq-card'),answer=latest.get(key(r.source_key,p.pergunta_id));
     card.append(n('b',r.empresa),n('p',r.vaga,'small'),n('p',p.prazo?'Prazo informado: '+p.prazo:'Prazo não informado','faint small'));
     if(p.link&&/^https:\/\//i.test(p.link)){const a=n('a','Ver anúncio','small');a.href=p.link;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
     const fields=Array.isArray(p.campos)&&p.campos.length?p.campos:[{id:'resposta',label:p.pergunta,tipo:Array.isArray(p.opcoes)&&p.opcoes.length?'single':'text',opcoes:p.opcoes}];
     const values={};const status=n('p',answer?'Resposta registrada. O agente precisa verificar e retomar.':'','faint small');status.setAttribute('role','status');
     for(const f of fields){
      if(typeof f.id!=='string'||!f.id||!['multi','single','text'].includes(f.tipo))continue;
      const group=n('div',null,'tq-field');group.append(n('p',f.label||p.pergunta,'tq-label'));card.append(group);
      const prev=answer?.resposta?.[f.id];values[f.id]=f.tipo==='text'?(typeof prev==='string'?prev:''):(Array.isArray(prev)?prev:[]);
      if(f.tipo==='text'||!Array.isArray(f.opcoes)||!f.opcoes.length){
       values[f.id]=typeof prev==='string'?prev:'';
       const t=n('textarea',null,'campo');t.rows=2;t.maxLength=2000;t.value=values[f.id];t.placeholder='Sua resposta';t.oninput=()=>{dirty=true;values[f.id]=t.value;};group.append(t);continue;
      }
      const choices=n('div',null,'tq-choices');group.append(choices);
      const bs=[];for(const option of f.opcoes.filter(x=>typeof x==='string').slice(0,40)){
       const b=n('button',option,'tq-option');b.type='button';bs.push([b,option]);b.onclick=()=>{dirty=true;values[f.id]=choose(values[f.id],option,f.tipo==='multi');paint();};choices.append(b);
      }
      function paint(){for(const [b,v] of bs)b.setAttribute('aria-pressed',String(values[f.id].includes(v)));}paint();
     }
     const save=n('button',answer?'Atualizar resposta':'Confirmar resposta','btn lime');save.type='button';let retry=null;
     save.onclick=async()=>{
      if(sending)return;if(!Object.keys(values).length||Object.values(values).some(v=>Array.isArray(v)?!v.length:!String(v).trim())){status.textContent='Responda todos os campos.';return;}
      const serialized=JSON.stringify(values);if(!retry||retry.json!==serialized)retry={json:serialized,id:crypto.randomUUID()};
      sending=true;save.disabled=true;status.textContent='Gravando sua resposta…';
      const data={source_key:r.source_key,pergunta_id:p.pergunta_id,resposta:JSON.parse(serialized),resposta_id:retry.id};
      try{
       let res;try{res=await request('POST',endpoint,data,{Prefer:'return=representation'});}catch(e){res=await request('GET',endpoint+'?select=resposta_id&resposta_id=eq.'+retry.id);if(!res?.length)throw e;}
       if(!res?.some(x=>x.resposta_id===retry.id))throw Error();
       retry=null;status.textContent='Resposta gravada. Aguardando revisão pelo agente.';save.textContent='Atualizar resposta';dirty=true;signature=null;const k=key(r.source_key,p.pergunta_id);latestOpen.delete(k);seenOpen?.delete(k);await applyCount();
      }catch(e){status.textContent='Não foi possível confirmar a gravação. Tente novamente.';}finally{sending=false;save.disabled=false;}
     };
     card.append(save,status);list.append(card);
    }
    if(!questions.length&&!novasAbertas.length)list.append(n('p','Nenhuma pergunta pendente.','faint'));
    if(mobile&&ordered.length>2){const cards=[...list.children],pager=n('div',null,'app-pager'),prev=n('button','Anterior','btn peq'),next=n('button','Próxima','btn peq'),label=n('span');prev.type=next.type='button';let page=0;const pages=Math.ceil(cards.length/2);function show(){cards.forEach((c,i)=>c.hidden=Math.floor(i/2)!==page);prev.disabled=page===0;next.disabled=page===pages-1;label.textContent='Página '+(page+1)+' de '+pages;}prev.onclick=()=>{page--;show();};next.onclick=()=>{page++;show();};pager.append(prev,label,next);list.append(pager);show();}
   }catch(e){if(valid())summary.textContent='Não foi possível carregar as perguntas.';}finally{loading=false;}
  }
  refresh.onclick=()=>{if(dirty&&!confirm('Atualizar a lista? Alterações ainda não salvas podem ser perdidas.'))return;dirty=false;load(true);};
  await load(true);if(valid())timer=setInterval(()=>{if(!valid()){clearInterval(timer);return;}if(!document.hidden)load();},90000);
 }
 return {mount,clear,pending,choose,normalizarOpcoes,normalizarResposta,numeroBR,chaveNova};
})();