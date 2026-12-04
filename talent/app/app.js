/* DASSH Talent — app web do assinante.
   Lê o retrato cifrado publicado pelo agente local (repositório dassh-talent-dados) e abre só neste aparelho:
   a senha deriva a chave (PBKDF2-SHA256) e o AES-256-GCM decifra no navegador. Nada sai daqui. */
(() => {
  'use strict';
  const DADOS = '/dassh-talent-dados/painel.enc.json';
  const STATUS = '/dassh-talent-dados/status.json';
  const CHAVE_LS = 'dassh-talent:k';
  const MODO_LS = 'dassh-talent:modo';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const linkSeguro = u => /^https?:\/\//i.test(u || '') ? u : '';
  const raiz = $('#raiz');
  let env = null, dados = null, publicado = null, filtro = 'ativas', busca = '', limite = 40;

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
      if (!v) { v = document.createElement('div'); v.id = 'veu'; v.className = 'veu'; v.innerHTML = '<img class="pulsa" src="../marca/simbolo.svg" alt="Abrindo">'; document.body.append(v); }
      v.classList.remove('sai'); sincronizar();
    } else if (v) { v.classList.add('sai'); setTimeout(() => v.remove(), 340); }
  }

  // ---------- cripto ----------
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function abrir(e, senha) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
    const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(e.sal), iterations: e.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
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

  // ---------- telas ----------
  function telaEntrada(msg = '') {
    document.body.classList.remove('fundador');
    raiz.innerHTML = `
    <main class="entrada">
      <div class="arte" aria-hidden="true">
        <svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice">
          <defs><radialGradient id="gl" cx="78%" cy="8%" r="80%"><stop offset="0" stop-color="#C2F86C" stop-opacity=".42"/><stop offset=".6" stop-color="#C2F86C" stop-opacity="0"/></radialGradient></defs>
          <rect width="800" height="400" fill="#141414"/><rect width="800" height="400" fill="url(#gl)"/>
          ${Array.from({ length: 9 }, (_, i) => `<rect x="${60 + i * 80}" y="${300 - [40, 90, 60, 140, 110, 180, 150, 220, 260][i]}" width="44" height="${[40, 90, 60, 140, 110, 180, 150, 220, 260][i]}" rx="12" fill="${i === 8 ? '#C2F86C' : '#2B2B2B'}"/>`).join('')}
        </svg>
        <img class="simb pulsa" src="../marca/simbolo.svg" alt="">
      </div>
      <form class="form" id="f" autocomplete="on">
        <h1>DASSH Talent</h1>
        <div class="faint">Sua busca de emprego, com os agentes trabalhando por você.</div>
        <input class="campo" id="senha" type="password" name="password" autocomplete="current-password" placeholder="Senha de acesso" aria-label="Senha de acesso" required>
        <label class="linha-ck"><input type="checkbox" id="lembrar" checked> Manter conectado neste aparelho</label>
        <div class="erro" id="erro" role="alert">${esc(msg)}</div>
        <button class="btn ink" type="submit">Entrar</button>
      </form>
      <div class="rodape">Os dados chegam cifrados e só abrem neste aparelho. <a href="../">Conheça o DASSH Talent</a><a href="../../privacidade/">Privacidade</a><a href="../../termos/">Termos</a></div>
    </main>`;
    sincronizar();
    $('#senha').focus();
    $('#f').addEventListener('submit', async ev => {
      ev.preventDefault();
      const s = $('#senha').value.trim(); if (!s) return;
      veu(true);
      try { await entrar(s, $('#lembrar').checked); }
      catch (e) { veu(false); $('#erro').textContent = e.name === 'OperationError' ? 'Senha incorreta.' : (e.message || 'Não deu para abrir.'); }
    });
  }

  function telaFalha(msg) {
    veu(false);
    raiz.innerHTML = `<div class="falha"><img src="../marca/simbolo.svg" alt="" width="64" height="64"><h1 style="font-size:26px">Sem conexão com os dados</h1>
      <p class="faint">${esc(msg)}</p><button class="btn ink" id="denovo">Tentar de novo</button></div>`;
    $('#denovo').onclick = iniciar;
  }

  async function entrar(senha, lembrar) {
    env = env || await baixar();
    dados = await abrir(env, senha);
    publicado = env.publicado;
    if (lembrar) localStorage.setItem(CHAVE_LS, senha); else sessionStorage.setItem(CHAVE_LS, senha);
    montar(); veu(false);
  }

  const contar = (st) => (dados.candidaturas || []).filter(c => c.estagio === st).length;

  function montar() {
    const fund = localStorage.getItem(MODO_LS) === 'fundador';
    document.body.classList.toggle('fundador', fund);
    const r = dados.resumo, st = r.stages || {};
    raiz.innerHTML = `
    <header class="topo"><div class="cont">
      <a class="marca" href="./" aria-label="DASSH Talent – início"><img class="pulsa" src="../marca/simbolo.svg" alt=""><span>DASSH<small>TALENT</small></span></a>
      <span class="esp"></span>
      <span class="selo" id="selo" title="Quando o agente publicou o último retrato"><i></i><span id="selo-t">Atualizado ${esc(haQuanto(publicado))}</span></span>
      <button class="btn modo" id="modo" aria-pressed="${fund}" title="Ver os dados de desenvolvimento do produto">${fund ? 'Modo fundador' : 'Fundador'}</button>
      <button class="btn" id="sair" title="Sair deste aparelho">Sair</button>
    </div></header>
    <main class="cont" id="conteudo">
      <h1>Sua busca agora</h1>
      <div class="faint">${r.sent} candidaturas enviadas em ${r.companies} empresas.</div>
      <div class="kpis">
        <div class="kpi top"><b id="k-sent">${r.sent}</b><span>candidaturas enviadas</span></div>
        <div class="kpi"><b>${st.analise || 0}</b><span>em análise</span></div>
        <div class="kpi"><b>${st.avancou || 0}</b><span>avançaram de etapa</span></div>
        <div class="kpi"><b>${(dados.acoes || []).length}</b><span>coisas para você fazer</span></div>
      </div>
      <div class="grade">
        <section class="card ink"><h2>Faça agora</h2><div id="acoes"></div></section>
        <section class="card"><h2>Processos que andaram</h2><div class="proc" id="proc"></div></section>
      </div>
      <section class="card"><h2>Suas candidaturas</h2>
        <div class="filtros" role="group" aria-label="Filtrar candidaturas">
          ${[['ativas', 'Em aberto'], ['avancou', 'Avançou'], ['acao', 'Ação sua'], ['encerrada', 'Encerradas'], ['todas', 'Todas']].map(([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="${filtro === k}">${l}</button>`).join('')}
          <input class="busca" id="busca" type="search" placeholder="Buscar empresa ou vaga" aria-label="Buscar empresa ou vaga" value="${esc(busca)}">
        </div>
        <div id="lista"></div>
      </section>
      <section class="card"><h2>O que os agentes fizeram</h2><ul class="ativ" id="ativ"></ul></section>
      <div class="fund grade" id="fund-a">
        <section class="card"><h2>Candidaturas por dia</h2><div class="barras" id="barras"></div><div class="faint small" style="margin-top:8px">últimos dias com envio</div></section>
        <section class="card"><h2>Motor</h2><div id="motor"></div></section>
      </div>
      <section class="card fund"><h2>Diário dos agentes</h2><ul class="diario" id="diario"></ul></section>
      <div class="rodape" style="padding-top:12px">DASSH Talent · os dados são atualizados pelo agente quando o computador está ligado; o site continua no ar com o último retrato.</div>
    </main>`;
    pintarAcoes(); pintarProc(); pintarLista(); pintarAtiv(); pintarFund(); selo();
    $('#modo').onclick = () => { localStorage.setItem(MODO_LS, document.body.classList.contains('fundador') ? 'assinante' : 'fundador'); montar(); toast(document.body.classList.contains('fundador') ? 'Modo fundador: dados de desenvolvimento do produto' : 'Modo assinante'); };
    $('#sair').onclick = () => { localStorage.removeItem(CHAVE_LS); sessionStorage.removeItem(CHAVE_LS); dados = null; telaEntrada(); };
    raiz.querySelectorAll('.chip').forEach(b => b.onclick = () => { filtro = b.dataset.f; limite = 40; raiz.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b)); pintarLista(); });
    let t; $('#busca').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { busca = e.target.value; limite = 40; pintarLista(); }, 180); });
    sincronizar();
  }

  function prazoTag(a) {
    if (a.dias == null) return '';
    if (a.dias < 0) return `<span class="tag vence">venceu</span>`;
    if (a.dias === 0) return `<span class="tag vence">hoje</span>`;
    return `<span class="tag ${a.dias <= 3 ? 'vence' : ''}">${a.dias} ${a.dias === 1 ? 'dia' : 'dias'}</span>`;
  }

  function pintarAcoes() {
    const ac = dados.acoes || [];
    $('#acoes').innerHTML = ac.length ? ac.slice(0, 8).map(a => `<div class="acao"><div style="flex:1"><b>${esc(a.titulo)}</b>
      <p>${esc(a.texto).slice(0, 220)}</p><div style="display:flex;gap:8px;flex-wrap:wrap">${prazoTag(a)}${(a.ids || []).slice(0, 3).map(i => `<span class="tag">${esc(i)}</span>`).join('')}
      ${linkSeguro(a.link) ? `<a class="tag lime" href="${esc(a.link)}" target="_blank" rel="noopener">Abrir</a>` : ''}</div></div></div>`).join('')
      : '<div class="faint">Nada pendente com você. Os agentes seguem trabalhando.</div>';
  }

  function pintarProc() {
    const cs = dados.candidaturas || [];
    const p = [...cs.filter(c => c.estagio === 'avancou'), ...cs.filter(c => c.estagio === 'acao')].slice(0, 12);
    $('#proc').innerHTML = p.length ? p.map(c => `<div class="pr"><div><b>${esc(c.empresa)}</b><div class="faint">${esc(c.vaga)}</div><div class="faint">${esc(c.etapa || c.situacao)}</div></div>
      <div style="text-align:right">${`<span class="tag ${c.estagio}">${esc(c.rotulo)}</span>`}${c.prazo ? `<div class="faint small" style="margin-top:6px">prazo ${esc(c.prazo)}</div>` : ''}</div></div>`).join('')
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
      ${vis.map(c => `<tr class="linha" data-link="${esc(linkSeguro(c.link))}"><td><b>${esc(c.empresa)}</b><div class="faint">${esc(c.vaga)}${fund ? ` · ${esc(c.id)}` : ''}</div></td>
        <td><span class="tag ${c.estagio}">${esc(c.rotulo)}</span></td><td class="so-largo faint">${esc(c.etapa || c.motivo).slice(0, 90)}</td>
        <td class="so-largo faint mono">${esc((c.data || '').split('-').reverse().slice(0, 2).join('/'))}</td>${fund ? `<td class="so-largo faint">${esc(c.pretensao)}</td>` : ''}</tr>`).join('')}
      </tbody></table>${l.length > limite ? `<button class="btn mais" id="mais">Mostrar mais (${l.length - limite})</button>` : ''}`
      : '<div class="vazio">Nada com esse filtro.</div>';
    raiz.querySelectorAll('tr.linha').forEach(tr => tr.onclick = () => { if (tr.dataset.link) window.open(tr.dataset.link, '_blank', 'noopener'); });
    const m = $('#mais'); if (m) m.onclick = () => { limite += 60; pintarLista(); };
  }

  function pintarAtiv() {
    const fund = document.body.classList.contains('fundador');
    const a = (dados.atividade || []).filter(e => fund || ['candidatura enviada', 'mudança de status', 'nova pendência sua'].includes(e.o_que)).slice(0, fund ? 30 : 12);
    $('#ativ').innerHTML = a.length ? a.map(e => `<li><time>${esc(dataCurta(e.quando))}</time><span><b>${esc(e.empresa || e.agente)}</b> · ${esc(e.o_que)}${e.texto ? ` — <span class="faint">${esc(e.texto).slice(0, 140)}</span>` : ''}</span></li>`).join('')
      : '<li class="faint">Sem atividade recente.</li>';
  }

  function pintarFund() {
    const f = dados.fundador || {}, s = dados.resumo.series || [];
    const mx = Math.max(1, ...s.map(x => x.n));
    $('#barras').innerHTML = s.map(x => `<div style="height:${Math.round(100 * x.n / mx)}%" title="${esc(x.d)}: ${x.n}"><span>${x.n}</span></div>`).join('');
    const fila = f.fila_vagas || {};
    $('#motor').innerHTML = `<div class="proc">
      <div class="pr"><div><b>Fila de vagas</b><div class="faint">${esc(fila.total ?? '—')} vagas novas · gerada ${esc(fila.gerado || '—')}</div></div></div>
      <div class="pr"><div><b>Trava dos arquivos</b><div class="faint">${esc(f.trava?.state || '')} ${esc(f.trava?.who || '')} ${esc(f.trava?.when || '')}</div></div></div>
      <div class="pr"><div><b>Por portal</b><div class="faint">${(f.portais || []).map(([p, n]) => `${esc(p)} ${n}`).join(' · ')}</div></div></div>
      <div class="pr"><div><b>Taxa de avanço</b><div class="faint">${esc(dados.resumo.advance_rate)}% · ${contar('descartada')} vagas descartadas na triagem</div></div></div>
      ${(dados.alertas || []).length ? `<div class="pr"><div><b>Alertas</b><div class="faint">${dados.alertas.map(esc).join('<br>')}</div></div></div>` : ''}</div>`;
    $('#diario').innerHTML = (f.diario || []).map(d => `<li><b>${esc(dataCurta(d.quando))} · ${esc(d.agente)}</b><div class="faint">${esc(d.texto)}</div></li>`).join('') || '<li class="faint">Sem registros.</li>';
  }

  function selo() {
    const el = $('#selo'); if (!el) return;
    const velho = publicado && (Date.now() - new Date(publicado)) > 6 * 3600e3;
    el.classList.toggle('velho', !!velho);
    $('#selo-t').textContent = 'Atualizado ' + haQuanto(publicado) + (velho ? ' · computador desligado?' : '');
  }

  // ---------- atualização no lugar: só busca de novo quando o agente publicou ----------
  async function vigiar() {
    try {
      const s = await (await fetch(STATUS + '?t=' + Date.now(), { cache: 'no-store' })).json();
      if (dados && s.publicado && s.publicado !== publicado) {
        const k = localStorage.getItem(CHAVE_LS) || sessionStorage.getItem(CHAVE_LS);
        const e = await baixar(); const d = await abrir(e, k);
        env = e; dados = d; publicado = e.publicado;
        const y = scrollY; montar(); scrollTo(0, y); toast('Dados atualizados pelo agente');
      } else selo();
    } catch (_) { /* sem rede: mantém o que já está na tela */ }
  }

  async function iniciar() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get('k')) { localStorage.setItem(CHAVE_LS, h.get('k')); history.replaceState(null, '', location.pathname); }
    const k = localStorage.getItem(CHAVE_LS) || sessionStorage.getItem(CHAVE_LS);
    try { env = await baixar(); } catch (e) { return telaFalha(e.message || 'Verifique a internet.'); }
    if (!k) return telaEntrada();
    veu(true);
    try { await entrar(k, !!localStorage.getItem(CHAVE_LS)); }
    catch (e) { veu(false); localStorage.removeItem(CHAVE_LS); telaEntrada(e.name === 'OperationError' ? 'A senha mudou. Entre de novo.' : ''); }
  }

  setInterval(vigiar, 120000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) vigiar(); });
  iniciar();
})();
