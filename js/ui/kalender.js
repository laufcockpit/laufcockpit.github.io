/* Bereich Kalender: Wochenraster (breit), eine Woche bildschirmfüllend (Handy quer) oder Mini-Monat mit Wochenliste (Handy hochkant), Ziehen mit der Maus. */
import { addDays, DAY, de, dLong, dShort, isoWeek, MON, monday, MONL, parse, TAGN, todayIso } from '../datum.js';
import { beschreibe, laeufeNachTag, ohneLinks, stunden, tagBild, ueblich, werte, wochenBild, wochenSoll, zeilenName, zeilenTyp, zeilenZahl, zusatz } from '../planung.js';
import { statt } from './bogen.js';
import { openBericht } from './bericht.js';
import { dataBtn, laufBtn } from './daten.js';
import { $, $$, breit, flach, h, icon, motion, topbar, zeichen } from './dom.js';
import { openImport } from './einfuegen.js';
import { legeAuf } from './einheit.js';
import { R_, render } from './rahmen.js';
import { frisch, openTag, openWoche } from './tagbogen.js';

const ANSICHT_KEY = 'laufcockpit.kalender', ANSICHTEN = [['woche', 'Woche'], ['sechs', '6 Wochen'], ['monat', 'Monat']];
let ansicht = 'sechs'; try { const a = localStorage.getItem(ANSICHT_KEY); if (ANSICHTEN.some(([k]) => k === a)) ansicht = a; } catch (e) {}
const anker = () => R_.kal.anker || monday(todayIso());
const monatVon = (mo) => addDays(mo, 3).slice(0, 7);   // Monat, zu dem eine Woche gehört
const wochenIn = (ym) => { const L = []; for (let k = monday(ym + '-01'); k.slice(0, 7) <= ym; k = addDays(k, 7)) L.push(k); return L; };
const monatPlus = (ym, n) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const spanne = (a, b) => { const x = parse(a), y = parse(b); return x.getUTCDate() + '. ' + (x.getUTCMonth() !== y.getUTCMonth() ? MON[x.getUTCMonth()] + ' ' : '') + 'bis ' + y.getUTCDate() + '. ' + MON[y.getUTCMonth()] + (y.getUTCFullYear() !== parse(todayIso()).getUTCFullYear() ? ' ' + y.getUTCFullYear() : ''); };

// Blättern: Woche und Handy quer um 1, sechs Wochen um 3 (die Hälfte bleibt als Anschluss stehen), Monat um 1
let richtung = null;
function blaettern(n) {
  const cur = monday(todayIso());
  if (flach()) R_.kal.anker = addDays(anker(), 7 * n);
  else if (ansicht === 'monat' || !breit()) { const ym = monatPlus(monatVon(anker()), n); R_.kal.anker = monatVon(cur) === ym ? cur : wochenIn(ym).find((w) => monatVon(w) === ym); }
  else R_.kal.anker = addDays(anker(), 7 * n * (ansicht === 'sechs' ? 3 : 1));
  R_.kal.mehr = 0; richtung = n > 0 ? 'vor' : 'zurueck'; render();
}
function rolle(n) { R_.kal.anker = addDays(anker(), 7 * n); R_.kal.mehr = 0; richtung = n > 0 ? 'vor' : 'zurueck'; render(); }
const sollKm = (B) => (B.aktuell ? wochenSoll(B).km : B.kmSoll);   // laufende Woche: derselbe Wert wie auf Heute
export function zuHeute() { const war = anker(), c = monday(todayIso()); R_.kal.anker = null; R_.kal.mehr = 0; richtung = war === c ? null : war < c ? 'vor' : 'zurueck'; render(); }
function setzeAnsicht(a) { ansicht = a; try { localStorage.setItem(ANSICHT_KEY, a); } catch (e) {} richtung = 'wechsel'; render(); }

