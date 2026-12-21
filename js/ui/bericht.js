/* Woche an Claude: Woche wählen, Frage dazuschreiben, Text kopieren. */
import { addDays, dShort, isoWeek, monday, todayIso } from '../datum.js';
import { weekSummary } from '../rechnen.js';
import { openSheet } from './bogen.js';
import { $, toast } from './dom.js';

let mo = null;
export function openBericht(woche) { mo = woche || monday(todayIso()); $('#b-frage').value = ''; $('#b-err').textContent = ''; male(); openSheet($('#s-bericht')); }
function male() {
  const c = monday(todayIso());
  $('#b-woche').textContent = (mo === c ? 'Diese Woche' : mo === addDays(c, -7) ? 'Letzte Woche' : 'Woche ' + isoWeek(mo)) + ', ' + dShort(mo) + ' bis ' + dShort(addDays(mo, 6));
  $('#b-vor').disabled = mo >= addDays(c, 7);
  $('#b-text').textContent = weekSummary(mo, $('#b-frage').value);
}
$('#b-zurueck').addEventListener('click', () => { mo = addDays(mo, -7); male(); });
$('#b-vor').addEventListener('click', () => { mo = addDays(mo, 7); male(); });
$('#b-frage').addEventListener('input', male);
$('#b-kopieren').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#b-text').textContent); $('#s-bericht [data-close]').click(); toast('Kopiert. Jetzt im Chat einfügen.'); }
  catch (e) { $('#b-err').textContent = 'Kopieren wurde blockiert. Der Text unten ist markiert, kopiere ihn von Hand.'; $('#b-det').open = true; getSelection().selectAllChildren($('#b-text')); }
});
