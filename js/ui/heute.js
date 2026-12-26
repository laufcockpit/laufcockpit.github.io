/* Bereich Heute: Wochenbahn, Weg zum Rennen, heutige Einheit. Ist heute alles erledigt, steht die nächste Einheit groß. */
import { addDays, de, dLong, dShort, dur, FERSE, isoWeek, monday, pace, parse, TAGN, todayIso } from '../datum.js';
import { istErledigt, kurzVon } from '../modell.js';
import { beschreibe, formatVon, kmSoll, laeufeNachTag, minVon, nameVon, tagBild, ueblich, verweise, werte, wochenBild, wochenSoll, zeilenName, zeilenTyp, zeilenZahl, zuletztGleich } from '../planung.js';
import { beschwerden, ernTag, hauptZiel, langGrenze, pulsRichtung, pulsTempo, streak } from '../rechnen.js';
import { store, Z } from '../store.js';
import { statt } from './bogen.js';
import { backupSpeichern, dataBtn, laufBtn, openData } from './daten.js';
import { $, breit, h, icon, motion, topbar, zeichen } from './dom.js';
import { tagKarten, wochenZahlen } from './kalender.js';
import { chartPuls } from './puls.js';
import { himmel, himmelMass } from './himmel.js';
import { go, R_, render } from './rahmen.js';
import { abhaken, ablauf, aktionen, fakt, fakten, frisch, konfliktBox, openDetail, openTag, openWoche, rumpfZuletzt, verweis, zuletzt } from './tagbogen.js';
import { weg } from './weg.js';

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
  // Ab 1000 px steht der Weg über die ganze Breite unter der Woche, am Handy kommt erst die Einheit
  const weit = innerWidth >= 1000, rechts = seite(R, t, weit), pfad = weg(R, t, weit), links = dran(W, L, R, t, weit);
  root.append(...(weit ? [pfad && pfad.el, h('div', { class: 'hg' }, links, rechts.el)] : [links, pfad && pfad.el, rechts.el]).filter(Boolean));
  const hw = hinweis16(); if (hw) root.append(hw);   // unter der Woche, damit sie oben bleibt
  $('#v-heute').replaceChildren(...[himmel(), root].filter(Boolean)); himmelMass(); if (pfad) pfad.zeichne(); rechts.zeichne();
}

