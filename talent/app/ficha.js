/* DASSH Talent — ficha completa da vaga (cartão que abre ao tocar numa vaga).
   Fonte: talent_vagas.ficha (o banco junta o diário e o radar). As linhas do diário da vaga, lidas sob demanda,
   só completam o que faltar (pendências, recibo, dados antigos). Campo ausente fica "Não informado"; nada é inventado.
   Tudo que vem do banco entra por esc() e links só https. Funções puras exportadas para teste em Node. */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentFicha = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const CHAVES = ['local', 'modalidade', 'regime', 'nivel', 'salario_anunciado', 'pretensao_enviada', 'funcoes', 'requisitos',
    'beneficios', 'jornada', 'etapa', 'proximo_passo', 'recibo_url', 'descricao_url', 'publicada_em', 'observacao'];
  // Contrato 2.3: nomes antigos aceitos na leitura, em ordem de preferência.
  const SINONIMOS = {
    local: ['local', 'local_modelo'], modalidade: ['modalidade', 'modelo', 'modalidade_fonte'],
    regime: ['regime'], nivel: ['nivel'],
    salario_anunciado: ['salario_anunciado', 'salario_oferecido', 'remuneracao_oficial', 'remuneracao_anunciada', 'faixa_salarial'],
    pretensao_enviada: ['pretensao_enviada', 'pretensao', 'pretensao_brl_mes', 'pretensao_brl_hora'],
    funcoes: ['funcoes', 'atividades'], requisitos: ['requisitos'], beneficios: ['beneficios'], jornada: ['jornada', 'horario'],
    etapa: ['etapa', 'etapa_atual'], proximo_passo: ['proximo_passo', 'proxima_acao'],
    recibo_url: ['recibo_url'], descricao_url: ['descricao_url', 'link_anuncio', 'link'],
    publicada_em: ['publicada_em', 'publicado_fonte'], observacao: ['observacao']
  };
  const LIMITE = { funcoes: 400, requisitos: 400, beneficios: 300 };
  const VAZIOS = new Set(['', '-', '—', 'null', 'undefined', 'n/a', 'na']);
  const https = u => (typeof u === 'string' && /^https:\/\/[^\s]+$/i.test(u.trim()) ? u.trim() : '');
  const brl = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

  // Valor gravado no padrão americano ("R$ 12,500,00" ou "R$ 12,500.00") volta para o brasileiro: "R$ 12.500,00".
  const moeda = t => t.replace(/R\$\s?(\d{1,3}(?:,\d{3})+)(?:[.,](\d{2}))?(?!\d)/g, (_, int, cent) => 'R$ ' + int.replace(/,/g, '.') + (cent ? ',' + cent : ''));
  function texto(v, chave, orig) {
    if (v == null) return '';
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return '';
      const cent = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      if (chave === 'pretensao_enviada') return orig === 'pretensao_brl_hora' ? cent(v) + ' / hora' : brl(v) + ' por mês';
      return chave === 'salario_anunciado' ? cent(v) : String(v);
    }
    if (Array.isArray(v)) return v.map(x => texto(x, chave)).filter(Boolean).join('; ');
    if (typeof v === 'object') return '';
    const t = moeda(String(v).replace(/\s+/g, ' ').trim());
    return VAZIOS.has(t.toLowerCase()) ? '' : t;
  }
  const corta = (t, n) => (n && t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
  function deDados(d, chave) {
    if (!d || typeof d !== 'object') return '';
    for (const k of SINONIMOS[chave]) { const t = texto(d[k], chave, k); if (t) return t; }
    return '';
  }
  function pendenciasDe(d) {
    if (!d || typeof d !== 'object') return [];
    const out = [];
    const p = texto(d.pendencia); if (p) out.push(p);
    if (Array.isArray(d.pendencias_candidato)) for (const x of d.pendencias_candidato) {
      if (typeof x === 'string') { const t = texto(x); if (t) out.push(t); }
      else if (x && typeof x === 'object' && x.status !== 'respondida' && x.status !== 'cancelada') { const t = texto(x.texto || x.pergunta || x.descricao); if (t) out.push(t); }
    }
    return out;
  }

  // Monta a ficha: ficha do banco primeiro; o diário (mais recente primeiro) completa o que faltar.
  function montar(vaga, linhas) {
    const v = vaga || {}, base = v.ficha && typeof v.ficha === 'object' ? v.ficha : {};
    const rows = (Array.isArray(linhas) ? linhas : []).slice().sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
    const campos = {};
    for (const k of CHAVES) {
      let t = deDados(base, k);
      for (const r of rows) { if (t) break; t = deDados(r.dados, k); }
      campos[k] = corta(t, LIMITE[k]);
    }
    // Quem inscreveu: só o nome já conferido pelo banco; o rótulo cru do diário não serve de prova.
    campos.agente = corta(texto(base.agente), 40);
    // Pretensão numérica antiga ganha o regime, como no contrato ("R$ 9.000 CLT").
    if (campos.pretensao_enviada && campos.regime && /por mês$/.test(campos.pretensao_enviada) && !campos.pretensao_enviada.includes(campos.regime))
      campos.pretensao_enviada += ' · ' + campos.regime;
    // Sempre dizemos o que sabemos sobre salário e pretensão; nunca inventamos.
    if (/^n[aã]o solicitada$/i.test(campos.pretensao_enviada)) campos.pretensao_enviada = 'Não foi pedida no formulário';
    if (/^n[aã]o divulgad[oa]$/i.test(campos.salario_anunciado)) campos.salario_anunciado = 'Não divulgado no anúncio';
    const data = /^(\d{4})-(\d{2})-(\d{2})/.exec(campos.publicada_em);
    if (data) campos.publicada_em = data[3] + '/' + data[2] + '/' + data[1];
    campos.descricao_url = https(campos.descricao_url) || https(v.link);
    if (!https(campos.recibo_url)) {
      const enviada = rows.find(r => /^(envio_confirmado|enviada_confirmada|enviada_e_encerrada)$/.test(r.status || ''));
      campos.recibo_url = enviada ? https(enviada.dados?.acompanhamento_atual?.evidencia_url) || https(enviada.evidencia_url) : '';
    } else campos.recibo_url = https(campos.recibo_url);
    if (campos.recibo_url && campos.recibo_url === campos.descricao_url) campos.descricao_url = https(v.link) !== campos.recibo_url ? https(v.link) : '';
    const pend = [...new Set(rows.flatMap(r => pendenciasDe(r.dados)))].slice(0, 5);
    const ids = [v.id_vaga && ['Vaga', String(v.id_vaga)], v.id_candidatura && ['Inscrição', String(v.id_candidatura)], v.chave && ['Chave', String(v.chave)]]
      .filter(Boolean).concat((Array.isArray(v.origens) ? v.origens : []).slice(0, 6).map(o => ['Origem', String(o)]));
    return { campos, pendencias: pend, ids, linhas: rows.length };
  }

  // Compara salário anunciado e pretensão quando os dois têm valores mensais em reais.
  function valores(t) {
    const s = String(t || '').toLowerCase();
    if (!s || /n[aã]o divulgad|a combinar|hora|\/h\b|por hora|anual|ano\b/.test(s)) return [];
    const out = [];
    for (const m of s.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?\s*(mil|k)?/g)) {
      let n = Number(m[1].replace(/\./g, '')); if (m[2]) n *= 1000;
      if (n >= 300 && n <= 200000) out.push(n);
    }
    return out;
  }
  function compararSalario(anunciado, pretensao) {
    const a = valores(anunciado), p = valores(pretensao);
    if (!a.length || !p.length) return null;
    const min = Math.min(...a), max = Math.max(...a), v = p[0];
    if (v < min) return { situacao: 'abaixo', texto: 'Pretensão abaixo do anunciado' };
    if (v > max) return { situacao: 'acima', texto: 'Pretensão acima do anunciado' };
    return { situacao: 'dentro', texto: min === max ? 'Pretensão igual ao anunciado' : 'Pretensão dentro da faixa anunciada' };
  }
  const curta = m => { const s = String(m || '').toLowerCase(); return /h[ií]brid/.test(s) ? 'Híbrido' : /remot|home office/.test(s) ? 'Remoto' : /presencial/.test(s) ? 'Presencial' : ''; };

  // ---------- interface ----------
  const ND = { salario_anunciado: 'Não registrado', pretensao_enviada: 'Não registrada', beneficios: 'Não divulgados', funcoes: 'Não informadas', requisitos: 'Não informados' };
  const nd = k => ND[k] || 'Não informado';
  function corpo(f, esc) {
    // "R$" fica colado ao número (sem quebra de linha entre os dois).
    const c = f.campos, val = k => (c[k] ? '<span>' + esc(c[k]).replace(/R\$ /g, 'R$\u00a0') + '</span>' : '<span class="nd">' + nd(k) + '</span>');
    const chips = [curta(c.modalidade) || c.modalidade, c.regime, c.nivel].filter(Boolean).map(t => '<span class="tag">' + esc(corta(t, 40)) + '</span>').join('');
    const cmp = compararSalario(c.salario_anunciado, c.pretensao_enviada);
    const linha = (rot, k) => '<div><dt>' + rot + '</dt><dd>' + val(k) + '</dd></div>';
    const bloco = (tit, k) => '<section class="ficha-sec"><h3>' + tit + '</h3><p>' + val(k) + '</p></section>';
    return (chips ? '<div class="ficha-chips">' + chips + '</div>' : '') +
      '<section class="ficha-salario" aria-label="Remuneração"><div><small>Salário anunciado</small>' + val('salario_anunciado') + '</div>' +
      '<div class="nossa"><small>Pretensão que enviamos</small>' + val('pretensao_enviada') + '</div>' +
      (cmp ? '<p class="cmp ' + cmp.situacao + '">' + esc(cmp.texto) + '</p>' : '') + '</section>' +
      '<section class="ficha-sec"><h3>Onde e como</h3><dl class="ficha-dl">' + linha('Local', 'local') + linha('Modalidade', 'modalidade') +
      linha('Regime', 'regime') + linha('Jornada', 'jornada') + linha('Nível', 'nivel') + linha('Publicada em', 'publicada_em') + '</dl></section>' +
      bloco('Funções', 'funcoes') + bloco('Requisitos', 'requisitos') + bloco('Benefícios', 'beneficios') +
      '<section class="ficha-sec"><h3>Andamento</h3><dl class="ficha-dl">' + linha('Etapa atual', 'etapa') + linha('Próximo passo', 'proximo_passo') + (c.agente ? linha('Quem inscreveu', 'agente') : '') + '</dl>' +
      (f.pendencias.length ? '<h4>Pendências</h4><ul class="ficha-pend">' + f.pendencias.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '') +
      (c.observacao ? '<h4>Observação</h4><p>' + esc(c.observacao) + '</p>' : '') + '</section>' +
      '<section class="ficha-sec"><h3>Comprovante e identificadores</h3><p>' +
      (c.recibo_url ? '<span class="tag avancou">Comprovante registrado</span>' : '<span class="nd">Sem comprovante registrado</span>') + '</p>' +
      (f.ids.length ? '<dl class="ficha-ids">' + f.ids.map(([k, v]) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl>' : '') + '</section>';
  }
  const ESQUELETO = '<div class="ficha-esq" aria-hidden="true"><div class="esq" style="height:26px;width:60%"></div><div class="esq" style="height:84px"></div>' +
    '<div class="esq" style="height:18px;width:40%"></div><div class="esq" style="height:120px"></div><div class="esq" style="height:18px;width:30%"></div><div class="esq" style="height:64px"></div></div>';

  let aberta = null;
  // Cabeçalho, corpo (esqueleto) e ações: o mesmo miolo na folha do celular, no diálogo e no painel da mesa.
  function miolo(opts, fecharRotulo) {
    const { vaga, esc } = opts;
    const empresa = vaga.empresa || 'Empresa não informada';
    return '<header class="ficha-topo"><span class="company-mark" aria-hidden="true">' + esc(Array.from(empresa.trim())[0]?.toUpperCase() || '•') + '</span>' +
      '<div class="ficha-tit"><b>' + esc(empresa) + '</b><h2 id="ficha-tit">' + esc(vaga.vaga || 'Vaga não informada') + '</h2>' +
      '<p class="faint small">' + esc([vaga.portal, opts.inscricao].filter(Boolean).join(' · ')) + '</p>' +
      '<span class="tag ' + esc(opts.tagClasse || '') + '">' + esc(vaga.rotulo || '') + '</span></div>' +
      '<button type="button" class="ficha-fechar" aria-label="' + fecharRotulo + '">✕</button></header>' +
      '<div class="ficha-corpo" aria-busy="true">' + ESQUELETO + '</div>' +
      '<footer class="ficha-acoes"><a class="btn ink" data-a="anuncio" target="_blank" rel="noopener noreferrer" hidden>Abrir anúncio</a>' +
      '<a class="btn" data-a="recibo" target="_blank" rel="noopener noreferrer" hidden>Ver comprovante</a>' +
      '<button type="button" class="btn" data-a="print" hidden>Ver print da confirmação do portal</button>' +
      '<button type="button" class="btn" data-a="evidencia" disabled>Gerar evidência</button></footer>';
  }
  // Carrega a ficha e preenche o corpo; `vivo()` diz se a resposta ainda serve (descarta respostas atrasadas).
  function carregarEm(root, opts, vivo, tentar) {
    const q = s => root.querySelector(s), corpoEl = q('.ficha-corpo');
    let ficha = null;
    q('[data-a="evidencia"]').onclick = () => { if (ficha) opts.evidencia(ficha); };
    if (opts.sincronizar) opts.sincronizar();
    Promise.resolve().then(opts.carregar).then(f => {
      if (!vivo()) return;
      ficha = f;
      corpoEl.innerHTML = corpo(f, opts.esc); corpoEl.removeAttribute('aria-busy');
      const an = q('[data-a="anuncio"]'), re = q('[data-a="recibo"]');
      if (f.campos.descricao_url) { an.href = f.campos.descricao_url; an.hidden = false; }
      if (f.campos.recibo_url) { re.href = f.campos.recibo_url; re.hidden = false; if (an.hidden) re.classList.add('ink'); }
      q('[data-a="evidencia"]').disabled = false;
      const pr = q('[data-a="print"]');
      if (pr && opts.print && f.extras && f.extras.captura) { pr.hidden = false; pr.onclick = () => opts.print(f.extras.captura, pr); }
    }).catch(() => {
      if (!vivo()) return;
      corpoEl.removeAttribute('aria-busy');
      corpoEl.innerHTML = '<div class="ficha-erro"><p>Não foi possível carregar a ficha agora.</p><button type="button" class="btn">Tentar de novo</button></div>';
      corpoEl.querySelector('button').onclick = tentar;
    });
  }
  // opts: { vaga (vagaDaFonte + ficha), tagClasse, inscricao (texto), esc, carregar(): Promise<ficha>, evidencia(ficha), sincronizar() }
  function abrir(opts) {
    if (aberta) aberta.close();
    const d = document.createElement('dialog');
    d.className = 'ficha';
    d.setAttribute('aria-labelledby', 'ficha-tit');
    d.innerHTML = '<div class="ficha-pega" aria-hidden="true"></div>' + miolo(opts, 'Fechar');
    document.body.append(d);
    const q = s => d.querySelector(s), corpoEl = q('.ficha-corpo');
    let fechando = false;
    const fechar = () => {
      if (fechando) return; fechando = true;
      const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduz) { d.close(); return; }
      d.classList.add('saindo');
      setTimeout(() => { if (d.open) d.close(); }, 240);
    };
    d.addEventListener('close', () => { d.remove(); if (aberta?.el === d) aberta = null; }, { once: true });
    d.addEventListener('cancel', e => { e.preventDefault(); fechar(); });
    d.addEventListener('click', e => { if (e.target === d) fechar(); });
    q('.ficha-fechar').onclick = fechar;
    arrastarParaFechar(d, corpoEl, fechar);
    aberta = { el: d, close: () => d.open && d.close() };
    d.showModal();
    q('.ficha-fechar').focus({ preventScroll: true });
    carregarEm(d, opts, () => d.isConnected, () => { d.close(); abrir(opts); });
    return d;
  }
  // Mesa de trabalho (computador): a mesma ficha num painel fixo ao lado da tabela, sem modal.
  // opts.fechar(): o painel volta ao estado vazio. Cada abertura invalida a anterior.
  let geracaoPainel = 0;
  function painel(host, opts) {
    const g = ++geracaoPainel;
    const el = document.createElement('div');
    el.className = 'ficha ficha-painel';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-labelledby', 'ficha-tit');
    el.innerHTML = miolo(opts, 'Fechar a ficha');
    host.replaceChildren(el);
    el.querySelector('.ficha-fechar').onclick = () => { if (opts.fechar) opts.fechar(); };
    carregarEm(el, opts, () => g === geracaoPainel && el.isConnected, () => painel(host, opts));
    return el;
  }
  // No celular a folha desce com o dedo: pelo topo, ou pelo corpo quando ele já está no início.
  function arrastarParaFechar(d, corpoEl, fechar) {
    let y0 = 0, t0 = 0, dy = 0, ativo = false, possivel = false;
    const celular = () => matchMedia('(max-width: 760px)').matches;
    d.addEventListener('touchstart', e => {
      possivel = celular() && e.touches.length === 1 && !e.target.closest('a,button,input,textarea,select') &&
        (!corpoEl.contains(e.target) || corpoEl.scrollTop <= 0);
      ativo = false; dy = 0; y0 = e.touches[0].clientY; t0 = performance.now();
    }, { passive: true });
    d.addEventListener('touchmove', e => {
      if (!possivel) return;
      const atual = e.touches[0].clientY - y0;
      if (!ativo) { if (atual < 6) { if (atual < -4) possivel = false; return; } ativo = true; d.classList.add('arrastando'); }
      dy = Math.max(0, atual);
      if (e.cancelable) e.preventDefault();
      d.style.transform = 'translate3d(0,' + dy + 'px,0)';
    }, { passive: false });
    const solta = () => {
      if (!ativo) return; ativo = false; d.classList.remove('arrastando');
      const vel = dy / Math.max(1, performance.now() - t0);
      if (dy > 120 || vel > 0.6) { d.style.transform = ''; d.classList.add('saindo'); setTimeout(() => { if (d.open) d.close(); }, 240); }
      else d.style.transform = '';
    };
    d.addEventListener('touchend', solta, { passive: true });
    d.addEventListener('touchcancel', solta, { passive: true });
  }
  return Object.freeze({ CHAVES, SINONIMOS, montar, compararSalario, corpo, abrir, painel, modalidadeCurta: curta });
});
