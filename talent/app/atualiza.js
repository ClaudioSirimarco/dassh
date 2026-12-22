/* Versão nova do app sem fechar e abrir. O app instalado fica semanas na memória do celular e continuava com a tela antiga.
   Ao voltar para o app (e de tempos em tempos) lê o index.html publicado e compara as versões dos arquivos com as desta página.
   Mudou: recarrega sozinho, mas só quando nada se perde (sem texto digitado, janela aberta ou gravação em curso) e a sessão
   atravessa a recarga cifrada (TalentUnlock.passar), sem pedir login nem Face ID de novo. */
(function(raiz,fabrica){
 const api=fabrica();
 if(typeof module==='object'&&module.exports)module.exports=api;else{raiz.TalentAtualiza=api;api.ligar();}
})(typeof self!=='undefined'?self:this,function(){
 'use strict';
 const PARADO=20000,CICLO=5000,CONSULTA=15*60000,MINIMO=60000,REPETE=10*60000;
 const FEITA='dassh-talent:versao-pedida',PASSOU='dassh-talent:troca-de-versao';

 /* ---------- funções puras (testadas em Node) ---------- */
 /** Versões dos arquivos do app citadas no HTML, em ordem fixa. */
 const assinatura=html=>[...new Set(String(html||'').match(/(?:src|href)="[\w.-]+\.(?:js|css)\?v=\d+"/g)||[])].map(x=>x.replace(/^\w+="|"$/g,'')).sort().join(' ');
 /** Pode recarregar agora? e: {digitando, aberto, gravando, sujo, tocando, voltou, paradoHa} */
 const pode=e=>!e.digitando&&!e.aberto&&!e.gravando&&!e.sujo&&!e.tocando&&(e.voltou||e.paradoHa>=PARADO);
 /** A mesma versão não é pedida duas vezes em seguida (publicação pela metade não vira laço). */
 const repetida=(guardada,nova,agora)=>{const [quando,...v]=String(guardada||'').split('|');return v.join('|')===nova&&agora-Number(quando)<REPETE;};

 let atual='',nova='',consultada=0,consultando=null,gravacoes=0,ultimoToque=0,tocando=false,trocando=false;
 let ganchos={sujo:()=>false,preparar:async()=>{},desistir:()=>{}};
 const guardar=(k,v)=>{try{sessionStorage.setItem(k,v);}catch(_){}};
 const lerK=k=>{try{return sessionStorage.getItem(k)||'';}catch(_){return '';}};
 const visivel=el=>!!el.offsetParent;
 function digitando(){
  const a=document.activeElement;if(a&&a.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select,[contenteditable=true]'))return true;
  return [...document.querySelectorAll('input,textarea')].some(i=>!/^(checkbox|radio|button|submit|hidden|file)$/.test(i.type)&&!i.readOnly&&i.value&&i.value!==i.defaultValue&&visivel(i));
 }
 const estado=voltou=>({digitando:digitando(),aberto:!!document.querySelector('dialog[open],.ob'),gravando:gravacoes>0,sujo:!!ganchos.sujo(),tocando,voltou,paradoHa:Date.now()-ultimoToque});

 async function consultar(){
  if(consultando||trocando||Date.now()-consultada<MINIMO||navigator.onLine===false)return consultando;
  consultada=Date.now();
  return consultando=(async()=>{try{
   const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
   const r=await fetch('index.html',{cache:'no-store',signal:c.signal}).finally(()=>clearTimeout(t));if(!r.ok)return;
   const v=assinatura(await r.text());nova=v&&v!==atual&&!repetida(lerK(FEITA),v,Date.now())?v:'';
  }catch(_){}finally{consultando=null;}})();
 }
 async function trocar(voltou){
  if(!nova||trocando||document.hidden||!pode(estado(voltou)))return;
  trocando=true;
  try{await ganchos.preparar();}catch(_){trocando=false;return;}
  // Tocou ou começou a escrever enquanto a sessão era guardada: fica para a próxima.
  if(document.hidden||!pode(estado(voltou))){guardar(PASSOU,'');ganchos.desistir();trocando=false;return;}
  guardar(FEITA,Date.now()+'|'+nova);location.reload();
 }
 /** Chamado a cada gravação no servidor (+1 ao começar, -1 ao terminar). */
 const gravando=q=>{gravacoes=Math.max(0,gravacoes+q);};
 const configurar=g=>{ganchos={...ganchos,...g};};
 /** A sessão veio desta mesma aba, numa troca de versão? Vale uma vez. */
 function veioDeTroca(){const s=lerK(PASSOU);guardar(PASSOU,'');return !!s&&Date.now()-Number(s)<60000;}
 const marcarPassagem=()=>guardar(PASSOU,String(Date.now()));
 function ligar(){
  if(typeof document==='undefined'||!/^https?:$/.test(location.protocol))return;
  // O que está nesta página, e não o que o HTML guardado diz: é com isto que ela está rodando.
  atual=assinatura([...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(e=>'src="'+(e.getAttribute('src')||e.getAttribute('href'))+'"').join(' '));
  ultimoToque=Date.now();
  const toque=()=>{ultimoToque=Date.now();};
  for(const ev of ['pointerdown','keydown','input','wheel'])addEventListener(ev,toque,{passive:true,capture:true});
  addEventListener('pointerdown',()=>{tocando=true;},{passive:true,capture:true});for(const ev of ['pointerup','pointercancel'])addEventListener(ev,()=>{tocando=false;},{passive:true,capture:true});
  const voltar=async()=>{if(document.hidden)return;tocando=false;const desde=Date.now();await consultar();
   // Só troca na chegada se a pessoa ainda não começou a mexer.
   trocar(ultimoToque<desde);};
  document.addEventListener('visibilitychange',voltar);addEventListener('pageshow',e=>{if(e.persisted)voltar();});
  // Na primeira instalação o service worker também assume a página, mas aí não há versão nova.
  let tinha=!!navigator.serviceWorker?.controller;
  navigator.serviceWorker?.addEventListener('controllerchange',()=>{if(!tinha){tinha=true;return;}consultada=0;consultar();});
  setInterval(()=>{if(!document.hidden)consultar();},CONSULTA);
  setInterval(()=>{if(nova)trocar(false);},CICLO);
 }
 return {ligar,gravando,configurar,veioDeTroca,marcarPassagem,puras:{assinatura,pode,repetida}};
});
