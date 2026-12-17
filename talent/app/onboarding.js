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
  function garantirCss() { for (const href of ['escolha.css?v=1', 'perfil.css?v=1']) { if (document.querySelector('link[href^="' + href.split('?')[0] + '"]')) continue; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l); } }
  // Mesmo relógio das outras animações do app (batida de 1,6 s).
  function sincronizar() { if (!document.getAnimations) return; const p = 1600, base = Math.floor((document.timeline.currentTime || 0) / p) * p; document.getAnimations().forEach(a => { try { a.startTime = base; } catch (_) {} }); }
  let atual = null;

  // Depois do login: abre só se a configuração inicial ainda não foi concluída. Falha de rede ou banco sem a tabela = não abre.
  async function talvez(session, api, op) {
    if (atual || !session) return;
    try {
      const r = await api('POST', RPC, {}, session.access_token); const row = Array.isArray(r) ? r[0] : r;
      if (!row || !row.user_id || row.onboarding_concluido_em) return;
      // Um aviso de cada vez: se outro diálogo estiver aberto (ex.: oferta de Face ID), espera ele fechar.
      for (let d; (d = document.querySelector('dialog[open]'));) await new Promise(res => d.addEventListener('close', res, { once: true }));
      if (!atual) abrir(session, api, Object.assign({ row }, op || {}));
    } catch (_) {}
  }
  function fechar() { if (atual) atual.fechar(); }

  function abrir(session, api, op) {
    if (atual) return; op = op || {}; garantirCss();
    const req = (m, u, b, x) => api(m, u, b, session.access_token, x);
    const raiz = el('div', null, 'ob'); raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-label', 'Configuração inicial');
    const caixa = el('div', null, 'ob-caixa');
    const topo = el('div', null, 'ob-topo'), voltar = btn(null, 'ob-icone'), barra = el('div', null, 'ob-barra'), fill = el('i'), conta = el('span', '', 'ob-conta'), sair = btn(null, 'ob-icone');
    voltar.append(icone('voltar')); voltar.setAttribute('aria-label', 'Voltar'); sair.append(icone('fechar')); sair.setAttribute('aria-label', 'Terminar depois');
    barra.setAttribute('role', 'progressbar'); barra.setAttribute('aria-valuemin', '0'); barra.setAttribute('aria-valuemax', '100'); barra.setAttribute('aria-label', 'Progresso'); barra.append(fill);
    topo.append(voltar, barra, conta, sair);
    const palco = el('div', null, 'ob-palco'), rodape = el('div', null, 'ob-rodape');
    const aviso = el('p', '', 'small ob-aviso'); aviso.setAttribute('role', 'status');
    const principal = btn('Continuar', 'btn lime grande ob-principal'), pular = btn('Pular esta pergunta', 'ob-pular');
    rodape.append(aviso, principal, pular);
    caixa.append(topo, palco, rodape); raiz.append(caixa);
    const esq = el('div', null, 'ob-tela ob-esq'); esq.setAttribute('aria-busy', 'true'); esq.append(el('div', null, 'esq ob-esq-t'), el('div', null, 'esq ob-esq-p'), el('div', null, 'esq ob-esq-b'), el('div', null, 'esq ob-esq-b'), el('div', null, 'esq ob-esq-b'));
    palco.append(esq); principal.hidden = true; pular.hidden = true; voltar.disabled = true;
    document.body.append(raiz); document.documentElement.classList.add('ob-trava'); sincronizar();
    const anteriorFoco = document.activeElement;
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); terminarDepois(); } };
    raiz.addEventListener('keydown', onKey);
    let r = {}, perfil = null, passo = 'boas_vindas', ant = null, catalogo = [], buscaOk = false, confirmado = false, importado = null, ocupado = false;
    const opts = () => ({ piloto: !!op.piloto, semPortais: !catalogo.length });
    const fecharTudo = () => { raiz.classList.add('ob-sai'); document.documentElement.classList.remove('ob-trava'); setTimeout(() => raiz.remove(), reduzido() ? 0 : 320); atual = null; try { anteriorFoco && anteriorFoco.focus && anteriorFoco.focus({ preventScroll: true }); } catch (_) {} };
    atual = { fechar: fecharTudo };

    // ---------- carregar (em paralelo) ----------
    async function carregar() {
      const [row, rev, cat, probe] = await Promise.allSettled([
        op.row ? Promise.resolve(op.row) : req('POST', RPC, {}).then(x => Array.isArray(x) ? x[0] : x),
        req('GET', REV + '?select=*&order=criado_em.desc,revisao.desc&limit=1'),
        req('GET', '/rest/v1/talent_portais_catalogo?select=codigo,nome,ativo,busca,inscricao&order=nome.asc'),
        req('GET', REV + '?select=portais,termos_personalizados&limit=0')]);
      if (!atual) return;
      if (row.status !== 'fulfilled' || !row.value || !row.value.user_id || rev.status !== 'fulfilled') {
        palco.replaceChildren(); const t = el('div', null, 'ob-tela'); t.append(el('h1', 'Não foi possível abrir agora'), el('p', 'Verifique a conexão e tente de novo.', 'ob-dica'));
        const de_novo = btn('Tentar de novo', 'btn lime grande', () => { palco.replaceChildren(esq); carregar(); }), depois = btn('Agora não', 'ob-pular', fecharTudo);
        t.append(de_novo, depois); palco.append(t); return;
      }
      ant = Array.isArray(rev.value) ? rev.value[0] || null : null;
      if (cat.status === 'fulfilled' && Array.isArray(cat.value)) catalogo = cat.value.filter(c => c && c.codigo && c.ativo !== false && c.busca !== false);
      buscaOk = probe.status === 'fulfilled' && Array.isArray(probe.value);
      const linha = row.value;
      perfil = window.TalentProfile && window.TalentProfile.proDeLinha ? window.TalentProfile.proDeLinha(linha) : Object.assign(D().PERFIL_VAZIO(), linha);
      if (!perfil.nome_exibicao) perfil.nome_exibicao = (ant && ant.nome) || session.nome || '';
      const salvas = linha.onboarding_respostas && typeof linha.onboarding_respostas === 'object' ? linha.onboarding_respostas : {};
      if (op.refazer || !Object.keys(salvas).length) { r = D().respostasDeRevisao(ant, perfil); if (perfil.area_principal) r.area = perfil.area_principal; }
      else r = Object.assign({}, salvas);
      confirmado = !!linha.onboarding_concluido_em || !!r._confirmado;
      passo = op.refazer ? 'boas_vindas' : D().retomar(r, linha.onboarding_passo || 'boas_vindas', opts());
      mostrar(passo, 'frente');
    }

    // ---------- salvar a cada passo (sem travar a tela) ----------
    let fila = Promise.resolve(), falhou = false;
    function salvarPasso() {
      const corpo = { user_id: session.user_id, onboarding_passo: passo, onboarding_respostas: Object.assign({}, r, { _confirmado: confirmado || undefined }) };
      if (confirmado) Object.assign(corpo, D().perfilParaGravar(perfil));
      fila = fila.then(() => req('POST', PRO + '?on_conflict=user_id', corpo, { Prefer: 'resolution=merge-duplicates,return=minimal' }))
        .then(() => { falhou = false; }, () => { falhou = true; });
      return fila;
    }
    function terminarDepois() { if (ocupado) return; salvarPasso(); fecharTudo(); }
    sair.onclick = terminarDepois;

    // ---------- navegação ----------
    function ir(novo, dir) { passo = novo; aviso.textContent = ''; salvarPasso(); mostrar(novo, dir); }
    function avancar() {
      const erro = D().validarPasso(passo, r, perfil);
      if (erro) { aviso.className = 'small erro ob-aviso'; aviso.textContent = erro; return; }
      ir(D().proximo(r, passo, opts()), 'frente');
    }
    voltar.onclick = () => { const a = D().anterior(r, passo, opts()); if (a) ir(a, 'volta'); };
    function progresso() {
      const g = D().progresso(r, passo, opts());
      fill.style.transform = 'scaleX(' + Math.max(0.04, g.fracao) + ')';
      barra.setAttribute('aria-valuenow', String(Math.round(g.fracao * 100)));
      conta.textContent = passo === 'pronto' ? 'Pronto' : g.atual + ' de ' + g.total;
      voltar.disabled = !D().anterior(r, passo, opts());
    }
    const primeiro = () => String(perfil.nome_exibicao || session.nome || '').trim().split(/\s+/)[0] || '';
    function opcao(titulo, sub, marcado, fn, ic) {
      const b = btn(null, 'ob-op'); b.setAttribute('aria-pressed', String(!!marcado));
      if (ic) { const i = el('span', null, 'ob-op-ic'); i.append(icone(ic)); b.append(i); }
      const t = el('span', null, 'ob-op-txt'); t.append(el('strong', titulo)); if (sub) t.append(el('small', sub)); b.append(t);
      b.onclick = () => fn(b); return b;
    }
    // Escolha única: marca, espera um instante para a pessoa ver, e segue.
    const escolheESegue = (grupo, b, fn) => { grupo.querySelectorAll('.ob-op,.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); fn(); setTimeout(avancar, reduzido() ? 0 : 180); };

    function mostrar(p, dir) {
      const tela = el('section', null, 'ob-tela'), h = el('h1'), dica = el('p', '', 'ob-dica');
      h.tabIndex = -1; tela.append(h);
      principal.hidden = false; principal.disabled = false; principal.textContent = 'Continuar'; principal.onclick = avancar;
      pular.hidden = !D().podePular(p); pular.onclick = null;
      aviso.className = 'small ob-aviso';
      const corpo = el('div', null, 'ob-corpo');
      const R = D();
      switch (p) {
        case 'boas_vindas': {
          const m = el('img', null, 'ob-marca pulsa'); m.src = '../marca/simbolo.svg'; m.alt = ''; tela.prepend(m);
          h.textContent = primeiro() ? 'Oi, ' + primeiro() + '!' : 'Boas-vindas ao Talent';
          dica.textContent = op.refazer ? 'Vamos rever suas respostas. O que você já tinha vem marcado.' : 'Vamos deixar a busca de vagas com a sua cara. Leva uns 2 minutos.';
          principal.textContent = 'Começar';
          break;
        }
        case 'comecar': {
          h.textContent = 'Como quer começar?'; dica.textContent = 'Você confere tudo antes de salvar.';
          const g = el('div', null, 'ob-ops');
          for (const [v, t, s, ic] of [['curriculo', 'Importar meu currículo', 'PDF do seu aparelho', 'pdf'], ['linkedin', 'Importar do LinkedIn', 'PDF do perfil ou texto copiado', 'in'], ['zero', 'Preencher do zero', 'Respondo algumas perguntas', 'zero']])
            g.append(opcao(t, s, r.comecar === v, b => escolheESegue(g, b, () => { r.comecar = v; }), ic));
          corpo.append(g); principal.hidden = !r.comecar;
          pular.onclick = () => { r.comecar = 'zero'; avancar(); };
          break;
        }
        case 'importar': {
          h.textContent = r.comecar === 'linkedin' ? 'Traga seu perfil do LinkedIn' : 'Traga seu currículo';
          dica.textContent = 'Lemos o arquivo aqui mesmo e mostramos o que encontramos.';
          const box = el('div', null, 'ob-import'); corpo.append(box);
          UI().importador(box, { fonte: r.comecar === 'linkedin' ? 'linkedin' : 'curriculo', rotuloUsar: 'Usar estes dados', usar: (a, u) => { perfil = R.mesclar(perfil, a, u); importado = a; avancar(); } });
          principal.hidden = true; pular.textContent = 'Pular e preencher do zero'; pular.onclick = () => ir('quem', 'frente');
          break;
        }
        case 'quem': {
          h.textContent = importado ? 'Confira quem você é' : 'Quem é você?';
          dica.textContent = importado ? 'Trouxemos do seu arquivo. Ajuste o que precisar.' : 'Só o básico. O resto você completa depois no Perfil.';
          const campo = (k, rotulo, o) => {
            const lab = el('label', null, 'tp-label' + (o && o.opcoes ? ' tp-select' : '')), cab = el('span', null, 'pf-cab'), v = el(o && o.opcoes ? 'select' : 'input', null, 'campo');
            cab.append(el('span', rotulo)); const sel = UI().selo(perfil.origem[k]); if (sel) cab.append(sel);
            if (o && o.opcoes) for (const [a, b] of o.opcoes) { const x = el('option', b); x.value = a; v.append(x); }
            else { v.type = 'text'; v.maxLength = (o && o.max) || 160; if (o && o.placeholder) v.placeholder = o.placeholder; if (o && o.autocomplete) v.autocomplete = o.autocomplete; v.enterKeyHint = 'next'; }
            v.value = perfil[k] || '';
            v.addEventListener('input', () => { perfil[k] = v.value; perfil.origem[k] = 'voce'; if (sel) sel.hidden = true; });
            v.addEventListener('change', () => { perfil[k] = v.value || (o && o.opcoes ? '' : v.value); perfil.origem[k] = 'voce'; });
            lab.append(cab, v); return lab;
          };
          corpo.append(campo('nome_exibicao', 'Como quer ser chamado', { autocomplete: 'name' }), campo('titulo', 'Título profissional', { max: 220, placeholder: 'Ex.: Analista de Infraestrutura | Cloud' }));
          const duas = el('div', null, 'pf-duas pf-local'); duas.append(campo('cidade', 'Cidade', { max: 120, autocomplete: 'address-level2' }), campo('uf', 'UF', { opcoes: [['', '—'], ...R.UFS.map(u => [u, u])] })); corpo.append(duas);
          const n = [[perfil.experiencias.length, 'experiência', 'experiências'], [perfil.formacao.length, 'formação', 'formações'], [perfil.certificacoes.length, 'certificação', 'certificações'], [perfil.idiomas.length, 'idioma', 'idiomas'], [perfil.competencias.length, 'competência', 'competências']].filter(x => x[0]).map(x => x[0] + ' ' + (x[0] === 1 ? x[1] : x[2]));
          if (n.length) corpo.append(el('p', 'Também vão para o seu perfil: ' + n.join(', ') + '.', 'ob-nota'));
          principal.textContent = 'Confirmar';
          principal.onclick = () => { perfil.nome_exibicao = String(perfil.nome_exibicao || '').trim(); if (!D().validarPasso('quem', r, perfil)) confirmado = true; avancar(); };
          break;
        }
        case 'area': {
          h.textContent = 'Qual é a sua área principal?';
          const g = el('div', null, 'ob-grade'), mais = el('div', null, 'ob-grade'); mais.hidden = !r.area || R.AREAS_TI.includes(r.area);
          const marcar = (a, b) => escolheESegue(corpo, b, () => { r.area = a; perfil.area_principal = a; });
          for (const a of R.AREAS_TI) { const b = btn(a, 'chip ob-chip'); b.setAttribute('aria-pressed', String(r.area === a)); b.onclick = () => marcar(a, b); g.append(b); }
          const outra = btn('Outra área', 'chip ob-chip'); outra.setAttribute('aria-expanded', String(!mais.hidden)); outra.onclick = () => { mais.hidden = !mais.hidden; outra.setAttribute('aria-expanded', String(!mais.hidden)); }; g.append(outra);
          for (const a of R.AREAS.filter(x => !R.AREAS_TI.includes(x))) { const b = btn(a, 'chip ob-chip'); b.setAttribute('aria-pressed', String(r.area === a)); b.onclick = () => marcar(a, b); mais.append(b); }
          corpo.append(g, mais); principal.hidden = !r.area;
          break;
        }
        case 'senioridade': {
          h.textContent = 'Qual é o seu nível hoje?'; dica.textContent = 'O nível real da sua carreira. Ele vai para o seu perfil.';
          const g = el('div', null, 'ob-ops ob-ops-curtas');
          for (const v of R.NIVEIS) g.append(opcao(v, null, r.senioridade === v, b => escolheESegue(g, b, () => { r.senioridade = v; perfil.senioridade = v; r.outros_niveis = (r.outros_niveis || []).filter(x => x !== v && R.outrosNiveis(v).includes(x)); })));
          corpo.append(g); principal.hidden = !r.senioridade;
          break;
        }
        case 'outros_niveis': {
          const s = r.senioridade, viz = R.outrosNiveis(s); r.outros_niveis = (r.outros_niveis || []).filter(x => viz.includes(x));
          h.textContent = 'Também aceita vagas de outro nível?'; dica.textContent = 'Por estratégia, dá para incluir níveis vizinhos ao ' + s + '. Isso não muda o seu perfil.';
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
          h.textContent = 'De onde você sai para trabalhar?'; dica.textContent = 'Usamos para medir a distância até vagas presenciais e híbridas.';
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
          const nivel = perfil.senioridade || r.senioridade || 'Pleno', area = r.area || 'TI', sug = R.sugerirPretensao(r.area, nivel);
          h.textContent = 'Quanto quer ganhar por mês?'; dica.textContent = 'Sugestão para ' + nivel + ' em ' + area + '. Ajuste se quiser.';
          const valores = {};
          for (const reg of R.regimesDe(r)) {
            const k = reg.toLowerCase(), base = r.pretensao && r.pretensao.modo === 'faixa' && r.pretensao[k] && r.pretensao[k][0] > 0 ? r.pretensao[k] : sug[k];
            const grupo = el('div', null, 'ob-faixa'); grupo.setAttribute('role', 'group'); grupo.setAttribute('aria-label', reg); grupo.append(el('h3', reg === 'CLT' ? 'CLT (salário bruto)' : 'PJ (valor da nota)'));
            valores[k] = [];
            for (const [i, rot] of [[0, 'De'], [1, 'Até']]) {
              const lab = el('label', null, 'ob-valor'), pre = el('span', 'R$', 'ob-pre'), v = el('input', null, 'campo'); v.type = 'text'; v.inputMode = 'numeric'; v.autocomplete = 'off'; v.maxLength = 9; v.value = reais(base[i]); v.setAttribute('aria-label', reg + ' ' + rot.toLowerCase());
              v.addEventListener('blur', () => { v.value = reais(numero(v.value)); }); v.addEventListener('focus', () => { v.value = numero(v.value) ? String(numero(v.value)) : ''; });
              lab.append(el('span', rot, 'ob-rot'), pre, v); grupo.append(lab); valores[k].push(v);
            }
            corpo.append(grupo);
          }
          const calc = btn('Prefiro que o Talent calcule para cada vaga', 'ob-link', () => { r.pretensao = { modo: 'inteligente' }; avancar(); });
          corpo.append(calc);
          principal.onclick = () => { r.pretensao = { modo: 'faixa' }; for (const k of Object.keys(valores)) r.pretensao[k] = valores[k].map(v => numero(v.value)); avancar(); };
          pular.onclick = () => { r.pretensao = { modo: 'inteligente' }; avancar(); };
          break;
        }
        case 'portais': {
          h.textContent = 'Em quais sites você já tem conta?'; dica.textContent = 'O robô busca e se inscreve por eles. Dá para mudar depois.';
          const sel = new Set(Array.isArray(r.portais) ? r.portais : []), g = el('div', null, 'ob-grade');
          const rotulo = () => { principal.textContent = sel.size ? 'Continuar com ' + sel.size + (sel.size === 1 ? ' site' : ' sites') : 'Buscar em todos os sites'; };
          for (const c of catalogo) { const b = btn(c.nome || c.codigo, 'chip ob-chip'); b.setAttribute('aria-pressed', String(sel.has(c.codigo))); b.onclick = () => { sel.has(c.codigo) ? sel.delete(c.codigo) : sel.add(c.codigo); b.setAttribute('aria-pressed', String(sel.has(c.codigo))); rotulo(); }; g.append(b); }
          corpo.append(g); rotulo();
          principal.onclick = () => { r.portais = sel.size ? catalogo.map(c => c.codigo).filter(c => sel.has(c)) : null; avancar(); };
          pular.onclick = () => { r.portais = null; avancar(); };
          break;
        }
        case 'automacao': {
          h.textContent = 'Posso me inscrever sozinho nas vagas boas?';
          const g = el('div', null, 'ob-ops');
          g.append(opcao('Sim, pode se inscrever', 'Você só responde perguntas novas.', r.automacao === 'sim', b => escolheESegue(g, b, () => { r.automacao = 'sim'; })),
            opcao('Só com a minha aprovação', 'As vagas boas vão para o Match e você decide.', r.automacao === 'aprovar', b => escolheESegue(g, b, () => { r.automacao = 'aprovar'; })));
          corpo.append(g); principal.hidden = !r.automacao; pular.onclick = () => { r.automacao = 'aprovar'; avancar(); };
          break;
        }
        case 'pronto': {
          const m = el('img', null, 'ob-marca ob-marca-p pulsa'); m.src = '../marca/simbolo.svg'; m.alt = ''; tela.prepend(m);
          h.textContent = primeiro() ? 'Tudo pronto, ' + primeiro() + '!' : 'Tudo pronto!'; dica.textContent = 'Confira o que ficou configurado. Dá para mudar tudo no Perfil.';
          const pay = R.montarRevisao(ant, r, perfil, { piloto: !!op.piloto });
          const faixa = reg => pay[reg + '_min'] ? 'R$ ' + reais(pay[reg + '_min']) + ' a ' + reais(pay[reg + '_max']) : '';
          const linhas = [
            ['Seu perfil', [perfil.titulo, perfil.senioridade, perfil.area_principal].filter(Boolean).join(' · ')],
            ['Vagas', [pay.areas.join(', '), pay.niveis.join(', ')].filter(Boolean).join(' · ')],
            ['Onde', pay.modalidades.join(', ') + (pay.origem_distancia ? ' · ' + pay.origem_distancia.split(',')[0] + (pay.raio_km ? ' até ' + pay.raio_km + ' km' : '') : '')],
            ['Contratação', pay.regimes.join(' e ') + ' · ' + (pay.salario_modo === 'faixa' ? pay.regimes.map(g => g + ' ' + faixa(g.toLowerCase())).join(' · ') : 'pretensão calculada por vaga')],
            ['Sites', Array.isArray(r.portais) && r.portais.length ? catalogo.filter(c => r.portais.includes(c.codigo)).map(c => c.nome || c.codigo).join(', ') : 'Todos os sites'],
            op.piloto ? null : ['Inscrição', r.automacao === 'sim' ? 'Automática nas vagas boas' : 'Com a sua aprovação, no Match']].filter(x => x && x[1]);
          const dl = el('dl', null, 'ob-resumo'); for (const [a, b] of linhas) { const d = el('div'); d.append(el('dt', a), el('dd', b)); dl.append(d); }
          corpo.append(dl); principal.textContent = 'Começar a buscar vagas'; principal.onclick = concluir;
          break;
        }
      }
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
        const corpo = Object.assign({ user_id: session.user_id }, D().perfilParaGravar(perfil), { onboarding_passo: 'pronto', onboarding_respostas: r, onboarding_concluido_em: new Date().toISOString() });
        await req('POST', PRO + '?on_conflict=user_id', corpo, { Prefer: 'resolution=merge-duplicates,return=minimal' });
        fecharTudo();
        const t = document.getElementById('toast'); if (t) { t.textContent = 'Tudo configurado. Bora buscar vagas.'; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 2600); }
        if (op.aoTerminar) op.aoTerminar();
      } catch (_) {
        aviso.className = 'small erro ob-aviso'; aviso.textContent = 'Não foi possível salvar agora. Suas respostas estão guardadas. Tente de novo.';
        principal.textContent = 'Tentar de novo';
      } finally { ocupado = false; principal.disabled = false; }
    }
    carregar();
  }
  return { talvez, abrir, fechar, aberto: () => !!atual };
})();
