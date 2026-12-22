/* Ernährung: Karten und Dialog. */
import { de } from '../datum.js';
import { cleanErn, ERN_DEF, ernGrund, ernProfil, ernTag, r50 } from '../rechnen.js';
import { save, store } from '../store.js';
import { chipsGet, chipsSet, closeSheet, openSheet, setBasis, statt } from './bogen.js';
import { $, h, tag, toast } from './dom.js';
import { render } from './rahmen.js';

function ernMacroDl(t) {
  const kv = (k, v) => h('div', null, h('dt', { text: k }), h('dd', null, String(v), h('small', { text: 'g' })));
  return h('dl', { class: 'kv k3' }, kv('Eiweiß', t.prot), kv('Kohlenhydrate', t.carb), kv('Fett', t.fat));
}
export function ernCard(day) {
  const t = ernTag(day), sec = h('section', { class: 'panel ern' });
  if (!t) {
    sec.append(h('div', { class: 'panel-h' }, h('h2', { text: 'Bedarf heute' })), h('p', { class: 'hint', style: 'margin-bottom:12px', text: 'Grober Tagesbedarf aus deinem Plan, mit Eiweiß, Kohlenhydraten und Fett. Dafür brauche ich Größe, Gewicht und Alter.' }), h('button', { class: 'btn ghost', type: 'button', onclick: () => openErn() }, 'Ernährung einrichten'));
    return sec;
  }
  sec.append(h('div', { class: 'panel-h' }, h('h2', { text: 'Bedarf heute' }), tag(t.typ, 'dusk')));
  sec.append(h('div', { class: 'ern-big' }, h('span', { class: 'n', text: de(t.aktiv ? t.ziel : t.bedarf, 0) }), h('small', { text: 'kcal' })));
  sec.append(h('p', { class: 'ern-sub', text: t.aktiv ? 'Diät: Bedarf ' + de(t.bedarf, 0) + ', Ziel mit Defizit ' + de(t.ziel, 0) + ' kcal' : t.diaet && t.pause ? 'Diät pausiert (Long-Run-Tag oder Vortag)' : 'Grobe Schätzung, ±10 %' }));
  sec.append(ernMacroDl(t));
  sec.append(h('div', { class: 'btnrow' }, h('button', { class: 'link', type: 'button', onclick: () => openErn() }, 'Ernährung bearbeiten')));
  return sec;
}
export function ernLine(day) {
  const t = ernTag(day); if (!t) return null;
  return h('p', { class: 'ptxt ern-l' }, h('b', { text: (t.aktiv ? 'Ziel ca. ' + de(t.ziel, 0) : 'Bedarf ca. ' + de(t.bedarf, 0)) + ' kcal' }), ', Eiweiß ' + t.prot + ' g, Kohlenhydrate ' + t.carb + ' g, Fett ' + t.fat + ' g' + (t.aktiv ? ' (Bedarf ' + de(t.bedarf, 0) + ')' : ''));
}
export function ernPanel() {
  const p = ernProfil();
  const sec = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Ernährung' }), h('span', { class: 'aside', text: p ? (p.diaet ? 'Diät an' : 'Diät aus') : 'noch nicht eingerichtet' })));
  if (p) {
    const g = ernGrund(p), kv = (k, v, u) => h('div', null, h('dt', { text: k }), h('dd', null, v, u ? h('small', { text: u }) : null));
    sec.append(h('dl', { class: 'kv k3' }, kv('Grundumsatz', de(r50(g), 0), 'kcal'), kv('Ruhetag', de(r50(g * p.alltag), 0), 'kcal'), kv('Alltag', de(p.alltag, 2))));
  } else sec.append(h('p', { class: 'hint', style: 'margin-bottom:12px', text: 'Größe, Gewicht und Alter eintragen, dann rechnet die App den Tagesbedarf aus deinem Plan.' }));
  sec.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => openErn() }, p ? 'Ernährung bearbeiten' : 'Ernährung einrichten')));
  sec.append(h('details', { style: 'margin-top:12px' }, h('summary', { style: 'font-weight:700;cursor:pointer;min-height:28px' }, 'Wie der Bedarf entsteht'),
    h('div', { style: 'display:flex;flex-direction:column;gap:10px;margin-top:10px;font-size:15px;color:var(--ink-2)' },
      h('p', { text: 'Grundumsatz nach Mifflin-St Jeor aus Größe, Gewicht und Alter, mal Alltagsfaktor für den Tag ohne Training. Dazu kommt das Training aus deinem Plan, jeweils netto über dem Ruhebedarf.' }),
      h('p', { text: 'Laufen: 0,9 kcal je kg und km, abgeleitet aus deinen Garmin-Läufen nach Abzug des Grundumsatzes. Ist ein Lauf eingetragen, zählt der echte Lauf statt des Plans. Gym: bewusst konservativ 0,04 kcal je kg und Minute, also etwa 140 kcal für 50 Minuten.' }),
      h('p', { text: 'Eiweiß 1,7 g je kg (mit Diät 1,9), Fett mindestens 1 g je kg und etwa 25 % der Energie, der Rest sind Kohlenhydrate. Das sind Richtwerte, keine Vorgaben. Alles ist auf 5 g bzw. 50 kcal gerundet und kann um etwa 10 % danebenliegen.' }),
      h('p', { text: 'Die Diät rechnet nur, wenn du sie einschaltest. Dann zieht sie das gewählte Defizit ab (nie unter 1,2 × Grundumsatz) und kann am Long-Run-Tag und am Tag davor pausieren.' }))));
  return sec;
}
const fe = $('#f-ern');
function openErn() { statt(oeffne); }
function oeffne() {
  const p = ernProfil();
  $('#e-gr').value = p ? p.groesse_cm : ''; $('#e-gw').value = p ? de(p.gewicht_kg, 1).replace(/,0$/, '') : ''; $('#e-al').value = p ? p.alter : '';
  const q = p || ERN_DEF;
  chipsSet('alltag', ['1.3', '1.35', '1.45', '1.55'].includes(String(q.alltag)) ? String(q.alltag) : '1.35', fe);
  chipsSet('diaet', q.diaet ? '1' : '0', fe); chipsSet('defizit', String(q.defizit), fe); chipsSet('pause', q.pause_long ? '1' : '0', fe);
  $('#e-diet').hidden = !q.diaet; $('#e-err').textContent = ''; setBasis($('#s-ern'));
  openSheet($('#s-ern'));
}
$('[data-chips="diaet"]', fe).addEventListener('change', () => { $('#e-diet').hidden = chipsGet('diaet', fe) !== '1'; });
fe.addEventListener('submit', (e) => {
  e.preventDefault(); const err = $('#e-err'); err.textContent = '';
  const num = (id) => parseFloat(String($(id).value).trim().replace(',', '.'));
  const d = cleanErn({ groesse_cm: num('#e-gr'), gewicht_kg: num('#e-gw'), alter: num('#e-al'), alltag: +chipsGet('alltag', fe) || 1.35, diaet: chipsGet('diaet', fe) === '1', defizit: +chipsGet('defizit', fe) || 300, pause_long: chipsGet('pause', fe) !== '0' });
  if (!d) { err.textContent = 'Bitte Größe in cm, Gewicht in kg und Alter in Jahren eintragen.'; return; }
  store.einst.ernaehrung = { ...(store.einst.ernaehrung || {}), ...d };
  if (!save()) return;
  closeSheet($('#s-ern')); toast('Ernährung gespeichert'); render();
});
