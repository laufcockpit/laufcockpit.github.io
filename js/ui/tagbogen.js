/* Detailspalte: ein Tag mit seinen Einheiten und Läufen, oder eine ganze Woche. Auf schmalen Bildschirmen ein Bogen. */
import { addDays, de, dLong, dShort, dur, ETAG, FERSE, FTAG, isoWeek, monday, pace, TAGN, todayIso } from '../datum.js';
import { einheitenAm, heimRoh, heimTag, istErledigt, konfliktAm, kurzVon, loeseKonflikt, runs, setzeErledigt } from '../modell.js';
import { cleanBeschwerden, ernTag } from '../rechnen.js';
import { laeufeNachTag, laufVorlage, stuecke, stunden, tagBild, ueblich, wochenBild, wochenSoll, zeilenName, zeilenTyp, zeilenZahl, zuletztGleich, zuletztRumpf } from '../planung.js';
import { save, store } from '../store.js';
import { B, openSheet, statt } from './bogen.js';
import { openBericht } from './bericht.js';
import { $, h, icon, tag, toast, zeichen } from './dom.js';
import { openImport } from './einfuegen.js';
import { GRUENDE, openEinheit, openMove, setzeAusfall } from './einheit.js';
import { openRun } from './lauf.js';
import { bandOffen, openBand } from './laufmodus.js';
import { cleanAblauf } from '../ablauf.js';
import { openPlan } from './plan.js';
import { checkDay, neuZeichnen, R_ } from './rahmen.js';
import { schuhWahl } from './schuhe.js';

let S = null;   // { D, id, lauf } oder { woche }
const dlg = $('#s-tag');
export const tagSteht = () => B.offen === dlg || $('#s-move').open;
export function openTag(D, o = {}) { statt(() => zeigTag(D, o)); }
function zeigTag(D, o) { S = { D, id: o.id || null, lauf: o.lauf || null }; R_.kal.tag = D; male(); openSheet(dlg); }
export function openWoche(mo) { statt(() => { S = { woche: mo }; male(); openSheet(dlg); }); }
export function openDetail(id) { const r = store.laeufe[id]; if (r) openTag(r.datum, { lauf: id }); }
export function tagAuffrischen() { if (S && B.offen === dlg) male(); }
$('[data-close]', dlg).addEventListener('click', () => { S = null; });

