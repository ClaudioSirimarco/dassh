// DASSH Back-office: navegação lateral nasce uma vez; trocar de tela troca só o conteúdo e descarta respostas atrasadas.
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hora = (iso) => (iso ? iso.replace("T", " ").slice(5, 16) : "—");
const conteudo = $("#conteudo");
let vez = 0;            // cada troca de tela incrementa; resposta com vez antiga é descartada
let telaAtual = "";
let relogio = null;
const pendentes = new Set();

// ---------------------------------------------------------------- batida do coração: tudo na mesma fase
function alinhar() {
  const p = 1600;
  document.getAnimations().forEach((a) => { try { a.startTime = Math.floor(document.timeline.currentTime / p) * p; } catch (e) { /* sem suporte */ } });
}

// No GitHub Pages (homologação) a página fala com o back-office local deste PC; servido pelo próprio servidor, usa o mesmo endereço.
const BASE = /github\.io$/.test(location.hostname) ? (localStorage.getItem("bo_base") || "http://127.0.0.1:8792") : "";
// Sessão: todo /api/ exige login (mesma conta do Estúdio; só o dono). Sem sessão, a tela de entrar toma tudo.
let token = localStorage.getItem("bo_token") || "";
class SemSessao extends Error {}
async function api(url, opcoes = {}) {
  const r = await fetch(BASE + url, { cache: "no-store", ...opcoes,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(opcoes.headers || {}) } });
  if (r.status === 401 && url !== "/api/entrar") { sairLocal(); throw new SemSessao("Entre com sua conta para continuar."); }
  if (!r.ok) { let m = "HTTP " + r.status; try { m = (await r.json()).detail || m; } catch (e) { /* corpo não-JSON */ } throw new Error(m); }
  return r.json();
}

function sairLocal() {
  token = ""; localStorage.removeItem("bo_token");
  if (relogio) { clearInterval(relogio); relogio = null; }
  telaAtual = ""; conteudo.innerHTML = ""; delete conteudo.dataset.h;
  document.body.classList.add("fora"); $("#entrar").hidden = false;
  const ult = localStorage.getItem("bo_ultimo") || "";
  $("#ultimo").hidden = !ult; $("#ultimo-nome").textContent = ult;
  $("#e-usuario").value = ult; (ult ? $("#e-senha") : $("#e-usuario")).focus();
  $("#veu").classList.remove("on"); alinhar();
}

function dentro(eu) {
  document.body.classList.remove("fora"); $("#entrar").hidden = true;
  $("#quem-nome").textContent = eu.nome || eu.usuario; $("#quem-ini").textContent = (eu.nome || eu.usuario || "?").slice(0, 1).toUpperCase();
  mostrar(location.hash.slice(1) || "visao", true);
  if (!relogio) relogio = setInterval(() => { if (!document.hidden && token) mostrar(telaAtual); }, 10000);
}

$("#form-entrar").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const botao = $("#e-botao"), erro = $("#e-erro");
  erro.textContent = ""; botao.disabled = true; botao.textContent = "Entrando…";
  try {
    const r = await api("/api/entrar", { method: "POST", body: JSON.stringify({ usuario: $("#e-usuario").value, senha: $("#e-senha").value }) });
    token = r.token; localStorage.setItem("bo_token", token); localStorage.setItem("bo_ultimo", r.usuario.usuario);
    $("#e-senha").value = ""; $("#veu").classList.add("on"); alinhar();
    dentro(r.usuario);
  } catch (e) {
    erro.textContent = e instanceof TypeError ? "Não consegui falar com o back-office deste PC (127.0.0.1:8792). Ele está ligado?" : e.message;
  } finally { botao.disabled = false; botao.textContent = "Entrar"; }
});

$("#sair").addEventListener("click", async () => {
  try { await api("/api/sair", { method: "POST" }); } catch (e) { /* sai mesmo assim */ }
  sairLocal();
});

