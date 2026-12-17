/* DASSH Talent — peças de tela do perfil profissional, usadas no Perfil e na configuração inicial:
   importar currículo/LinkedIn (com revisão "Encontramos isto, confira") e a vitrine "Ver como os outros veem" (prévia privada). */
window.TalentPerfilUI = (() => {
  'use strict';
  const D = window.TalentPerfilDados;
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const btn = (text, cls, fn) => { const b = el('button', text, cls); b.type = 'button'; if (fn) b.onclick = fn; return b; };
  const ORIGEM = { linkedin: 'do LinkedIn', curriculo: 'do currículo' };
  const selo = origem => ORIGEM[origem] ? el('small', ORIGEM[origem], 'pf-origem') : null;

  // ---------- importar ----------
  // op: { fonte: 'curriculo'|'linkedin'|null (deixa escolher), usar(achado, grupos), titulo }
  function importador(box, op) {
    op = op || {};
    let fonte = op.fonte || 'curriculo';
    const raiz = el('div', null, 'pi'), escolha = el('div', null, 'pi-fonte'), dica = el('p', '', 'faint small pi-dica');
    const status = el('p', '', 'small pi-status'); status.setAttribute('role', 'status');
    const arquivo = el('input'); arquivo.type = 'file'; arquivo.accept = '.pdf,application/pdf'; arquivo.hidden = true;
    const pegar = btn('Escolher PDF', 'btn lime grande', () => arquivo.click());
    const colar = el('details', null, 'pi-colar'), sum = el('summary', 'Prefiro colar o texto'), area = el('textarea', null, 'campo');
    area.rows = 7; area.maxLength = 60000; area.placeholder = 'Cole aqui o texto do currículo ou do seu perfil do LinkedIn.';
    const ler = btn('Ler o texto', 'btn ink', () => analisar(area.value));
    colar.append(sum, area, ler);
    const esq = el('div', null, 'pi-esq'); esq.hidden = true; esq.append(el('div', null, 'esq'), el('div', null, 'esq'), el('div', null, 'esq'));
    const pintarDica = () => { dica.textContent = fonte === 'linkedin' ? 'No LinkedIn, abra o seu perfil, toque em “Mais” e em “Salvar em PDF”. Depois escolha o arquivo aqui. O arquivo é lido neste aparelho e não é enviado.' : 'Escolha o PDF do seu currículo. Ele é lido neste aparelho e não é enviado.'; };
    if (!op.fonte) {
      escolha.setAttribute('role', 'radiogroup'); escolha.setAttribute('aria-label', 'De onde importar');
      for (const [v, t] of [['curriculo', 'Currículo'], ['linkedin', 'LinkedIn']]) {
        const b = btn(t, 'pi-op'); b.setAttribute('role', 'radio');
        const pinta = () => b.setAttribute('aria-checked', String(fonte === v));
        b.onclick = () => { fonte = v; escolha.querySelectorAll('.pi-op').forEach(x => x._pinta()); pintarDica(); }; b._pinta = pinta; pinta(); escolha.append(b);
      }
      raiz.append(escolha);
    }
    pintarDica();
    raiz.append(dica, arquivo, pegar, colar, esq, status);
    box.replaceChildren(raiz);
    async function analisar(texto) {
      const a = D.analisarCurriculo(texto, fonte);
      if (D.resumoAchado(a).vazio) { esq.hidden = true; status.className = 'small erro pi-status'; status.textContent = 'Não encontrei dados para importar. Confira o arquivo ou cole o texto.'; colar.open = true; return; }
      revisar(box, a, op);
    }
    arquivo.onchange = async () => {
      const f = arquivo.files && arquivo.files[0]; arquivo.value = ''; if (!f) return;
      if (f.size > 10 * 1024 * 1024) { status.className = 'small erro pi-status'; status.textContent = 'Escolha um PDF de até 10 MB.'; return; }
      pegar.disabled = true; esq.hidden = false; status.className = 'small faint pi-status'; status.textContent = 'Lendo o PDF…';
      try { const texto = await window.TalentPdf.textoDoPdf(new Uint8Array(await f.arrayBuffer())); if (!raiz.isConnected) return; await analisar(texto); }
      catch (e) { esq.hidden = true; status.className = 'small erro pi-status'; status.textContent = e.message || 'Não consegui ler este PDF. Cole o texto abaixo.'; colar.open = true; }
      finally { pegar.disabled = false; if (raiz.isConnected) { esq.hidden = true; if (status.textContent === 'Lendo o PDF…') status.textContent = ''; } }
    };
  }
  // Tela "Encontramos isto, confira": nada é gravado sem o usuário tocar em "Usar estes dados".
  function revisar(box, a, op) {
    const raiz = el('div', null, 'pi-rev'), grupos = {};
    raiz.append(el('h3', 'Encontramos isto, confira'), el('p', 'Desmarque o que não quiser trazer. Nada é salvo antes de você confirmar.', 'faint small'));
    const item = (chave, titulo, corpo) => {
      const lab = el('label', null, 'pi-item'), ck = el('input'); ck.type = 'checkbox'; ck.checked = true; grupos[chave] = ck;
      const txt = el('span', null, 'pi-txt'); txt.append(el('strong', titulo)); if (corpo) txt.append(corpo);
      lab.append(ck, txt); raiz.append(lab);
    };
    const lista = (linhas, max) => { const ul = el('ul', null, 'pi-lista'); for (const l of linhas.slice(0, max || 4)) ul.append(el('li', l)); if (linhas.length > (max || 4)) ul.append(el('li', '+ ' + (linhas.length - (max || 4)) + ' itens', 'faint')); return ul; };
    if (a.nome_exibicao || a.titulo) item('nome', 'Nome e título', el('span', [a.nome_exibicao, a.titulo].filter(Boolean).join(' · ')));
    if (a.cidade) item('local', 'Local', el('span', [a.cidade, a.uf].filter(Boolean).join(', ')));
    if (a.resumo) item('resumo', 'Resumo', el('span', a.resumo.length > 160 ? a.resumo.slice(0, 157) + '…' : a.resumo));
    if (a.experiencias.length) item('experiencias', 'Experiência (' + a.experiencias.length + ')', lista(a.experiencias.map(e => [e.cargo, e.empresa].filter(Boolean).join(' — ') + (D.periodoTexto(e) ? ' · ' + D.periodoTexto(e) : ''))));
    if (a.formacao.length) item('formacao', 'Formação (' + a.formacao.length + ')', lista(a.formacao.map(f => [f.curso, f.instituicao].filter(Boolean).join(' — '))));
    if (a.certificacoes.length) item('certificacoes', 'Certificações (' + a.certificacoes.length + ')', lista(a.certificacoes.map(c => c.nome)));
    if (a.idiomas.length) item('idiomas', 'Idiomas', el('span', a.idiomas.map(i => i.idioma + (i.nivel ? ' (' + i.nivel + ')' : '')).join(', ')));
    if (a.competencias.length) item('competencias', 'Competências (' + a.competencias.length + ')', el('span', a.competencias.slice(0, 12).join(', ') + (a.competencias.length > 12 ? '…' : '')));
    if (a.linkedin_url || a.github_url || a.site_url) item('links', 'Links', el('span', [a.linkedin_url, a.github_url, a.site_url].filter(Boolean).join(' · ')));
    const acoes = el('div', null, 'pi-acoes');
    acoes.append(btn(op.rotuloUsar || 'Usar estes dados', 'btn lime grande', () => {
      const u = k => !grupos[k] || grupos[k].checked;
      const usar = { nome_exibicao: u('nome'), titulo: u('nome'), cidade: u('local'), uf: u('local'), resumo: u('resumo'), experiencias: u('experiencias'), cargo_atual: u('experiencias'), empresa_atual: u('experiencias'), formacao: u('formacao'), certificacoes: u('certificacoes'), idiomas: u('idiomas'), competencias: u('competencias'), linkedin_url: u('links'), github_url: u('links'), site_url: u('links') };
      op.usar && op.usar(a, usar);
    }), btn('Ler outro arquivo', 'btn fantasma', () => importador(box, op)));
    raiz.append(acoes); box.replaceChildren(raiz);
    raiz.querySelector('h3').tabIndex = -1; raiz.querySelector('h3').focus({ preventScroll: true });
  }

  // ---------- vitrine (prévia privada, no estilo de uma página de perfil) ----------
  const SELO = { valida: 'Válida', vencida: 'Vencida', sem_validade: 'Sem validade' };
  function vitrine(p, hoje) {
    p = Object.assign(D.PERFIL_VAZIO(), p || {});
    const art = el('article', null, 'vt');
    art.append(el('p', 'Prévia só para você. É assim que o seu perfil se apresenta.', 'vt-aviso'));
    const topo = el('div', null, 'vt-topo'), capa = el('div', null, 'vt-capa'), foto = el('div', null, 'vt-foto');
    // Foto externa é bloqueada pela política de segurança do app (img-src 'self'): por ora, iniciais.
    foto.textContent = D.iniciais(p.nome_exibicao) || '?';
    const cab = el('div', null, 'vt-cab');
    cab.append(el('h2', p.nome_exibicao || 'Seu nome'));
    if (p.titulo) cab.append(el('p', p.titulo, 'vt-titulo'));
    const sub = [[p.cidade, p.uf].filter(Boolean).join(', '), p.cargo_atual && p.empresa_atual ? p.cargo_atual + ' na ' + p.empresa_atual : ''].filter(Boolean);
    if (sub.length) cab.append(el('p', sub.join(' · '), 'vt-sub'));
    const links = el('div', null, 'vt-links');
    for (const [k, t] of [['linkedin_url', 'LinkedIn'], ['github_url', 'GitHub'], ['site_url', 'Site']]) if (/^https:\/\//.test(p[k] || '')) { const a = el('a', t, 'chip'); a.href = p[k]; a.target = '_blank'; a.rel = 'noopener noreferrer'; links.append(a); }
    if (links.childNodes.length) cab.append(links);
    topo.append(capa, foto, cab); art.append(topo);
    const secao = (titulo, corpo) => { const s = el('section', null, 'vt-sec'); s.append(el('h3', titulo), corpo); art.append(s); };
    if (p.resumo) secao('Sobre', el('p', p.resumo, 'vt-resumo'));
    if (p.experiencias.length) {
      const ol = el('ol', null, 'vt-linha');
      for (const e of p.experiencias) {
        const li = el('li'); li.append(el('strong', e.cargo || 'Cargo'), el('span', e.empresa || '', 'vt-emp'));
        const per = [D.periodoTexto(e), D.duracao(e, hoje)].filter(Boolean).join(' · '); if (per) li.append(el('small', per));
        if (e.local) li.append(el('small', e.local));
        if (e.descricao) li.append(el('p', e.descricao, 'vt-desc'));
        if ((e.tecnologias || []).length) { const t = el('div', null, 'vt-chips'); for (const x of e.tecnologias) t.append(el('span', x, 'chip')); li.append(t); }
        ol.append(li);
      }
      secao('Experiência', ol);
    }
    if (p.formacao.length) { const ul = el('ul', null, 'vt-lista'); for (const f of p.formacao) { const li = el('li'); li.append(el('strong', f.instituicao || f.curso)); if (f.instituicao && f.curso) li.append(el('span', f.curso)); if (f.inicio || f.fim) li.append(el('small', [f.inicio, f.fim].filter(Boolean).join(' – '))); ul.append(li); } secao('Formação', ul); }
    if (p.certificacoes.length) {
      const ul = el('ul', null, 'vt-lista');
      for (const c of p.certificacoes) {
        const st = D.situacaoCert(c, hoje), li = el('li'), linha = el('div', null, 'vt-cert');
        linha.append(el('strong', c.nome), el('span', st === 'valida' && c.valida_ate ? 'Válida até ' + D.dataCurta(c.valida_ate) : st === 'vencida' ? 'Vencida em ' + D.dataCurta(c.valida_ate) : SELO[st], 'vt-selo ' + st));
        li.append(linha); const det = [c.emissor, c.obtida_em ? 'emitida em ' + D.dataCurta(c.obtida_em) : '', c.codigo ? 'código ' + c.codigo : ''].filter(Boolean).join(' · '); if (det) li.append(el('small', det));
        ul.append(li);
      }
      secao('Licenças e certificados', ul);
    }
    if (p.competencias.length) { const d = el('div', null, 'vt-chips'); for (const c of p.competencias) d.append(el('span', c, 'chip')); secao('Competências', d); }
    if (p.idiomas.length) { const ul = el('ul', null, 'vt-lista'); for (const i of p.idiomas) { const li = el('li'); li.append(el('strong', i.idioma)); if (i.nivel) li.append(el('span', i.nivel)); ul.append(li); } secao('Idiomas', ul); }
    if (art.querySelectorAll('.vt-sec').length === 0) art.append(el('p', 'Seu perfil ainda está vazio. Importe o currículo ou o LinkedIn para preencher em segundos.', 'faint vt-vazio'));
    return art;
  }
  return { el, btn, selo, importador, revisar, vitrine };
})();
