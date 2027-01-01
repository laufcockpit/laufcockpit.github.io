/* Schuhe: Ansicht in der Analyse, Anlegen und Bearbeiten, Auswahl am Lauf. Gerechnet wird in ../schuhe.js. */
import { de, dShort, durShort, num, plural, todayIso, TYPN, TYPS } from '../datum.js';
import { runs } from '../modell.js';
import { aktive, ARTEN, cleanSchuh, neueSchuhId, ohneSchuh, RICHT_KM, schuhe, schuhVon, stand, vorschlag } from '../schuhe.js';
import { save, store } from '../store.js';
import { B, closeSheet, openSheet, setBasis, statt } from './bogen.js';
import { $, $$, h, icon, toast } from './dom.js';
import { neuZeichnen, R_, render } from './rahmen.js';
import { openDetail } from './tagbogen.js';

const km0 = (v) => de(v, 0);
const fuerText = (s) => (s.fuer.length ? 'Vorschlag für ' + s.fuer.map((a) => TYPN[a]).join(', ') : 'Kein fester Vorschlag');
// Mehrere Läufe auf einmal zuordnen oder lösen, mit Rückweg
function ordneZu(ids, schuh, text) {
  const war = ids.map((id) => [id, store.laeufe[id]]).filter(([, r]) => r);
  const setze = (r) => { const d = { ...r, geaendert: new Date().toISOString() }; if (schuh) d.schuh = schuh; else delete d.schuh; return d; };
  war.forEach(([id, r]) => { store.laeufe[id] = setze(r); });
  if (!save()) { war.forEach(([id, r]) => { store.laeufe[id] = r; }); return; }
  toast(text, { text: 'Rückgängig', fn: () => { war.forEach(([id, r]) => { if (!store.laeufe[id]) return; const d = { ...store.laeufe[id] }; if (r.schuh) d.schuh = r.schuh; else delete d.schuh; store.laeufe[id] = d; }); save(); neuZeichnen(); } });
  neuZeichnen();
}

// ---- Auswahl am Lauf: ein Tippen genügt, gespeichert wird sofort ----
export function schuhWahl(r) {
  const jetzt = schuhVon(r), S = aktive(); if (jetzt && jetzt.weg) S.unshift(jetzt);
  const neu = h('button', { type: 'button', class: 'neu', onclick: () => openSchuh(null, r.id) }, icon('plus'), S.length ? 'Neuer' : 'Schuh anlegen');
  return h('div', { class: 'schw' }, h('span', { class: 'lab', id: 'sw-' + r.id, text: 'Schuh' }), h('div', { class: 'chips', role: 'group', 'aria-labelledby': 'sw-' + r.id },
    S.map((s) => { const an = !!jetzt && jetzt.id === s.id; return h('button', { type: 'button', 'aria-pressed': String(an), onclick: () => ordneZu([r.id], an ? null : s.id, an ? 'Schuh entfernt' : s.name + ' eingetragen') }, s.name); }), neu));
}
// Auswahl im Formular. Vorgeschlagen wird nach Art und Datum, bis der Nutzer selbst wählt.
export function schuhFeld(feld, r) {
  const box = $('.chips', feld), S = aktive(), da = r ? schuhVon(r) : null; if (da && da.weg) S.unshift(da);
  feld.hidden = !S.length; let selbst = !!r;
  const setze = (id) => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === id)));
  box.replaceChildren(...S.map((s) => h('button', { type: 'button', 'data-v': s.id, 'aria-pressed': 'false', onclick: (e) => { selbst = true; setze(e.currentTarget.getAttribute('aria-pressed') === 'true' ? null : s.id); } }, s.name)));
  setze(da ? da.id : null);
  return { schlage(typ, datum) { if (selbst) return; const v = vorschlag(typ, datum, runs(), aktive()); setze(v ? v.id : null); } };
}

