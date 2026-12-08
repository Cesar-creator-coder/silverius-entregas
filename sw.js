// Service worker simples da Silverius: só guarda o essencial do aplicativo
// (index, manifest e ícones). Os 246 quadros do site NÃO são guardados em
// cache — eles continuam carregando normalmente da internet, como antes.
const CACHE = 'silverius-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './logo.png'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const isCore = CORE.some((p) => url.pathname.endsWith(p.replace('./', '')) || url.pathname === '/' || url.pathname.endsWith('/index.html'));
  if (event.request.method === 'GET' && isCore) {
    event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request)));
  }
  // Todo o resto (quadros, fontes, etc.) passa direto, sem cache.
});
