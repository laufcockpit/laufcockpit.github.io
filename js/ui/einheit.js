/* Eine geplante Einheit anlegen, ändern, verschieben, ausfallen lassen. Jede Änderung lässt sich zurücknehmen. */
import { addDays, de, dLong, isDate, monday, num, parse, TAGN, todayIso } from '../datum.js';
import { cleanEinheiten } from '../import.js';
import { aendere, einheitenAm, entferne, falleAus, kurzVon, lege, runs, verschiebe } from '../modell.js';
import { beschreibe, hinweise, laeufeNachTag, nameVon, tagBild, zeilenTyp } from '../planung.js';
import { save } from '../store.js';
import { basis, chipsGet, chipsSet, closeSheet, formVals, openSheet, setBasis, spalteFrei, statt } from './bogen.js';
import { $, h, toast, zeichen } from './dom.js';
import { neuZeichnen } from './rahmen.js';
import { openTag, tagSteht } from './tagbogen.js';

export const kurzTag = (D) => TAGN[(parse(D).getUTCDay() + 6) % 7] + ', ' + parse(D).getUTCDate() + '.' + (parse(D).getUTCMonth() + 1) + '.';
// Speichern, neu zeichnen, melden. rueck: Funktion zum Zurücknehmen aus dem Modell
function melde(rueck, text) {
  if (!rueck) return false;
  if (!save()) { rueck(); neuZeichnen(); return false; }
  neuZeichnen();
  toast(text, { text: 'Rückgängig', fn: () => { if (rueck()) { save(); neuZeichnen(); toast('Zurückgenommen'); } else toast('Der Tag wurde inzwischen geändert. Bitte von Hand anpassen.'); } });
  return true;
}
const reihe = (N) => (N.length > 1 ? N.slice(0, -1).join(', ') + ' und ' + N[N.length - 1] : N[0]);
const finde = (id, D) => einheitenAm(D).find((u) => u.id === id);
const L = () => laeufeNachTag(runs());
// Was am Zieltag im Weg steht: geplante Einheiten, die noch nicht erledigt sind
const belegt = (D) => tagBild(D, L()).zeilen.filter((z) => z.u && z.status === 'geplant' && !['ruhe', 'notiz'].includes(z.u.art)).map((z) => z.u);

