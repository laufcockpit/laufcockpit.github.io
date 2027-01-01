/* Rechnen: Wochen, Schätzung, Tagesbedarf, Wochenbericht. Ohne Oberfläche. */
import { addDays, DAY, de, dFull, dShort, dur, FERSE, isDate, isObj, monday, pace, parse, plural, TAGE, TAGN, todayIso, typKey, TYPN, wordRuns } from './datum.js';
import { aenderungen, einheitenAm, goals, gymAm, istErledigt, kraftArt, kurzVon, planFor, runs } from './modell.js';
import { schuhVon } from './schuhe.js';
import { store } from './store.js';

export function weeks(R, from, to) {
  const by = new Map();
  for (const r of R) { const k = monday(r.datum); const w = by.get(k) || { km: 0, n: 0, long: 0, t: {} }; w.km += r.km || 0; w.n++; w.long = Math.max(w.long, r.dauer_s || 0); const ty = typKey(r.typ); w.t[ty] = (w.t[ty] || 0) + (r.km || 0); by.set(k, w); }
  const out = [];
  for (let k = monday(from); k <= to; k = addDays(k, 7)) { const w = by.get(k) || { km: 0, n: 0, long: 0, t: {} }; out.push({ woche: k, km: Math.round(w.km * 10) / 10, n: w.n, long: w.long, t: w.t }); }
  return out;
}
export function streak(R) { const m = R.filter((r) => r.ferse != null).reverse(); let n = 0; for (const r of m) { if (r.ferse <= 1) n++; else break; } return { n, total: m.length, last: m[0] }; }
const riegel = (t, d1, d2) => t * Math.pow(d2 / d1, 1.06);
export function predict(R, goalKm, at) {
  const lim = at || todayIso(), lo = addDays(lim, -120), lo2 = addDays(lim, -42), est = [];
  const races = R.filter((r) => r.typ === 'Wettkampf' && r.km && r.dauer_s && r.datum <= lim && r.datum >= lo);
  if (races.length) { const b = races.map((r) => ({ t: riegel(r.dauer_s, r.km, goalKm), r })).sort((a, c) => a.t - c.t)[0]; est.push({ t: b.t, src: 'Wettkampf am ' + dShort(b.r.datum) + ' (' + de(b.r.km, 2) + ' km in ' + dur(b.r.dauer_s) + ')' }); }
  const thr = R.filter((r) => r.typ === 'Qualität' && ['Schwelle', 'Tempo', 'Progression'].includes(r.intensitaet) && r.kern_pace_s && r.datum <= lim && r.datum >= lo2);
  if (thr.length) { const b = thr.slice().sort((a, c) => a.kern_pace_s - c.kern_pace_s || (a.datum < c.datum ? 1 : -1))[0]; est.push({ t: riegel(3600, 3600 / b.kern_pace_s, goalKm), src: b.intensitaet + ' am ' + dShort(b.datum) + ' (' + pace(b.kern_pace_s) + ' /km)' }); }
  if (!est.length) return null;
  const ts = est.map((e) => e.t), c = ts.reduce((a, v) => a + v, 0) / ts.length;
  return { t: c, lo: Math.min(...ts) * 0.985, hi: Math.max(...ts) * 1.015, est };
}
export function firstPred(R, km) { if (!R.length) return null; for (let k = addDays(monday(R[0].datum), 6); k <= todayIso(); k = addDays(k, 7)) { const p = predict(R, km, k); if (p) return { d: k, ...p }; } return null; }
export function verdict(pred, g, wl) {
  if (!pred || !g.zielzeit_s) return { cls: '', txt: 'keine Daten', pw: null };
  const need = (pred.t - g.zielzeit_s) / pred.t;
  if (g.datum < todayIso()) return { cls: '', txt: 'vorbei', pw: null };
  if (need <= 0) return { cls: 'ok', txt: 'auf Kurs', pw: 0 };
  if (wl <= 1) return { cls: 'warn', txt: 'Rennwoche', pw: null };   // für „pro Woche“ ist es zu kurz
  const pw = (need / wl) * 100;
  if (pw <= 0.25) return { cls: 'ok', txt: 'auf Kurs', pw };
  if (pw <= 0.5) return { cls: 'warn', txt: 'ambitioniert', pw };
  return { cls: 'bad', txt: 'sehr ambitioniert', pw };
}
// Wochenumfang in der Spitze laut Fahrplan (Recherche 12/2026: 40 bis 45 km für den Halbmarathon bei vier Läufen)
export function spitze(g) { const d = g.distanz_km; return d <= 5.5 ? [25, 30] : d <= 11 ? [30, 38] : d <= 22 ? [40, 45] : [50, 60]; }
// Kein Lauf mehr als 10 % länger als der längste der letzten 30 Tage (Beobachtungsstudie mit 5.205 Läufern, ersetzt „+10 % pro Woche“)
export function langGrenze(R, t = todayIso()) {
  const ab = addDays(t, -30), L = R.filter((x) => x.km && x.datum >= ab && x.datum <= t).sort((x, y) => y.km - x.km)[0];
  return L ? { r: L, km: L.km, bis: Math.round(L.km * 11) / 10 } : null;
}
/* Tempo bei gleichem Puls: nur lockere Läufe, draußen und Band getrennt. Umgerechnet wird über Schläge pro Kilometer auf einen
   gemeinsamen Puls. Das zeigt eine Richtung, keine Messung: Hügel, Hitze und Tagesform bleiben drin, deshalb immer mit Streuung. */
