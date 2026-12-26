// Um endereço só: o Back-office mora em /gestao/backoffice/, com todos os arquivos na mesma pasta. Pedidos do painel do Estúdio (abas antigas e volta do login dele) seguem para /gestao/estudio/.
(()=>{const l=location,q=new URLSearchParams(l.search);
 if(l.pathname.startsWith('/gestao/estudio/'))return;
 if(['code','error','aba','recurso'].some(k=>q.has(k))||l.hash.includes('error=')){window.DASSH_INDO=true;l.replace('/gestao/estudio/'+l.search+l.hash)}
})();
