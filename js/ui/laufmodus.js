/* Laufmodus fürs Band: Vollbild mit Restzeit, Tempo, Steigung und nächstem Block. Rechnung in ablauf.js, Ton in ansage.js.
   Der laufende Stand liegt nur auf diesem Gerät (KEY) und übersteht Neuladen und Schließen. Gelöscht wird er erst, wenn der Lauf eingetragen oder verworfen ist. */
import { ansagen, cleanAblauf, ergebnis, flach, kernText, NAME, notiz, stelleTempo, summe, tempoJetzt, tempoText, verstrichen, wo, zeitText } from '../ablauf.js';
import { de, dur, isDate, isObj, todayIso } from '../datum.js';
import { spiele, stimmeDa, tonBereit, tonWahl, setzeTon } from './ansage.js';
import { B, closeSheet, openSheet, statt, wache } from './bogen.js';
import { $, h, icon, s } from './dom.js';
import { openRun } from './lauf.js';
import { neuZeichnen } from './rahmen.js';

const KEY = 'laufcockpit.band', dlg = $('#s-band'), host = $('#band-b'), BALD = 10;
let S = null, V = null, E = [], ev = 0, takt = null, sperre = null, bild = '', T = {};   // S: laufender Stand, V: Vorschau, E: Ansagen, ev: nächste davon, T: Textknoten, die sich im Takt ändern
const merke = () => { try { if (S) localStorage.setItem(KEY, JSON.stringify(S)); else localStorage.removeItem(KEY); } catch (e) {} };
const t = () => verstrichen(S, Date.now());
const laeuft = () => !!S && !S.stopp;
const k1 = (v) => de(v, 1), st = (v) => de(v, v % 1 ? 1 : 0);
const ms = (x) => { x = Math.max(0, Math.ceil(x - .001)); return x >= 3600 ? dur(x) : Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); };

// ---- Öffnen ----
export const PROBE = [{ art: 'ein', dauer_s: 30, kmh: 9, steig: 1 }, { mal: 2, bloecke: [{ art: 'hart', dauer_s: 40, kmh: 13, steig: 1, hinweis: 'Beispielblock' }, { art: 'trab', dauer_s: 30, kmh: 8.5, steig: 1 }] }, { art: 'aus', dauer_s: 20, kmh: 8.5, steig: 1 }];
export function openBand(u, vorlage) {
  const a = cleanAblauf(u.ablauf); if (!a) return;
  statt(() => { if (!S) V = { name: u.titel || u.kurz || 'Lauf', F: flach(a), a, vorlage: vorlage || null, probe: !vorlage }; zeige(); });
}
export const openProbe = () => openBand({ titel: 'Probelauf', ablauf: PROBE }, null);
// Fertiger Lauf vom Band, der noch nicht eingetragen ist
export const bandOffen = (uid) => !!S && !S.probe && !!S.vorlage && S.vorlage.planId === uid;
function zeige() { if (S && !S.stopp) { planeAnsagen(); los(); } male(true); openSheet(dlg); }
export function bandWeiter() {   // beim Start der App
  wache.set(dlg, { haelt: laeuft, frage });
  let x = null; try { x = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!isObj(x) || !Array.isArray(x.F) || !x.F.length || !cleanAblauf(x.F) || !(x.start > 0) || !isObj(x.tempo) || (x.vorlage && !isDate(x.vorlage.datum))) return;
  S = x; if (!S.stopp && t() >= summe(S.F)) S.stopp = S.start + S.pausen + summe(S.F) * 1000;
  if (S.probe && S.stopp) { S = null; merke(); return; }
  zeige();
}

