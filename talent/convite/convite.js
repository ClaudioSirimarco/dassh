/* Página do convite: leva o código para o app. Ele vem depois do #, que o navegador não manda a servidor nenhum. */
(()=>{
 'use strict';
 const abre=()=>{
  const c=(/^#([0-9a-f]{64})$/.exec(location.hash)||[])[1];
  if(c){location.replace('../app/#convite='+c);return;}
  document.getElementById('t').textContent='Este link está incompleto';
  document.getElementById('p').textContent='Copie o link inteiro da mensagem que você recebeu e abra de novo.';
  document.getElementById('b').hidden=false;
 };
 addEventListener('hashchange',abre);abre();
})();
