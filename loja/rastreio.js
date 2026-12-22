/* Loja DASSH — origem da venda.
   Acrescenta aos links do checkout da Kiwify: src = canal da página (data-canal) e
   sck = publicação que trouxe a visita (?sck= na URL). O que o link já tiver é mantido.
   Não grava cookies nem armazenamento e não lê dados pessoais. */
(function () {
  'use strict';
  var canal = (document.currentScript && document.currentScript.getAttribute('data-canal')) || '';
  var sck = (new URLSearchParams(location.search).get('sck') || '').trim().slice(0, 200);
  var PAGINA = /^\/(loja|stoic|breathe)(\/|$)/;

  function marcar(link) {
    var url;
    try { url = new URL(link.href); } catch (e) { return; }
    var q = url.searchParams, antes = url.href;
    if (url.hostname === 'pay.kiwify.com.br') {
      if (canal && !q.get('src')) q.set('src', canal);
      if (sck && !q.get('sck')) q.set('sck', sck);
    } else if (sck && url.origin === location.origin && PAGINA.test(url.pathname) && link.getAttribute('href').charAt(0) !== '#') {
      if (!q.get('sck')) q.set('sck', sck);   // a visita segue para outra linha da loja sem perder a origem
    }
    if (url.href !== antes) link.href = url.href;
  }
  function todos() { document.querySelectorAll('a[href]').forEach(marcar); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', todos); else todos();
  // Links criados ou reescritos depois da carga (ex.: preço promocional).
  ['click', 'auxclick'].forEach(function (tipo) {
    document.addEventListener(tipo, function (e) {
      var link = e.target.closest && e.target.closest('a[href]');
      if (link) marcar(link);
    }, true);
  });
})();
