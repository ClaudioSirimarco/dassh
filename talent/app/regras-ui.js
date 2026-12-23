/* DASSH Talent — botões e chaves de "Minha busca" (Localização, Regras, Portais). Só tela: o texto vem e volta por regras-logica.js
   e quem grava é o profile.js. Cada controle muda na hora e avisa pelo `tocou`; o retorno (salvando, salvo, erro) chega por `aviso`. */
window.TalentRegrasUI=(()=>{
 'use strict';
 const R=()=>window.TalentRegras;
 const n=(t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=v;if(c)e.className=c;return e;};
 const bt=(t,c)=>{const b=n('button',t,c);b.type='button';return b;};
 let serie=0;

 // Barra única de retorno. aria-live para leitor de tela; "Salvo" some sozinho, erro fica até a pessoa resolver.
 function aviso(){
  const el=n('div',null,'rg-aviso'),tx=n('span'),acao=bt('Tentar de novo','rg-aviso-b');el.hidden=true;acao.hidden=true;tx.setAttribute('role','status');el.append(n('i'),tx,acao);
  let some=null;
  const alinhar=x=>requestAnimationFrame(()=>{try{for(const a of x.getAnimations({subtree:true}))if(a.effect.getTiming().iterations===Infinity)a.startTime=0;}catch(_){}});
  function sinal(alvos,estado,texto,tentar,breve){
   for(const a of el.parentElement?.querySelectorAll('[data-g=falta],[data-g=erro]')||[])if(a!==el)delete a.dataset.g;
   for(const a of alvos||[])if(a?.dataset){a.dataset.g=estado;if(estado==='salvando')alinhar(a);if(estado==='salvo')setTimeout(()=>{if(a.dataset.g==='salvo')delete a.dataset.g;},1600);}
   if(!texto)return;
   clearTimeout(some);el.hidden=false;el.dataset.g=estado;if(estado==='salvando')alinhar(el);tx.textContent=texto;acao.hidden=!tentar;acao.textContent=tentar?.rotulo||'Tentar de novo';acao.onclick=tentar?()=>{acao.hidden=true;tentar();}:null;
   if(estado==='salvo'||breve)some=setTimeout(limpar,breve?6000:1800);
  }
  function limpar(){clearTimeout(some);el.hidden=true;tx.textContent='';acao.hidden=true;for(const a of el.parentElement?.querySelectorAll('[data-g=falta],[data-g=erro]')||[])if(a!==el)delete a.dataset.g;}
  return {el,sinal,limpar};
 }

 // Chave liga/desliga. aoMudar(novo, botão) devolve false para recusar.
 function chave(rotulo,desc,ler,aoMudar,extra){
  const b=bt(null,'rg-chave'),t=n('span',null,'rg-chave-t');b.setAttribute('role','switch');t.append(n('strong',rotulo));if(desc)t.append(n('small',desc));if(extra)t.append(extra);b.append(t,n('i'));
  const pintar=()=>b.setAttribute('aria-checked',String(!!ler()));
  b.onclick=()=>{if(aoMudar(!ler(),b)!==false)pintar();};pintar();return {el:b,pintar};
 }
 // Botões de escolha. `ler()` devolve a lista marcada; tocar(opção, botão) decide.
 function botoes(rotulo,opcoes,ler,tocar){
  const el=n('div',null,'tp-chips rg-chips');el.setAttribute('role','group');el.setAttribute('aria-label',rotulo);let mapa=new Map();
  function montar(l){const antes=mapa;mapa=new Map();for(const o of l){let b=antes.get(o);if(!b){b=bt(o,'chip');b.onclick=()=>{tocar(o,b);pintar();};}mapa.set(o,b);}const f=[...mapa.values()];if(f.length!==el.children.length||f.some((b,i)=>el.children[i]!==b))el.replaceChildren(...f);pintar();}
  function pintar(){const m=ler();for(const [o,b] of mapa)b.setAttribute('aria-pressed',String(m.includes(o)));}
  montar(opcoes);return {el,montar,pintar};
 }
 // Etiquetas removíveis.
 function etiquetas(vazio,ler,tirar){
  const el=n('div',null,'tp-chips rg-tags');
  const pintar=()=>{const l=ler();el.replaceChildren(...l.map(x=>{const b=bt(null,'chip tp-term');b.setAttribute('aria-label','Remover '+x);b.append(n('span',x),n('b','×'));b.onclick=()=>{if(tirar(x,b)!==false)pintar();};return b;}));if(!l.length&&vazio)el.append(n('span',vazio,'faint small'));};
  pintar();return {el,pintar};
 }
 // Campo curto + Adicionar. por(texto) devolve o motivo quando não aceita.
 function incluir(rotulo,exemplo,por){
  const el=n('div',null,'rg-inclui'),linha=n('div',null,'tp-terms-row'),i=n('input',null,'campo'),b=bt('Adicionar','btn'),m=n('p','','small erro');i.type='text';i.maxLength=40;i.placeholder=exemplo;i.enterKeyHint='done';i.setAttribute('aria-label',rotulo);m.setAttribute('role','status');m.hidden=true;
  const vai=()=>{const ruim=i.value.trim()?por(i.value,b):'Escreva algo antes de adicionar.';m.hidden=!ruim;m.textContent=ruim||'';if(!ruim)i.value='';i.focus({preventScroll:true});};
  b.onclick=vai;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();vai();}};i.oninput=()=>{m.hidden=true;};linha.append(i,b);el.append(linha,m);return {el,campo:i};
 }
 // Ao sair do campo, `saiu` relê o texto: palavra solta vira botão ou etiqueta, que é como a nota já a trata.
 // "Outra regra": fechada quando vazia; a caixa cresce com o texto, nada fica cortado.
 function outra(rotulo,exemplo,max,ler,mudou,saiu){
  const el=n('div',null,'rg-outra'),abre=bt('Escrever '+rotulo.toLowerCase(),'rg-mais'),caixa=n('div'),id='rg-o'+(++serie),l=n('label',null,'tp-label'),t=n('textarea',null,'campo'),nota=n('p','Opcional. O analista lê este texto antes de separar a vaga.','faint small');
  t.id=id;t.rows=2;t.maxLength=max;t.placeholder=exemplo;l.append(n('span',rotulo),t);caixa.append(l,nota);el.append(abre,caixa);let aberta=false,espera=null;
  const cresce=()=>{t.style.height='auto';if(t.scrollHeight)t.style.height=t.scrollHeight+2+'px';};
  const pintar=()=>{if(t.value!==ler())t.value=ler();const v=aberta||!!t.value;caixa.hidden=!v;abre.hidden=v;cresce();};
  const vai=()=>{clearTimeout(espera);espera=null;if(t.value.trim()!==ler().trim())mudou(t.value.trim(),t);};
  abre.onclick=()=>{aberta=true;pintar();t.focus();};
  t.oninput=()=>{cresce();clearTimeout(espera);espera=setTimeout(vai,1200);};t.onblur=()=>{vai();saiu?.();if(!t.value.trim()){aberta=false;pintar();}};
  new ResizeObserver(()=>{if(t.offsetParent)cresce();}).observe(el);pintar();return {el,pintar};
 }
 // Regras do sistema: informação, não é controle.
 function sempre(itens){
  const ul=n('ul',null,'rg-sempre');for(const [t,d] of itens){const li=n('li'),x=n('span');x.append(n('strong',t),n('small',d));li.append(x,n('em','Sempre ligado'));ul.append(li);}return ul;
 }
 function regiao(opcoes,ler,tocar){
  const el=n('div',null,'tp-modes rg-regiao'),bs=[];el.setAttribute('role','radiogroup');el.setAttribute('aria-label','Região');
  for(const [k,t,d] of opcoes){const b=bt(null,'tp-mode');b.setAttribute('role','radio');b.append(n('strong',t),n('span',d));b.onclick=()=>{if(ler()!==k){tocar(k,b);pintar();}};
   b.onkeydown=e=>{const d=e.key==='ArrowDown'||e.key==='ArrowRight'?1:e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:0;if(d){e.preventDefault();const x=bs[(bs.findIndex(y=>y[0]===b)+d+bs.length)%bs.length][0];x.focus();x.click();}};
   bs.push([b,k]);el.append(b);}
  const pintar=()=>{for(const [b,k] of bs){const v=ler()===k;b.setAttribute('aria-checked',String(v));b.tabIndex=v?0:-1;}};pintar();return {el,pintar};
 }
 // Busca de cidade com sugestões. Sem mapa, dá para usar o nome digitado.
 function buscaCidade(por){
  const el=n('div',null,'rg-cidade'),i=n('input',null,'campo'),st=n('p','','faint small'),lista=n('div',null,'tg-list');i.type='search';i.maxLength=80;i.placeholder='Digite o nome da cidade';i.autocomplete='off';i.enterKeyHint='search';i.setAttribute('aria-label','Buscar cidade');st.setAttribute('role','status');st.hidden=true;lista.setAttribute('aria-label','Cidades encontradas');el.append(i,st,lista);
  let timer=null,ctl=null,vez=0;const diz=t=>{st.textContent=t;st.hidden=!t;};
  const usar=(nome,b)=>{vez++;ctl?.abort();clearTimeout(timer);i.value='';lista.replaceChildren();diz('');por(nome,b);i.focus({preventScroll:true});};
  const op=(t,nome)=>{const b=bt(t,'rg-sug');b.onclick=()=>usar(nome,i);return b;};
  async function buscar(){
   const q=i.value.trim(),meu=++vez;ctl?.abort();lista.replaceChildren();if(q.length<3){diz('');return;}
   const limpa=R().cidadeLimpa(q),assim=()=>op('Usar “'+limpa+'” como escrevi',limpa);
   ctl=new AbortController();diz('Buscando…');
   try{const l=await window.TalentGeo.cidades(q,ctl.signal);if(meu!==vez||!el.isConnected)return;diz(l.length?'':'Nenhuma cidade encontrada com esse nome.');lista.replaceChildren(...l.map(c=>op(c.nome+(c.uf?', '+c.uf:''),c.nome)));if(!l.some(c=>R().chapado(c.nome)===R().chapado(limpa)))lista.append(assim());}
   catch(e){if(meu!==vez||e?.name==='AbortError')return;diz('O mapa não respondeu. Você pode usar o nome como escreveu.');lista.replaceChildren(assim());}
  }
  i.oninput=()=>{vez++;ctl?.abort();clearTimeout(timer);lista.replaceChildren();diz('');timer=setTimeout(buscar,500);};
  i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const b=lista.querySelector('button');if(b)b.click();else{clearTimeout(timer);buscar();}}};
  return {el,campo:i};
 }
 const bloco=(t,d,...f)=>{const b=n('div',null,'rg-bloco');if(t)b.append(n('h3',t));if(d)b.append(n('p',d,'faint small'));b.append(...f);return b;};
 return {aviso,chave,botoes,etiquetas,incluir,outra,sempre,regiao,buscaCidade,bloco};
})();
