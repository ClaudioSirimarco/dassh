(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const menu = one('#menu'), hamburger = one('#hamb');
  function toggleMenu(open) {
    menu.classList.toggle('open', open);
    hamburger.setAttribute('aria-expanded', String(open));
  }
  hamburger.addEventListener('click', () => toggleMenu(!menu.classList.contains('open')));
  document.addEventListener('click', e => { if (!hamburger.contains(e.target)) toggleMenu(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('open')) { toggleMenu(false); hamburger.focus(); }
  });
  document.addEventListener('focusin', e => { if (!e.target.closest('header')) toggleMenu(false); });
  matchMedia('(min-width:1001px)').addEventListener('change', () => toggleMenu(false));
})();
