/* Lauf-Cockpit Service Worker. Die App-Dateien einer Version gehören zusammen: Eine neue Version wird erst vollständig geladen und
   geprüft (SHA-256 je Datei), dann ersetzt sie die alte im Ganzen. Bricht die Verbindung mitten im Update ab, bleibt die alte Version.
   CACHE und SHELL schreibt werkzeug/stand.py, nicht von Hand ändern. */
const CACHE = 'laufcockpit-v19';
const SHELL = {
  'index.html': '4ec7cfc0a09446c5',
  'app.css': '175812ae069c4588',
  'manifest.webmanifest': 'a91ea99a5c92d833',
  'fonts/barlow-condensed-600.woff2': '215a93c696f44203',
  'fonts/barlow-condensed-700.woff2': '3787a5a419171630',
  'fonts/figtree.woff2': '4ba7d3d096695818',
  'icons/apple-touch-icon.png': '0db3e82fe0be9709',
  'icons/icon-192.png': '0541f89f49a38839',
  'icons/icon-512.png': '5e8483d86a638744',
  'icons/icon-maskable-512.png': 'c568d7232d5584b8',
  'js/abgleich.js': 'ed4a894242885783',
  'js/app.js': '9ac4f0c5145e7428',
  'js/datum.js': 'b572f606cd193b68',
  'js/import.js': '23dd14429e4f6100',
  'js/modell.js': '8f2157e40b1c4d7c',
  'js/planung.js': '0dbf037fd3958a9e',
  'js/rechnen.js': '7a65642a002918ff',
  'js/store.js': 'a23dd603ac6c5b00',
  'js/ui/analyse.js': '2ddf1f32dda23875',
  'js/ui/bericht.js': '369d91b955ed0e1d',
  'js/ui/bogen.js': 'e145e02e3c427e80',
  'js/ui/darstellung.js': 'bbaf1a6f81f400a0',
  'js/ui/daten.js': '617f8460081f4bb7',
  'js/ui/dom.js': '8fdd296c52c7d82c',
  'js/ui/einfuegen.js': '16eefc3c28121e92',
  'js/ui/einheit.js': '6d5b8a123ec85880',
  'js/ui/ernaehrung.js': 'd8c7c1db98cbc87c',
  'js/ui/geraete.js': '83a651fa88ccf35d',
  'js/ui/heute.js': '3d5707ed4e3f0d53',
  'js/ui/kalender.js': '21205a8689ba44ee',
  'js/ui/koerper.js': '913d2297e0dd67fa',
  'js/ui/lauf.js': '407797a26c9b786d',
  'js/ui/plan.js': '42a808652abede99',
  'js/ui/puls.js': '7fca0c6f721fcfb5',
  'js/ui/rahmen.js': '62b8bb5596f2f6f1',
  'js/ui/tag.js': 'c62c42bbc136382c',
  'js/ui/ziel.js': '8061f2e1bfeaa398'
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
