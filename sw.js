/* Lauf-Cockpit Service Worker: App-Dateien netzwerk-zuerst (Updates kommen sofort), offline aus dem Cache. */
const CACHE = 'laufcockpit-v16';
const SHELL = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/abgleich.js', 'js/app.js', 'js/datum.js', 'js/import.js', 'js/modell.js', 'js/rechnen.js', 'js/store.js', 'js/ui/bogen.js', 'js/ui/daten.js', 'js/ui/dom.js', 'js/ui/einfuegen.js', 'js/ui/ernaehrung.js', 'js/ui/geraete.js', 'js/ui/heute.js', 'js/ui/koerper.js', 'js/ui/lauf.js', 'js/ui/plan.js', 'js/ui/rahmen.js', 'js/ui/training.js', 'js/ui/verlauf.js', 'js/ui/ziel.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('laufcockpit')).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE + '-fonts').then(async (c) => { const hit = await c.match(req); if (hit) return hit; const res = await fetch(req); if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) c.put(req.mode === 'navigate' ? 'index.html' : req, res.clone());
      return res;
    } catch (err) {
      const hit = await c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