const esqueleto = (n = 4) => `<div class="cartao">${'<div class="esq"></div>'.repeat(n)}</div>`;
const falha = (msg) => `<div class="cartao falha"><b class="erro">Não foi possível carregar.</b> <span class="fraco">${esc(msg)}</span> <button data-acao="recarregar">Tentar de novo</button></div>`;
function trocar(html) { if (conteudo.dataset.h !== html) { const y = window.scrollY; conteudo.innerHTML = html; conteudo.dataset.h = html; window.scrollTo(0, y); alinhar(); } }

const sinal = (a) => a.sinal === "vivo" ? '<span class="selo ok">vivo</span>' : `<span class="selo erro">sem sinal${a.sinal_ha_min != null ? " há " + a.sinal_ha_min + " min" : ""}</span>`;
function estadoAgenda(g, agente) {
  if (pendentes.has(agente + ":" + g.id)) return '<span class="selo aviso">enviado ao agente…</span>';
  if (g.quarentena) return `<span class="selo erro" title="${esc(g.quarentena)}">quarentena</span>`;
  if (g.pausada) return '<span class="selo aviso">pausada</span>';
  if (!g.ativo) return '<span class="selo">desligada</span>';
  if (g.falhas_seguidas) return `<span class="selo erro">${g.falhas_seguidas} falha(s)</span>`;
  return g.ultima_ok ? '<span class="selo ok">ok</span>' : '<span class="selo">ainda não rodou</span>';
}
const evLinha = (e) => `<li><span class="fraco">${hora(e.quando)}</span> <b>${esc(e.tipo)}</b> ${esc(e.agenda)} <span class="fraco">${esc(e.motivo || e.detalhe || e.degrau || e.resultado || e.versao || "")}</span></li>`;
function linhaAgenda(g, agente, comAgente) {
  const quando = g.a_cada_min ? `a cada ${g.a_cada_min} min` : (g.horarios || []).join(", ") + ((g.dias_semana || []).length ? ` (dias ${g.dias_semana.join(",")})` : "");
  const b = (acao, rot) => `<button data-acao="cmd" data-agente="${esc(agente)}" data-agenda="${esc(g.id)}" data-cmd="${acao}">${rot}</button>`;
  return `<tr><td><b>${esc(g.descricao)}</b><div class="fraco">${esc(g.id)}${g.canal ? " · " + esc(g.canal) : ""}${g.usa_ia ? " · usa IA" : ""}${g.pesado ? " · pesada" : ""}</div>
    <details><summary class="fraco">documentação</summary><div class="fraco">${esc(g.doc || "Sem nota.")}${g.origem_windows ? "<br>Substitui: " + esc(g.origem_windows) : ""}</div></details></td>
    ${comAgente ? `<td>${esc(agente)}</td>` : ""}<td class="some-cel">${esc(quando)}</td><td>${hora(g.proxima)}</td><td class="some-cel">${hora(g.ultima)}</td>
    <td>${estadoAgenda(g, agente)}</td><td style="white-space:nowrap">${b("rodar_agora", "Rodar agora")} ${g.pausada ? b("retomar", "Retomar") : b("pausar", "Pausar")} ${g.quarentena ? b("liberar", "Liberar") : ""}</td></tr>`;
}
const cabAgendas = (comAgente) => `<table><thead><tr><th>Tarefa</th>${comAgente ? "<th>Agente</th>" : ""}<th class="some-cel">Quando</th><th>Próxima</th><th class="some-cel">Última</th><th>Estado</th><th></th></tr></thead><tbody>`;

