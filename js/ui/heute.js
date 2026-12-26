/* Bereich Heute: Wochenbahn, heutige Einheit, daneben Richtung und Ziel. */
import { addDays, de, dLong, dShort, dur, FERSE, isoWeek, monday, pace, parse, TAGN, todayIso } from '../datum.js';
import { istErledigt, kurzVon } from '../modell.js';
import { beschreibe, laeufeNachTag, nameVon, tagBild, ueblich, verweise, wochenBild, zeilenName, zeilenTyp, zeilenZahl } from '../planung.js';
import { beschwerden, ernTag, firstPred, langGrenze, nextGoal, predict, pulsRichtung, pulsTempo, streak, verdict, weeksLeft } from '../rechnen.js';
import { store, Z } from '../store.js';
import { statt } from './bogen.js';
import { backupSpeichern, dataBtn, laufBtn, openData } from './daten.js';
import { $, breit, h, icon, motion, tag, topbar, zeichen } from './dom.js';
import { tagKarten, wochenZahlen } from './kalender.js';
import { chartPuls } from './puls.js';
import { himmel, himmelMass } from './himmel.js';
import { go, R_, render } from './rahmen.js';
import { abhaken, ablauf, aktionen, fakt, fakten, frisch, laufFakten, koerperTags, konfliktBox, openTag, openWoche, rumpfZuletzt, verweis, zuletzt } from './tagbogen.js';

