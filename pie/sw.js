const CACHE = 'pie-v3';
const ASSETS = ['./','index.html','css/style.css?v=3','js/foods1.js?v=3','js/foods2.js?v=3','js/foods3.js?v=3','js/icons.js?v=3','js/scan.js?v=3','js/verdict.js?v=3','js/app.js?v=3','manifest.webmanifest','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png','icons/mark.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Open Food Facts — всегда из сети
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; }).catch(() => hit);
    return hit || net;
  }));
});
