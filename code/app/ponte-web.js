// Ponte web: roda a interface REAL do DASSH Code (index.html + app.js) no navegador, como observador de uma sessão
// compartilhada. Substitui o backend Python (window.pywebview.api) pelo protocolo dassh/v2 (o mesmo do compartilhar.py):
// cada código = um tópico próprio (sessões independentes); vários observadores por sessão, cada um aprovado pelo dono.
// Nada do computador de quem compartilha (cofre, outras abas, pastas, WhatsApp) é exposto: só o shell compartilhado.
// Bibliotecas locais (sem CDN): ver app/vendor/VERSOES.md. O mqtt.js (global `mqtt`) vem de app/vendor/mqtt.min.js.
// Cuidado: o ao-vivo.html fixa o hash (integrity) deste arquivo: mudou aqui, recalcule lá. Dono antigo publica sem assinatura em .../h.
import { x25519, scryptAsync, hkdf, sha256 } from "./vendor/noble/index.js";
import { ed25519 } from "./vendor/noble/curves/ed25519.js";

const SERVIDORES = ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const te = new TextEncoder(), td = new TextDecoder();
const b64 = (u) => btoa(String.fromCharCode(...u));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hex = (u) => [...u].map((x) => x.toString(16).padStart(2, "0")).join("");
const lsGet = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

