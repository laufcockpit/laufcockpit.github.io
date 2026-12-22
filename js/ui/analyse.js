/* Bereich Analyse: Umfang, Qualität, Long Runs, Strecken, alle Läufe. */
import { addDays, de, dNum, dShort, durShort, ETAG, MON, monday, MONL, pace, parse, todayIso, TYPC, TYPN, TYPS, wordRuns } from '../datum.js';
import { weeks } from '../rechnen.js';
import { dataBtn, laufBtn, openData } from './daten.js';
import { $, h, measure, motion, s, tag, topbar } from './dom.js';
import { runRow } from './lauf.js';
import { R_, render } from './rahmen.js';
import { openDetail } from './tag.js';

export function renderAnalyse(R) {
  const root = h('div', { class: 'screen' });
  const t = todayIso();
  const W = weeks(R, addDays(monday(t), -7 * 4), t), full = W.slice(0, 4), avg4 = full.reduce((a, w) => a + w.km, 0) / 4;
  root.append(topbar('analyse', 'Analyse', R.length ? 'Ø ' + de(avg4, 1) + ' km pro Woche, letzte 4 Wochen' : 'Noch keine Läufe', laufBtn(), dataBtn()));
  const tabs = [['umfang', 'Umfang'], ['quali', 'Qualität'], ['long', 'Long Runs'], ['strecken', 'Strecken'], ['laeufe', 'Läufe']];
  root.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Ansicht' }, tabs.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(R_.train === k), onclick: () => { R_.train = k; render(); } }, n))));
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:14px' });
  root.append(body);
  $('#v-analyse').replaceChildren(root);
  if (!R.length) { body.append(h('div', { class: 'panel empty', text: 'Sobald Läufe eingetragen sind, siehst du hier Umfang, Qualitätseinheiten und Long Runs.' }, h('div', { class: 'btnrow' }, h('button', { class: 'btn sec', type: 'button', onclick: () => openData() }, 'Backup laden')))); return; }
  if (R_.train === 'laeufe') { laeufeListe(body, R); return; }

  if (R_.train === 'umfang') {
    const p = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Kilometer pro Woche' }), h('span', { class: 'aside', text: '12 Wochen' })));
    const host = h('div', { class: 'chart' }); p.append(host); body.append(p);
    const ro = h('p', { class: 'readout', 'aria-live': 'polite' }); p.append(ro);
    p.append(h('div', { class: 'legend' }, TYPS.map((ty) => h('span', null, h('i', { class: 'dot t-' + ty }), TYPN[ty])), h('span', null, h('i', { class: 'dot', style: 'background:transparent;border:1.5px dashed var(--bahn)' }), 'Obergrenze +10 %')));
    chartWeeks(host, ro, R, 12);
    const cur = weeks(R, monday(t), t)[0], prev = W[3];
    body.append(h('dl', { class: 'kv k3' },
      h('div', null, h('dt', { text: 'Diese Woche' }), h('dd', null, de(cur.km, 1), h('small', { text: 'km' }))),
      h('div', null, h('dt', { text: 'Vorwoche' }), h('dd', null, de(prev ? prev.km : 0, 1), h('small', { text: 'km' }))),
      h('div', null, h('dt', { text: 'Gesamt' }), h('dd', null, de(R.reduce((a, r) => a + (r.km || 0), 0), 0), h('small', { text: 'km' })))));
  }
  if (R_.train === 'quali') {
    const Q = R.filter((r) => r.typ === 'Qualität');
    const groups = ['Schwelle', 'Progression', 'Tempo', '10-km-Tempo', 'VO2max', 'Fartlek', 'Berg'];
    groups.push(...Array.from(new Set(Q.map((r) => r.intensitaet || '').filter((x) => x && !groups.includes(x)))), '');
    body.append(h('p', { class: 'lede', text: 'Nach Format getrennt, denn vergleichen lassen sich nur gleiche Formate.' }));
    for (const gname of groups) {
      const rows = Q.filter((r) => (r.intensitaet || '') === gname).reverse();
      if (!rows.length) continue;
      body.append(h('h2', { class: 'section-t', text: gname || 'Ohne Format' }));
      body.append(h('ul', { class: 'list' }, rows.map((r) => {
        const d = parse(r.datum);
        return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id) },
          h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
          h('span', { class: 'what' }, h('b', null, h('span', { text: r.kern || '–' })), h('small', { text: [r.ort === 'Band' ? 'Band' : 'draußen', r.hf_max ? 'Puls bis ' + r.hf_max : null, r.rpe ? 'RPE ' + r.rpe : null].filter(Boolean).join(', ') })),
          h('span', { class: 'amt' }, r.kern_pace_s ? pace(r.kern_pace_s) : '–', h('small', { text: '/km' }))));
      })));
    }
    if (!Q.length) body.append(h('div', { class: 'panel empty', text: 'Noch keine Qualitätseinheiten eingetragen.' }));
  }
  if (R_.train === 'long') {
    const L = R.filter((r) => r.typ === 'Long');
    const p = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Dauer der Long Runs' }), h('span', { class: 'aside', text: 'Farbe: Energie' })));
    const host = h('div', { class: 'chart' }); p.append(host);
    const ro = h('p', { class: 'readout', 'aria-live': 'polite' }); p.append(ro); body.append(p);
    chartLongs(host, ro, L);
    body.append(h('ul', { class: 'list' }, L.slice().reverse().map((r) => {
      const d = parse(r.datum);
      return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id) },
        h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
        h('span', { class: 'what' }, h('b', null, h('span', { text: durShort(r.dauer_s) + ', ' + de(r.km, 1) + ' km' }), r.energie ? tag(r.energie, ETAG[r.energie]) : null), h('small', { text: [r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? r.hf + ' bpm' : null, r.hm ? r.hm + ' Hm' : null].filter(Boolean).join(', ') })),
        h('span', { class: 'amt' }, r.hm != null ? String(r.hm) : '–', h('small', { text: 'Hm' }))));
    })));
  }
  if (R_.train === 'strecken') {
    const names = Array.from(new Set(R.map((r) => r.strecke).filter(Boolean))).sort();
    body.append(h('p', { class: 'lede', text: 'Dieselbe Runde an verschiedenen Tagen ist der fairste Vergleich, den hügeliges Gelände zulässt. Weniger Herzschläge pro Kilometer heißt: Die Grundlage wird besser.' }));
    if (!names.length) { body.append(h('div', { class: 'panel empty', text: 'Noch keine Strecke benannt. Gib beim Eintragen eines Laufs eine Strecke an, dann erscheint sie hier.' })); return; }
    if (!R_.strecke || !names.includes(R_.strecke)) R_.strecke = names[0];
    body.append(h('div', { class: 'chips', role: 'group', 'aria-label': 'Strecke' }, names.map((n) => h('button', { type: 'button', 'aria-pressed': String(n === R_.strecke), onclick: () => { R_.strecke = n; render(); } }, n))));
    const SR = R.filter((r) => r.strecke === R_.strecke).reverse();
    const best = Math.min(...SR.filter((r) => r.hf && r.pace_s).map((r) => r.hf * r.pace_s / 60));
    body.append(h('ul', { class: 'list' }, SR.map((r) => {
      const d = parse(r.datum), hk = r.hf && r.pace_s ? Math.round(r.hf * r.pace_s / 60) : null;
      return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id) },
        h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
        h('span', { class: 'what' }, h('b', null, h('span', { text: (r.pace_s ? pace(r.pace_s) + ' /km' : '–') + (r.hf ? ' bei ' + r.hf + ' bpm' : '') }), hk && Math.round(best) === hk && SR.length > 1 ? tag('bester', 'ok') : null), h('small', { text: [TYPN[r.typ], r.km ? de(r.km, 2) + ' km' : null, r.notiz].filter(Boolean).join(', ') })),
        h('span', { class: 'amt' }, hk ? String(hk) : '–', h('small', { text: 'Schl./km' }))));
    })));
  }
}

