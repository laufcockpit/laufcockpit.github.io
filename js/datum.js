/* Grundlagen: Konstanten, Datum, Zahlen lesen und schreiben. Keine Abhängigkeiten. */
export const APP_VERSION = '19 (22.12.2026)';
export const DAY = 864e5;
export const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
export const MONL = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const WTAG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const TAGE = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
export const TAGN = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const FERSE = ['ruhig', 'spürbar', 'deutlich', 'Schmerz'];
export const ORTE = ['Vorfuß', 'Wade', 'Knie'];   // Beschwerden neben der Ferse, dazu freie Angabe
export const FTAG = ['ok', 'warn', 'bad', 'bad'];
export const ETAG = { gut: 'ok', normal: '', schwer: 'warn', kraftlos: 'bad' };
export const TYPS = ['Locker', 'Long', 'Qualität'];
export const TYPN = { Locker: 'Locker', Long: 'Long Run', Qualität: 'Qualität', Wettkampf: 'Wettkampf' };
export const TYPC = { Locker: 'var(--apricot)', Long: 'var(--bahn-fill)', Qualität: 'var(--dusk-fill)' };
export const typKey = (t) => (t === 'Wettkampf' ? 'Qualität' : t);

export const de = (v, d) => (v == null || !isFinite(v) ? '–' : (+v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const parse = (x) => new Date(x + 'T00:00:00Z');
export const iso = (d) => d.toISOString().slice(0, 10);
export const todayIso = () => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); };
export const monday = (x) => { const d = parse(x); return iso(new Date(+d - ((d.getUTCDay() + 6) % 7) * DAY)); };
export const addDays = (x, n) => iso(new Date(+parse(x) + n * DAY));
export const dNum = (x) => { const d = parse(x); return d.getUTCDate() + '.' + (d.getUTCMonth() + 1) + '.'; };
// Liegt ein Tag fast ein Jahr oder weiter weg, gehört das Jahr dazu
const fern = (d) => (Math.abs(+d - +parse(todayIso())) > 300 * DAY ? ' ' + d.getUTCFullYear() : '');
export const dShort = (x) => { const d = parse(x); return d.getUTCDate() + '. ' + MON[d.getUTCMonth()] + fern(d); };
export const dLong = (x) => { const d = parse(x); return WTAG[d.getUTCDay()] + ', ' + d.getUTCDate() + '. ' + MONL[d.getUTCMonth()] + fern(d); };
export const dFull = (x) => { const d = parse(x); return d.getUTCDate() + '. ' + MONL[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
export const isoWeek = (x) => { const d = parse(x); const t = new Date(+d + (3 - ((d.getUTCDay() + 6) % 7)) * DAY); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); return 1 + Math.round(((+t - +y) / DAY - 3 + ((y.getUTCDay() + 6) % 7)) / 7); };
export const pace = (sec) => { if (sec == null || !isFinite(sec)) return '–'; sec = Math.round(sec); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
export const dur = (sec) => { if (sec == null || !isFinite(sec)) return '–'; sec = Math.round(sec); const hh = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60; return hh ? hh + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0') : m + ':' + String(x).padStart(2, '0'); };
export const durShort = (sec) => { if (!sec) return '–'; const m = Math.round(sec / 60); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : m + ' min'; };
export const num = (v) => { if (v === '' || v == null) return null; const n = +String(v).replace(',', '.'); return isFinite(n) ? n : NaN; };
// Gültiges Kalenderdatum (auch „2026-13-45“ und der 30. Februar fallen durch)
export const isDate = (x) => { if (typeof x !== 'string' || !/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(x)) return false; const d = parse(x); return !isNaN(+d) && iso(d) === x; };
export const PACE_MIN = 110, PACE_MAX = 1800, DAUER_MAX = 48 * 3600;   // Grenzen fürs Prüfen in s/km bzw. s: weit genug für Sprint und Wandern
// Dauer lesen. „1:35“ kann 1 h 35 min oder 1 min 35 s heißen: Mit Distanz entscheidet, welche Lesart ein mögliches Tempo ergibt.
// Ergebnis: Sekunden, null (leer) oder NaN (nicht lesbar bzw. unmöglich)
export function parseDur(t, km) {
  t = String(t || '').trim(); if (!t) return null;
  const ok = (x) => x > 0 && x <= DAUER_MAX && (km ? x / km >= PACE_MIN && x / km <= PACE_MAX : x >= 300);
  if (/^\d+(,\d+|\.\d)?$/.test(t)) { const x = Math.round(+t.replace(',', '.') * 60); return ok(x) ? x : NaN; }
  const p = t.split(/[:.]/); if (p.length < 2 || p.length > 3 || p.some((x) => !/^\d{1,3}$/.test(x))) return NaN;
  const n = p.map(Number); if (n.slice(1).some((x) => x > 59)) return NaN;
  if (n.length === 3) { const x = n[0] * 3600 + n[1] * 60 + n[2]; return x > 0 && x <= DAUER_MAX && (!km || ok(x)) ? x : NaN; }
  const x = [n[0] * 60 + n[1], n[0] * 3600 + n[1] * 60].filter(ok);
  return x.length && (km || x[0] === n[0] * 60 + n[1]) ? x[0] : NaN;
}
export const parsePace = (t) => { t = String(t || '').trim(); if (!t) return null; const m = t.match(/^(\d{1,2})[:.](\d{2})$/); if (!m || +m[2] > 59) return NaN; const x = +m[1] * 60 + +m[2]; return x >= PACE_MIN && x <= PACE_MAX ? x : NaN; };
export const wordRuns = (n) => (n === 0 ? 'keinem Lauf' : n === 1 ? 'einem Lauf' : n + ' Läufen');
export const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
export const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
// Minuten aus „50′“, „45–50 min“ (Mittelwert); strict verlangt eine Minutenangabe
export function minOf(t, strict) { const m = String(t || '').replace(/,/g, '.').match(strict ? /(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*(?:min|′|')/ : /(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?/); if (!m) return null; const a = +m[1], b = m[2] ? +m[2] : a; return (a + b) / 2; }
