(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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

  const screen = one('.screen');
  const sessions = [
    [screen.cloneNode(true), 'Demo · 00:04:32', 'd4f7b2…81ac'],
    [one('#rede').content, 'Demo · 00:01:38', '67ca43…53de'],
    [one('#nuvem').content, 'Demo · 00:06:17', 'b131ad…98f2']
  ];
  const buttons = all('[data-session]');
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    const [source, connection, hash] = sessions[index];
    buttons.forEach(b => b.setAttribute('aria-pressed', String(button === b)));
    screen.replaceChildren(...source.cloneNode(true).childNodes);
    one('#connection').textContent = connection;
    one('#hash').textContent = hash;
    if (!reduced.matches) screen.animate([{opacity:.45, transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:240});
  }));

  // Capturas locais do produto. A janela só carrega a tela que a pessoa escolher.
  const slides = [
    ['tela-seletor-conexao', 'Conexões em abas', 'Escolha o terminal, a ferramenta de IA ou o ambiente de nuvem.'],
    ['tela-skills', 'Rotinas com Skills', 'Confira os comandos da rotina antes de iniciar a coleta.'],
    ['evidencia-display-stack', 'Evidência de uma sessão', 'A captura reúne a saída do comando e a identificação da sessão.'],
    ['tela-biblioteca', 'Histórico e gravações', 'Encontre uma sessão anterior e consulte os arquivos associados.']
  ];
  const preview = one('#preview'), dialog = one('#demo'), big = one('#big');
  const choices = all('[data-slide]');
  let current = 0, full = 0;
  function show(target, n) {
    target.alt = slides[n][1] + '. ' + slides[n][2];
    target.src = 'img/' + slides[n][0] + '.webp';
  }
  function choose(n) {
    current = n;
    choices.forEach((item, i) => item.setAttribute('aria-pressed', String(i === n)));
    show(preview, n);
  }
  choices.forEach((item, n) => item.addEventListener('click', () => choose(n)));
  function hashChoice() {
    const idx = choices.findIndex(b => '#' + b.id === location.hash);
    if (idx >= 0) choose(idx);
  }
  hashChoice();
  addEventListener('hashchange', hashChoice);
  function display(n) {
    full = (n + slides.length) % slides.length;
    show(big, full);
    one('#dtitle').textContent = (full + 1) + ' / ' + slides.length + '  ·  ' + slides[full][1];
    one('#caption').textContent = slides[full][2];
    if (!dialog.open) dialog.showModal();
  }
  all('[data-demo]').forEach(b => b.addEventListener('click', () => display(Number(b.dataset.demo))));
  one('#ampliar').addEventListener('click', () => display(current));
  one('#anterior').addEventListener('click', () => display(full - 1));
  one('#proximo').addEventListener('click', () => display(full + 1));
  one('#fechar').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') display(full + 1);
    if (e.key === 'ArrowLeft') display(full - 1);
  });

  // O fundo é desenhado uma vez por tamanho. Só os pequenos pulsos luminosos se movem.
  const canvas = one('#onda'), context = canvas.getContext('2d');
  if (!context) return;
  const backdrop = document.createElement('canvas'), ctx = backdrop.getContext('2d');
  let w, h, d, visible = false, frame = 0, last = 0;
  const count = 49;
  function wave(x, f) {
    const mobile = w <= 1000;
    const y = .86 - .53*x + .17*Math.sin(6.4*x-1.1+f*1.45)
       + .17*Math.sin(11*x+f*2.05) + (f-.5)*(.54+.19*Math.cos(8*x));
    return h*(mobile ? .53 + .52*y : y);
  }
  function paint(ms) {
    context.setTransform(1,0,0,1,0,0);
    context.drawImage(backdrop,0,0);
    context.setTransform(d,0,0,d,0,0);
    for (let i = 0; i < 13; i++) {
      const x = (ms*(.000011+i%4*.000004)+i*.38197)%1;
      const y = wave(x, ((i*11)%count)/count);
      if (w > 1000 && x < .4 && y < h*.82) continue;
      context.beginPath();
      context.arc(x*w, y, i%3 === 0 ? 1.9 : 1.2, 0, Math.PI*2);
      context.fillStyle = '#98ffe0';
      context.shadowColor = '#29ffd0';context.shadowBlur = 8;
      context.fill();
    }
    context.shadowBlur = 0;
  }
  function draw() {
    w = canvas.clientWidth; h = canvas.clientHeight; d = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    canvas.width = backdrop.width = Math.ceil(w*d);canvas.height = backdrop.height = Math.ceil(h*d);
    ctx.setTransform(d,0,0,d,0,0);
    const shade = ctx.createLinearGradient(0, 0, w, 0);
    [[0,'#1fe6b03d'],[.18,'#18d3a90d'],[.35,'#11c68816'],[.51,'#2cdbb07d'],[.77,'#3bfabda8'],[1,'#36eec790']].forEach(([p,c]) => shade.addColorStop(p,c));
    ctx.strokeStyle = shade;
    for (let i = 0; i <= count; i++) {
      ctx.beginPath();ctx.lineWidth = i%9 === 0 ? 1.2 : .75;
      ctx.globalAlpha = .32 + .58*Math.sin(i/count*Math.PI);
      for (let pixel = 0; pixel <= w+4; pixel += 3) ctx.lineTo(pixel, wave(pixel/w, i/count));
      ctx.stroke();
    }
    paint(0);
  }
  function tick(now) {
    if (now-last >= 50) {paint(now); last = now;}
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !reduced.matches && !dialog.open) frame = requestAnimationFrame(tick);
  }
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }).observe(canvas);
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
})();
