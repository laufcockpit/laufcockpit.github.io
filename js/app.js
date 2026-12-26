/* Lauf-Cockpit – Daten bleiben auf diesem Gerät (localStorage). Kein Tracking, keine Server. */
import { isDate, parseDur } from './datum.js';
import { buildImport, wendeAn } from './import.js';
import { aendere, ausText, einheitenAm, entferne, falleAus, istErledigt, konfliktAm, lege, normText, runs, setzeErledigt, setzeTag, tagText, verschiebe, wochenMitPlan, wochenplan } from './modell.js';
import { hinweise, laeufeNachTag, ohneLinks, stuecke, tagBild, ueblich, wochenBild } from './planung.js';
import { cleanWochenziele, ernTag, hauptZiel, langGrenze, pulsRichtung, pulsTempo, weekSummary } from './rechnen.js';
import { CFG_KEY, KEY, load, loadCfg, loadMeta, META_KEY, rufe, save, store, Z } from './store.js';
import { B } from './ui/bogen.js';
import { zeigeDarstellung } from './ui/darstellung.js';
import { toast } from './ui/dom.js';
import { openImport } from './ui/einfuegen.js';
import { runSync, S, syncSoon } from './ui/geraete.js';
import { hinweisErledigt } from './ui/heute.js';
import { himmelStand, sonne } from './ui/himmel.js';
import { ansagen, cleanAblauf, ergebnis, flach } from './ablauf.js';
import { gespielt, STIMME } from './ui/ansage.js';
import { bandTest, bandWeiter } from './ui/laufmodus.js';
import { wegWochen } from './ui/weg.js';
import { bereich, checkDay, geh, go, neuZeichnen, R_, render } from './ui/rahmen.js';

rufe.toast = toast; rufe.abgleichBald = syncSoon;
// Mehrere Fenster (Browser-Tab und installierte App) teilen sich denselben Speicher.
// Ändert ein Fenster die Daten, übernimmt das andere sie, statt sie später mit altem Stand zu überschreiben.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== META_KEY && e.key !== CFG_KEY && e.key !== null) return;
  load(); loadMeta(); loadCfg();
  neuZeichnen();
});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
zeigeDarstellung();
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
bandWeiter();   // ein laufender oder noch nicht eingetragener Lauf vom Band
if (Z.cfg) syncSoon(600);
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (v.startsWith('import=')) { const code = entpackt(v.slice(7)); history.replaceState(null, '', '#' + R_.view); openImport(code); } else if (bereich(v) && bereich(v) !== R_.view) go(v); });

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      setInterval(() => reg.update().catch(() => {}), 30 * 60000);
    }).catch(() => {});
    // Neue Version ist vollständig da: neu laden, aber nie mitten in einer Eingabe
    let geladen = false; const war = !!navigator.serviceWorker.controller, neu = () => { if (geladen) return; geladen = true; location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!war) return; if (B.offen) B.danach = neu; else neu(); });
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
    else if (bereich(h) && bereich(h) !== R_.view) geh(h);
  });
}
window.__lc = { cleanWochenziele, hauptZiel, wegWochen, ansagen, cleanAblauf, ergebnis, flach, gespielt, STIMME, band: bandTest, himmelStand, sonne, ohneLinks, stuecke, langGrenze, pulsRichtung, pulsTempo, aendere, entferne, falleAus, lege, setzeErledigt, verschiebe, hinweise, laeufeNachTag, tagBild, ueblich, wochenBild, store, parseDur, isDate, checkDay, buildImport, wendeAn, get gesperrt() { return Z.gesperrt; }, runs, wochenplan, einheitenAm, ausText, normText, tagText, ernTag, setzeTag, konfliktAm, istErledigt, wochenMitPlan, save, render, weekSummary, syncNow: () => runSync(true), Z, get meta() { return Z.meta; }, S };
{ const f = document.getElementById('startfehler'); if (f) f.remove(); }   // doch noch gestartet (langsame Verbindung)
