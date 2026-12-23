/* Aba Fazer: uma VAGA por vez, com as perguntas só daquela vaga. Respostas privadas, gravadas pela pessoa.
   As regras (limpar, agrupar, ordenar) ficam em fazer-logica.js; aqui é só tela e gravação. */
window.TalentQuestions=(()=>{
 'use strict';
 const F=window.TalentFazer;
 const n=(tag,t,cls)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e};
 const bt=(t,cls,fn)=>{const b=n('button',t,cls);b.type='button';if(fn)b.onclick=fn;return b;};
 const plural=(q,um,varios)=>q+' '+(q===1?um:varios),esperando=(q,cartoes)=>cartoes?plural(q,'pendência esperando você','pendências esperando você'):plural(q,'vaga esperando você','vagas esperando você');
 const RESPOSTAS='/rest/v1/talent_respostas_candidato',PERGUNTAS='/rest/v1/talent_perguntas',RPC_RESPONDER='/rest/v1/rpc/talent_pergunta_responder',RPC_DECIDIR='/rest/v1/rpc/talent_match_decidir',RPC_DESISTIR='/rest/v1/rpc/talent_vaga_desistir';
 const PAGINA=5,PAGINA_FICHAS=6,ESPERA=20000;
 const CURTO={nunca:'Nunca',estudei:'Estudei',pratica:'Pratico',dominio:'Domino'};
 const exclusive=v=>/^(Nenhum(a)? (desses|dessas)|Não tenho certeza)$/i.test(v);
 function choose(old,v,multi){if(!multi)return [v];if(old.includes(v))return old.filter(x=>x!==v);return exclusive(v)?[v]:[...old.filter(x=>!exclusive(x)),v];}
 // Pendências do formato antigo (dentro do registro da vaga).
 function pending(rows){return (rows||[]).flatMap(r=>(Array.isArray(r.dados?.pendencias_candidato)?r.dados.pendencias_candidato:[]).filter(p=>p.status==='aguardando'&&typeof p.pergunta_id==='string').map(p=>({r,p}))).sort((a,b)=>(a.p.prazo||'9999').localeCompare(b.p.prazo||'9999'));}
 const normalizarOpcoes=F.opcoes,chaveNova=F.chaveQ;
 function numeroBR(v){if(typeof v==='number')return Number.isFinite(v)?v:NaN;let t=String(v??'').replace(/[^\d.,-]/g,'');if(!t)return NaN;if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');else if(/^-?\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');const x=Number(t);return Number.isFinite(x)?x:NaN;}
 function normalizarResposta(tipo,valor,opcoes){
  const ops=normalizarOpcoes(opcoes).map(o=>o.valor);
  if(tipo==='escolha'){const v=String(valor??'').trim();if(!v)return {ok:false,erro:ops.length?'Escolha uma opção.':'Escreva sua resposta.'};if(ops.length&&!ops.includes(v))return {ok:false,erro:'Opção inválida.'};return {ok:true,valor:v};}
  if(tipo==='multipla'){const v=[...new Set((Array.isArray(valor)?valor:[valor]).map(x=>String(x??'').trim()).filter(Boolean))];if(!v.length)return {ok:false,erro:ops.length?'Marque pelo menos uma opção.':'Escreva sua resposta.'};if(ops.length&&v.some(x=>!ops.includes(x)))return {ok:false,erro:'Opção inválida.'};return {ok:true,valor:v};}
  if(tipo==='numero'){const x=numeroBR(valor);if(!Number.isFinite(x))return {ok:false,erro:'Digite um número.'};if(x<0)return {ok:false,erro:'Use um número positivo.'};return {ok:true,valor:x};}
  const t=String(valor??'').trim();if(!t)return {ok:false,erro:'Escreva sua resposta.'};return {ok:true,valor:t.slice(0,2000)};
 }
 // Atualiza a lista no lugar: reaproveita o que não mudou, troca só o que mudou.
 function sincronizarFilhos(pai,itens){
  const vivos=new Map([...pai.children].map(e=>[e.dataset.k,e]));let antes=null;
  for(const it of itens){let e=vivos.get(it.k);if(!e||e.dataset.sig!==it.sig){const novo=it.fazer();novo.dataset.k=it.k;novo.dataset.sig=it.sig;if(e)e.replaceWith(novo);e=novo;}
   vivos.delete(it.k);const lugar=antes?antes.nextSibling:pai.firstChild;if(e!==lugar)pai.insertBefore(e,lugar);antes=e;}
  for(const e of vivos.values())e.remove();
 }
 /* talent_vaga_desistir (migration 20261222210100) pode ainda não estar no banco: sem ela, a candidatura começada na Gupy não mostra o
    botão. A consulta é um GET: roda só para leitura e com chave inválida, então nunca muda nada. 404 = não existe. */
 const existeRpc=e=>e?.status===404?false:[400,405].includes(e?.status)?true:null;
 let temDesistir=null,desistirEm=0;
 let stop=null,seenAccount=null,seenOpen=null,ultimaConta=null;
 let mudancas=()=>false;
 /** Há resposta escrita e ainda não gravada? */
 const sujo=()=>!!stop&&mudancas();
 function clear(reset=false){if(stop)stop();stop=null;mudancas=()=>false;if(reset){seenAccount=null;seenOpen=null;ultimaConta=null;}}

 async function mount(host,session,api,reauth,vagasDoApp,esperaDoResumo){
  clear();if(seenAccount!==session?.user_id){seenAccount=session?.user_id;seenOpen=null;ultimaConta=null;}
  let closed=false,timer=null,lendo=null,carregou=false,erroLeitura='',mostrar=PAGINA,mostrarFichas=PAGINA_FICHAS,tela={nome:'lista'};
  const d={perguntas:[],fila:[],radar:new Map(),niveis:{},itens:{},legadas:0,saber:0};
  const enviados=new Map(),desistidas=new Set(),rascunhos=new Map(),falhas=new Map();let niveisRascunho={},gravando=0,liberadas=0;
  mudancas=()=>gravando>0||falhas.size>0||cartoes.ocupado()||tela.nome!=='lista'||Object.keys(niveisRascunho).length>0||[...rascunhos.values()].some(v=>v&&(typeof v!=='object'||Object.values(v).some(x=>x&&String(x).trim())));
  stop=()=>{closed=true;clearInterval(timer);removeEventListener('online',voltouRede);document.removeEventListener('talent:fatos',voltouRede);};
  const valid=()=>!closed&&host.isConnected;
  const avisos=n('div',null,'fz-avisos'),palco=n('div',null,'fz-palco');avisos.setAttribute('role','status');
  host.classList.add('fz');host.replaceChildren(avisos,palco);
  if(!session){const v=n('div',null,'fz-vazio');v.append(n('strong','Entre para ver o que falta'),n('p','As perguntas das suas vagas aparecem aqui.'),bt('Entrar','btn ink',reauth));palco.append(v);pintarConta(null);return;}
  const request=(metodo,url,corpo,extra)=>{let t;const limite=new Promise((_,no)=>{t=setTimeout(()=>no(new Error('O servidor demorou a responder.')),ESPERA);});return Promise.race([api(metodo,url,corpo,session.access_token,extra),limite]).finally(()=>clearTimeout(t));};
  const vencida=()=>Date.now()>=session.expira;
  const motivo=e=>e?.status===401||vencida()?'Sua sessão expirou. Entre de novo.':navigator.onLine===false?'Você está sem internet.':e?.status===403?'O banco não autorizou esta gravação.':'O servidor não confirmou.';
  // O que travou o robô e só a pessoa resolve (cartoes.js): fica no topo da lista e entra na contagem.
  const caixaCartoes=n('div'),cartoes=window.DasshCartoes.montar({host:caixaCartoes,chamar:(f,corpo)=>request('POST','/rest/v1/rpc/'+f,corpo),motivo,vencida:e=>e?.status===401||vencida(),entrar:reauth,mudou(){if(valid()&&carregou){const p=plano();pintarConta(p);if(tela.nome==='lista')pintarLista(p);}}});
  function plano(){
   const fila=d.fila.map(f=>desistidas.has(f.source_key)?{...f,estado:'cancelada'}:f);
   for(const s of desistidas)if(!fila.some(f=>f.source_key===s))fila.push({source_key:s,estado:'cancelada',perguntas:[]});
   return F.montarPlano({perguntas:d.perguntas.filter(q=>!enviados.has(chaveNova(q))),fila,radar:[...d.radar.values()],vagas:(vagasDoApp&&vagasDoApp())||[],niveis:d.niveis});
  }

  // ---------- leitura ----------
  async function ler(){
   const S=window.TalentSaber,fato=k=>S?request('POST','/rest/v1/rpc/talent_fatos_'+k,{}).catch(()=>null):null;
   const [perguntas,fila,respostas,registros,fatos,faltando]=await Promise.all([
    request('GET',PERGUNTAS+'?select=pergunta_id,texto,tipo,opcoes,escopo,contexto,estado,criado_em&estado=eq.aberta&order=criado_em.asc&limit=500'),
    request('GET','/rest/v1/talent_fila_envio?select=source_key,portal,estado,aderencia,perguntas&perguntas=neq.%7B%7D&limit=1000').catch(()=>null),
    request('GET',RESPOSTAS+'?select=source_key,pergunta_id,resposta,criado_em&order=criado_em.desc,resposta_id.desc&limit=1000').catch(()=>null),
    request('GET','/rest/v1/talent_cloud_registros?select=source_key,empresa,vaga,plataforma,dados&dados->pendencias_candidato=not.is.null&limit=500').catch(()=>null),fato('listar'),fato('faltando'),cartoes.ler()]);
   if(!Array.isArray(perguntas))throw new Error('Resposta inválida do banco.');
   d.saber=Array.isArray(fatos)?S.quantos(fatos,faltando,perguntas):0; // sem as funções no banco, o atalho não aparece
   const novas=perguntas.filter(q=>q&&typeof q.pergunta_id==='string');
   if(Array.isArray(respostas)&&Array.isArray(registros)){
    const feitas=new Set(respostas.map(a=>JSON.stringify([a.source_key,a.pergunta_id])));d.legadas=0;
    for(const {r,p} of pending(registros)){
     if(feitas.has(JSON.stringify([r.source_key,p.pergunta_id]))){d.legadas++;continue;}
     const campos=(Array.isArray(p.campos)&&p.campos.length?p.campos:[{id:'resposta',label:p.pergunta,tipo:Array.isArray(p.opcoes)&&p.opcoes.length?'single':'text',opcoes:p.opcoes}]).filter(f=>f&&typeof f.id==='string'&&f.id&&['multi','single','text'].includes(f.tipo));
     if(campos.length)novas.push({pergunta_id:p.pergunta_id,texto:p.pergunta||campos[0].label||'Pergunta da vaga',tipo:'texto',opcoes:[],escopo:'vaga',contexto:{source_key:r.source_key,empresa:r.empresa,vaga:r.vaga,portal:r.plataforma},legado:{campos,prazo:p.prazo||'',link:p.link||''}});
    }
   }else novas.push(...d.perguntas.filter(q=>q.legado));
   if(Array.isArray(fila))d.fila=fila;
   if(Array.isArray(respostas)){d.itens=F.itensGravados(respostas);d.niveis={...F.lerNiveis(respostas),...niveisGravando};}
   const abertas=new Set(novas.map(chaveNova));for(const [k,v] of enviados)if(v==='ok'&&!abertas.has(k))enviados.delete(k);
   d.perguntas=novas;
   // Link do anúncio e nome da vaga: busca só o que falta.
   const quero=new Set(novas.map(q=>q.contexto?.source_key).filter(Boolean));for(const f of d.fila)if(f.estado==='pergunta_pendente')quero.add(f.source_key);
   const faltam=[...quero].filter(s=>/:portal:/.test(s)&&!d.radar.has(s)&&!/["\\]/.test(s)),lotes=[];
   for(let i=0;i<faltam.length;i+=50)lotes.push(faltam.slice(i,i+50));
   for(const a of await Promise.all(lotes.map(l=>request('GET','/rest/v1/talent_cloud_radar?select=source_key,portal,empresa,vaga,link&source_key=in.('+encodeURIComponent(l.map(s=>'"'+s+'"').join(','))+')').catch(()=>[]))))for(const r of Array.isArray(a)?a:[])d.radar.set(r.source_key,r);
  }
  async function verDesistir(){
   if(temDesistir===true||Date.now()-desistirEm<600000||!plano().vagas.some(v=>F.candidatura(v.sk)))return;
   desistirEm=Date.now();const r=await request('GET',RPC_DESISTIR+'?p_source_key=consulta').then(()=>true,existeRpc);temDesistir=r;if(r===null)desistirEm=0;
  }
  function carregar(){
   if(!valid())return Promise.resolve();if(lendo)return lendo;
   if(vencida()){erroLeitura='sessao';pintar();return Promise.resolve();}
   lendo=ler().then(()=>{carregou=true;erroLeitura='';},e=>{erroLeitura=motivo(e);}).then(()=>{lendo=null;if(!valid())return;pintar();avisarNovas();if(carregou)verDesistir().catch(()=>{});});
   return lendo;
  }
  function voltouRede(){if(valid())carregar();}

  // ---------- contagem (VAGAS esperando, não perguntas) ----------
  // Sem a lista (ainda carregando ou sem resposta do banco), vale a última contagem ou a do resumo da conta.
  function pintarConta(p){
   const dosCartoes=session?cartoes.total():0,q=p?p.vagas.length+dosCartoes:session?ultimaConta??esperaDoResumo?.()??null:null;if(p)ultimaConta=q;
   const badge=document.querySelector('[data-s="fazer"] .tq-badge');if(badge){badge.textContent=q||'';badge.hidden=!q;if(q)badge.setAttribute('aria-label',esperando(q,dosCartoes));}
   document.querySelectorAll('[data-fazer-vagas]').forEach(e=>{e.textContent=q==null?'—':q;});
   document.dispatchEvent(new CustomEvent('talent:esperando',{detail:{q,cartoes:dosCartoes,lendo:!!session&&!carregou&&!erroLeitura}}));
   if(q==null||typeof Notification==='undefined'||Notification.permission!=='granted')return;
   try{if(typeof navigator.setAppBadge==='function')Promise.resolve(navigator.setAppBadge(q)).catch(()=>{});}catch(_){}
  }
  async function avisarNovas(){
   if(!carregou)return;const agora=new Set([...plano().vagas.map(v=>v.sk),...cartoes.ids()]),novas=seenOpen===null?0:[...agora].filter(k=>!seenOpen.has(k)).length;seenOpen=agora;
   if(!novas||typeof Notification==='undefined'||Notification.permission!=='granted'||!navigator.serviceWorker)return;
   try{const reg=await navigator.serviceWorker.getRegistration();if(reg&&valid())await reg.showNotification('DASSH Talent',{body:novas===1?'O robô precisa de uma resposta sua. Abra a aba Fazer.':'O robô precisa de '+novas+' respostas suas. Abra a aba Fazer.',tag:'talent-perguntas',data:{talent:'fazer'}});}catch(_){}
  }

  // ---------- gravação otimista ----------
  let niveisGravando={};
  const respondida=(q,sk)=>request('GET',PERGUNTAS+'?select=pergunta_id,contexto&estado=eq.aberta&pergunta_id=eq.'+encodeURIComponent(q.pergunta_id)).then(a=>Array.isArray(a)&&!a.some(x=>q.escopo!=='vaga'||(x.contexto?.source_key||'')===sk),()=>false);
  async function gravarUma(q,valor){
   const sk=q.contexto?.source_key||null;
   if(q.legado){
    q.legado.tentativa||=crypto.randomUUID();const id=q.legado.tentativa,corpo={source_key:sk,pergunta_id:q.pergunta_id,resposta:valor,resposta_id:id};
    try{await request('POST',RESPOSTAS,corpo);}catch(e){const a=await request('GET',RESPOSTAS+'?select=resposta_id&resposta_id=eq.'+id).catch(()=>null);if(!a?.length)throw e;}return;
   }
   try{const r=await request('POST',RPC_RESPONDER,{p_pergunta_id:q.pergunta_id,p_resposta:{valor},p_source_key:q.escopo==='vaga'?sk:null});liberadas+=Number(r?.vagas_liberadas)||0;}
   catch(e){if(e?.status!==401&&e?.status!==403&&await respondida(q,sk))return;throw e;}
  }
  // some da tela na hora; o que o banco recusar volta com o motivo e a resposta já escrita
  async function responder(titulo,pares,rascunho){
   for(const [q] of pares)enviados.set(chaveNova(q),'indo');gravando++;const chave=pares.map(([q])=>chaveNova(q)).join();falhas.delete(chave);pintarAvisos();pintarConta(plano());
   const r=await Promise.allSettled(pares.map(([q,v])=>vencida()?Promise.reject(Object.assign(new Error('expirada'),{status:401})):gravarUma(q,v)));gravando--;
   const ruins=[];let erro=null;r.forEach((x,i)=>{const [q]=pares[i];if(x.status==='fulfilled')enviados.set(chaveNova(q),'ok');else{enviados.delete(chaveNova(q));ruins.push(pares[i]);erro=x.reason;}});
   if(!valid())return;
   if(ruins.length){if(rascunho)rascunhos.set(rascunho.k,rascunho.v);falhas.set(chave,{titulo,motivo:motivo(erro),sessao:erro?.status===401||vencida(),de:()=>responder(titulo,ruins,rascunho)});}
   else if(rascunho)rascunhos.delete(rascunho.k);
   depoisDeGravar();
  }
  async function guardarNiveis(novos){
   Object.assign(niveisGravando,novos);d.niveis={...d.niveis,...novos};gravando++;falhas.delete('niveis');
   try{
    // O banco soma ao mapa que já existe; isto não fecha pergunta nem libera vaga (quem faz isso é responder()).
    const itens=F.itensParaGravar(d.itens,novos);await request('POST',RPC_RESPONDER,{p_pergunta_id:'experiencia_ferramentas',p_resposta:{itens}});d.itens={...d.itens,...itens};
    for(const k in novos)if(niveisGravando[k]===novos[k])delete niveisGravando[k];
   }catch(e){falhas.set('niveis',{titulo:'Níveis das ferramentas',motivo:e?.status===400||e?.status===403?'As respostas das vagas seguem normais, mas o banco ainda não guarda os níveis para as próximas.':motivo(e),sessao:e?.status===401||vencida(),de:()=>guardarNiveis(novos)});}
   gravando--;if(valid())depoisDeGravar();
  }
  async function desistir(v){
   desistidas.add(v.sk);const k='desistir:'+v.sk;falhas.delete(k);gravando++;voltar();
   const decidir=x=>request('POST',RPC_DECIDIR,{p_source_key:v.sk,p_decisao:x});
   try{if(F.candidatura(v.sk))await request('POST',RPC_DESISTIR,{p_source_key:v.sk});
    // Decisão repetida: antes da migration 20261222210100 o banco não mexia na fila. Voltar e decidir de novo tira a vaga nos dois casos.
    else if((await decidir('esquerda'))?.repetida){await decidir('desfazer');await decidir('esquerda');}}
   catch(e){desistidas.delete(v.sk);if(valid())falhas.set(k,{titulo:'Desistir de '+(v.empresa||v.vaga),motivo:motivo(e),sessao:e?.status===401||vencida(),de:()=>desistir(v)});}
   gravando--;if(valid())depoisDeGravar();
  }
  function depoisDeGravar(){pintarAvisos();const p=plano();pintarConta(p);if(tela.nome==='lista')pintarLista(p);else if(tela.fim)pintarFim(p);}
  function pintarAvisos(){
   const l=[...falhas].map(([k,f])=>({k,sig:f.titulo+f.motivo,fazer(){
    const c=n('div',null,'fz-falha'),t=n('div');t.append(n('b',k==='niveis'?'Níveis não guardados':k.startsWith('desistir:')?'Não deu para desistir':'Resposta não gravada'),...(k==='niveis'?[]:[n('span',f.titulo)]),n('small',f.motivo));
    c.append(t,f.sessao?bt('Entrar','btn ink peq',reauth):bt('Tentar de novo','btn ink peq',()=>{f.de();pintarAvisos();}));return c;}}));
   sincronizarFilhos(avisos,l.slice(0,3));
  }

  // ---------- lista de vagas ----------
  function pintar(){
   if(!valid())return;pintarAvisos();
   if(!carregou){pintarConta(null);if(erroLeitura){const v=n('div',null,'fz-vazio');const s=erroLeitura==='sessao';v.append(n('strong',s?'Sua sessão expirou':'Não deu para carregar'),n('p',s?'Entre de novo para continuar.':erroLeitura),s?bt('Entrar','btn ink',reauth):bt('Tentar de novo','btn ink',()=>{erroLeitura='';esqueleto();carregar();}));palco.replaceChildren(v);}return;}
   const p=plano();pintarConta(p);if(tela.nome==='lista')pintarLista(p);
  }
  function esqueleto(){const s=n('div',null,'fz-lista');s.setAttribute('aria-hidden','true');s.append(n('div',null,'esq fz-esq-t'));for(let i=0;i<4;i++)s.append(n('div',null,'esq fz-esq'));palco.replaceChildren(s);}
  const nomeVaga=v=>[v.empresa,v.vaga].filter(Boolean).join(' · ')||'vaga sem nome';
  const meta=v=>[v.portal,v.aderencia==null?'':v.aderencia+'% de aderência'].filter(Boolean).join(' · ');
  function linkAnuncio(v){if(!v.link)return null;const a=n('a','Ver anúncio','fz-link');a.href=v.link;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function cartaoVaga(v){
   const c=n('article',null,'fz-vaga'),b=bt(null,'fz-vaga-b',()=>abrirVaga(v.sk));
   b.append(n('strong',v.empresa||'Empresa não informada'),n('span',v.vaga||'Cargo não informado','fz-cargo'),n('small',meta(v)));
   const pe=n('div',null,'fz-vaga-pe'),a=linkAnuncio(v);pe.append(n('span',v.faltam===1?'Falta 1 resposta':'Faltam '+v.faltam+' respostas','fz-faltam'));if(a)pe.append(a);
   c.append(b,pe);return c;
  }
  const entrada=(titulo,texto,qtd,fn)=>{const b=bt(null,'fz-entrada',fn),t=n('span');t.append(n('strong',titulo),n('small',texto));b.append(n('b',String(qtd),'fz-num'),t);return b;};
  function pintarLista(p){
   let raiz=palco.querySelector(':scope>.fz-lista[data-viva]');
   if(!raiz){raiz=n('div',null,'fz-lista');raiz.dataset.viva='1';
    const topo=n('div',null,'fz-topo'),h=n('h2','');topo.append(h,bt('Atualizar','btn peq',()=>{const b=topo.lastChild;b.disabled=true;b.textContent='Atualizando…';carregar().finally(()=>{b.disabled=false;b.textContent='Atualizar';});}));
    raiz.append(topo,n('p','','fz-resumo'),caixaCartoes,n('div',null,'fz-gerais'),n('div',null,'fz-vagas'),bt('','btn fz-mais'),n('div',null,'fz-resto'));palco.replaceChildren(raiz);}
   const [topo,resumo,,gerais,vagas,mais,resto]=raiz.children,q=p.vagas.length,c=cartoes.total(),ft=p.ferramentas;
   const por=(e,t)=>{if(e.textContent!==t)e.textContent=t;};
   por(topo.firstChild,q+c?esperando(q+c,c):'Nada esperando você');
   por(resumo,erroLeitura?(erroLeitura==='sessao'?'Sua sessão expirou. Entre de novo para atualizar.':erroLeitura+' Mostrando a última consulta.'):c?(q?'Primeiro o que travou o robô. Depois, as vagas que esperam uma resposta.':'O robô travou aqui e precisa de você.'):q?'Responda uma vaga e ela volta para a fila do robô. As que rendem mais vêm primeiro.':'Quando um formulário pedir algo que só você sabe, a vaga aparece aqui.');
   const g=[];
   if(d.saber)g.push({k:'saber',sig:String(d.saber),fazer:()=>entrada('O que o robô sabe de você','Responda uma vez e ele para de perguntar',d.saber,()=>window.TalentProfile.irPara('saber'))});
   if(p.gerais.length){const nv=new Set(p.gerais.flatMap(x=>x.sks)).size;g.push({k:'gerais',sig:p.gerais.length+'|'+nv,fazer:()=>entrada('Valem para várias vagas','Responda uma vez'+(nv?' e ajude '+plural(nv,'vaga','vagas'):''),p.gerais.length,()=>abrir({origem:'gerais'}))});}
   if(ft.itens.length){const nada=!ft.faltam;g.push({k:'ferr',sig:ft.fichas.length+'|'+ft.faltam+'|'+ft.vagas,fazer:()=>entrada('Ferramentas e experiências',(nada?'Tudo marcado. Confirme as respostas':'Marque seu nível')+(ft.vagas?' · '+plural(ft.vagas,'vaga','vagas'):''),ft.faltam||ft.fichas.length,()=>abrir({origem:'ferramentas'}))});}
   sincronizarFilhos(gerais,g);gerais.hidden=!g.length;
   sincronizarFilhos(vagas,p.vagas.slice(0,mostrar).map(v=>({k:v.sk,sig:JSON.stringify([v.empresa,v.vaga,meta(v),v.faltam,v.link]),fazer:()=>cartaoVaga(v)})));
   const sobra=q-mostrar;mais.hidden=sobra<=0;por(mais,'Ver mais vagas ('+sobra+')');mais.onclick=()=>{mostrar+=PAGINA;const i=vagas.children.length;pintarLista(plano());vagas.children[i]?.querySelector('button')?.focus({preventScroll:true});};
   const r=[];
   if(p.semVaga.length)r.push({k:'sem',sig:String(p.semVaga.length)+p.semVaga.reduce((s,v)=>s+v.faltam,0),fazer:()=>entrada('Sem vaga identificada','O robô não disse de qual vaga veio',p.semVaga.reduce((s,v)=>s+v.faltam,0),()=>abrir({origem:'semvaga'}))});
   if(p.paradas.length)r.push({k:'paradas',sig:p.paradas.map(v=>v.sk).join(),fazer(){const t=n('details',null,'fz-paradas');t.append(n('summary',plural(p.paradas.length,'vaga parada','vagas paradas')+' sem o texto da pergunta'),n('p','O robô parou no formulário e não copiou a pergunta. Não há o que responder até ele voltar lá.','faint small'));for(const v of p.paradas.slice(0,20)){const l=n('p',null,'small');l.append(n('b',v.empresa||'Empresa não informada'),' · '+(v.vaga||'Cargo não informado')+' ');const a=linkAnuncio(v);if(a)l.append(a);t.append(l);}return t;}});
   if(p.ocultas.encerradas)r.push({k:'enc',sig:String(p.ocultas.encerradas),fazer:()=>n('p',plural(p.ocultas.encerradas,'pergunta saiu','perguntas saíram')+' da lista: a vaga já foi enviada ou encerrada.','faint small')});
   if(d.legadas)r.push({k:'leg',sig:String(d.legadas),fazer:()=>n('p',plural(d.legadas,'resposta sua espera','respostas suas esperam')+' a conferência do robô.','faint small')});
   sincronizarFilhos(resto,r);
  }

  // ---------- fluxo de uma vaga ----------
  const acharVaga=(p,sk)=>p.vagas.find(v=>v.sk===sk)||null;
  function passosDe(p,alvo){
   if(alvo.origem==='vaga'){const v=acharVaga(p,alvo.sk);return v?[...v.grupos.map(g=>g.id),...(v.fichas.length?['fichas']:[])]:[];}
   if(alvo.origem==='gerais')return p.gerais.map(g=>g.id);if(alvo.origem==='ferramentas')return p.ferramentas.itens.length?['fichas']:[];
   return p.semVaga.flatMap(v=>[...v.grupos.map(g=>g.id),...(v.fichas.length?['fichas']:[])]);
  }
  const abrirVaga=sk=>abrir({origem:'vaga',sk});
  function abrir(alvo){const p=plano(),passos=passosDe(p,alvo);if(!passos.length){tela={nome:'lista'};pintarLista(p);return;}tela={nome:'fluxo',...alvo,passos,pos:0,feitas:0,vaga:alvo.origem==='vaga'?acharVaga(p,alvo.sk):null};liberadas=0;mostrarFichas=PAGINA_FICHAS;montarFluxo(p);}
  function voltar(){tela={nome:'lista'};const p=plano();palco.replaceChildren();pintarLista(p);pintarConta(p);topoDaTela();}
  function topoDaTela(){const c=document.body.classList.contains('mobile-product')?document.getElementById('conteudo'):null;if(c)c.scrollTop=0;else if(host.classList.contains('mesa-rola'))host.scrollTop=0;else if(host.getBoundingClientRect().top<0)host.scrollIntoView({block:'start'});}
  function montarFluxo(p){
   const f=n('section',null,'fz-fluxo'),cab=n('header',null,'fz-cab'),v=tela.vaga;
   const volta=bt('Voltar','fz-voltar',voltar);cab.append(volta);const t=n('div',null,'fz-cab-t');
   t.append(n('h2',v?v.empresa||'Empresa não informada':tela.origem==='gerais'?'Valem para várias vagas':tela.origem==='ferramentas'?'Ferramentas e experiências':'Sem vaga identificada'));
   if(v){t.append(n('p',v.vaga||'Cargo não informado','fz-cargo'));const m=n('p',meta(v),'fz-meta'),a=linkAnuncio(v);if(a){if(m.textContent)m.append(' · ');m.append(a);}t.append(m);}
   cab.append(t);const prog=n('div',null,'fz-prog');prog.append(n('span',''),n('i'));
   f.append(cab,prog,n('div',null,'fz-passo'));palco.replaceChildren(f);passo(p);topoDaTela();
  }
  function passo(p=plano()){
   const f=palco.querySelector('.fz-fluxo');if(!f)return;
   const abertos=new Set(passosDe(p,tela));while(tela.pos<tela.passos.length&&!abertos.has(tela.passos[tela.pos]))tela.pos++;
   if(tela.pos>=tela.passos.length){tela.fim=true;return pintarFim(p);}
   tela.fim=false;const total=tela.passos.length,id=tela.passos[tela.pos],prog=f.children[1];prog.hidden=total<2;
   prog.firstChild.textContent=(tela.pos+1)+' de '+total;prog.lastChild.style.setProperty('--w',Math.round(100*tela.pos/total)+'%');
   const corpo=n('div',null,'fz-passo');corpo.append(...(id==='fichas'?passoFichas(p):passoPergunta(p,p.grupos.find(g=>g.id===id))));f.lastChild.replaceWith(corpo);
   if(tela.pos||tela.feitas){corpo.classList.add('fz-entra');corpo.querySelector('h3')?.focus({preventScroll:true});topoDaTela();}
  }
  const avancar=()=>{tela.pos++;passo();};
  function rodape(principal,extra){
   const r=n('div',null,'fz-acoes'),v=tela.vaga;if(tela.passos.length>1)r.append(bt('Pular','btn',avancar));r.append(principal);const out=[r];if(extra)out.unshift(extra);
   if(v&&v.podeDesistir&&(!F.candidatura(v.sk)||temDesistir===true)){const caixa=n('div',null,'fz-desistir'),abre=bt('Desistir desta vaga','fz-link',()=>{const s=bt('Desistir','btn ink peq',()=>desistir(v));caixa.replaceChildren(n('p','Desistir de '+(v.empresa||'esta vaga')+'? O robô para de tentar'+(F.candidatura(v.sk)?' e as perguntas desta vaga saem da lista.':' e o Match entende que você não quer vagas assim.')),bt('Manter','btn peq',()=>caixa.replaceChildren(abre)),s);s.focus({preventScroll:true});caixa.scrollIntoView({block:'nearest'});});caixa.append(abre);out.push(caixa);}
   return out;
  }
  function campoOpcoes(ops,multi,inicial,mudou){
   const c=n('div',null,'tq-choices fz-ops'),bs=[];let valor=inicial;c.setAttribute('role','group');
   const paint=()=>{for(const [b,v] of bs)b.setAttribute('aria-pressed',String(multi?valor.includes(v):valor===v));};
   for(const o of ops){const b=bt(o.rotulo,'tq-option',()=>{valor=multi?choose(valor,o.valor,true):o.valor;paint();mudou(valor);});bs.push([b,o.valor]);c.append(b);}
   if(ops.length>1&&ops.length<=3&&ops.every(o=>o.rotulo.length<=14))c.classList.add('fz-curtas');paint();return c;
  }
  function campoTexto(valor,rotulo,mudou,numero){const t=n(numero?'input':'textarea',null,'campo');if(numero){t.type='text';t.inputMode='decimal';t.placeholder='Ex.: 9.000';}else{t.rows=4;t.maxLength=2000;t.placeholder='Sua resposta';}t.value=valor||'';t.setAttribute('aria-label',rotulo);t.oninput=()=>mudou(t.value);return t;}
  const titulo3=t=>{const h=n('h3',t,'fz-titulo');h.tabIndex=-1;return h;};
  function passoPergunta(p,g){
   const multi=g.tipo==='multipla'&&g.ops.length>0,k=g.id,out=[titulo3(g.titulo||'Pergunta sem texto')],erro=n('p','','fz-erro');erro.setAttribute('role','alert');
   if(g.legado){
    const valores=rascunhos.get(k)||{};if(g.legado.prazo)out.push(n('p','Prazo informado: '+g.legado.prazo,'faint small'));
    for(const c of g.legado.campos){const bloco=n('div',null,'tq-field'),ops=F.opcoes(c.opcoes);if(c.label&&F.limpar(c.label)!==g.titulo)bloco.append(n('p',c.label,'tq-label'));const poe=x=>{valores[c.id]=x;rascunhos.set(k,valores);erro.textContent='';};
     if(c.tipo==='text'||!ops.length){valores[c.id]??='';bloco.append(campoTexto(valores[c.id],c.label||g.titulo,poe));}
     else{valores[c.id]??=[];const m=c.tipo==='multi';bloco.append(campoOpcoes(ops,m,m?valores[c.id]:valores[c.id][0]||'',x=>poe(m?x:[x])));}
     out.push(bloco);}
    out.push(erro,...rodape(bt('Responder','btn lime',()=>{if(Object.values(valores).some(x=>Array.isArray(x)?!x.length:!String(x).trim())){erro.textContent='Responda todos os campos.';return;}tela.feitas++;responder(g.titulo,[[g.itens[0].q,JSON.parse(JSON.stringify(valores))]],{k,v:valores});avancar();})));return out;
   }
   let valor=rascunhos.has(k)?rascunhos.get(k):multi?[]:'';const mudou=x=>{valor=x;rascunhos.set(k,x);erro.textContent='';};
   const original=g.itens.length===1?String(g.itens[0].q.contexto?.texto_original||'').trim():'';
   if(original&&F.normalizar(original)!==F.normalizar(g.titulo)&&F.canon(original)!==F.canon(g.itens[0].q.texto))out.push(n('p','No portal: “'+original.slice(0,300)+'”','faint small'));
   if(g.documento)out.push(n('p','Dado sensível: responda só se quiser que o robô preencha por você. Você também pode digitar direto no portal.','fz-nota'));
   // Quem é de vaga e aparece em mais de uma: a pessoa vê a lista e escolhe onde usar.
   const daVaga=g.itens.filter(i=>!i.geral),escolhidas=new Set(daVaga.map(i=>i.sk));let quais=null;const salvar=bt('','btn lime');
   const nomes=g.sks.map(s=>acharVaga(p,s)).filter(Boolean);
   const rotular=()=>{const q=escolhidas.size;salvar.textContent=g.geral?'Responder para todas':daVaga.length>1?(q===1?'Usar em 1 vaga':'Usar nas '+q+' vagas'):'Responder';salvar.disabled=!g.geral&&!q;};
   if(g.escopo==='perfil')quais=n('p','A resposta ajusta a sua busca.','fz-nota');
   else if(g.geral){const outras=nomes.filter(v=>v.sk!==tela.sk);quais=n('p',(tela.vaga?'Vale para todas as vagas.':'Vale para todas as vagas'+(nomes.length?'. Pedida agora por '+outras.slice(0,3).map(nomeVaga).join('; ')+(outras.length>3?' e mais '+(outras.length-3):'')+'.':'.')),'fz-nota');}
   else if(daVaga.length>1){quais=n('div',null,'fz-quais');quais.append(n('p','A mesma pergunta aparece em '+daVaga.length+' vagas. Usar em:','small'));
    const caixa=n('div',null,'fz-quais-l');daVaga.forEach((i,ix)=>{const v=acharVaga(p,i.sk)||{},b=bt(null,'fz-qual',()=>{escolhidas.has(i.sk)?escolhidas.delete(i.sk):escolhidas.add(i.sk);b.setAttribute('aria-pressed',String(escolhidas.has(i.sk)));rotular();});b.setAttribute('aria-pressed','true');b.append(n('b',v.empresa||'Empresa não informada'),n('span',v.vaga||''));b.hidden=ix>=4;caixa.append(b);});
    if(daVaga.length>4){const m=bt('Ver todas as '+daVaga.length,'fz-link',()=>{for(const b of caixa.children)b.hidden=false;m.remove();});quais.append(caixa,m);}else quais.append(caixa);}
   out.push(g.ops.length&&(g.tipo==='escolha'||multi)?campoOpcoes(g.ops,multi,valor,mudou):campoTexto(String(valor||''),g.titulo,mudou,g.tipo==='numero'));
   if(multi)out.push(n('p','Pode marcar mais de uma.','faint small'));
   salvar.onclick=()=>{
    const r=normalizarResposta(g.tipo,valor,g.ops);if(!r.ok){erro.textContent=r.erro;return;}
    const pares=g.itens.filter(i=>i.geral||escolhidas.has(i.sk)).map(i=>[i.q,r.valor]);tela.feitas++;responder(g.titulo,pares,{k,v:valor});avancar();
   };
   rotular();if(quais)out.push(quais);out.push(erro,...rodape(salvar));return out;
  }
  // ---------- fichas de ferramentas ----------
  function passoFichas(p){
   const itens=(tela.origem==='vaga'?acharVaga(p,tela.sk)?.fichas:tela.origem==='semvaga'?p.semVaga.flatMap(v=>v.fichas):p.ferramentas.itens)||[],chaves=new Set(itens.flatMap(i=>i.fs.map(f=>f.chave)));
   const fichas=p.ferramentas.fichas.filter(f=>chaves.has(f.chave)),lista=n('div',null,'fz-fichas'),previa=n('div',null,'fz-previa'),erro=n('p','','fz-erro'),fora=new Set();erro.setAttribute('role','alert');
   const nivel=c=>niveisRascunho[c]||d.niveis[c]||'',todos=()=>{const o={...d.niveis};for(const c of chaves)if(niveisRascunho[c])o[c]=niveisRascunho[c];return o;};
   const salvar=bt('','btn lime'),mais=bt('','btn fz-mais',()=>{mostrarFichas+=PAGINA_FICHAS;pintarFichas();});
   // Só responde o que as fichas cobrem por inteiro, e a pessoa vê o texto antes.
   const prontas=()=>itens.filter(i=>!F.daSkill(i.q)).map(i=>({i,r:F.respostaPelasFichas(i.q,todos())})).filter(x=>x.r!=null);
   function pintarPrevia(){
    const l=prontas();previa.hidden=!l.length;
    sincronizarFilhos(previa,l.length?[{k:'t',sig:'t',fazer:()=>n('p','Com isso, respondemos também (toque para tirar):','small')},...l.map(({i,r})=>({k:i.id,sig:String(r),fazer(){const v=acharVaga(p,i.sk)||{},b=bt(null,'fz-qual',()=>{fora.has(i.id)?fora.delete(i.id):fora.add(i.id);b.setAttribute('aria-pressed',String(!fora.has(i.id)));rotular();});b.setAttribute('aria-pressed',String(!fora.has(i.id)));b.append(n('b',[v.empresa,v.vaga].filter(Boolean).join(' · ')||'Vaga'),n('span',i.titulo),n('em',String(r)));return b;}}))]:[]);
    rotular();
   }
   const novos=()=>Object.fromEntries([...chaves].filter(c=>niveisRascunho[c]&&niveisRascunho[c]!==d.niveis[c]).map(c=>[c,niveisRascunho[c]]));
   function rotular(){const q=prontas().filter(x=>!fora.has(x.i.id)).length;salvar.textContent=q?'Salvar e responder '+plural(q,'vaga','vagas'):'Salvar níveis';}
   function pintarFichas(){
    const vis=fichas.slice(0,mostrarFichas);
    sincronizarFilhos(lista,vis.map(f=>({k:f.chave,sig:f.rotulo,fazer(){
     const c=n('div',null,'fz-ficha'),h=n('div',null,'fz-ficha-t'),g=n('div',null,'fz-niveis'),bs=[];h.append(n('b',f.rotulo));if(f.vagas>1)h.append(n('small',f.vagas+' vagas'));g.setAttribute('role','group');g.setAttribute('aria-label','Seu nível em '+f.rotulo);
     const paint=()=>{for(const [b,v] of bs)b.setAttribute('aria-pressed',String(nivel(f.chave)===v));};
     for(const [v,nomeN] of F.NIVEIS){const b=bt(CURTO[v],'fz-nivel',()=>{niveisRascunho[f.chave]=v;erro.textContent='';paint();pintarPrevia();});b.title=nomeN;bs.push([b,v]);g.append(b);}
     // Fora do fluxo de uma vaga, a ficha diz de quem veio a pergunta.
     const de=tela.vaga?[]:[...new Set(itens.filter(i=>i.fs.some(x=>x.chave===f.chave)).flatMap(i=>i.sks))].map(s=>acharVaga(p,s)).filter(Boolean);
     paint();c.append(h);if(de.length)c.append(n('small',nomeVaga(de[0])+(de.length>1?' e mais '+(de.length-1):''),'fz-de'));c.append(g);return c;}})));
    mais.hidden=fichas.length<=vis.length;mais.textContent='Ver mais ('+(fichas.length-vis.length)+')';
   }
   pintarFichas();pintarPrevia();
   salvar.onclick=()=>{
    const nv=novos(),t=todos(),pares=[];
    for(const i of itens){if(F.daSkill(i.q)){const v=t[i.fs[0].chave];if(v)pares.push([i.q,v]);}else if(!fora.has(i.id)){const r=F.respostaPelasFichas(i.q,t);if(r!=null)pares.push([i.q,r]);}}
    if(!Object.keys(nv).length&&!pares.length){erro.textContent='Marque o seu nível em pelo menos uma.';return;}
    niveisRascunho={};if(Object.keys(nv).length)guardarNiveis(nv);if(pares.length)responder('Ferramentas e experiências',pares);tela.feitas++;
    // Sobrou ficha sem nível? Continua aqui, só com o que falta.
    const p2=plano(),v=tela.origem==='vaga'?acharVaga(p2,tela.sk):null,resta=tela.origem==='ferramentas'?p2.ferramentas.faltam:0;if(resta&&!v){mostrarFichas=PAGINA_FICHAS;passo(p2);}else avancar();
   };
   const intro=tela.vaga?'O formulário pergunta com o que você já trabalhou. Marque o que é verdade: vale para as próximas vagas também.':'Marque uma vez e as próximas vagas já saem respondidas. Projeto, tempo e descrição continuam sendo perguntados a você.';
   return [titulo3(tela.vaga?'Qual é o seu nível em cada uma?':'Marque o seu nível'),n('p',intro,'fz-nota'),lista,mais,previa,erro,...rodape(salvar)];
  }
  function pintarFim(p){
   const f=palco.querySelector('.fz-fluxo');if(!f)return;f.children[1].hidden=true;
   const v=tela.vaga&&acharVaga(p,tela.sk),resta=passosDe(p,tela).length,prox=p.vagas.find(x=>x.sk!==tela.sk),c=n('div',null,'fz-passo fz-fim');
   const pronto=!resta;c.append(titulo3(pronto?(tela.origem==='vaga'?'Pronto com esta vaga':'Tudo respondido'):plural(resta,'pergunta ficou','perguntas ficaram')+' para depois'));
   const st=n('p',gravando?'Gravando…':falhas.size?'Uma parte não foi gravada. Veja o aviso acima.':pronto?(tela.origem==='vaga'&&!v?(liberadas?'Ela voltou para a fila do robô.':'As respostas foram gravadas.'):liberadas?plural(liberadas,'vaga voltou','vagas voltaram')+' para a fila do robô.':'As respostas foram gravadas.'):'A vaga continua esperando na lista.','fz-nota');st.setAttribute('role','status');c.append(st);
   const r=n('div',null,'fz-acoes fz-acoes-col'),ficou=pronto?null:bt('Responder o que ficou','btn'+(prox?'':' lime'),()=>abrir({origem:tela.origem,sk:tela.sk}));
   if(prox){const b=bt(null,'btn lime fz-prox',()=>abrirVaga(prox.sk));b.append(n('span','Próxima vaga'),n('small',[prox.empresa,prox.vaga].filter(Boolean).join(' · ')));r.append(b);}
   if(ficou)r.append(ficou);r.append(bt('Voltar para a lista','btn',voltar));c.append(r);const foco=f.lastChild.contains(document.activeElement);f.lastChild.replaceWith(c);if(foco||document.activeElement===document.body)c.querySelector('h3').focus({preventScroll:true});
  }

  esqueleto();if(ultimaConta==null)pintarConta(null);addEventListener('online',voltouRede);document.addEventListener('talent:fatos',voltouRede); // um fato novo fecha perguntas no banco: a lista acompanha
  await carregar();if(valid())timer=setInterval(()=>{if(!valid()){closed=true;clearInterval(timer);removeEventListener('online',voltouRede);return;}if(!document.hidden)carregar();},90000);
 }
 return {mount,clear,sujo,esperando,existeRpc,sincronizarFilhos,pending,choose,normalizarOpcoes,normalizarResposta,numeroBR,chaveNova};
})();
