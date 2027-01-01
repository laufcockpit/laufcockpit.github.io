/* Lauf: Zeile in Listen, Eintragen und Bearbeiten. */
import { DAY, de, dLong, dShort, dur, isDate, MON, num, ORTE, pace, parse, parseDur, parsePace, todayIso, typKey } from '../datum.js';
import { neueRunId } from '../import.js';
import { einheitenAm, runs, verschiebe } from '../modell.js';
import { ueblich } from '../planung.js';
import { cleanBeschwerden, runTitle } from '../rechnen.js';
import { save, store, Z } from '../store.js';
import { basis, chipsGet, chipsSet, closeSheet, formVals, openSheet, setBasis, spalteFrei, statt } from './bogen.js';
import { $, h, toast, zeichen } from './dom.js';
import { kurzTag } from './einheit.js';
import { neuZeichnen } from './rahmen.js';
import { schuhFeld } from './schuhe.js';
import { openDetail } from './tagbogen.js';

export function runRow(r, opts) {
  const d = parse(r.datum);
  const bits = [r.kern, r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? r.hf + ' bpm' : null].filter(Boolean).join(', ');
  return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id), 'aria-label': dLong(r.datum) + ', ' + runTitle(r) + (r.km ? ', ' + de(r.km, 2) + ' Kilometer' : '') },
    h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
    h('span', { class: 'what' }, h('b', null, zeichen(r.typ), h('span', { text: runTitle(r) })), h('small', { text: bits || (r.notiz || '') })),
    h('span', { class: 'amt' }, r.km ? de(r.km, 2) : '–', r.km ? h('small', { text: 'km' }) : null)));
}

