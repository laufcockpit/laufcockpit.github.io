/* Planung: Plan und Läufe zusammenführen. Status je Einheit, Wochensummen, Hinweise beim Verschieben. Ohne Oberfläche. */
import { addDays, de, minOf, monday, pace, todayIso, typKey, TYPN } from './datum.js';
import { einheitenAm, istErledigt, konfliktAm, kraftArt, kurzVon } from './modell.js';
import { store } from './store.js';

export function laeufeNachTag(R) { const m = new Map(); R.forEach((r) => { const a = m.get(r.datum); if (a) a.push(r); else m.set(r.datum, [r]); }); return m; }
// Name einer Einheit in einer Zeile des Kalenders
export const nameVon = (u) => {
  const n = kurzVon(u).label; if (!u.kurz && n.length === 7 && u.titel) return u.titel.trim().split(/[\s:,–-]+/)[0].slice(0, 16);   // ohne Bahn-Text kürzt das Modell auf sieben Zeichen (daran hängen Haken), angezeigt wird das ganze Wort
  return n || u.titel || (u.art === 'notiz' ? 'Notiz' : 'Einheit');
};
export const laufName = (r) => (r.typ === 'Qualität' && r.intensitaet ? r.intensitaet : TYPN[r.typ] || r.typ);
/* Ein Tag, wie ihn Kalender und Detailspalte zeigen. zeilen: { u, r, status } mit
   status: geplant | erledigt | offen (vorbei, nicht eingetragen) | entfallen | ungeplant | vorbei | frei | notiz.
   Der Status gilt je Einheit: Ein Lauf verdeckt kein offenes Gym. */
export function tagBild(D, L, t = todayIso()) {
  const U = einheitenAm(D), laeufe = (L.get(D) || []).slice(), paar = new Map();
  const planLauf = U.filter((u) => u.art === 'lauf' && u.status !== 'entfallen');
  [(u, r) => typKey(u.typ || 'Locker') === typKey(r.typ), () => true].forEach((passt) => planLauf.forEach((u) => { if (paar.has(u.id)) return; const i = laeufe.findIndex((r) => passt(u, r)); if (i >= 0) paar.set(u.id, laeufe.splice(i, 1)[0]); }));
  const zeilen = U.map((u) => {
    const r = paar.get(u.id) || null;
    const status = u.art === 'ruhe' ? 'frei' : u.art === 'notiz' ? 'notiz' : r || istErledigt(u) ? 'erledigt' : u.status === 'entfallen' ? 'entfallen' : D >= t ? 'geplant' : u.art === 'sonst' ? 'vorbei' : 'offen';
    return { u, r, status };
  });
  laeufe.forEach((r) => zeilen.push({ u: null, r, status: 'ungeplant' }));
  const aktiv = zeilen.some((z) => z.status !== 'frei');
  return { D, zeilen: aktiv ? zeilen.filter((z) => z.status !== 'frei') : zeilen.slice(0, 1), konflikt: !!konfliktAm(D) };
}
export const zeilenTyp = (z) => (z.r ? typKey(z.r.typ) : z.u.art === 'lauf' ? typKey(z.u.typ || 'Locker') : kraftArt(z.u) || z.u.art);
export const zeilenName = (z) => (z.u ? nameVon(z.u) : laufName(z.r));
// Eine Zahl je Zeile: gelaufene Kilometer oder geplante Minuten
export function zeilenZahl(z) {
  if (z.r) return z.r.km ? de(z.r.km, 1) : z.r.dauer_s ? Math.round(z.r.dauer_s / 60) + '′' : '';
  if (!z.u || z.u.art !== 'lauf' || z.status === 'entfallen') return '';
  const m = minVon(z.u); return m ? Math.round(m) + '′' : z.u.soll && z.u.soll.km ? de(z.u.soll.km, 1) : '';
}
// Was der Name und die Zahl nicht schon sagen: „Berg-Schwelle am Band: 3×8 min bei 4 % (ca. 55 min)“ wird zu „3×8 min bei 4 %“
export function zusatz(z) {
  if (!z.u || !z.u.titel) return z.r && z.r.kern ? z.r.kern : '';
  const name = zeilenName(z), voll = z.u.titel.trim(); let t = voll;
  const p = t.search(/:\s/); if (p > 0) t = t.slice(p + 1);
  else { if (/^gym\s/i.test(t) && z.u.art === 'gym') t = t.replace(/^gym\s+/i, ''); if (t.toLowerCase().startsWith(name.toLowerCase()) && !/^[\p{L}\d]/u.test(t.slice(name.length))) t = t.slice(name.length); }
  if (zeilenZahl(z)) t = t.replace(/\(?(?<![×x\d.,–-]\s?)(?:ca\.\s?)?\b\d+(?:\s?[–-]\s?\d+)?\s?(?:min\b|′)\)?(?!\s?(?:bei|@|in|mit|à|Pause|Trab))/u, '');
  t = t.replace(/^[\s,;:.+–-]+/, '').replace(/^\(([^()]*)\)/, '$1').replace(/\(\s*\)/g, '').replace(/\s+([,;.)])/g, '$1').replace(/\s{2,}/g, ' ').replace(/[\s,;:+–-]+$/, '').replace(/(\d) (?=(?:%|min|km|s|m)(?![\p{L}\d]))/gu, '$1\u00a0');
  return t.toLowerCase() === name.toLowerCase() ? '' : t;
}
// ---- Links in den Details („Ashley 10 min: https://youtu.be/…“) ----
const LINK = /\bhttps?:\/\/[^\s<>"„“”]+|(?<![\w./@-])(?:www\.|youtu\.be\/|(?:m\.)?youtube\.com\/)[^\s<>"„“”]+/gi;
const saeubern = (t) => t.replace(/^[\s,;:.)|–•*-]+|[\s,;:(|–-]+$/g, '').replace(/^video\s*:\s*/i, '').trim();
/* Eine Zeile in Stücke zerlegen: { text } oder { url, name, video }. Was direkt vor dem Link steht, ist sein Name;
   steht davor nichts, zählt der Text dahinter, und lange Sätze bleiben Text. */
