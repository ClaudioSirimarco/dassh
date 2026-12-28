// Um sinal por documento visível. Sem cookies, identificadores, parâmetros ou referência.
(()=>{
 const rota=document.currentScript?.dataset.rota
 if(!rota||!['dassh.com.br','www.dassh.com.br'].includes(location.hostname)||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||window.top!==window)return
 function medir(){
  if(document.visibilityState!=='visible'||document.prerendering)return
  document.removeEventListener('visibilitychange',medir)
  fetch('https://hxrdhetvrejiyrfdcfjo.supabase.co/rest/v1/rpc/dassh_dominio_visita',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,headers:{apikey:'sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR','Content-Type':'application/json'},body:JSON.stringify({rota})}).catch(()=>{})
 }
 document.addEventListener('visibilitychange',medir);medir()
})()