const GLATT = 32;   // Breite der Glättung in Tagen
export function pulsTempo(R, band = false, t = todayIso()) {
  const P = R.filter((r) => r.typ === 'Locker' && (r.ort === 'Band') === band && r.hf && r.pace_s && r.km >= 3 && r.dauer_s >= 1200 && r.datum <= t && r.datum >= addDays(t, -180));
  if (P.length < 4) return null;
  const hf = P.slice(-20).map((r) => r.hf).sort((a, b) => a - b), ref = Math.round(hf[Math.floor(hf.length / 2)] / 5) * 5;
  const X = P.filter((r) => Math.abs(r.hf - ref) <= 15).map((r) => ({ r, d: r.datum, p: r.pace_s * r.hf / ref, huegel: r.hm != null && r.hm / r.km > 12 }));
  if (X.length < 4) return null;
  // Ruhige Linie: Gauß-Glättung über die Zeit, hügelige Läufe zählen halb. Große Zahl, Streuung und Richtung kommen alle aus dieser Linie.
  const gew = (x) => (x.huegel ? 0.5 : 1), bei = (d) => { let a = 0, b = 0; X.forEach((x) => { const g = gew(x) * Math.exp(-0.5 * ((+parse(x.d) - +parse(d)) / DAY / GLATT) ** 2); a += g * x.p; b += g; }); return a / b; };
  X.forEach((x) => { x.m = bei(x.d); });
  const erste = X[0].d, letzte = X[X.length - 1].d, tage = Math.round((+parse(letzte) - +parse(erste)) / DAY), n = Math.max(1, Math.min(60, tage));
  const linie = Array.from({ length: n + 1 }, (_, i) => addDays(erste, Math.round(tage * i / n))).map((d) => ({ d, m: bei(d) }));
  const jetzt = bei(letzte), streu = Math.sqrt(X.reduce((a, x) => a + gew(x) * (x.p - x.m) ** 2, 0) / X.reduce((a, x) => a + gew(x), 0));
  // Vergleich mit dem Stand vor zehn Wochen (oder dem Anfang der Linie), frühestens nach sechs Wochen und mit je drei Läufen an beiden Enden
  const seit = [erste, addDays(letzte, -70)].sort().pop(), nah = (d) => X.filter((x) => Math.abs(+parse(x.d) - +parse(d)) <= 28 * DAY).length;
  const diff = tage >= 42 && nah(seit) >= 3 && nah(letzte) >= 3 ? jetzt - bei(seit) : null;
  return { X, ref, linie, jetzt, streu, diff, seit: diff == null ? null : seit, klar: diff != null && Math.abs(diff) > streu };
}
export function pulsRichtung(E) {
  if (E.diff == null) return 'Noch zu wenige Läufe für eine Richtung.';
  const s = Math.abs(Math.round(E.diff)), w = Math.round((+parse(E.X[E.X.length - 1].d) - +parse(E.seit)) / (7 * DAY));
  return s < 2 ? 'Seit ' + w + ' Wochen etwa gleich.' : s + ' s/km ' + (E.diff < 0 ? 'schneller' : 'langsamer') + ' als vor ' + w + ' Wochen' + (E.klar ? '.' : ', noch innerhalb der Streuung.');
}
// ---- Beschwerden: Ferse als eigenes Feld, weitere Stellen als Liste beschwerden: [{ ort, wert 1–3 }] ----
export const cleanBeschwerden = (a) => {
  if (!Array.isArray(a)) return null; const M = new Map();
  a.slice(0, 8).forEach((x) => { if (!x || typeof x !== 'object' || typeof x.ort !== 'string') return; const ort = x.ort.trim().slice(0, 40), w = typeof x.wert === 'string' ? FERSE.findIndex((f) => f.toLowerCase() === x.wert.trim().toLowerCase()) : +x.wert; if (ort && [1, 2, 3].includes(w)) M.set(ort.toLowerCase(), { ort, wert: w }); });
  return [...M.values()];
};
export const beschwerden = (r) => (r.ferse > 0 ? [{ ort: 'Ferse', wert: r.ferse }] : []).concat(cleanBeschwerden(r.beschwerden) || []);
export function nextGoal() { const t = todayIso(); return goals().find((z) => z.datum >= t) || null; }
// Das Rennen, auf das der Streifen auf Heute zuläuft: das nächste, außer in den zwölf Wochen danach folgt ein längeres. So verdrängt ein Testlauf das Hauptrennen nicht.
export const WEG_WOCHEN = 40;
export function hauptZiel() { const t = todayIso(), Z = goals().filter((z) => z.datum >= t); return Z.length ? Z.filter((z) => z.datum <= addDays(Z[0].datum, 84)).sort((a, b) => b.distanz_km - a.distanz_km || (a.datum < b.datum ? -1 : 1))[0] : null; }
/* Wochenziele aus dem Import-Code: { Montag: km }, Richtwerte für Wochen ohne fertigen Plan. 0 oder null nimmt eine Woche heraus.
   Gespeichert je Woche als einst['wz-<Montag>'] = { km }, damit zwei Geräte verschiedene Wochen ergänzen können. */
