// DASSH Estúdio como aplicativo (PWA): a "casca" abre na hora, até sem internet. Dados vêm sempre ao vivo pelo agente.
const CASCA = "dassh-casca-v2";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CASCA).then((c) => c.addAll(["./", "dassh/dassh.css", "dassh/app.js", "dassh/vendor/mqtt.min.js", "dassh/servidor.json"]).catch(() => {}))); });
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
// Compartilhar › DASSH Estúdio (ex.: vídeo exportado do CapCut): guarda o arquivo no aparelho e abre a tela "Novo post".
// O vídeo NÃO vai para a DASSH: o app envia direto ao servidor do assinante.
function guardarCompartilhado(item) {
  return new Promise((ok, erro) => {
    const req = indexedDB.open("dassh-compartilhar", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("itens");
    req.onerror = () => erro(req.error);
    req.onsuccess = () => { const tx = req.result.transaction("itens", "readwrite"); tx.objectStore("itens").put(item, "ultimo"); tx.oncomplete = () => ok(); tx.onerror = () => erro(tx.error); };
  });
}
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === "POST" && u.origin === location.origin && u.pathname.endsWith("/compartilhar")) {
    e.respondWith((async () => {
      try {
        const f = await e.request.formData();
        await guardarCompartilhado({ video: f.get("video"), titulo: f.get("title") || "", texto: f.get("text") || "", quando: Date.now() });
      } catch {}
      return Response.redirect(new URL("./#compartilhado", self.registration.scope).href, 303);
    })());
    return;
  }
  if (u.searchParams.has("code") || u.searchParams.has("error") || u.searchParams.has("state")) return;
  if (e.request.method !== "GET" || u.origin !== location.origin) return;   // agente/retransmissor e provedores: nunca em cache
  e.respondWith(fetch(e.request).then((r) => { const copia = r.clone(); caches.open(CASCA).then((c) => c.put(e.request, copia)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./"))));
});
