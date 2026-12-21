/* Rahmen: Bereiche wechseln, neu zeichnen, Tageswechsel, unlesbarer Speicher. */
import { DAY, monday, parse, todayIso } from '../datum.js';
import { runs } from '../modell.js';
import { leeren, persist, Z } from '../store.js';
import { B } from './bogen.js';
import { $, $$, h, saveFile, toast, topbar } from './dom.js';
import { runSync } from './geraete.js';
import { renderHeute } from './heute.js';
import { renderKoerper } from './koerper.js';
import { openRun } from './lauf.js';
import { renderTraining } from './training.js';
import { renderVerlauf } from './verlauf.js';
import { renderZiel } from './ziel.js';

export const VIEWS = ['heute', 'training', 'koerper', 'ziel', 'verlauf'];
export const R_ = { openDays: new Set(), wk: 0, view: 'heute', train: 'umfang', verlaufFilter: 'Alle', zielSel: null, strecke: null, rpSel: null };
export function go(v) {
  if (!VIEWS.includes(v)) v = 'heute';
  R_.view = v;
  VIEWS.forEach((n) => $('#v-' + n).classList.toggle('on', n === v));
  $$('.nav [data-go]').forEach((b) => { if (b.dataset.go === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (location.hash !== '#' + v) history.replaceState(history.state, '', '#' + v);
  render();
  window.scrollTo(0, 0);
}
$$('.nav [data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
$('#fab').addEventListener('click', () => openRun(null));

export function render() {
  const v = R_.view;
  $('#fab').hidden = !!Z.gesperrt;
  if (Z.gesperrt) { renderGesperrt(v); return; }
  const R = runs();
  try {
    if (v === 'heute') renderHeute(R);
    else if (v === 'training') renderTraining(R);
    else if (v === 'koerper') renderKoerper(R);
    else if (v === 'ziel') renderZiel(R);
    else renderVerlauf(R);
  } catch (e) { console.error(e); $('#v-' + v).replaceChildren(h('div', { class: 'screen' }, h('p', { class: 'empty', text: 'Beim Anzeigen ist ein Fehler aufgetreten: ' + e.message }))); }
}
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
  dayShown = t;
  if (B.offen) B.stale = true; else render();
  return true;
}
setInterval(checkDay, 20000);
window.addEventListener('focus', checkDay); window.addEventListener('pageshow', checkDay);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkDay(); });
let rzT, lastW = window.innerWidth;
window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - lastW) < 20) return; lastW = window.innerWidth; clearTimeout(rzT); rzT = setTimeout(render, 160); });