function laeufeListe(root, R) {
  root.append(h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter' }, ['Alle', 'Locker', 'Long', 'Qualität', 'Wettkampf'].map((f) => h('button', { type: 'button', 'aria-pressed': String(R_.lauf.filter === f), onclick: () => { R_.lauf.filter = f; render(); } }, f === 'Alle' ? 'Alle' : TYPN[f]))));
  const F = R.filter((r) => R_.lauf.filter === 'Alle' || r.typ === R_.lauf.filter).reverse(); let m = null, ul = null;
  if (!F.length) root.append(h('div', { class: 'panel empty' }, h('p', { text: 'Keine Läufe in dieser Auswahl.' })));
  F.forEach((r) => {
    const mk = r.datum.slice(0, 7);
    if (mk !== m) { m = mk; const M = F.filter((x) => x.datum.slice(0, 7) === mk); root.append(h('p', { class: 'month', text: MONL[+mk.slice(5) - 1] + ' ' + mk.slice(0, 4) + ': ' + de(M.reduce((a, x) => a + (x.km || 0), 0), 0) + ' km in ' + wordRuns(M.length) })); ul = h('ul', { class: 'list' }); root.append(ul); }
    ul.append(runRow(r));
  });
}
function chartWeeks(host, ro, R, n) {
  const t = todayIso(), first = monday(R[0].datum);
  const start = [addDays(monday(t), -7 * (n - 1)), first].sort().pop();
  const W = weeks(R, start, t), cur = W[W.length - 1], lastFull = W.length > 1 ? W[W.length - 2] : null;
  const ghost = { woche: addDays(cur.woche, 7), km: Math.round(Math.max(cur.km, lastFull ? lastFull.km : 0) * 1.1 * 10) / 10, ghost: true };
  const pts = W.concat([ghost]);
  const w = measure(host), hgt = 220, m = { t: 26, r: 4, b: 26, l: 26 };
  const step = (w - m.l - m.r) / pts.length, bw = Math.min(34, step * 0.66);
  const max = Math.max(10, ...pts.map((p) => p.km)) * 1.12;
  const niceMax = Math.ceil(max / 10) * 10;
  const y = (v) => hgt - m.b - (v / niceMax) * (hgt - m.t - m.b);
  const x = (i) => m.l + step * i + (step - bw) / 2;
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': 'Kilometer pro Woche, gestapelt nach Art des Laufs' });
  for (let v = 0; v <= niceMax; v += niceMax > 40 ? 20 : 10) { svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', text: v })); }
  const rx = Math.min(7, bw / 3.2);
  const defs = s('defs'); svg.append(defs);
  let sel = W.length - 1;
  const groups = [];
  W.forEach((wk, i) => {
    const g = s('g', { class: motion() ? 'grow' : null, style: '--i:' + i + (wk === cur ? ';opacity:.55' : '') });
    if (wk.km) {
      const cid = 'cw' + i + Math.random().toString(36).slice(2, 6);
      defs.append(s('clipPath', { id: cid }, s('rect', { x: x(i), y: y(wk.km), width: bw, height: y(0) - y(wk.km) + rx, rx })));
      const inner = s('g', { 'clip-path': 'url(#' + cid + ')' });
      let acc = 0;
      TYPS.forEach((ty) => { const v = wk.t[ty] || 0; if (!v) return; inner.append(s('rect', { x: x(i), y: y(acc + v), width: bw, height: Math.max(0, y(acc) - y(acc + v)), fill: TYPC[ty] })); acc += v; });
      g.append(inner);
    }
    svg.append(g); groups.push(g);
  });
  const gi = pts.length - 1;
  svg.append(s('rect', { x: x(gi) + .75, y: y(ghost.km), width: bw - 1.5, height: y(0) - y(ghost.km), rx, fill: 'var(--bahn-soft)', stroke: 'var(--bahn)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }));
  svg.append(s('text', { class: 'vl', x: x(gi) + bw / 2, y: y(ghost.km) - 8, 'text-anchor': 'middle', style: 'fill:var(--bahn)', text: '≤' + de(ghost.km, 0) }));
  const dense = step < 34, maxKm = Math.max(...W.map((p) => p.km));
  W.forEach((wk, i) => { if (wk.km && (!dense || wk === cur || wk.km === maxKm)) svg.append(s('text', { class: 'vl', x: x(i) + bw / 2, y: y(wk.km) - 8, 'text-anchor': 'middle', text: de(wk.km, wk.km >= 10 ? 0 : 1) })); });
  const every = Math.ceil(46 / step);
  pts.forEach((p, i) => { if ((pts.length - 1 - i) % every === 0) svg.append(s('text', { x: x(i) + bw / 2, y: hgt - 6, 'text-anchor': 'middle', style: p.ghost ? 'fill:var(--bahn);font-weight:600' : null, text: p.ghost ? 'nächste' : dNum(p.woche) })); });
  const show = (i) => {
    const wk = W[i]; sel = i;
    ro.replaceChildren(h('b', { text: 'Woche ab ' + dShort(wk.woche) + ': ' + de(wk.km, 1) + ' km' }), wk.n ? ' in ' + wordRuns(wk.n) : '', wk.n ? ' (' + TYPS.filter((ty) => wk.t[ty]).map((ty) => TYPN[ty] + ' ' + de(wk.t[ty], 1)).join(', ') + ')' : '', i === W.length - 1 ? '. Laufende Woche.' : '.');
    selBar.setAttribute('x', x(i)); selBar.setAttribute('width', bw);
  };
  const selBar = s('rect', { x: x(sel), y: hgt - m.b + 3, width: bw, height: 3, rx: 1.5, fill: 'var(--ink)' }); svg.append(selBar);
  W.forEach((wk, i) => svg.append(s('rect', { class: 'hit', x: m.l + step * i, y: m.t, width: step, height: hgt - m.t - m.b + 4, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': 'Woche ab ' + dShort(wk.woche) + ', ' + de(wk.km, 1) + ' Kilometer', onclick: () => show(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i); } } })));
  host.replaceChildren(svg);
  show(sel);
}

function chartLongs(host, ro, L) {
  if (!L.length) { host.replaceChildren(h('p', { class: 'empty', text: 'Noch keine Long Runs eingetragen.' })); ro.hidden = true; return; }
  ro.hidden = false;
  const D = L.slice(-14);
  const w = measure(host), hgt = 200, m = { t: 24, r: 4, b: 26, l: 30 };
  const step = (w - m.l - m.r) / D.length, bw = Math.min(30, step * 0.62);
  const maxMin = Math.max(90, ...D.map((r) => (r.dauer_s || 0) / 60));
  const top = Math.ceil(maxMin / 15) * 15;
  const y = (v) => hgt - m.b - (v / top) * (hgt - m.t - m.b);
  const x = (i) => m.l + step * i + (step - bw) / 2;
  const col = { gut: 'var(--ok-fill)', normal: 'var(--dusk-fill)', schwer: 'var(--apricot)', kraftlos: 'var(--bad)' };
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': 'Dauer der Long Runs in Minuten, eingefärbt nach Energiegefühl' });
  for (let v = 0; v <= top; v += 30) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', text: v }));
  D.forEach((r, i) => {
    const mi = (r.dauer_s || 0) / 60;
    svg.append(s('rect', { class: motion() ? 'grow' : null, style: '--i:' + i, x: x(i), y: y(mi), width: bw, height: Math.max(0, y(0) - y(mi)), rx: Math.min(6, bw / 3), fill: col[r.energie] || 'var(--line-2)' }));
    if (step > 30 || i === D.length - 1) svg.append(s('text', { class: 'vl', x: x(i) + bw / 2, y: y(mi) - 7, 'text-anchor': 'middle', text: Math.round(mi) }));
    if (i % Math.ceil(52 / step) === (D.length - 1) % Math.ceil(52 / step)) svg.append(s('text', { x: x(i) + bw / 2, y: hgt - 6, 'text-anchor': 'middle', text: dShort(r.datum) }));
  });
  const show = (i) => { const r = D[i]; ro.replaceChildren(h('b', { text: dShort(r.datum) + ': ' + durShort(r.dauer_s) }), ', ' + de(r.km, 2) + ' km', r.hm ? ', ' + r.hm + ' Hm' : '', r.energie ? ', Energie ' + r.energie : '', r.notiz ? '. ' + r.notiz : ''); };
  D.forEach((r, i) => svg.append(s('rect', { class: 'hit', x: m.l + step * i, y: m.t, width: step, height: hgt - m.t - m.b, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': dShort(r.datum) + ', ' + durShort(r.dauer_s), onclick: () => show(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i); } } })));
  host.replaceChildren(svg);
  const lg = h('div', { class: 'legend' }, Object.entries(col).map(([k, c]) => h('span', null, h('i', { class: 'dot', style: 'background:' + c }), k)));
  host.append(lg);
  show(D.length - 1);
}
