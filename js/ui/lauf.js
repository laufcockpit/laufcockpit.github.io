/* Lauf: Zeile, Eintragen, Details. */
import { de, dLong, dShort, dur, ETAG, FERSE, FTAG, isDate, MON, num, pace, parse, parseDur, parsePace, todayIso } from '../datum.js';
import { freeRunId } from '../import.js';
import { runs } from '../modell.js';
import { runTitle } from '../rechnen.js';
import { save, store } from '../store.js';
import { basis, chipsGet, chipsSet, closeSheet, formVals, openSheet, setBasis } from './bogen.js';
import { $, h, tag, toast, typDot } from './dom.js';
import { render } from './rahmen.js';

export function runRow(r, opts) {
  const d = parse(r.datum);
  const bits = [r.kern, r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? r.hf + ' bpm' : null].filter(Boolean).join(', ');
  return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id), 'aria-label': dLong(r.datum) + ', ' + runTitle(r) + (r.km ? ', ' + de(r.km, 2) + ' Kilometer' : '') },
    h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
    h('span', { class: 'what' }, h('b', null, typDot(r.typ), h('span', { text: runTitle(r) })), h('small', { text: bits || (r.notiz || '') })),
    h('span', { class: 'amt' }, r.km ? de(r.km, 2) : '–', r.km ? h('small', { text: 'km' }) : null)));
}

