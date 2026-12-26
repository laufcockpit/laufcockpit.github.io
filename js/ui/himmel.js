/* Himmel über der Bahn: Der Kopf von Heute folgt der Tageszeit (Morgenrot, Tag, Abendviolett, Flutlicht).
   Die Farben je Phase stehen in app.css. Auf- und Untergang werden für die Mitte Deutschlands aus Datum und Geräteuhr gerechnet,
   der Standort wird nicht abgefragt. Die vordere Hügelkette ist das Höhenprofil des nächsten Wettkampfs, sofern eines hinterlegt ist.
   Abschaltbar unter Daten. Die Wahl gilt nur für dieses Gerät und wird nicht abgeglichen. */
import { nextGoal } from '../rechnen.js';
import { $, h, s } from './dom.js';

export const HIMMEL_KEY = 'laufcockpit.himmel';
export const himmelAn = () => { try { return localStorage.getItem(HIMMEL_KEY) !== 'aus'; } catch (e) { return true; } };

// Auf- und Untergang in Stunden der Geräteuhr (51° Nord, 10° Ost), auf wenige Minuten genau
export function sonne(d) {
  const G = Math.PI / 180, y = d.getFullYear(), tag = Math.round((Date.UTC(y, d.getMonth(), d.getDate()) - Date.UTC(y, 0, 0)) / 864e5);
  const dekl = -23.44 * Math.cos(2 * Math.PI * (tag + 10) / 365) * G, b = 2 * Math.PI * (tag - 81) / 364, gl = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const halb = Math.acos((Math.sin(-0.833 * G) - Math.sin(51 * G) * Math.sin(dekl)) / (Math.cos(51 * G) * Math.cos(dekl))) / G / 15;
  const winter = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset()), sommer = (winter - d.getTimezoneOffset()) / 60, mittag = 12 + 20 / 60 - gl / 60 + sommer;
  return { auf: mittag - halb, unter: mittag + halb };
}
// Phase und Sonnenstand. weg: 0 beim Aufgang, 1 beim Untergang
export function himmelStand(d = new Date()) {
  const { auf, unter } = sonne(d), u = d.getHours() + d.getMinutes() / 60;
  const phase = u < auf - 0.75 || u >= unter + 0.75 ? 'nacht' : u < auf + 1 ? 'morgen' : u < unter - 1 ? 'tag' : 'abend';
  return { phase, weg: Math.max(0, Math.min(1, (u - auf) / (unter - auf))) };
}
const stelle = (el, S) => { el.style.setProperty('--sx', (12 + 76 * S.weg).toFixed(1) + '%'); el.style.setProperty('--sy', Math.sin(Math.PI * S.weg).toFixed(3)); };

