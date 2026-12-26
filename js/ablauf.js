/* Ablauf einer Einheit in Blöcken, für den Laufmodus am Band. Reine Rechnung, keine Oberfläche.

   ablauf: [ Block | { mal: 2–30, bloecke: [Block, …] } ]
   Block:  { art: ein|hart|trab|aus, dauer_s: 10–7200, kmh: 3–25, steig: -3–15, hinweis: max. 40 Zeichen }   (Pflicht: art, dauer_s)
   Endet eine Wiederholung mit Trab und folgt danach das Auslaufen oder nichts mehr, entfällt dieser letzte Trab.

   Der laufende Stand S liegt auf dem Gerät: { v: 1, name, D, uid, soll, probe, F: flache Blöcke, start, pausen, pauseSeit, tempo: { i: [[Sekunde im Block, km/h]] }, stopp }.
   Gerechnet wird immer aus Zeitstempeln. Ein gedrosseltes oder neu geladenes Fenster geht deshalb nie falsch. */
import { de, isObj, pace } from './datum.js';

const ART = ['ein', 'hart', 'trab', 'aus'], MAX_B = 80, MAX_S = 5 * 3600;
export const NAME = { ein: 'Einlaufen', hart: 'Hart', trab: 'Trab', aus: 'Auslaufen' };
const zahl = (x, lo, hi, st) => { const n = +x; return x != null && x !== '' && n >= lo && n <= hi ? Math.round(n / st) * st : null; };
const rund = (n) => (n == null ? null : Math.round(n * 100) / 100);
function block(x) {
  if (!isObj(x) || !ART.includes(x.art)) return null;
  const d = zahl(x.dauer_s, 10, 7200, 1); if (d == null) return null;
  const b = { art: x.art, dauer_s: d };
  for (const [k, lo, hi, st] of [['kmh', 3, 25, 0.1], ['steig', -3, 15, 0.5]]) { if (x[k] == null) continue; const n = rund(zahl(x[k], lo, hi, st)); if (n == null) return null; b[k] = n; }
  if (typeof x.hinweis === 'string' && x.hinweis.trim()) b.hinweis = x.hinweis.trim().slice(0, 40);
  return b;
}
// Geprüfter Ablauf oder null. Ein halb lesbarer Ablauf gilt als ungültig, sonst stünde am Band eine andere Einheit als im Plan
export function cleanAblauf(a) {
  if (!Array.isArray(a) || !a.length || a.length > 40) return null;
  const out = [];
  for (const x of a) {
    if (isObj(x) && Array.isArray(x.bloecke)) {
      const mal = +x.mal, B = x.bloecke.map(block); if (!Number.isInteger(mal) || mal < 1 || mal > 30 || !B.length || B.length > 8 || B.includes(null)) return null;
      out.push({ mal, bloecke: B });
    } else { const b = block(x); if (!b) return null; out.push(b); }
  }
  const F = flach(out); return F.length <= MAX_B && summe(F) <= MAX_S ? out : null;
}
// Alle Blöcke hintereinander. nr und von: der wievielte harte Block von wie vielen
export function flach(a) {
  const F = [];
  a.forEach((x, i) => {
    if (!x.bloecke) { F.push({ ...x }); return; }
    const nach = a[i + 1], schluss = !nach || nach.art === 'aus';
    for (let n = 0; n < x.mal; n++) x.bloecke.forEach((b, k) => { if (!(schluss && n === x.mal - 1 && k && k === x.bloecke.length - 1 && b.art === 'trab')) F.push({ ...b }); });
  });
  const von = F.filter((b) => b.art === 'hart').length; let nr = 0;
  return F.map((b) => (b.art === 'hart' ? { ...b, nr: ++nr, von } : b));
}
export const summe = (F) => F.reduce((s, b) => s + b.dauer_s, 0);
// „5×3 min“, wenn alle harten Blöcke gleich lang sind, sonst die harte Zeit
export const zeitText = (s) => (s % 60 ? (s < 60 ? s + ' s' : de(s / 60, s % 30 ? 2 : 1) + ' min') : s / 60 + ' min');
export function kernText(F) { const H = F.filter((b) => b.art === 'hart'); if (!H.length) return ''; return H.every((b) => b.dauer_s === H[0].dauer_s) ? (H.length > 1 ? H.length + '×' : '') + zeitText(H[0].dauer_s) : zeitText(summe(H)) + ' hart'; }

