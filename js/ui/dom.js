/* DOM-Helfer: Elemente bauen, Symbole, Hinweise, Diagramm-Grundlagen. */
import { typKey } from '../datum.js';

export const $ = (s, el) => (el || document).querySelector(s);
export const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(4)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
const SVGNS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === 'text') e.textContent = v; else if (k === 'style') e.setAttribute('style', v); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const k of kids.flat()) if (k) e.append(k);
  return e;
}
export const icon = (id, cls) => { const sv = s('svg', { 'aria-hidden': 'true', class: cls || null }); sv.append(s('use', { href: '#i-' + id })); return sv; };
export const motion = () => !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

let toastT = null;
// akt: { text, fn }, z. B. „Rückgängig“. Solche Meldungen bleiben länger stehen.
export function toast(msg, akt) {
  const t = $('#toast'), weg = () => t.classList.remove('on');
  t.replaceChildren(...[h('span', { text: msg }), akt ? h('button', { class: 'tlink', type: 'button', onclick: () => { weg(); akt.fn(); } }, akt.text) : null].filter(Boolean));
  const d = $('dialog:modal'), wo = d || document.body; if (t.parentNode !== wo) wo.append(t);   // über einem Dialog muss die Meldung in ihm stehen, sonst ist sie nicht antippbar
  t.classList.toggle('akt', !!akt); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(weg, akt ? 9000 : 2600);
}
export const tag = (txt, cls) => h('span', { class: 'tag' + (cls ? ' ' + cls : ''), text: txt });
export const typDot = (t) => h('i', { class: 'dot t-' + typKey(t), 'aria-hidden': 'true' });
// Zeichen einer Einheit: Läufe immer mit Läufer, der Typ kommt als Form und Farbe dazu (Kreis, Balken, Raute)
const ZEI = { gym: 'gym', fuesse: 'fuesse', rumpf: 'rumpf', ruhe: 'moon', notiz: 'notiz', sonst: 'sonst' };
export const zeichen = (typ) => h('span', { class: 'zei z-' + (ZEI[typ] ? typ : typKey(typ)), 'aria-hidden': 'true' }, icon(ZEI[typ] || 'run'));
export function topbar(id, title, sub, ...rechts) {
  return h('header', { class: 'topbar' }, h('div', { class: 't' }, h('h1', { id: 'h-' + id, text: title }), sub ? h('p', { class: 'sub', text: sub }) : null), h('div', { class: 'tr' }, rechts));
}
// Hoch gehaltenes Handy: untere Leiste und Wochenliste. Sonst: Leiste links und Wochenraster (gleiche Grenze wie in app.css)
const BREIT = window.matchMedia('(min-width:700px), (min-width:560px) and (orientation:landscape)');
export const breit = () => BREIT.matches;
// Quer gehaltenes Handy: Der Kalender zeigt genau eine Woche, bildschirmfüllend
const FLACH = window.matchMedia('(max-height:500px) and (min-width:560px)');
export const flach = () => FLACH.matches;
export function measure(host) { return Math.max(260, Math.round(host.clientWidth || host.parentElement.clientWidth || 340)); }
export function drawLine(path) { if (!motion()) return; requestAnimationFrame(() => { const L = path.getTotalLength ? path.getTotalLength() : 0; if (!L) return; path.style.setProperty('--len', L); path.classList.add('drawn'); }); }
export function saveFile(text, name) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
