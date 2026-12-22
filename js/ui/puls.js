/* Diagramm „Tempo bei gleichem Puls“: Läufe als Punkte, geglättete Linie, Band der Streuung. */
import { addDays, dShort, iso, MON, pace, parse } from '../datum.js';
import { drawLine, measure, s } from './dom.js';

export function chartPuls(host, E, o = {}) {
  const X = E.X, ab3 = X.filter((p) => p.n >= 3), Y = ab3.length > 1 ? ab3 : X, w = measure(host), H = o.klein ? 168 : 230, m = { t: 10, r: 8, b: 24, l: 40 };
  const a = +parse(X[0].d), b = Math.max(+parse(X[X.length - 1].d), a + 7 * 864e5), x = (d) => m.l + 6 + (+parse(d) - a) / (b - a) * (w - m.l - m.r - 12);
  const alle = X.map((p) => p.p).concat(Y.flatMap((p) => [p.m - E.streu, p.m + E.streu])), st = Math.max(...alle) - Math.min(...alle) > 60 ? 20 : 10, lo = Math.floor(Math.min(...alle) / st) * st, hi = Math.max(lo + 2 * st, Math.ceil(Math.max(...alle) / st) * st);
  const y = (v) => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + H, role: o.zeige ? 'group' : 'img', 'aria-label': 'Tempo bei Puls ' + E.ref + ' von ' + dShort(X[0].d) + ' bis ' + dShort(X[X.length - 1].d) + ', zuletzt ' + pace(E.jetzt) + ' pro Kilometer' });
  const n = Math.ceil((hi - lo) / st / 4) * st; for (let v = lo; v <= hi; v += n) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end', text: pace(v) }));
  let last = -99; for (let d = X[0].d.slice(0, 7) + '-01'; +parse(d) <= b; d = iso(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)))) { const q = Math.max(m.l + 6, x(d)); if (+parse(addDays(d, 27)) < a || q - last < 34) continue; last = q; svg.append(s('text', { x: q, y: H - 6, 'text-anchor': 'start', text: MON[parse(d).getUTCMonth()] })); }
  const pfad = (f) => Y.map((p, i) => (i ? 'L' : 'M') + x(p.d).toFixed(1) + ' ' + y(f(p)).toFixed(1)).join(' ');
  svg.append(s('path', { d: pfad((p) => p.m + E.streu) + ' ' + Y.slice().reverse().map((p) => 'L' + x(p.d).toFixed(1) + ' ' + y(p.m - E.streu).toFixed(1)).join(' ') + 'Z', fill: 'var(--locker-soft)' }));
  X.forEach((p) => svg.append(s('circle', { cx: x(p.d), cy: y(p.p), r: 3.5, fill: p.huegel ? 'var(--surface)' : 'var(--locker)', stroke: 'var(--locker)', 'stroke-width': 1.8 })));
  const linie = s('path', { d: pfad((p) => p.m), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }); svg.append(linie); drawLine(linie);
  const e = X[X.length - 1]; svg.append(s('circle', { cx: x(e.d), cy: y(e.m), r: 5, fill: 'var(--ink)', stroke: 'var(--surface)', 'stroke-width': 2 }));
  if (o.zeige) X.forEach((p) => svg.append(s('circle', { class: 'hit', cx: x(p.d), cy: y(p.p), r: 13, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': dShort(p.d) + ': ' + pace(p.p) + ' pro Kilometer', onclick: () => o.zeige(p), onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); o.zeige(p); } } })));
  host.replaceChildren(svg);
}
