// Service worker da Silverius, versão 13: site novo.
// A página (index.html) busca primeiro na internet, para a atualização
// aparecer sem ficar presa na versão antiga. O cache só entra se estiver
// sem internet. Imagens, fonte e ícones usam o guardado e atualizam por
// trás. Este arquivo só mexe nos caches do próprio site (silverius-*):
// não apaga dados do aparelho, não mexe em localStorage nem em cadastro.
const CACHE = 'silverius-v13';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.ico',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './anton.woff2',
  './logo-silverius-topo.webp',
  './moto-movimento-poster.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(
        CORE.map((url) => cache.add(new Request(url, { cache: 'reload' })))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('silverius-') && key !== CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

function isPageRequest(request, url) {
  return request.mode === 'navigate'
    || url.pathname.endsWith('/index.html')
    || url.pathname.endsWith('/');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Vídeo por rolagem: passa direto, sem interceptar (pedido em pedaços).
  if (url.pathname.endsWith('.mp4') || request.headers.has('range')) return;
  // Quadros antigos em assets/frames: passa direto, sem guardar.
  if (url.pathname.includes('/assets/frames/')) return;

  if (isPageRequest(request, url)) {
    // Página: internet primeiro, cache só se estiver offline.
    event.respondWith(
      fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // Imagens, fonte, ícones e manifest: usa o guardado e atualiza por trás.
  event.respondWith(
    caches.match(request).then((hit) => {
      const update = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => hit);
      return hit || update;
    })
  );
});