// ---- Ablauf ----
function planeAnsagen() { E = ansagen(S.F, S.probe ? null : Math.random); const j = t(); ev = E.findIndex((e) => e.t > j); if (ev < 0) ev = E.length; }
async function wach() { try { if ('wakeLock' in navigator && document.visibilityState === 'visible' && !sperre) { sperre = await navigator.wakeLock.request('screen'); sperre.addEventListener('release', () => { sperre = null; }); if (!laeuft()) schlaf(); } } catch (e) { sperre = null; } }
const schlaf = () => { if (sperre) sperre.release().catch(() => {}); sperre = null; };
function los() { if (!takt) takt = setInterval(tick, 200); wach(); }
const halt = () => { clearInterval(takt); takt = null; schlaf(); };
document.addEventListener('visibilitychange', () => { if (laeuft() && document.visibilityState === 'visible') { wach(); tick(); } });
function starte() {
  tonBereit(); S = { v: 1, name: V.name, F: V.F, vorlage: V.vorlage, probe: V.probe, start: Date.now(), pausen: 0, pauseSeit: null, tempo: {}, stopp: null };
  merke(); planeAnsagen(); spiele('start'); ev = 1; los(); male(true);
}
function pause() { tonBereit(); if (S.pauseSeit) { S.pausen += Date.now() - S.pauseSeit; S.pauseSeit = null; } else S.pauseSeit = Date.now(); merke(); male(true); }
function beende(jetzt) { S.stopp = jetzt || S.pauseSeit || Date.now(); S.pauseSeit = null; merke(); halt(); male(true); }
function verwirf() { S = null; V = null; merke(); halt(); closeSheet(dlg); neuZeichnen(); }
function tick() {
  if (!laeuft() || S.pauseSeit) return;
  const j = t(), ges = summe(S.F);
  // Verpasstes (App war im Hintergrund) nicht nachholen
  let neu = null; while (ev < E.length && E[ev].t <= j) { if (j - E[ev].t < 2) neu = E[ev].art; ev++; }
  if (neu) spiele(neu);
  if (j >= ges) { beende(S.start + S.pausen + ges * 1000); return; }
  male();
}
function tempo(d) { const j = t(), w = wo(S.F, j), v = tempoJetzt(S, w.i); if (v == null) return; const f = document.activeElement, n = f && host.contains(f) ? f.getAttribute('aria-label') : null; stelleTempo(S, w.i, w.im, v + d); merke(); male(true); const k = n && $('[aria-label="' + n + '"]', host); if (k) k.focus(); }
// Gedrückt halten zählt weiter
function halteKnopf(txt, name, d) {
  let a = null, b = null; const ende = () => { clearTimeout(a); clearInterval(b); a = b = null; };
  return h('button', { type: 'button', 'aria-label': name, onclick: (e) => { if (e.detail === 0) tempo(d); }, onpointerdown: (e) => { if (e.button) return; try { host.setPointerCapture(e.pointerId); } catch (x) {} tempo(d); ende(); a = setTimeout(() => { b = setInterval(() => tempo(d), 110); }, 450); host.addEventListener('pointerup', ende, { once: true }); host.addEventListener('pointercancel', ende, { once: true }); } }, txt);
}