export function cleanWochenziele(v) {
  const o = {}; let faul = 0; if (!isObj(v)) return { o, faul: 1 };
  Object.entries(v).forEach(([k, x]) => { const n = typeof x === 'number' ? x : NaN; if (isDate(k) && (x === null || x === 0)) o[monday(k)] = 0; else if (isDate(k) && n >= 1 && n <= 300) o[monday(k)] = Math.round(n * 10) / 10; else faul++; });
  return { o, faul };
}
export const weeksLeft = (g) => Math.max(0, Math.round((+parse(g.datum) - +parse(todayIso())) / (7 * DAY)));

const RP_ART = ['flach', 'auf', 'steil', 'ab'];
export function cleanRennplan(a) {
  if (!Array.isArray(a) || !a.length) return null;
  const out = [];
  for (const x of a.slice(0, 12)) {
    if (!x) return null;
    const von = +x.von, bis = +x.bis, p = +x.pace_s;
    if (!(von >= 0 && bis > von && bis <= 100 && p >= 120 && p <= 900)) return null;
    out.push({ name: String(x.name || '').slice(0, 40), von, bis, pace_s: Math.round(p * 100) / 100, art: RP_ART.includes(x.art) ? x.art : 'flach', hinweis: String(x.hinweis || '').slice(0, 160) });
  }
  return out;
}
export function cleanHoehe(a) {
  if (!Array.isArray(a) || a.length < 2) return null;
  const out = []; let last = -1;
  for (const p of a.slice(0, 80)) {
    if (!Array.isArray(p)) return null;
    const km = +p[0], m = +p[1];
    if (!(km >= last && km <= 100 && m > -500 && m < 9000)) return null;
    out.push([Math.round(km * 100) / 100, Math.round(m)]); last = km;
  }
  return out;
}
function elevAt(H, km) {
  if (km <= H[0][0]) return H[0][1];
  for (let i = 1; i < H.length; i++) if (km <= H[i][0]) { const [x0, y0] = H[i - 1], [x1, y1] = H[i]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (km - x0) / (x1 - x0); }
  return H[H.length - 1][1];
}
export function segPts(H, von, bis) { return [[von, elevAt(H, von)]].concat(H.filter((p) => p[0] > von && p[0] < bis), [[bis, elevAt(H, bis)]]); }
export const signM = (v) => (v < 0 ? '\u2212' : '+') + Math.abs(Math.round(v)) + ' m';