// Tastaturkürzel im Kalender (js/ui/darstellung.js). Ergebnis: Taste verbraucht?
export function kalenderTaste(k) {
  if (R_.view !== 'kalender') return false;
  const tu = { j: () => blaettern(-1), k: () => blaettern(1), t: zuHeute, w: () => setzeAnsicht('woche'), s: () => setzeAnsicht('sechs'), m: () => setzeAnsicht('monat') }[k];
  if (!tu) return false; tu(); return true;
}
export function renderKalender(R) {
  const K = { t: todayIso(), L: laeufeNachTag(R), T: ueblich(R) };
  const form = flach() ? 'quer' : breit() ? 'raster' : 'liste', gedreht = R_.kal.form !== form; R_.kal.form = form;
  if (form === 'raster') raster(K); else if (form === 'quer') quer(K); else handy(K);
  richtung = null;
  // Beim Öffnen und nach dem Drehen: die gewählte Woche in Sicht holen
  if (gedreht) requestAnimationFrame(() => { const w = $('#v-kalender .kw[data-woche="' + anker() + '"]'); window.scrollTo(0, w && w.getBoundingClientRect().bottom + scrollY > innerHeight ? Math.max(0, w.getBoundingClientRect().top + scrollY - 28) : 0); });
}
const zeige = (D, o) => { R_.kal.tag = D; markiere(); openTag(D, o); };
export function markiere() { $$('#v-kalender [data-tag]').forEach((e) => { e.classList.toggle('wahl', e.dataset.tag === R_.kal.tag); }); }

// ---- Zeilen ----
const STAT = { entfallen: 'entfiel', offen: 'offen' };
export function zeile(z, o = {}) {
  const name = zeilenName(z), zahl = zeilenZahl(z), plus = z.status === 'ungeplant' && o.plan;
  if (z.status === 'frei') return h('span', { class: 'frei', text: 'Frei' });
  return h('div', { class: 'ez ez-' + z.status + (z.u && z.u.art !== 'lauf' ? ' ez-neben' : '') + (z.u && frisch.id === z.u.id ? ' frisch' : ''), 'data-id': z.u ? z.u.id : null, 'data-lauf': z.r ? z.r.id : null, title: name },
    zeichen(zeilenTyp(z)), h('span', { class: 'en' }, plus ? h('span', { class: 'plus', text: '+ ' }) : null, h('span', { class: 'et', text: name })),
    STAT[z.status] ? h('span', { class: 'es', text: STAT[z.status] }) : zahl ? h('span', { class: 'ek' }, zahl, o.km && z.r && z.r.km ? h('small', { text: ' km' }) : null) : z.status === 'erledigt' ? icon('haken', 'eh') : null);
}
/* Tageskarte für Wochenbahn und Handy quer: die Haupteinheit groß mit Zahl, Name und Inhalt, weitere darunter als Zeilen.
   o.werte: bei gelaufenen Einheiten Pace, Puls, RPE und Notiz dazu, bei geplanten der Ablauf, so weit er passt */
export function tagKarten(T, W, o = {}) {
  if (!T.zeilen.length) return [];
  const lauf = (z) => !!z.r || (z.u && z.u.art === 'lauf'), haupt = T.zeilen.find((z) => lauf(z) && z.status !== 'entfallen') || T.zeilen[0], rest = T.zeilen.filter((z) => z !== haupt), viele = o.viele || 2;
  if (haupt.status === 'frei') return [h('span', { class: 'frei', text: 'Frei' })];
  return [karte(haupt, W, o), rest.slice(0, viele).map((z) => zeile(z, { plan: W.plan })), rest.length > viele ? h('span', { class: 'bm', text: '+' + (rest.length - viele) }) : null].flat().filter(Boolean);
}
function karte(z, W, o) {
  const zahl = zeilenZahl(z), x = zusatz(z), w = o.werte ? werte(z.r) : [];
  const mehr = !o.werte ? '' : z.r ? z.r.notiz || '' : z.u && z.u.details && z.status !== 'erledigt' ? ohneLinks(z.u.details) : '';
  return h('span', { class: 'ka ez-' + z.status + (z.u && frisch.id === z.u.id ? ' frisch' : ''), 'data-id': z.u ? z.u.id : null, 'data-lauf': z.r ? z.r.id : null },
    h('span', { class: 'kao' }, zeichen(zeilenTyp(z)), STAT[z.status] ? h('span', { class: 'es', text: STAT[z.status] }) : zahl ? h('span', { class: 'kaz' }, zahl, z.r && z.r.km ? h('small', { text: ' km' }) : null) : z.status === 'erledigt' ? icon('haken', 'eh') : null),
    h('span', { class: 'kan', text: (z.status === 'ungeplant' && W.plan ? '+ ' : '') + zeilenName(z) }), x ? h('span', { class: 'kax', text: x }) : null, w.length ? h('span', { class: 'kaw' }, w.map((t) => h('span', { text: t }))) : null, mehr ? h('span', { class: 'kad' }, mehr.split(/\n+/).map((t) => t.replace(/^\s*[-•]\s*/, '').trim()).filter(Boolean).map((t) => h('span', { text: t }))) : null);
}
const klickZiel = (e) => { const x = e.target.closest && e.target.closest('.ez,.ka'); return x ? { id: x.dataset.id || null, lauf: x.dataset.lauf || null } : {}; };

