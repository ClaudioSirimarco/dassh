/* Loja DASSH — Pull-to-refresh elástico + registro do Service Worker.
   No topo da página, arrastar pra baixo mostra o indicador; ao soltar além
   do limite, a página recarrega (location.reload). Sem bibliotecas. */
(function () {
  'use strict';

  /* --- Service Worker: HTML network-first (ver sw.js) --- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/loja/sw.js').catch(function () {});
    });
  }

  /* --- Pull-to-refresh --- */
  var THRESHOLD = 72;   // px (após resistência) pra disparar
  var MAX = 120;        // deslocamento máximo do indicador

  var style = document.createElement('style');
  style.textContent =
    'html{overscroll-behavior-y:none}' +
    '#dassh-ptr{position:fixed;top:0;left:50%;z-index:9999;display:flex;flex-direction:column;align-items:center;gap:5px;' +
    'transform:translate(-50%,-110%);pointer-events:none;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '#dassh-ptr .ptr-badge{width:44px;height:44px;border-radius:50%;background:#101014;color:#d7f45d;display:flex;align-items:center;justify-content:center;' +
    'box-shadow:0 10px 28px rgba(16,16,20,.35);border:1px solid rgba(255,255,255,.25)}' +
    '#dassh-ptr .ptr-badge svg{width:22px;height:22px;display:block;transition:transform .18s ease}' +
    '#dassh-ptr .ptr-label{font-size:.72rem;font-weight:700;letter-spacing:.04em;color:#101014;background:rgba(255,255,255,.92);' +
    'padding:3px 10px;border-radius:999px;box-shadow:0 4px 14px rgba(16,16,20,.18);white-space:nowrap}' +
    '#dassh-ptr.ready .ptr-badge svg{transform:rotate(180deg)}' +
    '#dassh-ptr.loading .ptr-badge svg{animation:dassh-ptr-spin .8s linear infinite}' +
    '@keyframes dassh-ptr-spin{to{transform:rotate(360deg)}}';
  document.head.appendChild(style);

  var box = document.createElement('div');
  box.id = 'dassh-ptr';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML =
    '<div class="ptr-badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v13"/><path d="M6 11l6 6 6-6"/></svg></div>' +
    '<div class="ptr-label">Puxe para atualizar</div>';
  document.body.appendChild(box);
  var label = box.querySelector('.ptr-label');

  var startY = 0, startX = 0, pull = 0, tracking = false, reloading = false;

  function atTop() {
    var y = window.scrollY || window.pageYOffset || 0;
    var de = document.documentElement ? document.documentElement.scrollTop : 0;
    return Math.max(y, de) <= 0;
  }

  function setPull(d) {
    pull = d;
    box.style.transition = 'none';
    box.style.transform = 'translate(-50%,' + (-110 + (d / MAX) * 130) + '%)';
    if (d >= THRESHOLD) {
      box.classList.add('ready');
      label.textContent = 'Solte para atualizar';
    } else {
      box.classList.remove('ready');
      label.textContent = 'Puxe para atualizar';
    }
  }

  function reset(animate) {
    pull = 0;
    box.style.transition = animate ? 'transform .28s cubic-bezier(.2,.8,.3,1)' : 'none';
    box.style.transform = 'translate(-50%,-110%)';
    box.classList.remove('ready');
  }

  document.addEventListener('touchstart', function (e) {
    if (reloading) return;
    if (e.touches.length !== 1) { tracking = false; return; }
    if (!atTop()) { tracking = false; return; }
    startY = e.touches[0].clientY;
    startX = e.touches[0].clientX;
    tracking = true;
    pull = 0;
  }, { passive: true });

  document.addEventListener('touchmove', function (e) {
    if (!tracking || reloading) return;
    var t = e.touches[0];
    var dy = t.clientY - startY;
    var dx = Math.abs(t.clientX - startX);
    if (dy <= 0) { if (pull) reset(false); return; }
    if (!atTop()) { tracking = false; if (pull) reset(true); return; }
    if (dx > dy) return; // gesto horizontal (ex.: fileira de chips) — não interfere
    // Resistência elástica: quanto mais puxa, menos anda.
    var d = MAX * (1 - Math.exp(-dy / 160));
    setPull(d);
    if (e.cancelable) e.preventDefault(); // segura a rolagem enquanto puxa do topo
  }, { passive: false });

  function onEnd() {
    if (!tracking || reloading) return;
    tracking = false;
    if (pull >= THRESHOLD) {
      reloading = true;
      box.classList.remove('ready');
      box.classList.add('loading');
      label.textContent = 'Atualizando…';
      box.style.transition = 'transform .2s ease';
      box.style.transform = 'translate(-50%,18%)';
      setTimeout(function () { location.reload(); }, 250);
    } else if (pull > 0) {
      reset(true);
    }
  }
  document.addEventListener('touchend', onEnd, { passive: true });
  document.addEventListener('touchcancel', function () {
    tracking = false;
    if (!reloading && pull > 0) reset(true);
  }, { passive: true });
})();
