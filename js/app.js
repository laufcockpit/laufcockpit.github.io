/* Lauf-Cockpit – Daten bleiben auf diesem Gerät (localStorage). Kein Tracking, keine Server. */
import { isDate, parseDur } from './datum.js';
import { buildImport } from './import.js';
import { ausText, einheitenAm, istErledigt, konfliktAm, normText, runs, setzeTag, tagText, wochenMitPlan, wochenplan } from './modell.js';
import { ernTag, weekSummary } from './rechnen.js';
import { CFG_KEY, KEY, load, loadCfg, loadMeta, META_KEY, rufe, save, store, Z } from './store.js';
import { B } from './ui/bogen.js';
import { toast } from './ui/dom.js';
import { openImport } from './ui/einfuegen.js';
import { runSync, S, syncSoon } from './ui/geraete.js';
import { hinweisErledigt } from './ui/heute.js';
import { checkDay, go, R_, render, VIEWS } from './ui/rahmen.js';

rufe.toast = toast; rufe.abgleichBald = syncSoon;
// Mehrere Fenster (Browser-Tab und installierte App) teilen sich denselben Speicher.
// Ändert ein Fenster die Daten, übernimmt das andere sie, statt sie später mit altem Stand zu überschreiben.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== META_KEY && e.key !== CFG_KEY && e.key !== null) return;
  load(); loadMeta(); loadCfg();
  if (B.offen) B.stale = true; else render();
});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
const BOOT_HREF = location.href;
// Fehlt der Datenspeicher, obwohl es Abgleich-Angaben gibt, dürfen daraus keine Löschungen werden
if (load() === 'leer') { hinweisErledigt(); try { localStorage.removeItem(META_KEY); } catch (e) {} }
loadMeta(); loadCfg();
const entpackt = (x) => { try { return decodeURIComponent(x); } catch (e) { return x; } };
const hash = location.hash.slice(1);
if (hash.startsWith('import=')) {
  const code = entpackt(hash.slice(7));
  history.replaceState(null, '', '#heute');
  go('heute');
  setTimeout(() => openImport(code), 60);
} else go(hash || 'heute');
if (Z.cfg) syncSoon(600);
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (v.startsWith('import=')) { const code = entpackt(v.slice(7)); history.replaceState(null, '', '#' + R_.view); openImport(code); } else if (VIEWS.includes(v) && v !== R_.view) go(v); });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded || B.offen) return; reloaded = true; location.reload(); });
  });
}
// Doppelklick auf die Verknüpfung, während die App schon offen ist: vorhandenes Fenster nach vorn holen
// (launch_handler focus-existing) und einen mitgegebenen Import-Code trotzdem öffnen.
if ('launchQueue' in window) {
  let first = true;
  window.launchQueue.setConsumer((p) => {
    const t = p && p.targetURL; const wasFirst = first; first = false;
    if (!t || (wasFirst && t === BOOT_HREF)) return;
    const h = new URL(t).hash.slice(1);
    if (h.startsWith('import=')) openImport(entpackt(h.slice(7)));
    else if (VIEWS.includes(h) && h !== R_.view) go(h);
  });
}
window.__lc = { store, parseDur, isDate, checkDay, buildImport, get gesperrt() { return Z.gesperrt; }, runs, wochenplan, einheitenAm, ausText, normText, tagText, ernTag, setzeTag, konfliktAm, istErledigt, wochenMitPlan, save, render, weekSummary, syncNow: () => runSync(true), Z, get meta() { return Z.meta; }, S };
