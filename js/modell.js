/* Datenmodell: Läufe, Wettkämpfe und geplante Einheiten.

   Eine geplante Einheit ist ein eigener Eintrag einst['u-<Datum>-…'], damit zwei Geräte verschiedene Tage und
   Einheiten ändern können, ohne sich zu überschreiben:
   { v: 2, datum, pos, art: lauf|gym|ruhe|sonst|notiz, typ: Locker|Long|Qualität|Wettkampf (nur Lauf), titel, kurz, details,
     soll: { min, km, pace_s, kern }, ablauf (Blöcke für den Laufmodus, siehe ablauf.js), status: entfallen, grund, laufId, weg, eigen, satz, hk, q: { tag, stand } }
   Leere Felder fehlen. grund: nur bei von Hand gesetztem Ausfall (auch 'ohne'), sonst kommt der Status aus dem Text.
   Verschoben heißt: datum weicht von q.tag ab. q.tag bleibt stehen, daran hängen Haken und Herkunft.
   hk: eigene Nummer für den Haken, wenn am selben Plantag eine gleichnamige, verschobene Einheit existiert. weg: gelöscht. eigen: von Hand geändert. satz: Zeitpunkt des Import-Codes.
   q.tag: Plantag, zu dem die Einheit gehört. q.stand: Prüfwert des alten Wochenplans, der dabei schon berücksichtigt ist.

   store.plan[Montag] (Format bis Version 15) bleibt eingefroren stehen. Ein Tag ohne eigene Einheiten wird beim Lesen
   daraus abgeleitet; erst die erste Änderung legt seine Einheiten an (uebernehmen). Schreibt ein Gerät mit alter Version
   später noch in den Wochenplan, fällt das über q.stand auf, und die App zeigt beide Fassungen.

   Haken sind eigene Einträge einst['h-<Plantag>-<Name>'] = { v: 2, tag, name, status: erledigt|offen, alt }, damit ein Haken auf
   dem einen Gerät nie eine Planänderung auf dem anderen verdrängt. Haken bis Version 15: einst['gym-<Montag>'] = { mo: ['push'] }. */
import { TAGE, isDate, isObj, parse, monday, addDays, minOf } from './datum.js';
import { canon, hash } from './abgleich.js';
import { store, Z, legeAltAb } from './store.js';

export function runs() {
  return Object.entries(store.laeufe).filter(([, r]) => isObj(r)).map(([id, r]) => {
    const km = r.km == null ? null : +r.km, sec = r.dauer_s == null ? null : +r.dauer_s;
    return { ...r, id, km, dauer_s: sec, pace_s: km && sec ? sec / km : null };
  }).filter((r) => isDate(r.datum)).sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.id < b.id ? -1 : 1));
}
export const goals = () => Object.entries(store.ziele).filter(([, z]) => isObj(z)).map(([id, z]) => ({ ...z, id })).filter((z) => isDate(z.datum)).sort((a, b) => (a.datum < b.datum ? -1 : 1));

// ---- Wochenplan im Format bis Version 15: Titel (t), Bahn-Text (z), Details (d) je Tag ----
export const planDay = (w, k) => { const g = (f) => (w && w[f] && typeof w[f][k] === 'string' ? w[f][k] : ''); return { t: g('tage'), z: g('kurz'), d: g('details') }; };
export const dayEq = (a, b) => a.t === b.t && a.z === b.z && a.d === b.d;
export const dayEmpty = (a) => !a.t && !a.z && !a.d;
const planEigen = (w, k) => !!(w && w.eigen && w.eigen[k]);
const tagKey = (D) => TAGE[(parse(D).getUTCDay() + 6) % 7];
const planTag = (D, st) => planDay(st.plan[monday(D)], tagKey(D));
// Ganze Woche im alten Format ablegen. Nur für ein Backup in eine Woche, die es hier noch gar nicht gibt.
export function legeWocheAb(mo, tage, extra) {
  const w = { ...extra };
  tage.forEach(({ k, neu, eigenNeu }) => [['tage', neu.t], ['kurz', neu.z], ['details', neu.d], ['eigen', eigenNeu ? 1 : 0]].forEach(([f, x]) => { if (x) (w[f] = w[f] || {})[k] = x; }));
  if (!w.tage) w.tage = {};
  store.plan[mo] = w; Z.rev++;
}

