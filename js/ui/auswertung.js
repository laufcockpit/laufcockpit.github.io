/* Bereich Analyse: Umfang mit Plan und Ist, Tempo bei gleichem Puls, Qualität, Long Runs, Strecken, alle Läufe. */
import { addDays, de, dNum, dShort, dur, durShort, ETAG, MON, monday, MONL, pace, parse, todayIso, TYPC, TYPN, TYPS, wordRuns } from '../datum.js';
import { laeufeNachTag, nameVon, ueblich, wochenBild } from '../planung.js';
import { langGrenze, pulsRichtung, pulsTempo, runTitle, weeks } from '../rechnen.js';
import { statt } from './bogen.js';
import { dataBtn, laufBtn, openData } from './daten.js';
import { $, breit, h, measure, motion, s, tag, topbar, zeichen } from './dom.js';
import { runRow } from './lauf.js';
import { chartPuls } from './puls.js';
import { R_, render } from './rahmen.js';
import { schuhVon } from '../schuhe.js';
import { schuhTeil } from './schuhe.js';
import { openDetail, openWoche } from './tagbogen.js';

export function renderAnalyse(alle) {
  const root = h('div', { class: 'screen' });
  const t = todayIso(), R = alle.filter((x) => x.datum <= t);   // Einträge mit künftigem Datum (nur aus alten Versionen möglich) zählen erst, wenn es so weit ist
  const W = weeks(R, addDays(monday(t), -7 * 4), t), full = R.length ? W.slice(0, 4).filter((w) => w.woche >= monday(R[0].datum)) : [], avg4 = full.reduce((a, w) => a + w.km, 0) / (full.length || 1);
  root.append(topbar('analyse', 'Analyse', R.length ? (full.length ? 'Ø ' + de(avg4, 1) + ' km pro Woche' : null) : 'Noch keine Läufe', laufBtn(), dataBtn()));
  const tabs = [['umfang', 'Umfang'], ['puls', 'Puls'], ['quali', 'Qualität'], ['long', breit() ? 'Long Runs' : 'Long'], ['strecken', 'Strecken'], ['schuhe', 'Schuhe'], ['laeufe', 'Läufe']];
  const seg = h('div', { class: 'seg viele', role: 'group', 'aria-label': 'Ansicht' }, tabs.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(R_.train === k), onclick: () => { R_.train = k; render(); } }, n)));
  root.append(seg);
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:14px' });
  root.append(body);
  $('#v-analyse').replaceChildren(root);
  const da = $('[aria-pressed="true"]', seg); if (da && seg.scrollWidth > seg.clientWidth) seg.scrollLeft = da.offsetLeft - seg.clientWidth / 2 + da.offsetWidth / 2;   // schmales Handy: gewählter Reiter bleibt sichtbar
  if (R_.train === 'schuhe') { schuhTeil(body, R); return; }
  if (!R.length) { body.append(h('div', { class: 'panel empty', text: 'Sobald Läufe eingetragen sind, siehst du hier Umfang, Qualitätseinheiten und Long Runs.' }, h('div', { class: 'btnrow' }, h('button', { class: 'btn sec', type: 'button', onclick: () => openData() }, 'Backup laden')))); return; }
  if (R_.train === 'laeufe') { laeufeListe(body, R); return; }

  if (R_.train === 'puls') { pulsTeil(body, R); return; }
  if (R_.train === 'umfang') {
    const p = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Kilometer pro Woche' }), h('span', { class: 'aside', text: '12 Wochen' })));
    const host = h('div', { class: 'chart' }); p.append(host); body.append(p);
    const ro = h('p', { class: 'readout', 'aria-live': 'polite' }); p.append(ro);
    p.append(h('div', { class: 'legend' }, TYPS.map((ty) => h('span', null, h('i', { class: 'dot t-' + ty }), TYPN[ty])), h('span', null, h('i', { class: 'mu gep' }), 'nach Plan')));
    const L = laeufeNachTag(R), T = ueblich(R), soll = (mo) => wochenBild(mo, L, T, t);
    chartWeeks(host, ro, R, 12, soll);
    const cur = weeks(R, monday(t), t)[0], prev = W[3];
    body.append(h('dl', { class: 'kv k3' },
      h('div', null, h('dt', { text: 'Diese Woche' }), h('dd', null, de(cur.km, 1), h('small', { text: 'km' }))),
      h('div', null, h('dt', { text: 'Vorwoche' }), h('dd', null, de(prev ? prev.km : 0, 1), h('small', { text: 'km' }))),
      h('div', null, h('dt', { text: 'Gesamt' }), h('dd', null, de(R.reduce((a, r) => a + (r.km || 0), 0), 0), h('small', { text: 'km' })))));
    planIst(body, soll, t);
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
          h('span', { class: 'what' }, h('b', null, zeichen(r.typ), h('span', { text: r.kern || '–' })), h('small', { text: [r.ort === 'Band' ? 'Band' : 'draußen', r.hf_max ? 'Puls bis ' + r.hf_max : null, r.rpe ? 'RPE ' + r.rpe : null].filter(Boolean).join(', ') })),
          h('span', { class: 'amt' }, r.kern_pace_s ? pace(r.kern_pace_s) : '–', h('small', { text: '/km' }))));
      })));
    }
    if (!Q.length) body.append(h('div', { class: 'panel empty', text: 'Noch keine Qualitätseinheiten eingetragen.' }));
  }
  if (R_.train === 'long') {
    const L = R.filter((r) => r.typ === 'Long'), g = langGrenze(R, t);
    if (g) body.append(h('p', { class: 'lede' }, 'Längster Lauf der letzten 30 Tage: ', h('b', { text: de(g.km, 1) + ' km' }), ' am ' + dShort(g.r.datum) + '. Der nächste sollte höchstens etwa ', h('b', { text: de(g.bis, 1) + ' km' }), ' lang sein (nicht mehr als 10 % länger, Faustregel aus einer Beobachtungsstudie mit 5.205 Läufern).'));
    const p = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Dauer der Long Runs' }), h('span', { class: 'aside', text: 'Farbe: Energie' })));
    const host = h('div', { class: 'chart' }); p.append(host);
    const ro = h('p', { class: 'readout', 'aria-live': 'polite' }); p.append(ro); body.append(p);
    chartLongs(host, ro, L);
    body.append(h('ul', { class: 'list' }, L.slice().reverse().map((r) => {
      const d = parse(r.datum);
      return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id) },
        h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
        h('span', { class: 'what' }, h('b', null, zeichen(r.typ), h('span', { text: durShort(r.dauer_s) + ', ' + de(r.km, 1) + ' km' }), r.energie ? tag(r.energie, ETAG[r.energie]) : null), h('small', { text: [r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? r.hf + ' bpm' : null, r.hm ? r.hm + ' Hm' : null].filter(Boolean).join(', ') })),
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
        h('span', { class: 'what' }, h('b', null, zeichen(r.typ), h('span', { text: (r.pace_s ? pace(r.pace_s) + ' /km' : '–') + (r.hf ? ' bei ' + r.hf + ' bpm' : '') }), hk && Math.round(best) === hk && SR.length > 1 ? tag('bester', 'ok') : null), h('small', { text: [TYPN[r.typ], r.km ? de(r.km, 2) + ' km' : null, r.notiz].filter(Boolean).join(', ') })),
        h('span', { class: 'amt' }, hk ? String(hk) : '–', h('small', { text: 'Schl./km' }))));
    })));
  }
}

