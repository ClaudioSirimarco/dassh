/* DASSH Talent — puxar para atualizar com efeito elástico (app no celular).
   Do topo para baixo: o conteúdo estica com resistência progressiva e, passado o limiar, atualiza
   (a marca pulsa no ritmo --batida). Do fim para cima: só o elástico, sem atualizar.
   Só transform (60 fps, um rAF por quadro); volta com mola. Com prefers-reduced-motion nada se move:
   o aviso aparece parado e a atualização acontece igual. Funções puras exportadas para teste. */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentElastico = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ALCANCE = 180;   // deslocamento máximo, em px, por mais que o dedo vá
  const LIMIAR = 64;     // deslocamento (já com resistência) que solta a atualização
  const SEGURA = 52;     // onde o conteúdo fica parado enquanto atualiza

  // Resistência estilo iOS: cresce rápido no começo e cada vez menos perto do alcance.
  function resistencia(distancia, alcance = ALCANCE, c = 0.7) {
    if (!(distancia > 0)) return 0;
    return alcance * (1 - 1 / ((distancia * c) / alcance + 1));
  }
  // Decide o gesto no primeiro movimento: 'cima' (puxar do topo), 'baixo' (empurrar no fim) ou null (rolagem normal).
  function decidirModo({ dy, dx, topo, fim }) {
    if (Math.abs(dy) < 6 || Math.abs(dx) > Math.abs(dy)) return undefined;   // ainda indeciso
    if (dy > 0 && topo) return 'cima';
    if (dy < 0 && fim) return 'baixo';
    return null;
  }
  const progresso = (desloc, limiar = LIMIAR) => Math.max(0, Math.min(1, desloc / limiar));
  const deveAtualizar = (modo, desloc, limiar = LIMIAR) => modo === 'cima' && desloc >= limiar;

  // Um elemento rolável interno que ainda pode rolar na direção do gesto bloqueia o elástico.
  function rolagemInterna(alvo, raiz, modo) {
    for (let el = alvo; el && el !== raiz; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      if (!/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
      if (modo === 'cima' && el.scrollTop > 0) return true;
      if (modo === 'baixo' && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    }
    return false;
  }

  // opts: { pode(): bool, atualizar(): Promise, ocupado(): bool, sincronizar() }
  function ligar(main, opts) {
    if (!main || main.dataset.elastico) return;
    main.dataset.elastico = '1';
    const reduz = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ind = document.createElement('div');
    ind.className = 'elastico-ind';
    ind.setAttribute('aria-hidden', 'true');
    ind.innerHTML = '<img src="../marca/simbolo.svg" alt=""><span>Puxe para atualizar</span>';
    main.insertAdjacentElement('beforebegin', ind);
    const rotulo = ind.querySelector('span'), marca = ind.querySelector('img');
    let g = null, quadro = 0, desloc = 0, atualizando = false;
    const pintar = () => {
      quadro = 0;
      const p = progresso(desloc), cima = desloc >= 0;
      main.style.transform = reduz() || !desloc ? '' : 'translate3d(0,' + desloc.toFixed(1) + 'px,0)';
      if (g?.modo !== 'cima' && !atualizando) { ind.classList.remove('on'); return; }
      ind.classList.add('on');
      ind.style.opacity = atualizando ? '1' : String(Math.min(1, p * 1.2));
      if (!atualizando && cima) marca.style.transform = 'scale(' + (0.6 + 0.4 * p).toFixed(3) + ') rotate(' + Math.round(p * 180) + 'deg)';
    };
    const agendar = () => { if (!quadro) quadro = requestAnimationFrame(pintar); };
    const mola = alvo => {
      main.classList.add('elastico-mola');
      desloc = alvo; agendar();
      clearTimeout(mola.t); mola.t = setTimeout(() => main.classList.remove('elastico-mola'), 480);
    };
    const posicionar = () => { ind.style.top = (main.getBoundingClientRect().top + 10) + 'px'; };

    main.addEventListener('touchstart', e => {
      g = null;
      if (atualizando || e.touches.length !== 1 || !opts.pode() || e.target.closest('input,textarea,select,[contenteditable],dialog')) return;
      const t = e.touches[0];
      g = { id: t.identifier, x: t.clientX, y: t.clientY, modo: undefined, topo: main.scrollTop <= 0, fim: main.scrollTop + main.clientHeight >= main.scrollHeight - 1, alvo: e.target };
    }, { passive: true });
    main.addEventListener('touchmove', e => {
      if (!g || g.modo === null) return;
      const t = [...e.touches].find(x => x.identifier === g.id);
      if (!t || e.touches.length !== 1 || !opts.pode()) { g.modo = null; mola(0); return; }
      const dy = t.clientY - g.y, dx = t.clientX - g.x;
      if (g.modo === undefined) {
        const m = decidirModo({ dy, dx, topo: g.topo, fim: g.fim });
        if (m === undefined) return;
        if (m === null || rolagemInterna(g.alvo, main, m)) { g.modo = null; return; }
        g.modo = m; g.y = t.clientY - Math.sign(dy) * 6;
        main.classList.remove('elastico-mola'); main.style.willChange = 'transform';
        if (m === 'cima') { posicionar(); rotulo.textContent = 'Puxe para atualizar'; }
      }
      if (e.cancelable) e.preventDefault();   // o elástico assume; a rolagem nativa não briga
      const d = t.clientY - g.y;
      desloc = g.modo === 'cima' ? resistencia(Math.max(0, d)) : -resistencia(Math.max(0, -d));
      if (g.modo === 'cima') rotulo.textContent = deveAtualizar('cima', desloc) ? 'Solte para atualizar' : 'Puxe para atualizar';
      agendar();
    }, { passive: false });
    const soltar = async () => {
      if (!g) return;
      const modo = g.modo; g = null; main.style.willChange = '';
      if (modo !== 'cima' && modo !== 'baixo') return;
      if (!deveAtualizar(modo, desloc) || !opts.pode()) { mola(0); return; }
      if (opts.ocupado && opts.ocupado()) { mola(0); return; }
      atualizando = true;
      rotulo.textContent = 'Atualizando…'; marca.style.transform = ''; marca.classList.add('pulsa');
      if (opts.sincronizar) opts.sincronizar();
      mola(SEGURA);
      try { await opts.atualizar(); }
      finally {
        atualizando = false; marca.classList.remove('pulsa');
        mola(0);
        setTimeout(() => { if (!atualizando && !g) ind.classList.remove('on'); }, 420);
      }
    };
    main.addEventListener('touchend', soltar, { passive: true });
    main.addEventListener('touchcancel', () => { if (g) { g = null; main.style.willChange = ''; if (!atualizando) mola(0); } }, { passive: true });
  }
  return Object.freeze({ ALCANCE, LIMIAR, SEGURA, resistencia, decidirModo, progresso, deveAtualizar, ligar });
});