// ---- Ansicht ----
function karte(s, R, alt) {
  const st = stand(s, R), voll = st.teil >= 1, bald = !voll && st.teil >= 0.85;
  const T = TYPS.concat('Wettkampf').map((a) => [a, st.L.filter((r) => r.typ === a).reduce((x, r) => x + (r.km || 0), 0)]).filter((x) => x[1]);
  return h('section', { class: 'panel schuh' + (alt ? ' alt' : '') },
    h('div', { class: 'scho' }, icon('schuh'), h('div', null, h('h2', { text: s.name }), h('p', { class: 'hint', text: alt ? 'Ausgemustert am ' + dShort(s.weg) : fuerText(s) })), h('button', { class: 'iconbtn', type: 'button', 'aria-label': s.name + ' bearbeiten', onclick: () => statt(() => openSchuh(s.id)) }, icon('edit'))),
    h('p', { class: 'schk' }, h('b', { text: km0(st.km) }), ' km', alt ? null : h('span', { text: 'Richtwert ' + km0(st.richt) })),
    alt ? null : h('div', { class: 'schb' + (voll ? ' voll' : bald ? ' bald' : ''), role: 'img', 'aria-label': Math.round(st.teil * 100) + ' Prozent vom Richtwert' }, h('i', { style: 'width:' + Math.max(st.km ? 2 : 0, Math.min(100, st.teil * 100)).toFixed(1) + '%' })),
    voll && !alt ? h('p', { class: 'hint', text: 'Richtwert erreicht. Kein Muss: Entscheidend sind Sohle, Dämpfung und wie sich deine Füße danach anfühlen.' }) : bald && !alt ? h('p', { class: 'hint', text: 'Bald am Richtwert. Ein neues Paar lässt sich am besten schon einlaufen, solange dieses noch gut ist.' }) : null,
    !st.n ? null : h('dl', { class: 'kv k3' }, h('div', null, h('dt', { text: 'Läufe' }), h('dd', { text: String(st.n) })), h('div', null, h('dt', { text: 'Zeit' }), h('dd', { text: st.sek ? durShort(st.sek) : '–' })), h('div', null, h('dt', { text: 'Zuletzt' }), h('dd', { text: st.letzt ? dShort(st.letzt.datum) : '–' }))),
    T.length || +s.start_km ? h('p', { class: 'hint', text: [T.map(([a, k]) => TYPN[a] + ' ' + km0(k) + ' km').join(', '), +s.start_km ? km0(s.start_km) + ' km schon vorher gelaufen' : ''].filter(Boolean).join('. ') }) : null,
    st.n ? h('button', { class: 'link', type: 'button', onclick: () => { Object.assign(R_.lauf, { q: s.name, filter: 'Alle', sort: 'datum', ab: true }); R_.train = 'laeufe'; render(); } }, 'Läufe ansehen') : null);
}
export function schuhTeil(body, R) {
  const S = schuhe(), A = aktive(S), W = S.filter((s) => s.weg), O = ohneSchuh(R, S), neu = () => h('button', { class: 'btn sec', type: 'button', onclick: () => statt(() => openSchuh(null)) }, icon('plus'), 'Schuh hinzufügen');
  if (!S.length) { body.append(h('div', { class: 'panel empty' }, 'Leg deine Laufschuhe an, dann zählt die App die Kilometer je Paar. Beim Eintragen ist der passende Schuh schon vorgewählt.', h('div', { class: 'btnrow' }, neu()))); return; }
  body.append(h('div', { class: 'schuhe' }, A.map((s) => karte(s, R))), h('div', { class: 'btnrow eins' }, neu()));
  if (O.length) body.append(offene(O, S, R));
  if (W.length) body.append(h('h2', { class: 'section-t', text: 'Ausgemustert' }), h('div', { class: 'schuhe' }, W.map((s) => karte(s, R, true))));
  body.append(h('p', { class: 'hint', text: 'Der Richtwert ist eine Faustregel, keine Messung. Die meisten Paare halten etwa 500 bis 800 km, leichte Schuhe eher weniger.' }));
}
// Läufe ohne Schuh: je Art ein Paar wählen und alle auf einmal zuordnen
function offene(O, S, R) {
  const G = ARTEN.map((a) => [a, O.filter((r) => r.typ === a)]).filter((x) => x[1].length);
  return h('details', { class: 'panel' }, h('summary', { text: plural(O.length, 'Lauf', 'Läufe') + ' ohne Schuh' }), h('p', { text: 'Je Art ein Paar wählen und alle auf einmal zuordnen. Einzelne Läufe änderst du danach direkt am Lauf.' }),
    h('ul', { class: 'schz' }, G.map(([a, L]) => { const v = vorschlag(a, L[L.length - 1].datum, R, S), sel = h('select', { 'aria-label': 'Schuh für ' + TYPN[a] }, h('option', { value: '', text: 'Schuh wählen …' }), S.map((s) => h('option', { value: s.id, selected: !!v && v.id === s.id, text: s.name })));
      const b = h('button', { class: 'btn sec', type: 'button', disabled: !v, onclick: () => ordneZu(L.map((r) => r.id), sel.value, plural(L.length, 'Lauf', 'Läufe') + ' zugeordnet') }, 'Zuordnen'); sel.addEventListener('change', () => { b.disabled = !sel.value; });
      return h('li', null, h('p', null, h('b', { text: TYPN[a] }), h('span', { class: 'hint', text: plural(L.length, 'Lauf', 'Läufe') + ', ' + km0(L.reduce((x, r) => x + (r.km || 0), 0)) + ' km, ' + dShort(L[0].datum) + (L.length > 1 ? ' bis ' + dShort(L[L.length - 1].datum) : '') })), h('div', { class: 'f' }, sel), b); })));
}

