/* Lauf-Cockpit Service Worker. Die App-Dateien einer Version gehören zusammen: Eine neue Version wird erst vollständig geladen und
   geprüft (SHA-256 je Datei), dann ersetzt sie die alte im Ganzen. Bricht die Verbindung mitten im Update ab, bleibt die alte Version.
   CACHE und SHELL schreibt werkzeug/stand.py, nicht von Hand ändern. */
const CACHE = 'laufcockpit-v18';
const SHELL = {
  'index.html': '2e56064ce0c05d2b',
  'app.css': 'be6038b9bfa510ae',
  'manifest.webmanifest': 'a91ea99a5c92d833',
  'fonts/barlow-condensed-600.woff2': '215a93c696f44203',
  'fonts/barlow-condensed-700.woff2': '3787a5a419171630',
  'fonts/figtree.woff2': '4ba7d3d096695818',
  'icons/apple-touch-icon.png': '0db3e82fe0be9709',
  'icons/icon-192.png': '0541f89f49a38839',
  'icons/icon-512.png': '5e8483d86a638744',
  'icons/icon-maskable-512.png': 'c568d7232d5584b8',
  'js/abgleich.js': 'ed4a894242885783',
  'js/app.js': '045fb1c626400185',
  'js/datum.js': 'ebbcf33e3245008e',
  'js/import.js': '483bb6998381f240',
  'js/modell.js': '8f2157e40b1c4d7c',
  'js/planung.js': '00b850b1f40d54e6',
  'js/rechnen.js': '7a65642a002918ff',
  'js/store.js': 'a23dd603ac6c5b00',
  'js/ui/analyse.js': 'df3f72a9c3b83604',
  'js/ui/bericht.js': '369d91b955ed0e1d',
  'js/ui/bogen.js': '41cabe41e2a9c0e7',
  'js/ui/daten.js': '617f8460081f4bb7',
  'js/ui/dom.js': '8fdd296c52c7d82c',
  'js/ui/einfuegen.js': '098afe4c76cec8aa',
  'js/ui/einheit.js': '20d021b4dc1324e0',
  'js/ui/ernaehrung.js': 'd8c7c1db98cbc87c',
  'js/ui/geraete.js': '83a651fa88ccf35d',
  'js/ui/heute.js': 'd47c3d0ffdab999a',
  'js/ui/kalender.js': 'ac57410e758681a9',
  'js/ui/koerper.js': 'e6f4865eee4a6c56',
  'js/ui/lauf.js': '407797a26c9b786d',
  'js/ui/plan.js': '5a410836fac4f907',
  'js/ui/puls.js': '6f522c645d6c7848',
  'js/ui/rahmen.js': 'd4cfe1fcfc9a442a',
  'js/ui/tag.js': '84a4f47789002f8b',
  'js/ui/ziel.js': '196cff192b624c39'
};
const ganz = async (name, soll) => {
  const res = await fetch(new Request(name, { cache: 'reload' })); if (!res.ok) throw new Error(name + ': ' + res.status);
  const b = await res.clone().arrayBuffer(), d = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
  if (Array.from(d.slice(0, 8), (x) => x.toString(16).padStart(2, '0')).join('') !== soll) throw new Error(name + ': noch alter Stand');
  return res;
};
self.addEventListener('install', (e) => { e.waitUntil((async () => {
  const alle = await Promise.all(Object.entries(SHELL).map(async ([n, s]) => [n, await ganz(n, s)]));   // erst alles prüfen, dann ablegen
  const c = await caches.open(CACHE); await Promise.all(alle.map(([n, r]) => c.put(n, r))); await self.skipWaiting();
})()); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('laufcockpit')).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== self.location.origin) return;
  const wurzel = new URL('./', self.location).pathname, start = req.mode === 'navigate' && [wurzel, wurzel + 'index.html'].includes(url.pathname);
  e.respondWith((async () => { const c = await caches.open(CACHE); return (await c.match(start ? 'index.html' : req, { ignoreSearch: true })) || fetch(req); })());
});
