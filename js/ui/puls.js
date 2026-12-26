/* Diagramm „Tempo bei gleichem Puls“: eine ruhige, geglättete Linie, darüber die Läufe als Punkte, am Ende der Wert als Zahl. */
import { addDays, dShort, iso, MON, pace, parse } from '../datum.js';
import { drawLine, measure, s } from './dom.js';

export function chartPuls(host, E, o = {}) {
  const X = E.X, w = measure(host), H = o.hoehe || (o.klein ? 168 : 230), m = { t: 12, r: 50, b: 24, l: 40 };
  const a = +parse(X[0].d), b = Math.max(+parse(X[X.length - 1].d), a + 7 * 864e5), x = (d) => m.l + 6 + (+parse(d) - a) / (b - a) * (w - m.l - m.r - 12);
  const alle = X.map((p) => p.p).concat(E.linie.map((p) => p.m)), st = Math.max(...alle) - Math.min(...alle) > 60 ? 20 : 10, lo = Math.floor(Math.min(...alle) / st) * st, hi = Math.max(lo + 2 * st, Math.ceil(Math.max(...alle) / st) * st);
  const y = (v) => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + H, role: o.zeige ? 'group' : 'img', 'aria-label': 'Tempo bei Puls ' + E.ref + ' von ' + dShort(X[0].d) + ' bis ' + dShort(X[X.length - 1].d) + ', zuletzt ' + pace(E.jetzt) + ' pro Kilometer' });
  const n = Math.ceil((hi - lo) / st / 4) * st; for (let v = lo; v <= hi; v += n) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end', text: pace(v) }));
  let last = -99; for (let d = X[0].d.slice(0, 7) + '-01'; +parse(d) <= b; d = iso(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)))) { const q = Math.max(m.l + 6, x(d)); if (+parse(addDays(d, 27)) < a || q - last < 34) continue; last = q; svg.append(s('text', { x: q, y: H - 6, 'text-anchor': 'start', text: MON[parse(d).getUTCMonth()] })); }
  const linie = s('path', { class: 'pulslinie', d: E.linie.map((p, i) => (i ? 'L' : 'M') + x(p.d).toFixed(1) + ' ' + y(p.m).toFixed(1)).join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }); svg.append(linie); drawLine(linie);
  X.forEach((p) => svg.append(s('circle', { cx: x(p.d), cy: y(p.p), r: 4.2, fill: p.huegel ? 'var(--surface)' : 'var(--locker)', stroke: p.huegel ? 'var(--locker)' : 'var(--surface)', 'stroke-width': p.huegel ? 1.8 : 1.4 })));
  svg.append(s('text', { class: 'vl', x: x(X[X.length - 1].d) + 12, y: y(E.jetzt) + 6, style: 'font-size:19px', text: pace(E.jetzt) }));
  if (o.zeige) X.forEach((p) => svg.append(s('circle', { class: 'hit', cx: x(p.d), cy: y(p.p), r: 13, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': dShort(p.d) + ': ' + pace(p.p) + ' pro Kilometer', onclick: () => o.zeige(p), onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); o.zeige(p); } } })));
  host.replaceChildren(svg);
}
