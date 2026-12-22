/* Odyssée — service worker : tout est disponible hors ligne */
const CACHE_VERSION = 'odyssee-v0.8.0-1';
const FICHIERS = [
  './', './index.html', './manifest.json', './css/app.css', './capacitor.js',
  './js/donnees.js', './js/carte.js', './js/app.js', './js/notes.js', './js/liens.js', './js/maj.js', './js/crypto.js', './js/visionneuse.js', './js/ancien-coffre.js', './js/pays.js', './js/preparation.js', './js/avant.js', './js/valise.js', './js/alarme.js', './js/reglages.js', './js/stats.js',
  './lib/d3-array.min.js', './lib/d3-geo.min.js', './lib/topojson-client.min.js', './lib/pdf.min.js', './lib/pdf.worker.min.js',
  './data/pays-110m.json', './data/pays-50m.json', './data/noms-pays.json', './data/pays-infos.json', './data/villes.txt',
  './fonts/jost-latin-400-normal.woff2', './fonts/jost-latin-500-normal.woff2', './fonts/jost-latin-600-normal.woff2', './fonts/fraunces-latin-400-normal.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon-32.png', './favicon.ico'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('odyssee-') && n !== CACHE_VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.endsWith('/version.json')) return; // toujours le réseau
  // cache d'abord, page comprise : ouverture immédiate même sur un réseau très lent.
  // Les nouvelles versions arrivent par version.json puis par ce fichier. Seul le cache d'Odyssée est lu :
  // les autres applis partagent la même adresse.
  const cle = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(caches.open(CACHE_VERSION).then(c => c.match(cle)).then(r => r || fetch(req)));
});