// ---- Laufender Stand ----
export const verstrichen = (S, jetzt) => Math.max(0, ((S.stopp || S.pauseSeit || jetzt) - S.start - S.pausen) / 1000);
export function wo(F, t) {
  let ab = 0; for (let i = 0; i < F.length; i++) { const d = F[i].dauer_s; if (t < ab + d) return { i, ab, im: t - ab, rest: ab + d - t }; ab += d; }
  return { i: F.length, ab, im: 0, rest: 0 };
}
export const tempoJetzt = (S, i) => { const T = S.tempo[i]; return T ? T[T.length - 1][1] : S.F[i].kmh == null ? null : S.F[i].kmh; };
// Tempo im laufenden Block ändern. Spätere Blöcke gleicher Art mit demselben Tempo ziehen mit, damit man es nicht jedes Mal neu tippt
export function stelleTempo(S, i, im, kmh) {
  kmh = rund(Math.max(3, Math.min(25, kmh))); const war = S.F[i].kmh, T = S.tempo[i] || (S.tempo[i] = [[0, war]]), l = T[T.length - 1], s = Math.round(im);
  // Schnell hintereinander getippt ist eine Änderung. In den ersten Sekunden stellt man das Band erst ein, das gilt für den ganzen Block
  if (s <= 15) S.tempo[i] = [[0, kmh]]; else if (s - l[0] <= 5) l[1] = kmh; else T.push([s, kmh]);
  const plan = S.F[i].plan == null ? war : S.F[i].plan;
  S.F.forEach((b, j) => { if (j > i && b.art === S.F[i].art && (b.plan == null ? b.kmh : b.plan) === plan) { b.plan = plan; b.kmh = kmh; } });
  return kmh;
}
// Strecke und Kernteil aus dem Bandtempo, bis zur Sekunde t
export function ergebnis(S, t) {
  let ab = 0; const B = [];
  S.F.forEach((b, i) => {
    const s = Math.max(0, Math.min(b.dauer_s, t - ab)); ab += b.dauer_s; if (s < 1) return;
    const T = S.tempo[i] || (b.kmh == null ? null : [[0, b.kmh]]); let km = null;
    if (T && T.every((x) => x[1] != null)) km = T.reduce((sum, [von, v], n) => { const bis = Math.min(s, n + 1 < T.length ? T[n + 1][0] : s); return sum + Math.max(0, bis - von) * v / 3600; }, 0);
    B.push({ ...b, s, km, kmh: km == null ? null : km / s * 3600, ganz: s >= b.dauer_s - 1 });
  });
  const alle = B.length > 0 && B.every((b) => b.km != null), H = B.filter((b) => b.art === 'hart'), hs = H.reduce((a, b) => a + b.s, 0), hkm = H.every((b) => b.km != null) ? H.reduce((a, b) => a + b.km, 0) : 0;
  return { dauer_s: Math.round(B.reduce((a, b) => a + b.s, 0)), km: alle ? Math.round(B.reduce((a, b) => a + b.km, 0) * 100) / 100 : null, kern_pace_s: hkm ? Math.round(hs / hkm) : null, kern: kernText(H.filter((b) => b.ganz)), hart: H, steil: H.length ? Math.max(...H.map((b) => b.steig || 0)) : 0 };
}
export function notiz(E) {
  if (!E.hart.length || E.hart.some((b) => b.kmh == null)) return '';
  const V = E.hart.map((b) => de(b.kmh, 1)), st = [...new Set(E.hart.map((b) => b.steig).filter((x) => x != null))];
  return 'Band: ' + (new Set(V).size === 1 ? 'alle harten Blöcke mit ' + V[0] : V.join(' / ')) + ' km/h' + (st.length ? ', Steigung ' + st.map((x) => de(x, x % 1 ? 1 : 0)).join(' / ') + ' %' : '');
}
export const tempoText = (kmh) => pace(3600 / kmh);

// ---- Ansagen: wann kommt was ----
export const VOR = 8;   // Sekunden vor dem Wechsel, damit das Band Zeit hat
/* zufall: 0 bis 1 je Aufruf (Math.random), für die seltenen Einwürfe ohne Bezug zum Lauf. Ergebnis: [{ t, art }], nach Zeit geordnet.
   art: start | schneller | langsamer | letzter | auslaufen | halbzeit | dreissig | ende | einwurf | wechsel (nur ein kurzer Ton genau beim Wechsel) */
export function ansagen(F, zufall) {
  const E = [{ t: 0, art: 'start' }], ges = summe(F); let ab = 0;
  F.forEach((b, i) => {
    ab += b.dauer_s; const n = F[i + 1]; if (!n) return;
    const schneller = n.kmh != null && b.kmh != null && n.kmh !== b.kmh ? n.kmh > b.kmh : n.art === 'hart';
    E.push({ t: ab - Math.min(VOR, b.dauer_s / 2), art: n.art === 'aus' ? 'auslaufen' : n.art === 'hart' && n.nr === n.von && n.von > 1 ? 'letzter' : schneller ? 'schneller' : 'langsamer' }, { t: ab, art: 'wechsel' });
    if (b.art === 'hart' && b.dauer_s >= 120) E.push({ t: ab - 30, art: 'dreissig' });
  });
  const l = F[F.length - 1]; if (l && l.art === 'hart' && l.dauer_s >= 120) E.push({ t: ges - 30, art: 'dreissig' });
  E.push({ t: ges, art: 'ende' });
  const frei = (t, vor, nach) => E.every((e) => e.t <= t - vor || e.t >= t + nach);
  if (ges >= 240) for (let d = 0; d <= 30; d += 2) { const t = Math.round(ges / 2 + d); if (frei(t, 8, 8)) { E.push({ t, art: 'halbzeit' }); break; } }
  // Höchstens zwei Einwürfe, nie in den ersten fünf Minuten und nie dicht an einer Ansage, die man braucht
  if (zufall) for (let n = ges >= 2400 ? 2 : ges >= 1200 ? 1 : 0, v = 0; n > 0 && v < 60; v++) { const t = Math.round(300 + zufall() * (ges - 420)); if (frei(t, 25, 25) && !E.some((e) => e.art === 'einwurf' && Math.abs(e.t - t) < 480)) { E.push({ t, art: 'einwurf' }); n--; } }
  return E.sort((a, b) => a.t - b.t);
}
