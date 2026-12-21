/* Speicher dieses Geräts (localStorage) und Buchführung für den Geräte-Abgleich. Kennt keine Oberfläche. */
import { canon, hash } from './abgleich.js';
import { isObj } from './datum.js';

export const KEY = 'laufcockpit.v1', META_KEY = 'laufcockpit.sync.meta', CFG_KEY = 'laufcockpit.sync.cfg', DEFEKT_KEY = 'laufcockpit.v1.defekt';
export const store = { laeufe: {}, ziele: {}, plan: {}, einst: {} };
export const Z = {
  rest: {},          // unbekannte Bereiche im Speicher (z. B. aus einer neueren Version) unverändert mitführen
  gesperrt: null,    // gesetzt, wenn der Speicher unlesbar ist: Dann wird nichts geschrieben und nichts abgeglichen
  meta: { h: {}, ts: {}, dead: {} },   // pro Eintrag: Hash, Änderungszeit, Löschzeit (für den Geräte-Abgleich)
  cfg: null,         // Zugang zum Abgleich (nur auf diesem Gerät)
  rev: 0             // zählt hoch, sobald sich Daten ändern (Zwischenspeicher im Modell verfallen dann)
};
// Die Oberfläche hängt sich hier ein, damit der Speicher sie nicht kennen muss
export const rufe = { toast() {}, abgleichBald() {} };

export function load() {
  let raw = null; Z.rev++;
  try {
    raw = localStorage.getItem(KEY);
    if (raw == null) { Z.gesperrt = null; return 'leer'; }
    const d = JSON.parse(raw), teile = ['laeufe', 'ziele', 'plan', 'einst'];
    if (!isObj(d) || teile.some((k) => d[k] != null && !isObj(d[k]))) throw new Error('Aufbau unbekannt');
    teile.forEach((k) => { store[k] = d[k] || {}; });
    Z.rest = {}; Object.keys(d).forEach((k) => { if (k !== 'v' && !teile.includes(k)) Z.rest[k] = d[k]; });
    Z.gesperrt = null; return 'ok';
  } catch (e) {
    Z.gesperrt = { raw };
    if (raw) try { localStorage.setItem(DEFEKT_KEY, raw); } catch (e2) {}
    return 'defekt';
  }
}
const syncKeys = () => { const o = {}; [['l:', store.laeufe], ['z:', store.ziele], ['p:', store.plan], ['e:', store.einst]].forEach(([p, g]) => Object.keys(g).forEach((id) => { o[p + id] = g[id]; })); return o; };
export function loadMeta() {
  let raw = null; try { raw = JSON.parse(localStorage.getItem(META_KEY)); } catch (e) {}
  if (raw && raw.h && raw.ts) { Z.meta = { h: raw.h, ts: raw.ts, dead: raw.dead || {} }; return; }
  // Erster Start mit Abgleich-Unterstützung: vorhandene Einträge gelten als „alt“ (Zeit 1)
  Z.meta = { h: {}, ts: {}, dead: {} };
  const K = syncKeys(); Object.keys(K).forEach((k) => { Z.meta.h[k] = hash(canon(K[k])); Z.meta.ts[k] = 1; });
}
export function loadCfg() { try { const c = JSON.parse(localStorage.getItem(CFG_KEY)); Z.cfg = c && c.token && c.repo && c.pass ? c : null; } catch (e) { Z.cfg = null; } }
export function saveCfg() { try { if (Z.cfg) localStorage.setItem(CFG_KEY, JSON.stringify(Z.cfg)); else localStorage.removeItem(CFG_KEY); } catch (e) {} }
// Erkennt geänderte und gelöschte Einträge, egal an welcher Stelle sie geändert wurden
function stampChanges() {
  const K = syncKeys(), now = Date.now(), meta = Z.meta;
  Object.keys(K).forEach((k) => { const hh = hash(canon(K[k])); if (meta.h[k] !== hh) { meta.h[k] = hh; meta.ts[k] = now; delete meta.dead[k]; } });
  Object.keys(meta.h).forEach((k) => { if (!(k in K)) { delete meta.h[k]; delete meta.ts[k]; meta.dead[k] = now; } });
}
// Eintrag anlegen, der nur Bekanntes in neuer Form ablegt: Zeit 1, damit er beim Abgleich nie eine echte Änderung verdrängt
export function legeAltAb(id, wert) {
  store.einst[id] = wert; Z.rev++;
  Z.meta.h['e:' + id] = hash(canon(wert)); Z.meta.ts['e:' + id] = 1;
}
export function persist() {
  if (Z.gesperrt) throw new Error('gesperrt');
  localStorage.setItem(KEY, JSON.stringify({ ...Z.rest, v: 1, laeufe: store.laeufe, ziele: store.ziele, plan: store.plan, einst: store.einst }));
  localStorage.setItem(META_KEY, JSON.stringify(Z.meta));
}
export function save() {
  Z.rev++;
  if (Z.gesperrt) { rufe.toast('Nicht gespeichert: Der Speicher ist gerade nicht lesbar.'); return false; }
  stampChanges();
  try { persist(); if (Z.cfg) rufe.abgleichBald(2500); return true; }
  catch (e) { rufe.toast('Speichern fehlgeschlagen: Der Speicher des Browsers ist voll.'); return false; }
}
// Alles leeren. Ohne Löschmarker: Der Abgleich holt Daten zurück, statt Löschungen zu verteilen
export function leeren() {
  store.laeufe = {}; store.ziele = {}; store.plan = {}; store.einst = {}; Z.rest = {}; Z.rev++;
  Z.meta = { h: {}, ts: {}, dead: {} };
}
// Zustand für den Abgleich lesen und das zusammengeführte Ergebnis übernehmen
export function localState() {
  const ts = Object.assign({}, Z.meta.ts); Object.keys(syncKeys()).forEach((k) => { if (!ts[k]) ts[k] = 1; });
  return { laeufe: store.laeufe, ziele: store.ziele, plan: store.plan, einst: store.einst, ts, dead: Z.meta.dead };
}
export function setzeZustand(m) {
  store.laeufe = m.laeufe; store.ziele = m.ziele; store.plan = m.plan; store.einst = m.einst || {}; Z.meta.ts = m.ts; Z.meta.dead = m.dead; Z.rev++;
  Z.meta.h = {}; const K = syncKeys(); Object.keys(K).forEach((k) => { Z.meta.h[k] = hash(canon(K[k])); });
  try { persist(); } catch (e) {}
}
