// Service worker StarterPro — cache d'abord, mise à jour en arrière-plan.
// Incrémenter VERSION à chaque modification des fichiers pour forcer la mise à jour.
const VERSION = 'starterpro-v1.6';
const ASSETS = ["./","index.html","css/style.css","css/pdf-viewer.css","js/db.js","js/utils.js","js/ui.js","js/router.js","js/home.js","js/comp-detail.js","js/comp-form.js","js/course-form.js","js/course-view.js","js/recap.js","js/settings.js","js/export-pdf.js","js/backup.js","js/pdf-viewer.js","js/pdf-panel.js","js/main.js","vendor/jspdf.umd.min.js","vendor/pdfjs/pdf.min.js","vendor/pdfjs/pdf.worker.min.js","vendor/pdfjs/standard_fonts/FoxitDingbats.pfb","vendor/pdfjs/standard_fonts/FoxitFixed.pfb","vendor/pdfjs/standard_fonts/FoxitFixedBold.pfb","vendor/pdfjs/standard_fonts/FoxitFixedBoldItalic.pfb","vendor/pdfjs/standard_fonts/FoxitFixedItalic.pfb","vendor/pdfjs/standard_fonts/FoxitSerif.pfb","vendor/pdfjs/standard_fonts/FoxitSerifBold.pfb","vendor/pdfjs/standard_fonts/FoxitSerifBoldItalic.pfb","vendor/pdfjs/standard_fonts/FoxitSerifItalic.pfb","vendor/pdfjs/standard_fonts/FoxitSymbol.pfb","vendor/pdfjs/standard_fonts/LiberationSans-Bold.ttf","vendor/pdfjs/standard_fonts/LiberationSans-BoldItalic.ttf","vendor/pdfjs/standard_fonts/LiberationSans-Italic.ttf","vendor/pdfjs/standard_fonts/LiberationSans-Regular.ttf","icon.svg","icon-180.png","icon-192.png","icon-512.png","manifest.webmanifest"];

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
