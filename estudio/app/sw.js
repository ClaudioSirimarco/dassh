// DASSH Estúdio como aplicativo (PWA): a "casca" abre na hora, até sem internet. Dados vêm sempre ao vivo pelo agente.
const CASCA = "dassh-casca-v1";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CASCA).then((c) => c.addAll(["./", "dassh/dassh.css", "dassh/app.js", "dassh/vendor/mqtt.min.js", "dassh/servidor.json"]).catch(() => {}))); });
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;   // agente/retransmissor e provedores: nunca em cache
  e.respondWith(fetch(e.request).then((r) => { const copia = r.clone(); caches.open(CASCA).then((c) => c.put(e.request, copia)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./"))));
});
