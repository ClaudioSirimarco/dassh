/* Talent piloto: interface de conta independente, sem retrato legado ou envios automáticos. */
window.TalentPilot=(()=>{
 const n=(tag,t,cls)=>{const x=document.createElement(tag);if(t!=null)x.textContent=t;if(cls)x.className=cls;return x};
 let generation=0;
 function stop(){generation++;window.TalentOnboarding?.fechar(true);window.TalentProfile.clear();window.TalentMatch.stop();}
 async function start(root,session,api,exit){
  stop();const id=generation;
  const header=n('header',null,'topo'),line=n('div',null,'cont pilot-top');line.append(window.TalentBrand.logo());
  const logout=n('button','Sair','btn peq');logout.type='button';logout.onclick=()=>{stop();exit();};line.append(logout);header.append(line);
  const main=n('main',null,'cont'),nav=n('nav',null,'abas pilot-nav');nav.setAttribute('aria-label','Seções');nav.style.setProperty('grid-template-columns','repeat(3,minmax(0,1fr))','important');
  root.replaceChildren(header,main,nav);document.body.classList.add('dentro');
  let view=0;
  const tabs=[['inicio','Início'],['radar','Radar'],['perfil','Perfil']];
  const links=tabs.map(([key,label])=>{const b=n('button',label,'pilot-tab');b.type='button';b.onclick=()=>show(key);nav.append(b);return b;});
  const active=()=>id===generation;
  const request=(method,url,body)=>api(method,url,body,session.access_token);
  async function show(key){
   if(links[2].getAttribute('aria-current')==='page'){
    if(key==='perfil'){window.TalentProfile.home();return;}
    if(!window.TalentProfile.canLeave())return;
   }
   const current=++view;window.TalentProfile.clear();window.TalentMatch.stop();
   links.forEach((b,i)=>b.setAttribute('aria-current',tabs[i][0]===key?'page':'false'));
   main.replaceChildren();scrollTo(0,0);
   const visible=()=>active()&&current===view;
   if(Date.now()>=session.expira){main.append(n('p','Sua sessão expirou. Entre novamente.','faint'));return;}
   if(key==='perfil'){window.TalentProfile.mount(main,session,api,exit,()=>{},true);return;}
   if(key==='inicio'){
    const card=n('section',null,'card');card.append(n('h1','Sua carreira, suas regras'),n('p','Acesso antecipado: personalize sua busca, consulte oportunidades e organize seus currículos. As candidaturas são feitas por você no portal da vaga.','faint'));
    const b=n('button','Configurar meu perfil','btn lime grande');b.type='button';b.onclick=()=>show('perfil');card.append(b);main.append(card);
    const r=n('button','Ver oportunidades','btn');r.type='button';r.onclick=()=>show('radar');main.append(r);return;
   }
   main.append(n('h1','Seu radar'),n('p','Seleção inicial pelo seu perfil. Requisitos, distância, regime e disponibilidade ainda precisam ser confirmados.','faint'));
   const status=n('p','Consultando seu perfil…','faint small'),list=n('div',null,'proc');main.append(status,list);
   try{
    const p=await request('GET','/rest/v1/talent_perfil_revisoes?select=revisao&order=criado_em.desc,revisao.desc&limit=1');
    if(!visible())return;
    if(!p?.length){status.textContent='Salve seu perfil primeiro.';const b=n('button','Configurar perfil','btn lime');b.type='button';b.onclick=()=>show('perfil');list.append(b);return;}
    const rows=await request('POST','/rest/v1/rpc/talent_radar_por_perfil?limit=500',{p_user_id:session.user_id});
    if(!visible())return;if(!Array.isArray(rows))throw Error();
    status.textContent=rows.length+(rows.length===500?'+':'')+' oportunidades para análise · não são candidaturas';
    const filter=n('input',null,'campo');filter.type='search';filter.placeholder='Buscar cargo ou empresa';main.insertBefore(filter,list);
    function paint(){list.replaceChildren();const q=filter.value.toLowerCase().trim();const data=rows.filter(r=>[r.vaga,r.empresa,r.local].join(' ').toLowerCase().includes(q));for(const r of data.slice(0,150)){
     const card=n('article',null,'pr'),body=n('div');body.append(n('b',r.empresa),n('div',r.vaga),n('div',[r.local,r.portal].filter(Boolean).join(' · '),'faint'),n('div',r.criterio,'faint small'));card.append(body);
     if(/^https:\/\//i.test(r.link||'')){const a=n('a','Ver anúncio','tag');a.href=r.link;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}list.append(card);}
     if(data.length>150)list.append(n('p','Mostrando 150 resultados; filtre por cargo ou empresa.','faint small'));
     if(!data.length)list.append(n('p','Nenhuma oportunidade nesta seleção ainda. O radar atualiza periodicamente.','faint'));
    }filter.oninput=paint;paint();
   }catch(e){if(visible())status.textContent='Não foi possível carregar sua seleção. Verifique a conexão.';}
  }
  show('inicio');
  // Primeira entrada: configuração inicial por cima. Depois do fim, a tela de baixo recomeça já com os dados.
  window.TalentOnboarding?.talvez(session,api,{piloto:true,aoTerminar:()=>{if(active())show('radar');}});
 }
 return {start,stop};
})();