// ---------------------------------------------------------------- telas
const telas = {
  async visao() {
    const [r, ag] = await Promise.all([api("/api/resumo"), api("/api/agentes")]);
    const erros = ag.flatMap((a) => (a.erros || []).map((e) => ({ ...e, agenda: a.agente_id + " · " + e.agenda }))).sort((x, y) => y.quando.localeCompare(x.quando)).slice(0, 30);
    return `<h1>Visão geral</h1><div class="fraco">Atualizado ${hora(r.gerado)} · sem IA: tudo aqui vem do que os agentes relatam.</div>
      <section class="grade">
        <div class="cartao"><div class="fraco">Agentes vivos</div><div class="num">${r.vivos}/${r.agentes}</div>${r.sem_sinal.length ? `<div class="erro">${esc(r.sem_sinal.join(", "))}</div>` : ""}</div>
        <div class="cartao"><div class="fraco">Agendas</div><div class="num">${r.agendas}</div></div>
        <div class="cartao"><div class="fraco">Em quarentena</div><div class="num ${r.quarentena.length ? "erro" : ""}">${r.quarentena.length}</div></div>
        <div class="cartao"><div class="fraco">Canais</div><div class="num">${r.canais}</div></div>
      </section>
      <div class="cartao"><h2>Erros e adiamentos recentes</h2><ul class="ev">${erros.map(evLinha).join("") || '<li class="fraco">Nenhum.</li>'}</ul></div>`;
  },
  async ambientes() {
    const am = await api("/api/ambientes");
    const selo = (x) => x.estado === "no_ar" ? `<span class="selo ok">no ar · ${x.ms} ms</span>` : x.estado === "a_definir" ? `<span class="selo">a definir</span>` : `<span class="selo erro">fora${x.http ? " · HTTP " + x.http : ""}</span>`;
    const link = (u) => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>` : `<span class="fraco">—</span>`;
    return `<h1>Ambientes</h1><div class="fraco">Homologação e produção rodam ao mesmo tempo. Verificado agora, direto em cada endereço.</div>
      <section class="grade" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr))">${Object.entries(am).map(([k, e]) => `<div class="cartao">
        <h2>${esc(e.nome || k)}</h2>
        <table class="tabela"><tbody>
          <tr><td>Estúdio</td><td>${link(e.estudio)}</td><td>${selo(e.sondas.estudio)}</td></tr>
          <tr><td>Back-office</td><td>${link(e.backoffice)}</td><td>${selo(e.sondas.backoffice)}</td></tr>
          <tr><td>Banco (${esc(e.banco?.tipo || "")})</td><td>${esc(e.banco?.projeto || "—")}</td><td>${selo(e.sondas.banco)}</td></tr>
          <tr><td>Pool</td><td colspan="2">${esc(e.pool || "—")}</td></tr>
          ${Object.entries(e.agentes_estado || {}).map(([a, st]) => `<tr><td>Agente</td><td>${esc(a)}</td><td><span class="selo ${st === "vivo" ? "ok" : "erro"}">${esc(st)}</span></td></tr>`).join("") || `<tr><td>Agentes</td><td colspan="2" class="fraco">nenhum ainda</td></tr>`}
        </tbody></table></div>`).join("")}</section>`;
  },
  async agentes() {
    const ag = await api("/api/agentes");
    const pres = Object.fromEntries(await Promise.all(ag.map(async (a) => [a.agente_id, await api("/api/presenca/" + encodeURIComponent(a.agente_id)).catch(() => null)])));
    const linhaPres = (p) => !p || p.estado === "desconhecido" ? "" : `<div class="fraco">${p.estado === "vivo" ? "No ar" : "Fora do ar"} desde ${hora(p.desde)} · disponibilidade 24 h <b>${p.disp_24h ?? "—"}%</b> · 7 dias <b>${p.disp_7d ?? "—"}%</b> · fora nas últimas 24 h: <b>${p.fora_24h_min} min</b>${p.quedas.length ? ` · última queda ${hora(p.quedas[0].inicio)} (${p.quedas[0].minutos} min)` : ""}</div>`;
    if (!ag.length) return `<h1>Agentes</h1><div class="cartao fraco">Nenhum agente relatou ainda. No PC do agente: <code>python -m dassh_agente ciclo --simular</code>.</div>`;
    return `<h1>Agentes</h1>` + ag.map((a) => `<div class="cartao">
      <h2>${esc(a.agente_id)} ${sinal(a)} <span class="fraco">v${esc(a.versao)} · cliente ${esc(a.cliente)} · pool ${esc(a.pool)} · RAM ${a.saude?.ram_livre_mb ?? "?"} MB · disco ${a.saude?.disco_livre_gb ?? "?"} GB · ${a.comandos_aguardando || 0} comando(s) aguardando</span></h2>${linhaPres(pres[a.agente_id])}
      ${cabAgendas(false)}${(a.agendas || []).map((g) => linhaAgenda(g, a.agente_id, false)).join("")}</tbody></table>
      <div class="grade" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
        <div><h2>Erros</h2><ul class="ev">${(a.erros || []).slice().reverse().map(evLinha).join("") || '<li class="fraco">Nenhum.</li>'}</ul></div>
        <div><h2>Autocorreções</h2><ul class="ev">${(a.correcoes || []).slice().reverse().map(evLinha).join("") || '<li class="fraco">Nenhuma.</li>'}</ul></div>
      </div>
      <h2>Versões</h2>${Object.entries(a.versoes || {}).map(([t, v]) => `<span class="selo">${t}: ${esc(v || "nenhuma")}</span> ${v ? `<button data-acao="desfazer" data-agente="${esc(a.agente_id)}" data-tipo="${t}">Desfazer</button>` : ""}`).join(" ")}
    </div>`).join("");
  },
  async pools() {
    const [p, s] = await Promise.all([api("/api/pools"), api("/api/servidores")]);
    return `<h1>Pools e servidores</h1><div class="cartao"><h2>Pools</h2><table><thead><tr><th>Pool</th><th>Fornecedor</th><th>Capacidade (clientes)</th><th>Agentes</th><th>Nota</th></tr></thead><tbody>
      ${Object.entries(p).map(([n, i]) => `<tr><td><b>${esc(n)}</b></td><td>${esc(i.fornecedor)}</td><td>${esc(i.capacidade_clientes)}</td><td>${esc((i.agentes || []).join(", ") || "—")}</td><td class="fraco">${esc(i.nota)}</td></tr>`).join("")}</tbody></table></div>
      <div class="cartao"><h2>Servidores</h2><table><thead><tr><th>Servidor</th><th>Pool</th><th>Sinal</th><th>Versão do agente</th><th>RAM / disco</th><th>Fornecedor</th></tr></thead><tbody>
      ${s.map((x) => `<tr><td><b>${esc(x.id)}</b><div class="fraco">${esc(x.nota)}</div></td><td>${esc(x.pool)}</td><td>${sinal(x)}</td><td>${esc(x.versao)}</td><td>${x.saude?.ram_livre_mb ?? "?"} MB · ${x.saude?.disco_livre_gb ?? "?"} GB</td><td>${esc(x.fornecedor || "—")}</td></tr>`).join("") || '<tr><td colspan="6" class="fraco">Nenhum.</td></tr>'}</tbody></table></div>`;
  },
  async agendas() {
    const g = await api("/api/agendas");
    return `<h1>Agendas</h1><div class="fraco">${g.length} agendamentos em todos os agentes. Os botões viram comandos que o agente executa no próximo ciclo (até 1 min).</div>
      <div class="cartao">${cabAgendas(true)}${g.map((x) => linhaAgenda(x, x.agente, true)).join("")}</tbody></table></div>`;
  },
  async canais() {
    const c = await api("/api/canais");
    return `<h1>Canais</h1><div class="cartao"><table><thead><tr><th>Canal</th><th>Cliente</th><th>Conectores</th><th>Agendas no agente</th></tr></thead><tbody>
      ${c.map((x) => `<tr><td><b>${esc(x.id)}</b><div class="fraco">${esc(x.nota)}</div></td><td>${esc(x.cliente)}</td>
        <td>${Object.entries(x.conectores).filter(([, v]) => v).map(([k]) => `<span class="selo ok">${esc(k)}</span>`).join(" ") || '<span class="fraco">nenhum</span>'}</td>
        <td>${x.agendas.map((g) => `<div>${esc(g.id)} <span class="fraco">${hora(g.proxima)}</span></div>`).join("") || '<span class="fraco">nenhuma (roda pela Fábrica)</span>'}</td></tr>`).join("")}</tbody></table></div>`;
  },
  async conectores() {
    const c = await api("/api/conectores");
    const nomes = c.length ? Object.keys(c[0]).filter((k) => k !== "canal") : [];
    return `<h1>Conectores</h1><div class="fraco">Conferido só pela existência da conexão; o conteúdo das credenciais nunca é lido. A validade do token passa a vir do agente.</div>
      <div class="cartao"><table><thead><tr><th>Canal</th>${nomes.map((n) => `<th>${esc(n)}</th>`).join("")}</tr></thead><tbody>
      ${c.map((x) => `<tr><td><b>${esc(x.canal)}</b></td>${nomes.map((n) => `<td>${x[n] ? '<span class="ok">conectado</span>' : '<span class="fraco">—</span>'}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  },
  async usuarios() {
    const u = await api("/api/usuarios");
    return `<h1>Usuários</h1><div class="fraco">Com privacidade: e-mail mascarado; senha, token e conteúdo nunca aparecem aqui.</div>
      <div class="cartao"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Cliente</th><th>Criado</th><th>Último acesso</th><th>Servidor do pool</th></tr></thead><tbody>
      ${u.map((x) => `<tr><td>${esc(x.nome)}</td><td>${esc(x.email_mascarado)}</td><td>${esc(x.cliente)}</td><td>${hora(x.criado)}</td><td>${hora(x.ultimo_acesso)}</td><td>${esc(x.servidor)}</td></tr>`).join("") || '<tr><td colspan="6" class="fraco">Nenhum usuário cadastrado no back-office ainda (vem do login do Estúdio na nuvem).</td></tr>'}</tbody></table></div>`;
  },
  async auditoria() {
    const a = await api("/api/auditoria");
    return `<h1>Auditoria</h1><div class="fraco">Tudo o que cada pessoa mudou pelo back-office, com o nome da sessão (login).</div>
      <div class="cartao"><table><thead><tr><th>Quando</th><th>Operador</th><th>Ação</th><th>Alvo</th></tr></thead><tbody>
      ${a.map((x) => `<tr><td>${hora(x.quando)}</td><td>${esc(x.operador)}</td><td>${esc(x.acao)}</td><td>${esc(x.alvo)}</td></tr>`).join("") || '<tr><td colspan="4" class="fraco">Nada ainda.</td></tr>'}</tbody></table></div>`;
  },
};

async function mostrar(tela, comVeu) {
  if (!telas[tela]) tela = "visao";
  const minhaVez = ++vez;
  if (tela !== telaAtual) {
    telaAtual = tela;
    document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("ativo", a.dataset.tela === tela));
    conteudo.innerHTML = esqueleto(); delete conteudo.dataset.h; alinhar();
  }
  try {
    const html = await telas[tela]();
    if (minhaVez !== vez) return;           // resposta atrasada de outra tela
    trocar(html);
  } catch (e) {
    if (minhaVez !== vez || e instanceof SemSessao) return;
    trocar(falha(e.message));
  } finally {
    if (comVeu) $("#veu").classList.remove("on");
  }
}

document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("button[data-acao]"); if (!b) return;
  if (b.dataset.acao === "recarregar") return mostrar(telaAtual);
  b.disabled = true;
  try {
    if (b.dataset.acao === "cmd") {
      const chave = b.dataset.agente + ":" + b.dataset.agenda;
      pendentes.add(chave); mostrar(telaAtual);   // otimista
      try { await api(`/api/agentes/${encodeURIComponent(b.dataset.agente)}/agendas/${encodeURIComponent(b.dataset.agenda)}/${b.dataset.cmd}`, { method: "POST" }); }
      catch (e) { pendentes.delete(chave); throw e; }
      setTimeout(() => { pendentes.delete(chave); mostrar(telaAtual); }, 65000);
    } else if (b.dataset.acao === "desfazer") {
      if (!confirm(`Desfazer a última atualização de ${b.dataset.tipo} em ${b.dataset.agente}?`)) return;
      await api(`/api/agentes/${encodeURIComponent(b.dataset.agente)}/atualizacoes/${b.dataset.tipo}/desfazer`, { method: "POST" });
    }
  } catch (e) { alert("Não foi possível: " + e.message); }
  finally { b.disabled = false; mostrar(telaAtual); }
});

window.addEventListener("hashchange", () => { if (token) mostrar(location.hash.slice(1)); });
if (!token) sairLocal();
else api("/api/eu").then(dentro).catch((e) => { if (!(e instanceof SemSessao)) { dentro({ nome: "?" }); } });