// ---- Wochenbahn: jeder Tag führt zu seinen Details ----
// Am Handy lassen sich die Tageskarten wischen: heute steht vorn, der gestrige Tag schaut links heraus. Darüber die Woche im Überblick.
let blick = { mo: null, x: 0 };
function bahn(W, t) {
  const { laeufe, gym } = wochenZahlen(W), weit = innerWidth >= 1000, soll = wochenSoll(W).km, anteil = soll ? Math.min(1, W.km / soll) : null;
  const summe = h('button', { type: 'button', class: 'bs', 'data-fk': 'bahn-woche', 'aria-label': 'Diese Woche: ' + de(W.km, 1) + ' Kilometer' + (soll ? ' von etwa ' + Math.round(soll) : '') + (laeufe ? ', ' + laeufe : '') + (gym ? ', ' + gym : ''), onclick: () => statt(() => openWoche(W.mo)) },
    h('span', { class: 'bkm' }, de(W.km, 1), h('small', { text: ' km' })), soll ? h('span', { class: 'bz', text: 'von ca. ' + Math.round(soll) + ' km' }) : null, h('span', { class: 'bzz' }, laeufe ? h('span', { class: 'bz', text: laeufe }) : null, gym ? h('span', { class: 'bz', text: gym }) : null),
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
const WT = (D) => dLong(D).split(',')[0];
const bedarf = (e) => 'ca. ' + de(e.aktiv ? e.ziel : e.bedarf, 0) + ' kcal' + (e.aktiv ? ' (Diät)' : '');
function dran(W, L, R, t, weit) {
  const Z = W.tage.find((x) => x.D === t).zeilen, haupt = Z.find((z) => z.status === 'geplant' && z.u.art === 'lauf') || Z.find((z) => z.status === 'geplant');
  const offen = W.tage.filter((x) => x.D < t).flatMap((x) => x.zeilen.filter((z) => z.status === 'offen').map((z) => [x.D, z]));
  const rest = offen.length ? h('div', { class: 'drest' }, h('h3', { text: 'Noch offen diese Woche' }), offen.map(([D, z]) => zeilenKnopf(z, D, true))) : null;
  if (!haupt) return h('div', { class: 'links' }, heuteFertig(Z, t), naechste(L, R, t, rest));
  // Kurze Karte (Gym, Lauf ohne Ablauf): Am großen Bildschirm steht die nächste Einheit gleich darunter, statt eine Lücke zu lassen
  const dazu = weit && (haupt.u.art !== 'lauf' || !haupt.u.details) ? naechste(L, R, t, rest, 'h-naechste') : null;
  return h('div', { class: 'links' }, heuteGross(haupt, Z, L, t, dazu ? null : rest, !dazu), dazu);
}
// Heute steht noch etwas an: die Einheit groß, mit Knöpfen
function heuteGross(haupt, Z, L, t, offen, mitMorgen) {
  const u = haupt.u, s = u.soll || {}, ern = ernTag(t), kf = konfliktBox(t), rest = Z.filter((z) => z !== haupt);
  const box = h('section', { class: 'panel dran', 'aria-labelledby': 'h-dran' }, kf, h('p', { class: 'dk', text: 'Heute dran' }), h('div', { class: 'dh' }, zeichen(zeilenTyp(haupt)), h('h2', { id: 'h-dran', class: 'dt', text: u.titel || nameVon(u) })), aktionen(haupt, t));
  const f = fakten([fakt('Tempo', s.pace_s ? pace(s.pace_s) + ' /km' : ''), fakt('Kernteil', s.kern || ''), fakt('Distanz', s.km ? de(s.km, 1) + ' km' : ''), fakt('Bedarf heute', ern ? bedarf(ern) : ''), fakt('Eiweiß, KH, Fett', ern ? ern.prot + ', ' + ern.carb + ', ' + ern.fat + ' g' : '')]); if (f) { f.classList.add('zwei'); box.append(f); }
  const rz = rumpfZuletzt(u, t), zl = u.art === 'lauf' ? zuletzt(u, t, 'h3') : null;
  box.append(...[rz, u.details ? h('div', { class: 'dabl' }, ablauf(u.details)) : null, zl, rest.length ? h('div', { class: 'drest' }, h('h3', { text: 'Außerdem heute' }), rest.map((z) => heuteZeile(z, t))) : null, offen].filter(Boolean));
  if (!mitMorgen) return box;
  box.append(morgenZeile(tagBild(addDays(t, 1), L, t)));
  return box;
}
function morgenZeile(M) {
  const mz = M.zeilen.filter((z) => z.status !== 'frei');
  return h('button', { type: 'button', class: 'morgen', onclick: () => statt(() => openTag(M.D)) }, h('span', { class: 'mk', text: 'Morgen' }), mz.length ? zeichen(zeilenTyp(mz[0])) : null, h('b', { text: mz.length ? mz.map((z) => voll(z) + (zeilenZahl(z) ? ' ' + zeilenZahl(z) : '')).join(', ') : M.zeilen.length ? 'Frei' : 'Nichts geplant' }), icon('rechts'));
}
const heuteZeile = (z, t) => (z.u && ['gym', 'sonst'].includes(z.u.art) && z.status !== 'entfallen' ? gymZeile(z.u, t) : zeilenKnopf(z, t));
// Heute ist alles erledigt oder frei: eine schmale Zeile je Einheit, daneben der Tagesbedarf. Haken lassen sich hier auch wieder entfernen.
function heuteFertig(Z, t) {
  const ern = ernTag(t), frei = Z.find((z) => z.status === 'frei'), da = Z.filter((z) => z !== frei), kf = konfliktBox(t);
  return h('section', { class: 'panel hfertig', 'aria-label': 'Heute' }, kf, h('div', { class: 'hfz' },
    h('div', { class: 'hfe' }, da.length ? da.map((z) => heuteZeile(z, t)) : h('p', { class: 'hff' }, zeichen('ruhe'), h('b', { text: frei ? 'Heute frei' : 'Heute nichts geplant' })), frei && frei.u.details ? ablauf(frei.u.details) : null),
    ern ? h('p', { class: 'hfb' }, h('span', { text: 'Bedarf heute' }), h('b', { text: bedarf(ern) }), h('small', { text: 'Eiweiß ' + ern.prot + ', KH ' + ern.carb + ', Fett ' + ern.fat + ' g' })) : null));
}
// Die nächste geplante Einheit der kommenden sieben Tage
const LETZT = { Long: 'Letzter Long Run', Locker: 'Letzter lockerer Lauf', Wettkampf: 'Letzter Wettkampf' };
function naechste(L, R, t, offen, id = 'h-dran') {
  let B = null, Z = []; const morgen = tagBild(addDays(t, 1), L, t);
  for (let i = 1; i < 8 && !Z.length; i++) { B = tagBild(addDays(t, i), L, t); Z = B.zeilen.filter((z) => z.status === 'geplant'); }
  const box = h('section', { class: 'panel dran naechste', 'aria-labelledby': id });
  if (!Z.length) { box.append(...[h('p', { class: 'dk', text: 'Als Nächstes' }), h('h2', { id, class: 'dt', text: 'Nichts geplant' }), h('div', { class: 'akt' }, h('button', { class: 'btn sec', type: 'button', onclick: () => go('kalender') }, icon('kalender'), 'Zum Kalender')), offen].filter(Boolean)); return box; }
  const D = B.D, haupt = Z.find((z) => z.u.art === 'lauf') || Z[0], u = haupt.u, s = u.soll || {}, lauf = u.art === 'lauf', auf = () => statt(() => openTag(D, { id: u.id }));
  box.append(h('p', { class: 'dk', text: D === morgen.D ? 'Morgen, ' + WT(D) : 'Als Nächstes am ' + WT(D) + (morgen.zeilen[0] && morgen.zeilen[0].status === 'frei' ? ', morgen ist frei' : '') }),
    h('div', { class: 'dh' }, zeichen(zeilenTyp(haupt)), h('h2', { id, class: 'dt' }, h('button', { type: 'button', 'data-fk': 'naechste', onclick: auf }, u.titel || nameVon(u), icon('rechts')))));
  const zuvor = lauf ? zuletztGleich(u, R, D, 1)[0] : null, km = lauf ? s.km || kmSoll(u, ueblich(R)) : null, grenze = u.typ === 'Long' ? langGrenze(R, D) : null;
  const zahl = (v, einheit, text) => (v ? h('div', null, h('dd', null, v, einheit ? h('small', { text: ' ' + einheit }) : null), h('dt', { text })) : null);
  const zahlen = [zahl(km && (s.km ? de(km, 1) : '~' + Math.round(km)), 'km', 'Distanz'), zahl(grenze && de(grenze.bis, 1), 'km', 'Obergrenze'), u.typ === 'Long' || !lauf ? null : zahl(minVon(u) && Math.round(minVon(u)), 'min', 'Dauer'), zahl(s.pace_s && pace(s.pace_s), '/km', 'Tempo'), zahl(zuvor && zuvor.hf, '', 'Puls zuletzt')].filter(Boolean);
  const zeilen = String(u.details || '').split('\n').filter((x) => x.trim()), kurz = lauf && zeilen.length > 8;   // lange Abläufe stehen ganz im Tag
  if (zeilen.length) box.append(h('div', { class: 'dabl' }, ablauf((kurz ? zeilen.slice(0, 7) : zeilen).join('\n')), kurz ? h('button', { class: 'link', type: 'button', onclick: auf }, 'Ganzer Ablauf') : null));
  const rz = rumpfZuletzt(u, D); if (rz) box.append(rz);
  if (zahlen.length) box.append(h('dl', { class: 'dzahl' }, zahlen.slice(0, 3)));
  const rest = Z.filter((z) => z !== haupt), unten = h('div', { class: 'dunten' });
  if (rest.length) unten.append(h('div', { class: 'drest' }, h('h3', { text: D === morgen.D ? 'Außerdem morgen' : 'Außerdem am ' + WT(D) }), rest.map((z) => zeilenKnopf(z, D))));
  if (zuvor) unten.append(h('button', { type: 'button', class: 'zk zuvor', onclick: () => openDetail(zuvor.id) }, h('span', { class: 'zv', text: LETZT[u.typ || 'Locker'] || 'Zuletzt ' + (formatVon(u) || 'Qualität') }), h('b', { text: dShort(zuvor.datum) }), h('span', { class: 'zz', text: [zuvor.km ? de(zuvor.km, 1) + ' km' : '', zuvor.kern_pace_s && u.typ === 'Qualität' ? 'Kern ' + pace(zuvor.kern_pace_s) : zuvor.pace_s ? pace(zuvor.pace_s) + ' /km' : ''].filter(Boolean).join(', ') }), icon('rechts')));
  if (D !== morgen.D && morgen.zeilen.some((z) => z.status !== 'frei')) unten.append(morgenZeile(morgen));   // Notiz oder Ausfall morgen nicht unterschlagen
  if (offen) unten.append(offen); if (unten.firstChild) box.append(unten);
  return box;
}
const voll = (z) => (z.u && z.u.art === 'notiz' && z.u.titel ? z.u.titel : zeilenName(z));   // Notizen ganz zeigen
const zeilenKnopf = (z, D, mitTag) => h('button', { type: 'button', class: 'zk', onclick: () => statt(() => openTag(D, { id: z.u && z.u.id, lauf: z.r && z.r.id })) }, mitTag ? h('span', { class: 'mk', text: TAGN[(parse(D).getUTCDay() + 6) % 7] }) : null, zeichen(zeilenTyp(z)), h('b', { text: voll(z) }), h('span', { class: 'zz', text: z.status === 'offen' ? (z.u.art === 'gym' ? 'nicht abgehakt' : 'nicht eingetragen') : z.status === 'entfallen' ? 'entfiel' : [zeilenZahl(z) + (z.r && z.r.km ? ' km' : ''), ...werte(z.r).slice(0, 2)].filter(Boolean).join(', ') }), icon('rechts'));

// ---- Rechte Seite ----
function teil(titel, aside, ziel, ...inhalt) { return h('div', { class: 'hs' }, h('div', { class: 'hsh' }, h('h2', null, h('button', { type: 'button', onclick: ziel }, titel, icon('rechts'))), aside ? h('span', { class: 'aside', text: aside }) : null), inhalt); }
const analyse = (tab) => () => { R_.train = tab; go('analyse'); };
function seite(R, t, weit) {
  const el = h('section', { class: 'panel seite', 'aria-label': 'Richtung und Ziel' }), E = pulsTempo(R), host = h('div', { class: 'chart' });
  el.append(E ? teil('Tempo bei gleichem Puls', 'locker, draußen', analyse('puls'), h('p', { class: 'hz' }, h('b', { text: pace(E.jetzt) }), ' /km bei Puls ' + E.ref + ', Streuung ±' + Math.round(E.streu) + ' s'), host, h('p', { class: 'hint', text: pulsRichtung(E) }))
    : teil('Tempo bei gleichem Puls', null, analyse('puls'), h('p', { class: 'hint', text: 'Ab vier lockeren Läufen draußen mit Puls zeigt die App hier, ob du bei gleicher Belastung schneller wirst.' })));
  el.firstChild.classList.add('hs-puls');
  if (!hauptZiel()) el.append(teil('Ziel', null, () => go('ziel'), h('p', { class: 'hint', text: 'Noch kein Wettkampf eingetragen. Mit einem Termin erscheint hier der Weg dorthin, Woche für Woche.' })));   // sonst steht das Ziel im Streifen
  const lg = langGrenze(R, t);
  if (lg) el.append(teil('Längster Lauf', 'letzte 30 Tage', analyse('long'), h('p', { class: 'hz' }, h('b', { text: de(lg.km, 1) }), ' km, der nächste höchstens etwa ' + de(lg.bis, 1) + '\u00a0km')));
  el.append(koerperTeil(R));
  return { el, zeichne() { if (!E) return; const hoehe = weit ? Math.max(180, Math.min(480, host.clientHeight)) : 0; if (weit) host.style.flex = 'none'; chartPuls(host, E, { klein: true, hoehe }); } };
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
