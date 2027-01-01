/* Import-Code und Backup prüfen, mit dem Stand vergleichen, übernehmen. Ohne Oberfläche. */
import { cleanAblauf, flach, summe } from './ablauf.js';
import { canon } from './abgleich.js';
import { addDays, DAUER_MAX, de, dShort, isDate, isObj, monday, PACE_MAX, PACE_MIN, TAGE, TAGN, todayIso, TYPN } from './datum.js';
import { ausText, dayEmpty, dayEq, eigenAm, einheitenAm, heimRoh, heimTag, inhalt, kurzVon, istEinheit, istHaken, konfliktAm, legeWocheAb, normText, planDay, runs, setzeGast, setzeRoh, setzeTag, tagText, textAm, uebernommen } from './modell.js';
import { cleanBeschwerden, cleanErn, cleanHoehe, cleanRennplan, cleanWochenziele } from './rechnen.js';
import { cleanSchuh, findeSchuh, istSchuh, neueSchuhId, schuhe, vorschlag } from './schuhe.js';
import { store, Z } from './store.js';

function b64urlDecode(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const bin = atob(str); const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0)); return new TextDecoder().decode(bytes); }
export function decodeCode(raw) {
  const m = String(raw || '').replace(/\s+/g, '').match(/LC1\.([A-Za-z0-9_\-+/=]+)/);
  if (!m) throw new Error('Kein Import-Code gefunden. Er beginnt mit „LC1.“.');
  let d; try { d = JSON.parse(b64urlDecode(m[1])); } catch (e) { throw new Error('Der Code ist unvollständig. Kopiere ihn noch einmal komplett aus dem Chat.'); }
  if (!isObj(d)) throw new Error('Der Code enthält keine Daten.');
  return d;
}
const TYPOK = ['Locker', 'Long', 'Qualität', 'Wettkampf'];
const okId = (id) => typeof id === 'string' && /^[\w-]{1,80}$/.test(id) && !(id in {});
const RUN_NUM = { km: [0.01, 300], dauer_s: [10, DAUER_MAX], hf: [30, 250], hf_max: [30, 250], hm: [0, 20000], rpe: [1, 10], kern_pace_s: [PACE_MIN, PACE_MAX], ferse: [0, 3] };
const RUN_TXT = ['intensitaet', 'kern', 'energie', 'schlaf', 'magen', 'strecke', 'notiz', 'geaendert'];
const RUN_NAME = { datum: 'Datum', typ: 'Art', ort: 'Ort', km: 'Distanz', dauer_s: 'Dauer', hf: 'Ø Puls', hf_max: 'max. Puls', hm: 'Höhenmeter', rpe: 'RPE', kern_pace_s: 'Kern-Pace', ferse: 'Ferse', beschwerden: 'Beschwerden', intensitaet: 'Format', kern: 'Kernteil', energie: 'Energie', schlaf: 'Schlaf', magen: 'Magen', strecke: 'Strecke', notiz: 'Notiz', schuh: 'Schuh' };
// Prüft einen Lauf. Ergebnis: { r } oder { grund }, dazu weg: Namen verworfener Einzelwerte.
// Backup (eigene Daten): Werte bleiben, wie sie sind, auch Felder, die diese Version nicht kennt.
function cleanRun(r, backup) {
  if (!isObj(r)) return { grund: 'nicht lesbar' };
  if (!isDate(r.datum)) return { grund: 'ungültiges Datum' };
  if (!TYPOK.includes(r.typ)) return { grund: 'unbekannte Art' };
  if (!backup && r.datum > addDays(todayIso(), 1)) return { grund: 'Datum liegt in der Zukunft' };
  const o = {}, weg = [];
  if (backup) Object.keys(r).forEach((k) => { if (k !== 'id' && !(k in RUN_NUM) && !RUN_TXT.includes(k)) o[k] = r[k]; });
  o.datum = r.datum; o.typ = r.typ; if (r.ort) o.ort = r.ort === 'Band' ? 'Band' : 'draußen';
  Object.entries(RUN_NUM).forEach(([k, [lo, hi]]) => {
    const v = r[k]; if (v == null || v === '') return;
    const n = typeof v === 'number' || typeof v === 'string' ? +v : NaN;
    if (isFinite(n) && (backup || (n >= lo && n <= hi && (k !== 'ferse' || n % 1 === 0)))) o[k] = n; else weg.push(RUN_NAME[k]);
  });
  if (o.ferse != null && ![0, 1, 2, 3].includes(o.ferse)) delete o.ferse;
  RUN_TXT.forEach((k) => { if (typeof r[k] === 'string' && r[k].trim()) o[k] = r[k].trim().slice(0, 500); });
  if (!backup && r.beschwerden != null) { const b = cleanBeschwerden(r.beschwerden); if (b) o.beschwerden = b; else weg.push(RUN_NAME.beschwerden); }
  return { r: o, weg };
}
// Von Hand eingetragen: Datum plus Zufall, damit zwei Geräte am selben Tag nicht dieselbe id vergeben
export const neueRunId = (datum) => { let id; do id = datum + '-h' + Math.random().toString(36).slice(2, 7); while (store.laeufe[id]); return id; };
export const freeRunId = (datum, belegt) => { let id = datum, n = 2; while (store.laeufe[id] || (belegt && belegt.has(id))) id = datum + '-' + n++; return id; };
// Baut aus Code oder Backup die Liste der Änderungen gegen den aktuellen Stand. Grundregel: Geändert wird nur, was darin steht.
// Stand eines Ziels zum Zeitpunkt der Vorschau (hat sich seitdem etwas geändert?)
const wochenStand = (mo) => canon(TAGE.map((k, i) => einheitenAm(addDays(mo, i))));
const wzStand = () => canon(Object.fromEntries(Object.entries(store.einst).filter(([k]) => /^wz-/.test(k))));
const standVon = (it) => (it.kind === 'wz' ? wzStand() : it.kind === 'plan' ? wochenStand(it.id) : canon(store[it.g][it.id]));
// Einheiten aus einem Code: [{ art, typ, titel, kurz, details, soll: { min, km, pace_s, kern }, ablauf }], höchstens sechs je Tag. ablauf: Blöcke für den Laufmodus, siehe ablauf.js
const ARTEN = ['lauf', 'gym', 'ruhe', 'sonst', 'notiz'], SOLL = { min: [1, 1440], km: [0.1, 300], pace_s: [PACE_MIN, PACE_MAX] };
export function cleanEinheiten(a, faul) {   // faul: Liste, in die Titel mit unlesbarem Ablauf kommen
  const tx = (x, n) => (typeof x === 'string' ? x.trim().slice(0, n) : '');
  return a.filter(isObj).slice(0, 6).map((x) => {
    let titel = tx(x.titel, 80).replace(/ \+ /g, ', '), kurz = tx(x.kurz, 40).replace(/\s*[+/]\s*/g, ' ').trim(); const details = tx(x.details, 1500); if (!titel && !kurz) return null;
    // Titel und Bahn-Text immer beide füllen, dann lässt sich der Tag im Plan-Editor eindeutig zurücklesen
    if (!titel) titel = kurz; if (!kurz) { const m = isObj(x.soll) && +x.soll.min; const w = titel.replace(/^(gym|krafttraining)\s+(?=\S)/i, ''); kurz = (/^long\s?run/i.test(w) ? 'Long Run' : /^\d/.test(w) ? w.replace(/[+/:,–].*$/, '').slice(0, 20).trim() : w.split(/[\s:,–+/]+/)[0].slice(0, 14)) + (m > 0 && m <= 1440 ? ' ' + Math.round(m) + '′' : ''); }
    const lies = ausText({ t: titel, z: kurz, d: '' })[0], e = { art: ARTEN.includes(x.art) ? x.art : lies.art }, soll = {};
    if (e.art === 'lauf') e.typ = TYPOK.includes(x.typ) ? x.typ : lies.typ || 'Locker';
    if (titel) e.titel = titel; if (kurz) e.kurz = kurz; if (details) e.details = details;
    if (isObj(x.soll)) { Object.entries(SOLL).forEach(([k, [lo, hi]]) => { const n = +x.soll[k]; if (x.soll[k] != null && n >= lo && n <= hi) soll[k] = n; }); if (tx(x.soll.kern, 200)) soll.kern = tx(x.soll.kern, 200); }
    const abl = e.art === 'lauf' && x.ablauf != null ? cleanAblauf(x.ablauf) : null;
    if (abl) e.ablauf = abl; else if (x.ablauf != null && faul) faul.push(titel || kurz);
    if (soll.min == null && lies.soll) soll.min = lies.soll.min;
    if (soll.min == null && abl) soll.min = Math.round(summe(flach(abl)) / 60);
    if (Object.keys(soll).length) e.soll = soll;
    if (lies.status) e.status = lies.status;
    return e;
  }).filter(Boolean);
}
export function buildImport(d, backup) {
  const items = [], skip = [], belegt = new Set(), arr = (x) => (Array.isArray(x) ? x : []);
  const eq = (a, b) => canon(a) === canon(b);
  const add = (g, kind, id, data, label, note) => { const da = store[g][id]; items.push({ g, kind, id, data, label, note, alt: canon(da), art: !da ? 'neu' : eq(da, data) ? 'gleich' : 'ersetzt' }); };
  // Schuhe zuerst, damit Läufe aus demselben Code sie schon nennen können. Gleicher Name: vorhandener Schuh, geändert wird nur, was im Code steht.
  let SL = schuhe();
  if (!backup) arr(d.schuhe).slice(0, 30).forEach((raw) => {
    const c = cleanSchuh(raw); if (!c) { skip.push('Schuh: ohne Namen oder nicht lesbar'); return; }
    const da = SL.find((x) => x.id === raw.id || x.name.toLowerCase() === c.name.toLowerCase()), id = da ? da.id : istSchuh(raw.id || '', c) ? raw.id : neueSchuhId();
    add('einst', 'schuh', id, { ...(store.einst[id] || {}), ...c }, 'Schuh: ' + c.name, c.fuer && c.fuer.length ? 'Vorschlag für ' + c.fuer.map((t) => TYPN[t]).join(', ') : ''); SL = SL.filter((x) => x.id !== id).concat({ fuer: [], ...(da || {}), ...c, id });
  });
  const RS = backup ? [] : runs();
  arr(d.laeufe).forEach((raw) => {
    const c = cleanRun(raw, backup);
    if (!c.r) { skip.push('Lauf' + (raw && typeof raw.datum === 'string' ? ' ' + (isDate(raw.datum) ? dShort(raw.datum) : '„' + raw.datum.slice(0, 20) + '“') : '') + ': ' + c.grund); return; }
    const r = c.r, rid = raw.id == null ? null : String(raw.id); let id = okId(rid) && !belegt.has(rid) ? rid : null;
    const nah = (a, b) => Math.abs(a - b) <= 0.01 * Math.max(a, b);
    const gleich = (x) => { const p = ['km', 'dauer_s'].filter((k) => x[k] != null && r[k] != null); return x.datum === r.datum && x.typ === r.typ && (p.length ? p.every((k) => nah(x[k], r[k])) : false); };
    // Von Hand eingetragene Läufe heißen nach dem Datum. Trifft ein Code zufällig diese id, muss es auch derselbe Lauf sein.
    if (!backup && id && /^\d{4}-\d{2}-\d{2}(-\d+)?$/.test(id) && store.laeufe[id] && (r.km != null || r.dauer_s != null) && !gleich(store.laeufe[id])) id = null;
    if (!id) {   // ohne id: derselbe Lauf nur, wenn Tag, Art und Umfang passen, sonst ein eigener Eintrag
      const f = Object.entries(store.laeufe).find(([k, x]) => !belegt.has(k) && x && gleich(x));
      id = f ? f[0] : freeRunId(r.datum, belegt);
    }
    const da = store.laeufe[id], neu = { ...(da || (backup ? {} : { ort: 'draußen' })), ...r };
    const faul = backup ? '' : neu.km == null && neu.dauer_s == null ? 'weder Distanz noch Dauer' : neu.km && neu.dauer_s && (r.km != null || r.dauer_s != null) && (neu.dauer_s / neu.km < PACE_MIN || neu.dauer_s / neu.km > PACE_MAX) ? 'Distanz und Dauer passen nicht zusammen' : '';
    if (faul) { skip.push('Lauf ' + dShort(r.datum) + ': ' + faul); return; }
    let sh = '';
    if (!backup) {   // Schuh aus dem Code, sonst bei neuen Läufen der Vorschlag nach Art. Ein schon gewählter bleibt.
      const s = findeSchuh(raw.schuh, SL), genannt = typeof raw.schuh === 'string' && raw.schuh.trim(), v = !s && !da && !genannt ? vorschlag(r.typ, r.datum, RS, SL) : null;
      if (s) neu.schuh = s.id; else if (v) neu.schuh = v.id; else if (genannt) sh = 'Schuh „' + genannt.slice(0, 40) + '“ gibt es hier nicht';
      if (!sh && (s || v) && (!da || da.schuh !== neu.schuh)) sh = 'Schuh: ' + (s || v).name + (v ? ' (Vorschlag)' : '');
    }
    belegt.add(id);
    if (da && r.typ !== 'Qualität' && da.typ === 'Qualität') ['intensitaet', 'kern', 'kern_pace_s'].forEach((k) => { if (r[k] == null) delete neu[k]; });
    const diff = da ? Object.keys(RUN_NAME).filter((k) => !eq(da[k], neu[k])).map((k) => RUN_NAME[k]) : [];
    add('laeufe', 'lauf', id, neu, dShort(r.datum) + ', ' + (TYPN[r.typ] || r.typ) + (r.km ? ', ' + de(r.km, 2) + ' km' : ''), [diff.length ? 'Geändert: ' + diff.join(', ') : '', sh, c.weg.length ? 'Nicht übernommen, weil unplausibel: ' + c.weg.join(', ') : ''].filter(Boolean).join('. '));
  });
  const zBelegt = new Set();
  arr(d.ziele).forEach((z) => {
    if (!isObj(z) || !z.name || !isDate(z.datum) || !(+z.distanz_km > 0 && +z.distanz_km <= 1000) || !(+z.zielzeit_s > 0)) { skip.push('Wettkampf' + (z && z.name ? ' „' + String(z.name).slice(0, 40) + '“' : '') + ': Angaben unvollständig oder ungültig'); return; }
    if (!backup && (+z.zielzeit_s / +z.distanz_km < PACE_MIN || +z.zielzeit_s / +z.distanz_km > PACE_MAX)) { skip.push('Wettkampf „' + String(z.name).slice(0, 40) + '“: Zielzeit passt nicht zur Distanz'); return; }
    let id = okId(z.id) && !zBelegt.has(z.id) ? z.id : null;
    if (!id) { const f = Object.entries(store.ziele).find(([k, x]) => !zBelegt.has(k) && x && x.name === z.name && x.datum === z.datum); id = f ? f[0] : 'z' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
    zBelegt.add(id);
    const da = store.ziele[id], gd = { ...(da || {}) };   // ohne Rennplan im Code bleibt der vorhandene samt Höhenprofil stehen
    if (backup) Object.keys(z).forEach((k) => { if (!['id', 'rennplan', 'hoehe', 'renn_notiz'].includes(k)) gd[k] = z[k]; });
    Object.assign(gd, { name: String(z.name).slice(0, 80), datum: z.datum, distanz_km: +z.distanz_km, zielzeit_s: +z.zielzeit_s });
    const rp = cleanRennplan(z.rennplan), hp = cleanHoehe(z.hoehe);
    if (rp) gd.rennplan = rp;
    if (hp && gd.rennplan) gd.hoehe = hp;
    if (typeof z.renn_notiz === 'string' && z.renn_notiz.trim() && gd.rennplan) gd.renn_notiz = z.renn_notiz.trim().slice(0, 400);
    add('ziele', 'ziel', id, gd, 'Wettkampf: ' + gd.name + (rp ? ' (mit Rennplan)' : ''), z.rennplan != null && !rp ? 'Der Rennplan darin ist ungültig' + (da && da.rennplan ? ', der bisherige bleibt' : '') : !rp && da && da.rennplan ? 'Rennplan und Höhenprofil bleiben' : '');
  });
  const plan = isObj(d.plan) ? d.plan : {}, BST = { plan, einst: {} };   // BST: Pläne und Einheiten des Backups, lesbar wie der eigene Stand
  if (backup && isObj(d.einst)) Object.entries(d.einst).forEach(([k, u]) => { if (okId(k) && istEinheit(k, u) && u.q && isDate(u.q.tag)) BST.einst[k] = u; });
  const einst = backup ? (isObj(d.einst) ? { ...d.einst } : {}) : { ...(isObj(d.abhak) ? d.abhak : {}), ...(d.profil != null ? { ernaehrung: d.profil } : {}) };
  Object.keys(BST.einst).forEach((k) => delete einst[k]);
  // Wochenziele: eine Zeile in der Vorschau, gespeichert je Woche. Wochen, die nicht im Code stehen, bleiben.
  const wzRoh = backup ? Object.fromEntries(Object.keys(einst).filter((k) => /^wz-/.test(k)).map((k) => { const v = einst[k]; delete einst[k]; return [k.slice(3), isObj(v) ? v.km : v]; })) : d.wochenziele;
  if (wzRoh != null && (!backup || Object.keys(wzRoh).length)) {
    const { o, faul } = cleanWochenziele(wzRoh), W = Object.keys(o).sort(), hat = (mo) => { const x = store.einst['wz-' + mo]; return (x && +x.km) || 0; }, km = (v) => de(v, v % 1 ? 1 : 0), neu = W.filter((mo) => hat(mo) !== o[mo]);
    if (faul) skip.push('Wochenziele: ' + (W.length ? faul + (faul === 1 ? ' Woche' : ' Wochen') + ' nicht lesbar' : 'nicht lesbar'));
    if (W.length) items.push({ g: 'einst', kind: 'wz', id: 'wochenziele', data: o, alt: wzStand(), art: !neu.length ? 'gleich' : W.some(hat) ? 'ersetzt' : 'neu', label: 'Wochenziele: ' + (W.length === 1 ? 'Woche ab ' + dShort(W[0]) : W.length + ' Wochen, ' + dShort(W[0]) + ' bis ' + dShort(addDays(W[W.length - 1], 6))),
      note: neu.length ? 'Richtwerte in km: ' + neu.map((mo) => dShort(mo) + ' ' + (!o[mo] ? 'entfällt' : (hat(mo) ? km(hat(mo)) + ' → ' : '') + km(o[mo]))).join(', ') : '' });
  }
  Object.entries(einst).forEach(([k, v]) => {
    const da = store.einst[k];
    if (k === 'ernaehrung') {
      const E = cleanErn(v); if (!E) { skip.push('Ernährung: Angaben unvollständig oder ungültig'); return; }
      add('einst', 'einst', k, { ...(da || {}), ...(backup ? v : {}), ...E }, 'Ernährung: ' + E.groesse_cm + ' cm, ' + de(E.gewicht_kg, 1).replace(/,0$/, '') + ' kg, ' + E.alter + ' Jahre');
    } else if (/^gym-/.test(k) && isDate(k.slice(4)) && isObj(v)) {
      const o = { ...(da || {}) };   // Haken aus Backup und Gerät zusammenlegen, keiner geht verloren
      TAGE.forEach((tk) => { const a = arr(v[tk]).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().toLowerCase().slice(0, 40)).slice(0, 6); if (a.length) o[tk] = [...new Set([...(o[tk] || []), ...a])]; });
      if (Object.keys(o).length) add('einst', 'einst', k, o, 'Gym-Haken, Woche ab ' + dShort(k.slice(4)));
    } else if (istHaken(k, v)) {   // ein Haken gewinnt gegen „offen“, keiner geht verloren
      add('einst', 'einst', k, da && da.status === 'erledigt' ? da : v.status === 'erledigt' || !da ? v : da, 'Gym-Haken ' + dShort(v.tag) + ': ' + v.name.slice(0, 40));
    } else if (istSchuh(k, v)) { add('einst', 'schuh', k, v, 'Schuh: ' + v.name.slice(0, 50));
    } else if (okId(k) && v != null && !istEinheit(k, v)) add('einst', 'einst', k, v, 'Weitere Einstellung: ' + k);
  });
  const W = new Map(), woche = (mo) => { if (!W.has(mo)) W.set(mo, { g: 'plan', kind: 'plan', id: mo, days: [], leer: [], extra: {}, label: 'Wochenplan ab ' + dShort(mo) }); return W.get(mo); };
  const dazu = (it, x) => { it.days = it.days.filter((y) => y.k !== x.k); it.days.push(x); };
  const artVon = (alt, neu, eigen) => (dayEq(alt, neu) ? 'gleich' : dayEmpty(alt) && !eigen ? 'neu' : 'ersetzt');
  // Einheiten, die der Nutzer von diesem Tag weggeschoben hat: Sie bleiben, wo sie sind, und die Vorschau sagt es
  const wohin = (u) => (kurzVon(u).label || u.titel || 'Einheit') + ' am ' + TAGN[(new Date(u.datum + 'T00:00:00Z').getUTCDay() + 6) % 7] + ' ' + dShort(u.datum), fort = (D) => heimRoh(D).filter((u) => !u.weg && u.datum !== D).map(wohin);
  if (!backup) Object.entries(plan).forEach(([key, v]) => {
    if (!isDate(key) || !isObj(v)) { skip.push('Wochenplan „' + key.slice(0, 20) + '“: ungültiges Datum oder Inhalt'); return; }
    const it = woche(monday(key)), tx = (f, k, n) => (isObj(v[f]) && typeof v[f][k] === 'string' ? v[f][k].trim().slice(0, n) : '');
    TAGE.forEach((k, i) => {
      const D = addDays(it.id, i), alt = textAm(D), eigen = eigenAm(D), faul = [], E = isObj(v.einheiten) && Array.isArray(v.einheiten[k]) ? cleanEinheiten(v.einheiten[k], faul) : null;
      faul.forEach((n) => skip.push(it.label + ', ' + TAGN[i] + ', ' + n + ': Ablauf für den Laufmodus nicht lesbar, der Rest wird übernommen'));
      if (E && E.length) {   // neue Form: je Einheit Titel, Details und Zielwerte
        const neu = tagText(E), nurSoll = dayEq(alt, neu) && inhalt(einheitenAm(D)) !== inhalt(E), art = nurSoll ? 'ersetzt' : artVon(alt, neu, eigen);
        dazu(it, { k, i, alt, neu, art, fort: fort(D), eigen, nurSoll, setze: { einheiten: E }, wahl: art === 'ersetzt' && eigen ? null : 'code' }); return;
      }
      if (isObj(v.einheiten) && Array.isArray(v.einheiten[k]) && v.einheiten[k].length) skip.push(it.label + ', ' + TAGN[i] + ': Einheiten nicht lesbar');
      const c = { t: tx('tage', k, 80), z: tx('kurz', k, 40), d: tx('details', k, 1500) };
      if (dayEmpty(c)) { if (isObj(v.tage) && k in v.tage && !dayEmpty(alt)) it.leer.push(TAGN[i]); return; }
      const bleibt = !c.t || normText(c).t === alt.t;   // gleiche Einheit: im Code fehlende Teile behalten
      const neu = normText(bleibt ? { t: c.t || alt.t, z: c.z || alt.z, d: c.d || alt.d } : c), art = artVon(alt, neu, eigen);
      dazu(it, { k, i, alt, neu, art, fort: fort(D), eigen, setze: neu, wahl: art === 'ersetzt' && eigen ? null : 'code' });
    });
  });
  else {
    Object.keys(plan).forEach((key) => {
      const v = plan[key]; if (!isDate(key) || !isObj(v)) { skip.push('Wochenplan „' + key.slice(0, 20) + '“: ungültiges Datum oder Inhalt'); return; }
      const it = woche(monday(key)); if (key !== it.id) { BST.plan[it.id] = BST.plan[it.id] || v; }
      Object.keys(v).forEach((f) => { if (!['tage', 'details', 'kurz', 'eigen'].includes(f)) it.extra[f] = v[f]; });
    });
    Object.values(BST.einst).forEach((u) => { woche(monday(u.q.tag)); if (!u.weg) woche(monday(u.datum)); });
    W.forEach((it) => {
      const tage = TAGE.map((k, i) => ({ k, i, D: addDays(it.id, i) }));
      // Woche hier unbekannt: genau so ablegen, wie sie im Backup steht, samt gelöschter Einheiten
      it.frisch = !store.plan[it.id] && tage.every(({ D }) => !uebernommen(D) && !einheitenAm(D).length);
      tage.forEach(({ k, i, D }) => {
        const U = einheitenAm(D, BST), roh = heimRoh(D, BST), alt = textAm(D), eigen = eigenAm(D), da = einheitenAm(D);
        if (it.frisch) { it.plan = it.plan || []; it.plan.push({ k, neu: planDay(BST.plan[it.id], k), eigenNeu: !!(isObj(BST.plan[it.id]) && isObj(BST.plan[it.id].eigen) && BST.plan[it.id].eigen[k]) }); }
        const weiter = !it.frisch && da.length > 0 && !U.length && roh.some((u) => !u.weg && u.datum !== D);   // im Backup leer, weil verschoben
        if (!U.length && !weiter && !(it.frisch && roh.length)) { if (roh.length && da.length) it.leer.push(TAGN[i]); return; }
        const neu = tagText(U), nurSoll = dayEq(alt, neu) && inhalt(da, true) !== inhalt(U, true), art = nurSoll ? 'ersetzt' : artVon(alt, neu, eigen);
        dazu(it, { k, i, D, alt, neu, art: it.frisch && art === 'gleich' ? 'neu' : art, fort: roh.filter((u) => !u.weg && u.datum !== D).map(wohin), eigen, nurSoll, roh: roh.length ? roh : null, offen: konfliktAm(D, BST), zeigt: new Set(U.map((u) => u.id)), gast: U.filter((u) => heimTag(u) !== D).map((u) => ({ u, offen: !!konfliktAm(heimTag(u), BST) })), setze: { einheiten: U.filter((u) => heimTag(u) === D).map((u) => { const e = { ...u }; ['id', 'q', 'pos', 'datum', 'ausPlan', 'weg', 'eigen', 'satz', 'hk'].forEach((f) => delete e[f]); return e; }) }, eigenNeu: eigenAm(D, BST), wahl: art === 'ersetzt' && eigen ? null : 'code' });
      });
    });
  }
  W.forEach((it) => {
    if (!it.days.length) { if (!it.leer.length || !backup) skip.push(it.label + ': enthält keine Tage' + (it.leer.length ? ' mit Inhalt' : '')); return; }
    it.days.sort((a, b) => a.i - b.i); it.alt = wochenStand(it.id);
    it.rest = TAGN.filter((n, i) => !it.days.some((x) => x.i === i) && !it.leer.includes(n) && einheitenAm(addDays(it.id, i)).length);
    it.art = it.days.every((x) => x.art === 'gleich') ? 'gleich' : TAGE.every((k, i) => !einheitenAm(addDays(it.id, i)).length) ? 'neu' : 'ersetzt';
    items.push(it);
  });
  return { items, skip };
}

