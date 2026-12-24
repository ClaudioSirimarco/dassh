/* DASSH Talent — peças de tela do perfil profissional, usadas no Perfil e na configuração inicial:
   importar currículo/LinkedIn (com revisão "Encontramos isto, confira") e a vitrine (o perfil em modo de leitura, com a prévia do recrutador). */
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
    const pintarDica = () => { dica.textContent = fonte === 'linkedin' ? 'No LinkedIn, abra o seu perfil, toque em “Mais” e em “Salvar em PDF”. Depois escolha o arquivo aqui. O arquivo é lido neste aparelho e não é enviado.' : 'Escolha o PDF do seu currículo. Ao confirmar, ele fica guardado só na sua conta, para o robô anexar nas inscrições.'; };
    if (!op.fonte) {
      escolha.setAttribute('role', 'radiogroup'); escolha.setAttribute('aria-label', 'De onde importar');
      for (const [v, t] of [['curriculo', 'Currículo'], ['linkedin', 'LinkedIn']]) {
        const b = btn(t, 'pi-op'); b.setAttribute('role', 'radio');
        const pinta = () => b.setAttribute('aria-checked', String(fonte === v));
        b.onclick = () => { fonte = v; escolha.querySelectorAll('.pi-op').forEach(x => x._pinta()); pintarDica(); }; b._pinta = pinta; pinta(); escolha.append(b);
      }
      raiz.append(escolha);
    }
    pintarDica(); if (op.aoRevisar) dica.textContent = fonte === 'linkedin' ? 'No LinkedIn, abra o seu perfil, toque em “Mais” e em “Salvar em PDF”.' : ''; dica.hidden = !dica.textContent;
    raiz.append(dica, arquivo, pegar, colar, esq, status);
    box.replaceChildren(raiz);
    async function analisar(texto, pdf) {
      const a = D.analisarCurriculo(texto, fonte);
      if (D.resumoAchado(a).vazio) { esq.hidden = true; status.className = 'small erro pi-status'; status.textContent = 'Não encontrei dados para importar. Confira o arquivo ou cole o texto.'; colar.open = true; return; }
      revisar(box, a, op, fonte === 'curriculo' ? pdf : null); // o PDF do LinkedIn não é currículo: não se guarda
    }
    arquivo.onchange = async () => {
      const f = arquivo.files && arquivo.files[0]; arquivo.value = ''; if (!f) return;
      if (f.size > 10 * 1024 * 1024) { status.className = 'small erro pi-status'; status.textContent = 'Escolha um PDF de até 10 MB.'; return; }
      pegar.disabled = true; esq.hidden = false; status.className = 'small faint pi-status'; status.textContent = 'Lendo o PDF…';
      try { const texto = await window.TalentPdf.textoDoPdf(new Uint8Array(await f.arrayBuffer())); if (!raiz.isConnected) return; await analisar(texto, f); }
      catch (e) { esq.hidden = true; status.className = 'small erro pi-status'; status.textContent = e.message || 'Não consegui ler este PDF. Cole o texto abaixo.'; colar.open = true; }
      finally { pegar.disabled = false; if (raiz.isConnected) { esq.hidden = true; if (status.textContent === 'Lendo o PDF…') status.textContent = ''; } }
    };
  }
  // Tela "Encontramos isto, confira": nada é gravado sem o usuário tocar em "Usar estes dados".
  function revisar(box, a, op, pdf) {
    const raiz = el('div', null, 'pi-rev'), grupos = {};
    if (!op.aoRevisar) raiz.append(el('h3', 'Encontramos isto, confira'), el('p', 'Desmarque o que não quiser trazer. Nada é salvo antes de você confirmar.', 'faint small'));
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
    const usarTudo = () => {
      const u = k => !grupos[k] || grupos[k].checked;
      const usar = { nome_exibicao: u('nome'), titulo: u('nome'), cidade: u('local'), uf: u('local'), resumo: u('resumo'), experiencias: u('experiencias'), cargo_atual: u('experiencias'), empresa_atual: u('experiencias'), formacao: u('formacao'), certificacoes: u('certificacoes'), idiomas: u('idiomas'), competencias: u('competencias'), linkedin_url: u('links'), github_url: u('links'), site_url: u('links') };
      if (pdf && op.guardar) op.guardar(pdf);
      op.usar && op.usar(a, usar);
    };
    // No onboarding o botão principal é o do rodapé, sempre à vista; aqui dentro fica só a troca de arquivo.
    if (!op.aoRevisar) acoes.append(btn(op.rotuloUsar || 'Usar estes dados', 'btn lime grande', usarTudo));
    acoes.append(btn('Ler outro arquivo', 'btn fantasma', () => { importador(box, op); op.aoEscolher && op.aoEscolher(); }));
    raiz.append(acoes); box.replaceChildren(raiz);
    if (op.aoRevisar) { op.aoRevisar(usarTudo); return; }
    raiz.querySelector('h3').tabIndex = -1; raiz.querySelector('h3').focus({ preventScroll: true });
  }

  // ---------- ferramentas e experiências: fichas com nível ----------
  // op: { itens (vivo: {chave: nivel}), fichas [{chave, rotulo, cv}], aoMudar(chave, nivel|null) }. Nada vem marcado.
  function ferramentas(box, op) {
    const raiz = el('div', null, 'fe'), fichas = el('div', null, 'fe-fichas'), painel = el('div', null, 'fe-painel');
    const NIV = D.NIVEIS_FERRAMENTA, curto = { nunca: 'nunca', estudei: 'estudei', pratica: 'na prática', dominio: 'domino' };
    const itens = op.itens, lista = op.fichas.slice(); let aberta = null, todas = lista.length <= 14;
    painel.setAttribute('role', 'group'); painel.setAttribute('aria-live', 'polite');
    function pintarPainel() {
      painel.replaceChildren(); const f = lista.find(x => x.chave === aberta);
      painel.hidden = !f; if (!f) return;
      painel.append(el('strong', f.rotulo)); const g = el('div', null, 'fe-niveis');
      for (const [v, t] of NIV) { const b = btn(t, 'fe-nivel', () => { const tira = itens[f.chave] === v; if (tira) delete itens[f.chave]; else itens[f.chave] = v; op.aoMudar && op.aoMudar(f.chave, tira ? null : v); pintar(); const alvo = [...painel.querySelectorAll('.fe-nivel')][NIV.findIndex(x => x[0] === v)]; alvo && alvo.focus({ preventScroll: true }); }); b.setAttribute('aria-pressed', String(itens[f.chave] === v)); g.append(b); }
      painel.append(g);
    }
    function pintarFichas() {
      fichas.replaceChildren();
      for (const f of todas ? lista : lista.slice(0, 12)) {
        const n = itens[f.chave], b = btn(null, 'chip fe-ficha', () => { aberta = aberta === f.chave ? null : f.chave; pintar(); const eu = [...fichas.children].find(x => x.dataset.k === f.chave); eu && eu.focus({ preventScroll: true }); });
        b.dataset.k = f.chave; b.setAttribute('aria-pressed', String(!!n)); if (aberta === f.chave) b.classList.add('aberta');
        b.append(el('span', f.rotulo)); if (n) b.append(el('small', curto[n])); fichas.append(b);
      }
      if (!todas) fichas.append(btn('Ver mais', 'chip fe-mais', () => { todas = true; pintarFichas(); }));
    }
    const pintar = () => { pintarFichas(); pintarPainel(); };
    const linha = el('div', null, 'fe-nova'), campo = el('input', null, 'campo'), mais = btn('Incluir', 'btn');
    campo.type = 'text'; campo.maxLength = 60; campo.placeholder = 'Outra experiência'; campo.setAttribute('aria-label', 'Incluir outra ferramenta ou experiência'); campo.enterKeyHint = 'done';
    const incluir = () => { const t = campo.value.replace(/\s+/g, ' ').trim(), k = D.chaveFerramenta(t); if (!k) return; if (!lista.some(x => x.chave === k)) lista.unshift({ chave: k, rotulo: D.rotuloFerramenta(k, t), cv: false }); campo.value = ''; aberta = k; pintar(); };
    mais.onclick = incluir; campo.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); incluir(); } });
    linha.append(campo, mais); raiz.append(fichas, linha, painel); box.append(raiz); pintar();
  }
  const RESP = '/rest/v1/talent_respostas_candidato', PID = 'experiencia_ferramentas';
  async function lerFerramentas(req) {
    const a = await req('GET', RESP + '?select=resposta&pergunta_id=eq.' + PID + '&source_key=is.null&order=criado_em.desc,resposta_id.desc&limit=1');
    if (!Array.isArray(a)) throw Error('respostas'); return a[0] ? a[0].resposta || {} : {};
  }
  // A tabela só recebe linhas novas (vale a última): lê a atual, aplica só o que mudou aqui e grava uma resposta global.
  async function salvarFerramentas(req, mudancas) {
    const atual = await lerFerramentas(req), itens = D.itensValidos(atual.itens);
    for (const [k, v] of Object.entries(mudancas)) { if (v == null) delete itens[k]; else itens[k] = v; }
    await req('POST', RESP, { pergunta_id: PID, source_key: null, resposta: Object.assign({}, atual, { itens: D.itensValidos(itens) }) }, { Prefer: 'return=minimal' });
    return itens;
  }

  // ---------- vitrine: o perfil em modo de leitura, que serve de currículo ----------
  // op: { ler():{perfil, modalidades, ferramentas:{chave:nivel}, privado:[[rótulo, valor]]}, editar(chave, novo)|null, semLista (só a apresentação edita), importar, baixar, compartilhar }
  // Cada seção é um nó próprio: atualizar() troca só a que mudou.
  const TRACO = { lapis: 'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4', baixar: 'M12 4v11 M7 10l5 5 5-5 M4 20h16', enviar: 'M12 15V4 M7 9l5-5 5 5 M4 14v6h16v-6', olho: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0', cadeado: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3', mais: 'M12 5v14 M5 12h14' };
  function icone(k) { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), d = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); d.setAttribute('d', TRACO[k]); s.append(d); return s; }
  const SECOES_VT = [['sobre', 'Sobre', 'resumo'], ['experiencias', 'Experiência', 'experiência'], ['formacao', 'Formação', 'formação'], ['certificacoes', 'Licenças e certificados', 'certificado'], ['competencias', 'Competências e ferramentas', 'competências'], ['idiomas', 'Idiomas', 'idioma']];
  const juntar = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0] || '';
  function vitrine(op) {
    const art = el('article', null, 'vt'), nos = {}, colA = el('div', null, 'vt-col'), colB = el('div', null, 'vt-col'), corpo = el('div', null, 'vt-corpo');
    art.setAttribute('aria-label', 'Perfil'); let recrutador = false, hoje;
    // Alternador: só muda o que aparece aqui. Não publica nada.
    const barra = el('div', null, 'vt-barra'), chave = btn(null, 'vt-chave', () => { recrutador = !recrutador; pintaChave(); atualizar(); }), nota = el('p', '', 'vt-nota');
    chave.setAttribute('role', 'switch'); chave.append(icone('olho'), el('span', 'Como o recrutador veria'), el('i')); nota.setAttribute('role', 'status');
    const pintaChave = () => { chave.setAttribute('aria-checked', String(recrutador)); art.classList.toggle('recrutador', recrutador); nota.textContent = recrutador ? 'Prévia só sua. Telefone, e-mail, pretensão e dados privados não aparecem.' : ''; };
    pintaChave(); barra.append(chave, nota);
    corpo.append(colA, colB); art.append(barra);
    // Texto longo: mostra o começo e abre no toque.
    function longo(texto, cls) {
      const p = el('p', texto, cls), grande = texto.length > 260 || texto.split('\n').length > 5; if (!grande) return [p];
      p.classList.add('vt-curto'); const b = btn('Ver mais', 'vt-mais', () => { const abre = p.classList.contains('vt-curto'); p.classList.toggle('vt-curto', !abre); b.textContent = abre ? 'Ver menos' : 'Ver mais'; b.setAttribute('aria-expanded', String(abre)); }); b.setAttribute('aria-expanded', 'false'); return [p, b];
    }
    // Mostra os primeiros e guarda o resto atrás de um toque: nada de rolagem sem fim.
    function recolher(pai, max, texto) {
      const extra = [...pai.children].slice(max); if (extra.length < 2) return [pai]; extra.forEach(x => { x.hidden = true; });
      const total = texto + ' (' + pai.children.length + ')', b = btn(total, 'vt-mais', () => { const abre = extra[0].hidden; extra.forEach(x => { x.hidden = !abre; }); b.textContent = abre ? 'Ver menos' : total; b.setAttribute('aria-expanded', String(abre)); }); b.setAttribute('aria-expanded', 'false'); return [pai, b];
    }
    const chips = l => { const u = el('ul', null, 'vt-chips'); for (const x of l) { const li = el('li', null, 'chip'); li.append(typeof x === 'string' ? el('span', x) : x); u.append(li); } return u; };
    const lapis = (k, rotulo) => { const b = btn(null, 'vt-lapis', () => op.editar(k, false)); b.append(icone('lapis')); b.setAttribute('aria-label', 'Editar ' + rotulo); b.dataset.editar = k; return b; };

    function topo(v) {
      const p = v.perfil, s = el('section', null, 'vt-topo'), capa = el('div', null, 'vt-capa'), marca = el('img'), foto = el('div', null, 'vt-foto'), cab = el('div', null, 'vt-cab');
      marca.src = '../marca/simbolo.svg'; marca.alt = ''; marca.width = marca.height = 40; capa.append(marca);
      // Foto externa é bloqueada pela política de segurança do app (img-src 'self'): por ora, iniciais.
      foto.textContent = D.iniciais(p.nome_exibicao) || '?'; foto.setAttribute('aria-hidden', 'true');
      cab.append(el('h2', p.nome_exibicao || (recrutador ? 'Nome não informado' : 'Seu nome')));
      if (p.titulo) cab.append(el('p', p.titulo, 'vt-titulo'));
      const cargo = [p.cargo_atual, p.empresa_atual].filter(Boolean).join(' · '); if (cargo) cab.append(el('p', cargo, 'vt-cargo'));
      const mods = D.MODALIDADES.filter(m => (v.modalidades || []).includes(m)), sub = [[p.cidade, p.uf].filter(Boolean).join(', '), mods.length ? juntar(mods.map((m, i) => i ? m.toLowerCase() : m)) : ''].filter(Boolean);
      if (sub.length) cab.append(el('p', sub.join(' · '), 'vt-sub'));
      const links = el('div', null, 'vt-links');
      for (const [k, t] of [['linkedin_url', 'LinkedIn'], ['github_url', 'GitHub'], ['site_url', 'Site']]) if (/^https:\/\//.test(p[k] || '')) { const a = el('a', t, 'chip'); a.href = p[k]; a.target = '_blank'; a.rel = 'noopener noreferrer'; links.append(a); }
      if (links.childNodes.length) cab.append(links);
      s.append(capa, foto, cab);
      if (!recrutador) {
        const ac = el('div', null, 'vt-acoes'), b = (t, ic, cls, fn) => { const x = btn(null, 'btn ' + cls, fn); x.append(icone(ic), el('span', t)); ac.append(x); return x; };
        if (op.editar) b('Editar', 'lapis', 'ink', () => op.editar('topo', false)).dataset.editar = 'topo';
        if (op.baixar) b('Baixar currículo', 'baixar', 'lime', e => op.baixar(e.currentTarget)).setAttribute('aria-label', 'Baixar currículo em PDF');
        if (op.compartilhar) b('Compartilhar', 'enviar', 'vt-leve', e => op.compartilhar(e.currentTarget)).setAttribute('aria-label', 'Compartilhar currículo em PDF');
        s.append(ac);
      }
      return s;
    }
    const CORPO = {
      sobre: v => v.perfil.resumo ? longo(v.perfil.resumo, 'vt-resumo') : null,
      experiencias: v => {
        const l = v.perfil.experiencias; if (!l.length) return null; const ol = el('ol', null, 'vt-linha');
        for (const [i, e] of l.entries()) {
          const li = el('li'); li.append(el('h4', e.cargo || 'Cargo')); if (e.empresa) li.append(el('span', e.empresa, 'vt-emp'));
          const per = [D.periodoTexto(e), D.duracao(e, hoje)].filter(Boolean).join(' · '); if (per) li.append(el('small', per)); if (e.local) li.append(el('small', e.local));
          const junto = D.emParalelo(l, i, hoje); if (junto.length) li.append(el('small', 'Em paralelo com ' + juntar(junto), 'vt-junto'));
          if (e.descricao) li.append(...longo(e.descricao, 'vt-desc')); if ((e.tecnologias || []).length) li.append(chips(e.tecnologias)); ol.append(li);
        }
        const total = l.length > 1 ? D.tempoTotal(l, hoje) : ''; return [...(total ? [el('p', total + ' no total', 'vt-total')] : []), ...recolher(ol, 4, 'Ver todas as experiências')];
      },
      formacao: v => {
        const l = v.perfil.formacao; if (!l.length) return null; const ul = el('ul', null, 'vt-lista');
        for (const f of l) { const li = el('li'); li.append(el('h4', f.curso || f.instituicao)); if (f.curso && f.instituicao) li.append(el('span', f.instituicao)); if (f.inicio || f.fim) li.append(el('small', [f.inicio, f.fim].filter(Boolean).join(' – '))); ul.append(li); }
        return recolher(ul, 4, 'Ver toda a formação');
      },
      certificacoes: v => {
        const l = v.perfil.certificacoes; if (!l.length) return null; const ul = el('ul', null, 'vt-lista');
        for (const c of l) {
          const st = D.situacaoCert(c, hoje), li = el('li'), linha = el('div', null, 'vt-cert'); linha.append(el('h4', c.nome));
          if (c.valida_ate) linha.append(el('span', (st === 'valida' ? 'Válida até ' : 'Vencida em ') + D.dataCurta(c.valida_ate), 'vt-selo ' + st)); // sem data não se afirma nada
          li.append(linha); const det = [c.emissor, c.obtida_em ? 'emitida em ' + D.dataCurta(c.obtida_em) : '', c.codigo ? 'código ' + c.codigo : ''].filter(Boolean).join(' · '); if (det) li.append(el('small', det)); ul.append(li);
        }
        return recolher(ul, 4, 'Ver todos os certificados');
      },
      competencias: v => {
        const f = usadas(v.ferramentas), ja = new Set(f.map(x => D.chaveFerramenta(x[0]))), l = v.perfil.competencias.filter(c => !ja.has(D.chaveFerramenta(c))), out = []; // cada item aparece uma vez só
        if (!l.length && !f.length) return null;
        if (l.length) out.push(...recolher(chips(l), 14, 'Ver todas as competências'));
        if (f.length) { out.push(el('h4', 'Ferramentas', 'vt-sub-t')); out.push(...recolher(chips(f.map(([t, n]) => { const s = el('span', t); if (n === 'dominio') s.append(el('small', 'domina')); return s; })), 14, 'Ver todas as ferramentas')); }
        return out;
      },
      idiomas: v => { const l = v.perfil.idiomas; if (!l.length) return null; const ul = el('ul', null, 'vt-pares'); for (const i of l) { const li = el('li'); li.append(el('strong', i.idioma)); if (i.nivel) li.append(el('span', i.nivel)); ul.append(li); } return [ul]; }
    };
    function secao(k, titulo, item, v) {
      const dentro = CORPO[k](v), edita = !recrutador && op.editar && !op.semLista; if (!dentro && !edita) return null; // vazia não aparece na leitura
      const s = el('section', null, 'vt-sec' + (dentro ? '' : ' vt-convite')), cab = el('div', null, 'vt-sec-cab'), h = el('h3', titulo); h.id = 'vt-' + k; s.setAttribute('aria-labelledby', h.id); cab.append(h);
      if (edita) { if (dentro) cab.append(lapis(k, titulo.toLowerCase())); else { const b = btn(null, 'vt-add', () => op.editar(k, true)); b.append(icone('mais'), el('span', 'Adicionar')); b.setAttribute('aria-label', 'Adicionar ' + item); b.dataset.editar = k; cab.append(b); } }
      s.append(cab); if (dentro) s.append(...dentro); return s;
    }
    function privado(v) {
      const l = (v.privado || []).filter(x => x[1]); if (recrutador || !l.length) return null;
      const s = el('section', null, 'vt-sec vt-privado'), cab = el('div', null, 'vt-sec-cab'), h = el('h3', 'Só você vê'), dl = el('dl'); cab.append(h, icone('cadeado')); for (const [r, t] of l) { const d = el('div'); d.append(el('dt', r), el('dd', t)); dl.append(d); } s.append(cab, dl); return s;
    }
    function vazio(v) {
      const p = v.perfil; if (recrutador || !op.importar || p.resumo || p.experiencias.length || p.formacao.length || p.competencias.length) return null;
      const s = el('section', null, 'vt-sec vt-comeco'); s.append(el('h3', 'Seu perfil ainda está vazio'), el('p', 'Importe o PDF do currículo ou do LinkedIn e confira antes de salvar.')); const b = btn('Importar currículo ou LinkedIn', 'btn ink grande', op.importar); b.dataset.editar = 'importar'; s.append(b); return s;
    }
    function por(k, novo, pai) {
      const velho = nos[k], marca = novo ? novo.outerHTML : ''; if (velho && velho.marca === marca) return;
      if (velho && velho.no && novo) velho.no.replaceWith(novo); else if (velho && velho.no) velho.no.remove(); else if (novo) { const d = ORDEM.slice(ORDEM.indexOf(k) + 1).map(x => nos[x]).find(x => x && x.no && x.no.parentNode === pai); pai.insertBefore(novo, d ? d.no : pai === art ? corpo.parentNode === art ? corpo : null : null); }
      nos[k] = { no: novo, marca };
    }
    const ORDEM = ['topo', 'vazio', 'sobre', 'experiencias', 'formacao', 'certificacoes', 'competencias', 'idiomas', 'privado'];
    art.append(corpo);
    function atualizar() {
      const cru = op.ler(), v = Object.assign({}, cru, { perfil: recrutador ? D.perfilPublico(cru.perfil) : Object.assign(D.PERFIL_VAZIO(), cru.perfil) }); hoje = cru.hoje;
      por('topo', topo(v), art); por('vazio', vazio(v), art);
      for (const [k, t, item] of SECOES_VT) por(k, secao(k, t, item, v), k === 'sobre' || k === 'experiencias' || k === 'formacao' ? colA : colB);
      por('privado', privado(v), colB);
      corpo.classList.toggle('uma', !colA.childNodes.length || !colB.childNodes.length);
    }
    // Volta para a seção que a pessoa acabou de editar.
    function mostrar(k) { const b = art.querySelector('[data-editar="' + k + '"]') || art.querySelector('[data-editar]'); if (!b) return; b.focus({ preventScroll: true }); if (k !== 'topo' && k !== 'importar') (b.closest('section') || b).scrollIntoView({ block: 'center' }); }
    atualizar(); return { el: art, atualizar, mostrar };
  }
  // Ferramentas que contam no currículo: só as usadas de verdade ("Domino" primeiro). "Estudei" e "Nunca usei" ficam para o robô.
  function usadas(itens) { return Object.entries(D.itensValidos(itens)).filter(([, n]) => n === 'dominio' || n === 'pratica').sort((a, b) => (a[1] === 'dominio' ? 0 : 1) - (b[1] === 'dominio' ? 0 : 1)).map(([k, n]) => [D.rotuloFerramenta(k), n]); }
  return { el, btn, selo, importador, revisar, vitrine, usadas, ferramentas, lerFerramentas, salvarFerramentas };
})();