async function fluxo(dados, Stream) {
  return new Uint8Array(await new Response(new Blob([dados]).stream().pipeThrough(new Stream("deflate"))).arrayBuffer());
}
// Protocolo v2: preenchimento (padding) do pacote cifrado em blocos de 256 bytes.
const BLOCO = 256, HDR = 28, PAD_MAX = 16 * 1024;
async function comprimirPad(texto, pad) {
  const base = await fluxo(te.encode(texto), CompressionStream);
  if (!pad || base.length > PAD_MAX) return base;
  const alvo = Math.ceil((base.length + HDR) / BLOCO) * BLOCO - HDR;
  if (base.length === alvo) return base;
  const cab = texto.slice(0, -1) + ',"pad":"';
  const lixo = b64(crypto.getRandomValues(new Uint8Array(2 * (alvo + BLOCO - base.length) + 96)));
  const comp = (n) => fluxo(te.encode(cab + lixo.slice(0, n) + '"}'), CompressionStream);
  for (const meta of [alvo, alvo + BLOCO]) {   // se o tamanho exato do bloco não existir (salto de bytes), tenta o bloco seguinte
    let lo = 0, hi = lixo.length;
    if ((await comp(hi)).length < meta) continue;
    while (lo < hi) { const m = (lo + hi) >> 1; if ((await comp(m)).length >= meta) hi = m; else lo = m + 1; }
    for (let n = Math.max(0, lo - 6); n <= Math.min(lixo.length, lo + 6); n++) { const c = await comp(n); if (c.length === meta) return c; }
  }
  return base;
}
async function cifrar(chave, obj, aad, pad) {
  const k = await crypto.subtle.importKey("raw", chave, "AES-GCM", false, ["encrypt"]);
  const n = crypto.getRandomValues(new Uint8Array(12));
  const par = { name: "AES-GCM", iv: n }; if (aad) par.additionalData = aad;
  const c = new Uint8Array(await crypto.subtle.encrypt(par, k, await comprimirPad(JSON.stringify(obj), pad)));
  const out = new Uint8Array(12 + c.length); out.set(n); out.set(c, 12); return out;
}
const topicoV2 = (portaria) => "dassh/v2/" + hex(hkdf(sha256, portaria, undefined, te.encode("dassh-topico-v2"), 32)).slice(0, 40);
const aadDe = (topico, de, dir) => te.encode(topico + "|" + de + "|" + dir);
// Anti-replay (seq/ts por remetente): janela deslizante de 64; depois que o remetente mandou `seq`, sem `seq` não passa.
const JANELA_TS = 120000, JANELA_SEQ = 64n, SALTO_SEQ = 100000;
class Janela {
  constructor() { this.max = 0; this.mask = 0n; }
  aceitar(seq) {
    if (!Number.isSafeInteger(seq) || seq < 1) return false;
    if (seq > this.max) {
      const d = seq - this.max;
      if (this.max && d > SALTO_SEQ) return false;
      this.mask = BigInt(d) < JANELA_SEQ ? ((this.mask << BigInt(d)) | 1n) & ((1n << JANELA_SEQ) - 1n) : 1n;
      this.max = seq; return true;
    }
    const d = BigInt(this.max - seq);
    if (d >= JANELA_SEQ || (this.mask & (1n << d))) return false;
    this.mask |= 1n << d; return true;
  }
}
class Rastreio {
  constructor() { this.janelas = new Map(); this.exige = new Set(); }
  validar(quem, msg) {
    if (!("seq" in msg)) return !this.exige.has(quem);
    if (typeof msg.ts !== "number" || !Number.isFinite(msg.ts) || Math.abs(Date.now() - msg.ts) > JANELA_TS) return false;
    let j = this.janelas.get(quem); if (!j) this.janelas.set(quem, j = new Janela());
    if (!j.aceitar(msg.seq)) return false;
    this.exige.add(quem); return true;
  }
}
// Limites (defesa contra "bomba de descompressão" e mensagens absurdas vindas de quem tem a chave)
const MAX_BLOB = 2 ** 20, MAX_TXT = 4 * 2 ** 20;
async function descomprimir(dados) {
  const rd = new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate"))).body.getReader();
  const partes = []; let total = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    total += value.length;
    if (total > MAX_TXT) { rd.cancel().catch(() => {}); throw new Error("mensagem grande demais"); }
    partes.push(value);
  }
  const out = new Uint8Array(total); let o = 0; for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
}
async function decifrar(chave, blob, aad) {
  if (blob.length < 29 || blob.length > MAX_BLOB) throw new Error("tamanho inválido");
  const k = await crypto.subtle.importKey("raw", chave, "AES-GCM", false, ["decrypt"]);
  const par = { name: "AES-GCM", iv: blob.slice(0, 12) }; if (aad) par.additionalData = aad;
  const p = await crypto.subtle.decrypt(par, k, blob.slice(12));
  return JSON.parse(td.decode(await descomprimir(new Uint8Array(p))));
}
// Assinatura do dono (igual a ChaveDoDono em compartilhar_cifra.py): K é a mesma para todos os aprovados, então tudo que o dono
// publica em .../a vem como chave pública (32) + assinatura Ed25519 (64) + pacote cifrado. O link traz a impressão da chave.
const ASSINATURA = 96;
class ChaveDoDono {
  constructor(topico, esperada) { Object.assign(this, { topico, esperada: esperada || "", pub: "", seq: 0 }); }
  get exigida() { return !!(this.pub || this.esperada); }   // daí em diante, nada sem assinatura é aceito
  abrir(quadro) {
    const pub = quadro.subarray(0, 32), blob = quadro.subarray(ASSINATURA), h = hex(pub);
    if ((this.pub && h !== this.pub) || (this.esperada && hex(sha256(pub)).slice(0, 32) !== this.esperada)) return null;
    const antes = te.encode("dassh-dono|" + this.topico + "|"), m = new Uint8Array(antes.length + blob.length);
    m.set(antes); m.set(blob, antes.length);
    try { return ed25519.verify(quadro.subarray(32, ASSINATURA), m, pub) ? { pub: h, blob } : null; } catch { return null; }
  }
  emOrdem(msg) {   // só vale o que for mais novo que o último: não dá para repetir nem trocar de ordem
    const { seq, ts } = msg;
    if (!Number.isSafeInteger(seq) || !Number.isFinite(ts) || Math.abs(Date.now() - ts) > JANELA_TS || seq <= this.seq) return false;
    if (this.exigida) this.seq = seq;
    return true;
  }
  fixar(pub, seq) { this.pub = pub; this.seq = Math.max(this.seq, seq); }
}
// Dados que vêm do dono/colegas nunca entram na página sem passar por aqui (o app.js monta HTML com ids/nomes).
const idOk = (s) => typeof s === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(s);
const limpa = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g, "").slice(0, n);
const hora = (n) => typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
function estadoSeguro(m) {
  const lista = Array.isArray(m.participantes) ? m.participantes.slice(0, 64) : [];
  return {
    t: "estado", codigo: limpa(m.codigo, 20), servidor: limpa(m.servidor, 100),
    controle: m.controle === "host" || idOk(m.controle) ? m.controle : "host",
    participantes: lista.filter((p) => p && (p.id === "host" || idOk(p.id))).map((p) => ({
      id: p.id, nome: limpa(p.nome, 40), papel: p.papel === "dono" ? "dono" : "convidado", ativo: p.ativo === true, desde: hora(p.desde) })),
    agora: hora(m.agora),   // relógio do dono: a diferença até "desde"/"inicio" é o tempo de verdade
    aba: m.aba && typeof m.aba === "object" ? { inicio: hora(m.aba.inicio), gravando: m.aba.gravando === true, ativa: m.aba.ativa === true,
      tipo: limpa(m.aba.tipo, 20), alvo: limpa(m.aba.alvo, 60), nome: limpa(m.aba.nome, 60) } : undefined,
    chat_modo: m.chat_modo && typeof m.chat_modo === "object" ? { agora: m.chat_modo.agora === "publico" ? "publico" : "conversa",
      pausado: m.chat_modo.pausado === true, intervalo: Math.min(60, Math.max(0, +m.chat_modo.intervalo || 0)) } : undefined,
  };
}
const semZeros = (u) => u.some((x) => x !== 0);
// 💬 chat por aba (t:"chat" / t:"chat_hist", mesmo canal cifrado e mesma janela anti-replay; ver compartilhar.py)
const CHAT_MAX = 1000, CHAT_HIST = 100;
const textoChat = (s) => {
  if (typeof s !== "string" || s.length > CHAT_MAX * 2) return null;
  const t = s.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/[‎‏‪-‮⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
  return t && t.length <= CHAT_MAX ? t : null;
};
function itemChat(m) {
  if (!m || typeof m !== "object") return null;
  const txt = textoChat(m.txt);
  if (!txt || !idOk(m.mid) || !(m.quem === "host" || idOk(m.quem)) || typeof m.hora !== "number" || !Number.isFinite(m.hora)) return null;
  const it = { mid: m.mid, quem: m.quem, nome: (textoChat(m.nome) || "Convidado").slice(0, 40), txt, hora: Math.trunc(m.hora) };
  if (typeof m.cm === "string" && /^[A-Za-z0-9_-]{1,16}$/.test(m.cm)) it.cm = m.cm;
  if (m.pub === 1 || m.pub === true) it.pub = 1;
  return it;
}

// prova de que tenho o passe, presa à minha chave: quem copiar o pedido não entra com ela (igual a compartilhar.py, prova_passe)
async function provaPasse(passe, id, pub) {
  const k = await crypto.subtle.importKey("raw", passe, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC", k, Uint8Array.from([...te.encode("dassh-guia|" + id + "|"), ...pub]))));
}
const PEDIDO_VALE = 180000, SEM_RESPOSTA = 90000, MAX_IN = 4096, MSG_VENCIDO = "O pedido venceu. Peça de novo.";
const SEM_SINAL_FIM = 40000;   // o dono dá sinal a cada 8 s; sem nenhum por 40 s a sessão acabou e a tela dela não pode continuar aberta
class Convidado {
  constructor(sid, codigo, nome, passe, impressao) {
    this.passe = passe || "";   // guia extra que o dono abriu para quem já estava com ele: uso único
    this.impressao = impressao || "";   // chave do dono esperada (do link ou da oferta da guia)
    Object.assign(this, { sid, codigo, nome, k: null, wrap: null, geracao: -1, recebido: false, seq: 0, clientes: [], todos: [], vistos: new Set(),
      rastro: new Rastreio(), vivo: true, controle: false, chat: [], mids: new Set(), cm: 0 });
  }
  async iniciar() {
    this.portaria = await scryptAsync(te.encode(this.codigo), te.encode("dassh-share-v1"), { N: 2 ** 15, r: 8, p: 1, dkLen: 32 });
    this.topico2 = topicoV2(this.portaria);
    this.dono = new ChaveDoDono(this.topico2, this.impressao);
    this.priv = x25519.utils.randomPrivateKey();
    this.id = hex(crypto.getRandomValues(new Uint8Array(5)));
    await Promise.any(SERVIDORES.map((url) => new Promise((ok, falha) => {
      const c = mqtt.connect(url, { clientId: "dassh-web-" + hex(crypto.getRandomValues(new Uint8Array(6))), reconnectPeriod: 2000, connectTimeout: 12000 });
      this.todos.push(c);
      c.on("connect", () => {
        c.subscribe([this.topico2 + "/a", this.topico2 + "/h"], { qos: 1 });   // /h: dono com o programa antigo, sem assinatura
        if (!this.clientes.includes(c)) this.clientes.push(c); ok();
      });
      // uma de cada vez, na ordem em que chegam: a primeira tela vem colada na aprovação e só abre com a chave que veio nela
      c.on("message", (t, m) => { const b = new Uint8Array(m); this.vez = (this.vez || Promise.resolve()).then(() => this.receber(b, t)).catch(() => {}); });
      c.on("error", falha); setTimeout(() => falha(new Error("tempo")), 13000);
    }))).catch(() => { throw new Error("Sem acesso ao servidor de compartilhamento (internet/firewall)."); });
    const ent = { t: "entrar", id: this.id, nome: this.nome, pub: b64(x25519.getPublicKey(this.priv)), v: 2, ts: Date.now(), guias: 1 };
    if (this.passe) ent.prova = await provaPasse(unb64(this.passe), this.id, x25519.getPublicKey(this.priv));
    const blob = await cifrar(this.portaria, ent, aadDe(this.topico2, "-", "c"), true);
    this.publicar(this.topico2 + "/c", Uint8Array.from([0, ...blob]));
    const inicio = Date.now(); let antes = inicio;
    this.timer = setInterval(() => {
      if (!this.vivo) return;
      const agora = Date.now();
      if (agora - antes > 15000 && !this.tolerou) { this.tolerou = true; this.sinal = Math.max(this.sinal, agora - SEM_SINAL_FIM + 20000); }   // o aparelho dormiu: uma vez, dá tempo de o sinal voltar
      antes = agora;
      if (this.k && agora - this.sinal > SEM_SINAL_FIM) this.fim("A sessão terminou ou quem compartilhou ficou sem conexão.");
      else if (this.k) this.enviar({ t: "ping" });
      else if (agora - inicio > (this.recebido ? PEDIDO_VALE + 10000 : SEM_RESPOSTA))
        this.fim(this.recebido ? MSG_VENCIDO : "O dono da sessão não respondeu ao pedido de entrada.");
    }, 5000);
  }
  publicar(topico, blob) { for (const c of this.clientes) if (c.connected) c.publish(topico, blob, { qos: 1, retain: false }); }
  async enviar(obj) {
    if (!this.k) return;
    const m = { ...obj, id: this.id, v: 2, de: this.id, seq: ++this.seq, ts: Date.now() };
    // chave por-convidado (wrap) + remetente autenticado (AAD): a K compartilhada não basta para se passar por mim
    const idb = te.encode(this.id), c = await cifrar(this.wrap, m, aadDe(this.topico2, this.id, "c"), true);
    this.publicar(this.topico2 + "/c", Uint8Array.from([1, idb.length, ...idb, ...c]));
  }
  async digitar(txt) {   // colagem grande vai em partes, uma depois da outra: o dono recusa mensagem acima do limite
    const t = Array.from(txt);
    for (let i = 0; i < t.length; i += MAX_IN / 2) await this.enviar({ t: "in", d: t.slice(i, i + MAX_IN / 2).join("") });
  }
  async receber(blob, topico) {
    if (!this.vivo || !(blob.length >= 29 && blob.length <= MAX_BLOB + ASSINATURA)) return;
    const assinado = topico === this.topico2 + "/a";
    if (!assinado && (topico !== this.topico2 + "/h" || this.dono.exigida)) return;
    let chave = "";
    if (assinado) { const aberto = this.dono.abrir(blob); if (!aberto) return; ({ pub: chave, blob } = aberto); }
    const nonce = hex(blob.subarray(0, 12));
    if (this.vistos.has(nonce)) return;                       // repetição exata (replay/duplicata do broker): descarta
    // A origem da mensagem define o que ela pode fazer: a chave de "portaria" (derivada do código) só vale para
    // aprovado/negado/rechave/recebido endereçados a MIM; o conteúdo da sessão (tela/estado/fim) só vale se vier cifrado com a chave K.
    let msg = null, viaK = false;
    if (this.k) { msg = await decifrar(this.k, blob).catch(() => null); viaK = !!msg; }
    if (!msg) msg = await decifrar(this.portaria, blob).catch(() => null);
    if (!msg || typeof msg !== "object") return;
    this.vistos.add(nonce); if (this.vistos.size > 5000) this.vistos.delete(this.vistos.values().next().value);
    const t = msg.t;
    if (!viaK && msg.para !== this.id) return;                // portaria: sempre endereçada a este convidado
    if (assinado && !this.dono.emOrdem(msg)) return;
    if (!viaK) {
      if (t === "recebido") this.recebido = true;
      else if (t === "aprovado" && !this.k) {
        const hpub = unb64(String(msg.hpub));
        if (hpub.length !== 32) return;
        const seg = x25519.getSharedSecret(this.priv, hpub);
        if (!semZeros(seg)) return;
        const wrap = hkdf(sha256, seg, undefined, te.encode("dassh-share-wrap"), 32);
        const dentro = await decifrar(wrap, unb64(String(msg.k)));
        const k = unb64(String(dentro.k));
        if (k.length !== 32) return;
        if (chave) this.dono.fixar(chave, msg.seq);
        this.wrap = wrap; this.k = k; this.sinal = Date.now();
        this.geracao = Number.isSafeInteger(dentro.g) ? dentro.g : 0;
        window.onShare(this.sid, "aprovado", {});
      } else if (t === "rechave" && this.wrap && this.k) {
        const dentro = await decifrar(this.wrap, unb64(String(msg.k)));
        const g = dentro.g;
        if (Number.isSafeInteger(g) && g <= this.geracao) return;   // rechave antiga reenviada: ignora
        const k = unb64(String(dentro.k));
        if (k.length === 32) { this.k = k; if (Number.isSafeInteger(g)) this.geracao = g; }
      } else if (t === "negado" && !this.k) this.fim(msg.motivo === "vencido" ? MSG_VENCIDO : "O dono da sessão recusou a entrada.");
      return;
    }
    if (msg.para !== undefined && msg.para !== this.id) return;
    if ("de" in msg && msg.de !== "host") return;
    if (!assinado && !this.rastro.validar("host", msg)) return; // seq/ts: replay, fora da janela ou relógio muito diferente
    this.sinal = Date.now(); this.tolerou = false;
    const texto = typeof msg.d === "string" && msg.d.length <= MAX_TXT ? msg.d : "";
    if (t === "out") window.termWrite(this.sid, texto);
    else if (t === "snap") window.termWrite(this.sid, "\x1bc" + texto);
    else if (t === "estado") { const e = estadoSeguro(msg); this.controle = e.controle === this.id; window.onShare(this.sid, "estado", { ...e, eu: this.id }); }
    else if (t === "guia" && msg.para === this.id && this.wrap) {
      const d = await decifrar(this.wrap, unb64(String(msg.c))), codigo = String(d.codigo || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      const fp = /^[0-9a-f]{32}$/.test(d.fp) ? "." + d.fp : "";
      if (codigo.length === 12 && unb64(String(d.passe)).length === 24) window.onShare(this.sid, "guia", { codigo, passe: d.passe + fp, nome: limpa(d.nome, 60) });
    }
    else if (t === "fim") this.fim(msg.motivo === "removido" ? "Quem compartilhou removeu você da sessão." : "Quem compartilhou encerrou a sessão.");
    else if (t === "chat") { const it = this.chatNovo(msg); if (it) window.onShare(this.sid, "chat", it); }
    else if (t === "chat_hist" && msg.para === this.id && Array.isArray(msg.itens)) {
      const itens = msg.itens.slice(0, CHAT_HIST).map((m) => this.chatNovo(m)).filter(Boolean);
      if (itens.length) window.onShare(this.sid, "chat_hist", { itens });
    }
    else if (t === "chat_ocultar" && Array.isArray(msg.mids)) {   // o dono ocultou: sai da tela e do histórico daqui
      const mids = msg.mids.slice(0, 200).filter(idOk);
      this.chat = this.chat.filter((x) => !mids.includes(x.mid));
      if (mids.length) window.onShare(this.sid, "chat_ocultar", { mids });
    }
    else if (t === "chat_nao" && msg.para === this.id && ["ritmo", "pausado", "silenciado"].includes(msg.motivo))
      window.onShare(this.sid, "chat_nao", { cm: typeof msg.cm === "string" ? msg.cm.slice(0, 16) : "", motivo: msg.motivo, espera: +msg.espera || 0 });
  }
  chatNovo(m) {
    const it = itemChat(m);
    if (!it || this.mids.has(it.mid)) return null;              // malformada ou repetida (mesmo mid)
    this.mids.add(it.mid); if (this.mids.size > 2000) this.mids.delete(this.mids.values().next().value);
    it.eu = it.quem === this.id; this.chat.push(it); if (this.chat.length > 200) this.chat.shift();
    return { ...it };
  }
  enviarChat(txt) {
    const t = textoChat(txt);
    if (!t) return { ok: false, erro: `Mensagem vazia ou longa demais (máx. ${CHAT_MAX} caracteres).` };
    if (!this.k || !this.vivo) return { ok: false, erro: "Aguardando o dono aprovar a entrada." };
    const cm = this.id.slice(0, 6) + (++this.cm);
    this.enviar({ t: "chat", txt: t, cm });
    return { ok: true, cm, txt: t };
  }
  fim(motivo) { if (!this.vivo) return; this.fechar(); window.onDesconectado(this.sid, motivo); }
  async fechar(avisar) {
    if (avisar && this.vivo && this.k) try { await this.enviar({ t: "sair" }); } catch {}
    this.vivo = false; clearInterval(this.timer);
    setTimeout(() => this.todos.forEach((c) => { try { c.end(true); } catch {} }), 300);
  }
}

const sessoes = new Map();
let doLink = { codigo: "", impressao: "" };   // o que veio no endereço da página
const SO_NO_APP = { ok: false, erro: "Disponível no DASSH Code instalado. Aqui você acompanha a sessão compartilhada." };
const api = {
  inicial: async () => ({
    cfg: { nome: lsGet("dassh-nome", ""), baud: 9600, tema: lsGet("dassh-tema", "dassh"), conversa: "", limpar_apos: true },
    cofre: [], portas: [], teste: "",
    clientes: { clientes: ["Sessão compartilhada"], atual: "Sessão compartilhada", raiz: "Navegador" },
    evid: { ok: true, visita_nome: "Acompanhamento ao vivo", visita: "", proximo: 0, cliente_nome: "Sessão compartilhada", dados: {} },
  }),
  portas: async () => [],
  evid_status: async () => ({ ok: true, visita_nome: "Acompanhamento ao vivo", visita: "", proximo: 0, cliente_nome: "Sessão compartilhada", dados: {} }),
  fila_status: async () => ({ pendentes: 0, falhas: [], itens: [] }),
  wa_status: async () => ({ ok: false, estado: "fechado" }),
  salvar_pref: async (k, v) => { if (k === "nome") lsSet("dassh-nome", v); if (k === "tema") lsSet("dassh-tema", v); return { ok: true }; },
  conectar: async (sid, tipo, _p, _b, codigo) => {
    if (tipo !== "remoto") return SO_NO_APP;
    const [so, resto] = String(codigo || "").split("#"), cod = so.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const [passe, daGuia] = (resto || "").split(".");
    if (cod.length !== 12) return { ok: false, erro: "Código inválido: são 12 caracteres (ex.: ABCD-EFGH-JKLM)." };
    const c = new Convidado(sid, cod, (window.NOME_WEB || lsGet("dassh-nome", "Convidado")).slice(0, 40), passe,
      daGuia || (doLink.codigo === cod ? doLink.impressao : ""));
    try { await c.iniciar(); } catch (e) { return { ok: false, erro: e.message }; }
    sessoes.set(sid, c);
    return { ok: true, alvo: cod, nome: "Remoto " + cod.replace(/(.{4})(.{4})(.{4})/, "$1-$2-$3") };
  },
  escrever: async (sid, txt) => { const c = sessoes.get(sid); if (c && c.controle) c.digitar(txt); return { ok: true }; },
  share_pedir: async (sid) => { sessoes.get(sid)?.enviar({ t: "pedir" }); return { ok: true }; },
  share_devolver: async (sid) => { sessoes.get(sid)?.enviar({ t: "devolver" }); return { ok: true }; },
  share_chat_enviar: async (sid, txt) => sessoes.get(sid)?.enviarChat(txt) || { ok: false, erro: "Esta aba não está compartilhada." },
  desconectar: async (sid) => { const c = sessoes.get(sid); if (c) { await c.fechar(true); sessoes.delete(sid); } return { ok: true }; },
};
window.pywebview = { api: new Proxy(api, { get: (t, k) => t[k] || (async () => SO_NO_APP) }) };
addEventListener("beforeunload", () => sessoes.forEach((c) => c.fechar(true)));

// sobe o app e já abre a entrada pelo código (do #código na URL ou digitado)
window.dispatchEvent(new Event("pywebviewready"));
document.body.classList.add("web");
// --- fonte do terminal no navegador: a MESMA regra do app (ajustarFonte/calcularFonteTerminal em app.js, pixels CSS) ---
// Não há cálculo próprio aqui: uma fórmula paralela (célula medida com outra assinatura, teto fixo e cache por área)
// deixava a guia remota com fonte maior que a local e a grade 100 × 30 do anfitrião estourando a área.

// --- portão de vidro fosco: o app só aparece depois que quem compartilhou APROVA a entrada ---
const vidro = document.getElementById("vidro"), $v = (s) => vidro.querySelector(s);
const msgV = (t, erro) => { $v("#v-msg").textContent = t || ""; $v("#v-msg").classList.toggle("erro", !!erro); };
let abaRemota = null;
const onShareApp = window.onShare, onDescApp = window.onDesconectado;
window.onShare = (sid, t, d) => {
  onShareApp(sid, t, d);
  if (t === "aprovado") {
    // no celular, quem entra vê o aplicativo inteiro: um balão aponta, uma vez, o botão que deixa só o shell
    if (!vidro.classList.contains("aberto")) setTimeout(() => {
      if (!document.body.classList.contains("term-foco")) LEGENDA.mostrar(document.getElementById("btn-cheia"), "Quer mais espaço? Toque aqui para ver só o shell", 6000);
    }, 1500);
    vidro.classList.add("aberto");
  }
};
window.onDesconectado = (sid, motivo) => {
  onDescApp(sid, motivo);
  const resta = [...abas.values()].find((a) => a.id !== sid && a.conectado && a.tipo === "remoto" && a.share && !a.share.aguardando);
  if (abaRemota && sid === abaRemota.id && resta) { abaRemota = resta; return; }   // ainda há outra guia aberta para esta pessoa: a tela continua
  if (abaRemota && sid === abaRemota.id) {
    abaRemota = null; vidro.classList.remove("aberto"); $v("#v-btn").disabled = false;
    if (!/recusou|não respondeu|venceu/.test(motivo)) { $v("#v-tit").textContent = "Você foi desconectado"; $v("#v-cod").value = ""; document.title = "Sessão encerrada — DASSH Code"; }   // o código morreu com a sessão
    msgV(/recusou/.test(motivo) ? "Quem compartilhou recusou a entrada." :
         /não respondeu/.test(motivo) ? "Sem resposta: confira o código ou peça a quem compartilhou para aprovar." : motivo, true);
  }
};
// O código vem no #fragmento (nunca vai ao servidor nem ao Referer). Depois de lido, é apagado da barra de endereços
// e do histórico (history.replaceState) para não ficar em histórico sincronizado, favoritos nem captura de tela.
// "CÓDIGO.impressão": o campo mostra só o código; a impressão fica na memória e vale enquanto o código digitado for o do link.
const codigoDoHash = () => {
  let c = ""; try { c = decodeURIComponent(location.hash.slice(1)); } catch { c = location.hash.slice(1); }
  if (location.hash) try { history.replaceState(null, "", location.pathname + location.search); } catch {}
  const [codigo, impressao] = c.slice(0, 64).split(".");
  if (codigo) doLink = { codigo: codigo.toUpperCase().replace(/[^A-Z0-9]/g, ""), impressao: /^[0-9a-f]{32}$/.test(impressao) ? impressao : "" };
  return codigo.slice(0, 32);
};
const doEndereco = codigoDoHash();   // lê sempre: a impressão do link vale mesmo se a pessoa já digitou o código
$v("#v-cod").value = $v("#v-cod").value || doEndereco;   // o que a pessoa já digitou enquanto a página abria fica
$v("#v-nome").value = $v("#v-nome").value || lsGet("dassh-nome", "");
addEventListener("hashchange", () => { if (!abaRemota) $v("#v-cod").value = codigoDoHash(); });
$v("form").onsubmit = async (e) => {
  e.preventDefault();
  const nome = $v("#v-nome").value.trim().slice(0, 40), cod = $v("#v-cod").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!nome) return msgV("Informe o seu nome.", true);
  if (cod.length !== 12) return msgV("O código tem 12 caracteres (ex.: ABCD-EFGH-JKLM).", true);
  $v("#v-btn").disabled = true; msgV("Conectando com segurança…");
  lsSet("dassh-nome", nome); lsSet("dassh_nome_ok", "1"); NOME = nome;
  abaRemota = await entrarSessao(cod);
  // a aba remota fica sozinha (some a "Nova aba" de boas-vindas)
  if (abaRemota) for (const id of [...abas.keys()]) if (id !== abaRemota.id && !abas.get(id).conectado) fecharAba(id);
  if (!abaRemota) { $v("#v-btn").disabled = false; return msgV("Não foi possível conectar. Verifique a internet.", true); }
  if (!abaRemota.conectado) { const r = abaRemota; abaRemota = null; fecharAba(r.id); $v("#v-btn").disabled = false; return msgV("Não foi possível entrar com esse código.", true); }
  msgV("🔐 Pedido enviado. Aguardando quem compartilhou aprovar a sua entrada…");
};
if (window.entradaPedida) { window.entradaPedida = null; $v("#v-btn").disabled = false; $v("form").requestSubmit(); }   // tocou em "Entrar" antes de este arquivo chegar
// tudo que não é do shell compartilhado fica travado (só olhar)
let tAviso;
document.addEventListener("click", (e) => {
  if (e.target.closest(".marca")) { e.stopPropagation(); location.href = document.getElementById("btn-site").href; return; }   // logo = página do produto
  if (!e.target.closest(".topo, .lateral, .sis-itens .sis-btn:not([href]), #nova-aba, #btn-compartilhar, #btn-historico, .aba .rec")) return;
  e.stopPropagation(); e.preventDefault();
  const el = document.getElementById("aviso-web"); el.classList.add("on");
  clearTimeout(tAviso); tAviso = setTimeout(() => el.classList.remove("on"), 2400);
}, true);
