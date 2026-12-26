/* Bereich Ziel: Schätzung, Rennplan, Umfangspfad, Wettkampf-Dialog. */
import { addDays, DAY, de, dFull, dShort, dur, isDate, iso, MON, monday, num, pace, parse, parseDur, todayIso } from '../datum.js';
import { goals } from '../modell.js';
import { laeufeNachTag, ueblich, wochenBild, wochenSoll } from '../planung.js';
import { firstPred, nextGoal, predict, segPts, signM, spitze, verdict, weeks, weeksLeft } from '../rechnen.js';
import { save, store } from '../store.js';
import { basis, chipsGet, chipsSet, closeSheet, formVals, openSheet, setBasis, statt } from './bogen.js';
import { dataBtn } from './daten.js';
import { $, drawLine, h, icon, measure, s, tag, toast, topbar } from './dom.js';
import { goalBar } from './heute.js';
import { hintTxt } from './lauf.js';
import { R_, render } from './rahmen.js';

function rennplanPanel(g) {
  const S = g.rennplan, H = g.hoehe && g.hoehe.length > 1 ? g.hoehe : null, n = S.length;
  const cum = []; let c = 0; S.forEach((x) => { c += (x.bis - x.von) * x.pace_s; cum.push(c); });
  const info = S.map((x) => { const pts = H ? segPts(H, x.von, x.bis) : null; let up = 0, dn = 0; if (pts) for (let k = 1; k < pts.length; k++) { const d = pts[k][1] - pts[k - 1][1]; if (d > 0) up += d; else dn -= d; } return { up, dn, net: pts ? pts[pts.length - 1][1] - pts[0][1] : 0 }; });
  const hm = (i) => { if (!H) return ''; const x = S[i], q = info[i]; return x.art === 'ab' ? signM(-q.dn) : x.art === 'flach' ? '+' + Math.round(q.up) + '/\u2212' + Math.round(q.dn) + ' m' : signM(q.up); };
  const sec = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Rennplan' }), h('span', { class: 'aside', text: 'Summe ' + dur(c) })));
  if (Math.abs(c - g.zielzeit_s) > 60) sec.append(h('p', { class: 'hint', style: 'margin-bottom:10px', text: 'Dieser Rennplan ist für ' + dur(c) + ' gerechnet, dein Ziel steht auf ' + dur(g.zielzeit_s) + '.' }));
  if (g.renn_notiz) sec.append(h('p', { class: 'hint', style: 'margin-bottom:14px', text: g.renn_notiz }));
  const host = h('div', { class: 'chart rpchart' }), ro = h('p', { class: 'readout', 'aria-live': 'polite' });
  if (H) sec.append(host, ro);
  else { sec.append(h('div', { class: 'rp-strip', role: 'img', 'aria-label': 'Streckenabschnitte im Maßstab: ' + S.map((x) => x.name).join(', ') }, S.map((x) => h('span', { class: 'rp-' + x.art, style: 'flex:' + (x.bis - x.von) }))), h('div', { class: 'rp-scale' }, h('span', { text: de(S[0].von, 0) + ' km' }), h('span', { text: de(S[n - 1].bis, 1) + ' km' }))); ro.hidden = true; }
  const lis = [], groups = [];
  const sel = () => (R_.rpSel != null && R_.rpSel < n ? R_.rpSel : null);
  const pick = (i) => { R_.rpSel = sel() === i ? null : i; apply(); };
  function apply() {
    const k = sel();
    groups.forEach((gr, i) => { gr.classList.toggle('dim', k != null && i !== k); gr.classList.toggle('sel', i === k); });
    lis.forEach((li, i) => { li.classList.toggle('on', i === k); li.firstChild.setAttribute('aria-pressed', String(i === k)); });
    if (!H) return;
    if (k == null) {
      let up = 0, dn = 0; for (let j = 1; j < H.length; j++) { const d = H[j][1] - H[j - 1][1]; if (d > 0) up += d; else dn -= d; }
      const top = H.reduce((m, p) => (p[1] > m[1] ? p : m), H[0]);
      ro.replaceChildren(h('b', { text: 'Ganze Strecke: ' }), 'höchster Punkt ' + Math.round(top[1]) + ' m bei km ' + de(top[0], 1) + ', Profil grob gelesen. Tippe einen Abschnitt an.');
      return;
    }
    const x = S[k], q = info[k], len = x.bis - x.von, grad = len ? q.net / (len * 10) : 0;
    ro.replaceChildren(h('b', { text: x.name + ' ' }), 'km ' + de(x.von, 1) + ' bis ' + de(x.bis, 1) + ', ' + pace(x.pace_s) + ' /km, ' + hm(k) + (x.art === 'auf' || x.art === 'steil' ? ', Steigung Ø ' + de(grad, 1) + ' %' : x.art === 'ab' ? ', Gefälle Ø ' + de(-grad, 1) + ' %' : '') + ', Durchgang ' + dur(cum[k]));
  }
  function draw() {
    if (!H) { apply(); return; }
    const w = measure(host), hgt = 214, m = { t: 30, r: 10, b: 26, l: 40 }, k0 = S[0].von, k1 = S[n - 1].bis;
    const ys = H.map((p) => p[1]); const lo = Math.floor((Math.min(...ys) - 8) / 50) * 50, hi = Math.ceil((Math.max(...ys) + 4) / 50) * 50;
    const X = (km) => m.l + (km - k0) / (k1 - k0) * (w - m.l - m.r), Y = (e) => m.t + (hi - e) / (hi - lo) * (hgt - m.t - m.b);
    const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'group', 'aria-label': 'Höhenprofil mit Rennplan' });
    for (let v = lo; v <= hi; v += 50) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: Y(v), y2: Y(v) }), s('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end', text: v + ' m' }));
    for (let t = 0; t <= k1; t += 5) svg.append(s('text', { x: X(t), y: hgt - 6, 'text-anchor': t === 0 ? 'start' : 'middle', text: t + (t + 5 > k1 ? ' km' : '') }));
    groups.length = 0;
    S.forEach((x, i) => {
      const pts = segPts(H, x.von, x.bis), ln = pts.map((p, j) => (j ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
      const gr = s('g', { class: 'rpc rpc-' + x.art });
      gr.append(s('path', { class: 'a', d: ln + ' L' + X(x.bis).toFixed(1) + ' ' + Y(lo).toFixed(1) + ' L' + X(x.von).toFixed(1) + ' ' + Y(lo).toFixed(1) + 'Z' }), s('path', { class: 'l', d: ln, fill: 'none' }));
      const wd = X(x.bis) - X(x.von); gr.append(s('text', { class: 'vl rpl' + (wd < 34 ? ' narrow' : ''), x: (X(x.von) + X(x.bis)) / 2, y: 16, 'text-anchor': 'middle', text: pace(x.pace_s) }));
      svg.append(gr); groups.push(gr);
    });
    S.slice(1).forEach((x) => svg.append(s('line', { class: 'rpb', x1: X(x.von), x2: X(x.von), y1: m.t - 4, y2: hgt - m.b })));
    const top = H.reduce((mm, p) => (p[1] > mm[1] ? p : mm), H[0]);
    svg.append(s('circle', { cx: X(top[0]), cy: Y(top[1]), r: 4.5, fill: 'var(--bahn)', stroke: 'var(--surface)', 'stroke-width': 2 }), s('text', { class: 'rpt', x: X(top[0]) - 9, y: Y(top[1]) + 4, 'text-anchor': 'end', text: Math.round(top[1]) + ' m' }));
    S.map((x, i) => ({ x, i, wd: X(x.bis) - X(x.von) })).sort((a, b) => b.wd - a.wd).forEach(({ x, i, wd }) => {
      const cx = (X(x.von) + X(x.bis)) / 2, ww = Math.max(28, wd);
      svg.append(s('rect', { class: 'hit', x: cx - ww / 2, y: 0, width: ww, height: hgt - m.b, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': x.name + ', ' + pace(x.pace_s) + ' pro Kilometer', onclick: () => pick(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); } } }));
    });
    host.replaceChildren(svg); apply();
  }
  sec.append(h('ul', { class: 'list rp' }, S.map((x, i) => {
    const li = h('li', null,
      h('button', { class: 'row', type: 'button', 'aria-pressed': 'false', style: 'grid-template-columns:minmax(0,1fr) auto', onclick: () => pick(i) },
        h('span', { class: 'what' }, h('b', null, h('i', { class: 'dot rp-' + x.art }), h('span', { text: x.name })), h('small', { text: 'km ' + de(x.von, 1) + ' bis ' + de(x.bis, 1) + (H ? ', ' + hm(i) : '') + ', Durchgang ' + dur(cum[i]) })),
        h('span', { class: 'amt' }, pace(x.pace_s), h('small', { text: '/km' }))),
      x.hinweis ? h('p', { class: 'rp-h', text: x.hinweis }) : null);
    lis.push(li); return li;
  })));
  return { el: sec, draw };
}
export function renderZiel(R) {
  const root = h('div', { class: 'screen' });
  const Z = goals();
  if (!R_.zielSel || !store.ziele[R_.zielSel]) R_.zielSel = (nextGoal() || Z[Z.length - 1] || {}).id || null;
  const g = R_.zielSel ? { ...store.ziele[R_.zielSel], id: R_.zielSel } : null;
  root.append(topbar('ziel', 'Ziel', g ? g.name + ', ' + dFull(g.datum) : 'Noch kein Wettkampf eingetragen', h('button', { class: 'btn sec', type: 'button', onclick: () => openGoal(null) }, icon('plus'), 'Wettkampf'), dataBtn()));
  if (Z.length > 1) root.append(h('div', { class: 'chips', role: 'group', 'aria-label': 'Wettkampf' }, Z.map((z) => h('button', { type: 'button', 'aria-pressed': String(z.id === R_.zielSel), onclick: () => { R_.zielSel = z.id; render(); } }, z.name))));

  if (!g) {
    root.append(h('section', { class: 'panel' }, h('p', { class: 'lede', style: 'padding:0', text: 'Trag einen Wettkampf mit Datum und Zielzeit ein. Das Cockpit schätzt dann nach jedem Lauf neu, wo du stehst, wie groß die Lücke ist und ob dein Umfang bis zum Termin reicht.' }), h('div', { class: 'btnrow', style: 'margin-top:14px' }, h('button', { class: 'btn', type: 'button', onclick: () => openGoal(null) }, icon('plus'), 'Wettkampf hinzufügen'))));
    root.append(h('h2', { class: 'section-t', text: 'Schätzung heute' }));
    root.append(h('ul', { class: 'list' }, [['5 km', 5], ['10 km', 10], ['Halbmarathon', 21.0975], ['Marathon', 42.195]].map(([n, d]) => { const p = predict(R, d); return h('li', null, h('div', { class: 'row', style: 'grid-template-columns:minmax(0,1fr) auto' }, h('span', { class: 'what' }, h('b', { text: n }), h('small', { text: p ? 'Spanne ' + dur(p.lo) + ' bis ' + dur(p.hi) : 'zu wenig Daten' })), h('span', { class: 'amt', text: p ? dur(p.t) : '–' }))); })));
    root.append(methodBox());
    $('#v-ziel').replaceChildren(root);
    return;
  }
  const pred = predict(R, g.distanz_km), wl = weeksLeft(g), v = verdict(pred, g, wl);
  const tage = Math.round((+parse(g.datum) - +parse(todayIso())) / DAY), gap = pred ? (pred.t - g.zielzeit_s) / g.distanz_km : null;
  const hero = h('section', { class: 'panel zhero' });
  hero.append(h('div', { class: 'hero-top' }, h('div', null, h('p', { class: 'hint', text: 'Schätzung heute' }), h('div', { class: 'gross', text: pred ? dur(pred.t) : '–' })), h('p', { class: 'hero-of' }, tag(v.txt, v.cls), h('br'), 'Ziel ', h('b', { text: dur(g.zielzeit_s) }))));
  const p0 = firstPred(R, g.distanz_km);
  if (pred && p0 && p0.t > g.zielzeit_s) hero.append(goalBar(p0, pred, g));
  hero.append(h('dl', { class: 'kv k3' },
    h('div', null, h('dt', { text: 'Lücke' }), h('dd', null, gap == null ? '–' : String(Math.max(0, Math.round(gap))), h('small', { text: 's/km' }))),
    h('div', null, h('dt', { text: 'Noch' }), tage < 0 ? h('dd', { text: '–' }) : tage < 14 ? h('dd', null, String(tage), h('small', { text: tage === 1 ? 'Tag' : 'Tage' })) : h('dd', null, String(wl), h('small', { text: 'Wochen' }))),
    h('div', null, h('dt', { text: 'Zieltempo' }), h('dd', null, pace(g.zielzeit_s / g.distanz_km), h('small', { text: '/km' })))));
  if (pred) hero.append(h('p', { class: 'hint', text: 'Spanne ' + dur(pred.lo) + ' bis ' + dur(pred.hi) + '. Grundlage: ' + pred.est.map((e) => e.src).join('; ') + '.' + (v.pw ? ' Nötig sind etwa ' + de(v.pw, 2) + ' % Verbesserung pro Woche.' : '') }));
  hero.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn sec', type: 'button', onclick: () => openGoal(g) }, 'Wettkampf bearbeiten')));
  const rp = g.rennplan && g.rennplan.length ? rennplanPanel(g) : null;

  const links = h('div', { class: 'stapel' }, hero, rp ? rp.el : null), rechts = h('div', { class: 'stapel' }); root.append(h('div', { class: 'zweier' }, links, rechts));
  const p1 = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Wie sich die Schätzung entwickelt' })));
  const c1 = h('div', { class: 'chart' }); const r1 = h('p', { class: 'readout', 'aria-live': 'polite' }); p1.append(c1, r1); rechts.append(p1);
  const p2 = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Umfang bis zum Termin' })));
  const t2 = h('p', { class: 'hint', style: 'margin-bottom:10px' }); const c2 = h('div', { class: 'chart' }); const r2 = h('p', { class: 'readout', 'aria-live': 'polite' });
  p2.append(t2, c2, r2); rechts.append(p2, methodBox());
  $('#v-ziel').replaceChildren(root);
  if (rp) rp.draw();
  chartPrognose(c1, r1, R, g);
  chartPfad(c2, t2, r2, R, g, wl);
}
function methodBox() {
  return h('details', { class: 'panel' }, h('summary', { text: 'Wie die Schätzung entsteht' }),
    h('div', { style: 'display:flex;flex-direction:column;gap:10px;margin-top:10px;font-size:15px;color:var(--ink-2)' },
      h('p', { text: 'Zwei Quellen fließen ein: Wettkämpfe der letzten 120 Tage, hochgerechnet mit der Riegel-Formel (Zeit × (Zieldistanz / Distanz) hoch 1,06), und das schnellste Kernteil-Tempo einer Schwellen-, Tempo- oder Progressionseinheit der letzten sechs Wochen, gelesen als Tempo für etwa eine Stunde. Liegen beide vor, zählt der Mittelwert.' }),
      h('p', { text: 'Die Einschätzung teilt die nötige Verbesserung durch die verbleibenden Wochen: bis 0,25 % pro Woche auf Kurs, bis 0,5 % ambitioniert, darüber sehr ambitioniert. Am meisten verbessert ein echter Testlauf über 5 oder 10 km die Schätzung.' }),
      h('p', { text: 'Der Umfang folgt dem Fahrplan: in der Spitze 40 bis 45 km pro Woche für den Halbmarathon. Geplante Wochen kommen aus dem Kalender, danach zählen die Wochenziele von Claude, falls welche eingetragen sind. Für Wochen ohne beides zeigt die App einen möglichen Weg dorthin mit einer leichteren Woche nach je drei Aufbauwochen und zwei Wochen Taper (40 bis 55 % weniger). Als Bremse gilt nicht „+10 % pro Woche“, das ist nicht belegt, sondern: kein einzelner Lauf mehr als 10 % länger als der längste der letzten 30 Tage.' })));
}
function chartPrognose(host, ro, R, g) {
  const t = todayIso(), P = [];
  if (R.length) for (let k = addDays(monday(R[0].datum), 6); k <= addDays(t, 6); k = addDays(k, 7)) { const d = k > t ? t : k; const p = predict(R, g.distanz_km, d); if (p) P.push({ d, ...p }); }
  if (!P.length) { host.replaceChildren(h('p', { class: 'empty', text: 'Noch zu wenig Daten für einen Verlauf.' })); ro.hidden = true; return; }
  const w = measure(host), hgt = 210, m = { t: 14, r: 40, b: 26, l: 44 };
  const tA = +parse(P[0].d), tB = Math.max(+parse(g.datum), tA + 7 * DAY);
  const x = (d) => m.l + ((+parse(d) - tA) / (tB - tA)) * (w - m.l - m.r);
  const all = P.flatMap((p) => [p.lo, p.hi]).concat(g.zielzeit_s);
  let lo = Math.min(...all) * 0.985, hi = Math.max(...all) * 1.01;
  const stp = hi - lo > 2400 ? 600 : hi - lo > 720 ? 300 : 120;
  lo = Math.floor(lo / stp) * stp; hi = Math.ceil(hi / stp) * stp;
  const y = (v) => m.t + (hi - v) / (hi - lo) * (hgt - m.t - m.b);
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'group', 'aria-label': 'Verlauf der Zeitschätzung bis zum Wettkampf' });
  for (let v = lo; v <= hi; v += stp) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', text: dur(v).replace(/:00$/, '') }));
  for (let d = P[0].d.slice(0, 7) + '-01'; +parse(d) <= tB; d = iso(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)))) if (+parse(d) >= tA) svg.append(s('text', { x: x(d), y: hgt - 6, 'text-anchor': 'middle', text: MON[parse(d).getUTCMonth()] }));
  svg.append(s('line', { x1: m.l, x2: x(g.datum), y1: y(g.zielzeit_s), y2: y(g.zielzeit_s), stroke: 'var(--ink)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
  svg.append(s('circle', { cx: x(g.datum), cy: y(g.zielzeit_s), r: 6, fill: 'var(--ink)' }), s('text', { x: x(g.datum) + 10, y: y(g.zielzeit_s) + 4, style: 'fill:var(--ink);font-weight:700', text: 'Ziel' }));
  if (P.length > 1) svg.append(s('path', { d: P.map((p, i) => (i ? 'L' : 'M') + x(p.d).toFixed(1) + ' ' + y(p.hi).toFixed(1)).join(' ') + ' ' + P.slice().reverse().map((p) => 'L' + x(p.d).toFixed(1) + ' ' + y(p.lo).toFixed(1)).join(' ') + 'Z', fill: 'var(--bahn-soft)' }));
  if (P.length > 1) { const pa = s('path', { d: P.map((p, i) => (i ? 'L' : 'M') + x(p.d).toFixed(1) + ' ' + y(p.t).toFixed(1)).join(' '), fill: 'none', stroke: 'var(--bahn)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }); svg.append(pa); drawLine(pa); }
  const show = (p) => ro.replaceChildren(h('b', { text: 'Stand ' + dShort(p.d) + ': ' + dur(p.t) }), ' (Spanne ' + dur(p.lo) + ' bis ' + dur(p.hi) + '). Grundlage: ' + p.est.map((e) => e.src).join('; ') + '.');
  P.forEach((p, i) => { const last = i === P.length - 1; svg.append(s('circle', { cx: x(p.d), cy: y(p.t), r: last ? 6 : 3.5, fill: 'var(--bahn)', stroke: 'var(--surface)', 'stroke-width': 2 })); svg.append(s('circle', { class: 'hit', cx: x(p.d), cy: y(p.t), r: 14, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': 'Stand ' + dShort(p.d) + ': ' + dur(p.t), onclick: () => show(p), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(p); } } })); });
  host.replaceChildren(svg);
  show(P[P.length - 1]);
}
function chartPfad(host, txt, ro, R, g, wl) {
  const t = todayIso(), end = monday(g.datum);
  const W = R.length ? weeks(R, [addDays(monday(t), -7 * 8), monday(R[0].datum)].sort().pop(), t) : [];
  const full = W.slice(-5, -1), cur4 = full.reduce((a, w) => a + w.km, 0) / Math.max(1, full.length), [von, peak] = spitze(g);
  const L = laeufeNachTag(R), T = ueblich(R), geplant = (mo) => wochenSoll(wochenBild(mo, L, T, t));
  if (!W.length || end <= monday(t)) { host.replaceChildren(h('p', { class: 'empty', text: !W.length ? 'Noch keine Läufe.' : 'Der Wettkampf liegt in dieser Woche oder ist vorbei.' })); ro.hidden = true; return; }
  ro.hidden = false;
  // Aufbau bis zwei Wochen vor dem Rennen: geplante Wochen zählen, danach gleichmäßig bis in den Zielbereich
  const path = [], ziel = (von + peak) / 2, bau = []; for (let wk = addDays(monday(t), 7); wk <= end; wk = addDays(wk, 7)) bau.push(wk);
  let level = Math.max(cur4, full.length ? full[full.length - 1].km : 0), k = 0;
  bau.forEach((wk) => {
    const left = Math.round((+parse(end) - +parse(wk)) / (7 * DAY)), { km: plan, fest } = geplant(wk); let km;
    if (plan) { km = plan; if (left > 1) level = Math.max(level, plan); }
    else if (left <= 1) km = ziel * (left === 1 ? 0.6 : 0.45);
    else { k++; const rest = Math.max(1, Math.ceil((left - 1) * 0.6)); if (k % 4 === 0) km = level * 0.8; else { level = level < ziel ? Math.min(ziel, level + Math.min(4, Math.max(1.5, (ziel - level) / rest))) : level; km = level; } }
    path.push({ woche: wk, km: Math.round(km * 10) / 10, plan: true, fest: !!plan && fest, richt: !!plan && !fest });
  });
  const erreicht = path.find((x) => x.km >= von - 0.5), fertig = Math.max(...full.map((x) => x.km)) >= von;
  txt.textContent = 'Fahrplan: ' + von + ' bis ' + peak + ' km pro Woche in der Spitze. Der Schnitt der letzten vier vollen Wochen liegt bei ' + de(cur4, 1) + ' km. ' + (fertig ? 'Der Bereich ist schon erreicht.' : erreicht ? 'Auf diesem Weg erreichst du ihn in der Woche ab ' + dShort(erreicht.woche) + '.' : 'Bis zum Taper wird das knapp. Eine sichere Steigerung geht vor.');
  const all = W.concat(path);
  const w = measure(host), hgt = 200, m = { t: 14, r: 8, b: 26, l: 28 };
  const step = (w - m.l - m.r) / all.length, bw = Math.max(3, Math.min(16, step * 0.6));
  const top = Math.ceil(Math.max(peak, ...all.map((p) => p.km)) * 1.1 / 10) * 10;
  const y = (v) => hgt - m.b - v / top * (hgt - m.t - m.b);
  const x = (i) => m.l + step * i + (step - bw) / 2;
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'group', 'aria-label': 'Bisheriger Wochenumfang und möglicher Aufbaupfad bis zum Wettkampf' });
  for (let v = 0; v <= top; v += top > 50 ? 20 : 10) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', text: v }));
  svg.append(s('rect', { x: m.l, width: w - m.l - m.r, y: y(peak), height: y(von) - y(peak), fill: 'var(--sunk)' }));
  all.forEach((p, i) => svg.append(s('rect', { x: x(i), y: y(p.km), width: bw, height: Math.max(0, y(0) - y(p.km)), rx: Math.min(4, bw / 2.5), fill: p.plan ? 'var(--surface)' : 'var(--ink-2)', stroke: p.plan ? 'var(--rand)' : null, 'stroke-width': p.plan ? 1.3 : null, 'stroke-dasharray': p.plan && !p.fest ? '3 2' : null })));
  let lastM = -1; all.forEach((p, i) => { const mo = parse(p.woche).getUTCMonth(); if (mo !== lastM) { lastM = mo; svg.append(s('text', { x: x(i) + bw / 2, y: hgt - 6, 'text-anchor': 'start', text: MON[mo] })); } });
  const show = (i) => { const p = all[i]; ro.replaceChildren(h('b', { text: 'Woche ab ' + dShort(p.woche) + ': ' + de(p.km, 1) + ' km' }), p.fest ? ' nach Plan im Kalender.' : p.richt ? ' als Richtwert.' : p.plan ? ' als möglicher Weg, kein Plan.' : ' gelaufen.'); };
  all.forEach((p, i) => svg.append(s('rect', { class: 'hit', x: m.l + step * i, y: m.t, width: step, height: hgt - m.t - m.b, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': 'Woche ab ' + dShort(p.woche) + ', ' + de(p.km, 1) + ' Kilometer', onclick: () => show(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i); } } })));
  host.replaceChildren(svg);
  host.append(h('div', { class: 'legend' }, h('span', null, h('i', { class: 'mu', style: 'background:var(--ink-2);border-color:transparent' }), 'gelaufen'), h('span', null, h('i', { class: 'mu', style: 'background:var(--surface);border-color:var(--rand)' }), 'geplant'), h('span', null, h('i', { class: 'mu gep' }), 'Richtwert oder möglicher Weg'), h('span', null, h('i', { class: 'mu', style: 'border-color:transparent' }), 'Zielbereich')));
  show(W.length - 1);
}

// ---- Wettkampf ----
let editGoal = null, goalZt = null;
const fg = $('#f-goal');
$('[data-chips="dist"]', fg).addEventListener('change', () => { $('#g-km-f').hidden = chipsGet('dist', fg) !== 'x'; });
function openGoal(g) { statt(() => oeffne(g)); }
function oeffne(g) {
  editGoal = g ? g.id : null; goalZt = g ? g.zielzeit_s : null;
  $('#s-goal-t').textContent = g ? 'Wettkampf bearbeiten' : 'Wettkampf hinzufügen';
  $('#g-name').value = g ? g.name : ''; $('#g-datum').value = g ? g.datum : '';
  const std = ['5', '10', '21.0975', '42.195'], d = g ? String(g.distanz_km) : '21.0975';
  chipsSet('dist', std.includes(d) ? d : 'x', fg); $('#g-km').value = std.includes(d) ? '' : de(+d, 1); $('#g-km-f').hidden = std.includes(d);
  $('#g-zeit').value = g ? dur(g.zielzeit_s) : '';
  const del = $('#g-del'); del.hidden = !g; del.dataset.armed = ''; del.lastChild.textContent = 'Löschen';
  $('#g-err').textContent = ''; goalHint(); setBasis($('#s-goal'));
  openSheet($('#s-goal'));
}
const goalDist = () => { const dc = chipsGet('dist', fg); return dc === 'x' ? num($('#g-km').value) : +dc; };
function goalHint() { const d = goalDist(); $('#g-hint').textContent = hintTxt(parseDur($('#g-zeit').value, d), d); }
['#g-km', '#g-zeit'].forEach((q) => $(q).addEventListener('input', goalHint));
$('[data-chips="dist"]', fg).addEventListener('change', goalHint);
fg.addEventListener('submit', (e) => {
  e.preventDefault(); const err = $('#g-err'); err.textContent = '';
  const name = $('#g-name').value.trim(), datum = $('#g-datum').value;
  const alt = editGoal ? store.ziele[editGoal] : null, war = basis.get($('#s-goal')) || {}, jetzt = formVals($('#s-goal'));
  const neu = (...ids) => !alt || ids.some((id) => jetzt[id] !== war[id]);
  const dist = neu('c:dist', 'g-km') ? goalDist() : +alt.distanz_km;
  const zt = parseDur($('#g-zeit').value, dist);
  if (!name) { err.textContent = 'Gib dem Wettkampf einen Namen.'; return; }
  if (!isDate(datum)) { err.textContent = 'Bitte ein Datum wählen.'; return; }
  if (!dist || Number.isNaN(dist) || dist <= 0) { err.textContent = 'Bitte eine Distanz wählen.'; return; }
  if (!zt || Number.isNaN(zt)) { err.textContent = 'Diese Zielzeit passt nicht zur Distanz. Bitte als h:mm:ss, z. B. 1:35:00.'; return; }
  const id = editGoal || 'z' + Date.now().toString(36);
  store.ziele[id] = { ...(alt || {}), distanz_km: dist };
  if (neu('g-zeit') || (alt.zielzeit_s === goalZt && Math.abs(zt - goalZt) > 1)) store.ziele[id].zielzeit_s = zt;
  if (neu('g-name')) store.ziele[id].name = name; if (neu('g-datum')) store.ziele[id].datum = datum;
  if (!save()) { if (alt) store.ziele[id] = alt; else delete store.ziele[id]; return; }
  R_.zielSel = id; closeSheet($('#s-goal')); toast('Wettkampf gespeichert'); render();
});
$('#g-del').addEventListener('click', () => {
  const b = $('#g-del');
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.lastChild.textContent = 'Wirklich löschen?'; return; }
  delete store.ziele[editGoal]; R_.zielSel = null; save(); closeSheet($('#s-goal')); toast('Wettkampf gelöscht'); render();
});
