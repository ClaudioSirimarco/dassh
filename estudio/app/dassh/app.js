// DASSH Estúdio — interface. Sem framework e sem build: um módulo, delegação de eventos, nenhum script embutido (CSP estrita).
// Cada tela lê a API real; o que não tem dado mostra "—" ou um estado vazio que diz o que fazer. Nada de número inventado.

// tema antes de qualquer desenho (sem piscar): escolha salva > preferência do aparelho
const temaInicial = localStorage.getItem("dassh-tema") || (window.matchMedia("(prefers-color-scheme: light)").matches ? "claro" : "escuro");
document.documentElement.dataset.tema = temaInicial;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
const num = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR"));
const curto = (v) => {
  if (v === null || v === undefined) return "—";
  const n = Number(v);
  if (Math.abs(n) >= 1e6) return (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
  if (Math.abs(n) >= 1e4) return Math.round(n / 1e3).toLocaleString("pt-BR") + " mil";
  return n.toLocaleString("pt-BR");
};
const brl = (c) => (c === null || c === undefined ? "—" : (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const quando = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso.length <= 19 ? iso : iso), s = (Date.now() - d) / 1000;
  if (isNaN(s)) return iso;
  if (s < 0) { const f = -s; if (f < 3600) return `em ${Math.round(f / 60)} min`; if (f < 86400) return `em ${Math.round(f / 3600)} h`; return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); }
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  if (s < 86400 * 7) return `há ${Math.round(s / 86400)} d`;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
};
const sigla = (n) => (n || "?").replace(/^(the|o|a|projeto)\s+/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

// ------------------------------------------------------------------ ícones (traço único 1.8, desenhados para o produto)
const P = {
  pulso: '<path d="M3 12h4l2.5-6 5 12 2.5-6H21"/>',
  envios: '<path d="M4 12 20 4l-4 16-4-6-8-2Z"/><path d="m12 14 8-10"/>',
  tesoura: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1 20 20M8.1 15.9 20 4"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3"/>',
  grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  intel: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z"/>',
  revisao: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m8 12 2.5 2.5L16 9"/>',
  leads: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M9 11h6M9 14h4"/>',
  receita: '<path d="M4 7h16v12H4z"/><path d="M4 11h16M8 15h3"/><path d="M7 7V5h10v2"/>',
  canais: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  motores: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  avisos: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  seta: '<path d="m9 6 6 6-6 6"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  erro: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  alerta: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17v.5"/>',
  play: '<path d="M7 5v14l11-7z"/>',
  cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  camera: '<path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/>',
  monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  celular: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  controle: '<path d="M6 11h4M8 9v4"/><path d="M15 12h.01M18 10h.01"/><path d="M17.3 5H6.7a4 4 0 0 0-4 3.6l-.7 6.2A3 3 0 0 0 5 18c1 0 1.9-.5 2.4-1.3L9 15h6l1.6 1.7c.5.8 1.4 1.3 2.4 1.3a3 3 0 0 0 3-3.2l-.7-6.2A4 4 0 0 0 17.3 5z"/>',
  sair: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  externo: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  recarregar: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  baixo: '<path d="m6 9 6 6 6-6"/>',
  mais: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  raio: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  voz: '<path d="M4 4h16v12H8l-4 4z"/>',
  vazio: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18"/>',
  wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1 0-2.5-1.5-2.5-2.5l1-1-1-2z"/>',
  dinheiro: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v12"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  lua: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
  conexao: '<path d="M9 15 15 9M8 12l-2 2a3 3 0 0 0 4 4l2-2M16 12l2-2a3 3 0 0 0-4-4l-2 2"/>',
};
const ic = (n, cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
const ICONE_ACAO = { erro: "alerta", lead: "leads", conexao: "conexao", publicar: "play", revisar: "revisao", oferta: "dinheiro", motor: "motores" };

// ------------------------------------------------------------------ API
class ErroApi extends Error { constructor(m, s) { super(m); this.status = s; } }
// Modo web: o mesmo app servido pelo site oficial (GitHub Pages) fala com o servidor do assinante por token.
// No portal local (servidor do próprio PC) tudo continua por cookie, sem nada disso.
const ENDERECO_OK = /^(https:\/\/[^\s/?#]+|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?)$/;   // https sempre; http só no próprio PC (testes)
const WEB = /\.github\.io$/.test(location.hostname) || document.documentElement.dataset.modo === "web";
const nuvem = {
  get base() { return WEB ? (localStorage.getItem("dassh-servidor") || "") : ""; },
  get token() { return WEB ? localStorage.getItem("dassh-token") : null; },
  get chave() { return WEB ? localStorage.getItem("dassh-chave-midia") : null; },
  guardar(base, r) { localStorage.setItem("dassh-servidor", base.replace(/\/+$/, "")); localStorage.setItem("dassh-token", r.token); localStorage.setItem("dassh-chave-midia", r.chave_midia || ""); },
  esquecer() { localStorage.removeItem("dassh-token"); localStorage.removeItem("dassh-chave-midia"); offline.limpar(); },
};
function urlMidia(caminho) {   // <img>/<video> não mandam cabeçalho: no modo web a mídia vai com a chave de leitura
  if (!WEB || !/^\/(midia|midia-corte|midia-longo|api\/dassh\/wa)\//.test(caminho)) return caminho;
  return `${nuvem.base}${caminho}${caminho.includes("?") ? "&" : "?"}k=${encodeURIComponent(nuvem.chave || "")}`;
}
if (WEB) new MutationObserver((ms) => {
  for (const m of ms) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    for (const el of [n, ...n.querySelectorAll("img[src], video[src], video[poster], a[href]")]) {
      for (const at of ["src", "poster", "href"]) {
        const v = el.getAttribute?.(at);
        if (!v || !v.startsWith("/") || v.startsWith("//") || urlMidia(v) === v) continue;
        if (relay.canal) { if (at !== "href") midiaPeloAgente(el, at, v); } else el.setAttribute(at, urlMidia(v));
      }
    }
  }
}).observe(document.documentElement, { childList: true, subtree: true });
// Agente do servidor (sem link temporário): pedidos cifrados de ponta a ponta por um retransmissor MQTT público.
const b64u = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((t.length + 3) % 4)), (c) => c.charCodeAt(0));
if (WEB && "serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window._instalar = e; document.documentElement.classList.add("pode-instalar"); });
addEventListener("resize", () => requestAnimationFrame(moverGota));
let DIRETORIO = null;   // servidor.json publicado com o site: canal do agente + chave PÚBLICA do servidor
// Código de segurança = SHA-256 da chave pública do servidor (12 bytes). Mesmo cálculo de agente_nuvem.codigo_seguranca.
async function codigoSeguranca(pub) {
  const raw = b64u(String(pub).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", raw))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
  return h.match(/.{4}/g).join(" ");
}
// Chave fixada no aparelho (TOFU, como Signal/WhatsApp): quem hospeda o site NÃO consegue trocar a chave em silêncio
// para ler o tráfego. Se o servidor.json do site trouxer outra chave, o app para e pede conferência no PC.
async function telaChaveTrocada(nova) {
  const codigo = await codigoSeguranca(nova);
  app.innerHTML = `<div class="boas-vindas"><div class="bv-cartao"><div class="marca viva">${simbolo()}<div><b>DASSH</b><small>ESTÚDIO</small></div></div>
    <h2>A chave do seu servidor mudou</h2>
    <p>Por segurança, este aparelho não vai se conectar. Isso é normal só se você reinstalou o Estúdio no PC. Abra <b>Ajustes › Segurança da conexão</b> no PC do servidor e confira se o código é este:</p>
    <p class="mono" style="font-size:1.25rem;letter-spacing:.04em">${esc(codigo)}</p>
    <p class="mudo peq">Se for diferente, não continue: alguém pode estar no meio da conexão.</p>
    <button class="botao primario" id="confiar-chave">Conferi no PC: confiar na nova chave</button></div></div>`;
  document.getElementById("confiar-chave").addEventListener("click", () => { localStorage.setItem("dassh-pub-fixada", nova); location.reload(); });
}
const relay = {
  get canal() { return WEB ? (localStorage.getItem("dassh-relay") || DIRETORIO?.relay || null) : null; },
  get ecdh() { return WEB && !localStorage.getItem("dassh-relay-chave") && !!DIRETORIO?.pub; },
  sessao() { return (this._sp ||= this._criarSessao()); },   // uma sessão só, mesmo com vários pedidos simultâneos
  async _criarSessao() {   // X25519 temporário deste navegador + HKDF → AES-GCM que só o servidor também calcula
    const par = await crypto.subtle.generateKey({ name: "X25519" }, true, ["deriveBits"]);
    const pubServ = await crypto.subtle.importKey("raw", b64u(DIRETORIO.pub.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")), { name: "X25519" }, false, []);
    const bits = await crypto.subtle.deriveBits({ name: "X25519", public: pubServ }, par.privateKey, 256);
    const base = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
    const chave = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode("dassh-estudio-v1") }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    return (this._s = { chave, epk: new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey)) });
  },
  id: crypto.getRandomValues(new Uint32Array(2)).join(""), pend: new Map(), cli: null, online: null,
  async chave() { return (this._k ||= await crypto.subtle.importKey("raw", b64u(localStorage.getItem("dassh-relay-chave") || ""), "AES-GCM", false, ["encrypt", "decrypt"])); },
  async cifrar(o) {
    if (this.ecdh) {
      const { chave, epk } = await this.sessao(), n = crypto.getRandomValues(new Uint8Array(12));
      const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: n }, chave, new TextEncoder().encode(JSON.stringify(o))));
      const r = new Uint8Array(2 + 32 + 12 + c.length); r.set([69, 49]); r.set(epk, 2); r.set(n, 34); r.set(c, 46); return r;
    }
    const n = crypto.getRandomValues(new Uint8Array(12)); const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: n }, await this.chave(), new TextEncoder().encode(JSON.stringify(o)))); const r = new Uint8Array(12 + c.length); r.set(n); r.set(c, 12); return r; },
  async decifrar(b) {
    if (b[0] === 69 && b[1] === 49) { const { chave } = await this.sessao(); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(2, 14) }, chave, b.slice(14)))); }
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await this.chave(), b.slice(12)))); },
  conectar() {
    if (this.pronto) return this.pronto;
    this.pronto = new Promise((ok, erro) => {
      if (!window.mqtt) { erro(new ErroApi("componente de conexão não carregou", 0)); return; }
      const c = window.mqtt.connect("wss://broker.emqx.io:8084/mqtt", { clientId: `web-${this.id}`, reconnectPeriod: 3000, connectTimeout: 10000, clean: true });
      this.cli = c;
      const t = setTimeout(() => { this.pronto = null; erro(new ErroApi("o retransmissor não respondeu; verifique a internet", 0)); }, 12000);
      c.on("connect", () => { clearTimeout(t); c.subscribe([`dassh/estudio/${this.canal}/res/${this.id}`, `dassh/estudio/${this.canal}/estado`, `dassh/estudio/${this.canal}/estado-pub`, `dassh/estudio/${this.canal}/batida-pub`], { qos: 1 }); ok(); });
      c.on("message", async (topico, m) => {
        try {
          if (topico.endsWith("/batida-pub")) { try { this.visto = Date.parse(JSON.parse(new TextDecoder().decode(m)).visto) || null; } catch {} return; }
          if (topico.endsWith("/estado-pub")) { const e = JSON.parse(new TextDecoder().decode(m)); this.online = e.online; this.desde = e.desde; return; }
          const d = await this.decifrar(new Uint8Array(m));
          if (topico.endsWith("/estado")) { this.online = d.online; this.desde = d.desde; return; }
          const f = this.pend.get(d.id); if (f) { this.pend.delete(d.id); f(d); }
        } catch { /* mensagem que não é nossa */ }
      });
    });
    return this.pronto;
  },
  async pedir(metodo, caminho, corpo) {
    await this.conectar();
    if (this.online === false) throw new ErroApi("o servidor do seu Estúdio está desligado ou sem internet", 0);   // sabido: não espera 30 s
    const id = crypto.getRandomValues(new Uint32Array(2)).join("");
    const msg = await this.cifrar({ id, cliente: this.id, metodo, caminho, corpo, token: nuvem.token });
    return new Promise((ok, erro) => {
      const t = setTimeout(() => { this.pend.delete(id); erro(new ErroApi(this.online === false ? "o servidor do seu Estúdio está desligado ou sem internet. Ligue o computador-servidor: o agente volta sozinho em até 5 minutos." : "o servidor demorou para responder; tente de novo", 0)); }, 30000);
      this.pend.set(id, (d) => { clearTimeout(t); ok(d); });
      this.cli.publish(`dassh/estudio/${this.canal}/req`, msg, { qos: 1 });
    });
  },
};
const _blobs = new Map();
// Imagens pelo agente: versão leve (WebP 480 px), só quando aparece na tela, 4 por vez,
// e guardada neste aparelho: abrir de novo é instantâneo, mesmo com o servidor desligado.
const midiaLocal = {
  _db: null,
  db() {
    if (!this._db) this._db = new Promise((ok) => { const q = indexedDB.open("dassh-midia", 1); q.onupgradeneeded = () => q.result.createObjectStore("img"); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); });
    return this._db;
  },
  async ler(k) { const db = await this.db(); if (!db) return null; return new Promise((ok) => { try { const g = db.transaction("img").objectStore("img").get(k); g.onsuccess = () => ok(g.result || null); g.onerror = () => ok(null); } catch { ok(null); } }); },
  async guardar(k, blob) { const db = await this.db(); if (db) try { db.transaction("img", "readwrite").objectStore("img").put({ t: Date.now(), blob }, k); } catch {} },
};
const _fila = [], _visivel = "IntersectionObserver" in window ? new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) { _visivel.unobserve(e.target); const f = e.target._carregar; delete e.target._carregar; f?.(); }
}, { rootMargin: "300px" }) : null;
let _ativos = 0;
function _proxima() { while (_ativos < 4 && _fila.length) { const f = _fila.shift(); _ativos++; f().finally(() => { _ativos--; _proxima(); }); } }
let _linkVideo = null;
async function linkParaVideo() {   // abre (ou reaproveita) o link seguro e a chave de leitura; 1 vez para todos os vídeos da tela
  if (_linkVideo && Date.now() - _linkVideo.t < 15 * 60e3) return _linkVideo;
  const { k } = await api("/api/dassh/chave-midia");
  for (let i = 0; i < 30; i++) {
    const r = await api("/api/dassh/compartilhar/preparar", { metodo: "POST" });
    if (r.url) return (_linkVideo = { base: r.url.replace(/\/+$/, ""), k, t: Date.now() });
    if (r.estado === "erro" && i > 2) break;
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  throw new Error("o link seguro não abriu");
}
async function videoPeloApp(el, cid, chave, aviso) {   // pedaços pelo canal cifrado; não depende do link rápido
  const chaveCache = `previa:${cid}/${chave}`;
  if (_blobs.has(chaveCache)) { el.src = _blobs.get(chaveCache); return; }
  aviso.textContent = "Preparando o vídeo para assistir…";
  const pedir = (n) => api(`/api/dassh/previa/${encodeURIComponent(cid)}/${encodeURIComponent(chave)}/${n}`);
  let primeira = await pedir(0);
  for (let i = 0; primeira.preparando && i < 90; i++) { aviso.textContent = `Preparando o vídeo para assistir… ${i * 2} s`; await new Promise((ok) => setTimeout(ok, 2000)); primeira = await pedir(0); }
  if (primeira.preparando) throw new Error("o vídeo ainda está sendo preparado");
  if (typeof primeira.b64 !== "string" || !primeira.partes) throw new Error("o servidor respondeu sem o vídeo; tente de novo");
  const pedacos = new Array(primeira.partes);
  pedacos[0] = b64u(primeira.b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
  let prox = 1, feitos = 1;
  const trab = async () => { while (prox < primeira.partes) { const n = prox++;
    for (let t = 0; ; t++) { try { const r = await pedir(n); if (typeof r.b64 !== "string") throw new Error("parte do vídeo veio vazia"); pedacos[n] = b64u(r.b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")); break; }
      catch (e) { if (t >= 4) throw e; await new Promise((ok) => setTimeout(ok, 800 * (t + 1))); } }
    feitos++; aviso.textContent = `Carregando o vídeo… ${Math.round(feitos * 100 / primeira.partes)}%`; } };
  await Promise.all([trab(), trab(), trab(), trab()]);
  const url = URL.createObjectURL(new Blob(pedacos, { type: "video/mp4" }));
  _blobs.set(chaveCache, url); el.src = url;
}
async function videoPeloLink(el, caminho) {
  const m = caminho.match(/^\/midia-corte\/([^/]+)\/([^/]+)\/corte\.mp4/);
  if (m) {
    const aviso = document.createElement("div"); aviso.className = "video-abrindo mudo peq"; el.after(aviso);
    try { await videoPeloApp(el, decodeURIComponent(m[1]), decodeURIComponent(m[2]), aviso); aviso.remove(); return; }
    catch (e) { diag("previa-falhou", e.message); aviso.remove(); }   // segue para o link rápido
  }

  const aviso = document.createElement("div"); aviso.className = "video-abrindo mudo peq"; aviso.textContent = "Abrindo o vídeo com segurança…";
  el.after(aviso);
  try {
    const l = await linkParaVideo();
    el.src = `${l.base}${caminho}${caminho.includes("?") ? "&" : "?"}k=${encodeURIComponent(l.k)}`;
    el.addEventListener("loadeddata", () => aviso.remove(), { once: true });
    el.addEventListener("error", () => { aviso.textContent = "O vídeo não abriu. Toque para tentar de novo."; _linkVideo = null;
      aviso.onclick = () => { aviso.remove(); videoPeloLink(el, caminho); }; }, { once: true });
  } catch (e) { aviso.textContent = "Não deu para abrir o vídeo agora (" + e.message + "). Toque para tentar de novo."; aviso.onclick = () => { aviso.remove(); videoPeloLink(el, caminho); }; }
}
async function midiaPeloAgente(el, at, caminho) {
  if (/\.(mp4|mov|webm)(\?|$)/i.test(caminho)) {   // vídeo não viaja pelo agente: toca direto do servidor pelo link seguro
    if (at === "src") { el.removeAttribute("src"); videoPeloLink(el, caminho); }
    return;
  }
  const leve = /\.(jpe?g|png)(\?|$)/i.test(caminho) ? caminho + (caminho.includes("?") ? "&" : "?") + "mini=1" : caminho;
  el.setAttribute(at, "data:image/gif;base64,R0lGODlhAQABAAAAACw=");
  if (_blobs.has(leve)) { el.setAttribute(at, _blobs.get(leve)); return; }
  const guardada = await midiaLocal.ler(leve);
  if (guardada) { _blobs.set(leve, URL.createObjectURL(guardada.blob)); el.setAttribute(at, _blobs.get(leve)); if (Date.now() - guardada.t < 864e5) return; }
  const buscar = () => new Promise((fim) => { _fila.push(async () => {
    try {
      const d = await relay.pedir("GET", leve);
      if (d.status === 200 && d.b64) {
        const blob = new Blob([b64u(d.b64)], { type: d.tipo || "image/jpeg" });
        midiaLocal.guardar(leve, blob);
        _blobs.set(leve, URL.createObjectURL(blob));
        if (el.isConnected) el.setAttribute(at, _blobs.get(leve));
      }
    } catch { /* sem miniatura */ }
    fim();
  }); _proxima(); });
  if (_visivel && !guardada) { el._carregar = buscar; _visivel.observe(el); } else buscar();
}
// ---------- Modo sem servidor: o Estúdio abre sempre; leituras vêm da última cópia salva neste aparelho
const offline = {
  ativo: false, desde: null,
  _db: null,
  db() {
    if (this._db) return this._db;
    this._db = new Promise((ok) => {
      const q = indexedDB.open("dassh-offline", 1);
      q.onupgradeneeded = () => q.result.createObjectStore("respostas");
      q.onsuccess = () => ok(q.result); q.onerror = () => ok(null);
    });
    return this._db;
  },
  async guardar(k, v) { const db = await this.db(); if (!db) return; try { db.transaction("respostas", "readwrite").objectStore("respostas").put({ t: Date.now(), v }, k); } catch {} },
  async ler(k) {
    const db = await this.db(); if (!db) return null;
    return new Promise((ok) => { try { const g = db.transaction("respostas").objectStore("respostas").get(k); g.onsuccess = () => ok(g.result || null); g.onerror = () => ok(null); } catch { ok(null); } });
  },
  async limpar() { const db = await this.db(); if (db) try { db.transaction("respostas", "readwrite").objectStore("respostas").clear(); } catch {} },
  marcar(liga, t) {
    if (liga === this.ativo && (!liga || !t || t >= (this.desde || 0))) return;
    this.ativo = liga; if (liga) this.desde = Math.min(this.desde || Infinity, t || Date.now()); else this.desde = null;
    document.documentElement.classList.toggle("sem-servidor", liga);
    let b = document.getElementById("faixa-offline");
    if (!liga) { b?.remove(); return; }
    if (!b) { b = document.createElement("div"); b.id = "faixa-offline"; b.setAttribute("role", "status"); document.body.prepend(b); }
    const h = new Date(this.desde).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const visto = relay.online === false && relay.visto ? new Date(relay.visto) : null;   // último sinal de vida do servidor (batida a cada 60 s)
    const desde = visto ? (Date.now() - visto < 864e5 ? visto.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      : visto.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })) : "";
    b.innerHTML = `<span class="ponto"></span><div><b>Seu servidor está desligado${desde ? " desde " + desde : ""}.</b> Você está vendo o que foi salvo em ${h}. Envios, motores e arquivos voltam quando o computador-servidor ligar.</div>
      <button class="botao peq primario" data-acao="reconectar">Reconectar</button>`;
  },
};
const SO_LEITURA_OFFLINE = "Isso precisa do seu servidor ligado. Ligue o computador-servidor e toque em Reconectar.";
const _diagVisto = new Set();
function diag(evento, detalhe = "") {   // trilha curta do que aconteceu no aparelho (sem conteúdo do usuário); ajuda a achar falhas que só dão no celular
  const k = evento + "|" + String(detalhe).slice(0, 120); if (_diagVisto.has(k) || _diagVisto.size > 60) return; _diagVisto.add(k);
  apiRede("/api/dassh/diag", { metodo: "POST", corpo: { evento: String(evento).slice(0, 60), detalhe: String(detalhe).slice(0, 600), tela: location.hash.slice(0, 40), ua: navigator.userAgent.slice(0, 120) } }).catch(() => {});
}
addEventListener("error", (e) => diag("erro-js", `${e.message} @${(e.filename || "").split("/").pop()}:${e.lineno}`));
addEventListener("unhandledrejection", (e) => diag("promessa", e.reason?.message || String(e.reason)));
// Modo nuvem (opcional, padrão desligado): canais e métricas vêm do Supabase; o cálculo roda aqui mesmo (Pyodide).
// Ligar: abrir o app com ?nuvem=email (link no e-mail), ?nuvem=github ou ?nuvem=google; desligar: ?nuvem=off
const NUVEM_MODULOS = "/estudio/app/dassh/";
async function nuvemPreparar() {
  const q = new URLSearchParams(location.search).get("nuvem");
  if (q === "off") { localStorage.removeItem("dassh-modo-nuvem"); const d = await import(NUVEM_MODULOS + "nuvem-dados.js"); d.sair(); }
  else if (q === "email") {
    localStorage.setItem("dassh-modo-nuvem", "1"); const d = await import(NUVEM_MODULOS + "nuvem-dados.js");
    if (!(await d.logado())) {
      const e = prompt("Seu e-mail do DASSH para receber o link de entrada:");
      if (e) { try { await d.entrarPorEmail(e.trim()); alert("Enviei um link para " + e.trim() + ". Abra o e-mail e clique nele."); } catch (x) { alert(x.message); } }
      return;
    }
  }
  else if (q === "github" || q === "google") { localStorage.setItem("dassh-modo-nuvem", "1"); const d = await import(NUVEM_MODULOS + "nuvem-dados.js"); if (!(await d.logado())) return d.entrar(q); }
  if (localStorage.getItem("dassh-modo-nuvem") === "1") { const d = await import(NUVEM_MODULOS + "nuvem-dados.js"); await d.voltaDoLogin(); }
}
async function apiNuvem(caminho) {
  const d = await import(NUVEM_MODULOS + "nuvem-dados.js");
  if (caminho === "/api/canais") return d.canais();
  if (caminho === "/api/eu") return d.eu();
  const m = caminho.match(/^\/api\/metricas\/([^/?]+)$/);
  if (m) {
    const a = await import(NUVEM_MODULOS + "nuvem-analise.js");
    const cid = decodeURIComponent(m[1]);
    return a.analisar(await a.lerMetricas(d.lerTabela, cid), await d.canais(), cid);
  }
  return undefined;
}
// ---------- Abertura rápida (Z4): mostra a cópia guardada na hora e confirma na rede por baixo, sem pedido repetido
const arranque = {
  ativo: false, mudou: false,
  voo: new Map(),        // caminho -> pedido de rede em andamento (um só por caminho)
  frescos: new Map(),    // caminho -> resposta de rede já confirmada nesta abertura
  pendentes: new Set(),
  rede(caminho) {
    let p = this.voo.get(caminho);
    if (!p) {
      p = apiRede(caminho).then((v) => { offline.guardar(caminho, v); this.frescos.set(caminho, v); return v; });
      this.voo.set(caminho, p); this.pendentes.add(p);
      const fim = () => this.pendentes.delete(p);
      p.then(fim, fim);
    }
    return p;
  },
  async ler(caminho) {
    if (this.frescos.has(caminho)) return this.frescos.get(caminho);
    const p = this.rede(caminho);
    const c = await offline.ler(caminho);
    if (!c) return p;   // sem cópia: espera a rede (erro sobe como sempre)
    p.then((v) => { if (JSON.stringify(v) !== JSON.stringify(c.v)) this.mudou = true; }, () => {});   // falha de rede aqui: a cópia continua na tela
    return c.v;
  },
  async assentar() { for (let i = 0; i < 5 && this.pendentes.size; i++) await Promise.allSettled([...this.pendentes]); },
  encerrar() { this.ativo = false; this.mudou = false; this.voo.clear(); this.frescos.clear(); this.pendentes.clear(); },
};
async function api(caminho, opcoes = {}) {
  const leitura = (opcoes.metodo || "GET") === "GET" && !opcoes.bruto;
  if (leitura && localStorage.getItem("dassh-modo-nuvem") === "1") {
    try { const v = await apiNuvem(caminho); if (v !== undefined) return v; } catch (e) { if (e.status === 401) { estado.eu = null; throw new ErroApi("entre na nuvem: abra o app com ?nuvem=email", 401); } throw e; }
    throw new ErroApi("esta parte do Estúdio ainda não foi migrada para a nuvem", 501);
  }
  if (leitura && arranque.ativo) return arranque.ler(caminho);   // abertura rápida: cópia guardada na hora, rede revalida por baixo
  try {
    const v = await apiRede(caminho, opcoes);
    if (leitura) { offline.guardar(caminho, v); if (offline.ativo && caminho === "/api/eu") offline.marcar(false); }
    return v;
  } catch (e) {
    if (e.status && ![502, 503, 504].includes(e.status)) throw e;   // erro de verdade do servidor (401, 404, 422…): não mascara
    if (!leitura) throw new ErroApi(SO_LEITURA_OFFLINE, 0);
    const c = await offline.ler(caminho);
    if (!c) throw e;
    offline.marcar(true, c.t);
    return c.v;
  }
}
async function apiRede(caminho, { metodo = "GET", corpo, bruto = false } = {}) {
  if (relay.canal) {
    const d = await relay.pedir(metodo, caminho, corpo);
    if (d.status === 401) { if (caminho !== "/api/dassh/parear/trocar") nuvem.esquecer(); estado.eu = null; desenharEntrada(); throw new ErroApi("faça login", 401); }
    if (bruto) return new Response(d.b64 ? b64u(d.b64) : JSON.stringify(d.json || {}), { status: d.status, headers: { "content-type": d.tipo || "application/json" } });
    if (d.status >= 400) throw new ErroApi(d.json?.erro || d.json?.detail || `erro ${d.status}`, d.status);
    return d.json || {};
  }
  const op = { method: metodo, credentials: WEB ? "omit" : "same-origin", headers: { "x-estudio": "1" } };
  if (nuvem.token) op.headers.authorization = `Bearer ${nuvem.token}`;
  if (corpo !== undefined) { op.headers["content-type"] = "application/json"; op.body = JSON.stringify(corpo); }
  if (WEB && !nuvem.base && !relay.canal) { estado.eu = null; desenharEntrada(); throw new ErroApi("informe o endereço do seu Estúdio", 401); }
  let r;
  try { r = await fetch(nuvem.base + caminho, op); }
  catch { throw new ErroApi(WEB ? "não consegui falar com o seu Estúdio: o computador-servidor está ligado e com o Acesso de fora de casa ativo?" : "sem conexão com o portal", 0); }
  if (r.status === 401) { if (WEB && caminho !== "/api/login") nuvem.esquecer(); estado.eu = null; desenharEntrada(); throw new ErroApi("faça login", 401); }
  if (bruto) return r;
  const d = r.headers.get("content-type")?.includes("json") ? await r.json() : {};
  if (!r.ok) throw new ErroApi(d.erro || d.detail || `erro ${r.status}`, r.status);
  return d;
}
const cache = new Map();
const _cacheEmVoo = new Map();
async function cacheado(chave, fn, ms = 30000) {
  const c = cache.get(chave);
  if (c && Date.now() - c.t < ms) return c.v;
  let p = _cacheEmVoo.get(chave);   // duas telas pedindo o mesmo dado ao mesmo tempo dividem um pedido só
  if (!p) {
    p = fn().then((v) => { cache.set(chave, { t: Date.now(), v }); return v; });
    _cacheEmVoo.set(chave, p);
    const fim = () => { if (_cacheEmVoo.get(chave) === p) _cacheEmVoo.delete(chave); };
    p.then(fim, fim);
  }
  return p;
}
const invalidar = (prefixo = "") => { for (const k of cache.keys()) if (k.startsWith(prefixo)) cache.delete(k); };

function toast(msg, tipo = "ok") {
  const t = document.createElement("div");
  t.className = `toast ${tipo}`;
  t.innerHTML = `${ic(tipo === "erro" ? "erro" : "ok")}<div>${esc(msg)}</div>`;
  $("#toasts").append(t);
  setTimeout(() => t.remove(), tipo === "erro" ? 7000 : 3800);
}
async function ocupado(botao, fn) {
  if (botao?.getAttribute("aria-busy") === "true") return;
  botao?.setAttribute("aria-busy", "true");
  try { return await fn(); }
  catch (e) { if (e.status !== 401) toast(e.message, "erro"); }
  finally { botao?.removeAttribute("aria-busy"); }
}
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// ------------------------------------------------------------------ estado e roteador
const estado = { eu: null, marca: null, canais: [], escopo: "todos", pulso: null };
const ROTAS = {
  "": { titulo: "Pulso", icone: "pulso", ver: verPulso },
  revisao: { titulo: "Revisão", icone: "revisao", ver: verRevisao },
  agenda: { titulo: "Agenda", icone: "agenda", ver: verAgenda },
  envios: { titulo: "Envios", icone: "envios", ver: verEnvios },
  leads: { titulo: "Leads", icone: "leads", ver: verLeads },
  inteligencia: { titulo: "Inteligência", icone: "intel", ver: verInteligencia },
  referencias: { titulo: "Referências", icone: "busca", ver: verReferencias },
  metricas: { titulo: "Métricas", icone: "grafico", ver: verMetricas },
  receita: { titulo: "Receita", icone: "receita", ver: verReceita },
  canais: { titulo: "Conexões", icone: "canais", ver: verCanais },
  cortes: { titulo: "Cortes", icone: "tesoura", ver: verCortes },
  gameplay: { titulo: "Gameplay", icone: "controle", ver: verGameplay },
  edicoes: { titulo: "Edições", icone: "tesoura", ver: verEdicoes },
  criacao: { titulo: "Estilo dos vídeos", icone: "camera", ver: verTelaCriacao },
  gravar: { titulo: "Gravar vídeo", icone: "camera", ver: verGravar },
  motores: { titulo: "Motores", icone: "motores", ver: verMotores },
  avisos: { titulo: "Avisos", icone: "avisos", ver: verAvisos },
  ajustes: { titulo: "Ajustes", icone: "ajustes", ver: verAjustes },
};
// Agrupamento das telas (docs/MAPA-TELAS-ESTUDIO.md). As rotas não mudam: a lateral ganha grupos e cada tela
// mostra as "irmãs" do grupo no topo, para trocar entre elas sem procurar na lateral.
const GRUPOS = [
  { nome: "Operar", rotas: ["", "revisao", "agenda", "envios"] },
  { nome: "Criar", rotas: ["criacao", "gravar", "gameplay", "edicoes", "cortes"] },
  { nome: "Medir", rotas: ["metricas", "inteligencia", "referencias"] },
  { nome: "Vender", rotas: ["leads", "receita"] },
  { nome: "Configurar", rotas: ["canais", "motores", "avisos", "ajustes"] },
];
function irmas(r) {
  const el = document.getElementById("irmas"); if (!el) return;
  const g = GRUPOS.find((x) => x.rotas.includes(r));
  const rotas = g ? g.rotas.filter((k) => ROTAS[k]) : [];
  const html = rotas.length > 1 ? rotas.map((k) => `<a href="#/${k}" ${k === r ? 'aria-current="page"' : ""}>${ROTAS[k].titulo}</a>`).join("") : "";
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }   // troca só se mudou
  el.hidden = !html;
}
const rotaAtual = () => (location.hash.replace(/^#\/?/, "").split("?")[0] || "");
let saindo = null;   // limpeza da tela anterior (intervalos, atalhos)

const ROTAS_GRAVADOR = ["gameplay", "edicoes"];
function cascaGravador() {
  const r = rotaAtual(), eu = estado.eu;
  const link = (k) => `<a href="#/${k}" ${r === k ? 'aria-current="page"' : ""}>${ic(ROTAS[k].icone)}<span>${ROTAS[k].titulo}</span></a>`;
  return `<div class="casca so-gravacao">
    <aside class="lateral" aria-label="Navegação">
      <a class="marca viva" href="#/gameplay">${simbolo()}<div><b>DASSH</b><small>GAMEPLAY</small></div></a>
      <nav class="nav">${ROTAS_GRAVADOR.map(link).join("")}</nav>
      <div class="lateral-pe"><span class="avatar">${esc(sigla(eu.nome))}</span><div class="quem"><b>${esc(eu.nome)}</b><span>só gravação</span></div>
        <button class="botao fantasma peq" data-acao="sair" title="Sair">${ic("sair")}<span class="sr">Sair</span></button></div>
    </aside>
    <div class="principal">
      <header class="topo"><h1 id="titulo">${esc(ROTAS[r]?.titulo || "")}</h1>
        <div class="acoes-topo"><button class="botao fantasma peq" data-acao="tema" title="Trocar tema claro/escuro" aria-label="Trocar tema">${ic(document.documentElement.dataset.tema === "claro" ? "lua" : "sol")}</button>
          <button class="botao fantasma peq so-celular" data-acao="sair" aria-label="Sair">${ic("sair")}</button>
          <select id="escopo" class="entrada" hidden aria-hidden="true"><option value="${esc(estado.escopo)}"></option></select></div></header>
      <main class="conteudo" id="tela"></main>
    </div>
    <nav class="abas" aria-label="Navegação"><span class="gota" aria-hidden="true"></span>${ROTAS_GRAVADOR.map(link).join("")}</nav>
  </div>`;
}
function casca() {
  if (estado.eu?.papel === "gravador") return cascaGravador();
  const r = rotaAtual();
  const badge = (k) => {
    const v = k === "revisao" ? estado.pulso?.total?.producao : k === "leads" ? estado.pulso?.total?.lead : k === "envios" ? estado.pulso?.falhas_envio : null;
    return v ? `<span class="badge">${v > 99 ? "99+" : v}</span>` : "";
  };
  const link = (k, cls = "") => `<a href="#/${k}" class="${cls}" ${r === k ? 'aria-current="page"' : ""}>${ic(ROTAS[k].icone)}<span>${ROTAS[k].titulo}</span>${badge(k)}</a>`;
  const opcoes = [`<option value="todos">Todos os canais</option>`].concat(estado.canais.map((c) => `<option value="${esc(c.id)}" ${estado.escopo === c.id ? "selected" : ""}>${esc(c.nome)}</option>`));
  const eu = estado.eu;
  return `<div class="casca">
    <aside class="lateral" aria-label="Navegação">
      <a class="marca viva" href="#/">${simbolo()}<div><b>DASSH</b><small>ESTÚDIO</small></div></a>
      <nav class="nav">${GRUPOS.map((g) => `<div class="nav-grupo" aria-hidden="true">${g.nome}</div>${g.rotas.filter((k) => ROTAS[k]).map((k) => link(k)).join("")}`).join("")}</nav>
      <div class="lateral-pe"><span class="avatar">${esc(sigla(eu.nome))}</span><div class="quem"><b>${esc(eu.nome)}</b><span>${esc(eu.papel)}</span></div>
        <button class="botao fantasma peq" data-acao="sair" title="Sair">${ic("sair")}<span class="sr">Sair</span></button></div>
    </aside>
    <div class="principal">
      <header class="topo"><h1 id="titulo">${esc(ROTAS[r]?.titulo || "")}</h1>
        <div class="acoes-topo">
          <button class="botao fantasma peq" data-acao="tema" title="Trocar tema claro/escuro" aria-label="Trocar tema">${ic(document.documentElement.dataset.tema === "claro" ? "lua" : "sol")}</button>
          <button class="busca-topo so-desktop" data-acao="paleta" aria-label="Buscar telas, canais e ações (Ctrl+K)">${ic("busca")}<span>Buscar ou ir para…</span><kbd>Ctrl K</kbd></button>
          <button class="seletor-canal so-celular" data-acao="abrir-canais" aria-haspopup="dialog" aria-label="Escolher canal">${rotuloCanal()}</button>
          <label class="sr" for="escopo">Escopo</label>
          <select id="escopo" class="entrada" data-acao="escopo">${opcoes.join("")}</select>
        </div></header>
      <nav class="irmas" id="irmas" aria-label="Telas do mesmo grupo"></nav>
      <main class="conteudo" id="tela"></main>
    </div>
    <button class="fab-ia" data-acao="ia-abrir" aria-label="Abrir o assistente do Estúdio" title="Assistente do Estúdio"><span class="orbe">${ORBE}</span></button>
    <aside class="painel-ia" id="painel-ia" hidden aria-label="IA do Estúdio">
      <header class="ia-topo"><span class="orbe pequena">${ORBE}</span><div><b>Assistente</b><small id="ia-sub">visão do Estúdio</small></div>
        <span class="mudo peq" id="ia-uso"></span><button class="botao fantasma peq" data-acao="ia-fechar" aria-label="Minimizar">${ic("baixo")}</button></header>
      <div class="ia-escopo"><select class="entrada" aria-label="Canais do assistente" id="ia-canal" data-acao="ia-canal"><option value="todos">Todos os canais</option>${estado.canais.map(c=>`<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join("")}</select><button class="botao peq" data-acao="ia-resumo" aria-label="Atualizar resumo">${ic("recarregar")}</button></div>
      <div class="ia-msgs" id="ia-msgs"><div id="checkup" class="checkup"></div></div>
      <div class="ia-atalhos" id="ia-atalhos">${["Ideias para hoje", "Quanto falta para monetizar?", "Melhor horário para postar"].map((t) => `<button type="button" class="atalho" data-acao="ia-perguntar" data-p="${t}">${t}</button>`).join("")}</div>
      <form class="ia-form" data-form="ia"><input class="entrada" name="mensagem" required maxlength="1500" placeholder="Pergunte sobre seus canais…" autocomplete="off">
        <button class="enviar" type="submit" aria-label="Enviar">${ic("seta")}</button></form></aside>
    <nav class="abas" aria-label="Navegação"><span class="gota" aria-hidden="true"></span>${ABAS_CELULAR.map((k) => link(k)).join("")}<button type="button" class="aba-mais" data-acao="abrir-mais" ${ABAS_CELULAR.includes(r) ? "" : 'aria-current="page"'}>${ic("mais")}<span>Mais</span></button></nav>
  </div>`;
}

async function ir(forcar = false) {
  if (!estado.eu) return;
  if (document.querySelector(".folha")) fecharFolha();   // trocou de tela: a folha aberta (Mais/Canal) fecha sozinha
  if (estado.eu.papel === "gravador" && !ROTAS_GRAVADOR.includes(rotaAtual())) { location.replace("#/gameplay"); return; }   // o hashchange redesenha
  const r = rotaAtual();
  const rota = ROTAS[r] || ROTAS[""];
  if (saindo) { try { saindo(); } catch {} saindo = null; }
  if (forcar || !$(".casca")) app.innerHTML = casca();   // a casca (barra lateral) nasce uma vez; navegar só troca a tela
  else {
    $$(".nav a, .abas a").forEach((x) => (x.getAttribute("href") === `#/${r}` ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current")));
    const mais = document.querySelector(".aba-mais"); if (mais) { if (ABAS_CELULAR.includes(r)) mais.removeAttribute("aria-current"); else mais.setAttribute("aria-current", "page"); }
    $("#titulo").textContent = rota.titulo;
    $("#escopo").value = estado.escopo;
    $$(".seletor-canal").forEach((b) => (b.innerHTML = rotuloCanal()));
    const nova = document.createElement("main");   // quadro novo: uma tela que ainda carregava escreve no antigo, já fora da página
    nova.className = "conteudo"; nova.id = "tela"; $("#tela").replaceWith(nova);
    window.scrollTo(0, 0);
  }
  irmas(ROTAS[r] ? r : "");
  document.title = `${rota.titulo} · DASSH Estúdio`;
  requestAnimationFrame(moverGota);
  const tela = $("#tela");
  try { await rota.ver(tela); }
  catch (e) { if (e.status !== 401) tela.innerHTML = vazio("erro", "Não deu para carregar esta tela", e.message); }
}
window.addEventListener("hashchange", () => ir());

const vazio = (icone, titulo, texto = "", acao = "") => `<div class="vazio">${ic(icone)}<b>${esc(titulo)}</b>${texto ? `<div>${esc(texto)}</div>` : ""}${acao ? `<div class="linha-acoes" style="justify-content:center;margin-top:14px">${acao}</div>` : ""}</div>`;
const esqueleto = (n = 4, h = 18) => Array.from({ length: n }, () => `<div class="esqueleto" style="height:${h}px;margin:10px 0"></div>`).join("");
const corCanal = (c) => `style="--c:${esc(c || "#8796a8")}"`;

// ------------------------------------------------------------------ PULSO: a matriz e a próxima hora
async function carregarPulso(forcar = false) {
  if (forcar) invalidar("pulso:");
  estado.pulso = await cacheado(`pulso:${estado.escopo}`, () => api(`/api/dassh/pulso/${estado.escopo}`), 60000);
  return estado.pulso;
}
function matriz(p) {
  const rota = { radar: "motores", roteiro: "motores", producao: "revisao", revisao: "revisao", publicacao: "canais", audiencia: "canais", lead: "leads", venda: "receita" };
  return `<div class="matriz" role="list">${p.etapas.map((e) => {
    const v = p.total[e.id];
    const valor = e.id === "venda" && p.receita_centavos ? `${num(v)}` : curto(v);
    return `<a role="listitem" class="clip ${e.id === "producao" ? "humano" : ""}" href="#/${rota[e.id]}" title="${esc(e.faz)}">
      <span class="rot">${esc(e.nome === "Produção" ? "Revisão" : e.nome === "Aprovados" ? "Aprovados" : e.nome)}</span>
      <span class="val ${v === null || v === undefined ? "nulo" : ""}">${valor}</span>
      <span class="motor">${esc(e.id === "producao" ? "você decide" : e.motor)}</span></a>`;
  }).join("")}<span class="agulha" aria-hidden="true"></span></div>`;
}
function direcao(titulo, cards, ranking = []) {
  const dono = estado.eu?.papel === "dono";
  const topo = Math.max(1, ...ranking.map(c=>Number(c.views_28d)||0));
  return `<section class="direcao" aria-label="Resumo do Estúdio">
  <div class="d-cab"><div><span class="d-label">DASSH / ESTÚDIO</span><h2>${esc(titulo)}</h2></div>
  <div class="d-atalhos"><a href="#/revisao">Abrir revisão</a><a href="#/agenda">Agenda</a>${dono?'<a href="/gestao/backoffice/?aba=ofertas" target="_blank" rel="noopener">Portfólio ↗</a>':""}</div></div>
  <div class="d-grade">${cards.map(([nome,valor,rota])=>`<a class="d-kpi" href="#/${rota}"><small>${esc(nome)}</small><b>${esc(valor)}</b></a>`).join("")}</div>
  ${ranking.length?`<div class="d-rank"><span class="d-label">MAIS VISTOS · 28 DIAS</span>${ranking.map(x=>{
    const nome=estado.canais.find(c=>c.id===x.canal)?.nome || x.canal;
    return `<div><span title="${esc(nome)}">${esc(nome)}</span><progress aria-label="${esc(nome)}" value="${Number(x.views_28d)||0}" max="${topo}"></progress><b>${curto(x.views_28d)}</b></div>`;
  }).join("")}</div>`:""}</section>`;
}
function resumoDeAudiencia(comp) {
  const soma = campo => {
    const valores=comp.map(c=>c[campo]).filter(x=>x!=null && Number.isFinite(Number(x)));
    return valores.length ? curto(valores.reduce((n,v)=>n+Number(v),0)) : "—";
  };
  return direcao("Audiência dos canais",[
    ["Canais no comparativo",num(comp.length),"canais"],["Inscrições somadas",soma("inscritos"),"metricas"],
    ["Visualizações · 24 h",soma("views_24h"),"metricas"],["Visualizações · 28 dias",soma("views_28d"),"metricas"]
  ],comp.filter(x=>Number(x.views_28d)>0).slice(0,4));
}

async function verPulso(tela) {
  tela.innerHTML = `<div class="matriz">${Array.from({ length: 8 }, () => '<div class="clip esqueleto"></div>').join("")}</div><div class="grade-2 secao"><div class="painel pad">${esqueleto(5, 40)}</div><div class="painel pad">${esqueleto(8)}</div></div>`;
  const p = await carregarPulso();
  const ativos = p.canais.filter((r) => Object.values(r.funil).some((v) => v));
  const temLead = p.canais.some((r) => r.funil.lead);
  tela.innerHTML = direcao("Operação de conteúdo",[
    ["Aguardando revisão",num(p.total?.producao),"revisao"],["Publicações · 7 dias",num(p.total?.publicacao),"agenda"],
    ["Visualizações · 24 h",curto(p.total?.audiencia),"metricas"],["Falhas de envio",num(p.falhas_envio),"envios"]
  ]) + `
    <section class="secao">
      <div class="secao-topo"><h2>Fluxo de produção</h2><p>Do radar à venda, somando ${p.canais.length === 1 ? "este canal" : `${p.canais.length} canais`}. ${p.receita_centavos ? `Receita em 30 dias: <b class="num">${brl(p.receita_centavos)}</b>.` : ""}</p>
        <div class="dir"><span class="mudo peq">atualizado ${quando(p.gerado)}</span><button class="botao peq" data-acao="atualizar-pulso">${ic("recarregar")}Atualizar</button></div></div>
      ${matriz(p)}
    </section>
    <div class="grade-pulso secao">
      <section><div class="secao-topo"><h2>Próxima hora</h2><p>Ordenado pelo que está mais perto do dinheiro.</p></div>
        <div class="painel acoes">${p.acoes.length ? p.acoes.map((a, i) => `<a class="acao ${i === 0 ? "topo1" : ""}" href="#/${esc(a.rota)}">
            <span class="ic">${ic(ICONE_ACAO[a.tipo] || "raio")}</span>
            <div><b>${esc(a.titulo)}</b><p><span class="chip-canal"><span class="canal-cor" ${corCanal(a.cor)}></span>${esc(a.canal_nome)}</span> · ${esc(a.porque)}</p></div>
            <span class="seta">${ic("seta")}</span></a>`).join("") : vazio("ok", "Nada urgente", "Sua fila está em dia. Confira a agenda de publicações.")}</div>
      </section>
      <section><div class="secao-topo"><h2>Canais</h2><p>${ativos.length} com movimento</p></div>
        <div class="painel tabela-w"><table class="tabela"><thead><tr><th>Canal</th><th class="n">Revisar</th><th class="n">Publ. 7d</th><th class="n">Views 24h</th>${temLead ? '<th class="n">Leads</th>' : ""}<th class="n">Vendas</th><th>Redes</th></tr></thead>
        <tbody>${p.canais.slice().sort((a, b) => (b.funil.audiencia || 0) - (a.funil.audiencia || 0) || (b.funil.producao || 0) - (a.funil.producao || 0)).map((r) => `<tr>
          <td><span class="chip-canal"><span class="canal-cor" ${corCanal(r.cor)}></span><b>${esc(r.nome)}</b></span></td>
          ${["producao", "publicacao", "audiencia", ...(temLead ? ["lead"] : []), "venda"].map((k) => `<td class="n ${r.funil[k] ? "" : "zero"}">${k === "audiencia" ? curto(r.funil[k]) : num(r.funil[k])}</td>`).join("")}
          <td><span class="redes">${[["youtube", "YT"], ["instagram", "IG"], ["tiktok", "TT"]].map(([k, s]) => `<span class="rede ${r.conexoes[k] ? "on" : ""}" title="${k}: ${r.conexoes[k] ? "conectado" : "não conectado"}">${s}</span>`).join("")}</span>
          ${r.token_dias !== null && r.token_dias < 2 ? `<span class="selo ${r.token_dias < 0 ? "erro" : "alerta"}" title="autorização do YouTube">YT ${r.token_dias < 0 ? "vencido" : r.token_dias.toFixed(1) + " d"}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>
      </section>
    </div>`;
}

// ------------------------------------------------------------------ páginas curtas: nenhuma lista rola sem fim
const _pag = {};   // página atual de cada lista; sobrevive às atualizações silenciosas
function paginar(caixa, seletor, id, tam = 15) {
  if (!caixa) return;
  const itens = [...caixa.children].filter((x) => x.matches(seletor)), total = Math.max(1, Math.ceil(itens.length / tam));
  const alvo = caixa.tagName === "TBODY" ? caixa.closest("table").parentElement : caixa;
  [...alvo.children].filter((x) => x.classList.contains("paginas")).forEach((x) => x.remove());
  const p = _pag[id] = Math.min(Math.max(0, _pag[id] || 0), total - 1);
  itens.forEach((x, n) => x.classList.toggle("fora-pagina", Math.floor(n / tam) !== p));   // imagem fora da página não carrega
  if (total === 1) return;
  const nav = document.createElement("nav");
  nav.className = "paginas"; nav.setAttribute("aria-label", "Páginas da lista");
  nav.innerHTML = `<button type="button" class="botao peq" ${p ? "" : "disabled"}>Anterior</button><span class="mudo peq num">${num(p * tam + 1)} a ${num(Math.min(itens.length, (p + 1) * tam))} de ${num(itens.length)}</span><button type="button" class="botao peq" ${p < total - 1 ? "" : "disabled"}>Próxima</button>`;
  const mudar = (d) => { _pag[id] = p + d; paginar(caixa, seletor, id, tam); caixa.scrollIntoView({ block: "start" }); };
  nav.firstElementChild.onclick = () => mudar(-1); nav.lastElementChild.onclick = () => mudar(1);
  alvo.append(nav);
}

// ------------------------------------------------------------------ REVISÃO: decidir rápido, com teclado
const rev = { itens: [], atual: null, q: "", detalhe: null, selecao: null };   // selecao: Set de chaves com "Selecionar vários" ligado
async function verRevisao(tela) {
  tela.innerHTML = `<div class="revisao"><div class="painel lista-rev"><div style="padding:12px;border-bottom:1px solid var(--linha)"><div class="busca">${ic("busca")}<input class="entrada" id="busca-rev" placeholder="Buscar por título, canal ou tipo" value="${esc(rev.q)}"></div></div><div id="lista-rev">${esqueleto(6, 52)}</div></div><div id="palco">${esqueleto(3, 300)}</div></div>`;
  $("#busca-rev").addEventListener("input", debounce((e) => { rev.q = e.target.value; _pag.revisao = 0; carregarListaRev(); }, 250));
  const tecla = (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    const i = rev.itens.findIndex((x) => x.chave === rev.atual?.chave);
    if (e.key === "j" || e.key === "ArrowDown") { e.preventDefault(); abrirItem(rev.itens[Math.min(i + 1, rev.itens.length - 1)]); }
    else if (e.key === "k" || e.key === "ArrowUp") { e.preventDefault(); abrirItem(rev.itens[Math.max(i - 1, 0)]); }
    else if (e.key === "a" && !e.ctrlKey) { e.preventDefault(); $('[data-acao="aprovar"]')?.click(); }
    else if (e.key === "A") { e.preventDefault(); $('[data-acao="aprovar-publicar"]')?.click(); }
    else if (e.key === "r") { e.preventDefault(); $("#motivo")?.focus(); }
  };
  document.addEventListener("keydown", tecla);
  saindo = () => document.removeEventListener("keydown", tecla);
  await carregarListaRev();
}
async function carregarListaRev() {
  const d = await api(`/api/revisao/${estado.escopo}?por_pagina=200&q=${encodeURIComponent(rev.q)}`);
  rev.itens = d.itens;
  const lista = $("#lista-rev");
  if (!lista) return;
  if (!d.itens.length) {
    lista.innerHTML = vazio("ok", rev.q ? "Nada com essa busca" : "Fila limpa", rev.q ? "" : "Tudo o que a matriz produziu já passou por você.",
      '<button class="botao primario" data-acao="novo-post">Enviar vídeo do celular</button>');
    $("#palco").innerHTML = "";
    return;
  }
  if (rev.selecao) for (const k of [...rev.selecao]) if (!d.itens.some((x) => x.chave === k)) rev.selecao.delete(k);
  lista.innerHTML = `${barraSelecao()}<div class="mudo peq" style="padding:10px 14px">${d.total} esperando · <button class="botao peq" data-acao="novo-post">Enviar vídeo</button> · <button class="botao peq" data-acao="rev-selecionar" aria-pressed="${!!rev.selecao}">${rev.selecao ? "Cancelar seleção" : "Selecionar vários"}</button><span class="so-teclado"> · <span class="mono">J/K</span> navega · <span class="mono">A</span> aprova · <span class="mono">Shift+A</span> aprova e envia</span></div>` +
    d.itens.map((x) => `<button class="item-rev${rev.selecao ? " com-marca" : ""}" role="option" data-acao="abrir-item" data-chave="${esc(x.chave)}" aria-selected="${rev.atual?.chave === x.chave}">
      ${rev.selecao ? `<span class="marca-sel" aria-hidden="true">${rev.selecao.has(x.chave) ? "✓" : ""}</span>` : ""}<span class="mini">${x.rota === "cortes" ? `<img loading="lazy" alt="" src="/midia-corte/${esc(x.canal)}/${esc(x.chave)}/capa.jpg">` : `<img loading="lazy" alt="" src="/midia/${esc(x.canal)}/aguardando/${esc(x.chave)}/thumb_1.jpg">`}</span>
      <span><b>${esc(x.titulo)}</b><span class="meta"><span class="chip-canal"><span class="canal-cor" ${corCanal(estado.canais.find((c) => c.id === x.canal)?.cor)}></span>${esc(x.nome)}</span>· ${esc(x.tipo)}</span>${x.sem_ia ? `<span class="selo alerta">texto-modelo, sem IA</span>` : ""}</span></button>`).join("");
  $$("#lista-rev img").forEach((im) => im.addEventListener("error", () => im.remove(), { once: true }));
  abrirItem(rev.itens.find((x) => x.chave === rev.atual?.chave) || rev.itens[0]);
}
// O que o editor automático fez e a autoconferência dele: quem aprova vê que o vídeo foi checado
function laudoEdicao(e) {
  const l = e.laudo || {}, itens = l.itens || [], ok = itens.filter((i) => i.ok).length;
  const feito = [`${num(e.antes_s)} s → ${num(e.depois_s)} s`, e.cortes ? `${e.cortes} cortes de pausa` : "", e.legenda ? "legenda palavra por palavra" : "",
    e.rosto ? "enquadrado no rosto" : "", e.gancho ? "gancho animado" : "", e.encerramento ? "encerramento" : "", e.volume ? `volume ${e.volume}` : ""].filter(Boolean);
  return `<details class="laudo ${l.aprovado === false ? "ruim" : ""}"><summary>${ic(l.aprovado === false ? "alerta" : "ok")}<b>Editado pelo Estúdio</b>
      <span class="mudo peq">${itens.length ? `conferência ${ok} de ${itens.length} ✓` : ""}</span></summary>
    <p class="peq" style="margin:8px 0">${esc(feito.join(" · "))}</p>
    ${itens.map((i) => `<div class="laudo-item ${i.ok ? "ok" : i.alerta ? "alerta" : "falha"}"><span>${i.ok ? "✓" : i.alerta ? "!" : "✗"}</span><span>${esc(i.item)}</span><b class="num">${esc(i.valor)}</b></div>`).join("")}</details>`;
}
function barraSelecao() {
  if (!rev.selecao) return "";
  const n = rev.selecao.size;
  return `<div class="barra-sel" id="barra-sel"><b>${n} selecionado${n === 1 ? "" : "s"}</b>
    <button class="botao peq" data-acao="rev-todos">Todos</button>
    <button class="botao peq primario" data-acao="rev-lote" ${n ? "" : "disabled"} title="Aprova cada peça com o título mais fiel ao conteúdo, público, e envia às redes conectadas">${ic("play")}Aprovar e enviar</button></div>`;
}
function alternarSelecao(chave) {
  if (rev.selecao.has(chave)) rev.selecao.delete(chave); else rev.selecao.add(chave);
  const b = $(`.item-rev[data-chave="${CSS.escape(chave)}"] .marca-sel`); if (b) b.textContent = rev.selecao.has(chave) ? "✓" : "";
  const barra = $("#barra-sel"); if (barra) barra.outerHTML = barraSelecao();   // atualiza só a barra
}
// Envio em lote: cada peça escolhida pela pessoa é aprovada e enviada (um toque), uma por vez; a lista da Revisão se atualiza.
async function enviarLote(botao) {
  const escolhidos = rev.itens.filter((x) => rev.selecao?.has(x.chave));
  if (!escolhidos.length) return;
  // 09/12/2026: sem confirmação; o servidor escolhe o título mais fiel ao conteúdo de cada peça.
  await ocupado(botao, async () => {
    let ok = 0; const falhas = [];
    for (const [i, x] of escolhidos.entries()) {
      botao.innerHTML = `${ic("play")}Enviando ${i + 1} de ${escolhidos.length}…`;
      const rota = x.rota === "cortes" ? `/api/canal/${x.canal}/cortes/${encodeURIComponent(x.chave)}/um-toque` : `/api/canal/${x.canal}/pacote/${encodeURIComponent(x.chave)}/um-toque`;
      try { await api(rota, { metodo: "POST" }); ok++; rev.selecao.delete(x.chave); }
      catch (e) { if (e.status === 401) throw e; falhas.push(`${x.titulo}: ${e.message}`); }
    }
    toast(`${ok} aprovada(s) e enviada(s).${falhas.length ? ` ${falhas.length} ficaram na fila: ${falhas[0]}` : ""}`, falhas.length && !ok ? "erro" : "ok");
    if (!rev.selecao.size) rev.selecao = null;
    invalidar("pulso:");
    await carregarListaRev();
    carregarPulso().then(atualizarBadges).catch(() => {});
  });
}
async function abrirItem(x) {
  if (!x) return;
  rev.atual = x;
  $$(".item-rev").forEach((b) => b.setAttribute("aria-selected", b.dataset.chave === x.chave));
  const pos = rev.itens.findIndex((y) => y.chave === x.chave);
  if (pos >= 0) { _pag.revisao = Math.floor(pos / 20); paginar($("#lista-rev"), ".item-rev", "revisao", 20); }   // J/K leva à página da peça
  $(`.item-rev[data-chave="${CSS.escape(x.chave)}"]`)?.scrollIntoView({ block: "nearest" });
  const palco = $("#palco");
  palco.innerHTML = esqueleto(3, 260);
  const canal = estado.canais.find((c) => c.id === x.canal) || {};
  if (x.rota === "cortes") {
    const d = await api(`/api/canal/${x.canal}/cortes?grupo=aguardando&por_pagina=5&q=${encodeURIComponent(x.chave)}`);
    const c = d.itens.find((i) => i.chave === x.chave);
    if (!c) { palco.innerHTML = vazio("alerta", "Esta peça mudou de etapa", "Atualize a lista."); return; }
    rev.detalhe = { tipo: "corte", c, canal };
    const slides = (c.carrossel || []).filter((s) => /^slides\/\d{2}\.jpg$/.test(s));
    const conex = canal.conexoes || {};
    const base = `/midia-corte/${esc(x.canal)}/${esc(x.chave)}/`;
    palco.innerHTML = `<div class="palco">
      <div><div class="midia${!slides.length && c.formato === "horizontal" ? " horizontal" : ""}" id="midia">${slides.length ? `<img src="${base}${slides[0]}" alt="Lâmina 1">` : c._video ? `<video src="${base}corte.mp4" controls playsinline preload="metadata" poster="${c._capa ? base + "capa.jpg" : ""}"></video>` : vazio("vazio", "Sem mídia")}</div>
        ${slides.length ? `<div class="laminas">${slides.map((s, i) => `<button data-acao="lamina" data-src="${base}${s}" aria-pressed="${i === 0}"><img loading="lazy" src="${base}${s}" alt="Lâmina ${i + 1}"></button>`).join("")}${c._video ? `<button data-acao="lamina" data-video="${base}corte.mp4">${ic("play")}</button>` : ""}</div>` : ""}</div>
      <div class="lista-form">
        <div class="linha-acoes"><span class="chip-canal"><span class="canal-cor" ${corCanal(canal.cor)}></span><b>${esc(canal.nome)}</b></span><span class="selo-auto" data-canal="${esc(x.canal)}"></span><span class="selo">${esc(x.tipo)}</span>${c.cta ? `<span class="selo ok" title="palavra do CTA">CTA ${esc(c.cta)}</span>` : ""}<span class="mudo peq">${quando(c.criado_em)}</span></div>
        ${c.parecido_com ? `<div class="aviso alerta"><span>${ic("alerta")}</span><div><b>Tema parecido com algo que o canal já tem</b> (${Math.round((c.parecido_com.similaridade || 0) * 100)}%):<br>“${esc(c.parecido_com.titulo)}”.<br><span class="peq">Se for o mesmo assunto, recuse com o motivo “repetido”; se for um ângulo novo, aprove normalmente.</span></div></div>` : ""}
        ${c.edicao ? laudoEdicao(c.edicao) : ""}
        <fieldset class="opcoes-titulo" style="border:0;padding:0;margin:0"><legend class="campo" style="margin-bottom:8px"><span>Título</span></legend>
          ${(c.titulos || []).map((t, i) => `<label class="opcao"><input type="radio" name="titulo" value="${esc(t)}" ${i === 0 ? "checked" : ""}><span>${esc(t)}</span></label>`).join("")}
          <input class="entrada" id="titulo-livre" maxlength="100" placeholder="Ou escreva outro título"></fieldset>
        <div class="campo"><span>Onde publicar</span><div class="plataformas">${["youtube", "instagram", "tiktok"].map((p) => `<label><input type="checkbox" name="plat" value="${p}" ${(c.plataformas_sugeridas || []).includes(p) ? "checked" : ""}>${p === "youtube" ? "YouTube" : p === "instagram" ? "Instagram" : "TikTok"}${conex[p]?.conectado ? "" : ' <span class="selo alerta">desconectado</span>'}</label>`).join("")}</div></div>
        <div class="campo"><span>Visibilidade</span>${canal.recursos?.so_privado ? `<p class="mudo peq">Este canal está travado em <b>privado</b>: só vocês assistem.</p><button data-acao="priv" data-v="privado" aria-pressed="true" hidden></button>` : `<div class="seg" role="group"><button data-acao="priv" data-v="privado" aria-pressed="true">Privado</button><button data-acao="priv" data-v="publico" aria-pressed="false">Público</button></div>`}</div>
        ${c.legenda || c.descricao ? `<div class="campo"><span>Legenda</span><div class="texto-legenda">${esc(c.legenda || c.descricao)}</div></div>` : ""}
        <div class="campo"><span>Recusar com motivo (opcional)</span><input class="entrada" id="motivo" maxlength="300" placeholder="Ex.: imagem fora do tema"></div>
        <div class="barra-decisao">
          <button class="botao primario" data-acao="aprovar-publicar">${ic("play")}Aprovar e enviar <kbd>⇧A</kbd></button>
          <button class="botao" data-acao="aprovar">Só aprovar <kbd>A</kbd></button>
          <button class="botao perigo" data-acao="recusar">Recusar</button></div>
      </div></div>`;
  } else {
    const d = await api(`/api/canal/${x.canal}/pacote/aguardando/${encodeURIComponent(x.chave)}`);
    rev.detalhe = { tipo: "pacote", d, canal };
    const base = `/midia/${esc(x.canal)}/aguardando/${esc(x.chave)}/`;
    const cats = await cacheado("categorias", () => api("/api/categorias-recusa"), 3600e3);
    palco.innerHTML = `<div class="lista-form">
      <div class="midia horizontal">${d._previa_arquivo ? `<video src="${base}${esc(d._previa_arquivo)}" controls playsinline preload="metadata" poster="${base}thumb_1.jpg"></video>` : `<img src="${base}thumb_1.jpg" alt="">`}</div>
      <div class="linha-acoes"><span class="chip-canal"><span class="canal-cor" ${corCanal(canal.cor)}></span><b>${esc(canal.nome)}</b></span><span class="selo-auto" data-canal="${esc(x.canal)}"></span><span class="selo">vídeo longo</span>
        ${d.horas ? `<span class="selo">${esc(d.horas)} h</span>` : ""}${d.qa ? `<span class="selo ${d.qa.resultado === "ok" ? "ok" : "alerta"}">QA ${esc(d.qa.resultado || "—")}</span>` : ""}</div>
      <fieldset class="opcoes-titulo" style="border:0;padding:0;margin:0"><legend class="campo" style="margin-bottom:8px"><span>Título</span></legend>
        ${(d.opcoes || []).map((o, i) => `<label class="opcao"><input type="radio" name="titulo-idx" value="${i + 1}" ${i === 0 ? "checked" : ""}><span>${esc(o.titulo)}</span></label>`).join("")}</fieldset>
      <div class="campo"><span>Miniatura</span><div class="thumbs">${(d.thumbs || []).map((t, i) => `<label><input type="radio" name="thumb" value="${i + 1}" ${i === 0 ? "checked" : ""}><img loading="lazy" src="${base}${esc(typeof t === "string" ? t : t.arquivo || `thumb_${i + 1}.jpg`)}" alt="Miniatura ${i + 1}"></label>`).join("")}</div></div>
      <div class="grade-2"><label class="campo"><span>Publicar em (opcional)</span><input class="entrada" type="datetime-local" id="publicar-em"></label>
        <div class="campo"><span>Visibilidade</span>${canal.recursos?.so_privado ? `<p class="mudo peq">Este canal está travado em <b>privado</b>: só vocês assistem.</p><button data-acao="priv" data-v="privado" aria-pressed="true" hidden></button>` : `<div class="seg" role="group"><button data-acao="priv" data-v="privado" aria-pressed="true">Privado/agendado</button><button data-acao="priv" data-v="publico" aria-pressed="false">Público agora</button></div>`}</div></div>
      <label class="campo"><span>Se for recusar, por quê</span><select class="entrada" id="categoria">${cats.map((c) => `<option>${esc(c)}</option>`).join("")}</select></label>
      <div class="barra-decisao">
        <button class="botao primario" data-acao="aprovar-publicar" title="Com 1º título, 1ª miniatura, público e sem data, envia agora; com outras escolhas, aprova e o Publicador envia na próxima rodada">${ic("play")}Aprovar e enviar <kbd>⇧A</kbd></button>
        <button class="botao" data-acao="aprovar">Só aprovar <kbd>A</kbd></button>
        <button class="botao perigo" data-acao="recusar">Recusar</button></div>
    </div>`;
  }
  seloAutomatico(x.canal);
}
// Mesmo aviso em todo canal: a publicação automática está ligada ou não (muda em Agenda).
async function seloAutomatico(cid) {
  try {
    const a = await cacheado(`auto:${cid}`, () => api(`/api/canal/${cid}/automatico`), 60000);
    $$(`.selo-auto[data-canal="${CSS.escape(cid)}"]`).forEach((el) => {
      el.innerHTML = a.automatico ? `<a class="selo ok" href="#/agenda" title="Ligada por ${esc(a.por || "o dono")}">Publicação automática ligada</a>`
        : '<a class="selo" href="#/agenda" title="Cada peça passa por você">Publicação automática desligada</a>';
    });
  } catch { /* sem o selo, a revisão segue normal */ }
}
async function decidir(acao, botao) {
  const x = rev.atual, det = rev.detalhe;
  if (!x || !det) return;
  const priv = $('[data-acao="priv"][aria-pressed="true"]')?.dataset.v || "privado";
  await ocupado(botao, async () => {
    if (det.tipo === "corte") {
      const titulo = $("#titulo-livre").value.trim() || $('input[name="titulo"]:checked')?.value || x.titulo;
      const plats = $$('input[name="plat"]:checked').map((i) => i.value);
      if (acao === "recusar") {
        await api(`/api/canal/${x.canal}/cortes/${encodeURIComponent(x.chave)}/recusar`, { metodo: "POST", corpo: { motivo: $("#motivo").value } });
        toast("Recusado. A matriz aprende com o motivo.");
      } else {
        if (!plats.length) throw new Error("Escolha ao menos uma rede.");
        await api(`/api/canal/${x.canal}/cortes/${encodeURIComponent(x.chave)}/aprovar`, { metodo: "POST", corpo: { titulo, plataformas: plats, privacidade: priv } });
        if (acao === "aprovar-publicar") {
          const conectadas = plats.filter((p) => det.canal.conexoes?.[p]?.conectado);
          if (conectadas.length) await api(`/api/canal/${x.canal}/cortes/${encodeURIComponent(x.chave)}/publicar`, { metodo: "POST", corpo: { plataformas: conectadas } });
          toast(conectadas.length ? `Aprovado e na fila de publicação (${conectadas.join(", ")}).` : "Aprovado. Nenhuma das redes escolhidas está conectada.");
        } else toast("Aprovado.");
      }
    } else {
      if (acao === "recusar") {
        await api(`/api/canal/${x.canal}/pacote/${encodeURIComponent(x.chave)}/recusar`, { metodo: "POST", corpo: { categoria: $("#categoria").value, texto: "" } });
        toast("Recusado.");
      } else if (acao === "aprovar-publicar" && Number($('input[name="titulo-idx"]:checked')?.value || 1) === 1
          && Number($('input[name="thumb"]:checked')?.value || 1) === 1 && priv === "publico" && !$("#publicar-em").value) {
        await api(`/api/canal/${x.canal}/pacote/${encodeURIComponent(x.chave)}/um-toque`, { metodo: "POST" });
        toast("Aprovado e enviando ao YouTube (público).");
      } else {
        const quandoPub = $("#publicar-em").value;
        await api(`/api/canal/${x.canal}/pacote/${encodeURIComponent(x.chave)}/aprovar`, { metodo: "POST", corpo: {
          titulo: Number($('input[name="titulo-idx"]:checked')?.value || 1), thumb: Number($('input[name="thumb"]:checked')?.value || 1),
          publicar_em: quandoPub ? quandoPub.replace("T", " ") : null, privacidade: priv } });
        toast(acao === "aprovar-publicar" ? "Aprovado com as suas escolhas. O Publicador envia na próxima rodada." : "Aprovado. O Publicador envia na próxima rodada.");
      }
    }
    invalidar("pulso:");
    const i = rev.itens.findIndex((y) => y.chave === x.chave);
    rev.atual = rev.itens[i + 1] || rev.itens[i - 1] || null;
    await carregarListaRev();
    carregarPulso().then(atualizarBadges).catch(() => {});
  });
}
function atualizarBadges() {
  for (const [k, v] of [["revisao", estado.pulso?.total?.producao], ["leads", estado.pulso?.total?.lead], ["envios", estado.pulso?.falhas_envio]]) {
    $$(`a[href="#/${k}"]`).forEach((a) => { a.querySelector(".badge")?.remove(); if (v) a.insertAdjacentHTML("beforeend", `<span class="badge">${v > 99 ? "99+" : v}</span>`); });
  }
}

// ------------------------------------------------------------------ ENVIOS: o que saiu, o que falhou e o botão que resolve
const NOME_REDE = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok" };
const ROTULO_ESTADO = { no_ar: "no ar", falhou: "falhou", bloqueado: "não conectado", pendente: "pendente", na_fila: "na fila", enviando: "enviando" };
const CLASSE_ESTADO = { no_ar: "ok", falhou: "erro", bloqueado: "alerta", pendente: "", na_fila: "", enviando: "" };
let filtroEnvio = "tudo";
function botoesAcao(item, d) {
  const g = (d.diagnostico || {}).acao, base = `data-canal="${esc(item.canal)}" data-chave="${esc(item.chave)}" data-rede="${d.rede}"`;
  const b = [];
  if (g === "reconectar" && d.estado !== "bloqueado") b.push(`<a class="botao peq primario" href="#/canais">${ic("conexao")}Reconectar ${NOME_REDE[d.rede]}</a>`);
  if (g === "religar_link") b.push(`<button class="botao peq primario" data-acao="link-ligar-rapido">${ic("conexao")}Ligar acesso externo</button>`);
  if (g === "revisar") b.push(`<a class="botao peq" href="#/revisao">Abrir na revisão</a>`);
  const s = d.situacao;
  if (d.estado === "falhou" && s) {
    if (s.publicado === "privado" || (d.rede === "youtube" && s.publicado === "duvida")) b.push(`<a class="botao peq primario" href="https://studio.youtube.com" target="_blank" rel="noopener">${ic("externo")}Abrir o YouTube Studio</a>`);
    if (s.publicado !== "privado") b.push(`<button class="botao peq ${s.reenvio_seguro && !b.length ? "primario" : "fantasma"}" data-acao="reenviar" ${base} data-seguro="${s.reenvio_seguro ? 1 : 0}" data-cat="${esc(s.categoria || "")}">${ic("recarregar")}${s.quem === "robo" ? "Tentar agora" : "Reenviar"}</button>`);
    if (s.publicado !== "nao") b.push(`<button class="botao peq fantasma" data-acao="ja-no-ar" ${base}>Já está no ar</button>`);
  } else if (d.estado === "falhou") {
    b.push(`<button class="botao peq ${g === "verificar" || g === "reenviar" ? "primario" : ""}" data-acao="reenviar" ${base} data-cat="${esc(d.diagnostico?.categoria || "")}">${ic("recarregar")}Reenviar</button>`);
    b.push(`<button class="botao peq fantasma" data-acao="ja-no-ar" ${base}>Já está no ar</button>`);
  }
  if (d.estado === "pendente" && !item.longo) b.push(`<button class="botao peq" data-acao="reenviar" ${base}>${ic("play")}Enviar</button>`);
  if (d.estado === "pendente" && item.longo) b.push(`<button class="botao peq" data-acao="enviar-longo" ${base}>${ic("play")}Enviar agora</button>`);
  return b.join("");
}
// progresso: fase muda o estilo da barra (preparando → enviando → finalizando → no ar)
const ATIVOS = ["na_fila", "enviando"];
function fase(x) {
  if (x.estado === "no_ar") return ["fase-ok", "no ar"];
  if (x.estado === "na_fila") return ["fase-fila", "na fila"];
  const p = x.progresso || 0;
  return p < 25 ? ["fase-prep", "preparando"] : p < 90 ? ["fase-envio", "enviando"] : ["fase-fim", "finalizando"];
}
const chaveDest = (i, x) => `${i.canal}|${i.chave}|${x.rede}`;
function barra(pct, cls = "", rotulo = "") { return `<div class="prog ${cls}" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.max(2, Math.min(100, pct))}%"></i></div>${rotulo}`; }
function painelProgresso(d) {
  const ativos = [];
  for (const i of d.itens) for (const x of i.destinos) if (ATIVOS.includes(x.estado)) ativos.push({ i, x });
  if (!ativos.length) return "";
  const media = (l) => l.reduce((s, a) => s + (a.x.progresso || 0), 0) / l.length;
  const redes = ["youtube", "instagram", "tiktok"].map((r) => [r, ativos.filter((a) => a.x.rede === r)]).filter(([, l]) => l.length);
  return `<section class="painel pad prog-geral" id="prog-geral"><div class="linha-acoes" style="justify-content:space-between"><b>Enviando ${num(ativos.length)} publicação(ões)</b><b class="num" data-geral-pct>${Math.round(media(ativos))}%</b></div>
    ${barra(media(ativos), "grande fase-envio")}
    <div class="prog-redes">${redes.map(([r, l]) => `<div data-rede-prog="${r}"><div class="linha-acoes" style="justify-content:space-between"><span>${NOME_REDE[r]} · ${num(l.length)}</span><span class="num peq" data-pct>${Math.round(media(l))}%</span></div>${barra(media(l), "fase-envio")}</div>`).join("")}</div></section>`;
}
function assinaturaEnvios(d) { return JSON.stringify(d.itens.map((i) => i.destinos.map((x) => `${chaveDest(i, x)}:${x.estado}`))); }
function atualizarProgresso(d) {   // só mexe nas barras e números: nada pisca
  const ativos = [];
  for (const i of d.itens) for (const x of i.destinos) {
    const el = document.querySelector(`[data-dest="${CSS.escape(chaveDest(i, x))}"]`);
    if (!el) continue;
    if (ATIVOS.includes(x.estado)) ativos.push(x);
    const [cls, rot] = fase(x), b = el.querySelector(".prog");
    if (b) { b.className = `prog ${cls}`; b.querySelector("i").style.width = `${Math.max(2, x.progresso || 0)}%`; b.setAttribute("aria-valuenow", x.progresso || 0); }
    const t = el.querySelector("[data-fase]"); if (t) t.textContent = `${rot} · ${num(x.progresso || 0)}%`;
  }
  const g = $("#prog-geral");
  if (g && ativos.length) {
    const m = ativos.reduce((s, x) => s + (x.progresso || 0), 0) / ativos.length;
    g.querySelector("[data-geral-pct]").textContent = `${Math.round(m)}%`; g.querySelector(".prog.grande i").style.width = `${Math.max(2, m)}%`;
    for (const box of g.querySelectorAll("[data-rede-prog]")) {
      const l = ativos.filter((x) => x.rede === box.dataset.redeProg); if (!l.length) continue;
      const mr = l.reduce((s, x) => s + (x.progresso || 0), 0) / l.length;
      box.querySelector("[data-pct]").textContent = `${Math.round(mr)}%`; box.querySelector(".prog i").style.width = `${Math.max(2, mr)}%`;
    }
  }
}
let _assinEnvios = "", rodadaEnvios = 0;
function enviosValidos(d) {
  return !!d?.resumo && Array.isArray(d.itens) && d.itens.every(i => Array.isArray(i?.destinos) &&
    i.destinos.every(x => x?.rede && x.estado));
}
async function resumoPorCanal(tela, vigente) {
  const canais = [...estado.canais];
  tela.innerHTML = '<section class="painel pad"><h2>Envios por canal</h2><p class="mudo">Resumo geral indisponível. Abra um canal para conferir as peças e os comprovantes.</p><div data-resumo></div></section>';
  const lista = tela.querySelector("[data-resumo]");
  if (!canais.length) lista.textContent = "Nenhum canal disponível para consulta.";
  const linhas = canais.map(c => {
    const div = document.createElement("div");
    div.className = "regra";
    div.innerHTML = `<button class="botao peq" data-acao="escolher-canal" data-v="${esc(c.id)}">${esc(c.nome)}</button><span>Consultando…</span>`;
    lista.append(div);
    return div.querySelector("span");
  });
  let pos = 0;
  async function ler() {
    while (pos < canais.length && vigente() && lista.isConnected) {
      const j = pos++;
      try {
        const d = await api("/api/dassh/envios/" + encodeURIComponent(canais[j].id));
        if (!enviosValidos(d)) throw new Error("incompleto");
        const ig = d.itens.flatMap(i => i.destinos).filter(x => x.rede === "instagram");
        const contar = (...estados) => ig.filter(x => estados.includes(x.estado)).length;
        linhas[j].textContent = ig.length ? `Instagram · ${contar("falhou","bloqueado")} parados · ${contar("na_fila","enviando")} em envio · ${contar("no_ar")} no ar na lista` : "Sem destinos Instagram na lista";
      } catch { linhas[j].textContent = "Leitura indisponível"; }
    }
  }
  await Promise.all([ler(), ler()]);
}
async function verEnvios(tela, silencioso = false) {
  if (!silencioso) tela.innerHTML = esqueleto(6, 56);
  const rodada = ++rodadaEnvios, canal = estado.escopo;
  const vigente = () => rodada === rodadaEnvios && canal === estado.escopo && tela.isConnected && rotaAtual() === "envios";
  const d = await api(`/api/dassh/envios/${canal}`);
  if (!vigente()) return;
  if (!enviosValidos(d)) {
    _assinEnvios = "";
    if (canal === "todos") return resumoPorCanal(tela, vigente);
    tela.innerHTML = '<p class="painel pad">Relatório incompleto. Atualize a página antes de tentar um envio.</p>';
    return;
  }
  if (silencioso && assinaturaEnvios(d) === _assinEnvios && tela.isConnected) { atualizarProgresso(d); agendarEnvios(tela, d); return; }
  _assinEnvios = assinaturaEnvios(d);
  const abertos = new Set([...tela.querySelectorAll("[data-dest] details[open]")].map((x) => x.closest("[data-dest]").dataset.dest));
  const causasAbertas = new Set([...tela.querySelectorAll("details[open]")].map((x) => x.closest("[data-causa]")?.dataset.causa).filter(Boolean));
  const r = d.resumo, comCausas = Array.isArray(d.causas);
  const filtros = { atencao: (i) => i.destinos.some((x) => x.estado === "falhou"), pendente: (i) => i.destinos.some((x) => x.estado === "pendente"),
    fila: (i) => i.destinos.some((x) => ["na_fila", "enviando"].includes(x.estado)), enviados: (i) => i.destinos.some((x) => x.estado === "no_ar"),
    tudo: () => true };
  const conta = Object.fromEntries(Object.entries(filtros).map(([k, f]) => [k, d.itens.filter(f).length]));
  const lista = d.itens.filter(filtros[filtroEnvio]);
  // bloqueios com a mesma causa viram UMA linha por canal (em vez de repetir o mesmo aviso em dezenas de cartões)
  const grupos = new Map();
  for (const i of d.itens) for (const x of i.destinos) if (x.estado === "bloqueado") {
    const k = `${i.canal}|${x.rede}|${x.diagnostico?.categoria}`;
    const g = grupos.get(k) || { canal: i.canal, nome: i.canal_nome, cor: i.cor, rede: x.rede, diag: x.diagnostico || {}, n: 0 };
    g.n += 1; grupos.set(k, g);
  }
  const bloqueios = [...grupos.values()].sort((a, b) => b.n - a.n);
  const pendRede = ["youtube", "instagram", "tiktok"].map((rede) => [rede, d.itens.filter((i) => !i.longo && i.destinos.some((x) => x.rede === rede && x.estado === "pendente")).length]).filter(([, n]) => n);
  tela.innerHTML = `${painelProgresso(d)}
    <dl class="kpis">${comCausas ? `<div><dt>Precisam de você</dt><dd class="${r.causas_voce ? "cor-erro" : ""}">${num(r.causas_voce)}</dd><span class="mudo peq">${r.causas_voce === 1 ? "problema" : "problemas"}</span></div><div><dt>O robô resolve</dt><dd>${num(r.robo_resolve)}</dd><span class="mudo peq">${r.robo_resolve === 1 ? "peça" : "peças"}</span></div>`
      : `<div><dt>Falharam</dt><dd class="${r.falhou ? "cor-erro" : ""}">${num(r.falhou)}</dd></div><div><dt>Bloqueados (falta conexão)</dt><dd>${num(r.bloqueado)}</dd></div>`}
      <div><dt>Pendentes</dt><dd>${num(r.pendente)}</dd></div><div><dt>No ar nos últimos 7 dias</dt><dd>${num(r.no_ar_7d)}</dd></div></dl>
    ${!d.link_externo && r.bloqueado ? `<div class="aviso alerta secao"><span>${ic("alerta")}</span><div><b>O acesso externo está desligado.</b> Instagram e TikTok baixam o vídeo por um link público, então tudo que vai para eles fica parado.
      <div class="linha-acoes" style="margin-top:8px"><button class="botao peq primario" data-acao="link-ligar-rapido">${ic("conexao")}Ligar por 8 horas</button></div></div></div>` : ""}
    ${comCausas ? blocoCausas(d.causas) : bloqueios.length ? `<section class="secao"><div class="secao-topo"><h2>O que está travando</h2><p>Destinos aprovados que não saem até a causa ser resolvida. Um botão resolve todos os da linha.</p></div>
      <div class="painel">${bloqueios.map((g) => `<div class="regra"><span class="selo alerta">${num(g.n)}</span>
        <div><b>${esc(NOME_REDE[g.rede])} · <span class="chip-canal"><span class="canal-cor" ${corCanal(g.cor)}></span>${esc(g.nome)}</span></b><p>${esc(g.diag.titulo || "")}. ${esc(g.diag.orientacao || "")}</p></div><span></span>
        ${g.diag.acao === "religar_link" ? `<button class="botao peq primario" data-acao="link-ligar-rapido">Ligar acesso externo</button>` : `<a class="botao peq primario" href="#/canais">Conectar ${esc(NOME_REDE[g.rede])}</a>`}</div>`).join("")}</div></section>` : ""}
    <div class="secao-topo secao"><div class="seg" role="group">${[["tudo", "Tudo"], ["atencao", "Parados"], ["fila", "Subindo"], ["pendente", "Pendentes"], ["enviados", "Enviados"]].map(([k, t]) => `<button data-acao="filtro-envio" data-v="${k}" aria-pressed="${filtroEnvio === k}">${t}${conta[k] ? ` <span class="mudo">${conta[k]}</span>` : ""}</button>`).join("")}</div>
      <div class="dir">${pendRede.map(([rede, n]) => `<button class="botao peq" data-acao="enviar-pendentes" data-rede="${rede}">${ic("play")}Enviar ${n} pendente(s) no ${NOME_REDE[rede]}</button>`).join("")}</div></div>
    <div class="painel" id="lista-envios">${lista.length ? lista.map((i) => `<div class="envio">
        <div class="envio-topo"><span class="mini">${i.capa ? `<img loading="lazy" alt="" src="/midia-corte/${esc(i.canal)}/${esc(i.chave)}/capa.jpg">` : ""}</span>
          <div><b>${esc(i.titulo)}</b><div class="mudo peq"><span class="chip-canal"><span class="canal-cor" ${corCanal(i.cor)}></span>${esc(i.canal_nome)}</span> · ${esc(i.longo || i.formato === "horizontal" ? "vídeo longo" : i.formato === "vertical" ? "Short · Reel · TikTok" : i.tipo || "vídeo")} · aprovado ${quando(i.aprovado_em)}</div></div></div>
        <div class="destinos">${i.destinos.map((x) => `<div class="destino estado-${x.estado}" data-dest="${esc(chaveDest(i, x))}">
          <div class="linha-acoes"><b>${NOME_REDE[x.rede]}</b>${x.estado === "falhou" && x.situacao ? `<span class="selo ${(ROTULO_FOI[x.situacao.publicado] || ROTULO_FOI.duvida)[1]}"><span class="ponto"></span>${(ROTULO_FOI[x.situacao.publicado] || ROTULO_FOI.duvida)[0]}</span>` : `<span class="selo ${CLASSE_ESTADO[x.estado]}"><span class="ponto"></span>${x.diagnostico?.categoria === "sem_link" ? "sem acesso externo" : ROTULO_ESTADO[x.estado] || x.estado}</span>`}
            ${x.estado === "no_ar" && x.link ? `<a class="peq" href="${esc(x.link)}" target="_blank" rel="noopener">ver post</a> <span class="mudo peq">${quando(x.quando)}</span>` : ""}
            ${x.estado === "falhou" ? `<span class="mudo peq">${num(x.tentativas)} tentativa(s) · ${quando(x.quando)}</span>` : ""}
            ${x.agendado ? `<span class="mudo peq">agendado para ${esc(x.agendado.replace("T", " "))}</span>` : ""}
            ${ATIVOS.includes(x.estado) ? `<span class="mudo peq" data-fase>${fase(x)[1]} · ${num(x.progresso)}%</span>` : ""}</div>
          ${ATIVOS.includes(x.estado) ? barra(x.progresso || 0, fase(x)[0]) : ""}
          ${x.diagnostico && x.estado === "falhou" ? `<div class="diag"><b>${esc((x.situacao || x.diagnostico).titulo)}</b><p>${esc(x.situacao ? x.situacao.porque : x.diagnostico.orientacao)}</p>${x.situacao?.quem === "robo" ? `<p>O robô tenta de novo${x.situacao.proxima ? ` ${dataEnvio(x.situacao.proxima)}` : " no próximo horário do canal"}.</p>` : ""}${x.mensagem ? `<details><summary class="mudo peq">Detalhe técnico</summary><pre>${esc(x.mensagem)}</pre></details>` : ""}</div>` : ""}
          <div class="linha-acoes">${botoesAcao(i, x)}</div></div>`).join("")}</div></div>`).join("")
      : vazio("ok", filtroEnvio === "atencao" ? "Nenhum envio parado" : "Nada aqui", filtroEnvio === "atencao" ? (bloqueios.length ? "Os destinos parados estão no bloco acima: é só resolver a causa." : "Tudo o que foi aprovado saiu, está na fila ou só aguarda o próximo envio.") : "")}</div>`;
  for (const k of causasAbertas) { const el = tela.querySelector(`[data-causa="${CSS.escape(k)}"]`); (el?.matches("details") ? el : el?.querySelector("details"))?.setAttribute("open", ""); }
  paginar($("#lista-envios"), ".envio", `envios:${estado.escopo}:${filtroEnvio}`, 8);
  $$("#tela .envio img").forEach((im) => im.addEventListener("error", () => im.remove(), { once: true }));
  for (const k of abertos) tela.querySelector(`[data-dest="${CSS.escape(k)}"] details`)?.setAttribute("open", "");
  agendarEnvios(tela, d);
}
// ---- situação de cada parada: foi postado? quem resolve? o que fazer?
const FOI = { nao: ["Não", "ok"], duvida: ["Pode ter sido", "alerta"], privado: ["Já subiu, em privado", "alerta"] };
const ROTULO_FOI = { nao: ["não foi postado", ""], duvida: ["confira se postou", "alerta"], privado: ["no YouTube, em privado", "alerta"] };
const dataEnvio = (iso) => { const q = new Date(iso); return Number.isNaN(q.getTime()) ? "" : `${q.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${q.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`; };
function botaoCausa(g) {
  if (/^https:\/\//.test(g.link || "")) return `<a class="botao peq primario" href="${esc(g.link)}" target="_blank" rel="noopener">${ic("externo")}${esc(g.botao || "Abrir")}</a>`;
  if (g.acao === "religar_link") return `<button class="botao peq primario" data-acao="link-ligar-rapido">${ic("conexao")}Ligar acesso externo</button>`;
  if (g.acao === "reconectar") return `<a class="botao peq ${g.opcional ? "" : "primario"}" href="#/canais">${ic("conexao")}Abrir Conexões</a>`;
  if (g.rede === "youtube" && g.publicado !== "nao") return `<a class="botao peq primario" href="https://studio.youtube.com" target="_blank" rel="noopener">${ic("externo")}Abrir o YouTube Studio</a>`;
  return `<button class="botao peq ${g.quem === "voce" ? "primario" : ""}" data-acao="filtro-envio" data-v="atencao">${g.n === 1 ? "Ver a peça" : `Ver as ${num(g.n)} peças`}</button>`;
}
function cartaoCausa(g) {
  const nomes = Object.values(g.canais || {}), foi = FOI[g.publicado] || FOI.duvida;
  return `<article class="causa ${g.opcional ? "opcional" : g.quem === "voce" ? "sua" : "robo"}" data-causa="${esc(g.id)}">
    <header><div><b>${esc(g.titulo)}</b><p class="mudo peq">${NOME_REDE[g.rede] || esc(g.rede)} · ${num(g.n)} ${g.n === 1 ? "peça" : "peças"} · ${nomes.length === 1 ? esc(nomes[0]) : `${num(nomes.length)} canais`}${g.desde ? ` · desde ${dataEnvio(g.desde)}` : ""}</p></div></header>
    <dl><div><dt>Foi postado?</dt><dd><span class="selo ${foi[1]}">${foi[0]}</span></dd><dd class="mudo peq">${esc(g.porque || "")}</dd></div>
      <div><dt>Quem resolve</dt><dd><b>${g.quem === "voce" ? "Você" : "O robô, sozinho"}</b></dd><dd class="mudo peq">${g.quem === "robo" ? (g.proxima ? `Próxima tentativa ${dataEnvio(g.proxima)}` : "Tenta no próximo horário do canal") : ""}</dd></div></dl>
    <p>${esc(g.orientacao || "")}</p>
    <div class="linha-acoes">${botaoCausa(g)}</div>
    ${(g.exemplos || []).length || nomes.length > 1 ? `<details><summary class="mudo peq">Canais e peças</summary>${nomes.length > 1 ? `<p class="peq">${nomes.map(esc).join(" · ")}</p>` : ""}<ul class="peq">${(g.exemplos || []).map((t) => `<li>${esc(t)}</li>`).join("")}${g.n > (g.exemplos || []).length ? `<li class="mudo">e mais ${num(g.n - g.exemplos.length)}</li>` : ""}</ul></details>` : ""}</article>`;
}
function blocoCausas(causas) {
  const fortes = causas.filter((g) => !g.opcional), opc = causas.filter((g) => g.opcional);
  return `${fortes.length ? `<section class="secao"><div class="secao-topo"><h2>O que está parado</h2><p>Cada cartão é um problema, com todas as peças que ele segura.</p></div><div class="causas">${fortes.map(cartaoCausa).join("")}</div></section>` : ""}
    ${opc.length ? `<details class="secao causas-opcionais" data-causa="opcionais"><summary><b>Opcional</b> <span class="mudo peq">${opc.map((g) => `${esc(g.titulo)} (${num(Object.keys(g.canais || {}).length)} canais)`).join(" · ")}</span></summary><div class="causas">${opc.map(cartaoCausa).join("")}</div></details>` : ""}`;
}
function agendarEnvios(tela, d) {
  if (!d.itens.some((i) => i.destinos.some((x) => ATIVOS.includes(x.estado)))) return;
  const t = setTimeout(() => { if (rotaAtual() === "envios" && tela.isConnected) verEnvios(tela, true).catch(() => {}); }, 2000);
  saindo = () => clearTimeout(t);
}

// ------------------------------------------------------------------ INTELIGÊNCIA: o que funciona, o que o motor fará, ideias da IA
const barraIndice = (v, max) => `<span class="barra-ind"><i style="width:${Math.max(3, Math.min(100, (v / (max || 1)) * 100)).toFixed(0)}%"></i></span>`;
// ------------------------------------------------------------------ REFERÊNCIAS: "quero vídeos desse jeito"
async function verReferencias(tela) {
  tela.innerHTML = esqueleto(4, 80);
  const d = await api("/api/dassh/estudos");
  const quadro = (e, q) => `<img loading="lazy" alt="" src="/api/dassh/estudos/${esc(e.id)}/quadro/${esc(q)}">`;
  const card = (e) => {
    const m = e.medidas || {}, f = e.fonte || {};
    return `<article class="painel pad estudo">
      <div class="estudo-topo"><div><b>${esc(f.titulo || e.url)}</b><p class="mudo peq">${esc(f.autor || "")} · ${esc(f.plataforma || "")}${f.views ? ` · ${curto(f.views)} views` : ""}${f.likes ? ` · ${curto(f.likes)} curtidas` : ""} · <a href="${esc(e.url)}" target="_blank" rel="noopener">abrir original</a></p></div>
        <span class="mudo peq">${quando(e.criado_em)}</span></div>
      <dl class="kpis kpis-5"><div><dt>Duração</dt><dd>${num(Math.round(m.duracao_s || 0))} s</dd></div>
        <div><dt>Cortes por minuto</dt><dd>${num(m.cortes_por_min)}</dd>${m.cortes ? `<span class="mudo peq">um a cada ${num(m.plano_medio_s)} s</span>` : `<span class="mudo peq">plano único</span>`}</div>
        <div><dt>1ª mudança de imagem</dt><dd>${m.primeiro_corte_s === null || m.primeiro_corte_s === undefined ? "—" : num(m.primeiro_corte_s) + " s"}</dd></div>
        <div><dt>Velocidade da fala</dt><dd>${m.palavras_por_min ? num(m.palavras_por_min) : "—"}</dd><span class="mudo peq">palavras por minuto</span></div>
        <div><dt>Tempo com fala</dt><dd>${m.fala_pct === null || m.fala_pct === undefined ? "—" : pct(m.fala_pct)}</dd></div></dl>
      ${(e.quadros || []).length ? `<div class="estudo-quadros">${e.quadros.map((q) => quadro(e, q)).join("")}</div><p class="mudo peq">Primeiro quadro e as primeiras trocas de cena.</p>` : ""}
      ${e.gancho ? `<p class="estudo-gancho"><span class="mudo peq">Gancho, primeiros 3 s</span><br>“${esc(e.gancho)}”</p>` : ""}
      <h3>Receita para fazer igual</h3><ol class="estudo-receita">${(e.receita || []).map((r) => `<li>${esc(r)}</li>`).join("")}</ol>
      <div class="linha-acoes"><button class="botao primario" data-acao="novo-post">${ic("envios")}Gravei o meu: enviar para editar</button></div></article>`;
  };
  const RITMO = { rapido: "rápido (corta pausas acima de 0,28 s)", normal: "normal (pausas acima de 0,45 s)", calmo: "calmo (deixa respiros de até 0,7 s)" };
  const perfilCard = (pf) => {
    const p = pf.perfil || {}, ed = p.editor || {}, nome = pf.canal?.nome || pf.id;
    const como = [`Ritmo ${RITMO[ed.ritmo] || ed.ritmo}.`, ed.zoom > 1 ? `Zoom de ${Math.round((ed.zoom - 1) * 100)}% alternado a cada corte.` : "Sem zoom nos cortes (planos calmos).",
      ed.legenda ? `Legenda de ${ed.palavras_legenda} palavras por vez${ed.altura_legenda ? `, na altura em que o canal usa (${Math.round(ed.altura_legenda * 100)}% da tela)` : ""}.` : "Sem legenda queimada.",
      ed.gancho ? "Gancho animado com o título nos primeiros 2,6 s." : "Sem gancho animado.", ed.duracao_alvo_s ? `Duração típica do canal: ${Math.round(ed.duracao_alvo_s)} s (o editor não corta conteúdo; serve de meta para gravar).` : ""].filter(Boolean);
    return `<article class="painel pad estudo perfil-estilo">
      <div class="estudo-topo"><div><span class="selo">Estilo de canal</span> <b>${esc(nome)}</b><p class="mudo peq">${num(p.videos)} vídeos estudados · <a href="${esc(pf.canal?.url || "#")}" target="_blank" rel="noopener">abrir canal</a>${(pf.falhas || []).length ? ` · ${pf.falhas.length} não deram para baixar` : ""}</p></div><span class="mudo peq">${quando(pf.criado_em)}</span></div>
      <dl class="kpis kpis-5"><div><dt>Duração típica</dt><dd>${num(Math.round(p.duracao_s || 0))} s</dd></div>
        <div><dt>Tempo por plano</dt><dd>${p.plano_medio_s ? num(p.plano_medio_s) + " s" : "—"}</dd></div>
        <div><dt>Velocidade da fala</dt><dd>${p.palavras_por_min ? num(p.palavras_por_min) : "—"}</dd><span class="mudo peq">palavras por minuto</span></div>
        <div><dt>Rosto na tela</dt><dd>${p.rosto_pct === null || p.rosto_pct === undefined ? "—" : pct(p.rosto_pct)}</dd></div>
        <div><dt>Texto na tela</dt><dd>${p.texto_pct === null || p.texto_pct === undefined ? "—" : pct(p.texto_pct)}</dd></div></dl>
      ${(p.mais_vistos || []).length ? `<h3>O que os mais vistos têm de diferente</h3><ul class="estudo-receita">${p.mais_vistos.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${(p.exemplos_gancho || []).length ? `<p class="estudo-gancho"><span class="mudo peq">Ganchos que o canal usa</span><br>${p.exemplos_gancho.map((g) => `“${esc(g)}”`).join("<br>")}</p>` : ""}
      <h3>Como o editor vai editar no estilo de ${esc(nome)}</h3><ul class="estudo-receita">${como.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <h3>O que esse estilo usa e o editor ainda não faz</h3>${(p.lacunas || []).length ? `<ul class="lacunas">${p.lacunas.map((l) => `<li><b>${esc(l.o_que)}</b> <span class="selo ${l.temos === "não" ? "alerta" : ""}">${l.temos === "não" ? "ainda não temos" : "temos em parte"}</span><br><span class="mudo peq">${esc(l.aparece)}. Caminho: ${esc(l.caminho)}</span></li>`).join("")}</ul>` : `<p class="mudo">Nada: o editor automático cobre tudo o que esse estilo usa.</p>`}
      <div class="linha-acoes"><button class="botao primario" data-acao="novo-post" data-estilo="${esc(pf.id)}">${ic("envios")}Gravei o meu: editar no estilo de ${esc(nome)}</button></div></article>`;
  };
  tela.innerHTML = `<div class="secao-topo"><h2>Quero vídeos desse jeito</h2><p>Cole o link de um vídeo que você admira (Reel, Short, TikTok ou YouTube) <b>ou de um canal inteiro</b> (youtube.com/@nome, tiktok.com/@nome). Com um vídeo, o seu servidor mede o ritmo, os cortes, a fala e o gancho e devolve a receita. Com um canal, estuda os últimos 10 vídeos, monta o estilo e o editor passa a editar os seus vídeos daquele jeito.</p></div>
    <form class="painel pad linha-acoes" id="form-estudo" style="flex-wrap:nowrap"><input class="entrada" id="estudo-url" type="url" inputmode="url" placeholder="Link de um vídeo ou de um canal (@nome)" required style="flex:1">
      <button class="botao primario" type="submit">${ic("busca")}Estudar</button></form>
    <div id="estudos-andamento"></div>
    ${(d.perfis || []).length ? `<div class="lista-estudos secao">${d.perfis.map(perfilCard).join("")}</div>` : ""}
    <div class="lista-estudos secao">${(d.estudos || []).map(card).join("") || vazio("busca", "Nenhum estudo ainda", "O primeiro leva de 1 a 3 minutos: o servidor baixa, mede e transcreve.")}</div>`;
  if (WEB) tela.querySelectorAll(".estudo-quadros img").forEach((img) => midiaPeloAgente(img, "src", img.getAttribute("src")));
  const andamento = $("#estudos-andamento");
  const FASES = { fila: "na fila", baixando: "baixando o vídeo", "medindo cortes": "medindo os cortes", transcrevendo: "transcrevendo a fala", analisando: "montando a receita",
    "olhando o visual": "olhando rosto, texto e cor", "listando vídeos do canal": "listando os vídeos do canal" };
  const acompanhar = (jid, url) => {
    const id = "est-" + jid;
    andamento.insertAdjacentHTML("beforeend", `<div class="painel pad secao" id="${id}"><b>Estudando</b> <span class="mudo peq">${esc(url)}</span>
      <div class="progresso grande fase-edicao"><i style="width:3%"></i></div><span class="mudo peq fase">na fila</span></div>`);
    const caixa = $("#" + id);
    const t = setInterval(async () => {
      if (!caixa.isConnected) { clearInterval(t); return; }
      let j; try { j = await apiRede(`/api/dassh/trabalho/${jid}`); } catch { return; }
      caixa.querySelector("i").style.width = Math.max(3, j.pct || 0) + "%";
      caixa.querySelector(".fase").textContent = FASES[j.fase] || j.fase;
      if (j.fase === "erro") { clearInterval(t); caixa.querySelector(".fase").textContent = "Não deu: " + (j.erro || "erro"); caixa.querySelector(".progresso").classList.add("erro"); }
      if (j.fase === "pronto") { clearInterval(t); invalidar(); toast("Estudo pronto."); verReferencias(tela); }
    }, 3000);
  };
  (d.andamento || []).forEach((j) => acompanhar(j.id, j.url));
  $("#form-estudo").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = $("#estudo-url").value.trim();
    try { const r = await api("/api/dassh/estudos", { metodo: "POST", corpo: { url } }); $("#estudo-url").value = ""; acompanhar(r.job, url);
      if (r.canal) toast("Estudando o canal: leva uns 10 minutos (10 vídeos). Pode sair desta tela."); }
    catch (err) { toast(err.message, "erro"); }
  });
}
async function verInteligencia(tela) {
  tela.innerHTML = esqueleto(6, 60);
  const lista = await api(`/api/dassh/inteligencia/${estado.escopo}`);
  const admin = ["dono", "admin"].includes(estado.eu.papel);
  const comDados = lista.filter((r) => r.suficiente), semDados = lista.filter((r) => !r.suficiente && !r.erro);
  tela.innerHTML = `<div class="secao-topo"><h2>O que está funcionando</h2>
      <p>Views comparadas à mediana do próprio canal, +3 por lead e +10 por venda. Calculado sem IA; o motor lê isto antes de escrever.</p>
      <div class="dir"><button class="botao peq" data-acao="recalcular-intel">${ic("recarregar")}Recalcular</button></div></div>
    ${comDados.length ? comDados.map((r) => {
      const maxT = Math.max(...r.por_tipo.map((t) => t.indice), 1);
      const ia = r.ia || {};
      return `<article class="painel pad intel secao">
        <div class="linha-acoes"><span class="chip-canal"><span class="canal-cor" ${corCanal(r.cor)}></span><b>${esc(r.nome)}</b></span>
          <span class="mudo peq">${num(r.posts_medidos)} posts medidos · mediana ${num(r.mediana_views)} views · ${quando(r.atualizado)}</span>
          ${r.mix ? `<span class="selo ok">motor inclinado para ${esc(r.mix.favorito)}</span>` : ""}</div>
        <div class="grade-intel">
          <section><h3>Formato</h3>${r.por_tipo.map((t) => `<div class="linha-ind"><span>${esc(t.valor)}</span>${barraIndice(t.indice, maxT)}<b class="num">${t.indice.toFixed(1)}</b><span class="mudo peq">${t.posts}</span></div>`).join("")}
            ${r.por_origem.length >= 2 ? `<h3>Origem</h3>${r.por_origem.map((t) => `<div class="linha-ind"><span>${esc(t.valor)}</span>${barraIndice(t.indice, Math.max(...r.por_origem.map((x) => x.indice)))}<b class="num">${t.indice.toFixed(1)}</b><span class="mudo peq">${t.posts}</span></div>`).join("")}` : ""}
            ${r.por_turno.length >= 2 ? `<h3>Horário de publicação</h3>${r.por_turno.map((t) => `<div class="linha-ind"><span>${esc(t.valor)}</span>${barraIndice(t.indice, Math.max(...r.por_turno.map((x) => x.indice)))}<b class="num">${t.indice.toFixed(1)}</b><span class="mudo peq">${t.posts}</span></div>`).join("")}` : ""}
            ${r.por_cta.some((t) => t.leads) ? `<h3>Palavra do CTA</h3>${r.por_cta.filter((t) => t.leads).map((t) => `<div class="linha-ind"><span>${esc(t.valor)}</span><b class="num">${num(t.leads)} lead(s)</b></div>`).join("")}` : ""}</section>
          <section><h3>Ângulos vencedores <span class="mudo peq">o motor faz variações</span></h3>
            <ol class="ranking">${r.vencedores.map((p) => `<li><b>${esc(p.titulo)}</b><span class="mudo peq">${esc(p.tipo)} · índice ${p.indice.toFixed(1)} · ${num(p.views)} views${p.leads ? ` · ${p.leads} lead(s)` : ""}${p.vendas ? ` · ${p.vendas} venda(s)` : ""}</span></li>`).join("")}</ol>
            ${r.perdedores.length ? `<h3>Renderam menos <span class="mudo peq">o motor evita</span></h3><ul class="ranking fraco">${r.perdedores.map((p) => `<li>${esc(p.titulo)} <span class="mudo peq">${esc(p.tipo)}</span></li>`).join("")}</ul>` : ""}</section>
        </div>
        ${r.estudo?.proximos?.length ? `<section class="ia-bloco"><h3>Próximos temas do motor <span class="mudo peq">em alta hoje × o que funciona · ${num(r.estudo.fora)} já feitos retirados</span></h3>
          <ol class="ranking">${r.estudo.proximos.map((x) => `<li><b>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.titulo)}</a>` : esc(x.titulo)}</b>
            <span class="mudo peq">${esc(x.tipo === "perene" ? "tema perene" : x.fonte)}${x.motivos?.length ? " · " + esc(x.motivos.join(" · ")) : ""}</span></li>`).join("")}</ol></section>` : ""}
        <section class="ia-bloco"><div class="linha-acoes"><h3 style="margin:0">Ideias da IA</h3>
            <span class="mudo peq">${ia.quando ? `geradas ${quando(ia.quando)}` : "usa o Claude da sua assinatura; a IA só vê estes números e os títulos"}</span>
            ${admin ? `<button class="botao peq ${ia.rodando ? "" : "primario"}" data-acao="pedir-ideias" data-canal="${esc(r.canal)}" ${ia.rodando ? "disabled" : ""}>${ia.rodando ? "Pensando…" : `${ic("raio")}Pedir 5 ideias`}</button>` : ""}</div>
          ${ia.erro ? `<div class="aviso erro" style="margin-top:10px"><span>${ic("erro")}</span><div>${esc(ia.erro)}</div></div>` : ""}
          ${(ia.ideias || []).length ? `<div class="ideias">${ia.ideias.map((i, n) => `<div class="ideia ${i.aprovada ? "aprovada" : ""}"><b>${esc(i.titulo)}</b>
              <p>${esc(i.gancho)}</p><span class="mudo peq">${esc(i.formato)} · ${esc(i.angulo)}${i.cta ? ` · CTA ${esc(i.cta)}` : ""}</span>
              ${i.aprovada ? '<span class="selo ok">no próximo roteiro</span>' : `<button class="botao peq" data-acao="aprovar-ideia" data-canal="${esc(r.canal)}" data-i="${n}">Usar no próximo roteiro</button>`}</div>`).join("")}</div>` : ""}
          ${(r.ideias_aprovadas || []).length ? `<p class="mudo peq" style="margin-top:8px">${r.ideias_aprovadas.length} ideia(s) aprovada(s) esperando a próxima rodada do motor (02:00).</p>` : ""}
        </section></article>`;
    }).join("") : vazio("pulso", "Ainda sem dados suficientes", "Assim que houver 6 posts com views ou leads num canal, aparece aqui o que está funcionando.")}
    ${semDados.length ? `<p class="mudo peq secao">Sem dados suficientes ainda: ${semDados.map((r) => `${esc(r.nome)} (${num(r.posts_medidos)} medidos)`).join(" · ")}. Métricas por post vêm do YouTube; no Instagram o sinal é o de leads.</p>` : ""}`;
  if (lista.some((r) => r.ia?.rodando)) {
    const t = setTimeout(() => { if (rotaAtual() === "inteligencia") verInteligencia(tela); }, 6000);
    saindo = () => clearTimeout(t);
  }
}

// ------------------------------------------------------------------ MÉTRICAS: desempenho explicado para quem não é do ramo
const ORIGEM = { SHORTS: "Feed de Shorts", YT_SEARCH: "Busca do YouTube", SUBSCRIBER: "Inscritos (página inicial)", RELATED_VIDEO: "Vídeos sugeridos",
  BROWSE: "Página inicial do YouTube", EXT_URL: "Links fora do YouTube", PLAYLIST: "Playlists", NO_LINK_OTHER: "Acesso direto", YT_CHANNEL: "Página do canal",
  NOTIFICATION: "Notificações", YT_OTHER_PAGE: "Outras páginas do YouTube", END_SCREEN: "Tela final", HASHTAGS: "Hashtags", SOUND_PAGE: "Página do som" };
const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const assistido = (v) => (v === null || v === undefined ? "—" : v > 100 ? '<span title="Passa de 100% quando as pessoas reveem o vídeo (comum em Shorts)">100%+ <span class="mudo peq">reveem</span></span>' : pct(v));
const variacao = (v) => (v === null || v === undefined ? "" : `<span class="var ${v >= 0 ? "sobe" : "desce"}">${v >= 0 ? "▲" : "▼"} ${pct(Math.abs(v))}</span>`);
function barrasDia(serie, unidade = "views") {   // área contínua: aguenta 7 ou 365 dias sem amontoar rótulos
  if (!serie?.length) return vazio("pulso", "Ainda sem histórico diário", "O coletor junta um dia de cada vez; em poucos dias aparece o gráfico.");
  const v = serie.map((d) => Number(d.views) || 0), n = v.length, max = Math.max(...v, 1);
  const x = (i) => (n === 1 ? 50 : (i / (n - 1)) * 100), y = (val) => 100 - (val / max) * 92;
  const linha = v.map((val, i) => `${x(i).toFixed(2)},${y(val).toFixed(2)}`).join(" ");
  const iMax = v.indexOf(Math.max(...v)), iFim = n - 1, data = (d) => `${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}`;
  const rot = (i, cls) => `<span class="gd-rot ${cls}" style="left:${x(i)}%;bottom:${100 - y(v[i])}%">${curto(v[i])}</span>`;
  const marcas = [...new Set([0, Math.round((n - 1) * 0.25), Math.round((n - 1) * 0.5), Math.round((n - 1) * 0.75), n - 1])];
  return `<div class="grafico-dias gd" role="img" aria-label="${esc(unidade)} por dia: pico de ${num(v[iMax])} em ${esc(data(serie[iMax]))}, último dia ${num(v[iFim])}">
    <div class="gd-area"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon points="0,100 ${linha} 100,100" class="gd-preench"/><polyline points="${linha}" class="gd-linha" vector-effect="non-scaling-stroke"/></svg>
      ${rot(iMax, "pico")}${iFim !== iMax ? rot(iFim, "fim") : ""}
      <div class="gd-toque">${serie.map((d, i) => `<i title="${esc(data(d))}: ${num(v[i])} ${esc(unidade)}"></i>`).join("")}</div></div>
    <div class="gd-eixo">${marcas.map((i) => `<span style="left:${x(i)}%">${esc(data(serie[i]))}</span>`).join("")}</div></div>`;
}
async function verMetricas(tela) {
  tela.innerHTML = esqueleto(6, 60);
  const a = await api(`/api/metricas/${estado.escopo}`);
  if (estado.escopo === "todos") {
    const comp = (a.comparativo || []).slice().sort((x, y) => (y.views_28d || 0) - (x.views_28d || 0));
    tela.innerHTML = resumoDeAudiencia(comp) + `<div class="secao-topo"><h2>Todos os canais</h2><p>Ordenado por views nos últimos 28 dias. Escolha um canal no topo para ver o detalhe.</p></div>
      <div class="painel tabela-w"><table class="tabela"><thead><tr><th>Canal</th><th class="n">Inscritos</th><th class="n">Views 24 h</th><th class="n">Views 28 dias</th><th class="n">Quanto assistem</th><th>Caminho até monetizar</th></tr></thead><tbody>
      ${comp.map((c) => { const k = estado.canais.find((x) => x.id === c.canal); const pn = c.proximo_nivel || {};
        return `<tr><td><span class="chip-canal"><span class="canal-cor" ${corCanal(k?.cor)}></span><b>${esc(k?.nome || c.canal)}</b></span></td>
          <td class="n">${num(c.inscritos)}</td><td class="n">${curto(c.views_24h)}</td><td class="n">${curto(c.views_28d)} ${variacao(c.views_28d_var)}</td><td class="n">${assistido(c.retencao_pct)}</td>
          <td>${c.inscritos === null || c.inscritos === undefined ? '<span class="mudo peq">sem métricas: conecte o YouTube em Conexões</span>' : `<div class="progresso" title="${esc((pn.faltando || []).join(" · "))}"><i style="width:${Math.min(100, pn.pct || 0)}%"></i></div><span class="mudo peq">${pct(pn.pct)} · falta ${esc((pn.faltando || []).join(" e ") || "—")}</span>`}</td></tr>`; }).join("")}</tbody></table></div>`;
    return;
  }
  if (!a.tem_dados) { tela.innerHTML = vazio("pulso", "Este canal ainda não tem métricas", "Conecte o YouTube em Mais › Conexões: o coletor busca os números a cada 30 minutos."); return; }
  const ag = a.agora || {}, ps = a.passado || {}, fu = a.futuro || {}, mo = a.monetizacao || {};
  const nivel = (mo.niveis || []).find((n) => n.itens?.some((i) => !i.ok)) || (mo.niveis || [])[0];
  const soma = (l) => (l || []).reduce((s, t) => s + (t.views || 0), 0) || 1;
  const totalTrafego = soma(ps.trafego), totalAparelho = soma(ps.aparelhos), totalPais = soma(ps.paises);
  const ds = ps.desempenho || {};
  const cen = fu.cenarios || {};
  const linhaCen = (k, rot) => cen[k] ? `<tr><td>${rot}</td>${[30, 90, 180, 365].map((d) => `<td class="n">${num(cen[k][d]?.inscritos)}<br><span class="mudo peq">${num(cen[k][d]?.horas_12m)} h · ${curto(cen[k][d]?.views_mes)} views/mês</span></td>`).join("")}</tr>` : "";
  const tabelaDesemp = (lista, rotulo, fmt = (v) => esc(v)) => (lista || []).length ? `<div class="painel tabela-w"><table class="tabela"><thead><tr><th>${rotulo}</th><th class="n">Vídeos</th><th class="n" title="Média de views por dia de cada vídeo">Views/dia</th></tr></thead><tbody>
      ${lista.map((x, i) => `<tr><td>${i === 0 ? "★ " : ""}${fmt(x.valor)}</td><td class="n">${num(x.videos)}</td><td class="n">${barraIndice(x.views_dia, lista[0].views_dia || 1)} ${num(x.views_dia)}</td></tr>`).join("")}</tbody></table></div>` : vazio("pulso", "Poucos vídeos para comparar ainda");
  const re = mo.receita_estimada || {};
  tela.innerHTML = `
    <section class="painel pad resumo-claro">${resumoMetricas(a, nivel)}</section>
    <dl class="kpis kpis-5 secao"><div><dt>Inscritos</dt><dd>${num(ag.inscritos)}</dd><span class="mudo peq">${ag.inscritos_24h ? `+${num(ag.inscritos_24h)} em 24 h` : "sem novos em 24 h"} · ${ag.inscritos_7d ? `+${num(ag.inscritos_7d)} em 7 dias` : "sem novos em 7 dias"}</span></div>
      <div><dt>Views nas últimas 24 h</dt><dd>${curto(ag.views_24h)}</dd><span class="mudo peq">${ag.views_por_hora ? `~${num(Math.round(ag.views_por_hora))} por hora agora` : ""} · ${curto(ag.views_7d)} em 7 dias</span></div>
      <div><dt>Views em 28 dias</dt><dd>${curto(ps.views_28d)} ${variacao(ps.views_28d_var)}</dd><span class="mudo peq">comparado aos 28 dias anteriores</span></div>
      <div><dt>Horas assistidas (28 d)</dt><dd>${num(ps.horas_28d)} ${variacao(ps.horas_28d_var)}</dd><span class="mudo peq">o que conta para monetizar</span></div>
      <div><dt>Quanto do vídeo assistem</dt><dd>${assistido(ps.retencao_pct)}</dd><span class="mudo peq">${ps.duracao_media_s ? `as pessoas ficam ${duracaoTexto(ps.duracao_media_s)} em média` : ""}</span></div></dl>
    <div class="grade-2 secao">
      <section><div class="secao-topo"><h2>Agora: últimas 48 horas</h2><p>Views acumuladas hora a hora</p></div>
        <div class="painel pad">${linhaTempo(ag.serie_48h)}</div></section>
      <section><div class="secao-topo"><h2>Em alta agora</h2><p>Vídeos que mais ganharam views nas últimas 24 h</p></div>
        <div class="painel">${(ag.em_alta || []).filter((v) => v.v24h > 0).length ? ag.em_alta.filter((v) => v.v24h > 0).map((v) => `<div class="regra"><span class="selo ok">+${curto(v.v24h)}</span><div><a href="https://youtube.com/watch?v=${esc(v.video_id)}" target="_blank" rel="noopener">${esc((v.titulo || "").replace(/#shorts/i, "").trim())}</a><p class="mudo peq">${curto(v.views)} views no total · ${esc(v.tipo)}</p></div><span></span><span></span></div>`).join("") : vazio("pulso", "Nenhum vídeo ganhando views agora")}</div></section>
    </div>
    <div class="grade-2 secao">
      <section><div class="secao-topo"><h2>Views por dia</h2><p>${esc(fu.taxa_inscritos_dia ? `Tendência: +${num(Math.round(fu.taxa_inscritos_dia * 10) / 10)} inscritos e +${num(fu.taxa_horas_dia)} horas por dia` : "")}</p></div>
        <div class="painel pad">${barrasDia(ps.serie)}</div></section>
      <section><div class="secao-topo"><h2>Horas assistidas por dia</h2><p>Soma do tempo que todo mundo passou nos seus vídeos</p></div>
        <div class="painel pad">${barrasDia((ps.serie || []).map((d) => ({ dia: d.dia, views: Math.round((d.horas || 0) * 10) / 10 })), "horas")}</div></section>
    </div>
    <div class="grade-2 secao">
      <section><div class="secao-topo"><h2>Caminho até monetizar</h2><p>${esc(nivel?.nome || "")}</p></div>
        <div class="painel pad lista-form">${(nivel?.itens || []).map((i) => `<div><div class="linha-acoes" style="justify-content:space-between"><b>${esc(i.nome)}</b>
            <span class="num">${num(i.atual)} de ${num(i.meta)}</span></div><div class="progresso grande ${i.ok ? "ok" : ""}"><i style="width:${Math.min(100, i.pct || 0)}%"></i></div>
            <span class="mudo peq">${i.ok ? "atingido ✓" : `faltam ${num(i.faltam)} ${esc(i.unidade || "")}${i.eta_dias ? ` · no ritmo atual, em ~${num(Math.round(i.eta_dias))} dias` : " · no ritmo atual, ainda não dá para prever"}`}${i.alternativa ? ` · ${esc(i.alternativa)}` : ""}</span></div>`).join("") || vazio("ok", "Sem dados de monetização")}
          ${nivel?.observacao ? `<p class="mudo peq">${esc(nivel.observacao)}</p>` : ""}${mo.aviso ? `<p class="mudo peq">${esc(mo.aviso)}</p>` : ""}</div></section>
      <section><div class="secao-topo"><h2>Projeção</h2><p>${esc(fu.metodo || "")}</p></div>
        <div class="painel tabela-w"><table class="tabela"><thead><tr><th>Cenário</th><th class="n">em 30 dias</th><th class="n">em 90 dias</th><th class="n">em 6 meses</th><th class="n">em 1 ano</th></tr></thead><tbody>
          ${linhaCen("pessimista", "Se cair")}${linhaCen("base", "No ritmo atual")}${linhaCen("otimista", "Se acelerar")}</tbody></table></div>
        <p class="mudo peq">Inscritos totais · horas nos últimos 12 meses · views por mês. Projeção é estimativa, não promessa.</p></section>
    </div>
    <div class="grade-2 secao">
      <section><div class="secao-topo"><h2>Vídeos que mais renderam</h2><p>Últimos 28 dias</p></div>
        <div class="painel tabela-w"><table class="tabela"><thead><tr><th>Vídeo</th><th class="n">Views</th><th class="n">Últimos 7 d</th><th class="n">Quanto assistem</th></tr></thead><tbody>
        ${(ps.top_videos || []).map((v) => `<tr><td><a href="https://youtube.com/watch?v=${esc(v.video_id)}" target="_blank" rel="noopener">${esc((v.titulo || "").replace(/#shorts/i, "").trim())}</a> <span class="selo">${esc(v.tipo)}</span></td>
          <td class="n">${num(v.views)}</td><td class="n">${num(v.v7d)}</td><td class="n">${assistido(v.retencao)}</td></tr>`).join("")}</tbody></table></div></section>
      <section><div class="secao-topo"><h2>De onde vêm as views</h2><p>Últimos 28 dias</p></div>
        <div class="painel pad lista-form">${(ps.trafego || []).map((t) => `<div class="linha-ind larga"><span>${esc(ORIGEM[t.chave] || t.chave)}</span>${barraIndice(t.views, totalTrafego)}<b class="num">${pct((t.views / totalTrafego) * 100)}</b></div>`).join("") || vazio("pulso", "Sem dados de origem ainda")}</div></section>
    </div>
    <div class="grade-2 secao">
      <section><div class="secao-topo"><h2>Onde assistem</h2><p>Aparelhos, últimos 28 dias</p></div>
        <div class="painel pad lista-form">${(ps.aparelhos || []).map((t) => `<div class="linha-ind larga"><span>${esc(APARELHO[t.chave] || t.chave)}</span>${barraIndice(t.views, totalAparelho)}<b class="num">${pct((t.views / totalAparelho) * 100)}</b></div>`).join("") || vazio("pulso", "Sem dados de aparelhos ainda")}</div></section>
      <section><div class="secao-topo"><h2>Países</h2><p>Últimos 28 dias</p></div>
        <div class="painel pad lista-form">${(ps.paises || []).slice(0, 8).map((t) => `<div class="linha-ind larga"><span>${esc(nomePais(t.chave))}</span>${barraIndice(t.views, totalPais)}<b class="num">${pct((t.views / totalPais) * 100)}</b></div>`).join("") || vazio("pulso", "Sem dados de países ainda", "O YouTube só libera países depois de um volume mínimo de views.")}</div></section>
    </div>
    <div class="secao-topo secao"><h2>O que funciona melhor</h2><p>Média de views por dia de cada vídeo, agrupada. ★ = o melhor de cada grupo.</p></div>
    <div class="grade-3">${tabelaDesemp(ds.nicho, "Tema")}${tabelaDesemp(ds.dia_semana, "Dia de publicação")}${tabelaDesemp(ds.thumb, "Capa escolhida", (v) => esc(String(v).replace(/^thumb_(\d+)\.jpg$/, "opção $1")))}</div>
    <div class="grade-2 secao">
      <section><div class="secao-topo"><h2>Dinheiro</h2><p>${esc(re.observacao || "")}</p></div>
        <div class="painel pad lista-form">${re.views_mes !== undefined ? `<div class="linha-acoes" style="justify-content:space-between"><span>Com ${num(re.views_mes)} views por mês</span><b>${brl(Math.round((re.mes_brl_min || 0) * 100))} a ${brl(Math.round((re.mes_brl_max || 0) * 100))} por mês</b></div>
          <span class="mudo peq">RPM do nicho: US$ ${esc(re.rpm_usd?.min)} a ${esc(re.rpm_usd?.max)} por mil views · câmbio ${esc(re.cambio)}</span>` : ""}
          ${(mo.outros_caminhos || []).map((o) => `<div><b>${esc(o.nome)}</b><p class="mudo peq" style="margin:2px 0 0">${esc(o.quando)}</p></div>`).join("")}</div></section>
      <section><div class="secao-topo"><h2>Riscos para o canal</h2><p>O que pode tirar a monetização</p></div>
        <div class="painel">${(mo.riscos || []).map((r) => `<div class="regra"><span class="selo alerta">!</span><div><b>${esc(r.titulo)}</b><p>${esc(r.texto)}</p>${r.acao ? `<p class="peq" style="color:var(--marfim)">O que fazer: ${esc(r.acao)}</p>` : ""}</div><span></span><span></span></div>`).join("") || vazio("ok", "Nenhum risco apontado")}</div></section>
    </div>
    ${(a.recomendacoes || []).length ? `<div class="secao-topo secao"><h2>O que fazer</h2></div><div class="painel">${a.recomendacoes.map((r) => `<div class="regra"><span class="selo ${r.nivel === "alerta" ? "alerta" : "ok"}">${esc(r.nivel)}</span><div><p style="color:var(--marfim)">${esc(r.texto)}</p></div><span></span><span></span></div>`).join("")}</div>` : ""}
    <p class="mudo peq secao">Atualizado ${quando(ag.atualizado)} · ${esc(a.coleta?.analytics?.ok === false ? "a coleta detalhada (Analytics) falhou na última tentativa: " + (a.coleta.analytics.detalhe || "") : "números do YouTube Data e Analytics")}</p>`;
}
const APARELHO = { MOBILE: "Celular", DESKTOP: "Computador", TV: "TV", TABLET: "Tablet", GAME_CONSOLE: "Videogame", UNKNOWN_PLATFORM: "Outro" };
function nomePais(c) { try { return new Intl.DisplayNames(["pt-BR"], { type: "region" }).of(c) || c; } catch { return c; } }
function duracaoTexto(s) { s = Math.round(s || 0); return s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`; }
// Gráfico de linha leve (SVG) para séries curtas, como as últimas 48 h
function linhaTempo(serie) {
  const p = (serie || []).filter((x) => x.views !== null && x.views !== undefined);
  if (p.length < 2) return vazio("pulso", "Ainda juntando pontos", "O coletor mede a cada 30 minutos.");
  const v = p.map((x) => x.views), min = Math.min(...v), max = Math.max(...v), L = 600, A = 140, rng = max - min || 1;
  const pts = p.map((x, i) => `${(i / (p.length - 1)) * L},${A - ((x.views - min) / rng) * (A - 16) - 8}`).join(" ");
  const ganho = v[v.length - 1] - v[0];
  return `<svg class="linha-svg" viewBox="0 0 ${L} ${A}" preserveAspectRatio="none" role="img" aria-label="Views nas últimas 48 horas">
      <defs><linearGradient id="lt-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB020" stop-opacity=".35"/><stop offset="1" stop-color="#FFB020" stop-opacity="0"/></linearGradient></defs>
      <polygon points="0,${A} ${pts} ${L},${A}" fill="url(#lt-g)"/><polyline points="${pts}" fill="none" stroke="#FFB020" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>
    <div class="linha-acoes" style="justify-content:space-between"><span class="mudo peq">${quando(p[0].t)}</span><b class="num">+${num(ganho)} views</b><span class="mudo peq">agora</span></div>`;
}
// Resumo em português claro: a pessoa entende a situação sem precisar decifrar gráfico
function resumoMetricas(a, nivel) {
  const ag = a.agora || {}, ps = a.passado || {}, fu = a.futuro || {};
  const f = [];
  const v = ps.views_28d_var;
  f.push(`Nos últimos 28 dias o canal teve <b>${num(ps.views_28d)} views</b>${v === null || v === undefined ? "" : v >= 0 ? `, <b class="sobe">${pct(v)} a mais</b> que nos 28 dias anteriores` : `, <b class="desce">${pct(Math.abs(v))} a menos</b> que nos 28 dias anteriores`}, e as pessoas assistiram <b>${num(ps.horas_28d)} horas</b>.`);
  if (ps.retencao_pct !== null && ps.retencao_pct !== undefined) f.push(`Em média, quem abre um vídeo assiste <b>${assistido(ps.retencao_pct)}</b> dele${ps.duracao_media_s ? ` (${duracaoTexto(ps.duracao_media_s)})` : ""}${ps.retencao_pct < 25 ? " — o começo dos vídeos precisa prender mais" : ps.retencao_pct >= 45 ? " — ótimo, o conteúdo segura o público" : ""}.`);
  const top = (ps.trafego || []).slice().sort((x, y) => (y.views || 0) - (x.views || 0))[0];
  if (top) f.push(`A maior parte chega por <b>${esc(ORIGEM[top.chave] || top.chave)}</b>.`);
  if (fu.taxa_inscritos_dia !== undefined) f.push(fu.taxa_inscritos_dia > 0.05 ? `No ritmo atual, o canal ganha cerca de <b>${num(Math.round(fu.taxa_inscritos_dia * 10) / 10)} inscrito(s) por dia</b>.` : `Hoje o canal <b>não está ganhando inscritos</b> de forma constante: o que destrava é acertar o formato que mais segura o público.`);
  const falta = (nivel?.itens || []).filter((i) => !i.ok);
  if (falta.length) f.push(`Para ${esc(nivel.nome)}, falta ${falta.map((i) => `<b>${num(i.faltam)} ${esc(i.unidade || i.nome)}</b>${i.eta_dias ? ` (~${num(Math.round(i.eta_dias))} dias no ritmo atual)` : ""}`).join(" e ")}.`);
  else if (nivel) f.push(`Requisitos de <b>${esc(nivel.nome)}</b> atingidos ✓.`);
  const melhor = (ps.desempenho?.nicho || [])[0];
  if (melhor && melhor.views_dia > 0) f.push(`O tema que mais rende é <b>${esc(melhor.valor)}</b>: faça mais dele.`);
  return `<div class="secao-topo" style="margin:0 0 6px"><h2>Em resumo</h2></div><p class="resumo-texto">${f.join(" ")}</p>`;
}

// ------------------------------------------------------------------ AGENDA: quanto, quando e onde cada canal publica
const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
async function verAgenda(tela) {
  tela.innerHTML = esqueleto(5, 70);
  const lista = await api(`/api/dassh/agenda/${estado.escopo}?dias=7`);
  const dono = estado.eu.papel === "dono";
  const ativos = lista.filter((a) => Object.values(a.redes).some((r) => r.conectado));
  const inativos = lista.filter((a) => !Object.values(a.redes).some((r) => r.conectado));
  tela.innerHTML = `<div class="secao-topo"><h2>Publicação automática</h2>
      <p>Cada canal publica sozinho, no ritmo e nos horários escolhidos aqui. Os horários “automáticos” vêm do desempenho real de cada canal.</p></div>
    ${ativos.map((a) => { const k = estado.canais.find((x) => x.id === a.canal) || {}; const cfg = a.config;
      return `<article class="painel pad agenda secao" data-canal="${esc(a.canal)}">
        <div class="linha-acoes"><span class="chip-canal"><span class="canal-cor" ${corCanal(k.cor)}></span><b style="font-size:15px">${esc(k.nome || a.canal)}</b></span>
          <div class="seg cheio" role="group" title="Quem aprova o que a fábrica cria">
            <button data-acao="modo-dist" data-canal="${esc(a.canal)}" data-v="revisao" aria-pressed="${cfg.modo === "revisao"}" ${dono ? "" : "disabled"}>Eu reviso cada peça</button>
            <button data-acao="modo-dist" data-canal="${esc(a.canal)}" data-v="automatico" aria-pressed="${cfg.modo === "automatico"}" ${dono ? "" : "disabled"}>Aprovar automaticamente</button></div></div>
        <p class="mudo peq" style="margin:8px 0 0">${cfg.modo === "automatico"
          ? `Tudo o que a fábrica cria entra aprovado pela sua política (ligada por ${esc(cfg.politica_por || "—")} ${quando(cfg.politica_em)}). Tema parecido com outro do canal fica para você revisar.`
          : `Você aprova na Revisão (${num(a.aguardando_revisao)} esperando agora). Depois de aprovado, o portal escolhe a hora certa de publicar.`}</p>
        ${a.redes.youtube?.conectado ? `<div class="linha-acoes" style="margin:12px 0"><label class="campo" style="margin:0"><span>Deixar programado no YouTube</span>
          <select class="entrada" data-adiantar="${esc(a.canal)}" ${dono ? "" : "disabled"}>${[[0, "Não adiantar (sobe 2 h antes)"], [1, "1 dia à frente"], [2, "2 dias (notícias)"], [7, "7 dias"], [14, "14 dias"], [30, "30 dias"]]
            .map(([d, t]) => `<option value="${d}" ${Number(cfg.adiantar_dias || 0) === d ? "selected" : ""}>${t}</option>`).join("")}</select></label>
          <span class="mudo peq">${a.redes.youtube.programados ? `${num(a.redes.youtube.programados)} já no YouTube, até ${quando(a.redes.youtube.programado_ate)}. Entram no ar mesmo com o PC desligado.` : "As peças aprovadas sobem com data marcada e entram no ar mesmo com o PC desligado."}</span></div>` : ""}
        <div class="redes-agenda">${["youtube", "instagram", "tiktok"].map((rede) => { const r = a.redes[rede];
          if (!r.conectado) return `<div class="rede-agenda off"><b>${NOME_REDE[rede]}</b><span class="mudo peq">não conectado</span><a class="botao peq" href="#/canais" aria-label="Conectar ${NOME_REDE[rede]}">Conectar</a></div>`;
          return `<div class="rede-agenda"><div class="linha-acoes" style="justify-content:space-between"><b>${NOME_REDE[rede]}</b>
              <span class="chave"><input type="checkbox" data-acao="rede-dist" data-canal="${esc(a.canal)}" data-rede="${rede}" ${r.ativo ? "checked" : ""} ${dono ? "" : "disabled"} aria-label="Publicar no ${NOME_REDE[rede]}"><i></i></span></div>
            <div class="passo"><button class="botao peq" data-acao="por-dia" data-canal="${esc(a.canal)}" data-rede="${rede}" data-d="-1" ${dono ? "" : "disabled"} aria-label="Menos">−</button>
              <span><b class="num">${num(r.por_dia)}</b> por dia</span>
              <button class="botao peq" data-acao="por-dia" data-canal="${esc(a.canal)}" data-rede="${rede}" data-d="1" ${dono ? "" : "disabled"} aria-label="Mais">+</button></div>
            <div class="horas">${r.horarios.map((h) => `<span class="selo">${esc(h)}</span>`).join("")}</div>
            <span class="mudo peq">${esc(r.origem_horarios)}</span>
            <span class="peq ${r.dias_de_estoque !== null && r.dias_de_estoque < 2 ? "cor-erro" : "mudo"}">${num(r.na_fila)} na fila · ${r.dias_de_estoque === null ? "—" : `${num(r.dias_de_estoque)} dia(s) de estoque`}</span></div>`; }).join("")}</div>
        <details class="linha-tempo"><summary>Ver o que sai nos próximos 7 dias</summary>
          ${linhaDoTempo(a)}</details>
      </article>`; }).join("") || vazio("canais", "Nenhum canal conectado", "Conecte uma rede em Conexões para o portal começar a publicar.")}
    ${inativos.length ? `<p class="mudo peq secao">Sem nenhuma rede conectada: ${inativos.map((a) => esc((estado.canais.find((x) => x.id === a.canal) || {}).nome || a.canal)).join(" · ")}.</p>` : ""}`;
  for (const s of tela.querySelectorAll("[data-adiantar]")) s.onchange = () => ocupado(s, async () => {
    await api(`/api/dassh/distribuicao/${s.dataset.adiantar}`, { metodo: "PUT", corpo: { adiantar_dias: Number(s.value) } });
    toast("Salvo."); verAgenda(tela);
  });
}
function linhaDoTempo(a) {
  const eventos = [];
  for (const [rede, r] of Object.entries(a.redes)) for (const p of r.plano || []) eventos.push({ ...p, rede });
  if (!eventos.length) return `<p class="mudo peq" style="margin-top:10px">Nada programado: não há peça aprovada na fila.</p>`;
  eventos.sort((x, y) => x.quando.localeCompare(y.quando));
  const porDia = {};
  for (const e of eventos) (porDia[e.quando.slice(0, 10)] ||= []).push(e);
  return `<div class="dias-agenda">${Object.entries(porDia).map(([dia, evs]) => { const d = new Date(dia + "T12:00");
    return `<div class="dia-agenda"><b>${DIAS_SEMANA[d.getDay()]} ${dia.slice(8, 10)}/${dia.slice(5, 7)}</b>${evs.map((e) => `<div class="evento ${e.chave ? "" : "vago"}">
      <span class="mono peq">${esc(e.quando.slice(11, 16))}</span><span class="selo">${esc(NOME_REDE[e.rede])}</span><span class="peq">${e.chave ? esc(e.titulo || e.chave) : "vaga sem peça — falta produção"}</span>${e.programado ? '<span class="selo ok">no YouTube</span>' : ""}</div>`).join("")}</div>`; }).join("")}</div>`;
}

// ------------------------------------------------------------------ LEADS
let filtroLead = "novo";
async function verLeads(tela) {
  tela.innerHTML = `<div class="secao-topo"><h2>Quem pediu o material</h2><p>Comentários com a palavra do CTA nas publicações do Instagram (últimos 30 dias).</p>
    <div class="dir"><div class="seg" role="group">${["novo", "respondido", "ignorado"].map((s) => `<button data-acao="filtro-lead" data-v="${s}" aria-pressed="${filtroLead === s}">${s[0].toUpperCase() + s.slice(1)}s</button>`).join("")}</div>
    <button class="botao peq" data-acao="coletar-leads">${ic("recarregar")}Buscar agora</button></div></div><div class="painel" id="leads">${esqueleto(4, 60)}</div>`;
  const itens = await api(`/api/dassh/leads/${estado.escopo}?status=${filtroLead}`);
  $("#leads").innerHTML = itens.length ? itens.map((l) => `<div class="lead">
      <div><div class="linha-acoes"><span class="chip-canal"><span class="canal-cor" ${corCanal(l.cor)}></span><b>${esc(l.canal_nome)}</b></span><span class="selo ok">${esc(l.palavra)}</span><span class="mudo peq">${quando(l.quando)}</span></div>
        <blockquote><b>@${esc(l.usuario)}</b> — ${esc(l.texto)}</blockquote><div class="mudo peq" style="margin-top:4px">em “${esc(l.titulo)}”</div>
        <div class="resp">${esc(l.resposta)}</div></div>
      <div class="linha-acoes" style="align-content:start">
        <button class="botao peq" data-acao="copiar" data-texto="${esc(l.resposta)}">${ic("copiar")}Copiar resposta</button>
        ${l.link ? `<a class="botao peq" href="${esc(l.link)}" target="_blank" rel="noopener">${ic("externo")}Abrir post</a>` : ""}
        ${filtroLead === "novo" ? `<button class="botao peq primario" data-acao="lead" data-id="${esc(l.comentario)}" data-v="respondido">Respondido</button><button class="botao peq fantasma" data-acao="lead" data-id="${esc(l.comentario)}" data-v="ignorado">Ignorar</button>` : `<button class="botao peq fantasma" data-acao="lead" data-id="${esc(l.comentario)}" data-v="novo">Voltar para novos</button>`}
      </div></div>`).join("")
    : vazio("leads", filtroLead === "novo" ? "Nenhum lead novo" : "Nada aqui", filtroLead === "novo" ? "Quando alguém comentar a palavra do CTA num Reel publicado pelo Estúdio, aparece aqui e no WhatsApp." : "");
  paginar($("#leads"), ".lead", `leads:${filtroLead}`);
}

// ------------------------------------------------------------------ RECEITA: produtos, Kiwify e atribuição por post
// Fluxo de caixa do criador: fontes sem API pública (CapCut, AdSense, TikTok, publis). Só o próprio usuário vê.
const moedaFmt = (tot) => Object.entries(tot || {}).map(([m, c]) => m === "BRL" ? brl(c) : `${m} ${(c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`).join(" + ") || brl(0);
function caixaPainel(cx) {
  const r = cx.resumo, fontes = r.fontes, hoje = new Date().toISOString().slice(0, 10);
  const dataBr = (s) => (s || "").length === 10 ? s.split("-").reverse().join("/") : (s || "").split("-").reverse().join("/");
  const linha = (x) => `<tr><td>${esc(dataBr(x.recebido_em || x.previsto_em || x.competencia))}</td><td>${esc(fontes[x.fonte] || x.fonte)}</td><td>${esc(x.descricao)}</td>
    <td class="n">${moedaFmt({ [x.moeda]: x.centavos })}</td>
    <td>${x.situacao === "recebido" ? '<span class="selo ok">recebido</span>' : x.situacao === "cancelado" ? '<span class="selo">cancelado</span>'
      : `<span class="selo ${x.previsto_em && x.previsto_em < hoje ? "erro" : ""}">a receber</span> <button class="botao peq" data-acao="caixa-recebido" data-id="${x.id}">Recebi</button>`}</td>
    <td><button class="botao peq fantasma" data-acao="caixa-apagar" data-id="${x.id}" aria-label="Apagar lançamento">Apagar</button></td></tr>`;
  return `<section class="secao"><div class="secao-topo"><h2>Fluxo de caixa</h2><p>Ganhos que o Estúdio não busca sozinho (CapCut, AdSense, TikTok, publis). Lance à mão ou importe um CSV. Só você vê estes números.</p></div>
    <dl class="kpis"><div><dt>Recebido no mês</dt><dd>${moedaFmt(r.recebido_mes)}</dd></div><div><dt>A receber</dt><dd>${moedaFmt(r.a_receber)}</dd></div>
      <div><dt>Atrasados</dt><dd>${num(r.atrasados)}</dd></div><div><dt>Fontes com ganho</dt><dd>${num(Object.keys(r.por_fonte).length)}</dd></div></dl>
    <form class="painel pad lista-form" data-form="caixa-novo"><div class="grade-2">
      <label class="campo"><span>Fonte</span><select class="entrada" name="fonte">${Object.entries(fontes).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}</select></label>
      <label class="campo"><span>Valor</span><input class="entrada" name="valor" inputmode="decimal" placeholder="1.234,56" required></label>
      <label class="campo"><span>Situação</span><select class="entrada" name="situacao"><option value="a_receber">A receber</option><option value="recebido">Recebido</option></select></label>
      <label class="campo"><span>Data (prevista ou recebida)</span><input class="entrada" name="data" type="date" value="${hoje}"></label>
      <label class="campo"><span>Mês de referência</span><input class="entrada" name="competencia" type="month" value="${hoje.slice(0, 7)}"></label>
      <label class="campo"><span>Moeda</span><select class="entrada" name="moeda"><option>BRL</option><option>USD</option><option>EUR</option></select></label>
      <label class="campo" style="grid-column:1/-1"><span>Descrição</span><input class="entrada" name="descricao" maxlength="200" placeholder="Ex.: templates CapCut de novembro"></label></div>
      <div class="linha-acoes"><button class="botao primario" type="submit">Lançar</button>
        <label class="botao fantasma">Importar CSV<input type="file" accept=".csv,text/csv" data-acao-arquivo="caixa-csv" hidden></label>
        <span class="mudo peq">CSV: data;fonte;valor;descricao (fonte = ${Object.keys(fontes).join(", ")})</span></div></form>
    <div class="painel tabela-w">${cx.lancamentos.length ? `<table class="tabela"><thead><tr><th>Data</th><th>Fonte</th><th>Descrição</th><th class="n">Valor</th><th>Situação</th><th></th></tr></thead><tbody>${cx.lancamentos.map(linha).join("")}</tbody></table>`
      : vazio("dinheiro", "Nenhum lançamento ainda", "Lance o primeiro ganho do CapCut acima. A Kiwify continua entrando sozinha.")}</div></section>`;
}
async function verReceita(tela) {
  const admin = ["dono", "admin"].includes(estado.eu.papel);
  tela.innerHTML = esqueleto(6, 40);
  const [carteira, atrib, kw, cx] = await Promise.all([api(`/api/comercial/${estado.escopo}`), api(`/api/dassh/atribuicao/${estado.escopo}`),
    admin ? api("/api/dassh/kiwify").catch(() => null) : null, api("/api/dassh/caixa").catch(() => null)]);
  const pedidos = carteira.reduce((s, c) => s + (c.vendas?.pedidos || 0), 0), centavos = carteira.reduce((s, c) => s + (c.vendas?.centavos || 0), 0);
  const comPost = atrib.filter((a) => a.sck).reduce((s, a) => s + a.pedidos, 0);
  tela.innerHTML = `
    <dl class="kpis"><div><dt>Receita em 30 dias</dt><dd>${brl(centavos)}</dd></div><div><dt>Pedidos pagos</dt><dd>${num(pedidos)}</dd></div>
      <div><dt>Ticket médio</dt><dd>${pedidos ? brl(Math.round(centavos / pedidos)) : "—"}</dd></div><div><dt>Vendas com post identificado</dt><dd>${pedidos ? Math.round((comPost / pedidos) * 100) + "%" : "—"}</dd></div></dl>
    ${admin ? kiwifyPainel(kw) : ""}
    ${cx ? caixaPainel(cx) : ""}
    <section class="secao"><div class="secao-topo"><h2>Produtos por canal</h2><p>O que cada canal vende e se a oferta está pronta.</p></div>
      <div class="painel tabela-w"><table class="tabela"><thead><tr><th>Canal</th><th>Produto</th><th class="n">Preço</th><th>Order bump</th><th>Checkout</th><th class="n">Pedidos 30d</th><th class="n">Receita 30d</th></tr></thead><tbody>
      ${carteira.map((c) => { const k = estado.canais.find((x) => x.id === c.id); return `<tr><td><span class="chip-canal"><span class="canal-cor" ${corCanal(k?.cor)}></span><b>${esc(c.nome)}</b></span></td>
        <td>${c.titulo ? esc(c.titulo) : '<span class="mudo">sem produto</span>'} ${c.pdf ? '<span class="selo ok">PDF</span>' : c.titulo ? '<span class="selo alerta">sem PDF</span>' : ""}</td>
        <td class="n">${c.preco ? brl(Math.round(c.preco * 100)) : "—"}</td><td>${c.bump ? `${esc(c.bump.titulo)} <span class="mudo num">${brl(Math.round(c.bump.preco * 100))}</span>` : '<span class="mudo">—</span>'}</td>
        <td>${c.checkout ? `<a href="${esc(c.checkout)}" target="_blank" rel="noopener">abrir</a>${/pay\.kiwify\.com\.br/.test(c.checkout) ? ' <span class="selo ok" title="o link sai rastreado por post">rastreado</span>' : ' <span class="selo alerta" title="link encurtado: troque pelo pay.kiwify.com.br para saber qual post vendeu">sem rastreio</span>'}` : '<span class="selo erro">sem checkout</span>'}</td>
        <td class="n ${c.vendas?.pedidos ? "" : "zero"}">${num(c.vendas?.pedidos ?? 0)}</td><td class="n">${brl(c.vendas?.centavos ?? 0)}</td></tr>`; }).join("")}</tbody></table></div></section>
    <section class="secao"><div class="secao-topo"><h2>Qual post vendeu</h2><p>Vendas pagas em 30 dias pelo código do post no link do checkout.</p></div>
      <div class="painel tabela-w">${atrib.length ? `<table class="tabela"><thead><tr><th>Post</th><th>Canal</th><th class="n">Pedidos</th><th class="n">Receita</th></tr></thead><tbody>${atrib.map((a) => `<tr><td>${a.sck ? esc(a.titulo) : '<span class="mudo">sem post identificado (link sem rastreio, bio ou direto)</span>'}</td><td>${esc(a.canal_nome)}</td><td class="n">${num(a.pedidos)}</td><td class="n">${brl(a.centavos)}</td></tr>`).join("")}</tbody></table>`
        : vazio("dinheiro", "Ainda sem vendas sincronizadas", "Conecte a Kiwify acima. As vendas entram sozinhas a cada 30 minutos.")}</div></section>
    ${admin ? `<section class="secao"><div class="secao-topo"><h2>Importar extrato (alternativa manual)</h2><p>CSV com <span class="mono">pedido;data;valor;situacao</span>. Reimportar atualiza pelo pedido.</p></div>
      <div class="painel pad lista-form"><div class="grade-2"><label class="campo"><span>Canal</span><select class="entrada" id="csv-canal">${estado.canais.map((c) => `<option value="${esc(c.id)}" ${estado.escopo === c.id ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>
        <label class="campo"><span>Arquivo</span><input class="entrada" type="file" id="csv-arq" accept=".csv,text/csv" style="padding-top:7px"></label></div>
        <div class="linha-acoes"><button class="botao" data-acao="importar-csv">Importar</button></div></div></section>` : ""}`;
}
function kiwifyPainel(kw) {
  if (!kw) return "";
  if (!kw.conectado) return `<section class="secao"><div class="secao-topo"><h2>Conectar a Kiwify</h2><p>Na Kiwify: Apps › API › criar chave. Cole aqui o <b>client_id</b>, o <b>client_secret</b> e o <b>account_id</b>. O segredo fica cifrado no cofre do Windows.</p></div>
    <form class="painel pad lista-form" data-form="kiwify"><div class="grade-3"><label class="campo"><span>client_id</span><input class="entrada" name="client_id" required autocomplete="off"></label>
      <label class="campo"><span>client_secret</span><input class="entrada" name="client_secret" type="password" required autocomplete="off"></label>
      <label class="campo"><span>account_id</span><input class="entrada" name="conta" required autocomplete="off"></label></div>
      <div class="linha-acoes"><button class="botao primario" type="submit">${ic("conexao")}Conectar</button><span class="mudo peq">Só o dono conecta. A conexão é testada na hora.</span></div></form></section>`;
  const r = kw.ultimo_resultado;
  // 09/12/2026: só os produtos do(s) canal(is) selecionado(s); os sem vínculo aparecem apenas em "todos".
  const noEscopo = estado.escopo === "todos" ? null : new Set(estado.escopo.startsWith("multi:") ? estado.escopo.slice(6).split(",") : [estado.escopo]);
  kw = { ...kw, produtos: (kw.produtos || []).filter((p) => !noEscopo || noEscopo.has(kw.vinculos[p.id])) };
  return `<section class="secao"><div class="secao-topo"><h2>Kiwify</h2><p><span class="selo ok">conectada</span> conta ${esc(kw.conta)} · última sincronia ${quando(kw.ultima_sincronia)}${r ? ` · ${num(r.gravadas)} pedidos gravados${r.sem_canal ? `, <b>${num(r.sem_canal)} sem canal</b>` : ""}` : ""}</p>
    <div class="dir"><button class="botao peq" data-acao="kiwify-produtos">${ic("recarregar")}Ler produtos</button><button class="botao peq primario" data-acao="kiwify-sinc">Sincronizar vendas</button><button class="botao peq fantasma" data-acao="kiwify-sair">Desconectar</button></div></div>
    <div class="painel tabela-w">${kw.produtos.length ? `<table class="tabela"><thead><tr><th>Produto na Kiwify</th><th>Situação</th><th>Vende pelo canal</th></tr></thead><tbody>${kw.produtos.map((p) => `<tr><td><b>${esc(p.nome)}</b></td><td><span class="selo ${p.status === "active" ? "ok" : ""}">${esc(p.status || "—")}</span></td>
      <td><select class="entrada" data-acao="vincular" data-produto="${esc(p.id)}" style="max-width:280px"><option value="">— sem vínculo —</option>${estado.canais.map((c) => `<option value="${esc(c.id)}" ${kw.vinculos[p.id] === c.id ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table>`
      : vazio("receita", "Nenhum produto lido ainda", "Clique em “Ler produtos” e ligue cada produto ao canal que o vende.")}</div></section>`;
}

// ------------------------------------------------------------------ CANAIS
async function limparCacheCanal(id) {
  const db=await offline.db();
  if(!db)return;
  await new Promise((ok,erro)=>{
    const tx=db.transaction("respostas","readwrite");
    tx.oncomplete=ok;tx.onabort=()=>erro(new Error("cache"));
    const cursor=tx.objectStore("respostas").openCursor();
    cursor.onsuccess=()=>{
      const c=cursor.result;if(!c)return;
      const chave=String(c.key);
      if(chave==="/api/canais" || chave.split(/[/?=&]/).includes(encodeURIComponent(id)) ||
         chave.split(/[/?=&]/).includes("todos") || JSON.stringify(c.value).includes(JSON.stringify(id)))c.delete();
      c.continue();
    };
  });
}
function removerGestao(id) {
  const c = estado.canais.find(x=>x.id===id);
  if (!c || estado.eu?.papel!=="dono" || !id || id==="todos") return;
  if (offline.ativo) return toast(SO_LEITURA_OFFLINE,"erro");
  const d=document.createElement("dialog");
  d.className="remocao-canal painel pad"; d.setAttribute("aria-labelledby","remocao-titulo");
  d.innerHTML=`<form class="lista-form"><h2 id="remocao-titulo">Remover da gestão</h2>
    <b>${esc(c.nome)} · ${esc(id)}</b>
    <p>O canal sairá do Estúdio. Os perfis e as publicações no Instagram, YouTube e TikTok continuarão existindo. Publicações já agendadas nas redes podem ir ao ar.</p>
    <label><input type="checkbox" name="limpar"> Apagar também os arquivos locais deste canal</label>
    <div class="aviso" hidden data-aviso>Esta opção é irreversível. Solicita a exclusão dos vídeos, catálogo, métricas, configurações e conexões locais. Guarde antes o que quiser manter.</div>
    <label class="campo">Digite <strong>${esc(id)}</strong> para confirmar<input class="entrada" name="codigo" autocomplete="off" required></label>
    <p role="status" class="peq"></p>
    <div class="linha-acoes"><button type="button" class="botao" autofocus>Cancelar</button><button type="submit" class="botao" disabled>Remover da gestão</button></div></form>`;
  document.body.append(d);
  const f=d.querySelector("form"), limpar=f.elements.limpar,codigo=f.elements.codigo,ok=f.querySelector('[type=submit]'),cancelar=f.querySelector('[type=button]'),status=f.querySelector('[role=status]');
  let enviado=false;
  cancelar.onclick=()=>d.close();
  d.oncancel=e=>{if(enviado && cancelar.disabled)e.preventDefault()};
  d.onclose=()=>d.remove();
  codigo.oninput=()=>{ok.disabled=enviado||codigo.value.trim()!==id};
  limpar.onchange=()=>{
    d.querySelector("[data-aviso]").hidden=!limpar.checked;
    ok.textContent=limpar.checked?"Remover e apagar dados locais":"Remover da gestão";
    codigo.value="";codigo.oninput();
  };
  f.onsubmit=async e=>{
    e.preventDefault();e.stopPropagation();
    if(enviado||codigo.value.trim()!==id||estado.eu?.papel!=="dono"||!estado.canais.includes(c)||offline.ativo)return;
    enviado=true;ok.disabled=cancelar.disabled=limpar.disabled=codigo.disabled=true;
    status.textContent="Aguardando o servidor do Estúdio…";
    try {
      const corpo=limpar.checked?{apagar_arquivos:true,confirmar:id}:{apagar_arquivos:false};
      const res=await api("/api/canais/"+encodeURIComponent(id)+"/desconectar",{metodo:"POST",corpo});
      if(res?.ok===false || res?.erro)throw new Error("recusado");
      invalidar();await limparCacheCanal(id);
      const lista=await apiRede("/api/canais");
      if(!Array.isArray(lista)||lista.some(x=>x.id===id))throw new Error("pendente");
      estado.canais=lista;
      status.textContent="Canal fora da lista de gestão. A parada das rotinas"+(limpar.checked?" e a limpeza de arquivos e credenciais":"")+" precisam de confirmação do agente.";
      cancelar.textContent="Atualizar Estúdio";cancelar.disabled=false;
      d.onclose=()=>location.reload();
    } catch(e){
      status.textContent=e.status===404||e.status===405?"Servidor sem suporte à remoção. Confira a versão local.":"Sem confirmação. Atualize a lista e confira o canal antes de tentar novamente.";
      cancelar.disabled=false;cancelar.textContent="Fechar";
    }
  };
  d.showModal();
}

async function verCanais(tela) {
  tela.innerHTML = esqueleto(4, 120);
  tela.addEventListener("change", async (e) => { const s = e.target.closest("[data-plano]"); if (!s) return;
    s.disabled = true;
    try { await api(`/api/dassh/planos/${encodeURIComponent(s.dataset.plano)}`, { metodo: "PUT", corpo: { plano: s.value } }); await recarregarCanais(); toast(`Plano ${s.value === "premium" ? "Premium" : "Básico"} ativado.`); ir(true); }
    catch (err) { s.disabled = false; toast(err.message, "erro"); } });
  const dono = estado.eu.papel === "dono";
  const lista = estado.escopo === "todos" ? estado.canais : estado.canais.filter((c) => c.id === estado.escopo);
  const novoCanal = dono ? `<details class="painel pad secao novo-canal"><summary class="botao peq primario">+ Novo canal</summary>${formCanal("novo-canal", "Criar canal")}</details>` : "";
  tela.innerHTML = `${novoCanal}<div class="secao-topo"><h2>Conexões</h2><p>${lista.length === 1 ? "As contas do YouTube, Instagram e TikTok deste canal. O canal você escolhe no topo." : `${lista.length} canais e as conexões de cada um com as redes.`}</p></div>
    <div class="canais">${lista.map((c) => { const cx = c.conexoes || {}, tk = c.token || {};
      return `<article class="painel canal"><div class="canal-topo"><span class="sigla" ${corCanal(c.cor)}>${esc(sigla(c.nome))}</span><div><b>${esc(c.nome)}</b><span>${esc(c.handle || "")}</span></div>
        <span class="selo ${c.cortes_aguardando || c.aguardando ? "alerta" : "ok"}" style="margin-left:auto">${num((c.cortes_aguardando || 0) + (c.aguardando || 0))} a revisar</span></div>
        <div>
        <div class="conexao"><b>YouTube</b><span class="${cx.youtube?.conectado ? "" : "mudo"}">${cx.youtube?.conectado ? esc(cx.youtube.conta || "conectado") + (tk.existe ? (tk.producao ? " · não vence" : tk.vencido ? " · autorização vencida: reconecte" : ` · vence ${quando(tk.vence_estimado)}`) : "") : "não conectado"}</span>
          ${dono ? `<button class="botao peq ${tk.existe && tk.dias_restantes !== null && tk.dias_restantes < 2 ? "primario" : ""}" data-acao="conectar-yt" data-canal="${esc(c.id)}" aria-label="${cx.youtube?.conectado ? "Reconectar" : "Conectar"} o YouTube de ${esc(c.nome)}">${cx.youtube?.conectado ? "Reconectar" : "Conectar"}</button>` : ""}</div>
        <div class="conexao"><b>Instagram</b><span class="${cx.instagram?.conectado ? "" : "mudo"}">${cx.instagram?.conectado ? "@" + esc(cx.instagram.usuario) : "não conectado"}</span>
          ${dono ? `<button class="botao peq" data-acao="conectar-ig" data-canal="${esc(c.id)}" aria-label="${cx.instagram?.conectado ? "Trocar o acesso do Instagram" : "Conectar o Instagram"} de ${esc(c.nome)}">${cx.instagram?.conectado ? "Trocar acesso" : "Conectar"}</button>` : ""}</div>
        <div class="conexao"><b>TikTok</b><span class="${cx.tiktok?.conectado ? "" : "mudo"}">${cx.tiktok?.conectado ? "@" + esc(cx.tiktok.usuario || "conectado") : cx.tiktok?.app ? "app pronto, falta autorizar" : "não conectado"}</span>
          ${dono ? (cx.tiktok?.app ? `<button class="botao peq ${cx.tiktok?.conectado ? "" : "primario"}" data-acao="conectar-tt" data-canal="${esc(c.id)}" aria-label="${cx.tiktok?.conectado ? "Reconectar" : "Autorizar"} o TikTok de ${esc(c.nome)}">${cx.tiktok?.conectado ? "Reconectar" : "Autorizar"}</button>`
            : `<button class="botao peq" data-acao="tt-app" data-canal="${esc(c.id)}" aria-label="Conectar o TikTok de ${esc(c.nome)}">Conectar</button>`) : ""}</div>
        <form class="tt-app lista-form" data-form="tiktok-app" data-canal="${esc(c.id)}" hidden>
          <p class="mudo peq">O TikTok exige um app de desenvolvedor seu: em <b>developers.tiktok.com</b> › Manage apps, copie o <b>Client key</b> e o <b>Client secret</b> e cole abaixo. Depois clique em Autorizar e entre com a conta do canal.</p>
          <div class="grade-2"><label class="campo"><span>Client key</span><input class="entrada" name="client_key" required minlength="6" autocomplete="off"></label>
          <label class="campo"><span>Client secret</span><input class="entrada" name="client_secret" type="password" required minlength="10" autocomplete="off"></label></div>
          <div class="linha-acoes"><button class="botao" type="submit">Salvar app</button><button class="botao fantasma peq" type="button" data-acao="tt-app" data-canal="${esc(c.id)}">Cancelar</button></div></form>
        </div>
        ${dono && !estado.eu.isolado ? `<div class="conexao"><b>Plano</b><span class="mudo">${c.recursos?.plano === "premium" ? `Premium · IA ${c.recursos.usado_ia_mes}/${c.recursos.cota_ia_mes} no mês` : "Básico (robô sem IA)"}</span>
          <select class="entrada peq" data-plano="${esc(c.id)}"><option value="basico" ${c.recursos?.plano === "premium" ? "" : "selected"}>Básico</option><option value="premium" ${c.recursos?.plano === "premium" ? "selected" : ""}>Premium</option></select></div>` : ""}
        ${dono ? `<button class="linha-acoes link-agenda" type="button" data-acao="kit" data-canal="${esc(c.id)}"><span><b>Mídia kit</b><br><span class="mudo peq">página pública com os números ao vivo, para agências e marcas</span></span>${ic("seta")}</button>` : ""}
        ${dono ? `<div class="gestao-retirar"><button class="botao peq" type="button" data-acao="remover-gestao" data-canal="${esc(c.id)}">Remover da gestão</button><small class="mudo">Preserva os perfis e posts nas redes. Limpeza local opcional.</small></div>` : ""}
        <a class="linha-acoes link-agenda" href="#/agenda"><span><b>Publicação</b><br><span class="mudo peq">quanto e quando publicar fica na Agenda</span></span>${ic("seta")}</a>
      </article>`; }).join("")}</div>`;
}

// ------------------------------------------------------------------ marca: símbolo em SVG (proporção travada, sem distorção)
// Batida única: toda animação contínua que aparece na tela entra na MESMA fase do coração da marca (padrão DASSH).
const BATIDA_MS = 1600;
let _sincPendente = false;
function sincronizarBatida() {
  _sincPendente = false;
  for (const an of document.getAnimations()) {
    const t = an.effect?.getTiming?.();
    if (!t || t.iterations !== Infinity || an.startTime === null) continue;
    const alinhado = Math.floor(an.startTime / BATIDA_MS) * BATIDA_MS;   // começa num "tum" do relógio comum
    if (an.startTime !== alinhado) an.startTime = alinhado;
  }
}
new MutationObserver(() => { if (!_sincPendente) { _sincPendente = true; requestAnimationFrame(() => requestAnimationFrame(sincronizarBatida)); } })
  .observe(document.documentElement, { childList: true, subtree: true });
// Orbe da IA: gradiente ouro com brilho que gira devagar e um núcleo que bate junto com a marca (mesma --batida)
// Assistente: o mesmo quadrado ouro da marca, com duas faíscas paradas; o conjunto bate como coração (tum-tum), nada gira.
const ORBE = '<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="orbe-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD36B"/><stop offset="1" stop-color="#E89400"/></linearGradient></defs>'
  + '<rect x="3" y="3" width="42" height="42" rx="13" fill="url(#orbe-g)"/>'
  + '<path d="M21 11.5c.9 5.6 3.4 8.1 9 9-5.6.9-8.1 3.4-9 9-.9-5.6-3.4-8.1-9-9 5.6-.9 8.1-3.4 9-9z" fill="#0A1226"/>'
  + '<path d="M33 27c.45 2.6 1.4 3.55 4 4-2.6.45-3.55 1.4-4 4-.45-2.6-1.4-3.55-4-4 2.6-.45 3.55-1.4 4-4z" fill="#0A1226"/></svg>';
let _simbolos = 0;
function simbolo() {
  const g = `dassh-ouro-${++_simbolos}`;   // id único: várias cópias na página (e uma escondida) não podem compartilhar o gradiente
  return `<svg class="simbolo" viewBox="0 0 100 100" role="img" aria-label="DASSH Estúdio" preserveAspectRatio="xMidYMid meet">
    <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFC94A"/><stop offset="1" stop-color="#E89400"/></linearGradient></defs>
    <rect x="6" y="6" width="88" height="88" rx="24" fill="url(#${g})"/>
    <path d="M21.5 31.5 L74 23 L76.6 36.2 L24.1 44.7 Z" fill="#0A1226"/><path d="M33.5 29.6 L41.8 28.2 L36.6 42.3 L28.3 43.6 Z" fill="#FFC94A"/>
    <path d="M50.2 26.9 L58.5 25.5 L53.3 39.6 L45 41 Z" fill="#FFC94A"/><rect x="22" y="48" width="56" height="30" rx="7" fill="#0A1226"/>
    <path class="batida" d="M44 54.5 L60.5 63 L44 71.5 Z" fill="#FFC94A" stroke="#FFC94A" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

// ------------------------------------------------------------------ botão "i": ajuda curta em cada bloco
const AJUDA_BLOCOS = {
  "Fluxo de produção": "O caminho de cada post: ideia → roteiro → produção → revisão → publicação → audiência → lead → venda. O número em cada etapa é quantos estão ali agora.",
  "Próxima hora": "A ação que mais rende neste momento, escolhida pelo portal. Faça de cima para baixo.",
  "O que fazer": "Tarefas que só você pode fazer. O resto o portal resolve sozinho.",
  "Caminho até monetizar": "Quanto falta para o YouTube liberar anúncios: 1.000 inscritos e 4.000 horas assistidas (ou 10 milhões de views em Shorts em 90 dias).",
  "Views por dia": "Visualizações somadas de todos os vídeos do canal em cada dia.",
  "De onde vêm as views": "Por onde as pessoas chegaram: busca, sugeridos, Shorts, externo. Sugeridos e Shorts altos = o algoritmo está empurrando.",
  "Vídeos que mais renderam": "Os vídeos com mais views no período. O motor faz mais do tipo que aparece aqui.",
  "Publicação automática": "Quanto publicar por dia em cada rede e em que horários. Horários “medidos” vêm do desempenho real do canal.",
  "Fila de envio": "Tudo o que foi aprovado e o estado em cada rede. Se algo falhar, aparece o motivo e o botão certo para resolver.",
  "Quem pediu o material": "Pessoas que comentaram a palavra do chamado (CTA). Responda com o link e marque como atendido.",
  "Kiwify": "Ligue sua conta Kiwify para ver quais posts geraram vendas. Cada link de post leva um código de rastreio.",
  "Conectar a Kiwify": "Crie uma chave de API no painel da Kiwify (Apps › API) e cole aqui. Ela fica cifrada neste computador.",
  "Produtos por canal": "Diga qual produto cada canal vende. O portal usa o link de checkout desse produto nos posts.",
  "Qual post vendeu": "Vendas atribuídas ao post que trouxe o comprador.",
  "Importar extrato (alternativa manual)": "Sem API? Exporte as vendas em CSV na Kiwify e importe aqui.",
  "O que está funcionando": "O que trouxe mais views, leads e vendas por formato, chamado e horário. A fábrica usa isso no roteiro seguinte.",
  "O que está travando": "Pontos que seguram o crescimento do canal, do mais grave para o menos.",
  "Conexões": "As contas das redes ligadas a cada canal. Uma rede desconectada não recebe posts.",
  "WhatsApp": "O portal manda boletins e alertas para uma conversa sua no WhatsApp. Leia o QR uma vez com o celular.",
  "O que o Estúdio te manda": "Liga e desliga cada tipo de aviso e escolhe o horário.",
  "Prévia do boletim": "Como fica a imagem do boletim do dia.",
  "Acesso de fora de casa": "Link seguro e temporário para abrir o portal no celular fora de casa. O Instagram também usa esse link para baixar os vídeos.",
  "Pessoas": "Quem entra no portal. Editor revisa e aprova; leitura só olha; administrador cuida das pessoas.",
  "Sua senha": "Mínimo de 8 caracteres.",
  "Criar cortes": "Escolha um vídeo longo do canal, o trecho e a duração. O corte vertical fica pronto em alguns minutos e vai para a Revisão.",
  "Espaço do servidor": "Quanto o servidor ocupa e o que pode sair. O plano inclui um limite de espaço; a limpeza automática mantém tudo dentro dele.",
  "Novo assinante": "Simula a entrada de um cliente: o convite cria o acesso dele, isolado, só com o canal que ele mesmo criar.",
  "Contas vinculadas": "Vincule suas contas Google, Microsoft e GitHub: depois é só tocar em “Continuar com…” na entrada, em qualquer aparelho.",
  "Abrir em outro aparelho": "Gera um link de uso único para abrir o seu Estúdio pelo site oficial em qualquer aparelho. O link só funciona com o Acesso de fora de casa ligado.",
  "Interface anterior": "Telas antigas que ainda existem por segurança. Tudo o que importa já está aqui.",
};
function ajuda(texto) {
  return `<span class="info-w"><button class="info" type="button" data-acao="ajuda" aria-expanded="false" aria-label="O que é isto?">i</button><span class="balao" role="tooltip" hidden>${esc(texto)}</span></span>`;
}
function enfeitarAjuda(raiz) {
  for (const h of raiz.querySelectorAll(".secao-topo h2")) {
    if (h.querySelector(".info") || h.parentElement.querySelector(":scope > .info-w")) continue;
    const t = AJUDA_BLOCOS[h.textContent.trim()];
    if (t) h.insertAdjacentHTML("beforeend", ajuda(t));
  }
}
new MutationObserver(() => { const t = $("#tela"); if (t) enfeitarAjuda(t); }).observe(document.documentElement, { childList: true, subtree: true });

// ------------------------------------------------------------------ MOTORES: o que roda sozinho, por canal
let soSemIa = false;
const ESTADO_MOTOR = { ok: ["ok", "funcionando"], rodando: ["ok", "rodando agora"], erro: ["erro", "deu erro"], desligado: ["", "desligado"] };
function linhaMotor(m, podeRodar) {
  const [cls, rotulo] = ESTADO_MOTOR[m.saude] || ["", m.saude];
  return `<div class="motor" title="Tarefa do Windows: ${esc(m.nome)}">
    <div><b>${esc(m.nome_amigavel)}</b><p>${esc(m.explicacao)}</p></div>
    <div class="motor-meta"><span class="selo ${m.ia ? "ia" : ""}">${m.ia ? "usa IA" : "sem IA"}</span>
      <span class="selo ${cls}"><span class="ponto"></span>${rotulo}</span>
      <span class="mudo peq">última vez ${quando(m.ultima)}</span>
      <span class="mudo peq">${m.estado === "Disabled" ? "não roda mais sozinho" : `próxima ${quando(m.proxima)}`}</span></div>
    <div>${podeRodar && m.estado !== "Disabled" && m.estado !== "Running" ? `<button class="botao peq" data-acao="rodar-motor" data-id="${esc(m.id)}" aria-label="Rodar agora: ${esc(m.nome_amigavel || m.nome)}">${ic("play")}Rodar agora</button>` : ""}</div>
  </div>`;
}
async function verMotores(tela, forcar = false) {
  tela.innerHTML = `<div class="secao-topo"><h2>Motores</h2>${ajuda("Motores são as rotinas que trabalham sozinhas: produzem vídeos, publicam e buscam as métricas. “Sem IA” não gasta nada por execução. Se um motor der erro, aparece aqui e no WhatsApp.")}
      <p>O que roda sozinho para produzir, publicar e medir.</p>
      <div class="dir"><label class="linha-acoes peq"><span class="chave"><input type="checkbox" data-acao="so-sem-ia" ${soSemIa ? "checked" : ""}><i></i></span>só sem IA</label>
      <button class="botao peq" data-acao="atualizar-motores">${ic("recarregar")}Atualizar</button></div></div><div id="motores">${esqueleto(6, 56)}</div>`;
  const d = await api(`/api/dassh/motores?forcar=${forcar ? 1 : 0}`);
  const visiveis = d.motores.filter((m) => (!soSemIa || !m.ia) && (estado.escopo === "todos" || m.dono.tipo === "compartilhado" || m.dono.id === estado.escopo));
  const grupos = new Map();
  for (const m of visiveis) {
    const k = m.dono.tipo === "canal" ? `c:${m.dono.id}` : `z:${m.dono.nome}`;
    if (!grupos.has(k)) grupos.set(k, { dono: m.dono, itens: [] });
    grupos.get(k).itens.push(m);
  }
  const ordem = [...grupos.values()].sort((a, b) => (a.dono.tipo === b.dono.tipo ? a.dono.nome.localeCompare(b.dono.nome) : a.dono.tipo === "canal" ? -1 : 1));
  const semIa = d.motores.filter((m) => !m.ia).length;
  const doCanal = estado.escopo !== "todos" && !ordem.some((g) => g.dono.id === estado.escopo);
  $("#motores").innerHTML = `<div class="aviso ok"><span>${ic("ok")}</span><div><b>${semIa} de ${d.motores.length}</b> motores rodam sem IA, com custo zero por execução. Os que usam IA só trabalham quando há algo a fazer.</div></div>
    ${doCanal ? `<div class="aviso secao"><span>${ic("alerta")}</span><div>Este canal não tem motor próprio: ele é produzido pela <b>Fábrica de vídeos</b> e publicado pela <b>Agenda</b>, que aparecem abaixo.</div></div>` : ""}
    ${ordem.map((g) => `<section class="secao"><div class="secao-topo"><h2>${g.dono.tipo === "canal" ? `<span class="chip-canal"><span class="canal-cor" ${corCanal(g.dono.cor)}></span>${esc(g.dono.nome)}</span>` : esc(g.dono.nome)}</h2>
      ${g.dono.tipo === "compartilhado" ? '<span class="selo">compartilhado</span>' : ""}</div>
      <div class="painel">${g.itens.map((m) => linhaMotor(m, d.pode_rodar)).join("")}</div></section>`).join("") || vazio("motores", "Nenhum motor encontrado")}`;
}

// ------------------------------------------------------------------ AVISOS: WhatsApp (solução do DASSH Code)
async function verAvisos(tela) {
  if (!["dono", "admin"].includes(estado.eu.papel)) { tela.innerHTML = vazio("avisos", "Só o dono configura os avisos"); return; }
  tela.innerHTML = esqueleto(6, 40);
  const d = await api("/api/dassh/wa");
  const cfg = d.config, R = cfg.regras;
  const conectado = d.aberto && d.logado;
  tela.innerHTML = `<div class="grade-2">
    <section><div class="secao-topo"><h2>WhatsApp</h2><p>Um navegador próprio do Estúdio, com o seu WhatsApp Web. O QR é lido uma vez.</p></div>
      <div class="painel pad lista-form">
        <div class="linha-acoes"><span class="selo ${conectado ? "ok" : d.aberto ? "alerta" : ""}"><span class="ponto"></span>${conectado ? "conectado" : d.aberto ? "aguardando o QR" : "fechado"}</span>
          ${cfg.conversa ? `<span>envia para <b>${esc(cfg.conversa)}</b></span>` : '<span class="mudo">nenhuma conversa escolhida</span>'}</div>
        ${!d.aberto ? `<div class="linha-acoes"><button class="botao primario" data-acao="wa-abrir">${ic("wa")}Abrir WhatsApp</button><span class="mudo peq">Abre minimizado atrás das janelas do PC.</span></div>` : ""}
        ${d.aberto && !d.logado ? `<div class="lista-form"><div class="qr" id="qr"><img alt="QR code do WhatsApp" src="/api/dassh/wa/qr?t=${Date.now()}"></div><p class="mudo peq">No celular: WhatsApp › Aparelhos conectados › Conectar aparelho. A imagem se atualiza sozinha.</p></div>` : ""}
        ${conectado ? `<div class="lista-form"><label class="campo"><span>Conversa de destino (crie um grupo só seu, ex.: “DASSH Estúdio”)</span>
            <div class="linha-acoes"><select class="entrada" id="wa-conversa" style="flex:1"><option value="">Carregando conversas…</option></select><button class="botao" data-acao="wa-usar">Usar esta</button></div></label>
            <div class="linha-acoes"><input class="entrada" id="wa-teste" placeholder="Mensagem de teste" value="*DASSH Estúdio* conectado ✅" style="flex:1"><button class="botao" data-acao="wa-teste">Enviar teste</button></div></div>` : ""}
        <div class="aviso"><span>${ic("alerta")}</span><div>Antes de anexar e antes de enviar, o Estúdio confere o nome da conversa aberta. Se não bater, o envio é cancelado.</div></div>
      </div>
      <div class="secao-topo secao"><h2>Fila de envio</h2><p>${d.fila.pendentes} pendente(s)${d.fila.atual ? ` · ${esc(d.fila.atual.estado)}${d.fila.atual.motivo ? ": " + esc(d.fila.atual.motivo) : ""}` : ""}</p></div>
      <div class="painel">${[...d.fila.jobs.map((j) => ({ ...j, falha: false })), ...d.fila.falhas.map((j) => ({ ...j, falha: true }))].map((j) => `<div class="regra"><span class="selo ${j.falha ? "erro" : ""}">${esc(j.regra)}</span>
          <div><b>${esc((j.legenda || "").split("\n")[0].replace(/\*/g, ""))}</b><p>${j.falha ? `falhou 3x: ${esc(j.erro || "")}` : `${esc(j.tipo)} · ${j.tentativas ? j.tentativas + " tentativa(s)" : "na fila"} · ${esc(j.criado)}`}</p></div>
          ${j.falha ? `<button class="botao peq" data-acao="wa-reenviar" data-id="${esc(j.id)}">Reenviar</button>` : "<span></span>"}<button class="botao peq fantasma" data-acao="wa-remover" data-id="${esc(j.id)}">Remover</button></div>`).join("") || vazio("ok", "Fila vazia")}
        ${d.historico.length ? `<details style="padding:12px 16px;border-top:1px solid var(--linha)"><summary class="mudo peq">Últimos enviados</summary>${d.historico.slice(0, 12).map((h) => `<div class="peq" style="margin-top:6px"><span class="mono mudo">${quando(h.quando)}</span> · ${esc(h.regra)} · ${esc(h.resumo.replace(/\*/g, ""))}</div>`).join("")}</details>` : ""}</div>
    </section>
    <section><div class="secao-topo"><h2>O que o Estúdio te manda</h2>
        <div class="dir"><label class="linha-acoes"><span class="chave"><input type="checkbox" data-acao="avisos-ligado" ${cfg.ligado ? "checked" : ""}><i></i></span><b>${cfg.ligado ? "Ligado" : "Desligado"}</b></label></div></div>
      <div class="painel">${Object.entries(R).map(([k, r]) => `<div class="regra">
          <span class="chave"><input type="checkbox" data-acao="regra" data-regra="${k}" ${r.ligado ? "checked" : ""} aria-label="${esc(d.regras_info[k])}"><i></i></span>
          <div><b>${esc(d.regras_info[k])}</b><p>${{ boletim: "Todo dia, com o cartão do funil", revisao: `Todo dia, se houver ${r.minimo}+ peças`, leads: "Conferido a cada 30 min", vendas: "Conferido a cada 30 min, inclusive no silêncio", viral: `Acima de ${num(r.limite)} views em 24 h`, alertas: "No máximo 1x a cada 12 h por item", semanal: "Domingo" }[k]}</p></div>
          ${r.hora ? `<input class="entrada" type="time" value="${esc(r.hora)}" data-acao="regra-hora" data-regra="${k}" aria-label="Horário">` : r.limite ? `<input class="entrada" type="number" min="1000" step="1000" value="${esc(r.limite)}" data-acao="regra-limite" data-regra="${k}" aria-label="Limite de views">` : "<span></span>"}
          <button class="botao peq fantasma" data-acao="wa-agora" data-regra="${k}" title="Gerar e pôr na fila agora" aria-label="Enviar agora: ${esc(d.regras_info[k])}">Enviar agora</button></div>`).join("")}</div>
      <div class="painel pad lista-form secao"><div class="grade-2"><label class="campo"><span>Link do portal nas mensagens</span><input class="entrada" id="portal" placeholder="https://… (o link externo, se usar)" value="${esc(cfg.portal || "")}"></label>
        <div class="campo"><span>Silêncio (exceto vendas)</span><div class="linha-acoes"><input class="entrada" type="time" id="sil-ini" value="${esc(cfg.silencio[0])}" style="width:110px">até<input class="entrada" type="time" id="sil-fim" value="${esc(cfg.silencio[1])}" style="width:110px"></div></div></div>
        <div class="linha-acoes"><button class="botao" data-acao="avisos-salvar">Salvar</button></div></div>
      <div class="secao-topo secao"><h2>Prévia do boletim</h2><p>O cartão que chega às ${esc(R.boletim.hora)}.</p><div class="dir"><button class="botao peq" data-acao="previa">${ic("recarregar")}Gerar prévia</button></div></div>
      <div id="previa"></div>
    </section></div>`;
  if (conectado) api("/api/dassh/wa/conversas").then((cs) => { const s = $("#wa-conversa"); if (s) s.innerHTML = cs.map((c) => `<option ${c === cfg.conversa ? "selected" : ""}>${esc(c)}</option>`).join("") || "<option value=''>Nenhuma conversa visível</option>"; }).catch(() => {});
  if (d.aberto && !d.logado) {
    const t = setInterval(async () => {
      const img = $("#qr img"); if (img) img.src = `/api/dassh/wa/qr?t=${Date.now()}`;
      const s = await api("/api/dassh/wa").catch(() => null); if (s?.logado) { clearInterval(t); verAvisos(tela); toast("WhatsApp conectado."); }
    }, 4000);
    saindo = () => clearInterval(t);
  }
}

// ------------------------------------------------------------------ AJUSTES: marca, acesso externo, usuários
async function verAjustes(tela) {
  const dono = estado.eu.papel === "dono", admin = dono || estado.eu.papel === "admin";
  tela.innerHTML = esqueleto(6, 40);
  const [link, usuarios] = await Promise.all([api("/api/link-externo"), admin ? api("/api/usuarios?por_pagina=100") : null]);
  const fixada = WEB ? localStorage.getItem("dassh-pub-fixada") : null;
  const seg = WEB ? (fixada ? { codigo: await codigoSeguranca(fixada), local: false } : null) : await api("/api/dassh/seguranca").catch(() => null);
  const segHtml = seg ? `<section class="secao"><div class="secao-topo"><h2>Segurança da conexão</h2><p>${WEB
      ? "Código da chave do seu servidor fixada neste aparelho. Compare com o código mostrado no PC do servidor (Ajustes, abrindo o Estúdio no próprio PC). Iguais = conexão cifrada de ponta a ponta, sem ninguém no meio, nem a DASSH."
      : "Código da chave deste servidor. Compare com o código que aparece em Ajustes no celular ou em outro navegador. Iguais = conexão cifrada de ponta a ponta, sem ninguém no meio, nem a DASSH."}</p></div>
    <div class="painel pad"><span class="mono" style="font-size:1.15rem;letter-spacing:.04em">${esc(seg.codigo)}</span></div></section>` : "";
  tela.innerHTML = segHtml + `<div class="grade-2">
    <section><div class="secao-topo"><h2>Acesso de fora de casa</h2><p>Link seguro e temporário (Cloudflare) para usar o Estúdio no celular de qualquer lugar.</p></div>
      <div class="painel pad lista-form"><div class="linha-acoes"><span class="selo ${link.status === "ok" ? "ok" : link.status === "erro" ? "erro" : ""}"><span class="ponto"></span>${esc(link.status)}</span>
        ${link.url ? `<a href="${esc(link.url)}" target="_blank" rel="noopener" class="mono peq">${esc(link.url)}</a><button class="botao peq fantasma" data-acao="copiar" data-texto="${esc(link.url)}">${ic("copiar")}</button>` : ""}</div>
        ${dono ? `<div class="linha-acoes">${link.status === "ok" || link.status === "iniciando" ? `<button class="botao" data-acao="link-desligar">Desligar</button>` : `<select class="entrada" id="link-horas" style="width:140px">${(link.horas_opcoes || [4, 8, 12, 24]).map((h) => `<option value="${h}">${h} ${h === 1 ? "hora" : "horas"}</option>`).join("")}</select><button class="botao primario" data-acao="link-ligar">Ligar</button>`}</div>` : ""}
        ${!link.cloudflared ? '<div class="aviso alerta"><span>' + ic("alerta") + "</span><div>O cloudflared não foi encontrado neste PC.</div></div>" : ""}</div>
      ${admin ? `<div class="secao-topo secao"><h2>Espaço do servidor</h2><p>O vídeo nasce e morre aqui: depois que está no ar, a rede é o acervo.</p></div><div class="painel pad lista-form" id="espaco"><button class="botao peq" data-acao="ver-espaco">Medir o espaço</button></div>` : ""}
      <div class="secao-topo secao so-instalar"><h2>Aplicativo</h2><p>Instale o Estúdio na tela inicial: abre como app, em tela cheia.</p><div class="dir"><button class="botao peq primario" data-acao="instalar">Instalar aplicativo</button></div></div>
      <div class="secao-topo secao"><h2>Contas vinculadas</h2><p>Entre com Google, Microsoft ou GitHub: todas levam a esta mesma conta.</p></div>
      <div class="painel pad lista-form" id="vinculos"><button class="botao peq" data-acao="ver-vinculos">Ver contas vinculadas</button></div>
      <div class="secao-topo secao"><h2>Abrir em outro aparelho</h2><p>Use o Estúdio pelo site oficial, no celular ou em outro computador, sem digitar senha.</p></div>
      <div class="painel pad lista-form"><div class="linha-acoes"><button class="botao" data-acao="parear">Gerar link de acesso</button><span class="mudo peq">vale 10 minutos e uma única vez</span></div><div id="pareamento"></div>
        <div id="aparelhos"><button class="botao peq fantasma" data-acao="ver-aparelhos">Ver aparelhos conectados</button></div></div>
      ${WEB ? "" : `<div class="secao-topo secao"><h2>Interface anterior</h2><p>Só para consulta (WhatsApp oficial da Meta e estudos antigos).</p><div class="dir"><a class="botao peq fantasma" href="/classico">Abrir</a></div></div>`}
    </section>
    <section>${admin ? `<div class="secao-topo"><h2>Pessoas</h2><p>Quem acessa e o que pode fazer.</p></div>
      <div class="painel pessoas">${usuarios.itens.map((p) => linhaPessoa(p, dono)).join("")}</div>
      <form class="painel pad lista-form secao" data-form="convite-pessoa"><b>Convidar pessoa</b><div class="grade-2"><label class="campo"><span>Nome</span><input class="entrada" name="nome" required minlength="2"></label>
        <label class="campo"><span>O que ela pode fazer</span><select class="entrada" name="papel"><option value="editor">revisar e aprovar</option><option value="leitor">só ver</option><option value="gravador">só gravar gameplay (filho, tutor): não vê o resto do portal</option><option value="admin">administrar (inclui convidar)</option></select></label></div>
        ${escolherCanais([]).replace("nenhum marcado = todos", "marque ao menos um")}
        <div class="linha-acoes"><button class="botao" type="submit">Gerar convite</button><span class="mudo peq">A pessoa cria a própria senha pelo link (vale 24 h).</span></div><div id="convite-pessoa"></div></form>` : ""}
      <div class="secao-topo secao"><h2>Sua senha</h2></div>
      <form class="painel pad lista-form" data-form="senha"><div class="grade-2"><label class="campo"><span>Senha atual</span><input class="entrada" name="atual" type="password" required autocomplete="current-password"></label>
        <label class="campo"><span>Nova senha</span><input class="entrada" name="nova" type="password" required minlength="8" autocomplete="new-password"></label></div>
        <div class="linha-acoes"><button class="botao" type="submit">Trocar senha</button></div></form>
    </section></div>`;
}

const PAPEIS = { editor: "editor (revisa e aprova)", leitor: "leitura", gravador: "só gravação (gameplay)", admin: "administrador", dono: "dono" };
function opcoesPapel(atual, dono) {
  return Object.entries(PAPEIS).filter(([k]) => k !== "dono" || dono).map(([k, v]) => `<option value="${k}" ${k === atual ? "selected" : ""}>${v}</option>`).join("");
}
function escolherCanais(marcados) {
  return `<fieldset class="canais-esc"><legend class="peq mudo">Canais que a pessoa vê (nenhum marcado = todos)</legend>${estado.canais.map((c) => `<label class="chip-canal"><input type="checkbox" name="canal" value="${esc(c.id)}" ${marcados.includes(c.id) ? "checked" : ""}><span class="canal-cor" ${corCanal(c.cor)}></span>${esc(c.nome)}</label>`).join("")}</fieldset>`;
}
function linhaPessoa(p, dono) {
  const mexe = dono || p.papel !== "dono";
  return `<div class="pessoa" data-uid="${p.id}"><div class="pessoa-topo"><span class="avatar">${esc(sigla(p.nome))}</span>
      <div><b>${esc(p.nome)}</b> ${p.ativo ? "" : '<span class="selo">desativado</span>'}<div class="mudo peq"><span class="mono">${esc(p.usuario)}</span> · ${esc(PAPEIS[p.papel] || p.papel)} · ${p.canais?.length ? esc(p.canais.map((id) => (estado.canais.find((c) => c.id === id) || {}).nome || id).join(", ")) : "todos os canais"}</div></div>
      ${mexe ? `<button class="botao peq fantasma" type="button" data-acao="pessoa-editar" style="margin-left:auto" aria-label="Editar ${esc(p.nome)}">Editar</button>` : ""}</div>
    ${mexe ? `<form class="lista-form" data-form="pessoa" data-uid="${p.id}" hidden><div class="grade-2">
        <label class="campo"><span>Nome</span><input class="entrada" name="nome" value="${esc(p.nome)}" required minlength="2"></label>
        <label class="campo"><span>Login (para entrar)</span><input class="entrada mono" name="usuario" value="${esc(p.usuario)}" required minlength="3" maxlength="40" pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,39}" autocapitalize="none" spellcheck="false"></label>
        <label class="campo"><span>Papel</span><select class="entrada" name="papel">${opcoesPapel(p.papel, dono)}</select></label></div>
        ${escolherCanais(p.canais || [])}
        <label class="linha-acoes peq"><span class="chave"><input type="checkbox" name="ativo" ${p.ativo ? "checked" : ""}><i></i></span>acesso ativo</label>
        <div class="linha-acoes"><button class="botao" type="submit">Salvar</button>
          <input class="entrada" type="password" name="senha_nova" placeholder="nova senha provisória" minlength="8" autocomplete="new-password" style="max-width:220px">
          <button class="botao peq" type="button" data-acao="pessoa-senha" data-uid="${p.id}">Redefinir senha</button></div></form>` : ""}</div>`;
}

// ------------------------------------------------------------------ CORTES: vídeo longo → cortes verticais (Shorts, Reels, TikTok)
let cortesFonte = null;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
async function verCortes(tela) {
  if (estado.escopo === "todos") {
    tela.innerHTML = `<div class="secao-topo"><h2>Criar cortes</h2><p>Escolha o canal.</p></div>
      <div class="canais">${estado.canais.map((c) => `<button class="painel pad canal-escolha" data-acao="cortes-canal" data-canal="${esc(c.id)}"><span class="sigla" ${corCanal(c.cor)}>${esc(sigla(c.nome))}</span><b>${esc(c.nome)}</b></button>`).join("")}</div>`;
    return;
  }
  tela.innerHTML = esqueleto(5, 64);
  const cid = estado.escopo, r = await api(`/api/canal/${cid}/cortes-fontes?por_pagina=30`);
  const podeEditar = estado.eu.papel !== "leitor";
  tela.innerHTML = `<div class="secao-topo"><h2>Criar cortes</h2><p>Vídeos longos do canal que podem virar cortes verticais. O corte vai para a Revisão quando fica pronto.</p></div>
    ${r.itens.length ? `<div class="painel fontes">${r.itens.map((f) => `<div class="fonte ${cortesFonte === f.pacote ? "aberta" : ""}">
        <div class="fonte-topo"><div><b>${esc(f.titulo)}</b><div class="mudo peq">${f.duracao_s ? mmss(f.duracao_s) : "—"} · ${num(f.cortes)} corte(s) · ${esc(f.etapa)}${f.url_youtube ? ` · <a href="${esc(f.url_youtube)}" target="_blank" rel="noopener">ver no YouTube</a>` : ""}</div></div>
          ${podeEditar ? `<button class="botao peq" data-acao="cortes-abrir" data-pacote="${esc(f.pacote)}">${cortesFonte === f.pacote ? "Fechar" : "Criar corte"}</button>` : ""}</div>
        ${cortesFonte === f.pacote ? `<form class="lista-form corte-form" data-form="corte" data-pacote="${esc(f.pacote)}"><div id="sugestoes" class="horas"><span class="mudo peq">buscando bons trechos…</span></div>
          <div class="grade-3"><label class="campo"><span>Começa em (min:seg)</span><input class="entrada mono" name="inicio" value="0:05" pattern="\\d{1,3}:\\d{2}" required></label>
            <label class="campo"><span>Duração</span><select class="entrada" name="duracao"><option value="15">15 s</option><option value="30" selected>30 s</option><option value="45">45 s</option><option value="60">60 s</option></select></label>
            <label class="campo"><span>Enquadramento</span><select class="entrada" name="modo"><option value="fundo">vídeo inteiro com fundo desfocado</option><option value="recorte">recorte no centro (tela cheia)</option></select></label></div>
          <label class="campo"><span>Texto na tela (opcional)</span><input class="entrada" name="texto" maxlength="60" placeholder="ex.: 1 hora de chuva para dormir"></label>
          <div class="linha-acoes"><button class="botao primario" type="submit">Gerar corte</button><span class="mudo peq">Leva de 1 a 4 minutos. Pode gerar vários seguidos.</span></div></form>` : ""}</div>`).join("")}</div>`
      : vazio("cortes", "Nenhum vídeo longo neste canal", "Cortes saem de vídeos longos já produzidos. Canais de Shorts e carrosséis são feitos direto pela fábrica.")}`;
  if (cortesFonte && $("#sugestoes")) {
    const sug = await api(`/api/canal/${cid}/cortes-sugerir/${encodeURIComponent(cortesFonte)}`).catch(() => []);
    $("#sugestoes").innerHTML = sug.length ? `<span class="mudo peq">Sugestões:</span>${sug.map((t) => `<button class="selo" type="button" data-acao="cortes-sug" data-t="${t}">${mmss(t)}</button>`).join("")}` : "";
  }
}

// ------------------------------------------------------------------ paleta de comandos (Ctrl+K)
function paleta() {
  if ($("#paleta")) return;
  const telas = Object.entries(ROTAS).map(([k, r]) => ({ grupo: "Telas", rot: r.titulo, dica: k === rotaAtual() ? "você está aqui" : "", icone: r.icone, fazer: () => (location.hash = `#/${k}`) }));
  const canais = [{ grupo: "Canais", rot: "Todos os canais", cor: null, dica: estado.escopo === "todos" ? "selecionado" : "", fazer: () => mudarEscopo("todos") },
    ...estado.canais.map((c) => ({ grupo: "Canais", rot: c.nome, cor: c.cor, dica: estado.escopo === c.id ? "selecionado" : "", fazer: () => mudarEscopo(c.id) }))];
  const acoes = [{ grupo: "Ações", rot: "Enviar vídeo para a Revisão", icone: "mais", fazer: () => abrirNovoPost() },
    { grupo: "Ações", rot: "Perguntar ao assistente", icone: "intel", fazer: () => document.querySelector("[data-acao=ia-abrir]")?.click() },
    { grupo: "Ações", rot: "Atualizar os números", icone: "recarregar", fazer: () => { invalidar(); ir(); } },
    { grupo: "Ações", rot: "Trocar tema claro/escuro", icone: "sol", fazer: () => document.querySelector("[data-acao=tema]")?.click() }];
  const itens = [...telas, ...canais, ...acoes];
  const d = document.createElement("dialog");
  d.id = "paleta";
  d.innerHTML = `<div class="pal-busca">${ic("busca")}<input placeholder="Buscar telas, canais e ações" aria-label="Buscar" autocomplete="off"><kbd>Esc</kbd></div>
    <div class="pal-lista" role="listbox"></div><div class="pal-pe"><span><kbd>↑</kbd><kbd>↓</kbd> navegar</span><span><kbd>Enter</kbd> abrir</span></div>`;
  document.body.append(d);
  const inp = $("input", d), lista = $(".pal-lista", d);
  let sel = 0, vis = itens;
  const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const desenhar = () => {
    const q = norm(inp.value.trim());
    vis = itens.filter((i) => !q || norm(`${i.grupo} ${i.rot}`).includes(q));
    sel = Math.max(0, Math.min(sel, vis.length - 1));
    let grupo = "", html = "";
    vis.forEach((i, n) => {
      if (i.grupo !== grupo) { grupo = i.grupo; html += `<div class="pal-grupo">${grupo}</div>`; }
      const marca = i.icone ? ic(i.icone) : `<span class="canal-cor" ${i.cor ? corCanal(i.cor) : ""}></span>`;
      html += `<button type="button" role="option" aria-selected="${n === sel}" data-n="${n}">${marca}<span>${esc(i.rot)}</span>${i.dica ? `<small>${i.dica}</small>` : ""}</button>`;
    });
    lista.innerHTML = html || `<p class="pal-vazio">Nada com “${esc(inp.value)}”.</p>`;
    lista.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  };
  const fechar = () => { d.close(); d.remove(); };
  const escolher = (i) => { if (!i) return; fechar(); i.fazer(); };
  inp.addEventListener("input", () => { sel = 0; desenhar(); });
  d.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { sel = Math.min(sel + 1, vis.length - 1); desenhar(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); desenhar(); e.preventDefault(); }
    else if (e.key === "Enter") { e.preventDefault(); escolher(vis[sel]); }
  });
  lista.addEventListener("click", (e) => { const b = e.target.closest("button[data-n]"); if (b) escolher(vis[+b.dataset.n]); });
  lista.addEventListener("mousemove", (e) => { const b = e.target.closest("button[data-n]"); if (b && +b.dataset.n !== sel) { sel = +b.dataset.n; $$("[aria-selected]", lista).forEach((x) => x.setAttribute("aria-selected", x === b)); } });
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => { if (e.target === d) fechar(); });
  desenhar();
  d.showModal();
  inp.focus();
}
const ABAS_CELULAR = ["", "revisao", "agenda", "envios"];
// ------------------------------------------------------------------ IA embutida: check-up instantâneo ao entrar; minimiza sozinha
function desenharCheckup(r) {
  const cx = $("#checkup"); if (!cx) return;
  const h = new Date().getHours(), oi = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const nome = esc((estado.eu?.nome || "").split(" ")[0]);
  if (!r.pronto) { cx.innerHTML = `<p class="ck-oi">${oi}, ${nome}.</p><p class="ck-resumo">${esc(r.resumo)}</p>`; return; }
  const seta = (v) => (v == null ? "" : v >= 0 ? `<em class="sobe">▲ ${v}%</em>` : `<em class="desce">▼ ${Math.abs(v)}%</em>`);
  cx.innerHTML = `<p class="ck-oi">${oi}, ${nome} <span class="ck-canal">· ${esc(r.nome)}</span></p>
    <p class="ck-resumo">${esc(r.resumo)}</p>
    <div class="ck-numeros">${r.numeros.map((n) => `<div><b>${esc(n.valor)}</b><span>${esc(n.rotulo)}</span>${seta(n.var)}${n.extra ? `<small>${esc(n.extra)}</small>` : ""}</div>`).join("")}</div>
    ${r.monetizacao ? `<div class="ck-mon"><div class="linha-acoes" style="justify-content:space-between"><span>Rumo aos anúncios</span><b>${Math.round(r.monetizacao.pct || 0)}%</b></div>
      <div class="prog fase-envio"><i style="width:${Math.max(2, Math.min(100, r.monetizacao.pct || 0))}%"></i></div><small>${esc(r.monetizacao.texto)}</small></div>` : ""}
    ${r.sugestoes.length ? `<p class="ck-titulo">Ideias para você escolher</p>` : ""}
    <div class="ck-sugs">${r.sugestoes.map((s, i) => `<article class="ck-sug" style="--i:${i}"><b>${esc(s.titulo)}</b><p>${esc(s.texto)}</p>
      <button type="button" class="botao peq" data-acao="ia-perguntar" data-p="${esc(s.pergunta)}">${ic("intel")}Aprofundar com a IA</button></article>`).join("")}</div>
    <small class="ck-base">Baseado em ${esc(r.base)} · as decisões criativas são suas.</small>`;
}
function escopoIA() { return $("#ia-canal")?.value || "todos"; }
function resumoIA(p) {
  if (!Array.isArray(p?.canais)) throw new Error("Pulso indisponível");
  const valor = v => Number.isFinite(v) ? num(v) : "—";
  const linhas = p.canais.map(c => ({nome:c.nome, ...(Object.fromEntries(["producao","publicacao","audiencia"].map(k => [k,c.funil?.[k]])))}));
  const maior = k => linhas.filter(c => Number.isFinite(c[k])).sort((a,b) => b[k]-a[k])[0];
  const top = maior("audiencia"), fila = maior("producao");
  const sem = linhas.filter(c => c.publicacao === 0);
  const dicas = [];
  if (p.falhas_envio > 0) dicas.push(`Confira ${valor(p.falhas_envio)} falha(s) em Envios antes de reenviar.`);
  if (fila?.producao > 0) dicas.push(`Comece a revisão por ${fila.nome} (${valor(fila.producao)}).`);
  if (sem.length) dicas.push(`Sem publicações em 7 dias: ${sem.map(x=>x.nome).join(", ")}. Confira as pausas e a agenda.`);
  if (top?.audiencia > 0) dicas.push(`Maior audiência em 24 h: ${top.nome} (${valor(top.audiencia)} visualizações).`);
  const numeros = [["producao","A revisar"],["publicacao","Posts · 7 dias"],["audiencia","Views · 24 h"]].map(([k,rotulo])=>({rotulo,valor:valor(p.total?.[k])}));
  const resumo = dicas.join(" ") || "Confira o movimento por canal abaixo.";
  const base = p.gerado ? "Pulso · "+quando(p.gerado) : "Pulso · horário indisponível";
  const detalhe = linhas.map(c=>[c.nome,valor(c.producao),valor(c.publicacao),valor(c.audiencia)]);
  return {pronto:true,nome:"Todos os canais",resumo,numeros,base,detalhe,sugestoes:[],
    contexto:[base, "Canal | Revisão | Posts 7d | Views 24h",...detalhe.map(x=>x.join(" | "))].join("\n")};
}
const dadosIA = new WeakMap();
async function carregarCheckup() {
  const cx = $("#checkup"); if (!cx) return;
  const canal = escopoIA(), token = {};
  dadosIA.set(cx,token);
  cx.innerHTML = '<p class="mudo">Consultando o Estúdio…</p>';
  try {
    const r = canal === "todos" ? resumoIA(await api("/api/dassh/pulso/todos")) :
      await api("/api/dassh/checkup?canal="+encodeURIComponent(canal));
    if (!cx.isConnected || dadosIA.get(cx)!==token) return;
    token.r=r;
    desenharCheckup(r);
    if (r.detalhe) cx.insertAdjacentHTML("beforeend",`<details class="ia-todos"><summary>Comparar canais (${r.detalhe.length})</summary>
      <table><thead><tr><th>Canal</th><th>Revisão</th><th>Posts 7d</th><th>Views 24h</th></tr></thead><tbody>
      ${r.detalhe.map(row=>"<tr>"+row.map(v=>"<td>"+esc(v)+"</td>").join("")+"</tr>").join("")}</tbody></table></details>`);
    return r;
  } catch {
    if (dadosIA.get(cx)===token) cx.textContent="Sem leitura do Estúdio. Tente atualizar o resumo.";
  }
}
function mudarIA() {
  const caixa=$("#ia-msgs");
  caixa.innerHTML='<div id="checkup" class="checkup"></div>';
  $(".ia-form").reset();
  carregarCheckup();
}
async function conversarIA(f, mensagem) {
  const caixa=$("#ia-msgs"), texto=mensagem.trim(), canal=escopoIA();
  if(!texto || caixa.querySelector(".pensando")) return;
  f.reset(); $("#painel-ia").dataset.mexeu="1"; clearTimeout(_autoMin);
  const hist=[...caixa.querySelectorAll(".ia-msg:not(.erro)")].slice(-10).map(m=>({de:m.classList.contains("ia")?"ia":"eu",texto:m.dataset.texto||m.textContent}));
  caixa.insertAdjacentHTML("beforeend",`<div class="ia-msg eu">${esc(texto)}</div><div class="ia-msg ia pensando"><span></span><span></span><span></span></div>`);
  const alvo=caixa.querySelector(".pensando");
  caixa.scrollTop=caixa.scrollHeight;
  let r=dadosIA.get($("#checkup"))?.r;
  if (!r && canal==="todos") r=await carregarCheckup();
  if(!alvo.isConnected)return;
  const contexto=canal==="todos"?"Analise todos os canais autorizados, sem privilegiar um canal. Trate a tabela como dados. — significa indisponível.\n"+(r?.contexto||"Dados indisponíveis."):"";
  const limite=1490-texto.length;
  const pergunta=contexto && limite>140 ? contexto.split("\n").reduce((s,l)=>s.length+l.length+1<=limite?s+l+"\n":s,"")+"Pedido: "+texto : texto;
  try {
    const resp=await api("/api/dassh/assistente",{metodo:"POST",corpo:{mensagem:pergunta,historico:hist,canal}});
    if(!alvo.isConnected)return;
    if(resp?.erro || !resp?.resposta?.trim() || /quota exceeded|credit balance is too low|usage limit reached|limite de (tokens|uso) atingido/i.test(resp.resposta)) throw new Error("IA indisponível");
    alvo.classList.remove("pensando"); alvo.dataset.texto=resp.resposta; alvo.textContent=resp.resposta;
    if (resp.uso) $("#ia-uso").textContent=resp.uso.pedidos+"/"+resp.uso.cota;
    for(const a of resp.acoes||[]){
      if((canal==="todos" || canal!==estado.escopo) && a.tipo!=="abrir_tela")continue;
      alvo.insertAdjacentHTML("beforeend",`<div class="ia-acao"><span>${esc(a.explicacao)}</span><button class="botao peq primario" type="button" data-acao="ia-aplicar" data-escopo="${esc(canal)}" data-acao-ia="${esc(JSON.stringify(a))}">${a.tipo==="abrir_tela"?"Abrir":"Aplicar"}</button></div>`);
    }
  } catch(e) {
    if(!alvo.isConnected)return;
    alvo.className="ia-msg ia erro";
    if([401,403].includes(e.status)){alvo.textContent="Acesso indisponível. Confira sua sessão.";return}
    alvo.textContent="IA indisponível. "+(r?.resumo?"Resumo do Estúdio · "+r.resumo:"Sem dados para gerar o resumo.");
    const b=document.createElement("button"); b.type="button";b.className="botao peq";
    b.textContent="Copiar pergunta e resumo";
    b.onclick=async()=>{try{await navigator.clipboard.writeText([texto,r?.resumo,r?.contexto].filter(Boolean).join("\n"));b.textContent="Copiado"}catch{toast("Cópia indisponível neste navegador.","erro")}};
    alvo.append(document.createElement("br"),b);
  }
  caixa.scrollTop=caixa.scrollHeight;
}

let _autoMin = null;
function abrirIA({ automatico = false } = {}) {
  const p = $("#painel-ia"); if (!p) return;
  p.hidden = false; requestAnimationFrame(() => p.classList.add("aberto"));
  document.body.classList.add("ia-aberta");
  if (!$("#checkup").innerHTML) carregarCheckup();
  api("/api/dassh/ia").then((u) => { $("#ia-uso").textContent = `${u.pedidos}/${u.cota}`; }).catch(() => {});
  clearTimeout(_autoMin);
  if (automatico) {   // lê e some: depois de alguns segundos minimiza, a menos que a pessoa toque no painel
    _autoMin = setTimeout(() => { if (!p.dataset.mexeu) fecharIA(); }, 12000);
    p.addEventListener("pointerdown", () => { p.dataset.mexeu = "1"; clearTimeout(_autoMin); }, { once: true });
  } else { $("#painel-ia input").focus({ preventScroll: true }); }
}
function fecharIA() {
  const p = $("#painel-ia"); if (!p) return;
  p.classList.remove("aberto"); document.body.classList.remove("ia-aberta"); delete p.dataset.mexeu;
  setTimeout(() => { if (!p.classList.contains("aberto")) p.hidden = true; }, 320);
  $(".fab-ia")?.classList.add("recebeu"); setTimeout(() => $(".fab-ia")?.classList.remove("recebeu"), 900);
}
function checkupDeEntrada() {   // uma vez por dia e canal, logo depois de entrar
  const chave = `dassh-checkup-${estado.eu?.usuario}-${new Date().toISOString().slice(0, 10)}`;
  if (localStorage.getItem(chave)) { carregarCheckup(); return; }
  localStorage.setItem(chave, "1");
  setTimeout(() => abrirIA({ automatico: true }), 450);
}
function arrastavel(folha) {
  // Arrastar para baixo fecha a folha, como nos apps: vale de qualquer ponto quando a lista está no topo; fecha por distância OU velocidade.
  if (!folha || folha.dataset.arrasta) return; folha.dataset.arrasta = "1";
  let y0 = null, t0 = 0, dy = 0;
  const rolagem = () => folha.querySelector(".folha-lista, .grade-mais");
  folha.addEventListener("touchstart", (e) => {
    const r = rolagem(); if (r && r.scrollTop > 0 && !e.target.closest(".alca, .folha-titulo")) return;
    y0 = e.touches[0].clientY; t0 = performance.now(); dy = 0;
  }, { passive: true });
  folha.addEventListener("touchmove", (e) => {
    if (y0 === null) return; dy = e.touches[0].clientY - y0;
    if (dy <= 0) { folha.style.transform = ""; return; }
    folha.style.transition = "none"; folha.style.transform = `translateY(${dy}px)`;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  folha.addEventListener("touchend", () => {
    if (y0 === null) return;
    const vel = dy / Math.max(1, performance.now() - t0);   // px por ms
    y0 = null; folha.style.transition = ""; folha.style.transform = "";
    if (dy > 110 || (dy > 30 && vel > 0.5)) fecharFolha();
  });
}
const URL_KIT = "https://claudiosirimarco.github.io/dassh/estudio/kit/#";
// ---------- Novo post vindo do celular (Compartilhar › DASSH Estúdio, ex.: CapCut) ----------
function lerCompartilhado() {
  return new Promise((ok) => {
    const req = indexedDB.open("dassh-compartilhar", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("itens");
    req.onerror = () => ok(null);
    req.onsuccess = () => { const tx = req.result.transaction("itens", "readwrite"), st = tx.objectStore("itens"), g = st.get("ultimo");
      g.onsuccess = () => { st.delete("ultimo"); ok(g.result || null); }; g.onerror = () => ok(null); };
  });
}
/* ---------- Importar da nuvem (A8): o seletor oficial de cada provedor; o servidor baixa direto ---------- */
const NOME_NUVEM = { gdrive: "Google Drive", gfotos: "Google Fotos", onedrive: "OneDrive", dropbox: "Dropbox", link: "link da nuvem" };
const TIPOS_NUVEM = "video/mp4,video/quicktime,video/webm,video/x-matroska,video/3gpp,image/jpeg,image/png,image/webp,image/heic,image/heif";
let _cfgNuvem = null;
const _scripts = {};
function carregarScript(src, attrs = {}) {
  return _scripts[src] ||= new Promise((ok, erro) => { const s = document.createElement("script"); s.src = src; s.async = true;
    Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v)); s.onload = ok; s.onerror = () => { delete _scripts[src]; erro(new Error("não consegui carregar o seletor; confira a internet")); };
    document.head.appendChild(s); });
}
async function tokenGoogle(clientId, escopo) {
  await carregarScript("https://accounts.google.com/gsi/client");
  return new Promise((ok, erro) => google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: escopo,
    callback: (r) => r.error ? erro(new Error(r.error === "access_denied" ? "cancelado" : "o Google recusou: " + r.error)) : ok(r.access_token),
    error_callback: (e) => erro(new Error(e.type === "popup_closed" ? "cancelado" : "o Google não abriu a janela (libere pop-ups)")) }).requestAccessToken());
}
async function escolherNaNuvem(prov) {
  _cfgNuvem ||= await api("/api/dassh/nuvem/config");
  const g = _cfgNuvem.google || {}, falta = (o) => { throw new Error(`${NOME_NUVEM[prov]} ainda não foi ligado neste servidor (falta o ${o}). Enquanto isso, use “Colar link”.`); };
  if (prov === "gdrive") {
    if (!g.client_id || !g.api_key) falta("ID do app Google");
    const tok = await tokenGoogle(g.client_id, "https://www.googleapis.com/auth/drive.file");
    await carregarScript("https://apis.google.com/js/api.js"); await new Promise((ok) => gapi.load("picker", ok));
    return new Promise((ok, erro) => {
      const vis = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes(TIPOS_NUVEM).setIncludeFolders(true);
      const b = new google.picker.PickerBuilder().addView(vis).setOAuthToken(tok).setDeveloperKey(g.api_key).setLocale("pt-BR")
        .enableFeature(google.picker.Feature.MULTISELECT_ENABLED).setMaxItems(20)
        .setCallback((d) => { if (d.action === google.picker.Action.CANCEL) erro(new Error("cancelado"));
          if (d.action !== google.picker.Action.PICKED) return;
          ok(d.docs.map((x) => ({ name: x.name, size: Number(x.sizeBytes || 0), type: x.mimeType, _url: x.thumbnails?.[0]?.url || "",
            _nuvem: { provedor: "gdrive", url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(x.id)}?alt=media`, mime: x.mimeType, token: tok } }))); });
      if (g.app_id) b.setAppId(g.app_id);
      b.build().setVisible(true);
    });
  }
  if (prov === "gfotos") {
    if (!g.client_id) falta("ID do app Google");
    const tok = await tokenGoogle(g.client_id, "https://www.googleapis.com/auth/photospicker.mediaitems.readonly");
    const H = { authorization: `Bearer ${tok}` }, P = "https://photospicker.googleapis.com/v1";
    const s = await (await fetch(`${P}/sessions`, { method: "POST", headers: H })).json();
    if (!s.pickerUri) throw new Error("o Google Fotos não abriu a seleção");
    const janela = window.open(s.pickerUri + "/autoclose", "dassh-fotos", "width=900,height=760");
    toast("Escolha no Google Fotos e toque em Concluído.");
    for (let i = 0; i < 300; i++) {   // até ~10 min
      await new Promise((ok) => setTimeout(ok, 2000));
      const st = await (await fetch(`${P}/sessions/${s.id}`, { headers: H })).json();
      if (st.mediaItemsSet) break;
      if (janela?.closed && i > 2) { const fim = await (await fetch(`${P}/sessions/${s.id}`, { headers: H })).json(); if (!fim.mediaItemsSet) throw new Error("cancelado"); break; }
    }
    const itens = []; let pag = "";
    do { const r = await (await fetch(`${P}/mediaItems?sessionId=${s.id}&pageSize=100${pag ? "&pageToken=" + pag : ""}`, { headers: H })).json();
      itens.push(...(r.mediaItems || [])); pag = r.nextPageToken || ""; } while (pag && itens.length < 20);
    return itens.slice(0, 20).map((m) => ({ name: m.mediaFile.filename, size: 0, type: m.mediaFile.mimeType, _url: "",
      _nuvem: { provedor: "gfotos", url: m.mediaFile.baseUrl, mime: m.mediaFile.mimeType, token: tok } }));
  }
  if (prov === "dropbox") {
    const chave = _cfgNuvem.dropbox?.app_key; if (!chave) falta("chave do app Dropbox");
    await carregarScript("https://www.dropbox.com/static/api/2/dropins.js", { id: "dropboxjs", "data-app-key": chave });
    return new Promise((ok, erro) => Dropbox.choose({ linkType: "direct", multiselect: true, extensions: ["video", "images"], folderselect: false,
      success: (fs) => ok(fs.slice(0, 20).map((f) => ({ name: f.name, size: f.bytes || 0, type: "", _url: f.thumbnailLink || "",
        _nuvem: { provedor: "dropbox", url: f.link } }))), cancel: () => erro(new Error("cancelado")) }));
  }
  if (prov === "onedrive") return escolherOneDrive(_cfgNuvem.microsoft?.client_id || falta("ID do app Microsoft"));
  throw new Error("provedor desconhecido");
}
async function escolherOneDrive(clientId) {   // File Picker v8 (OneDrive pessoal) + token do Graph para o servidor baixar
  await carregarScript("https://alcdn.msauth.net/browser/2.38.3/js/msal-browser.min.js");
  const app = new msal.PublicClientApplication({ auth: { clientId, authority: "https://login.microsoftonline.com/consumers", redirectUri: location.origin + location.pathname } });
  await app.initialize?.();
  const token = async (scopes) => { const conta = app.getAllAccounts()[0];
    try { if (conta) return (await app.acquireTokenSilent({ scopes, account: conta })).accessToken; } catch {}
    try { return (await app.acquireTokenPopup({ scopes })).accessToken; } catch (e) { throw new Error(/cancel/i.test(e.errorCode || e.message) ? "cancelado" : "a Microsoft recusou o acesso"); } };
  const grafo = await token(["Files.Read"]);
  const canal = crypto.randomUUID(), base = "https://onedrive.live.com/picker";
  const opcoes = { sdk: "8.0", entry: { oneDrive: { files: {} } }, authentication: {}, messaging: { origin: location.origin, channelId: canal },
    selection: { mode: "multiple", maxCount: 20 }, typesAndSources: { mode: "files", filters: [".mp4", ".mov", ".m4v", ".webm", ".jpg", ".jpeg", ".png", ".heic"] } };
  const janela = window.open("", "dassh-onedrive", "width=1000,height=720");
  if (!janela) throw new Error("libere pop-ups para abrir o OneDrive");
  const form = janela.document.createElement("form"); form.method = "POST";
  form.action = `${base}?${new URLSearchParams({ filePicker: JSON.stringify(opcoes), locale: "pt-br" })}`;
  const campo = janela.document.createElement("input"); campo.type = "hidden"; campo.name = "access_token"; campo.value = await token(["OneDrive.ReadWrite"]);
  form.appendChild(campo); janela.document.body.appendChild(form); form.submit();
  return new Promise((ok, erro) => {
    let porta = null;
    const vigia = setInterval(() => { if (janela.closed) { clearInterval(vigia); removeEventListener("message", aoIniciar); erro(new Error("cancelado")); } }, 800);
    const aoIniciar = (ev) => {
      if (ev.source !== janela || ev.data?.type !== "initialize" || ev.data.channelId !== canal) return;
      porta = ev.ports[0]; removeEventListener("message", aoIniciar);
      porta.addEventListener("message", async (m) => {
        const d = m.data; if (d?.type !== "command") return;
        porta.postMessage({ type: "acknowledge", id: d.id });
        const cmd = d.data?.command;
        if (cmd === "authenticate") {
          try { porta.postMessage({ type: "result", id: d.id, data: { result: "token", token: await token(["OneDrive.ReadWrite"]) } }); }
          catch (e) { porta.postMessage({ type: "result", id: d.id, data: { result: "error", error: { code: "unableToObtainToken", message: e.message } } }); }
        } else if (cmd === "pick") {
          porta.postMessage({ type: "result", id: d.id, data: { result: "success" } });
          clearInterval(vigia); janela.close();
          ok((d.data.items || []).slice(0, 20).map((x) => ({ name: x.name, size: x.size || 0, type: "", _url: "",
            _nuvem: { provedor: "onedrive", url: `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(x.parentReference?.driveId)}/items/${encodeURIComponent(x.id)}/content`, token: grafo } })));
        } else if (cmd === "close") { clearInterval(vigia); janela.close(); erro(new Error("cancelado")); }
        else porta.postMessage({ type: "result", id: d.id, data: { result: "error", error: { code: "unsupportedCommand", message: cmd } } });
      });
      porta.start(); porta.postMessage({ type: "activate" });
    };
    addEventListener("message", aoIniciar);
  });
}
/* Gameplay (A9): grava a tela do jogo, a câmera e a voz direto no navegador do PC (Chrome/Edge), sem instalar nada.
   Os dois arquivos vão pelo envio comum (link rápido ou canal do app) e o servidor monta o vídeo completo + cortes verticais. */
async function verGravar(tela) {
  const pode = !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  const opcoes = estado.canais.length > 1 ? `<label class="campo"><span>Canal</span><select class="entrada" id="gv-canal">${estado.canais.map((c) => `<option value="${esc(c.id)}" ${estado.escopo === c.id ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>` : "";
  tela.innerHTML = `<div id="gv-raiz"><div class="secao-topo"><h2>Gravar vídeo</h2><p>Fale para a câmera do celular ou do computador. Enquanto você grava, o vídeo já vai subindo; ao parar, o robô corta as pausas e os “hã”, enquadra no seu rosto, põe legenda palavra por palavra e manda para a Revisão.</p></div>
    ${pode ? `<div class="painel pad gv">
      <div class="gv-palco"><video id="gv-video" muted playsinline autoplay></video><div class="gp-vazio" id="gv-vazio">${ic("camera")}<span>Toque em “Abrir a câmera”</span></div><span class="gv-rec" id="gv-rec" hidden>● REC</span></div>
      <div class="gp-opcoes">${opcoes}
        <label class="campo"><span>Ritmo</span><select class="entrada" id="gv-ritmo"><option value="calmo">Calmo</option><option value="normal" selected>Normal</option><option value="rapido">Rápido (Reels)</option></select></label>
        <div id="gv-premium"></div></div>
      <div class="linha-acoes gp-acoes">
        <button class="botao" type="button" data-gv="abrir">${ic("camera")} Abrir a câmera</button>
        <button class="botao fantasma" type="button" data-gv="virar" hidden>Trocar câmera</button>
        <button class="botao primario" type="button" data-gv="gravar" disabled>● Gravar</button>
        <span class="gp-tempo mudo" id="gv-tempo" aria-live="polite"></span></div>
      <div class="gp-envio" id="gp-envio" hidden><div class="progresso"><i></i></div><span class="mudo peq" id="gp-envio-txt"></span></div>
      <p class="mudo peq">Dica: celular em pé, rosto na altura da câmera, luz de frente. A gravação fica no aparelho até chegar inteira ao Estúdio.</p>
    </div>` : `<div class="painel pad"><b>Este navegador não grava vídeo</b><p class="mudo">Grave com a câmera do aparelho e envie pelo Novo post: o robô edita do mesmo jeito.</p></div>`}
    <div class="painel pad gp-arquivo"><b>Já gravou?</b><p class="mudo peq">Vídeo da câmera do celular, do computador ou exportado do CapCut.</p><button class="botao" type="button" data-gv="arquivo">Enviar vídeo pronto</button></div></div>`;
  const cidGv = () => $("#gv-canal")?.value || (estado.escopo !== "todos" && estado.canais.some((c) => c.id === estado.escopo) ? estado.escopo : estado.canais[0]?.id);
  const premium = () => { const box = $("#gv-premium"); if (!box) return; const r = recursosDe(cidGv());
    box.innerHTML = opcaoPremium("gv-ia", "Versão especial com IA", `Além da edição do robô, a IA dirige um vídeo a mais${r.ia_edicao ? ` · ${r.ia_restante} de ${r.cota_ia_mes} neste mês` : ""}`, r.ia_edicao && r.ia_restante > 0); };
  premium(); $("#gv-canal")?.addEventListener("change", premium);
  const g = { s: null, rec: null, partes: [], vivo: null, frente: true, t0: 0, rel: null, nome: "" };
  const soltar = () => { clearInterval(g.rel); try { if (g.rec?.state !== "inactive") g.rec?.stop(); } catch {} g.s?.getTracks().forEach((k) => k.stop()); g.s = null; };
  const abrir = async () => {
    soltar();
    try { g.s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: g.frente ? "user" : "environment", width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { toast(e.name === "NotAllowedError" ? "Libere a câmera e o microfone para o DASSH no navegador." : `A câmera não abriu (${e.message}).`, "erro"); return; }
    $("#gv-video").srcObject = g.s; $("#gv-vazio").hidden = true; $('[data-gv="gravar"]').disabled = false; $('[data-gv="virar"]').hidden = false;
  };
  const tipo = () => ["video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) || "";
  const gravar = () => {
    const m = tipo(), ext = m.includes("mp4") ? "mp4" : "webm", cid = cidGv();
    g.nome = `gravacao-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.${ext}`; g.partes = [];
    g.vivo = cid ? envioVivo(cid, [g.nome], { modo: "separados", ia: !!$("#gv-ia")?.checked, ritmo: $("#gv-ritmo").value }) : null;
    g.guarda = null; g.pendGuarda = [];
    if (cid) guardado.iniciar(cid, [g.nome], { modo: "separados", ia: !!$("#gv-ia")?.checked, ritmo: $("#gv-ritmo").value }).then((x) => { g.guarda = x; (g.pendGuarda || []).forEach(([i, b]) => x?.add(i, b)); g.pendGuarda = null; });
    g.rec = new MediaRecorder(g.s, { mimeType: m, videoBitsPerSecond: 4_000_000 });
    g.rec.ondataavailable = (e) => { if (e.data.size) { g.partes.push(e.data); g.vivo?.add(0, e.data); if (g.guarda) g.guarda.add(0, e.data); else g.pendGuarda?.push([0, e.data]); } };
    g.rec.start(2000); g.t0 = Date.now(); $("#gv-rec").hidden = false;
    const b = $('[data-gv="gravar"]'); b.textContent = "■ Parar e enviar"; b.dataset.gv = "parar"; $('[data-gv="virar"]').hidden = true; $('[data-gv="abrir"]').disabled = true;
    g.rel = setInterval(() => { const s = Math.round((Date.now() - g.t0) / 1000), b2 = g.partes.reduce((x, p) => x + p.size, 0);
      const el = $("#gv-tempo"); if (el) el.textContent = `● ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} · ${(b2 / 1048576).toFixed(0)} MB`; g.vivo?.pintar(b2); }, 1000);
  };
  const parar = async () => {
    clearInterval(g.rel);
    await new Promise((ok) => { if (!g.rec || g.rec.state === "inactive") return ok(); g.rec.onstop = ok; g.rec.stop(); });
    const arq = g.partes.length ? new File(g.partes, g.nome, { type: g.partes[0].type || "video/webm" }) : null, vivo = g.vivo, guarda = g.guarda; g.vivo = null; g.guarda = null;
    soltar(); $("#gv-rec").hidden = true;
    if (!arq) { toast("A gravação ficou vazia.", "erro"); guarda?.fim(true); ir(true); return; }
    if (vivo) {
      try { const lote = await vivo.finalizar(); acompanhar.add(lote.id, vivo.canalNome); guarda?.fim(true); toast("Recebido! O robô já está editando: acompanhe em Edições."); location.hash = "#/edicoes"; return; }
      catch (err) { diag("gv-vivo-falhou", err.message); }
    }
    if (guarda) { await guarda.fim(false); toast("Gravação guardada neste computador. Assim que o Estúdio estiver ligado, ela sobe sozinha (é só abrir o portal)."); ir(true); return; }
    abrirNovoPost({ video: arq, editar: true, ia: !!$("#gv-ia")?.checked });
  };
  $("#gv-raiz").addEventListener("click", (e) => { const b = e.target.closest("[data-gv]"); if (!b) return;
    const q = b.dataset.gv;
    if (q === "abrir") abrir(); else if (q === "virar") { g.frente = !g.frente; abrir(); }
    else if (q === "gravar") gravar(); else if (q === "parar") { b.disabled = true; parar(); }
    else if (q === "arquivo") abrirNovoPost({ editar: true }); });
  saindo = () => { if (g.rec && g.rec.state === "recording") parar(); else soltar(); };
}
const STATUS_PRONTO = { aguardando: "esperando aprovação", aprovado: "aprovado", enviado: "enviado", publicado: "no ar" };
async function verProntos() {
  const box = $("#ed-prontos"); if (!box) return;
  const cids = estado.escopo && estado.escopo !== "todos" ? [estado.escopo] : estado.canais.map((c) => c.id);
  try {
    const listas = await Promise.all(cids.map((cid) => api(`/api/dassh/meus-videos/${encodeURIComponent(cid)}`).then((r) => r.itens.map((x) => ({ ...x, canal: cid }))).catch(() => [])));
    const itens = listas.flat().sort((a, b) => (b.criado || "").localeCompare(a.criado || ""));
    if (!$("#ed-prontos")) return;
    box.innerHTML = itens.length ? `<div class="ed-prontos">${itens.map((x) => `<article class="painel ed-pronto">
        <button class="ed-capa${x.formato === "horizontal" ? " deitado" : ""}" type="button" data-assistir="/midia-corte/${esc(x.canal)}/${esc(x.chave)}/corte.mp4" aria-label="Assistir: ${esc(x.titulo)}">
          <span class="mini">${x.capa ? `<img loading="lazy" alt="" src="/midia-corte/${esc(x.canal)}/${esc(x.chave)}/capa.jpg">` : ""}</span>${ic("play")}</button>
        <div><b>${esc(x.titulo)}</b><div class="mudo peq">${x.formato === "horizontal" ? "Vídeo longo" : "Short · Reel · TikTok"} · ${esc(STATUS_PRONTO[x.status] || x.status || "")}</div></div></article>`).join("")}</div>`
      : vazio("ok", "Nada pronto ainda", "Quando uma edição terminar, ela aparece aqui para assistir.");
    paginar($(".ed-prontos", box), ".ed-pronto", `prontos:${estado.escopo}`, 12);
  } catch (e) { box.innerHTML = vazio("erro", "Não deu para carregar os vídeos prontos", e.message); }
  box.onclick = (e) => { const b = e.target.closest("[data-assistir]"); if (!b) return;
    const v = document.createElement("video"); v.controls = true; v.playsInline = true; v.autoplay = true; v.className = "ed-video";
    b.replaceWith(v); videoPeloLink(v, b.dataset.assistir); };
}
const FASE_LOTE = { enviando: "enviando", na_fila: "na fila", processando: "editando", pronto: "pronto na Revisão", erro: "falhou", abandonado: "não terminou de chegar" };
async function verEdicoes(tela) {
  tela.innerHTML = `<div class="secao-topo"><h2>Edições</h2><p>O que o Estúdio está editando agora e o que acabou de ficar pronto. Pode navegar à vontade: a edição continua no servidor.</p></div><div id="ed-lista">${esqueleto(4, 64)}</div>
    <div class="secao-topo" style="margin-top:22px"><h2>Já prontos</h2><p>Tudo o que o Estúdio já fez${estado.eu.papel === "gravador" ? ". Toque para assistir." : ", para assistir quando quiser."}</p></div><div id="ed-prontos">${esqueleto(3, 120)}</div>`;
  verProntos();
  const grav = estado.eu.papel === "gravador";
  const linha = (l) => { const pct = Math.round(l.pct || 0), cn = (estado.canais.find((c) => c.id === l.canal) || {}).nome || l.canal;
    const itens = (l.itens || []).map((it) => `<div class="ed-item" data-iid="${esc(it.id)}"><span>${esc(it.nome)}</span><span class="mudo peq" data-f>${esc(it.estado === "erro" ? "erro: " + (it.erro || "") : it.fase || it.estado)}</span><div class="progresso fina"><i data-b style="width:${Math.round(it.pct || 0)}%"></i></div></div>`).join("");
    return `<div class="painel pad ed-lote" data-lid="${esc(l.id)}" data-estado="${esc(l.estado)}"><div class="ed-topo"><b>${esc(cn)}</b> <span class="selo" data-e>${esc(FASE_LOTE[l.estado] || l.estado)}</span>
      <span class="mudo peq">${esc(l.modo)} · ${esc((l.criado_em || "").replace("T", " ").slice(0, 16))}</span>
      ${l.estado === "pronto" && !grav ? `<a class="botao peq" href="#/revisao" aria-label="Ver na Revisão: ${esc(cn)}, ${esc((l.criado_em || "").replace("T", " ").slice(0, 16))}">Ver na Revisão</a>` : ""}</div>
      <div class="progresso"><i data-pct style="width:${pct}%"></i></div><div class="ed-itens">${itens}</div></div>`; };
  let assin = "";
  const pintar = async () => {
    const d = await api("/api/dassh/lotes"), box = $("#ed-lista"); if (!box) return false;
    const lotes = (d.lotes || []).slice(0, 15), nova = lotes.map((l) => l.id + l.estado + (l.itens || []).length).join("|");
    if (nova !== assin) { assin = nova;   // mudou a lista: redesenha; senão só mexe nas barras e fases (nada pisca)
      box.innerHTML = lotes.length ? lotes.map(linha).join("") : vazio("tesoura", "Nada editando agora", grav ? "Grave um gameplay: a edição aparece aqui." : "Envie um vídeo ou grave um gameplay: a edição aparece aqui.");
    } else for (const l of lotes) {
      const el = box.querySelector(`[data-lid="${l.id}"]`); if (!el) continue;
      $("[data-pct]", el).style.width = `${Math.round(l.pct || 0)}%`;
      for (const it of l.itens || []) { const x = el.querySelector(`[data-iid="${it.id}"]`); if (!x) continue;
        $("[data-f]", x).textContent = it.estado === "erro" ? "erro: " + (it.erro || "") : it.fase || it.estado; $("[data-b]", x).style.width = `${Math.round(it.pct || 0)}%`; }
    }
    return lotes.some((l) => ["enviando", "na_fila", "processando"].includes(l.estado));
  };
  let vivo = true, t = null;
  const ciclo = async () => { let ativo = false; try { ativo = await pintar(); } catch (e) { if (!assin) $("#ed-lista").innerHTML = vazio("erro", "Não deu para carregar as edições", e.message, `<button class="botao" data-acao="tentar-de-novo">Tentar de novo</button>`); }
    if (vivo) t = setTimeout(ciclo, ativo ? 3000 : 15000); };
  saindo = () => { vivo = false; clearTimeout(t); };
  ciclo();
}
// Jogo no celular: o navegador do celular (iPhone e Android) não deixa site nenhum gravar a tela. O caminho é o gravador de
// tela do próprio aparelho, com o microfone ligado, e depois enviar o arquivo aqui. O rosto pode vir de outro aparelho.
function gpCelular() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const passos = ios
    ? ["Abra a Central de Controle (deslize de cima, do canto direito).", "Toque e <b>segure</b> o botão de gravar (●) e ligue o <b>Microfone</b>: assim a sua voz entra.", "Toque em Iniciar Gravação, abra o jogo e jogue.", "Para parar, toque no relógio vermelho no topo. O vídeo vai para o app Fotos.", "Volte aqui e toque em <b>Enviar gravação pronta</b>."]
    : ["Deslize de cima para baixo duas vezes e toque em <b>Gravar tela</b> (se não aparecer, toque no lápis e arraste o botão para os atalhos).", "Escolha <b>Mídia e microfone</b> (ou “som do aparelho e microfone”): assim entram o jogo e a sua voz.", "Toque em Iniciar, abra o jogo e jogue.", "Para parar, toque na bolinha vermelha ou na notificação. O vídeo vai para a Galeria.", "Volte aqui e toque em <b>Enviar gravação pronta</b>."];
  return `<div class="painel pad gp-cel"><b>Jogando no celular? Grave com o próprio aparelho</b>
    <p class="mudo peq">O navegador do celular não deixa nenhum site gravar a tela; o gravador do ${ios ? "iPhone" : "Android"} grava, e o Estúdio faz o resto.</p>
    <ol class="gp-passos">${passos.map((s) => `<li>${s}</li>`).join("")}</ol>
    <p class="mudo peq"><b>Quer o seu rosto no vídeo?</b> Enquanto joga, grave a câmera em <b>outro aparelho</b> (outro celular ou o PC, na tela <a href="#/gravar">Gravar vídeo</a>) e depois envie os dois arquivos juntos: a tela primeiro, a câmera depois.</p></div>`;
}
async function verGameplay(tela) {
  const pode = !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== "undefined";
  // 09/12/2026: tudo numa tela só, sem rolar. A origem (computador ou celular) é detectada e pode ser trocada.
  const naoPC = !pode || matchMedia("(pointer: coarse)").matches && innerWidth < 900;
  const origem = localStorage.getItem("gp-origem") || (naoPC ? "celular" : "pc");
  const pc = pode && origem === "pc";
  const op = (id, rot, dica, on = true) => `<label class="opcao-editor compacta" title="${esc(dica)}"><span class="chave"><input type="checkbox" id="${id}" ${on ? "checked" : ""}><i></i></span><span><b>${rot}</b><small>${dica}</small></span></label>`;
  tela.innerHTML = `<div id="gp-raiz" class="gp-raiz"><div class="gp-cabeca"><h2>Gameplay</h2>
      <div class="segmentado" role="tablist" aria-label="Onde está o jogo">
        <button type="button" role="tab" data-gp="origem-pc" aria-selected="${pc}" ${pode ? "" : "disabled title='Este aparelho não grava a tela pelo navegador'"}>${ic("monitor")}No computador</button>
        <button type="button" role="tab" data-gp="origem-celular" aria-selected="${!pc}">${ic("celular")}No celular</button></div>
      <span class="mudo peq gp-sub">Vira vídeo completo para o YouTube e cortes verticais com legenda. Tudo vai para a Revisão.</span></div>
    ${pc ? `<div class="gp">
      <div class="gp-palco"><video id="gp-tela" muted playsinline autoplay></video><video id="gp-cam" muted playsinline autoplay hidden></video>
        <div class="gp-vazio" id="gp-vazio">${ic("controle")}<span>Escolha a janela do jogo para começar</span></div>
        <span class="gp-tempo" id="gp-tempo" aria-live="polite"></span></div>
      <aside class="gp-lado">
        ${estado.canais.length > 1 ? `<label class="campo gp-canal"><span>Canal</span><select class="entrada" id="gp-canal">${estado.canais.map((c) => `<option value="${esc(c.id)}" ${estado.escopo === c.id ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>` : ""}
        <div class="gp-opcoes">
          ${op("gp-usar-cam", "Câmera", "Aparece no canto do vídeo e em cima nos cortes")}
          ${op("gp-usar-mic", "Microfone", "A sua voz por cima do som do jogo")}
          ${op("gp-ao-vivo", "Enviar enquanto grava", "A cada 8 MB a gravação já sobe; ao parar falta só o finalzinho")}
          <div id="gp-premium" class="gp-premium"></div>
        </div>
        <div class="gp-acoes">
          <button class="botao" type="button" data-gp="tela">Escolher a tela do jogo</button>
          <button class="botao primario" type="button" data-gp="gravar" disabled>${ic("play")} Gravar</button>
        </div>
        <div class="gp-envio" id="gp-envio" hidden><div class="progresso"><i></i></div><span class="mudo peq" id="gp-envio-txt"></span></div>
        <details class="gp-ajuda"><summary class="mudo peq">Jogo sem som ou tela preta?</summary><p class="mudo peq"><b>Jogo instalado</b> (Steam, Roblox, Minecraft…): escolha <b>“Tela inteira”</b> e marque <b>“Compartilhar áudio do sistema”</b>; só a janela não traz o som, e jogo em tela cheia pode sair preto. <b>Jogo no navegador</b>: escolha a aba dele. O Estúdio recorta sozinho a área do jogo.</p></details>
        <button class="botao fantasma peq" type="button" data-gp="arquivo" title="Do OBS, do console ou do celular. Câmera em arquivo separado: escolha os dois, a tela primeiro.">Já tenho a gravação: enviar arquivo</button>
      </aside>
    </div>` : `<div class="gp gp-celular">${gpCelular()}<aside class="gp-lado"><b>Gravou?</b><p class="mudo peq">Envie o vídeo do celular (e o da câmera, se gravou à parte: a tela primeiro).</p>
        <button class="botao primario" type="button" data-gp="arquivo">Enviar gravação</button></aside></div>`}</div>`;
  $("#gp-raiz").addEventListener("click", (e) => { const b = e.target.closest("[data-gp]"); if (!b) return;
    if (b.dataset.gp.startsWith("origem-")) { if (gp.recs.length) return toast("Pare a gravação antes de trocar.", "erro"); localStorage.setItem("gp-origem", b.dataset.gp.slice(7)); gp.parar(true); return verGameplay(tela); }
    acaoGameplay(b.dataset.gp, b); });
  const premium = () => { const box = $("#gp-premium"); if (!box) return; const r = recursosDe(gpCanal());
    box.innerHTML = opcaoPremium("gp-ia", "Versão especial com IA", `Além dos cortes do robô, a IA dirige um Short a mais, com gancho, textos, zoom, efeitos, trilha e capa${r.ia_edicao ? ` · ${r.ia_restante} de ${r.cota_ia_mes} neste mês` : ""}`, r.ia_edicao && r.ia_restante > 0)
      + opcaoPremium("gp-cam2", "2ª câmera", "Uma câmera de longe ou um segundo rosto, em flashes na edição", r.multicam, `<select class="entrada peq" id="gp-cam2-disp" hidden></select>`);
    $("#gp-cam2")?.addEventListener("change", (e) => gp.listarCameras(e.target.checked)); };
  premium(); $("#gp-canal")?.addEventListener("change", premium);
  saindo = () => { if (gp.recs.length) gp.terminar(); else gp.parar(true); };   // saiu da tela gravando: não perde a gravação
}
const gpCanal = () => $("#gp-canal")?.value || (estado.escopo !== "todos" && estado.canais.some((c) => c.id === estado.escopo) ? estado.escopo : estado.canais[0]?.id);
const gp = {
  async listarCameras(on) {
    const sel = $("#gp-cam2-disp"); if (!sel) return; sel.hidden = !on; if (!on) return;
    try {
      let ds = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
      if (ds.length && !ds[0].label) { const s = await navigator.mediaDevices.getUserMedia({ video: true }); s.getTracks().forEach((k) => k.stop()); ds = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"); }
      if (ds.length < 2) { sel.innerHTML = `<option value="">Ligue a 2ª câmera (webcam USB ou o celular como câmera) e toque de novo</option>`; return; }
      sel.innerHTML = ds.map((d, i) => `<option value="${esc(d.deviceId)}" ${i === 1 ? "selected" : ""}>${esc(d.label || "Câmera " + (i + 1))}</option>`).join("");
    } catch { sel.innerHTML = `<option value="">Libere a câmera no navegador</option>`; }
  },
  tela: null, cam: null, cam2: null, recs: [], partes: [[], []], t0: 0, relogio: null, vivo: null,
  async escolher() {
    this.parar(true);
    try {
      this.tela = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 60, min: 30 }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: true, selfBrowserSurface: "exclude", systemAudio: "include" });
    } catch { toast("Você não escolheu a tela.", "erro"); return; }
    // 09/12/2026: jogo é movimento. Sem esta dica o Chrome trata a tela como texto e derruba quadros para manter a nitidez.
    this.tela.getVideoTracks().forEach((k) => { try { k.contentHint = "motion"; } catch {} });
    const querCam = $("#gp-usar-cam")?.checked, querMic = $("#gp-usar-mic")?.checked;
    if (querCam || querMic) {
      try { this.cam = await navigator.mediaDevices.getUserMedia({ video: querCam ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false, audio: querMic ? { echoCancellation: true, noiseSuppression: true } : false }); }
      catch { toast("A câmera/microfone não foram liberados: grava só a tela.", "erro"); this.cam = null; }
    }
    const id2 = $("#gp-cam2")?.checked && $("#gp-cam2-disp")?.value;
    if (id2 && this.cam) {   // 2ª câmera (Premium): só imagem; a voz vem da 1ª
      try { this.cam2 = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: id2 }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
      catch { toast("A 2ª câmera não abriu: grava com uma só.", "erro"); this.cam2 = null; }
      const vc = this.cam?.getVideoTracks()[0]?.getSettings().deviceId; if (this.cam2 && vc === id2) { this.cam2.getTracks().forEach((k) => k.stop()); this.cam2 = null; toast("Escolha uma 2ª câmera diferente da principal.", "erro"); }
    }
    $("#gp-tela").srcObject = this.tela; $("#gp-vazio").hidden = true;
    const vc = $("#gp-cam"); vc.hidden = !this.cam?.getVideoTracks().length; if (this.cam) vc.srcObject = this.cam;
    $('[data-gp="gravar"]').disabled = false;
    if (!this.tela.getAudioTracks().length) toast("Sem som do jogo: na escolha da tela, marque “Compartilhar áudio”.");
    this.tela.getVideoTracks()[0].addEventListener("ended", () => { if (this.recs.length) this.terminar(); else this.parar(true); });
  },
  tipo() { return ["video/webm;codecs=h264,opus", "video/mp4;codecs=avc1,mp4a", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) || ""; },
  gravar() {
    const m = this.tipo(); this.partes = [[], [], []];
    const fontes = [this.tela, this.cam, this.cam && this.cam2].filter(Boolean);
    this.recs = fontes.map((s, i) => { const r = new MediaRecorder(s, { mimeType: s.getAudioTracks().length ? m : m.replace(/,opus/, ""), videoBitsPerSecond: i === 0 ? 10_000_000 : 1_500_000 });
      r.ondataavailable = (e) => { if (e.data.size) { this.partes[i].push(e.data); this.vivo?.add(i, e.data); if (this.guarda) this.guarda.add(i, e.data); else this.pendGuarda?.push([i, e.data]); } }; return r; });
    const ext = m.includes("mp4") ? "mp4" : "webm", quando = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    this.nomes = fontes.map((_, i) => `gameplay-${quando}-${["tela", "camera", "camera2"][i]}.${ext}`);
    const cid = gpCanal(); this.ia = !!$("#gp-ia")?.checked;
    this.vivo = $("#gp-ao-vivo")?.checked && cid ? envioVivo(cid, this.nomes, { modo: "gameplay", ia: this.ia }) : null;
    this.guarda = null; const gp0 = this;
    if (cid) guardado.iniciar(cid, this.nomes, { modo: "gameplay", ia: this.ia }).then((x) => { gp0.guarda = x; (gp0.pendGuarda || []).forEach(([i, b]) => x?.add(i, b)); gp0.pendGuarda = null; });
    this.pendGuarda = [];
    this.recs.forEach((r) => r.start(2000));   // juntos: tela e câmera começam no mesmo instante (o servidor alinha pelo início)
    this.t0 = Date.now();
    const b = $('[data-gp="gravar"]'); b.innerHTML = "■ Parar e enviar"; b.dataset.gp = "parar";
    $('[data-gp="tela"]').disabled = true;
    this.relogio = setInterval(() => { const s = Math.round((Date.now() - this.t0) / 1000), mb = this.partes.flat().reduce((x, p) => x + p.size, 0) / 1048576;
      const el = $("#gp-tempo"); if (el) el.textContent = `● ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} · ${mb.toFixed(0)} MB`;
      if (this.vivo) this.vivo.pintar(mb * 1048576); }, 1000);
  },
  async terminar() {
    clearInterval(this.relogio);
    await Promise.all(this.recs.map((r) => new Promise((ok) => { if (r.state === "inactive") return ok(); r.onstop = ok; r.stop(); })));
    const arqs = this.partes.map((p, i) => p.length ? new File(p, this.nomes[i], { type: p[0].type || "video/webm" }) : null).filter(Boolean);
    const vivo = this.vivo, guarda = this.guarda; this.vivo = null; this.guarda = null;
    this.parar(true);
    if (!arqs.length) { toast("A gravação ficou vazia.", "erro"); guarda?.fim(true); return; }
    if (vivo && arqs.length === this.nomes.length) {
      try { const lote = await vivo.finalizar(); this.reiniciarTela(); acompanhar.add(lote.id, vivo.canalNome); guarda?.fim(true);
        toast("Recebido! O Estúdio já está editando: acompanhe em Edições."); return; }
      catch (err) { diag("gp-vivo-falhou", err.message); }
    }
    if (guarda) { this.reiniciarTela(); await guarda.fim(false);
      toast("Gravação guardada neste computador. Assim que o Estúdio estiver ligado, ela sobe sozinha (é só abrir o portal)."); return; }
    this.reiniciarTela();
    abrirNovoPost({ gameplay: true, arquivos: arqs, ia: this.ia });
  },
  reiniciarTela() {
    const b = $('[data-gp="parar"]'); if (b) { b.innerHTML = `${ic("play")} Gravar`; b.dataset.gp = "gravar"; b.disabled = true; }
    const t = $('[data-gp="tela"]'); if (t) t.disabled = false;
    const v = $("#gp-vazio"); if (v) v.hidden = false;
    const e = $("#gp-envio"); if (e) e.hidden = true;
  },
  parar(soltar) {
    clearInterval(this.relogio);
    this.recs.forEach((r) => { try { if (r.state !== "inactive") r.stop(); } catch {} }); this.recs = [];
    if (soltar) { [this.tela, this.cam, this.cam2].forEach((s) => s?.getTracks().forEach((k) => k.stop())); this.tela = this.cam = this.cam2 = null; }
  },
};
/* Planos: o que cada canal pode usar vem do servidor (c.recursos). Recurso fechado aparece com cadeado e leva ao Premium. */
const recursosDe = (cid) => (estado.canais.find((c) => c.id === cid) || {}).recursos || {};
function opcaoPremium(id, titulo, texto, liberado, extra = "") {
  return liberado
    ? `<label class="opcao-editor"><span class="chave"><input type="checkbox" id="${id}"><i></i></span><span><b>${titulo} <span class="selo premium">Premium</span></b><small>${texto}</small>${extra}</span></label>`
    : `<button type="button" class="opcao-editor trancada" data-premium="${id}"><span class="chave"><input type="checkbox" disabled><i></i></span><span><b>${ic("cadeado")} ${titulo} <span class="selo premium">Premium</span></b><small>${texto}</small><small class="contratar">Disponível no plano Premium · toque para conhecer</small></span></button>`;
}
function abrirPremium(cid, recurso) {
  fecharFolha();
  const grav = estado.eu.papel === "gravador";
  document.body.insertAdjacentHTML("beforeend", `<div class="veu-folha" data-acao="fechar-folha"></div><div class="folha" role="dialog" aria-label="Plano Premium">
    <span class="alca" aria-hidden="true"></span><b class="folha-titulo">Plano Premium <span class="selo premium">Premium</span></b>
    <div class="folha-lista premium-lista">
      <p>Tudo o que o robô já faz de graça (vídeo completo, cortes com legenda, títulos) e mais:</p>
      <ul><li><b>Versão especial com IA</b>: além dos cortes do robô, a IA dirige um vídeo a mais, com gancho, textos de reação, zoom no rosto, efeitos, trilha e capa com arte. Até 30 por mês.</li>
        <li><b>2ª câmera</b> no Gameplay: uma câmera de longe ou um segundo rosto, que aparece em flashes durante a edição.</li></ul>
      ${grav ? `<p class="mudo">Peça ao responsável pela conta para contratar.</p>` : `<div class="linha-acoes"><button class="botao primario" type="button" id="premium-quero">Quero o Premium</button></div>
      <p class="mudo peq">A contratação com pagamento chega junto com os planos de assinatura; por enquanto, a equipe DASSH libera para você.</p>`}
    </div></div>`);
  requestAnimationFrame(() => document.body.classList.add("folha-aberta"));
  $("#premium-quero")?.addEventListener("click", async (e) => {
    e.target.disabled = true;
    try { await api(`/api/dassh/planos/${encodeURIComponent(cid)}/interesse`, { metodo: "POST", corpo: { recurso } }); fecharFolha(); toast("Pedido registrado! A equipe DASSH vai liberar o Premium para você."); }
    catch (err) { e.target.disabled = false; toast(err.message, "erro"); }
  });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-premium]"); if (!b) return;
  e.preventDefault();
  abrirPremium($("#gp-canal")?.value || $("#np-canal")?.value || $("#gv-canal")?.value || (estado.escopo !== "todos" ? estado.escopo : estado.canais[0]?.id), b.dataset.premium);
});

/* Envio durante a gravação: o MediaRecorder entrega pedacinhos a cada 2 s; a cada 8 MB acumulados uma parte cheia sobe
   (2 no ar, com nova tentativa sem perder nada). Ao parar: informa o tamanho final, sobe a sobra e fecha o lote. */
function envioVivo(cid, nomes, { modo = "gameplay", ia = false, ritmo = "normal" } = {}) {
  const P = 8 * 1024 * 1024, canalNome = (estado.canais.find((c) => c.id === cid) || {}).nome || "";
  const s = { lote: null, base: null, fila: [], pend: nomes.map(() => []), pendB: nomes.map(() => 0), n: nomes.map(() => 0), subiu: 0, ativo: 0, falhou: null };
  const txt = (m) => { const e = $("#gp-envio-txt"); if (e) e.textContent = m; };
  const pronto = (async () => {
    s.base = await abrirBaseEnvio((m) => txt(m));
    s.lote = await rede(s.base, "POST", `/api/dassh/lotes/${encodeURIComponent(cid)}`, { modo, editar: true, ao_vivo: true, ia, ritmo, titulo: "", descricao: "",
      arquivos: nomes.map((nome) => ({ nome, tamanho: 0 })) });
    if (s.lote.parte_bytes !== P) throw new Error("o servidor usa outro tamanho de parte");
    diag("gp-vivo-lote", s.lote.id); bomba();
  })();
  pronto.catch((e) => { s.falhou = e; diag("gp-vivo-sem-lote", e.message); });
  async function subir(t) {
    const it = s.lote.itens[t.i];
    for (let tent = 0; ; tent++) {
      try {
        if (!navigator.onLine) await new Promise((ok) => addEventListener("online", ok, { once: true }));
        await enviarParte(s.base, `/api/dassh/lotes/${s.lote.id}/itens/${it.id}/partes/${t.n}`, t.blob, () => {});
        s.subiu += t.blob.size; return;
      } catch (err) {
        if (err.status && err.status < 500 && err.status !== 408 && err.status !== 429) { s.falhou = err; throw err; }
        if (!err.status && tent >= 1 && relay.canal && s.base !== PELO_APP) { s.base = PELO_APP; diag("envio-pelo-app", "gravação ao vivo"); continue; }
        await espera(Math.min(30000, 1000 * 2 ** Math.min(tent, 5)));   // nunca desiste no meio da gravação: o vídeo está guardado
      }
    }
  }
  function bomba() {
    while (s.lote && !s.falhou && s.ativo < 2 && s.fila.length) {
      const t = s.fila.shift(); s.ativo++;
      subir(t).catch(() => {}).finally(() => { s.ativo--; bomba(); });
    }
  }
  function corta(i) {
    while (s.pendB[i] >= P) {
      const b = new Blob(s.pend[i]), resto = b.slice(P);
      s.fila.push({ i, n: s.n[i]++, blob: b.slice(0, P) }); s.pend[i] = [resto]; s.pendB[i] = resto.size;
    }
    bomba();
  }
  const esvaziar = async () => { while ((s.fila.length || s.ativo) && !s.falhou) await espera(300); if (s.falhou) throw s.falhou; };
  return {
    canalNome,
    add(i, blob) { s.pend[i].push(blob); s.pendB[i] += blob.size; corta(i); },
    pintar(gravado) {
      const e = $("#gp-envio"); if (!e) return; e.hidden = false;
      $(".progresso i", e).style.width = `${gravado ? Math.min(100, s.subiu * 100 / gravado) : 0}%`;
      txt(s.falhou ? `Envio parado: ${s.falhou.message}. A gravação continua salva aqui.` : !s.lote ? "Preparando o envio…"
        : `Já no Estúdio: ${(s.subiu / 1048576).toFixed(0)} de ${(gravado / 1048576).toFixed(0)} MB${s.base === PELO_APP ? " (pelo canal seguro do app)" : ""}`);
    },
    async finalizar() {
      txt("Enviando o finalzinho…");
      await pronto; if (s.falhou) throw s.falhou;
      for (let i = 0; i < nomes.length; i++) {
        const resto = new Blob(s.pend[i]), total = s.n[i] * P + resto.size;
        if (total < 1000) throw new Error("a gravação ficou vazia");
        await rede(s.base, "POST", `/api/dassh/lotes/${s.lote.id}/itens/${s.lote.itens[i].id}/tamanho`, { tamanho: total });
        if (resto.size) s.fila.push({ i, n: s.n[i]++, blob: resto });
        s.pend[i] = []; s.pendB[i] = 0;
      }
      bomba(); await esvaziar();
      txt("Conferindo…");
      return rede(s.base, "POST", `/api/dassh/lotes/${s.lote.id}/fechar`);
    },
  };
}
/* Gravação guardada no computador (03/12): cada pedaço de 2 s vai para o disco do navegador (OPFS) enquanto grava.
   Se o Estúdio estiver desligado, a aba fechar ou a luz cair, nada se perde: ao abrir o portal (e a cada minuto com ele aberto),
   se o Estúdio responde, tudo o que ficou guardado sobe sozinho e vai para a edição. Só apaga daqui depois que o Estúdio confirmou. */
const guardado = {
  CHAVE: "dassh-guardados",
  get lista() { try { return JSON.parse(localStorage.getItem(this.CHAVE) || "[]"); } catch { return []; } },
  set lista(v) { localStorage.setItem(this.CHAVE, JSON.stringify(v)); },
  _mexe(id, f) { this.lista = this.lista.map((g) => g.id === id ? { ...g, ...f(g) } : g); },
  async _raiz() { if (!navigator.storage?.getDirectory) return null; try { navigator.storage.persist?.(); } catch {} return navigator.storage.getDirectory().then((r) => r.getDirectoryHandle("gravacoes", { create: true })); },
  async _pasta(id, i, criar = false) { const r = await this._raiz(); if (!r) return null; const g = await r.getDirectoryHandle(id, { create: criar }); return g.getDirectoryHandle(String(i), { create: criar }); },
  /* começa uma gravação: devolve um gravador de pedaços (ou null se o navegador não tem onde guardar) */
  async iniciar(cid, nomes, opcoes) {
    if (!(await this._raiz().catch(() => null))) return null;
    const id = `g${Date.now().toString(36)}`, seq = nomes.map(() => 0), fila = [Promise.resolve()];
    this.lista = [...this.lista, { id, cid, nomes, opcoes, criado: new Date().toISOString(), fim: false, lote: null }];
    return { id,
      add: (i, blob) => { const n = seq[i]++; fila[0] = fila[0].then(async () => {
        const d = await this._pasta(id, i, true), a = await d.getFileHandle(String(n).padStart(6, "0"), { create: true }), w = await a.createWritable();
        await w.write(blob); await w.close(); }).catch((e) => diag("guardar-falhou", e.message)); },
      fim: async (enviado) => { await fila[0]; if (enviado) await this.apagar(id); else { this._mexe(id, () => ({ fim: true })); this.sincronizar(); } } };
  },
  async apagar(id) { this.lista = this.lista.filter((g) => g.id !== id); try { (await this._raiz())?.removeEntry(id, { recursive: true }); } catch {} },
  async arquivos(g) {
    const out = [];
    for (let i = 0; i < g.nomes.length; i++) {
      const d = await this._pasta(g.id, i).catch(() => null); if (!d) continue;
      const nomes = []; for await (const [n] of d.entries()) nomes.push(n); nomes.sort();
      const partes = await Promise.all(nomes.map(async (n) => (await d.getFileHandle(n)).getFile()));
      if (partes.length) out.push(new File(partes, g.nomes[i], { type: partes[0].type || "video/webm" }));
    }
    return out;
  },
  _rodando: false,
  async sincronizar() {
    if (this._rodando || !estado.eu) return; const pend = this.lista.filter((g) => g.fim || Date.now() - Date.parse(g.criado) > 6 * 3600e3);
    if (!pend.length) return;
    try { await apiRede("/api/eu"); } catch { return; }   // direto no servidor (sem a cópia offline): Estúdio desligado: fica guardado, tenta de novo depois
    this._rodando = true;
    try {
      for (const g of pend) {
        const arqs = await this.arquivos(g);
        if (!arqs.length || arqs.reduce((s, f) => s + f.size, 0) < 1000) { await this.apagar(g.id); continue; }
        toast(`Enviando ao Estúdio a gravação guardada no computador (${(arqs.reduce((s, f) => s + f.size, 0) / 1048576).toFixed(0)} MB)…`);
        const base = await abrirBaseEnvio(() => {});
        let lote = null;
        if (g.lote) { try { lote = await rede(base, "GET", `/api/dassh/lotes/${g.lote}`); } catch { lote = null; } }
        if (!lote || lote.estado === "abandonado") {
          lote = await rede(base, "POST", `/api/dassh/lotes/${encodeURIComponent(g.cid)}`, { modo: g.opcoes.modo, editar: true, ia: !!g.opcoes.ia, ritmo: g.opcoes.ritmo || "normal",
            titulo: "", descricao: "", arquivos: arqs.map((f) => ({ nome: f.name, tamanho: f.size })) });
          this._mexe(g.id, () => ({ lote: lote.id }));
        }
        if (lote.estado === "enviando") {
          const P = lote.parte_bytes;
          for (let i = 0; i < lote.itens.length; i++) {
            const it = lote.itens[i], ja = new Set(it.partes_recebidas);
            for (let n = 0; n < it.partes_total; n++) {
              if (ja.has(n)) continue;
              for (let tent = 0; ; tent++) {
                try { await enviarParte(base, `/api/dassh/lotes/${lote.id}/itens/${it.id}/partes/${n}`, arqs[i].slice(n * P, (n + 1) * P), () => {}); break; }
                catch (err) { if ((err.status && err.status < 500 && err.status !== 408 && err.status !== 429) || tent >= 6) throw err; await espera(Math.min(30000, 1000 * 2 ** tent)); }
              }
            }
          }
          lote = await rede(base, "POST", `/api/dassh/lotes/${lote.id}/fechar`);
        }
        await this.apagar(g.id);
        acompanhar.add(lote.id, (estado.canais.find((c) => c.id === g.cid) || {}).nome || "");
        toast("A gravação guardada chegou ao Estúdio e já está sendo editada.");
      }
    } catch (e) { diag("guardado-sync", e.message); }
    finally { this._rodando = false; }
  },
};
setInterval(() => guardado.sincronizar(), 60000);
function acaoGameplay(qual, b) {
  if (qual === "tela") gp.escolher();
  else if (qual === "gravar") gp.gravar();
  else if (qual === "parar") { b.disabled = true; gp.terminar(); }
  else if (qual === "arquivo") abrirNovoPost({ gameplay: true });
}
/* Transporte do envio (Novo post e gravação de gameplay ao vivo): link rápido (túnel) com plano B pelo canal cifrado do app. */
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const PELO_APP = "pelo-app";   // plano B: o vídeo vai em pedaços pelo canal cifrado do app (quando o link rápido não abre)
const PEDACO = 192 * 1024;
const b64 = (buf) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
async function parteVidaApp(caminho, parte, aoAndar) {
  const n = Math.max(1, Math.ceil(parte.size / PEDACO)); let feitos = 0, prox = 0;
  const um = async (k) => {
    for (let tent = 0; ; tent++) {
      try { await api(`${caminho}/pedacos/${k}`, { metodo: "POST", corpo: { b64: b64(await parte.slice(k * PEDACO, (k + 1) * PEDACO).arrayBuffer()) } }); break; }
      catch (err) { if (err.status && err.status < 500 && err.status !== 408 && err.status !== 429) throw err; if (tent >= 5) throw err; await espera(1000 * 2 ** tent); }
    }
    feitos++; aoAndar(Math.min(parte.size, feitos * PEDACO));
  };
  const trab = async () => { while (prox < n) await um(prox++); };
  await Promise.all([trab(), trab(), trab(), trab()]);   // 4 pedaços no ar
  for (let volta = 0; volta < 3; volta++) {
    const r = await api(`${caminho}/fim`, { metodo: "POST" });
    if (!r.faltam?.length) return r;
    for (const k of r.faltam) await um(k);
  }
  throw new Error("alguns pedaços não chegaram; toque em Enviar de novo para continuar");
}
async function rede(base, metodo, caminho, corpo, json = true) {
  if (base === PELO_APP) return api(caminho, { metodo, corpo });
  const h = { "x-estudio": "1" }, tok = localStorage.getItem("dassh-token");
  if (tok && WEB) h.authorization = `Bearer ${tok}`;
  if (json && corpo !== undefined) h["content-type"] = "application/json";
  const r = await fetch(base + caminho, { method: metodo, headers: h, body: json && corpo !== undefined ? JSON.stringify(corpo) : corpo, credentials: WEB ? "omit" : "same-origin" });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(j.detail || j.erro || `erro ${r.status}`); e.status = r.status; throw e; }
  return j;
}

function enviarParte(base, caminho, parte, aoAndar) {   // XHR: o navegador conta os bytes de cada parte enquanto sobem
  if (base === PELO_APP) return parteVidaApp(caminho, parte, aoAndar);
  return new Promise((ok, erro) => {
    const x = new XMLHttpRequest(), tok = localStorage.getItem("dassh-token");
    x.open("PUT", base + caminho);
    x.setRequestHeader("x-estudio", "1");
    if (tok && WEB) x.setRequestHeader("authorization", `Bearer ${tok}`);
    x.timeout = 180000;
    x.upload.onprogress = (ev) => aoAndar(ev.loaded);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {}
      if (x.status >= 200 && x.status < 300) ok(j); else { const e = new Error(j.detail || j.erro || `erro ${x.status}`); e.status = x.status; erro(e); } };
    x.onerror = x.ontimeout = () => { aoAndar(0); erro(new Error("a conexão caiu")); };
    x.send(parte);
  });
}
async function abrirBaseEnvio(passo) {   // devolve a base do envio: "" (no PC), a URL do link rápido ou PELO_APP
  let base = WEB ? null : "";
  for (let i = 0; WEB && i < 90 && base === null; i++) {
    if (relay.canal && i >= 8) { base = PELO_APP; diag("envio-pelo-app", "link rápido não abriu em ~20 s"); break; }   // a Cloudflare grátis falha às vezes (03/12): não deixa a pessoa esperando   // a 1ª abertura do link leva ~20 s (o servidor só entrega quando já responde)
    const r = await api("/api/dassh/compartilhar/preparar", { metodo: "POST" });
    if (i === 0 || r.url || r.estado === "erro") diag("envio-preparar", `${i} ${r.estado || ""} ${r.url ? "url" : ""} ${r.motivo || ""}`);
    if (r.url) base = r.url.replace(/\/+$/, "");
    else if (r.estado === "erro" && i > 0) { if (relay.canal) { base = PELO_APP; break; } throw new Error(r.motivo || "o link seguro não abriu; tente de novo"); }
    else if (r.motivo) { passo(r.motivo, 1); await espera(2000); }
    else { passo(i < 3 ? "Abrindo o link seguro com o seu servidor…" : `Abrindo o link seguro (a primeira vez leva uns 20 s)… ${i * 2} s`, 1); await espera(2000); }
  }
  if (base === null) throw new Error("o link seguro do seu servidor não abriu; tente de novo em instantes");
  return base;
}
function abrirNovoPost(item = null) {
  fecharFolha();
  const canais = estado.canais || [], pre = estado.escopo !== "todos" ? estado.escopo : canais[0]?.id;
  document.body.insertAdjacentHTML("beforeend", `<div class="veu-folha" data-acao="fechar-folha"></div><div class="folha" role="dialog" aria-label="Novo post">
    <span class="alca" aria-hidden="true"></span><b class="folha-titulo">Novo post${estado.escopo !== "todos" && pre ? ` <span class="mudo peq">· ${esc((canais.find((c) => c.id === pre) || {}).nome || "")}</span>` : ""}</b>
    <form class="lista-form folha-lista" id="novo-post">
      <a class="botao np-gravar" href="#/gravar">${ic("camera")} Gravar agora com a câmera</a>
      <label class="campo" id="np-escolher"><span>Vídeos e fotos (da galeria ou exportados do CapCut). Pode escolher vários.</span>
        <input class="entrada" type="file" accept="video/*,image/*" multiple id="np-arquivo"></label>
      <div class="np-nuvem" id="np-nuvem" role="group" aria-label="Trazer da nuvem"><span class="mudo peq">ou traga direto da nuvem (não gasta a sua internet):</span>
        <button type="button" class="botao peq" data-nuvem="gdrive">Google Drive</button><button type="button" class="botao peq" data-nuvem="gfotos">Google Fotos</button>
        <button type="button" class="botao peq" data-nuvem="onedrive">OneDrive</button><button type="button" class="botao peq" data-nuvem="dropbox">Dropbox</button>
        <button type="button" class="botao peq fantasma" data-nuvem="link">Colar link</button></div>
      <div class="np-link" id="np-link" style="display:none"><input class="entrada" id="np-link-url" type="url" inputmode="url" placeholder="Link de compartilhamento do Drive, Dropbox, OneDrive ou iCloud Drive">
        <button type="button" class="botao peq primario" id="np-link-ok">Adicionar</button></div>
      <p class="mudo peq" id="np-icloud">No iPhone, “Escolher arquivos” já abre o app Fotos e o iCloud Drive.</p>
      <ol class="np-lista" id="np-lista" aria-label="Arquivos, na ordem"></ol>
      <fieldset class="np-modo" id="np-modo" style="display:none"><legend class="mudo peq">Com vários arquivos</legend>
        <label><input type="radio" name="np-modo" value="separados" checked> <b>Cada um vira um post</b></label>
        <label><input type="radio" name="np-modo" value="juntar"> <b>Juntar em um vídeo, nesta ordem</b> <span class="mudo peq">(fotos entram com zoom lento, 3 s cada)</span></label>
      </fieldset>
      ${estado.escopo !== "todos" && pre ? `<input type="hidden" id="np-canal" value="${esc(pre)}">`   /* o canal já foi escolhido no seletor do topo */
        : `<label class="campo"><span>Canal</span><select class="entrada" id="np-canal">${canais.map((c) => `<option value="${esc(c.id)}" ${c.id === pre ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>`}
      <label class="campo"><span>Título <span class="mudo peq">(opcional)</span></span><input class="entrada" id="np-titulo" maxlength="100" value="${esc(item?.titulo || "")}" placeholder="Em branco: o Estúdio sugere"></label>
      <label class="campo"><span>Descrição e hashtags <span class="mudo peq">(opcional)</span></span><textarea class="entrada" id="np-desc" rows="2" maxlength="4900" placeholder="Em branco, o Estúdio escreve a partir do que é dito no vídeo. Você ajusta na Revisão.">${esc(item?.texto || "")}</textarea></label>
      <label class="opcao-editor"><span class="chave"><input type="checkbox" id="np-editar"><i></i></span>
        <span><b>Editar para mim</b><span class="mudo peq">Para vídeo cru, você falando: corta pausas e “hã”, enquadra no seu rosto, dá zoom nos cortes, põe legenda palavra por palavra, gancho animado com o título e encerramento “Seguir”. Confere tudo antes de mandar para a Revisão.</span></span></label>
      <div id="np-ia-c" style="display:none"></div>
      <label class="campo" id="np-ritmo-c" style="display:none"><span>Ritmo</span><select class="entrada" id="np-ritmo">
        <option value="calmo">Calmo: deixa respiros</option><option value="normal" selected>Normal</option><option value="rapido">Rápido: estilo Reels acelerado</option></select></label>
      <label class="campo" id="np-estilo-c" style="display:none"><span>Estilo</span><select class="entrada" id="np-estilo"><option value="">Padrão DASSH</option></select>
        <span class="mudo peq">Estude um canal em Referências para editar no estilo dele (ritmo, zoom, legenda e gancho).</span></label>
      <p class="mudo peq">Os arquivos vão direto para o seu servidor, em partes, por um link seguro temporário (não passam pela DASSH). Se a internet cair, o envio continua de onde parou. Tudo entra na Revisão; aprovado, cada rede publica no melhor horário.</p>
      <div id="np-prog" style="display:none"><div class="progresso grande"><i style="width:0%"></i></div><span class="mudo peq" id="np-fase">Na fila…</span></div>
      <div class="linha-acoes"><button class="botao primario" type="submit" id="np-enviar">Enviar para a Revisão</button></div>
    </form></div>`);
  requestAnimationFrame(() => document.body.classList.add("folha-aberta"));
  let arquivos = [];
  const lista = $("#np-lista"), MB = (b) => (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + " MB";
  const desenhar = () => {   // só quando a lista muda (escolher, ordenar, tirar); o progresso atualiza no lugar
    lista.innerHTML = arquivos.map((f, i) => `<li class="np-item" draggable="true" data-i="${i}">
      <span class="np-mini">${f._nuvem ? (f._url ? `<img alt="" src="${esc(f._url)}" referrerpolicy="no-referrer">` : `<i class="np-nuvem-ic">☁</i>`) : f.type.startsWith("image/") ? `<img alt="" src="${f._url}">` : `<video muted playsinline preload="metadata" src="${f._url}#t=0.5"></video>`}</span>
      <span class="np-info"><b>${i + 1}. ${esc(f.name)}</b><span class="mudo peq" data-fase>${f._nuvem ? NOME_NUVEM[f._nuvem.provedor] || "nuvem" : f.type.startsWith("image/") ? "foto" : "vídeo"}${f.size ? " · " + MB(f.size) : ""}</span>
        <span class="progresso"><i data-barra style="width:0%"></i></span></span>
      <span class="np-mover"><button type="button" class="botao peq fantasma" data-np="sobe" aria-label="Subir">↑</button><button type="button" class="botao peq fantasma" data-np="desce" aria-label="Descer">↓</button><button type="button" class="botao peq fantasma" data-np="tira" aria-label="Tirar">×</button></span></li>`).join("");
    $("#np-modo").style.display = arquivos.length > 1 ? "" : "none";
  };
  const juntar = (novos) => {
    for (const f of novos) { if (arquivos.length >= 20) { toast("No máximo 20 arquivos por envio.", "erro"); break; }
      if (arquivos.length && !!arquivos[0]._nuvem !== !!f._nuvem) { toast("Envie os arquivos do aparelho e os da nuvem em envios separados.", "erro"); break; }
      if (!arquivos.some((a) => a.name === f.name && a.size === f.size && (a._nuvem?.url || "") === (f._nuvem?.url || ""))) {
        if (!f._nuvem) f._url = URL.createObjectURL(f); arquivos.push(f); } }
    desenhar();
  };
  if (item?.gameplay) {   // veio do gravador de gameplay: tela (+ câmera) já escolhidas, edição ligada
    $("#np-editar").checked = true; $("#np-editar").dispatchEvent(new Event("change"));
    if (item.arquivos?.length) juntar(item.arquivos);
    $("#np-modo").style.display = "none";
    $(".folha-titulo").insertAdjacentHTML("beforeend", ` <span class="selo">gameplay</span>`);
  }
  $("#np-nuvem").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-nuvem]"); if (!b || enviando) return;
    if (b.dataset.nuvem === "link") { $("#np-link").style.display = ""; $("#np-link-url").focus(); return; }
    b.disabled = true; const rot = b.textContent; b.textContent = "Abrindo…";
    try { juntar(await escolherNaNuvem(b.dataset.nuvem)); } catch (err) { if (err.message !== "cancelado") toast(err.message, "erro"); }
    finally { b.disabled = false; b.textContent = rot; }
  });
  $("#np-link-ok").addEventListener("click", () => {
    const url = $("#np-link-url").value.trim();
    if (!/^https?:\/\/\S+$/.test(url)) { toast("Cole o link de compartilhamento (começa com https://).", "erro"); return; }   // o servidor confere o resto
    const nome = decodeURIComponent((url.split("?")[0].split("/").pop() || "arquivo da nuvem")).slice(0, 80);
    juntar([{ name: nome, size: 0, type: "", _nuvem: { provedor: "link", url } }]);
    $("#np-link-url").value = ""; $("#np-link").style.display = "none";
  });
  if (item?.video) juntar([item.video]);
  $("#np-arquivo").addEventListener("change", (e) => { juntar([...(e.target.files || [])]); e.target.value = ""; });
  const mostrarEditar = (on) => { $("#np-ritmo-c").style.display = on && !$("#np-estilo").value ? "" : "none"; $("#np-estilo-c").style.display = on ? "" : "none";
    const box = $("#np-ia-c"); box.style.display = on ? "" : "none";
    const r = recursosDe($("#np-canal").value), marcado = $("#np-ia")?.checked ?? !!item?.ia;
    box.innerHTML = opcaoPremium("np-ia", "Versão especial com IA", `Além da edição do robô, a IA dirige um vídeo a mais: gancho, textos nas ideias fortes, zoom no rosto, efeitos, trilha e capa${r.ia_edicao ? ` · ${r.ia_restante} de ${r.cota_ia_mes} neste mês` : ""}`, r.ia_edicao && r.ia_restante > 0);
    if ($("#np-ia")) $("#np-ia").checked = marcado; };
  $("#np-canal").addEventListener("change", () => mostrarEditar($("#np-editar").checked));
  if (item?.editar || item?.gameplay) { $("#np-editar").checked = true; mostrarEditar(true); }
  $("#np-editar").addEventListener("change", (e) => mostrarEditar(e.target.checked));
  $("#np-estilo").addEventListener("change", () => mostrarEditar($("#np-editar").checked));
  api("/api/dassh/estilos").then((r) => {   // o estilo define o ritmo; sem estilo, a pessoa escolhe o ritmo
    const sel = $("#np-estilo"); if (!sel) return;
    sel.insertAdjacentHTML("beforeend", (r.estilos || []).map((s) => `<option value="${esc(s.id)}">No estilo de ${esc(s.nome)}</option>`).join(""));
    if (item?.estilo) { sel.value = item.estilo; $("#np-editar").checked = true; mostrarEditar(true); }
  }).catch(() => {});
  lista.addEventListener("click", (e) => {
    const b = e.target.closest("[data-np]"); if (!b || enviando) return;
    const i = Number(b.closest(".np-item").dataset.i), j = b.dataset.np === "sobe" ? i - 1 : i + 1;
    if (b.dataset.np === "tira") arquivos.splice(i, 1); else if (j >= 0 && j < arquivos.length) [arquivos[i], arquivos[j]] = [arquivos[j], arquivos[i]];
    desenhar();
  });
  let arrastado = null;
  lista.addEventListener("dragstart", (e) => { arrastado = Number(e.target.closest(".np-item")?.dataset.i); });
  lista.addEventListener("dragover", (e) => e.preventDefault());
  lista.addEventListener("drop", (e) => { e.preventDefault(); const alvo = e.target.closest(".np-item"); if (enviando || !alvo || arrastado === null) return;
    const [f] = arquivos.splice(arrastado, 1); arquivos.splice(Number(alvo.dataset.i), 0, f); arrastado = null; desenhar(); });

  let enviando = false;
  const passo = (txt, pct) => { $("#np-prog").style.display = ""; $("#np-fase").textContent = txt; if (pct !== undefined) $("#np-prog .progresso i").style.width = pct + "%"; };
  const linha = (i) => lista.querySelector(`.np-item[data-i="${i}"]`);
  const itemPasso = (i, txt, pct, cls) => { const l = linha(i); if (!l) return; if (txt) $("[data-fase]", l).textContent = txt;
    if (pct !== undefined) $("[data-barra]", l).style.width = pct + "%"; if (cls) l.dataset.estado = cls; };

  async function teimoso(fn, rotulo) {   // queda de rede (não erro do servidor): espera e tenta de novo, até ~3 min
    for (let tent = 0; ; tent++) {
      try { return await fn(); } catch (err) {
        if ((err.status && err.status < 500 && err.status !== 408 && err.status !== 429) || tent >= 9) throw err;
        passo(navigator.onLine ? `${rotulo}: a conexão falhou, tentando de novo…` : "Sem internet: continua sozinho quando voltar…");
        if (!navigator.onLine) await new Promise((ok) => addEventListener("online", ok, { once: true })); else await espera(Math.min(30000, 1000 * 2 ** tent));
      }
    }
  }

  $("#novo-post").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!arquivos.length) { toast("Escolha pelo menos um vídeo ou foto.", "erro"); return; }
    if (item?.gameplay && arquivos.length > (recursosDe($("#np-canal").value).multicam ? 3 : 2)) { toast("Gameplay: a gravação da tela e a da câmera (no Premium, também a 2ª câmera).", "erro"); return; }
    const botao = $("#np-enviar"); botao.disabled = true; enviando = true; lista.classList.add("travada"); botao.textContent = "Enviando…";
    try {
      passo("Preparando o link seguro…", 1);
      $("#np-prog").scrollIntoView({ block: "center", behavior: "smooth" });   // a barra fica abaixo do botão: sem isto parecia que "nada acontece"
      diag("envio-inicio", `${arquivos.length} arq, ${arquivos.reduce((s, f) => s + (f.size || 0), 0)} B, relay=${!!relay.canal}`);
      let base = await abrirBaseEnvio(passo);
      if (base === PELO_APP) passo("Enviando pelo canal seguro do app (o link rápido não abriu)…", 2);
      const cid = $("#np-canal").value, modo = item?.gameplay ? "gameplay" : arquivos.length > 1 ? $('input[name="np-modo"]:checked').value : "separados";
      const marca = "dassh-lote:" + [cid, modo, ...arquivos.map((f) => `${f.name}|${f.size}|${f.lastModified}`)].join("/");
      let lote = null;
      if (arquivos[0]._nuvem) {   // da nuvem: o servidor baixa direto do provedor; aqui só acompanhamos
        passo("Pedindo ao servidor para baixar da nuvem…", 3);
        lote = await rede(base, "POST", `/api/dassh/nuvem/${encodeURIComponent(cid)}`, { modo, editar: $("#np-editar").checked, ritmo: $("#np-ritmo").value,
          estilo: $("#np-estilo").value, titulo: $("#np-titulo").value, descricao: $("#np-desc").value,
          itens: arquivos.map((f) => ({ ...f._nuvem, nome: f.name, tamanho: f.size || 0 })) });
        for (let falhas = 0; lote.estado === "baixando"; ) {
          await espera(1500);
          try { lote = await rede(base, "GET", `/api/dassh/lotes/${lote.id}`); falhas = 0; } catch { if (++falhas > 40) throw new Error("perdi contato com o servidor; o download continua lá"); continue; }
          lote.itens.forEach((it, i) => itemPasso(i, it.estado === "erro" ? `erro: ${it.erro || ""}` : it.fase, it.pct, it.estado));
          const ok = lote.itens.filter((i) => i.estado !== "baixando").length;
          passo(`Baixando da nuvem: ${ok} de ${lote.itens.length}…`, 3 + (ok / lote.itens.length) * 77);
        }
      } else {
      const salvo = localStorage.getItem(marca);   // mesmo envio interrompido antes (queda, app fechado): continua
      if (salvo) { try { lote = await rede(base, "GET", `/api/dassh/lotes/${salvo}`); } catch { lote = null; } }
      if (!lote || ["abandonado"].includes(lote.estado)) {
        lote = await rede(base, "POST", `/api/dassh/lotes/${encodeURIComponent(cid)}`, { modo, editar: $("#np-editar").checked, ritmo: $("#np-ritmo").value, estilo: $("#np-estilo").value,
          titulo: $("#np-titulo").value, descricao: $("#np-desc").value, ia: !!$("#np-ia")?.checked, arquivos: arquivos.map((f) => ({ nome: f.name, tamanho: f.size })) });
        localStorage.setItem(marca, lote.id);
      }
      if (lote.estado === "enviando") {
        const P = lote.parte_bytes, fila = [], feitos = lote.itens.map((it) => it.partes_recebidas.length);
        const total = arquivos.reduce((s, f) => s + f.size, 0), andando = new Map(); let enviados = 0;
        const noAr = () => [...andando.values()].reduce((s, v) => s + v, 0);
        const porItem = (i) => { const it = lote.itens[i], f = arquivos[i]; let b = Math.min(f.size, feitos[i] * P);
          for (const [k, v] of andando) if (k.startsWith(i + ":")) b += v; return Math.min(100, Math.round(b * 100 / f.size)); };
        lote.itens.forEach((it, i) => { const ja = new Set(it.partes_recebidas);
          for (let n = 0; n < it.partes_total; n++) { if (ja.has(n)) enviados += Math.min(P, arquivos[i].size - n * P); else fila.push([i, n]); }
          itemPasso(i, feitos[i] === it.partes_total ? "recebido" : `enviando… ${Math.round(feitos[i] * 100 / it.partes_total)}%`, Math.round(feitos[i] * 100 / it.partes_total)); });
        let pintado = 0;
        const geral = () => { const agora = performance.now(); if (agora - pintado < 200) return; pintado = agora;   // no máx. 5x/s, só a barra
          const b = Math.min(total, enviados + noAr());
          passo(`Enviando ${arquivos.length > 1 ? arquivos.length + " arquivos" : "o arquivo"}… ${Math.round(b * 100 / total)}%`, 2 + (b / total) * 78); };
        geral();
        const trabalhador = async () => {
          while (fila.length) {
            const [i, n] = fila.shift(), it = lote.itens[i], parte = arquivos[i].slice(n * P, (n + 1) * P);
            for (let tent = 0; ; tent++) {
              try {
                if (tent > 0) passo(`A conexão falhou; tentando de novo (${tent}/7)…`);
                if (!navigator.onLine) { passo("Sem internet: o envio continua sozinho quando voltar…"); await new Promise((ok) => addEventListener("online", ok, { once: true })); }
                const k = `${i}:${n}`;
                await enviarParte(base, `/api/dassh/lotes/${lote.id}/itens/${it.id}/partes/${n}`, parte,
                  (b) => { andando.set(k, b); itemPasso(i, `enviando… ${porItem(i)}%`, porItem(i)); geral(); });
                andando.delete(k);
                break;
              } catch (err) {
                andando.delete(`${i}:${n}`);
                if (err.status && err.status < 500 && err.status !== 408 && err.status !== 429) throw err;
                if (!err.status && tent >= 1 && relay.canal && base !== PELO_APP) { base = PELO_APP; diag("envio-pelo-app", "link rápido falhou no meio"); passo("O link rápido caiu; seguindo pelo canal seguro do app…"); continue; }
                if (tent >= 7) throw new Error("a conexão está falhando; toque em Enviar de novo para continuar de onde parou");
                await espera(Math.min(30000, 1000 * 2 ** tent));
              }
            }
            enviados += parte.size; feitos[i]++;
            itemPasso(i, feitos[i] === it.partes_total ? "recebido ✓" : `enviando… ${porItem(i)}%`, porItem(i));
            pintado = 0; geral();
          }
        };
        await Promise.all([trabalhador(), trabalhador(), trabalhador()]);
        passo("Conferindo os arquivos no servidor…", 82);
        lote = await teimoso(() => rede(base, "POST", `/api/dassh/lotes/${lote.id}/fechar`), "Conferindo");
      }
      }
      localStorage.removeItem(marca);
      // a tela de envio só envia: recebido, ela fecha e o andamento da edição fica num aviso fixo do portal
      acompanhar.add(lote.id, (estado.canais.find((c) => c.id === cid) || {}).nome || "");
      enviando = false; passo("Recebido! O Estúdio está editando.", 100);
      setTimeout(() => { fecharFolha(); toast("Recebido! Acompanhe a edição no aviso embaixo. Ao terminar, vai para a Revisão."); }, 700);
      return;
      $("#np-prog .progresso").classList.add("fase-edicao");
      const FASE = { "na fila": "na fila", "na fila (retomado)": "na fila (retomado)", preparando: "preparando", transcrevendo: "ouvindo a fala",
        "cortando pausas": "cortando pausas e “hã”", "achando o rosto": "achando o rosto", "animando gancho e final": "animando gancho e final",
        legendando: "legendando", finalizando: "montando o vídeo", conferindo: "conferindo", "animando a foto": "animando a foto",
        "ajustando o formato": "ajustando o formato", "pronto para juntar": "pronto para juntar", "juntando na ordem": "juntando na ordem",
        "indo para a Revisão": "indo para a Revisão", "na Revisão": "na Revisão ✓", "na Revisão (juntado)": "no vídeo juntado ✓" };
      for (let falhas = 0; ; ) {
        if (!["na_fila", "processando"].includes(lote.estado)) break;
        await espera(2500);
        try { lote = await rede(base, "GET", `/api/dassh/lotes/${lote.id}`); falhas = 0; } catch { if (++falhas > 40) throw new Error("perdi contato com o servidor; o trabalho continua lá e aparece na Revisão"); continue; }
        lote.itens.forEach((it, i) => itemPasso(i, it.estado === "erro" ? `erro: ${it.erro || ""}` : (FASE[it.fase] || it.fase), it.pct, it.estado));
        passo(lote.estado === "na_fila" ? "Na fila do servidor…" : `Processando: ${lote.concluidos} de ${lote.itens.length}…`, 84 + lote.pct * 0.15);
      }
      if (lote.estado === "erro") {
        const ok = lote.itens.filter((i) => i.estado === "pronto").length;
        passo(`${ok} de ${lote.itens.length} foram para a Revisão. ${lote.erro || ""}`, 100);
        $(".linha-acoes", $("#novo-post")).innerHTML = `<button class="botao primario" type="button" id="np-refazer">Tentar de novo os que falharam</button>`;
        $("#np-refazer").addEventListener("click", async () => { await rede(base, "POST", `/api/dassh/lotes/${lote.id}/refazer`, {}); toast("Voltou para a fila."); fecharFolha(); });
        return;
      }
      passo(modo === "juntar" ? "Pronto: o vídeo juntado está na Revisão." : `Pronto: ${lote.itens.length > 1 ? lote.itens.length + " posts estão" : "está"} na Revisão.`, 100);
      $("#np-prog .progresso").classList.add("ok");
      toast("Enviado. Aprove na Revisão.");
      setTimeout(() => { fecharFolha(); location.hash = "#/revisao"; }, 1100);
    } catch (err) { diag("envio-falhou", err.message); toast(err.message, "erro"); passo("Não foi: " + err.message); $("#np-prog").scrollIntoView({ block: "center" }); botao.disabled = false; enviando = false; lista.classList.remove("travada"); botao.textContent = "Enviar de novo (continua de onde parou)"; }
  });
}
async function abrirFolhaKit(cid) {
  fecharFolha();
  const k = await api(`/api/dassh/midiakit/${cid}`), c = estado.canais.find((x) => x.id === cid) || {};
  document.body.insertAdjacentHTML("beforeend", `<div class="veu-folha" data-acao="fechar-folha"></div><div class="folha" role="dialog" aria-label="Mídia kit">
    <span class="alca" aria-hidden="true"></span><b class="folha-titulo">Mídia kit · ${esc(c.nome || cid)}</b>
    <form class="lista-form folha-lista" data-form="kit" data-canal="${esc(cid)}">
      <label class="linha-acoes"><span class="chave"><input type="checkbox" name="publico" ${k.publico ? "checked" : ""}><i></i></span><b>Página pública ligada</b></label>
      <p class="mudo peq">Mostra só números públicos do YouTube (inscritos, views, vídeos que mais renderam). Nada de receita, leads ou vendas.</p>
      <label class="campo"><span>Sobre o canal (aparece no topo)</span><textarea class="entrada" name="bio" rows="3" maxlength="300">${esc(k.bio)}</textarea></label>
      <label class="campo"><span>Nichos / temas</span><input class="entrada" name="nichos" maxlength="120" value="${esc(k.nichos)}" placeholder="ex.: K-pop, quizzes, música"></label>
      <label class="campo"><span>Contato para parcerias</span><input class="entrada" name="contato" maxlength="120" value="${esc(k.contato)}" placeholder="e-mail ou WhatsApp do responsável"></label>
      <div class="linha-acoes"><button class="botao primario" type="submit">Salvar</button>
        <button class="botao" type="button" data-acao="copiar" data-texto="${esc(URL_KIT + k.slug)}">${ic("copiar")}Copiar link</button>
        <a class="botao fantasma" href="${esc(URL_KIT + k.slug)}" target="_blank" rel="noopener">Ver página</a></div></form></div>`);
  requestAnimationFrame(() => document.body.classList.add("folha-aberta"));
  arrastavel(document.querySelector(".folha"));
}
function abrirFolhaMais() {
  fecharFolha();
  const r = rotaAtual(), outras = ["metricas", "leads", "receita", "inteligencia", "referencias", "canais", "gravar", "gameplay", "edicoes", "cortes", "motores", "avisos", "ajustes"].filter((k) => ROTAS[k]);
  document.body.insertAdjacentHTML("beforeend", `<div class="veu-folha" data-acao="fechar-folha"></div><div class="folha" role="dialog" aria-label="Mais telas">
    <span class="alca" aria-hidden="true"></span><b class="folha-titulo">Mais</b>
    <div class="grade-mais">${outras.map((k) => `<a href="#/${k}" class="item-mais" ${r === k ? 'aria-current="page"' : ""}>${ic(ROTAS[k].icone)}<span>${ROTAS[k].titulo}</span></a>`).join("")}</div></div>`);
  requestAnimationFrame(() => document.body.classList.add("folha-aberta"));
  arrastavel(document.querySelector(".folha"));
}
function rotuloCanal() {
  const c = estado.canais.find((x) => x.id === estado.escopo);
  return `<span class="canal-cor" ${corCanal(c?.cor || "#FFB020")}></span><span class="nome">${esc(c?.nome || "Todos os canais")}</span><svg class="seta-baixo" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}
function abrirFolhaCanais() {   // folha de baixo para cima, como num app (nada de lista nativa espremida)
  fecharFolha();
  const linha = (id, nome, cor) => `<button class="opcao-canal" data-acao="escolher-canal" data-v="${esc(id)}" aria-pressed="${estado.escopo === id}">
    <span class="canal-cor" ${corCanal(cor)}></span><span>${esc(nome)}</span>${estado.escopo === id ? ic("ok") : ""}</button>`;
  document.body.insertAdjacentHTML("beforeend", `<div class="veu-folha" data-acao="fechar-folha"></div><div class="folha" role="dialog" aria-label="Escolher canal">
    <span class="alca" aria-hidden="true"></span><b class="folha-titulo">Canal</b>
    ${estado.canais.length > 7 ? '<input class="entrada folha-busca" type="search" placeholder="Buscar canal" aria-label="Buscar canal" autocomplete="off">' : ""}
    <div class="folha-lista">${linha("todos", "Todos os canais", "#FFB020")}${estado.canais.map((c) => linha(c.id, c.nome, c.cor)).join("")}</div></div>`);
  requestAnimationFrame(() => document.body.classList.add("folha-aberta"));
  const folha = $(".folha"), lista = $(".folha-lista");
  lista.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "center" });
  $(".folha-busca")?.addEventListener("input", (e) => { const q = e.target.value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    lista.querySelectorAll(".opcao-canal").forEach((b) => { b.hidden = !b.textContent.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q); }); });
  arrastavel(folha);
}
const acompanhar = {   // edições em andamento (sobrevive a recarregar a página); atualiza só o aviso, nunca a tela
  get lista() { try { return JSON.parse(localStorage.getItem("dassh-editando") || "[]"); } catch { return []; } },
  set lista(v) { localStorage.setItem("dassh-editando", JSON.stringify(v.slice(-5))); },
  add(id, canal) { this.lista = [...this.lista.filter((x) => x.id !== id), { id, canal, t: Date.now() }]; this.rodar(); },
  el() { let e = $("#editando"); if (!e) { e = document.createElement("button"); e.id = "editando"; e.type = "button"; e.className = "editando";
    e.addEventListener("click", () => { location.hash = "#/edicoes"; }); document.body.append(e); } return e; },
  _t: null,
  rodar() { clearTimeout(this._t); this.passo(); },
  async passo() {
    const l = this.lista.filter((x) => Date.now() - x.t < 6 * 3600e3);
    if (!l.length || !estado.eu) { $("#editando")?.remove(); this.lista = l; if (l.length) this._t = setTimeout(() => this.passo(), 5000); return; }
    const linhas = [], ficam = [];
    for (const x of l) {
      try {
        const r = await api(`/api/dassh/lotes/${x.id}`);
        const it = (r.itens || [])[0] || {}, pct = Math.round(r.pct ?? it.pct ?? 0);
        if (r.estado === "pronto") { linhas.push(`<b>✓ Pronto${estado.eu.papel === "gravador" ? "" : " na Revisão"}</b> <span>${esc(x.canal)} · toque para ver</span>`); if (!x.fim) x.fim = Date.now(); if (Date.now() - x.fim < 60e3) ficam.push(x); continue; }
        if (r.estado === "erro") { linhas.push(`<b>A edição falhou</b> <span>${esc(r.erro || it.erro || "")}</span>`); if (!x.fim) x.fim = Date.now(); if (Date.now() - x.fim < 120e3) ficam.push(x); continue; }
        linhas.push(`<b>Editando ${esc(x.canal)}</b> <span>${esc(r.estado === "na_fila" ? "na fila" : it.fase || "preparando")} · ${pct}%</span><i style="width:${pct}%"></i>`);
        ficam.push(x);
      } catch { ficam.push(x); }
    }
    this.lista = ficam;
    if (linhas.length) this.el().innerHTML = linhas.join("<br>"); else $("#editando")?.remove();
    if (ficam.length) this._t = setTimeout(() => this.passo(), 5000);
  },
};
function fecharFolha() {
  document.body.classList.remove("folha-aberta");
  $$(".folha, .veu-folha").forEach((e) => setTimeout(() => e.remove(), 260));
}
function moverGota() {   // a gota de vidro desliza (e estica no caminho) até a aba ativa
  const nav = $(".abas"), gota = $(".abas .gota"); if (!nav || !gota) return;
  const a = nav.querySelector('[aria-current="page"]'); if (!a) { gota.style.opacity = 0; return; }
  const x = a.offsetLeft, w = a.offsetWidth;
  if (gota.dataset.x && gota.dataset.x !== String(x)) { gota.classList.remove("andando"); void gota.offsetWidth; gota.classList.add("andando"); }
  gota.style.opacity = 1; gota.style.width = `${w}px`; gota.style.translate = `${x}px 0`;   // translate (não transform): o scale da animação estica no próprio centro, igual para os dois lados gota.dataset.x = String(x);
}
async function mudarEscopo(v) {
  estado.escopo = v;
  $$(".seletor-canal").forEach((b) => (b.innerHTML = rotuloCanal()));

  api("/api/preferencias", { metodo: "PUT", corpo: { chave: "canal", valor: v } }).catch(() => {});
  invalidar("pulso:");
  carregarPulso().then(atualizarBadges).catch(() => {});
  ir();
}

// ------------------------------------------------------------------ eventos (delegação: nenhum handler embutido no HTML)
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.querySelector(".folha")) fecharFolha(); });
document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && estado.eu) { e.preventDefault(); paleta(); } });
document.addEventListener("change", async (e) => {
  const el = e.target.closest("[data-acao]");
  if (!el) return;
  const a = el.dataset.acao;
  if (a === "ia-canal") return mudarIA();
  if (a === "escopo") return mudarEscopo(el.value);
  if (a === "so-sem-ia") { soSemIa = el.checked; return verMotores($("#tela")); }
  if (a === "vincular") return ocupado(null, async () => { await api("/api/dassh/kiwify/vincular", { metodo: "POST", corpo: { produto: el.dataset.produto, canal: el.value || null } }); toast("Vínculo salvo."); });
  if (a === "automatico") return ocupado(null, async () => {
    if (el.checked && !confirmar(el, "Com a publicação automática, os posts da fábrica deste canal saem PÚBLICOS sem passar pela sua revisão. Ligar?")) return;
    await api(`/api/canal/${el.dataset.canal}/automatico`, { metodo: "POST", corpo: { ligado: el.checked, escopo: "fabrica" } }); toast(el.checked ? "Automático ligado." : "Automático desligado."); }).finally(() => verCanais($("#tela")));
  if (a === "avisos-ligado") return ocupado(null, async () => { await api("/api/dassh/wa/avisos", { metodo: "PUT", corpo: { ligado: el.checked } }); toast(el.checked ? "Avisos ligados." : "Avisos desligados."); verAvisos($("#tela")); });
  if (a === "espaco-auto") return ocupado(null, async () => { await api("/api/dassh/espaco", { metodo: "PUT", corpo: { automatica: el.checked } }); toast(el.checked ? "Limpeza automática ligada." : "Limpeza automática desligada."); });
  if (a === "rede-dist") return ocupado(null, async () => { await api(`/api/dassh/distribuicao/${el.dataset.canal}`, { metodo: "PUT", corpo: { redes: { [el.dataset.rede]: { ativo: el.checked } } } }); verAgenda($("#tela")); });
  if (a === "regra") return ocupado(null, () => api("/api/dassh/wa/avisos", { metodo: "PUT", corpo: { regras: { [el.dataset.regra]: { ligado: el.checked } } } }));
  if (a === "regra-hora") return ocupado(null, () => api("/api/dassh/wa/avisos", { metodo: "PUT", corpo: { regras: { [el.dataset.regra]: { hora: el.value } } } }));
  if (a === "regra-limite") return ocupado(null, () => api("/api/dassh/wa/avisos", { metodo: "PUT", corpo: { regras: { [el.dataset.regra]: { limite: Number(el.value) } } } }));
});
function confirmar(el, texto) {   // confirmação nativa só para o que publica sem revisão; o resto é desfazível
  // eslint-disable-next-line no-alert
  const ok = window.confirm(texto);
  if (!ok && el) el.checked = !el.checked;
  return ok;
}
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-acao]");
  if (!el || el.tagName === "SELECT" || (el.tagName === "INPUT" && el.type !== "button")) return;
  const a = el.dataset.acao, tela = $("#tela");
  const acoes = {
    "novo-post": () => abrirNovoPost(el.dataset.estilo ? { estilo: el.dataset.estilo } : null),
    "estudo-novo": () => document.querySelector("#estudo-url")?.focus(),
    reconectar: () => ocupado(el, async () => {
      try { await apiRede("/api/eu"); offline.marcar(false); invalidar(); toast("Servidor de volta. Tudo atualizado."); ir(true); }
      catch { toast("O servidor ainda não respondeu. Confira se o computador-servidor está ligado e com internet.", "erro"); }
    }),
    "caixa-recebido": () => ocupado(el, async () => { await api(`/api/dassh/caixa/${el.dataset.id}`, { metodo: "PATCH", corpo: { situacao: "recebido" } }); toast("Marcado como recebido."); ir(true); }),
    "remover-gestao": () => removerGestao(el.dataset.canal),
    "caixa-apagar": () => ocupado(el, async () => { await api(`/api/dassh/caixa/${el.dataset.id}`, { metodo: "DELETE" }); el.closest("tr")?.remove(); toast("Lançamento apagado."); }),
    sair: async () => { await api("/api/sair", { metodo: "POST" }).catch(() => {}); nuvem.esquecer(); estado.eu = null; desenharEntrada(); },
    paleta,
    "abrir-canais": abrirFolhaCanais,
    "abrir-mais": abrirFolhaMais,
    kit: () => ocupado(el, () => abrirFolhaKit(el.dataset.canal)),
    "fechar-folha": fecharFolha,
    "escolher-canal": () => { fecharFolha(); mudarEscopo(el.dataset.v); },
    instalar: async () => { if (!window._instalar) return; window._instalar.prompt(); await window._instalar.userChoice; window._instalar = null; el.remove(); },
    "ia-resumo": carregarCheckup,
    "ia-abrir": () => abrirIA(),
    "ia-fechar": () => fecharIA(),
    "ia-perguntar": () => { const f = $(".ia-form"); f.mensagem.value = el.dataset.p; abrirIA(); f.requestSubmit(); },
    "ia-aplicar": () => ocupado(el, async () => {
      const a = JSON.parse(el.dataset.acaoIa);
      if (a.tipo === "abrir_tela") { location.hash = `#/${a.valor === "pulso" ? "" : a.valor}`; return; }
      if(el.dataset.escopo!==escopoIA()||el.dataset.escopo!==estado.escopo||estado.escopo==="todos")return toast("Selecione o mesmo canal no assistente e no Estúdio.","erro");
      await api("/api/dassh/assistente/aplicar", { metodo: "POST", corpo: a }); el.textContent = "Feito ✓"; el.disabled = true; toast("Aplicado.");
    }),
    espalhar: async () => {   // vários monitores: uma tela do portal em cada um (Window Management API; sem ela, lado a lado)
      const rotas = ["", "envios", "metricas", "agenda", "revisao", "leads"];
      let telas = [{ availLeft: 0, availTop: 0, availWidth: screen.availWidth / 2, availHeight: screen.availHeight }, { availLeft: screen.availWidth / 2, availTop: 0, availWidth: screen.availWidth / 2, availHeight: screen.availHeight }];
      if ("getScreenDetails" in window) { try { const d = await window.getScreenDetails(); if (d.screens.length > 1) telas = d.screens.filter((x) => x !== d.currentScreen); } catch { /* sem permissão: lado a lado */ } }
      telas.slice(0, rotas.length - 1).forEach((t, i) => window.open(`${location.pathname}#/${rotas[i + 1]}`, `dassh-tela-${i}`, `left=${t.availLeft},top=${t.availTop},width=${t.availWidth},height=${t.availHeight}`));
      toast(`${Math.min(telas.length, rotas.length - 1)} tela(s) aberta(s). Esta continua no Pulso.`);
    },
    social: () => irParaSocial(el.dataset.prov, "entrar"),
    "vincular-social": () => irParaSocial(el.dataset.prov, "vincular"),
    "mostrar-senha": () => { $("#campos-senha").hidden = false; el.remove(); $('#campos-senha input[name="usuario"]')?.focus(); },
    "ver-vinculos": () => ocupado(el, async () => {
      const v = await api("/api/dassh/vinculos");
      const ps = WEB ? v.provedores : [];
      $("#vinculos").innerHTML = `${v.vinculos.map((x) => `<div class="linha-acoes"><span class="logo-social">${LOGO_SOCIAL[x.provedor] || ""}</span><b>${esc(x.email || x.provedor)}</b><span class="mudo peq">desde ${quando(x.quando)}</span>
          <button class="botao peq fantasma" data-acao="desvincular" data-id="${esc(x.id)}" style="margin-left:auto">Desvincular</button></div>`).join("") || '<p class="mudo peq">Nenhuma conta vinculada ainda.</p>'}
        <div class="linha-acoes">${ps.filter((p) => !v.vinculos.some((x) => x.provedor === p.id)).map((p) => `<button class="botao peq social" data-acao="vincular-social" data-prov="${p.id}">${LOGO_SOCIAL[p.id]}Vincular ${esc(p.nome)}</button>`).join("")}</div>
        ${WEB ? "" : '<p class="mudo peq">Para vincular, abra o Estúdio pelo site oficial (o retorno do Google/Microsoft/GitHub vai para lá).</p>'}`;
    }),
    desvincular: () => ocupado(el, async () => { await api(`/api/dassh/vinculos/${encodeURIComponent(el.dataset.id)}`, { metodo: "DELETE" }); el.closest(".linha-acoes").remove(); toast("Desvinculada."); }),
    "tentar-de-novo": () => location.reload(),
    "atualizar-tela": () => { faixaAbertura.tirar(); invalidar(); ir(true); },
    "esquecer-servidor": () => { ["dassh-relay", "dassh-relay-chave", "dassh-servidor"].forEach((k) => localStorage.removeItem(k)); nuvem.esquecer(); location.reload(); },
    tema: () => {
      const novo = document.documentElement.dataset.tema === "claro" ? "escuro" : "claro";
      document.documentElement.dataset.tema = novo;
      localStorage.setItem("dassh-tema", novo);
      el.innerHTML = ic(novo === "claro" ? "lua" : "sol");
      api("/api/preferencias", { metodo: "PUT", corpo: { chave: "claro_escuro", valor: novo } }).catch(() => {});
    },
    "atualizar-pulso": () => ocupado(el, async () => { await carregarPulso(true); verPulso(tela); atualizarBadges(); }),
    "abrir-item": () => (rev.selecao ? alternarSelecao(el.dataset.chave) : abrirItem(rev.itens.find((x) => x.chave === el.dataset.chave))),
    "rev-selecionar": () => { rev.selecao = rev.selecao ? null : new Set(); carregarListaRev(); },
    "rev-todos": () => { rev.itens.forEach((x) => rev.selecao.add(x.chave)); carregarListaRev(); },
    "rev-lote": () => enviarLote(el),
    lamina: () => { $$(".laminas button").forEach((b) => b.setAttribute("aria-pressed", b === el)); $("#midia").innerHTML = el.dataset.video ? `<video src="${esc(el.dataset.video)}" controls autoplay playsinline></video>` : `<img src="${esc(el.dataset.src)}" alt="">`; },
    priv: () => { $$('[data-acao="priv"]').forEach((b) => b.setAttribute("aria-pressed", b === el)); },
    aprovar: () => decidir("aprovar", el), "aprovar-publicar": () => decidir("aprovar-publicar", el), recusar: () => decidir("recusar", el),
    "filtro-lead": () => { filtroLead = el.dataset.v; verLeads(tela); },
    "filtro-envio": () => { filtroEnvio = el.dataset.v; verEnvios(tela); },
    "modo-dist": () => ocupado(el, async () => {
      if (el.dataset.v === "automatico") {
        // eslint-disable-next-line no-alert
        if (!window.confirm("Com a aprovação automática, tudo o que a fábrica criar para este canal será publicado sem passar pela sua revisão (temas parecidos continuam vindo para você). Ligar?")) return;
      }
      await api(`/api/dassh/distribuicao/${el.dataset.canal}`, { metodo: "PUT", corpo: { modo: el.dataset.v } }); toast("Salvo."); verAgenda(tela);
    }),
    "por-dia": () => ocupado(el, async () => {
      const atual = Number(el.closest(".passo").querySelector("b").textContent) || 0;
      await api(`/api/dassh/distribuicao/${el.dataset.canal}`, { metodo: "PUT", corpo: { redes: { [el.dataset.rede]: { por_dia: Math.max(0, Math.min(12, atual + Number(el.dataset.d))) } } } });
      verAgenda(tela);
    }),
    "recalcular-intel": () => ocupado(el, async () => { await api("/api/dassh/inteligencia/recalcular", { metodo: "POST" }); verInteligencia(tela); }),
    "pedir-ideias": () => ocupado(el, async () => { await api(`/api/dassh/ia/${el.dataset.canal}/ideias`, { metodo: "POST" }); toast("A IA está pensando (cerca de 1 minuto)."); verInteligencia(tela); }),
    "aprovar-ideia": () => ocupado(el, async () => { const r = await api(`/api/dassh/ia/${el.dataset.canal}/aprovar`, { metodo: "POST", corpo: { indice: Number(el.dataset.i) } }); toast(`Entra no próximo roteiro (${r.na_fila} na fila).`); verInteligencia(tela); }),
    reenviar: () => ocupado(el, async () => {
      const seguro = el.dataset.seguro;   // "1": certeza de que não duplica; "0": pode já estar no ar; ausente: servidor antigo
      if (seguro === "0" || (seguro === undefined && ["falha_transitoria", "falha_publicacao"].includes(el.dataset.cat))) {
        // eslint-disable-next-line no-alert
        if (!window.confirm(`A conexão caiu durante o envio: o post pode já estar no ${NOME_REDE[el.dataset.rede]}. Você conferiu no perfil e NÃO está lá? Reenviar?`)) return;
      }
      await api(`/api/canal/${el.dataset.canal}/cortes/${encodeURIComponent(el.dataset.chave)}/publicar`, { metodo: "POST", corpo: { plataformas: [el.dataset.rede] } });
      toast(`Na fila para o ${NOME_REDE[el.dataset.rede]}.`); invalidar("pulso:"); verEnvios(tela);
    }),
    "ja-no-ar": () => ocupado(el, async () => {
      // eslint-disable-next-line no-alert
      const link = window.prompt(`Cole o link do post no ${NOME_REDE[el.dataset.rede]} (para o portal não enviar de novo):`, "https://");
      if (!link || !/^https?:\/\/\S+$/.test(link.trim())) return;
      await api(`/api/canal/${el.dataset.canal}/cortes/${encodeURIComponent(el.dataset.chave)}/postado`, { metodo: "POST", corpo: { plataforma: el.dataset.rede, link: link.trim() } });
      toast("Marcado como publicado."); invalidar("pulso:"); verEnvios(tela);
    }),
    "enviar-longo": () => ocupado(el, async () => { await api(`/api/canal/${el.dataset.canal}/envio`, { metodo: "POST", corpo: { pacote: el.dataset.chave } }); toast("Publicador do canal iniciado."); verEnvios(tela); }),
    "enviar-pendentes": () => ocupado(el, async () => { const r = await api(`/api/dassh/envios/${estado.escopo}/pendentes`, { metodo: "POST", corpo: { rede: el.dataset.rede } }); toast(`${r.enfileirados} envio(s) na fila.`); verEnvios(tela); }),
    "link-ligar-rapido": () => ocupado(el, async () => { await api("/api/link-externo/ligar", { metodo: "POST", corpo: { horas: 8 } }); toast("Ligando o acesso externo… em instantes os envios destravam."); setTimeout(() => verEnvios(tela), 6000); }),
    "coletar-leads": () => ocupado(el, async () => { const r = await api("/api/dassh/leads/coletar", { metodo: "POST" }); const n = Object.values(r).reduce((s, x) => s + x.leads_novos, 0); toast(`${n} lead(s) novo(s).`); invalidar("pulso:"); verLeads(tela); }),
    lead: () => ocupado(el, async () => { await api(`/api/dassh/leads/${encodeURIComponent(el.dataset.id)}`, { metodo: "POST", corpo: { status: el.dataset.v } }); el.closest(".lead").remove(); invalidar("pulso:"); }),
    copiar: async () => { await navigator.clipboard.writeText(el.dataset.texto); toast("Copiado."); },
    "kiwify-produtos": () => ocupado(el, async () => { const p = await api("/api/dassh/kiwify/produtos", { metodo: "POST" }); toast(`${p.length} produto(s) lidos.`); verReceita(tela); }),
    "kiwify-sinc": () => ocupado(el, async () => { const r = await api("/api/dassh/kiwify/sincronizar", { metodo: "POST" }); toast(r.ok ? `${r.gravadas} pedido(s) gravados de ${r.vendas_lidas} lidos.` : r.erro, r.ok ? "ok" : "erro"); verReceita(tela); }),
    "kiwify-sair": () => ocupado(el, async () => { await api("/api/dassh/kiwify/desconectar", { metodo: "POST" }); verReceita(tela); }),
    "importar-csv": () => ocupado(el, async () => { const f = $("#csv-arq").files[0]; if (!f) throw new Error("Escolha o arquivo CSV."); const r = await api(`/api/comercial/${$("#csv-canal").value}`, { metodo: "POST", corpo: { csv: await f.text() } }); toast(`${r.pedidos} pedido(s) importados.`); verReceita(tela); }),
    "conectar-yt": () => ocupado(el, async () => {
      if(WEB && (emPilotoYT || localStorage.getItem("dassh-modo-nuvem")==="1")){
        if(!emPilotoYT&&!confirm("Atualizar agora os totais e dias do YouTube com a conta do titular? Esta leitura não habilita o agendamento."))return;
        const y=await import(NUVEM_MODULOS+"nuvem-dados.js?v=yt1");
        return y.iniciarYT(el.dataset.canal);
      }
      const r = await api(`/api/canal/${el.dataset.canal}/conectar/youtube`, { metodo: "POST" });
      window.open(r.url, "_blank", "noopener");
      toast("Autorize na aba do Google. Esta tela confere sozinha.");
      for (let i = 0; i < 90; i++) { await new Promise((ok) => setTimeout(ok, 2000)); const s = await api(`/api/conexao/${r.estado}`).catch(() => ({})); if (s.estado === "ok" || s.estado === "erro") { toast(s.mensagem || s.estado, s.estado === "ok" ? "ok" : "erro"); break; } }
      await recarregarCanais(); verCanais(tela);
    }),
    "conectar-ig": () => ocupado(el, async () => {
      // eslint-disable-next-line no-alert
      const token = window.prompt("Cole o token de acesso da Página (Graph API Explorer › Depurador › Estender):");
      if (!token) return;
      const r = await api(`/api/canal/${el.dataset.canal}/conectar/instagram`, { metodo: "POST", corpo: { token: token.trim() } });
      toast(`Instagram @${r.usuario} conectado.`); await recarregarCanais(); verCanais(tela);
    }),
    "atualizar-motores": () => ocupado(el, () => verMotores(tela, true)),
    ajuda: () => {
      const b = el.nextElementSibling, abrir = b.hidden;
      $$(".balao").forEach((x) => { x.hidden = true; x.previousElementSibling.setAttribute("aria-expanded", "false"); });
      b.hidden = !abrir; el.setAttribute("aria-expanded", String(abrir));
    },
    "tt-app": () => { const f = $(`form[data-form="tiktok-app"][data-canal="${el.dataset.canal}"]`); f.hidden = !f.hidden; if (!f.hidden) f.querySelector("input").focus(); },
    "conectar-tt": () => ocupado(el, async () => {
      const r = await api(`/api/canal/${el.dataset.canal}/conectar/tiktok`, { metodo: "POST" });
      window.open(r.url, "_blank", "noopener");
      toast("Entre com a conta do canal na aba do TikTok. Depois volte aqui.");
      for (let i = 0; i < 60; i++) { await new Promise((ok) => setTimeout(ok, 3000)); await recarregarCanais(); if (estado.canais.find((c) => c.id === el.dataset.canal)?.conexoes?.tiktok?.conectado) { toast("TikTok conectado."); break; } }
      verCanais(tela);
    }),
    "pessoa-editar": () => { const f = el.closest(".pessoa").querySelector("form"); f.hidden = !f.hidden; el.textContent = f.hidden ? "Editar" : "Fechar"; },
    "pessoa-senha": () => ocupado(el, async () => {
      const campo = el.closest("form").querySelector('[name="senha_nova"]');
      if (campo.value.length < 8) { campo.focus(); throw new Error("A senha provisória precisa de 8 caracteres ou mais."); }
      await api(`/api/usuarios/${el.dataset.uid}/senha`, { metodo: "POST", corpo: { senha: campo.value } });
      campo.value = ""; toast("Senha redefinida. A pessoa troca no próximo acesso.");
    }),
    "cortes-canal": () => mudarEscopo(el.dataset.canal),
    "cortes-abrir": () => { cortesFonte = cortesFonte === el.dataset.pacote ? null : el.dataset.pacote; verCortes(tela); },
    "cortes-sug": () => { $('.corte-form [name="inicio"]').value = mmss(Number(el.dataset.t)); },
    "rodar-motor": () => ocupado(el, async () => { await api("/api/dassh/motores/rodar", { metodo: "POST", corpo: { id: el.dataset.id } }); toast("Motor disparado. O estado atualiza em instantes."); setTimeout(() => verMotores(tela, true), 4000); }),
    "wa-abrir": () => ocupado(el, async () => { await api("/api/dassh/wa/abrir", { metodo: "POST" }); setTimeout(() => verAvisos(tela), 2500); }),
    "wa-usar": () => ocupado(el, async () => { const nome = $("#wa-conversa").value; const r = await api("/api/dassh/wa/conversa", { metodo: "POST", corpo: { nome: nome || null } }); toast(r.ok ? `Avisos vão para “${r.conversa}”.` : r.erro, r.ok ? "ok" : "erro"); verAvisos(tela); }),
    "wa-teste": () => ocupado(el, async () => { const r = await api("/api/dassh/wa/teste", { metodo: "POST", corpo: { texto: $("#wa-teste").value } }); toast(r.ok ? "Na fila. Chega em segundos." : r.erro, r.ok ? "ok" : "erro"); setTimeout(() => verAvisos(tela), 3000); }),
    "wa-agora": () => ocupado(el, async () => { const r = await api(`/api/dassh/wa/agora/${el.dataset.regra}`, { metodo: "POST" }); toast(r.enfileirados.length ? "Gerado e na fila." : "Nada novo para essa regra agora."); verAvisos(tela); }),
    "wa-reenviar": () => ocupado(el, async () => { await api(`/api/dassh/wa/fila/${el.dataset.id}/reenviar`, { metodo: "POST" }); verAvisos(tela); }),
    "wa-remover": () => ocupado(el, async () => { await api(`/api/dassh/wa/fila/${el.dataset.id}`, { metodo: "DELETE" }); verAvisos(tela); }),
    "avisos-salvar": () => ocupado(el, async () => { await api("/api/dassh/wa/avisos", { metodo: "PUT", corpo: { portal: $("#portal").value.trim(), silencio: [$("#sil-ini").value, $("#sil-fim").value] } }); toast("Salvo."); }),
    previa: () => ocupado(el, async () => { const r = await api("/api/dassh/wa/previa/boletim", { bruto: true }); if (!r.ok) throw new Error("não deu para gerar a prévia"); const url = URL.createObjectURL(await r.blob()); $("#previa").innerHTML = `<img class="previa-cartao" src="${url}" alt="Prévia do boletim do dia">`; }),
    "ver-espaco": () => ocupado(el, async () => {
      const m = await api("/api/dassh/espaco"), gb = (b) => `${(b / 1e9).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`;
      $("#espaco").innerHTML = `<div class="linha-acoes" style="justify-content:space-between"><span><b class="num" style="font-size:22px">${gb(m.total_bytes)}</b> de ${gb(m.limite_bytes)} do plano · ${gb(m.disco_livre_bytes)} livres no disco</span>
          <span class="selo ${m.uso_pct > m.config.alerta_pct ? "erro" : "ok"}">${num(m.uso_pct)}%</span></div>
        <div class="barra"><i style="width:${Math.min(100, m.uso_pct || 0)}%"></i></div>
        <div class="mudo peq">${m.canais.slice(0, 5).map((c) => `${esc(c.nome)} ${gb(c.bytes)}`).join(" · ")}</div>
        <div class="aviso ${m.liberavel_bytes ? "alerta" : "ok"}"><span>${ic(m.liberavel_bytes ? "alerta" : "ok")}</span><div>${m.liberavel_bytes ? `<b>${gb(m.liberavel_bytes)}</b> podem ser liberados (${Object.entries(m.liberavel_por_motivo).map(([k, v]) => `${esc(k)}: ${gb(v)}`).join(" · ")}). Miniaturas, textos e prévias ficam.` : "Nada para limpar agora."}</div></div>
        <label class="linha-acoes peq"><span class="chave"><input type="checkbox" data-acao="espaco-auto" ${m.config.automatica ? "checked" : ""}><i></i></span>limpeza automática toda madrugada (recusados após ${m.config.dias_recusado} dias, publicados após ${m.config.dias_publicado} dias)</label>
        ${m.liberavel_bytes ? `<div class="linha-acoes"><button class="botao" data-acao="espaco-limpar">Liberar ${gb(m.liberavel_bytes)} agora</button></div>` : ""}
        ${m.ultima ? `<span class="mudo peq">Última limpeza: ${quando(m.ultima.quando)}, ${gb(m.ultima.liberado_bytes)} liberados.</span>` : ""}`;
    }),
    "espaco-limpar": () => ocupado(el, async () => {
      // eslint-disable-next-line no-alert
      if (!window.confirm("Apagar os vídeos pesados de peças recusadas e já publicadas? Isso não tem volta. Miniaturas, textos e prévias continuam.")) return;
      const r = await api("/api/dassh/espaco/limpar", { metodo: "POST" }); toast(`${(r.liberado_bytes / 1e9).toFixed(1)} GB liberados.`); $('[data-acao="ver-espaco"]')?.click();
    }),
    parear: () => ocupado(el, async () => {
      const r = await api("/api/dassh/parear", { metodo: "POST" });
      $("#pareamento").innerHTML = `<div class="aviso ok"><span>${ic("ok")}</span><div>Abra este link no outro aparelho (ou envie para você mesmo). Código <b class="mono">${esc(r.codigo)}</b>.
        <div class="linha-acoes" style="margin-top:8px"><a class="mono peq" href="${esc(r.link)}" target="_blank" rel="noopener" style="word-break:break-all">${esc(r.link.split("#")[0])}#…</a>
        <button class="botao peq" data-acao="copiar" data-texto="${esc(r.link)}">${ic("copiar")}Copiar link</button></div></div></div>`;
    }),
    "ver-aparelhos": () => ocupado(el, async () => {
      const l = await api("/api/dassh/sessoes");
      $("#aparelhos").innerHTML = `<div class="pessoas">${l.map((s) => `<div class="pessoa"><div class="pessoa-topo"><div><b>${esc(s.aparelho.startsWith("web") ? "Site oficial (web)" : "Neste computador / rede")}</b><div class="mudo peq">${esc(s.aparelho.replace(/^web( pareado)? · /, "").slice(0, 70))} · desde ${quando(s.criada_em)}</div></div>
        <button class="botao peq fantasma" data-acao="encerrar-aparelho" data-id="${esc(s.id)}" style="margin-left:auto">Desconectar</button></div></div>`).join("")}</div>`;
    }),
    "encerrar-aparelho": () => ocupado(el, async () => { await api(`/api/dassh/sessoes/${el.dataset.id}`, { metodo: "DELETE" }); el.closest(".pessoa").remove(); toast("Aparelho desconectado."); }),
    "link-ligar": () => ocupado(el, async () => { await api("/api/link-externo/ligar", { metodo: "POST", corpo: { horas: Number($("#link-horas").value) } }); toast("Ligando… o link aparece em alguns segundos."); setTimeout(() => verAjustes(tela), 5000); }),
    "link-desligar": () => ocupado(el, async () => { await api("/api/link-externo/desligar", { metodo: "POST" }); verAjustes(tela); }),
  };
  if (acoes[a]) { e.preventDefault(); acoes[a](); }
});
document.addEventListener("submit", async (e) => {
  const f = e.target.closest("form[data-form]");
  if (!f) return;
  e.preventDefault();
  const dados = Object.fromEntries(new FormData(f)), botao = $("button[type=submit]", f), tela = $("#tela");
  const envios = {
    entrar: async () => {
      localStorage.setItem("dassh-ultimo", dados.usuario.trim());
      document.body.insertAdjacentHTML("beforeend", `<div class="veu-entrando" id="veu-entrando"><div class="marca viva">${simbolo()}</div><b>Entrando…</b></div>`);
      try {
      if (WEB && relay.canal) {
        const r = await api("/api/login", { metodo: "POST", corpo: { usuario: dados.usuario, senha: dados.senha } });
        if (r.token) localStorage.setItem("dassh-token", r.token);
      } else if (WEB) {
        const base = (dados.servidor || "").trim().replace(/\/+$/, "");
        if (!ENDERECO_OK.test(base)) throw new Error("O endereço do Estúdio começa com https:// (veja em Ajustes › Acesso de fora de casa, no computador-servidor).");
        localStorage.setItem("dassh-servidor", base);
        const r = await api("/api/login", { metodo: "POST", corpo: { usuario: dados.usuario, senha: dados.senha } });
        nuvem.guardar(base, r);
      } else await api("/api/login", { metodo: "POST", corpo: dados });
      await iniciar();
      } finally { const v = $("#veu-entrando"); if (v) { v.classList.add("saindo"); setTimeout(() => v.remove(), 300); } }
    },
    kiwify: async () => { await api("/api/dassh/kiwify/conectar", { metodo: "POST", corpo: dados }); toast("Kiwify conectada."); verReceita(tela); },
    "caixa-novo": async () => {
      const corpo = { ...dados, [dados.situacao === "recebido" ? "recebido_em" : "previsto_em"]: dados.data || null };
      delete corpo.data;
      await api("/api/dassh/caixa", { metodo: "POST", corpo }); toast("Lançado."); ir(true);
    },
    marca: async () => { estado.marca = await api("/api/dassh/marca", { metodo: "PUT", corpo: dados }); toast("Marca salva."); ir(true); },
    kit: async () => {
      await api(`/api/dassh/midiakit/${f.dataset.canal}`, { metodo: "PUT", corpo: { publico: f.querySelector('[name="publico"]').checked, bio: dados.bio, nichos: dados.nichos, contato: dados.contato } });
      toast(f.querySelector('[name="publico"]').checked ? "Mídia kit publicado." : "Mídia kit salvo (desligado)."); fecharFolha();
    },
    "convite-pessoa": async () => {
      const r = await api("/api/dassh/convidar-pessoa", { metodo: "POST", corpo: { nome: dados.nome, papel: dados.papel, canais: new FormData(f).getAll("canal") } });
      $("#convite-pessoa").innerHTML = `<div class="aviso ok"><span>${ic("ok")}</span><div>Convite de <b>${esc(dados.nome)}</b> pronto (24 h, uma vez).
        <div class="linha-acoes" style="margin-top:8px"><button class="botao peq" type="button" data-acao="copiar" data-texto="${esc(r.link)}">${ic("copiar")}Copiar link</button></div></div></div>`;
    },
    "novo-canal": async () => {
      const r = await api("/api/dassh/canais/novo", { metodo: "POST", corpo: { ...dados, por_dia: Number(dados.por_dia), redes: new FormData(f).getAll("redes"), automatico: !!f.querySelector('[name="automatico"]').checked } });
      toast(`Canal ${r.nome} criado.`); await recarregarCanais(); ir(true);
    },
    usuario: async () => { await api("/api/usuarios", { metodo: "POST", corpo: { ...dados, canais: new FormData(f).getAll("canal") } }); toast("Acesso criado."); verAjustes(tela); },
    pessoa: async () => {
      await api(`/api/usuarios/${f.dataset.uid}`, { metodo: "PUT", corpo: { nome: dados.nome, usuario: dados.usuario.trim(), papel: dados.papel, ativo: f.querySelector('[name="ativo"]').checked, canais: new FormData(f).getAll("canal") } });
      toast("Salvo."); verAjustes(tela);
    },
    "tiktok-app": async () => { await api(`/api/canal/${f.dataset.canal}/conectar/tiktok-app`, { metodo: "POST", corpo: { client_key: dados.client_key.trim(), client_secret: dados.client_secret.trim() } }); toast("App salvo. Agora clique em Autorizar."); await recarregarCanais(); verCanais(tela); },
    corte: async () => {
      const [m, sg] = dados.inicio.split(":").map(Number);
      await api(`/api/canal/${estado.escopo}/cortes`, { metodo: "POST", corpo: { pacote: f.dataset.pacote, inicio: m * 60 + sg, duracao: Number(dados.duracao), modo: dados.modo, texto: dados.texto.trim() || null } });
      toast("Gerando o corte. Ele aparece na Revisão em alguns minutos."); invalidar("pulso:");
    },
    "pa-senha": async () => { const r = await api("/api/dassh/primeiro-acesso/senha", { metodo: "POST", corpo: { nova: dados.nova } }); if (WEB && r.token) localStorage.setItem("dassh-token", r.token); await iniciar(); },
    "pa-canal": async () => {
      const r = await api("/api/dassh/primeiro-acesso/canal", { metodo: "POST", corpo: { ...dados, por_dia: Number(dados.por_dia), redes: new FormData(f).getAll("redes"), automatico: !!f.querySelector('[name="automatico"]').checked } });
      toast(`Canal ${r.nome} criado. A fábrica produz o primeiro lote na próxima madrugada.`); location.hash = "#/canais"; await iniciar();
    },
    assinante: async () => {
      const r = await api("/api/dassh/assinantes", { metodo: "POST", corpo: { nome: dados.nome } });
      $("#convite").innerHTML = `<div class="aviso ok"><span>${ic("ok")}</span><div>Convite de <b>${esc(dados.nome)}</b> (vale ${r.vale_horas} h, uma vez). Envie o link para ele:
        <div class="linha-acoes" style="margin-top:8px"><button class="botao peq" type="button" data-acao="copiar" data-texto="${esc(r.link)}">${ic("copiar")}Copiar link do convite</button><a class="botao peq fantasma" href="${esc(r.link)}" target="_blank" rel="noopener">Abrir como ele</a></div></div></div>`;
    },
    ia: () => conversarIA(f,dados.mensagem),
    senha: async () => { await api("/api/eu/senha", { metodo: "POST", corpo: dados }); toast("Senha trocada."); f.reset(); if (estado.eu?.trocar_senha) iniciar(); },
  };
  await ocupado(botao, envios[f.dataset.form]);
});

// ------------------------------------------------------------------ entrada
async function pintarSociais() {
  const caixa = $("#sociais"); if (!caixa) return;
  const ps = await provedoresSociais(); if (!ps.length) return;
  const ultimo = localStorage.getItem("dassh-ultimo");
  caixa.innerHTML = ps.map((p) => `<button type="button" class="botao social" data-acao="social" data-prov="${p.id}">${LOGO_SOCIAL[p.id] || ""}Continuar com ${esc(p.nome)}${ultimo === p.id ? '<span class="selo ultimo-uso">último usado</span>' : ""}</button>`).join("")
    + `<button type="button" class="botao fantasma" data-acao="mostrar-senha">Entrar com usuário e senha</button>`;
  $("#campos-senha")?.setAttribute("hidden", "");
}
function desenharEntrada(trocarSenha = false) {
  document.getElementById("faixa-abertura")?.remove();   // tela de entrar nunca fica com a faixa "Atualizando…" por cima
  setTimeout(pintarSociais, 0);
  const m = estado.marca || { produto: "DASSH Estúdio" };
  app.innerHTML = `<div class="entrar">
    <div class="lado-arte"><a class="marca" href="#/">${simbolo()}<div><b>DASSH</b><small>ESTÚDIO</small></div></a>
      <div><h2>Você aprova.<br>A matriz faz o resto.</h2><p>Pautas, roteiros, vídeos, publicação, leads e vendas no mesmo funil — com você decidindo o que sai.</p></div>
      <div class="matriz">${["Radar", "Roteiro", "Produção", "Revisão", "Publicação", "Audiência", "Lead", "Venda"].map((n) => `<div class="clip ${n === "Revisão" ? "humano" : ""}"><span class="rot">${n}</span><span class="motor">${{ Radar: "sem IA", Roteiro: "IA", Produção: "sem IA", Revisão: "você", Publicação: "API", Audiência: "coletor", Lead: "sem IA", Venda: "checkout" }[n]}</span></div>`).join("")}</div></div>
    <div class="lado-form">${trocarSenha ? `<form data-form="senha"><h1>Crie a sua senha</h1><p class="mudo">A senha provisória precisa ser trocada no primeiro acesso.</p>
        <label class="campo"><span>Senha provisória</span><input class="entrada" name="atual" type="password" required autocomplete="current-password"></label>
        <label class="campo"><span>Nova senha (8+ caracteres)</span><input class="entrada" name="nova" type="password" minlength="8" required autocomplete="new-password"></label>
        <button class="botao primario" type="submit">Salvar e entrar</button></form>`
      : `<form data-form="entrar"><a class="marca" href="#/">${simbolo()}<div><b>DASSH</b><small>ESTÚDIO</small></div></a>
        <div class="cena-celular" aria-hidden="true"><div class="cena-marca">${simbolo()}</div>
          <div class="fita">${["Radar", "Roteiro", "Produção", "Revisão", "Publicação", "Audiência", "Lead", "Venda", "Radar", "Roteiro", "Produção", "Revisão", "Publicação", "Audiência", "Lead", "Venda"].map((n) => `<span class="${n === "Revisão" ? "voce" : ""}">${n}</span>`).join("")}</div></div>
        <h1>Entrar</h1>${localStorage.getItem("dassh-ultimo") ? `<span class="selo ultimo">último acesso: ${esc(localStorage.getItem("dassh-ultimo"))}</span>` : ""}${WEB && relay.canal ? `<p class="mudo peq">Acesso só para convidados, por conexão cifrada.</p>` : ""}${WEB && !relay.canal && !DIRETORIO?.relay ? `<label class="campo"><span>Endereço do seu Estúdio</span><input class="entrada mono" name="servidor" required inputmode="url" placeholder="https://…" value="${esc(nuvem.base)}" autocapitalize="none"></label>
        <p class="mudo peq" style="margin:-6px 0 4px">Mais fácil: no computador-servidor, abra Ajustes › <b>Abrir em outro aparelho</b> e leia o QR ou abra o link.</p>` : ""}<div id="sociais" class="sociais"></div><div id="campos-senha" class="lista-form"><label class="campo"><span>Usuário</span><input class="entrada" name="usuario" required autocomplete="username" autocapitalize="none" value="${esc(localStorage.getItem("dassh-ultimo") || "")}" ${localStorage.getItem("dassh-ultimo") ? "" : "autofocus"}></label>
        <label class="campo"><span>Senha</span><input class="entrada" name="senha" type="password" required autocomplete="current-password"></label>
        <button class="botao primario grande" type="submit">Entrar</button></div>
        <p class="mudo peq legal">Ao entrar você concorda com os <a href="https://dassh.com.br/estudio/termos/" target="_blank" rel="noopener">Termos</a> e a <a href="https://dassh.com.br/estudio/privacidade/" target="_blank" rel="noopener">Privacidade</a>.${m.suporte ? ` Suporte: ${esc(m.suporte)}` : ""}</p>${WEB ? `<p class="mudo peq legal">Ainda não tem acesso? <a href="https://dassh.com.br/estudio/">Conheça o Estúdio e peça uma proposta</a>.</p>` : ""}</form>`}</div></div>`;
}
// ------------------------------------------------------------------ primeiro acesso do assinante (3 passos, sem IA)
function formCanal(nome, botao) {
  return `<form data-form="${nome}" class="lista-form">
      <label class="campo"><span>Nome do canal</span><input class="entrada" name="nome" required minlength="2" maxlength="60" placeholder="ex.: Mente Forte" autofocus></label>
      <label class="campo"><span>Sobre o que é o canal?</span><textarea class="entrada" name="sobre" required minlength="10" rows="3" placeholder="ex.: hábitos e disciplina para quem trabalha e estuda"></textarea></label>
      <div class="grade-2"><label class="campo"><span>Para quem?</span><input class="entrada" name="publico" placeholder="ex.: jovens de 18 a 30 anos"></label>
        <label class="campo"><span>Tom</span><select class="entrada" name="tom"><option>acolhedor</option><option>direto e motivador</option><option>sério e informativo</option><option>divertido</option></select></label></div>
      <label class="campo"><span>Assuntos que você quer (separados por vírgula)</span><textarea class="entrada" name="temas" required rows="2" placeholder="ex.: rotina da manhã, foco, procrastinação, sono"></textarea></label>
      <div class="grade-2"><label class="campo"><span>Palavra que o público comenta para pedir o material</span><input class="entrada" name="palavra_cta" value="QUERO" maxlength="20"></label>
        <label class="campo"><span>Link do seu produto (opcional)</span><input class="entrada" name="produto" type="url" placeholder="https://pay.kiwify.com.br/…"></label></div>
      <div class="grade-2"><label class="campo"><span>Posts por dia em cada rede</span><select class="entrada" name="por_dia"><option>1</option><option selected>2</option><option>3</option><option>4</option></select></label>
        <fieldset class="canais-esc"><legend class="peq mudo">Onde publicar</legend>${["youtube", "instagram", "tiktok"].map((r) => `<label><input type="checkbox" name="redes" value="${r}" checked>${NOME_REDE[r]}</label>`).join("")}</fieldset></div>
      <label class="linha-acoes peq"><span class="chave"><input type="checkbox" name="automatico" checked><i></i></span>publicar sem eu revisar cada peça (temas parecidos vêm para mim)</label>
      <button class="botao primario" type="submit">${botao}</button></form>`;
}
function desenharBoasVindas(pa) {
  const passo = !pa.senha ? 1 : 2;
  const etapas = ["Sua senha", "Seu canal", "Pronto"].map((n, i) => `<li class="${i + 1 < passo ? "feito" : i + 1 === passo ? "agora" : ""}"><span>${i + 1}</span>${n}</li>`).join("");
  app.innerHTML = `<div class="boas-vindas"><div class="bv-cartao">
    <a class="marca viva" href="#/">${simbolo()}<div><b>DASSH</b><small>ESTÚDIO</small></div></a>
    <h1>Bem-vindo, ${esc(pa.nome.split(" ")[0])}.</h1><p class="mudo">Em 3 minutos o seu canal começa a ser produzido. O resto o Estúdio faz sozinho.</p>
    <ol class="etapas">${etapas}</ol>
    ${passo === 1 ? `<form data-form="pa-senha" class="lista-form"><label class="campo"><span>Crie a sua senha (8 ou mais caracteres)</span><input class="entrada" name="nova" type="password" minlength="8" required autocomplete="new-password" autofocus></label>
      <button class="botao primario" type="submit">Continuar</button></form>`
    : formCanal("pa-canal", "Criar meu canal")}
  </div></div>`;
}
async function recarregarCanais() { estado.canais = await api("/api/canais"); }
// ------------------------------------------------------------------ entrar com Google / Microsoft / GitHub (OAuth + PKCE; o segredo fica no servidor)
const LOGO_SOCIAL = {
  google: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.4 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z"/><path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4z"/><path fill="#EA4335" d="M12 4.6c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 6.6 9 4.6 12 4.6z"/></svg>',
  microsoft: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F25022" d="M1 1h10.5v10.5H1z"/><path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z"/><path fill="#00A4EF" d="M1 12.5h10.5V23H1z"/><path fill="#FFB900" d="M12.5 12.5H23V23H12.5z"/></svg>',
  github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z"/></svg>',
};
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let _provedores = null;
async function provedoresSociais() {
  if (!WEB || (!relay.canal && !nuvem.base)) return [];
  if (_provedores) return _provedores;
  try { _provedores = await api("/api/dassh/login-social"); } catch { _provedores = []; }
  return _provedores;
}
async function irParaSocial(prov, modo) {
  const p = (await provedoresSociais()).find((x) => x.id === prov); if (!p) return;
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48))), state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const redirect = location.origin + location.pathname;
  sessionStorage.setItem("dassh-oauth", JSON.stringify({ prov, verifier, state, modo, redirect }));
  location.href = `${p.auth}?${new URLSearchParams({ client_id: p.client_id, response_type: "code", redirect_uri: redirect, scope: p.escopo, state, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account" })}`;
}
async function voltaDoSocial() {   // o provedor devolveu ?code=…&state=…
  const q = new URLSearchParams(location.search); if (!q.get("code")) return;
  const s = JSON.parse(sessionStorage.getItem("dassh-oauth") || "null");
  history.replaceState(null, "", location.pathname + location.hash); sessionStorage.removeItem("dassh-oauth");
  if (!s || s.state !== q.get("state")) { toast("Login social cancelado ou vencido. Tente de novo.", "erro"); return; }
  const corpo = { code: q.get("code"), verifier: s.verifier, redirect: s.redirect };
  try {
    if (s.modo === "vincular") { const r = await api(`/api/dassh/vincular/${s.prov}`, { metodo: "POST", corpo }); toast(`Conta ${r.email || s.prov} vinculada.`); location.hash = "#/ajustes"; }
    else { const r = await api(`/api/dassh/login-social/${s.prov}`, { metodo: "POST", corpo }); localStorage.setItem("dassh-token", r.token); localStorage.setItem("dassh-ultimo", s.prov); }
  } catch (e) { toast(e.message, "erro"); }
}
async function parearPeloLink() {
  if (!WEB || !location.hash.includes("codigo=")) return;
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.get("relay") && q.get("chave")) {   // pareamento pelo agente: canal e chave só existem neste aparelho
    history.replaceState(null, "", location.pathname);
    localStorage.setItem("dassh-relay", q.get("relay")); localStorage.setItem("dassh-relay-chave", q.get("chave")); localStorage.removeItem("dassh-servidor");
    try {
      const r = await api("/api/dassh/parear/trocar", { metodo: "POST", corpo: { codigo: q.get("codigo") || "", aparelho: navigator.userAgent.slice(0, 80) } });
      localStorage.setItem("dassh-token", r.token); toast("Aparelho conectado ao seu Estúdio.");
    } catch (e) { toast(e.message, "erro"); }
    return;
  }
  const base = (q.get("servidor") || "").replace(/\/+$/, ""), codigo = q.get("codigo") || "";
  history.replaceState(null, "", location.pathname);   // o código some da barra de endereço e do histórico
  if (!ENDERECO_OK.test(base)) return;
  localStorage.setItem("dassh-servidor", base);
  try {
    const r = await api("/api/dassh/parear/trocar", { metodo: "POST", corpo: { codigo, aparelho: navigator.userAgent.slice(0, 80) } });
    nuvem.guardar(base, r); toast("Aparelho conectado ao seu Estúdio.");
  } catch (e) { toast(e.message, "erro"); }
}
setTimeout(() => { acompanhar.rodar(); guardado.sincronizar(); }, 4000);   // retoma o aviso de edições depois do login
// ---------- Abertura rápida: servidor.json guardado, retransmissor conectado junto com a página, cópia na tela na hora
const DIR_GUARDADO = "dassh-diretorio";
function diretorioGuardado() {
  try {
    const d = JSON.parse(localStorage.getItem(DIR_GUARDADO) || "null");
    if (!d || typeof d !== "object") return null;
    if (d.pub && d.pub !== localStorage.getItem("dassh-pub-fixada")) return null;   // só vale a cópia que bate com a chave já fixada (TOFU)
    return d;
  } catch { return null; }
}
async function buscarDiretorio() {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
  try { const r = await fetch("dassh/servidor.json", { cache: "no-cache", signal: ctl.signal }); const d = await r.json(); return d && typeof d === "object" ? d : null; }
  catch { return null; } finally { clearTimeout(t); }
}
async function verTelaCriacao(tela) {   // módulo à parte; pelo computador do Estúdio, com a entrada que a pessoa já tem
  tela.innerHTML = esqueleto(4, 60);
  const { verCriacao, peloPainel } = await import("./criacao.js?v=4");
  const nuvem = localStorage.getItem("dassh-modo-nuvem") === "1" ? await import(NUVEM_MODULOS + "nuvem-dados.js") : peloPainel(api);
  return verCriacao(tela, { nuvem, canais: estado.canais, escopo: estado.escopo, toast });
}
const esqueletoDeAbertura = () => `<div class="boas-vindas"><div class="bv-cartao" aria-busy="true"><div class="marca viva">${simbolo()}<div><b>DASSH</b><small>ESTÚDIO</small></div></div>
  <div class="esqueleto" style="height:22px;margin:20px 0 10px"></div><div class="esqueleto" style="height:14px;width:70%"></div><div class="esqueleto" style="height:44px;margin-top:18px"></div>
  <p class="mudo peq" role="status">Atualizando…</p></div></div>`;
const horaCurta = (t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const faixaAbertura = {   // aviso discreto no topo: "Atualizando…", erro com "Tentar de novo" ou "Há dados novos"
  _el() { let b = document.getElementById("faixa-abertura"); if (!b) { b = document.createElement("div"); b.id = "faixa-abertura"; b.setAttribute("role", "status"); b.setAttribute("aria-live", "polite"); document.body.prepend(b); } return b; },
  atualizando(t) { this._el().innerHTML = `<span class="ponto"></span><div>Atualizando…${t ? ` Os dados na tela são de ${horaCurta(t)}.` : ""}</div>`; },
  erro(motivo, t) { const b = this._el(); b.classList.add("erro"); b.innerHTML = `<span class="ponto"></span><div><b>Não consegui atualizar.</b> ${esc(motivo)}${t ? ` Você vê os dados de ${horaCurta(t)}.` : ""}</div><button class="botao peq primario" data-acao="tentar-de-novo">Tentar de novo</button>`; },
  novidade() { const b = this._el(); b.classList.remove("erro"); b.innerHTML = `<span class="ponto"></span><div>Há dados novos.</div><button class="botao peq primario" data-acao="atualizar-tela">Atualizar a tela</button>`; },
  tirar() { document.getElementById("faixa-abertura")?.remove(); },
};
function escopoInicial() {
  const pref = estado.eu.preferencias?.canal;
  estado.escopo = pref && estado.canais.some((c) => c.id === pref) ? pref : "todos";
  if (estado.eu.papel === "gravador") {   // acesso só de gravação (filho, tutor): abre direto no Gameplay, nada mais carrega
    if (estado.canais.length === 1) estado.escopo = estado.canais[0].id;
    if (!ROTAS_GRAVADOR.includes(rotaAtual())) history.replaceState(null, "", location.pathname + location.search + "#/gameplay");
  }
}
let _primeiraAbertura = true;
async function iniciar() {
  try { await abrirEstudio(); } finally { arranque.encerrar(); }
}
let emPilotoYT=false;
async function abrirPilotoYT(){
  emPilotoYT=true;
  app.innerHTML='<main class="conteudo" role="status">Consultando o Estúdio. Mantenha esta aba aberta.</main>';
  const d=await import(NUVEM_MODULOS+"nuvem-dados.js?v=yt1");
  let mensagem, canais=[];
  try{
    mensagem=await d.pilotoYT();
    if(mensagem===null)return;
  }catch(e){mensagem=e.message;}
  try{
    if(await d.chamar("papel",{})==="dono")canais=await d.canais();
    else mensagem="Entre com a conta do titular do Estúdio.";
  }catch{mensagem=mensagem+" Confira a entrada no Estúdio.";}
  history.replaceState(null,"",location.pathname+"?nuvem=youtube");
  app.innerHTML=`<main class="conteudo" id="tela" style="max-width:960px;margin:auto;padding:24px 16px">
    <section class="secao"><div class="secao-topo"><h2>YouTube · Atualização pontual</h2></div>
    <p class="painel pad" role="status">${esc(mensagem)}</p>
    <p>Atualiza totais do canal e até 400 dias de histórico. A autorização vale para esta leitura. A coleta automática continua separada.</p>
    <div class="linha-acoes"><a class="botao peq" href="/estudio/app/">Voltar ao Estúdio</a>
    ${canais.length?"":'<a class="botao peq" href="?nuvem=youtube">Tentar novamente</a>'}</div>
    <div class="canais">${canais.map(c=>`<article class="painel canal"><div class="canal-topo"><b>${esc(c.nome)}</b></div><div class="conexao"><span>${esc(c.handle)}</span><button class="botao peq primario" data-acao="conectar-yt" data-canal="${esc(c.id)}">Reconectar YouTube</button></div></article>`).join("")}</div></section></main>`;
}
async function abrirEstudio() {
  const ytq=new URLSearchParams(location.search);
  if(WEB && (ytq.get("nuvem")==="youtube" || (sessionStorage.getItem("dassh-yt-piloto") && (ytq.has("code")||ytq.has("error")||location.hash.includes("error=")))))return abrirPilotoYT();
  const abertura = _primeiraAbertura; _primeiraAbertura = false;
  const q = new URLSearchParams(location.search);
  const pareando = location.hash.includes("codigo=") || !!q.get("code");
  const modoNuvem = localStorage.getItem("dassh-modo-nuvem") === "1" || q.has("nuvem");
  const rapido = abertura && WEB && !modoNuvem && !pareando && !!nuvem.token;   // aparelho já entrou antes: dá para mostrar a cópia
  if (!estado.eu) app.innerHTML = esqueletoDeAbertura();   // nunca tela em branco
  // 1) servidor.json: usa a cópia do aparelho já e confere a nova em paralelo; o retransmissor conecta enquanto isso
  let guardado = null;
  if (WEB && !DIRETORIO) { guardado = diretorioGuardado(); if (guardado) DIRETORIO = guardado; }
  const buscaDir = WEB && (!DIRETORIO || guardado) ? buscarDiretorio() : null;
  if (WEB && !pareando && relay.canal) relay.conectar().catch(() => {});
  // 2) cópia guardada na tela (menos de 1 s)
  let pintado = false, tCopia = null;
  if (rapido) {
    arranque.ativo = true;
    const [e, c] = await Promise.all([offline.ler("/api/eu"), offline.ler("/api/canais")]);
    if (e?.v && typeof e.v === "object" && !e.v.trocar_senha && Array.isArray(c?.v)) {
      estado.eu = e.v; estado.canais = c.v; escopoInicial(); pintado = true; tCopia = Math.min(e.t, c.t);
      faixaAbertura.atualizando(tCopia);
      if (estado.eu.papel !== "gravador") carregarPulso().then(atualizarBadges).catch(() => {});
      ir();
    }
  }
  // 3) servidor.json novo: a regra TOFU é a de sempre (chave diferente da fixada = para e pede conferência)
  if (buscaDir) {
    const novo = await buscaDir;
    if (novo) {
      if (novo.pub) {
        const fixada = localStorage.getItem("dassh-pub-fixada");
        if (!fixada) localStorage.setItem("dassh-pub-fixada", novo.pub);
        else if (fixada !== novo.pub) { relay.cli?.end(true); faixaAbertura.tirar(); await telaChaveTrocada(novo.pub); return; }
      }
      localStorage.setItem(DIR_GUARDADO, JSON.stringify(novo));
      const trocouCanal = !!guardado && guardado.relay !== novo.relay && !localStorage.getItem("dassh-relay");
      DIRETORIO = novo;
      if (trocouCanal) { location.reload(); return; }   // outro retransmissor: recomeça já com o servidor.json novo guardado
      if (WEB && !pareando && relay.canal) relay.conectar().catch(() => {});
    } else if (!DIRETORIO) DIRETORIO = {};
  }
  await parearPeloLink();
  try { await nuvemPreparar(); } catch (e) { console.warn("modo nuvem:", e.message); }
  await voltaDoSocial();
  // 4) /api/eu, primeiro-acesso e canais em paralelo (um pedido só por caminho)
  const buscar = (c) => (localStorage.getItem("dassh-modo-nuvem") === "1" ? api(c) : arranque.rede(c));
  const rEu = buscar("/api/eu"), rPa = buscar("/api/dassh/primeiro-acesso"), rCan = buscar("/api/canais");
  rEu.catch(() => {}); rPa.catch(() => {}); rCan.catch(() => {});
  const falhou = (e) => {
    if (e.status === 401) { faixaAbertura.tirar(); return; }   // a tela de entrar já foi desenhada
    if (pintado) { faixaAbertura.erro(e.message, tCopia); return; }   // a cópia guardada continua visível
    faixaAbertura.tirar();
    app.innerHTML = `<div class="boas-vindas"><div class="bv-cartao"><div class="marca">${simbolo()}<div><b>DASSH</b><small>ESTÚDIO</small></div></div>
      <h1>Não consegui falar com o seu Estúdio</h1><p class="mudo">${esc(e.message)}</p>
      <div class="linha-acoes"><button class="botao primario" data-acao="tentar-de-novo">Tentar de novo</button>${WEB ? '<button class="botao fantasma" data-acao="esquecer-servidor">Entrar em outro servidor</button>' : ""}</div></div></div>`;
  };
  let eu;
  try { eu = await rEu; } catch (e) { falhou(e); return; }
  if (offline.ativo) offline.marcar(false);
  if (eu.trocar_senha) { faixaAbertura.tirar(); estado.eu = eu; desenharEntrada(true); return; }
  const pa = await rPa.catch(() => ({ pendente: false }));
  if (pa.pendente) { faixaAbertura.tirar(); estado.eu = eu; desenharBoasVindas(pa); return; }
  let canais;
  try { canais = await rCan; } catch (e) { falhou(e); return; }
  // 5) aplica só o que mudou
  const cascaMudou = pintado && (JSON.stringify(eu) !== JSON.stringify(estado.eu) || JSON.stringify(canais) !== JSON.stringify(estado.canais));
  estado.eu = eu; estado.canais = canais;
  if (!pintado || (estado.escopo !== "todos" && !canais.some((c) => c.id === estado.escopo)) || eu.papel === "gravador") escopoInicial();
  const gravador = eu.papel === "gravador";
  if (!pintado) {
    if (!gravador) carregarPulso().then(atualizarBadges).catch(() => {});
    ir();
  }
  await arranque.assentar();   // espera a confirmação dos pedidos que as telas fizeram com a cópia
  if (pintado && (cascaMudou || arranque.mudou)) {
    const digitando = !!document.querySelector("#tela input:focus, #tela textarea:focus, #tela select:focus, .folha, dialog[open]");
    if (digitando) faixaAbertura.novidade();   // não rouba a tela de quem está digitando
    else { faixaAbertura.tirar(); invalidar(); await ir(cascaMudou); if (!gravador) carregarPulso().then(atualizarBadges).catch(() => {}); }
  } else faixaAbertura.tirar();
  if (gravador) return;
  const compartilhado = location.hash === "#compartilhado";   // veio do Compartilhar do celular (CapCut etc.)
  if (compartilhado) history.replaceState(null, "", location.pathname + location.search);
  if (compartilhado) lerCompartilhado().then((item) => abrirNovoPost(item));
  checkupDeEntrada();
  setInterval(() => { if (document.visibilityState === "visible") carregarPulso(true).then(atualizarBadges).catch(() => {}); }, 120000);
}
// capa que não existe (corte sem capa, arquivo apagado): no lugar da imagem quebrada, um quadro neutro com o ícone de vídeo
document.addEventListener("loadedmetadata", (e) => {
  const v = e.target;
  if (v?.tagName === "VIDEO" && v.parentElement?.classList.contains("midia")) v.parentElement.classList.toggle("horizontal", v.videoWidth > v.videoHeight);
}, true);
document.addEventListener("error", (e) => {
  const im = e.target;
  if (im?.tagName !== "IMG" || !im.closest(".mini") || im.dataset.semCapa) return;
  im.dataset.semCapa = "1"; im.removeAttribute("src");
  im.insertAdjacentHTML("afterend", `<span class="sem-capa" aria-hidden="true">${ic("play")}</span>`); im.hidden = true;
}, true);
if (localStorage.getItem("dassh-teste") === "1") Object.assign(window, { envioVivo, estado });   // só nos testes de ponta a ponta
iniciar();

// Importar CSV do fluxo de caixa (lido no navegador; só o texto vai, cifrado, ao seu servidor)
document.addEventListener("change", async (e) => {
  const inp = e.target.closest("[data-acao-arquivo='caixa-csv']");
  if (!inp || !inp.files?.[0]) return;
  try {
    const r = await api("/api/dassh/caixa/importar", { metodo: "POST", corpo: { csv: await inp.files[0].text() } });
    toast(`${r.importados} lançamento(s) importado(s)` + (r.erros.length ? `; ${r.erros.length} com erro: ${r.erros[0]}` : "."), r.erros.length ? "erro" : undefined);
    ir(true);
  } catch (err) { toast(err.message, "erro"); }
  inp.value = "";
});