export function stuecke(zeile) {
  const out = [], text = (t) => { const x = saeubern(t); if (x) out.push({ text: x }); }; let ab = 0;
  for (const m of String(zeile).matchAll(LINK)) {
    let roh = m[0].replace(/[.,;:!?'\]]+$/, ''); if (!roh.includes('(')) roh = roh.replace(/\)+[.,;:!?]*$/, '');
    let url; try { url = new URL(/^https?:/i.test(roh) ? roh : 'https://' + roh); } catch (e) { continue; }
    const wo = url.hostname.replace(/^(www|m)\./, ''), video = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/.test(wo), vor = saeubern(zeile.slice(ab, m.index)); let name = '';
    if (vor.length > 70) out.push({ text: vor }); else name = vor;
    out.push({ url: url.href, name, video, wo }); ab = m.index + roh.length;
  }
  const letzter = out[out.length - 1], rest = String(zeile).slice(ab);
  if (letzter && out.length === 1 && !letzter.name && saeubern(rest).length <= 70) letzter.name = saeubern(rest); else if (letzter) text(rest); else if (rest.trim()) out.push({ text: rest.trim() });
  out.forEach((x) => { if (x.url && !x.name) { x.name = x.video ? 'Video ansehen' : x.wo; x.namenlos = true; } });
  return out;
}
export const verweise = (text) => String(text || '').split('\n').flatMap(stuecke).filter((x) => x.url);
// Für Karten und Raster, wo ein Link nicht antippbar wäre: nur der Text
export const ohneLinks = (text) => String(text || '').split('\n').map((z) => (z.search(LINK) < 0 ? z : (z.match(/^\s*[-•–*]\s+/) || [''])[0] + stuecke(z).map((x) => (x.url ? (x.namenlos ? '' : x.name) : x.text)).filter(Boolean).join(', '))).filter((z, i, A) => z.replace(/^\s*[-•–*]\s*/, '').trim() || !A[i].trim()).join('\n').trim();
// Welches Rumpf-Video zuletzt dran war: die letzte abgehakte Rumpf-Einheit vor Tag D
export function zuletztRumpf(u, D) {
  if (kraftArt(u) !== 'rumpf') return null;
  for (let i = 1; i <= 60; i++) {
    const T = addDays(D, -i), x = einheitenAm(T).filter((y) => kraftArt(y) === 'rumpf' && y.status !== 'entfallen' && istErledigt(y)).pop(); if (!x) continue;
    const name = verweise(x.details).filter((v) => !v.namenlos).map((v) => v.name).join(', ') || zusatz({ u: x }); return name ? { datum: T, name } : null;
  }
  return null;
}
// Gelaufene Werte in Kurzform
export function werte(r) { return r ? [r.pace_s ? pace(r.pace_s) + ' /km' : '', r.hf ? 'Puls ' + r.hf : '', r.rpe ? 'RPE ' + r.rpe : ''].filter(Boolean) : []; }
// Übliches Tempo je Laufart (Median der letzten Läufe), um geplante Minuten in Kilometer umzurechnen
export function ueblich(R, t = todayIso()) {
  const ab = addDays(t, -120), o = {};
  ['Locker', 'Long', 'Qualität'].forEach((ty) => { const p = R.filter((r) => typKey(r.typ) === ty && r.pace_s && r.datum >= ab && r.datum <= t).slice(-6).map((r) => r.pace_s).sort((a, b) => a - b); if (p.length) o[ty] = p[Math.floor(p.length / 2)]; });
  return o;
}
// Dauer der Einheit. Steht sie nur als Wiederholung im Titel („3×8 min“), ist sie unbekannt.
export function minVon(u) {
  const m = minOf(u.soll && u.soll.min, false); if (!m || kurzVon(u).dur) return m;
  const w = String(u.titel || '').match(/\d\s*[×x]\s*(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*(?:min|′|')/); return w && minOf(w[0].replace(/^.*[×x]/, ''), false) === m ? null : m;
}
export const kmSoll = (u, T) => { const s = u.soll || {}; if (s.km) return s.km; const p = T[typKey(u.typ || 'Locker')] || T.Locker || T.Long || T['Qualität'], min = minVon(u); return min && p ? min * 60 / p : null; };
export function wochenBild(mo, L, T, t = todayIso()) {
  const w = { mo, km: 0, laeufe: 0, plus: 0, laufSoll: 0, laufIst: 0, gymSoll: 0, gymIst: 0, min: 0, kmSoll: 0, luecke: false, plan: false, zukunft: mo > monday(t), aktuell: mo === monday(t), tage: [] };
  for (let i = 0; i < 7; i++) {
    const B = tagBild(addDays(mo, i), L, t); w.tage.push(B);
    B.zeilen.forEach((z) => {
      if (z.u) w.plan = true;
      if (z.r) { w.km += z.r.km || 0; w.laeufe++; }
      if (z.status === 'ungeplant') w.plus++;
      if (!z.u || (w.zukunft && z.status === 'entfallen')) return;   // künftig: Was ausfällt, gehört nicht mehr zum Plan. Sonst zählt der ursprüngliche Plan.
      if (z.u.art === 'lauf') { w.laufSoll++; if (z.r) w.laufIst++; const k = kmSoll(z.u, T); if (k) w.kmSoll += k; else w.luecke = true; const min = minVon(z.u); if (min && z.status !== 'entfallen') w.min += min; }
      if (z.u.art === 'gym') { w.gymSoll++; if (z.status === 'erledigt') w.gymIst++; }
    });
  }
  if (w.luecke) w.kmSoll = 0;   // nur zeigen, wenn jeder geplante Lauf eine Länge hat
  return w;
}
/* Geplanter Umfang einer Woche: Sind alle Tage geplant, zählt der Plan, auch wenn er keinen Lauf enthält. Sonst gilt der Richtwert aus dem Import-Code, solange er höher ist
   als das, was schon im Kalender steht. fest: kommt aus dem Plan. */
export function wochenSoll(w) {
  const x = store.einst['wz-' + w.mo], z = (x && +x.km) || 0, voll = !w.luecke && w.tage.every((T) => T.zeilen.length);
  return voll || w.kmSoll >= z ? { km: w.kmSoll, fest: true } : { km: z, fest: false };
}
export const stunden = (min) => Math.floor(min / 60) + ':' + String(Math.round(min % 60)).padStart(2, '0') + ' h';

// ---- Hinweise beim Verschieben: dezent, nie blockierend ----
const hart = (x) => x.art === 'lauf' && ['Qualität', 'Wettkampf'].includes(x.typ), lang = (x) => x.art === 'lauf' && x.typ === 'Long';
const beine = (x) => x.art === 'gym' && /\bbein|unterk|ganzk|\bleg/i.test((x.titel || '') + ' ' + (x.kurz || ''));
/* aend: [{ u, nach }], die geplanten Änderungen. Geprüft wird nur, was die verschobenen Einheiten betrifft. */
export function hinweise(aend, L) {
  const weg = new Set(aend.map((a) => a.u.id)), out = new Set();
  const am = (D) => einheitenAm(D).filter((u) => !weg.has(u.id) && u.status !== 'entfallen').concat(aend.filter((a) => a.nach === D).map((a) => a.u), (L.get(D) || []).map((r) => ({ art: 'lauf', typ: r.typ })));
  aend.forEach(({ u, nach }) => {
    const nah = (a, b) => { const o = []; for (let d = a; d <= b; d++) o.push(...am(addDays(nach, d)).filter((x) => x !== u)); return o; };
    if (beine(u)) { const x = nah(0, 1).find((y) => hart(y) || lang(y)); if (x) out.add('Zwischen Gym Beine und ' + (lang(x) ? 'dem Long Run' : 'der harten Einheit') + ' liegen weniger als 48 Stunden.'); }
    if ((hart(u) || lang(u)) && nah(-1, 0).some(beine)) out.add('Zwischen Gym Beine und ' + (lang(u) ? 'dem Long Run' : 'der harten Einheit') + ' liegen weniger als 48 Stunden.');
    if (hart(u) ? nah(-1, 1).some(lang) : lang(u) && nah(-1, 1).some(hart)) out.add('Harte Einheit und Long Run folgen direkt aufeinander.');
  });
  return [...out];
}

// ---- Vorlage und Vergleich ----
const FORMAT = [['Berg', /berg|hügel/i], ['10-km-Tempo', /10-?\s?km-?\s?tempo/i], ['VO2max', /vo2|intervall/i], ['Fartlek', /fartlek|fahrtspiel/i], ['Progression', /progress/i], ['Schwelle', /schwell/i], ['Tempo', /tempo/i]];
export const formatVon = (u) => { const x = u.typ === 'Qualität' ? FORMAT.find(([, re]) => re.test((u.kurz || '') + ' ' + (u.titel || ''))) : null; return x ? x[0] : null; };
export function laufVorlage(u, D, t = todayIso()) {
  const text = (u.titel || '') + ' ' + (u.kurz || ''), k = u.soll && u.soll.kern ? u.soll.kern : (text.match(/\d+\s?[×x]\s?\d+(?:[–-]\d+)?\s?(?:min|km|m|′|s)?/) || [''])[0].trim();
  return { datum: D <= t ? D : t, typ: u.typ || 'Locker', ort: /\bband\b/i.test(text) ? 'Band' : null, intensitaet: formatVon(u), kern: u.typ === 'Qualität' ? k : '', planId: u.id, planTag: D };
}
export function zuletztGleich(u, R, D, n = 2) {
  const f = formatVon(u), ty = u.typ || 'Locker', vor = R.filter((r) => r.datum < D && r.typ === ty);
  const gleich = f ? vor.filter((r) => r.intensitaet === f) : vor;
  return gleich.slice(-n).reverse();
}
// Ein Tag als Satz (Vorlesen im Kalender)
const ZUST = { geplant: 'geplant', erledigt: 'erledigt', offen: 'nicht eingetragen', entfallen: 'entfallen', ungeplant: 'ungeplant gelaufen', vorbei: '', frei: '', notiz: '' };
export const beschreibe = (B) => (B.zeilen.length ? B.zeilen.map((z) => (z.status === 'frei' ? 'Frei' : [zeilenName(z), zeilenZahl(z).replace('′', ' Minuten') + (z.r && z.r.km ? ' Kilometer' : ''), ZUST[z.status]].filter((x) => x && x.trim()).join(', '))).join('. ') : 'nichts geplant') + (B.konflikt ? '. Zwei Fassungen' : '');
