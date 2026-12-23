/* Telinha ao vivo do robô: só observação. Abrir, fechar ou perder a rede não muda nada no trabalho dele.
   A imagem vem cifrada e só este aparelho abre: a chave nasce aqui a cada abertura e não é guardada. Contrato: docs/AO-VIVO.md, no repositório do Talent. */
window.TalentAoVivo=(()=>{
 'use strict';
 const RPC='/rest/v1/rpc/talent_ao_vivo',QUADROS=4000,PASSO=900,PARADO=3000,PRAZO=8000,SEGURA_FIM=25000;  // a última tela fica com o resultado até a próxima vaga aparecer (8 a 20 s de pausa entre elas)
 const n=(tag,t,cls)=>{const x=document.createElement(tag);if(t!=null)x.textContent=t;if(cls)x.className=cls;return x;};
 const btn=(t,cls,fn)=>{const b=n('button',t,cls);b.type='button';b.onclick=fn;return b;};
 const por=(el,t)=>{t=String(t??'');if(el.textContent!==t)el.textContent=t;};
 const mostra=(el,sim)=>{if(el.hidden===!!sim)el.hidden=!sim;};
 // Mesma batida para tudo o que se repete. O que estava oculto recomeça ao aparecer, por isso alinha a cada pintura; a entrada da folha, que acontece uma vez só, fica de fora.
 const alinhar=el=>{try{for(const a of el.getAnimations({subtree:true}))if(a.startTime!==0&&a.effect.getTiming().iterations===Infinity)a.startTime=0;}catch(_){}};

 /* ---------- textos (funções puras, testadas em Node) ---------- */
 const FASES=['Abrir','Entrar','Preencher','Revisar','Enviar'];
 const ETAPAS={abrir_vaga:['Abrindo a vaga',0],login:['Entrando na sua conta',1],curriculo:['Anexando o currículo',2],dados_pessoais:['Preenchendo seus dados',2],
  perguntas:['Respondendo às perguntas',2],revisao:['Revisando antes de enviar',3],confirmacao:['Enviando e esperando a confirmação',4]};
 const etapa=e=>ETAPAS[e]||['Trabalhando na vaga',0];
 const FINS={enviada:'Inscrição confirmada pelo site',ensaio:'Ensaio concluído: nada foi enviado',pergunta_pendente:'Faltou uma resposta sua. A vaga está em Fazer',falhou:'Não deu certo desta vez. O robô tenta de novo',
  encerrada:'A vaga não aceita mais inscrição',bloqueado:'O site não deixou continuar. A vaga voltou para a fila',cancelada:'A próxima etapa é com você',interrompida:'A rodada parou no meio. A vaga volta para a fila',sem_sinal:'O robô ficou sem sinal no meio da vaga'};
 const fim=r=>FINS[r]||'O robô terminou esta vaga';
 const DIA=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}),HORA=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}),
  CURTA=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit'});
 /** "hoje às 12h25", "amanhã às 9h25", "ontem às 18h40" ou "19/12 às 18h40". */
 function quando(v,agora=Date.now()){
  const d=new Date(v);if(!v||!Number.isFinite(d.getTime()))return '';
  const dia=x=>DIA.format(x),h=HORA.format(d).replace(/^0/,'').replace(':','h'),q=dia(d);
  return (q===dia(agora)?'hoje':q===dia(agora+864e5)?'amanhã':q===dia(agora-864e5)?'ontem':CURTA.format(d))+' às '+h;
 }
 const quem=x=>[x?.empresa,x?.vaga].filter(Boolean).join(' · ')||'Vaga sem nome',maiuscula=t=>t.replace(/^./,c=>c.toUpperCase());
 const plural=(q,um,varios)=>q+' '+(q===1?um:varios);
 /** "por volta das 15h25" hoje, "amanhã, por volta das 9h25" depois: a agenda atrasa, então nunca é hora certa. Vazio se já passou: o que não começou não se promete. */
 const rodada=(r,agora=Date.now())=>{const d=Date.parse(r?.proxima||'');return d>agora?quando(d,agora).replace(/^hoje às /,'por volta das ').replace(' às ',', por volta das '):'';};
 /** A chance que passou e não virou rodada, quando o banco sabe: "a rodada das 12h25 está atrasada". */
 const atraso=(r,agora=Date.now())=>{const q=quando(r?.atrasada,agora);return q?'a rodada '+(q.startsWith('hoje')?q.replace('hoje às','das'):'de '+q)+' está atrasada':'';};
 /** Só o que o robô fez: sem id, a última inscrição veio de outro caminho e não é atividade dele. */
 const daqui=r=>r?.ultima?.id?r.ultima:null;
 const ultima=(r,agora)=>{const u=daqui(r);return u?maiuscula(quando(u.em,agora))+'. '+fim(u.resultado)+'.':'';};
 /** O estado do robô, um por vez. prontas: vagas que ele pode tentar agora (null = não deu para saber). pausado: o que o app já sabe, para quando o servidor não tem a telinha. */
 function estado(r,{prontas=null,esperando=0,pausado=null}={},agora=Date.now()){
  const s=[...r?.sessoes||[]].sort((a,b)=>(b.comecou_ha||0)-(a.comecou_ha||0)),p=r?r.pausado:pausado,h=rodada(r,agora),tarde=atraso(r,agora);
  if(Number.isFinite(r?.prontas))prontas=r.prontas;  // o banco faz a mesma conta da rodada; sem o campo, vale a contagem do aplicativo
  if(s.length)return {k:'vivo',titulo:s.length>1?s.length+' robôs trabalhando':'Trabalhando agora',detalhe:'',apoio:s.length>1?s.slice(0,2).map(x=>x.empresa).filter(Boolean).join(' · ')+(s.length>2?' e mais '+(s.length-2):''):[s[0].empresa,etapa(s[0].etapa)[0]].filter(Boolean).join('\n')};
  const fila=prontas>0?plural(prontas,'vaga pronta','vagas prontas')+' para o robô':'';
  if(p===true)return {k:'pausado',titulo:'Pausado',detalhe:'',apoio:fila};
  if(p==null)return {k:'',titulo:'',detalhe:'',apoio:''};
  const depois=h?'Próxima rodada '+h:'';
  if(prontas===0)return esperando>0?{k:'voce',titulo:'Precisa de você',detalhe:'',apoio:depois}:{k:'vazio',titulo:'Sem vagas para tentar',detalhe:'',apoio:depois};
  return {k:'espera',titulo:'Em espera',detalhe:tarde||(h?'próxima rodada '+h:''),apoio:fila};
 }
 /** Ordem dos robôs na tela: o primeiro é o destaque. Quem já estava não muda de posição, e a vaga seguinte do mesmo robô (mesmo `lugar`) fica onde a anterior estava.
     Banco sem `lugar`: os novos entram por ordem de chegada, porque a lista vem com o observado na frente. postos: lugar de cada id já visto. */
 function lugares(ordem,lista,postos={}){
  const novos=lista.filter(s=>!ordem.includes(s.id)).sort((a,b)=>(a.lugar&&b.lugar?a.lugar-b.lugar:0)||(b.comecou_ha||0)-(a.comecou_ha||0));
  const o=ordem.map(id=>{if(lista.some(s=>s.id===id))return id;const i=novos.findIndex(s=>s.lugar&&s.lugar===postos[id]);return i<0?null:novos.splice(i,1)[0].id;}).filter(Boolean);
  return [...o,...novos.map(s=>s.id)];
 }
 /** Quem acabou de terminar e ainda não pegou a próxima vaga. Sem ninguém trabalhando, só por alguns segundos. */
 const findos=r=>(r?.terminaram||[]).filter(f=>!(r.sessoes||[]).some(s=>s.id===f.id||s.lugar===f.lugar)&&(r.sessoes?.length||f.ha*1000<SEGURA_FIM));
 function destacar(ordem,id){const o=[...ordem],i=o.indexOf(id);if(i>0)[o[0],o[i]]=[o[i],o[0]];return o;}
 /** Soltou a janela em x: recolhe se passou um quinto dela da borda, ou se foi jogada para fora. v em px/ms. */
 function aoSoltar(x,larg,esq,dir,v=0){
  const fe=esq-x,fd=x+larg-dir,corte=larg*.2;
  if(fe>corte||(fe>0&&v<-.5))return 'esq';
  if(fd>corte||(fd>0&&v>.5))return 'dir';
  return '';
 }
 /** Até onde a vaga chegou, para a barra de etapas: só a confirmação do site completa a última. */
 const feitas=u=>u.resultado==='enviada'?FASES.length:u.resultado==='ensaio'?FASES.length-1:etapa(u.etapa)[1];

 /* ---------- cifra: ECDH P-256, HKDF e AES-GCM do próprio navegador ---------- */
 const txt=s=>new TextEncoder().encode(s),de64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const para64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
 const EC={name:'ECDH',namedCurve:'P-256'};
 function uuid(){if(crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');}
 async function novoAparelho(){const par=await crypto.subtle.generateKey(EC,false,['deriveBits']);return {id:uuid(),segredo:par.privateKey,chave:para64(await crypto.subtle.exportKey('raw',par.publicKey))};}
 async function chaveDaVaga(ap,im){
  const robo=await crypto.subtle.importKey('raw',de64(im.chave_robo),EC,false,[]),comum=await crypto.subtle.deriveBits({name:'ECDH',public:robo},ap.segredo,256);
  const base=await crypto.subtle.importKey('raw',comum,'HKDF',false,['deriveKey']);
  const k=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:txt(ap.id),info:txt('dassh-ao-vivo-v1|'+im.sessao)},base,{name:'AES-GCM',length:256},false,['decrypt']);
  return crypto.subtle.importKey('raw',await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(12),additionalData:txt('chave')},k,de64(im.embrulho)),'AES-GCM',false,['decrypt']);
 }
 async function abrirImagem(chave,im){
  const iv=new Uint8Array(12);new DataView(iv.buffer).setUint32(8,im.ordem);
  const b=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:txt(im.sessao+'|quadro|'+im.ordem)},chave,de64(im.dado))),t=b[0]<<8|b[1];
  const cab=JSON.parse(new TextDecoder().decode(b.subarray(2,2+t))),foto=b.subarray(2+t);
  if(foto[0]!==0xff||foto[1]!==0xd8)throw Error('imagem');
  return {cab,foto};
 }
 const comPrazo=(p,ms)=>new Promise((ok,erro)=>{const t=setTimeout(()=>erro(Error('Sem resposta do servidor.')),ms);p.then(v=>{clearTimeout(t);ok(v);},e=>{clearTimeout(t);erro(e);});});

 /* ---------- vagas que o robô pode tentar agora: portal com inscrição ligada e fora da espera entre tentativas ---------- */
 let pr={v:null,em:0,lendo:null},portais=null,vez=0;
 function lerProntas(api){
  if(pr.lendo||Date.now()-pr.em<60000)return pr.lendo;
  const g=vez,sites=portais?Promise.resolve(portais):api('GET','/rest/v1/talent_portais_catalogo?select=codigo&ativo=eq.true&inscricao=eq.true');
  return pr.lendo=Promise.all([sites,api('GET','/rest/v1/talent_fila_envio?select=portal&estado=eq.liberada&tentativas=lt.3&disponivel_em=lte.now&limit=1000')]).then(([c,f])=>{
   if(g!==vez)return;portais=c;const ok=new Set(c.map(x=>x.codigo));pr.v=f.filter(x=>ok.has(x.portal)).length;
  }).catch(()=>{}).then(()=>{if(g===vez){pr.em=Date.now();pr.lendo=null;}});
 }
 const semConta=r=>!r?.sessoes?.length&&!Number.isFinite(r?.prontas),contagem=r=>Number.isFinite(r?.prontas)?r.prontas:pr.v;
 const agoraE=(r,ctx)=>estado(r,{prontas:pr.v,esperando:ctx.esperando?.()||0,pausado:ctx.pausado?.()??null});

 /* ---------- peças das duas vistas (janela flutuante e visão completa) ---------- */
 const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
 const LUPA=svg('<path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.4 15.4 20 20M7.8 10.5h5.4"/><path class="mais" d="M10.5 7.8v5.4"/>');
 const EXPANDIR=svg('<path d="M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6"/>'),RECOLHER=svg('<path d="M5 12h10M11 7.5l4.5 4.5L11 16.5M19.5 5v14"/>');
 const MARCA='<img class="pulsa" src="../marca/simbolo.svg" alt="" draggable="false">',TRACOS=FASES.map(()=>'<i></i>').join('');
 const TELA=lupa=>'<div class="av-tela" data-a="tela"><div class="esq" data-a="esq"></div><div class="av-rola"><img data-a="img" alt="Tela do robô" draggable="false" hidden></div><div class="av-aviso" data-a="aviso" hidden><b data-a="aviso-t"></b><span data-a="aviso-s"></span></div><p class="av-faixa" data-a="faixa" hidden></p>'+
  (lupa?'<button type="button" class="av-lupa" data-a="lupa" aria-pressed="false" aria-label="Ampliar a imagem" hidden>'+LUPA+'</button>':'')+'</div>';
 const ERRO='<div class="av-erro" data-a="erro" hidden><span data-a="erro-t"></span></div>',ESPERA='<div class="av-espera" data-a="espera" hidden><b data-a="espera-t"></b></div>';
 const pecas=el=>{const e={};for(const x of el.querySelectorAll('[data-a]'))e[x.dataset.a]=x;return e;};
 const portal=p=>{const f=window.TalentPilot?.ui?.portal;return p?(f?f(p):p):'';};
 const marcarFases=(filhos,i,agora)=>[...filhos].forEach((li,k)=>{const f=k<i?'feita':agora&&k===i?'agora':'';if((li.dataset.f||'')!==f)li.dataset.f=f;});
 const quieto=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const rotulo=(el,t)=>{if(el.getAttribute('aria-label')!==t)el.setAttribute('aria-label',t);};

 /* ---------- janela que se arrasta e recolhe na borda ---------- */
 const GUARDA='dassh-talent:telinha',limite=(v,a,b)=>Math.min(Math.max(v,a),Math.max(a,b));
 function lerLugar(){try{const x=JSON.parse(localStorage.getItem(GUARDA)||'{}');return {lado:x.lado==='esq'?'esq':'dir',fx:limite(x.fx>=0?+x.fx:1,0,1),fy:limite(x.fy>=0?+x.fy:1,0,1),fechada:x.fechada===true};}catch(_){return {lado:'dir',fx:1,fy:1,fechada:false};}}
 function flutuar(casa,win,aba,ao){
  const lugar=lerLugar(),FOLGA=10,regua=casa.querySelector('.fl-area');let recolhida=false,oculta=true,puxando=null,arrastou=false;
  const guardar=()=>{try{localStorage.setItem(GUARDA,JSON.stringify(lugar));}catch(_){}};
  /** Onde a janela pode ficar: dentro das áreas seguras, abaixo do topo e sem cobrir a navegação. */
  function area(){
   const c=regua.getBoundingClientRect(),a={e:c.left,d:c.right,t:c.top,b:c.bottom};
   for(const x of document.querySelectorAll('.topo,.mesa-topo')){const r=x.getBoundingClientRect();if(r.height&&r.top<=1)a.t=Math.max(a.t,r.bottom);}
   for(const x of document.querySelectorAll('.abas,.pilot-nav')){const r=x.getBoundingClientRect();if(!r.height||!r.width)continue;if(r.width>r.height&&r.top>innerHeight/2)a.b=Math.min(a.b,r.top);else if(r.height>r.width&&r.left<=1)a.e=Math.max(a.e,r.right);}
   return a;
  }
  const mover=(el,x,y)=>{const t='translate3d('+Math.round(x)+'px, '+Math.round(y)+'px, 0px)';if(el.style.transform!==t)el.style.transform=t;};
  function medidas(){const a=area(),w=win.offsetWidth,h=win.offsetHeight,x0=a.e+FOLGA,x1=Math.max(x0,a.d-FOLGA-w),y0=a.t+FOLGA,y1=Math.max(y0,a.b-FOLGA-h);return {a,w,h,x0,x1,y0,y1,x:x0+lugar.fx*(x1-x0),y:y0+lugar.fy*(y1-y0)};}
  function colocar(){
   if(puxando||!casa.isConnected)return;
   const m=medidas(),dir=lugar.lado==='dir',fora=recolhida||oculta,visivel=recolhida&&!oculta,ay0=m.a.t+FOLGA,ay1=Math.max(ay0,m.a.b-FOLGA-aba.offsetHeight);
   mover(win,fora?(dir?innerWidth+24:-m.w-24):m.x,m.y);
   mover(aba,dir?(visivel?m.a.d-aba.offsetWidth:innerWidth+12):(visivel?m.a.e:-aba.offsetWidth-12),ay0+lugar.fy*(ay1-ay0));
   win.inert=fora;aba.inert=!visivel;win.classList.toggle('fora',fora);aba.classList.toggle('fora',!visivel);casa.dataset.lado=lugar.lado;
  }
  function pousar(x,y){const m=medidas();lugar.fx=m.x1>m.x0?limite((x-m.x0)/(m.x1-m.x0),0,1):1;lugar.fy=m.y1>m.y0?limite((y-m.y0)/(m.y1-m.y0),0,1):0;}
  function pegar(el){
   const naAba=el===aba;
   el.addEventListener('pointerdown',ev=>{if(ev.button||puxando)return;arrastou=false;const r=el.getBoundingClientRect();puxando={id:ev.pointerId,el,px:ev.clientX,py:ev.clientY,x0:r.left,y0:r.top,x:r.left,y:r.top,m:medidas(),h:r.height,rastro:[[ev.timeStamp,ev.clientX]]};});
   addEventListener('pointermove',el.puxa=ev=>{
    const p=puxando;if(!p||p.el!==el||p.id!==ev.pointerId)return;const dx=ev.clientX-p.px,dy=ev.clientY-p.py;
    if(!arrastou){if(Math.hypot(dx,dy)<6)return;arrastou=true;try{el.setPointerCapture(p.id);}catch(_){}casa.classList.add('puxando');}
    const d=lugar.lado==='dir';p.x=p.x0+(naAba?limite(dx,d?-90:0,d?0:90):dx);p.y=limite(p.y0+dy,p.m.y0,p.m.a.b-FOLGA-p.h);p.rastro.push([ev.timeStamp,ev.clientX]);if(p.rastro.length>5)p.rastro.shift();mover(el,p.x,p.y);
   });
   el.solta=ev=>{
    const p=puxando;if(!p||p.el!==el||p.id!==ev.pointerId)return;puxando=null;casa.classList.remove('puxando');if(!arrastou)return;
    setTimeout(()=>{arrastou=false;},0);
    const [t0,x0]=p.rastro[0],v=(ev.clientX-x0)/Math.max(1,ev.timeStamp-t0),largou=ev.type==='pointerup';
    if(naAba){const alt=p.m.a.b-FOLGA-p.h-p.m.y0;lugar.fy=alt>0?limite((p.y-p.m.y0)/alt,0,1):0;guardar();if(largou&&Math.abs(p.x-p.x0)>36)ao.abrir();else colocar();return;}
    pousar(p.x,p.y);const lado=largou?aoSoltar(p.x,p.m.w,p.m.a.e,p.m.a.d,v):'';
    if(lado){lugar.lado=lado;lugar.fx=lado==='dir'?1:0;guardar();ao.recolher();}else{guardar();colocar();}
   };
   addEventListener('pointerup',el.solta);addEventListener('pointercancel',el.solta);
   el.addEventListener('click',ev=>{if(arrastou){ev.stopPropagation();ev.preventDefault();}},true);  // soltar não é tocar
  }
  pegar(win);pegar(aba);
  const obs=new ResizeObserver(colocar);obs.observe(win);addEventListener('resize',colocar);
  return {lugar,guardar,colocar,
   mostrar(modo){oculta=modo==='nada';recolhida=modo==='aba';colocar();},
   lado(){lugar.lado=lugar.fx<.5?'esq':'dir';guardar();},  // recolhida pelo botão: vai para a borda mais perto
   seta(dx,dy){const m=medidas();if((dx>0&&lugar.fx>=1)||(dx<0&&lugar.fx<=0)){lugar.lado=dx>0?'dir':'esq';lugar.fx=dx>0?1:0;guardar();ao.recolher();return;}pousar(m.x+dx*32,m.y+dy*32);guardar();colocar();},
   fim(){obs.disconnect();removeEventListener('resize',colocar);for(const el of [win,aba]){removeEventListener('pointermove',el.puxa);removeEventListener('pointerup',el.solta);removeEventListener('pointercancel',el.solta);}}};
 }

 /* ---------- o motor: uma consulta só, para a vista que estiver aberta ---------- */
 let motor=null,naLinha=null;
 function ligar(ctx){
  const casa=n('div',null,'fl-casa');
  casa.innerHTML='<div class="fl-area"></div><section class="fl-win fora" aria-label="Telinha do robô"><header class="fl-topo"><button type="button" class="fl-mover" aria-label="Mover a telinha com as setas do teclado">'+MARCA+'</button><p role="status" aria-live="polite" data-a="titulo"></p>'+
    '<button type="button" class="fl-b" data-a="expandir" aria-label="Abrir a visão completa">'+EXPANDIR+'</button><button type="button" class="fl-b fl-rec" data-a="recolher" aria-label="Recolher na borda">'+RECOLHER+'</button></header>'+
   '<div class="fl-corpo">'+TELA(false)+'<div class="fl-texto"><div class="fl-vaga" data-a="linhaVaga"><div><b data-a="empresa"></b><span data-a="vaga"></span></div><button type="button" class="fl-prox" data-a="proximo" hidden></button></div>'+
    '<div class="fl-etapa" data-a="linhaEtapa"><span class="av-barra" data-a="fases" aria-hidden="true">'+TRACOS+'</span><span data-a="etapa"></span></div><span class="tag" data-a="ensaio" hidden>Ensaio: nada é enviado</span>'+
    '<div class="fl-parado" data-a="parado" hidden><b data-a="proxima"></b><span data-a="prontas"></span></div>'+ESPERA+ERRO+'</div></div></section>'+
   '<button type="button" class="fl-aba fora">'+MARCA+'<em hidden></em></button>';
  document.body.append(casa);
  const win=casa.querySelector('.fl-win'),aba=casa.querySelector('.fl-aba'),eJ=pecas(win),conta=aba.querySelector('em'),fotos=new Map();
  let e=eJ,d=null,modo='nada',vivo=true,pedida=false,ap=null,timer=0,volta=0,falhas=0,cegas=0,chaves={},ordem=[],atual=null,acabou=null,ultimo=null,trabalhava=false,pediu=false,postos={},todos=null,quadrosEm=0;  // todos: true se o banco manda a imagem de cada robô, false se não tem, null antes de perguntar

  const olha=()=>modo==='janela'||modo==='completa',foto=()=>fotos.get(atual);
  const tentativa=sim=>{pediu=sim;for(const b of document.querySelectorAll('.fl-win .av-erro .btn,dialog.av .av-erro .btn')){b.disabled=sim;por(b,sim?'Tentando…':'Tentar de novo');}};
  const tentar=()=>{falhas=0;cegas=0;tentativa(true);ja();},resolver=()=>{if(modo==='completa')voltar(false);recolher();ctx.ir('#fazer');if(!document.body.classList.contains('mobile-product'))document.getElementById('fazer')?.scrollIntoView();};
  const ligarBotoes=x=>{x.erro.append(btn('Tentar de novo','btn ink',tentar));x.espera.append(btn('Resolver','btn ink',resolver));};ligarBotoes(eJ);
  const lugar=flutuar(casa,win,aba,{abrir:()=>janela(),recolher:()=>recolher()});

  /* imagens: uma por robô, passada de uma vista para a outra sem piscar. Hoje o banco só manda a do robô em destaque. */
  function zoom(sim){if(!e.lupa)return;e.tela.dataset.zoom=sim?'1':'';e.lupa.setAttribute('aria-pressed',String(sim));rotulo(e.lupa,sim?'Reduzir a imagem':'Ampliar a imagem');const c=e.img.parentNode;c.scrollTo(sim?(c.scrollWidth-c.clientWidth)/2:0,0);}  // o conteúdo dos portais fica no meio da página
  function porFoto(){
   const f=foto();if(!f){if(!e.img.hidden)zoom(false);mostra(e.img,false);if(e.lupa)mostra(e.lupa,false);e.img.removeAttribute('src');return;}
   if(f.w>0&&f.h>0){e.tela.style.setProperty('--av-prop',f.w+'/'+f.h);e.tela.style.setProperty('--av-larg',String(f.w));}
   if(e.img.src!==f.url)e.img.src=f.url;e.img.alt='Tela do robô'+(f.site?' em '+f.site:'');mostra(e.img,true);if(e.lupa)mostra(e.lupa,true);
  }
  function apagar(id){const f=fotos.get(id);if(!f)return;fotos.delete(id);URL.revokeObjectURL(f.url);}
  function limparImagens(){for(const id of [...fotos.keys()])apagar(id);porFoto();}
  function aviso(t,s){mostra(e.aviso,!!t);por(e['aviso-t'],t);por(e['aviso-s'],s);}
  function erro(t){mostra(e.erro,!!t);por(e['erro-t'],t);}

  /* outros robôs: cartões pequenos; a imagem é opcional. O cartão é do lugar, não da vaga */
  function cartoes(lista){
   mostra(e.outros,lista.length>0);d.dataset.outros=String(lista.length);
   const tenho=new Map([...e.outros.children].map(x=>[x.dataset.posto,x]));
   lista.forEach((x,k)=>{
    const posto=x.lugar?'lugar-'+x.lugar:x.id;let c=tenho.get(posto);
    if(!c){c=btn(null,'av-robozinho',()=>escolher(c.dataset.id));c.dataset.posto=posto;c.innerHTML='<img alt="" hidden><small></small><b></b><span class="av-barra" aria-hidden="true">'+TRACOS+'</span><span></span>';}
    tenho.delete(posto);if(c.dataset.id!==x.id)c.dataset.id=x.id;
    const acabado=x.resultado!=null,[t,i]=acabado?[fim(x.resultado),feitas(x)]:etapa(x.etapa),[img,site,emp,bar,et]=c.children,f=fotos.get(x.id);por(site,portal(x.portal)||'Site');por(emp,x.empresa||'Empresa não informada');por(et,t);marcarFases(bar.children,i,!acabado);
    mostra(img,!!f);if(f){if(img.src!==f.url)img.src=f.url;}else img.removeAttribute('src');
    rotulo(c,'Acompanhar '+quem(x)+'. '+t);
    if(e.outros.children[k]!==c)e.outros.insertBefore(c,e.outros.children[k]||null);
   });
   for(const x of tenho.values())x.remove();
  }
  function escolher(id){const c=document.activeElement?.closest?.('.av-robozinho'),k=c?[...e.outros.children].indexOf(c):-1;ordem=destacar(ordem,id);pintar(ultimo);if(k>=0)e.outros.children[k]?.focus({preventScroll:true});ja();}

  const outros=lista=>ordem.slice(1).map(id=>lista.find(x=>x.id===id)).filter(Boolean),fila=()=>[...ordem].sort((a,b)=>(postos[a]||0)-(postos[b]||0)||(a<b?-1:1));

  function pintar(r){
   ultimo=r;naLinha?.(r);
   const todas=r.sessoes||[],fins=findos(r),lista=[...todas,...fins];ordem=lugares(ordem,lista,postos);postos=Object.fromEntries(lista.map(x=>[x.id,x.lugar]));
   const s=todas.find(x=>x.id===ordem[0])||null,f=s?null:fins.find(x=>x.id===ordem[0])||null,E=agoraE(r,ctx);
   if(trabalhava&&!todas.length)pr.em=0;trabalhava=!!todas.length;
   if(semConta(r))lerProntas(ctx.api)?.then(()=>{if(vivo&&ultimo===r)pintarEstado(r);});
   por(conta,todas.length);mostra(conta,todas.length>0);aba.dataset.k=E.k;rotulo(aba,(E.titulo||'Robô')+'. Abrir a telinha');
   if(!olha()){lugar.mostrar(todas.length||pedida?'aba':'nada');alinhar(casa);return;}
   for(const id of [...fotos.keys()]){const x=lista.find(y=>y.id===id);if(x?(x.coberta||x.etapa==='login'||(id!==ordem[0]&&!(todos&&modo==='completa'))):id!==atual||!!s)apagar(id);}
   if((s||f)&&ordem[0]!==atual){atual=ordem[0];acabou=null;cegas=0;}
   if(!s&&atual&&!acabou&&r.ultima?.id===atual)acabou={em:Date.now()};
   const fimA=!!f||!s&&!!acabou&&Date.now()-acabou.em<SEGURA_FIM&&(!!foto()||r.imagem?.sessao===atual);
   if(!s&&!fimA&&atual){apagar(atual);atual=null;acabou=null;}
   const est=s?'vivo':fimA?'fim':'parado';win.dataset.estado=est;if(d)d.dataset.estado=est;
   mostra(e.tela,!!s||fimA);mostra(e.linhaVaga,!!s||fimA);mostra(e.linhaEtapa,!!s||fimA);mostra(e.faixa,fimA);mostra(e.parado,!s&&!fimA);
   const u=f||r.ultima,v=s||(fimA?u:null);por(e.empresa,v?v.empresa||'Empresa não informada':'');por(e.vaga,v?v.vaga||'Vaga não informada':'');mostra(e.ensaio,!!v?.ensaio);
   if(s){
    const [t,i]=etapa(s.etapa),coberta=s.coberta||s.etapa==='login';por(e.etapa,t);marcarFases(e.fases.children,i,true);
    if(coberta)aviso('Tela coberta','Aqui o site pede senha ou código, e isso nunca aparece na telinha.');
    else if(r.cheio)aviso('Já há 4 aparelhos olhando','Feche a telinha em um deles para ver a imagem aqui.');else aviso('');
    mostra(e.esq,e.aviso.hidden&&!foto());
   }else if(fimA){por(e.etapa,'Terminou esta vaga');por(e.faixa,fim(u?.resultado));e.faixa.dataset.bom=/^(enviada|ensaio)$/.test(u?.resultado)?'1':'';aviso(foto()||!f?'':'Terminou',' ');mostra(e.esq,!foto()&&!f);marcarFases(e.fases.children,feitas(u||{}),false);}
   porFoto();
   if(e.proximo){mostra(e.proximo,ordem.length>1);if(ordem.length>1){const k=fila().indexOf(ordem[0])+1;por(e.proximo,k+' de '+ordem.length);rotulo(e.proximo,'Robô '+k+' de '+ordem.length+'. Ver o próximo');}}
   if(d)cartoes(outros(lista));
   pintarEstado(r);if(modo==='janela')lugar.mostrar('janela');alinhar(casa);if(d)alinhar(d);
  }
  function pintarEstado(r){
   if(!olha())return;const E=agoraE(r,ctx),parado=!e.parado.hidden;
   por(e.titulo,win.dataset.estado==='fim'&&!r.sessoes?.length?'Terminou esta vaga':E.titulo||'Em espera');
   if(parado){
    const h=rodada(r),q=contagem(r),tarde=q?atraso(r):'';
    por(e.proxima,r.pausado?'Nada é enviado durante a pausa':tarde?maiuscula(tarde):h?'Próxima rodada '+h:'Sem horário marcado');por(e.prontas,q?plural(q,'vaga pronta','vagas prontas')+' para o robô':q===0&&!r.pausado?'Nenhuma vaga pronta agora':'');
    if(e.ultima){const u=daqui(r);mostra(e.linhaUltima,!!u);por(e['ultima-v'],u?quem(u):'');por(e.ultima,ultima(r));}
   }
   const pede=parado&&ctx.textoEspera?.()||'';mostra(e.espera,!!pede);por(e['espera-t'],pede);
  }
  /** Abre as imagens que chegaram; devolve se alguma mudou. serve(id): ainda interessa quando terminar de abrir? */
  async function abrirImagens(lista,serve){
   let mudou=false;
   await Promise.all(lista.map(async im=>{
    if(!im?.embrulho||!im.dado||!serve(im.sessao)||fotos.get(im.sessao)?.ordem>=im.ordem)return;
    try{
     const chave=chaves[im.sessao]=chaves[im.sessao]||await chaveDaVaga(ap,im);
     const {cab,foto:bytes}=await abrirImagem(chave,im),nova=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'})),pronta=new Image();pronta.src=nova;
     try{await pronta.decode();}catch(_){URL.revokeObjectURL(nova);throw Error('imagem');}
     if(!vivo||!serve(im.sessao)||fotos.get(im.sessao)?.ordem>=im.ordem){URL.revokeObjectURL(nova);return;}
     const velha=fotos.get(im.sessao)?.url;fotos.set(im.sessao,{url:nova,w:cab.w,h:cab.h,site:cab.site,ordem:im.ordem});if(im.sessao===atual)cegas=0;mudou=true;
     if(velha)setTimeout(()=>URL.revokeObjectURL(velha),500);
    }catch(_){if(!serve(im.sessao))return;delete chaves[im.sessao];if(im.sessao===atual&&++cegas>=4)erro('Não deu para abrir a imagem neste aparelho. O robô segue trabalhando.');}
   }));
   return mudou;
  }
  const descoberta=id=>{const x=ultimo?.sessoes?.find(y=>y.id===id);return !(x?.coberta||x?.etapa==='login');};
  async function receber(r,g){
   if(win.dataset.estado==='parado')return;
   if(await abrirImagens([r.imagem],id=>g===volta&&id===atual&&descoberta(id))&&g===volta){porFoto();if(foto()&&!e.faixa.hidden)aviso('');if(foto())mostra(e.esq,false);}
  }
  /** A imagem de cada robô, de tempos em tempos e só com a visão de vários aberta. Banco sem a função: os cartões seguem sem imagem. */
  async function quadros(){
   if(todos===false||modo!=='completa'||!ap||!(ultimo?.sessoes?.length>1)||Date.now()-quadrosEm<QUADROS)return;
   quadrosEm=Date.now();const olho=ap.id,vistos={};for(const [id,f] of fotos)vistos[id]=f.ordem;
   try{
    const l=await comPrazo(ctx.api('POST',RPC+'_quadros',{p_olho:olho,p_vistos:vistos}),PRAZO);if(!vivo||ap?.id!==olho||!Array.isArray(l))return;todos=true;
    const mudou=await abrirImagens(l.filter(x=>x.sessao!==atual),id=>vivo&&modo==='completa'&&ap?.id===olho&&ordem.includes(id)&&descoberta(id));
    if(mudou&&d&&ultimo)cartoes(outros([...ultimo.sessoes,...findos(ultimo)]));
   }catch(x){if(x?.status===404)todos=false;}
  }
  async function consultar(){
   const g=++volta,olhando=olha();clearTimeout(timer);let espera=PASSO;
   if(!vivo||document.hidden)return;  // em segundo plano para de olhar; o robô deixa de fotografar em 15 segundos
   try{
    let corpo={};
    if(olhando){ap=ap||await novoAparelho();if(g!==volta||!vivo)return;corpo={p_olho:ap.id,p_chave:ap.chave,p_transmissao:atual||ordem[0]||null,p_desde:foto()?.ordem||0};}
    const r=await comPrazo(ctx.api('POST',RPC,corpo),PRAZO);
    if(g!==volta||!vivo)return;
    if(pediu)tentativa(false);if(falhas||cegas<4)erro('');falhas=0;win.removeAttribute('aria-busy');pintar(r);if(olhando){quadros();await receber(r,g);}
    if(!olhando)espera=r.sessoes?.length?4000:20000;  // recolhida: só a contagem, sem pedir imagem
    else if(!r.sessoes?.length&&win.dataset.estado!=='fim')espera=PARADO;
   }catch(x){
    if(g!==volta||!vivo)return;
    const insistiu=pediu;if(pediu)tentativa(false);falhas++;espera=Math.min(PASSO*2**falhas,15000);
    if(x?.status===404){erro('A telinha ainda não foi ligada no servidor.');return;}
    if(falhas>=2||insistiu)erro((insistiu?'Ainda sem conexão.':'Sem conexão agora.')+' O robô não depende disso e segue trabalhando.');
   }
   if(g===volta&&vivo)timer=setTimeout(consultar,espera);
  }
  const ja=()=>{consultar();};
  // Parou de olhar: o robô deixa de fotografar na hora. Se o aviso não sair, o banco percebe em 15 segundos.
  const parou=()=>{if(ap)ctx.api('POST',RPC,{p_olho:ap.id,p_chave:''}).catch(()=>{});};
  const visivel=()=>{if(document.hidden){if(olha())parou();}else ja();};
  document.addEventListener('visibilitychange',visivel);

  function janela(foco){
   pedida=true;lugar.lugar.fechada=false;lugar.guardar();if(modo==='completa')return;
   const nova=modo!=='janela';modo='janela';e=eJ;
   if(nova){
    if(ultimo)pintar(ultimo);
    else{win.dataset.estado='abrindo';win.setAttribute('aria-busy','true');por(e.titulo,'Procurando o robô…');for(const k of ['linhaVaga','linhaEtapa','parado'])mostra(e[k],false);}
    ja();
   }
   else{win.classList.add('oi');setTimeout(()=>win.classList.remove('oi'),700);}  // já estava aberta: mostra onde ela está
   lugar.mostrar('janela');alinhar(casa);if(foco)e.expandir.focus({preventScroll:true});
  }
  function recolher(foco){
   if(modo==='aba')return lugar.colocar();if(olha())parou();
   modo='aba';volta++;ap=null;chaves={};atual=null;acabou=null;limparImagens();erro('');lugar.mostrar('aba');if(ultimo)pintar(ultimo);alinhar(casa);if(foco)aba.focus({preventScroll:true});ja();
  }
  function completa(){
   if(d)return;
   d=n('dialog',null,'ficha av');d.setAttribute('aria-labelledby','av-tit');
   d.innerHTML='<div class="ficha-pega" aria-hidden="true"></div>'+
    '<header class="av-topo">'+MARCA+'<div><h2 id="av-tit">Robô ao vivo</h2><p class="faint small" role="status" aria-live="polite" data-a="titulo"></p></div><button type="button" class="ficha-fechar" aria-label="Voltar para a telinha">✕</button></header>'+
    '<div class="av-corpo"><div class="av-destaque">'+TELA(true)+
     '<div data-a="linhaEtapa"><ol class="av-fases" data-a="fases" aria-hidden="true">'+FASES.map(f=>'<li><i></i>'+f+'</li>').join('')+'</ol></div>'+
     '<div class="av-vaga" data-a="linhaVaga"><b data-a="empresa"></b><span data-a="vaga"></span><span class="av-et" data-a="etapa"></span><span class="tag" data-a="ensaio" hidden>Ensaio: nada é enviado</span></div>'+
     '<dl class="av-parado" data-a="parado" hidden><div><dt>Agora</dt><dd><b data-a="proxima"></b><span data-a="prontas"></span></dd></div><div data-a="linhaUltima" hidden><dt>Última atividade do robô</dt><dd><b data-a="ultima-v"></b><span data-a="ultima"></span></dd></div></dl>'+ESPERA+ERRO+'</div>'+
     '<div class="av-outros" data-a="outros" role="group" aria-label="Outros robôs trabalhando" hidden></div></div>'+
    '<footer class="av-pe faint small"><span>Você só observa, sem interferir.</span></footer>';
   d.querySelector('footer').append(btn('Tirar a telinha','te-link',()=>{encerrar(true);ctx.avisar?.('Telinha guardada. Ela volta pelo botão do Início.');}));
   document.body.append(d);modo='completa';e=pecas(d);ligarBotoes(e);e.lupa.onclick=e.img.onclick=()=>zoom(e.tela.dataset.zoom!=='1');
   const este=d;este.addEventListener('close',()=>{if(d===este)voltar(true);});
   este.addEventListener('cancel',x=>{x.preventDefault();voltar(true);});este.addEventListener('click',x=>{if(x.target===este)voltar(true);});este.querySelector('.ficha-fechar').onclick=()=>voltar(true);
   if(ultimo)pintar(ultimo);else{este.dataset.estado='abrindo';por(e.titulo,'Procurando o robô…');mostra(e.linhaEtapa,false);mostra(e.linhaVaga,false);}
   este.showModal();este.querySelector('.ficha-fechar').focus({preventScroll:true});lugar.mostrar('nada');alinhar(este);
  }
  function voltar(foco){
   if(!d)return;const x=d;d=null;e=eJ;modo='janela';if(ultimo)pintar(ultimo);lugar.mostrar('janela');
   const fecha=()=>{if(x.open)x.close();x.remove();if(foco&&vivo&&modo==='janela')eJ.expandir.focus({preventScroll:true});};
   if(quieto()||!x.open)fecha();else{x.classList.add('saindo');setTimeout(fecha,240);}
  }
  /** deVez: a pessoa tirou a telinha; ela só volta quando for pedida. */
  function encerrar(deVez){
   if(!vivo)return;if(olha())parou();vivo=false;volta++;clearTimeout(timer);document.removeEventListener('visibilitychange',visivel);
   if(deVez){lugar.lugar.fechada=true;lugar.guardar();}
   const x=d;d=null;lugar.fim();casa.remove();motor=null;ap=null;chaves={};
   const fecha=()=>{if(x){if(x.open)x.close();x.remove();}for(const id of [...fotos.keys()])apagar(id);};
   if(x&&deVez&&!quieto()){x.classList.add('saindo');setTimeout(fecha,240);}else fecha();
  }
  eJ.expandir.onclick=eJ.tela.onclick=completa;eJ.recolher.onclick=()=>{lugar.lado();recolher(true);};aba.onclick=()=>janela(true);
  eJ.proximo.onclick=()=>{const ids=fila();escolher(ids[(ids.indexOf(ordem[0])+1)%ids.length]);};
  win.querySelector('.fl-mover').onkeydown=x=>{const p={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[x.key];if(p){x.preventDefault();lugar.seta(...p);if(modo==='aba')aba.focus({preventScroll:true});}};
  win.addEventListener('keydown',x=>{if(x.key==='Escape'){x.preventDefault();lugar.lado();recolher(true);}});
  lugar.mostrar('nada');
  return motor={janela,encerrar,discreta(r){modo='aba';requestAnimationFrame(()=>{if(vivo&&modo==='aba')pintar(r);});timer=setTimeout(consultar,4000);}};
 }
 const abrir=ctx=>{(motor||ligar(ctx)).janela(true);};

 /* ---------- o robô no Início ---------- */
 function linha(ctx){
  const el=n('div',null,'av-robo'),ponto=n('i'),p=n('p'),t=n('b','Robô'),det=n('span',''),ap=n('span','','av-apoio'),b=btn('Ver o robô','btn peq',()=>abrir(ctx));let em=0,lendo=false,desligada=false,ult=null,leu=false;
  p.append(t,det);el.append(ponto,p,ap,b);el.dataset.esq='1';
  const desenhar=()=>{
   const E=agoraE(ult,ctx);mostra(el,!leu||!!E.k);mostra(b,!desligada);
   if(!leu)return;delete el.dataset.esq;el.dataset.k=E.k;por(t,E.titulo);por(det,E.detalhe?' · '+E.detalhe:'');por(ap,E.apoio);por(b,E.k==='vivo'?'Ver ao vivo':'Ver o robô');b.classList.toggle('ink',E.k==='vivo');alinhar(el);
  };
  const minha=r=>{em=Date.now();ult=r?.robo?r:null;leu=true;desenhar();if(semConta(ult))lerProntas(ctx.api)?.then(desenhar);};  // a telinha aberta também atualiza este cartão
  return {el,async pintar(forcar){
   if(forcar)em=0;
   naLinha=minha;desenhar();alinhar(el);
   if(desligada||lendo||document.hidden||Date.now()-em<12000)return;
   lendo=true;em=Date.now();
   try{
    const r=await comPrazo(ctx.api('POST',RPC,{}),PRAZO);minha(r);
    if(r?.sessoes?.length&&!motor&&!lerLugar().fechada&&el.isConnected)ligar(ctx).discreta(r);  // o robô começou: a abinha aparece sozinha, recolhida
   }catch(x){if(x?.status===404)desligada=true;leu=true;desenhar();if(desligada)lerProntas(ctx.api)?.then(desenhar);}  // servidor sem a telinha: mostra só o que o app já sabe
   finally{lendo=false;}
  }};
 }
 function fechar(){motor?.encerrar(false);naLinha=null;vez++;pr={v:null,em:0,lendo:null};}
 return {abrir,linha,fechar,puras:{etapa,fim,quando,rodada,atraso,ultima,feitas,estado,lugares,findos,destacar,aoSoltar,FASES}};
})();
