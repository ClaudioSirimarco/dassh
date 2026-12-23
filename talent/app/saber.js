/* "O que o robô sabe de você": questionário curto e a lista do que já é sabido, com corrigir e apagar.
   Cada toque grava na hora (talent_fatos_gravar) e a tela muda antes da resposta; se der erro, volta ao que era e oferece tentar de novo.
   As regras ficam em saber-logica.js; aqui é só tela e gravação. */
window.TalentSaber=(()=>{
 'use strict';
 const L=window.TalentSaberLogica,RPC='/rest/v1/rpc/talent_fatos_',PERGUNTAS='/rest/v1/talent_perguntas?select=texto,contexto&estado=eq.aberta&limit=500',ESPERA=20000,PAGINA=6;
 const n=(tag,t,cls)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e;};
 const bt=(t,cls,fn)=>{const b=n('button',t,cls);b.type='button';if(fn)b.onclick=fn;return b;};
 const plural=(q,um,varios)=>q+' '+(q===1?um:varios);
 let vivo=null; // a tela aberta
 const sujo=()=>!!vivo&&(vivo.gravando()>0||vivo.falhas()>0);

 /** Quantos itens pedidos agora ainda não têm resposta. Usado no atalho da aba Fazer. */
 const quantos=(fatos,faltando,perguntas)=>L.questionario({fatos,faltando,perguntas}).pedidos;

 function mount(host,session,api,reauth){
  let fechada=false,carregou=false,total=0,emVoo=0,fila=Promise.resolve(),vez=0;
  const fatos=new Map(),falhas=new Map(),recado=new Map(),apagados=new Map(),toques=new Map(),abertos=new Set(),paginas=new Map();
  let faltando=[],perguntas=[],ordem=null,editando='';
  const raiz=n('div',null,'sb'),conta=n('p','','sb-conta'),avisos=n('div',null,'sb-avisos'),corpo=n('div',null,'sb-corpo');
  conta.setAttribute('role','status');avisos.setAttribute('role','alert');conta.hidden=true;raiz.append(conta,avisos,corpo);host.replaceChildren(raiz);
  const valida=()=>!fechada&&raiz.isConnected;
  const vencida=()=>Date.now()>=session.expira;
  const pedir=(metodo,url,dados)=>{let t;const limite=new Promise((_,no)=>{t=setTimeout(()=>no(new Error('demorou')),ESPERA);});return Promise.race([vencida()?Promise.reject(Object.assign(new Error('sessao'),{status:401})):api(metodo,url,dados,session.access_token),limite]).finally(()=>clearTimeout(t));};
  const motivo=e=>e?.status===401||vencida()?'Sua sessão expirou. Entre de novo.':navigator.onLine===false?'Você está sem internet.':e?.status===404?'Esta parte ainda não está ligada na sua conta.':'O servidor não confirmou.';
  const eu={gravando:()=>emVoo,falhas:()=>falhas.size};vivo=eu;

  // ---------- leitura ----------
  async function ler(){
   const [f,q,p]=await Promise.all([pedir('POST',RPC+'listar',{}),pedir('POST',RPC+'faltando',{}),pedir('GET',PERGUNTAS).catch(()=>[])]);
   if(!Array.isArray(f))throw new Error('formato');
   fatos.clear();for(const x of f)if(L.vale(x))fatos.set(x.assunto,x);
   faltando=Array.isArray(q)?q:[];perguntas=Array.isArray(p)?p:[];
  }
  function esqueleto(){const s=n('div',null,'sb-esq');s.setAttribute('aria-hidden','true');s.append(n('div',null,'esq sb-esq-t'));for(let i=0;i<5;i++)s.append(n('div',null,'esq sb-esq-i'));corpo.replaceChildren(s);}
  async function carregar(){
   esqueleto();
   try{await ler();if(!valida())return;carregou=true;montar();}
   catch(e){if(!valida())return;const v=n('div',null,'sb-vazio'),s=e?.status===401||vencida();v.append(n('strong',s?'Sua sessão expirou':'Não deu para carregar'),n('p',motivo(e)),s?bt('Entrar','btn ink',reauth):bt('Tentar de novo','btn ink',carregar));corpo.replaceChildren(v);}
  }

  // ---------- gravação: um toque, uma chamada, em ordem ----------
  function gravar(novo){
   const a=novo.assunto,antes=fatos.get(a)||null,meu=++vez;toques.set(a,meu);
   if(novo.valor==null)fatos.delete(a);else fatos.set(a,novo);
   falhas.delete(a);recado.set(a,'Guardando…');emVoo++;pintar();
   fila=fila.then(async()=>{
    let r=null,erro=null;
    // Dois toques seguidos no mesmo item: só o último vai para o banco.
    if(toques.get(a)===meu){
     try{r=await pedir('POST',RPC+'gravar',{p_fatos:[novo]});}catch(e){erro=e;}
     if(!erro)confirmado.set(a,novo.valor==null?null:novo);
    }
    emVoo--;if(!erro&&r)espelhar(a,novo.valor);
    const q=Number(r&&r.perguntas_fechadas)||0;if(q){total+=q;document.dispatchEvent(new CustomEvent('talent:fatos',{detail:{fechadas:q}}));}
    if(toques.get(a)!==meu)return;
    if(erro){
     const volta=confirmado.has(a)?confirmado.get(a):inicial.get(a)||null;if(volta)fatos.set(a,volta);else fatos.delete(a);
     recado.delete(a);apagados.delete(a);falhas.set(a,{novo,motivo:motivo(erro),sessao:erro.status===401||vencida()});
    }else if(r)recado.set(a,q?'Guardado. '+plural(q,'pergunta respondida','perguntas respondidas')+'.':novo.valor==null?'Apagado.':'Guardado.');
    if(valida())pintar();
   });
   if(antes&&!inicial.has(a))inicial.set(a,antes);
  }
  const confirmado=new Map(),inicial=new Map();
  // As outras telas (currículo e Fazer) leem o mapa de ferramentas: ele acompanha. O fato já está guardado; se isto falhar, nada se perde.
  let filaMapa=Promise.resolve();
  function espelhar(a,valor){if(a.startsWith('ferramenta:')&&window.TalentPerfilUI?.salvarFerramentas)filaMapa=filaMapa.then(()=>window.TalentPerfilUI.salvarFerramentas((m,u,d,x)=>api(m,u,d,session.access_token,x),{[a.slice(11)]:valor})).catch(()=>{});}
  const responder=(a,valor)=>{const antes=fatos.get(a);if(valor!=null&&antes&&L.escolhaDe(antes)===String(valor))return;gravar(L.fatoNovo(a,valor,antes));};

  // ---------- tela ----------
  const sincronizar=(pai,itens)=>window.TalentQuestions.sincronizarFilhos(pai,itens);
  const sincPintar=(pai,itens)=>{sincronizar(pai,itens);for(const e of pai.children)e._pinta?.();};
  const poe=(e,t)=>{if(e.textContent!==t)e.textContent=t;};
  function escolhas(a,ops,cls,rotulo,depois){
   const g=n('div',null,cls),bs=[];g.setAttribute('role','group');g.setAttribute('aria-label',rotulo);
   for(const [v,t] of ops){const b=bt(t,'sb-op',()=>{responder(a,v);depois?.();});bs.push([b,v]);g.append(b);}
   g._pinta=()=>{const x=L.escolhaDe(fatos.get(a));for(const [b,v] of bs)b.setAttribute('aria-pressed',String(x===v));};g._pinta();return g;
  }
  const classeOps=ops=>'sb-ops'+(ops.length===4&&ops.every(o=>o[1].length<=16)?' q4':ops.length<=3&&ops.every(o=>o[1].length<=16)?' q'+ops.length:ops.length>3&&ops.every(o=>o[1].length<=26)?' par':'');
  const opsDe=i=>i.tipo==='nivel'?L.NIVEIS:i.tipo==='cert'?L.CERT:i.opcoes;
  function campo(i,valor,depois){
   const f=n('form',null,'sb-campo'),c=n('input',null,'campo');c.type='text';c.maxLength=1000;c.value=valor||'';c.placeholder='Sua resposta';c.setAttribute('aria-label',i.rotulo);c.autocomplete='off';
   const b=n('button','Guardar','btn ink');b.type='submit';f.append(c,b);f.onsubmit=e=>{e.preventDefault();e.stopPropagation();const t=c.value.trim();if(!t){c.focus();return;}responder(i.assunto,t);depois?.();};return f;
  }
  function linhaPergunta(i){
   const l=n('div',null,'sb-item'),cab=n('div',null,'sb-item-t'),nota=n('small','','sb-nota');cab.append(n('b',i.rotulo));if(i.abertas)cab.append(n('small',plural(i.abertas,'pergunta','perguntas')));
   const ops=opsDe(i),ed=i.tipo==='texto'?campo(i,''):escolhas(i.assunto,ops,classeOps(ops),i.rotulo);l.append(cab,ed,nota);
   l._pinta=()=>{ed._pinta?.();const t=recado.get(i.assunto)||'';poe(nota,t);nota.hidden=!t;l.classList.toggle('feito',fatos.has(i.assunto));};return l;
  }
  function gaveta(chave,nome,filhos){
   const g=n('section',null,'sb-grupo'),cab=bt(null,'sb-gaveta'),t=n('span'),sub=n('small',''),lista=n('div',null,'sb-lista');t.append(n('strong',nome),sub);cab.append(t);
   lista.id='sb-'+chave.replace(/[^a-z0-9]+/gi,'-');cab.setAttribute('aria-controls',lista.id);
   cab.onclick=()=>{abertos.has(chave)?abertos.delete(chave):abertos.add(chave);g._pinta();};g.append(cab,lista);
   g._pinta=()=>{const v=abertos.has(chave);g.classList.toggle('aberto',v);cab.setAttribute('aria-expanded',String(v));lista.hidden=!v;filhos(lista,sub,v);};return g;
  }
  function pintarPerguntas(chave,g,lista,sub,aberta){
   const faltam=g.itens.filter(i=>i.abertas&&!fatos.has(i.assunto)).length,vazios=g.itens.filter(i=>!fatos.has(i.assunto)).length;
   poe(sub,faltam?plural(faltam,'pedida agora','pedidas agora'):vazios?(g.pedidos?'Tudo que pediram está respondido':'Se quiser adiantar'):'Tudo respondido');sub.classList.toggle('pede',!!faltam);
   if(!aberta)return;const ver=paginas.get(chave)||(Math.min(g.pedidos,PAGINA*2)||PAGINA),l=g.itens.slice(0,ver).map(i=>({k:i.assunto,sig:i.rotulo,fazer:()=>linhaPergunta(i)}));
   if(g.itens.length>ver)l.push({k:'mais',sig:String(ver),fazer:()=>bt('Ver mais ('+(g.itens.length-ver)+')','btn sb-mais',()=>{paginas.set(chave,ver+PAGINA*2);pintar();lista.children[ver]?.querySelector('button,input')?.focus({preventScroll:true});})});
   sincPintar(lista,l);
  }
  function linhaSabe(i){
   const l=n('div',null,'sb-sabe'),t=n('div',null,'sb-sabe-t'),v=n('span',i.texto,'sb-valor');t.append(n('b',i.rotulo),v);l.append(t);
   const abre=bt(editando===i.assunto?'Fechar':'Corrigir','sb-link',()=>{editando=editando===i.assunto?'':i.assunto;pintar();raiz.querySelector('[data-editor]')?.querySelector('button,input')?.focus({preventScroll:true});});abre.setAttribute('aria-label',(editando===i.assunto?'Fechar ':'Corrigir ')+i.rotulo);abre.setAttribute('aria-expanded',String(editando===i.assunto));l.append(abre);
   if(editando===i.assunto){
    const e=n('div',null,'sb-editor');e.dataset.editor='1';const fim=()=>{editando='';pintar();};
    if(i.corrige==='texto')e.append(campo(i,i.oculto?'':i.fato.assunto==='ultimo_salario'?String(i.fato.valor):i.texto,fim));else if(i.corrige){const ops=i.corrige==='nivel'?L.NIVEIS:i.corrige==='cert'?L.CERT:L.SN;e.append(escolhas(i.assunto,ops,classeOps(ops),i.rotulo,fim));}
    else e.append(n('p','Isto vem do seu histórico. Se estiver errado, apague e o robô pergunta de novo.','sb-dica'));
    e.append(bt('Apagar','sb-link apaga',()=>{const f=fatos.get(i.assunto);editando='';apagados.set(i.assunto,{f,i});gravar({assunto:i.assunto,valor:null});}));l.append(e);
   }
   return l;
  }
  function linhaApagada({f,i}){const l=n('div',null,'sb-sabe sb-apagado'),t=n('div',null,'sb-sabe-t');t.append(n('b',i.rotulo),n('span','Apagado','sb-valor'));l.append(t,bt('Desfazer','sb-link',()=>{apagados.delete(i.assunto);gravar(f);}));return l;}
  function pintarSabe(g,lista,sub,aberta){
   poe(sub,plural(g.itens.filter(i=>!i.apagado).length,'resposta','respostas'));if(!aberta)return;
   sincPintar(lista,g.itens.map(i=>({k:i.assunto,sig:JSON.stringify([i.apagado,i.texto,editando===i.assunto]),fazer:()=>i.apagado?linhaApagada(apagados.get(i.assunto)):linhaSabe(i)})));
  }
  function sabidos(){
   const l=L.conhecidos([...fatos.values()]);
   for(const [a,x] of apagados)if(!fatos.has(a)){const nome=L.conhecidos([x.f])[0].nome;let g=l.find(y=>y.nome===nome);if(!g){g={nome,itens:[]};l.push(g);}g.itens.push({...x.i,apagado:true});g.itens.sort((p,q)=>p.rotulo.localeCompare(q.rotulo));}
   return l;
  }
  function montar(){
   // A ordem nasce uma vez: responder não faz a lista pular debaixo do dedo.
   ordem=L.questionario({fatos:[...fatos.values()],faltando,perguntas});
   const topo=n('div',null,'sb-topo');topo.append(n('p','','sb-resumo'));
   const perg=n('div',null,'sb-grupos'),h=n('h3','O robô já sabe'),sab=n('div',null,'sb-grupos');corpo.replaceChildren(topo,perg,h,sab);
   if(ordem.pedidos&&ordem.grupos[0])abertos.add('p:'+ordem.grupos[0].nome);pintar();
  }
  function pintar(){
   if(!carregou||!valida())return;
   conta.hidden=!total;if(total)poe(conta,plural(total,'pergunta respondida agora','perguntas respondidas agora'));
   const avs=[...falhas];sincronizar(avisos,avs.slice(0,3).map(([a,f])=>({k:a,sig:f.motivo+JSON.stringify(f.novo),fazer(){
    const c=n('div',null,'fz-falha'),t=n('div');t.append(n('b','Não foi guardado'),n('span',L.rotuloDe(a)),n('small',f.motivo));c.append(t,f.sessao?bt('Entrar','btn ink peq',reauth):bt('Tentar de novo','btn ink peq',()=>gravar(f.novo)));return c;}})));
   const [topo,perg,h,sab]=corpo.children,falta=ordem.grupos.reduce((s,g)=>s+g.itens.filter(i=>i.abertas&&!fatos.has(i.assunto)).length,0);
   poe(topo.firstChild,falta?'Responda uma vez e o robô não pergunta de novo. '+plural(falta,'resposta ajuda','respostas ajudam')+' as vagas de agora.':'As vagas de agora não pedem nada daqui. Se quiser, adiante o que as próximas costumam perguntar.');
   sincPintar(perg,ordem.grupos.map(g=>({k:g.nome,sig:'1',fazer:()=>gaveta('p:'+g.nome,g.nome,(l,s,v)=>pintarPerguntas('p:'+g.nome,g,l,s,v))})));
   const sb=sabidos();h.hidden=!sb.length;
   atuais=new Map(sb.map(g=>[g.nome,g]));sincPintar(sab,sb.map(g=>({k:g.nome,sig:'1',fazer:()=>gaveta('s:'+g.nome,g.nome,(l,s,v)=>pintarSabe(atuais.get(g.nome)||g,l,s,v))})));
  }
  let atuais=new Map();
  carregar();
  return ()=>{fechada=true;if(vivo===eu)vivo=null;};
 }
 return {mount,quantos,sujo};
})();
