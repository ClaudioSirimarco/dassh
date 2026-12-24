// DASSH Talent — service worker MÍNIMO (mesmo desenho do DASSH Code): guarda só o "casco" estático para abrir rápido
// e mostrar a tela sem rede. Rede primeiro; o cache só responde se a rede falhar. NUNCA guarda dados da conta
// (as respostas do Supabase são de outra origem e nem passam por aqui), nem métodos ≠ GET.
const VERSAO = 'talent-casco-v82';
const CASCO = ['./', 'index.html', 'vitais.js?v=1', 'brand.js?v=2', 'numeros.js?v=3', 'ops.js?v=17', 'match.js?v=10', 'geo.js?v=4', 'cv.js?v=3', 'mfa.js?v=3', 'account.js?v=12', 'perfil-dados.js?v=3', 'perfil-pdf.js?v=1', 'perfil-ui.js?v=3', 'regras-logica.js?v=1', 'regras-ui.js?v=1', 'regras.css?v=1', 'cuidar-logica.js?v=3', 'cuidar.js?v=3', 'cuidar.css?v=3', 'profile.js?v=17', 'onboarding.js?v=3', 'pilot.js?v=9', 'cartoes.js?v=2', 'cartoes.css?v=1', 'questions.js?v=12', 'saber-logica.js?v=1', 'saber.js?v=1', 'saber.css?v=1', 'ficha.js?v=4', 'elastico.js?v=1', 'unlock.js?v=2', 'mesa.js?v=5', 'app.js?v=58', 'fazer.css?v=3', 'aovivo.css?v=3', 'aovivo.js?v=4', 'fazer-logica.js?v=4', 'atualiza.js?v=1', 'titular.js?v=5', 'perfil-cv.js?v=1', 'app.css?v=41', 'escolha.css?v=7', 'perfil.css?v=3', 'manifest.webmanifest', 'fontes/PlusJakartaSans-400-latin.woff2', 'titulos.js?v=1',
  'fontes/PlusJakartaSans-600-latin.woff2', 'fontes/PlusJakartaSans-700-latin.woff2', '../marca/simbolo.svg', '../marca/icone-192.png'];
const PERMITIDOS = new Set(CASCO.map(p => new URL(p, self.location).href));
self.addEventListener('install', ev => { self.skipWaiting(); ev.waitUntil(caches.open(VERSAO).then(c => Promise.all(CASCO.map(p => c.add(new Request(p, { cache: 'reload' })).catch(() => {}))))); });
self.addEventListener('activate', ev => { ev.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('talent-casco-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.registration.getNotifications({tag:'talent-teste-local'})).then(ns=>ns.forEach(n=>n.close())).catch(()=>{}).then(() => self.clients.claim())); });
const PAGINA = new URL('./', self.location).href, INDEX = new URL('index.html', self.location).href;
self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  // Abrir o app: o HTML é sempre confirmado com o servidor (o cache HTTP do navegador segurava a versão antiga por minutos).
  // O endereço pode trazer ?view= ou o código do login, então a cópia guardada é sempre a do index.html, sem a consulta.
  const url = new URL(req.url);
  if (req.mode === 'navigate' && (url.origin + url.pathname === PAGINA || url.origin + url.pathname === INDEX)) {
    ev.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok && !r.redirected) { const c = r.clone(); ev.waitUntil(caches.open(VERSAO).then(x => x.put(INDEX, c)).catch(() => {})); } return r; })
      .catch(() => caches.match(INDEX).then(r => r || Response.error())));
    return;
  }
  // no-store = conferência de versão nova (atualiza.js): sem rede, a cópia guardada não serve de resposta.
  if (!PERMITIDOS.has(req.url) || req.cache === 'no-store') return;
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
