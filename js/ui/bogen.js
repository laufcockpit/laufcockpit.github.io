/* Dialoge (Bögen): öffnen, schließen, Rückfrage vor dem Verwerfen, Auswahl-Chips. */
import { $, $$, h, motion } from './dom.js';
import { render } from './rahmen.js';

export const B = { offen: null, stale: false };   // offener Bogen; stale: danach neu zeichnen
let zurueck = false;   // zurueck: history.back() läuft schon, nicht doppelt auslösen
export function openSheet(d) {
  if (B.offen && B.offen !== d) closeSheet(B.offen, true, true);
  d.classList.remove('closing');
  const war = d.open && B.offen === d;
  if (!d.open) d.showModal();
  B.offen = d;
  if (!war) history.pushState({ sheet: d.id }, '', location.hash);
  const b = $('.sheet-b', d); if (b) b.scrollTop = 0;
}
export function closeSheet(d, fromPop, instant) {
  if (!d || !d.open) return;
  basis.delete(d);
  if (!fromPop && history.state && history.state.sheet === d.id) { zurueck = true; history.back(); return; }
  const done = () => { d.classList.remove('closing'); unask(d); if (B.offen === d) B.offen = null; d.close(); if (B.stale && !B.offen) { B.stale = false; render(); } };
  if (instant || !motion()) { done(); return; }
  d.classList.add('closing');
  setTimeout(done, 190);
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
// Schließen mit Rückfrage; then läuft danach (z. B. ein anderer Dialog, der sich öffnen soll)
export function tryClose(d, then) {
  if (!isDirty(d)) { closeSheet(d); if (then) setTimeout(then, 230); return; }
  ask(d, 'Deine Änderungen sind noch nicht gespeichert.', [['Weiter bearbeiten', 'sec'], ['Verwerfen', 'danger', () => { closeSheet(d); if (then) setTimeout(then, 230); }]]);
}
window.addEventListener('popstate', () => {
  zurueck = false;
  const d = B.offen; if (!d) return;
  if (isDirty(d)) { history.pushState({ sheet: d.id }, '', location.hash); tryClose(d); } else closeSheet(d, true);
});
window.addEventListener('beforeunload', (e) => { if (isDirty(B.offen)) e.preventDefault(); });
$$('dialog.sheet').forEach((d) => {
  let unten = false;   // nur schließen, wenn der Klick auch außerhalb begonnen hat (nicht beim Markieren von Text)
  d.addEventListener('cancel', (e) => { if (e.target !== d) return; e.preventDefault(); tryClose(d); });
  // Der Browser darf beim zweiten Esc/Zurück ohne Rückfrage schließen: dann mit den Eingaben wieder öffnen
  d.addEventListener('close', () => { if (B.offen !== d || d.open) return; if (isDirty(d)) { d.showModal(); tryClose(d); } else { B.offen = null; unask(d); if (!zurueck && history.state && history.state.sheet === d.id) { zurueck = true; history.back(); } if (B.stale) { B.stale = false; render(); } } });
  d.addEventListener('pointerdown', (e) => { unten = e.target === d; });
  d.addEventListener('click', (e) => { if (e.target === d && unten) tryClose(d); });
  $$('[data-close]', d).forEach((b) => b.addEventListener('click', () => tryClose(d)));
});

// Chips
export function chipsGet(name, root) { const b = $('[data-chips="' + name + '"] [aria-pressed="true"]', root); return b ? b.dataset.v : null; }
export function chipsSet(name, val, root) { $$('[data-chips="' + name + '"] button', root).forEach((b) => b.setAttribute('aria-pressed', String(val != null && b.dataset.v === String(val)))); }
$$('[data-chips]').forEach((grp) => {
  const single = ['typ', 'ort', 'dist', 'alltag', 'diaet', 'defizit', 'pause'].includes(grp.dataset.chips);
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
