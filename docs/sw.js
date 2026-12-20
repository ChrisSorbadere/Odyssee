/* Odyssée — service worker : tout est disponible hors ligne */
const CACHE_VERSION = 'odyssee-v0.7.0-1';
const FICHIERS = [
  './', './index.html', './manifest.json', './css/app.css', './capacitor.js',
  './js/donnees.js', './js/carte.js', './js/app.js', './js/notes.js', './js/liens.js', './js/maj.js', './js/coffre.js', './js/pays.js', './js/preparation.js', './js/avant.js', './js/valise.js', './js/alarme.js', './js/reglages.js', './js/stats.js',
  './lib/d3-array.min.js', './lib/d3-geo.min.js', './lib/topojson-client.min.js',
  './data/pays-110m.json', './data/pays-50m.json', './data/noms-pays.json', './data/pays-infos.json', './data/villes.txt',
  './fonts/jost-latin-400-normal.woff2', './fonts/jost-latin-500-normal.woff2', './fonts/jost-latin-600-normal.woff2', './fonts/fraunces-latin-400-normal.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon-32.png', './favicon.ico'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_VERSION).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE_VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.endsWith('/version.json')) return; // toujours le réseau
  const page = req.mode === 'navigate' || req.url.endsWith('/index.html');
  if (page) {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE_VERSION).then(x => x.put('./index.html', c)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req).then(n => {
    if (n.ok) { const c = n.clone(); caches.open(CACHE_VERSION).then(x => x.put(req, c)); }
    return n;
  })));
});
