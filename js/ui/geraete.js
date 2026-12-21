/* Geräte-Abgleich: Ablauf, Zustand und Dialog. */
import { localState, saveCfg, setzeZustand, Z } from '../store.js';
import { B, closeSheet, openSheet, setBasis } from './bogen.js';
import { $, toast } from './dom.js';
import { render } from './rahmen.js';
import * as LCSync from '../abgleich.js';

export const S = { busy: false, err: '', again: false, offline: false, timer: null };
function applyMerged(m) { setzeZustand(m); if (B.offen) B.stale = true; else render(); }
const SYNC_ERR = {
  PASS: 'Das Passwort passt nicht zu den Daten im Repo. Auf allen Geräten muss exakt dasselbe stehen.',
  AUTH: 'Der Token wurde abgelehnt. Prüfe, ob er vollständig kopiert ist und noch gültig ist.',
  DENIED: 'Der Token darf dieses Repo nicht lesen oder schreiben. „Contents“ muss auf „Read and write“ stehen.',
  NOREPO: 'Repo nicht gefunden. Prüfe den Namen und ob der Token genau dieses Repo ausgewählt hat.',
  CONFLICT: 'Mehrere Geräte haben gleichzeitig geschrieben. Versuch es gleich noch einmal.',
  NET: 'Keine Verbindung zu GitHub. Es wird später erneut versucht.',
  FORMAT: 'Die Datei im Repo ist kein Lauf-Cockpit-Abgleich.'
};
const syncErrText = (e) => SYNC_ERR[e && e.code] || ('Abgleich fehlgeschlagen: ' + ((e && e.message) || e));
const fmtWhen = (ms) => { const d = new Date(ms), t = new Date(); const hm = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === t.toDateString() ? 'heute, ' + hm : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }) + ', ' + hm; };
export function paintSync() {
  const on = !!Z.cfg;
  $('#m-sync-t').textContent = on ? 'Jetzt abgleichen' : 'Geräte-Abgleich einrichten';
  $('#m-sync-s').textContent = !on ? 'Handy und Laptop über ein privates GitHub-Repo, verschlüsselt' : S.busy ? 'Gleicht gerade ab …' : S.err ? S.err : Z.cfg.last ? 'Zuletzt abgeglichen: ' + fmtWhen(Z.cfg.last) : 'Noch nicht abgeglichen';
  $('#m-sync-s').style.color = on && S.err && !S.busy ? 'var(--bad)' : '';
  $('#m-sync-off-li').hidden = !on;
  if (!on) { const o = $('#m-sync-off'); o.dataset.armed = ''; }
  document.querySelectorAll('.iconbtn[aria-label^="Daten"]').forEach((b) => b.classList.toggle('warn', !!(Z.cfg && S.err && !S.offline)));
}
export function syncSoon(ms) { clearTimeout(S.timer); S.timer = setTimeout(() => runSync(false), ms); }
export async function runSync(manual) {
  if (!Z.cfg || Z.gesperrt) return;
  if (S.busy) { S.again = true; return; }
  S.busy = true; S.err = ''; S.offline = false; paintSync();
  try {
    for (let i = 0; i < 5; i++) {
      S.again = false;
      const snap = LCSync.canon(localState());
      const res = await LCSync.run(Z.cfg, localState());
      if (LCSync.canon(localState()) !== snap) { S.again = true; }      // währenddessen lokal geändert: nicht überschreiben, nochmal
      else if (res.changedLocal) applyMerged(res.merged);
      if (!S.again) break;
    }
    if (Z.cfg) { Z.cfg.last = Date.now(); saveCfg(); }
    if (manual) toast('Abgleich fertig');
  } catch (e) {
    S.err = syncErrText(e); S.offline = e && e.code === 'NET';
    if (manual) toast(S.err);
  } finally { S.busy = false; paintSync(); }
}
$('#m-sync').addEventListener('click', () => {
  if (Z.cfg) { runSync(true); return; }
  closeSheet($('#s-data'), false, true);
  setTimeout(() => { $('#y-err').textContent = ''; ['y-token', 'y-pass', 'y-pass2'].forEach((id) => { $('#' + id).value = ''; }); $('#y-repo').value = 'laufcockpit/daten'; setBasis($('#s-sync')); openSheet($('#s-sync')); }, 30);
});
$('#m-sync-off').addEventListener('click', () => {
  const o = $('#m-sync-off'), t = $('#m-sync-off-t'), sub = $('#m-sync-off-s');
  if (!o.dataset.armed) { o.dataset.armed = '1'; t.textContent = 'Wirklich trennen?'; sub.textContent = 'Noch einmal tippen. Token und Passwort werden auf diesem Gerät gelöscht, deine Daten bleiben.'; return; }
  Z.cfg = null; saveCfg(); S.err = ''; o.dataset.armed = ''; t.textContent = 'Abgleich trennen'; sub.textContent = 'Die Daten auf diesem Gerät bleiben erhalten';
  paintSync(); toast('Abgleich getrennt');
});
$('#f-sync').addEventListener('submit', async (e) => {
  e.preventDefault();
  const er = $('#y-err'), go = $('#y-go'); er.textContent = '';
  const repo = $('#y-repo').value.trim(), token = $('#y-token').value.trim(), pass = $('#y-pass').value, pass2 = $('#y-pass2').value;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { er.textContent = 'Der Repo-Name sieht so aus: konto/repo.'; return; }
  if (token.length < 20) { er.textContent = 'Füge den Token vollständig ein. Er beginnt mit „github_pat_“.'; return; }
  if (pass.length < 8) { er.textContent = 'Das Passwort braucht mindestens 8 Zeichen.'; return; }
  if (pass !== pass2) { er.textContent = 'Die beiden Passwörter sind nicht gleich.'; return; }
  go.disabled = true; go.textContent = 'Verbinde …';
  try {
    const trial = { repo, token, pass, path: LCSync.FILE };
    const res = await LCSync.run(trial, localState());
    Z.cfg = Object.assign({}, trial, { last: Date.now() }); saveCfg(); S.err = ''; S.offline = false;
    if (res.changedLocal) applyMerged(res.merged);
    closeSheet($('#s-sync')); toast(res.pushed ? 'Verbunden und abgeglichen' : 'Verbunden, alles schon aktuell');
  } catch (ex) { er.textContent = syncErrText(ex); }
  finally { go.disabled = false; go.textContent = 'Verbinden'; paintSync(); }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Z.cfg && Date.now() - (Z.cfg.last || 0) > 20000) syncSoon(300); });
window.addEventListener('online', () => { if (Z.cfg) syncSoon(500); });
setInterval(() => { if (Z.cfg && document.visibilityState === 'visible' && !S.busy) syncSoon(0); }, 180000);
