/* Schuhe: Bestand, Kilometer je Schuh, Vorschlag beim Eintragen. Ohne Oberfläche.
   Ein Schuh steht als einst['schuh-…'] = { name, fuer: [Art, …], start_km, richt_km, seit, weg }. Der Lauf nennt ihn im Feld schuh.
   fuer: Arten, bei denen der Schuh vorgeschlagen wird. start_km: schon gelaufen, bevor er hier stand. weg: Tag, an dem er ausgemustert wurde. */
import { isDate, isObj, TYPN } from './datum.js';
import { store } from './store.js';

export const RICHT_KM = 600;
export const ARTEN = Object.keys(TYPN);
export const istSchuh = (id, x) => /^schuh-[\w-]{1,60}$/.test(id) && isObj(x) && typeof x.name === 'string' && !!x.name.trim();
export const neueSchuhId = (belegt = {}) => { let id; do id = 'schuh-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); while (store.einst[id] || belegt[id]); return id; };
// Prüft Angaben aus Formular oder Code. Nur, was gültig ist, kommt zurück; ohne Namen nichts.
export function cleanSchuh(x) {
  if (!isObj(x) || typeof x.name !== 'string' || !x.name.trim()) return null;
  const o = { name: x.name.trim().replace(/\s+/g, ' ').slice(0, 50) }, zahl = (k, lo, hi) => { const n = x[k] == null || x[k] === '' ? NaN : +x[k]; if (n >= lo && n <= hi) o[k] = Math.round(n * 10) / 10; };
  if (Array.isArray(x.fuer)) o.fuer = ARTEN.filter((a) => x.fuer.includes(a));
  zahl('start_km', 0, 5000); zahl('richt_km', 50, 5000);
  ['seit', 'weg'].forEach((k) => { if (isDate(x[k])) o[k] = x[k]; });
  return o;
}
// Alle Schuhe, aktive zuerst, sonst nach Namen
export const schuhe = (E = store.einst) => Object.entries(E).filter(([id, x]) => istSchuh(id, x)).map(([id, x]) => ({ ...x, id, fuer: Array.isArray(x.fuer) ? x.fuer : [] })).sort((a, b) => (!!a.weg - !!b.weg) || a.name.localeCompare(b.name, 'de'));
export const aktive = (S = schuhe()) => S.filter((x) => !x.weg);
export const schuhVon = (r, E = store.einst) => (r && typeof r.schuh === 'string' && istSchuh(r.schuh, E[r.schuh]) ? { ...E[r.schuh], id: r.schuh } : null);
// Schuh aus einem Code: nach id oder nach Namen, Groß- und Kleinschreibung egal. „Modell 2“ findet auch „Marke Modell 2“, wenn es nur einen gibt.
export function findeSchuh(x, S = schuhe()) {
  const t = typeof x === 'string' ? x.trim().toLowerCase().replace(/\s+/g, ' ') : ''; if (!t) return null;
  const genau = S.find((s) => s.id.toLowerCase() === t || s.name.toLowerCase() === t); if (genau) return genau;
  const teil = S.filter((s) => s.name.toLowerCase().includes(t) || t.includes(s.name.toLowerCase())); return teil.length === 1 ? teil[0] : null;
}
const passt = (s, D) => (!s.seit || s.seit <= D) && (!s.weg || D <= s.weg);
// Vorschlag für einen Lauf: der dafür vorgesehene Schuh, sonst der zuletzt bei dieser Art getragene, sonst der einzige. Gibt es mehrere vorgesehene, zählt der zuletzt getragene.
export function vorschlag(typ, D, R, S = schuhe()) {
  const da = S.filter((s) => passt(s, D)); if (!da.length) return null;
  const art = (t) => { const V = da.filter((s) => s.fuer.includes(t)), L = R.filter((r) => r.schuh && r.datum <= D).reverse();
    if (V.length) { const l = L.find((r) => V.some((s) => s.id === r.schuh)); return V.length === 1 ? V[0] : (l && V.find((s) => s.id === l.schuh)) || V[0]; }
    const l = L.find((r) => r.typ === t && da.some((s) => s.id === r.schuh)); return l ? da.find((s) => s.id === l.schuh) : null; };
  return art(typ) || (typ === 'Wettkampf' ? art('Qualität') : typ === 'Long' ? art('Locker') : null) || (da.length === 1 && !da[0].fuer.length ? da[0] : null);
}
// Kilometer, Zeit und Läufe eines Schuhs. Läufe ohne Distanz zählen bei Zeit und Anzahl mit.
export function stand(s, R) {
  const L = R.filter((r) => r.schuh === s.id), km = (+s.start_km || 0) + L.reduce((a, r) => a + (+r.km || 0), 0), richt = +s.richt_km || RICHT_KM;
  return { L, km, sek: L.reduce((a, r) => a + (+r.dauer_s || 0), 0), n: L.length, erst: L[0] || null, letzt: L[L.length - 1] || null, richt, teil: km / richt };
}
export const ohneSchuh = (R, S = schuhe()) => { const da = new Set(S.map((s) => s.id)); return R.filter((r) => !r.schuh || !da.has(r.schuh)); };
