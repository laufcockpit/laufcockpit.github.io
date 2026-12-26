/* Rahmen: Bereiche wechseln, neu zeichnen, Tageswechsel, unlesbarer Speicher. */
import { DAY, monday, parse, todayIso } from '../datum.js';
import { runs } from '../modell.js';
import { leeren, persist, Z } from '../store.js';
import { renderAnalyse } from './auswertung.js';
import { B, closeSheet, statt, zurueckImBogen } from './bogen.js';
import { openData } from './daten.js';
import { $, $$, h, saveFile, toast, topbar } from './dom.js';
import { runSync } from './geraete.js';
import { renderHeute } from './heute.js';
import { farbeOben } from './himmel.js';
import { renderKalender } from './kalender.js';
import { renderKoerper } from './koerper.js';
import { openRun } from './lauf.js';
import { tagAuffrischen } from './tagbogen.js';
import { renderZiel } from './ziel.js';

export const VIEWS = ['heute', 'kalender', 'analyse', 'koerper', 'ziel'];
const FRUEHER = { training: 'analyse', verlauf: 'analyse' };   // Namen bis Version 16, falls jemand einen alten Link öffnet
export const bereich = (v) => (VIEWS.includes(v) ? v : FRUEHER[v] || null);
export const R_ = { openDays: new Set(), wk: 0, view: 'heute', train: 'umfang', lauf: { filter: 'Alle' }, zielSel: null, strecke: null, rpSel: null, kal: { anker: null, tag: null, mehr: 0 } };
// Zurück-Taste: Vom gewählten Bereich geht es zu „Heute“, von dort aus der App hinaus
let unten = false;
export function go(v, still) {
  if (v === 'verlauf') R_.train = 'laeufe';
  document.title = { heute: 'Heute', kalender: 'Kalender', analyse: 'Analyse', koerper: 'Körper', ziel: 'Ziel' }[bereich(v) || 'heute'] + ' · Lauf-Cockpit';
  v = bereich(v) || 'heute';
  const neu = v !== R_.view; R_.view = v;
  VIEWS.forEach((n) => $('#v-' + n).classList.toggle('on', n === v));
  const an = $('#v-' + v); if (neu || !an.firstChild) { an.classList.add('auftritt'); clearTimeout(go.t); go.t = setTimeout(() => $$('.auftritt').forEach((x) => x.classList.remove('auftritt')), 700); }
  $$('.nav [data-go]').forEach((b) => { if (b.dataset.go === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (!still && location.hash !== '#' + v) {
    const st = history.state || {}, unter = v !== 'heute' || st.unter ? 1 : 0;
    if (neu && !st.unter && !st.sheet && v !== 'heute') history.pushState({ unter }, '', '#' + v); else history.replaceState({ unter }, '', '#' + v);
    if (unter) unten = true;
  }
  if (neu && v === 'kalender') R_.kal.form = null;
  window.scrollTo(0, 0);
  render();
}
// Tippen auf einen Bereich: eine offene Detailspalte schließt dabei. Noch einmal auf denselben Bereich führt an seinen Anfang.
export function geh(v) {
  if (v === R_.view && !B.offen) { if (v === 'kalender') R_.kal = { ...R_.kal, anker: null, tag: null, mehr: 0 }; R_.wk = 0; render(); window.scrollTo(0, 0); return; }
  statt(() => { if (v === R_.view) { closeSheet(B.offen); return; } if (B.offen) closeSheet(B.offen, true, true); go(v); });
}
$$('.nav [data-go]').forEach((b) => b.addEventListener('click', () => geh(b.dataset.go)));
$('#nav-daten').addEventListener('click', () => statt(openData));
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.laufneu'); if (b) statt(() => openRun(null)); });
window.addEventListener('popstate', () => {
  if (zurueckImBogen()) return;
  const hash = location.hash.slice(1); if (hash.startsWith('import=')) return;
  const v = bereich(hash) || 'heute', st = history.state || {};
  if (v !== R_.view) { if (!st.unter) unten = false; go(v, true); } else if (!st.unter && unten) { unten = false; history.back(); }   // zweimal „Heute“ übereinander: gleich weiter
});

// Der Tastaturfokus übersteht das Neuzeichnen: gemerkt wird, was das Element ist, nicht das Element selbst
const merkmal = (e) => e.dataset.fk || e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 80);
export function fokusMerken() {
  const e = document.activeElement; if (!e || e === document.body || !e.closest('.view, .nav')) return null;
  const k = merkmal(e), gleiche = $$(e.tagName, e.closest('.view, .nav')).filter((x) => merkmal(x) === k);
  return { tag: e.tagName, k, n: gleiche.indexOf(e), wo: e.closest('.view') ? '.view.on' : '.nav' };
}
export function fokusZurueck(f) {
  if (!f) return; const e = document.activeElement; if (e && e !== document.body && e.isConnected && merkmal(e) === f.k) return;
  const X = $$(f.wo + ' ' + f.tag).filter((x) => merkmal(x) === f.k), z = X[f.n] || X[0]; if (z) z.focus({ preventScroll: true });
}
export function render() {
  const v = R_.view, f = fokusMerken();
  document.body.classList.toggle('gesperrt', !!Z.gesperrt);
  if (Z.gesperrt) { delete $('#v-heute').dataset.himmel; renderGesperrt(v); farbeOben(); return; }
  const R = runs();
  try {
    if (v === 'heute') renderHeute(R);
    else if (v === 'kalender') renderKalender(R);
    else if (v === 'analyse') renderAnalyse(R);
    else if (v === 'koerper') renderKoerper(R);
    else renderZiel(R);
  } catch (e) { console.error(e); if (v === 'heute') delete $('#v-heute').dataset.himmel; $('#v-' + v).replaceChildren(h('div', { class: 'screen' }, h('p', { class: 'empty', text: 'Beim Anzeigen ist ein Fehler aufgetreten: ' + e.message }))); }
  farbeOben(); fokusZurueck(f);
}
// Daten haben sich geändert: sofort zeichnen, außer ein Dialog verdeckt den Bereich. Die Detailspalte zeichnet sich mit.
export function neuZeichnen() { if (B.offen && B.modal) B.stale = true; else render(); tagAuffrischen(); }
// Speicher unlesbar: nichts überschreiben, erst sichern lassen
function renderGesperrt(v) {
  const sec = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Deine Daten lassen sich nicht lesen' })),
    h('p', { text: Z.gesperrt.raw ? 'Der Speicher auf diesem Gerät ist beschädigt. Die App hat nichts überschrieben und gleicht nichts ab, bis du entscheidest.' : 'Der Browser gibt den Speicher gerade nicht frei. Schließ die App und öffne sie noch einmal.' }));
  if (Z.gesperrt.raw) {
    const neu = h('button', { class: 'btn danger', type: 'button', onclick: () => { if (!neu.dataset.armed) { neu.dataset.armed = '1'; neu.textContent = 'Wirklich neu beginnen?'; return; } neuBeginnen(); } }, 'Neu beginnen');
    sec.append(h('p', { style: 'margin-top:10px', text: 'Sichere zuerst die Datei, sie lässt sich eventuell reparieren. ' + (Z.cfg ? 'Beginnst du danach neu, holt der Geräte-Abgleich deine Daten zurück.' : 'Beginnst du danach neu, kannst du ein Backup laden.') }),
      h('div', { class: 'btnrow', style: 'margin-top:14px' }, h('button', { class: 'btn', type: 'button', onclick: () => saveFile(Z.gesperrt.raw, 'laufcockpit-beschaedigt-' + todayIso() + '.json') }, 'Datei sichern'), neu));
  }
  $('#v-' + v).replaceChildren(h('div', { class: 'screen' }, topbar(v, 'Lauf-Cockpit', 'Daten geschützt'), sec));
}
function neuBeginnen() {
  leeren();
  Z.gesperrt = null; try { persist(); } catch (e) { toast('Speichern fehlgeschlagen.'); }
  render(); if (Z.cfg) runSync(true);
}
// Bleibt die App über Mitternacht offen, wandert die Anzeige mit. Eine von Hand gewählte Woche bleibt stehen.
let dayShown = todayIso();
export function checkDay() {
  const t = todayIso(); if (t === dayShown) return false;
  if (R_.wk) R_.wk -= Math.round((+parse(monday(t)) - +parse(monday(dayShown))) / (7 * DAY));
  if (R_.kal.anker === monday(dayShown)) R_.kal.anker = monday(t);
  dayShown = t;
  neuZeichnen();
  return true;
}
setInterval(checkDay, 20000);
window.addEventListener('focus', checkDay); window.addEventListener('pageshow', checkDay);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkDay(); });
let rzT, lastW = window.innerWidth;
window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - lastW) < 20) return; lastW = window.innerWidth; clearTimeout(rzT); rzT = setTimeout(render, 160); });
