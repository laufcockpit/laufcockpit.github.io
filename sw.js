/* Lauf-Cockpit Service Worker. Die App-Dateien einer Version gehören zusammen: Eine neue Version wird erst vollständig geladen und
   geprüft (SHA-256 je Datei), dann ersetzt sie die alte im Ganzen. Bricht die Verbindung mitten im Update ab, bleibt die alte Version.
   CACHE und SHELL schreibt werkzeug/stand.py, nicht von Hand ändern. */
const CACHE = 'laufcockpit-v23';
const SHELL = {
  'index.html': '160f76d3a73432bd',
  'app.css': '29d593d7f247979d',
  'manifest.webmanifest': 'a91ea99a5c92d833',
  'fonts/barlow-condensed-600.woff2': '215a93c696f44203',
  'fonts/barlow-condensed-700.woff2': '3787a5a419171630',
  'fonts/figtree.woff2': '4ba7d3d096695818',
  'icons/apple-touch-icon.png': '0db3e82fe0be9709',
  'icons/icon-192.png': '0541f89f49a38839',
  'icons/icon-512.png': '5e8483d86a638744',
  'icons/icon-maskable-512.png': 'c568d7232d5584b8',
  'js/abgleich.js': 'ed4a894242885783',
  'js/ablauf.js': '0bbb375eb34093bf',
  'js/app.js': 'c501e02ac992273e',
  'js/datum.js': 'acb847bddba04ebd',
  'js/import.js': '49ca32a8e166504c',
  'js/modell.js': 'b78803a7c6ab1ed4',
  'js/planung.js': '80493a67fcf04b8d',
  'js/rechnen.js': '25829c2c26827048',
  'js/store.js': 'a23dd603ac6c5b00',
  'js/ui/ansage.js': '4d017cbc0a29be60',
  'js/ui/auswertung.js': '94040f214f1f5a43',
  'js/ui/bericht.js': '369d91b955ed0e1d',
  'js/ui/bogen.js': '008da10d7eb900fb',
  'js/ui/darstellung.js': 'faffff589a2bd671',
  'js/ui/daten.js': '617f8460081f4bb7',
  'js/ui/dom.js': '457e815c47e6bd14',
  'js/ui/einfuegen.js': '16eefc3c28121e92',
  'js/ui/einheit.js': '428a2c7e9aef9c43',
  'js/ui/ernaehrung.js': 'd8c7c1db98cbc87c',
  'js/ui/geraete.js': '83a651fa88ccf35d',
  'js/ui/heute.js': '52a5208dcc27ca1b',
  'js/ui/himmel.js': 'fcab53f0c2fb2e41',
  'js/ui/kalender.js': '525d6681b9997364',
  'js/ui/koerper.js': '084d58997375278c',
  'js/ui/lauf.js': 'ade9c8e89e4e0e38',
  'js/ui/laufmodus.js': '53bd6880ad1d1995',
  'js/ui/plan.js': '42a808652abede99',
  'js/ui/puls.js': '7fca0c6f721fcfb5',
  'js/ui/rahmen.js': 'f31d5257056ab3a3',
  'js/ui/tagbogen.js': 'e61bffbea0cfafef',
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
