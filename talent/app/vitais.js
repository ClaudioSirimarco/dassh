// Conta aberturas, erros e lentidão da página. Vai só o nome do arquivo, a linha e o tipo do erro: nenhuma conta, mensagem ou dado digitado.
(()=>{
 const app=document.currentScript?.dataset.app,API='https://hxrdhetvrejiyrfdcfjo.supabase.co/rest/v1/rpc/dassh_tela_sinal',K='sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR';
 if(!app||location.hostname!=='dassh.com.br'&&!window.__vitaisTeste)return;
 const vistos=new Set();let lcp=0,contou=false;
 const nome=u=>{try{const x=new URL(u,location.href);return x.origin===location.origin?x.pathname.split('/').pop()||'pagina':'de-fora'}catch(_){return 'pagina'}};
 function enviar(tipo,onde){
  onde=String(onde).replace(/[^A-Za-z0-9_.:-]/g,'').slice(0,80);
  if(!onde||vistos.has(tipo+onde)||vistos.size>6)return;vistos.add(tipo+onde);
  try{fetch(API,{method:'POST',keepalive:true,headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({p_app:app,p_tipo:tipo,p_onde:onde})}).catch(()=>{})}catch(_){}
 }
 addEventListener('error',e=>{
  const a=e.target;
  if(a&&a!==window&&(a.src||a.href)){if(navigator.onLine&&/^(SCRIPT|LINK)$/.test(a.tagName))enviar('arquivo',nome(a.src||a.href));return}
  const f=nome(e.filename||'');if(f!=='de-fora')enviar('erro',f+':'+(e.lineno||0)+':'+(e.error?.name||'Erro'));
 },true);
 addEventListener('unhandledrejection',e=>{const r=e.reason;if(!navigator.onLine||r?.rede||/^(AbortError|TimeoutError|NotAllowedError)$/.test(r?.name)||/fetch|network|load failed/i.test(r?.message||''))return;enviar('erro','promessa:'+(r?.name||typeof r))});
 try{new PerformanceObserver(l=>{for(const x of l.getEntries())lcp=x.startTime}).observe({type:'largest-contentful-paint',buffered:true})}catch(_){}
 const contar=()=>{if(contou||document.prerendering)return;const t=lcp||performance.getEntriesByName('first-contentful-paint')[0]?.startTime;if(!t)return;contou=true;enviar('tempo',t<=2500?'rapido':t<=4000?'medio':'lento')};
 addEventListener('load',()=>setTimeout(contar,8000));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)contar()});
})();