// ---- Text lesen ----
const kurzAuto = (p) => { p = (p || '').trim(); if (!p) return ''; if (/^(ruhe|ruhetag|frei|pause)\b/i.test(p)) return 'Frei'; if (/^(gym|krafttraining)\b/i.test(p)) return 'Gym'; return p.split(/[\s:,–-]+/)[0].slice(0, 7); };
// „Locker 30′“ → Name und Dauer (zweite Zeile in der Wochenbahn)
const kurzTeil = (e) => { const m = e.match(/^(.*?)\s+(\d[\d,.–-]*\s?(?:′|'|min)?)$/); return { label: m ? m[1] : e, dur: m ? m[2].replace(/\s*min$/, '′').replace(/'$/, '′') : '' }; };
const FUSS = 'füße|füsse|fuesse|fu(?:ß|ss)(?!ball|weg|marsch|gäng)';
const WORT = [
  ['ruhe', /^(ruhe|ruhetage?|frei|pause|kein(e|en)? (lauf|laufen|training|sport|einheit))(?![a-zäöüß])|^[—–-]$/i],
  ['notiz', /^(dienstreise|reise|urlaub|krank|erkält)/i],
  ['gym', new RegExp('^(gym|beine?|push|pull|kraft|rumpf|core|oberk|unterk|ganzk|studio|stabi|' + FUSS + ')', 'i')],
  ['sonst', /^(rad(?![a-zäöüß])|radfahr|radtour|radeln|bike|yoga|pilates|mobil|dehn|stretch|schwimm|wander|spazier|faszien|physio)/i],
  ['lauf', /^(locker|long|lauf|dauerlauf|schwell|berg|fartlek|fahrtspiel|intervall|tempo|progress|regenerat|easy|qualit|vo2|wettkampf|rennen|volkslauf|halbmarathon|marathon|nüchtern|grundlage|aktivier|trail|hügel|\d+\s?[x×]\s?\d)/i]
];
const wortArt = (t) => { t = String(t || '').trim(); const w = t && WORT.find(([, re]) => re.test(t)); return w ? w[0] : null; };
function typVon(ctx) {
  if (/long/i.test(ctx)) return 'Long';
  if (/wettkampf|volkslauf|\brennen\b/i.test(ctx)) return 'Wettkampf';
  if (/^locker/i.test(ctx.trim())) return 'Locker';
  return /fartlek|schwelle|tempo|intervall|progress|berg|quali|vo2|renn|steiger/i.test(ctx) ? 'Qualität' : 'Locker';
}
const putzTag = (v) => ({ t: String(v.t || '').trim(), z: String(v.z || '').trim(), d: String(v.d || '').trim() });
// Tagestext → Einheiten (ohne id, q). Unbekannte Wörter gelten weiter als Lauf, solange kein anderer Lauf an dem Tag steht.
// bekannt: Einheiten, die es an dem Tag schon gibt; ihre Namen behalten ihre Art, auch wenn das Wort sonst nichts sagt.
export function ausText(v, bekannt = []) {
  const namen = new Map(); bekannt.forEach((u) => [u.titel, u.kurz && kurzTeil(u.kurz).label].forEach((n) => { if (n) namen.set(n, u.art); }));
  const artVon = (x) => namen.get(x) || wortArt(x);
  const { t, z, d } = putzTag(v); if (!t && !z && !d) return [];
  const T = t.split(' + ').map((x) => x.trim());
  let teile = z.split(/\s*[+/]\s*/).map((x) => x.trim()).filter(Boolean).map((kurz) => ({ kurz, titel: '', ...kurzTeil(kurz) }));
  const passt = (a, b) => !a || !b || a === b;
  let einzeln = true;   // gehört der Titel zu genau einer Einheit?
  if (!teile.length) {
    const alle = T.map(artVon), geteilt = T.length > 1 && alle.every(Boolean) && alle.filter((a) => a === 'lauf').length <= 1 && new Set(T.map(kurzAuto)).size === T.length;   // gleiche Kurznamen („Gym“, „Gym“) bleiben eine Zeile
    teile = (geteilt ? T : [t]).map((titel) => ({ kurz: '', titel, label: kurzAuto(titel), dur: '' }));
  } else if (teile.length > 1 && T.length === teile.length && T.every((x, i) => x && passt(artVon(x), artVon(teile[i].label)))) teile.forEach((x, i) => { x.titel = T[i]; });
  else { teile[0].titel = t; einzeln = teile.length === 1; }
  const arten = teile.map((x) => artVon(x.label) || (einzeln ? artVon(x.titel) : null));
  let lauf = arten.includes('lauf');
  const ohne = ['ruhe', 'notiz'].includes(artVon(t)), aus = /ausgefallen|entfallen|entfällt/i;
  return teile.map((x, pos) => {
    let art = arten[pos];
    if (!art) { if (!t && !z) art = 'notiz'; else if (lauf) art = 'sonst'; else { art = 'lauf'; lauf = true; } }
    const e = { pos, art }, eigenerTitel = einzeln ? x.titel : '';
    if (art === 'lauf') e.typ = typVon(x.label + ' ' + eigenerTitel);
    if (x.titel) e.titel = x.titel;
    if (x.kurz) e.kurz = x.kurz;
    if (pos === 0 && d) e.details = d;
    let min = minOf(x.dur, false); if (min == null) min = minOf(eigenerTitel, true);
    if (min != null) e.soll = { min };
    if (art === 'lauf' && (ohne || aus.test(x.titel) || (pos === 0 && aus.test(t)))) e.status = 'entfallen';
    return e;
  });
}
// Einheiten → Tagestext (Gegenstück zu ausText)
export const tagText = (U) => { const j = (f, s) => U.map((u) => u[f]).filter(Boolean).join(s); return { t: j('titel', ' + '), z: j('kurz', ' + '), d: j('details', '\n\n') }; };
export const normText = (v) => tagText(ausText(v));
const stand = (t) => hash(canon([t.t, t.z, t.d]));
// Name und Dauer einer Einheit für Wochenbahn und Haken
export const kurzVon = (u) => (u.kurz ? kurzTeil(u.kurz) : { label: kurzAuto(u.titel), dur: '' });
// Kräftigung mit eigenem Zeichen und eigener Standarddauer: 'fuesse', 'rumpf' oder null (übriges Gym)
const KRAFT = [['fuesse', new RegExp('^(?:gym\\s+)?(?:' + FUSS + ')', 'i')], ['rumpf', /^(?:gym\s+)?(?:rumpf|core|stabi)/i]];
export const kraftArt = (u) => { if (u.art !== 'gym') return null; const n = (u.kurz ? kurzTeil(u.kurz).label : u.titel || '').trim(), x = KRAFT.find(([, re]) => re.test(n)); return x ? x[0] : null; };
const nameKey = (u) => kurzVon(u).label.trim().toLowerCase();

// ---- Einheiten lesen ----
export const istEinheit = (id, u) => /^u-/.test(id) && isObj(u) && isDate(u.datum);
const nachPos = (a, b) => (a.pos || 0) - (b.pos || 0) || (a.id < b.id ? -1 : 1);
let idx = null;
function index(st) {
  if (st === store && idx && idx.rev === Z.rev && idx.einst === st.einst) return idx;
  const o = { rev: Z.rev, einst: st.einst, heim: new Map(), gast: new Map(), tage: new Map() }, dazu = (m, k, u) => { const a = m.get(k); if (a) a.push(u); else m.set(k, [u]); };
  for (const id in st.einst) {
    const u = st.einst[id]; if (!istEinheit(id, u)) continue;
    const x = { ...u, id }; ['titel', 'kurz', 'details', 'satz'].forEach((k) => { if (x[k] != null && typeof x[k] !== 'string') { if (typeof x[k] === 'number') x[k] = String(x[k]); else delete x[k]; } }); if (x.soll != null && !isObj(x.soll)) delete x.soll;
    const h = u.q && isDate(u.q.tag) ? u.q.tag : null;
    if (h) dazu(o.heim, h, x);
    if (h !== u.datum && !u.weg) dazu(o.gast, u.datum, x);   // von einem anderen Tag hierher verschoben oder frei angelegt
  }
  if (st === store) idx = o;
  return o;
}
// Treffen zwei verschiedene Import-Codes auf zwei Geräten zusammen, zählt der jüngere; Angefasstes bleibt immer
function juengsterSatz(roh) { const max = roh.reduce((m, u) => (u.satz > m ? u.satz : m), ''); return roh.filter((u) => !u.weg && (!u.satz || u.satz === max || u.eigen)); }
// Alles, was zu Plantag D gehört: roh (gespeicherte Einträge), U (gültige Einheiten), konflikt (andere Fassung im alten Wochenplan)
function heim(D, st) {
  const ix = index(st), roh = ix.heim.get(D) || [], p = planTag(D, st), n = normText(p), s = stand(n);
  if (!roh.length) { const e = planEigen(st.plan[monday(D)], tagKey(D)); return { roh, U: ausText(p).map((x, i) => ({ v: 2, datum: D, ...x, id: 'u-' + D + '-' + i, ...(e ? { eigen: 1 } : {}), q: { tag: D, stand: s }, ausPlan: true })), konflikt: null, stand: s }; }
  const U = juengsterSatz(roh).sort(nachPos), kennt = (u) => u.q.stand === s;
  return { roh, U, konflikt: (U.length ? U.every(kennt) : roh.some(kennt)) || dayEq(tagText(U), n) ? null : n, stand: s };
}
// Die gültigen Einheiten eines Tages, sortiert. Jede hat eine id, auch wenn sie noch nicht gespeichert ist.
export function einheitenAm(D, st = store) {
  const ix = index(st); let U = ix.tage.get(D);
  if (!U) { U = heim(D, st).U.filter((u) => u.datum === D).concat(ix.gast.get(D) || []).sort(nachPos); ix.tage.set(D, U); }
  return U;
}
export const textAm = (D, st) => tagText(einheitenAm(D, st));
export const konfliktAm = (D, st = store) => heim(D, st).konflikt;
export const uebernommen = (D, st = store) => index(st).heim.has(D);
// Hat der Nutzer diesen Tag selbst geändert (auch geleert)?
export function eigenAm(D, st = store) {
  const ix = index(st), roh = ix.heim.get(D);
  const satz = (roh || []).reduce((m, u) => (u.datum === D && u.satz > m ? u.satz : m), '');
  return !!((roh ? roh.some((u) => u.eigen && (u.datum === D || !(satz > (u.satz || '')))) : planEigen(st.plan[monday(D)], tagKey(D))) || (ix.gast.get(D) || []).some((u) => u.eigen));
}
// Eine Woche in der Form { tage, kurz, details, eigen } (nur belegte Tage)
export function wochenplan(mo) {
  const w = { tage: {}, kurz: {}, details: {}, eigen: {} };
  TAGE.forEach((k, i) => { const D = addDays(mo, i), v = textAm(D); if (v.t) w.tage[k] = v.t; if (v.z) w.kurz[k] = v.z; if (v.d) w.details[k] = v.d; if (eigenAm(D)) w.eigen[k] = 1; });
  return w;
}
export const planFor = (mo) => wochenplan(mo).tage;
export const wochenMitPlan = () => { const S = new Set(); Object.keys(store.plan).forEach((mo) => { if (isDate(mo) && TAGE.some((k, i) => einheitenAm(addDays(mo, i)).length)) S.add(mo); }); Object.entries(store.einst).forEach(([id, u]) => { if (istEinheit(id, u) && !u.weg) S.add(monday(u.datum)); }); return S; };
export const laufGeplant = (D) => einheitenAm(D).some((u) => u.art === 'lauf' && u.status !== 'entfallen');
export const gymAm = (D) => einheitenAm(D).filter((u) => u.art === 'gym');
// Was der Nutzer in einer Woche selbst am Plan geändert hat (für den Wochenbericht)
export function aenderungen(mo) {
  const ende = addDays(mo, 6), drin = (D) => D >= mo && D <= ende, out = [];
  Object.entries(store.einst).forEach(([id, u]) => {
    if (!istEinheit(id, u) || !u.eigen || u.art === 'ruhe') return; const von = heimTag(u); if (!drin(von) && !drin(u.datum)) return;
    if (u.weg && !einheitenAm(von).length && !u.titel && !u.kurz) return;
    out.push({ u: { ...u, id }, von, nach: u.datum, was: u.weg ? 'weg' : u.grund ? 'entfallen' : u.datum !== von ? 'verschoben' : 'geaendert' });
  });
  return out.sort((a, b) => (a.von < b.von ? -1 : a.von > b.von ? 1 : 0));
}
// ---- Gym-Haken: hängen an Plantag und Name der Einheit ----
const slug = (n) => n.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'x';
const hakenId = (u) => { const n = nameKey(u), w = slug(n); return 'h-' + heimTag(u) + '-' + (n.length > 24 ? w.slice(0, 16) + '-' + hash(n) : w) + (u.hk ? '_' + u.hk : ''); };
export const heimTag = (u) => (u.q && u.q.tag) || u.datum;
export const istHaken = (id, x) => /^h-/.test(id) && isObj(x) && isDate(x.tag) && typeof x.name === 'string' && ['erledigt', 'offen'].includes(x.status);
const altHaken = (u, st) => { if (u.hk) return false; const w = st.einst['gym-' + monday(heimTag(u))], a = isObj(w) && w[tagKey(heimTag(u))]; return Array.isArray(a) && a.includes(nameKey(u)); };
export function istErledigt(u, st = store) {
  if (u.art !== 'gym' && u.art !== 'sonst') return false;
  const id = hakenId(u), x = st.einst[id];
  return istHaken(id, x) && x.name === nameKey(u) ? x.status === 'erledigt' || (!x.alt && altHaken(u, st)) : altHaken(u, st);
}
export function setzeErledigt(u, an) {
  const id = hakenId(u), da = store.einst[id], x = { ...(isObj(da) ? da : {}), v: 2, tag: heimTag(u), name: nameKey(u), status: an ? 'erledigt' : 'offen' };
  if (!an && altHaken(u, store)) x.alt = 1; else delete x.alt;   // alt: der Haken aus der alten Form ist damit aufgehoben
  store.einst[id] = x; Z.rev++;
}

// ---- Einheiten schreiben (danach save() aufrufen) ----
const INHALT = ['art', 'typ', 'titel', 'kurz', 'details', 'soll', 'ablauf'];
// voll: auch Ausfall und Herkunft vergleichen (Backup)
export const inhalt = (U, voll) => canon(U.map((u) => (voll ? INHALT.concat('status', 'grund') : INHALT).reduce((o, k) => { if (u[k] != null) o[k] = u[k]; return o; }, {})));
const schlank = (u) => { const o = { ...u }; delete o.id; delete o.ausPlan; Object.keys(o).forEach((k) => { if (o[k] == null || o[k] === '') delete o[k]; }); return o; };
function schreibe(u) { const neu = schlank(u); if (canon(store.einst[u.id]) !== canon(neu)) { store.einst[u.id] = neu; Z.rev++; } }
const schreibRoh = (id, e) => { store.einst[id] = e; Z.rev++; };
// Gleicher Name am selben Plantag, einmal verschoben, einmal neu: Damit ein Haken nicht für beide gilt, bekommt die hiesige eine Nummer
// H: Plantag. alle: auch die übrigen Einheiten zählen, die H noch hat (beim Ändern einzelner Einheiten), sonst nur die weggeschobenen.
function mitHk(H, U, alle) {
  const neu = new Set(U.map((u) => u.id)), da = (index(store).heim.get(H) || []).filter((u) => !u.weg && !neu.has(u.id) && (alle || u.datum !== H)).slice();
  return U.map((u) => {
    if (heimTag(u) !== H) return u;
    const o = { ...u }, gleich = da.filter((x) => nameKey(x) === nameKey(u)).map((x) => x.hk || 1);
    if (gleich.includes(o.hk || 1)) o.hk = Math.max(...gleich) + 1;
    da.push(o); return o;
  });
}
const freieId = (D, v, eigen, vergeben) => {
  // Von Hand: id aus dem Namen, damit zwei Geräte am selben Tag Verschiedenes ergänzen können. Aus Plan und Code: der Reihe nach, überall gleich.
  for (let n = 0; ; n++) { const id = 'u-' + D + '-' + (eigen ? v.art + '-' + slug(nameKey(v)) + (n ? '-' + (n + 1) : '') : n), da = store.einst[id]; if (!vergeben.has(id) && (!da || (da.weg && da.datum === D))) { vergeben.add(id); return id; } }
};
// Ordnet neue Einheiten (Vorlagen) den vorhandenen zu. Möglichst viele ids bleiben: Ändern zwei Geräte dieselbe Einheit
// verschieden, gilt die jüngere Fassung, statt dass beide nebeneinander stehen.
function verbinde(D, alt, vorlagen, o) {
  const frei = alt.slice(), nimm = (f) => { const i = frei.findIndex(f); return i < 0 ? null : frei.splice(i, 1)[0]; }, paare = vorlagen.map((v) => [v, null]);
  [(u, v) => (u.titel || '') === (v.titel || '') && (u.kurz || '') === (v.kurz || ''), (u, v) => u.art === v.art && nameKey(u) === nameKey(v), (u, v) => u.art === v.art, () => true]
    .forEach((f) => paare.forEach((p) => { if (!p[1]) p[1] = nimm((u) => f(u, p[0])); }));
  const vergeben = new Set(alt.map((u) => u.id)), neueId = (v) => freieId(D, v, o.eigen, vergeben);
  return paare.map(([v, u], pos) => {
    if (!u) return { ...v, v: 2, id: neueId(v), datum: D, pos, q: { tag: D } };
    const e = { ...u, ...v, id: u.id, datum: D, pos, q: u.q };
    INHALT.concat('status', 'grund').forEach((k) => { if (v[k] == null) delete e[k]; });
    if ((o.eigen || o.behalte) && u.grund && !v.status && nameKey(u) === nameKey(v)) { e.status = 'entfallen'; e.grund = u.grund; }   // von Hand gesetzter Ausfall übersteht das Bearbeiten des Tages
    if (nameKey(u) !== nameKey(v)) delete e.laufId;
    return e;
  });
}
// Legt die abgeleiteten Einheiten eines Tages an, ohne etwas zu ändern (Zeit 1, auf allen Geräten gleich)
function uebernehmen(D) { const x = heim(D, store); if (!x.roh.length) x.U.forEach((u) => legeAltAb(u.id, schlank(u))); }
function setze(D, neu, alt, s, o) {
  neu = mitHk(D, neu); const fremd = o.fremd || new Set();   // fremd: Einheiten, die im selben Zug an einem anderen Tag landen
  const da = new Set(neu.map((u) => u.id));
  alt.concat(index(store).heim.get(D) || []).forEach((u) => { if (!da.has(u.id) && !fremd.has(u.id) && !u.weg && (u.datum === D || !u.q)) { const e = { ...u, weg: true }; if (o.eigen) e.eigen = 1; schreibe(e); } });
  neu.forEach((u) => { const vor = store.einst[u.id], e = { ...u, q: { ...(u.q || {}), tag: heimTag(u) } }; if (o.satz) e.satz = o.satz; else if (o.eigen === false) delete e.satz; if (o.eigen && (!vor || vor.weg || inhalt([vor]) !== inhalt([u]))) e.eigen = 1; schreibe(e); });
  // Den alten Wochenplan dieses Tages als berücksichtigt merken; nach einem Import gilt der Tag nicht mehr als selbst geändert
  Object.keys(store.einst).forEach((id) => { const u = store.einst[id]; if (!istEinheit(id, u) || !((u.q && u.q.tag === D) || da.has(id))) return; const e = { ...u, id }; if (s && u.q && u.q.tag === D) e.q = { ...u.q, stand: s }; if (o.eigen === false && u.datum === D) delete e.eigen; schreibe(e); });
}
/* Setzt einen Tag. v: Tagestext { t, z, d } oder { einheiten: [Vorlagen] }.
   o.eigen: true = von Hand geändert, false = aus Code oder Backup. o.satz: Zeitstempel des Imports. */
export function setzeTag(D, v, o = {}) {
  uebernehmen(D);
  // Aus Code oder Backup: Eine von einem anderen Tag hierher verschobene Einheit wird ersetzt, nicht umgeschrieben. Sie gehört weiter zu ihrem Plantag.
  const alle = einheitenAm(D), alt = o.eigen === false ? alle.filter((u) => heimTag(u) === D) : alle, gaeste = o.eigen === false ? alle.filter((u) => heimTag(u) !== D) : [], da = heim(D, store), s = da.konflikt && o.eigen ? null : da.stand; let neu;   // offene zweite Fassung nicht stillschweigend verwerfen
  if (v.einheiten) neu = verbinde(D, alt, v.einheiten, o);
  else {
    const n = putzTag(v), war = tagText(alt), vorher = new Map(alt.map((u) => [u.id, u]));
    if (n.t === war.t && n.z === war.z && alt.length) neu = alt.map((u) => ({ ...u }));   // nur die Details sind neu: Einheiten nicht neu lesen
    else {
      neu = verbinde(D, alt, ausText(n, alt), o);
      // Unveränderte Titel bleiben bei ihrer Einheit, statt an der ersten zusammenzulaufen
      if (n.t === war.t) { const w = neu.map((u) => (vorher.get(u.id) || {}).titel); if (tagText(w.map((titel) => ({ titel }))).t === n.t) neu.forEach((u, i) => { if (w[i]) u.titel = w[i]; else delete u.titel; }); }
      neu.forEach((u) => { const a = vorher.get(u.id); if (!a || a.kurz !== u.kurz || (!a.kurz && a.titel !== u.titel)) return;
        // Gleicher Bahn-Text: Art und Zielwerte bleiben; aus dem Titel zählt nur, was dort neu steht
        const zahl = (x) => (String(x || '').match(/\d+/g) || []).join(), soll = a.titel === u.titel ? a.soll : { ...(a.soll || {}), ...(u.soll || {}) };
        if (a.titel === u.titel || zahl(a.titel) === zahl(u.titel)) { if (a.ablauf) u.ablauf = a.ablauf; } else if (soll) delete soll.kern;   // anderer Umfang im Titel: Kernteil und Blöcke passen nicht mehr
        ['art', 'typ', 'laufId'].forEach((k) => { if (a[k] == null) delete u[k]; else u[k] = a[k]; }); if (soll && Object.keys(soll).length) u.soll = soll; else delete u.soll; });
    }
    // Details: von hinten bleibt jede Einheit bei ihrem Text, solange er unverändert dasteht, der Rest gehört zur ersten
    let d = n.d; for (let i = neu.length - 1; i >= 0; i--) { const u = neu[i], x = (vorher.get(u.id) || {}).details; delete u.details; if (i && x && d.endsWith('\n\n' + x)) { u.details = x; d = d.slice(0, -x.length - 2); } else if (i && x && d === x) { u.details = x; d = ''; } else if (!i && d) u.details = d; }
  }
  setze(D, neu, o.gaeste ? alt : alle, s, o);
  // Ersetzt der Code eine hierher verschobene, schon abgehakte Einheit durch eine gleichnamige, bleibt sie erledigt
  if (!o.gaeste) gaeste.filter((u) => istErledigt(u)).forEach((g) => { const n = einheitenAm(D).find((u) => u.art === g.art && nameKey(u) === nameKey(g) && !istErledigt(u)); if (n) setzeErledigt(n, true); });
}
// ---- Einzelne Einheiten ändern (danach save() aufrufen) ----
// Führt eine Änderung aus und liefert die Funktion zum Zurücknehmen. Zurückgenommen wird nur, was seitdem niemand sonst geändert hat.
// Einträge werden dabei nie gelöscht, sondern zurückgeschrieben: Ein Löschmarker könnte beim Abgleich andere Einheiten des Tages mitreißen.
export function mitRueckweg(tage, fn) {
  tage.forEach(uebernehmen);
  const vor = new Map(Object.entries(store.einst).filter(([id]) => /^u-/.test(id)));
  fn();
  const neu = new Map(Object.entries(store.einst).filter(([id, x]) => /^u-/.test(id) && vor.get(id) !== x));
  return () => {
    if ([...neu].some(([id, x]) => canon(store.einst[id]) !== canon(x))) return false;
    neu.forEach((x, id) => schreibRoh(id, vor.has(id) ? vor.get(id) : { ...x, weg: true })); return true;
  };
}
const einheit = (id) => { const u = store.einst[id]; return istEinheit(id, u) ? { ...u, id } : null; };
const platz = (D, art) => { const P = einheitenAm(D).map((u) => u.pos || 0); return !P.length ? 0 : art === 'lauf' ? Math.min(...P) - 1 : Math.max(...P) + 1; };   // Läufe stehen am Tag oben
export const beweglich = (u) => u.art !== 'ruhe';
/* Verschiebt eine Einheit von Tag „von“ nach „nach“. tausch: Liste von ids, die im Gegenzug nach „von“ wandern.
   Ein Ruhetag am Ziel wandert mit, wenn der alte Tag dadurch leer wird, sonst entfällt er. Ergebnis: Funktion zum Zurücknehmen oder null. */
export function verschiebe(id, von, nach, tausch = []) {
  if (von === nach || !isDate(nach)) return null;
  if (!einheitenAm(von).some((u) => u.id === id)) return null;
  return mitRueckweg([von, nach], () => {
    const leg = (x, D) => { const u = einheit(x); if (u) schreibe({ ...u, datum: D, pos: platz(D, u.art), eigen: 1 }); };
    const ruhe = einheitenAm(nach).filter((u) => u.art === 'ruhe').map((u) => u.id);
    leg(id, nach); tausch.forEach((x) => leg(x, von));
    const leer = !einheitenAm(von).length;
    ruhe.forEach((x) => { if (leer) leg(x, von); else schreibe({ ...einheit(x), weg: true, eigen: 1 }); });
  });
}
// Neue Einheit an einem Tag. Ein Ruhetag an dem Tag entfällt dabei.
export function lege(D, v) {
  return mitRueckweg([D], () => {
    const da = heim(D, store), alt = einheitenAm(D), id = freieId(D, v, true, new Set()) + '-' + Math.random().toString(36).slice(2, 6),   // Zufall: Zwei Geräte können am selben Tag Gleichnamiges anlegen, ohne dass eines verschwindet
      e = { ...v, v: 2, id, datum: D, pos: platz(D, v.art), eigen: 1, q: { tag: D } };
    if (!da.konflikt) e.q.stand = da.stand;
    if (v.art !== 'ruhe' && v.art !== 'notiz') alt.filter((u) => u.art === 'ruhe').forEach((u) => schreibe({ ...u, weg: true, eigen: 1 }));
    schreibe(mitHk(D, [e], true)[0]);
  });
}
export function aendere(id, D, v) {
  return mitRueckweg([D], () => {
    const u = einheit(id); if (!u) return; const e = { ...u, eigen: 1 };
    INHALT.forEach((k) => { if (v[k] == null) delete e[k]; else e[k] = v[k]; });
    if (!u.grund) { if (v.status) e.status = v.status; else delete e.status; }
    if (nameKey(u) !== nameKey(e)) { delete e.laufId; delete e.hk; }
    schreibe(mitHk(heimTag(e), [e], true)[0]);
  });
}
export const entferne = (id, D) => mitRueckweg([D], () => { const u = einheit(id); if (u) schreibe({ ...u, weg: true, eigen: 1 }); });
// Ausfall von Hand: grund ist ein kurzer Text oder 'ohne'. null nimmt den Ausfall zurück.
export const falleAus = (id, D, grund) => mitRueckweg([D], () => { const u = einheit(id); if (!u) return; const e = { ...u, eigen: 1 }; if (grund) { e.status = 'entfallen'; e.grund = String(grund).slice(0, 60); } else { delete e.status; delete e.grund; } schreibe(e); });
// Zwei Fassungen eines Tages: die eigene behalten oder die aus dem Wochenplan des anderen Geräts nehmen
export function loeseKonflikt(D, meine) {
  const x = heim(D, store); if (!x.konflikt) return;
  if (meine) { setze(D, x.U, [], x.stand, {}); return; }
  // Von hier weggeschobene Einheiten bleiben an ihrem Tag und bekommen den neuen Inhalt, statt hier ein zweites Mal zu entstehen. Gäste bleiben.
  const fort = x.roh.filter((u) => !u.weg && u.datum !== D), neu = ausText(planTag(D, store), x.U).filter((v) => {
    const i = fort.findIndex((u) => u.art === v.art && nameKey(u) === nameKey(v)); if (i < 0) return true;
    const u = fort.splice(i, 1)[0], e = { ...u, q: { ...u.q, stand: x.stand } }; INHALT.forEach((k) => { if (v[k] == null) delete e[k]; else e[k] = v[k]; }); schreibe(e); return false;
  });
  setzeTag(D, { einheiten: neu }, { eigen: false, gaeste: true });
}
// Backup: gespeicherte Einheiten eines Tages unverändert zurückholen
export function setzeRoh(D, roh, o = {}) {
  if (o.frisch) { roh.forEach(schreibe); return; }
  uebernehmen(D);
  const s = heim(D, store).stand, da = new Set(roh.map((u) => u.id));
  const fremd = o.fremd || new Set();   // landet im selben Zug an einem anderen Tag
  (index(store).heim.get(D) || []).filter((u) => u.datum === D).concat(einheitenAm(D)).forEach((u) => { if (!da.has(u.id) && !fremd.has(u.id) && !u.weg) schreibe({ ...u, weg: true }); });
  // Gezeigt wird genau, was die Vorschau zeigte: Verdecktes gilt als gelöscht, ein neuerer Code von hier blendet nichts aus
  roh.forEach((u) => { const e = o.offen ? { ...u } : { ...u, q: { ...u.q, stand: s } }; if (!u.weg) { if (o.zeigt.has(u.id)) delete e.satz; else e.weg = true; } schreibe(e); });
  if (o.offen) {   // Im Backup standen noch zwei Fassungen: die zweite, aus dem Wochenplan, mitnehmen, damit die Frage offen bleibt
    const mo = monday(D), k = tagKey(D), w = JSON.parse(JSON.stringify(isObj(store.plan[mo]) ? store.plan[mo] : { tage: {} }));
    [['tage', o.offen.t], ['kurz', o.offen.z], ['details', o.offen.d]].forEach(([f, x]) => { if (x) (w[f] = isObj(w[f]) ? w[f] : {})[k] = x; else if (isObj(w[f])) delete w[f][k]; });
    store.plan[mo] = w; Z.rev++;
  }
}
/* Backup: eine Einheit, die im Backup von einem anderen Plantag hierher verschoben war. Steht sie auf diesem Gerät an einem Tag,
   den der Nutzer behalten will (bleibt), kommt eine Kopie, sonst wandert sie. */
export function setzeGast(D, u, bleibt, offen) {
  const H = heimTag(u); uebernehmen(H); uebernehmen(D);
  const da = einheit(u.id);
  if (da && !da.weg && da.datum !== D && bleibt(da.datum)) { const e = { ...u, id: freieId(D, u, true, new Set()), q: { tag: D, stand: heim(D, store).stand } }; delete e.satz; schreibe(mitHk(D, [e])[0]); return; }
  schreibe({ ...u, datum: D, q: offen ? u.q : { ...u.q, stand: heim(H, store).stand } });
}
export const heimRoh = (D, st = store) => index(st).heim.get(D) || [];