// ---- Ernährung (Tagesbedarf, grob) ----
export const ERN_DEF = { alltag: 1.35, defizit: 300, pause_long: true, diaet: false };
const ERN_KJ = { lauf: 0.9, locker: 0.135, quali: 0.145, gym: 0.04 };   // netto über dem Ruhebedarf: kcal je kg und km bzw. je kg und Minute
export function cleanErn(p) {
  if (!p || typeof p !== 'object') return null;
  const n = (v, lo, hi) => { v = +v; return isFinite(v) && v >= lo && v <= hi ? v : null; };
  const gr = n(p.groesse_cm, 120, 230), gw = n(p.gewicht_kg, 30, 200), al = n(p.alter, 14, 99);
  if (!gr || !gw || !al) return null;
  const df = n(p.defizit, 0, 700);
  return { groesse_cm: Math.round(gr), gewicht_kg: Math.round(gw * 10) / 10, alter: Math.round(al), alltag: n(p.alltag, 1.1, 2) || ERN_DEF.alltag, diaet: !!p.diaet, defizit: df == null ? ERN_DEF.defizit : Math.round(df / 50) * 50, pause_long: p.pause_long !== false };
}
export const ernProfil = () => { const p = store.einst.ernaehrung; return p && p.gewicht_kg > 0 && p.groesse_cm > 0 && p.alter > 0 ? Object.assign({}, ERN_DEF, p) : null; };
export const ernGrund = (p) => 10 * p.gewicht_kg + 6.25 * p.groesse_cm - 5 * p.alter + 5;   // Mifflin-St Jeor, Männer
export const r50 = (v) => Math.round(v / 50) * 50, r5 = (v) => Math.round(v / 5) * 5;
// Trainingseinheiten eines Tages für den Bedarf
const ernUnits = (day) => einheitenAm(day).filter((u) => ['lauf', 'gym', 'sonst'].includes(u.art) && u.status !== 'entfallen').map((u) => {
  const label = kurzVon(u).label, min = (u.soll && u.soll.min) || (u.art === 'lauf' ? 40 : kraftArt(u) === 'fuesse' ? 5 : kraftArt(u) === 'rumpf' || /rumpf|core/i.test(label) ? 15 : 45);
  return { label, art: u.art, long: u.typ === 'Long', quali: u.typ === 'Qualität' || u.typ === 'Wettkampf', min };
});
export function ernTag(day) {
  const p = ernProfil(); if (!p) return null;
  const kg = p.gewicht_kg, grund = ernGrund(p), basis = grund * p.alltag, units = ernUnits(day);
  const done = Object.values(store.laeufe).filter((r) => r && r.datum === day), parts = [];
  if (done.length) parts.push(['Lauf', done.reduce((a, r) => a + (r.km ? r.km * ERN_KJ.lauf * kg : r.dauer_s ? r.dauer_s / 60 * ERN_KJ.locker * kg : 0), 0)]);
  units.forEach((u) => { if (u.art !== 'lauf') parts.push([u.label, u.min * ERN_KJ.gym * kg]); else if (!done.length) parts.push([u.label, u.min * (u.quali ? ERN_KJ.quali : ERN_KJ.locker) * kg]); });
  const train = parts.reduce((a, x) => a + x[1], 0), bedarf = r50(basis + train);
  const long = units.some((u) => u.long) || done.some((r) => r.typ === 'Long'), run = done.length > 0 || units.some((u) => u.art === 'lauf'), gym = units.some((u) => u.art === 'gym');
  const quali = units.some((u) => u.quali) || done.some((r) => r.typ === 'Qualität' || r.typ === 'Wettkampf');
  const typ = long ? 'Long Run' : run && gym ? 'Lauf und Gym' : run ? (quali ? 'Qualitätslauf' : 'Lauftag') : gym ? 'Gym-Tag' : units.length ? 'Aktiver Tag' : 'Ruhetag';
  const pause = p.diaet && p.pause_long && (long || ernUnits(addDays(day, 1)).some((u) => u.long)), aktiv = p.diaet && !pause;
  const ziel = aktiv ? r50(Math.max(bedarf - p.defizit, grund * 1.2)) : bedarf;
  const prot = r5(kg * (aktiv ? 1.9 : 1.7)), fat = r5(Math.max(kg, ziel * 0.25 / 9)), carb = r5(Math.max(0, (ziel - prot * 4 - fat * 9) / 4));
  return { bedarf, ziel, aktiv, pause, diaet: p.diaet, typ, long, prot, fat, carb, train: Math.round(train), basis: Math.round(basis), parts };
}

