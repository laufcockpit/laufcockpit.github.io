/* Wochenplan bearbeiten. */
import { addDays, DAY, dShort, isoWeek, MON, monday, parse, TAGE, todayIso, WTAG } from '../datum.js';
import { ausText, dayEq, setzeTag, textAm, wochenplan } from '../modell.js';
import { save } from '../store.js';
import { ask, basis, closeSheet, isDirty, openSheet, setBasis, statt, wahlEl } from './bogen.js';
import { $, $$, h, toast } from './dom.js';
import { neuZeichnen } from './rahmen.js';

function weekLabel(off, mo) { return off === 0 ? 'Diese Woche' : off === 1 ? 'Nächste Woche' : off === -1 ? 'Letzte Woche' : 'Woche ' + isoWeek(mo); }
function weekRange(mo) { const a = parse(mo), e = parse(addDays(mo, 6)); return a.getUTCDate() + '.' + (a.getUTCMonth() !== e.getUTCMonth() ? ' ' + MON[a.getUTCMonth()] : '') + ' bis ' + e.getUTCDate() + '. ' + MON[e.getUTCMonth()]; }
function weekNav(off, mo, onPrev, onNext, canPrev, canNext, onToday) {
  return h('div', { class: 'weeknav' },
    h('button', { class: 'arrow', type: 'button', 'aria-label': 'Vorherige Woche', disabled: !canPrev, onclick: onPrev }, h('span', { 'aria-hidden': 'true', text: '‹' })),
    h('div', { class: 'wl', 'aria-live': 'polite' }, h('b', { text: weekLabel(off, mo) }), h('span', { text: weekRange(mo) }), off !== 0 && onToday ? h('button', { class: 'link', type: 'button', onclick: onToday }, 'Zur aktuellen Woche') : null),
    h('button', { class: 'arrow', type: 'button', 'aria-label': 'Nächste Woche', disabled: !canNext, onclick: onNext }, h('span', { 'aria-hidden': 'true', text: '›' })));
}
let planWeek = null, planStand = {}, planWahl = {};   // planStand: Tage beim Öffnen; planWahl: Entscheidung bei Konflikten
const growTa = (el) => { el.style.height = 'auto'; el.style.height = Math.max(64, el.scrollHeight + 3) + 'px'; };
export function openPlan(mo) { statt(() => { planWeek = mo; fillPlan(); openSheet($('#s-plan')); requestAnimationFrame(() => $$('.pdtl').forEach(growTa)); }); }
function fillPlan() {
  const cur = monday(todayIso()), off = Math.round((+parse(planWeek) - +parse(cur)) / (7 * DAY));
  const los = (d) => { planWeek = addDays(planWeek, d); fillPlan(); requestAnimationFrame(() => $$('.pdtl').forEach(growTa)); };
  const sw = (d) => { if (!isDirty($('#s-plan'))) { los(d); return; } ask($('#s-plan'), 'Diese Woche hat ungespeicherte Änderungen.', [['Speichern und wechseln', '', () => { if (savePlan()) { toast('Plan gespeichert'); neuZeichnen(); los(d); } }], ['Verwerfen', 'danger', () => los(d)], ['Hier bleiben', 'sec']]); };
  $('#p-week').replaceChildren(weekNav(off, planWeek, () => sw(-7), () => sw(7), off > -520, off < 520, null));
  const { tage: p, details: dt, kurz: kk } = wochenplan(planWeek), lang = (x, n) => String(Math.max(n, (x || '').length));
  planStand = {}; planWahl = {}; TAGE.forEach((k, i) => { planStand[k] = textAm(addDays(planWeek, i)); }); $('#p-err').textContent = '';
  $('#p-days').replaceChildren(...TAGE.map((k, i) => {
    const ta = h('textarea', { id: 'pd-' + k, class: 'pdtl', maxlength: lang(dt[k], 1500), rows: '2', placeholder: 'Details, z. B. Einlaufen, Tempo, Pace, Auslaufen', 'aria-label': 'Details ' + WTAG[(i + 1) % 7] });
    ta.value = dt[k] || ''; ta.addEventListener('input', () => growTa(ta));
    return h('div', { class: 'f pday', id: 'pw-' + k }, h('label', { for: 'p-' + k, text: WTAG[(i + 1) % 7] + ', ' + dShort(addDays(planWeek, i)) }), h('div', { class: 'ptitle' }, h('input', { id: 'p-' + k, type: 'text', maxlength: lang(p[k], 80), value: p[k] || '', placeholder: i === 0 ? 'z. B. Ruhetag' : '' }), h('input', { id: 'pk-' + k, class: 'pkurz', type: 'text', maxlength: lang(kk[k], 40), value: kk[k] || '', placeholder: 'Bahn-Text, z. B. Locker 30′ + Push', 'aria-label': 'Text für die Wochenbahn, z. B. Locker 30′ + Push' })), ta);
  }));
  setBasis($('#s-plan'));
}
// Speichert nur die Tage, die hier geändert wurden. Hat ein anderes Fenster oder der Abgleich denselben Tag geändert, entscheidet der Nutzer.
function savePlan() {
  const war = basis.get($('#s-plan')) || {}, neu = [], offen = [];
  TAGE.forEach((k, i) => {
    const ids = ['p-' + k, 'pk-' + k, 'pd-' + k];
    if (ids.every((id) => $('#' + id).value === war[id])) return;
    const mein = { t: $('#p-' + k).value.trim(), z: $('#pk-' + k).value.trim(), d: $('#pd-' + k).value.trim() }, da = textAm(addDays(planWeek, i));
    // Aus „Frei“ wird eine Einheit, der Bahn-Text blieb stehen: neu bilden, sonst zeigte der Kalender weiter „Frei“
    const art = (v) => (ausText(v)[0] || {}).art; if (mein.z && $('#pk-' + k).value === war['pk-' + k] && mein.t !== war['p-' + k] && ['ruhe', 'notiz'].includes(art({ t: '', z: mein.z })) && ['lauf', 'gym', 'sonst'].includes(art({ t: mein.t }))) mein.z = '';
    if (dayEq(mein, da)) return;
    if (!dayEq(da, planStand[k])) {
      // Die Wahl gilt nur für den gezeigten Stand und, bei „Die andere“, nur solange hier nichts Neues getippt wurde
      const wahl = planWahl[k] && dayEq(planWahl[k].da, da) && (planWahl[k].v === 'mein' || dayEq(planWahl[k].mein, mein)) ? planWahl[k].v : null;
      if (wahl === 'anders') return;
      if (wahl !== 'mein') {
        offen.push(WTAG[(i + 1) % 7]); const host = $('#pw-' + k); const x = $('.konflikt', host); if (x) x.remove();
        host.append(h('div', { class: 'konflikt' }, h('p', null, 'Dieser Tag wurde inzwischen woanders geändert, dort steht: ', h('b', { text: da.t || da.z || 'leer' }), da.d ? h('span', { class: 'kd', text: da.d }) : null), wahlEl('Welche Fassung gilt?', [['mein', 'Meine Fassung'], ['anders', 'Die andere']], null, (v) => { planWahl[k] = { v, da, mein }; $('#p-err').textContent = ''; })));
        return;
      }
    }
    neu.push([addDays(planWeek, i), mein]);
  });
  if (offen.length) { $('#p-err').textContent = 'Wähle zuerst, welche Fassung gilt: ' + offen.join(', ') + '.'; $('.konflikt', $('#s-plan')).scrollIntoView({ block: 'center' }); return false; }
  neu.forEach(([D, v]) => setzeTag(D, v, { eigen: true }));
  return save();
}
$('#f-plan').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!savePlan()) return;
  closeSheet($('#s-plan')); toast('Plan gespeichert'); neuZeichnen();
});