// ---- Lauf ----
let editRun = null, runDs = null;   // runDs: Dauer beim Öffnen
const fr = $('#f-run');
function syncQ() { $('#r-q').hidden = chipsGet('typ', fr) !== 'Qualität'; }
$('[data-chips="typ"]', fr).addEventListener('change', syncQ);
export function openRun(id) {
  const r = id ? store.laeufe[id] : null; editRun = id || null; runDs = r ? r.dauer_s : null;
  $('#s-run-t').textContent = r ? 'Lauf vom ' + dShort(r.datum) : 'Lauf eintragen';
  $('#r-datum').value = r ? r.datum : todayIso();
  chipsSet('typ', r ? r.typ : 'Locker', fr); chipsSet('ort', r ? r.ort || 'draußen' : 'draußen', fr);
  $('#r-km').value = r && r.km != null ? de(r.km, 2).replace(/,00$/, '') : '';
  $('#r-dauer').value = r && r.dauer_s ? dur(r.dauer_s) : '';
  $('#r-hf').value = r && r.hf != null ? r.hf : ''; $('#r-hfmax').value = r && r.hf_max != null ? r.hf_max : ''; $('#r-hm').value = r && r.hm != null ? r.hm : '';
  chipsSet('intensitaet', r ? r.intensitaet : null, fr); $('#r-kern').value = r && r.kern ? r.kern : ''; $('#r-kernpace').value = r && r.kern_pace_s ? pace(r.kern_pace_s) : '';
  chipsSet('rpe', r ? r.rpe : null, fr); chipsSet('ferse', r ? r.ferse : null, fr); chipsSet('energie', r ? r.energie : null, fr); chipsSet('schlaf', r ? r.schlaf : null, fr); chipsSet('magen', r ? r.magen : null, fr);
  $('#r-strecke').value = r && r.strecke ? r.strecke : ''; $('#r-notiz').value = r && r.notiz ? r.notiz : '';
  $('#dl-strecken').replaceChildren(...Array.from(new Set(Object.values(store.laeufe).map((x) => x && x.strecke).filter(Boolean))).map((n) => h('option', { value: n })));
  const del = $('#r-del'); del.hidden = !r; del.dataset.armed = ''; del.lastChild.textContent = 'Löschen';
  $('#r-err').textContent = '';
  syncQ(); runHint(); setBasis($('#s-run'));
  openSheet($('#s-run'));
}
export const hintTxt = (sec, km) => (sec && km ? 'Gelesen als ' + dur(sec) + ', das sind ' + pace(sec / km) + ' /km' : '');
function runHint() { const km = num($('#r-km').value); $('#r-hint').textContent = hintTxt(parseDur($('#r-dauer').value, km), km); }
['#r-km', '#r-dauer'].forEach((q) => $(q).addEventListener('input', runHint));
fr.addEventListener('submit', (e) => {
  e.preventDefault();
  const err = $('#r-err'); err.textContent = '';
  const alt = editRun ? store.laeufe[editRun] : null, war = basis.get($('#s-run')) || {}, jetzt = formVals($('#s-run'));
  const neu = (...ids) => !alt || ids.some((id) => jetzt[id] !== war[id]);   // nur geänderte Felder prüfen und schreiben
  const datum = $('#r-datum').value;
  if (neu('r-datum')) {
    if (!isDate(datum)) { err.textContent = 'Bitte ein Datum wählen.'; return; }
    if (datum > todayIso()) { err.textContent = 'Das Datum liegt in der Zukunft. Geplante Läufe gehören in den Wochenplan.'; return; }
  }
  const km = num($('#r-km').value), kp = parsePace($('#r-kernpace').value);
  if (Number.isNaN(km) || (km != null && (km <= 0 || km > 300))) { err.textContent = 'Distanz bitte als Zahl in Kilometern, z. B. 10,71.'; return; }
  const ds = parseDur($('#r-dauer').value, km);
  if (neu('r-km', 'r-dauer') && Number.isNaN(ds)) { err.textContent = Number.isNaN(parseDur($('#r-dauer').value, null)) || !km ? 'Dauer bitte mit Sekunden als mm:ss oder h:mm:ss, z. B. 1:10:41.' : 'Distanz und Dauer passen nicht zusammen. Prüfe beide Werte, die Dauer als mm:ss oder h:mm:ss.'; return; }
  const typ = chipsGet('typ', fr) || 'Locker', q = typ === 'Qualität';
  if (q && neu('r-kernpace') && Number.isNaN(kp)) { err.textContent = 'Pace bitte als m:ss, z. B. 4:50.'; return; }
  const hf = num($('#r-hf').value), hfm = num($('#r-hfmax').value), hm = num($('#r-hm').value);
  const aus = (v, lo, hi) => v != null && !(v >= lo && v <= hi);
  if (neu('r-hf', 'r-hfmax') && (aus(hf, 30, 250) || aus(hfm, 30, 250))) { err.textContent = 'Puls bitte zwischen 30 und 250.'; return; }
  if (neu('r-hf', 'r-hfmax') && hf != null && hfm != null && hfm < hf) { err.textContent = 'Der maximale Puls ist niedriger als der Durchschnitt. Sind die Felder vertauscht?'; return; }
  if (neu('r-hm') && aus(hm, 0, 9000)) { err.textContent = 'Höhenmeter bitte zwischen 0 und 9000.'; return; }
  if (km == null && !$('#r-dauer').value.trim()) { err.textContent = 'Trag mindestens Distanz oder Dauer ein.'; return; }
  // Auf dem aktuellen Stand aufsetzen: Unbekannte Felder und Änderungen aus einem anderen Fenster bleiben erhalten
  const doc = { ...(alt || {}) }, set = (k, v, ...ids) => { if (!neu(...ids)) return; if (v == null || v === '') delete doc[k]; else doc[k] = v; };
  const rpe = chipsGet('rpe', fr), ferse = chipsGet('ferse', fr), txt = (id) => $(id).value.trim();
  set('datum', datum, 'r-datum'); set('typ', typ, 'c:typ'); set('ort', chipsGet('ort', fr) || 'draußen', 'c:ort');
  set('km', km, 'r-km'); set('dauer_s', ds, 'r-dauer');
  if (alt && !neu('r-dauer') && ds && alt.dauer_s === runDs && Math.abs(ds - runDs) > 1) doc.dauer_s = ds;   // früher falsch gelesen (1:35 als 95 s): so speichern, wie es angezeigt wird
  set('hf', hf, 'r-hf'); set('hf_max', hfm, 'r-hfmax'); set('hm', hm, 'r-hm');
  set('rpe', rpe ? +rpe : null, 'c:rpe'); set('ferse', ferse != null ? +ferse : null, 'c:ferse');
  ['energie', 'schlaf', 'magen'].forEach((k) => set(k, chipsGet(k, fr), 'c:' + k));
  set('strecke', txt('#r-strecke'), 'r-strecke'); set('notiz', txt('#r-notiz'), 'r-notiz');
  if (q) { set('intensitaet', chipsGet('intensitaet', fr), 'c:intensitaet'); set('kern', txt('#r-kern'), 'r-kern'); set('kern_pace_s', kp, 'r-kernpace'); }
  else if (neu('c:typ')) ['intensitaet', 'kern', 'kern_pace_s'].forEach((k) => delete doc[k]);
  doc.geaendert = new Date().toISOString();
  let id = editRun;
  if (!id) id = freeRunId(datum);
  else if (alt && alt.datum !== doc.datum && id.startsWith(alt.datum)) { delete store.laeufe[id]; id = freeRunId(doc.datum); }
  store.laeufe[id] = doc;
  if (!save()) return;
  closeSheet($('#s-run'));
  toast(editRun ? 'Lauf gespeichert' : 'Lauf eingetragen');
  render();
});
$('#r-del').addEventListener('click', () => {
  const b = $('#r-del');
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.lastChild.textContent = 'Wirklich löschen?'; return; }
  delete store.laeufe[editRun]; save(); closeSheet($('#s-run')); toast('Lauf gelöscht'); render();
});

