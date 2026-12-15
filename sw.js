// Service Worker: macht die App offline nutzbar.
// Eigene Dateien: erst aus dem Netz (damit Updates sofort ankommen), ohne Internet aus dem Speicher.
// Schriften: aus dem Speicher. Anfragen an Supabase werden nicht zwischengespeichert.
const CACHE = 'zugtickets-v49';
const SHELL = ['./', 'index.html', 'app.js', 'config.js', 'vendor/supabase-2.120.0.js',
  'vendor/stations.js', 'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // no-cache: beim Server nachfragen statt eine alte Kopie aus dem Browser-Zwischenspeicher zu nehmen
    // Auch die Seite selbst immer frisch holen, damit Seite und Programm immer zur selben Version gehören
    const fresh = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
    e.respondWith(fresh.then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined))));
  } else if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
    })));
  }
});
