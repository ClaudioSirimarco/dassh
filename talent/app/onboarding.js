/* DASSH Talent — configuração inicial (onboarding). Uma pergunta por tela; a próxima depende da resposta anterior
   (regras puras em perfil-dados.js: passos, proximo, anterior, progresso).
   · Quem você é → talent_perfil_profissional (só depois de você confirmar).
   · O que você procura → nova revisão em talent_perfil_revisoes, no mesmo formato do Perfil, ao terminar.
   · Cada passo é salvo (onboarding_passo + onboarding_respostas): fechar e voltar retoma de onde parou.
   Sem perguntas pessoais sensíveis (documento, PcD, parentes, salário atual, consentimentos): essas só o titular responde, no Fazer. */
window.TalentOnboarding = (() => {
  'use strict';
  const D = () => window.TalentPerfilDados, UI = () => window.TalentPerfilUI;
  const PRO = '/rest/v1/talent_perfil_profissional', REV = '/rest/v1/talent_perfil_revisoes', RPC = '/rest/v1/rpc/talent_perfil_profissional_iniciar';
  const el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
  const btn = (x, c, fn) => { const b = el('button', x, c); b.type = 'button'; if (fn) b.onclick = fn; return b; };
  const SVG = { voltar: 'M14 5l-7 7 7 7', fechar: 'M6 6l12 12M18 6L6 18', pdf: 'M6 2h8l5 5v15H6z M14 2v6h5', in: 'M4 9h4v11H4z M6 4.5a2 2 0 1 1 0 .01 M11 9h4v2c1-2 6-2.5 6 2v7h-4v-6c0-2-3-2-3 0v6h-3z', zero: 'M12 5v14M5 12h14', ok: 'M5 12l5 5 9-10' };
  const icone = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', SVG[k]); s.append(p); return s; };
  const reais = v => Number(v) > 0 ? Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) : '';
  const numero = t => { const d = String(t || '').replace(/\D/g, ''); return d ? Number(d) : 0; };
  const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function garantirCss() { for (const href of ['escolha.css?v=3', 'perfil.css?v=1']) { if (document.querySelector('link[href^="' + href.split('?')[0] + '"]')) continue; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l); } }
  // Mesmo relógio das outras animações do app (batida de 1,6 s).
  function sincronizar() { if (!document.getAnimations) return; const p = 1600, base = Math.floor((document.timeline.currentTime || 0) / p) * p; document.getAnimations().forEach(a => { try { if (a.effect.getComputedTiming().iterations === Infinity) a.startTime = base; } catch (_) {} }); }
  let atual = null;
  function avisar(m) { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 2800); } }

  // Sem rede: as respostas ficam só nesta aba até conseguir salvar (somem ao fechar a aba ou sair da conta).
  const RASCUNHO = 'talent:onboarding';
  const lerRascunho = uid => { try { const x = JSON.parse(sessionStorage.getItem(RASCUNHO) || 'null'); return x && x.user_id === uid ? x : null; } catch (_) { return null; } };
  const guardarRascunho = x => { try { x ? sessionStorage.setItem(RASCUNHO, JSON.stringify(x)) : sessionStorage.removeItem(RASCUNHO); } catch (_) {} };
  const linhaDe = async (session, api) => { const r = await api('POST', RPC, {}, session.access_token), row = Array.isArray(r) ? r[0] : r; return row && row.user_id ? row : null; };
  const ADIAR = 20 * 3600 * 1000;

  // Depois do login: abre só para quem ainda não configurou nada. Falha de rede ou banco sem a tabela = não abre.
  async function talvez(session, api, op) {
    if (atual || !session) return;
    try {
      const row = await linhaDe(session, api);
      if (!row || row.onboarding_concluido_em) return;
      const resp = row.onboarding_respostas || {};
      // Quem já tem busca salva (fez pelo Perfil) não é jogado aqui: só registra que está configurado.
      const rev = await api('GET', REV + '?select=criado_em&order=criado_em.desc,revisao.desc&limit=1', undefined, session.access_token);
      if (!Array.isArray(rev)) return;
      if (rev.length) { await api('POST', PRO + '?on_conflict=user_id', { user_id: session.user_id, onboarding_concluido_em: rev[0].criado_em }, session.access_token, { Prefer: 'resolution=merge-duplicates,return=minimal' }); return; }
      // Escolheu "terminar depois": não insiste a cada entrada; continua pelo Perfil.
      if (resp._adiado && Date.now() - Date.parse(resp._adiado) < ADIAR) return;
      // Um aviso de cada vez: se outro diálogo estiver aberto (ex.: oferta de Face ID), espera ele fechar.
      for (let d; (d = document.querySelector('dialog[open]'));) await new Promise(res => d.addEventListener('close', res, { once: true }));
      if (!atual && Date.now() < session.expira) abrir(session, api, Object.assign({ row }, op || {}));
    } catch (_) {}
  }
  function fechar(esquecer) { if (atual) atual.fechar(); if (esquecer) guardarRascunho(null); }

  function abrir(session, api, op) {
    if (atual) return; op = op || {}; garantirCss();
    const req = (m, u, b, x) => api(m, u, b, session.access_token, x);
    const raiz = el('div', null, 'ob'); raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-label', 'Configuração inicial');
    const caixa = el('div', null, 'ob-caixa');
    const topo = el('div', null, 'ob-topo'), voltar = btn(null, 'ob-icone'), barra = el('div', null, 'ob-barra'), conta = el('span', '', 'ob-conta'), sair = btn(null, 'ob-icone');
    voltar.append(icone('voltar')); voltar.setAttribute('aria-label', 'Voltar'); sair.append(icone('fechar')); sair.setAttribute('aria-label', op.refazer && !op.piloto ? 'Fechar sem salvar' : 'Terminar depois');
    barra.setAttribute('role', 'progressbar'); barra.setAttribute('aria-valuemin', '0'); barra.setAttribute('aria-valuemax', '100'); barra.setAttribute('aria-label', 'Progresso');
    const meio = el('div', null, 'ob-meio'); meio.append(conta, barra); topo.append(voltar, meio, sair);
    const palco = el('div', null, 'ob-palco'), rodape = el('div', null, 'ob-rodape');
    const aviso = el('p', '', 'small ob-aviso'); aviso.setAttribute('role', 'status');
    const principal = btn('Continuar', 'btn lime grande ob-principal'), pular = btn('Pular esta pergunta', 'ob-pular');
    rodape.append(aviso, principal, pular);
    caixa.append(topo, palco, rodape); raiz.append(caixa);
    const esq = el('div', null, 'ob-tela ob-esq'); esq.setAttribute('aria-busy', 'true'); esq.append(el('div', null, 'esq ob-esq-t'), el('div', null, 'esq ob-esq-p'), el('div', null, 'esq ob-esq-b'), el('div', null, 'esq ob-esq-b'), el('div', null, 'esq ob-esq-b'));
    palco.append(esq); principal.hidden = true; pular.hidden = true; voltar.disabled = true;
    const anteriorFoco = document.activeElement, fundo = document.getElementById('raiz');
    document.body.append(raiz); document.documentElement.classList.add('ob-trava'); if (fundo) fundo.inert = true; sincronizar();
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); terminarDepois(); } };
    raiz.addEventListener('keydown', onKey);
    let r = {}, perfil = null, passo = 'comecar', ant = null, catalogo = [], buscaOk = false, confirmado = false, importado = null, ocupado = false, trocouEm = 0, escolhendo = false;
    const tirados = {};   // ferramentas que a pessoa desmarcou
    const opts = () => ({ piloto: !!op.piloto, semPortais: !catalogo.length });
    const fecharTudo = () => { raiz.classList.add('ob-sai'); document.documentElement.classList.remove('ob-trava'); if (fundo) fundo.inert = false; window.removeEventListener('online', aoVoltar); setTimeout(() => raiz.remove(), reduzido() ? 0 : 320); atual = null; try { anteriorFoco && anteriorFoco.focus && anteriorFoco.focus({ preventScroll: true }); } catch (_) {} };
    const aoVoltar = () => { if (falhou) salvarPasso(); };
    window.addEventListener('online', aoVoltar);
    atual = { fechar: fecharTudo };

    // ---------- carregar (em paralelo) ----------
    async function carregar() {
      const [row, rev, cat, probe, ferr] = await Promise.allSettled([
        op.row ? Promise.resolve(op.row) : req('POST', RPC, {}).then(x => Array.isArray(x) ? x[0] : x),
        req('GET', REV + '?select=*&order=criado_em.desc,revisao.desc&limit=1'),
        req('GET', '/rest/v1/talent_portais_catalogo?select=codigo,nome,ativo,busca,inscricao&order=nome.asc'),
        req('GET', REV + '?select=portais,termos_personalizados&limit=0'),
        op.refazer ? UI().lerFerramentas(req) : Promise.resolve(null)]);
      if (!atual) return;
      if (row.status !== 'fulfilled' || !row.value || !row.value.user_id || rev.status !== 'fulfilled') {
        palco.replaceChildren(); const t = el('div', null, 'ob-tela'); t.append(el('h1', 'Não foi possível abrir agora'), el('p', 'Verifique a conexão e tente de novo.', 'ob-dica'));
        const de_novo = btn('Tentar de novo', 'btn lime grande', () => { palco.replaceChildren(esq); carregar(); }), depois = btn('Agora não', 'ob-pular', fecharTudo);
        t.append(de_novo, depois); palco.append(t); return;
      }
      ant = Array.isArray(rev.value) ? rev.value[0] || null : null;
      if (cat.status === 'fulfilled' && Array.isArray(cat.value)) catalogo = cat.value.filter(c => c && c.codigo && c.ativo !== false && c.busca === true);
      buscaOk = probe.status === 'fulfilled' && Array.isArray(probe.value);
      let linha = row.value; const local = lerRascunho(session.user_id);
      if (local && !linha.onboarding_concluido_em) linha = Object.assign({}, linha, local.corpo);
      perfil = window.TalentProfile && window.TalentProfile.proDeLinha ? window.TalentProfile.proDeLinha(linha) : Object.assign(D().PERFIL_VAZIO(), linha);
      if (!perfil.nome_exibicao) perfil.nome_exibicao = (ant && ant.nome) || session.nome || '';
      const salvas = linha.onboarding_respostas && typeof linha.onboarding_respostas === 'object' ? linha.onboarding_respostas : {};
      if (op.refazer || !Object.keys(salvas).length) r = D().respostasDeRevisao(ant, perfil);
      else r = Object.assign({}, salvas);
      if (op.refazer && ferr.status === 'fulfilled' && ferr.value) r.ferramentas = D().itensValidos(ferr.value.itens);
      delete r._adiado;
      confirmado = !!linha.onboarding_concluido_em || !!r._confirmado;
      passo = op.refazer ? 'comecar' : D().retomar(r, linha.onboarding_passo || 'comecar', opts());
      mostrar(passo, 'frente');
    }

    // ---------- salvar a cada passo (sem travar a tela) ----------
    let fila = Promise.resolve(), falhou = false, ultimo = null;
    const corpoPasso = () => {
      const corpo = { user_id: session.user_id, onboarding_passo: passo, onboarding_respostas: Object.assign({}, r, { _confirmado: confirmado || undefined }) };
      return JSON.parse(JSON.stringify(confirmado ? Object.assign(corpo, D().perfilParaGravar(perfil)) : corpo));
    };
    const avisoRede = () => { if (atual && falhou && !aviso.textContent) { aviso.className = 'small faint ob-aviso'; aviso.textContent = 'Sem conexão. Pode continuar: salvamos assim que voltar.'; } };
    function salvarPasso(op2) {
      const meu = ultimo = corpoPasso(); if (op2 && op2.adiar) meu.onboarding_respostas._adiado = new Date().toISOString();
      // Só o mais recente é enviado: se a pessoa já avançou, os anteriores estão contidos nele.
      fila = fila.then(() => meu === ultimo ? req('POST', PRO + '?on_conflict=user_id', meu, { Prefer: 'resolution=merge-duplicates,return=minimal' }).then(() => {
        falhou = false; guardarRascunho(null); if (aviso.textContent.startsWith('Sem conexão')) aviso.textContent = '';
      }, () => { falhou = true; if (meu === ultimo) guardarRascunho({ user_id: session.user_id, corpo: meu }); avisoRede(); }) : null);
      return fila;
    }
    function terminarDepois() { if (ocupado) return; if (perfil && !op.refazer) salvarPasso({ adiar: true }); fecharTudo(); if (perfil && !op.refazer) avisar('Guardado. Continue em Perfil.'); else if (op.refazer && !op.piloto) avisar('Nada foi alterado.'); if (op.aoFechar) op.aoFechar(); }
    sair.onclick = terminarDepois;

    // ---------- navegação ----------
    // Refazer não mexe no que está salvo até a pessoa concluir.
    function ir(novo, dir) { if (atual == null) return; passo = novo; aviso.textContent = ''; trocouEm = performance.now(); if (!op.refazer) salvarPasso(); mostrar(novo, dir); avisoRede(); }
    function avancar() {
      if (performance.now() - trocouEm < 160) return;   // toque duplo não pula pergunta
      const erro = D().validarPasso(passo, r, perfil);
      if (erro) { aviso.className = 'small erro ob-aviso'; aviso.textContent = erro; return; }
      ir(D().proximo(r, passo, opts()), 'frente');
    }
    voltar.onclick = () => { if (ocupado) return; const a = D().anterior(r, passo, opts()); if (a) ir(a, 'volta'); };
    function progresso() {
      const et = D().etapas(r, passo, opts()), g = D().progresso(r, passo, opts());
      while (barra.children.length > et.length) barra.lastChild.remove();
      while (barra.children.length < et.length) { const t = el('span'); t.append(el('i')); barra.append(t); }
      et.forEach((e, i) => { const t = barra.children[i]; t.firstChild.style.transform = 'scaleX(' + (e.atual ? Math.max(0.08, e.fracao) : e.fracao) + ')'; t.classList.toggle('atual', e.atual); });
      const nome = passo === 'pronto' ? 'Pronto' : (et.find(e => e.atual) || {}).nome || '';
      barra.setAttribute('aria-valuenow', String(Math.round(g.fracao * 100))); barra.setAttribute('aria-valuetext', nome);
      conta.textContent = nome;
      voltar.disabled = !D().anterior(r, passo, opts());
    }
    const primeiro = () => String(perfil.nome_exibicao || session.nome || '').trim().split(/\s+/)[0] || '';
    function opcao(titulo, sub, marcado, fn, ic) {
      const b = btn(null, 'ob-op'); b.setAttribute('aria-pressed', String(!!marcado));
      if (ic) { const i = el('span', null, 'ob-op-ic' + (ic === 'ok' ? ' marca' : '')); i.append(icone(ic)); b.append(i); }
      const t = el('span', null, 'ob-op-txt'); t.append(el('strong', titulo)); if (sub) t.append(el('small', sub)); b.append(t);
      b.onclick = () => fn(b); return b;
    }
    // Escolha única: marca, espera um instante para a pessoa ver, e segue.
    const escolheESegue = (grupo, b, fn) => { if (escolhendo) return; escolhendo = true; grupo.querySelectorAll('.ob-op,.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); fn(); trocouEm = 0; const p0 = passo; setTimeout(() => { escolhendo = false; if (passo === p0) avancar(); }, reduzido() ? 0 : 180); };
    const deSeuCurriculo = () => el('p', 'Marcamos pelo que você informou. Troque se não for isso.', 'ob-nota');

    function mostrar(p, dir) {
      const tela = el('section', null, 'ob-tela'), h = el('h1'), dica = el('p', '', 'ob-dica');
      h.tabIndex = -1; tela.append(h);
      principal.hidden = false; principal.disabled = false; principal.textContent = 'Continuar'; principal.onclick = avancar;
      pular.hidden = !D().podePular(p); pular.onclick = null;
      aviso.className = 'small ob-aviso';
      const corpo = el('div', null, 'ob-corpo');
      const R = D();
      switch (p) {
        case 'comecar': {
          const m = el('img', null, 'ob-marca pulsa'); m.src = '../marca/simbolo.svg'; m.alt = ''; tela.prepend(m);
          h.textContent = primeiro() ? 'Oi, ' + primeiro() + '!' : 'Boas-vindas ao Talent';
          dica.textContent = op.refazer ? 'Vamos rever suas respostas. O que você já tinha vem marcado.' : 'Vamos montar o seu perfil e a sua busca. Por onde quer começar?';
          const g = el('div', null, 'ob-ops');
          for (const [v, t, s, ic] of [['curriculo', 'Com o meu currículo', 'PDF do seu aparelho', 'pdf'], ['linkedin', 'Com o meu LinkedIn', 'PDF do perfil ou texto copiado', 'in'], ['zero', op.refazer ? 'Só rever as respostas' : 'Sem arquivo', op.refazer ? 'O seu perfil fica como está' : 'Respondo algumas perguntas', 'zero']])
            g.append(opcao(t, s, r.comecar === v, b => escolheESegue(g, b, () => { r.comecar = v; }), ic));
          corpo.append(g); principal.hidden = !r.comecar; pular.hidden = true;
          break;
        }
        case 'importar': {
          const box = el('div', null, 'ob-import'); corpo.append(box);
          const pedir = () => { h.textContent = r.comecar === 'linkedin' ? 'Traga o seu LinkedIn' : 'Traga o seu currículo'; dica.textContent = r.comecar === 'linkedin' ? 'O arquivo é lido aqui no seu aparelho e não é enviado a ninguém.' : 'Ao confirmar, ele fica guardado só na sua conta, para o robô anexar nas inscrições.'; principal.hidden = true; };
          pedir();
          UI().importador(box, { fonte: r.comecar === 'linkedin' ? 'linkedin' : 'curriculo', aoEscolher: pedir,
            aoRevisar: usar => { h.textContent = 'Encontramos isto'; dica.textContent = 'Desmarque o que não quiser trazer. Nada foi salvo ainda.'; principal.hidden = false; principal.textContent = 'Usar estes dados'; principal.onclick = usar; palco.scrollTop = 0; h.focus({ preventScroll: true }); },
            guardar: f => window.TalentCV.guardar(f, session).catch(() => avisar('O PDF não foi guardado. Anexe depois em Perfil, Currículos.')),
            usar: (a, u) => { perfil = R.mesclar(perfil, a, u); importado = a; trocouEm = 0; avancar(); } });
          pular.textContent = 'Seguir sem arquivo'; pular.onclick = () => ir('quem', 'frente');
          break;
        }
        case 'quem': {
          h.textContent = importado ? 'Confira quem você é' : 'Quem é você?';
          dica.textContent = importado ? 'Trouxemos do seu arquivo. Ajuste o que precisar.' : 'Só o básico. O resto você completa depois no Perfil.';
          const campo = (k, rotulo, o) => {
            const lab = el('label', null, 'tp-label' + (o && o.opcoes ? ' tp-select' : '')), cab = el('span', null, 'pf-cab'), v = el(o && o.opcoes ? 'select' : 'input', null, 'campo');
            cab.append(el('span', rotulo));
            if (o && o.opcoes) for (const [a, b] of o.opcoes) { const x = el('option', b); x.value = a; v.append(x); }
            else { v.type = 'text'; v.maxLength = (o && o.max) || 160; if (o && o.placeholder) v.placeholder = o.placeholder; if (o && o.autocomplete) v.autocomplete = o.autocomplete; v.enterKeyHint = 'next'; }
            v.value = perfil[k] || '';
            v.addEventListener('input', () => { perfil[k] = v.value; perfil.origem[k] = 'voce'; });
            v.addEventListener('change', () => { perfil[k] = v.value || (o && o.opcoes ? '' : v.value); perfil.origem[k] = 'voce'; });
            lab.append(cab, v); return lab;
          };
          corpo.append(campo('nome_exibicao', 'Como quer ser chamado', { autocomplete: 'name' }), campo('titulo', 'Sua profissão ou título', { max: 220, placeholder: 'Ex.: Assistente administrativo' }));
          const duas = el('div', null, 'pf-duas pf-local'); duas.append(campo('cidade', 'Cidade', { max: 120, autocomplete: 'address-level2' }), campo('uf', 'UF', { opcoes: [['', '—'], ...R.UFS.map(u => [u, u])] })); corpo.append(duas);
          const n = [[perfil.experiencias.length, 'experiência', 'experiências'], [perfil.formacao.length, 'formação', 'formações'], [perfil.certificacoes.length, 'certificação', 'certificações'], [perfil.idiomas.length, 'idioma', 'idiomas'], [perfil.competencias.length, 'competência', 'competências']].filter(x => x[0]).map(x => x[0] + '\u00a0' + (x[0] === 1 ? x[1] : x[2]));
          if (importado && n.length) corpo.append(el('p', 'Também vão para o seu perfil: ' + n.join(', ') + '.', 'ob-nota'));
          principal.textContent = 'Confirmar';
          principal.onclick = () => { perfil.nome_exibicao = String(perfil.nome_exibicao || '').trim(); if (!D().validarPasso('quem', r, perfil)) confirmado = true; avancar(); };
          break;
        }
        case 'setor': {
          h.textContent = 'Em que área você trabalha?';
          const pal = !r.setor ? R.setorDe(R.palpite(perfil).area) : ''; if (pal) r.setor = pal;
          const g = el('div', null, 'ob-grade');
          for (const a of R.SETORES) { const b = btn(a === 'Outras' ? 'Outra área' : a, 'chip ob-chip'); b.setAttribute('aria-pressed', String(r.setor === a)); b.onclick = () => escolheESegue(corpo, b, () => { if (r.setor !== a) { r.setor = a; r.areas = []; r.area = undefined; } if (a !== 'Tecnologia') { r.area = a; perfil.area_principal = a; } }); g.append(b); }
          corpo.append(g); if (pal) corpo.append(deSeuCurriculo()); principal.hidden = !r.setor;
          principal.onclick = () => { if (r.setor && r.setor !== 'Tecnologia') { r.area = r.setor; perfil.area_principal = r.setor; } avancar(); };
          break;
        }
        case 'area': {
          h.textContent = 'Qual é a sua especialidade?';
          const pal = !r.area ? R.palpite(perfil).area : '', sug = pal && R.setorDe(pal) === 'Tecnologia' ? pal : ''; if (sug) { r.area = sug; }
          const g = el('div', null, 'ob-grade');
          for (const a of R.AREAS_TI.concat('Avaliação de IA e Busca')) { const b = btn(a, 'chip ob-chip'); b.setAttribute('aria-pressed', String(r.area === a)); b.onclick = () => escolheESegue(corpo, b, () => { r.area = a; perfil.area_principal = a; }); g.append(b); }
          corpo.append(g); if (sug) corpo.append(deSeuCurriculo()); principal.hidden = !r.area;
          principal.onclick = () => { perfil.area_principal = r.area; avancar(); };
          break;
        }
        case 'senioridade': {
          h.textContent = 'Qual é o seu nível hoje?'; dica.textContent = 'O nível real da sua carreira. Ele vai para o seu perfil.';
          const pal = !r.senioridade ? R.palpite(perfil).nivel : ''; if (pal) r.senioridade = pal;
          const SUB = { 'Júnior': 'Estou começando', 'Pleno': 'Tenho autonomia', 'Sênior': 'Sou referência', 'Especialista': 'Domino um tema', 'Coordenação': 'Lidero um time', 'Supervisão': 'Cuido da operação', 'Arquitetura': 'Desenho soluções', 'Gerência': 'Respondo pela área' };
          const usar = v => { r.senioridade = v; perfil.senioridade = v; r.outros_niveis = (r.outros_niveis || []).filter(x => x !== v && R.outrosNiveis(v, r.setor).includes(x)); };
          const g = el('div', null, 'ob-ops ob-ops-curtas');
          for (const v of R.niveisPara(r.setor)) g.append(opcao(v, SUB[v], r.senioridade === v, b => escolheESegue(g, b, () => usar(v))));
          corpo.append(g); if (pal) corpo.append(deSeuCurriculo()); principal.hidden = !r.senioridade; principal.onclick = () => { usar(r.senioridade); avancar(); };
          break;
        }
        case 'ferramentas': {
          h.textContent = 'Com o que você já trabalhou?'; dica.textContent = 'Toque e diga o seu nível. Assim ninguém pergunta de novo a cada vaga.';
          r.ferramentas = R.itensValidos(r.ferramentas);
          const rotulo = () => { principal.hidden = !Object.keys(r.ferramentas).length; };
          UI().ferramentas(corpo, { itens: r.ferramentas, fichas: R.sugerirFerramentas(perfil, r.area, r.ferramentas), aoMudar: (k, v) => { if (v == null) tirados[k] = null; else delete tirados[k]; rotulo(); } }); rotulo();
          break;
        }
        case 'cargos': {
          h.textContent = 'Que cargos você procura?'; dica.textContent = 'Pode incluir mais de um.';
          const meus = r.cargos = (r.cargos || []).slice(), ideias = [perfil.cargo_atual].concat(perfil.experiencias.map(e => e.cargo)).map(x => String(x || '').trim().slice(0, 60)).filter(x => x && x !== 'Cargo não informado');
          const linha = el('div', null, 'fe-nova'), inp = el('input', null, 'campo'), mais = btn('Incluir', 'btn'), g = el('div', null, 'ob-grade');
          inp.type = 'text'; inp.maxLength = 60; inp.placeholder = 'Ex.: ' + ({ 'Saúde': 'Enfermeiro', 'Educação': 'Professor', 'Comercial': 'Consultor de vendas', 'Finanças': 'Analista financeiro', 'Logística': 'Auxiliar de estoque', 'Marketing': 'Analista de marketing', 'Engenharia': 'Engenheiro civil', 'Recursos Humanos': 'Analista de RH' }[r.setor] || 'Recepcionista'); inp.setAttribute('aria-label', 'Cargo'); inp.enterKeyHint = 'done';
          const tem = c => meus.findIndex(x => R.sem(x) === R.sem(c));
          const pinta = () => { g.replaceChildren(); for (const c of [...new Set(meus.concat(ideias.filter(i => tem(i) < 0)))].slice(0, 14)) { const b = btn(c, 'chip ob-chip'); b.setAttribute('aria-pressed', String(tem(c) >= 0)); b.onclick = () => { const i = tem(c); if (i < 0) meus.push(c); else { meus.splice(i, 1); if (!ideias.includes(c)) ideias.push(c); } pinta(); }; g.append(b); } principal.hidden = !meus.length; };
          const somar = () => { const c = inp.value.replace(/\s+/g, ' ').trim(); if (c && tem(c) < 0) meus.push(c); inp.value = ''; pinta(); };
          mais.onclick = somar; inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopImmediatePropagation(); somar(); } }); inp.addEventListener('input', () => { principal.hidden = !meus.length && !inp.value.trim(); });
          linha.append(inp, mais); corpo.append(linha, g); pinta(); principal.onclick = () => { somar(); avancar(); };
          break;
        }
        case 'outros_niveis': {
          const s = r.senioridade, viz = R.outrosNiveis(s, r.setor); r.outros_niveis = (r.outros_niveis || []).filter(x => viz.includes(x));
          h.textContent = 'Também aceita vagas de outro nível?'; dica.textContent = 'Seu perfil continua ' + s + '. Isto só amplia a busca.';
          const g = el('div', null, 'ob-grade');
          const rotulo = () => { principal.textContent = r.outros_niveis.length ? 'Continuar' : 'Só vagas de ' + s; };
          for (const v of viz) { const b = btn(v, 'chip ob-chip'); b.setAttribute('aria-pressed', String(r.outros_niveis.includes(v))); b.onclick = () => { const i = r.outros_niveis.indexOf(v); i < 0 ? r.outros_niveis.push(v) : r.outros_niveis.splice(i, 1); b.setAttribute('aria-pressed', String(i < 0)); rotulo(); }; g.append(b); }
          corpo.append(g); rotulo(); pular.onclick = () => { r.outros_niveis = []; avancar(); };
          break;
        }
        case 'modalidade': {
          h.textContent = 'Como você quer trabalhar?'; dica.textContent = 'Pode marcar mais de um.';
          r.modalidades = (r.modalidades || []).slice(); const g = el('div', null, 'ob-ops');
          for (const [v, s] of [['Remoto', 'De qualquer lugar'], ['Híbrido', 'Alguns dias no local'], ['Presencial', 'Todos os dias no local']])
            g.append(opcao(v, s, r.modalidades.includes(v), b => { const i = r.modalidades.indexOf(v); i < 0 ? r.modalidades.push(v) : r.modalidades.splice(i, 1); b.setAttribute('aria-pressed', String(i < 0)); progresso(); }, 'ok'));
          corpo.append(g);
          break;
        }
        case 'cidade': {
          h.textContent = 'De onde você sai para trabalhar?'; dica.textContent = 'Para medir a distância até as vagas com presença.';
          const lab = el('label', null, 'tp-label'), inp = el('input', null, 'campo'); inp.type = 'text'; inp.maxLength = 160; inp.enterKeyHint = 'done';
          inp.value = (r.cidade && r.cidade.label) || [perfil.cidade, perfil.uf].filter(Boolean).join(', ');
          lab.append(el('span', 'Bairro ou cidade'), inp); corpo.append(lab);
          const c = r.cidade || {}; const geo = window.TalentGeo ? window.TalentGeo.attach(inp, { origem_lat: c.lat, origem_lon: c.lon, origem_geo_id: c.id }) : { get: () => null };
          const raio = el('input'); raio.type = 'range'; raio.min = 5; raio.max = 200; raio.step = 5; raio.value = r.raio || 30; raio.setAttribute('aria-label', 'Distância máxima em quilômetros');
          const medidor = el('strong', '', 'ob-raio'); const pinta = () => { medidor.textContent = 'Até ' + raio.value + ' km'; }; raio.oninput = pinta; pinta();
          const bloco = el('div', null, 'ob-raio-bloco'); bloco.append(el('span', 'Distância máxima', 'ob-rot'), medidor, raio); corpo.append(bloco);
          principal.onclick = () => { const g = geo.get(), t = inp.value.trim(); r.cidade = g ? { label: g.label, lat: g.lat, lon: g.lon, id: g.id } : t ? { label: t } : null; r.raio = Number(raio.value); avancar(); };
          pular.onclick = () => { r.cidade = null; avancar(); };
          break;
        }
        case 'regime': {
          h.textContent = 'Que tipo de contratação você aceita?';
          const g = el('div', null, 'ob-ops');
          for (const [v, t, s] of [['CLT', 'CLT', 'Carteira assinada'], ['PJ', 'PJ', 'Prestação de serviço'], ['ambos', 'Tanto faz', 'CLT ou PJ']]) g.append(opcao(t, s, r.regime === v, b => escolheESegue(g, b, () => { r.regime = v; })));
          corpo.append(g); principal.hidden = !r.regime;
          break;
        }
        case 'pretensao': {
          const nivel = r.senioridade || perfil.senioridade || 'Pleno', sug = R.sugerirPretensao(r.area, nivel);
          h.textContent = 'Quanto quer ganhar por mês?'; dica.textContent = sug ? 'Um ponto de partida para ' + nivel + ' em ' + r.area + '. Ajuste como quiser.' : 'Diga a faixa que faz sentido para você.';
          const valores = {};
          for (const reg of R.regimesDe(r)) {
            const k = reg.toLowerCase(), base = r.pretensao && r.pretensao.modo === 'faixa' && r.pretensao[k] && r.pretensao[k][0] > 0 ? r.pretensao[k] : sug ? sug[k] : [0, 0];
            const grupo = el('div', null, 'ob-faixa'); grupo.setAttribute('role', 'group'); grupo.setAttribute('aria-label', reg); grupo.append(el('h3', reg === 'CLT' ? 'CLT (salário bruto)' : 'PJ (valor da nota)'));
            valores[k] = [];
            for (const [i, rot] of [[0, 'De'], [1, 'Até']]) {
              const lab = el('label', null, 'ob-valor'), pre = el('span', 'R$', 'ob-pre'), v = el('input', null, 'campo'); v.type = 'text'; v.inputMode = 'numeric'; v.autocomplete = 'off'; v.maxLength = 9; v.value = reais(base[i]); v.setAttribute('aria-label', reg + ' ' + rot.toLowerCase());
              v.addEventListener('blur', () => { v.value = reais(numero(v.value)); }); v.addEventListener('focus', () => { v.value = numero(v.value) ? String(numero(v.value)) : ''; });
              lab.append(el('span', rot, 'ob-rot'), pre, v); grupo.append(lab); valores[k].push(v);
            }
            corpo.append(grupo);
          }
          const calc = btn('Prefiro que o Talent calcule em cada vaga', 'ob-link', () => { r.pretensao = { modo: 'inteligente' }; avancar(); });
          corpo.append(calc); pular.hidden = true;
          principal.onclick = () => { r.pretensao = { modo: 'faixa' }; for (const k of Object.keys(valores)) r.pretensao[k] = valores[k].map(v => numero(v.value)); avancar(); };
          break;
        }
        case 'portais': {
          h.textContent = 'Onde procuramos as suas vagas?'; dica.textContent = 'Já deixamos todos marcados. Desmarque o que não quiser.';
          const sel = new Set(Array.isArray(r.portais) ? r.portais : catalogo.map(c => c.codigo)), g = el('div', null, 'ob-grade');
          for (const c of catalogo) { const b = btn(c.nome || c.codigo, 'chip ob-chip'); b.setAttribute('aria-pressed', String(sel.has(c.codigo))); b.onclick = () => { if (sel.has(c.codigo)) { if (sel.size === 1) { aviso.className = 'small erro ob-aviso'; aviso.textContent = 'Deixe pelo menos um site.'; return; } sel.delete(c.codigo); } else sel.add(c.codigo); aviso.textContent = ''; b.setAttribute('aria-pressed', String(sel.has(c.codigo))); }; g.append(b); }
          corpo.append(g); pular.hidden = true;
          principal.onclick = () => { r.portais = sel.size === catalogo.length ? null : catalogo.map(c => c.codigo).filter(c => sel.has(c)); avancar(); };
          break;
        }
        case 'automacao': {
          h.textContent = 'O robô pode se inscrever por você?';
          const g = el('div', null, 'ob-ops');
          g.append(opcao('Sim, nas vagas que combinam', 'Você só responde perguntas novas.', r.automacao === 'sim', b => escolheESegue(g, b, () => { r.automacao = 'sim'; })),
            opcao('Só com a minha aprovação', 'As vagas vão para o Match e você decide.', r.automacao === 'aprovar', b => escolheESegue(g, b, () => { r.automacao = 'aprovar'; })));
          corpo.append(g); principal.hidden = !r.automacao; pular.hidden = true;
          break;
        }
        case 'pronto': {
          const m = el('img', null, 'ob-marca ob-marca-p pulsa'); m.src = '../marca/simbolo.svg'; m.alt = ''; tela.prepend(m);
          h.textContent = primeiro() ? 'Tudo pronto, ' + primeiro() + '!' : 'Tudo pronto!'; dica.textContent = 'Confira. Dá para mudar tudo depois, no Perfil.';
          const pay = R.montarRevisao(ant, r, perfil, { piloto: !!op.piloto });
          const faixa = reg => pay[reg + '_min'] ? ('R$ ' + reais(pay[reg + '_min']) + ' a ' + reais(pay[reg + '_max'])).replace(/ /g, '\u00a0') : '';
          const linhas = [
            ['Você', [perfil.titulo || perfil.area_principal, perfil.senioridade].filter(Boolean).join(' · ')],
            ['Vagas', [(r.cargos || []).length && r.setor !== 'Tecnologia' ? r.cargos.join(', ') : pay.areas.join(', '), pay.niveis.join(', ')].filter(Boolean).join(' · ')],
            ['Onde', pay.modalidades.join(', ') + (pay.origem_distancia ? ' · ' + pay.origem_distancia.split(',')[0] + (pay.raio_km ? ' até ' + pay.raio_km + ' km' : '') : '')],
            ['Contratação', pay.salario_modo === 'faixa' ? pay.regimes.map(g => g + '\u00a0' + faixa(g.toLowerCase())).join(', ') : pay.regimes.join(' e ') + ' · valor calculado em cada vaga'],
            op.piloto ? null : ['Inscrição', r.automacao === 'sim' ? 'Automática' : 'Com a sua aprovação, no Match']].filter((x, i, t) => x && x[1] && !(i === 0 && x[1] === t[1][1])).map(([a, b]) => [a, b.replace(/ · /g, '\u00a0· ')]);
          const dl = el('dl', null, 'ob-resumo'); for (const [a, b] of linhas) { const d = el('div'); d.append(el('dt', a), el('dd', b)); dl.append(d); }
          corpo.append(dl); principal.textContent = op.refazer ? 'Salvar' : 'Começar'; principal.onclick = concluir;
          break;
        }
      }
      escolhendo = false;
      if (dica.textContent) tela.append(dica);
      tela.append(corpo);
      if (pular.textContent !== 'Pular esta pergunta' && p !== 'importar') pular.textContent = 'Pular esta pergunta';
      if (!pular.onclick) pular.onclick = () => avancar();
      // Troca suave: a tela nova entra; a antiga sai sem piscar.
      const velha = palco.firstElementChild;
      tela.classList.add(dir === 'volta' ? 'ob-volta' : 'ob-entra');
      palco.append(tela); if (velha) velha.remove();
      palco.scrollTop = 0; progresso(); sincronizar();
      h.focus({ preventScroll: true });
      tela.querySelectorAll('input:not([type=range]):not([type=checkbox])').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && !i.closest('.pi-colar')) { e.preventDefault(); if (!principal.hidden) principal.click(); } }));
    }

    // ---------- concluir ----------
    async function concluir() {
      if (ocupado) return;
      const pay = D().montarRevisao(ant, r, perfil, { piloto: !!op.piloto, comPortais: buscaOk });
      const faltam = D().faltasRevisao(pay);
      if (faltam.length) { aviso.className = 'small erro ob-aviso'; aviso.textContent = 'Falta responder: ' + faltam.join(', ') + '.'; return; }
      ocupado = true; principal.disabled = true; principal.textContent = 'Salvando…'; aviso.textContent = '';
      try {
        await fila;
        const revisao = (concluir.rev && concluir.json === JSON.stringify(pay)) ? concluir.rev : (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
        concluir.rev = revisao; concluir.json = JSON.stringify(pay); pay.revisao = revisao;
        let a; try { a = await req('POST', REV, pay, { Prefer: 'return=representation' }); } catch (e) { a = await req('GET', REV + '?select=revisao&revisao=eq.' + revisao); if (!a || !a.length) throw e; }
        if (!Array.isArray(a) || !a.some(x => x.revisao === revisao)) throw Error('revisão');
        confirmado = true;
        // Ferramentas: resposta global única. Se o banco ainda não aceitar, fica guardada no rascunho e aparece no Perfil para salvar.
        const ferr = Object.assign({}, tirados, r.ferramentas);
        if (Object.keys(ferr).length) await UI().salvarFerramentas(req, ferr).then(() => { delete r._ferramentas_pendentes; }, () => { r._ferramentas_pendentes = true; });
        const corpo = Object.assign({ user_id: session.user_id }, D().perfilParaGravar(perfil), { onboarding_passo: 'pronto', onboarding_respostas: r, onboarding_concluido_em: new Date().toISOString() });
        await req('POST', PRO + '?on_conflict=user_id', corpo, { Prefer: 'resolution=merge-duplicates,return=minimal' });
        guardarRascunho(null); fecharTudo(); avisar('Tudo configurado.');
        if (op.aoTerminar) op.aoTerminar();
      } catch (_) {
        aviso.className = 'small erro ob-aviso'; aviso.textContent = 'Não foi possível salvar agora. Suas respostas continuam aqui.';
        principal.textContent = 'Tentar de novo';
      } finally { ocupado = false; principal.disabled = false; }
    }
    carregar();
  }
  return { talvez, abrir, fechar, aberto: () => !!atual };
})();