// ---- Anlegen und Bearbeiten ----
const dlg = $('#s-schuh'), f = $('#f-schuh'), arten = $('#sc-arten'); let id = null, fuerLauf = null;
// Mehrfachauswahl: Der Stand liegt zusätzlich in einem versteckten Feld, damit die Rückfrage vor dem Verwerfen ihn kennt
const merke = () => { $('#sc-fuer').value = $$('[aria-pressed="true"]', arten).map((b) => b.dataset.v).join(','); };
arten.append(...ARTEN.map((a) => h('button', { type: 'button', 'data-v': a, 'aria-pressed': 'false', onclick: (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); merke(); } }, TYPN[a])));
export function openSchuh(sid, lauf) { statt(() => oeffne(sid, lauf)); }
function oeffne(sid, lauf) {
  const s = sid ? store.einst[sid] : null, F = (s && Array.isArray(s.fuer) && s.fuer) || []; id = s ? sid : null; fuerLauf = lauf || null;
  $('#s-schuh-t').textContent = s ? 'Schuh bearbeiten' : 'Schuh hinzufügen'; $('#sc-name').value = s ? s.name : '';
  $$('button', arten).forEach((b) => b.setAttribute('aria-pressed', String(F.includes(b.dataset.v)))); merke();
  $('#sc-start').value = s && s.start_km ? de(s.start_km, s.start_km % 1 ? 1 : 0).replace(/\./g, '') : ''; $('#sc-richt').value = s && s.richt_km ? String(s.richt_km).replace('.', ',') : ''; $('#sc-seit').value = (s && s.seit) || '';
  $('#sc-err').textContent = ''; const d = $('#sc-del'), w = $('#sc-weg'); d.hidden = w.hidden = !s; d.dataset.armed = ''; d.lastChild.textContent = 'Löschen'; w.textContent = s && s.weg ? 'Wieder im Einsatz' : 'Ausmustern';
  setBasis(dlg); openSheet(dlg);
}
f.addEventListener('submit', (e) => {
  e.preventDefault(); const err = $('#sc-err'), name = $('#sc-name').value.trim(), st = num($('#sc-start').value), ri = num($('#sc-richt').value), seit = $('#sc-seit').value; err.textContent = '';
  if (!name) { err.textContent = 'Gib dem Schuh einen Namen, z. B. Marke und Modell.'; return; }
  if (schuhe().some((s) => s.id !== id && s.name.toLowerCase() === name.toLowerCase())) { err.textContent = 'Diesen Namen gibt es schon. Bei einem zweiten Paar hilft ein Zusatz, z. B. „' + name + ' (2)“.'; return; }
  if (st != null && !(st >= 0 && st <= 5000)) { err.textContent = 'Kilometer bitte als Zahl zwischen 0 und 5000.'; return; }
  if (ri != null && !(ri >= 50 && ri <= 5000)) { err.textContent = 'Richtwert bitte als Zahl zwischen 50 und 5000.'; return; }
  if (seit && seit > todayIso()) { err.textContent = 'Das Datum liegt in der Zukunft.'; return; }
  const war = id ? store.einst[id] : null, sid = id || neueSchuhId(), lauf = fuerLauf && store.laeufe[fuerLauf], doc = { ...(war || {}) };
  ['start_km', 'richt_km', 'seit'].forEach((k) => delete doc[k]);
  Object.assign(doc, cleanSchuh({ name, fuer: $('#sc-fuer').value.split(',').filter(Boolean), start_km: st || null, richt_km: ri, seit }));
  store.einst[sid] = doc; if (lauf) store.laeufe[fuerLauf] = { ...lauf, schuh: sid, geaendert: new Date().toISOString() };
  if (!save()) { if (war) store.einst[sid] = war; else delete store.einst[sid]; if (lauf) store.laeufe[fuerLauf] = lauf; return; }
  if (lauf) { const zu = fuerLauf; B.danach = () => openDetail(zu); }   // zurück zum Lauf, von dem aus angelegt wurde
  closeSheet(dlg); toast(lauf ? name + ' angelegt und eingetragen' : war ? 'Schuh gespeichert' : name + ' angelegt'); neuZeichnen();
});
$('#sc-weg').addEventListener('click', () => {
  const s = store.einst[id], sid = id; if (!s) return; const neu = { ...s }; if (s.weg) delete neu.weg; else neu.weg = todayIso();
  const setze = (x) => { store.einst[sid] = x; return save(); };
  if (!setze(neu)) { store.einst[sid] = s; return; }
  closeSheet(dlg); toast(s.weg ? s.name + ' ist wieder im Einsatz' : s.name + ' ausgemustert. Die Kilometer bleiben.', { text: 'Rückgängig', fn: () => { setze(s); neuZeichnen(); } }); neuZeichnen();
});
$('#sc-del').addEventListener('click', () => {
  const b = $('#sc-del'), s = store.einst[id], sid = id, n = runs().filter((r) => r.schuh === id).length; if (!s) return;
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.lastChild.textContent = 'Wirklich löschen?'; $('#sc-err').textContent = n ? plural(n, 'Lauf steht', 'Läufe stehen') + ' dann ohne Schuh da. Zum Aufheben der Kilometer besser „Ausmustern“.' : ''; return; }
  delete store.einst[sid]; if (!save()) { store.einst[sid] = s; return; }
  closeSheet(dlg); toast('Schuh gelöscht', { text: 'Rückgängig', fn: () => { if (store.einst[sid]) return; store.einst[sid] = s; save(); neuZeichnen(); } }); neuZeichnen();
});
