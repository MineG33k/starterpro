// Service worker StarterPro — cache d'abord, mise à jour en arrière-plan.
// Incrémenter VERSION à chaque modification des fichiers pour forcer la mise à jour.
const VERSION = 'starterpro-v1.1';
const ASSETS = ['./','index.html','css/style.css','js/app.js','vendor/jspdf.umd.min.js','icon.svg','manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(cached => {
    const fresh = fetch(e.request).then(r => {
      if (r && r.status === 200) { const c = r.clone(); caches.open(VERSION).then(ca => ca.put(e.request, c)); }
      return r;
    }).catch(() => cached);
    return cached || fresh;
  }));
});
