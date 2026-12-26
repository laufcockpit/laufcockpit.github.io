/* Weg zum Rennen: je Woche ein Balken, gelaufen in Bahnrot, geplant blass, am Ende die Zielflagge.
   Wochen ohne Plan und ohne Wochenziel bleiben ein Strich, die App erfindet nichts dazu. */
import { addDays, de, dLong, dNum, dShort, dur, MON, monday, parse, todayIso, wordRuns } from '../datum.js';
import { goals } from '../modell.js';
import { laeufeNachTag, ueblich, wochenBild, wochenSoll } from '../planung.js';
import { firstPred, hauptZiel, predict, WEG_WOCHEN, weeksLeft } from '../rechnen.js';
import { statt } from './bogen.js';
import { h, icon, measure, s } from './dom.js';
import { goalBar } from './heute.js';
import { go, R_ } from './rahmen.js';
import { openWoche } from './tagbogen.js';

const NAME = (km) => (Math.abs(km - 21.1) < 0.4 ? 'Halbmarathon' : Math.abs(km - 42.2) < 0.4 ? 'Marathon' : km <= 100 ? de(km, km % 1 ? 1 : 0) + '-km-Lauf' : 'Wettkampf');
let wahl = null;   // angetippte Woche, sonst gilt die laufende

export function wegWochen(R, g, t = todayIso(), zurueck = 10) {
  const L = laeufeNachTag(R), T = ueblich(R), cur = monday(t), end = monday(g.datum), W = [];
  const start = [addDays(cur, -7 * zurueck), R.length ? monday(R[0].datum) : cur].sort().pop(), rennen = goals().filter((z) => z.id !== g.id);
  for (let mo = start > cur ? cur : start; mo <= end; mo = addDays(mo, 7)) {
    const w = wochenBild(mo, L, T, t), soll = mo >= cur ? wochenSoll(w) : { km: 0 };
    W.push({ mo, km: w.km, n: w.laeufe, soll: Math.round(soll.km * 10) / 10, fest: soll.fest, voll: w.tage.every((T) => T.zeilen.length), offen: w.luecke, art: mo === end ? 'rennen' : mo < cur ? 'war' : mo === cur ? 'jetzt' : 'kommt', test: rennen.find((z) => monday(z.datum) === mo) || null });
  }
  return W;
}
export function weg(R, t, weit) {
  const g = hauptZiel(); if (!g) return null;
  const pr = predict(R, g.distanz_km), wo = weeksLeft(g), tage = Math.round((+parse(g.datum) - +parse(t)) / 864e5), name = NAME(g.distanz_km);
  const host = h('div', { class: 'chart wegbild' }), ro = h('p', { class: 'wegtext' });
  const el = h('section', { class: 'panel weg', 'aria-labelledby': 'h-weg' }, h('div', { class: 'hsh' }, h('h2', { id: 'h-weg' }, h('button', { type: 'button', 'data-fk': 'weg-ziel', onclick: () => { R_.zielSel = g.id; go('ziel'); } }, 'Weg zum ' + name, icon('rechts'))), h('span', { class: 'aside', text: tage === 0 ? 'heute' : tage < 14 ? 'noch ' + tage + (tage === 1 ? ' Tag' : ' Tage') : 'noch ' + wo + ' Wochen' })),
    h('p', { class: 'hz' }, pr ? [h('b', { text: dur(pr.t) }), ' Schätzung heute, Ziel ' + dur(g.zielzeit_s)] : 'Noch keine Schätzung, Ziel ' + dur(g.zielzeit_s)));
  if (wo > WEG_WOCHEN) { const p0 = firstPred(R, g.distanz_km); if (pr && p0 && p0.t > g.zielzeit_s) el.append(goalBar(p0, pr, g)); return { el, zeichne() {} }; }
  el.append(host, ro);
  return { el, zeichne: () => zeichne(host, ro, wegWochen(R, g, t, weit ? 10 : 5), g, weit) };
}
function zeichne(host, ro, W, g, weit) {
  const w = measure(host), n = W.length, H = weit ? 158 : 140, m = { t: 22, b: 26 }, step = w / n, bw = Math.min(46, step * (step < 22 ? 0.7 : 0.78)), eng = step < 24;
  const max = Math.max(20, ...W.map((x) => Math.max(x.km, x.soll))), y = (v) => H - m.b - v / max * (H - m.t - m.b), x = (i) => step * i + (step - bw) / 2, rx = Math.min(6, bw / 3), grund = y(0);
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + H, 'aria-hidden': 'true' }), q = Math.max(3, bw / 4);
  svg.append(s('defs', null, s('pattern', { id: 'zielkaro', width: q * 2, height: q * 2, patternUnits: 'userSpaceOnUse', x: x(n - 1), y: m.t }, s('rect', { width: q, height: q, class: 'wg-hell' }), s('rect', { x: q, y: q, width: q, height: q, class: 'wg-hell' })),
    s('clipPath', { id: 'zielform' }, s('rect', { x: x(n - 1), y: m.t, width: bw, height: grund - m.t, rx }))));
  svg.append(s('line', { x1: 0, x2: w, y1: grund, y2: grund, class: 'gl' }));
  const balken = (i, v, cls) => s('path', { class: cls, d: 'M' + x(i) + ' ' + grund + 'V' + (y(v) + Math.min(rx, grund - y(v))) + 'q0 ' + -Math.min(rx, grund - y(v)) + ' ' + rx + ' ' + -Math.min(rx, grund - y(v)) + 'h' + (bw - 2 * rx) + 'q' + rx + ' 0 ' + rx + ' ' + Math.min(rx, grund - y(v)) + 'V' + grund + 'Z' });
  const texte = W.map((k, i) => {
    const G = s('g', { class: 'wuchs', style: '--i:' + i }), zahl = k.art === 'war' || k.art === 'jetzt' ? k.km : k.soll; let oben = Math.max(k.km, k.soll);
    if (k.art === 'rennen') { oben = max; G.append(s('g', { 'clip-path': 'url(#zielform)' }, s('rect', { x: x(i), y: m.t, width: bw, height: grund - m.t, class: 'wg-ziel' }), s('rect', { x: x(i), y: m.t, width: bw, height: q * 6, fill: 'url(#zielkaro)' }))); }
    else {
      if (k.soll) G.append(balken(i, Math.max(k.soll, k.km), 'wg-plan'));
      if (k.km) G.append(balken(i, k.km, 'wg-ist'));
      if (k.art === 'jetzt') G.append(balken(i, Math.max(oben, max * 0.06), 'wg-jetzt'));
      if (!oben && k.art !== 'jetzt') G.append(s('rect', { x: x(i) + bw / 2 - Math.min(5, bw / 3), y: grund - 5, width: Math.min(10, bw / 1.5), height: 2.5, rx: 1.2, class: 'wg-leer' }));
    }
    svg.append(G);
    if (k.test) { const X = x(i) + bw / 2, Y = grund - y(oben) > 28 ? y(oben) + 7 : y(oben) - (zahl && !eng ? 36 : 16); svg.append(s('path', { class: 'wg-fahne', d: 'M' + (X - 4) + ' ' + (Y + 13) + 'V' + Y + 'h9l-3 3.5l3 3.5h-9' })); }
    const breite = k.art === 'rennen' ? 34 : 0, mitte = Math.min(x(i) + bw / 2, w - breite / 2);
    const tx = s('text', { class: 'vl' + (k.art === 'kommt' ? ' wg-matt' : ''), x: mitte, y: y(oben) - 7, 'text-anchor': 'middle', text: k.art === 'rennen' ? dNum(g.datum) : zahl ? Math.round(zahl) : '' }); svg.append(tx); return tx;
  });
  // Monate: unter der ersten Woche, deren Donnerstag im neuen Monat liegt
  let mon = null, last = -99; W.forEach((k, i) => { const M = parse(addDays(k.mo, 3)).getUTCMonth(); if (M === mon) return; mon = M; if (x(i) - last < 30 || x(i) > w - 22) return; last = x(i); svg.append(s('text', { x: x(i), y: H - 5, text: MON[M] })); });
  const strich = s('rect', { y: grund + 3, width: bw, height: 3, rx: 1.5, fill: 'var(--ink)' }); svg.append(strich);
  const heute = Math.max(0, W.findIndex((k) => k.art === 'jetzt' || k.art === 'rennen')); let sel = -1;
  const satz = (k) => {
    const ab = 'Woche ab ' + dShort(k.mo), test = k.test ? ', ' + k.test.name + ' am ' + dShort(k.test.datum) : '';
    if (k.art === 'rennen') return ['Rennwoche', g.name + ' am ' + dLong(g.datum)];
    if (k.art === 'war') return [ab, (k.km ? de(k.km, 1) + ' km in ' + wordRuns(k.n) : k.n ? wordRuns(k.n).replace(/^einem/, 'ein') .replace('Läufen', 'Läufe') + ' ohne Distanz' : 'nichts gelaufen') + test];
    if (k.art === 'jetzt') return ['Diese Woche', de(k.km, 1) + (k.soll ? ' von etwa ' + Math.round(k.soll) : '') + ' km' + test];
    return [ab, (k.soll ? (k.fest ? 'etwa ' + Math.round(k.soll) + ' km geplant' : 'Richtwert ' + Math.round(k.soll) + ' km') : k.offen ? 'geplant, Umfang offen' : k.voll ? 'kein Lauf geplant' : 'noch ohne Plan') + test];
  };
  const zeige = (i) => {
    if (i === sel) return; sel = i; const k = W[i], [a, b] = satz(k); strich.setAttribute('x', x(i));
    if (eng) texte.forEach((tx, j) => { tx.style.display = j === i || (j === n - 1 && n - 1 - i > 2) || (j === heute && Math.abs(i - heute) > 1) ? '' : 'none'; });
    ro.replaceChildren(h('span', null, h('b', { text: a + ': ' }), b), h('button', { class: 'link', type: 'button', 'data-fk': 'weg-woche', onclick: () => statt(() => openWoche(k.mo)) }, 'Woche ansehen'));
    regler.setAttribute('aria-valuenow', i + 1); regler.setAttribute('aria-valuetext', a + ': ' + b);
  };
  const waehle = (i) => { i = Math.max(0, Math.min(n - 1, i)); wahl = i === heute ? null : W[i].mo; zeige(i); };
  const zeiger = (e) => { const B = regler.getBoundingClientRect(); waehle(Math.floor((e.clientX - B.left) / B.width * n)); };
  let von = 0;   // Tippen wählt, waagerecht Ziehen fährt durch die Wochen, senkrecht Scrollen verstellt nichts
  const regler = h('div', { class: 'wegregler', role: 'slider', tabindex: '0', 'data-fk': 'weg-regler', 'aria-label': 'Wochen bis zum Rennen', 'aria-valuemin': 1, 'aria-valuemax': n, onclick: zeiger, onpointerdown: (e) => { von = e.clientX; }, onpointermove: (e) => { if (e.buttons && Math.abs(e.clientX - von) > 8) { von = -99; zeiger(e); } },
    onkeydown: (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) waehle(sel + d); else if (e.key === 'Home') waehle(0); else if (e.key === 'End') waehle(n - 1); else return; e.preventDefault(); e.stopPropagation(); } }, svg);
  host.replaceChildren(regler);
  const i = wahl ? W.findIndex((k) => k.mo === wahl) : -1; zeige(i < 0 ? heute : i);
}
