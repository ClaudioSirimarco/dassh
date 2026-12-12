/* Talent Match — decisões explícitas autenticadas */
window.TalentMatch = (function makeMatch(){
  'use strict';
  const endpoint='/rest/v1/talent_match_decisoes';
  const n=(tag,t,cls)=>{const x=document.createElement(tag);if(t!=null)x.textContent=String(t);if(cls)x.className=cls;return x;};
  const btn=(t,cls,fn)=>{const b=n('button',t,cls);b.type='button';b.onclick=fn;return b;};
  function latest(rows){const m=new Map();for(const r of rows){const p=m.get(r.source_key);if(!p||String(r.criado_em)>String(p.criado_em)||(r.criado_em===p.criado_em&&String(r.decision_id)>String(p.decision_id)))m.set(r.source_key,r);}return m;}
  function eligible(rows,decisions,reason){return rows.filter(r=>reason(r)&&r.id_vaga&&(!decisions.has(r.source_key)||decisions.get(r.source_key).decisao==='desfazer')).sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)));}
  function gesture(dx,dy,width=360){if(Math.abs(dx)>Math.max(65,Math.min(125,width*.25))&&Math.abs(dx)>Math.abs(dy)*1.2)return dx>0?'repescar':'descartar';if(dy< -80&&Math.abs(dy)>Math.abs(dx)*1.2)return 'detalhes';return '';}
  let mounted=null,stopActive=null;
  function isMounted(host){return mounted===host;}
  function stop(){if(stopActive)stopActive();}
  async function start(session,nuvem,host,reauth){
    stop();mounted=host;let closed=false,busy=true,pending=null,history=[],all=[],decisions=new Map(),queue=[],card=null,nextCard=null,dialog=null;
    const shell=n('div',null,'tm-shell');shell.setAttribute('aria-label','Talent Match');
    const page=n('div',null,'tm-page'),head=n('header',null,'tm-head'),brand=n('div',null,'tm-brand');
    brand.append(n('h1','Match'));const undoBtn=btn('↶','btn tm-undo-icon',undo);undoBtn.title='Desfazer última escolha';undoBtn.setAttribute('aria-label','Desfazer última escolha');undoBtn.hidden=true;head.append(brand,undoBtn);page.append(head);
    const stage=n('div',null,'tm-stage'),foot=n('div',null,'tm-foot'),msg=n('p','Carregando suas oportunidades…','tm-message');msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');page.append(stage,foot,msg);shell.append(page);host.replaceChildren(shell);
    function close(){closed=true;if(dialog){dialog.close();dialog.remove();dialog=null;}document.removeEventListener('keydown',keys);shell.remove();if(mounted===host){mounted=null;stopActive=null;}}
    stopActive=close;
    function sessionMessage(){if(!foot.querySelector('.tm-reauth'))foot.append(btn('Entrar novamente','btn ink tm-reauth',reauth));}
    async function paged(path){let a=[];for(let o=0;o<10000;o+=500){const x=await nuvem('GET',path+'&limit=500&offset='+o,undefined,session.access_token);if(!Array.isArray(x))throw Error('Resposta inválida');a.push(...x);if(x.length<500)return a;}throw Error('Limite de consulta atingido; tente novamente.');}
    function controls(){foot.replaceChildren();const a=btn('×  Descartar','btn tm-action tm-no',()=>choose('descartar')),b=btn('♥  Repescar','btn lime tm-action tm-yes',()=>choose('repescar'));a.disabled=b.disabled=busy||!queue.length||!!pending;undoBtn.hidden=!history.length;undoBtn.disabled=busy||!history.length||!!pending;const row=n('div',null,'tm-actions');row.append(a,b);foot.append(row);if(pending&&!busy)foot.append(btn('Tentar confirmar gravação','btn ink',()=>persist(pending)));}
    function render(){
      if(closed)return;stage.replaceChildren();const selected=[...decisions.values()].filter(x=>x.decisao==='repescar').length,discarded=[...decisions.values()].filter(x=>x.decisao==='descartar').length;
      const meter=n('div',null,'tm-meter');meter.append(n('span',queue.length+' para revisar'),n('span',selected+' repescadas · '+discarded+' descartadas'));stage.append(meter);
      const r=queue[0];if(!r){stage.append(n('div','Você revisou todas as oportunidades disponíveis nesta consulta.','tm-empty'));card=null;controls();return;}
      const stack=n('div',null,'tm-stack');nextCard=null;
      const next=queue[1];if(next){nextCard=n('article',null,'tm-card tm-next');nextCard.setAttribute('aria-hidden','true');nextCard.append(n('div','PRÓXIMA OPORTUNIDADE','tm-eyebrow'),n('div',next.empresa,'tm-company'),n('h2',next.vaga),n('div',next.plataforma||'','tm-meta'));stack.append(nextCard);}
      card=n('article',null,'tm-card');card.tabIndex=0;card.setAttribute('aria-label',r.empresa+' — '+r.vaga);const mark=n('span','', 'tm-stamp');mark.hidden=true;card.append(mark);
      card.append(n('div','OPORTUNIDADE PARA REVISÃO','tm-eyebrow'),n('div',r.empresa,'tm-company'),n('h2',r.vaga),n('div',`${r.plataforma||'Portal não informado'} · ${r.id_vaga||'ID não informado'}`,'tm-meta'));
      const why=n('section',null,'tm-why');why.append(n('div','POR QUE PAROU','tm-eyebrow'),n('p',r.dados?.observacao||window.TalentOps.reason(r)||'Motivo não informado'));card.append(why);
      const salary=r.dados?.decisao_salarial;const tags=n('div',null,'tm-tags');tags.append(n('span',String(r.status||'').replace(/_/g,' '),'tag'));if(salary?.valor_sugerido!=null)tags.append(n('span','Pretensão: '+salary.valor_sugerido+' '+(salary.moeda||'')+' '+(salary.regime||''),'tag'));else if(r.dados?.regime)tags.append(n('span',r.dados.regime,'tag'));card.append(tags);
      const more=btn('↑ Ver detalhes','btn tm-detailbtn',()=>openDetails(r));card.append(more);stack.append(card);stage.append(stack);
      let drag=null;
      card.onpointerdown=e=>{if(busy||pending||dialog?.open||e.button!==0||e.target.closest('button,a'))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};card.setPointerCapture(e.pointerId);card.classList.add('tm-drag');};
      card.onpointermove=e=>{
        if(!drag||drag.id!==e.pointerId)return;
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y,progress=Math.min(1,Math.abs(dx)/Math.max(100,card.offsetWidth*.45));
        card.style.transform='translate3d('+dx+'px,'+Math.max(-60,Math.min(60,dy*.38))+'px,0) rotate('+Math.max(-24,Math.min(24,dx/9))+'deg)';
        card.style.opacity=String(1-progress*.12);
        if(nextCard){nextCard.style.transform='translateY('+((1-progress)*13)+'px) scale('+(0.95+progress*.05)+')';nextCard.style.opacity=String(.76+progress*.24);}
        mark.hidden=Math.abs(dx)<28;mark.textContent=dx>0?'REPESCAR':'DESCARTAR';mark.className='tm-stamp '+(dx>0?'yes':'no');mark.style.opacity=String(Math.min(1,Math.abs(dx)/90));
      };
      function resetCard(){if(card){card.classList.remove('tm-drag','tm-exit');card.style.transform='';card.style.opacity='';mark.hidden=true;}if(nextCard){nextCard.style.transform='';nextCard.style.opacity='';}}
      function end(e,cancel){
        if(!drag||drag.id!==e.pointerId)return;
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y,action=cancel?'':gesture(dx,dy,card.offsetWidth);
        drag=null;card.classList.remove('tm-drag');
        if(action==='detalhes'){resetCard();openDetails(r);}
        else if(action)choose(action);
        else resetCard();
      }
      card.onpointerup=e=>end(e,false);card.onpointercancel=e=>end(e,true);controls();
    }
    function keys(e){if(closed||host.hidden||dialog?.open||busy||pending||e.target.closest('a,input,textarea,select,button'))return;if(e.key==='ArrowLeft'){e.preventDefault();choose('descartar');}else if(e.key==='ArrowRight'){e.preventDefault();choose('repescar');}else if(e.key==='ArrowUp'&&queue.length){e.preventDefault();openDetails(queue[0]);}}
    function openDetails(r){
      if(closed||!r||dialog?.open)return;
      const d=n('dialog',null,'tm-dialog');dialog=d;
      const title=n('h2',r.vaga);title.id='tm-detail-title';d.setAttribute('aria-labelledby',title.id);
      const top=n('div',null,'tm-dialog-head');top.append(n('strong',r.empresa),btn('Fechar','btn peq',()=>d.close()));d.append(top,title,n('p',r.plataforma||'','faint'),n('h3','Por que parou'),n('p',r.dados?.observacao||window.TalentOps.reason(r)||'Motivo não informado'),n('h3','Próxima ação'),n('p',r.dados?.proxima_acao||'O analista deverá revalidar a vaga, os requisitos e o histórico antes de atribuí-la.'));
      if(typeof r.evidencia_url==='string'&&/^https:\/\//i.test(r.evidencia_url)){const a=n('a','Abrir anúncio ou evidência','btn peq');a.href=r.evidencia_url;a.target='_blank';a.rel='noopener noreferrer';d.append(a);}
      d.addEventListener('close',()=>{d.remove();if(dialog===d)dialog=null;});document.body.append(d);d.showModal();
    }
    document.addEventListener('keydown',keys);
    function choose(action){if(busy||pending||!queue.length)return;const r=queue[0];if(action==='descartar'||action==='repescar'){pending={decision_id:crypto.randomUUID(),source_key:r.source_key,decisao:action};persist(pending);}}
    function undo(){if(busy||pending||!history.length)return;const r=history[history.length-1];pending={decision_id:crypto.randomUUID(),source_key:r.source_key,decisao:'desfazer'};persist(pending);}
    async function persist(p){
      if(closed||busy)return;
      if(Date.now()>=session.expira){msg.textContent='Sua sessão expirou. Entre novamente para verificar a decisão.';sessionMessage();return;}
      busy=true;controls();msg.textContent='Gravando sua decisão…';
      const outgoing=card;
      const animate=outgoing&&p.decisao!=='desfazer'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
      const motion=animate?new Promise(resolve=>{outgoing.classList.add('tm-exit');const sign=p.decisao==='repescar'?1:-1;requestAnimationFrame(()=>{outgoing.style.transform='translate3d('+sign*(window.innerWidth+outgoing.offsetWidth)+'px,24px,0) rotate('+sign*28+'deg)';outgoing.style.opacity='0';if(nextCard){nextCard.style.transform='translateY(0) scale(1)';nextCard.style.opacity='1';}});setTimeout(resolve,300);}):Promise.resolve();
      try{
        let result;try{result=await nuvem('POST',endpoint,p,session.access_token,{Prefer:'return=representation'});}catch(e){
          // Se a resposta de rede se perdeu, confirmar o MESMO identificador, sem nova decisão.
          result=await nuvem('GET',endpoint+'?select=decision_id,source_key,decisao,criado_em&decision_id=eq.'+encodeURIComponent(p.decision_id),undefined,session.access_token);
          if(!Array.isArray(result)||!result.length)throw e;
        }
        const saved=Array.isArray(result)&&result.find(x=>x.decision_id===p.decision_id&&x.source_key===p.source_key&&x.decisao===p.decisao);
        if(!saved)throw Error('O servidor não confirmou a gravação.');
        await motion;if(closed)return;decisions.set(p.source_key,saved);if(p.decisao==='desfazer')history.pop();else history.push(saved);
        pending=null;queue=eligible(all,decisions,window.TalentOps.reason);msg.textContent=p.decisao==='repescar'?'Solicitação registrada para o analista. Nenhuma inscrição foi enviada.':p.decisao==='descartar'?'Descarte registrado.':'Decisão desfeita para futuras triagens; não cancela candidatura já iniciada.';
        busy=false;render();
      }catch(e){await motion;if(closed)return;busy=false;render();msg.textContent='Não foi possível confirmar a gravação. Tente novamente; a escolha ainda não foi confirmada.';if(e.status===401||e.status===403||Date.now()>=session.expira)sessionMessage();}
    }
    try{
      const [r,d]=await Promise.all([paged('/rest/v1/talent_cloud_registros?select=source_key,empresa,vaga,plataforma,id_vaga,status,evidencia_url,dados,updated_at&order=source_key.asc'),paged(endpoint+'?select=decision_id,source_key,decisao,criado_em&order=criado_em.asc,decision_id.asc')]);if(closed)return;
      all=r;decisions=latest(d);queue=eligible(all,decisions,window.TalentOps.reason);busy=false;msg.textContent='Deslize ← descartar · → repescar · ↑ detalhes.';render();
    }catch(e){if(closed)return;busy=false;msg.textContent='Não foi possível consultar as oportunidades. Volte e autentique novamente.';stage.append(n('div','Consulta indisponível','tm-empty'));sessionMessage();}
  }
  return {start,stop,isMounted,latest,eligible,gesture};
})();
