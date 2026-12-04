/* DASSH Talent — app web do assinante (celular primeiro).
   Lê o retrato cifrado publicado pelo agente local (repositório dassh-talent-dados) e abre só neste aparelho.
   A senha deriva a chave (PBKDF2-SHA256) e o AES-256-GCM decifra no navegador.
   Segurança (mesmas regras da auditoria do DASSH Code):
   - a senha NUNCA é guardada; "manter conectado" guarda só a chave derivada como CryptoKey NÃO extraível no IndexedDB;
   - tudo que vem dos dados entra na tela por esc() (sem HTML cru), links só http(s), CSP fechada no index.html. */
(() => {
  'use strict';
  const DADOS = '/dassh-talent-dados/painel.enc.json';
  const STATUS = '/dassh-talent-dados/status.json';
  const MODO_LS = 'dassh-talent:modo';
  const ULTIMO_LS = 'dassh-talent:ultimo';
  const DICA_LS = 'dassh-talent:dica-instalar';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const linkSeguro = u => /^https?:\/\//i.test(u || '') ? u : '';
  const raiz = $('#raiz');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let env = null, dados = null, publicado = null, chave = null, filtro = 'ativas', busca = '', limite = 40;

  // ---------- batida do coração: todas as animações contínuas na mesma fase ----------
  function sincronizar() {
    if (!document.getAnimations) return;
    const p = 1600, agora = document.timeline.currentTime || 0, base = Math.floor(agora / p) * p;
    document.getAnimations().forEach(a => { try { a.startTime = base; } catch (_) {} });
  }
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
  function veu(on) {
    let v = $('#veu');
    if (on) {
      if (!v) { v = document.createElement('div'); v.id = 'veu'; v.className = 'veu'; v.innerHTML = '<img class="pulsa" src="../marca/simbolo.svg" alt=""><span>Abrindo com segurança…</span>'; document.body.append(v); }
      v.classList.remove('sai'); sincronizar();
    } else if (v) { v.classList.add('sai'); setTimeout(() => v.remove(), 340); }
  }

  // ---------- cofre do aparelho: CryptoKey não extraível no IndexedDB ----------
  function idb() {
    return new Promise((ok, erro) => {
      const r = indexedDB.open('dassh-talent', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('chaves');
      r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
    });
  }
  async function cofre(op, valor) {
    try {
      const db = await idb();
      return await new Promise((ok, erro) => {
        const st = db.transaction('chaves', op === 'ler' ? 'readonly' : 'readwrite').objectStore('chaves');
        const r = op === 'ler' ? st.get('k') : op === 'gravar' ? st.put(valor, 'k') : st.delete('k');
        r.onsuccess = () => ok(r.result || null); r.onerror = () => erro(r.error);
      });
    } catch (_) { return null; }   // navegação privada sem IndexedDB: só não lembra
  }

  // ---------- cripto ----------
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function derivar(senha, e) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(e.sal), iterations: e.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }
  async function abrir(e, k) {
    const bruto = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv), additionalData: new TextEncoder().encode(e.aad) }, k, b64(e.dados));
    const txt = await new Response(new Blob([bruto]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    return JSON.parse(txt);
  }
  async function baixar() {
    const r = await fetch(DADOS + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('O arquivo de dados não respondeu (' + r.status + ').');
    return r.json();
  }

  // ---------- tempo ----------
  function haQuanto(iso) {
    if (!iso) return '';
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return 'agora'; if (m < 60) return `há ${m} min`;
    const h = Math.round(m / 60); if (h < 36) return `há ${h} h`;
    return `há ${Math.round(h / 24)} dias`;
  }
  const dataCurta = iso => { if (!iso) return ''; const d = new Date(iso); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };

  // ---------- entrada: arte cheia em cima, formulário embaixo ----------
  const ETAPAS = ['Radar', 'Triagem', 'Aprovação', 'Candidatura', 'Retorno', 'Entrevista'];
  function telaEntrada(msg = '') {
    document.body.classList.remove('fundador', 'dentro');
    const ult = localStorage.getItem(ULTIMO_LS);
    const fita = [...ETAPAS, ...ETAPAS, ...ETAPAS, ...ETAPAS].map(n => `<span class="${n === 'Aprovação' ? 'voce' : ''}">${n === 'Aprovação' ? 'Aprovação · você' : n}</span>`).join('');
    raiz.innerHTML = `
    <main class="entrada">
      <div class="arte" aria-hidden="true">
        <div class="brilho"></div>
        <div class="colunas">${[34, 52, 44, 70, 60, 86, 74, 100].map((h, i) => `<i style="height:${h}%" class="${i === 7 ? 'lime' : ''}"></i>`).join('')}</div>
        <img class="simb pulsa" src="../marca/simbolo.svg" alt="">
        <div class="fita">${fita}</div>
      </div>
      <div class="lado">
        <form class="form" id="f" autocomplete="on">
          <span class="marca"><img src="../marca/simbolo.svg" alt=""><span>DASSH<small>TALENT</small></span></span>
          <h1>Entrar</h1>
          ${ult ? `<span class="selo-ultimo">último acesso neste aparelho: ${esc(dataCurta(ult))}</span>` : `<div class="faint">Sua busca de emprego, com os agentes trabalhando por você.</div>`}
          <input type="text" name="username" value="assinante" autocomplete="username" hidden>
          <label class="rot" for="senha">Senha de acesso</label>
          <div class="campo-senha"><input class="campo" id="senha" type="password" name="password" autocomplete="current-password" required enterkeyhint="go">
            <button type="button" class="ver" id="ver" aria-label="Mostrar senha" aria-pressed="false">ver</button></div>
          <label class="linha-ck"><input type="checkbox" id="lembrar" checked> Manter conectado neste aparelho</label>
          <div class="erro" id="erro" role="alert">${esc(msg)}</div>
          <button class="btn ink grande" type="submit">Entrar</button>
          <p class="nota">A senha não sai deste aparelho e não fica guardada. Os dados chegam cifrados e só abrem aqui.</p>
        </form>
        <div class="rodape">Ao entrar você concorda com os <a href="../../termos/">Termos</a> e a <a href="../../privacidade/">Privacidade</a>. <a href="../">Conheça o Talent</a></div>
      </div>
    </main>`;
    sincronizar();
    if (!ios) $('#senha').focus();
    $('#ver').onclick = () => { const s = $('#senha'), v = s.type === 'password'; s.type = v ? 'text' : 'password'; $('#ver').textContent = v ? 'ocultar' : 'ver'; $('#ver').setAttribute('aria-pressed', v); };
    $('#f').addEventListener('submit', async ev => {
      ev.preventDefault();
      const s = $('#senha').value; if (!s.trim()) return;
      veu(true);
      try { await entrarComSenha(s.trim(), $('#lembrar').checked); }
      catch (e) { veu(false); $('#erro').textContent = e.name === 'OperationError' ? 'Senha incorreta. Confira e tente de novo.' : (e.message || 'Não deu para abrir.'); $('#senha').select(); }
    });
  }

  function telaFalha(msg) {
    veu(false);
    raiz.innerHTML = `<div class="falha"><img class="pulsa" src="../marca/simbolo.svg" alt="" width="64" height="64"><h1 style="font-size:26px">Sem conexão com os dados</h1>
      <p class="faint">${esc(msg)}</p><button class="btn ink" id="denovo">Tentar de novo</button></div>`;
    sincronizar();
    $('#denovo').onclick = iniciar;
  }

  async function entrarComSenha(senha, lembrar) {
    env = env || await baixar();
    const k = await derivar(senha, env);
    dados = await abrir(env, k);           // senha errada falha aqui (OperationError) e nada é guardado
    chave = k;
    if (lembrar) await cofre('gravar', { k, sal: env.sal, iter: env.iter }); else await cofre('apagar');
    entrou();
  }
  function entrou() {
    publicado = env.publicado;
    localStorage.setItem(ULTIMO_LS, new Date().toISOString());
    montar(); veu(false);
  }

  const contar = st => (dados.candidaturas || []).filter(c => c.estagio === st).length;

  // ---------- painel ----------
  function montar() {
    const fund = localStorage.getItem(MODO_LS) === 'fundador';
    document.body.classList.add('dentro');
    document.body.classList.toggle('fundador', fund);
    const r = dados.resumo, st = r.stages || {};
    const nAc = (dados.acoes || []).length;
    raiz.innerHTML = `
    <header class="topo"><div class="cont">
      <a class="marca" href="#inicio" aria-label="DASSH Talent – início"><img class="pulsa" src="../marca/simbolo.svg" alt=""><span>DASSH<small>TALENT</small></span></a>
      <span class="esp"></span>
      <span class="selo" id="selo"><i></i><span id="selo-t"></span></span>
      <button class="btn modo" id="modo" aria-pressed="${fund}" title="Ver os dados de desenvolvimento do produto">${fund ? 'Fundador ✓' : 'Fundador'}</button>
      <button class="btn so-largo" id="sair" title="Sair deste aparelho">Sair</button>
    </div></header>
    <main class="cont" id="conteudo">
      <div id="inicio" class="ancora"></div>
      <h1>Sua busca agora</h1>
      <div class="faint">${esc(r.sent)} candidaturas enviadas em ${esc(r.companies)} empresas.</div>
      <div id="dica"></div>
      <div class="kpis">
        <div class="kpi top"><b>${esc(r.sent)}</b><span>candidaturas enviadas</span></div>
        <div class="kpi"><b>${esc(st.analise || 0)}</b><span>em análise</span></div>
        <div class="kpi"><b>${esc(st.avancou || 0)}</b><span>avançaram de etapa</span></div>
        <a class="kpi" href="#fazer"><b>${nAc}</b><span>coisas para você fazer</span></a>
      </div>
      <div class="grade">
        <section class="card ink" id="fazer"><h2>Faça agora</h2><div id="acoes"></div></section>
        <section class="card"><h2>Processos que andaram</h2><div class="proc" id="proc"></div></section>
      </div>
      <section class="card" id="cands"><div class="tit-linha"><h2>Suas candidaturas</h2><button class="btn peq" id="csv" title="Baixar todas as candidaturas (CSV)">Baixar CSV</button></div>
        <div class="filtros" role="group" aria-label="Filtrar candidaturas">
          ${[['ativas', 'Em aberto'], ['avancou', 'Avançou'], ['acao', 'Ação sua'], ['encerrada', 'Encerradas'], ['todas', 'Todas']].map(([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="${filtro === k}">${l}</button>`).join('')}
          <input class="busca" id="busca" type="search" placeholder="Buscar empresa ou vaga" aria-label="Buscar empresa ou vaga" value="${esc(busca)}" enterkeyhint="search">
        </div>
        <div id="lista"></div>
      </section>
      <section class="card" id="ativ-sec"><h2>O que os agentes fizeram</h2><ul class="ativ" id="ativ"></ul></section>
      <div class="fund grade" id="fund-a">
        <section class="card"><h2>Candidaturas por dia</h2><div class="barras" id="barras"></div><div class="faint small" style="margin-top:8px">últimos dias com envio</div></section>
        <section class="card"><h2>Motor</h2><div id="motor"></div></section>
      </div>
      <section class="card fund"><h2>Diário dos agentes</h2><ul class="diario" id="diario"></ul></section>
      <div class="rodape fim">Os dados são atualizados pelo agente quando o computador está ligado; o site continua no ar com o último retrato.<br>
        <a href="../../privacidade/">Privacidade</a><a href="../../termos/">Termos</a><button class="linkbtn" id="sair2">Sair deste aparelho</button></div>
    </main>
    <nav class="abas" aria-label="Seções">
      <a href="#inicio" data-s="inicio" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>Início</a>
      <a href="#fazer" data-s="fazer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>Fazer${nAc ? `<em>${nAc}</em>` : ''}</a>
      <a href="#cands" data-s="cands"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>Vagas</a>
      <a href="#ativ-sec" data-s="ativ-sec"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>Agentes</a>
    </nav>`;
    pintarAcoes(); pintarProc(); pintarLista(); pintarAtiv(); pintarFund(); selo(); dicaInstalar(); abasVivas();
    $('#modo').onclick = () => { localStorage.setItem(MODO_LS, document.body.classList.contains('fundador') ? 'assinante' : 'fundador'); const y = scrollY; montar(); scrollTo(0, y); toast(document.body.classList.contains('fundador') ? 'Modo fundador: dados de desenvolvimento do produto' : 'Modo assinante'); };
    const sair = async () => { await cofre('apagar'); chave = null; dados = null; telaEntrada(); };
    $('#sair').onclick = sair; $('#sair2').onclick = sair;
    $('#csv').onclick = baixarCSV;
    raiz.querySelectorAll('.chip').forEach(b => b.onclick = () => { filtro = b.dataset.f; limite = 40; raiz.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b)); pintarLista(); });
    let t; $('#busca').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { busca = e.target.value; limite = 40; pintarLista(); }, 180); });
    sincronizar();
  }

  // barra de abas do celular acompanha a rolagem (marca só a seção visível)
  function abasVivas() {
    if (!('IntersectionObserver' in window)) return;
    const links = [...raiz.querySelectorAll('.abas a')];
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => a.dataset.s === e.target.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    }), { rootMargin: '-40% 0px -55% 0px' });
    ['inicio', 'fazer', 'cands', 'ativ-sec'].forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  function dicaInstalar() {
    const d = $('#dica'); if (!d || instalado() || localStorage.getItem(DICA_LS)) return;
    if (!ios && !matchMedia('(max-width:760px)').matches) return;
    d.innerHTML = `<div class="dica"><span>${ios ? 'Para abrir como app: toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.' : 'Instale como app pelo menu do navegador: <b>Instalar app</b>.'}</span><button class="btn peq" id="dica-ok">Entendi</button></div>`;
    $('#dica-ok').onclick = () => { localStorage.setItem(DICA_LS, '1'); d.innerHTML = ''; };
  }

  function baixarCSV() {
    const cols = ['id', 'data', 'empresa', 'vaga', 'portal', 'local', 'nivel', 'rotulo', 'etapa', 'situacao', 'prazo', 'pretensao', 'link'];
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const csv = '﻿' + [cols.join(';'), ...(dados.candidaturas || []).map(c => cols.map(k => q(c[k])).join(';'))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `dassh-talent-candidaturas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('CSV gerado neste aparelho');
  }

  function prazoTag(a) {
    if (a.dias == null) return '';
    if (a.dias < 0) return `<span class="tag vence">venceu</span>`;
    if (a.dias === 0) return `<span class="tag vence">hoje</span>`;
    return `<span class="tag ${a.dias <= 3 ? 'vence' : ''}">${esc(a.dias)} ${a.dias === 1 ? 'dia' : 'dias'}</span>`;
  }

  function pintarAcoes() {
    const ac = dados.acoes || [];
    $('#acoes').innerHTML = ac.length ? ac.slice(0, 8).map(a => `<div class="acao"><div style="flex:1"><b>${esc(a.titulo)}</b>
      <p>${esc(String(a.texto || '').slice(0, 220))}</p><div class="tags">${prazoTag(a)}${(a.ids || []).slice(0, 3).map(i => `<span class="tag">${esc(i)}</span>`).join('')}
      ${linkSeguro(a.link) ? `<a class="tag lime" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">Abrir</a>` : ''}</div></div></div>`).join('')
      : '<div class="faint">Nada pendente com você. Os agentes seguem trabalhando.</div>';
  }

  function pintarProc() {
    const cs = dados.candidaturas || [];
    const p = [...cs.filter(c => c.estagio === 'avancou'), ...cs.filter(c => c.estagio === 'acao')].slice(0, 12);
    $('#proc').innerHTML = p.length ? p.map(c => `<div class="pr"><div><b>${esc(c.empresa)}</b><div class="faint">${esc(c.vaga)}</div><div class="faint">${esc(c.etapa || c.situacao)}</div></div>
      <div style="text-align:right"><span class="tag ${esc(c.estagio)}">${esc(c.rotulo)}</span>${c.prazo ? `<div class="faint small" style="margin-top:6px">prazo ${esc(c.prazo)}</div>` : ''}</div></div>`).join('')
      : '<div class="vazio">Nenhum processo avançou ainda. Quando avançar, aparece aqui.</div>';
  }

  function filtrar() {
    const q = busca.trim().toLowerCase();
    return (dados.candidaturas || []).filter(c => {
      if (filtro === 'ativas' && !(c.estagio === 'analise' || c.estagio === 'avancou' || c.estagio === 'acao')) return false;
      if (filtro !== 'ativas' && filtro !== 'todas' && c.estagio !== filtro) return false;
      if (filtro === 'todas' && c.estagio === 'descartada' && !document.body.classList.contains('fundador')) return false;
      return !q || (c.empresa + ' ' + c.vaga + ' ' + c.id).toLowerCase().includes(q);
    });
  }

  function pintarLista() {
    const fund = document.body.classList.contains('fundador');
    const l = filtrar(), vis = l.slice(0, limite);
    $('#lista').innerHTML = l.length ? `<table><thead><tr><th>Empresa e vaga</th><th>Situação</th><th class="so-largo">Etapa</th><th class="so-largo">Enviada</th>${fund ? '<th class="so-largo">Pretensão</th>' : ''}</tr></thead><tbody>
      ${vis.map(c => `<tr class="linha" data-link="${esc(linkSeguro(c.link))}" tabindex="0"><td><b>${esc(c.empresa)}</b><div class="faint">${esc(c.vaga)}${fund ? ` · ${esc(c.id)}` : ''}</div><div class="faint so-estreito">${esc(String(c.etapa || c.motivo || '').slice(0, 80))}</div></td>
        <td><span class="tag ${esc(c.estagio)}">${esc(c.rotulo)}</span></td><td class="so-largo faint">${esc(String(c.etapa || c.motivo || '').slice(0, 90))}</td>
        <td class="so-largo faint mono">${esc((c.data || '').split('-').reverse().slice(0, 2).join('/'))}</td>${fund ? `<td class="so-largo faint">${esc(c.pretensao)}</td>` : ''}</tr>`).join('')}
      </tbody></table>${l.length > limite ? `<button class="btn mais" id="mais">Mostrar mais (${l.length - limite})</button>` : ''}`
      : '<div class="vazio">Nada com esse filtro.</div>';
    raiz.querySelectorAll('tr.linha').forEach(tr => {
      const ir = () => { if (tr.dataset.link) window.open(tr.dataset.link, '_blank', 'noopener,noreferrer'); };
      tr.onclick = ir; tr.onkeydown = e => { if (e.key === 'Enter') ir(); };
    });
    const m = $('#mais'); if (m) m.onclick = () => { limite += 60; pintarLista(); };
  }

  function pintarAtiv() {
    const fund = document.body.classList.contains('fundador');
    const a = (dados.atividade || []).filter(e => fund || ['candidatura enviada', 'mudança de status', 'nova pendência sua'].includes(e.o_que)).slice(0, fund ? 30 : 12);
    $('#ativ').innerHTML = a.length ? a.map(e => `<li><time>${esc(dataCurta(e.quando))}</time><span><b>${esc(e.empresa || e.agente)}</b> · ${esc(e.o_que)}${e.texto ? ` — <span class="faint">${esc(String(e.texto).slice(0, 140))}</span>` : ''}</span></li>`).join('')
      : '<li class="faint">Sem atividade recente.</li>';
  }

  function pintarFund() {
    const f = dados.fundador || {}, s = dados.resumo.series || [];
    const mx = Math.max(1, ...s.map(x => x.n));
    $('#barras').innerHTML = s.map(x => `<div style="height:${Math.round(100 * x.n / mx)}%" title="${esc(x.d)}: ${esc(x.n)}"><span>${esc(x.n)}</span></div>`).join('');
    const fila = f.fila_vagas || {};
    $('#motor').innerHTML = `<div class="proc">
      <div class="pr"><div><b>Fila de vagas</b><div class="faint">${esc(fila.total ?? '—')} vagas novas · gerada ${esc(fila.gerado || '—')}</div></div></div>
      <div class="pr"><div><b>Trava dos arquivos</b><div class="faint">${esc(f.trava?.state || '')} ${esc(f.trava?.who || '')} ${esc(f.trava?.when || '')}</div></div></div>
      <div class="pr"><div><b>Por portal</b><div class="faint">${(f.portais || []).map(([p, n]) => `${esc(p)} ${esc(n)}`).join(' · ')}</div></div></div>
      <div class="pr"><div><b>Taxa de avanço</b><div class="faint">${esc(dados.resumo.advance_rate)}% · ${contar('descartada')} vagas descartadas na triagem</div></div></div>
      ${(dados.alertas || []).length ? `<div class="pr"><div><b>Alertas</b><div class="faint">${dados.alertas.map(esc).join('<br>')}</div></div></div>` : ''}</div>`;
    $('#diario').innerHTML = (f.diario || []).map(d => `<li><b>${esc(dataCurta(d.quando))} · ${esc(d.agente)}</b><div class="faint">${esc(d.texto)}</div></li>`).join('') || '<li class="faint">Sem registros.</li>';
  }

  function selo() {
    const el = $('#selo'); if (!el) return;
    const velho = publicado && (Date.now() - new Date(publicado)) > 6 * 3600e3;
    el.classList.toggle('velho', !!velho);
    $('#selo-t').textContent = haQuanto(publicado) + (velho ? ' · PC desligado?' : '');
    el.title = 'Atualizado pelo agente ' + haQuanto(publicado);
  }

  // ---------- atualização no lugar: só baixa de novo quando o agente publicou ----------
  async function vigiar() {
    if (!dados || !chave) return;
    try {
      const s = await (await fetch(STATUS + '?t=' + Date.now(), { cache: 'no-store' })).json();
      if (s.publicado && s.publicado !== publicado) {
        const e = await baixar(); const d = await abrir(e, chave);
        env = e; dados = d; publicado = e.publicado;
        const y = scrollY; montar(); scrollTo(0, y); toast('Dados atualizados pelo agente');
      } else selo();
    } catch (_) { selo(); /* sem rede ou chave trocada: mantém o que já está na tela */ }
  }

  async function iniciar() {
    // link pronto do dono (#k=…): usa a senha uma vez, guarda só a chave e limpa o endereço
    const h = new URLSearchParams(location.hash.slice(1));
    const doLink = h.get('k'); if (doLink) history.replaceState(null, '', location.pathname);
    const antiga = localStorage.getItem('dassh-talent:k'); if (antiga) localStorage.removeItem('dassh-talent:k');   // a versão 1 guardava a senha: migra e apaga
    try { env = await baixar(); } catch (e) { return telaFalha(e.message || 'Verifique a internet.'); }
    const senha = doLink || antiga;
    if (senha) {
      veu(true);
      try { return await entrarComSenha(senha, true); } catch (_) { veu(false); return telaEntrada('Entre com a senha de acesso.'); }
    }
    const guardada = await cofre('ler');
    if (!guardada) return telaEntrada();
    if (guardada.sal !== env.sal || guardada.iter !== env.iter) { await cofre('apagar'); return telaEntrada('A chave de acesso mudou. Entre de novo.'); }
    veu(true);
    try { dados = await abrir(env, guardada.k); chave = guardada.k; entrou(); }
    catch (_) { veu(false); await cofre('apagar'); telaEntrada('A senha mudou. Entre de novo.'); }
  }

  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  setInterval(vigiar, 120000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) vigiar(); });
  iniciar();
})();
