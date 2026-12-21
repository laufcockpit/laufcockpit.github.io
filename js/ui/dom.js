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
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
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
export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
export const tag = (txt, cls) => h('span', { class: 'tag' + (cls ? ' ' + cls : ''), text: txt });
export const typDot = (t) => h('i', { class: 'dot t-' + typKey(t), 'aria-hidden': 'true' });
export function topbar(id, title, sub, right) {
  return h('header', { class: 'topbar' }, h('div', { class: 't' }, h('h1', { id: 'h-' + id, text: title }), sub ? h('p', { class: 'sub', text: sub }) : null), right || null);
}
export function measure(host) { return Math.max(260, Math.round(host.clientWidth || host.parentElement.clientWidth || 340)); }
export function drawLine(path) { if (!motion()) return; requestAnimationFrame(() => { const L = path.getTotalLength ? path.getTotalLength() : 0; if (!L) return; path.style.setProperty('--len', L); path.classList.add('drawn'); }); }
export function saveFile(text, name) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
