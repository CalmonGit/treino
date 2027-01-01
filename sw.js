// Service worker: guarda o app para funcionar offline na academia.
// Ao mudar qualquer arquivo do app, aumente a versão abaixo E o ?v= no index.html.
const CACHE = 'treino-v44';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'edit.js', 'aquec.js', 'data.js', 'db.js', 'views.js', 'dash.js', 'nutri.js', 'backup.js', 'cal.js', 'exfig.js', 'food.js', 'data/alimentos.json', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'img/body-front.webp', 'img/body-back.webp', 'img/eu/frente.webp', 'img/eu/costas.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // YouTube etc. vão direto à rede
  // rede primeiro (pega atualizações), cache se estiver offline
  e.respondWith(
    fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
