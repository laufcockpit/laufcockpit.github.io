/* Ton im Laufmodus: kurze Signale, dahinter auf Wunsch eine gesprochene Ansage. Alles unter fünf Sekunden und lokal erzeugt oder aus der App.
   Zwei Wege neben laufender Musik: „leiser“ spielt über ein <audio>-Element (Android senkt fremde Musik für kurze Töne ab),
   „gleich“ mischt über Web Audio dazu, ohne andere Apps zu berühren. Klappt der erste nicht, springt der zweite ein.
   Aufnahmen liegen als ton/<art>-<nr>.mp3, STIMME sagt, wie viele es je Art gibt. Ohne Aufnahmen gibt es nur die Signale.
   Signal, Lücke und Aufnahme bleiben zusammen unter fünf Sekunden, längere Töne hält Android für Musik und stoppt die fremde. Die Stimme ist computererzeugt (ElevenLabs). */
export const STIMME = { start: 5, schneller: 10, langsamer: 10, letzter: 4, auslaufen: 4, halbzeit: 5, dreissig: 8, ende: 6, einwurf: 14 };
export const TON_KEY = 'laufcockpit.ton', ALT_KEY = 'laufcockpit.ansagen';
export const stimmeDa = () => Object.keys(STIMME).length > 0;
const lies = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }, leg = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
// { art: aus|signal|stimme, musik: leiser|gleich }, gilt je Gerät
export function tonWahl() { const w = lies(TON_KEY); return { art: ['aus', 'signal', 'stimme'].includes(w.art) ? w.art : 'stimme', musik: w.musik === 'gleich' ? 'gleich' : 'leiser' }; }
export const setzeTon = (x) => leg(TON_KEY, { ...tonWahl(), ...x });

const RATE = 24000;
// [Tonhöhe, Beginn, Dauer]: steigend = schneller, fallend = langsamer, damit es auch ohne Stimme klar ist
const G = 392, C = 523.25, E = 659.25, HG = 783.99;
const FIGUR = { start: [[G, 0, .13], [C, .15, .13], [E, .3, .26]], schneller: [[C, 0, .15], [HG, .18, .28]], letzter: [[C, 0, .12], [HG, .15, .12], [HG, .3, .28]], langsamer: [[HG, 0, .15], [C, .18, .28]], auslaufen: [[HG, 0, .13], [E, .15, .13], [C, .3, .28]],
  halbzeit: [[E, 0, .12], [E, .18, .22]], dreissig: [[HG, 0, .09], [HG, .13, .09], [HG, .26, .09]], einwurf: [[C, 0, .1]], wechsel: [[HG, 0, .16]], ende: [[C, 0, .13], [E, .15, .13], [HG, .3, .13], [C * 2, .45, .4]] };
function signal(art) {
  const N = FIGUR[art] || FIGUR.wechsel, lang = Math.max(...N.map((n) => n[1] + n[2])) + .03, a = new Float32Array(Math.ceil(lang * RATE));
  N.forEach(([hz, ab, d]) => { const s0 = Math.round(ab * RATE), n = Math.round(d * RATE); for (let i = 0; i < n; i++) { const t = i / RATE, h = Math.min(1, t / .008) * Math.min(1, (d - t) / .05), w = 2 * Math.PI * hz * t; a[s0 + i] += .5 * h * (Math.sin(w) + .35 * Math.sin(2 * w) + .15 * Math.sin(3 * w)); } });
  return a;
}
function wav(a) {
  const b = new DataView(new ArrayBuffer(44 + a.length * 2)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  t(0, 'RIFF'); b.setUint32(4, 36 + a.length * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, a.length * 2, true);
  for (let i = 0; i < a.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, a[i])) * 32767, true);
  return new Blob([b], { type: 'audio/wav' });
}

let ctx = null, el = null, url = null;
const geladen = new Map();   // Name → Float32Array
// Muss einmal aus einem Tippen heraus laufen, sonst lässt der Browser später keinen Ton zu
export function tonBereit() {
  const AC = window.AudioContext || window.webkitAudioContext;
  try { if (!ctx && AC) ctx = new AC({ sampleRate: RATE }); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (e) { ctx = null; }
  if (!el) { el = new Audio(); el.preload = 'auto'; }
}
async function hole(name) {
  if (geladen.has(name)) return geladen.get(name);
  const r = await fetch('ton/' + name + '.mp3'); if (!r.ok) throw new Error(name);
  const b = await ctx.decodeAudioData(await r.arrayBuffer()), a = b.getChannelData(0).slice(); geladen.set(name, a); return a;
}
// Kein Spruch kommt wieder, bevor die meisten anderen derselben Art dran waren
function waehle(art) {
  const n = STIMME[art] || 0; if (!n) return null;
  const L = lies(ALT_KEY), alt = (Array.isArray(L[art]) ? L[art] : []).slice(-Math.floor(n * .7)), frei = Array.from({ length: n }, (_, i) => i + 1).filter((i) => !alt.includes(i)), i = frei[Math.floor(Math.random() * frei.length)];
  L[art] = alt.concat(i); leg(ALT_KEY, L); return art + '-' + i;
}
function mische(a) { const b = ctx.createBuffer(1, a.length, RATE), q = ctx.createBufferSource(); b.copyToChannel(a, 0); q.buffer = b; q.connect(ctx.destination); q.start(); }
export let laenge = 0;   // Dauer des letzten Tons in Sekunden
export const gespielt = [];   // letzte Töne, für Tests und die Anzeige beim Ausprobieren
export async function spiele(art) {
  const w = tonWahl(); if (w.art === 'aus' || !el) return false;
  let a = signal(art);
  if (w.art === 'stimme' && ctx && art !== 'wechsel') {
    const name = waehle(art);
    if (name) try { const s = await hole(name), g = Math.round(Math.max(.04, Math.min(.12, 4.95 - (a.length + s.length) / RATE)) * RATE), alles = new Float32Array(a.length + g + s.length); alles.set(a); alles.set(s, a.length + g); a = alles; } catch (e) {}   // Aufnahme fehlt: Das Signal allein sagt genug
  } else if (art === 'einwurf') return false;
  if (art === 'einwurf' && !STIMME.einwurf) return false;
  gespielt.push(art); laenge = a.length / RATE; if (gespielt.length > 40) gespielt.shift();
  if (w.musik === 'leiser') try { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(wav(a)); el.src = url; await el.play(); return true; } catch (e) {}
  if (ctx) try { if (ctx.state !== 'running') await ctx.resume(); mische(a); return true; } catch (e) {}
  return false;
}