// ---- Verschieben ----
function tuVerschieben(u, von, nach, tausch) {
  if (nach < todayIso()) { toast('Dieser Tag ist inzwischen vorbei.'); return; }
  tausch = tausch.filter((x) => finde(x.id, nach));   // inzwischen woandershin gelegt: nicht mitziehen
  const h1 = hinweise([{ u, nach }, ...tausch.map((x) => ({ u: x, nach: von }))], L());
  const ok = melde(verschiebe(u.id, von, nach, tausch.map((x) => x.id)), nameVon(u) + ' ist jetzt am ' + kurzTag(nach) + (tausch.length ? ', dafür ' + reihe(tausch.map(nameVon)) + ' am ' + kurzTag(von) : '') + (h1.length ? ' ' + h1.join(' ') : ''));
  if (ok && spalteFrei() && tagSteht()) openTag(nach, { id: u.id });
}
// Nach dem Ziehen mit der Maus: freier Tag geht sofort, sonst fragt der Bogen
export function legeAuf(id, von, nach) {
  const u = finde(id, von); if (!u || von === nach) return;
  if (belegt(nach).length) openMove(id, von, nach); else tuVerschieben(u, von, nach, []);
}
let mv = null;
export function openMove(id, von, nach) { statt(() => { const u = finde(id, von); if (!u) return; mv = { u, von, nach: nach || null }; paintMove(); openSheet($('#s-move')); }); }
function paintMove() {
  const { u, von, nach } = mv, t = todayIso(), start = [monday(von), monday(t)].sort()[0], ab = start < addDays(monday(t), -7) ? monday(t) : start, M = L();
  $('#mv-t').textContent = nameVon(u) + ' verschieben';
  const tage = h('div', { class: 'mvg', role: 'group', 'aria-label': 'Neuer Tag' }, TAGN.map((n) => h('span', { class: 'mvk', 'aria-hidden': 'true', text: n })), Array.from({ length: 21 }, (_, i) => {
    const D = addDays(ab, i), B = tagBild(D, M);
    return h('button', { type: 'button', class: 'mvd' + (D === von ? ' von' : '') + (D === t ? ' heute' : ''), disabled: D < t || D === von, 'aria-pressed': String(D === nach), 'aria-label': dLong(D) + ': ' + beschreibe(B), onclick: () => { mv.nach = D; paintMove(); const b = $('.mvd[aria-pressed="true"]', $('#s-move')), i = $('.mvinfo', $('#s-move')); if (b) b.focus({ preventScroll: true }); if (i) i.scrollIntoView({ block: 'nearest' }); } },
      h('b', { text: parse(D).getUTCDate() }), h('span', { class: 'mvz' }, B.zeilen.filter((z) => z.status !== 'frei').slice(0, 3).map((z) => h('i', { class: 'fm f-' + zeilenTyp(z) }))));
  }));
  const spaeter = h('div', { class: 'f' }, h('label', { for: 'mv-datum', text: 'Oder ein anderes Datum' }), h('input', { id: 'mv-datum', type: 'date', min: t, value: nach || '', onchange: (e) => { const D = e.target.value; if (isDate(D) && D >= t && D !== von) { mv.nach = D; paintMove(); } } }));
  const teile = [h('p', { class: 'hint', text: 'Bisher am ' + dLong(von) + '.' }), tage, spaeter];
  const fuss = [];
  if (nach) {
    const da = belegt(nach), H = hinweise([{ u, nach }], M);
    teile.push(h('div', { class: 'mvinfo', 'aria-live': 'polite' }, h('b', { text: dLong(nach) }), h('p', { text: da.length ? 'Dort steht schon: ' + da.map(nameVon).join(', ') + '. Tauschen oder zusätzlich?' : 'Der Tag ist frei.' }), H.map((x) => h('p', { class: 'coach', text: x }))));
    if (da.length) fuss.push(h('button', { class: 'btn', type: 'button', onclick: () => los(da) }, 'Tauschen'), h('button', { class: 'btn sec', type: 'button', onclick: () => los([]) }, 'Zusätzlich'));
    else fuss.push(h('button', { class: 'btn', type: 'button', onclick: () => los([]) }, 'Verschieben'));
  } else fuss.push(h('button', { class: 'btn', type: 'button', disabled: true }, 'Tag wählen'));
  $('#mv-b').replaceChildren(...teile); $('#mv-f').replaceChildren(...fuss);
}
function los(tausch) { const { u, von, nach } = mv; closeSheet($('#s-move'), true, true); tuVerschieben(u, von, nach, tausch); }

// ---- Ausfall ----
export const GRUENDE = ['krank', 'müde', 'keine Zeit', 'Beschwerden', 'Wetter'];
export function setzeAusfall(u, D, grund) { melde(falleAus(u.id, D, grund), grund ? nameVon(u) + ' ist als entfallen vermerkt.' : nameVon(u) + ' ist wieder geplant.'); }
export function loesche(u, D) { return melde(entferne(u.id, D), nameVon(u) + ' ist gelöscht.'); }

