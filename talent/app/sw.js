// DASSH Talent — service worker MÍNIMO (mesmo desenho do DASSH Code): guarda só o "casco" estático para abrir rápido
// e mostrar a tela sem rede. Rede primeiro; o cache só responde se a rede falhar. NUNCA guarda dados da conta
// (as respostas do Supabase são de outra origem e nem passam por aqui), nem métodos ≠ GET.
const VERSAO = 'talent-casco-v58';
const CASCO = ['./', 'index.html', 'brand.js?v=1', 'numeros.js?v=2', 'ops.js?v=16', 'match.js?v=7', 'geo.js?v=3', 'cv.js?v=1', 'mfa.js?v=3', 'account.js?v=7', 'perfil-dados.js?v=1', 'perfil-pdf.js?v=1', 'perfil-ui.js?v=1', 'profile.js?v=11', 'onboarding.js?v=1', 'pilot.js?v=6', 'questions.js?v=8', 'ficha.js?v=4', 'elastico.js?v=1', 'unlock.js?v=2', 'mesa.js?v=2', 'app.js?v=44', 'fazer.css?v=1', 'fazer-logica.js?v=1', 'app.css?v=30', 'escolha.css?v=3', 'perfil.css?v=1', 'manifest.webmanifest', 'fontes/PlusJakartaSans-400-latin.woff2',
  'fontes/PlusJakartaSans-600-latin.woff2', 'fontes/PlusJakartaSans-700-latin.woff2', '../marca/simbolo.svg', '../marca/icone-192.png'];
const PERMITIDOS = new Set(CASCO.map(p => new URL(p, self.location).href));
self.addEventListener('install', ev => { self.skipWaiting(); ev.waitUntil(caches.open(VERSAO).then(c => Promise.all(CASCO.map(p => c.add(new Request(p, { cache: 'reload' })).catch(() => {}))))); });
self.addEventListener('activate', ev => { ev.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('talent-casco-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.registration.getNotifications({tag:'talent-teste-local'})).then(ns=>ns.forEach(n=>n.close())).catch(()=>{}).then(() => self.clients.claim())); });
self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || !PERMITIDOS.has(req.url)) return;
  ev.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then(x => x.put(req, c)); } return r; })
    .catch(() => caches.match(req)));
});

// Cliques em alertas do Talent: somente destinos internos fixos.
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const dest=new URL('./#fazer',self.location.href).href;
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const own=tabs.find(c=>c.url.startsWith(new URL('./',self.location.href).href));
    if(own){await own.focus();own.postMessage({type:'talent-notification-open-fazer'});return;}
    await self.clients.openWindow(dest);
  })());
});
