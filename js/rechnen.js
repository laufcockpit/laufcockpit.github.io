/* Rechnen: Wochen, Schätzung, Tagesbedarf, Wochenbericht. Ohne Oberfläche. */
import { addDays, DAY, de, dFull, dShort, dur, FERSE, monday, pace, parse, plural, TAGE, TAGN, todayIso, typKey, TYPN, wordRuns } from './datum.js';
import { einheitenAm, goals, gymAm, istErledigt, kurzVon, planFor, runs } from './modell.js';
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
  if (need <= 0) return { cls: 'ok', txt: 'auf Kurs', pw: 0 };
  if (wl <= 0) return { cls: 'bad', txt: 'vorbei', pw: null };
  const pw = (need / wl) * 100;
  if (pw <= 0.25) return { cls: 'ok', txt: 'auf Kurs', pw };
  if (pw <= 0.5) return { cls: 'warn', txt: 'ambitioniert', pw };
  return { cls: 'bad', txt: 'sehr ambitioniert', pw };
}
export function peakKm(g) { const d = g.distanz_km, base = d <= 5.5 ? 28 : d <= 11 ? 35 : d <= 22 ? 42 : 60; return Math.round(base * Math.max(0.75, Math.min(1.25, 330 / (g.zielzeit_s / d)))); }
export function nextGoal() { const t = todayIso(); return goals().find((z) => z.datum >= t) || null; }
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
  const label = kurzVon(u).label, min = (u.soll && u.soll.min) || (u.art === 'lauf' ? 40 : /rumpf|core/i.test(label) ? 15 : 45);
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
export function weekSummary(woche) {
  const R = runs(), t = todayIso(), jetzt = monday(t), mo = woche || jetzt, prev = addDays(mo, -7);
  const line = (r) => {
    const bits = [runTitle(r)];
    const m = [r.km ? de(r.km, 2) + ' km' : null, r.dauer_s ? dur(r.dauer_s) : null, r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? 'Ø ' + r.hf + (r.hf_max ? ' / max ' + r.hf_max : '') + ' bpm' : null, r.hm != null ? r.hm + ' Hm' : null].filter(Boolean).join(', ');
    const k = [r.kern ? 'Kern: ' + r.kern + (r.kern_pace_s ? ' (Ø ' + pace(r.kern_pace_s) + ')' : '') : null, r.rpe ? 'RPE ' + r.rpe : null, r.ferse != null ? 'Ferse ' + FERSE[r.ferse] : null, r.energie ? 'Energie ' + r.energie : null, r.schlaf ? 'Schlaf ' + r.schlaf : null, r.magen ? 'Magen ' + r.magen : null].filter(Boolean).join(', ');
    return '- ' + TAGN[(parse(r.datum).getUTCDay() + 6) % 7] + ' ' + dShort(r.datum) + ': ' + bits.join('') + (m ? ': ' + m : '') + (k ? '. ' + k : '') + (r.notiz ? '. Notiz: ' + r.notiz : '');
  };
  const block = (start, label) => {
    const wk = R.filter((r) => monday(r.datum) === start), km = wk.reduce((a, r) => a + (r.km || 0), 0);
    const p = planFor(start);
    return [label + ' (' + dShort(start) + ' bis ' + dShort(addDays(start, 6)) + '): ' + de(km, 1) + ' km in ' + wordRuns(wk.length),
      Object.keys(p).length ? 'Plan: ' + TAGE.filter((k) => p[k]).map((k) => TAGN[TAGE.indexOf(k)] + ' ' + p[k]).join(' | ') : null,
      gymLine(start),
      ...wk.map(line)].filter(Boolean).join('\n');
  };
  const st = streak(R), g = nextGoal(), pr = g ? predict(R, g.distanz_km) : null;
  return ['Lauf-Cockpit, Stand ' + dFull(t), '', block(mo, mo === jetzt ? 'Diese Woche' : 'Woche'), '', block(prev, 'Vorwoche'), '',
    'Ferse: ' + plural(st.n, 'Lauf', 'Läufe') + ' in Folge ohne deutliches Signal',
    g ? 'Ziel: ' + g.name + ' am ' + dFull(g.datum) + ', Zielzeit ' + dur(g.zielzeit_s) + (pr ? ', Schätzung heute ' + dur(pr.t) : '') : null].filter((x) => x != null).join('\n');
}