// ---- Raster ----
function raster(K) {
  const mo = anker(), cur = monday(K.t), ym = monatVon(mo);
  const W = ansicht === 'woche' ? [mo] : ansicht === 'monat' ? wochenIn(ym) : [0, 1, 2, 3, 4, 5].map((i) => addDays(mo, 7 * (i - 3)));
  const sub = ansicht === 'monat' ? MONL[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4) : (ansicht === 'woche' ? 'Woche ' + isoWeek(mo) + ', ' : '') + spanne(W[0], addDays(W[W.length - 1], 6));
  const nav = h('div', { class: 'knav' },
    h('button', { class: 'qbtn', type: 'button', 'aria-label': 'Früher', onclick: () => blaettern(-1) }, icon('links')),
    h('button', { class: 'btn sec', type: 'button', 'aria-label': 'Zu heute', onclick: zuHeute }, 'Heute'),
    h('button', { class: 'qbtn', type: 'button', 'aria-label': 'Später', onclick: () => blaettern(1) }, icon('rechts')));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Ansicht' }, ANSICHTEN.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(k === ansicht), onclick: () => setzeAnsicht(k) }, n)));
  const root = h('div', { class: 'screen kal kal-' + ansicht }, topbar('kalender', 'Kalender', sub, nav, seg, laufBtn()));
  const fokus = R_.kal.tag && R_.kal.tag >= W[0] && R_.kal.tag <= addDays(W[W.length - 1], 6) ? R_.kal.tag : W.includes(cur) ? K.t : W[0];
  const g = h('div', { class: 'kg' + (richtung ? ' g-' + richtung : ''), role: 'grid', 'aria-label': 'Kalender, ' + sub });
  g.append(h('div', { class: 'kw kopf', role: 'row' }, TAGN.map((n) => h('span', { role: 'columnheader', text: n })), h('span', { role: 'columnheader', text: 'Woche' })));
  W.forEach((w) => { const B = wochenBild(w, K.L, K.T, K.t); g.append(h('div', { class: 'kw' + (B.aktuell ? ' jetzt' : ''), role: 'row', 'data-woche': w }, B.tage.map((T) => zelle(T, B, K, fokus, ansicht === 'monat' && T.D.slice(0, 7) !== ym, w === W[0] || w === mo ? w : null)), wochenSpalte(B))); });
  g.addEventListener('click', (e) => { if (gezogen) return; const c = e.target.closest('.kt'); if (c) statt(() => zeige(c.dataset.tag, klickZiel(e))); });
  g.addEventListener('keydown', tasten);
  root.append(g, h('div', { class: 'kfuss' }, legende(), h('div', { class: 'kakt' }, h('button', { class: 'link', type: 'button', onclick: () => openBericht(W.includes(cur) ? cur : mo) }, icon('copy'), 'Woche an Claude'), h('button', { class: 'link', type: 'button', onclick: () => openImport('') }, icon('paste'), 'Von Claude einfügen'))));
  $('#v-kalender').replaceChildren(root); markiere();
  ziehbar(g); radRolle(g);
}
function zelle(T, W, K, fokus, fremd, erster) {
  const D = T.D, d = parse(D), heute = D === K.t, viele = ansicht === 'woche' ? 9 : 3, mehr = T.zeilen.length - viele;
  const zahl = (d.getUTCDate() === 1 || D === erster ? d.getUTCDate() + ' ' + MON[d.getUTCMonth()] : String(d.getUTCDate()));
  return h('div', { class: 'kt' + (heute ? ' heute' : '') + (fremd ? ' fremd' : ''), role: 'gridcell', tabindex: D === fokus ? '0' : '-1', 'data-tag': D, 'data-fk': 'kt-' + D, 'aria-current': heute ? 'date' : null, 'aria-label': dLong(D) + (heute ? ', heute' : '') + ': ' + beschreibe(T) },
    h('div', { class: 'kd', 'aria-hidden': 'true' }, h('b', { text: heute ? 'Heute, ' + d.getUTCDate() + '.' : zahl }), T.konflikt ? h('span', { class: 'kk', title: 'Zwei Fassungen', text: '!' }) : null, mehr > 0 ? h('span', { class: 'km', text: '+' + mehr }) : null),
    h('div', { class: 'kz', 'aria-hidden': 'true' }, T.zeilen.slice(0, viele).map((z) => (ansicht === 'woche' ? grosseZeile(z, W) : zeile(z, { plan: W.plan })))));
}
// Wochenansicht: mehr Platz je Einheit, deshalb Titel und Ablauf dazu
function grosseZeile(z, W) {
  const e = zeile(z, { plan: W.plan, km: true }); if (z.status === 'frei' || !z.u) return e;
  const titel = z.u.titel && z.u.titel !== zeilenName(z) ? z.u.titel : '', mehr = ohneLinks(z.u.details);
  return titel || mehr ? h('div', { class: 'eg' }, e, titel ? h('p', { class: 'egt', text: titel }) : null, mehr ? h('p', { class: 'egd', text: mehr }) : null) : e;
}
export function wochenZahlen(B) {
  const laeufe = B.laufSoll ? (B.zukunft ? B.laufSoll + (B.laufSoll === 1 ? ' Lauf' : ' Läufe') : B.laufIst + '/' + B.laufSoll + ' Läufe' + (B.plus ? ' +' + B.plus : '')) : B.laeufe ? B.laeufe + (B.laeufe === 1 ? ' Lauf' : ' Läufe') : '';
  const gym = B.gymSoll ? (B.zukunft ? B.gymSoll + ' Gym' : B.gymIst + '/' + B.gymSoll + ' Gym') : '';
  return { laeufe, gym };
}
function wochenSpalte(B) {
  const { laeufe, gym } = wochenZahlen(B), leer = B.zukunft && !B.plan, anteil = sollKm(B) ? Math.min(1, B.km / sollKm(B)) : null;
  return h('div', { class: 'ks', role: 'gridcell' }, h('button', { type: 'button', class: 'ksb', 'data-fk': 'ks-' + B.mo, 'aria-label': 'Woche ' + isoWeek(B.mo) + ' ab ' + dShort(B.mo) + ': ' + (B.zukunft ? (B.min ? stunden(B.min) + ' Laufen geplant' : 'geplant') : de(B.km, 1) + ' Kilometer' + (sollKm(B) ? ' von etwa ' + Math.round(sollKm(B)) : '')) + (laeufe ? ', ' + laeufe : '') + (gym ? ', ' + gym : ''), onclick: () => statt(() => openWoche(B.mo)) },
    leer ? h('span', { class: 'kl', text: 'Kein Plan' }) : h('span', { class: 'kkm' }, B.zukunft ? (B.min ? stunden(B.min) : 'Plan') : de(B.km, 1), B.zukunft ? null : h('small', { text: ' km' })),
    laeufe ? h('span', { class: 'kl', text: laeufe }) : null, gym ? h('span', { class: 'kl', text: gym }) : null, B.zukunft && !leer ? h('span', { class: 'kl', text: 'geplant' }) : null,
    anteil != null && !B.zukunft ? h('span', { class: 'kbar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.round(anteil * 100) + '%' })) : null));
}
const legende = () => h('div', { class: 'klegende' }, [['Locker', 'Locker'], ['Long', 'Long Run'], ['Qualität', 'Qualität'], ['gym', 'Gym']].map(([k, n]) => h('span', null, zeichen(k), n)), h('span', null, h('i', { class: 'mu erl' }), 'erledigt'), h('span', null, h('i', { class: 'mu gep' }), 'geplant'), h('span', { text: '+ ungeplant' }));

function tasten(e) {
  const c = e.target.closest && e.target.closest('.kt'); if (!c || e.target !== c) return;
  const D = c.dataset.tag, weg = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); statt(() => zeige(D)); return; }
  if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); blaettern(e.key === 'PageUp' ? -1 : 1); const x = $('#v-kalender .kt[tabindex="0"]'); if (x) x.focus(); return; }
  if (!weg) return; e.preventDefault();
  const Z = addDays(D, weg); let ziel = $('#v-kalender .kt[data-tag="' + Z + '"]');
  if (!ziel) { if (ansicht === 'monat') blaettern(weg > 0 ? 1 : -1); else rolle(weg > 0 ? 1 : -1); ziel = $('#v-kalender .kt[data-tag="' + Z + '"]'); }
  if (ziel) { $$('#v-kalender .kt[tabindex="0"]').forEach((x) => x.setAttribute('tabindex', '-1')); ziel.setAttribute('tabindex', '0'); ziel.focus(); }
}
// Mausrad blättert wochenweise, solange die Seite selbst nichts zu scrollen hat
let radZeit = 0;
function radRolle(g) {
  g.addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaY) < 8 || document.documentElement.scrollHeight > innerHeight + 4) return;
    e.preventDefault(); if (Date.now() - radZeit < 140) return; radZeit = Date.now(); if (ansicht === 'monat') blaettern(e.deltaY > 0 ? 1 : -1); else rolle(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
}