// ---- Tempo bei gleichem Puls ----
function pulsTeil(root, R) {
  let da = false;
  [[false, 'Draußen'], [true, 'Band']].forEach(([band, name]) => {
    const E = pulsTempo(R, band); if (!E) return; da = true;
    const host = h('div', { class: 'chart' }), ro = h('p', { class: 'readout', 'aria-live': 'polite' });
    const zeige = (p) => ro.replaceChildren(h('b', { text: dShort(p.d) + ': ' + pace(p.p) + ' /km bei Puls ' + E.ref }), '. Gelaufen ' + pace(p.r.pace_s) + ' bei Puls ' + p.r.hf + (p.r.hm != null ? ', ' + p.r.hm + ' Hm' : '') + '. ', h('button', { class: 'link', type: 'button', onclick: () => statt(() => openDetail(p.r.id)) }, 'Lauf ansehen'));
    root.append(h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: name }), h('span', { class: 'aside', text: 'locker, ' + E.X.length + ' Läufe' })), h('p', { class: 'hz' }, h('b', { text: pace(E.jetzt) }), ' /km bei Puls ' + E.ref + ', Streuung ±' + Math.round(E.streu) + ' s'), h('p', { class: 'hint', style: 'margin:4px 0 10px', text: pulsRichtung(E) }), host, ro,
      h('div', { class: 'legend' }, h('span', null, h('i', { class: 'dot t-Locker' }), 'Lauf'), h('span', null, h('i', { class: 'dot', style: 'box-shadow:inset 0 0 0 2px var(--locker)' }), 'hügelig'), h('span', null, h('i', { class: 'strich' }), 'geglättet')),
      band ? h('p', { class: 'hint', style: 'margin-top:10px', text: 'Auf dem Band zählen nur die von Hand eingetragenen Bandwerte, der Handgelenkspuls ist dort weniger zuverlässig.' }) : null));
    chartPuls(host, E, { zeige }); zeige(E.X[E.X.length - 1]);
  });
  if (!da) root.append(h('div', { class: 'panel empty', text: 'Dafür braucht es mindestens vier lockere Läufe ab 3 km mit Durchschnittspuls.' }));
  root.append(h('details', { class: 'panel' }, h('summary', { text: 'Wie das gerechnet ist' }), h('p', { text: 'Verglichen werden nur Läufe der Art Locker aus den letzten 180 Tagen, ab 3 km und 20 Minuten. Jeder Lauf wird über seine Herzschläge pro Kilometer auf denselben Puls umgerechnet, hügelige Läufe (über 12 Höhenmeter pro km) zählen halb.' }), h('p', { text: 'Die Linie ist über die Zeit geglättet: Läufe zählen umso weniger, je weiter sie von einem Tag entfernt sind, nach gut einem Monat noch gut die Hälfte. Einzelne Tage reißen sie deshalb nicht mit, dafür zeigt sie einen Fortschritt eher zu spät und zu klein als zu früh. Die große Zahl ist das Ende der Linie, die Streuung der typische Abstand der Läufe von ihr, verglichen wird mit der Linie vor bis zu zehn Wochen.' }), h('p', { text: 'Das zeigt eine Richtung, keine Messung. Hügel, Hitze, Schlaf und Tagesform verschieben einzelne Läufe um 10 bis 20 Sekunden. Erst ein Unterschied, der größer ist als die Streuung, sagt etwas aus.' })));
}
// ---- Plan und Ist ----
function planIst(root, soll, t) {
  const W = []; for (let i = 0; i < 10; i++) { const w = soll(addDays(monday(t), -7 * i)); if (w.plan) W.push(w); }
  if (!W.length) return; const weit = breit();
  root.append(h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Plan und Ist' }), h('span', { class: 'aside', text: W.length === 1 ? 'eine Woche mit Plan' : 'letzte ' + W.length + ' Wochen mit Plan' })), h('div', { class: 'tabw' }, h('table', { class: 'tab' }, h('thead', null, h('tr', null, ['Woche ab', 'km', 'nach Plan', 'Läufe', 'Gym', 'Ausgefallen'].slice(0, weit ? 6 : 5).map((x, i) => h('th', { scope: 'col', class: i && i < 5 ? 'z' : null, text: x })))),
    h('tbody', null, W.map((w) => { const aus = w.tage.flatMap((T) => T.zeilen.filter((z) => z.status === 'entfallen').map((z) => nameVon(z.u) + (z.u.grund && z.u.grund !== 'ohne' ? ' (' + z.u.grund + ')' : ''))), offen = w.tage.reduce((n, T) => n + T.zeilen.filter((z) => z.status === 'offen').length, 0);
      const text = [aus.join(', '), offen ? offen + ' ohne Eintrag' : ''].filter(Boolean).join(', ');
      return [h('tr', null, h('th', { scope: 'row' }, h('button', { class: 'link', type: 'button', onclick: () => statt(() => openWoche(w.mo)) }, dShort(w.mo))), h('td', { class: 'z', text: de(w.km, 1) }), h('td', { class: 'z', text: w.kmSoll ? 'ca. ' + Math.round(w.kmSoll) : '–' }), h('td', { class: 'z', text: w.laufSoll ? w.laufIst + '/' + w.laufSoll + (w.plus ? ' +' + w.plus : '') : '–' }), h('td', { class: 'z', text: w.gymSoll ? w.gymIst + '/' + w.gymSoll : '–' }), weit ? h('td', { text: text || '–' }) : null), !weit && text ? h('tr', { class: 'unter' }, h('td', { colspan: '5', text: (aus.length ? 'Ausgefallen: ' : '') + text })) : null]; }))))));
}
// ---- Alle Läufe: Tabelle am großen Bildschirm, Liste am Handy ----
const SPALTEN = [['datum', 'Datum', (r) => r.datum], ['typ', 'Art', (r) => runTitle(r)], ['was', 'Einheit, Strecke', (r) => r.kern || r.strecke || ''], ['km', 'km', (r) => r.km, 1], ['dauer_s', 'Dauer', (r) => r.dauer_s, 1], ['pace_s', 'Tempo', (r) => r.pace_s, 1], ['hf', 'Ø Puls', (r) => r.hf, 1], ['hm', 'Hm', (r) => r.hm, 1], ['rpe', 'RPE', (r) => r.rpe, 1]];
function laeufeListe(root, R) {
  const S = R_.lauf; S.sort = S.sort || 'datum'; if (S.ab == null) S.ab = true;
  const suche = h('input', { type: 'search', id: 'l-suche', placeholder: 'Läufe suchen', 'aria-label': 'Läufe durchsuchen, auch Notiz, Strecke, Schuh und Format', value: S.q || '', oninput: (e) => { S.q = e.target.value; clearTimeout(laeufeListe.t); laeufeListe.t = setTimeout(male, 120); } });
  const monate = [...new Set(R.map((r) => r.datum.slice(0, 7)))].reverse();
  const sprung = h('select', { id: 'l-monat', 'aria-label': 'Zu einem Monat springen', onchange: (e) => { const wo = '[data-monat="' + e.target.value + '"]'; while (e.target.value && !$(wo, root) && weiter()) { /* bis zum Monat nachladen */ } const z = $(wo, root); if (z) z.scrollIntoView({ block: 'start', behavior: motion() ? 'smooth' : 'auto' }); } }, h('option', { value: '', text: 'Zum Monat …' }), monate.map((m) => h('option', { value: m, text: MONL[+m.slice(5) - 1] + ' ' + m.slice(0, 4) })));
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Art' }, ['Alle', 'Locker', 'Long', 'Qualität', 'Wettkampf'].map((f) => h('button', { type: 'button', 'aria-pressed': String((S.filter || 'Alle') === f), onclick: () => { S.filter = f; render(); } }, f === 'Alle' ? 'Alle' : TYPN[f])));
  let weiter = () => false;   // hängt die nächsten Zeilen an; false, wenn alles da ist
  const ziel = h('div', { class: 'lliste' }), zahl = h('p', { class: 'hint', role: 'status' });
  root.append(h('div', { class: 'lkopf' }, h('div', { class: 'f' }, suche), h('div', { class: 'f' }, sprung), chips), zahl, ziel);
  const male = () => {
    const q = (S.q || '').trim().toLowerCase().split(/\s+/).filter(Boolean), sp = SPALTEN.find((c) => c[0] === S.sort) || SPALTEN[0];
    const F = R.filter((r) => (!S.filter || S.filter === 'Alle' || r.typ === S.filter) && (!q.length || q.every((w) => [runTitle(r), r.kern, r.strecke, r.notiz, r.energie, (schuhVon(r) || {}).name, dShort(r.datum), r.datum, ...(Array.isArray(r.beschwerden) ? r.beschwerden.map((b) => b && b.ort) : [])].join(' ').toLowerCase().includes(w))));
    F.sort((a, b) => { const x = sp[2](a), y = sp[2](b); if (x == null || x === '') return y == null || y === '' ? 0 : 1; if (y == null || y === '') return -1; return (x < y ? -1 : x > y ? 1 : a.datum < b.datum ? -1 : 1) * (S.ab ? -1 : 1); });
    zahl.textContent = F.length ? F.length + (F.length === 1 ? ' Lauf, ' : ' Läufe, ') + de(F.reduce((a, r) => a + (r.km || 0), 0), 0) + ' km' : 'Keine Läufe in dieser Auswahl.';
    sprung.disabled = S.sort !== 'datum'; ziel.replaceChildren(...(F.length ? (breit() ? [tabelle(F)] : liste(F)) : []));
    // Lange Listen in Stücken: sofort die ersten Zeilen, der Rest beim Scrollen
    if (weiter() && 'IntersectionObserver' in window) { const ende = h('div', { style: 'height:1px' }); ziel.append(ende); if (laeufeListe.io) laeufeListe.io.disconnect(); laeufeListe.io = new IntersectionObserver((E) => { if (E.some((x) => x.isIntersecting) && !weiter()) laeufeListe.io.disconnect(); else if (E.some((x) => x.isIntersecting)) { laeufeListe.io.unobserve(ende); laeufeListe.io.observe(ende); } }, { rootMargin: '600px' }); laeufeListe.io.observe(ende); }
    else while (weiter()) { /* ohne Beobachter alles auf einmal */ }
  };
  const sortiere = (k) => { if (S.sort === k) S.ab = !S.ab; else { S.sort = k; S.ab = !['typ', 'was', 'pace_s'].includes(k); } male(); const b = $('[data-sort="' + k + '"]', ziel); if (b) b.focus(); };
  const stuecke = (F, bau, n = 80) => { let i = 0; return () => { F.slice(i, i + n).forEach(bau); i += n; return i < F.length; }; };
  const tabelle = (F) => { let m = null; const tb = h('tbody'), box = h('div', { class: 'panel tabw' }, h('table', { class: 'tab ltab' }, h('thead', null, h('tr', null, SPALTEN.map(([k, n, , z]) => h('th', { scope: 'col', class: z ? 'z' : null, 'aria-sort': S.sort === k ? (S.ab ? 'descending' : 'ascending') : null }, h('button', { type: 'button', 'data-sort': k, onclick: () => sortiere(k) }, n, S.sort === k ? h('span', { class: 'pf', 'aria-hidden': 'true', text: S.ab ? ' ↓' : ' ↑' }) : null))))),
    tb));
    weiter = stuecke(F, (r) => { const mk = r.datum.slice(0, 7), neu = S.sort === 'datum' && mk !== m; m = mk;
      tb.append(h('tr', { 'data-monat': neu ? mk : null, class: neu ? 'neu' : null, onclick: () => statt(() => openDetail(r.id)) }, h('th', { scope: 'row' }, h('button', { type: 'button', class: 'ld' }, dShort(r.datum) + (r.datum.slice(0, 4) !== todayIso().slice(0, 4) ? ' ' + r.datum.slice(0, 4) : ''))), h('td', null, h('span', { class: 'lt' }, zeichen(r.typ), runTitle(r))), h('td', { class: 'lw', text: [r.kern, r.strecke].filter(Boolean).join(', ') || r.notiz || '' }), h('td', { class: 'z', text: r.km != null ? de(r.km, 2) : '–' }), h('td', { class: 'z', text: r.dauer_s ? dur(r.dauer_s) : '–' }), h('td', { class: 'z', text: r.pace_s ? pace(r.pace_s) : '–' }), h('td', { class: 'z', text: r.hf || '–' }), h('td', { class: 'z', text: r.hm != null ? r.hm : '–' }), h('td', { class: 'z', text: r.rpe || '–' }))); }); return box; };
  const liste = (F) => {
    const wahl = h('div', { class: 'f' }, h('select', { id: 'l-sort', 'aria-label': 'Sortieren', onchange: (e) => { const [k, d] = e.target.value.split(':'); S.sort = k; S.ab = d === 'ab'; male(); } }, [['datum:ab', 'Neueste zuerst'], ['datum:auf', 'Älteste zuerst'], ['km:ab', 'Längste zuerst'], ['pace_s:auf', 'Schnellste zuerst'], ['hf:auf', 'Niedrigster Puls zuerst']].map(([v, n]) => h('option', { value: v, selected: v === S.sort + ':' + (S.ab ? 'ab' : 'auf'), text: n }))));
    const host = h('div', { class: 'lliste' });
    if (S.sort !== 'datum') { const ul = h('ul', { class: 'list' }); host.append(ul); weiter = stuecke(F, (r) => ul.append(runRow(r))); return [wahl, host]; }
    let m = null, ul = null;
    weiter = stuecke(F, (r) => { const mk = r.datum.slice(0, 7); if (mk !== m) { m = mk; const M = F.filter((x) => x.datum.slice(0, 7) === mk); host.append(h('p', { class: 'month', 'data-monat': mk, text: MONL[+mk.slice(5) - 1] + ' ' + mk.slice(0, 4) + ': ' + de(M.reduce((a, x) => a + (x.km || 0), 0), 0) + ' km in ' + wordRuns(M.length) })); ul = h('ul', { class: 'list' }); host.append(ul); } ul.append(runRow(r)); });
    return [wahl, host];
  };
  male();
}
function chartWeeks(host, ro, R, n, soll) {
  const t = todayIso(), first = monday(R[0].datum);
  const start = [addDays(monday(t), -7 * (n - 1)), first].sort().pop();
  const W = weeks(R, start, t), cur = W[W.length - 1], S = W.map((x) => soll(x.woche).kmSoll);
  // Dahinter die nächsten Wochen, soweit sie geplant sind
  const plan = [1, 2, 3].map((i) => { const b = soll(addDays(cur.woche, 7 * i)); return { woche: b.mo, km: Math.round(b.kmSoll), ghost: true }; }); while (plan.length && !plan[plan.length - 1].km) plan.pop();
  const pts = W.concat(plan);
  const w = measure(host), hgt = 220, m = { t: 26, r: 4, b: 26, l: 26 };
  const step = (w - m.l - m.r) / pts.length, bw = Math.min(34, step * 0.66);
  const max = Math.max(10, ...pts.map((p) => p.km), ...S) * 1.12;
  const niceMax = Math.ceil(max / 10) * 10;
  const y = (v) => hgt - m.b - (v / niceMax) * (hgt - m.t - m.b);
  const x = (i) => m.l + step * i + (step - bw) / 2;
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'group', 'aria-label': 'Kilometer pro Woche, gestapelt nach Art des Laufs' });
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
    if (S[i]) svg.append(s('line', { x1: x(i) - 2, x2: x(i) + bw + 2, y1: y(S[i]), y2: y(S[i]), stroke: 'var(--ink)', 'stroke-width': 1.5, 'stroke-dasharray': '3 2' }));
  });
  plan.forEach((p, j) => { const i = W.length + j; if (!p.km) return; svg.append(s('rect', { x: x(i) + .75, y: y(p.km), width: bw - 1.5, height: y(0) - y(p.km), rx, fill: 'none', stroke: 'var(--rand)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }), s('text', { x: x(i) + bw / 2, y: y(p.km) - 8, 'text-anchor': 'middle', style: 'font-family:var(--num);font-weight:600;font-size:14px', text: p.km })); });
  const dense = step < 34, maxKm = Math.max(...W.map((p) => p.km));
  W.forEach((wk, i) => { if (wk.km && (!dense || wk === cur || wk.km === maxKm)) svg.append(s('text', { class: 'vl', x: x(i) + bw / 2, y: y(wk.km) - 8, 'text-anchor': 'middle', text: de(wk.km, wk.km >= 10 ? 0 : 1) })); });
  const every = Math.ceil(46 / step);
  pts.forEach((p, i) => { if ((pts.length - 1 - i) % every === 0) svg.append(s('text', { x: x(i) + bw / 2, y: hgt - 6, 'text-anchor': 'middle', text: dNum(p.woche) })); });
  const show = (i) => {
    const wk = W[i]; sel = i;
    ro.replaceChildren(h('b', { text: 'Woche ab ' + dShort(wk.woche) + ': ' + de(wk.km, 1) + ' km' }), wk.n ? ' in ' + wordRuns(wk.n) : '', wk.n ? ' (' + TYPS.filter((ty) => wk.t[ty]).map((ty) => TYPN[ty] + ' ' + de(wk.t[ty], 1)).join(', ') + ')' : '', S[i] ? ', nach Plan etwa ' + Math.round(S[i]) + ' km' : '', i === W.length - 1 ? '. Laufende Woche.' : '.');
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
  const col = { gut: 'var(--ok-fill)', normal: 'var(--neutral)', schwer: 'var(--warn-fill)', kraftlos: 'var(--bad-fill)' };
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'group', 'aria-label': 'Dauer der Long Runs in Minuten, eingefärbt nach Energiegefühl' });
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
