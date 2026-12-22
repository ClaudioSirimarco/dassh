/* Talent para quem envia a própria inscrição: Início, Match, Minhas vagas, Radar e Perfil.
   Aqui nada é enviado por robô: "Quero" guarda a vaga, a pessoa se inscreve no site e conta o que aconteceu.
   Banco: talent_minha_triagem, talent_minhas_vagas e talent_minha_vaga_marcar. Sem elas, Match e Minhas vagas avisam e o Radar segue. */
window.TalentPilot=(()=>{
 'use strict';
 const n=(tag,t,cls)=>{const x=document.createElement(tag);if(t!=null)x.textContent=t;if(cls)x.className=cls;return x};
 const btn=(t,cls,fn)=>{const b=n('button',t,cls);b.type='button';b.onclick=fn;return b;};
 const RPC='/rest/v1/rpc/',POR_PAGINA=8;

 /* ---------- funções puras (testadas em Node) ---------- */
 const ETAPAS=[
  ['quero','Quero me inscrever','Nenhuma vaga guardada','No Match, toque em “Quero” e a vaga aparece aqui com o link do anúncio.'],
  ['inscrita','Já me inscrevi','Nenhuma inscrição marcada','Depois de se inscrever no site da vaga, volte aqui e toque em “Já me inscrevi”.'],
  ['respondida','Com resposta','Nenhuma resposta marcada','Quando a empresa responder, conte aqui para acompanhar tudo num lugar só.'],
  ['desisti','Desisti','Nenhuma desistência','As vagas de que você desistir ficam guardadas aqui, caso mude de ideia.']];
 const RESPOSTAS={entrevista:'Entrevista',teste:'Teste',proposta:'Proposta',negativa:'Não fui selecionado(a)',desistencia:'Saí do processo'};
 const PORTAIS={gupy:'Gupy',lever:'Lever',greenhouse:'Greenhouse',smartrecruiters:'SmartRecruiters',linkedin:'LinkedIn',infojobs:'InfoJobs'};
 const portal=p=>PORTAIS[String(p||'').toLowerCase()]||p||'';
 const link=u=>/^https:\/\//i.test(u||'')?u:'';
 /** Como a vaga fica logo depois do toque, antes de o banco responder. */
 function aplicar(item,acao,hoje){
  const x={...item,mudou_em:new Date().toISOString()};
  if(acao==='quero')return {...x,etapa:'quero',resposta:null,inscrita_em:null};
  if(acao==='inscrevi')return {...x,etapa:'inscrita',resposta:null,inscrita_em:hoje};
  if(acao==='sem_resposta')return {...x,etapa:'inscrita',resposta:null};
  if(acao==='desisti')return item.etapa==='inscrita'||item.etapa==='respondida'?{...x,etapa:'respondida',resposta:'desistencia'}:{...x,etapa:'desisti',resposta:null,inscrita_em:null};
  return {...x,etapa:'respondida',resposta:acao};
 }
 /** O que gravar, em ordem, para sair de `agora` e voltar a `antes`: lista de [ação, data]. */
 function volta(antes,agora){
  const inscrita=x=>x.etapa==='inscrita'||x.etapa==='respondida';
  if(!inscrita(antes))return antes.etapa==='quero'?[['quero']]:inscrita(agora)?[['quero'],['desisti']]:[['desisti']];
  const passos=inscrita(agora)?[]:[['inscrevi',(antes.inscrita_em||'').slice(0,10)||null]];
  if(antes.etapa==='respondida')passos.push([antes.resposta==='desistencia'?'desisti':antes.resposta]);
  else if(!passos.length)passos.push(['sem_resposta']);
  return passos;
 }
 const contar=rows=>rows.reduce((c,r)=>{c[r.etapa]=(c[r.etapa]||0)+1;return c;},{quero:0,inscrita:0,respondida:0,desisti:0});
 const paginas=(total,por=POR_PAGINA)=>Math.max(1,Math.ceil(total/por));
 const dataBr=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?m[3]+'/'+m[2]+'/'+m[1]:'';};
 const semRpc=e=>!!e&&e.status===404;
 const hojeSP=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date());

 /* ---------- tela ---------- */
 const ICONES={
  fazer:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.3l2.8 2.8L16 9.6',
  inicio:'M3 11l9-8 9 8M5 9.5V20h14V9.5M10 20v-6h4v6',match:'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.2 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  vagas:'M4 8h16v11H4zM9 8V5h6v3M4 13h16',radar:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',perfil:'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4.4 3.6-7 8-7s8 2.6 8 7'};
 function icone(k){const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',ICONES[k]);s.append(p);return s;}
 // Toda animação contínua na mesma fase da batida.
 function alinhar(el){try{for(const a of el.getAnimations({subtree:true}))a.startTime=0;}catch(_){}}
 function esqueleto(qtd,altura){const d=n('div',null,'pv-lista');d.setAttribute('aria-busy','true');d.setAttribute('aria-label','Carregando');for(let i=0;i<qtd;i++){const x=n('div',null,'esq');x.style.height=altura+'px';d.append(x);}return d;}
 function falha(e,acao){
  const c=n('section',null,'card pv-aviso');c.setAttribute('role','alert');
  c.append(n('strong','Não foi possível carregar'),n('p',(e&&e.message)||'Falha de conexão.','faint'),btn('Tentar de novo','btn ink',acao));return c;
 }
 function vazia(titulo,frase,...acoes){const c=n('section',null,'card pv-aviso');c.append(n('strong',titulo),n('p',frase,'faint'),...acoes);return c;}

 function paginar(el,p,total,ir){
  el.replaceChildren();if(total<2)return;
  const a=btn('Anterior','btn',()=>ir(p-1)),b=btn('Próxima','btn',()=>ir(p+1));a.disabled=p===0;b.disabled=p>=total-1;
  el.append(a,n('span',(p+1)+' de '+total,'small faint'),b);
 }

 let generation=0;
 function stop(){generation++;window.TalentOnboarding?.fechar(true);window.TalentProfile.clear();window.TalentMatch.stop();document.body.classList.remove('tm-mode','pilot');}
 async function start(root,session,api,exit){
  stop();const id=generation;
  const header=n('header',null,'topo'),line=n('div',null,'cont pilot-top');line.append(window.TalentBrand.logo());
  line.append(btn('Sair','btn peq',()=>{stop();exit();}));header.append(line);
  const main=n('main',null,'cont'),nav=n('nav',null,'abas pilot-nav');nav.setAttribute('aria-label','Seções');
  root.replaceChildren(header,nav,main);document.body.classList.add('dentro','pilot');
  let view=0;
  // Dados da visita: ficam entre as telas para abrir na hora e são atualizados por trás.
  const dados={vagas:null,vagasGen:0,match:null,semBanco:false,perfil:null,triagem:null,aba:'quero',pagina:0,abertas:new Set()};
  const tabs=[['inicio','Início'],['match','Match'],['vagas','Minhas vagas'],['radar','Radar'],['perfil','Perfil']];
  const links=tabs.map(([key,label])=>{const b=btn(null,'pilot-tab',()=>show(key));b.append(icone(key),n('span',label));nav.append(b);return b;});
  const active=()=>id===generation;
  const request=(method,url,body)=>api(method,url,body,session.access_token);
  const atual=()=>links.findIndex(b=>b.getAttribute('aria-current')==='page');

  /* ----- dados ----- */
  async function lerPerfil(){
   const p=await request('GET','/rest/v1/talent_perfil_revisoes?select=revisao&order=criado_em.desc,revisao.desc&limit=1');
   const r=p?.[0]?.revisao||'';if(r!==dados.perfil){dados.perfil=r;dados.triagem=null;dados.match=null;}
   return r;
  }
  async function lerVagas(){
   for(let i=0;;i++){
    const g=dados.vagasGen,rows=await request('POST',RPC+'talent_minhas_vagas',{p_limite:300});
    if(!Array.isArray(rows))throw Error('Resposta inválida do servidor.');
    // Uma marcação feita durante a leitura vale mais que a leitura; sem lista na tela, lê de novo.
    if(g===dados.vagasGen||(!dados.vagas&&i>1))dados.vagas=rows;
    if(dados.vagas)return dados.vagas;
   }
  }
  // Pede a triagem do perfil atual, em partes, e avisa a cada parte. Uma por visita e por perfil.
  function triar(aoAndar){
   if(!dados.triagem){
    const t={ouvintes:new Set(),ultimo:null,erro:null};dados.triagem=t;
    t.fim=(async()=>{
     for(let i=0;i<8;i++){
      const r=await request('POST',RPC+'talent_minha_triagem',{});
      if(!active()||dados.triagem!==t)return t.ultimo;
      t.ultimo=r||{};dados.match=Number(t.ultimo.match)||0;t.total=Math.max(t.total||0,(Number(t.ultimo.pendentes)||0)+40*(i+1));
      for(const f of t.ouvintes)f(t);
      if(t.ultimo.estado==='em_andamento'){await new Promise(ok=>setTimeout(ok,2500));continue;}
      if(t.ultimo.estado!=='continua')break;
     }
     return t.ultimo;
    })().catch(e=>{if(dados.triagem===t)dados.triagem=null;t.erro=e;throw e;});
    t.fim.catch(()=>{});
   }
   if(aoAndar){dados.triagem.ouvintes.add(aoAndar);if(dados.triagem.ultimo)aoAndar(dados.triagem);}
   return dados.triagem.fim;
  }
  /** Marca uma vaga: a tela muda na hora e volta se o banco recusar. */
  const filas=new Map();
  function marcar(antes,novo,passos,aoMudar,aoFalhar){
   dados.vagasGen++;
   const troca=(de,para)=>{const i=(dados.vagas||[]).findIndex(v=>v.chave===de.chave);if(i>=0)dados.vagas[i]=para;else if(dados.vagas)dados.vagas.unshift(para);};
   troca(antes,novo);aoMudar(novo);
   const p=(filas.get(novo.chave)||Promise.resolve()).then(async()=>{for(const [acao,quando] of passos)await request('POST',RPC+'talent_minha_vaga_marcar',{p_source_key:novo.chave,p_acao:acao,p_quando:quando||null});});
   filas.set(novo.chave,p.catch(()=>{}));
   p.catch(e=>{if(!active())return;dados.vagasGen++;
    const agora=(dados.vagas||[]).find(v=>v.chave===novo.chave);if(agora&&agora!==novo)return; // já houve outra marcação depois
    troca(novo,antes);aoFalhar(e);});
  }

  async function show(key){
   if(atual()===4){
    if(key==='perfil'){window.TalentProfile.home();return;}
    if(!window.TalentProfile.canLeave())return;
   }
   const current=++view;dados.reler=null;window.TalentProfile.clear();window.TalentMatch.stop();
   links.forEach((b,i)=>b.setAttribute('aria-current',tabs[i][0]===key?'page':'false'));
   document.body.classList.toggle('tm-mode',key==='match');main.id=key==='match'?'match-view':'';
   main.replaceChildren();scrollTo(0,0);
   const visible=()=>active()&&current===view;
   if(Date.now()>=session.expira){main.append(vazia('Sua sessão expirou','Entre novamente para continuar.',btn('Entrar','btn ink',()=>{stop();exit();})));return;}
   if(key==='perfil'){window.TalentProfile.mount(main,session,api,exit,()=>{},true);return;}
   if(key==='inicio')return inicio(visible);
   if(key==='match')return match(visible);
   if(key==='vagas')return vagas(visible);
   return radar(visible);
  }
  const semPerfil=()=>vazia('Salve seu perfil primeiro','Com áreas, nível e região, o Talent separa as vagas que combinam com você.',btn('Configurar perfil','btn lime',()=>show('perfil')));

  /* ----- Início ----- */
  function inicio(visible){
   const card=n('section',null,'card pv-inicio'),acao=btn('Carregando…','btn lime grande',()=>{});acao.disabled=true;
   const frase=n('p','O Talent encontra e organiza. A inscrição é sua, no site da vaga.','faint');
   card.append(n('h1','Sua busca de emprego'),frase,acao);
   const kpis=n('div',null,'pv-numeros'),casas={};
   for(const [k,r,ir] of [['match','para escolher','match'],['quero','quero me inscrever','quero'],['inscrita','já me inscrevi','inscrita'],['respondida','com resposta','respondida']]){
    const b=btn(null,'kpi',()=>{if(ir!=='match'){dados.aba=ir;dados.pagina=0;}show(ir==='match'?'match':'vagas');});
    const v=n('b','–');v.className='esq pv-num';b.append(v,n('span',r));casas[k]=v;kpis.append(b);
   }
   const passos=n('section',null,'card');passos.append(n('h2','Como funciona'));const ol=n('ol',null,'pv-passos');
   for(const [t,d] of [['Escolha no Match','Cada vaga vem com nota e motivos. Direita guarda, esquerda dispensa.'],['Inscreva-se no site da vaga','Em Minhas vagas, abra o anúncio e faça a inscrição.'],['Conte o que aconteceu','Marque “Já me inscrevi” e, depois, a resposta da empresa.']]){const li=n('li');li.append(n('strong',t),n('span',d,'faint'));ol.append(li);}
   passos.append(ol);const aviso=n('div');main.append(card,kpis,aviso,passos);alinhar(main);
   const casa=(k,v)=>{const x=casas[k];x.className='pv-num';x.textContent=v==null?'–':String(v);};
   function pintar(){
    if(!visible())return;const c=dados.vagas?contar(dados.vagas):null;
    if(c)for(const k of ['quero','inscrita','respondida'])casa(k,c[k]);
    if(dados.match!=null)casa('match',dados.match);
    acao.disabled=false;
    const [t,ir]=dados.perfil===''?['Configurar meu perfil',()=>show('perfil')]:dados.semBanco?['Ver oportunidades no Radar',()=>show('radar')]
     :c&&c.quero?['Fazer minhas inscrições',()=>{dados.aba='quero';dados.pagina=0;show('vagas');}]:['Escolher vagas no Match',()=>show('match')];
    acao.textContent=t;acao.onclick=ir;
   }
   if(dados.perfil!=null)pintar();
   (async()=>{
    try{
     aviso.replaceChildren();
     const perfil=await lerPerfil();if(!visible())return;
     if(!perfil){for(const k in casas)casa(k,0);pintar();return;}
     const v=lerVagas().then(pintar,e=>{if(!semRpc(e))throw e;dados.semBanco=true;for(const k in casas)casa(k,null);pintar();});
     triar(pintar).catch(()=>{if(visible()&&dados.match==null)casa('match',null);});
     await v;
    }catch(e){if(visible()){for(const k in casas)if(casas[k].classList.contains('esq'))casa(k,null);pintar();aviso.replaceChildren(falha(e,()=>show('inicio')));}}
   })();
  }

  /* ----- Match ----- */
  async function match(visible){
   const pane=n('div',null,'pv-match');main.append(pane);
   const iniciar=()=>{if(!visible()||window.TalentMatch.isMounted(pane))return;
    window.TalentMatch.start(session,api,pane,()=>{stop();exit();},{pessoa:true,verVagas:()=>{dados.aba='quero';dados.pagina=0;show('vagas');},verPerfil:()=>show('perfil'),
     aoGravar:(c,decisao)=>{dados.vagasGen++;dados.vagas=null;if(c.modo==='escolha'&&dados.match!=null)dados.match=Math.max(0,dados.match+(decisao==='desfazer'?1:-1));if(active())dados.reler?.();}});};
   const espera=n('section',null,'card pv-aviso'),barra=n('div',null,'pv-barra'),cheio=n('i'),txt=n('p','Lendo seu perfil…','faint');
   barra.setAttribute('role','progressbar');barra.setAttribute('aria-valuemin','0');barra.setAttribute('aria-valuemax','100');barra.append(cheio);
   espera.append(n('strong','Separando vagas para você'),barra,txt);pane.append(espera,esqueleto(1,260));alinhar(pane);
   try{
    const perfil=await lerPerfil();if(!visible())return;
    if(!perfil){pane.replaceChildren(semPerfil());return;}
    // Com poucas cartas prontas, a pessoa já começa; o resto entra pela porta de trás.
    const andar=t=>{if(!visible())return;const u=t.ultimo,feito=u.estado==='continua'?Math.min(95,Math.round(100*(1-(Number(u.pendentes)||0)/Math.max(1,t.total)))):100;
     cheio.style.transform='scaleX('+feito/100+')';barra.setAttribute('aria-valuenow',String(feito));
     txt.textContent=(dados.match===1?'1 vaga combina':dados.match+' vagas combinam')+' com você até agora.';if(dados.match>=5)iniciar();};
    await triar(andar);iniciar();
   }catch(e){
    if(!visible())return;
    if(semRpc(e)){dados.semBanco=true;pane.replaceChildren(vazia('O Match liga em breve','Enquanto isso, o Radar já mostra as vagas do seu perfil, com o link de cada anúncio.',btn('Abrir o Radar','btn lime',()=>show('radar'))));}
    else if(!window.TalentMatch.isMounted(pane))pane.replaceChildren(falha(e,()=>show('match')));
   }
  }

  /* ----- Minhas vagas ----- */
  function vagas(visible){
   const abas=n('div',null,'pv-etapas'),lista=n('div',null,'pv-lista'),pag=n('div',null,'pv-paginas'),msg=n('p','','pv-msg'),casas={};
   abas.setAttribute('role','tablist');abas.setAttribute('aria-label','Situação das vagas');msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');
   for(const [k,t] of ETAPAS){const b=btn(null,'pv-etapa',()=>{if(dados.aba===k)return;dados.aba=k;dados.pagina=0;pintar();});b.setAttribute('role','tab');b.append(n('b','–'),n('span',t));casas[k]=b;abas.append(b);}
   main.append(n('h1','Minhas vagas'),n('p','Você se inscreve no site de cada vaga e marca aqui o que aconteceu.','faint'),abas,msg,lista,pag);
   const avisar=(t,acao)=>{msg.replaceChildren(document.createTextNode(t+' '));if(acao)msg.append(acao);};
   function cabecalho(){const c=dados.vagas&&contar(dados.vagas);for(const [k] of ETAPAS){casas[k].setAttribute('aria-selected',String(k===dados.aba));casas[k].firstChild.textContent=c?String(c[k]):'–';}}
   const agir=(item,acao,el)=>mudar(item,aplicar(item,acao,hojeSP()),[[acao]],el);
   function mudar(antes,novo,passos,el){
    const nome=novo.vaga||'vaga';
    marcar(antes,novo,passos,()=>{
     if(!visible())return;
     const foi={quero:'está em Quero me inscrever',inscrita:'está em Já me inscrevi',respondida:'está em Com resposta',desisti:'foi para Desisti'}[novo.etapa];
     avisar('“'+nome+'” '+foi+'.',btn('Desfazer','te-link',()=>{const x=(dados.vagas||[]).find(v=>v.chave===novo.chave);if(x===novo)mudar(novo,antes,volta(antes,novo));}));
     cabecalho();
     // Só a carta mexida muda; a lista é refeita quando ela sai desta situação.
     if(novo.etapa===dados.aba&&el?.isConnected){const c=carta(novo);el.replaceWith(c);c.focus({preventScroll:true});}else pintar();
    },e=>{if(!visible())return;pintar();
     avisar('Não deu para gravar “'+nome+'”, e ela voltou para como estava.'+(e.status?'':' '+(e.message||'')),btn('Tentar de novo','te-link',()=>mudar(antes,novo,passos)));});
   }
   function carta(v){
    const c=n('article',null,'pv-carta'),topo=n('div',null,'pv-topo'),tx=n('div');c.tabIndex=-1;
    tx.append(n('b',v.empresa||'Empresa não informada'),n('h2',v.vaga||'Vaga sem título'),n('p',[v.local,portal(v.portal)].filter(Boolean).join(' · '),'faint small'));topo.append(tx);
    if(v.aderencia!=null){const s=n('div',null,'te-score');s.dataset.nivel=window.TalentMatch.nivel(v.aderencia);s.style.setProperty('--v',String(v.aderencia));s.append(n('b',v.aderencia),n('small','aderência'));s.title='Aderência '+v.aderencia+' de 100';topo.append(s);}
    c.append(topo);
    if(v.etapa==='quero'&&v.motivos?.length){const r=n('div',null,'te-reasons');for(const m of v.motivos.slice(0,4))r.append(n('span',m,'te-chip'));c.append(r);}
    if(v.etapa==='inscrita'||v.etapa==='respondida')c.append(n('p',(dataBr(v.inscrita_em)?'Inscrição em '+dataBr(v.inscrita_em)+', ':'Inscrição ')+'informada por você.','faint small'));
    if(v.no_ar===false&&v.etapa==='quero')c.append(n('p','O anúncio pode ter saído do ar. Confira o link antes.','pv-fora small'));
    const url=link(v.link),acoes=n('div',null,'pv-acoes'),aberta=dados.abertas.has(v.chave);
    const anuncio=cls=>{if(!url)return null;const a=n('a','Abrir anúncio','btn '+cls);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
     a.onclick=()=>{if(v.etapa!=='quero'||dados.abertas.has(v.chave))return;dados.abertas.add(v.chave);setTimeout(()=>{if(c.isConnected)c.replaceWith(carta(v));},300);};return a;};
    if(v.etapa==='quero'){
     // Depois de abrir o anúncio, o próximo passo provável vira o botão principal.
     const a=anuncio(aberta?'':'lime'),b=btn('Já me inscrevi','btn '+(aberta||!url?'lime':''),()=>agir(v,'inscrevi',c));
     if(aberta)c.append(n('p','Conseguiu se inscrever? Marque aqui.','small pv-dica'));
     if(a)acoes.append(a);acoes.append(b,btn('Desisti','btn pv-fraco',()=>agir(v,'desisti',c)));
    }else if(v.etapa==='desisti'){acoes.append(btn('Quero de novo','btn',()=>agir(v,'quero',c)));const a=anuncio('');if(a)acoes.append(a);}
    else{
     const g=n('div',null,'pv-respostas');g.setAttribute('role','group');g.setAttribute('aria-label','Resposta da empresa');
     for(const k of ['entrevista','teste','proposta','negativa']){const b=btn(RESPOSTAS[k],'chip',()=>agir(v,v.resposta===k?'sem_resposta':k,c));b.setAttribute('aria-pressed',String(v.resposta===k));g.append(b);}
     c.append(n('p',v.resposta==='desistencia'?'Você saiu deste processo. A empresa respondeu algo?':'A empresa respondeu?','small pv-dica'),g);
     const a=anuncio('');if(a)acoes.append(a);
     if(v.resposta!=='desistencia')acoes.append(btn('Saí do processo','btn pv-fraco',()=>agir(v,'desisti',c)));
     acoes.append(btn('Não me inscrevi','btn pv-fraco',()=>agir(v,'quero',c)));
    }
    c.append(acoes);return c;
   }
   function pintar(){
    if(!visible())return;cabecalho();pag.replaceChildren();
    if(!dados.vagas){lista.replaceChildren(...esqueleto(3,150).children);alinhar(lista);return;}
    const rows=dados.vagas.filter(v=>v.etapa===dados.aba),total=paginas(rows.length);dados.pagina=Math.min(dados.pagina,total-1);
    if(!rows.length){const e=ETAPAS.find(x=>x[0]===dados.aba);lista.replaceChildren(vazia(e[2],e[3],...(dados.aba==='quero'?[btn('Escolher no Match','btn lime',()=>show('match'))]:[])));return;}
    lista.replaceChildren(...rows.slice(dados.pagina*POR_PAGINA,(dados.pagina+1)*POR_PAGINA).map(carta));
    paginar(pag,dados.pagina,total,p=>{dados.pagina=p;pintar();scrollTo(0,0);});
   }
   async function carregar(){
    pintar();
    try{await lerVagas();if(visible())pintar();}
    catch(e){if(!visible())return;
     if(semRpc(e)){dados.semBanco=true;lista.replaceChildren(vazia('Minhas vagas liga em breve','Por enquanto, use o Radar para abrir os anúncios que combinam com o seu perfil.',btn('Abrir o Radar','btn lime',()=>show('radar'))));}
     else if(dados.vagas)avisar('Mostrando a última lista. '+e.message,btn('Tentar de novo','te-link',carregar));
     else lista.replaceChildren(falha(e,carregar));}
   }
   dados.reler=carregar;carregar();
  }

  /* ----- Radar ----- */
  async function radar(visible){
   const status=n('p','Consultando seu perfil…','faint small'),list=n('div',null,'pv-lista'),pag=n('div',null,'pv-paginas');
   main.append(n('h1','Seu radar'),n('p','Seleção inicial pelo seu perfil. Requisitos, distância e regime ainda precisam ser confirmados no anúncio.','faint'),status,list,pag);
   list.append(...esqueleto(5,84).children);alinhar(list);
   try{
    const perfil=await lerPerfil();if(!visible())return;
    if(!perfil){status.textContent='';list.replaceChildren(semPerfil());return;}
    const [rows]=await Promise.all([request('POST',RPC+'talent_radar_por_perfil?limit=500',{p_user_id:session.user_id}),
     dados.vagas?null:lerVagas().catch(e=>{if(semRpc(e))dados.semBanco=true;})]);
    if(!visible())return;if(!Array.isArray(rows))throw Error('Resposta inválida do servidor.');
    status.textContent=rows.length+(rows.length===500?'+':'')+' oportunidades para análise · não são inscrições';
    const filter=n('input',null,'campo pv-busca');filter.type='search';filter.placeholder='Buscar cargo ou empresa';filter.setAttribute('aria-label','Buscar cargo ou empresa');main.insertBefore(filter,list);
    let p=0,espera=0;
    function paint(){
     const q=filter.value.toLowerCase().trim(),data=rows.filter(r=>[r.vaga,r.empresa,r.local].join(' ').toLowerCase().includes(q)),total=paginas(data.length,12);p=Math.min(p,total-1);
     list.replaceChildren(...data.slice(p*12,(p+1)*12).map(linha));
     if(!data.length)list.append(vazia('Nada nesta seleção',q?'Tente outro cargo ou empresa.':'O radar procura vagas novas ao longo do dia.'));
     paginar(pag,p,total,x=>{p=x;paint();scrollTo(0,0);});
    }
    function linha(r){
     const card=n('article',null,'pr pv-radar'),body=n('div');body.append(n('b',r.empresa),n('div',r.vaga),n('div',[r.local,portal(r.portal)].filter(Boolean).join(' · '),'faint'),n('div',r.criterio,'faint small'));
     const lado=n('div',null,'pv-lado'),ja=dados.vagas?.find(v=>v.chave===r.source_key);
     if(link(r.link)){const a=n('a','Ver anúncio','btn peq');a.href=r.link;a.target='_blank';a.rel='noopener noreferrer';lado.append(a);}
     if(ja&&ja.etapa!=='desisti')lado.append(n('span',ETAPAS.find(e=>e[0]===ja.etapa)[1],'tag'));
     else if(dados.vagas)lado.append(btn('Quero','btn peq lime',()=>{
      const antes=ja||{chave:r.source_key,empresa:r.empresa,vaga:r.vaga,portal:r.portal,local:r.local,link:r.link,aderencia:null,motivos:null,etapa:'quero',no_ar:true};
      marcar(antes,aplicar(antes,'quero',hojeSP()),[['quero']],()=>{const x=linha(r);card.replaceWith(x);},()=>{if(!ja)dados.vagas=dados.vagas.filter(v=>v.chave!==antes.chave);if(visible()){paint();status.textContent='Não deu para guardar “'+r.vaga+'”. Tente de novo.';}});}));
     card.append(body,lado);return card;
    }
    filter.oninput=()=>{clearTimeout(espera);espera=setTimeout(()=>{p=0;paint();},200);};paint();
   }catch(e){if(visible()){status.textContent='';list.replaceChildren(falha(e,()=>show('radar')));}}
  }

  show('inicio');
  // Primeira entrada: configuração inicial por cima. No fim, a pessoa já cai no Match do perfil que acabou de salvar.
  window.TalentOnboarding?.talvez(session,api,{piloto:true,aoTerminar:()=>{if(active())show('match');}});
 }
 // ui: as mesmas peças na conta do titular (titular.js), para as duas contas terem um desenho só.
 return {start,stop,ui:{icone,alinhar,esqueleto,falha,vazia,paginar,portal,link},puras:{aplicar,volta,contar,paginas,dataBr,semRpc,portal}};
})();
