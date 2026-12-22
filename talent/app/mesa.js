/* DASSH Talent — mesa de trabalho do computador (largura ≥ 1100 px, modo portal).
   Faixa de números no topo, filtros à esquerda, tabela densa no centro e a ficha da vaga num painel à direita.
   O celular não usa este arquivo. Dados: os mesmos de app.js (talent_vagas, resumo, eventos e radar já lidos);
   aqui nada é gravado nem lido do banco. Tudo que vem dos dados entra por esc(); links só http(s).
   Funções puras exportadas para teste em Node. */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentMesa = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ALTURA = 40, FOLGA = 8;
  const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

  // ---------- funções puras ----------
  function modalidade(f) {
    const s = norm(f && (f.modalidade || f.modelo || f.modalidade_fonte));
    return /hibrid/.test(s) ? 'Híbrido' : /remot|home office/.test(s) ? 'Remoto' : /presencial/.test(s) ? 'Presencial' : '';
  }
  function nivel(f) {
    const s = norm(f && f.nivel);
    if (!s) return '';
    if (/estag/.test(s)) return 'Estágio';
    if (/trainee/.test(s)) return 'Trainee';
    if (/junior|\bjr\b/.test(s)) return 'Júnior';
    if (/pleno|\bpl\b/.test(s)) return 'Pleno';
    if (/senior|\bsr\b/.test(s)) return 'Sênior';
    if (/especialista/.test(s)) return 'Especialista';
    if (/coorden|gerent|lider|lead|head|diret|manager|supervis/.test(s)) return 'Gestão';
    return 'Outro';
  }
  function aderencia(f) {
    const v = f && f.aderencia;
    if (v == null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null;
  }
  // Diferença em dias entre duas datas AAAA-MM-DD (hoje − dia).
  const dias = (hoje, dia) => Math.round((Date.parse(hoje + 'T12:00:00Z') - Date.parse(dia + 'T12:00:00Z')) / 864e5);
  const PERIODOS = Object.freeze([
    { id: '', titulo: 'Qualquer data', teste: () => true },
    { id: 'hoje', titulo: 'Hoje', teste: d => d === 0 },
    { id: '7d', titulo: 'Últimos 7 dias', teste: d => d != null && d < 7 },
    { id: '30d', titulo: 'Últimos 30 dias', teste: d => d != null && d < 30 },
    { id: 'antes', titulo: 'Mais antigas', teste: d => d != null && d >= 30 }
  ]);
  // Linha da tabela: a vaga da fonte única mais os campos da ficha usados nos filtros e na ordenação.
  function enriquecer(rows, fichaDe, dia, hoje) {
    return (rows || []).map(r => {
      const f = fichaDe(r.chave) || {};
      const quando = r.classe === 'enviada' && r.data_inscricao ? r.data_inscricao : r.atualizada_em || r.data_inscricao || '';
      const d = quando ? dia(quando) : '';
      return Object.assign({}, r, {
        mod: modalidade(f), niv: nivel(f), ader: aderencia(f), quando, dia: d,
        idade: d ? dias(hoje, d) : null, ord: Date.parse(quando) || 0,
        busca: norm([r.empresa, r.vaga, r.portal, r.rotulo, r.id_vaga, r.id_candidatura].join(' '))
      });
    });
  }
  const novoFiltro = () => ({ situacao: 'todas', portais: new Set(), periodo: '', modalidades: new Set(), niveis: new Set(), q: '' });
  const ROTULO_VAZIO = 'Não informado';
  const valorDe = { portais: r => r.portal || ROTULO_VAZIO, modalidades: r => r.mod || ROTULO_VAZIO, niveis: r => r.niv || ROTULO_VAZIO };
  // `exceto`: a dimensão que não entra (contagem por faceta: cada grupo conta com os outros filtros aplicados).
  function passa(r, f, situacoes, hoje, dia, exceto) {
    if (exceto !== 'situacao') { const s = situacoes.find(x => x.id === f.situacao) || situacoes[0]; if (!s.teste(r, hoje, dia)) return false; }
    if (exceto !== 'periodo' && f.periodo) { const p = PERIODOS.find(x => x.id === f.periodo); if (p && !p.teste(r.idade)) return false; }
    for (const k of ['portais', 'modalidades', 'niveis']) if (exceto !== k && f[k].size && !f[k].has(valorDe[k](r))) return false;
    if (f.q) { const q = norm(f.q); if (q && !r.busca.includes(q)) return false; }
    return true;
  }
  function filtrar(linhas, f, situacoes, hoje, dia) { return linhas.filter(r => passa(r, f, situacoes, hoje, dia, '')); }
  function facetas(linhas, f, situacoes, hoje, dia) {
    const out = { situacao: {}, periodo: {}, portais: new Map(), modalidades: new Map(), niveis: new Map() };
    for (const s of situacoes) out.situacao[s.id] = 0;
    for (const p of PERIODOS) out.periodo[p.id] = 0;
    for (const k of ['portais', 'modalidades', 'niveis']) for (const r of linhas) out[k].set(valorDe[k](r), 0);
    for (const r of linhas) {
      if (passa(r, f, situacoes, hoje, dia, 'situacao')) for (const s of situacoes) if (s.teste(r, hoje, dia)) out.situacao[s.id]++;
      if (passa(r, f, situacoes, hoje, dia, 'periodo')) for (const p of PERIODOS) if (p.teste(r.idade)) out.periodo[p.id]++;
      for (const k of ['portais', 'modalidades', 'niveis']) if (passa(r, f, situacoes, hoje, dia, k)) { const v = valorDe[k](r); out[k].set(v, out[k].get(v) + 1); }
    }
    return out;
  }
  const comparar = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const texto = (a, b) => String(a || '').localeCompare(String(b || ''), 'pt-BR', { sensitivity: 'base' });
  // Ordena sem mexer na entrada; vazios sempre no fim; empate desempata pela data mais recente.
  function ordenar(linhas, col, dir) {
    const d = dir < 0 ? -1 : 1;
    const chave = { empresa: r => r.empresa, vaga: r => r.vaga, situacao: r => r.rotulo, portal: r => r.portal, modalidade: r => r.mod,
      local: r => r.local, data: r => r.ord, ader: r => r.ader }[col] || (r => r.ord);
    const vazio = v => v == null || v === '' || v === 0;
    return linhas.slice().sort((a, b) => {
      const x = chave(a), y = chave(b);
      if (vazio(x) !== vazio(y)) return vazio(x) ? 1 : -1;
      const c = typeof x === 'number' || typeof y === 'number' ? comparar(Number(x) || 0, Number(y) || 0) : texto(x, y);
      return c * d || (b.ord || 0) - (a.ord || 0);
    });
  }
  // Janela da lista virtual: linhas [ini, fim) que cobrem a área visível com folga.
  function janela(scrollTop, altura, total, alturaLinha = ALTURA, folga = FOLGA) {
    const ini = Math.max(0, Math.floor(scrollTop / alturaLinha) - folga);
    const fim = Math.min(total, Math.ceil((scrollTop + Math.max(0, altura)) / alturaLinha) + folga);
    return { ini, fim: Math.max(ini, fim) };
  }
  // Inscrições dos últimos `n` dias corridos (inclui os dias sem nenhuma), terminando em `hoje`.
  function serieDias(enviadas, dia, hoje, n = 14) {
    const m = new Map();
    for (const v of enviadas || []) { const d = v.data_inscricao ? dia(v.data_inscricao) : ''; if (d) m.set(d, (m.get(d) || 0) + 1); }
    const base = Date.parse(hoje + 'T12:00:00Z'), out = [];
    for (let k = n - 1; k >= 0; k--) { const d = new Date(base - k * 864e5).toISOString().slice(0, 10); out.push({ d, n: m.get(d) || 0 }); }
    return out;
  }
  const GEO = { RJ: 'Rio de Janeiro', remoto_BR_a_validar: 'Remoto a validar' };
  const geoDe = j => GEO[j.triagem] || 'Outras regiões';
  const SITUACAO_RADAR = { '': 'Sem inscrição', avancou: 'Inscrição enviada', encerrada: 'Descartada', acao: 'Pede conferência', analise: 'Em análise' };

  // ---------- tela ----------
  let ctx = null, el = {}, secao = 'inicio', f = novoFiltro(), ord = { col: 'data', dir: -1 };
  let rf = { geo: '', sit: '', portais: new Set(), q: '' }, rord = { col: 'visto', dir: -1 };
  let base = [], baseVersao = -1, lista = [], radar = [], radarChave = null, radarLista = [];
  let aberto = null; // { tipo: 'vaga' | 'radar', k }
  let tabVagas = null, tabRadar = null, cache = {};
  const ICONES = {
    inicio: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    fazer: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    cands: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    operacao: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12 19 5"/>',
    match: '<path d="M20.8 8.6c0 4.1-8.8 9.9-8.8 9.9S3.2 12.7 3.2 8.6a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9z"/>',
    perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'
  };
  const SECOES = [['inicio', 'Início'], ['fazer', 'Fazer'], ['cands', 'Vagas'], ['operacao', 'Radar'], ['match', 'Match'], ['perfil', 'Perfil']];
  const FAIXA = [['todas', 'total', 'vagas'], ['enviadas', 'enviada', 'inscrições'], ['hoje', 'hoje', 'hoje'], ['em_aberto', 'em_aberto', 'em aberto'], ['descartadas', 'descartada', 'descartadas']];
  // Data curta: "16/12 18:04" no ano corrente; "16/12/25" nos outros (horário de Brasília).
  const fmt = typeof Intl === 'object' ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : null;
  function data(iso, agora = new Date()) {
    if (!iso) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso.slice(8, 10) + '/' + iso.slice(5, 7) + (iso.slice(0, 4) === String(agora.getFullYear()) ? '' : '/' + iso.slice(2, 4));
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime()) || !fmt) return '';
    const p = Object.fromEntries(fmt.formatToParts(d).map(x => [x.type, x.value])), ano = fmt.formatToParts(agora).find(x => x.type === 'year').value;
    return p.day + '/' + p.month + (p.year === ano ? ' ' + p.hour + ':' + p.minute : '/' + p.year.slice(2));
  }
  const hoje = () => ctx.diaBrasilia(new Date());
  const esc = s => ctx.esc(s);
  const $ = id => document.getElementById(id);
  // Escreve só se mudou (nada pisca no polling); devolve true quando escreveu.
  function escrever(alvo, html, chave) {
    if (!alvo || cache[chave] === html) return false;
    cache[chave] = html; alvo.innerHTML = html; return true;
  }
  const esqueleto = (n, h) => Array.from({ length: n }, () => '<div class="esq" style="height:' + h + 'px"></div>').join('');

  function html() {
    const n = ctx.numeros(), v = k => (n ? n[k] : '—');
    return '<header class="topo mesa-topo">' +
      '<a class="marca" href="#inicio" aria-label="DASSH Talent – início"><img class="pulsa" src="../marca/simbolo.svg" alt=""><span>DASSH<small>TALENT</small></span></a>' +
      '<nav class="abas mesa-nav" aria-label="Seções">' + SECOES.map(([s, t]) => '<a href="#' + s + '" data-s="' + s + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[s] + '</svg>' + t +
        (s === 'fazer' ? '<em class="tq-badge" hidden></em>' : '') + '</a>').join('') + '</nav>' +
      '<span class="esp"></span><span class="selo" id="selo"><i></i><span id="selo-t"></span></span>' +
      '<button class="btn peq" type="button" id="atualizar-vivo">Atualizar</button>' +
      '<button class="btn peq view-toggle" type="button" id="view-toggle" title="Ver como aplicativo">App</button>' +
      '<button class="btn peq" type="button" id="sair" title="Sair deste aparelho">Sair</button></header>' +
      '<div class="faixa" role="group" aria-label="Números das suas vagas">' +
      FAIXA.map(([id, k, t]) => '<button type="button" class="faixa-n" data-faixa="' + id + '" aria-pressed="false" title="Filtrar: ' + t + '"><b data-total-vagas="' + k + '">' + esc(v(k)) + '</b><span>' + t + '</span></button>').join('') +
      '<div class="faixa-esteira" title="Vagas que ainda não contam nos números: a fila do robô e o Match">Na esteira<span><b data-total-vagas="esteira_fila">' + esc(v('esteira_fila') ?? '—') + '</b> fila do robô</span><span><b data-total-vagas="esteira_match">' + esc(v('esteira_match') ?? '—') + '</b> no Match</span></div>' +
      '<div class="faixa-spark" title="Inscrições por dia nos últimos 14 dias"><span class="faixa-spark-t">Inscrições por dia<small>14 dias</small></span><div class="spark" id="mesa-spark" aria-hidden="true"></div></div></div>' +
      '<main id="conteudo" class="mesa-conteudo">' +
      '<div class="mesa-secoes">' +
      '<section class="mesa-sec mesa-rola" data-mesa="inicio" id="inicio" aria-label="Início"><div class="mesa-inicio">' +
        '<article class="painel painel-ultimas"><header><h2>Últimas inscrições</h2><button type="button" class="linkbtn" data-faixa="enviadas">Ver todas</button></header><div id="mesa-ultimas"></div></article>' +
        '<article class="painel"><header><h2>O que os agentes fizeram</h2></header><ul class="mesa-ativ" id="mesa-ativ"></ul></article>' +
        '<article class="painel"><header><h2>Processos que andaram</h2></header><div id="mesa-proc"></div></article>' +
        '<article class="painel"><header><h2>Inscrições por portal</h2></header><div id="mesa-portais"></div></article>' +
        '<article class="painel painel-aparelho"><header><h2>Avisos e acesso neste aparelho</h2></header>' +
          '<div class="aparelho-linha"><p id="novidades-status" role="status" aria-live="polite"></p><button class="btn peq" type="button" id="novidades-ativar">Ativar contador</button><button class="btn peq" type="button" id="novidades-lidas" hidden>Marcar como vistas</button></div>' +
          '<div class="aparelho-linha"><p class="faint" id="notificacoes-status" role="status"></p><button class="btn peq" type="button" id="notificacoes-ativar" hidden>Ativar notificações</button></div>' +
          '<div class="aparelho-linha"><p id="aparelho-status"></p><button class="btn peq" type="button" id="aparelho-ajustes">Ajustar</button></div>' +
          '<p class="faint small mesa-rodape"><a href="../../privacidade/">Privacidade</a> · <a href="../../termos/">Termos</a> · Números do banco do DASSH Talent.</p></article>' +
      '</div></section>' +
      '<section class="mesa-sec" data-mesa="fazer" id="fazer" aria-label="Fazer" hidden><div class="mesa-fazer">' +
        '<article class="painel mesa-rola" id="perguntas-nuvem"></article>' +
        '<article class="painel painel-passos"><header><h2>Próximos passos das vagas</h2><span class="faint small" id="mesa-passos-n"></span></header><div class="mesa-rola" id="mesa-passos"></div></article>' +
      '</div></section>' +
      '<section class="mesa-sec" data-mesa="cands" id="cands" aria-label="Vagas" hidden><div class="mesa-lista">' +
        '<aside class="mesa-filtros mesa-rola" id="mesa-filtros" aria-label="Filtros das vagas"></aside>' +
        '<div class="mesa-tabela-box"><div class="mesa-ferramentas">' +
          '<input class="busca" id="mesa-busca" type="search" placeholder="Buscar empresa, vaga, portal ou ID" aria-label="Buscar vagas" autocomplete="off">' +
          '<span class="faint small mesa-conta" id="mesa-conta" role="status"></span>' +
          '<button class="btn peq" type="button" id="mesa-limpar" hidden>Limpar filtros</button>' +
          '<button class="btn peq" type="button" id="csv" title="Baixar todas as vagas (CSV)">Baixar CSV</button></div>' +
          '<div class="mesa-tabela" id="mesa-tabela" tabindex="0" aria-label="Vagas. Use as setas para escolher e Enter para abrir a ficha.">' +
          '<table><thead><tr id="mesa-thead"></tr></thead><tbody id="mesa-tbody"></tbody></table></div></div>' +
      '</div></section>' +
      '<section class="mesa-sec" data-mesa="operacao" id="mesa-radar" aria-label="Radar" hidden><div class="mesa-lista">' +
        '<aside class="mesa-filtros mesa-rola" id="radar-filtros" aria-label="Filtros do radar"></aside>' +
        '<div class="mesa-tabela-box"><div class="mesa-ferramentas">' +
          '<input class="busca" id="radar-busca" type="search" placeholder="Buscar empresa, vaga, local ou ID" aria-label="Buscar no radar" autocomplete="off">' +
          '<span class="faint small mesa-conta" id="radar-conta" role="status"></span></div>' +
          '<div class="mesa-tabela" id="radar-tabela" tabindex="0" aria-label="Anúncios do radar. Use as setas para escolher e Enter para abrir.">' +
          '<table><thead><tr id="radar-thead"></tr></thead><tbody id="radar-tbody"></tbody></table></div></div>' +
      '</div></section>' +
      '</div>' +
      '<aside class="mesa-detalhe" id="mesa-detalhe" aria-label="Ficha"></aside>' +
      '</main>' +
      '<main class="cont match-view mesa-pane" id="match-view" hidden></main>' +
      '<main class="cont mesa-pane" id="perfil-view" hidden></main>';
  }

  // ---------- tabela virtual (Vagas e Radar) ----------
  function tabela(cfg) {
    const box = $(cfg.box), corpo = $(cfg.tbody), cabeca = $(cfg.thead);
    let cursor = -1, cursorK = null, ultimo = '', cabecaHtml = '', raf = 0;
    const linhas = () => cfg.linhas();
    const colunas = () => cfg.colunas(box.clientWidth || 9999);
    function pintarCabeca(cols) {
      const o = cfg.ord();
      const h = cols.map(c => '<th class="c-' + c.id + '" aria-sort="' + (o.col === c.id ? (o.dir < 0 ? 'descending' : 'ascending') : 'none') + '">' +
        '<button type="button" data-ord="' + c.id + '">' + c.rot + '<i aria-hidden="true"></i></button></th>').join('');
      if (h !== cabecaHtml) { cabecaHtml = h; cabeca.innerHTML = h; }
    }
    function pintar() {
      if (!box.isConnected) return;
      const defs = colunas(); pintarCabeca(defs);
      const l = linhas(), cols = defs.length;
      if (cursorK != null) { const i = l.findIndex(r => cfg.chave(r) === cursorK); cursor = i; if (i < 0) cursorK = null; }
      const cab = cabeca.offsetHeight || ALTURA, w = janela(box.scrollTop, box.clientHeight - cab, l.length);
      const aberta = cfg.aberta();
      let h;
      if (!l.length) h = '<tr class="vt-vazio"><td colspan="' + cols + '">' + cfg.vazio() + '</td></tr>';
      else {
        h = '<tr class="vt-pad" aria-hidden="true"><td colspan="' + cols + '" style="height:' + w.ini * ALTURA + 'px"></td></tr>';
        for (let i = w.ini; i < w.fim; i++) {
          const r = l[i], k = cfg.chave(r), cls = (i === cursor ? ' cur' : '') + (k === aberta ? ' aberta' : '');
          h += '<tr data-k="' + esc(k) + '" data-i="' + i + '" class="vt-linha' + cls + '"' + (k === aberta ? ' aria-current="true"' : '') + '>' + defs.map(c => c.cel(r)).join('') + '</tr>';
        }
        h += '<tr class="vt-pad" aria-hidden="true"><td colspan="' + cols + '" style="height:' + (l.length - w.fim) * ALTURA + 'px"></td></tr>';
      }
      if (h !== ultimo) { ultimo = h; corpo.innerHTML = h; }
    }
    function visivel(i) {
      const cab = cabeca.offsetHeight || ALTURA, topo = i * ALTURA, util = box.clientHeight - cab;
      if (topo < box.scrollTop) box.scrollTop = topo;
      else if (topo + ALTURA > box.scrollTop + util) box.scrollTop = topo + ALTURA - util;
    }
    function mover(delta) {
      const l = linhas(); if (!l.length) return;
      cursor = cursor < 0 ? (delta > 0 ? 0 : l.length - 1) : Math.max(0, Math.min(l.length - 1, cursor + delta));
      cursorK = cfg.chave(l[cursor]); visivel(cursor); pintar();
    }
    function abrirCursor() { const l = linhas(); if (cursor >= 0 && l[cursor]) cfg.abrir(l[cursor]); }
    box.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; pintar(); }); }, { passive: true });
    corpo.addEventListener('click', e => {
      const tr = e.target.closest('tr[data-k]'); if (!tr || e.target.closest('a')) return;
      const l = linhas(), i = Number(tr.dataset.i); if (!l[i]) return;
      cursor = i; cursorK = cfg.chave(l[i]); box.focus({ preventScroll: true }); cfg.abrir(l[i]);
    });
    cabeca.addEventListener('click', e => { const b = e.target.closest('[data-ord]'); if (b) cfg.ordenar(b.dataset.ord); });
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => pintar()).observe(box);
    return { pintar, mover, abrirCursor, box, topo: () => { box.scrollTop = 0; }, limparCursor: () => { cursor = -1; cursorK = null; } };
  }

  // ---------- Vagas ----------
  function recalcular() {
    const v = ctx.versao();
    if (v !== baseVersao) { base = enriquecer(ctx.linhas(), ctx.fichaDe, ctx.diaBrasilia, hoje()); baseVersao = v; }
    lista = ordenar(filtrar(base, f, ctx.filtros, hoje(), ctx.diaBrasilia), ord.col, ord.dir);
  }
  const temAder = () => base.some(r => r.ader != null);
  // Colunas por prioridade: as menos importantes saem quando a tabela estreita (sem cortar o essencial).
  const nd = '<span class="nd">—</span>';
  const COLS_VAGAS = [
    { id: 'empresa', rot: 'Empresa', cel: r => '<td class="c-empresa"><b>' + esc(r.empresa || 'Empresa não informada') + '</b></td>' },
    { id: 'vaga', rot: 'Vaga', cel: r => '<td class="c-vaga" title="' + esc(r.vaga) + '">' + esc(r.vaga || 'Vaga não informada') + '</td>' },
    { id: 'situacao', rot: 'Situação', cel: r => '<td class="c-situacao"><span class="tag ' + esc(ctx.tagClasse(r)) + '">' + esc(r.rotulo) + '</span></td>' },
    { id: 'portal', rot: 'Portal', min: 700, cel: r => '<td class="c-portal">' + (r.portal ? esc(r.portal) : nd) + '</td>' },
    { id: 'modalidade', rot: 'Modalidade', min: 880, cel: r => '<td class="c-modalidade">' + (r.mod ? esc(r.mod) : nd) + '</td>' },
    { id: 'data', rot: 'Data', min: 540, cel: r => { const e = r.classe === 'enviada'; return '<td class="c-data mono' + (e ? '' : ' nd') + '" title="' + (e ? 'Data da inscrição' : 'Última atualização') + '">' + esc(data(r.quando) || '—') + '</td>'; } },
    { id: 'ader', rot: 'Aderência', min: 640, se: temAder, cel: r => '<td class="c-ader mono">' + (r.ader == null ? nd : '<span class="ader" style="--v:' + r.ader + '">' + r.ader + '</span>') + '</td>' }
  ];
  const visiveis = (defs, largura) => defs.filter(c => (!c.min || largura >= c.min) && (!c.se || c.se()));
  const colunasVagas = largura => visiveis(COLS_VAGAS, largura);
  function grupo(titulo, itens, tipo, dim) {
    return '<div class="fgrupo"><h3>' + titulo + '</h3>' + itens.map(([id, rot, n, on]) =>
      '<button type="button" class="fitem' + (tipo === 'multi' ? ' multi' : '') + '" data-dim="' + dim + '" data-v="' + esc(id) + '" aria-pressed="' + on + '"' + (n ? '' : ' data-zero') + '>' +
      '<span>' + esc(rot) + '</span><b class="mono">' + n + '</b></button>').join('') + '</div>';
  }
  function pintarFiltros() {
    const fc = facetas(base, f, ctx.filtros, hoje(), ctx.diaBrasilia);
    const multi = (k, ordem) => [...fc[k].entries()].sort(ordem || ((a, b) => b[1] - a[1] || texto(a[0], b[0]))).map(([v, n]) => [v, v, n, f[k].has(v)]);
    const ORD_NIVEL = ['Estágio', 'Trainee', 'Júnior', 'Pleno', 'Sênior', 'Especialista', 'Gestão', 'Outro', ROTULO_VAZIO];
    const h = grupo('Situação', ctx.filtros.map(s => [s.id, s.titulo, fc.situacao[s.id], f.situacao === s.id]), 'um', 'situacao') +
      grupo('Período', PERIODOS.map(p => [p.id, p.titulo, fc.periodo[p.id], f.periodo === p.id]), 'um', 'periodo') +
      grupo('Portal', multi('portais'), 'multi', 'portais') +
      grupo('Modalidade', multi('modalidades', (a, b) => (a[0] === ROTULO_VAZIO) - (b[0] === ROTULO_VAZIO) || b[1] - a[1]), 'multi', 'modalidades') +
      grupo('Nível', multi('niveis', (a, b) => ORD_NIVEL.indexOf(a[0]) - ORD_NIVEL.indexOf(b[0])), 'multi', 'niveis');
    const foco = document.activeElement && el.filtros.contains(document.activeElement) ? document.activeElement : null;
    const alvo = foco && [foco.dataset.dim, foco.dataset.v];
    if (escrever(el.filtros, h, 'filtros') && alvo) el.filtros.querySelector('[data-dim="' + alvo[0] + '"][data-v="' + CSS.escape(alvo[1]) + '"]')?.focus({ preventScroll: true });
    const ativo = f.situacao !== 'todas' || f.periodo || f.portais.size || f.modalidades.size || f.niveis.size || f.q;
    el.limpar.hidden = !ativo;
    const n = lista.length, t = base.length;
    const conta = (n === t ? n + (n === 1 ? ' vaga' : ' vagas') : n + ' de ' + t + ' vagas') + (ctx.erro() ? ' · ' + ctx.erro() : '');
    if (el.conta.textContent !== conta) el.conta.textContent = conta;
  }
  function mudarFiltro(dim, v) {
    if (dim === 'situacao') f.situacao = v;
    else if (dim === 'periodo') f.periodo = f.periodo === v ? '' : v;
    else { const s = f[dim]; s.has(v) ? s.delete(v) : s.add(v); }
    aplicarFiltro();
  }
  function aplicarFiltro() { recalcular(); tabVagas.limparCursor(); tabVagas.topo(); pintarFiltros(); pintarFaixa(); tabVagas.pintar(); }
  function ordenarVagas(col) { ord = ord.col === col ? { col, dir: -ord.dir } : { col, dir: col === 'data' || col === 'ader' ? -1 : 1 }; recalcular(); tabVagas.pintar(); }

  // ---------- Radar ----------
  function recalcularRadar() {
    const ops = ctx.ops(), st = ops.snapshot ? ops.snapshot() : null, chave = st && st.radar ? [st.radar, ctx.versao()] : null;
    if (!chave) { radar = []; radarChave = null; }
    else if (!radarChave || radarChave[0] !== chave[0] || radarChave[1] !== chave[1]) {
      const idx = ops.indexRows(ctx.vagasBrutas());
      radar = st.radar.map(j => {
        const s = ops.radarState(j, idx);
        return { j, s, sit: SITUACAO_RADAR[s.kind] || s.label, geo: geoDe(j), portal: j.portal || ROTULO_VAZIO, empresa: j.empresa, vaga: j.vaga, local: j.local,
          ord: Date.parse(j.ultima_observacao) || 0, k: String(j.source_key), busca: norm([j.empresa, j.vaga, j.id_vaga, j.portal, j.local].join(' ')) };
      });
      radarChave = chave;
    }
    const passaR = (x, exceto) => (exceto === 'geo' || !rf.geo || x.geo === rf.geo) && (exceto === 'sit' || !rf.sit || x.sit === rf.sit) &&
      (exceto === 'portais' || !rf.portais.size || rf.portais.has(x.portal)) && (!rf.q || x.busca.includes(norm(rf.q)));
    const l = radar.filter(x => passaR(x, ''));
    const d = rord.dir < 0 ? -1 : 1, por = { empresa: x => x.empresa, vaga: x => x.vaga, portal: x => x.portal, local: x => x.local, situacao: x => x.sit }[rord.col];
    radarLista = l.sort((a, b) => (por ? texto(por(a), por(b)) * d : (a.ord - b.ord) * d) || b.ord - a.ord);
    return passaR;
  }
  function pintarRadar() {
    const st = ctx.ops().snapshot ? ctx.ops().snapshot() : null;
    const passaR = recalcularRadar();
    if (!st || !st.at) {
      escrever(el.rfiltros, '<div class="fgrupo">' + esqueleto(6, 22) + '</div>', 'rfiltros');
      el.rconta.textContent = ctx.conta() ? 'Consultando o radar…' : 'Entre para consultar o radar.';
      escrever($('radar-tbody'), '<tr class="vt-vazio"><td colspan="6"><div class="tabela-esq">' + esqueleto(10, 24) + '</div></td></tr>', 'rtbody');
      ctx.sincronizar(); return;
    }
    if (cache.rtbody) { delete cache.rtbody; $('radar-tbody').innerHTML = ''; }
    const conta = (k, v) => radar.filter(x => passaR(x, k) && (k === 'geo' ? x.geo === v : k === 'sit' ? x.sit === v : x.portal === v)).length;
    const valores = k => [...new Set(radar.map(x => x[k === 'portais' ? 'portal' : k]))];
    const h = grupo('Localização', [['', 'Todas', radar.filter(x => passaR(x, 'geo')).length, !rf.geo], ...['Rio de Janeiro', 'Remoto a validar', 'Outras regiões'].map(v => [v, v, conta('geo', v), rf.geo === v])], 'um', 'geo') +
      grupo('Situação', [['', 'Todas', radar.filter(x => passaR(x, 'sit')).length, !rf.sit], ...Object.values(SITUACAO_RADAR).filter(v => valores('sit').includes(v)).map(v => [v, v, conta('sit', v), rf.sit === v])], 'um', 'sit') +
      grupo('Portal', valores('portais').map(v => [v, v, conta('portais', v)]).sort((a, b) => b[2] - a[2]).map(([v, r, n]) => [v, r, n, rf.portais.has(v)]), 'multi', 'portais');
    escrever(el.rfiltros, h + (st.errors || []).map(e => '<p class="erro small">' + esc(e) + '</p>').join('') +
      (st.partial ? '<p class="faint small">Limite de leitura atingido: a consulta pode estar parcial.</p>' : ''), 'rfiltros');
    const c = radarLista.length + (radarLista.length === 1 ? ' anúncio' : ' anúncios') + (radarLista.length !== radar.length ? ' de ' + radar.length : '') + ' · anúncios do radar não são candidaturas';
    if (el.rconta.textContent !== c) el.rconta.textContent = c;
    tabRadar.pintar();
  }
  function detalheRadar(x) {
    const j = x.j, r = x.s.r, url = ctx.linkSeguro(j.link), emp = j.empresa || 'Empresa não informada';
    const dl = [['Local', j.local], ['Geografia', x.geo], ['Portal', j.portal], ['ID da vaga', j.id_vaga], ['Primeira vez visto', data(j.primeira_observacao)], ['Última vez visto', data(j.ultima_observacao)]]
      .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + (v ? esc(v) : '<span class="nd">Não informado</span>') + '</dd></div>').join('');
    return '<div class="ficha ficha-painel" role="region" aria-labelledby="ficha-tit"><header class="ficha-topo"><span class="company-mark" aria-hidden="true">' + esc(Array.from(emp.trim())[0]?.toUpperCase() || '•') + '</span>' +
      '<div class="ficha-tit"><b>' + esc(emp) + '</b><h2 id="ficha-tit">' + esc(j.vaga || 'Vaga sem título') + '</h2><p class="faint small">Anúncio no radar · ' + esc(j.portal || 'portal não informado') + '</p>' +
      '<span class="tag ' + esc(x.s.kind || '') + '">' + esc(x.s.label) + '</span></div><button type="button" class="ficha-fechar" aria-label="Fechar">✕</button></header>' +
      '<div class="ficha-corpo"><section class="ficha-sec primeira"><h3>Onde e quando</h3><dl class="ficha-dl">' + dl + '</dl></section>' +
      '<section class="ficha-sec"><h3>Situação</h3><p>' + (r ? 'Esta vaga já está na sua lista: ' + esc(ctx.ops().statusLabel(r)) + '.' : 'Ainda sem inscrição. O radar só observa o anúncio; nada aqui é somado às suas candidaturas.') + '</p></section></div>' +
      '<footer class="ficha-acoes">' + (url ? '<a class="btn ink" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Abrir anúncio</a>' : '') +
      (r ? '<button type="button" class="btn" data-chave="' + esc(r.chave) + '">Ver ficha da vaga</button>' : '') + '</footer></div>';
  }

  // ---------- painel da ficha ----------
  function vazio() {
    return '<div class="detalhe-vazio"><img src="../marca/simbolo.svg" alt="" width="44" height="44"><h2>Nenhuma vaga aberta</h2>' +
      '<p>Clique numa linha para ver a ficha completa aqui, sem sair da lista.</p>' +
      '<dl class="atalhos"><div><dt><kbd>↑</kbd><kbd>↓</kbd></dt><dd>escolher a linha</dd></div><div><dt><kbd>Enter</kbd></dt><dd>abrir a ficha</dd></div>' +
      '<div><dt><kbd>Esc</kbd></dt><dd>fechar a ficha</dd></div><div><dt><kbd>/</kbd></dt><dd>buscar</dd></div></dl></div>';
  }
  function fecharDetalhe() { aberto = null; el.detalhe.innerHTML = vazio(); repintarLinhas(); }
  function abrirVaga(chave) {
    if (!chave) return;
    if (aberto && aberto.tipo === 'vaga' && aberto.k === chave && el.detalhe.querySelector('.ficha-painel')) return;
    if (!ctx.painelFicha(el.detalhe, chave, fecharDetalhe)) return;
    aberto = { tipo: 'vaga', k: chave }; el.detalhe.scrollTop = 0; repintarLinhas();
  }
  function abrirRadar(x) {
    aberto = { tipo: 'radar', k: x.k };
    el.detalhe.innerHTML = detalheRadar(x);
    el.detalhe.querySelector('.ficha-fechar').onclick = fecharDetalhe;
    repintarLinhas();
  }
  function repintarLinhas() { tabVagas && tabVagas.pintar(); tabRadar && tabRadar.pintar(); }

  // ---------- Início e Fazer ----------
  const linhaMini = (r, extra) => '<tr data-chave="' + esc(r.chave) + '" tabindex="0"><td class="m-emp"><b>' + esc(r.empresa || 'Empresa não informada') + '</b></td><td class="m-vaga">' + esc(r.vaga || '') + '</td>' + extra + '</tr>';
  function pintarInicio() {
    const enviadas = base.filter(r => r.classe === 'enviada');
    const ult = enviadas.slice().sort((a, b) => b.ord - a.ord).slice(0, 12);
    escrever($('mesa-ultimas'), ult.length ? '<table class="mesa-mini"><tbody>' + ult.map(r => linhaMini(r, '<td class="m-data mono faint" title="' + esc(r.portal) + '">' + esc(data(r.data_inscricao)) + '</td>')).join('') + '</tbody></table>'
      : '<p class="vazio-mini">' + (ctx.conta() ? 'Suas inscrições aparecem aqui assim que forem enviadas.' : 'Entre para ver as inscrições.') + '</p>', 'ultimas');
    const proc = enviadas.filter(r => r.status !== 'enviada_e_encerrada' && (ctx.fichaDe(r.chave) || {}).etapa).sort((a, b) => String(b.atualizada_em).localeCompare(String(a.atualizada_em))).slice(0, 10);
    escrever($('mesa-proc'), proc.length ? '<table class="mesa-mini"><tbody>' + proc.map(r => '<tr data-chave="' + esc(r.chave) + '" tabindex="0" title="' + esc(r.vaga) + '"><td class="m-emp"><b>' + esc(r.empresa || 'Empresa não informada') + '</b></td><td class="m-etapa"><span class="tag avancou">' + esc(ctx.fichaDe(r.chave).etapa) + '</span></td></tr>').join('') + '</tbody></table>'
      : '<p class="vazio-mini">Nenhum processo avançou ainda. Quando avançar, aparece aqui.</p>', 'proc');
    const ev = ctx.eventos();
    let ativ;
    if (!ev) ativ = ctx.conta() ? '<li class="esq-li">' + esqueleto(5, 18) + '</li>' : '<li class="faint">Entre para ver a atividade.</li>';
    else {
      const porOrigem = new Map(); for (const v of ctx.vagasBrutas()) for (const o of v.origens || []) porOrigem.set(o, v);
      const a = ev.filter(e => ctx.tiposTitular.has(e.tipo)).slice(0, 14);
      ativ = a.length ? a.map(e => {
        const d = e.dados || {}, v = porOrigem.get(e.source_key), quem = d.empresa || v?.empresa || '', t = ctx.textoEvento(d);
        return '<li' + (v ? ' data-chave="' + esc(v.chave) + '" tabindex="0"' : '') + '><time class="mono">' + esc(data(e.created_at)) + '</time><span>' + (quem ? '<b>' + esc(quem) + '</b> · ' : '') + esc(ctx.nomeTipo(e.tipo)) +
          (t ? '<small>' + esc(t.slice(0, 140)) + '</small>' : '') + '</span></li>';
      }).join('') : '<li class="faint">Sem atividade recente.</li>';
    }
    if (escrever($('mesa-ativ'), ativ, 'ativ')) ctx.sincronizar();
    const pp = ctx.Numeros.porPortal(enviadas).slice(0, 8), mx = Math.max(1, ...pp.map(x => x[1]));
    escrever($('mesa-portais'), pp.length ? '<div class="barras-h">' + pp.map(([p, n]) => '<div><span>' + esc(p) + '</span><i style="--w:' + Math.round(100 * n / mx) + '%"></i><b class="mono">' + n + '</b></div>').join('') + '</div>'
      : '<p class="vazio-mini">Sem inscrições ainda.</p>', 'portais');
  }
  let passosVis = 20;
  function pintarFazer() {
    const l = base.filter(r => r.classe !== 'descartada' && r.status !== 'enviada_e_encerrada' && (ctx.fichaDe(r.chave) || {}).proximo_passo)
      .sort((a, b) => String(b.atualizada_em).localeCompare(String(a.atualizada_em)));
    $('mesa-passos-n').textContent = l.length ? l.length + (l.length === 1 ? ' vaga' : ' vagas') : '';
    escrever($('mesa-passos'), l.length ? '<ul class="mesa-passos">' + l.slice(0, passosVis).map(r => '<li data-chave="' + esc(r.chave) + '" tabindex="0"><div><b>' + esc(r.empresa || 'Empresa não informada') + '</b><span>' + esc(r.vaga || '') + '</span>' +
      '<span class="tag ' + esc(ctx.tagClasse(r)) + '">' + esc(r.rotulo) + '</span></div><p>' + esc(ctx.fichaDe(r.chave).proximo_passo) + '</p></li>').join('') + '</ul>' + (l.length > passosVis ? '<button type="button" class="btn peq mais" data-passos-mais>Ver mais ' + Math.min(20, l.length - passosVis) + ' de ' + (l.length - passosVis) + '</button>' : '')
      : '<p class="vazio-mini">Nada pendente com você. Os agentes seguem trabalhando.</p>', 'passos');
  }
  function pintarFaixa() {
    const s = serieDias(base.filter(r => r.classe === 'enviada'), ctx.diaBrasilia, hoje(), 14), mx = Math.max(1, ...s.map(x => x.n));
    const spark = $('mesa-spark');
    if (spark.children.length !== s.length) spark.innerHTML = s.map(() => '<i></i>').join('');
    s.forEach((x, i) => {
      const b = spark.children[i], h = Math.max(2, Math.round(100 * x.n / mx)) + '%', t = x.d.split('-').reverse().slice(0, 2).join('/') + ': ' + x.n + (x.n === 1 ? ' inscrição' : ' inscrições');
      if (b.style.height !== h) b.style.height = h;
      if (b.title !== t) b.title = t;
    });
    el.faixa.forEach(b => b.setAttribute('aria-pressed', String(secao === 'cands' && f.situacao === b.dataset.faixa && !f.periodo && !f.portais.size && !f.modalidades.size && !f.niveis.size && !f.q)));
  }

  // ---------- montagem ----------
  function montar(root, c) {
    ctx = c; cache = {}; aberto = null; baseVersao = -1; radarChave = null;
    root.innerHTML = html();
    el = { filtros: $('mesa-filtros'), conta: $('mesa-conta'), limpar: $('mesa-limpar'), busca: $('mesa-busca'), detalhe: $('mesa-detalhe'),
      rfiltros: $('radar-filtros'), rconta: $('radar-conta'), rbusca: $('radar-busca'), faixa: [...root.querySelectorAll('.faixa-n')], conteudo: $('conteudo') };
    el.busca.value = f.q; el.rbusca.value = rf.q;
    el.detalhe.innerHTML = vazio();
    recalcular();
    tabVagas = tabela({ box: 'mesa-tabela', tbody: 'mesa-tbody', thead: 'mesa-thead', linhas: () => lista, colunas: colunasVagas, chave: r => r.chave,
      aberta: () => (aberto && aberto.tipo === 'vaga' ? aberto.k : null), abrir: r => abrirVaga(r.chave), ord: () => ord, ordenar: ordenarVagas,
      vazio: () => ctx.conta() ? 'Nenhuma vaga com esses filtros.' + (el.limpar.hidden ? '' : ' <button type="button" class="linkbtn" data-limpar>Limpar filtros</button>') : 'Entre com sua conta para ver as vagas.' });
    tabRadar = tabela({ box: 'radar-tabela', tbody: 'radar-tbody', thead: 'radar-thead', linhas: () => radarLista,
      colunas: largura => visiveis([
        { id: 'empresa', rot: 'Empresa', cel: x => '<td class="c-empresa"><b>' + esc(x.empresa || 'Empresa não informada') + '</b></td>' },
        { id: 'vaga', rot: 'Vaga', cel: x => '<td class="c-vaga" title="' + esc(x.vaga) + '">' + esc(x.vaga || '') + '</td>' },
        { id: 'portal', rot: 'Portal', min: 700, cel: x => '<td class="c-portal">' + (x.j.portal ? esc(x.j.portal) : nd) + '</td>' },
        { id: 'local', rot: 'Local', min: 860, cel: x => '<td class="c-local">' + (x.local ? esc(x.local) : nd) + '</td>' },
        { id: 'situacao', rot: 'Situação', cel: x => '<td class="c-situacao"><span class="tag ' + esc(x.s.kind || '') + '">' + esc(x.s.label) + '</span></td>' },
        { id: 'visto', rot: 'Visto em', min: 540, cel: x => '<td class="c-data mono">' + esc(data(x.j.ultima_observacao) || '—') + '</td>' }], largura),
      chave: x => x.k, aberta: () => (aberto && aberto.tipo === 'radar' ? aberto.k : null), abrir: abrirRadar, ord: () => rord,
      ordenar: col => { rord = rord.col === col ? { col, dir: -rord.dir } : { col, dir: col === 'visto' ? -1 : 1 }; pintarRadar(); },
      vazio: () => 'Nenhum anúncio com esses filtros.' });
    // Filtros (um clique) e faixa de números (filtro rápido que leva para Vagas).
    el.filtros.addEventListener('click', e => { const b = e.target.closest('.fitem'); if (b) mudarFiltro(b.dataset.dim, b.dataset.v); });
    el.rfiltros.addEventListener('click', e => {
      const b = e.target.closest('.fitem'); if (!b) return; const d = b.dataset.dim, v = b.dataset.v;
      if (d === 'portais') rf.portais.has(v) ? rf.portais.delete(v) : rf.portais.add(v); else rf[d] = rf[d] === v ? '' : v;
      tabRadar.limparCursor(); tabRadar.topo(); pintarRadar();
    });
    root.querySelectorAll('[data-faixa]').forEach(b => b.addEventListener('click', () => {
      f = novoFiltro(); f.situacao = b.dataset.faixa; el.busca.value = ''; aplicarFiltro(); ctx.ir('cands');
    }));
    const limpar = () => { f = novoFiltro(); el.busca.value = ''; aplicarFiltro(); };
    el.limpar.onclick = limpar;
    $('mesa-tbody').addEventListener('click', e => { if (e.target.closest('[data-limpar]')) limpar(); });
    let t1, t2;
    el.busca.addEventListener('input', () => { clearTimeout(t1); t1 = setTimeout(() => { f.q = el.busca.value; aplicarFiltro(); }, 180); });
    el.rbusca.addEventListener('input', () => { clearTimeout(t2); t2 = setTimeout(() => { rf.q = el.rbusca.value; tabRadar.limparCursor(); tabRadar.topo(); pintarRadar(); }, 180); });
    // Linhas das listas curtas (Início, Fazer, atividade e "Ver ficha da vaga" do radar) abrem a ficha no painel.
    el.conteudo.addEventListener('click', e => {
      if (e.target.closest('[data-passos-mais]')) { passosVis += 20; pintarFazer(); return; }
      const t = e.target.closest('[data-chave]'); if (t && !e.target.closest('a')) abrirVaga(t.dataset.chave); });
    el.conteudo.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-chave]:not(button)')) { e.preventDefault(); abrirVaga(e.target.dataset.chave); } });
    document.removeEventListener('keydown', teclas); document.addEventListener('keydown', teclas);
    pintar();
  }
  function tabelaAtiva() { return secao === 'cands' ? tabVagas : secao === 'operacao' ? tabRadar : null; }
  function teclas(e) {
    if (!el.conteudo || !el.conteudo.isConnected || el.conteudo.hidden || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target, emCampo = t.closest && t.closest('input,textarea,select,[contenteditable]'), tab = tabelaAtiva();
    if (e.key === '/' && !emCampo && tab) { e.preventDefault(); (secao === 'cands' ? el.busca : el.rbusca).focus(); return; }
    if (e.key === 'Escape') {
      if (emCampo && t.value) return;
      if (aberto) { e.preventDefault(); fecharDetalhe(); if (tab) tab.box.focus({ preventScroll: true }); }
      return;
    }
    if (!tab) return;
    const daBusca = t === el.busca || t === el.rbusca;
    if (emCampo && !daBusca) return;
    if (!emCampo && t.closest && t.closest('button,a,summary') && !tab.box.contains(t)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (daBusca) tab.box.focus({ preventScroll: true }); tab.mover(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Enter' && !daBusca) { e.preventDefault(); tab.abrirCursor(); }
    else if (e.key === 'Enter' && daBusca) { e.preventDefault(); tab.box.focus({ preventScroll: true }); tab.mover(1); tab.abrirCursor(); }
  }
  function secaoAtual(s) {
    secao = ['inicio', 'fazer', 'cands', 'operacao'].includes(s) ? s : 'inicio';
    if (!el.conteudo) return;
    el.conteudo.querySelectorAll('[data-mesa]').forEach(x => { x.hidden = x.dataset.mesa !== secao; });
    document.querySelectorAll('.mesa-nav a').forEach(a => a.dataset.s === secao ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    pintar();
  }
  // Polling e respostas atrasadas chegam aqui: só o que mudou é reescrito.
  function pintar() {
    if (!el.conteudo || !el.conteudo.isConnected) return;
    recalcular(); pintarFaixa();
    if (secao === 'cands') { pintarFiltros(); tabVagas.pintar(); }
    if (secao === 'operacao') pintarRadar();
    if (secao === 'inicio') pintarInicio();
    if (secao === 'fazer') pintarFazer();
  }
  return Object.freeze({ montar, pintar, secao: secaoAtual,
    // puras (testes)
    modalidade, nivel, aderencia, enriquecer, novoFiltro, filtrar, facetas, ordenar, janela, serieDias, PERIODOS, dias, data });
});