// ---- Anlegen und ändern ----
const f = $('#f-einheit'); let ed = null;
const artWechsel = () => { const a = chipsGet('art', f); $('#u-typ-f').hidden = a !== 'lauf'; $('#u-min-f').hidden = ['ruhe', 'notiz'].includes(a); };
$('[data-chips="art"]', f).addEventListener('change', artWechsel);
export function openEinheit(D, u, art) { statt(() => oeffne(D, u, art)); }
function oeffne(D, u, art) {
  const k = u ? kurzVon(u) : { label: '', dur: '' }, min = u && u.soll ? u.soll.min : null;
  ed = { D, u, label: k.label, min };
  $('#s-einheit-t').textContent = u ? 'Einheit bearbeiten' : 'Einheit planen'; $('#u-tag').textContent = dLong(D);
  chipsSet('art', u ? u.art : art || 'lauf', f); chipsSet('ltyp', u && u.typ ? u.typ : 'Locker', f);
  const set = (id, v, max) => { const e = $(id); e.maxLength = Math.max(max, (v || '').length); e.value = v || ''; };
  set('#u-titel', u ? u.titel || k.label : '', 80); set('#u-kurz', u && u.kurz ? k.label : '', 30); set('#u-details', u ? u.details : '', 1500);
  $('#u-min').value = min ? de(min, min % 1 ? 1 : 0) : '';
  $('#u-del').hidden = !u; $('#u-err').textContent = ''; artWechsel(); setBasis($('#s-einheit')); openSheet($('#s-einheit'));
}
f.addEventListener('submit', (e) => {
  e.preventDefault(); const err = $('#u-err'); err.textContent = '';
  const { D } = ed, u = ed.u ? finde(ed.u.id, D) : null;   // immer vom aktuellen Stand ausgehen, nicht vom Stand beim Öffnen
  if (ed.u && !u) { err.textContent = 'Diese Einheit wurde inzwischen verschoben oder gelöscht.'; return; }
  const war = basis.get($('#s-einheit')) || {}, jetzt = formVals($('#s-einheit')), neu = (id) => !u || jetzt[id] !== war[id], k0 = u ? kurzVon(u) : null, m0 = u && u.soll && u.soll.min != null ? u.soll.min : null;
  const art = neu('c:art') ? chipsGet('art', f) : u.art, typ = neu('c:ltyp') ? chipsGet('ltyp', f) : u.typ, min = ['ruhe', 'notiz'].includes(art) ? null : neu('u-min') ? num($('#u-min').value) : m0;
  if (Number.isNaN(min) || (min != null && !(min >= 1 && min <= 1440))) { err.textContent = 'Dauer bitte in Minuten, z. B. 45.'; return; }
  const tNeu = neu('u-titel'), kNeu = neu('u-kurz'), dNeu = neu('u-details'), mNeu = min !== m0;
  let titel = tNeu ? $('#u-titel').value.trim() : u.titel || ''; const label = kNeu ? $('#u-kurz').value.trim() : u && u.kurz ? k0.label : '';
  if (!titel && !label) { if (art === 'ruhe') titel = 'Frei'; else { err.textContent = 'Gib der Einheit einen Titel, z. B. Locker 45 min.'; return; } }
  const soll = { ...(u && u.soll) }, zahl = (x) => (String(x || '').match(/\d+/g) || []).join();
  if (mNeu) { delete soll.km; if (min == null) delete soll.min; else soll.min = min; }
  if (u && tNeu && zahl(titel) !== zahl(u.titel)) delete soll.kern;   // anderer Umfang im Titel: der alte Kernteil passt nicht mehr
  // Unverändert gelassene Angaben genau so behalten, auch Spannen wie 85–90′
  // Neuer Titel mit anderem ersten Wort oder andere Art: Der alte Kurzname („Locker“) würde nicht mehr stimmen und wird neu gebildet
  const wort = (x) => kurzVon({ titel: x }).label.toLowerCase(), alt = u && !kNeu && tNeu && titel && (wort(titel) !== wort(u.titel) || art !== u.art || typ !== u.typ);
  const kurz = alt ? '' : u && u.kurz && !kNeu && !mNeu ? u.kurz : label ? label.replace(/\s*[+/]\s*/g, ' ') + (min ? ' ' + Math.round(min) + '′' : '') : '';
  const v = cleanEinheiten([{ art, typ, titel: titel.replace(/ \+ /g, ', '), kurz, details: dNeu ? $('#u-details').value.trim() : '', soll }])[0];
  if (!v) { err.textContent = 'Diese Einheit ließ sich nicht speichern.'; return; }
  if (min == null && v.soll && mNeu) delete v.soll.min;
  if (u && u.ablauf && art === 'lauf' && !mNeu && !(tNeu && zahl(titel) !== zahl(u.titel))) v.ablauf = u.ablauf;   // Blöcke für den Laufmodus, solange der Umfang gleich bleibt
  if (!dNeu && u.details) v.details = u.details; if (!tNeu && u.titel) v.titel = u.titel;   // Unberührtes nie kürzen
  const rueck = u ? aendere(u.id, D, v) : lege(D, v);
  closeSheet($('#s-einheit'), true, true);
  if (melde(rueck, u ? 'Gespeichert.' : nameVon(v) + ' ist am ' + kurzTag(D) + ' geplant.') && spalteFrei()) { const n = u ? u.id : (einheitenAm(D).find((x) => (x.titel || '') === (v.titel || '') && x.art === v.art) || {}).id; openTag(D, { id: n }); }
});
$('#u-del').addEventListener('click', () => { const { D, u } = ed; closeSheet($('#s-einheit'), true, true); if (finde(u.id, D)) loesche(u, D); else toast('Diese Einheit wurde inzwischen verschoben oder gelöscht.'); });
