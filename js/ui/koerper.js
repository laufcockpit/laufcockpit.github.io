/* Bereich Körper: Beschwerden nach Stelle, Energie, Notizen, Ernährung. */
import { addDays, DAY, de, dLong, dShort, ETAG, FERSE, iso, MON, parse, plural, todayIso } from '../datum.js';
import { beschwerden, runTitle, streak } from '../rechnen.js';
import { statt } from './bogen.js';
import { dataBtn, laufBtn } from './daten.js';
import { $, h, measure, s, tag, topbar } from './dom.js';
import { ernPanel } from './ernaehrung.js';
import { openDetail } from './tagbogen.js';

export function renderKoerper(R) {
  const t = todayIso(), st = streak(R), RR = R.filter((r) => r.datum >= addDays(t, -150) && r.datum <= t);
  const root = h('div', { class: 'screen' }, topbar('koerper', 'Körper', st.total ? 'Ferse: ' + plural(st.n, 'Lauf', 'Läufe') + ' in Folge ohne deutliches Signal' : null, laufBtn(), dataBtn()));
  // Stellen: Ferse immer, andere nur, wenn dort in den letzten 150 Tagen etwas war
  const M = new Map([['ferse', { ort: 'Ferse', w: [] }]]);
  RR.forEach((r) => beschwerden(r).forEach((b) => { const k = b.ort.toLowerCase(); if (!M.has(k)) M.set(k, { ort: b.ort, w: [] }); M.get(k).w.push({ r, wert: b.wert }); }));
  const O = [...M.values()], host = h('div', { class: 'chart' }), ro = h('p', { class: 'readout', 'aria-live': 'polite' });
  const li = (o) => { const n = o.w.length, l = o.w[n - 1], max = Math.max(0, ...o.w.map((x) => x.wert)), seit = l ? RR.filter((r) => r.datum > l.r.datum).length : 0;
    return h('div', null, h('dt', { text: o.ort }), h('dd', null, n ? [n + '×, stärkster Wert ' + FERSE[max] + ', zuletzt ' + dShort(l.r.datum), seit ? h('span', { class: 'hint', text: ', seitdem ' + plural(seit, 'Lauf', 'Läufe') + ' ruhig' }) : null] : st.total ? 'ruhig' : 'noch keine Einträge')); };
  const p1 = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Beschwerden nach dem Laufen' }), h('span', { class: 'aside', text: 'letzte 150 Tage' })), host, ro, h('dl', { class: 'fakten', style: 'margin-top:14px' }, O.map(li)),
    h('p', { class: 'hint', style: 'margin-top:12px', text: 'Weitere Stellen trägst du beim Lauf unter „Andere Stelle“ ein. Nichts angegeben heißt unauffällig. Schmerz an einem Punkt auf dem Knochen, in Ruhe oder nachts, Schwellung oder Schmerz beim Hüpfen: pausieren und ärztlich abklären lassen.' }));
  const L = R.filter((r) => r.typ === 'Long' && r.energie).slice(-20), E = R.filter((r) => r.energie || r.schlaf || r.magen || r.notiz).reverse();
  const p2 = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Energie bei Long Runs' }), L.length ? h('span', { class: 'aside', text: 'letzte ' + L.length }) : null), L.length ? [h('div', { class: 'ebalken', role: 'img', 'aria-label': L.map((r) => dShort(r.datum) + ' ' + r.energie).join(', '), title: 'Je höher, desto mehr Energie' }, L.map((r) => h('i', { class: 'e-' + r.energie, title: dShort(r.datum) + ': ' + r.energie }))), h('dl', { class: 'kv k4' }, ['gut', 'normal', 'schwer', 'kraftlos'].map((k) => h('div', null, h('dt', null, h('i', { class: 'dot e-' + k }), ' ' + k), h('dd', { text: String(L.filter((r) => r.energie === k).length) }))))] : h('p', { class: 'hint', text: 'Noch keine Einträge.' }));
  const p3 = h('details', { class: 'panel' }, h('summary', { text: 'Notizen zu Energie, Schlaf und Magen (' + E.length + ')' }), E.length ? h('ul', { class: 'nliste' }, E.slice(0, 60).map((r) => h('li', null, h('button', { type: 'button', onclick: () => statt(() => openDetail(r.id)) }, h('span', { class: 'nd', text: dShort(r.datum) }), h('span', { class: 'nt' }, h('b', { text: runTitle(r) + (r.km ? ', ' + de(r.km, 1) + ' km' : '') }), h('span', { class: 'tags' }, r.energie ? tag('Energie ' + r.energie, ETAG[r.energie]) : null, r.schlaf ? tag('Schlaf ' + r.schlaf, r.schlaf === 'gut' ? 'ok' : r.schlaf === 'schlecht' ? 'warn' : '') : null, r.magen ? tag('Magen ' + r.magen, r.magen === 'ok' ? 'ok' : 'warn') : null), r.notiz ? h('span', { class: 'nn', text: r.notiz }) : null))))) : h('p', { class: 'hint', text: 'Noch keine Einträge.' }), E.length > 60 ? h('p', { class: 'hint', text: 'Ältere findest du in der Analyse unter Läufe über die Suche.' }) : null);
  root.append(h('div', { class: 'zweier' }, p1, h('div', { class: 'stapel' }, p2, ernPanel(), p3)));
  $('#v-koerper').replaceChildren(root);
  chartStellen(host, ro, RR, O, st);
}
// Eine Zeile je Stelle. Stärke zeigt sich an Größe und Farbe, nicht nur an der Farbe.
function chartStellen(host, ro, RR, O) {
  if (!RR.length) { host.replaceChildren(h('p', { class: 'empty', text: 'Noch keine Läufe.' })); ro.hidden = true; return; }
  const w = measure(host), zh = 40, m = { t: 6, r: 10, b: 26, l: 84 }, H = m.t + zh * O.length + m.b, t0 = +parse(RR[0].datum), t1 = Math.max(+parse(RR[RR.length - 1].datum), t0 + 7 * DAY);
  const x = (d) => m.l + 8 + (+parse(d) - t0) / (t1 - t0) * (w - m.l - m.r - 16), y = (i) => m.t + zh * i + zh / 2;
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + H, role: 'group', 'aria-label': 'Beschwerden je Lauf: ' + O.map((o) => o.ort + ' ' + (o.w.length ? o.w.length + ' mal' : 'ruhig')).join(', ') });
  const F = ['', 'var(--warn-fill)', 'var(--bad-fill)', 'var(--bad-fill)'], G = [0, 6, 8, 11], kurz = (n) => (n.length > 11 ? n.slice(0, 10) + '…' : n);
  O.forEach((o, i) => {
    svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(i), y2: y(i) }), s('text', { class: 'ol', x: 0, y: y(i) + 4, text: kurz(o.ort) }));
    if (o.ort === 'Ferse') RR.forEach((r) => { if (r.ferse === 0) svg.append(s('circle', { cx: x(r.datum), cy: y(i), r: 3, fill: 'var(--ok-fill)' })); });
    o.w.forEach((b) => svg.append(...[s('circle', { cx: x(b.r.datum), cy: y(i), r: G[b.wert], fill: F[b.wert], stroke: 'var(--surface)', 'stroke-width': 2 }), b.wert === 3 ? s('text', { x: x(b.r.datum), y: y(i) + 5, 'text-anchor': 'middle', style: 'fill:var(--auf-voll);font-weight:700', text: '!' }) : null].filter(Boolean)));
  });
  let last = -99; for (let d = RR[0].datum.slice(0, 7) + '-01'; +parse(d) <= t1; d = iso(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)))) if (+parse(d) >= t0 && x(d) - last > 34) { last = x(d); svg.append(s('text', { x: x(d), y: H - 6, 'text-anchor': 'middle', text: MON[parse(d).getUTCMonth()] })); }
  const show = (r) => { const B = beschwerden(r); ro.replaceChildren(h('b', { text: dLong(r.datum) + ': ' }), B.length ? B.map((b) => b.ort + ' ' + FERSE[b.wert]).join(', ') : r.ferse === 0 ? 'Ferse ruhig, sonst nichts gemeldet' : 'nichts gemeldet', ', ' + runTitle(r) + (r.km ? ', ' + de(r.km, 1) + ' km' : ''), r.notiz ? '. ' + r.notiz : ''); };
  const br = Math.max(10, (w - m.l - m.r) / RR.length);
  RR.forEach((r) => svg.append(s('rect', { class: 'hit', x: x(r.datum) - br / 2, y: m.t, width: br, height: zh * O.length, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': dShort(r.datum) + ': ' + (beschwerden(r).map((b) => b.ort + ' ' + FERSE[b.wert]).join(', ') || 'nichts gemeldet'), onclick: () => show(r), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(r); } } })));
  host.replaceChildren(svg, h('div', { class: 'legend' }, h('span', null, h('i', { class: 'dot', style: 'width:6px;height:6px;background:var(--ok-fill)' }), 'ruhig'), h('span', null, h('i', { class: 'dot', style: 'background:var(--warn-fill)' }), 'spürbar'), h('span', null, h('i', { class: 'dot', style: 'width:14px;height:14px;background:var(--bad-fill)' }), 'deutlich'), h('span', null, h('i', { class: 'dot gross', text: '!' }), 'Schmerz')));
  show(RR.filter((r) => beschwerden(r).length).pop() || RR[RR.length - 1]);
}