// Einmaliger Hinweis beim Sprung von Version 15 oder älter, bevor sich am Plan etwas ändert
const HINWEIS_KEY = 'laufcockpit.hinweis';
export function hinweisErledigt() { try { localStorage.setItem(HINWEIS_KEY, '16'); } catch (e) {} }
function hinweis16() {
  try { if (localStorage.getItem(HINWEIS_KEY) === '16') return null; } catch (e) { return null; }
  if (!Object.keys(store.laeufe).length && !Object.keys(store.plan).length) return null;
  return h('section', { class: 'panel', id: 'hinweis16', 'aria-label': 'Hinweis zur neuen Version' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Speichere jetzt ein Backup' })),
    h('p', { class: 'hint', style: 'margin-bottom:12px', text: 'Die App speichert deinen Plan ab jetzt je Einheit statt je Woche. Deine Daten bleiben, wie sie sind, das Backup ist nur zur Sicherheit.' + (Z.cfg ? ' Öffne die App danach einmal auf deinem anderen Gerät, damit beide dieselbe Version haben.' : '') }),
    h('div', { class: 'btnrow' }, h('button', { class: 'btn', type: 'button', onclick: () => { backupSpeichern(); hinweisErledigt(); render(); } }, 'Backup speichern'), h('button', { class: 'btn sec', type: 'button', onclick: () => { hinweisErledigt(); render(); } }, 'Ausblenden')));
}

export function renderHeute(R) {
  const t = todayIso(), L = laeufeNachTag(R), W = wochenBild(monday(t), L, ueblich(R), t);
  const root = h('div', { class: 'screen' }, topbar('heute', 'Heute', (breit() ? dLong(t) : TAGN[(parse(t).getUTCDay() + 6) % 7] + ', ' + dLong(t).split(', ')[1]) + ', KW ' + isoWeek(t), laufBtn(), dataBtn()));
  if (!R.length && !W.plan && !Object.keys(store.plan).length) root.append(h('section', { class: 'panel empty' }, h('p', { text: 'Noch keine Läufe und kein Plan auf diesem Gerät.' }), h('div', { class: 'btnrow' }, h('button', { class: 'btn laufneu', type: 'button' }, 'Ersten Lauf eintragen'), h('button', { class: 'btn sec', type: 'button', onclick: () => openData() }, 'Backup laden'))));
  root.append(bahn(W, t));
  const rechts = seite(R, t);
  root.append(h('div', { class: 'hg' }, dran(W, L, t), rechts.el));
  const hw = hinweis16(); if (hw) root.append(hw);   // unter der Woche, damit sie oben bleibt
  $('#v-heute').replaceChildren(...[himmel(), root].filter(Boolean)); himmelMass(); rechts.zeichne();
}

// ---- Wochenbahn: jeder Tag führt zu seinen Details ----
// Am Handy lassen sich die Tageskarten wischen: heute steht vorn, der gestrige Tag schaut links heraus. Darüber die Woche im Überblick.
let blick = { mo: null, x: 0 };
function bahn(W, t) {
  const { laeufe, gym } = wochenZahlen(W), weit = innerWidth >= 1000, anteil = W.kmSoll ? Math.min(1, W.km / W.kmSoll) : null;
  const summe = h('button', { type: 'button', class: 'bs', 'data-fk': 'bahn-woche', 'aria-label': 'Diese Woche: ' + de(W.km, 1) + ' Kilometer' + (W.kmSoll ? ' von etwa ' + Math.round(W.kmSoll) : '') + (laeufe ? ', ' + laeufe : '') + (gym ? ', ' + gym : ''), onclick: () => statt(() => openWoche(W.mo)) },
    h('span', { class: 'bkm' }, de(W.km, 1), h('small', { text: ' km' })), W.kmSoll ? h('span', { class: 'bz', text: 'von ca. ' + Math.round(W.kmSoll) + ' km' }) : null, h('span', { class: 'bzz' }, laeufe ? h('span', { class: 'bz', text: laeufe }) : null, gym ? h('span', { class: 'bz', text: gym }) : null),
    anteil != null ? h('span', { class: 'kbar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.round(anteil * 100) + '%' })) : null);
  // Überblick: ganze Woche in einer Zeile, Antippen wischt zum Tag
  const klein = weit ? null : h('div', { class: 'bw', 'aria-hidden': 'true', onclick: (e) => { const x = e.target.closest('[data-w]'), k = x && tage.children[+x.dataset.w]; if (k) tage.scrollTo({ left: k.offsetLeft - tage.offsetLeft - 26, behavior: motion() ? 'smooth' : 'auto' }); } },
    W.tage.map((T, i) => h('span', { 'data-w': i, class: T.D === t ? 'heute' : null }, h('b', { text: TAGN[i] }), h('span', { class: 'mz' }, T.zeilen.filter((z) => z.status !== 'frei' && z.status !== 'entfallen').slice(0, 3).map((z) => h('i', { class: 'fm f-' + zeilenTyp(z) + (z.status === 'erledigt' || z.r ? '' : ' hohl') }))))));
  const tage = h('div', { class: 'bt' }, W.tage.map((T, i) => {
    const D = T.D;
    return h('button', { type: 'button', class: 'bl' + (D === t ? ' heute' : ''), 'data-tag': D, 'data-fk': 'bahn-' + D, 'aria-current': D === t ? 'date' : null, 'aria-label': dLong(D) + (D === t ? ', heute' : '') + ': ' + beschreibe(T), onclick: (e) => { const x = e.target.closest('.ez,.ka'), o = x ? { id: x.dataset.id, lauf: x.dataset.lauf } : {}; statt(() => openTag(D, o)); } },
      h('span', { class: 'bd', 'aria-hidden': 'true' }, h('b', { text: D === t ? (weit ? TAGN[i] + ', heute' : 'Heute') : TAGN[i] }), h('span', { text: +D.slice(8) + '.' })),
      h('span', { class: 'kz', 'aria-hidden': 'true' }, tagKarten(T, W)));
  }));
  const el = h('section', { class: 'bahn jetzt', 'aria-label': 'Diese Woche' }, tage, summe, klein);
  if (!weit) requestAnimationFrame(() => {
    const vorn = tage.querySelector('.heute'); tage.scrollLeft = blick.mo === W.mo + t ? blick.x : vorn ? vorn.offsetLeft - tage.offsetLeft - 26 : 0;
    tage.addEventListener('scroll', () => { blick = { mo: W.mo + t, x: tage.scrollLeft }; }, { passive: true });
  });
  return el;
}

// ---- Was heute dran ist ----
function gymZeile(u, t) {
  const on = istErledigt(u), e = kurzVon(u);
  const box = h('button', { class: 'gchk' + (on ? ' on' : '') + (frisch.id === u.id ? ' frisch' : ''), type: 'button', role: 'checkbox', 'aria-checked': String(on), 'data-fk': 'gym-' + u.id, onclick: () => abhaken(u) },
    h('span', { class: 'gbox' }, icon('haken')), h('span', { class: 'gl', text: e.label + (e.dur ? ' ' + e.dur : '') }), h('span', { class: 'gs', text: on ? 'erledigt' : 'abhaken' }));
  const V = on ? [] : verweise(u.details), z = on ? null : rumpfZuletzt(u, t);   // erledigt: die Zeile wird wieder kurz
  return V.length || z ? h('div', { class: 'gz' }, box, V.map(verweis), z) : box;
}
function dran(W, L, t) {
  const T = W.tage.find((x) => x.D === t), Z = T.zeilen.filter((z) => z.status !== 'frei');
  const lauf = (z) => !!z.r || z.u.art === 'lauf', haupt = Z.find((z) => z.status === 'geplant' && lauf(z)) || Z.find((z) => z.status === 'geplant') || Z.find(lauf) || Z[0] || null;
  const box = h('section', { class: 'panel dran', 'aria-labelledby': 'h-dran' }), kf = konfliktBox(t); if (kf) box.append(kf);
  if (!haupt) {
    const frei = T.zeilen[0]; let naechste = null;
    for (let i = 1; i < 8 && !naechste; i++) { const B = tagBild(addDays(t, i), L, t), z = B.zeilen.find((x) => x.status === 'geplant'); if (z) naechste = [B.D, z]; }
    box.append(h('p', { class: 'dk', text: 'Heute dran' }), h('h2', { id: 'h-dran', class: 'dt', text: frei ? 'Frei' : 'Nichts geplant' }));
    if (frei && frei.u.details) box.append(ablauf(frei.u.details));
    if (naechste) box.append(h('p', { class: 'dn', text: 'Als Nächstes ' + (naechste[0] === addDays(t, 1) ? 'morgen' : 'am ' + dLong(naechste[0]).split(',')[0]) + ': ' + zeilenName(naechste[1]) + (zeilenZahl(naechste[1]) ? ' ' + zeilenZahl(naechste[1]) : '') }));
    if (!frei) box.append(h('div', { class: 'akt' }, h('button', { class: 'btn sec', type: 'button', onclick: () => go('kalender') }, icon('kalender'), 'Zum Kalender')));
  } else {
    const u = haupt.u, r = haupt.r, s = (u && u.soll) || {}, ern = ernTag(t), fertig = haupt.status !== 'geplant';
    box.append(h('p', { class: 'dk', text: { geplant: 'Heute dran', entfallen: 'Heute entfallen', notiz: 'Heute' }[haupt.status] || 'Heute erledigt' }), h('div', { class: 'dh' }, zeichen(zeilenTyp(haupt)), h('h2', { id: 'h-dran', class: 'dt', text: u && !r ? u.titel || nameVon(u) : zeilenName(haupt) + (r && r.km ? ', ' + de(r.km, 2) + ' km' : '') })), aktionen(haupt, t));
    if (r) box.append(...[laufFakten(r), koerperTags(r), r.notiz ? h('p', { class: 'notiz', text: r.notiz }) : null].filter(Boolean));
    const f = fakten([!fertig && fakt('Tempo', s.pace_s ? pace(s.pace_s) + ' /km' : ''), !fertig && fakt('Kernteil', s.kern || ''), !fertig && fakt('Distanz', s.km ? de(s.km, 1) + ' km' : ''), fakt('Bedarf heute', ern ? 'ca. ' + de(ern.aktiv ? ern.ziel : ern.bedarf, 0) + ' kcal' + (ern.aktiv ? ' (Diät)' : '') : ''), fakt('Eiweiß, KH, Fett', ern ? ern.prot + ', ' + ern.carb + ', ' + ern.fat + ' g' : '')]); if (f) { f.classList.add('zwei'); box.append(f); }
    if (!fertig) { const rz = rumpfZuletzt(u, t); if (rz) box.append(rz); }
    if (!fertig && u.details) box.append(h('div', { class: 'dabl' }, ablauf(u.details)));
    if (!fertig && u.art === 'lauf') { const z = zuletzt(u, t, 'h3'); if (z) box.append(z); }
    const rest = Z.filter((z) => z !== haupt);
    if (rest.length) box.append(h('div', { class: 'drest' }, h('h3', { text: 'Außerdem heute' }), rest.map((z) => (z.u && ['gym', 'sonst'].includes(z.u.art) && z.status !== 'entfallen' ? gymZeile(z.u, t) : zeilenKnopf(z, t)))));
  }
  const offen = W.tage.filter((x) => x.D < t).flatMap((x) => x.zeilen.filter((z) => z.status === 'offen').map((z) => [x.D, z]));
  if (offen.length) box.append(h('div', { class: 'drest' }, h('h3', { text: 'Noch offen diese Woche' }), offen.map(([D, z]) => zeilenKnopf(z, D, true))));
  const M = tagBild(addDays(t, 1), L, t), mz = M.zeilen.filter((z) => z.status !== 'frei');
  box.append(h('button', { type: 'button', class: 'morgen', onclick: () => statt(() => openTag(M.D)) }, h('span', { class: 'mk', text: 'Morgen' }), mz.length ? zeichen(zeilenTyp(mz[0])) : null, h('b', { text: mz.length ? mz.map((z) => zeilenName(z) + (zeilenZahl(z) ? ' ' + zeilenZahl(z) : '')).join(', ') : M.zeilen.length ? 'Frei' : 'Nichts geplant' }), icon('rechts')));
  return box;
}
const zeilenKnopf = (z, D, mitTag) => h('button', { type: 'button', class: 'zk', onclick: () => statt(() => openTag(D, { id: z.u && z.u.id, lauf: z.r && z.r.id })) }, mitTag ? h('span', { class: 'mk', text: TAGN[(parse(D).getUTCDay() + 6) % 7] }) : null, zeichen(zeilenTyp(z)), h('b', { text: zeilenName(z) }), h('span', { class: 'zz', text: z.status === 'offen' ? (z.u.art === 'gym' ? 'nicht abgehakt' : 'nicht eingetragen') : z.status === 'entfallen' ? 'entfiel' : zeilenZahl(z) + (z.r && z.r.km ? ' km' : '') }), icon('rechts'));

// ---- Rechte Seite ----
function teil(titel, aside, ziel, ...inhalt) { return h('div', { class: 'hs' }, h('div', { class: 'hsh' }, h('h2', null, h('button', { type: 'button', onclick: ziel }, titel, icon('rechts'))), aside ? h('span', { class: 'aside', text: aside }) : null), inhalt); }
const analyse = (tab) => () => { R_.train = tab; go('analyse'); };
function seite(R, t) {
  const el = h('section', { class: 'panel seite', 'aria-label': 'Richtung und Ziel' }), E = pulsTempo(R), host = h('div', { class: 'chart' });
  el.append(E ? teil('Tempo bei gleichem Puls', 'locker, draußen', analyse('puls'), h('p', { class: 'hz' }, h('b', { text: pace(E.jetzt) }), ' /km bei Puls ' + E.ref + ', Streuung ±' + Math.round(E.streu) + ' s'), host, h('p', { class: 'hint', text: pulsRichtung(E) }))
    : teil('Tempo bei gleichem Puls', null, analyse('puls'), h('p', { class: 'hint', text: 'Ab vier lockeren Läufen draußen mit Puls zeigt die App hier, ob du bei gleicher Belastung schneller wirst.' })));
  const g = nextGoal(), pr = predict(R, g ? g.distanz_km : 21.0975);
  if (g) {
    const v = verdict(pr, g, weeksLeft(g)), tage = Math.round((+parse(g.datum) - +parse(t)) / 864e5), wo = weeksLeft(g), p0 = firstPred(R, g.distanz_km);
    el.append(teil(g.name, tage === 0 ? 'heute' : tage < 14 ? 'noch ' + tage + (tage === 1 ? ' Tag' : ' Tage') : 'noch ' + wo + ' Wochen', () => go('ziel'), h('p', { class: 'hz' }, h('b', { text: pr ? dur(pr.t) : '–' }), ' Schätzung heute, Ziel ' + dur(g.zielzeit_s), pr ? tag(v.txt, v.cls) : null), pr && p0 && p0.t > g.zielzeit_s ? goalBar(p0, pr, g) : null));
  } else el.append(teil('Ziel', null, () => go('ziel'), h('p', { class: 'hint', text: 'Noch kein Wettkampf eingetragen.' })));
  const lg = langGrenze(R, t);
  if (lg) el.append(teil('Längster Lauf', 'letzte 30 Tage', analyse('long'), h('p', { class: 'hz' }, h('b', { text: de(lg.km, 1) }), ' km, der nächste höchstens etwa ' + de(lg.bis, 1) + '\u00a0km')));
  el.append(koerperTeil(R));
  return { el, zeichne() { if (E) chartPuls(host, E, { klein: true }); } };
}
function koerperTeil(R) {
  const F = R.slice(-14), st = streak(R), M = new Map();
  F.forEach((r) => beschwerden(r).forEach((b) => { const k = b.ort.toLowerCase(), x = M.get(k) || { ort: b.ort, n: 0, max: 0 }; x.n++; x.max = Math.max(x.max, b.wert); x.d = r.datum; M.set(k, x); }));
  const z = (ort, text, cls) => h('div', { class: 'ko' }, h('b', { text: ort }), h('span', { class: cls || null, text }));
  const aus = [...M.values()].map((x) => z(x.ort, x.n + '× ' + FERSE[x.max] + ', zuletzt ' + dShort(x.d), x.max > 1 ? 'k-bad' : 'k-warn'));
  if (!M.has('ferse')) aus.unshift(z('Ferse', st.total ? 'ruhig' : 'noch keine Einträge'));
  return teil('Körper', F.length ? (F.length === 1 ? 'letzter Lauf' : 'letzte ' + F.length + ' Läufe') : null, () => go('koerper'), aus);
}
export function goalBar(p0, pred, g) {
  const pct = Math.max(0, Math.min(1, (p0.t - pred.t) / (p0.t - g.zielzeit_s)));
  return h('div', { class: 'goalbar', role: 'img', 'aria-label': 'Von ' + dur(p0.t) + ' am ' + dShort(p0.d) + ' Richtung Ziel ' + dur(g.zielzeit_s) + ': ' + Math.round(pct * 100) + ' Prozent des Wegs' },
    h('span', { class: 'rail' }), h('span', { class: 'fill', style: 'width:' + (pct * 100) + '%' }), h('span', { class: 'finish' }), h('span', { class: 'me', style: 'left:' + (pct * 100) + '%' }), h('span', { class: 'l', style: 'left:0', text: dShort(p0.d) + ': ' + dur(p0.t) }), h('span', { class: 'l r', text: 'Ziel ' + dur(g.zielzeit_s) }));
}
