// Service worker da Silverius, versão 10: corrige o cache preso.
// A pagina (index.html) agora busca primeiro na internet, para as
// atualizações do site aparecerem sem ficar presas na versao antiga.
// O cache só é usado se estiver sem internet. Os 246 quadros em
// assets/frames continuam fora do cache, carregando direto da internet.
const CACHE = 'silverius-v10';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './logo.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE.map((url) => new Request(url, { cache: 'reload' }))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function isPageRequest(request, url) {
  return request.mode === 'navigate'
    || url.pathname.endsWith('/index.html')
    || url.pathname.endsWith('/');
}

function isCoreAsset(url) {
  return CORE.some((path) => path !== './' && path !== './index.html' && url.pathname.endsWith(path.replace('./', '/')));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Quadros das cenas: passa direto, sem guardar nem interceptar.
  if (url.pathname.includes('/assets/frames/')) return;

  if (isPageRequest(request, url)) {
    // Página: internet primeiro, cache so se estiver offline.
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

  if (isCoreAsset(url)) {
    // Manifest, ícones e logo: usa o guardado e atualiza por trás.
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
  }
  // Todo o resto passa direto, sem cache.
});