// ---- Ziehen mit Maus oder Stift ----
let gezogen = false;
function ziehbar(g) {
  g.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.ez'); if (e.button || e.pointerType === 'touch' || !c || !c.dataset.id || c.dataset.lauf || !c.matches('.ez-geplant,.ez-offen')) return;
    const von = c.closest('.kt').dataset.tag, x0 = e.clientX, y0 = e.clientY, b = c.getBoundingClientRect(); let geist = null, ziel = null;
    const mitte = (ev) => { const t = document.elementFromPoint(ev.clientX, ev.clientY), k = t && t.closest && t.closest('.kt'); return k && k.dataset.tag >= todayIso() && k.dataset.tag !== von ? k : null; };
    const zieh = (ev) => {
      if (!geist) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; geist = c.cloneNode(true); geist.classList.add('geist'); geist.style.width = b.width + 'px'; document.body.append(geist); c.classList.add('fort'); document.body.classList.add('zieht'); gezogen = true; }
      geist.style.transform = 'translate(' + (b.left + ev.clientX - x0) + 'px,' + (b.top + ev.clientY - y0) + 'px)';
      const k = mitte(ev); if (k !== ziel) { if (ziel) ziel.classList.remove('ziel'); ziel = k; if (k) k.classList.add('ziel'); }
    };
    const ende = (ev) => {
      ['pointermove', 'pointerup', 'pointercancel'].forEach((n, i) => window.removeEventListener(n, [zieh, ende, ende][i])); window.removeEventListener('keydown', esc, true);
      if (!geist) return; setTimeout(() => { gezogen = false; }, 0); document.body.classList.remove('zieht'); if (ziel) ziel.classList.remove('ziel');
      const los = ev.type === 'pointerup' ? ziel : null, raus = () => { geist.remove(); c.classList.remove('fort'); };
      const platz = los ? $('.kz', los).getBoundingClientRect() : b, tun = () => { raus(); if (los) statt(() => legeAuf(c.dataset.id, von, los.dataset.tag)); };
      if (!motion()) { tun(); return; }
      geist.style.transition = 'transform .16s cubic-bezier(.23,1,.32,1)'; geist.style.transform = 'translate(' + platz.left + 'px,' + platz.top + 'px)'; setTimeout(tun, 165);
    };
    const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); ende(ev); } };
    window.addEventListener('pointermove', zieh); window.addEventListener('pointerup', ende); window.addEventListener('pointercancel', ende); window.addEventListener('keydown', esc, true);
    e.preventDefault();
  });
}