// ---- Bild ----
const profilEl = (F, j) => {
  const ges = summe(F), V1 = F.map((b) => (b.kmh == null ? { ein: 9, hart: 13, trab: 8, aus: 8 }[b.art] : b.kmh) * (1 + (b.steig || 0) * .035)), hi = Math.max(...V1), lo = Math.min(...V1), sv = s('svg', { class: 'lm-bprof', viewBox: '0 0 1000 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }); let ab = 0;
  F.forEach((b, i) => { const x = ab / ges * 1000, w = Math.max(2, b.dauer_s / ges * 1000 - 5), H = hi - lo < .5 ? 60 : 28 + 66 * (V1[i] - lo) / (hi - lo), teil = j == null ? 0 : Math.max(0, Math.min(1, (j - ab) / b.dauer_s)); ab += b.dauer_s; sv.append(...[s('rect', { x, y: 100 - H, width: w, height: H, class: 'soll' }), teil ? s('rect', { x, y: 100 - H, width: w * teil, height: H }) : null].filter(Boolean)); });
  if (j != null) sv.append(s('rect', { x: Math.min(995, j / ges * 1000) - 3, y: 0, width: 6, height: 100 })); return sv;
};
const titel = (F, i) => { const b = F[i], n = F[i + 1]; if (b.art === 'hart') return 'Hart' + (b.von > 1 ? ', ' + b.nr + ' von ' + b.von : ''); return NAME[b.art] + (b.art === 'trab' && n && n.art === 'hart' && n.von > 1 ? ', danach ' + (n.nr === n.von ? 'der letzte' : n.nr + ' von ' + n.von) : ''); };
const knopf = (txt, fn, cls, ic) => h('button', { type: 'button', class: 'lm-bknopf' + (cls ? ' ' + cls : ''), onclick: fn }, ic ? icon(ic) : null, txt);
const kopf = (a, b) => { const an = tonWahl().art !== 'aus'; return h('header', null, h('div', null, h('h2', { id: 'band-t', text: a }), h('p', { text: b })), h('button', { type: 'button', class: 'lm-bic', 'aria-pressed': String(an), 'aria-label': 'Ton', onclick: () => { tonBereit(); setzeTon({ art: an ? 'aus' : stimmeDa() ? 'stimme' : 'signal' }); male(true); } }, icon(an ? 'ton' : 'stumm')), h('button', { type: 'button', class: 'lm-bic', 'aria-label': 'Schließen', onclick: () => (laeuft() ? frage() : closeSheet(dlg)) }, icon('close'))); };
const ton = (b) => (b.art === 'hart' ? 'hart' : 'locker');
const uhr = (x) => { const e = h('div', { class: 'lm-uhr', role: 'timer' }, x); setzUhr(e, x); return e; }, setzUhr = (e, x) => { if (e.textContent !== x) e.textContent = x; e.classList.toggle('l5', x.length === 5); e.classList.toggle('l7', x.length > 5); };

function male(neu) {
  if (!S) { maleVorschau(); return; }
  if (S.stopp) { maleEnde(); return; }
  const j = Math.min(t(), summe(S.F) - .01), w = wo(S.F, j), b = S.F[w.i], n = S.F[w.i + 1], bald = !!n && w.rest <= BALD && !S.pauseSeit && b.dauer_s > 20, id = w.i + (bald ? 'b' : '') + (S.pauseSeit ? 'p' : '');
  if (neu || id !== bild) { const wechsel = !bild.startsWith(String(w.i)) || bild === ''; bild = id; baue(b, n, w, bald, wechsel); }
  setzUhr(T.uhr, ms(w.rest)); T.rest.forEach((e) => { e.textContent = 'noch ' + ms(summe(S.F) - j); });
  if (!T.pj || j - T.pj > 2 || neu) { T.pj = j; T.prof.forEach((e) => e.replaceChildren(profilEl(S.F, j))); }
}
function baue(b, n, w, bald, wechsel) {
  T = { rest: [], prof: [], pj: 0 }; const v = tempoJetzt(S, w.i), nv = n && n.kmh;
  const fuss = () => { const p = h('div'), r = h('span'); T.prof.push(p); T.rest.push(r); return h('footer', null, p, h('div', { class: 'lm-bz' }, r, h('span', { text: ms(summe(S.F)) + ' gesamt' }))); };
  T.uhr = uhr('');
  const hin = S.pauseSeit ? 'Pause' : b.hinweis || (b.art === 'hart' ? '' : 'Ganz locker');
  dlg.dataset.ton = ton(b); dlg.classList.toggle('bald', bald); const offen = $('.lm-bfrage', host);   // eine offene Rückfrage übersteht den Blockwechsel
  host.replaceChildren(...[kopf(titel(S.F, w.i), S.name), h('div', { class: 'lm-bmitte' }, T.uhr, h('p', { class: 'lm-bhin', text: hin })),
    v == null && b.steig == null ? h('div', { class: 'lm-bband' }) : h('div', { class: 'lm-bband' }, v == null ? null : h('div', { class: 'lm-bv' }, halteKnopf('−', 'Tempo 0,1 langsamer', -.1), h('div', null, h('strong', { text: k1(v) }), h('span', { text: 'km/h, ' + tempoText(v) + ' /km' })), halteKnopf('+', 'Tempo 0,1 schneller', .1)), b.steig == null ? null : h('div', { class: 'lm-bs' }, h('strong', { text: st(b.steig) }), h('span', { text: '% Steigung' }))),
    h('div', { class: 'lm-bnext ' + (n ? ton(n) : 'schluss') }, h('span', { text: 'Danach' }), h('b', { text: n ? NAME[n.art] + ' ' + ms(n.dauer_s) : 'Fertig' }), h('em', { text: nv ? k1(nv) + ' km/h' : '' })), fuss(),
    knopf(S.pauseSeit ? 'Weiter' : 'Pause', pause, 'lm-bpause', S.pauseSeit ? 'los' : 'pause'),
    bald ? h('div', { class: 'lm-bgleich ' + ton(n) }, h('p', { class: 'lm-bgt', text: 'Gleich ' + NAME[n.art] + ', ' + ms(n.dauer_s) }), nv ? h('div', { class: 'lm-bgv' }, h('strong', { text: k1(nv) }), h('em', { text: 'km/h' })) : null, n.steig != null ? h('p', { class: 'lm-bgs' + (n.steig !== b.steig ? ' neu' : ''), text: n.steig === b.steig ? 'Steigung bleibt bei ' + st(n.steig) + ' %' : 'Steigung auf ' + st(n.steig) + ' %' }) : null, fuss()) : null, offen].filter(Boolean)); if (offen) $('button', offen).focus();
  if (wechsel) $('#band-live').textContent = titel(S.F, w.i) + ', ' + zeitText(b.dauer_s) + (v ? ', ' + k1(v) + ' Kilometer pro Stunde' : '');
}
function frage() {
  if ($('.lm-bfrage', host)) return; const weg = () => { f.remove(); };
  const f = h('div', { class: 'lm-bfrage', role: 'alertdialog', 'aria-label': 'Lauf beenden?' }, h('div', null, h('h2', { text: 'Lauf beenden?' }), h('p', { text: 'Die Zeit läuft weiter, bis du dich entscheidest.' }), knopf('Weiterlaufen', weg, 'voll'), knopf(S.probe ? 'Beenden' : 'Beenden und eintragen', () => { if (S.probe) verwirf(); else beende(); }), S.probe ? null : knopf('Verwerfen', verwirf, 'leise')));
  host.append(f); $('button', f).focus();
}
// ---- Vorschau ----
const gruppe = (x) => { const z = (b) => h('div', { class: 'lm-bzeile ' + ton(b) }, h('i'), h('b', { text: NAME[b.art] + ' ' + zeitText(b.dauer_s) }), h('span', { text: [b.kmh == null ? '' : k1(b.kmh) + ' km/h', b.steig == null ? '' : st(b.steig) + ' %'].filter(Boolean).join(', ') })); return x.bloecke ? h('li', { class: x.mal > 1 ? 'lm-bmal' : null }, x.mal > 1 ? h('em', { text: x.mal + '×' }) : null, h('div', null, x.bloecke.map(z))) : h('li', null, z(x)); };
const wahl = (name, werte, akt, fn) => h('div', { class: 'lm-bwahl2' }, h('span', { text: name }), h('div', { class: 'chips', role: 'group', 'aria-label': name }, werte.map(([v, x]) => h('button', { type: 'button', 'aria-pressed': String(v === akt), onclick: () => { tonBereit(); fn(v); maleVorschau(); } }, x))));
function maleVorschau() {
  if (!V) return; const w = tonWahl(), art = w.art === 'stimme' && !stimmeDa() ? 'signal' : w.art, E0 = ergebnis({ F: V.F, tempo: {} }, summe(V.F)); bild = '';
  dlg.dataset.ton = 'vor'; dlg.classList.remove('bald');
  let n = 0; const REIHE = ['schneller', 'langsamer', 'dreissig', 'ende'];
  const P = h('div'); P.append(profilEl(V.F, null));
  host.replaceChildren(h('header', null, h('div', null, h('h2', { id: 'band-t', text: V.name }), h('p', { text: [ms(summe(V.F)) + ' min', E0.km ? 'etwa ' + k1(E0.km) + ' km' : '', kernText(V.F)].filter(Boolean).join(', ') })), h('button', { type: 'button', class: 'lm-bic', 'aria-label': 'Schließen', onclick: () => closeSheet(dlg) }, icon('close'))),
    h('div', { class: 'lm-bvor' }, h('footer', null, P), h('ul', null, V.a.map(gruppe)),
      wahl('Ton', [['aus', 'Aus'], ['signal', 'Signal']].concat(stimmeDa() ? [['stimme', 'Signal und Stimme']] : []), art, (v) => setzeTon({ art: v })),
      art === 'aus' ? null : wahl('Deine Musik bei einem Ton', [['leiser', 'Kurz leiser'], ['gleich', 'Bleibt gleich']], w.musik, (v) => setzeTon({ musik: v })),
      art === 'aus' ? null : h('button', { type: 'button', class: 'btn sec', onclick: () => { tonBereit(); spiele(REIHE[n++ % REIHE.length]); } }, icon('ton'), 'Ton ausprobieren')),
    h('div', { class: 'lm-bstart' }, h('p', { text: 'Bring das Band auf ' + (V.F[0].kmh ? k1(V.F[0].kmh) + ' km/h' : 'Tempo') + ' und tippe dann auf Los.' }), knopf('Los', starte, 'voll')));
}

// ---- Ende ----
function maleEnde() {
  const E1 = ergebnis(S, t()), ganz = t() >= summe(S.F) - 1; dlg.dataset.ton = 'ende'; dlg.classList.remove('bald'); if (bild === 'ende') return; bild = 'ende'; B.stale = true;   // Heute zeigt danach „Lauf vom Band übernehmen“
  const w = h('button', { type: 'button', class: 'lm-bknopf leise', onclick: () => { if (w.dataset.armed) verwirf(); else { w.dataset.armed = '1'; w.textContent = 'Wirklich verwerfen?'; } } }, 'Verwerfen');
  host.replaceChildren(h('header', null, h('div', null, h('h2', { id: 'band-t', text: ganz ? 'Geschafft' : 'Beendet' }), h('p', { text: S.name })), h('button', { type: 'button', class: 'lm-bic', 'aria-label': 'Schließen', onclick: () => (S.probe ? verwirf() : closeSheet(dlg)) }, icon('close'))), h('div', { class: 'lm-bmitte' }, uhr(ms(E1.dauer_s))),
    h('div', { class: 'lm-bunten' }, h('i', { class: 'lm-bsonne', 'aria-hidden': 'true' }), s('svg', { class: 'lm-bberg', viewBox: '0 0 412 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, s('path', { class: 'b1', d: 'M0 56C70 30 120 40 180 18S300 0 412 40V101H0z' }), s('path', { class: 'b2', d: 'M0 92C90 72 150 88 230 60S360 72 412 56V101H0z' })),
      h('div', { class: 'lm-berg2' }, E1.km != null || E1.kern_pace_s ? h('div', { class: 'lm-berg3' }, E1.km != null ? h('div', null, h('strong', { text: de(E1.km, 2) }), h('span', { text: 'km nach Bandtempo' })) : null, E1.kern_pace_s ? h('div', null, h('strong', { text: ms(E1.kern_pace_s) }), h('span', { text: '/km im harten Teil' })) : null) : null,
        E1.hart.length ? h('table', null, h('tbody', null, E1.hart.map((b, i) => h('tr', null, h('th', { scope: 'row', text: String(i + 1) }), h('td', { text: ms(b.s) }), h('td', { text: b.kmh ? k1(b.kmh) + ' km/h' : '' }), h('td', { text: b.kmh ? tempoText(b.kmh) + ' /km' : '' }))))) : null),
      h('div', { class: 'lm-bstart' }, S.probe ? knopf('Schließen', verwirf, 'voll') : knopf('Lauf übernehmen', () => uebernimm(E1), 'voll'), S.probe ? h('p', { text: 'Der Probelauf wird nicht gespeichert.' }) : h('p', { text: 'Du ergänzt nur noch RPE, Puls und Ferse.' }), S.probe ? null : w)));
  T = {}; $('#band-live').textContent = ganz ? 'Geschafft' : 'Beendet';
}
function uebernimm(E1) {
  const v = S.vorlage || { datum: todayIso(), typ: 'Locker' };
  openRun(null, { ...v, ort: 'Band', km: E1.km, dauer_s: E1.dauer_s, kern: v.typ === 'Qualität' ? E1.kern || v.kern : '', kern_pace_s: v.typ === 'Qualität' ? E1.kern_pace_s : null, intensitaet: v.typ === 'Qualität' && E1.steil >= 2.5 ? 'Berg' : v.intensitaet, notiz: v.typ === 'Qualität' ? notiz(E1) : '', gespeichert: () => { S = null; merke(); } });
}
dlg.addEventListener('close', () => { if (!laeuft()) halt(); if (!S) V = null; bild = ''; });
export const bandTest = { get S() { return S; }, get E() { return E; } };
$('#m-probe').addEventListener('click', openProbe);