// Der Wochenplan wurde auf einem Gerät mit alter Version geändert, während der Tag hier schon eigene Einheiten hat
export function konfliktBox(day) {
  const v = konfliktAm(day); if (!v) return null;
  const v2 = heimRoh(day).some((u) => !u.weg && u.datum !== day) || einheitenAm(day).some((u) => heimTag(u) !== day) ? h('p', { class: 'hint', text: 'Verschobene Einheiten bleiben in beiden Fällen an ihrem Tag.' }) : null;
  const nimm = (meine) => { loeseKonflikt(day, meine); if (save()) { toast(meine ? 'Deine Fassung bleibt' : 'Andere Fassung übernommen'); neuZeichnen(); } };
  return h('div', { class: 'konflikt' }, h('p', null, 'Auf einem anderen Gerät steht für diesen Tag: ', h('b', { text: v.t || v.z || (v.d ? 'nur Details' : 'nichts geplant') }), v.d ? h('span', { class: 'kd', text: v.d }) : null),
    v2, h('div', { class: 'btnrow' }, h('button', { class: 'btn sec', type: 'button', onclick: () => nimm(true) }, 'Behalten'), h('button', { class: 'btn sec', type: 'button', onclick: () => nimm(false) }, 'Andere nehmen')));
}
export const frisch = { id: null };   // gerade abgehakt: Der Haken zeichnet sich einmal
export function abhaken(u) {
  if (checkDay()) { toast('Ein neuer Tag hat begonnen, die Anzeige ist aktualisiert.'); return; }
  const an = !istErledigt(u); setzeErledigt(u, an); if (!save()) return;
  frisch.id = an ? u.id : null; neuZeichnen(); frisch.id = null;
}
export const fakt = (k, v) => (v ? h('div', null, h('dt', { text: k }), h('dd', { text: v })) : null);
export const fakten = (X) => { const Y = X.filter(Boolean); return Y.length ? h('dl', { class: 'fakten' }, Y) : null; };
const knopf = (txt, ic, fn, cls) => h('button', { class: 'btn' + (cls ? ' ' + cls : ''), type: 'button', onclick: fn }, ic ? icon(ic) : null, txt);
const minText = (u) => { if (!u) return ''; const d = kurzVon(u).dur; if (d) return d.replace(/′$/, ' min'); const m = u.soll && u.soll.min; return m ? de(m, m % 1 ? 1 : 0) + ' min' : ''; };
// Link aus den Details, öffnet außerhalb der App (Video in der YouTube-App oder im Browser)
export const verweis = (x) => h('a', { class: 'verweis', href: x.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': (x.video ? 'Video öffnen: ' : 'Link öffnen: ') + x.name }, icon(x.video ? 'play' : 'pfeil'), h('span', { text: x.name }));
export const rumpfZuletzt = (u, D) => { const z = zuletztRumpf(u, D); return z ? h('p', { class: 'hint rz', text: 'Zuletzt am ' + dShort(z.datum) + ': ' + z.name }) : null; };
// Ablauf: Zeilen mit Strich oder Punkt werden zur Liste, Links antippbar
export function ablauf(text) {
  const box = h('div', { class: 'ablauf' }); let ul = null;
  const inhalt = (t) => stuecke(t).map((x) => (x.url ? verweis(x) : x.text));
  String(text).split('\n').forEach((z) => { const m = z.match(/^\s*[-•–*]\s+(.*)$/); if (m && /https?:|www\.|youtu/i.test(m[1]) && stuecke(m[1])[0].url) { ul = null; box.append(...inhalt(m[1]).map((x) => (x.nodeType ? x : h('p', { text: x })))); } else if (m) { if (!ul) { ul = h('ul'); box.append(ul); } ul.append(h('li', null, inhalt(m[1]))); } else { ul = null; if (z.trim()) box.append(...inhalt(z).map((x) => (x.nodeType ? x : h('p', { text: x })))); } });
  return box;
}
export function laufFakten(r, rest) {   // rest: ohne das, was schon im Vergleich mit dem Plan steht
  return fakten([rest ? null : fakt('Distanz', r.km != null ? de(r.km, 2) + ' km' : ''), rest ? null : fakt('Dauer', r.dauer_s ? dur(r.dauer_s) : ''), rest && !r.kern_pace_s ? null : fakt(rest ? 'Tempo gesamt' : 'Tempo', r.pace_s ? pace(r.pace_s) + ' /km' : ''), fakt('Kernteil', r.kern ? r.kern + (r.kern_pace_s ? ', Ø ' + pace(r.kern_pace_s) : '') : ''),
    fakt('Puls', r.hf ? 'Ø ' + r.hf + (r.hf_max ? ', max. ' + r.hf_max : '') : r.hf_max ? 'max. ' + r.hf_max : ''), fakt('Schläge pro km', r.hf && r.pace_s ? String(Math.round(r.hf * r.pace_s / 60)) : ''), fakt('Höhenmeter', r.hm != null ? r.hm + ' m' : ''), fakt('Anstrengung', r.rpe ? 'RPE ' + r.rpe : ''), fakt('Ort', r.ort === 'Band' ? 'Band' : ''), fakt('Strecke', r.strecke || '')]);
}
export function koerperTags(r) {
  const T = [r.ferse != null ? tag('Ferse ' + FERSE[r.ferse], FTAG[r.ferse]) : null, ...(cleanBeschwerden(r.beschwerden) || []).map((x) => tag(x.ort + ' ' + FERSE[x.wert], FTAG[x.wert])), r.energie ? tag('Energie ' + r.energie, ETAG[r.energie]) : null, r.schlaf ? tag('Schlaf ' + r.schlaf, r.schlaf === 'gut' ? 'ok' : r.schlaf === 'schlecht' ? 'warn' : '') : null, r.magen ? tag('Magen ' + r.magen, r.magen === 'ok' ? 'ok' : 'warn') : null].filter(Boolean);
  return T.length ? h('div', { class: 'tags' }, T) : null;
}
// Plan und Lauf nebeneinander
function vergleich(u, r) {
  const s = u.soll || {}, Z = [['Dauer', minText(u), r.dauer_s ? dur(r.dauer_s) : ''], ['Distanz', s.km ? de(s.km, 1) + ' km' : '', r.km ? de(r.km, 2) + ' km' : ''], ['Tempo', s.pace_s ? pace(s.pace_s) + ' /km' : '', r.kern_pace_s ? pace(r.kern_pace_s) + ' /km' : r.pace_s ? pace(r.pace_s) + ' /km' : '']].filter((x) => x[1] || x[2]);
  if (!Z.some((x) => x[1])) return null;
  return h('table', { class: 'vgl' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, h('span', { class: 'vh', text: 'Angabe' })), h('th', { scope: 'col', text: 'Geplant' }), h('th', { scope: 'col', text: 'Gelaufen' }))), h('tbody', null, Z.map(([k, a, b]) => h('tr', null, h('th', { scope: 'row', text: k }), h('td', { text: a || '–' }), h('td', { text: b || '–' })))));
}
const STATUS = (z, D, t) => ({
  geplant: 'Geplant' + (minText(z.u) ? ', ' + minText(z.u) : ''), erledigt: z.r ? 'Erledigt' : 'Erledigt, abgehakt', offen: z.u && z.u.art === 'gym' ? 'War geplant, nicht abgehakt' : 'War geplant, nicht eingetragen',
  entfallen: 'Entfallen' + (z.u && z.u.grund && z.u.grund !== 'ohne' ? ': ' + z.u.grund : ''), ungeplant: 'Gelaufen, nicht im Plan', vorbei: 'War geplant', frei: 'Ruhetag', notiz: 'Notiz'
}[z.status]);
export function ausfall(u, D, offen) {
  return h('details', { class: 'ausfall', open: offen }, h('summary', { text: D < todayIso() ? 'Ist ausgefallen' : 'Fällt aus' }), h('div', { class: 'chips' }, GRUENDE.map((g) => h('button', { type: 'button', onclick: () => setzeAusfall(u, D, g) }, g)), h('button', { type: 'button', onclick: () => setzeAusfall(u, D, 'ohne') }, 'ohne Grund')));
}
// Knöpfe zu einer Einheit, dieselben auf „Heute“ und in der Detailspalte
export function aktionen(z, D) {
  const u = z.u, t = todayIso(), aus = h('div', { class: 'akt' }), zwei = h('div', { class: 'akt2' });
  const schieb = () => knopf('Verschieben', 'pfeil', () => openMove(u.id, D), 'sec'), stift = () => knopf('Bearbeiten', 'edit', () => openEinheit(D, u), 'sec');
  if (z.status === 'ungeplant') return h('div', { class: 'akt' }, knopf('Bearbeiten', 'edit', () => openRun(z.r.id), 'sec'));
  if (z.r) return h('div', { class: 'akt' }, knopf('Lauf bearbeiten', 'edit', () => openRun(z.r.id), 'sec'));
  if (z.status === 'erledigt') return h('div', { class: 'akt' }, knopf('Haken entfernen', null, () => abhaken(u), 'sec'));
  if (z.status === 'entfallen') { aus.append(...[u.grund ? knopf('Doch nicht entfallen', null, () => setzeAusfall(u, D, null), 'sec') : null, stift()].filter(Boolean)); return aus; }
  const band = u.art === 'lauf' && (D >= t || bandOffen(u.id)) && cleanAblauf(u.ablauf); if (band) aus.append(knopf(bandOffen(u.id) ? 'Lauf vom Band übernehmen' : D > t ? 'Laufmodus ansehen' : 'Laufmodus starten', bandOffen(u.id) ? 'plus' : 'los', () => openBand(u, laufVorlage(u, D)), D > t ? 'sec' : null));
  if (u.art === 'lauf' && D <= t) aus.append(knopf(D < t ? 'Lauf nachtragen' : 'Diesen Lauf eintragen', 'plus', () => openRun(null, laufVorlage(u, D)), band ? 'sec' : null));
  if ((u.art === 'gym' || u.art === 'sonst') && D <= t) aus.append(knopf('Abhaken', 'haken', () => abhaken(u)));
  if (!['ruhe', 'notiz'].includes(u.art)) zwei.append(schieb());
  zwei.append(stift()); aus.append(zwei);
  return aus;
}
export function zuletzt(u, D, kopf = 'h4') {
  const Z = zuletztGleich(u, runs(), D); if (!Z.length) return null;
  return h('div', { class: 'zul' }, h(kopf, { text: 'Zuletzt gleiche Einheit' }), h('ul', null, Z.map((r) => h('li', null, h('button', { type: 'button', onclick: () => openDetail(r.id) }, h('span', { text: dShort(r.datum) }), h('b', { text: [r.km ? de(r.km, 1) + ' km' : null, r.kern_pace_s && u.typ === 'Qualität' ? 'Kern ' + pace(r.kern_pace_s) : r.pace_s ? pace(r.pace_s) : null, r.hf ? 'Puls ' + r.hf : null].filter(Boolean).join(', ') }))))));
}
function einheitTeil(z, D) {
  const u = z.u, r = z.r, t = todayIso(), s = (u && u.soll) || {}, ern = ernTag(D), name = zeilenName(z), titel = u && u.titel && u.titel !== name ? u.titel : '';
  const box = h('section', { class: 'eteil' }, h('div', { class: 'ek1' }, zeichen(zeilenTyp(z)), h('h3', { text: name })), h('p', { class: 'est', text: STATUS(z, D, t) }), titel ? h('p', { class: 'eti', text: titel }) : null, u && z.status !== 'entfallen' ? rumpfZuletzt(u, D) : null);
  box.append(aktionen(z, D));
  const v = u && r ? vergleich(u, r) : null; if (v) box.append(v);
  if (r) box.append(...[laufFakten(r, !!v), schuhWahl(r), koerperTags(r), r.notiz ? h('p', { class: 'notiz', text: r.notiz }) : null].filter(Boolean));
  else if (u && z.status !== 'frei') box.append(...[fakten([fakt('Tempo', s.pace_s ? pace(s.pace_s) + ' /km' : ''), fakt('Kernteil', s.kern || ''), fakt('Distanz', s.km ? de(s.km, 1) + ' km' : ''), fakt('Bedarf an dem Tag', ern ? 'ca. ' + de(ern.aktiv ? ern.ziel : ern.bedarf, 0) + ' kcal' : '')])].filter(Boolean));
  if (u && u.details) box.append(h('h4', { text: r ? 'Geplanter Ablauf' : 'Ablauf' }), ablauf(u.details));
  if (u && !r && u.art === 'lauf' && z.status !== 'entfallen') { const zl = zuletzt(u, D); if (zl) box.append(zl); }
  if (u && !r && ['geplant', 'offen'].includes(z.status) && !['ruhe', 'notiz'].includes(u.art)) box.append(ausfall(u, D, false));
  if (u && r) box.append(h('button', { class: 'link', type: 'button', onclick: () => openEinheit(D, u) }, 'Geplante Einheit bearbeiten'));
  return box;
}
function maleTag() {
  const { D } = S, t = todayIso(), T = tagBild(D, laeufeNachTag(runs())), Z = T.zeilen;
  const dran = Z.find((z) => S.id && z.u && z.u.id === S.id) || Z.find((z) => S.lauf && z.r && z.r.id === S.lauf) || Z[0];
  $('#s-tag-t').textContent = (D === t ? 'Heute, ' : D === addDays(t, 1) ? 'Morgen, ' : '') + dLong(D).replace(/^(\w+), /, (m, w) => (D === t || D === addDays(t, 1) ? w.slice(0, 2) + ', ' : m));
  const rest = Z.filter((z) => z !== dran), teile = [konfliktBox(D)];
  if (dran && dran.status !== 'frei') teile.push(einheitTeil(dran, D));
  else teile.push(h('section', { class: 'eteil' }, h('div', { class: 'ek1' }, h('h3', { text: dran ? 'Frei' : 'Nichts geplant' })), dran && dran.u.details ? ablauf(dran.u.details) : null));
  if (rest.length) teile.push(h('section', { class: 'eauch' }, h('h4', { text: 'Außerdem an diesem Tag' }), h('ul', null, rest.map((z) => h('li', null, h('button', { type: 'button', onclick: () => { S = { D, id: z.u ? z.u.id : null, lauf: z.r ? z.r.id : null }; male(); $('.sheet-b', dlg).scrollTop = 0; } }, zeichen(zeilenTyp(z)), h('span', { text: zeilenName(z) }), h('b', { text: zeilenZahl(z) + (z.r && z.r.km ? ' km' : '') || (z.status === 'erledigt' ? 'erledigt' : z.status === 'entfallen' ? 'entfiel' : z.status === 'offen' ? 'offen' : '') }), icon('rechts')))))));
  teile.push(h('section', { class: 'eneu' }, h('h4', { text: 'Hinzufügen' }), h('div', { class: 'chips' }, D <= t ? h('button', { type: 'button', onclick: () => openRun(null, { datum: D }) }, 'Gelaufener Lauf') : null, h('button', { type: 'button', onclick: () => openEinheit(D, null, 'lauf') }, D < t ? 'Geplanter Lauf' : 'Lauf'), h('button', { type: 'button', onclick: () => openEinheit(D, null, 'gym') }, 'Gym'), h('button', { type: 'button', onclick: () => openEinheit(D, null, 'notiz') }, 'Notiz'))));
  return teile;
}
function maleWoche() {
  const mo = S.woche, L = laeufeNachTag(runs()), W = wochenBild(mo, L, ueblich(runs()));
  $('#s-tag-t').textContent = 'Woche ' + isoWeek(mo) + ', ab ' + dShort(mo);
  const zeit = W.tage.flatMap((T) => T.zeilen).reduce((a, z) => a + (z.r && z.r.dauer_s ? z.r.dauer_s / 60 : 0), 0);
  const kopf = W.zukunft ? (W.min ? stunden(W.min) : W.plan ? 'Geplant' : 'Kein Plan') : de(W.km, 1) + ' km';
  return [h('section', { class: 'eteil' }, h('div', { class: 'ek1' }, h('h3', { text: kopf })), W.zukunft && W.min ? h('p', { class: 'est', text: 'Laufen geplant' }) : null,
    fakten([fakt('Läufe', W.laufSoll ? (W.zukunft ? String(W.laufSoll) : W.laufIst + ' von ' + W.laufSoll + (W.plus ? ', dazu ' + W.plus + ' ungeplant' : '')) : W.laeufe ? String(W.laeufe) : ''), fakt('Gym', W.gymSoll ? (W.zukunft ? String(W.gymSoll) : W.gymIst + ' von ' + W.gymSoll) : ''), fakt('Umfang nach Plan', W.kmSoll ? 'ca. ' + Math.round(W.kmSoll) + ' km' : ''), fakt('Richtwert', W.mo >= monday(todayIso()) && !wochenSoll(W).fest ? Math.round(wochenSoll(W).km) + ' km' : ''), fakt('Gelaufene Zeit', zeit ? stunden(zeit) : '')]),
    h('div', { class: 'akt' }, knopf(W.plan ? 'Plan bearbeiten' : 'Plan anlegen', 'edit', () => openPlan(mo), 'sec'), knopf('Woche an Claude', 'copy', () => openBericht(mo), 'sec'), knopf('Von Claude einfügen', 'paste', () => openImport(''), 'sec'))),
  h('section', { class: 'eauch' }, h('h4', { text: 'Tage' }), h('ul', null, W.tage.flatMap((T, i) => (T.zeilen.length ? T.zeilen : [null]).map((z, n) => h('li', null, h('button', { type: 'button', class: 'mt7', onclick: () => openTag(T.D, z ? { id: z.u && z.u.id, lauf: z.r && z.r.id } : {}) }, h('i', { class: 'wt7', text: n ? '' : TAGN[i] }), z && z.status !== 'frei' ? zeichen(zeilenTyp(z)) : h('span'), h('span', { text: z ? (z.status === 'frei' ? 'Frei' : zeilenName(z)) : '–' }), h('b', { text: z ? (z.status === 'entfallen' ? 'entfiel' : z.status === 'offen' ? 'offen' : zeilenZahl(z) + (z.r && z.r.km ? ' km' : '') || (z.status === 'erledigt' ? 'erledigt' : '')) : '' }))))))) ];
}
function male() { $('#tag-b').replaceChildren(...(S.woche ? maleWoche() : maleTag()).filter(Boolean)); }
