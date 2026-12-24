// Um endereço só. /backoffice/ leva para /gestao/backoffice/; pedidos do painel do Estúdio (abas antigas e volta do login dele) seguem para /gestao/estudio/.
(()=>{const l=location,q=new URLSearchParams(l.search);let u='';
 if(!l.pathname.startsWith('/gestao/'))u='/gestao/backoffice/'+l.hash;
 else if(['code','error','aba','recurso'].some(k=>q.has(k))||l.hash.includes('error='))u='/gestao/estudio/'+l.search+l.hash;
 if(u){window.DASSH_INDO=true;l.replace(u)}
})();