// ---- Woche an Claude ----
export function runTitle(r) { return (r.intensitaet && r.typ === 'Qualität' ? r.intensitaet : TYPN[r.typ] || r.typ) + (r.ort === 'Band' ? ', Band' : ''); }
function gymLine(start) {
  const t = todayIso(), out = [];
  for (let i = 0; i < 7; i++) gymAm(addDays(start, i)).forEach((u) => out.push(TAGN[i] + ' ' + kurzVon(u).label + ' ' + (istErledigt(u) ? 'erledigt' : addDays(start, i) < t ? 'nicht abgehakt' : 'geplant')));
  return out.length ? 'Gym (abgehakt in der App): ' + out.join(' | ') : null;
}
const amTag = (D) => TAGN[(parse(D).getUTCDay() + 6) % 7] + ' ' + dShort(D);
function planLine(mo) {
  const X = aenderungen(mo).map(({ u, von, nach, was }) => { const n = kurzVon(u).label || u.titel || 'Einheit'; return was === 'verschoben' ? n + ' von ' + amTag(von) + ' auf ' + amTag(nach) + ' verschoben' : was === 'entfallen' ? n + ' am ' + amTag(nach) + ' entfallen' + (u.grund !== 'ohne' ? ' (' + u.grund + ')' : '') : was === 'weg' ? n + ' am ' + amTag(nach) + ' gestrichen' : n + ' am ' + amTag(nach) + ' von Hand geändert oder ergänzt'; });
  return X.length ? 'Von mir am Plan geändert: ' + X.join(' | ') : null;
}
// Bericht über eine Woche und die davor, zum Einfügen im Chat. frage: freier Text am Ende
export function weekSummary(woche, frage) {
  const R = runs(), t = todayIso(), jetzt = monday(t), mo = woche || jetzt, prev = addDays(mo, -7);
  const line = (r) => {
    const bits = [runTitle(r)];
    const m = [r.km ? de(r.km, 2) + ' km' : null, r.dauer_s ? dur(r.dauer_s) : null, r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? 'Ø ' + r.hf + (r.hf_max ? ' / max ' + r.hf_max : '') + ' bpm' : null, r.hm != null ? r.hm + ' Hm' : null].filter(Boolean).join(', ');
    const k = [r.kern ? 'Kern: ' + r.kern + (r.kern_pace_s ? ' (Ø ' + pace(r.kern_pace_s) + ')' : '') : null, r.rpe ? 'RPE ' + r.rpe : null, r.ferse != null ? 'Ferse ' + FERSE[r.ferse] : null, ...(cleanBeschwerden(r.beschwerden) || []).map((x) => x.ort + ' ' + FERSE[x.wert]), r.energie ? 'Energie ' + r.energie : null, r.schlaf ? 'Schlaf ' + r.schlaf : null, r.magen ? 'Magen ' + r.magen : null, schuhVon(r) ? 'Schuh ' + schuhVon(r).name : null].filter(Boolean).join(', ');
    return '- ' + TAGN[(parse(r.datum).getUTCDay() + 6) % 7] + ' ' + dShort(r.datum) + ': ' + bits.join('') + (m ? ': ' + m : '') + (k ? '. ' + k : '') + (r.notiz ? '. Notiz: ' + r.notiz : '');
  };
  const block = (start, label) => {
    const wk = R.filter((r) => monday(r.datum) === start), km = wk.reduce((a, r) => a + (r.km || 0), 0);
    const p = planFor(start);
    return [label + ' (' + dShort(start) + ' bis ' + dShort(addDays(start, 6)) + '): ' + de(km, 1) + ' km in ' + wordRuns(wk.length),
      Object.keys(p).length ? 'Plan: ' + TAGE.filter((k) => p[k]).map((k) => TAGN[TAGE.indexOf(k)] + ' ' + p[k]).join(' | ') : null,
      planLine(start),
      gymLine(start),
      ...wk.map(line)].filter(Boolean).join('\n');
  };
  const st = streak(R), g = nextGoal(), pr = g ? predict(R, g.distanz_km) : null;
  return ['Lauf-Cockpit, Stand ' + dFull(t), '', block(mo, mo === jetzt ? 'Diese Woche' : 'Woche'), '', block(prev, 'Vorwoche'), '',
    'Ferse: ' + plural(st.n, 'Lauf', 'Läufe') + ' in Folge ohne deutliches Signal',
    g ? 'Ziel: ' + g.name + ' am ' + dFull(g.datum) + ', Zielzeit ' + dur(g.zielzeit_s) + (pr ? ', Schätzung heute ' + dur(pr.t) : '') : null, frage && frage.trim() ? '\nMeine Frage: ' + frage.trim() : null].filter((x) => x != null).join('\n');
}
