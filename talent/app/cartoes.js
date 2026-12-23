/* "Preciso de você": os cartões do Dassh, iguais em qualquer aplicativo da casa. O aplicativo dá o lugar na tela e a chamada ao banco;
   textos, link e respostas possíveis vêm do servidor. Contrato: docs/PRECISO-DE-VOCE.md, no repositório do Talent. */
window.DasshCartoes=(()=>{
 'use strict';
 const POR_VEZ=3;
 const n=(tag,t,cls)=>{const x=document.createElement(tag);if(t!=null)x.textContent=t;if(cls)x.className=cls;return x;};
 const btn=(t,cls,fn)=>{const b=n('button',t,cls);b.type='button';b.onclick=fn;return b;};

 /* ---------- funções puras (testadas em Node) ---------- */
 const https=u=>/^https:\/\/[^\s]+$/i.test(String(u||''))?String(u):'';
 /** Do que o servidor manda para o que a tela usa. Cartão sem texto ou sem resposta possível não aparece: seria um beco sem saída. */
 function entender(r){
  return (Array.isArray(r?.itens)?r.itens:[]).map(c=>({id:String(c?.id||''),parado:c?.parado===true,titulo:String(c?.titulo||''),detalhe:String(c?.detalhe||''),falta:String(c?.falta||''),link:https(c?.link),
   acoes:(Array.isArray(c?.acoes)?c.acoes:[]).filter(a=>Array.isArray(a)&&a[0]&&a[1]).map(([id,rotulo,depois,confirmar])=>({id:String(id),rotulo:String(rotulo),depois:String(depois||'Anotado.'),confirmar:String(confirmar||'')}))}))
   .filter(c=>c.id&&c.titulo&&c.falta&&c.acoes.length);
 }
 /** Botões em pares; o ímpar que sobra vem primeiro e ocupa a linha. */
 const sozinho=qtd=>qtd%2===1;

 // Reaproveita o que não mudou: o cartão que a pessoa está lendo não pisca.
 function sincronizar(pai,itens){
  const vivos=new Map([...pai.children].map(e=>[e.dataset.k,e]));let antes=null;
  for(const it of itens){let e=vivos.get(it.k);if(!e||e.dataset.sig!==it.sig){const novo=it.fazer();novo.dataset.k=it.k;novo.dataset.sig=it.sig;if(e)e.replaceWith(novo);e=novo;}
   vivos.delete(it.k);const lugar=antes?antes.nextSibling:pai.firstChild;if(e!==lugar)pai.insertBefore(e,lugar);antes=e;}
  for(const e of vivos.values())e.remove();
 }

 /**
  * host: onde os cartões vivem (o mesmo elemento enquanto a tela existir).
  * chamar(função, corpo): chama o banco com o login da pessoa e devolve uma promessa.
  * mudou(total): a contagem mudou. motivo(erro): texto do erro. vencida(erro): a sessão acabou? entrar(): abre o login.
  */
 function montar({host,chamar,mudou=()=>{},motivo=()=>'O servidor não confirmou.',vencida=()=>false,entrar=null}){
  let itens=[],mostrar=POR_VEZ,perguntando='',indo=0,recadoEm=0;const respondidos=new Set(),falhas=new Map();
  const lista=n('div',null,'dc-lista'),mais=btn('','btn dc-mais',()=>{mostrar+=POR_VEZ;pintar();}),recado=n('p','','dc-recado');
  recado.setAttribute('role','status');recado.tabIndex=-1;host.classList.add('dc');host.replaceChildren(lista,mais,recado);
  const abertos=()=>itens.filter(c=>!respondidos.has(c.id)),total=()=>abertos().length;

  // Some da tela na hora; se o banco recusar, volta com o motivo.
  async function responder(c,a){
   const foco=lista.contains(document.activeElement);perguntando='';falhas.delete(c.id);respondidos.add(c.id);indo++;recado.textContent=a.depois;recadoEm=Date.now();pintar();mudou(total());
   if(foco)(lista.querySelector('a,button')||recado).focus({preventScroll:true});
   try{await chamar('dassh_responder',{p_id:c.id,p_acao:a.id});}
   catch(e){respondidos.delete(c.id);falhas.set(c.id,{a,texto:motivo(e),sessao:vencida(e)});recado.textContent='';}
   indo--;pintar();mudou(total());
  }
  function acoes(c){
   const g=n('div',null,'dc-acoes');
   if(c.link){const a=n('a','Abrir o site','btn lime');a.href=c.link;a.target='_blank';a.rel='noopener noreferrer';g.append(a);}
   c.acoes.forEach((a,i)=>g.append(btn(a.rotulo,'btn'+(!c.link&&!i?' lime':''),()=>{if(!a.confirmar)return responder(c,a);perguntando=c.id+'|'+a.id;pintar();lista.querySelector('.dc-certeza .ink')?.focus({preventScroll:true});})));
   if(sozinho(g.children.length))g.classList.add('dc-impar');return g;
  }
  function certeza(c,a){
   const q=n('div',null,'dc-certeza'),g=n('div',null,'dc-acoes');g.append(btn('Voltar','btn',()=>{perguntando='';pintar();}),btn(a.rotulo,'btn ink',()=>responder(c,a)));
   q.append(n('p',a.confirmar),g);return q;
  }
  function cartao(c){
   const e=n('article',null,'dc-cartao'),x=n('div',null,'dc-texto'),f=falhas.get(c.id),a=c.acoes.find(k=>perguntando===c.id+'|'+k.id);
   x.append(n('strong',c.titulo));if(c.detalhe)x.append(n('span',c.detalhe,'dc-detalhe'));x.append(n('p',c.falta));
   if(c.parado)x.append(n('p','O robô parou de tentar neste site até você responder.','dc-parado'));
   e.append(x);
   if(f){const q=n('div',null,'dc-falha');q.setAttribute('role','alert');q.append(n('span','Resposta não gravada. '+f.texto),f.sessao&&entrar?btn('Entrar','btn ink',entrar):btn('Tentar de novo','btn ink',()=>responder(c,f.a)));e.append(q);}
   e.append(a?certeza(c,a):acoes(c));return e;
  }
  function pintar(){
   const v=abertos();if(perguntando&&!v.some(c=>perguntando.startsWith(c.id+'|')))perguntando='';
   sincronizar(lista,v.slice(0,mostrar).map(c=>({k:c.id,sig:JSON.stringify([c,falhas.get(c.id)?.texto,perguntando.startsWith(c.id+'|')?perguntando:'']),fazer:()=>cartao(c)})));
   const sobra=v.length-mostrar;mais.hidden=sobra<=0;const t='Ver mais ('+sobra+')';if(mais.textContent!==t)mais.textContent=t;
   host.hidden=!v.length&&!recado.textContent;
  }
  /** Relê do banco. Sem as funções lá (404), não há cartões; em outro erro, fica a última lista. Nunca rejeita. */
  async function ler(){
   try{const r=entender(await chamar('dassh_cartoes',{})),ids=new Set(r.map(c=>c.id));itens=r;for(const id of respondidos)if(!indo&&!ids.has(id))respondidos.delete(id);for(const id of falhas.keys())if(!ids.has(id))falhas.delete(id);}
   catch(e){if(e?.status===404)itens=[];}
   if(Date.now()-recadoEm>8000)recado.textContent='';
   pintar();return total();
  }
  pintar();
  return {ler,total,ids:()=>abertos().map(c=>c.id),ocupado:()=>indo>0||falhas.size>0};
 }
 return {montar,puras:{entender,https,sozinho}};
})();
