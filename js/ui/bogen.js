/* Dialoge (Bögen): öffnen, schließen, Rückfrage vor dem Verwerfen, Auswahl-Chips.
   Bögen mit der Klasse „spalte“ stehen ab 1200 px als Detailspalte rechts neben dem Inhalt, ohne ihn zu sperren. */
import { $, $$, h, motion } from './dom.js';
import { fokusMerken, fokusZurueck, render } from './rahmen.js';

export const B = { offen: null, modal: true, stale: false, danach: null };   // offener Bogen; stale: danach neu zeichnen; danach: einmalig nach dem Schließen
// Bögen, die sich nicht einfach schließen lassen (laufender Laufmodus): d → { haelt(), frage() }
export const wache = new Map();
const haelt = (d) => { const w = d && wache.get(d); return !!(w && w.haelt()); };
const weit = window.matchMedia('(min-width:1200px)');
export const spalteFrei = () => weit.matches;
const alsSpalte = (d) => weit.matches && d.classList.contains('spalte');
let zurueck = false;   // zurueck: history.back() läuft schon, nicht doppelt auslösen
const zu = new Map();   // laufende Schließ-Animationen
const zuGeht = new Set();   // schließt gerade: Ein zweites Enter oder ein Doppelklick darf darin nichts mehr auslösen
['submit', 'click'].forEach((n) => document.addEventListener(n, (e) => { const d = e.target.closest && e.target.closest('dialog'); if (d && zuGeht.has(d)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true));
const FRAGE = 'Deine Änderungen sind noch nicht gespeichert.';
let rueck = null;      // wohin der Fokus nach dem Schließen gehört
const zeige = (d) => { const sp = alsSpalte(d); if (sp) d.show(); else d.showModal(); B.modal = !sp; document.body.classList.toggle('mit-spalte', sp); };
export function openSheet(d) {
  // Letzte Sicherung: Ein anderer Bogen mit ungespeicherten Eingaben wird nie still ersetzt
  if (B.offen && B.offen !== d && isDirty(B.offen)) { const alt = B.offen; ask(alt, FRAGE, [['Weiter bearbeiten', 'sec'], ['Verwerfen', 'danger', () => { basis.delete(alt); openSheet(d); }]]); return; }
  zuGeht.delete(d);
  const war = d.open && B.offen === d && !d.classList.contains('closing'); clearTimeout(zu.get(d));
  if (!B.offen) rueck = fokusMerken();
  if (B.offen && B.offen !== d) closeSheet(B.offen, true, true, true);
  d.classList.remove('closing');
  if (!d.open) zeige(d);
  B.offen = d;
  if (!war) { const st = { ...(history.state || {}), sheet: d.id }; if (history.state && history.state.sheet) history.replaceState(st, '', location.hash); else history.pushState(st, '', location.hash); }
  const b = $('.sheet-b', d); if (b) b.scrollTop = 0;
}
function fertig(ersetzt) {
  const m = $('#toast'); if (m.parentNode !== document.body) document.body.append(m);
  if (ersetzt) return;
  document.body.classList.remove('mit-spalte'); B.modal = true;
  if (B.stale) { B.stale = false; render(); }
  fokusZurueck(rueck); rueck = null;
  if (B.danach) { const f = B.danach; B.danach = null; f(); }
}
export function closeSheet(d, fromPop, instant, ersetzt) {
  if (!d || !d.open) return;
  basis.delete(d); zuGeht.add(d);
  if (!fromPop && history.state && history.state.sheet) { zurueck = true; history.back(); return; }
  const done = () => { d.classList.remove('closing'); unask(d); const dran = B.offen === d; if (dran) B.offen = null; d.close(); if (dran) fertig(ersetzt); };
  if (instant || !motion()) { done(); return; }
  d.classList.add('closing');
  zu.set(d, setTimeout(done, 200));
}
// Ungespeicherte Eingaben: Stand beim Öffnen merken und vor dem Verwerfen fragen
export const basis = new Map();
export function formVals(root) { const o = {}; $$('input,textarea', root).forEach((e) => { if (e.id) o[e.id] = e.value; }); $$('[data-chips]', root).forEach((g) => { o['c:' + g.dataset.chips] = chipsGet(g.dataset.chips, root); }); return o; }
export const setBasis = (d) => basis.set(d, formVals(d));
export const isDirty = (d) => { if (!d || !basis.has(d)) return false; const a = basis.get(d), b = formVals(d); return Object.keys(b).some((k) => a[k] !== b[k]); };
function unask(d) { const b = $('.ask', d); if (b) b.remove(); const f = $('.sheet-f', d); if (f) f.hidden = false; }
// Nach einer Antwort erscheint die Fußleiste an derselben Stelle: Der zweite Klick eines Doppelklicks darf dort nichts auslösen
let ruhBis = 0;
document.addEventListener('click', (e) => { if (Date.now() < ruhBis && e.target.closest && e.target.closest('.sheet-f')) { e.preventDefault(); e.stopPropagation(); } }, true);
export function ask(d, text, acts) {
  unask(d); const f = $('.sheet-f', d); f.hidden = true;
  const bar = h('div', { class: 'ask', role: 'alertdialog', 'aria-label': text }, h('p', { text }), h('div', { class: 'btnrow' }, acts.map(([t, cls, fn]) => h('button', { class: 'btn ' + cls, type: 'button', onclick: () => { ruhBis = Date.now() + 500; unask(d); if (fn) fn(); } }, t))));
  f.after(bar); $('button', bar).focus();
}
// Schließen mit Rückfrage
export function tryClose(d) {
  if (haelt(d)) { wache.get(d).frage(); return; }
  if (!isDirty(d)) { closeSheet(d); return; }
  ask(d, FRAGE, [['Weiter bearbeiten', 'sec'], ['Verwerfen', 'danger', () => closeSheet(d)]]);
}
// Etwas anderes tun, während ein Bogen offen ist (anderer Tag, anderer Bereich, Import): erst nach ungespeicherten Eingaben fragen
export function statt(then) {
  const d = B.offen;
  if (haelt(d)) { wache.get(d).frage(); return; }
  if (!d || !isDirty(d)) { then(); return; }
  ask(d, FRAGE, [['Weiter bearbeiten', 'sec'], ['Verwerfen', 'danger', () => { basis.delete(d); then(); }]]);
}
// Ergebnis true: Der Zurück-Schritt galt einem Bogen, nicht dem Bereich
export function zurueckImBogen() {
  const selbst = zurueck; zurueck = false;
  const d = B.offen; if (!d) return selbst;
  if (isDirty(d) || haelt(d)) { history.pushState({ ...(history.state || {}), sheet: d.id }, '', location.hash); tryClose(d); } else closeSheet(d, true);
  return true;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && B.offen && !B.modal) { e.preventDefault(); if ($('.ask', B.offen)) return; tryClose(B.offen); } });