// Übernimmt die geprüfte Liste. Ergebnis: Zahl der geänderten Einträge, oder null, wenn sich der Stand seit der Vorschau geändert hat (dann erst neu zeigen).
export function wendeAn(items) {
  if (items.some((it) => standVon(it) !== it.alt)) return null;
  let n = 0; const satz = new Date().toISOString();
  // Backup mit verschobenen Einheiten: erst jeder Tag für sich, dann die Gäste, damit kein Tag dem anderen etwas wegnimmt
  const nimmt = new Set(), gaeste = [], fremd = new Set();
  items.forEach((it) => { if (it.kind === 'plan' && it.art !== 'gleich') it.days.forEach((x) => { if (x.art !== 'gleich' && x.wahl === 'code' && x.zeigt) { nimmt.add(x.D); (x.roh || []).forEach((u) => { if (x.zeigt.has(u.id)) fremd.add(u.id); }); x.gast.forEach((g) => fremd.add(g.u.id)); x.gast.forEach((g) => gaeste.push([x.D, g.u, g.offen])); } }); });
  // haelt: Die Einheit steht hier an einem Tag, den der Nutzer behält. Dann bleibt sie dort, und der Tag aus dem Backup bekommt eine Kopie.
  const haelt = (u, D) => { const h = store.einst[u.id]; return !!h && !h.weg && h.datum !== D && !nimmt.has(h.datum); };
  items.forEach((it) => { if (it.kind === 'plan' && !it.frisch) it.days.forEach((x) => { if (!nimmt.has(x.D) || !x.roh) return; const halt = x.roh.filter((u) => haelt(u, x.D)); halt.forEach((u) => { if (!u.weg && u.datum === x.D && x.zeigt.has(u.id)) gaeste.push([x.D, u, false]); }); x.halt = new Set(halt.map((u) => u.id)); }); });
  // Verschoben auf einen Tag, der hier bleibt, wie er ist: dort nicht zeigen, aber am alten Tag auch nicht wieder auftauchen lassen
  const zurecht = (x) => x.roh.filter((u) => !(x.halt && x.halt.has(u.id))).map((u) => (!u.weg && u.datum !== heimTag(u) && !nimmt.has(u.datum) ? { ...u, weg: true } : u));
  items.forEach((it) => {
    if (it.art === 'gleich') return;
    if (it.kind === 'wz') { Object.entries(it.data).forEach(([mo, km]) => { if (km) store.einst['wz-' + mo] = { ...(store.einst['wz-' + mo] || {}), km }; else delete store.einst['wz-' + mo]; }); Z.rev++; n++; return; }
    if (it.kind !== 'plan') { store[it.g][it.id] = it.data; Z.rev++; n++; return; }
    const tage = it.days.filter((x) => x.art !== 'gleich' && x.wahl === 'code'); if (!tage.length) return; n++;
    if (it.frisch) {
      if (it.plan.some((x) => !dayEmpty(x.neu) || x.eigenNeu) || Object.keys(it.extra).length) legeWocheAb(it.id, it.plan, it.extra);
      it.days.forEach((x) => { if (x.roh) setzeRoh(x.D, zurecht(x), { frisch: true }); }); return;
    }
    if (store.plan[it.id]) { store.plan[it.id] = { ...it.extra, ...store.plan[it.id] }; Z.rev++; }
    tage.forEach((x) => { const D = addDays(it.id, x.i); if (x.roh) setzeRoh(D, zurecht(x), { offen: x.offen, zeigt: x.zeigt, fremd }); else setzeTag(D, x.setze, { eigen: !!x.eigenNeu, behalte: x.nurSoll && !x.zeigt, fremd, satz: it.days.some((y) => y.eigenNeu != null) ? undefined : satz }); });
  });
  gaeste.forEach(([D, u, offen]) => setzeGast(D, u, (d) => !nimmt.has(d), offen));
  return n;
}
