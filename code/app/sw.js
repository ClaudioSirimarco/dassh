// DASSH Code — service worker MÍNIMO do celular. Só guarda o "casco" estático (páginas, scripts, estilos, ícones) para
// abrir mais rápido e mostrar a tela inicial sem rede. Estratégia: rede primeiro; o cache só responde se a rede falhar.
// NUNCA cacheia: APIs, WebSocket/MQTT (o service worker nem os enxerga), tokens, pareamento, dados de sessão, outras origens,
// métodos que não sejam GET, nem qualquer caminho fora da lista fechada abaixo. Atualiza sem ficar preso a versão velha:
// skipWaiting + clients.claim, e o cache antigo é apagado ao ativar (troque VERSAO ao mudar o casco).
const VERSAO = "dassh-casco-v11";
const CASCO = [
  "conectar.html", "ponte-agente.js", "ponte-remota.js", "logo.svg", "aparencia.js", "cores-conectado.css", "pwa-celular.js", "manifest.webmanifest",
  "vendor/xterm.css", "vendor/xterm.js", "vendor/mqtt.min.js",
  "icone-celular-180.png", "icone-celular-192.png", "icone-celular-512.png", "icone-celular-maskable-512.png",
];
const BASE = new URL("./", self.location).pathname;
const PERMITIDOS = new Set(CASCO.map((p) => BASE + p));

self.addEventListener("install", (ev) => {
  self.skipWaiting();
  ev.waitUntil(caches.open(VERSAO).then((c) => Promise.all(CASCO.map((p) => c.add(new Request(p, { cache: "reload" })).catch(() => {})))));
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("dassh-casco-") && k !== VERSAO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("message", (ev) => { if (ev.data === "pular-espera") self.skipWaiting(); });

// Notificação enviada pelo PC pareado (cifrada até aqui): um terminal parou pedindo aprovação. O texto da pergunta não vem na notificação.
self.addEventListener("push", (ev) => {
  let d = {}; try { d = ev.data.json(); } catch (e) { /* aviso genérico */ }
  const curto = (v, n) => String(v || "").replace(/[\x00-\x1f]/g, " ").slice(0, n);
  const aba = curto(d.aba, 40), pc = curto(d.pc, 40), quem = curto(d.quem, 40) || "Alguém", guia = aba ? `“${aba}”` : "sua sessão";
  const [titulo, corpo] = {
    teste: ["Avisos ligados", "É assim que o DASSH Code vai chamar você."],
    entrada: [`${quem} quer entrar`, `Está esperando você permitir a entrada em ${guia}.`],
    controle: [`${quem} pediu o controle`, `Quer digitar em ${guia}. Abra para decidir.`],
  }[d.t] || ["Aprovação pendente", `${aba ? `“${aba}”` : "Um terminal"} parou e espera a sua resposta${pc ? ` em ${pc}` : ""}.`];
  ev.waitUntil(self.registration.showNotification(titulo, {
    body: corpo,
    icon: "icone-celular-192.png", badge: "icone-celular-192.png", tag: "dassh-" + curto(d.t || "aprovacao", 12) + "-" + curto(d.id, 24), renotify: true, vibrate: [300, 120, 300, 120, 500], lang: "pt-BR" }));
});
self.addEventListener("notificationclick", (ev) => {
  ev.notification.close();
  ev.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((js) => {
    const j = js.find((c) => new URL(c.url).pathname.startsWith(BASE));
    return j ? j.focus() : self.clients.openWindow(BASE + "index.html#celular");
  }));
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || !PERMITIDOS.has(url.pathname)) return;   // nada fora do casco
  if (req.headers.has("authorization")) return;
  const chave = url.origin + url.pathname;   // sem ?query nem #fragmento (o código de pareamento fica fora do cache)
  ev.respondWith((async () => {
    try {
      const r = await fetch(req);
      if (r && r.ok && r.type === "basic") { const c = await caches.open(VERSAO); c.put(chave, r.clone()).catch(() => {}); }
      return r;
    } catch (e) {
      const guardado = await caches.match(chave, { ignoreSearch: true });
      if (guardado) return guardado;
      throw e;
    }
  })());
});
