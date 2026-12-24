/* Talent Match — escolha e repescagem num só lugar.
   Direita = quero (libera para o robô se inscrever; com op.pessoa, só guarda em Minhas vagas) · esquerda = não · para cima = detalhes.
   Gravação otimista: a carta sai na hora; se o banco recusar, ela volta para a frente com o motivo.
   Contrato com o banco: PLANO-PONTA-A-PONTA.md §2.6 (talent_match_deck / talent_match_decidir).
   Sem as RPCs, a Repescagem usa o caminho antigo (diário + talent_match_decisoes) e Escolher avisa. */
window.TalentMatch = (function makeMatch(){
  'use strict';
  const TABELA = '/rest/v1/talent_match_decisoes';
  const RPC_DECK = '/rest/v1/rpc/talent_match_deck', RPC_DECIDIR = '/rest/v1/rpc/talent_match_decidir';
  const ABA_KEY = 'talent-match-aba';
  const POS = new Set(['direita', 'repescar', 'quero']), NEG = new Set(['esquerda', 'descartar']);
  const MODOS_ROBO = {
    escolha: { rotulo: 'Escolher', sim: 'QUERO', nao: 'NÃO', btnSim: 'Quero', btnNao: 'Não quero', eyebrow: 'VAGA PARA VOCÊ ESCOLHER',
      ok: 'Guardada na fila do robô.', nok: 'Pronto, esta vaga não volta para você.' },
    repescagem: { rotulo: 'Repescagem', sim: 'REPESCAR', nao: 'DESCARTAR', btnSim: 'Repescar', btnNao: 'Descartar', eyebrow: 'VAGA DESCARTADA PARA REVER',
      ok: 'Repescada: volta para a fila do robô se ainda estiver aberta.', nok: 'Descarte mantido.' }
  };
  // Conta em que a própria pessoa se inscreve: nada aqui promete envio pelo robô.
  const MODOS_PESSOA = {
    escolha: { ...MODOS_ROBO.escolha, ok: 'Guardada em Minhas vagas. Abra o anúncio e faça a sua inscrição.' },
    repescagem: { ...MODOS_ROBO.repescagem, ok: 'Repescada: está em Minhas vagas para você se inscrever.' }
  };
  const ADJ = { remoto: 'remotas', 'híbrido': 'híbridas', hibrido: 'híbridas', presencial: 'presenciais' };

  const n = (tag, t, cls) => { const x = document.createElement(tag); if (t != null) x.textContent = String(t); if (cls) x.className = cls; return x; };
  const btn = (t, cls, fn) => { const b = n('button', t, cls); b.type = 'button'; b.onclick = fn; return b; };
  const texto = v => v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
  const calmo = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function garantirCss(){
    if (typeof document === 'undefined' || document.querySelector('link[href*="escolha.css"]')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'escolha.css?v=3'; document.head.append(l);
  }

  /* ---------- funções puras (testadas em Node) ---------- */
  function montarCarta(r, modo){
    if (!r || typeof r !== 'object') return null;
    const d = r.dados && typeof r.dados === 'object' ? r.dados : {};
    const key = texto(r.source_key || r.chave); if (!key) return null;
    let ad = r.aderencia == null || r.aderencia === '' ? NaN : Number(r.aderencia);
    ad = Number.isFinite(ad) ? Math.max(0, Math.min(100, Math.round(ad))) : null;
    const motivos = [...new Set((Array.isArray(r.motivos) ? r.motivos : []).map(texto).filter(Boolean))].slice(0, 6);
    const url = [r.descricao_url, r.url, r.link, d.descricao_url, d.link_anuncio, r.evidencia_url]
      .find(u => typeof u === 'string' && /^https:\/\//i.test(u)) || '';
    return {
      source_key: key, modo: modo === 'repescagem' ? 'repescagem' : 'escolha',
      empresa: texto(r.empresa) || 'Empresa não informada', vaga: texto(r.vaga || r.titulo) || 'Vaga sem título',
      portal: texto(r.portal || r.plataforma), local: texto(r.local || d.local || d.local_modelo),
      modalidade: texto(r.modalidade || d.modalidade || d.modelo || d.modalidade_fonte), regime: texto(r.regime || d.regime),
      salario: texto(r.salario_anunciado || d.salario_anunciado) || 'Não divulgado',
      publicado: texto(r.publicado_em || d.publicada_em || d.publicado_fonte), aderencia: ad, motivos,
      motivo: texto(r.motivo || r.motivo_descarte || d.observacao), resumo: texto(r.descricao_resumo || r.resumo || d.funcoes || d.descricao_resumo),
      requisitos: texto(r.requisitos || d.requisitos), url
    };
  }
  function quando(valor, agora = Date.now()){
    const s = texto(valor); if (!s) return '';
    const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + 'T12:00:00' : s); if (!Number.isFinite(t)) return '';
    const dias = Math.floor((new Date(agora).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    if (dias <= 0) return 'hoje'; if (dias === 1) return 'ontem'; if (dias < 45) return 'há ' + dias + ' dias';
    const x = new Date(t); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') + '/' + x.getFullYear();
  }
  const nivel = ad => ad == null ? 'sem' : ad >= 75 ? 'alta' : ad >= 50 ? 'media' : 'baixa';
  /** Decide o gesto ao soltar. vx = velocidade horizontal (px/ms) para aceitar um "peteleco" curto. */
  function gesture(dx, dy, width = 360, vx = 0){
    const lim = Math.max(65, Math.min(125, width * .25)), horiz = Math.abs(dx) > Math.abs(dy) * 1.2;
    if (horiz && (Math.abs(dx) > lim || (Math.abs(dx) > 30 && Math.abs(vx) > .6 && Math.sign(vx) === Math.sign(dx)))) return dx > 0 ? 'direita' : 'esquerda';
    if (dy < -80 && Math.abs(dy) > Math.abs(dx) * 1.2) return 'detalhes';
    return '';
  }
  /** Posição da carta enquanto acompanha o dedo. */
  function arraste(dx, dy, width = 360){
    const progresso = Math.min(1, Math.abs(dx) / Math.max(100, width * .45));
    return { x: dx, y: Math.max(-60, Math.min(60, dy * .38)), rot: Math.max(-18, Math.min(18, dx / 12)), progresso,
      carimbo: Math.abs(dx) < 24 ? '' : dx > 0 ? 'sim' : 'nao', opacidadeCarimbo: Math.min(1, Math.abs(dx) / 90) };
  }
  function latest(rows){ const m = new Map(); for (const r of rows || []) { const p = m.get(r.source_key); if (!p || String(r.criado_em) > String(p.criado_em) || (r.criado_em === p.criado_em && String(r.decision_id) > String(p.decision_id))) m.set(r.source_key, r); } return m; }
  function eligible(rows, decisions, reason){ return rows.filter(r => reason(r) && r.id_vaga && (!decisions.has(r.source_key) || decisions.get(r.source_key).decisao === 'desfazer')).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))); }
  function contarHoje(rows){ let sim = 0, nao = 0; for (const r of latest(rows).values()) { if (POS.has(r.decisao)) sim++; else if (NEG.has(r.decisao)) nao++; } return { sim, nao }; }
  /** Retorno de aprendizado a partir das cartas que o titular aceitou. */
  function aprendizado(cartas){
    const lista = (cartas || []).filter(Boolean); if (lista.length < 3) return '';
    const conta = new Map();
    for (const c of lista) for (const m of new Set([...(c.motivos || []), c.modalidade].map(texto).filter(Boolean))) conta.set(m, (conta.get(m) || 0) + 1);
    const top = [...conta].filter(([, v]) => v >= 2 && v / lista.length >= .5).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 2).map(([k]) => k);
    if (!top.length) return '';
    const adj = top.filter(k => ADJ[k.toLowerCase()]).map(k => ADJ[k.toLowerCase()]), resto = top.filter(k => !ADJ[k.toLowerCase()]);
    return 'Você tem preferido vagas' + (adj.length ? ' ' + adj.join(' e ') : '') + (resto.length ? ' de ' + resto.join(' e ') : '') + '. O analista leva isso em conta nas próximas.';
  }
  function semRpc(e){ return !!e && (e.status === 404 || (e.status === 400 && /function|fun[cç][aã]o|schema cache/i.test(String(e.message)))); }

  /* ---------- tela ---------- */
  let mounted = null, stopActive = null;
  function isMounted(host){ return mounted === host; }
  function stop(){ if (stopActive) stopActive(); }

  async function start(session, nuvem, host, reauth, op = {}){
    const MODOS = op.pessoa ? MODOS_PESSOA : MODOS_ROBO;
    // Titular: o aviso depois do “Quero” muda com o robô ligado ou pausado (op.robo() vem de titular.js).
    const dito = c => !op.pessoa && op.robo ? op.robo()[c.modo === 'escolha' ? 'match' : 'repescada'] : MODOS[c.modo].ok;
    stop(); mounted = host; garantirCss();
    const token = () => session.access_token;
    let modo = 'escolha'; try { modo = sessionStorage.getItem(ABA_KEY) === 'repescagem' ? 'repescagem' : 'escolha'; } catch (_) {}
    let closed = false, dialog = null, cadeia = Promise.resolve(), drag = null, raf = 0;
    const decks = { escolha: null, repescagem: null }, fonte = { escolha: 'rpc', repescagem: 'rpc' }, erro = { escolha: '', repescagem: '' };
    const historico = [], aceitas = []; let hoje = { sim: 0, nao: 0 }, modoAuto = null, indisponivel = { escolha: false };

    const shell = n('div', null, 'tm-shell te-shell'); shell.setAttribute('aria-label', 'Talent Match');
    const page = n('div', null, 'tm-page'), head = n('header', null, 'tm-head te-head'), brand = n('div', null, 'tm-brand');
    brand.append(n('h1', 'Match'));
    const tabs = n('div', null, 'te-tabs'); tabs.setAttribute('role', 'tablist');
    const tabBtn = {};
    for (const k of ['escolha', 'repescagem']) {
      const b = btn('', 'te-tab', () => trocar(k)); b.setAttribute('role', 'tab'); b.append(n('span', MODOS[k].rotulo), n('b', '…', 'te-tab-n')); tabBtn[k] = b; tabs.append(b);
    }
    const undoBtn = btn('↶', 'btn tm-undo-icon', desfazer); undoBtn.title = 'Desfazer última escolha'; undoBtn.setAttribute('aria-label', 'Desfazer última escolha');
    head.append(brand, tabs, undoBtn);
    const stage = n('div', null, 'tm-stage'), foot = n('div', null, 'tm-foot'), msg = n('p', '', 'tm-message');
    msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite');
    page.append(head, stage, foot, msg);
    // Mesa de trabalho (computador ≥ 1100 px): fila à esquerda e detalhes da carta da frente à direita.
    const naMesa = () => typeof document !== 'undefined' && document.body.classList.contains('mesa');
    const fila = n('aside', null, 'te-fila'), lado = n('aside', null, 'te-lado');
    fila.setAttribute('aria-label', 'Fila do Match'); lado.setAttribute('aria-label', 'Detalhes da vaga');
    shell.append(fila, page, lado); host.replaceChildren(shell);

    function close(){ closed = true; cancelAnimationFrame(raf); if (dialog) { dialog.close(); dialog.remove(); dialog = null; } document.removeEventListener('keydown', keys); shell.remove(); if (mounted === host) { mounted = null; stopActive = null; } }
    stopActive = close;
    const expirada = () => Date.now() >= session.expira;
    function aviso(t, acao){ msg.replaceChildren(document.createTextNode(t)); if (acao) { msg.append(' '); msg.append(acao); } }
    function pedirLogin(){ aviso('Sua sessão expirou.', btn('Entrar novamente', 'te-link', reauth)); }
    function alinhar(root){ try { for (const a of root.getAnimations({ subtree: true })) a.startTime = 0; } catch (_) {} }

    function pintarCabecalho(){
      for (const k of ['escolha', 'repescagem']) {
        const b = tabBtn[k], on = k === modo; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
        b.lastChild.textContent = k === 'escolha' && indisponivel.escolha ? '–' : decks[k] ? String(decks[k].length) : '…';
      }
      undoBtn.hidden = !historico.length;
      pintarMesa();
    }
    function pintarMesa(){
      const mesa = naMesa(); fila.hidden = lado.hidden = !mesa; shell.classList.toggle('te-mesa', mesa);
      if (!mesa) return;
      const deck = decks[modo], topo = n('header', null, 'te-fila-topo'), lista = n('ol', null, 'te-fila-lista');
      topo.append(n('h2', MODOS[modo].rotulo), n('span', deck ? deck.length + (deck.length === 1 ? ' vaga na fila' : ' vagas na fila') : 'Carregando…', 'faint small'));
      if (!deck) for (let i = 0; i < 6; i++) { const li = n('li', null, 'te-fila-esq'); li.append(n('div', null, 'esq')); lista.append(li); }
      else if (!deck.length) lista.append(n('li', 'Nada na fila agora.', 'te-fila-vazia'));
      else deck.slice(0, 80).forEach((c, i) => {
        const b = btn('', 'te-fila-item', () => frente(i)); if (!i) b.setAttribute('aria-current', 'true');
        const ad = n('span', c.aderencia == null ? '–' : c.aderencia, 'te-fila-ad'); ad.dataset.nivel = nivel(c.aderencia);
        const tx = n('span', null, 'te-fila-tx'); tx.append(n('b', c.empresa), n('span', c.vaga), n('small', [c.modalidade, c.salario !== 'Não divulgado' ? c.salario : '', c.local].filter(Boolean).join(' · ')));
        b.append(ad, tx); const li = n('li'); li.append(b); lista.append(li);
      });
      fila.replaceChildren(topo, lista, n('p', 'Clique numa vaga para trazê-la para a frente.', 'faint small te-fila-dica'));
      const c = deck && deck[0];
      if (!c) { lado.replaceChildren(); lado.hidden = true; return; }
      const t = n('header', null, 'te-lado-topo'); t.append(n('h2', 'Detalhes'), n('span', '← não · → quero', 'faint small'));
      lado.replaceChildren(t, ...conteudoDetalhes(c));
    }
    // Traz uma vaga da fila para a frente (só a ordem na tela; nada é gravado).
    function frente(i){ const deck = decks[modo]; if (closed || !deck || i <= 0 || i >= deck.length || dialog?.open) return; const [c] = deck.splice(i, 1); deck.unshift(c); render(); }
    // Atualiza só os números e a dica, sem redesenhar a carta (não atrapalha um arraste em curso).
    function pintarMetro(){
      const meter = stage.querySelector('.tm-meter'), dica = stage.querySelector('.te-learn'), deck = decks[modo];
      if (meter) { meter.firstChild.textContent = 'Hoje: ' + hoje.sim + ' sim · ' + hoje.nao + ' não'; meter.lastChild.textContent = deck ? deck.length + (op.pessoa ? ' na fila' : modo === 'escolha' ? ' para escolher' : ' para rever') : 'Carregando…'; }
      if (dica) { dica.textContent = aprendizado(aceitas); dica.hidden = !dica.textContent; }
    }
    function controles(){
      const deck = decks[modo], M = MODOS[modo];
      const a = btn('×  ' + M.btnNao, 'btn tm-action tm-no', () => escolher('esquerda')), b = btn('♥  ' + M.btnSim, 'btn lime tm-action tm-yes', () => escolher('direita'));
      a.disabled = b.disabled = !deck || !deck.length;
      const row = n('div', null, 'tm-actions'); row.append(a, b); foot.replaceChildren(row);
    }
    function esqueleto(){
      const card = n('div', null, 'tm-card te-skel'); card.setAttribute('aria-busy', 'true');
      for (const [w, h] of [[40, 12], [55, 16], [90, 28], [70, 28], [100, 64], [80, 26]]) { const s = n('div', null, 'esq'); s.style.width = w + '%'; s.style.height = h + 'px'; card.append(s); }
      const stack = n('div', null, 'tm-stack'); stack.append(card); return stack;
    }
    function fato(rotulo, valor){ const d = n('div', null, 'te-fact'); d.append(n('dt', rotulo), n('dd', valor || 'Não informado')); if (!valor) d.classList.add('te-vazio'); return d; }
    function selo(c){
      const s = n('div', null, 'te-score'); s.dataset.nivel = nivel(c.aderencia);
      if (c.aderencia == null) { s.append(n('b', '–'), n('small', 'aderência')); s.title = 'Aderência ainda não calculada'; }
      else { s.style.setProperty('--v', String(c.aderencia)); s.append(n('b', c.aderencia), n('small', 'aderência')); s.title = 'Aderência ' + c.aderencia + ' de 100'; }
      return s;
    }
    const nomePortal = p => p && window.TalentPilot?.ui.portal ? window.TalentPilot.ui.portal(p) : p;
    function linhaTopo(c){ return [nomePortal(c.portal) || 'Portal não informado', quando(c.publicado) ? 'publicada ' + quando(c.publicado) : ''].filter(Boolean).join(' · '); }
    function montarCard(c, proxima){
      const card = n('article', null, 'tm-card te-card' + (proxima ? ' tm-next' : ''));
      if (proxima) card.setAttribute('aria-hidden', 'true');
      else { card.tabIndex = 0; card.setAttribute('aria-label', c.empresa + ' — ' + c.vaga + (c.aderencia != null ? ', aderência ' + c.aderencia : '')); }
      const top = n('div', null, 'te-top'), eb = n('div', null, 'te-eyebrow-col');
      eb.append(n('div', MODOS[c.modo].eyebrow, 'tm-eyebrow'), n('div', linhaTopo(c), 'tm-meta'));
      top.append(eb, selo(c)); card.append(top, n('div', c.empresa, 'tm-company'), n('h2', c.vaga));
      const facts = n('dl', null, 'te-facts');
      facts.append(fato('Salário', c.salario === 'Não divulgado' ? '' : c.salario), fato('Local', c.local), fato('Modalidade', c.modalidade), fato('Regime', c.regime));
      if (c.salario === 'Não divulgado') facts.firstChild.lastChild.textContent = 'Não divulgado';
      card.append(facts);
      if (c.motivos.length) { const r = n('div', null, 'te-reasons'); for (const m of c.motivos) r.append(n('span', m, 'te-chip')); card.append(r); }
      if (c.modo === 'repescagem' && c.motivo) { const w = n('div', null, 'tm-why te-why'); w.append(n('div', 'POR QUE FOI DESCARTADA', 'tm-eyebrow'), n('p', c.motivo)); card.append(w); }
      else if (c.resumo) { const w = n('div', null, 'tm-why te-why'); w.append(n('p', c.resumo)); card.append(w); }
      if (!proxima) {
        const st = n('span', '', 'tm-stamp'); st.hidden = true; card.prepend(st);
        card.append(btn('↑ Ver detalhes', 'btn tm-detailbtn', () => abrirDetalhes(c)));
      }
      return card;
    }
    function vazio(){
      const box = n('div', null, 'tm-empty te-empty'), outro = modo === 'escolha' ? 'repescagem' : 'escolha', qtd = decks[outro]?.length || 0;
      let titulo, frase;
      if (erro[modo]) { titulo = 'Não foi possível carregar'; frase = erro[modo]; }
      else if (modo === 'escolha' && indisponivel.escolha) { titulo = 'O Match de escolha liga em breve'; frase = 'Assim que a esteira nova estiver no ar, as vagas aprovadas pelo analista aparecem aqui para você decidir. Enquanto isso, a Repescagem já funciona.'; }
      else if (modo === 'escolha' && modoAuto === true && !op.pessoa) { titulo = 'Nada para escolher'; frase = 'No modo Inscrição automática, as vagas aderentes vão direto para a fila do robô. Aqui só aparecem as que pedem a sua decisão.' + (op.pausado?.() === true ? ' O robô está pausado e nada é enviado até ele voltar.' : ''); }
      else if (modo === 'escolha') { titulo = 'Tudo escolhido por agora'; frase = op.pessoa ? 'O Talent procura vagas novas ao longo do dia e separa as que combinam com o seu perfil. Volte mais tarde ou veja o que você já guardou.' : 'O robô procura vagas a cada 30 minutos e o analista separa as que combinam com você. Volte mais tarde ou reveja a Repescagem.'; }
      else { titulo = 'Nenhuma vaga para repescar'; frase = 'As vagas descartadas pelo analista aparecem aqui para você dar uma segunda chance.'; }
      box.append(n('strong', titulo), n('p', frase));
      const acoes = n('div', null, 'te-empty-acoes');
      acoes.append(btn(erro[modo] ? 'Tentar de novo' : 'Atualizar', 'btn ink', () => carregar(modo, true)));
      if (qtd) acoes.append(btn('Ver ' + MODOS[outro].rotulo + ' (' + qtd + ')', 'btn', () => trocar(outro)));
      if (modo === 'escolha') { const a = n('a', 'Configurar busca', 'btn'); a.href = '#perfil'; if (op.verPerfil) a.onclick = e => { e.preventDefault(); op.verPerfil(); }; acoes.append(a); }
      if (op.verVagas) acoes.append(btn('Minhas vagas', 'btn', op.verVagas));
      box.append(acoes); return box;
    }
    function render(entrada){
      if (closed) return; cancelAnimationFrame(raf); drag = null; pintarCabecalho(); controles();
      const deck = decks[modo]; stage.replaceChildren();
      const meter = n('div', null, 'tm-meter'); meter.append(n('span'), n('span')); stage.append(meter);
      const dica = n('p', '', 'te-learn'); stage.append(dica); pintarMetro();
      if (!deck) { const s = esqueleto(); stage.append(s); alinhar(s); return; }
      const c = deck[0]; if (!c) { stage.append(vazio()); return; }
      const stack = n('div', null, 'tm-stack'), next = deck[1] ? montarCard(deck[1], true) : null;
      if (next) stack.append(next);
      const card = montarCard(c, false); stack.append(card); stage.append(stack);
      ligarGestos(card, next, c);
      if (entrada && !calmo()) {
        const sinal = entrada === 'direita' ? 1 : -1;
        card.classList.add('tm-drag'); card.style.transform = 'translate3d(' + sinal * 110 + '%,0,0) rotate(' + sinal * 12 + 'deg)';
        card.getBoundingClientRect(); card.classList.remove('tm-drag'); card.classList.add('te-volta'); card.style.transform = '';
        setTimeout(() => card.classList.remove('te-volta'), 420);
      }
    }
    function ligarGestos(card, next, c){
      const stamp = card.querySelector('.tm-stamp'), M = MODOS[c.modo];
      function aplicar(p){
        card.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0) rotate(' + p.rot + 'deg)';
        if (next) { next.style.transform = 'translateY(' + ((1 - p.progresso) * 13) + 'px) scale(' + (.95 + p.progresso * .05) + ')'; next.style.opacity = String(.76 + p.progresso * .24); }
        stamp.hidden = !p.carimbo; stamp.textContent = p.carimbo === 'sim' ? M.sim : M.nao; stamp.className = 'tm-stamp ' + (p.carimbo === 'sim' ? 'yes' : 'no'); stamp.style.opacity = String(p.opacidadeCarimbo);
      }
      function voltar(){
        card.classList.remove('tm-drag'); card.classList.add('te-volta'); card.style.transform = ''; stamp.hidden = true;
        if (next) { next.style.transform = ''; next.style.opacity = ''; }
        setTimeout(() => card.classList.remove('te-volta'), 420);
      }
      card.onpointerdown = e => {
        if (dialog?.open || e.button !== 0 || e.target.closest('button,a')) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, lt: performance.now(), vx: 0, dx: 0, dy: 0 };
        card.setPointerCapture(e.pointerId); card.classList.remove('te-volta'); card.classList.add('tm-drag');
      };
      card.onpointermove = e => {
        if (!drag || drag.id !== e.pointerId) return;
        const agora = performance.now(), dt = Math.max(1, agora - drag.lt);
        drag.vx = drag.vx * .4 + ((e.clientX - drag.lx) / dt) * .6; drag.lx = e.clientX; drag.lt = agora;
        drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (drag) aplicar(arraste(drag.dx, drag.dy, card.offsetWidth)); });
      };
      function fim(e, cancelou){
        if (!drag || drag.id !== e.pointerId) return;
        const d = drag; drag = null; cancelAnimationFrame(raf); raf = 0;
        const acao = cancelou ? '' : gesture(d.dx, d.dy, card.offsetWidth, d.vx);
        if (acao === 'detalhes') { voltar(); abrirDetalhes(c); }
        else if (acao) escolher(acao, card, next);
        else voltar();
      }
      card.onpointerup = e => fim(e, false); card.onpointercancel = e => fim(e, true);
    }
    function keys(e){
      if (closed || host.hidden || dialog?.open || e.target.closest('a,input,textarea,select,button')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); escolher('esquerda'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); escolher('direita'); }
      else if (e.key === 'ArrowUp' && decks[modo]?.length) { e.preventDefault(); abrirDetalhes(decks[modo][0]); }
    }
    document.addEventListener('keydown', keys);

    function conteudoDetalhes(c){
      const out = [], resumo = n('div', null, 'te-dialog-score'); resumo.append(selo(c));
      if (c.motivos.length) { const r = n('div', null, 'te-reasons'); for (const m of c.motivos) r.append(n('span', m, 'te-chip')); resumo.append(r); }
      out.push(resumo);
      const facts = n('dl', null, 'te-facts te-facts-full');
      facts.append(fato('Salário anunciado', c.salario), fato('Local', c.local), fato('Modalidade', c.modalidade), fato('Regime', c.regime), fato('Portal', nomePortal(c.portal)), fato('Publicada', quando(c.publicado)));
      out.push(facts);
      if (c.modo === 'repescagem' && c.motivo) out.push(n('h3', 'Por que foi descartada'), n('p', c.motivo));
      if (c.resumo) out.push(n('h3', 'Funções'), n('p', c.resumo));
      if (c.requisitos) out.push(n('h3', 'Requisitos'), n('p', c.requisitos));
      if (c.url) { const a = n('a', 'Abrir anúncio', 'btn peq'); a.href = c.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; out.push(a); }
      return out;
    }
    function abrirDetalhes(c){
      if (closed || !c || dialog?.open) return;
      const d = n('dialog', null, 'tm-dialog te-dialog'); dialog = d; const M = MODOS[c.modo];
      const title = n('h2', c.vaga); title.id = 'tm-detail-title'; d.setAttribute('aria-labelledby', title.id);
      const top = n('div', null, 'tm-dialog-head'); top.append(n('strong', c.empresa), btn('Fechar', 'btn peq', () => d.close()));
      d.append(top, title, n('p', linhaTopo(c), 'faint small'), ...conteudoDetalhes(c));
      const atual = decks[c.modo]?.[0] === c;
      if (atual) {
        const row = n('div', null, 'tm-actions te-dialog-acoes');
        row.append(btn('×  ' + M.btnNao, 'btn tm-action tm-no', () => { d.close(); escolher('esquerda'); }), btn('♥  ' + M.btnSim, 'btn lime tm-action tm-yes', () => { d.close(); escolher('direita'); }));
        d.append(row);
      }
      d.addEventListener('close', () => { d.remove(); if (dialog === d) dialog = null; }); document.body.append(d); d.showModal();
    }

    function contar(decisao, sinal){ if (decisao === 'direita') hoje.sim = Math.max(0, hoje.sim + sinal); else if (decisao === 'esquerda') hoje.nao = Math.max(0, hoje.nao + sinal); }
    async function gravar(c, decisao){
      if (fonte[c.modo] === 'rpc') { await nuvem('POST', RPC_DECIDIR, { p_source_key: c.source_key, p_decisao: decisao }, token()); return; }
      const p = { decision_id: crypto.randomUUID(), source_key: c.source_key, decisao: { direita: 'repescar', esquerda: 'descartar', desfazer: 'desfazer' }[decisao] };
      let r; try { r = await nuvem('POST', TABELA, p, token(), { Prefer: 'return=representation' }); }
      catch (e) { r = await nuvem('GET', TABELA + '?select=decision_id&decision_id=eq.' + encodeURIComponent(p.decision_id), undefined, token()); if (!Array.isArray(r) || !r.length) throw e; }
      if (!Array.isArray(r) || !r.some(x => x.decision_id === p.decision_id)) throw Error('O servidor não confirmou a gravação.');
    }
    // Uma gravação por vez, na ordem dos gestos; a tela não espera.
    function enfileirar(fn){ const p = cadeia.then(fn); cadeia = p.catch(() => {}); return p; }
    function falhou(e){ if (e?.status === 401 || e?.status === 403 || expirada()) pedirLogin(); }

    function escolher(decisao, el, nextEl){
      const deck = decks[modo]; if (closed || !deck || !deck.length || dialog?.open) return;
      if (expirada()) { pedirLogin(); return; }
      const c = deck.shift(), M = MODOS[c.modo], item = { c, decisao };
      historico.push(item); if (decisao === 'direita') aceitas.push(c); contar(decisao, 1);
      aviso(decisao === 'direita' ? dito(c) : M.nok, decisao === 'direita' && op.verVagas ? btn('Ver Minhas vagas', 'te-link', op.verVagas) : null);
      const card = el || stage.querySelector('.tm-card.te-card:not(.tm-next)'), next = nextEl || stage.querySelector('.tm-next');
      if (card && !calmo()) {
        const sinal = decisao === 'direita' ? 1 : -1;
        card.classList.remove('tm-drag', 'te-volta'); card.classList.add('tm-exit');
        requestAnimationFrame(() => { card.style.transform = 'translate3d(' + sinal * (window.innerWidth + card.offsetWidth) + 'px,24px,0) rotate(' + sinal * 24 + 'deg)'; card.style.opacity = '0'; if (next) { next.style.transform = 'translateY(0) scale(1)'; next.style.opacity = '1'; } });
        setTimeout(() => { if (!closed && modo === c.modo) render(); }, 260);
      } else render();
      enfileirar(() => gravar(c, decisao)).then(() => op.aoGravar?.(c, decisao)).catch(e => {
        if (closed) return;
        const i = historico.indexOf(item); if (i >= 0) historico.splice(i, 1);
        const j = aceitas.indexOf(c); if (j >= 0) aceitas.splice(j, 1);
        contar(decisao, -1); decks[c.modo].unshift(c);
        if (modo === c.modo) render(decisao); else pintarCabecalho();
        aviso('Não deu para gravar a escolha em “' + c.vaga + '”: a carta voltou.', btn('Tentar de novo', 'te-link', () => { if (modo !== c.modo) trocar(c.modo); escolher(decisao); }));
        falhou(e);
      });
    }
    function desfazer(){
      if (closed || !historico.length || dialog?.open) return;
      if (expirada()) { pedirLogin(); return; }
      const item = historico.pop(), c = item.c; const j = aceitas.indexOf(c); if (j >= 0) aceitas.splice(j, 1);
      contar(item.decisao, -1); decks[c.modo].unshift(c);
      if (modo !== c.modo) { modo = c.modo; lembrar(); }
      render(item.decisao); aviso('Escolha desfeita. A vaga voltou para você decidir.');
      enfileirar(() => gravar(c, 'desfazer')).then(() => op.aoGravar?.(c, 'desfazer')).catch(e => {
        if (closed) return;
        const k = decks[c.modo].indexOf(c); if (k >= 0) decks[c.modo].splice(k, 1);
        historico.push(item); if (item.decisao === 'direita') aceitas.push(c); contar(item.decisao, 1);
        if (modo === c.modo) render(); else pintarCabecalho();
        aviso('Não deu para desfazer agora; a escolha anterior continua valendo.', btn('Tentar de novo', 'te-link', desfazer)); falhou(e);
      });
    }
    function lembrar(){ try { sessionStorage.setItem(ABA_KEY, modo); } catch (_) {} }
    function trocar(k){ if (k === modo || closed) return; modo = k; lembrar(); render(); if (!decks[k]) carregar(k); }
    tabs.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); trocar(modo === 'escolha' ? 'repescagem' : 'escolha'); tabBtn[modo].focus(); } });

    async function legadoRepescagem(){
      const paged = async path => { let a = []; for (let o = 0; o < 10000; o += 500) { const x = await nuvem('GET', path + '&limit=500&offset=' + o, undefined, token()); if (!Array.isArray(x)) throw Error('Resposta inválida'); a.push(...x); if (x.length < 500) return a; } return a; };
      const [r, d] = await Promise.all([paged('/rest/v1/talent_cloud_registros?select=source_key,empresa,vaga,plataforma,id_vaga,status,evidencia_url,dados,updated_at&order=source_key.asc'), paged(TABELA + '?select=decision_id,source_key,decisao,criado_em&order=criado_em.asc,decision_id.asc')]);
      const reason = window.TalentOps?.reason || (() => '');
      return eligible(r, latest(d), reason).map(x => { const c = montarCarta({ ...x, motivo: x.dados?.observacao || reason(x) }, 'repescagem'); return c; }).filter(Boolean);
    }
    const gen = { escolha: 0, repescagem: 0 };
    async function carregar(k, forcar){
      const g = ++gen[k]; erro[k] = '';
      if (forcar) { decks[k] = null; if (modo === k) render(); }
      try {
        let lista;
        if (fonte[k] === 'rpc') {
          try { const x = await nuvem('POST', RPC_DECK, { p_modo: k, p_limite: 40 }, token()); if (!Array.isArray(x)) throw Error('Resposta inválida do banco.'); lista = x.map(r => montarCarta(r, k)).filter(Boolean); }
          catch (e) { if (!semRpc(e)) throw e; fonte[k] = 'legado'; }
        }
        if (fonte[k] === 'legado') { if (k === 'repescagem') lista = await legadoRepescagem(); else { indisponivel.escolha = true; lista = []; } }
        if (closed || g !== gen[k]) return;
        const vistos = new Set(historico.map(h => h.c.source_key)); decks[k] = lista.filter(c => !vistos.has(c.source_key));
      } catch (e) {
        if (closed || g !== gen[k]) return; decks[k] = []; erro[k] = (e && e.message) || 'Falha de conexão.'; falhou(e);
      }
      if (modo === k || (decks[modo] && !decks[modo].length)) render(); else pintarCabecalho();
    }
    async function extras(){
      const inicio = new Date(); inicio.setHours(0, 0, 0, 0);
      const [d, p] = await Promise.allSettled([
        nuvem('GET', TABELA + '?select=decision_id,source_key,decisao,criado_em&criado_em=gte.' + encodeURIComponent(inicio.toISOString()) + '&limit=1000', undefined, token()),
        nuvem('GET', '/rest/v1/talent_perfil_revisoes?select=candidaturas_automaticas&order=criado_em.desc&limit=1', undefined, token())
      ]);
      if (closed) return;
      if (d.status === 'fulfilled' && Array.isArray(d.value)) { const h = contarHoje(d.value); hoje = { sim: h.sim + hoje.sim, nao: h.nao + hoje.nao }; }
      if (p.status === 'fulfilled' && Array.isArray(p.value)) modoAuto = p.value[0]?.candidaturas_automaticas === true;
      pintarMetro(); if (decks[modo] && !decks[modo].length) render();
    }

    render(); aviso('Deslize → quero · ← não · ↑ detalhes.');
    if (expirada()) { pedirLogin(); return; }
    await Promise.all([carregar(modo), extras()]);
    const outro = modo === 'escolha' ? 'repescagem' : 'escolha'; if (!closed && !decks[outro]) carregar(outro);
  }
  return { start, stop, isMounted, latest, eligible, gesture, arraste, montarCarta, quando, nivel, contarHoje, aprendizado, semRpc };
})();
