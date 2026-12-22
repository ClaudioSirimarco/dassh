// Mídia kit público: lê os números ao vivo do servidor do criador pelo agente cifrado (X25519 + AES-GCM), sem login.
const b64u = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((t.length + 3) % 4)), (c) => c.charCodeAt(0));
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (n) => (n == null ? "—" : n >= 1e6 ? `${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi` : n >= 1e3 ? `${(n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : Math.round(n).toLocaleString("pt-BR"));
const caixa = document.getElementById("kit");
const slug = (location.hash.slice(1) || new URLSearchParams(location.search).get("c") || "").replace(/[^a-z0-9-]/g, "");

async function pedir(caminho) {
  const dir = await (await fetch("../app/dassh/servidor.json", { cache: "no-cache" })).json();
  const par = await crypto.subtle.generateKey({ name: "X25519" }, true, ["deriveBits"]);
  const pub = await crypto.subtle.importKey("raw", b64u(dir.pub.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")), { name: "X25519" }, false, []);
  const base = await crypto.subtle.importKey("raw", await crypto.subtle.deriveBits({ name: "X25519", public: pub }, par.privateKey, 256), "HKDF", false, ["deriveKey"]);
  const chave = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode("dassh-estudio-v1") }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const epk = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const id = crypto.getRandomValues(new Uint32Array(2)).join(""), cli = id;
  return new Promise((ok, erro) => {
    const c = window.mqtt.connect("wss://broker.emqx.io:8084/mqtt", { clientId: `kit-${cli}`, connectTimeout: 10000 });
    const t = setTimeout(() => { c.end(true); erro(new Error("o criador está offline agora; tente mais tarde")); }, 25000);
    c.on("connect", async () => {
      c.subscribe(`dassh/estudio/${dir.relay}/res/${cli}`);
      const n = crypto.getRandomValues(new Uint8Array(12));
      const corpo = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: n }, chave, new TextEncoder().encode(JSON.stringify({ id, cliente: cli, metodo: "GET", caminho }))));
      const msg = new Uint8Array(46 + corpo.length); msg.set([69, 49]); msg.set(epk, 2); msg.set(n, 34); msg.set(corpo, 46);
      c.publish(`dassh/estudio/${dir.relay}/req`, msg, { qos: 1 });
    });
    c.on("message", async (_t, m) => {
      try {
        const b = new Uint8Array(m);
        const d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(2, 14) }, chave, b.slice(14))));
        if (d.id !== id) return; clearTimeout(t); c.end(true); ok(d);
      } catch { /* não é nosso */ }
    });
  });
}

(async () => {
  if (!slug) { caixa.innerHTML = '<p class="estado">Este link está incompleto. Peça o endereço do mídia kit a quem administra o canal.<br><a href="../">Conhecer o DASSH Estúdio</a></p>'; return; }
  try {
    const r = await pedir(`/api/publico/midiakit/${slug}`);
    if (r.status !== 200) { caixa.innerHTML = '<p class="estado">Este mídia kit não está publicado.</p>'; return; }
    const k = r.json; document.documentElement.style.setProperty("--c", k.cor || "#FFB020"); document.title = `${k.nome} · Mídia kit`;
    caixa.innerHTML = `<div class="topo"><span class="sigla">${esc((k.nome || "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase())}</span>
        <div><h1>${esc(k.nome)}</h1><span class="handle">${esc(k.handle)}${k.nichos ? ` · ${esc(k.nichos)}` : ""}</span></div></div>
      ${k.bio ? `<p class="bio">${esc(k.bio)}</p>` : ""}
      <div class="numeros"><div class="n"><b>${num(k.inscritos)}</b><span>inscritos no YouTube</span></div>
        <div class="n"><b>${num(k.views_28d)}</b><span>views nos últimos 28 dias</span></div>
        ${k.shorts_90d ? `<div class="n"><b>${num(k.shorts_90d)}</b><span>views em Shorts em 90 dias</span></div>` : ""}
        ${k.inscritos_dia ? `<div class="n"><b>+${num(k.inscritos_dia)}</b><span>novos inscritos por dia</span></div>` : ""}</div>
      <h2>Vídeos que mais renderam</h2>
      <div class="top">${(k.top || []).map((v) => `<a class="video" href="https://youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener">
        <img loading="lazy" alt="" src="https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg"><b>${esc(v.titulo)}</b><small>${num(v.views)} views</small></a>`).join("")}</div>
      ${k.contato ? `<div class="contato"><b>Parcerias e publicidade</b><br>${esc(k.contato)}</div>` : ""}
      <p class="rodape">Números ao vivo${k.atualizado ? `, atualizados em ${esc(String(k.atualizado).replace("T", " ").slice(0, 16))}` : ""}. Mídia kit gerado pelo <a href="../">DASSH Estúdio</a>.</p>`;
  } catch (e) { caixa.innerHTML = `<p class="estado">Não deu para carregar os números: ${esc(e.message)}.<br><button type="button" class="de-novo">Tentar de novo</button></p>`; caixa.querySelector(".de-novo").onclick = () => location.reload(); }
})();