// Fenster wird breiter oder schmaler: derselbe Bogen wechselt zwischen Spalte und Dialog, Eingaben bleiben stehen
weit.addEventListener('change', () => { const d = B.offen; if (!d || !d.open || !d.classList.contains('spalte')) return; d.close(); zeige(d); });
window.addEventListener('beforeunload', (e) => { if (isDirty(B.offen)) e.preventDefault(); });
$$('dialog.sheet').forEach((d) => {
  let unten = false;   // nur schließen, wenn der Klick auch außerhalb begonnen hat (nicht beim Markieren von Text)
  d.addEventListener('cancel', (e) => { if (e.target !== d) return; e.preventDefault(); tryClose(d); });
  // Der Browser darf beim zweiten Esc/Zurück ohne Rückfrage schließen: dann mit den Eingaben wieder öffnen
  d.addEventListener('close', () => { if (B.offen !== d || d.open) return; if (isDirty(d) || haelt(d)) { d.showModal(); tryClose(d); } else { B.offen = null; unask(d); if (!zurueck && history.state && history.state.sheet) { zurueck = true; history.back(); } fertig(); } });
  d.addEventListener('pointerdown', (e) => { unten = e.target === d; });
  d.addEventListener('click', (e) => { if (e.target === d && unten) tryClose(d); });
  $$('[data-close]', d).forEach((b) => b.addEventListener('click', () => tryClose(d)));
});

// Chips
export function chipsGet(name, root) { const b = $('[data-chips="' + name + '"] [aria-pressed="true"]', root); return b ? b.dataset.v : null; }
export function chipsSet(name, val, root) { $$('[data-chips="' + name + '"] button', root).forEach((b) => b.setAttribute('aria-pressed', String(val != null && b.dataset.v === String(val)))); }
$$('[data-chips]').forEach((grp) => {
  const single = ['darstellung', 'art', 'ltyp', 'typ', 'ort', 'dist', 'alltag', 'diaet', 'defizit', 'pause'].includes(grp.dataset.chips);
  $$('button', grp).forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') === 'true';
    if (on && single) return;
    $$('button', grp).forEach((x) => x.setAttribute('aria-pressed', 'false'));
    if (!on) b.setAttribute('aria-pressed', 'true');
    grp.dispatchEvent(new Event('change'));
  }); });
});
// Auswahl zwischen zwei Fassungen eines Tages (Import und Plan-Editor)
export function wahlEl(name, opts, val, cb) {
  const box = h('div', { class: 'seg wahl', role: 'group', 'aria-label': name }, opts.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === val), onclick: (e) => { $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); cb(v); } }, t)));
  return box;
}
