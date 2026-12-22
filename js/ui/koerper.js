/* Bereich Körper: Ferse, Energie, Notizen. */
import { addDays, DAY, de, dLong, dShort, ETAG, FERSE, iso, MON, parse, plural, todayIso } from '../datum.js';
import { runTitle, streak } from '../rechnen.js';
import { dataBtn, laufBtn } from './daten.js';
import { $, drawLine, h, measure, s, tag, topbar } from './dom.js';
import { ernPanel } from './ernaehrung.js';
import { openDetail } from './tag.js';

export function renderKoerper(R) {
  const st = streak(R);
  const root = h('div', { class: 'screen' });
  root.append(topbar('koerper', 'Körper', st.total ? plural(st.n, 'Lauf', 'Läufe') + ' in Folge ohne deutliches Fersensignal' : 'Noch keine Fersenwerte', laufBtn(), dataBtn()));
  const p = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Ferse nach jedem Lauf' }), h('span', { class: 'aside', text: 'Selbsteinschätzung' })));
  const host = h('div', { class: 'chart' }); p.append(host);
  const ro = h('p', { class: 'readout', 'aria-live': 'polite' }); p.append(ro);
  root.append(p);
  // Energie / Schlaf / Magen
  const E = R.filter((r) => r.energie || r.schlaf || r.magen).reverse();
  const L = R.filter((r) => r.typ === 'Long' && r.energie);
  const cnt = (k) => L.filter((r) => r.energie === k).length;
  root.append(h('h2', { class: 'section-t', text: 'Energie bei Long Runs' }));
  root.append(h('dl', { class: 'kv k4' }, ['gut', 'normal', 'schwer', 'kraftlos'].map((k) => h('div', null, h('dt', { text: k }), h('dd', { text: String(cnt(k)) })))));
  root.append(h('h2', { class: 'section-t', text: 'Notizen zu Energie, Schlaf und Magen' }));
  if (E.length) root.append(h('ul', { class: 'list' }, E.map((r) => {
    const d = parse(r.datum);
    return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id) },
      h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
      h('span', { class: 'what' }, h('b', { style: 'flex-wrap:wrap' }, r.energie ? tag('Energie ' + r.energie, ETAG[r.energie]) : null, r.schlaf ? tag('Schlaf ' + r.schlaf, r.schlaf === 'gut' ? 'ok' : r.schlaf === 'schlecht' ? 'warn' : '') : null, r.magen ? tag('Magen ' + r.magen, r.magen === 'ok' ? 'ok' : 'warn') : null), h('small', { text: runTitle(r) + (r.notiz ? ', ' + r.notiz : '') })),
      h('span')));
  })));
  else root.append(h('div', { class: 'panel empty', text: 'Noch keine Einträge.' }));
  root.append(ernPanel());
  $('#v-koerper').replaceChildren(root);
  chartFerse(host, ro, R);
}
function chartFerse(host, ro, R) {
  const t = todayIso();
  const RR = R.filter((r) => r.datum >= addDays(t, -150));
  if (!RR.length) { host.replaceChildren(h('p', { class: 'empty', text: 'Noch keine Läufe.' })); ro.hidden = true; return; }
  ro.hidden = false;
  const w = measure(host), hgt = 200, m = { t: 12, r: 10, b: 26, l: 86 };
  const t0 = +parse(RR[0].datum), t1 = Math.max(+parse(RR[RR.length - 1].datum), t0 + DAY);
  const x = (d) => m.l + 8 + ((+parse(d) - t0) / (t1 - t0)) * (w - m.l - m.r - 16);
  const y = (lv) => m.t + (3 - lv) / 3.4 * (hgt - m.t - m.b - 18);
  const yNone = hgt - m.b - 4;
  const svg = s('svg', { class: 'fline', viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': 'Fersenwert nach jedem Lauf, von ruhig bis Schmerz' });
  const lc = ['var(--ok)', 'var(--warn)', 'var(--bad)', 'var(--bad)'], dc = ['var(--ok-fill)', 'var(--apricot)', 'var(--bad)', 'var(--bad)'];
  for (let lv = 0; lv <= 3; lv++) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(lv), y2: y(lv) }), s('text', { class: 'lv', x: 0, y: y(lv) + 4, style: 'fill:' + lc[lv], text: FERSE[lv] }));
  svg.append(s('text', { x: 0, y: yNone + 4, text: 'kein Eintrag' }));
  const M = RR.filter((r) => r.ferse != null);
  if (M.length > 1) { const path = s('path', { d: M.map((r, i) => (i ? 'L' : 'M') + x(r.datum).toFixed(1) + ' ' + y(r.ferse).toFixed(1)).join(' '), fill: 'none', stroke: 'var(--line-2)', 'stroke-width': 2, 'stroke-linejoin': 'round' }); svg.append(path); drawLine(path); }
  const months = []; for (let d = RR[0].datum.slice(0, 7) + '-01'; d <= t; d = iso(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)))) if (d >= RR[0].datum) months.push(d);
  months.forEach((d) => svg.append(s('text', { x: x(d), y: hgt - 6, 'text-anchor': 'middle', text: MON[parse(d).getUTCMonth()] })));
  const show = (r) => ro.replaceChildren(h('b', { text: dLong(r.datum) + ': ' }), r.ferse != null ? 'Ferse ' + FERSE[r.ferse] : 'kein Fersen-Eintrag', ', ' + runTitle(r) + (r.km ? ', ' + de(r.km, 1) + ' km' : ''), r.notiz ? '. ' + r.notiz : '');
  RR.forEach((r) => {
    const cy = r.ferse != null ? y(r.ferse) : yNone, cx = x(r.datum);
    if (r.ferse != null) svg.append(s('circle', { cx, cy, r: 6.5, fill: dc[r.ferse], stroke: '#fff', 'stroke-width': 2 }));
    else svg.append(s('circle', { cx, cy, r: 3.5, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.3 }));
    svg.append(s('circle', { class: 'hit', cx, cy, r: 14, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': dShort(r.datum) + ': ' + (r.ferse != null ? FERSE[r.ferse] : 'kein Eintrag'), onclick: () => show(r), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(r); } } }));
  });
  host.replaceChildren(svg);
  const lastM = M[M.length - 1] || RR[RR.length - 1];
  show(lastM);
}
