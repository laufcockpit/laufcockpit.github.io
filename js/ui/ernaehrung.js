/* Ernährung: Karten und Dialog. */
import { de, todayIso } from '../datum.js';
import { cleanErn, ERN_DEF, ernGrund, ernProfil, ernTag, r50 } from '../rechnen.js';
import { save, store } from '../store.js';
import { chipsGet, chipsSet, closeSheet, openSheet, setBasis, statt } from './bogen.js';
import { $, h, toast } from './dom.js';
import { render } from './rahmen.js';

export function ernPanel() {
  const p = ernProfil();
  const sec = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Ernährung' }), h('span', { class: 'aside', text: p ? (p.diaet ? 'Diät an' : 'Diät aus') : 'noch nicht eingerichtet' })));
  if (p) {
    const g = ernGrund(p), d = ernTag(todayIso()), kv = (k, v, u) => h('div', null, h('dt', { text: k }), h('dd', null, v, u ? h('small', { text: u }) : null));
    sec.append(h('dl', { class: 'kv k3' }, kv('Grundumsatz', de(r50(g), 0), 'kcal'), kv('Ruhetag', de(r50(g * p.alltag), 0), 'kcal'), kv('Alltag', de(p.alltag, 2))));
    if (d) sec.append(h('dl', { class: 'fakten', style: 'margin-bottom:14px' }, [['Heute, ' + d.typ, 'ca. ' + de(d.aktiv ? d.ziel : d.bedarf, 0) + ' kcal' + (d.aktiv ? ' (Bedarf ' + de(d.bedarf, 0) + ')' : '')], ['Eiweiß', d.prot + ' g'], ['Kohlenhydrate', d.carb + ' g'], ['Fett', d.fat + ' g'], d.diaet && d.pause ? ['Diät', 'heute pausiert (Long Run)'] : null].filter(Boolean).map(([k, v]) => h('div', null, h('dt', { text: k }), h('dd', { text: v })))));
  } else sec.append(h('p', { class: 'hint', style: 'margin-bottom:12px', text: 'Größe, Gewicht und Alter eintragen, dann rechnet die App den Tagesbedarf aus deinem Plan.' }));
  sec.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn sec', type: 'button', onclick: () => openErn() }, p ? 'Ernährung bearbeiten' : 'Ernährung einrichten')));
  sec.append(h('details', { style: 'margin-top:12px' }, h('summary', { text: 'Wie der Bedarf entsteht' }),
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