// ---- Lauf ----
const BCHIP = ['b-vorfuss', 'b-wade', 'b-knie']; let beAlt = [];
let editRun = null, runDs = null, vorlage = null;   // runDs: Dauer beim Öffnen; vorlage: geplante Einheit, aus der eingetragen wird
const fr = $('#f-run'); let SF = null;   // SF: Schuhauswahl dieses Formulars
const schlage = () => { if (SF) SF.schlage(chipsGet('typ', fr) || 'Locker', $('#r-datum').value || todayIso()); };
function syncQ() { $('#r-q').hidden = chipsGet('typ', fr) !== 'Qualität'; }
$('[data-chips="typ"]', fr).addEventListener('change', () => { syncQ(); runHint(); schlage(); });
$('#r-datum').addEventListener('change', schlage);
export function openRun(id, vor) { statt(() => oeffne(id, vor)); }
function oeffne(id, vor) {
  const r = id ? store.laeufe[id] : null; editRun = id || null; vorlage = !id && vor ? vor : null; const p = vorlage || {}; runDs = r ? r.dauer_s : null;
  $('#s-run-t').textContent = r ? 'Lauf vom ' + dShort(r.datum) : 'Lauf eintragen';
  $('#r-datum').value = r ? r.datum : p.datum || todayIso();
  chipsSet('typ', r ? r.typ : p.typ || 'Locker', fr); chipsSet('ort', r ? r.ort || 'draußen' : p.ort || 'draußen', fr);
  $('#r-km').value = r && r.km != null ? de(r.km, 2).replace(/,00$/, '') : '';
  $('#r-dauer').value = r && r.dauer_s ? dur(r.dauer_s) : '';
  $('#r-hf').value = r && r.hf != null ? r.hf : ''; $('#r-hfmax').value = r && r.hf_max != null ? r.hf_max : ''; $('#r-hm').value = r && r.hm != null ? r.hm : '';
  chipsSet('intensitaet', r ? r.intensitaet : p.intensitaet || null, fr); $('#r-kern').value = r && r.kern ? r.kern : p.kern || ''; $('#r-kernpace').value = r && r.kern_pace_s ? pace(r.kern_pace_s) : '';
  chipsSet('rpe', r ? r.rpe : null, fr); chipsSet('ferse', r ? r.ferse : null, fr); chipsSet('energie', r ? r.energie : null, fr); chipsSet('schlaf', r ? r.schlaf : null, fr); chipsSet('magen', r ? r.magen : null, fr);
  // Weitere Stellen nur zeigen, wenn dort schon etwas steht
  const BE = (r && cleanBeschwerden(r.beschwerden)) || [], frei = BE.find((x) => !ORTE.includes(x.ort)); beAlt = BE;
  ORTE.forEach((o, i) => { const x = BE.find((y) => y.ort === o); chipsSet(BCHIP[i], x ? x.wert : null, fr); }); $('#r-bort').value = frei ? frei.ort : ''; chipsSet('b-frei', frei ? frei.wert : null, fr); $('#r-orte').open = !!BE.length;
  $('#r-strecke').value = r && r.strecke ? r.strecke : ''; $('#r-notiz').value = r && r.notiz ? r.notiz : '';
  $('#dl-strecken').replaceChildren(...Array.from(new Set(Object.values(store.laeufe).map((x) => x && x.strecke).filter(Boolean))).map((n) => h('option', { value: n })));
  SF = schuhFeld($('#r-schuh'), r); schlage();
  const del = $('#r-del'); del.hidden = !r; del.dataset.armed = ''; del.lastChild.textContent = 'Löschen';
  $('#r-err').textContent = '';
  syncQ(); setBasis($('#s-run'));
  // Vom Laufmodus vorausgefüllt: nach dem Merken des Ausgangsstands, damit die App vor dem Verwerfen fragt
  if (vorlage) { if (p.km) $('#r-km').value = de(p.km, 2); if (p.dauer_s) $('#r-dauer').value = dur(p.dauer_s); if (p.kern_pace_s) $('#r-kernpace').value = pace(p.kern_pace_s); if (p.notiz) $('#r-notiz').value = p.notiz; }
  runHint();
  openSheet($('#s-run'));
}
export const hintTxt = (sec, km) => (sec && km ? 'Gelesen als ' + dur(sec) + ', das sind ' + pace(sec / km) + ' /km' : '');
// Tempo beim Tippen, dazu eine Rückfrage bei Werten weit neben dem Üblichen (Zahlendreher, falsche Einheit)
function runHint() {
  const km = num($('#r-km').value), sec = parseDur($('#r-dauer').value, km), typ = chipsGet('typ', fr) || 'Locker', T = ueblich(runs().filter((x) => x.id !== editRun)), norm = T[typKey(typ)];
  let t = hintTxt(sec, km);
  if (t && norm && typ !== 'Wettkampf') { const q = sec / km / norm; if (q < 0.8 || q > 1.3) t += '. Deutlich ' + (q < 1 ? 'schneller' : 'langsamer') + ' als sonst (' + pace(norm) + '). Stimmen Distanz und Dauer?'; }
  $('#r-hint').textContent = t;
}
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
  if (chipsGet('b-frei', fr) && !$('#r-bort').value.trim()) { err.textContent = 'Schreib dazu, welche Stelle du meinst.'; return; }
  const doc = { ...(alt || {}) }, set = (k, v, ...ids) => { if (!neu(...ids)) return; if (v == null || v === '') delete doc[k]; else doc[k] = v; };
  const rpe = chipsGet('rpe', fr), ferse = chipsGet('ferse', fr), txt = (id) => $(id).value.trim();
  set('datum', datum, 'r-datum'); set('typ', typ, 'c:typ'); set('ort', chipsGet('ort', fr) || 'draußen', 'c:ort');
  set('km', km, 'r-km'); set('dauer_s', ds, 'r-dauer');
  if (alt && !neu('r-dauer') && ds && alt.dauer_s === runDs && Math.abs(ds - runDs) > 1) doc.dauer_s = ds;   // früher falsch gelesen (1:35 als 95 s): so speichern, wie es angezeigt wird
  set('hf', hf, 'r-hf'); set('hf_max', hfm, 'r-hfmax'); set('hm', hm, 'r-hm');
  set('rpe', rpe ? +rpe : null, 'c:rpe'); set('ferse', ferse != null ? +ferse : null, 'c:ferse');
  if (neu(...BCHIP.map((c) => 'c:' + c), 'c:b-frei', 'r-bort')) {
    const ort = $('#r-bort').value.trim(), da = beAlt.filter((x) => !ORTE.includes(x.ort)).slice(1);   // mehr als eine freie Stelle (aus einem Code) nicht verlieren
    const L = ORTE.map((o, i) => ({ ort: o, wert: +chipsGet(BCHIP[i], fr) })).concat(ort ? [{ ort, wert: +(chipsGet('b-frei', fr) || 1) }] : [], da).filter((x) => x.wert);
    if (L.length) doc.beschwerden = L; else delete doc.beschwerden;
  }
  if (!$('#r-schuh').hidden) set('schuh', chipsGet('schuh', fr), 'c:schuh');
  ['energie', 'schlaf', 'magen'].forEach((k) => set(k, chipsGet(k, fr), 'c:' + k));
  set('strecke', txt('#r-strecke'), 'r-strecke'); set('notiz', txt('#r-notiz'), 'r-notiz');
  if (q) { set('intensitaet', chipsGet('intensitaet', fr), 'c:intensitaet'); set('kern', txt('#r-kern'), 'r-kern'); set('kern_pace_s', kp, 'r-kernpace'); }
  else if (neu('c:typ')) ['intensitaet', 'kern', 'kern_pace_s'].forEach((k) => delete doc[k]);
  doc.geaendert = new Date().toISOString();
  let id = editRun;
  if (!id) id = neueRunId(datum);   // beim Ändern des Datums bleibt die id, sonst stünde der Lauf nach dem Abgleich doppelt
  store.laeufe[id] = doc;
  // An einem anderen Tag gelaufen als geplant: Die Einheit wandert mit, sonst stünde sie dort weiter als offen
  let mit = '', rueck = null; const abstand = vorlage && vorlage.planTag ? Math.abs(+parse(doc.datum) - +parse(vorlage.planTag)) / DAY : 0;
  if (abstand && abstand <= 3 && vorlage.planId && einheitenAm(vorlage.planTag).some((u) => u.id === vorlage.planId) && !einheitenAm(doc.datum).some((u) => u.art === 'lauf' && u.status !== 'entfallen')) { rueck = verschiebe(vorlage.planId, vorlage.planTag, doc.datum); mit = '. Die geplante Einheit steht jetzt auch am ' + kurzTag(doc.datum); }
  if (!save()) { if (alt) store.laeufe[id] = alt; else delete store.laeufe[id]; if (rueck) rueck(); Z.rev++; return; }   // Speicher voll: nichts halb übernehmen
  if (vorlage && vorlage.gespeichert) vorlage.gespeichert();
  const neuer = !editRun; closeSheet($('#s-run'), spalteFrei(), spalteFrei());
  toast((neuer ? 'Lauf eingetragen' : 'Lauf gespeichert') + mit, rueck ? { text: 'Einheit zurück', fn: () => { if (rueck()) { save(); neuZeichnen(); } } } : null);
  neuZeichnen(); if (spalteFrei()) openDetail(id);
});
$('#r-del').addEventListener('click', () => {
  const b = $('#r-del');
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.lastChild.textContent = 'Wirklich löschen?'; return; }
    const id = editRun, war = store.laeufe[id]; delete store.laeufe[id]; save(); closeSheet($('#s-run')); neuZeichnen();
  toast('Lauf gelöscht', { text: 'Rückgängig', fn: () => { if (store.laeufe[id]) return; store.laeufe[id] = war; save(); neuZeichnen(); } });
});