// ---- Details ----
let detailId = null;
export function openDetail(id) {
  const raw = store.laeufe[id]; if (!raw) return; detailId = id;
  const r = runs().find((x) => x.id === id);
  $('#s-detail-t').textContent = dLong(r.datum);
  const b = $('#detail-b');
  const cells = [['Distanz', r.km != null ? de(r.km, 2) : null, 'km'], ['Dauer', r.dauer_s ? dur(r.dauer_s) : null, ''], ['Pace', r.pace_s ? pace(r.pace_s) : null, '/km'], ['Ø Puls', r.hf ? String(r.hf) : null, 'bpm'], ['Max. Puls', r.hf_max ? String(r.hf_max) : null, 'bpm'], ['Höhenmeter', r.hm != null ? String(r.hm) : null, 'm'], ['RPE', r.rpe ? String(r.rpe) : null, ''], ['Schläge/km', r.hf && r.pace_s ? String(Math.round(r.hf * r.pace_s / 60)) : null, '']].filter((c) => c[1]);
  b.replaceChildren(...[
    h('div', { class: 'fs' }, h('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap' }, typDot(r.typ), h('b', { style: 'font-size:18px', text: runTitle(r) }), r.strecke ? tag(r.strecke, 'dusk') : null),
      r.kern ? h('p', { style: 'font-size:17px' }, h('b', { text: r.kern }), r.kern_pace_s ? ', Ø ' + pace(r.kern_pace_s) + ' /km' : '') : null,
      h('dl', { class: 'kv k3' }, cells.map(([k, v, u]) => h('div', null, h('dt', { text: k }), h('dd', null, v, u ? h('small', { text: u }) : null))))),
    (r.ferse != null || r.energie || r.schlaf || r.magen) ? h('div', { class: 'fs' }, h('span', { class: 'lab', text: 'Körper' }), h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, r.ferse != null ? tag('Ferse ' + FERSE[r.ferse], FTAG[r.ferse]) : null, r.energie ? tag('Energie ' + r.energie, ETAG[r.energie]) : null, r.schlaf ? tag('Schlaf ' + r.schlaf, r.schlaf === 'gut' ? 'ok' : r.schlaf === 'schlecht' ? 'warn' : '') : null, r.magen ? tag('Magen ' + r.magen, r.magen === 'ok' ? 'ok' : 'warn') : null)) : null,
    r.notiz ? h('div', { class: 'fs' }, h('span', { class: 'lab', text: 'Notiz' }), h('p', { style: 'color:var(--ink-2)', text: r.notiz })) : null].filter(Boolean));
  openSheet($('#s-detail'));
}
$('#d-edit').addEventListener('click', () => { const id = detailId; closeSheet($('#s-detail'), false, true); setTimeout(() => openRun(id), 30); });
