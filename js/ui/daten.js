/* Daten: Backup, Woche an Claude, alles löschen, Installation. */
import { APP_VERSION, isDate, isObj, plural, todayIso } from '../datum.js';
import { wochenMitPlan } from '../modell.js';
import { weekSummary } from '../rechnen.js';
import { DEFEKT_KEY, leeren, persist, saveCfg, store, Z } from '../store.js';
import { B, closeSheet, openSheet } from './bogen.js';
import { $, h, icon, saveFile, toast } from './dom.js';
import { openImport, showPreview } from './einfuegen.js';
import { paintSync, S } from './geraete.js';
import { hinweisErledigt } from './heute.js';
import { R_, render } from './rahmen.js';

export const dataBtn = () => h('button', { class: 'iconbtn datenbtn' + (Z.cfg && S.err && !S.offline ? ' warn' : ''), type: 'button', 'aria-label': 'Daten, Import und Backup', onclick: () => openData() }, icon('daten'));
export const laufBtn = () => h('button', { class: 'btn laufneu', type: 'button', 'aria-label': 'Lauf eintragen' }, icon('plus'), h('span', { class: 'lang', text: 'Lauf eintragen' }), h('span', { class: 'kurz', text: 'Lauf' }));
export function openData() {
  const n = Object.keys(store.laeufe).length, z = Object.keys(store.ziele).length;
  $('#m-info').textContent = 'Auf diesem Gerät: ' + plural(n, 'Lauf', 'Läufe') + ', ' + plural(z, 'Wettkampf', 'Wettkämpfe') + ', ' + plural(wochenMitPlan().size, 'Wochenplan', 'Wochenpläne') + (Z.cfg ? '. Die Daten verlassen das Gerät nur verschlüsselt (Abgleich), als Backup-Datei oder wenn du die Woche kopierst. App-Version ' : '. Die Daten verlassen das Gerät nur, wenn du ein Backup speicherst oder die Woche kopierst. App-Version ') + APP_VERSION + '.' + (() => { const x = Object.values(store.laeufe).concat(Object.values(store.ziele)).filter((e) => !e || !isDate(e.datum)).length; return x ? ' ' + plural(x, 'Eintrag hat', 'Einträge haben') + ' kein gültiges Datum und ' + (x === 1 ? 'wird' : 'werden') + ' nicht angezeigt.' : ''; })();
  const w = $('#m-wipe'); w.dataset.armed = ''; $('#m-wipe-t').textContent = 'Alle Daten löschen'; $('#m-wipe-s').textContent = Z.cfg ? 'Läufe, Wettkämpfe und Pläne auf diesem Gerät. Der Abgleich wird getrennt.' : 'Läufe, Wettkämpfe und Pläne auf diesem Gerät';
  paintSync(); openSheet($('#s-data'));
}
$('#m-import').addEventListener('click', () => { openImport(''); });
$('#m-week').addEventListener('click', () => wocheKopieren());
export async function wocheKopieren(mo) {
  const txt = weekSummary(mo);
  try { await navigator.clipboard.writeText(txt); toast('Woche kopiert. Jetzt im Chat einfügen.'); }
  catch (e) { openImport(''); $('#s-import-t').textContent = 'Woche an Claude'; $('#i-code').value = txt; $('#i-err').textContent = 'Kopieren wurde blockiert. Markiere den Text und kopiere ihn von Hand.'; $('#i-apply').hidden = true; $('#i-paste-btn').hidden = true; }
}
export function backupSpeichern() {
  const data = { app: 'laufcockpit', version: 2, exportiert: new Date().toISOString(), laeufe: store.laeufe, ziele: store.ziele, plan: store.plan, einst: store.einst };
  saveFile(JSON.stringify(data, null, 1), 'laufcockpit-backup-' + todayIso() + '.json');
  toast('Backup gespeichert');
}
$('#m-backup').addEventListener('click', () => { backupSpeichern(); hinweisErledigt(); if (R_.view === 'heute') B.stale = true; });
$('#m-restore').addEventListener('click', () => $('#m-file').click());
$('#m-file').addEventListener('change', async (e) => {
  const f = e.target.files && e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!isObj(d) || !d.laeufe || typeof d.laeufe !== 'object') throw new Error('kein Lauf-Cockpit-Backup');
    const liste = (x) => (Array.isArray(x) ? x : isObj(x) ? Object.entries(x).map(([id, r]) => (isObj(r) ? { ...r, id } : r)) : []);
    const payload = { laeufe: liste(d.laeufe), ziele: liste(d.ziele), plan: d.plan, einst: d.einst };
    openImport(''); $('#s-import-t').textContent = 'Backup laden'; $('#i-in').hidden = true; try { showPreview(payload, true); } catch (e2) { $('#i-err').textContent = 'Das Backup ließ sich nicht auswerten.'; }
  } catch (er) { toast('Die Datei ist kein gültiges Backup.'); }
});
$('#m-wipe').addEventListener('click', () => {
  const w = $('#m-wipe');
  if (!w.dataset.armed) { w.dataset.armed = '1'; $('#m-wipe-t').textContent = 'Wirklich alles löschen?'; $('#m-wipe-s').textContent = 'Noch einmal tippen. Speichere vorher ein Backup, wenn du die Daten behalten willst.'; return; }
  const synced = !!Z.cfg; Z.cfg = null; saveCfg(); S.err = '';
  leeren(); hinweisErledigt(); try { persist(); localStorage.removeItem(DEFEKT_KEY); } catch (e) {}
  closeSheet($('#s-data')); toast(synced ? 'Alle Daten gelöscht, Abgleich getrennt' : 'Alle Daten gelöscht'); render();
});

// ---- Installation (Edge/Chrome am Surface, Android) ----
let installEvt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#m-install-g').hidden = standalone(); });
window.addEventListener('appinstalled', () => { installEvt = null; $('#m-install-g').hidden = true; toast('Installiert. Du findest das Lauf-Cockpit jetzt im Startmenü.'); });
$('#m-install').addEventListener('click', async () => {
  if (!installEvt) return;
  closeSheet($('#s-data'), false, true);
  installEvt.prompt();
  try { await installEvt.userChoice; } catch (e) {}
  installEvt = null; $('#m-install-g').hidden = true;
});
