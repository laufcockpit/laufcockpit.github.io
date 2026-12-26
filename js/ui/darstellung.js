/* Darstellung (Hell, Dunkel, wie das Gerät) und Tastaturkürzel. Die Wahl gilt nur für dieses Gerät und wird nicht abgeglichen.
   Beim Start setzt ein kleines Skript in index.html dasselbe schon vor dem ersten Bild, damit nichts aufblitzt. */
import { B, chipsSet, openSheet, statt } from './bogen.js';
import { $, $$ } from './dom.js';
import { farbeOben, HIMMEL_KEY, himmelAn } from './himmel.js';
import { kalenderTaste } from './kalender.js';
import { openRun } from './lauf.js';
import { geh, neuZeichnen, VIEWS } from './rahmen.js';

const KEY = 'laufcockpit.darstellung', geraet = window.matchMedia('(prefers-color-scheme: dark)');
const wahl = () => { try { const v = localStorage.getItem(KEY); return ['hell', 'dunkel', 'auto'].includes(v) ? v : 'hell'; } catch (e) { return 'hell'; } };
export function zeigeDarstellung() {
  const w = wahl(), dunkel = w === 'dunkel' || (w === 'auto' && geraet.matches);
  if (dunkel) document.documentElement.dataset.theme = 'dunkel'; else delete document.documentElement.dataset.theme;
  farbeOben(); chipsSet('darstellung', w, $('#s-data')); chipsSet('himmel', himmelAn() ? 'an' : 'aus', $('#s-data'));
}
$$('[data-chips="darstellung"] button').forEach((b) => b.addEventListener('click', () => { try { localStorage.setItem(KEY, b.dataset.v); } catch (e) {} zeigeDarstellung(); }));
$$('[data-chips="himmel"] button').forEach((b) => b.addEventListener('click', () => { try { localStorage.setItem(HIMMEL_KEY, b.dataset.v); } catch (e) {} zeigeDarstellung(); neuZeichnen(); }));
geraet.addEventListener('change', zeigeDarstellung);
window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === HIMMEL_KEY) { zeigeDarstellung(); if (e.key === HIMMEL_KEY) neuZeichnen(); } });

// ---- Tastaturkürzel: nur ohne offenen Dialog und nicht beim Tippen ----
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || (B.offen && B.modal)) return;
  const z = e.target; if (z.closest && z.closest('input,textarea,select,[contenteditable]')) return;
  const k = e.key.toLowerCase(), n = '12345'.indexOf(k);
  if (n >= 0 && k.length === 1) geh(VIEWS[n]);
  else if (k === 'n') statt(() => openRun(null));
  else if (k === '?') statt(() => openSheet($('#s-kuerzel')));
  else if (k === '/' && $('.view.on #l-suche')) $('.view.on #l-suche').focus();
  else if (!kalenderTaste(k)) return;
  e.preventDefault();
});
$('#m-kuerzel').addEventListener('click', () => openSheet($('#s-kuerzel')));
