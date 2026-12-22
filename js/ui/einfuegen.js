/* Einfügen: Import-Code und Backup mit Vorschau. */
import { addDays, dNum, plural, TAGN } from '../datum.js';
import { buildImport, decodeCode, wendeAn } from '../import.js';
import { save, Z } from '../store.js';
import { closeSheet, openSheet, statt, wahlEl } from './bogen.js';
import { $, h, tag, toast } from './dom.js';
import { render } from './rahmen.js';

let pending = null;
export function openImport(code) { statt(() => oeffne(code)); }
function oeffne(code) {
  if (Z.gesperrt) { toast('Erst die beschädigten Daten sichern oder neu beginnen.'); return; }
  $('#i-in').hidden = false;
  $('#s-import-t').textContent = 'Von Claude einfügen';
  $('#i-code').value = code || ''; $('#i-err').textContent = ''; $('#i-prev').hidden = true; $('#i-apply').disabled = true; $('#i-apply').hidden = false; $('#i-paste-btn').hidden = !(navigator.clipboard && navigator.clipboard.readText);
  pending = null;
  openSheet($('#s-import'));
  if (code) tryCode();
}
function tryCode() {
  const err = $('#i-err'); err.textContent = ''; $('#i-prev').hidden = true; $('#i-apply').disabled = true; pending = null;
  const raw = $('#i-code').value.trim(); if (!raw) return;
  try { showPreview(decodeCode(raw)); } catch (e) { err.textContent = e.message; }
}
function dayPreview(it, x) {
  const im = pending.backup ? 'Im Backup' : 'Im Code';
  const name = TAGN[x.i] + ' ' + dNum(addDays(it.id, x.i)), line = (v) => (v.t || v.z || (v.d ? 'nur Details' : 'leer')) + (v.z && v.t && x.alt.z !== x.neu.z ? ' (Bahn: ' + v.z + ')' : '');
  if (x.nurSoll && !x.eigen) return h('div', { class: 'vt' }, h('b', { class: 'vd', text: name }), h('div', { class: 'vx' }, h('p', null, line(x.neu)), h('small', { text: pending.backup ? 'gleicher Text, andere Angaben (Zielwerte, Ausfall)' : 'gleicher Text, neue Zielwerte (Dauer, Tempo)' })));
  const fort = x.fort && x.fort.length ? h('small', { class: 'frage', text: (pending.backup ? 'Im Backup von diesem Tag verschoben: ' : 'Von diesem Tag verschoben und bleibt dort: ') + x.fort.join(', ') }) : null;
  if (x.art === 'neu') return h('div', { class: 'vt' }, h('b', { class: 'vd', text: name }), h('div', { class: 'vx' }, h('p', null, line(x.neu)), h('small', { text: 'bisher leer' }), fort));
  return h('div', { class: 'vt' }, h('b', { class: 'vd', text: name }), h('div', { class: 'vx' },
    h('p', null, h('small', { text: 'Bisher' }), line(x.alt)), h('p', null, h('small', { text: im }), line(x.neu)),
    x.nurSoll ? h('small', { text: 'Gleicher Text, aber andere Angaben (Zielwerte, Art oder Ausfall).' }) : null,
    x.alt.d !== x.neu.d ? h('details', null, h('summary', null, 'Details vergleichen'), h('small', { text: 'Bisher' }), h('p', { class: 'kd', text: x.alt.d || 'keine Details' }), h('small', { text: im }), h('p', { class: 'kd', text: x.neu.d || 'keine Details' })) : null,
    fort,
    x.eigen ? h('p', { class: 'frage', text: 'Diesen Tag hast du selbst geändert. Welche Fassung gilt?' }) : null,
    wahlEl(name + ': Welche Fassung gilt?', [['code', pending.backup ? 'Aus dem Backup' : 'Aus dem Code'], ['mein', 'Bisherige behalten']], x.wahl, (v) => { x.wahl = v; paintApply(); })));
}
function paintApply() {
  const b = $('#i-apply'), n = pending.items.filter((it) => it.art !== 'gleich').length;
  const offen = pending.items.flatMap((it) => (it.days || []).filter((x) => !x.wahl).map((x) => TAGN[x.i]));
  $('#i-prev .section-t').textContent = n ? 'Das wird übernommen' : 'Alles davon ist schon da';
  b.disabled = !n || !!offen.length;
  b.textContent = !n ? 'Nichts zu übernehmen' : offen.length ? 'Erst wählen: ' + offen.slice(0, 4).join(', ') + (offen.length > 4 ? ' …' : '') : n === 1 ? 'Übernehmen' : n + ' Einträge übernehmen';
}
export function showPreview(d, backup) {
  const { items, skip } = buildImport(d, backup);
  if (!items.length) { $('#i-err').textContent = skip.length ? 'Nichts davon lässt sich übernehmen. ' + skip.slice(0, 3).join('. ') + '.' : 'Der Code enthält keine Daten, die sich übernehmen lassen.'; return; }
  pending = { items, d, backup };
  const TAGA = { neu: ['neu', 'ok'], ersetzt: ['wird geändert', 'warn'], gleich: ['schon da', ''] };
  const li = (it) => {
    if (it.kind !== 'plan') return h('li', null, h('div', { class: 'vx' }, h('span', { text: it.label }), it.note ? h('small', { text: it.note }) : null), tag(...TAGA[it.art]));
    const gl = it.days.filter((x) => x.art === 'gleich').map((x) => TAGN[x.i]);
    return h('li', { class: 'wk' }, h('div', { class: 'wk-h' }, h('span', { text: it.label }), tag(...TAGA[it.art])), it.days.filter((x) => x.art !== 'gleich').map((x) => dayPreview(it, x)),
      gl.length && it.art !== 'gleich' ? h('small', { text: 'Unverändert: ' + gl.join(', ') }) : null, it.rest.length ? h('small', { text: 'Nicht enthalten, bleibt wie es ist: ' + it.rest.join(', ') }) : null,
      it.leer.length ? h('small', { text: 'Ohne Inhalt, bleibt deshalb stehen: ' + it.leer.join(', ') + '. Leeren geht mit „Frei“.' }) : null);
  };
  // Pläne mit Rückfragen immer zeigen, lange Listen (Backup) sonst kürzen
  const wichtig = items.filter((it) => it.kind === 'plan' && it.days.some((x) => x.art === 'ersetzt')), uebrig = items.filter((it) => !wichtig.includes(it)), kurz = uebrig.slice(0, 40);
  $('#i-list').replaceChildren(...[...wichtig.map(li), ...kurz.map(li), uebrig.length > kurz.length ? h('li', null, h('span', { text: 'und ' + (uebrig.length - kurz.length) + ' weitere' })) : null, skip.length ? h('li', { class: 'wk' }, h('div', { class: 'wk-h' }, h('span', { text: 'Wird nicht übernommen' }), tag(String(skip.length), 'bad')), skip.slice(0, 20).map((x) => h('small', { text: x }))) : null].filter(Boolean));
  $('#i-prev').hidden = false; paintApply();
}
$('#i-code').addEventListener('input', () => { clearTimeout(tryCode.t); tryCode.t = setTimeout(tryCode, 250); });
$('#i-paste-btn').addEventListener('click', async () => { try { $('#i-code').value = await navigator.clipboard.readText(); tryCode(); } catch (e) { $('#i-err').textContent = 'Kein Zugriff auf die Zwischenablage. Füge den Code von Hand ins Feld ein.'; } });
$('#i-apply').addEventListener('click', () => {
  if (!pending) return;
  const { items, d, backup } = pending, n = wendeAn(items);
  if (n == null) { showPreview(d, backup); toast('Die Daten haben sich gerade geändert. Prüf die Vorschau noch einmal.'); return; }
  if (!save()) return;
  pending = null;
  closeSheet($('#s-import')); toast(n ? plural(n, 'Eintrag', 'Einträge') + ' übernommen' : 'Nichts geändert'); render();
});