// Waagerecht wischen blättert
function wischen(el) {
  let x = null, y = 0;
  el.addEventListener('touchstart', (e) => { x = e.touches.length === 1 ? e.touches[0].clientX : null; y = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', (e) => { if (x == null) return; const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; x = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) blaettern(dx < 0 ? 1 : -1); }, { passive: true });
}

// ---- Handy quer: eine Woche ----
const wochenName = (w, t) => { const off = Math.round((+parse(w) - +parse(monday(t))) / (7 * DAY)); return off === 0 ? 'Diese Woche' : off === 1 ? 'Nächste Woche' : off === -1 ? 'Letzte Woche' : spanne(w, addDays(w, 6)); };
function quer(K) {
  const mo = anker(), B = wochenBild(mo, K.L, K.T, K.t), { laeufe, gym } = wochenZahlen(B), name = wochenName(mo, K.t), sp = spanne(mo, addDays(mo, 6));
  const km = B.zukunft ? (B.min ? stunden(B.min) + ' geplant' : B.plan ? '' : 'Kein Plan') : null;
  const summe = h('button', { type: 'button', class: 'qs', 'data-fk': 'qs', 'aria-label': 'Woche im Überblick: ' + (km || de(B.km, 1) + ' Kilometer' + (sollKm(B) ? ' von etwa ' + Math.round(sollKm(B)) : '')) + (laeufe ? ', ' + laeufe : '') + (gym ? ', ' + gym : ''), onclick: () => statt(() => openWoche(mo)) },
    km != null ? h('b', { text: km }) : h('b', null, de(B.km, 1), h('small', { text: (sollKm(B) ? ' von ' + Math.round(sollKm(B)) : '') + ' km' })), laeufe ? h('span', { text: laeufe }) : null, gym ? h('span', { text: gym }) : null);
  const nav = h('div', { class: 'knav' }, h('button', { class: 'qbtn', type: 'button', 'aria-label': 'Vorige Woche', onclick: () => blaettern(-1) }, icon('links')), B.aktuell ? null : h('button', { class: 'btn sec', type: 'button', 'aria-label': 'Zu heute', onclick: zuHeute }, 'Heute'), h('button', { class: 'qbtn', type: 'button', 'aria-label': 'Nächste Woche', onclick: () => blaettern(1) }, icon('rechts')));
  const tage = h('div', { class: 'qw' + (B.aktuell ? ' jetzt' : '') + (richtung ? ' q-' + richtung : ''), role: 'group', 'aria-label': name }, B.tage.map((T, i) => h('button', { type: 'button', class: 'bl' + (T.D === K.t ? ' heute' : ''), 'data-tag': T.D, 'data-fk': 'qt-' + T.D, 'aria-current': T.D === K.t ? 'date' : null, 'aria-label': dLong(T.D) + (T.D === K.t ? ', heute' : '') + ': ' + beschreibe(T), onclick: (e) => { const o = klickZiel(e); statt(() => zeige(T.D, o)); } },
    h('span', { class: 'bd', 'aria-hidden': 'true' }, h('b', { text: TAGN[i] }), T.konflikt ? h('span', { class: 'kk', text: '!' }) : null, h('span', { text: +T.D.slice(8) + '.' })), h('span', { class: 'kz', 'aria-hidden': 'true' }, tagKarten(T, B, { werte: true })))));
  wischen(tage);
  $('#v-kalender').replaceChildren(h('div', { class: 'screen kal kal-quer' }, topbar('kalender', name, name === sp ? 'KW ' + isoWeek(mo) : sp, summe, nav, laufBtn()), tage)); markiere();
}

// ---- Handy hochkant ----
function handy(K) {
  const mo = anker(), cur = monday(K.t), ym = monatVon(mo);
  const root = h('div', { class: 'screen kal kal-handy' }, topbar('kalender', MONL[+ym.slice(5) - 1] + (ym.slice(0, 4) !== K.t.slice(0, 4) ? ' ' + ym.slice(0, 4) : ''), null, laufBtn(), dataBtn()));
  const mini = h('section', { class: 'mini' + (richtung ? ' g-' + richtung : ''), 'aria-label': 'Monatsübersicht' });
  mini.append(h('div', { class: 'mkopf' }, h('button', { class: 'qbtn', type: 'button', 'aria-label': 'Voriger Monat', onclick: () => blaettern(-1) }, icon('links')), h('button', { class: 'link', type: 'button', onclick: zuHeute }, 'Heute'), h('button', { class: 'qbtn', type: 'button', 'aria-label': 'Nächster Monat', onclick: () => blaettern(1) }, icon('rechts'))),
    h('div', { class: 'mw kopf', 'aria-hidden': 'true' }, TAGN.map((n) => h('span', { text: n }))));
  wochenIn(ym).forEach((w) => mini.append(h('div', { class: 'mw' + (w === cur ? ' jetzt' : '') + (w === mo ? ' an' : '') }, [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const D = addDays(w, i), T = tagBild(D, K.L, K.t), runs = T.zeilen.filter((z) => (z.r || z.u.art === 'lauf') && z.status !== 'entfallen').slice(0, 3);
    return h('button', { type: 'button', class: 'mt' + (D === K.t ? ' heute' : '') + (D.slice(0, 7) !== ym ? ' fremd' : ''), 'data-tag': D, 'aria-current': D === K.t ? 'date' : null, 'aria-label': dLong(D) + ': ' + beschreibe(T), onclick: () => { R_.kal.anker = w; R_.kal.tag = D; R_.kal.mehr = 0; render(); const z = $('#kl-' + D); if (z) z.scrollIntoView({ block: 'center', behavior: motion() ? 'smooth' : 'auto' }); } },
      h('b', { text: +D.slice(8) }), h('span', { class: 'mz' }, runs.map((z) => h('i', { class: 'fm f-' + zeilenTyp(z) + (z.r ? '' : ' hohl') }))));
  }))));
  wischen(mini);
  const liste = h('div', { class: 'kliste' });
  const n = 4 + (R_.kal.mehr || 0); for (let i = 0; i < n; i++) liste.append(wochenKarte(addDays(mo, 7 * i), K));
  const ende = h('div', { class: 'kende', 'aria-hidden': 'true' });
  root.append(mini, h('div', { class: 'kakt' }, h('button', { class: 'link', type: 'button', onclick: () => openBericht(mo) }, icon('copy'), 'Woche an Claude'), h('button', { class: 'link', type: 'button', onclick: () => openImport('') }, icon('paste'), 'Von Claude einfügen')), liste, ende);
  $('#v-kalender').replaceChildren(root); markiere();
  if ('IntersectionObserver' in window) { if (handy.io) handy.io.disconnect(); handy.io = new IntersectionObserver((E) => { if (!E.some((x) => x.isIntersecting) || R_.kal.mehr > 100) return; for (let i = 0; i < 3; i++) liste.append(wochenKarte(addDays(mo, 7 * (4 + R_.kal.mehr++)), K)); markiere(); handy.io.unobserve(ende); handy.io.observe(ende); }, { rootMargin: '400px' }); handy.io.observe(ende); }
}
function wochenKarte(w, K) {
  const B = wochenBild(w, K.L, K.T, K.t), off = Math.round((+parse(w) - +parse(monday(K.t))) / (7 * DAY));
  const name = wochenName(w, K.t);
  const rechts = B.zukunft ? (B.min ? stunden(B.min) + ' geplant' : B.plan ? 'geplant' : 'Kein Plan') : de(B.km, 1) + (sollKm(B) ? ' von ca. ' + Math.round(sollKm(B)) + ' km' : ' km');
  // Leere Woche: eine Zeile mit sieben Tagen statt sieben leerer Zeilen. Jeder Tag lässt sich weiter antippen.
  if (off !== 0 && B.tage.every((T) => !T.zeilen.length && !T.konflikt)) return h('section', { class: 'wk leer', 'aria-label': name },
    h('button', { class: 'wkh', type: 'button', onclick: () => openWoche(w) }, h('b', { text: name }), h('span', { class: 'wkr', text: rechts })),
    h('div', { class: 'wl7' }, B.tage.map((T, i) => h('button', { type: 'button', id: 'kl-' + T.D, 'data-tag': T.D, 'aria-label': dLong(T.D) + ': ' + beschreibe(T), onclick: () => zeige(T.D, {}) }, h('span', { text: TAGN[i] }), h('b', { text: +T.D.slice(8) })))));
  return h('section', { class: 'wk' + (off === 0 ? ' jetzt' : ''), 'aria-label': name },
    h('button', { class: 'wkh', type: 'button', onclick: () => openWoche(w) }, h('b', { text: name }), h('span', { class: 'wkr', text: rechts })),
    B.tage.map((T) => { const d = parse(T.D);
      return h('button', { type: 'button', class: 'wt' + (T.D === K.t ? ' heute' : ''), id: 'kl-' + T.D, 'data-tag': T.D, 'aria-label': dLong(T.D) + (T.D === K.t ? ', heute' : '') + ': ' + beschreibe(T), onclick: (e) => zeige(T.D, klickZiel(e)) },
        h('span', { class: 'wd', 'aria-hidden': 'true' }, h('b', { text: TAGN[(d.getUTCDay() + 6) % 7] }), h('span', { text: d.getUTCDate() + '.' })),
        h('span', { class: 'wz', 'aria-hidden': 'true' }, T.konflikt ? h('span', { class: 'es kk', text: 'zwei Fassungen' }) : null, T.zeilen.length ? T.zeilen.map((z) => zeile(z, { plan: B.plan, km: true })) : h('span', { class: 'frei leer', text: '–' }))); }));
}