const HINTEN = [[0, .5], [9, .72], [19, .46], [31, .8], [43, .5], [55, .68], [68, .95], [80, .6], [90, .82], [100, .62]], VORN = [[0, .2], [14, .05], [30, .3], [46, .08], [62, .42], [78, .16], [100, .36]];
// Weiche Kette durch die Punkte [x in %, Höhe 0 bis 1]
function kette(P, cls, hoch) {
  const Y = (v) => 50 - v * hoch, z = (x) => +x.toFixed(2), Q = P.map(([x, v]) => [x, Y(v)]); let d = 'M0 100V' + z(Q[0][1]);
  for (let i = 1; i < Q.length; i++) { const a = Q[i - 2] || Q[i - 1], b = Q[i - 1], c = Q[i], e = Q[i + 1] || c; d += 'C' + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(z).join(' '); }
  return s('path', { class: cls, d: d + 'V100Z' });
}
function rennprofil() {
  const g = nextGoal(), H = g && Array.isArray(g.hoehe) ? g.hoehe : []; if (H.length < 5) return null;
  const E = H.map((p) => +p[1]), lo = Math.min(...E), hi = Math.max(...E), a = +H[0][0], z = +H[H.length - 1][0]; if (!(hi - lo >= 20) || !(z > a)) return null;
  // Auf 25 Stützstellen geglättet, damit daraus eine Bergkette wird und keine Zacke
  const hoch = (km) => { const i = Math.max(1, H.findIndex((p) => +p[0] >= km)), p = H[i - 1], q = H[i], w = +q[0] - +p[0]; return w > 0 ? +p[1] + (q[1] - p[1]) * Math.max(0, Math.min(1, (km - p[0]) / w)) : +q[1]; };
  const X = Array.from({ length: 25 }, (_, i) => { const m = [-2, -1, 0, 1, 2].map((k) => hoch(Math.max(a, Math.min(z, a + (z - a) * (i / 24 + k * .022))))); return m.reduce((s, v) => s + v, 0) / 5; }), top = Math.max(...X), tief = Math.min(...X);
  return X.map((v, i) => [i / 24 * 100, .12 + .88 * (v - tief) / (top - tief)]);
}
const mast = (n) => s('svg', { class: 'mast m' + n, viewBox: '0 0 60 74' }, s('path', { class: 'kegel', d: 'M16 12H44L78 90H-18Z' }), s('ellipse', { class: 'schein', cx: 30, cy: 10, rx: 27, ry: 17 }), s('path', { class: 'stiel', d: 'M28.6 18h2.8l1 60h-4.8z' }), s('rect', { class: 'stiel', x: 12, y: 1, width: 36, height: 18, rx: 2 }),
  ...[0, 1, 2, 3].flatMap((i) => [0, 1].map((k) => s('circle', { class: 'lampe', cx: 17.4 + i * 8.4, cy: 6 + k * 8, r: 3 }))));

// Zeichnet den Himmel in #v-heute, oder nimmt ihn weg
export function himmel() {
  const v = $('#v-heute'); if (!himmelAn()) { delete v.dataset.himmel; return null; }
  const S = himmelStand(), el = h('div', { class: 'himmel', 'aria-hidden': 'true' }, h('i', { class: 'sterne' }), h('i', { class: 'sonne' }), mast(1), mast(2), s('svg', { class: 'huegel', viewBox: '0 0 100 100', preserveAspectRatio: 'none' }, kette(HINTEN, 'hinten', 26), kette(rennprofil() || VORN, 'vorn', 30)));
  v.dataset.himmel = S.phase; stelle(el, S); return el;
}
// Der Himmel reicht vom oberen Rand bis hinter die Bahn, auch wenn der Kopf zweizeilig wird
let waechter = null;
export function himmelMass() {
  if (waechter) waechter.disconnect(); const v = $('#v-heute'), el = $('.himmel', v), kopf = $('.topbar', v); if (!el || !kopf) return;
  const mass = () => { const b = $('.topbar + *', v); if (b) el.style.height = Math.round(b.getBoundingClientRect().top - v.getBoundingClientRect().top + 50) + 'px'; }; mass();
  if ('ResizeObserver' in window) { waechter = new ResizeObserver(mass); waechter.observe(kopf); }
}
// Statusleiste des Handys: auf Heute wie der Himmel, sonst wie der Hintergrund
export function farbeOben() {
  const v = $('#v-heute'), an = v.classList.contains('on') && v.dataset.himmel;
  $('meta[name="theme-color"]').content = an ? getComputedStyle(v).getPropertyValue('--h1').trim() : document.documentElement.dataset.theme === 'dunkel' ? '#1B1320' : '#F4EEEA';
}
// Bleibt die App offen, wandert der Himmel mit, ohne neu zu zeichnen
function nach() { const v = $('#v-heute'), el = $('.himmel', v); if (!el || !v.dataset.himmel) return; const S = himmelStand(); stelle(el, S); if (v.dataset.himmel !== S.phase) { v.dataset.himmel = S.phase; farbeOben(); } }
setInterval(nach, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') nach(); });
