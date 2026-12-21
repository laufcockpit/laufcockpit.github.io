/* Bereich Verlauf: alle Läufe nach Monat. */
import { de, dFull, MONL, plural, wordRuns } from '../datum.js';
import { dataBtn, openData } from './daten.js';
import { $, h, topbar } from './dom.js';
import { runRow } from './lauf.js';
import { R_, render } from './rahmen.js';

export function renderVerlauf(R) {
  const root = h('div', { class: 'screen' });
  const km = R.reduce((a, r) => a + (r.km || 0), 0);
  root.append(topbar('verlauf', 'Verlauf', R.length ? plural(R.length, 'Lauf', 'Läufe') + ', ' + de(km, 0) + ' km seit ' + dFull(R[0].datum) : 'Noch keine Läufe', dataBtn()));
  const filters = ['Alle', 'Locker', 'Long', 'Qualität', 'Wettkampf'];
  root.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Filter' }, filters.map((f) => h('button', { type: 'button', 'aria-pressed': String(R_.verlaufFilter === f), onclick: () => { R_.verlaufFilter = f; render(); } }, f === 'Long' ? 'Long' : f))));
  const F = R.filter((r) => R_.verlaufFilter === 'Alle' || r.typ === R_.verlaufFilter).reverse();
  if (!F.length) root.append(h('div', { class: 'panel empty' }, h('p', { text: R.length ? 'Keine Läufe in dieser Auswahl.' : 'Noch keine Läufe auf diesem Gerät. Trag deinen ersten Lauf ein oder lade ein Backup.' }), !R.length ? h('div', { class: 'btnrow', style: 'justify-content:center;margin-top:12px' }, h('button', { class: 'btn sec', type: 'button', onclick: () => openData() }, 'Backup laden')) : null));
  let curM = null, ul = null;
  F.forEach((r) => {
    const mk = r.datum.slice(0, 7);
    if (mk !== curM) {
      curM = mk; const inM = F.filter((x) => x.datum.slice(0, 7) === mk), mkm = inM.reduce((a, x) => a + (x.km || 0), 0);
      root.append(h('p', { class: 'month', text: MONL[+mk.slice(5, 7) - 1] + ' ' + mk.slice(0, 4) + ': ' + de(mkm, 0) + ' km in ' + wordRuns(inM.length) }));
      ul = h('ul', { class: 'list' }); root.append(ul);
    }
    ul.append(runRow(r));
  });
  $('#v-verlauf').replaceChildren(root);
}
