// Um endereço só: o Back-office mora em /gestao/backoffice/, com todos os arquivos na mesma pasta. Pedidos do painel do Estúdio (abas antigas e volta do login dele) seguem para /gestao/estudio/.
if(window.top!==window.self)document.documentElement.hidden=true; // dentro de outra página: não aparece, para ninguém induzir cliques aqui
(()=>{const l=location,q=new URLSearchParams(l.search);
 if(q.has('code')&&Date.now()-Number(sessionStorage.getItem('dassh-infra-volta'))<600000&&sessionStorage.getItem('dassh-infra-code-verifier')){
  sessionStorage.removeItem('dassh-infra-volta');window.DASSH_INDO=true;
  l.replace('/gestao/backoffice/controle.html?'+new URLSearchParams({code:q.get('code')}));return
 }
 if(l.pathname.startsWith('/gestao/estudio/'))return;
 if(['code','error','aba','recurso'].some(k=>q.has(k))||l.hash.includes('error=')){window.DASSH_INDO=true;l.replace('/gestao/estudio/'+l.search+l.hash)}
})();
