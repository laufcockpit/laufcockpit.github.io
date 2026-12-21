/* Lauf-Cockpit – Daten bleiben auf diesem Gerät (localStorage). Kein Tracking, keine Server. */
(function () {
'use strict';

// ============ Grundlagen ============
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
function h(tag, attrs, ...kids) {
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
function s(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === 'text') e.textContent = v; else if (k === 'style') e.setAttribute('style', v); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const k of kids.flat()) if (k) e.append(k);
  return e;
}
const icon = (id, cls) => { const sv = s('svg', { 'aria-hidden': 'true', class: cls || null }); sv.append(s('use', { href: '#i-' + id })); return sv; };
const motion = () => !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

const DAY = 864e5;
const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MONL = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WTAG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const TAGE = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
const TAGN = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const FERSE = ['ruhig', 'spürbar', 'deutlich', 'Schmerz'];
const FTAG = ['ok', 'warn', 'bad', 'bad'];
const ETAG = { gut: 'ok', normal: 'dusk', schwer: 'warn', kraftlos: 'bad' };
const TYPS = ['Locker', 'Long', 'Qualität'];
const TYPN = { Locker: 'Locker', Long: 'Long Run', Qualität: 'Qualität', Wettkampf: 'Wettkampf' };
const TYPC = { Locker: 'var(--apricot)', Long: 'var(--bahn-fill)', Qualität: 'var(--dusk-fill)' };
const typKey = (t) => (t === 'Wettkampf' ? 'Qualität' : t);

const de = (v, d) => (v == null || !isFinite(v) ? '–' : (+v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }));
const parse = (x) => new Date(x + 'T00:00:00Z');
const iso = (d) => d.toISOString().slice(0, 10);
const todayIso = () => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); };
const monday = (x) => { const d = parse(x); return iso(new Date(+d - ((d.getUTCDay() + 6) % 7) * DAY)); };
const addDays = (x, n) => iso(new Date(+parse(x) + n * DAY));
const dNum = (x) => { const d = parse(x); return d.getUTCDate() + '.' + (d.getUTCMonth() + 1) + '.'; };
const dShort = (x) => { const d = parse(x); return d.getUTCDate() + '. ' + MON[d.getUTCMonth()]; };
const dLong = (x) => { const d = parse(x); return WTAG[d.getUTCDay()] + ', ' + d.getUTCDate() + '. ' + MONL[d.getUTCMonth()]; };
const dFull = (x) => { const d = parse(x); return d.getUTCDate() + '. ' + MONL[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
const isoWeek = (x) => { const d = parse(x); const t = new Date(+d + (3 - ((d.getUTCDay() + 6) % 7)) * DAY); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); return 1 + Math.round(((+t - +y) / DAY - 3 + ((y.getUTCDay() + 6) % 7)) / 7); };
const pace = (sec) => { if (sec == null || !isFinite(sec)) return '–'; sec = Math.round(sec); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const dur = (sec) => { if (sec == null || !isFinite(sec)) return '–'; sec = Math.round(sec); const hh = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60; return hh ? hh + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0') : m + ':' + String(x).padStart(2, '0'); };
const durShort = (sec) => { if (!sec) return '–'; const m = Math.round(sec / 60); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : m + ' min'; };
const num = (v) => { if (v === '' || v == null) return null; const n = +String(v).replace(',', '.'); return isFinite(n) ? n : NaN; };
// Gültiges Kalenderdatum (auch „2026-13-45“ und der 30. Februar fallen durch)
const isDate = (x) => { if (typeof x !== 'string' || !/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(x)) return false; const d = parse(x); return !isNaN(+d) && iso(d) === x; };
const PACE_MIN = 110, PACE_MAX = 1800, DAUER_MAX = 48 * 3600;   // Grenzen fürs Prüfen in s/km bzw. s: weit genug für Sprint und Wandern
// Dauer lesen. „1:35“ kann 1 h 35 min oder 1 min 35 s heißen: Mit Distanz entscheidet, welche Lesart ein mögliches Tempo ergibt.
// Ergebnis: Sekunden, null (leer) oder NaN (nicht lesbar bzw. unmöglich)
function parseDur(t, km) {
  t = String(t || '').trim(); if (!t) return null;
  const ok = (x) => x > 0 && x <= DAUER_MAX && (km ? x / km >= PACE_MIN && x / km <= PACE_MAX : x >= 300);
  if (/^\d+(,\d+|\.\d)?$/.test(t)) { const x = Math.round(+t.replace(',', '.') * 60); return ok(x) ? x : NaN; }
  const p = t.split(/[:.]/); if (p.length < 2 || p.length > 3 || p.some((x) => !/^\d{1,3}$/.test(x))) return NaN;
  const n = p.map(Number); if (n.slice(1).some((x) => x > 59)) return NaN;
  if (n.length === 3) { const x = n[0] * 3600 + n[1] * 60 + n[2]; return x > 0 && x <= DAUER_MAX && (!km || ok(x)) ? x : NaN; }
  const x = [n[0] * 60 + n[1], n[0] * 3600 + n[1] * 60].filter(ok);
  return x.length && (km || x[0] === n[0] * 60 + n[1]) ? x[0] : NaN;
}
const parsePace = (t) => { t = String(t || '').trim(); if (!t) return null; const m = t.match(/^(\d{1,2})[:.](\d{2})$/); if (!m || +m[2] > 59) return NaN; const x = +m[1] * 60 + +m[2]; return x >= PACE_MIN && x <= PACE_MAX ? x : NaN; };
const wordRuns = (n) => (n === 0 ? 'keinem Lauf' : n === 1 ? 'einem Lauf' : n + ' Läufen');
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

// ============ Speicher ============
const KEY = 'laufcockpit.v1';
const APP_VERSION = '15 (21.12.2026)';
const store = { laeufe: {}, ziele: {}, plan: {}, einst: {} };
let rest = {};         // unbekannte Bereiche im Speicher (z. B. aus einer neueren Version) unverändert mitführen
let gesperrt = null;   // gesetzt, wenn der Speicher unlesbar ist: Dann wird nichts geschrieben und nichts abgeglichen
const DEFEKT_KEY = 'laufcockpit.v1.defekt';
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const clone = (x) => JSON.parse(JSON.stringify(x));
function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw == null) { gesperrt = null; return 'leer'; }
    const d = JSON.parse(raw), teile = ['laeufe', 'ziele', 'plan', 'einst'];
    if (!isObj(d) || teile.some((k) => d[k] != null && !isObj(d[k]))) throw new Error('Aufbau unbekannt');
    teile.forEach((k) => { store[k] = d[k] || {}; });
    rest = {}; Object.keys(d).forEach((k) => { if (k !== 'v' && !teile.includes(k)) rest[k] = d[k]; });
    gesperrt = null; return 'ok';
  } catch (e) {
    gesperrt = { raw };
    if (raw) try { localStorage.setItem(DEFEKT_KEY, raw); } catch (e2) {}
    return 'defekt';
  }
}
const META_KEY = 'laufcockpit.sync.meta', CFG_KEY = 'laufcockpit.sync.cfg';
let meta = { h: {}, ts: {}, dead: {} };   // pro Eintrag: Hash, Änderungszeit, Löschzeit (für den Geräte-Abgleich)
let cfg = null;                            // Zugang zum Abgleich (nur auf diesem Gerät)
const S = { busy: false, err: '', again: false, timer: null };
const syncKeys = () => { const o = {}; Object.keys(store.laeufe).forEach((id) => { o['l:' + id] = store.laeufe[id]; }); Object.keys(store.ziele).forEach((id) => { o['z:' + id] = store.ziele[id]; }); Object.keys(store.plan).forEach((id) => { o['p:' + id] = store.plan[id]; }); Object.keys(store.einst).forEach((id) => { o['e:' + id] = store.einst[id]; }); return o; };
function loadMeta() {
  let raw = null; try { raw = JSON.parse(localStorage.getItem(META_KEY)); } catch (e) {}
  if (raw && raw.h && raw.ts) { meta = { h: raw.h, ts: raw.ts, dead: raw.dead || {} }; return; }
  // Erster Start mit Abgleich-Unterstützung: vorhandene Einträge gelten als „alt“ (Zeit 1)
  meta = { h: {}, ts: {}, dead: {} };
  const K = syncKeys(); Object.keys(K).forEach((k) => { meta.h[k] = LCSync.hash(LCSync.canon(K[k])); meta.ts[k] = 1; });
}
function loadCfg() { try { const c = JSON.parse(localStorage.getItem(CFG_KEY)); cfg = c && c.token && c.repo && c.pass ? c : null; } catch (e) { cfg = null; } }
function saveCfg() { try { if (cfg) localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); else localStorage.removeItem(CFG_KEY); } catch (e) {} }
// Erkennt geänderte und gelöschte Einträge, egal an welcher Stelle sie geändert wurden
function stampChanges() {
  const K = syncKeys(), now = Date.now();
  Object.keys(K).forEach((k) => { const hh = LCSync.hash(LCSync.canon(K[k])); if (meta.h[k] !== hh) { meta.h[k] = hh; meta.ts[k] = now; delete meta.dead[k]; } });
  Object.keys(meta.h).forEach((k) => { if (!(k in K)) { delete meta.h[k]; delete meta.ts[k]; meta.dead[k] = now; } });
}
function persist() {
  if (gesperrt) throw new Error('gesperrt');
  localStorage.setItem(KEY, JSON.stringify({ ...rest, v: 1, laeufe: store.laeufe, ziele: store.ziele, plan: store.plan, einst: store.einst }));
  localStorage.setItem(META_KEY, JSON.stringify(meta));
}
function save() {
  if (gesperrt) { toast('Nicht gespeichert: Der Speicher ist gerade nicht lesbar.'); return false; }
  stampChanges();
  try { persist(); if (cfg) syncSoon(2500); return true; }
  catch (e) { toast('Speichern fehlgeschlagen: Der Speicher des Browsers ist voll.'); return false; }
}
// Mehrere Fenster (Browser-Tab und installierte App) teilen sich denselben Speicher.
// Ändert ein Fenster die Daten, übernimmt das andere sie, statt sie später mit altem Stand zu überschreiben.
let staleRender = false;
window.addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== META_KEY && e.key !== CFG_KEY && e.key !== null) return;
  load(); loadMeta(); loadCfg();
  if (openSheetEl) staleRender = true; else render();
});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

function runs() {
  return Object.entries(store.laeufe).map(([id, r]) => {
    const km = r.km == null ? null : +r.km, sec = r.dauer_s == null ? null : +r.dauer_s;
    return { ...r, id, km, dauer_s: sec, pace_s: km && sec ? sec / km : null };
  }).filter((r) => isDate(r.datum)).sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.id < b.id ? -1 : 1));
}
const goals = () => Object.entries(store.ziele).map(([id, z]) => ({ ...z, id })).filter((z) => isDate(z.datum)).sort((a, b) => (a.datum < b.datum ? -1 : 1));
const planFor = (mo) => (store.plan[mo] && store.plan[mo].tage) || {};
const planDetails = (mo) => (store.plan[mo] && store.plan[mo].details) || {};
const planKurz = (mo) => (store.plan[mo] && store.plan[mo].kurz) || {};
// Ein Plantag = Titel (t), Bahn-Text (z) und Details (d). plan[Montag].eigen merkt sich Tage, die in der App von Hand geändert wurden.
const planDay = (w, k) => { const g = (f) => (w && w[f] && typeof w[f][k] === 'string' ? w[f][k] : ''); return { t: g('tage'), z: g('kurz'), d: g('details') }; };
const dayEq = (a, b) => a.t === b.t && a.z === b.z && a.d === b.d;
const dayEmpty = (a) => !a.t && !a.z && !a.d;
const planEigen = (w, k) => !!(w && w.eigen && w.eigen[k]);
function setPlanDay(w, k, v, eigen) {
  [['tage', v.t], ['kurz', v.z], ['details', v.d], ['eigen', eigen ? 1 : 0]].forEach(([f, x]) => { if (x) { if (!w[f]) w[f] = {}; w[f][k] = x; } else if (w[f]) delete w[f][k]; });
}
// Woche ablegen: leere Teile weglassen, unbekannte Felder behalten, ganz leere Woche entfernen
function putWeek(mo, w) {
  ['tage', 'kurz', 'details', 'eigen'].forEach((f) => { if (w[f] && !Object.keys(w[f]).length) delete w[f]; });
  if (!Object.keys(w).length) { delete store.plan[mo]; return; }
  if (!w.tage) w.tage = {};
  store.plan[mo] = w;
}
// Kurzform für die Wochenbahn: „Wort“ oder „Wort 59′“ (nach dem ersten Leerzeichen die zweite Zeile). Fallback aus dem Tagestext.
const kurzAuto = (p) => { p = (p || '').trim(); if (!p) return ''; if (/^(ruhe|ruhetag|frei|pause)\b/i.test(p)) return 'Frei'; if (/^(gym|krafttraining)\b/i.test(p)) return 'Gym'; return p.split(/[\s:,–-]+/)[0].slice(0, 7); };
const KURZ_GYM = /^(gym|beine?|push|pull|kraft|rumpf|core|oberk)/i, KURZ_REST = /^(frei|ruhe|ruhetag|pause)/i;
// Bahn-Text: Einheiten mit + trennen, eine Dauer am Ende wird zur zweiten Zeile, z. B. „Locker 30′ + Push“
const kurzParse = (kz) => String(kz || '').split(/\s*[+/]\s*/).map((e) => e.trim()).filter(Boolean).map((e) => { const m = e.match(/^(.*?)\s+(\d[\d,.–-]*\s?(?:′|'|min)?)$/); const label = m ? m[1] : e, dur = m ? m[2].replace(/\s*min$/, '′').replace(/'$/, '′') : ''; return { label, dur, kind: KURZ_REST.test(label) ? 'rest' : KURZ_GYM.test(label) ? 'gym' : 'run' }; });
const kurzEl = (ents) => ents.length ? h('span', { class: 'kz' }, ents.map((e) => h('span', { class: 'ke' }, h('b', { text: e.label }), e.dur ? h('small', { text: e.dur }) : null))) : null;
const isRunPlan = (p) => !!p && !/^(gym|ruhe|ruhetag|frei|pause|krafttraining|dienstreise|reise|urlaub|krank)\b|ausgefallen|^—$/i.test(p.trim());

// ---- Gym abhaken: je Woche ein Eintrag einst['gym-<Montag>'] = { mo: ['push', …] }. Getrennt vom Plan, damit ein neuer Plan-Import die Haken nicht löscht. ----
const gymKey = (l) => String(l).trim().toLowerCase();
const gymEnts = (mo, i) => { const tk = TAGE[i], p = planFor(mo)[tk] || ''; return kurzParse(planKurz(mo)[tk] || kurzAuto(p)).filter((e) => e.kind === 'gym'); };
const gymTicked = (mo, i, e) => ((store.einst['gym-' + mo] || {})[TAGE[i]] || []).includes(gymKey(e.label));
function gymToggle(mo, i, e) {
  if (checkDay()) { toast('Ein neuer Tag hat begonnen, die Anzeige ist aktualisiert.'); return; }
  const id = 'gym-' + mo, o = JSON.parse(JSON.stringify(store.einst[id] || {})), tk = TAGE[i], k = gymKey(e.label), a = o[tk] || [], j = a.indexOf(k);
  if (j >= 0) a.splice(j, 1); else a.push(k);
  if (a.length) o[tk] = a; else delete o[tk];
  if (Object.keys(o).length) store.einst[id] = o; else delete store.einst[id];
  if (save()) render();
}
function gymRow(mo, i, e) {
  const on = gymTicked(mo, i, e);
  return h('button', { class: 'gchk' + (on ? ' on' : ''), type: 'button', role: 'checkbox', 'aria-checked': String(on), onclick: () => gymToggle(mo, i, e) },
    h('span', { class: 'gbox' }, icon('haken')), h('span', { class: 'gl', text: e.label + (e.dur ? ' ' + e.dur : '') }), h('span', { class: 'gs', text: on ? 'erledigt' : 'abhaken' }));
}

// ============ Rechnen ============
function weeks(R, from, to) {
  const by = new Map();
  for (const r of R) { const k = monday(r.datum); const w = by.get(k) || { km: 0, n: 0, long: 0, t: {} }; w.km += r.km || 0; w.n++; w.long = Math.max(w.long, r.dauer_s || 0); const ty = typKey(r.typ); w.t[ty] = (w.t[ty] || 0) + (r.km || 0); by.set(k, w); }
  const out = [];
  for (let k = monday(from); k <= to; k = addDays(k, 7)) { const w = by.get(k) || { km: 0, n: 0, long: 0, t: {} }; out.push({ woche: k, km: Math.round(w.km * 10) / 10, n: w.n, long: w.long, t: w.t }); }
  return out;
}
function streak(R) { const m = R.filter((r) => r.ferse != null).reverse(); let n = 0; for (const r of m) { if (r.ferse <= 1) n++; else break; } return { n, total: m.length, last: m[0] }; }
const riegel = (t, d1, d2) => t * Math.pow(d2 / d1, 1.06);
function predict(R, goalKm, at) {
  const lim = at || todayIso(), lo = addDays(lim, -120), lo2 = addDays(lim, -42), est = [];
  const races = R.filter((r) => r.typ === 'Wettkampf' && r.km && r.dauer_s && r.datum <= lim && r.datum >= lo);
  if (races.length) { const b = races.map((r) => ({ t: riegel(r.dauer_s, r.km, goalKm), r })).sort((a, c) => a.t - c.t)[0]; est.push({ t: b.t, src: 'Wettkampf am ' + dShort(b.r.datum) + ' (' + de(b.r.km, 2) + ' km in ' + dur(b.r.dauer_s) + ')' }); }
  const thr = R.filter((r) => r.typ === 'Qualität' && ['Schwelle', 'Tempo', 'Progression'].includes(r.intensitaet) && r.kern_pace_s && r.datum <= lim && r.datum >= lo2);
  if (thr.length) { const b = thr.slice().sort((a, c) => a.kern_pace_s - c.kern_pace_s || (a.datum < c.datum ? 1 : -1))[0]; est.push({ t: riegel(3600, 3600 / b.kern_pace_s, goalKm), src: b.intensitaet + ' am ' + dShort(b.datum) + ' (' + pace(b.kern_pace_s) + ' /km)' }); }
  if (!est.length) return null;
  const ts = est.map((e) => e.t), c = ts.reduce((a, v) => a + v, 0) / ts.length;
  return { t: c, lo: Math.min(...ts) * 0.985, hi: Math.max(...ts) * 1.015, est };
}
function firstPred(R, km) { if (!R.length) return null; for (let k = addDays(monday(R[0].datum), 6); k <= todayIso(); k = addDays(k, 7)) { const p = predict(R, km, k); if (p) return { d: k, ...p }; } return null; }
function verdict(pred, g, wl) {
  if (!pred || !g.zielzeit_s) return { cls: '', txt: 'keine Daten', pw: null };
  const need = (pred.t - g.zielzeit_s) / pred.t;
  if (need <= 0) return { cls: 'ok', txt: 'auf Kurs', pw: 0 };
  if (wl <= 0) return { cls: 'bad', txt: 'vorbei', pw: null };
  const pw = (need / wl) * 100;
  if (pw <= 0.25) return { cls: 'ok', txt: 'auf Kurs', pw };
  if (pw <= 0.5) return { cls: 'warn', txt: 'ambitioniert', pw };
  return { cls: 'bad', txt: 'sehr ambitioniert', pw };
}
function peakKm(g) { const d = g.distanz_km, base = d <= 5.5 ? 28 : d <= 11 ? 35 : d <= 22 ? 42 : 60; return Math.round(base * Math.max(0.75, Math.min(1.25, 330 / (g.zielzeit_s / d)))); }
function nextGoal() { const t = todayIso(); return goals().find((z) => z.datum >= t) || null; }
const weeksLeft = (g) => Math.max(0, Math.round((+parse(g.datum) - +parse(todayIso())) / (7 * DAY)));

// ============ UI-Hilfen ============
let toastT = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
const tag = (txt, cls) => h('span', { class: 'tag' + (cls ? ' ' + cls : ''), text: txt });
const typDot = (t) => h('i', { class: 'dot t-' + typKey(t), 'aria-hidden': 'true' });
function topbar(id, title, sub, right) {
  return h('header', { class: 'topbar' }, h('div', { class: 't' }, h('h1', { id: 'h-' + id, text: title }), sub ? h('p', { class: 'sub', text: sub }) : null), right || null);
}
const dataBtn = () => h('button', { class: 'iconbtn' + (cfg && S.err && !S.offline ? ' warn' : ''), type: 'button', 'aria-label': 'Daten, Import und Backup', onclick: () => openData() }, icon('daten'));
function runTitle(r) { return (r.intensitaet && r.typ === 'Qualität' ? r.intensitaet : TYPN[r.typ] || r.typ) + (r.ort === 'Band' ? ', Band' : ''); }
function runRow(r, opts) {
  const d = parse(r.datum);
  const bits = [r.kern, r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? r.hf + ' bpm' : null].filter(Boolean).join(', ');
  return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id), 'aria-label': dLong(r.datum) + ', ' + runTitle(r) + (r.km ? ', ' + de(r.km, 2) + ' Kilometer' : '') },
    h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
    h('span', { class: 'what' }, h('b', null, typDot(r.typ), h('span', { text: runTitle(r) })), h('small', { text: bits || (r.notiz || '') })),
    h('span', { class: 'amt' }, r.km ? de(r.km, 2) : '–', r.km ? h('small', { text: 'km' }) : null)));
}
function measure(host) { return Math.max(260, Math.round(host.clientWidth || host.parentElement.clientWidth || 340)); }
function drawLine(path) { if (!motion()) return; requestAnimationFrame(() => { const L = path.getTotalLength ? path.getTotalLength() : 0; if (!L) return; path.style.setProperty('--len', L); path.classList.add('drawn'); }); }

// ============ Navigation ============
const VIEWS = ['heute', 'training', 'koerper', 'ziel', 'verlauf'];
const R_ = { openDays: new Set(), wk: 0, view: 'heute', train: 'umfang', verlaufFilter: 'Alle', zielSel: null, strecke: null, rpSel: null };
function go(v) {
  if (!VIEWS.includes(v)) v = 'heute';
  R_.view = v;
  VIEWS.forEach((n) => $('#v-' + n).classList.toggle('on', n === v));
  $$('.nav [data-go]').forEach((b) => { if (b.dataset.go === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (location.hash !== '#' + v) history.replaceState(history.state, '', '#' + v);
  render();
  window.scrollTo(0, 0);
}
$$('.nav [data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
$('#fab').addEventListener('click', () => openRun(null));

function render() {
  const v = R_.view;
  $('#fab').hidden = !!gesperrt;
  if (gesperrt) { renderGesperrt(v); return; }
  const R = runs();
  try {
    if (v === 'heute') renderHeute(R);
    else if (v === 'training') renderTraining(R);
    else if (v === 'koerper') renderKoerper(R);
    else if (v === 'ziel') renderZiel(R);
    else renderVerlauf(R);
  } catch (e) { console.error(e); $('#v-' + v).replaceChildren(h('div', { class: 'screen' }, h('p', { class: 'empty', text: 'Beim Anzeigen ist ein Fehler aufgetreten: ' + e.message }))); }
}
// Speicher unlesbar: nichts überschreiben, erst sichern lassen
function renderGesperrt(v) {
  const sec = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Deine Daten lassen sich nicht lesen' })),
    h('p', { text: gesperrt.raw ? 'Der Speicher auf diesem Gerät ist beschädigt. Die App hat nichts überschrieben und gleicht nichts ab, bis du entscheidest.' : 'Der Browser gibt den Speicher gerade nicht frei. Schließ die App und öffne sie noch einmal.' }));
  if (gesperrt.raw) {
    const neu = h('button', { class: 'btn danger', type: 'button', onclick: () => { if (!neu.dataset.armed) { neu.dataset.armed = '1'; neu.textContent = 'Wirklich neu beginnen?'; return; } neuBeginnen(); } }, 'Neu beginnen');
    sec.append(h('p', { style: 'margin-top:10px', text: 'Sichere zuerst die Datei, sie lässt sich eventuell reparieren. ' + (cfg ? 'Beginnst du danach neu, holt der Geräte-Abgleich deine Daten zurück.' : 'Beginnst du danach neu, kannst du ein Backup laden.') }),
      h('div', { class: 'btnrow', style: 'margin-top:14px' }, h('button', { class: 'btn', type: 'button', onclick: () => saveFile(gesperrt.raw, 'laufcockpit-beschaedigt-' + todayIso() + '.json') }, 'Datei sichern'), neu));
  }
  $('#v-' + v).replaceChildren(h('div', { class: 'screen' }, topbar(v, 'Lauf-Cockpit', 'Daten geschützt'), sec));
}
function neuBeginnen() {
  store.laeufe = {}; store.ziele = {}; store.plan = {}; store.einst = {}; rest = {};
  meta = { h: {}, ts: {}, dead: {} };   // ohne Löschmarker: Der Abgleich holt Daten zurück, statt Löschungen zu verteilen
  gesperrt = null; try { persist(); } catch (e) { toast('Speichern fehlgeschlagen.'); }
  render(); if (cfg) runSync(true);
}
function saveFile(text, name) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
// Bleibt die App über Mitternacht offen, wandert die Anzeige mit. Eine von Hand gewählte Woche bleibt stehen.
let dayShown = todayIso();
function checkDay() {
  const t = todayIso(); if (t === dayShown) return false;
  if (R_.wk) R_.wk -= Math.round((+parse(monday(t)) - +parse(monday(dayShown))) / (7 * DAY));
  dayShown = t;
  if (openSheetEl) staleRender = true; else render();
  return true;
}
setInterval(checkDay, 20000);
window.addEventListener('focus', checkDay); window.addEventListener('pageshow', checkDay);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkDay(); });
let rzT, lastW = window.innerWidth;
window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - lastW) < 20) return; lastW = window.innerWidth; clearTimeout(rzT); rzT = setTimeout(render, 160); });

// ============ HEUTE ============
function weekLabel(off, mo) { return off === 0 ? 'Diese Woche' : off === 1 ? 'Nächste Woche' : off === -1 ? 'Letzte Woche' : 'Woche ' + isoWeek(mo); }
function weekRange(mo) { const a = parse(mo), e = parse(addDays(mo, 6)); return a.getUTCDate() + '.' + (a.getUTCMonth() !== e.getUTCMonth() ? ' ' + MON[a.getUTCMonth()] : '') + ' bis ' + e.getUTCDate() + '. ' + MON[e.getUTCMonth()]; }
function weekNav(off, mo, onPrev, onNext, canPrev, canNext, onToday) {
  return h('div', { class: 'weeknav' },
    h('button', { class: 'arrow', type: 'button', 'aria-label': 'Vorherige Woche', disabled: !canPrev, onclick: onPrev }, h('span', { 'aria-hidden': 'true', text: '‹' })),
    h('div', { class: 'wl', 'aria-live': 'polite' }, h('b', { text: weekLabel(off, mo) }), h('span', { text: weekRange(mo) }), off !== 0 && onToday ? h('button', { class: 'link', type: 'button', onclick: onToday }, 'Zur aktuellen Woche') : null),
    h('button', { class: 'arrow', type: 'button', 'aria-label': 'Nächste Woche', disabled: !canNext, onclick: onNext }, h('span', { 'aria-hidden': 'true', text: '›' })));
}
const WK_MAX = 8;
function renderHeute(R) {
  const t = todayIso(), cmo = monday(t);
  const minOff = R.length ? Math.round((+parse(monday(R[0].datum)) - +parse(cmo)) / (7 * DAY)) : -1;
  R_.wk = Math.max(Math.min(R_.wk || 0, WK_MAX), Math.min(minOff, 0));
  const off = R_.wk, mo = addDays(cmo, 7 * off), isCur = off === 0;
  const di = isCur ? (parse(t).getUTCDay() + 6) % 7 : -1;
  const wk = R.filter((r) => monday(r.datum) === mo);
  const km = wk.reduce((a, r) => a + (r.km || 0), 0);
  const plan = planFor(mo), kurz = planKurz(mo);
  const planned = TAGE.filter((k) => isRunPlan(plan[k])).length;
  const doneRuns = new Set(wk.map((r) => r.datum)).size;
  let gymAll = 0, gymDone = 0;
  for (let i = 0; i < 7; i++) gymEnts(mo, i).forEach((e) => { gymAll++; if (gymTicked(mo, i, e)) gymDone++; });
  let next = null;
  if (off >= 0) for (let i = Math.max(di, 0); i < 7; i++) { const day = addDays(mo, i); if (isRunPlan(plan[TAGE[i]]) && !wk.some((r) => r.datum === day)) { next = { i, p: plan[TAGE[i]] }; break; } }

  const root = h('div', { class: 'screen' });
  root.append(topbar('heute', 'Heute', dLong(t) + ', Woche ' + isoWeek(t), dataBtn()));

  // Hero: Wochenbahn mit Wochen-Navigation
  const hero = h('section', { class: 'hero', 'aria-label': weekLabel(off, mo) });
  const goWeek = (d) => { R_.wk = off + d; render(); };
  hero.append(weekNav(off, mo, () => goWeek(-1), () => goWeek(1), off > Math.min(minOff, 0), off < WK_MAX, () => { R_.wk = 0; render(); }));
  const future = off > 0;
  hero.append(h('div', { class: 'hero-top' },
    h('div', { class: 'hero-km' }, de(km, 1), h('small', { text: 'km' })),
    h('p', { class: 'hero-of' },
      future ? h('b', { text: plural(planned, 'Lauf', 'Läufe') }) : planned ? h('b', { text: Math.min(doneRuns, 99) + ' von ' + planned }) : h('b', { text: plural(wk.length, 'Lauf', 'Läufe') }),
      h('br'), future ? 'geplant' : planned ? 'geplanten Läufen' : (isCur ? 'diese Woche' : 'gelaufen'),
      gymAll ? h('span', { class: 'gw' }, h('br'), future ? gymAll + ' Gym geplant' : 'Gym ' + gymDone + ' von ' + gymAll) : null)));
  const lanes = h('div', { class: 'lanes' });
  let li = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDays(mo, i), dr = wk.filter((r) => r.datum === day), p = plan[TAGE[i]] || '';
    const isNext = isCur && next && next.i === i, isToday = day === t;
    const ents = kurzParse(kurz[TAGE[i]] || kurzAuto(p)), kz = kurzEl(ents);
    const ge = gymEnts(mo, i), gb = ge.length && ge.every((e) => gymTicked(mo, i, e)) ? h('span', { class: 'gbadge', title: 'Gym erledigt' }, icon('haken')) : null;
    const ics = (fb) => h('span', { class: 'ics' }, ...(ents.length ? [...new Set(ents.map((e) => e.kind))] : [fb]).map((k) => icon(k === 'gym' ? 'gym' : k === 'rest' ? 'moon' : 'run', 'ic')));
    let cls = 'lane', content;
    if (dr.length) {
      const k = dr.reduce((a, r) => a + (r.km || 0), 0), main = dr.slice().sort((a, b2) => (b2.km || 0) - (a.km || 0))[0];
      content = [h('span', { class: 'dn', text: TAGN[i] }), h('span', { class: 'kv', text: de(k, k >= 10 ? 0 : 1) }), kz, gb];
      lanes.append(h('button', { class: 'lane run' + (isToday ? ' today' : ''), type: 'button', style: '--i:' + (li++) + ';--c:' + TYPC[typKey(main.typ)], 'aria-label': TAGN[i] + ': ' + runTitle(main) + ', ' + de(k, 1) + ' km' + (gb ? ', Gym erledigt' : ''), onclick: () => openDetail(main.id) }, content));
      continue;
    }
    if (isNext) { cls += ' next'; content = [h('span', { class: 'dn', text: TAGN[i] }), ics('run'), kz, gb]; }
    else if (/gym|kraft/i.test(p)) { cls += ' gym'; content = [h('span', { class: 'dn', text: TAGN[i] }), ics('gym'), kz, gb]; }
    else if (day < t && isRunPlan(p)) { cls += ' missed'; content = [h('span', { class: 'dn', text: TAGN[i] }), h('span', { class: 'kv', text: '–' }), kz, gb]; }
    else if (isRunPlan(p)) { cls += future ? ' next' : ''; content = [h('span', { class: 'dn', text: TAGN[i] }), ics('run'), kz, gb]; }
    else { content = [h('span', { class: 'dn', text: TAGN[i] }), ics('rest'), kz, gb]; }
    lanes.append(h('div', { class: cls + (isToday ? ' today' : ''), role: 'img', 'aria-label': TAGN[i] + ': ' + (p || 'nichts geplant') + (gb ? ', Gym erledigt' : '') }, content));
  }
  const track = h('div', { class: 'track' }, lanes);
  // Wischen wechselt die Woche
  let sx = null, sy = null;
  track.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  track.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { const d = dx < 0 ? 1 : -1; const n = off + d; if (n <= WK_MAX && n >= Math.min(minOff, 0)) goWeek(d); } });
  hero.append(track);
  if (isCur) {
    if (next) hero.append(h('div', { class: 'hero-next' }, h('span', { class: 'ic' }, icon('run')), h('span', { class: 'tx' }, h('b', { text: next.p }), h('span', { text: next.i === di ? 'Heute' : 'Als Nächstes, ' + WTAG[(next.i + 1) % 7] }))));
    else hero.append(h('div', { class: 'hero-next' }, h('span', { class: 'ic' }, icon('ziel')), h('span', { class: 'tx' }, h('b', { text: Object.keys(plan).length ? 'Keine weiteren Läufe geplant' : 'Noch kein Plan für diese Woche' }), h('span', { text: Object.keys(plan).length ? 'Erholung zählt auch. Mit › siehst du die nächste Woche.' : 'Leg den Plan an, dann zeigt die Bahn deine Woche.' }))));
  }
  if (isCur && di >= 0) { const ge = gymEnts(mo, di); if (ge.length) hero.append(h('div', { class: 'gchks hero-g' }, h('span', { class: 'gh' }, icon('gym'), 'Gym heute'), ...ge.map((e) => gymRow(mo, di, e)))); }
  // Tagesplan der gewählten Woche
  if (Object.keys(plan).length || wk.length) {
    const ul = h('ul', { class: 'plan', 'aria-label': 'Plan ' + weekLabel(off, mo) });
    const det = planDetails(mo);
    for (let i = 0; i < 7; i++) {
      const day = addDays(mo, i), p = plan[TAGE[i]] || '', dr = wk.filter((r) => r.datum === day), dt = det[TAGE[i]] || '';
      const ge = gymEnts(mo, i), gn = ge.filter((e) => gymTicked(mo, i, e)).length, gAll = ge.length > 0 && gn === ge.length;
      const dot = dr.length ? 'done' : gAll ? 'gdone' : /gym|kraft/i.test(p) ? 'gym' : (isCur && next && next.i === i) ? 'next' : '';
      const gst = !ge.length ? null : gAll ? tag('✓ Gym', 'ok') : gn ? tag(gn + '/' + ge.length + ' Gym', 'dusk') : (isCur && day < t ? tag('Gym offen', '') : null);
      const status = dr.length ? tag('✓ ' + dr.map((x) => de(x.km, 1)).join(' + ') + ' km', 'ok') : (day < t && isRunPlan(p) ? tag('offen', '') : gst);
      const cells = [h('span', { class: 'pd ' + dot, 'aria-hidden': 'true' }), h('span', { class: 'dd', text: TAGN[i] }), h('span', { class: 'tt' + (p || dr.length ? '' : ' none'), text: p || (dr.length ? runTitle(dr[0]) : '–') }), h('span', { class: 'st' }, status, (dt || dr.length || p) ? icon('chev', 'chev') : null)];
      if (!dt && !dr.length && !p) { ul.append(h('li', { class: day === t ? 'today' : null }, h('div', { class: 'prow' }, cells))); continue; }
      const open = R_.openDays.has(day);
      const pid = 'pd-' + day;
      const panel = h('div', { class: 'pdet', id: pid, hidden: !open },
        ernLine(day),
        dt ? h('p', { class: 'ptxt', text: dt }) : (!dr.length ? h('p', { class: 'ptxt none' }, 'Für diesen Tag sind noch keine Details hinterlegt. ', h('button', { class: 'link', type: 'button', onclick: () => openPlan(mo) }, 'Details ergänzen')) : null),
        ge.length ? h('div', { class: 'gchks' }, ge.map((e) => gymRow(mo, i, e))) : null,
        dr.map((r) => h('button', { class: 'prun', type: 'button', onclick: () => openDetail(r.id) }, typDot(r.typ), h('span', null, h('b', { text: 'Gelaufen: ' + runTitle(r) }), h('small', { text: [r.km ? de(r.km, 2) + ' km' : null, r.dauer_s ? dur(r.dauer_s) : null, r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? r.hf + ' bpm' : null].filter(Boolean).join(', ') })), h('span', { class: 'go', 'aria-hidden': 'true', text: '›' }))));
      const btn = h('button', { class: 'prow', type: 'button', 'aria-expanded': String(open), 'aria-controls': pid, onclick: () => { const o = btn.getAttribute('aria-expanded') !== 'true'; btn.setAttribute('aria-expanded', String(o)); panel.hidden = !o; if (o) R_.openDays.add(day); else R_.openDays.delete(day); } }, cells);
      ul.append(h('li', { class: (day === t ? 'today ' : '') + 'has-det' }, btn, panel));
    }
    hero.append(ul);
  }
  hero.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => openPlan(mo) }, Object.keys(plan).length ? 'Plan bearbeiten' : 'Plan anlegen')));
  root.append(hero);
  root.append(ernCard(t));
  const cwk = R.filter((r) => monday(r.datum) === cmo), ckm = cwk.reduce((a, r) => a + (r.km || 0), 0);

  // Kennzahlen
  const g = nextGoal(), gKm = g ? g.distanz_km : 21.0975, pred = predict(R, gKm);
  const st = streak(R);
  const thr = R.filter((r) => ['Schwelle', 'Progression'].includes(r.intensitaet) && r.kern_pace_s);
  const lt = thr[thr.length - 1];
  const W = weeks(R, addDays(cmo, -28), t), prev4 = W.slice(0, 4), avg4 = prev4.reduce((a, w) => a + w.km, 0) / 4;

  const sZ = h('button', { class: 'stat', type: 'button', onclick: () => go('ziel') }, h('span', { class: 'k', text: g ? g.name + ', Ziel ' + dur(g.zielzeit_s).replace(/:00$/, '') : 'Halbmarathon' }),
    h('span', { class: 'v' }, pred ? dur(pred.t) : '–'),
    g && pred ? h('span', { class: 'd' }, tag(verdict(pred, g, weeksLeft(g)).txt, verdict(pred, g, weeksLeft(g)).cls)) : h('span', { class: 'd', text: pred ? 'Schätzung heute' : 'Noch keine Schätzung' }));
  if (g && pred) { const p0 = firstPred(R, gKm); if (p0 && p0.t > g.zielzeit_s) sZ.append(goalBar(p0, pred, g, true)); }
  const sF = h('button', { class: 'stat', type: 'button', onclick: () => go('koerper') }, h('span', { class: 'k', text: 'Ferse' }), st.total ? h('span', { class: 'v' }, String(st.n), h('small', { text: st.n === 1 ? 'Lauf' : 'Läufe' })) : h('span', { class: 'v', text: '–' }), h('span', { class: 'd', text: st.total ? 'in Folge ohne deutliches Signal' : 'Noch keine Einträge' }), st.total ? fersenStrip(R, 14) : null);
  const sS = h('button', { class: 'stat', type: 'button', onclick: () => { R_.train = 'quali'; go('training'); } }, h('span', { class: 'k', text: 'Schwellentempo' }), h('span', { class: 'v' }, lt ? pace(lt.kern_pace_s) : '–', lt ? h('small', { text: '/km' }) : null), h('span', { class: 'd', text: lt ? dShort(lt.datum) + ', ' + (lt.kern || '') : 'Noch keine Schwelle' }));
  const sU = h('button', { class: 'stat', type: 'button', onclick: () => { R_.train = 'umfang'; go('training'); } }, h('span', { class: 'k', text: 'Vier-Wochen-Schnitt' }), h('span', { class: 'v' }, de(avg4, 1), h('small', { text: 'km/Woche' })), h('span', { class: 'd', text: R.length ? 'Obergrenze nächste Woche ' + de(Math.max(ckm, W[3] ? W[3].km : 0) * 1.1, 0) + ' km' : 'Noch keine Läufe' }));
  root.append(h('div', { class: 'grid2' }, sZ, sF, sS, sU));

  // Zuletzt
  const last = R.slice(-3).reverse();
  root.append(h('div', { class: 'panel-h', style: 'margin:6px 4px -6px' }, h('h2', { class: 'section-t', style: 'padding:0', text: 'Zuletzt gelaufen' }), R.length > 3 ? h('button', { class: 'link', type: 'button', onclick: () => go('verlauf') }, 'Alle anzeigen') : null));
  if (last.length) root.append(h('ul', { class: 'list' }, last.map((r) => runRow(r))));
  else root.append(h('div', { class: 'panel empty' }, h('p', { text: 'Noch keine Läufe auf diesem Gerät.' }), h('div', { class: 'btnrow', style: 'justify-content:center' }, h('button', { class: 'btn', type: 'button', onclick: () => openRun(null) }, 'Ersten Lauf eintragen'), h('button', { class: 'btn sec', type: 'button', onclick: () => openData() }, 'Backup laden'))));
  $('#v-heute').replaceChildren(root);
}
function goalBar(p0, pred, g, compact) {
  const pct = Math.max(0, Math.min(1, (p0.t - pred.t) / (p0.t - g.zielzeit_s)));
  const wrap = h('div', { class: 'goalbar', role: 'img', 'aria-label': 'Von ' + dur(p0.t) + ' am ' + dShort(p0.d) + ' Richtung Ziel ' + dur(g.zielzeit_s) + ': ' + Math.round(pct * 100) + ' Prozent des Wegs' });
  wrap.append(h('span', { class: 'rail' }), h('span', { class: 'fill', style: 'width:' + (pct * 100) + '%' }), h('span', { class: 'finish' }), h('span', { class: 'me', style: 'left:' + (pct * 100) + '%' }));
  if (!compact) wrap.append(h('span', { class: 'l', style: 'left:0', text: dShort(p0.d) + ': ' + dur(p0.t) }), h('span', { class: 'l r', text: 'Ziel ' + dur(g.zielzeit_s) }));
  return wrap;
}
function fersenStrip(R, n) {
  const F = R.filter((r) => r.ferse != null).slice(-n);
  const st = h('div', { class: 'strip', role: 'img', 'aria-label': 'Letzte ' + F.length + ' Fersenwerte: ' + F.map((r) => FERSE[r.ferse]).join(', ') });
  F.forEach((r) => st.append(h('i', { class: 'f' + r.ferse, title: dShort(r.datum) + ': ' + FERSE[r.ferse] })));
  return st;
}

// ============ TRAINING ============
function renderTraining(R) {
  const root = h('div', { class: 'screen' });
  const t = todayIso();
  const W = weeks(R, addDays(monday(t), -7 * 4), t), full = W.slice(0, 4), avg4 = full.reduce((a, w) => a + w.km, 0) / 4;
  root.append(topbar('training', 'Training', R.length ? 'Im Schnitt ' + de(avg4, 1) + ' km pro Woche über die letzten vier vollen Wochen' : 'Noch keine Läufe', dataBtn()));
  const tabs = [['umfang', 'Umfang'], ['quali', 'Qualität'], ['long', 'Long Runs'], ['strecken', 'Strecken']];
  root.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Ansicht' }, tabs.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(R_.train === k), onclick: () => { R_.train = k; render(); } }, n))));
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:14px' });
  root.append(body);
  $('#v-training').replaceChildren(root);
  if (!R.length) { body.append(h('div', { class: 'panel empty', text: 'Sobald Läufe eingetragen sind, siehst du hier Umfang, Qualitätseinheiten und Long Runs.' })); return; }

  if (R_.train === 'umfang') {
    const p = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Kilometer pro Woche' }), h('span', { class: 'aside', text: '12 Wochen' })));
    const host = h('div', { class: 'chart' }); p.append(host); body.append(p);
    const ro = h('p', { class: 'readout', 'aria-live': 'polite' }); p.append(ro);
    p.append(h('div', { class: 'legend' }, TYPS.map((ty) => h('span', null, h('i', { class: 'dot t-' + ty }), TYPN[ty])), h('span', null, h('i', { class: 'dot', style: 'background:transparent;border:1.5px dashed var(--bahn)' }), 'Obergrenze +10 %')));
    chartWeeks(host, ro, R, 12);
    const cur = weeks(R, monday(t), t)[0], prev = W[3];
    body.append(h('dl', { class: 'kv k3' },
      h('div', null, h('dt', { text: 'Diese Woche' }), h('dd', null, de(cur.km, 1), h('small', { text: 'km' }))),
      h('div', null, h('dt', { text: 'Vorwoche' }), h('dd', null, de(prev ? prev.km : 0, 1), h('small', { text: 'km' }))),
      h('div', null, h('dt', { text: 'Gesamt' }), h('dd', null, de(R.reduce((a, r) => a + (r.km || 0), 0), 0), h('small', { text: 'km' })))));
  }
  if (R_.train === 'quali') {
    const Q = R.filter((r) => r.typ === 'Qualität');
    const groups = ['Schwelle', 'Progression', 'Tempo', '10-km-Tempo', 'VO2max', 'Fartlek', 'Berg'];
    groups.push(...Array.from(new Set(Q.map((r) => r.intensitaet || '').filter((x) => x && !groups.includes(x)))), '');
    body.append(h('p', { class: 'lede', text: 'Nach Format getrennt, denn vergleichen lassen sich nur gleiche Formate.' }));
    for (const gname of groups) {
      const rows = Q.filter((r) => (r.intensitaet || '') === gname).reverse();
      if (!rows.length) continue;
      body.append(h('h2', { class: 'section-t', text: gname || 'Ohne Format' }));
      body.append(h('ul', { class: 'list' }, rows.map((r) => {
        const d = parse(r.datum);
        return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id) },
          h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
          h('span', { class: 'what' }, h('b', null, h('span', { text: r.kern || '–' })), h('small', { text: [r.ort === 'Band' ? 'Band' : 'draußen', r.hf_max ? 'Puls bis ' + r.hf_max : null, r.rpe ? 'RPE ' + r.rpe : null].filter(Boolean).join(', ') })),
          h('span', { class: 'amt' }, r.kern_pace_s ? pace(r.kern_pace_s) : '–', h('small', { text: '/km' }))));
      })));
    }
    if (!Q.length) body.append(h('div', { class: 'panel empty', text: 'Noch keine Qualitätseinheiten eingetragen.' }));
  }
  if (R_.train === 'long') {
    const L = R.filter((r) => r.typ === 'Long');
    const p = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Dauer der Long Runs' }), h('span', { class: 'aside', text: 'Farbe: Energie' })));
    const host = h('div', { class: 'chart' }); p.append(host);
    const ro = h('p', { class: 'readout', 'aria-live': 'polite' }); p.append(ro); body.append(p);
    chartLongs(host, ro, L);
    body.append(h('ul', { class: 'list' }, L.slice().reverse().map((r) => {
      const d = parse(r.datum);
      return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id) },
        h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
        h('span', { class: 'what' }, h('b', null, h('span', { text: durShort(r.dauer_s) + ', ' + de(r.km, 1) + ' km' }), r.energie ? tag(r.energie, ETAG[r.energie]) : null), h('small', { text: [r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? r.hf + ' bpm' : null, r.hm ? r.hm + ' Hm' : null].filter(Boolean).join(', ') })),
        h('span', { class: 'amt' }, r.hm != null ? String(r.hm) : '–', h('small', { text: 'Hm' }))));
    })));
  }
  if (R_.train === 'strecken') {
    const names = Array.from(new Set(R.map((r) => r.strecke).filter(Boolean))).sort();
    body.append(h('p', { class: 'lede', text: 'Dieselbe Runde an verschiedenen Tagen ist der fairste Vergleich, den hügeliges Gelände zulässt. Weniger Herzschläge pro Kilometer heißt: Die Grundlage wird besser.' }));
    if (!names.length) { body.append(h('div', { class: 'panel empty', text: 'Noch keine Strecke benannt. Gib beim Eintragen eines Laufs eine Strecke an, dann erscheint sie hier.' })); return; }
    if (!R_.strecke || !names.includes(R_.strecke)) R_.strecke = names[0];
    body.append(h('div', { class: 'chips', role: 'group', 'aria-label': 'Strecke' }, names.map((n) => h('button', { type: 'button', 'aria-pressed': String(n === R_.strecke), onclick: () => { R_.strecke = n; render(); } }, n))));
    const SR = R.filter((r) => r.strecke === R_.strecke).reverse();
    const best = Math.min(...SR.filter((r) => r.hf && r.pace_s).map((r) => r.hf * r.pace_s / 60));
    body.append(h('ul', { class: 'list' }, SR.map((r) => {
      const d = parse(r.datum), hk = r.hf && r.pace_s ? Math.round(r.hf * r.pace_s / 60) : null;
      return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id) },
        h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
        h('span', { class: 'what' }, h('b', null, h('span', { text: (r.pace_s ? pace(r.pace_s) + ' /km' : '–') + (r.hf ? ' bei ' + r.hf + ' bpm' : '') }), hk && Math.round(best) === hk && SR.length > 1 ? tag('bester', 'ok') : null), h('small', { text: [TYPN[r.typ], r.km ? de(r.km, 2) + ' km' : null, r.notiz].filter(Boolean).join(', ') })),
        h('span', { class: 'amt' }, hk ? String(hk) : '–', h('small', { text: 'Schl./km' }))));
    })));
  }
}

function chartWeeks(host, ro, R, n) {
  const t = todayIso(), first = monday(R[0].datum);
  const start = [addDays(monday(t), -7 * (n - 1)), first].sort().pop();
  const W = weeks(R, start, t), cur = W[W.length - 1], lastFull = W.length > 1 ? W[W.length - 2] : null;
  const ghost = { woche: addDays(cur.woche, 7), km: Math.round(Math.max(cur.km, lastFull ? lastFull.km : 0) * 1.1 * 10) / 10, ghost: true };
  const pts = W.concat([ghost]);
  const w = measure(host), hgt = 220, m = { t: 26, r: 4, b: 26, l: 26 };
  const step = (w - m.l - m.r) / pts.length, bw = Math.min(34, step * 0.66);
  const max = Math.max(10, ...pts.map((p) => p.km)) * 1.12;
  const niceMax = Math.ceil(max / 10) * 10;
  const y = (v) => hgt - m.b - (v / niceMax) * (hgt - m.t - m.b);
  const x = (i) => m.l + step * i + (step - bw) / 2;
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': 'Kilometer pro Woche, gestapelt nach Art des Laufs' });
  for (let v = 0; v <= niceMax; v += niceMax > 40 ? 20 : 10) { svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', text: v })); }
  const rx = Math.min(7, bw / 3.2);
  const defs = s('defs'); svg.append(defs);
  let sel = W.length - 1;
  const groups = [];
  W.forEach((wk, i) => {
    const g = s('g', { class: motion() ? 'grow' : null, style: '--i:' + i + (wk === cur ? ';opacity:.55' : '') });
    if (wk.km) {
      const cid = 'cw' + i + Math.random().toString(36).slice(2, 6);
      defs.append(s('clipPath', { id: cid }, s('rect', { x: x(i), y: y(wk.km), width: bw, height: y(0) - y(wk.km) + rx, rx })));
      const inner = s('g', { 'clip-path': 'url(#' + cid + ')' });
      let acc = 0;
      TYPS.forEach((ty) => { const v = wk.t[ty] || 0; if (!v) return; inner.append(s('rect', { x: x(i), y: y(acc + v), width: bw, height: Math.max(0, y(acc) - y(acc + v)), fill: TYPC[ty] })); acc += v; });
      g.append(inner);
    }
    svg.append(g); groups.push(g);
  });
  const gi = pts.length - 1;
  svg.append(s('rect', { x: x(gi) + .75, y: y(ghost.km), width: bw - 1.5, height: y(0) - y(ghost.km), rx, fill: 'var(--bahn-soft)', stroke: 'var(--bahn)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }));
  svg.append(s('text', { class: 'vl', x: x(gi) + bw / 2, y: y(ghost.km) - 8, 'text-anchor': 'middle', style: 'fill:var(--bahn)', text: '≤' + de(ghost.km, 0) }));
  const dense = step < 34, maxKm = Math.max(...W.map((p) => p.km));
  W.forEach((wk, i) => { if (wk.km && (!dense || wk === cur || wk.km === maxKm)) svg.append(s('text', { class: 'vl', x: x(i) + bw / 2, y: y(wk.km) - 8, 'text-anchor': 'middle', text: de(wk.km, wk.km >= 10 ? 0 : 1) })); });
  const every = Math.ceil(46 / step);
  pts.forEach((p, i) => { if ((pts.length - 1 - i) % every === 0) svg.append(s('text', { x: x(i) + bw / 2, y: hgt - 6, 'text-anchor': 'middle', style: p.ghost ? 'fill:var(--bahn);font-weight:600' : null, text: p.ghost ? 'nächste' : dNum(p.woche) })); });
  const show = (i) => {
    const wk = W[i]; sel = i;
    ro.replaceChildren(h('b', { text: 'Woche ab ' + dShort(wk.woche) + ': ' + de(wk.km, 1) + ' km' }), wk.n ? ' in ' + wordRuns(wk.n) : '', wk.n ? ' (' + TYPS.filter((ty) => wk.t[ty]).map((ty) => TYPN[ty] + ' ' + de(wk.t[ty], 1)).join(', ') + ')' : '', i === W.length - 1 ? '. Laufende Woche.' : '.');
    selBar.setAttribute('x', x(i)); selBar.setAttribute('width', bw);
  };
  const selBar = s('rect', { x: x(sel), y: hgt - m.b + 3, width: bw, height: 3, rx: 1.5, fill: 'var(--ink)' }); svg.append(selBar);
  W.forEach((wk, i) => svg.append(s('rect', { class: 'hit', x: m.l + step * i, y: m.t, width: step, height: hgt - m.t - m.b + 4, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': 'Woche ab ' + dShort(wk.woche) + ', ' + de(wk.km, 1) + ' Kilometer', onclick: () => show(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i); } } })));
  host.replaceChildren(svg);
  show(sel);
}

function chartLongs(host, ro, L) {
  if (!L.length) { host.replaceChildren(h('p', { class: 'empty', text: 'Noch keine Long Runs eingetragen.' })); ro.hidden = true; return; }
  ro.hidden = false;
  const D = L.slice(-14);
  const w = measure(host), hgt = 200, m = { t: 24, r: 4, b: 26, l: 30 };
  const step = (w - m.l - m.r) / D.length, bw = Math.min(30, step * 0.62);
  const maxMin = Math.max(90, ...D.map((r) => (r.dauer_s || 0) / 60));
  const top = Math.ceil(maxMin / 15) * 15;
  const y = (v) => hgt - m.b - (v / top) * (hgt - m.t - m.b);
  const x = (i) => m.l + step * i + (step - bw) / 2;
  const col = { gut: 'var(--ok-fill)', normal: 'var(--dusk-fill)', schwer: 'var(--apricot)', kraftlos: 'var(--bad)' };
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': 'Dauer der Long Runs in Minuten, eingefärbt nach Energiegefühl' });
  for (let v = 0; v <= top; v += 30) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', text: v }));
  D.forEach((r, i) => {
    const mi = (r.dauer_s || 0) / 60;
    svg.append(s('rect', { class: motion() ? 'grow' : null, style: '--i:' + i, x: x(i), y: y(mi), width: bw, height: Math.max(0, y(0) - y(mi)), rx: Math.min(6, bw / 3), fill: col[r.energie] || 'var(--line-2)' }));
    if (step > 30 || i === D.length - 1) svg.append(s('text', { class: 'vl', x: x(i) + bw / 2, y: y(mi) - 7, 'text-anchor': 'middle', text: Math.round(mi) }));
    if (i % Math.ceil(52 / step) === (D.length - 1) % Math.ceil(52 / step)) svg.append(s('text', { x: x(i) + bw / 2, y: hgt - 6, 'text-anchor': 'middle', text: dShort(r.datum) }));
  });
  const show = (i) => { const r = D[i]; ro.replaceChildren(h('b', { text: dShort(r.datum) + ': ' + durShort(r.dauer_s) }), ', ' + de(r.km, 2) + ' km', r.hm ? ', ' + r.hm + ' Hm' : '', r.energie ? ', Energie ' + r.energie : '', r.notiz ? '. ' + r.notiz : ''); };
  D.forEach((r, i) => svg.append(s('rect', { class: 'hit', x: m.l + step * i, y: m.t, width: step, height: hgt - m.t - m.b, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': dShort(r.datum) + ', ' + durShort(r.dauer_s), onclick: () => show(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i); } } })));
  host.replaceChildren(svg);
  const lg = h('div', { class: 'legend' }, Object.entries(col).map(([k, c]) => h('span', null, h('i', { class: 'dot', style: 'background:' + c }), k)));
  host.append(lg);
  show(D.length - 1);
}

// ============ KÖRPER ============
function renderKoerper(R) {
  const st = streak(R);
  const root = h('div', { class: 'screen' });
  root.append(topbar('koerper', 'Körper', st.total ? plural(st.n, 'Lauf', 'Läufe') + ' in Folge ohne deutliches Fersensignal' : 'Noch keine Fersenwerte', dataBtn()));
  const p = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Ferse nach jedem Lauf' }), h('span', { class: 'aside', text: 'Selbsteinschätzung' })));
  const host = h('div', { class: 'chart' }); p.append(host);
  const ro = h('p', { class: 'readout', 'aria-live': 'polite' }); p.append(ro);
  root.append(p);
  // Energie / Schlaf / Magen
  const E = R.filter((r) => r.energie || r.schlaf || r.magen).reverse();
  const L = R.filter((r) => r.typ === 'Long' && r.energie);
  const cnt = (k) => L.filter((r) => r.energie === k).length;
  root.append(h('h2', { class: 'section-t', text: 'Energie bei Long Runs' }));
  root.append(h('dl', { class: 'kv k4' }, ['gut', 'normal', 'schwer', 'kraftlos'].map((k) => h('div', null, h('dt', { text: k }), h('dd', { text: String(cnt(k)) })))));
  root.append(h('h2', { class: 'section-t', text: 'Notizen zu Energie, Schlaf und Magen' }));
  if (E.length) root.append(h('ul', { class: 'list' }, E.map((r) => {
    const d = parse(r.datum);
    return h('li', null, h('button', { class: 'row', type: 'button', onclick: () => openDetail(r.id) },
      h('span', { class: 'when' }, h('b', { text: d.getUTCDate() }), h('span', { text: MON[d.getUTCMonth()] })),
      h('span', { class: 'what' }, h('b', { style: 'flex-wrap:wrap' }, r.energie ? tag('Energie ' + r.energie, ETAG[r.energie]) : null, r.schlaf ? tag('Schlaf ' + r.schlaf, r.schlaf === 'gut' ? 'ok' : r.schlaf === 'schlecht' ? 'warn' : '') : null, r.magen ? tag('Magen ' + r.magen, r.magen === 'ok' ? 'ok' : 'warn') : null), h('small', { text: runTitle(r) + (r.notiz ? ', ' + r.notiz : '') })),
      h('span')));
  })));
  else root.append(h('div', { class: 'panel empty', text: 'Noch keine Einträge.' }));
  root.append(ernPanel());
  $('#v-koerper').replaceChildren(root);
  chartFerse(host, ro, R);
}
function chartFerse(host, ro, R) {
  const t = todayIso();
  const RR = R.filter((r) => r.datum >= addDays(t, -150));
  if (!RR.length) { host.replaceChildren(h('p', { class: 'empty', text: 'Noch keine Läufe.' })); ro.hidden = true; return; }
  ro.hidden = false;
  const w = measure(host), hgt = 200, m = { t: 12, r: 10, b: 26, l: 86 };
  const t0 = +parse(RR[0].datum), t1 = Math.max(+parse(RR[RR.length - 1].datum), t0 + DAY);
  const x = (d) => m.l + 8 + ((+parse(d) - t0) / (t1 - t0)) * (w - m.l - m.r - 16);
  const y = (lv) => m.t + (3 - lv) / 3.4 * (hgt - m.t - m.b - 18);
  const yNone = hgt - m.b - 4;
  const svg = s('svg', { class: 'fline', viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': 'Fersenwert nach jedem Lauf, von ruhig bis Schmerz' });
  const lc = ['var(--ok)', 'var(--warn)', 'var(--bad)', 'var(--bad)'], dc = ['var(--ok-fill)', 'var(--apricot)', 'var(--bad)', 'var(--bad)'];
  for (let lv = 0; lv <= 3; lv++) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(lv), y2: y(lv) }), s('text', { class: 'lv', x: 0, y: y(lv) + 4, style: 'fill:' + lc[lv], text: FERSE[lv] }));
  svg.append(s('text', { x: 0, y: yNone + 4, text: 'kein Eintrag' }));
  const M = RR.filter((r) => r.ferse != null);
  if (M.length > 1) { const path = s('path', { d: M.map((r, i) => (i ? 'L' : 'M') + x(r.datum).toFixed(1) + ' ' + y(r.ferse).toFixed(1)).join(' '), fill: 'none', stroke: 'var(--line-2)', 'stroke-width': 2, 'stroke-linejoin': 'round' }); svg.append(path); drawLine(path); }
  const months = []; for (let d = RR[0].datum.slice(0, 7) + '-01'; d <= t; d = iso(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)))) if (d >= RR[0].datum) months.push(d);
  months.forEach((d) => svg.append(s('text', { x: x(d), y: hgt - 6, 'text-anchor': 'middle', text: MON[parse(d).getUTCMonth()] })));
  const show = (r) => ro.replaceChildren(h('b', { text: dLong(r.datum) + ': ' }), r.ferse != null ? 'Ferse ' + FERSE[r.ferse] : 'kein Fersen-Eintrag', ', ' + runTitle(r) + (r.km ? ', ' + de(r.km, 1) + ' km' : ''), r.notiz ? '. ' + r.notiz : '');
  RR.forEach((r) => {
    const cy = r.ferse != null ? y(r.ferse) : yNone, cx = x(r.datum);
    if (r.ferse != null) svg.append(s('circle', { cx, cy, r: 6.5, fill: dc[r.ferse], stroke: '#fff', 'stroke-width': 2 }));
    else svg.append(s('circle', { cx, cy, r: 3.5, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.3 }));
    svg.append(s('circle', { class: 'hit', cx, cy, r: 14, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': dShort(r.datum) + ': ' + (r.ferse != null ? FERSE[r.ferse] : 'kein Eintrag'), onclick: () => show(r), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(r); } } }));
  });
  host.replaceChildren(svg);
  const lastM = M[M.length - 1] || RR[RR.length - 1];
  show(lastM);
}


// ============ Ernährung (Tagesbedarf, grob) ============
const ERN_DEF = { alltag: 1.35, defizit: 300, pause_long: true, diaet: false };
const ERN_KJ = { lauf: 0.9, locker: 0.135, quali: 0.145, gym: 0.04 };   // netto über dem Ruhebedarf: kcal je kg und km bzw. je kg und Minute
function cleanErn(p) {
  if (!p || typeof p !== 'object') return null;
  const n = (v, lo, hi) => { v = +v; return isFinite(v) && v >= lo && v <= hi ? v : null; };
  const gr = n(p.groesse_cm, 120, 230), gw = n(p.gewicht_kg, 30, 200), al = n(p.alter, 14, 99);
  if (!gr || !gw || !al) return null;
  const df = n(p.defizit, 0, 700);
  return { groesse_cm: Math.round(gr), gewicht_kg: Math.round(gw * 10) / 10, alter: Math.round(al), alltag: n(p.alltag, 1.1, 2) || ERN_DEF.alltag, diaet: !!p.diaet, defizit: df == null ? ERN_DEF.defizit : Math.round(df / 50) * 50, pause_long: p.pause_long !== false };
}
const ernProfil = () => { const p = store.einst.ernaehrung; return p && p.gewicht_kg > 0 && p.groesse_cm > 0 && p.alter > 0 ? Object.assign({}, ERN_DEF, p) : null; };
const ernGrund = (p) => 10 * p.gewicht_kg + 6.25 * p.groesse_cm - 5 * p.alter + 5;   // Mifflin-St Jeor, Männer
const r50 = (v) => Math.round(v / 50) * 50, r5 = (v) => Math.round(v / 5) * 5;
function minOf(t, strict) { const m = String(t || '').replace(/,/g, '.').match(strict ? /(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*(?:min|′|')/ : /(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?/); if (!m) return null; const a = +m[1], b = m[2] ? +m[2] : a; return (a + b) / 2; }
function ernUnits(day) {
  const mo = monday(day), k = TAGE[(parse(day).getUTCDay() + 6) % 7], p = planFor(mo)[k] || '';
  const ents = kurzParse(planKurz(mo)[k] || kurzAuto(p)).filter((e) => e.kind !== 'rest');
  return ents.map((e) => {
    let min = minOf(e.dur, false); if (min == null && ents.length === 1) min = minOf(p, true);
    const ctx = e.label + ' ' + (ents.length === 1 ? p : '');
    const long = e.kind === 'run' && /long/i.test(ctx), quali = e.kind === 'run' && !long && /fartlek|schwelle|tempo|intervall|progress|berg|quali|vo2|renn|steiger/i.test(ctx);
    if (min == null) min = e.kind === 'gym' ? (/rumpf|core/i.test(e.label) ? 15 : 45) : 40;
    return { label: e.label, kind: e.kind, long, quali, min };
  });
}
function ernTag(day) {
  const p = ernProfil(); if (!p) return null;
  const kg = p.gewicht_kg, grund = ernGrund(p), basis = grund * p.alltag, units = ernUnits(day);
  const done = Object.values(store.laeufe).filter((r) => r.datum === day), parts = [];
  if (done.length) parts.push(['Lauf', done.reduce((a, r) => a + (r.km ? r.km * ERN_KJ.lauf * kg : r.dauer_s ? r.dauer_s / 60 * ERN_KJ.locker * kg : 0), 0)]);
  units.forEach((u) => { if (u.kind === 'gym') parts.push([u.label, u.min * ERN_KJ.gym * kg]); else if (!done.length) parts.push([u.label, u.min * (u.quali ? ERN_KJ.quali : ERN_KJ.locker) * kg]); });
  const train = parts.reduce((a, x) => a + x[1], 0), bedarf = r50(basis + train);
  const long = units.some((u) => u.long) || done.some((r) => r.typ === 'Long'), run = done.length > 0 || units.some((u) => u.kind === 'run'), gym = units.some((u) => u.kind === 'gym');
  const quali = units.some((u) => u.quali) || done.some((r) => r.typ === 'Qualität' || r.typ === 'Wettkampf');
  const typ = long ? 'Long Run' : run && gym ? 'Lauf und Gym' : run ? (quali ? 'Qualitätslauf' : 'Lauftag') : gym ? 'Gym-Tag' : 'Ruhetag';
  const pause = p.diaet && p.pause_long && (long || ernUnits(addDays(day, 1)).some((u) => u.long)), aktiv = p.diaet && !pause;
  const ziel = aktiv ? r50(Math.max(bedarf - p.defizit, grund * 1.2)) : bedarf;
  const prot = r5(kg * (aktiv ? 1.9 : 1.7)), fat = r5(Math.max(kg, ziel * 0.25 / 9)), carb = r5(Math.max(0, (ziel - prot * 4 - fat * 9) / 4));
  return { bedarf, ziel, aktiv, pause, diaet: p.diaet, typ, long, prot, fat, carb, train: Math.round(train), basis: Math.round(basis), parts };
}
function ernMacroDl(t) {
  const kv = (k, v) => h('div', null, h('dt', { text: k }), h('dd', null, String(v), h('small', { text: 'g' })));
  return h('dl', { class: 'kv k3' }, kv('Eiweiß', t.prot), kv('Kohlenhydrate', t.carb), kv('Fett', t.fat));
}
function ernCard(day) {
  const t = ernTag(day), sec = h('section', { class: 'panel ern' });
  if (!t) {
    sec.append(h('div', { class: 'panel-h' }, h('h2', { text: 'Bedarf heute' })), h('p', { class: 'hint', style: 'margin-bottom:12px', text: 'Grober Tagesbedarf aus deinem Plan, mit Eiweiß, Kohlenhydraten und Fett. Dafür brauche ich Größe, Gewicht und Alter.' }), h('button', { class: 'btn ghost', type: 'button', onclick: () => openErn() }, 'Ernährung einrichten'));
    return sec;
  }
  sec.append(h('div', { class: 'panel-h' }, h('h2', { text: 'Bedarf heute' }), tag(t.typ, 'dusk')));
  sec.append(h('div', { class: 'ern-big' }, h('span', { class: 'n', text: de(t.aktiv ? t.ziel : t.bedarf, 0) }), h('small', { text: 'kcal' })));
  sec.append(h('p', { class: 'ern-sub', text: t.aktiv ? 'Diät: Bedarf ' + de(t.bedarf, 0) + ', Ziel mit Defizit ' + de(t.ziel, 0) + ' kcal' : t.diaet && t.pause ? 'Diät pausiert (Long-Run-Tag oder Vortag)' : 'Grobe Schätzung, ±10 %' }));
  sec.append(ernMacroDl(t));
  sec.append(h('div', { class: 'btnrow' }, h('button', { class: 'link', type: 'button', onclick: () => openErn() }, 'Ernährung bearbeiten')));
  return sec;
}
function ernLine(day) {
  const t = ernTag(day); if (!t) return null;
  return h('p', { class: 'ptxt ern-l' }, h('b', { text: (t.aktiv ? 'Ziel ca. ' + de(t.ziel, 0) : 'Bedarf ca. ' + de(t.bedarf, 0)) + ' kcal' }), ', Eiweiß ' + t.prot + ' g, Kohlenhydrate ' + t.carb + ' g, Fett ' + t.fat + ' g' + (t.aktiv ? ' (Bedarf ' + de(t.bedarf, 0) + ')' : ''));
}
function ernPanel() {
  const p = ernProfil();
  const sec = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Ernährung' }), h('span', { class: 'aside', text: p ? (p.diaet ? 'Diät an' : 'Diät aus') : 'noch nicht eingerichtet' })));
  if (p) {
    const g = ernGrund(p), kv = (k, v, u) => h('div', null, h('dt', { text: k }), h('dd', null, v, u ? h('small', { text: u }) : null));
    sec.append(h('dl', { class: 'kv k3' }, kv('Grundumsatz', de(r50(g), 0), 'kcal'), kv('Ruhetag', de(r50(g * p.alltag), 0), 'kcal'), kv('Alltag', de(p.alltag, 2))));
  } else sec.append(h('p', { class: 'hint', style: 'margin-bottom:12px', text: 'Größe, Gewicht und Alter eintragen, dann rechnet die App den Tagesbedarf aus deinem Plan.' }));
  sec.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => openErn() }, p ? 'Ernährung bearbeiten' : 'Ernährung einrichten')));
  sec.append(h('details', { style: 'margin-top:12px' }, h('summary', { style: 'font-weight:700;cursor:pointer;min-height:28px' }, 'Wie der Bedarf entsteht'),
    h('div', { style: 'display:flex;flex-direction:column;gap:10px;margin-top:10px;font-size:15px;color:var(--ink-2)' },
      h('p', { text: 'Grundumsatz nach Mifflin-St Jeor aus Größe, Gewicht und Alter, mal Alltagsfaktor für den Tag ohne Training. Dazu kommt das Training aus deinem Plan, jeweils netto über dem Ruhebedarf.' }),
      h('p', { text: 'Laufen: 0,9 kcal je kg und km, abgeleitet aus deinen Garmin-Läufen nach Abzug des Grundumsatzes. Ist ein Lauf eingetragen, zählt der echte Lauf statt des Plans. Gym: bewusst konservativ 0,04 kcal je kg und Minute, also etwa 140 kcal für 50 Minuten.' }),
      h('p', { text: 'Eiweiß 1,7 g je kg (mit Diät 1,9), Fett mindestens 1 g je kg und etwa 25 % der Energie, der Rest sind Kohlenhydrate. Das sind Richtwerte, keine Vorgaben. Alles ist auf 5 g bzw. 50 kcal gerundet und kann um etwa 10 % danebenliegen.' }),
      h('p', { text: 'Die Diät rechnet nur, wenn du sie einschaltest. Dann zieht sie das gewählte Defizit ab (nie unter 1,2 × Grundumsatz) und kann am Long-Run-Tag und am Tag davor pausieren.' }))));
  return sec;
}
const fe = $('#f-ern');
function openErn() {
  const p = ernProfil();
  $('#e-gr').value = p ? p.groesse_cm : ''; $('#e-gw').value = p ? de(p.gewicht_kg, 1).replace(/,0$/, '') : ''; $('#e-al').value = p ? p.alter : '';
  const q = p || ERN_DEF;
  chipsSet('alltag', ['1.3', '1.35', '1.45', '1.55'].includes(String(q.alltag)) ? String(q.alltag) : '1.35', fe);
  chipsSet('diaet', q.diaet ? '1' : '0', fe); chipsSet('defizit', String(q.defizit), fe); chipsSet('pause', q.pause_long ? '1' : '0', fe);
  $('#e-diet').hidden = !q.diaet; $('#e-err').textContent = ''; setBasis($('#s-ern'));
  openSheet($('#s-ern'));
}
$('[data-chips="diaet"]', fe).addEventListener('change', () => { $('#e-diet').hidden = chipsGet('diaet', fe) !== '1'; });
fe.addEventListener('submit', (e) => {
  e.preventDefault(); const err = $('#e-err'); err.textContent = '';
  const num = (id) => parseFloat(String($(id).value).trim().replace(',', '.'));
  const d = cleanErn({ groesse_cm: num('#e-gr'), gewicht_kg: num('#e-gw'), alter: num('#e-al'), alltag: +chipsGet('alltag', fe) || 1.35, diaet: chipsGet('diaet', fe) === '1', defizit: +chipsGet('defizit', fe) || 300, pause_long: chipsGet('pause', fe) !== '0' });
  if (!d) { err.textContent = 'Bitte Größe in cm, Gewicht in kg und Alter in Jahren eintragen.'; return; }
  store.einst.ernaehrung = { ...(store.einst.ernaehrung || {}), ...d };
  if (!save()) return;
  closeSheet($('#s-ern')); toast('Ernährung gespeichert'); render();
});

// ============ ZIEL ============
const RP_ART = ['flach', 'auf', 'steil', 'ab'];
function cleanRennplan(a) {
  if (!Array.isArray(a) || !a.length) return null;
  const out = [];
  for (const x of a.slice(0, 12)) {
    if (!x) return null;
    const von = +x.von, bis = +x.bis, p = +x.pace_s;
    if (!(von >= 0 && bis > von && bis <= 100 && p >= 120 && p <= 900)) return null;
    out.push({ name: String(x.name || '').slice(0, 40), von, bis, pace_s: Math.round(p * 100) / 100, art: RP_ART.includes(x.art) ? x.art : 'flach', hinweis: String(x.hinweis || '').slice(0, 160) });
  }
  return out;
}
function cleanHoehe(a) {
  if (!Array.isArray(a) || a.length < 2) return null;
  const out = []; let last = -1;
  for (const p of a.slice(0, 80)) {
    if (!Array.isArray(p)) return null;
    const km = +p[0], m = +p[1];
    if (!(km >= last && km <= 100 && m > -500 && m < 9000)) return null;
    out.push([Math.round(km * 100) / 100, Math.round(m)]); last = km;
  }
  return out;
}
function elevAt(H, km) {
  if (km <= H[0][0]) return H[0][1];
  for (let i = 1; i < H.length; i++) if (km <= H[i][0]) { const [x0, y0] = H[i - 1], [x1, y1] = H[i]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (km - x0) / (x1 - x0); }
  return H[H.length - 1][1];
}
function segPts(H, von, bis) { return [[von, elevAt(H, von)]].concat(H.filter((p) => p[0] > von && p[0] < bis), [[bis, elevAt(H, bis)]]); }
const signM = (v) => (v < 0 ? '\u2212' : '+') + Math.abs(Math.round(v)) + ' m';
function rennplanPanel(g) {
  const S = g.rennplan, H = g.hoehe && g.hoehe.length > 1 ? g.hoehe : null, n = S.length;
  const cum = []; let c = 0; S.forEach((x) => { c += (x.bis - x.von) * x.pace_s; cum.push(c); });
  const info = S.map((x) => { const pts = H ? segPts(H, x.von, x.bis) : null; let up = 0, dn = 0; if (pts) for (let k = 1; k < pts.length; k++) { const d = pts[k][1] - pts[k - 1][1]; if (d > 0) up += d; else dn -= d; } return { up, dn, net: pts ? pts[pts.length - 1][1] - pts[0][1] : 0 }; });
  const hm = (i) => { if (!H) return ''; const x = S[i], q = info[i]; return x.art === 'ab' ? signM(-q.dn) : x.art === 'flach' ? '+' + Math.round(q.up) + '/\u2212' + Math.round(q.dn) + ' m' : signM(q.up); };
  const sec = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Rennplan' }), h('span', { class: 'aside', text: 'Summe ' + dur(c) })));
  if (g.renn_notiz) sec.append(h('p', { class: 'hint', style: 'margin-bottom:14px', text: g.renn_notiz }));
  const host = h('div', { class: 'chart rpchart' }), ro = h('p', { class: 'readout', 'aria-live': 'polite' });
  if (H) sec.append(host, ro);
  else { sec.append(h('div', { class: 'rp-strip', role: 'img', 'aria-label': 'Streckenabschnitte im Maßstab: ' + S.map((x) => x.name).join(', ') }, S.map((x) => h('span', { class: 'rp-' + x.art, style: 'flex:' + (x.bis - x.von) }))), h('div', { class: 'rp-scale' }, h('span', { text: de(S[0].von, 0) + ' km' }), h('span', { text: de(S[n - 1].bis, 1) + ' km' }))); ro.hidden = true; }
  const lis = [], groups = [];
  const sel = () => (R_.rpSel != null && R_.rpSel < n ? R_.rpSel : null);
  const pick = (i) => { R_.rpSel = sel() === i ? null : i; apply(); };
  function apply() {
    const k = sel();
    groups.forEach((gr, i) => { gr.classList.toggle('dim', k != null && i !== k); gr.classList.toggle('sel', i === k); });
    lis.forEach((li, i) => { li.classList.toggle('on', i === k); li.firstChild.setAttribute('aria-pressed', String(i === k)); });
    if (!H) return;
    if (k == null) {
      let up = 0, dn = 0; for (let j = 1; j < H.length; j++) { const d = H[j][1] - H[j - 1][1]; if (d > 0) up += d; else dn -= d; }
      const top = H.reduce((m, p) => (p[1] > m[1] ? p : m), H[0]);
      ro.replaceChildren(h('b', { text: 'Ganze Strecke: ' }), 'höchster Punkt ' + Math.round(top[1]) + ' m bei km ' + de(top[0], 1) + ', Profil grob gelesen. Tippe einen Abschnitt an.');
      return;
    }
    const x = S[k], q = info[k], len = x.bis - x.von, grad = len ? q.net / (len * 10) : 0;
    ro.replaceChildren(h('b', { text: x.name + ' ' }), 'km ' + de(x.von, 1) + ' bis ' + de(x.bis, 1) + ', ' + pace(x.pace_s) + ' /km, ' + hm(k) + (x.art === 'auf' || x.art === 'steil' ? ', Steigung Ø ' + de(grad, 1) + ' %' : x.art === 'ab' ? ', Gefälle Ø ' + de(-grad, 1) + ' %' : '') + ', Durchgang ' + dur(cum[k]));
  }
  function draw() {
    if (!H) { apply(); return; }
    const w = measure(host), hgt = 214, m = { t: 30, r: 10, b: 26, l: 40 }, k0 = S[0].von, k1 = S[n - 1].bis;
    const ys = H.map((p) => p[1]); const lo = Math.floor((Math.min(...ys) - 8) / 50) * 50, hi = Math.ceil((Math.max(...ys) + 4) / 50) * 50;
    const X = (km) => m.l + (km - k0) / (k1 - k0) * (w - m.l - m.r), Y = (e) => m.t + (hi - e) / (hi - lo) * (hgt - m.t - m.b);
    const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'group', 'aria-label': 'Höhenprofil mit Rennplan' });
    for (let v = lo; v <= hi; v += 50) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: Y(v), y2: Y(v) }), s('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end', text: v + ' m' }));
    for (let t = 0; t <= k1; t += 5) svg.append(s('text', { x: X(t), y: hgt - 6, 'text-anchor': t === 0 ? 'start' : 'middle', text: t + (t + 5 > k1 ? ' km' : '') }));
    groups.length = 0;
    S.forEach((x, i) => {
      const pts = segPts(H, x.von, x.bis), ln = pts.map((p, j) => (j ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
      const gr = s('g', { class: 'rpc rpc-' + x.art });
      gr.append(s('path', { class: 'a', d: ln + ' L' + X(x.bis).toFixed(1) + ' ' + Y(lo).toFixed(1) + ' L' + X(x.von).toFixed(1) + ' ' + Y(lo).toFixed(1) + 'Z' }), s('path', { class: 'l', d: ln, fill: 'none' }));
      const wd = X(x.bis) - X(x.von); gr.append(s('text', { class: 'vl rpl' + (wd < 34 ? ' narrow' : ''), x: (X(x.von) + X(x.bis)) / 2, y: 16, 'text-anchor': 'middle', text: pace(x.pace_s) }));
      svg.append(gr); groups.push(gr);
    });
    S.slice(1).forEach((x) => svg.append(s('line', { class: 'rpb', x1: X(x.von), x2: X(x.von), y1: m.t - 4, y2: hgt - m.b })));
    const top = H.reduce((mm, p) => (p[1] > mm[1] ? p : mm), H[0]);
    svg.append(s('circle', { cx: X(top[0]), cy: Y(top[1]), r: 4.5, fill: 'var(--bahn)', stroke: '#fff', 'stroke-width': 2 }), s('text', { class: 'rpt', x: X(top[0]) - 9, y: Y(top[1]) + 4, 'text-anchor': 'end', text: Math.round(top[1]) + ' m' }));
    S.map((x, i) => ({ x, i, wd: X(x.bis) - X(x.von) })).sort((a, b) => b.wd - a.wd).forEach(({ x, i, wd }) => {
      const cx = (X(x.von) + X(x.bis)) / 2, ww = Math.max(28, wd);
      svg.append(s('rect', { class: 'hit', x: cx - ww / 2, y: 0, width: ww, height: hgt - m.b, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': x.name + ', ' + pace(x.pace_s) + ' pro Kilometer', onclick: () => pick(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); } } }));
    });
    host.replaceChildren(svg); apply();
  }
  sec.append(h('ul', { class: 'list rp' }, S.map((x, i) => {
    const li = h('li', null,
      h('button', { class: 'row', type: 'button', 'aria-pressed': 'false', style: 'grid-template-columns:minmax(0,1fr) auto', onclick: () => pick(i) },
        h('span', { class: 'what' }, h('b', null, h('i', { class: 'dot rp-' + x.art }), h('span', { text: x.name })), h('small', { text: 'km ' + de(x.von, 1) + ' bis ' + de(x.bis, 1) + (H ? ', ' + hm(i) : '') + ', Durchgang ' + dur(cum[i]) })),
        h('span', { class: 'amt' }, pace(x.pace_s), h('small', { text: '/km' }))),
      x.hinweis ? h('p', { class: 'rp-h', text: x.hinweis }) : null);
    lis.push(li); return li;
  })));
  return { el: sec, draw };
}
function renderZiel(R) {
  const root = h('div', { class: 'screen' });
  const Z = goals();
  if (!R_.zielSel || !store.ziele[R_.zielSel]) R_.zielSel = (nextGoal() || Z[Z.length - 1] || {}).id || null;
  const g = R_.zielSel ? { ...store.ziele[R_.zielSel], id: R_.zielSel } : null;
  root.append(topbar('ziel', 'Ziel', g ? g.name + ', ' + dFull(g.datum) : 'Noch kein Wettkampf eingetragen', h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Wettkampf hinzufügen', onclick: () => openGoal(null) }, icon('plus'))));
  if (Z.length > 1) root.append(h('div', { class: 'chips', role: 'group', 'aria-label': 'Wettkampf' }, Z.map((z) => h('button', { type: 'button', 'aria-pressed': String(z.id === R_.zielSel), onclick: () => { R_.zielSel = z.id; render(); } }, z.name))));

  if (!g) {
    root.append(h('section', { class: 'panel' }, h('p', { class: 'lede', style: 'padding:0', text: 'Trag einen Wettkampf mit Datum und Zielzeit ein. Das Cockpit schätzt dann nach jedem Lauf neu, wo du stehst, wie groß die Lücke ist und ob dein Umfang bis zum Termin reicht.' }), h('div', { class: 'btnrow', style: 'margin-top:14px' }, h('button', { class: 'btn', type: 'button', onclick: () => openGoal(null) }, icon('plus'), 'Wettkampf hinzufügen'))));
    root.append(h('h2', { class: 'section-t', text: 'Schätzung heute' }));
    root.append(h('ul', { class: 'list' }, [['5 km', 5], ['10 km', 10], ['Halbmarathon', 21.0975], ['Marathon', 42.195]].map(([n, d]) => { const p = predict(R, d); return h('li', null, h('div', { class: 'row', style: 'grid-template-columns:minmax(0,1fr) auto' }, h('span', { class: 'what' }, h('b', { text: n }), h('small', { text: p ? 'Spanne ' + dur(p.lo) + ' bis ' + dur(p.hi) : 'zu wenig Daten' })), h('span', { class: 'amt', text: p ? dur(p.t) : '–' }))); })));
    root.append(methodBox());
    $('#v-ziel').replaceChildren(root);
    return;
  }
  const pred = predict(R, g.distanz_km), wl = weeksLeft(g), v = verdict(pred, g, wl);
  const gap = pred ? (pred.t - g.zielzeit_s) / g.distanz_km : null;
  const hero = h('section', { class: 'hero' });
  hero.append(h('div', { class: 'hero-top' }, h('div', null, h('p', { class: 'hint', text: 'Schätzung heute' }), h('div', { class: 'hero-km', text: pred ? dur(pred.t) : '–' })), h('p', { class: 'hero-of' }, tag(v.txt, v.cls), h('br'), 'Ziel ', h('b', { text: dur(g.zielzeit_s) }))));
  const p0 = firstPred(R, g.distanz_km);
  if (pred && p0 && p0.t > g.zielzeit_s) hero.append(goalBar(p0, pred, g, false));
  hero.append(h('dl', { class: 'kv k3' },
    h('div', null, h('dt', { text: 'Lücke' }), h('dd', null, gap == null ? '–' : String(Math.max(0, Math.round(gap))), h('small', { text: 's/km' }))),
    h('div', null, h('dt', { text: 'Noch' }), h('dd', null, String(wl), h('small', { text: wl === 1 ? 'Woche' : 'Wochen' }))),
    h('div', null, h('dt', { text: 'Zieltempo' }), h('dd', null, pace(g.zielzeit_s / g.distanz_km), h('small', { text: '/km' })))));
  if (pred) hero.append(h('p', { class: 'hint', text: 'Spanne ' + dur(pred.lo) + ' bis ' + dur(pred.hi) + '. Grundlage: ' + pred.est.map((e) => e.src).join('; ') + '.' + (v.pw ? ' Nötig sind etwa ' + de(v.pw, 2) + ' % Verbesserung pro Woche.' : '') }));
  hero.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => openGoal(g) }, 'Wettkampf bearbeiten')));
  root.append(hero);
  const rp = g.rennplan && g.rennplan.length ? rennplanPanel(g) : null;
  if (rp) root.append(rp.el);

  const p1 = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Wie sich die Schätzung entwickelt' })));
  const c1 = h('div', { class: 'chart' }); const r1 = h('p', { class: 'readout', 'aria-live': 'polite' }); p1.append(c1, r1); root.append(p1);
  const p2 = h('section', { class: 'panel' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Reicht der Umfang bis zum Termin?' })));
  const t2 = h('p', { class: 'hint', style: 'margin-bottom:10px' }); const c2 = h('div', { class: 'chart' }); const r2 = h('p', { class: 'readout', 'aria-live': 'polite' });
  p2.append(t2, c2, r2); root.append(p2);
  root.append(methodBox());
  $('#v-ziel').replaceChildren(root);
  if (rp) rp.draw();
  chartPrognose(c1, r1, R, g);
  chartPfad(c2, t2, r2, R, g, wl);
}
function methodBox() {
  return h('details', { class: 'panel' }, h('summary', { style: 'font-weight:700;cursor:pointer;min-height:28px' }, 'Wie die Schätzung entsteht'),
    h('div', { style: 'display:flex;flex-direction:column;gap:10px;margin-top:10px;font-size:15px;color:var(--ink-2)' },
      h('p', { text: 'Zwei Quellen fließen ein: Wettkämpfe der letzten 120 Tage, hochgerechnet mit der Riegel-Formel (Zeit × (Zieldistanz / Distanz) hoch 1,06), und das schnellste Kernteil-Tempo einer Schwellen-, Tempo- oder Progressionseinheit der letzten sechs Wochen, gelesen als Tempo für etwa eine Stunde. Liegen beide vor, zählt der Mittelwert.' }),
      h('p', { text: 'Die Einschätzung teilt die nötige Verbesserung durch die verbleibenden Wochen: bis 0,25 % pro Woche auf Kurs, bis 0,5 % ambitioniert, darüber sehr ambitioniert. Am meisten verbessert ein echter Testlauf über 5 oder 10 km die Schätzung.' }),
      h('p', { text: 'Der Umfangs-Richtwert hängt von Distanz und Zieltempo ab. Der Pfad steigert höchstens 10 % pro Woche, plant nach drei Aufbauwochen eine leichtere Woche und endet mit zwei Wochen Taper.' })));
}
function chartPrognose(host, ro, R, g) {
  const t = todayIso(), P = [];
  if (R.length) for (let k = addDays(monday(R[0].datum), 6); k <= addDays(t, 6); k = addDays(k, 7)) { const d = k > t ? t : k; const p = predict(R, g.distanz_km, d); if (p) P.push({ d, ...p }); }
  if (!P.length) { host.replaceChildren(h('p', { class: 'empty', text: 'Noch zu wenig Daten für einen Verlauf.' })); ro.hidden = true; return; }
  const w = measure(host), hgt = 210, m = { t: 14, r: 40, b: 26, l: 44 };
  const tA = +parse(P[0].d), tB = Math.max(+parse(g.datum), tA + 7 * DAY);
  const x = (d) => m.l + ((+parse(d) - tA) / (tB - tA)) * (w - m.l - m.r);
  const all = P.flatMap((p) => [p.lo, p.hi]).concat(g.zielzeit_s);
  let lo = Math.min(...all) * 0.985, hi = Math.max(...all) * 1.01;
  const stp = hi - lo > 2400 ? 600 : hi - lo > 720 ? 300 : 120;
  lo = Math.floor(lo / stp) * stp; hi = Math.ceil(hi / stp) * stp;
  const y = (v) => m.t + (hi - v) / (hi - lo) * (hgt - m.t - m.b);
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': 'Verlauf der Zeitschätzung bis zum Wettkampf' });
  for (let v = lo; v <= hi; v += stp) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', text: dur(v).replace(/:00$/, '') }));
  for (let d = P[0].d.slice(0, 7) + '-01'; +parse(d) <= tB; d = iso(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)))) if (+parse(d) >= tA) svg.append(s('text', { x: x(d), y: hgt - 6, 'text-anchor': 'middle', text: MON[parse(d).getUTCMonth()] }));
  svg.append(s('line', { x1: m.l, x2: w - m.r, y1: y(g.zielzeit_s), y2: y(g.zielzeit_s), stroke: 'var(--dusk)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
  svg.append(s('circle', { cx: x(g.datum), cy: y(g.zielzeit_s), r: 6, fill: 'var(--dusk)' }), s('text', { x: x(g.datum) + 10, y: y(g.zielzeit_s) + 4, style: 'fill:var(--dusk);font-weight:700', text: 'Ziel' }));
  if (P.length > 1) svg.append(s('path', { d: P.map((p, i) => (i ? 'L' : 'M') + x(p.d).toFixed(1) + ' ' + y(p.hi).toFixed(1)).join(' ') + ' ' + P.slice().reverse().map((p) => 'L' + x(p.d).toFixed(1) + ' ' + y(p.lo).toFixed(1)).join(' ') + 'Z', fill: 'var(--bahn-soft)' }));
  if (P.length > 1) { const pa = s('path', { d: P.map((p, i) => (i ? 'L' : 'M') + x(p.d).toFixed(1) + ' ' + y(p.t).toFixed(1)).join(' '), fill: 'none', stroke: 'var(--bahn)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }); svg.append(pa); drawLine(pa); }
  const show = (p) => ro.replaceChildren(h('b', { text: 'Stand ' + dShort(p.d) + ': ' + dur(p.t) }), ' (Spanne ' + dur(p.lo) + ' bis ' + dur(p.hi) + '). Grundlage: ' + p.est.map((e) => e.src).join('; ') + '.');
  P.forEach((p, i) => { const last = i === P.length - 1; svg.append(s('circle', { cx: x(p.d), cy: y(p.t), r: last ? 6 : 3.5, fill: 'var(--bahn)', stroke: '#fff', 'stroke-width': 2 })); svg.append(s('circle', { class: 'hit', cx: x(p.d), cy: y(p.t), r: 14, fill: 'transparent', tabindex: '0', role: 'button', 'aria-label': 'Stand ' + dShort(p.d) + ': ' + dur(p.t), onclick: () => show(p), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(p); } } })); });
  host.replaceChildren(svg);
  show(P[P.length - 1]);
}
function chartPfad(host, txt, ro, R, g, wl) {
  const t = todayIso(), end = monday(g.datum);
  const W = R.length ? weeks(R, [addDays(monday(t), -7 * 8), monday(R[0].datum)].sort().pop(), t) : [];
  const full = W.slice(-5, -1), cur4 = full.reduce((a, w) => a + w.km, 0) / Math.max(1, full.length);
  const lastFull = full.length ? full[full.length - 1].km : 0, base = Math.max(cur4, lastFull), peak = peakKm(g);
  const steps = base > 0 ? Math.max(0, Math.ceil(Math.log(peak / base) / Math.log(1.1))) : null;
  const need = steps == null ? null : steps + Math.floor(steps / 3), avail = wl - 2;
  txt.textContent = 'Für ' + dur(g.zielzeit_s) + ' ist ein Spitzenumfang um ' + peak + ' km pro Woche ein vernünftiger Richtwert. Deine letzte volle Woche hatte ' + de(lastFull, 1) + ' km, der Vier-Wochen-Schnitt liegt bei ' + de(cur4, 1) + ' km. ' + (need == null ? '' : need <= avail ? 'Mit höchstens +10 % pro Woche und Entlastungswochen erreichst du ihn in etwa ' + need + ' Wochen, also vor dem Taper.' : 'Mit höchstens +10 % pro Woche bräuchtest du etwa ' + need + ' Wochen, es bleiben aber nur ' + Math.max(0, avail) + '.');
  if (!W.length || end <= monday(t)) { host.replaceChildren(h('p', { class: 'empty', text: !W.length ? 'Noch keine Läufe.' : 'Der Wettkampf liegt in dieser Woche oder ist vorbei.' })); ro.hidden = true; return; }
  ro.hidden = false;
  const path = []; let level = base, built = 0;
  for (let wk = addDays(monday(t), 7); wk <= end; wk = addDays(wk, 7)) {
    const left = Math.round((+parse(end) - +parse(wk)) / (7 * DAY)); let km;
    if (left <= 1) km = peak * (left === 1 ? 0.7 : 0.5);
    else { built++; if (built % 4 === 0) km = level * 0.8; else { level = Math.min(peak, level * 1.1); km = level; } }
    path.push({ woche: wk, km: Math.round(km * 10) / 10, plan: true });
  }
  const all = W.concat(path);
  const w = measure(host), hgt = 200, m = { t: 14, r: 44, b: 26, l: 28 };
  const step = (w - m.l - m.r) / all.length, bw = Math.max(3, Math.min(16, step * 0.6));
  const top = Math.ceil(Math.max(peak, ...all.map((p) => p.km)) * 1.1 / 10) * 10;
  const y = (v) => hgt - m.b - v / top * (hgt - m.t - m.b);
  const x = (i) => m.l + step * i + (step - bw) / 2;
  const svg = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, role: 'img', 'aria-label': 'Bisheriger Wochenumfang und möglicher Aufbaupfad bis zum Wettkampf' });
  for (let v = 0; v <= top; v += top > 50 ? 20 : 10) svg.append(s('line', { class: 'gl', x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }), s('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', text: v }));
  svg.append(s('line', { x1: m.l, x2: w - m.r, y1: y(peak), y2: y(peak), stroke: 'var(--dusk)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }), s('text', { x: w - m.r + 6, y: y(peak) + 4, style: 'fill:var(--dusk);font-weight:700', text: peak + ' km' }));
  all.forEach((p, i) => svg.append(s('rect', { x: x(i), y: y(p.km), width: bw, height: Math.max(0, y(0) - y(p.km)), rx: Math.min(4, bw / 2.5), fill: p.plan ? 'var(--bahn-soft)' : 'var(--bahn-fill)', stroke: p.plan ? 'var(--bahn-fill)' : null, 'stroke-width': p.plan ? 1 : null, 'stroke-dasharray': p.plan ? '3 2' : null })));
  let lastM = -1; all.forEach((p, i) => { const mo = parse(p.woche).getUTCMonth(); if (mo !== lastM) { lastM = mo; svg.append(s('text', { x: x(i) + bw / 2, y: hgt - 6, 'text-anchor': 'start', text: MON[mo] })); } });
  const show = (i) => { const p = all[i]; ro.replaceChildren(h('b', { text: 'Woche ab ' + dShort(p.woche) + ': ' + de(p.km, 1) + ' km' }), p.plan ? ' als möglicher Pfad, kein Plan.' : ' gelaufen.'); };
  all.forEach((p, i) => svg.append(s('rect', { class: 'hit', x: m.l + step * i, y: m.t, width: step, height: hgt - m.t - m.b, fill: 'transparent', onclick: () => show(i) })));
  host.replaceChildren(svg);
  host.append(h('div', { class: 'legend' }, h('span', null, h('i', { class: 'dot', style: 'background:var(--bahn-fill);border-radius:3px' }), 'gelaufen'), h('span', null, h('i', { class: 'dot', style: 'background:var(--bahn-soft);border:1px dashed var(--bahn-fill);border-radius:3px' }), 'möglicher Pfad'), h('span', null, h('i', { class: 'dot', style: 'background:var(--dusk);height:2px;border-radius:0' }), 'Richtwert')));
  show(W.length - 1);
}

// ============ VERLAUF ============
function renderVerlauf(R) {
  const root = h('div', { class: 'screen' });
  const km = R.reduce((a, r) => a + (r.km || 0), 0);
  root.append(topbar('verlauf', 'Verlauf', R.length ? plural(R.length, 'Lauf', 'Läufe') + ', ' + de(km, 0) + ' km seit ' + dFull(R[0].datum) : 'Noch keine Läufe', dataBtn()));
  const filters = ['Alle', 'Locker', 'Long', 'Qualität', 'Wettkampf'];
  root.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Filter' }, filters.map((f) => h('button', { type: 'button', 'aria-pressed': String(R_.verlaufFilter === f), onclick: () => { R_.verlaufFilter = f; render(); } }, f === 'Long' ? 'Long' : f))));
  const F = R.filter((r) => R_.verlaufFilter === 'Alle' || r.typ === R_.verlaufFilter).reverse();
  if (!F.length) root.append(h('div', { class: 'panel empty' }, h('p', { text: R.length ? 'Keine Läufe in dieser Auswahl.' : 'Noch keine Läufe auf diesem Gerät. Trag deinen ersten Lauf ein oder lade ein Backup.' }), !R.length ? h('div', { class: 'btnrow', style: 'justify-content:center;margin-top:12px' }, h('button', { class: 'btn sec', type: 'button', onclick: () => openData() }, 'Backup laden')) : null));
  let curM = null, ul = null;
  F.forEach((r) => {
    const mk = r.datum.slice(0, 7);
    if (mk !== curM) {
      curM = mk; const inM = F.filter((x) => x.datum.slice(0, 7) === mk), mkm = inM.reduce((a, x) => a + (x.km || 0), 0);
      root.append(h('p', { class: 'month', text: MONL[+mk.slice(5, 7) - 1] + ' ' + mk.slice(0, 4) + ': ' + de(mkm, 0) + ' km in ' + wordRuns(inM.length) }));
      ul = h('ul', { class: 'list' }); root.append(ul);
    }
    ul.append(runRow(r));
  });
  $('#v-verlauf').replaceChildren(root);
}

// ============ Sheets ============
let openSheetEl = null, zurueck = false;   // zurueck: history.back() läuft schon, nicht doppelt auslösen
function openSheet(d) {
  if (openSheetEl && openSheetEl !== d) closeSheet(openSheetEl, true, true);
  d.classList.remove('closing');
  const war = d.open && openSheetEl === d;
  if (!d.open) d.showModal();
  openSheetEl = d;
  if (!war) history.pushState({ sheet: d.id }, '', location.hash);
  const b = $('.sheet-b', d); if (b) b.scrollTop = 0;
}
function closeSheet(d, fromPop, instant) {
  if (!d || !d.open) return;
  basis.delete(d);
  if (!fromPop && history.state && history.state.sheet === d.id) { zurueck = true; history.back(); return; }
  const done = () => { d.classList.remove('closing'); unask(d); if (openSheetEl === d) openSheetEl = null; d.close(); if (staleRender && !openSheetEl) { staleRender = false; render(); } };
  if (instant || !motion()) { done(); return; }
  d.classList.add('closing');
  setTimeout(done, 190);
}
// Ungespeicherte Eingaben: Stand beim Öffnen merken und vor dem Verwerfen fragen
const basis = new Map();
function formVals(root) { const o = {}; $$('input,textarea', root).forEach((e) => { if (e.id) o[e.id] = e.value; }); $$('[data-chips]', root).forEach((g) => { o['c:' + g.dataset.chips] = chipsGet(g.dataset.chips, root); }); return o; }
const setBasis = (d) => basis.set(d, formVals(d));
const isDirty = (d) => { if (!d || !basis.has(d)) return false; const a = basis.get(d), b = formVals(d); return Object.keys(b).some((k) => a[k] !== b[k]); };
function unask(d) { const b = $('.ask', d); if (b) b.remove(); const f = $('.sheet-f', d); if (f) f.hidden = false; }
// Nach einer Antwort erscheint die Fußleiste an derselben Stelle: Der zweite Klick eines Doppelklicks darf dort nichts auslösen
let ruhBis = 0;
document.addEventListener('click', (e) => { if (Date.now() < ruhBis && e.target.closest && e.target.closest('.sheet-f')) { e.preventDefault(); e.stopPropagation(); } }, true);
function ask(d, text, acts) {
  unask(d); const f = $('.sheet-f', d); f.hidden = true;
  const bar = h('div', { class: 'ask', role: 'alertdialog', 'aria-label': text }, h('p', { text }), h('div', { class: 'btnrow' }, acts.map(([t, cls, fn]) => h('button', { class: 'btn ' + cls, type: 'button', onclick: () => { ruhBis = Date.now() + 500; unask(d); if (fn) fn(); } }, t))));
  f.after(bar); $('button', bar).focus();
}
// Schließen mit Rückfrage; then läuft danach (z. B. ein anderer Dialog, der sich öffnen soll)
function tryClose(d, then) {
  if (!isDirty(d)) { closeSheet(d); if (then) setTimeout(then, 230); return; }
  ask(d, 'Deine Änderungen sind noch nicht gespeichert.', [['Weiter bearbeiten', 'sec'], ['Verwerfen', 'danger', () => { closeSheet(d); if (then) setTimeout(then, 230); }]]);
}
window.addEventListener('popstate', () => {
  zurueck = false;
  const d = openSheetEl; if (!d) return;
  if (isDirty(d)) { history.pushState({ sheet: d.id }, '', location.hash); tryClose(d); } else closeSheet(d, true);
});
window.addEventListener('beforeunload', (e) => { if (isDirty(openSheetEl)) e.preventDefault(); });
$$('dialog.sheet').forEach((d) => {
  let unten = false;   // nur schließen, wenn der Klick auch außerhalb begonnen hat (nicht beim Markieren von Text)
  d.addEventListener('cancel', (e) => { if (e.target !== d) return; e.preventDefault(); tryClose(d); });
  // Der Browser darf beim zweiten Esc/Zurück ohne Rückfrage schließen: dann mit den Eingaben wieder öffnen
  d.addEventListener('close', () => { if (openSheetEl !== d || d.open) return; if (isDirty(d)) { d.showModal(); tryClose(d); } else { openSheetEl = null; unask(d); if (!zurueck && history.state && history.state.sheet === d.id) { zurueck = true; history.back(); } if (staleRender) { staleRender = false; render(); } } });
  d.addEventListener('pointerdown', (e) => { unten = e.target === d; });
  d.addEventListener('click', (e) => { if (e.target === d && unten) tryClose(d); });
  $$('[data-close]', d).forEach((b) => b.addEventListener('click', () => tryClose(d)));
});

// Chips
function chipsGet(name, root) { const b = $('[data-chips="' + name + '"] [aria-pressed="true"]', root); return b ? b.dataset.v : null; }
function chipsSet(name, val, root) { $$('[data-chips="' + name + '"] button', root).forEach((b) => b.setAttribute('aria-pressed', String(val != null && b.dataset.v === String(val)))); }
$$('[data-chips]').forEach((grp) => {
  const single = ['typ', 'ort', 'dist', 'alltag', 'diaet', 'defizit', 'pause'].includes(grp.dataset.chips);
  $$('button', grp).forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') === 'true';
    if (on && single) return;
    $$('button', grp).forEach((x) => x.setAttribute('aria-pressed', 'false'));
    if (!on) b.setAttribute('aria-pressed', 'true');
    grp.dispatchEvent(new Event('change'));
  }); });
});

// ---- Lauf ----
let editRun = null, runDs = null;   // runDs: Dauer beim Öffnen
const freeRunId = (datum, belegt) => { let id = datum, n = 2; while (store.laeufe[id] || (belegt && belegt.has(id))) id = datum + '-' + n++; return id; };
const fr = $('#f-run');
function syncQ() { $('#r-q').hidden = chipsGet('typ', fr) !== 'Qualität'; }
$('[data-chips="typ"]', fr).addEventListener('change', syncQ);
function openRun(id) {
  const r = id ? store.laeufe[id] : null; editRun = id || null; runDs = r ? r.dauer_s : null;
  $('#s-run-t').textContent = r ? 'Lauf vom ' + dShort(r.datum) : 'Lauf eintragen';
  $('#r-datum').value = r ? r.datum : todayIso();
  chipsSet('typ', r ? r.typ : 'Locker', fr); chipsSet('ort', r ? r.ort || 'draußen' : 'draußen', fr);
  $('#r-km').value = r && r.km != null ? de(r.km, 2).replace(/,00$/, '') : '';
  $('#r-dauer').value = r && r.dauer_s ? dur(r.dauer_s) : '';
  $('#r-hf').value = r && r.hf != null ? r.hf : ''; $('#r-hfmax').value = r && r.hf_max != null ? r.hf_max : ''; $('#r-hm').value = r && r.hm != null ? r.hm : '';
  chipsSet('intensitaet', r ? r.intensitaet : null, fr); $('#r-kern').value = r && r.kern ? r.kern : ''; $('#r-kernpace').value = r && r.kern_pace_s ? pace(r.kern_pace_s) : '';
  chipsSet('rpe', r ? r.rpe : null, fr); chipsSet('ferse', r ? r.ferse : null, fr); chipsSet('energie', r ? r.energie : null, fr); chipsSet('schlaf', r ? r.schlaf : null, fr); chipsSet('magen', r ? r.magen : null, fr);
  $('#r-strecke').value = r && r.strecke ? r.strecke : ''; $('#r-notiz').value = r && r.notiz ? r.notiz : '';
  $('#dl-strecken').replaceChildren(...Array.from(new Set(Object.values(store.laeufe).map((x) => x.strecke).filter(Boolean))).map((n) => h('option', { value: n })));
  const del = $('#r-del'); del.hidden = !r; del.dataset.armed = ''; del.lastChild.textContent = 'Löschen';
  $('#r-err').textContent = '';
  syncQ(); runHint(); setBasis($('#s-run'));
  openSheet($('#s-run'));
}
const hintTxt = (sec, km) => (sec && km ? 'Gelesen als ' + dur(sec) + ', das sind ' + pace(sec / km) + ' /km' : '');
function runHint() { const km = num($('#r-km').value); $('#r-hint').textContent = hintTxt(parseDur($('#r-dauer').value, km), km); }
['#r-km', '#r-dauer'].forEach((q) => $(q).addEventListener('input', runHint));
fr.addEventListener('submit', (e) => {
  e.preventDefault();
  const err = $('#r-err'); err.textContent = '';
  const alt = editRun ? store.laeufe[editRun] : null, war = basis.get($('#s-run')) || {}, jetzt = formVals($('#s-run'));
  const neu = (...ids) => !alt || ids.some((id) => jetzt[id] !== war[id]);   // nur geänderte Felder prüfen und schreiben
  const datum = $('#r-datum').value;
  if (neu('r-datum')) {
    if (!isDate(datum)) { err.textContent = 'Bitte ein Datum wählen.'; return; }
    if (datum > todayIso()) { err.textContent = 'Das Datum liegt in der Zukunft. Geplante Läufe gehören in den Wochenplan.'; return; }
  }
  const km = num($('#r-km').value), kp = parsePace($('#r-kernpace').value);
  if (Number.isNaN(km) || (km != null && (km <= 0 || km > 300))) { err.textContent = 'Distanz bitte als Zahl in Kilometern, z. B. 10,71.'; return; }
  const ds = parseDur($('#r-dauer').value, km);
  if (neu('r-km', 'r-dauer') && Number.isNaN(ds)) { err.textContent = Number.isNaN(parseDur($('#r-dauer').value, null)) || !km ? 'Dauer bitte mit Sekunden als mm:ss oder h:mm:ss, z. B. 1:10:41.' : 'Distanz und Dauer passen nicht zusammen. Prüfe beide Werte, die Dauer als mm:ss oder h:mm:ss.'; return; }
  const typ = chipsGet('typ', fr) || 'Locker', q = typ === 'Qualität';
  if (q && neu('r-kernpace') && Number.isNaN(kp)) { err.textContent = 'Pace bitte als m:ss, z. B. 4:50.'; return; }
  const hf = num($('#r-hf').value), hfm = num($('#r-hfmax').value), hm = num($('#r-hm').value);
  const aus = (v, lo, hi) => v != null && !(v >= lo && v <= hi);
  if (neu('r-hf', 'r-hfmax') && (aus(hf, 30, 250) || aus(hfm, 30, 250))) { err.textContent = 'Puls bitte zwischen 30 und 250.'; return; }
  if (neu('r-hf', 'r-hfmax') && hf != null && hfm != null && hfm < hf) { err.textContent = 'Der maximale Puls ist niedriger als der Durchschnitt. Sind die Felder vertauscht?'; return; }
  if (neu('r-hm') && aus(hm, 0, 9000)) { err.textContent = 'Höhenmeter bitte zwischen 0 und 9000.'; return; }
  if (km == null && !$('#r-dauer').value.trim()) { err.textContent = 'Trag mindestens Distanz oder Dauer ein.'; return; }
  // Auf dem aktuellen Stand aufsetzen: Unbekannte Felder und Änderungen aus einem anderen Fenster bleiben erhalten
  const doc = { ...(alt || {}) }, set = (k, v, ...ids) => { if (!neu(...ids)) return; if (v == null || v === '') delete doc[k]; else doc[k] = v; };
  const rpe = chipsGet('rpe', fr), ferse = chipsGet('ferse', fr), txt = (id) => $(id).value.trim();
  set('datum', datum, 'r-datum'); set('typ', typ, 'c:typ'); set('ort', chipsGet('ort', fr) || 'draußen', 'c:ort');
  set('km', km, 'r-km'); set('dauer_s', ds, 'r-dauer');
  if (alt && !neu('r-dauer') && ds && alt.dauer_s === runDs && Math.abs(ds - runDs) > 1) doc.dauer_s = ds;   // früher falsch gelesen (1:35 als 95 s): so speichern, wie es angezeigt wird
  set('hf', hf, 'r-hf'); set('hf_max', hfm, 'r-hfmax'); set('hm', hm, 'r-hm');
  set('rpe', rpe ? +rpe : null, 'c:rpe'); set('ferse', ferse != null ? +ferse : null, 'c:ferse');
  ['energie', 'schlaf', 'magen'].forEach((k) => set(k, chipsGet(k, fr), 'c:' + k));
  set('strecke', txt('#r-strecke'), 'r-strecke'); set('notiz', txt('#r-notiz'), 'r-notiz');
  if (q) { set('intensitaet', chipsGet('intensitaet', fr), 'c:intensitaet'); set('kern', txt('#r-kern'), 'r-kern'); set('kern_pace_s', kp, 'r-kernpace'); }
  else if (neu('c:typ')) ['intensitaet', 'kern', 'kern_pace_s'].forEach((k) => delete doc[k]);
  doc.geaendert = new Date().toISOString();
  let id = editRun;
  if (!id) id = freeRunId(datum);
  else if (alt && alt.datum !== doc.datum && id.startsWith(alt.datum)) { delete store.laeufe[id]; id = freeRunId(doc.datum); }
  store.laeufe[id] = doc;
  if (!save()) return;
  closeSheet($('#s-run'));
  toast(editRun ? 'Lauf gespeichert' : 'Lauf eingetragen');
  render();
});
$('#r-del').addEventListener('click', () => {
  const b = $('#r-del');
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.lastChild.textContent = 'Wirklich löschen?'; return; }
  delete store.laeufe[editRun]; save(); closeSheet($('#s-run')); toast('Lauf gelöscht'); render();
});

// ---- Details ----
let detailId = null;
function openDetail(id) {
  const raw = store.laeufe[id]; if (!raw) return; detailId = id;
  const r = runs().find((x) => x.id === id);
  $('#s-detail-t').textContent = dLong(r.datum);
  const b = $('#detail-b');
  const cells = [['Distanz', r.km != null ? de(r.km, 2) : null, 'km'], ['Dauer', r.dauer_s ? dur(r.dauer_s) : null, ''], ['Pace', r.pace_s ? pace(r.pace_s) : null, '/km'], ['Ø Puls', r.hf ? String(r.hf) : null, 'bpm'], ['Max. Puls', r.hf_max ? String(r.hf_max) : null, 'bpm'], ['Höhenmeter', r.hm != null ? String(r.hm) : null, 'm'], ['RPE', r.rpe ? String(r.rpe) : null, ''], ['Schläge/km', r.hf && r.pace_s ? String(Math.round(r.hf * r.pace_s / 60)) : null, '']].filter((c) => c[1]);
  b.replaceChildren(...[
    h('div', { class: 'fs' }, h('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap' }, typDot(r.typ), h('b', { style: 'font-size:18px', text: runTitle(r) }), r.strecke ? tag(r.strecke, 'dusk') : null),
      r.kern ? h('p', { style: 'font-size:17px' }, h('b', { text: r.kern }), r.kern_pace_s ? ', Ø ' + pace(r.kern_pace_s) + ' /km' : '') : null,
      h('dl', { class: 'kv k3' }, cells.map(([k, v, u]) => h('div', null, h('dt', { text: k }), h('dd', null, v, u ? h('small', { text: u }) : null))))),
    (r.ferse != null || r.energie || r.schlaf || r.magen) ? h('div', { class: 'fs' }, h('span', { class: 'lab', text: 'Körper' }), h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, r.ferse != null ? tag('Ferse ' + FERSE[r.ferse], FTAG[r.ferse]) : null, r.energie ? tag('Energie ' + r.energie, ETAG[r.energie]) : null, r.schlaf ? tag('Schlaf ' + r.schlaf, r.schlaf === 'gut' ? 'ok' : r.schlaf === 'schlecht' ? 'warn' : '') : null, r.magen ? tag('Magen ' + r.magen, r.magen === 'ok' ? 'ok' : 'warn') : null)) : null,
    r.notiz ? h('div', { class: 'fs' }, h('span', { class: 'lab', text: 'Notiz' }), h('p', { style: 'color:var(--ink-2)', text: r.notiz })) : null].filter(Boolean));
  openSheet($('#s-detail'));
}
$('#d-edit').addEventListener('click', () => { const id = detailId; closeSheet($('#s-detail'), false, true); setTimeout(() => openRun(id), 30); });

// ---- Wettkampf ----
let editGoal = null, goalZt = null;
const fg = $('#f-goal');
$('[data-chips="dist"]', fg).addEventListener('change', () => { $('#g-km-f').hidden = chipsGet('dist', fg) !== 'x'; });
function openGoal(g) {
  editGoal = g ? g.id : null; goalZt = g ? g.zielzeit_s : null;
  $('#s-goal-t').textContent = g ? 'Wettkampf bearbeiten' : 'Wettkampf hinzufügen';
  $('#g-name').value = g ? g.name : ''; $('#g-datum').value = g ? g.datum : '';
  const std = ['5', '10', '21.0975', '42.195'], d = g ? String(g.distanz_km) : '21.0975';
  chipsSet('dist', std.includes(d) ? d : 'x', fg); $('#g-km').value = std.includes(d) ? '' : de(+d, 1); $('#g-km-f').hidden = std.includes(d);
  $('#g-zeit').value = g ? dur(g.zielzeit_s) : '';
  const del = $('#g-del'); del.hidden = !g; del.dataset.armed = ''; del.lastChild.textContent = 'Löschen';
  $('#g-err').textContent = ''; goalHint(); setBasis($('#s-goal'));
  openSheet($('#s-goal'));
}
const goalDist = () => { const dc = chipsGet('dist', fg); return dc === 'x' ? num($('#g-km').value) : +dc; };
function goalHint() { const d = goalDist(); $('#g-hint').textContent = hintTxt(parseDur($('#g-zeit').value, d), d); }
['#g-km', '#g-zeit'].forEach((q) => $(q).addEventListener('input', goalHint));
$('[data-chips="dist"]', fg).addEventListener('change', goalHint);
fg.addEventListener('submit', (e) => {
  e.preventDefault(); const err = $('#g-err'); err.textContent = '';
  const name = $('#g-name').value.trim(), datum = $('#g-datum').value;
  const alt = editGoal ? store.ziele[editGoal] : null, war = basis.get($('#s-goal')) || {}, jetzt = formVals($('#s-goal'));
  const neu = (...ids) => !alt || ids.some((id) => jetzt[id] !== war[id]);
  const dist = neu('c:dist', 'g-km') ? goalDist() : +alt.distanz_km;
  const zt = parseDur($('#g-zeit').value, dist);
  if (!name) { err.textContent = 'Gib dem Wettkampf einen Namen.'; return; }
  if (!isDate(datum)) { err.textContent = 'Bitte ein Datum wählen.'; return; }
  if (!dist || Number.isNaN(dist) || dist <= 0) { err.textContent = 'Bitte eine Distanz wählen.'; return; }
  if (!zt || Number.isNaN(zt)) { err.textContent = 'Diese Zielzeit passt nicht zur Distanz. Bitte als h:mm:ss, z. B. 1:35:00.'; return; }
  const id = editGoal || 'z' + Date.now().toString(36);
  store.ziele[id] = { ...(alt || {}), distanz_km: dist };
  if (neu('g-zeit') || (alt.zielzeit_s === goalZt && Math.abs(zt - goalZt) > 1)) store.ziele[id].zielzeit_s = zt;
  if (neu('g-name')) store.ziele[id].name = name; if (neu('g-datum')) store.ziele[id].datum = datum;
  if (!save()) return;
  R_.zielSel = id; closeSheet($('#s-goal')); toast('Wettkampf gespeichert'); render();
});
$('#g-del').addEventListener('click', () => {
  const b = $('#g-del');
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.lastChild.textContent = 'Wirklich löschen?'; return; }
  delete store.ziele[editGoal]; R_.zielSel = null; save(); closeSheet($('#s-goal')); toast('Wettkampf gelöscht'); render();
});

// ---- Plan ----
let planWeek = null, planStand = {}, planWahl = {};   // planStand: Tage beim Öffnen; planWahl: Entscheidung bei Konflikten
const growTa = (el) => { el.style.height = 'auto'; el.style.height = Math.max(64, el.scrollHeight + 3) + 'px'; };
function openPlan(mo) { planWeek = mo; fillPlan(); openSheet($('#s-plan')); requestAnimationFrame(() => $$('.pdtl').forEach(growTa)); }
function fillPlan() {
  const cur = monday(todayIso()), off = Math.round((+parse(planWeek) - +parse(cur)) / (7 * DAY));
  const los = (d) => { planWeek = addDays(planWeek, d); fillPlan(); requestAnimationFrame(() => $$('.pdtl').forEach(growTa)); };
  const sw = (d) => { if (!isDirty($('#s-plan'))) { los(d); return; } ask($('#s-plan'), 'Diese Woche hat ungespeicherte Änderungen.', [['Speichern und wechseln', '', () => { if (savePlan()) { toast('Plan gespeichert'); staleRender = true; los(d); } }], ['Verwerfen', 'danger', () => los(d)], ['Hier bleiben', 'sec']]); };
  $('#p-week').replaceChildren(weekNav(off, planWeek, () => sw(-7), () => sw(7), off > -52, off < WK_MAX, null));
  const p = planFor(planWeek), dt = planDetails(planWeek), kk = planKurz(planWeek);
  planStand = {}; planWahl = {}; TAGE.forEach((k) => { planStand[k] = planDay(store.plan[planWeek], k); }); $('#p-err').textContent = '';
  $('#p-days').replaceChildren(...TAGE.map((k, i) => {
    const ta = h('textarea', { id: 'pd-' + k, class: 'pdtl', maxlength: '1500', rows: '2', placeholder: 'Details, z. B. Einlaufen, Tempo, Pace, Auslaufen', 'aria-label': 'Details ' + WTAG[(i + 1) % 7] });
    ta.value = dt[k] || ''; ta.addEventListener('input', () => growTa(ta));
    return h('div', { class: 'f pday', id: 'pw-' + k }, h('label', { for: 'p-' + k, text: WTAG[(i + 1) % 7] + ', ' + dShort(addDays(planWeek, i)) }), h('div', { class: 'ptitle' }, h('input', { id: 'p-' + k, type: 'text', maxlength: '80', value: p[k] || '', placeholder: i === 0 ? 'z. B. Ruhetag' : '' }), h('input', { id: 'pk-' + k, class: 'pkurz', type: 'text', maxlength: '40', value: kk[k] || '', placeholder: 'Bahn-Text, z. B. Locker 30′ + Push', 'aria-label': 'Text für die Wochenbahn, z. B. Locker 30′ + Push' })), ta);
  }));
  setBasis($('#s-plan'));
}
// Auswahl zwischen zwei Fassungen eines Tages (Import und Plan-Editor)
function wahlEl(name, opts, val, cb) {
  const box = h('div', { class: 'seg wahl', role: 'group', 'aria-label': name }, opts.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === val), onclick: (e) => { $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); cb(v); } }, t)));
  return box;
}
// Speichert nur die Tage, die hier geändert wurden. Hat ein anderes Fenster oder der Abgleich denselben Tag geändert, entscheidet der Nutzer.
function savePlan() {
  const war = basis.get($('#s-plan')) || {}, w = clone(store.plan[planWeek] || {}), offen = [];
  TAGE.forEach((k, i) => {
    const ids = ['p-' + k, 'pk-' + k, 'pd-' + k];
    if (ids.every((id) => $('#' + id).value === war[id])) return;
    const mein = { t: $('#p-' + k).value.trim(), z: $('#pk-' + k).value.trim(), d: $('#pd-' + k).value.trim() }, da = planDay(store.plan[planWeek], k);
    if (dayEq(mein, da)) return;
    if (!dayEq(da, planStand[k])) {
      // Die Wahl gilt nur für den gezeigten Stand und, bei „Die andere“, nur solange hier nichts Neues getippt wurde
      const wahl = planWahl[k] && dayEq(planWahl[k].da, da) && (planWahl[k].v === 'mein' || dayEq(planWahl[k].mein, mein)) ? planWahl[k].v : null;
      if (wahl === 'anders') return;
      if (wahl !== 'mein') {
        offen.push(WTAG[(i + 1) % 7]); const host = $('#pw-' + k); const x = $('.konflikt', host); if (x) x.remove();
        host.append(h('div', { class: 'konflikt' }, h('p', null, 'Dieser Tag wurde inzwischen woanders geändert, dort steht: ', h('b', { text: da.t || da.z || 'leer' }), da.d ? h('span', { class: 'kd', text: da.d }) : null), wahlEl('Welche Fassung gilt?', [['mein', 'Meine Fassung'], ['anders', 'Die andere']], null, (v) => { planWahl[k] = { v, da, mein }; $('#p-err').textContent = ''; })));
        return;
      }
    }
    setPlanDay(w, k, mein, true);
  });
  if (offen.length) { $('#p-err').textContent = 'Wähle zuerst, welche Fassung gilt: ' + offen.join(', ') + '.'; $('.konflikt', $('#s-plan')).scrollIntoView({ block: 'center' }); return false; }
  putWeek(planWeek, w);
  return save();
}
$('#f-plan').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!savePlan()) return;
  closeSheet($('#s-plan')); toast('Plan gespeichert'); render();
});

// ---- Daten ----
function openData() {
  const n = Object.keys(store.laeufe).length, z = Object.keys(store.ziele).length;
  $('#m-info').textContent = 'Auf diesem Gerät: ' + plural(n, 'Lauf', 'Läufe') + ', ' + plural(z, 'Wettkampf', 'Wettkämpfe') + ', ' + plural(Object.keys(store.plan).length, 'Wochenplan', 'Wochenpläne') + (cfg ? '. Die Daten verlassen das Gerät nur verschlüsselt (Abgleich), als Backup-Datei oder wenn du die Woche kopierst. App-Version ' : '. Die Daten verlassen das Gerät nur, wenn du ein Backup speicherst oder die Woche kopierst. App-Version ') + APP_VERSION + '.' + (() => { const x = Object.values(store.laeufe).concat(Object.values(store.ziele)).filter((e) => !e || !isDate(e.datum)).length; return x ? ' ' + plural(x, 'Eintrag hat', 'Einträge haben') + ' kein gültiges Datum und ' + (x === 1 ? 'wird' : 'werden') + ' nicht angezeigt.' : ''; })();
  const w = $('#m-wipe'); w.dataset.armed = ''; $('#m-wipe-t').textContent = 'Alle Daten löschen'; $('#m-wipe-s').textContent = cfg ? 'Läufe, Wettkämpfe und Pläne auf diesem Gerät. Der Abgleich wird getrennt.' : 'Läufe, Wettkämpfe und Pläne auf diesem Gerät';
  paintSync(); openSheet($('#s-data'));
}
$('#m-import').addEventListener('click', () => { closeSheet($('#s-data'), false, true); setTimeout(() => openImport(''), 30); });
$('#m-week').addEventListener('click', async () => {
  const txt = weekSummary();
  try { await navigator.clipboard.writeText(txt); toast('Woche kopiert. Jetzt im Chat einfügen.'); }
  catch (e) { closeSheet($('#s-data'), false, true); setTimeout(() => { openImport(''); $('#s-import-t').textContent = 'Woche an Claude'; $('#i-code').value = txt; $('#i-err').textContent = 'Kopieren wurde blockiert. Markiere den Text und kopiere ihn von Hand.'; $('#i-apply').hidden = true; $('#i-paste-btn').hidden = true; }, 30); }
});
$('#m-backup').addEventListener('click', () => {
  const data = { app: 'laufcockpit', version: 1, exportiert: new Date().toISOString(), laeufe: store.laeufe, ziele: store.ziele, plan: store.plan, einst: store.einst };
  saveFile(JSON.stringify(data, null, 1), 'laufcockpit-backup-' + todayIso() + '.json');
  toast('Backup gespeichert');
});
$('#m-restore').addEventListener('click', () => $('#m-file').click());
$('#m-file').addEventListener('change', async (e) => {
  const f = e.target.files && e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!isObj(d) || !d.laeufe || typeof d.laeufe !== 'object') throw new Error('kein Lauf-Cockpit-Backup');
    const liste = (x) => (Array.isArray(x) ? x : isObj(x) ? Object.entries(x).map(([id, r]) => (isObj(r) ? { ...r, id } : r)) : []);
    const payload = { laeufe: liste(d.laeufe), ziele: liste(d.ziele), plan: d.plan, einst: d.einst };
    closeSheet($('#s-data'), false, true);
    setTimeout(() => { openImport(''); $('#s-import-t').textContent = 'Backup laden'; $('#i-in').hidden = true; try { showPreview(payload, true); } catch (e2) { $('#i-err').textContent = 'Das Backup ließ sich nicht auswerten.'; } }, 30);
  } catch (er) { toast('Die Datei ist kein gültiges Backup.'); }
});
$('#m-wipe').addEventListener('click', () => {
  const w = $('#m-wipe');
  if (!w.dataset.armed) { w.dataset.armed = '1'; $('#m-wipe-t').textContent = 'Wirklich alles löschen?'; $('#m-wipe-s').textContent = 'Noch einmal tippen. Speichere vorher ein Backup, wenn du die Daten behalten willst.'; return; }
  const synced = !!cfg; cfg = null; saveCfg(); S.err = '';
  store.laeufe = {}; store.ziele = {}; store.plan = {}; store.einst = {}; rest = {}; meta = { h: {}, ts: {}, dead: {} }; try { persist(); localStorage.removeItem(DEFEKT_KEY); } catch (e) {}
  closeSheet($('#s-data')); toast(synced ? 'Alle Daten gelöscht, Abgleich getrennt' : 'Alle Daten gelöscht'); render();
});

function gymLine(start) {
  const t = todayIso(), out = [];
  for (let i = 0; i < 7; i++) gymEnts(start, i).forEach((e) => out.push(TAGN[i] + ' ' + e.label + ' ' + (gymTicked(start, i, e) ? 'erledigt' : addDays(start, i) < t ? 'nicht abgehakt' : 'geplant')));
  return out.length ? 'Gym (abgehakt in der App): ' + out.join(' | ') : null;
}
function weekSummary() {
  const R = runs(), t = todayIso(), mo = monday(t), prev = addDays(mo, -7);
  const line = (r) => {
    const bits = [runTitle(r)];
    const m = [r.km ? de(r.km, 2) + ' km' : null, r.dauer_s ? dur(r.dauer_s) : null, r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? 'Ø ' + r.hf + (r.hf_max ? ' / max ' + r.hf_max : '') + ' bpm' : null, r.hm != null ? r.hm + ' Hm' : null].filter(Boolean).join(', ');
    const k = [r.kern ? 'Kern: ' + r.kern + (r.kern_pace_s ? ' (Ø ' + pace(r.kern_pace_s) + ')' : '') : null, r.rpe ? 'RPE ' + r.rpe : null, r.ferse != null ? 'Ferse ' + FERSE[r.ferse] : null, r.energie ? 'Energie ' + r.energie : null, r.schlaf ? 'Schlaf ' + r.schlaf : null, r.magen ? 'Magen ' + r.magen : null].filter(Boolean).join(', ');
    return '- ' + TAGN[(parse(r.datum).getUTCDay() + 6) % 7] + ' ' + dShort(r.datum) + ': ' + bits.join('') + (m ? ': ' + m : '') + (k ? '. ' + k : '') + (r.notiz ? '. Notiz: ' + r.notiz : '');
  };
  const block = (start, label) => {
    const wk = R.filter((r) => monday(r.datum) === start), km = wk.reduce((a, r) => a + (r.km || 0), 0);
    const p = planFor(start);
    return [label + ' (' + dShort(start) + ' bis ' + dShort(addDays(start, 6)) + '): ' + de(km, 1) + ' km in ' + wordRuns(wk.length),
      Object.keys(p).length ? 'Plan: ' + TAGE.filter((k) => p[k]).map((k) => TAGN[TAGE.indexOf(k)] + ' ' + p[k]).join(' | ') : null,
      gymLine(start),
      ...wk.map(line)].filter(Boolean).join('\n');
  };
  const st = streak(R), g = nextGoal(), pr = g ? predict(R, g.distanz_km) : null;
  return ['Lauf-Cockpit, Stand ' + dFull(t), '', block(mo, 'Diese Woche'), '', block(prev, 'Vorwoche'), '',
    'Ferse: ' + plural(st.n, 'Lauf', 'Läufe') + ' in Folge ohne deutliches Signal',
    g ? 'Ziel: ' + g.name + ' am ' + dFull(g.datum) + ', Zielzeit ' + dur(g.zielzeit_s) + (pr ? ', Schätzung heute ' + dur(pr.t) : '') : null].filter((x) => x != null).join('\n');
}

// ---- Import-Code ----
let pending = null;
function b64urlDecode(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const bin = atob(str); const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0)); return new TextDecoder().decode(bytes); }
function decodeCode(raw) {
  const m = String(raw || '').replace(/\s+/g, '').match(/LC1\.([A-Za-z0-9_\-+/=]+)/);
  if (!m) throw new Error('Kein Import-Code gefunden. Er beginnt mit „LC1.“.');
  let d; try { d = JSON.parse(b64urlDecode(m[1])); } catch (e) { throw new Error('Der Code ist unvollständig. Kopiere ihn noch einmal komplett aus dem Chat.'); }
  if (!isObj(d)) throw new Error('Der Code enthält keine Daten.');
  return d;
}
const TYPOK = ['Locker', 'Long', 'Qualität', 'Wettkampf'];
const okId = (id) => typeof id === 'string' && /^[\w-]{1,80}$/.test(id) && !(id in {});
const RUN_NUM = { km: [0.01, 300], dauer_s: [10, DAUER_MAX], hf: [30, 250], hf_max: [30, 250], hm: [0, 20000], rpe: [1, 10], kern_pace_s: [PACE_MIN, PACE_MAX], ferse: [0, 3] };
const RUN_TXT = ['intensitaet', 'kern', 'energie', 'schlaf', 'magen', 'strecke', 'notiz', 'geaendert'];
const RUN_NAME = { datum: 'Datum', typ: 'Art', ort: 'Ort', km: 'Distanz', dauer_s: 'Dauer', hf: 'Ø Puls', hf_max: 'max. Puls', hm: 'Höhenmeter', rpe: 'RPE', kern_pace_s: 'Kern-Pace', ferse: 'Ferse', intensitaet: 'Format', kern: 'Kernteil', energie: 'Energie', schlaf: 'Schlaf', magen: 'Magen', strecke: 'Strecke', notiz: 'Notiz' };
// Prüft einen Lauf. Ergebnis: { r } oder { grund }, dazu weg: Namen verworfener Einzelwerte.
// Backup (eigene Daten): Werte bleiben, wie sie sind, auch Felder, die diese Version nicht kennt.
function cleanRun(r, backup) {
  if (!isObj(r)) return { grund: 'nicht lesbar' };
  if (!isDate(r.datum)) return { grund: 'ungültiges Datum' };
  if (!TYPOK.includes(r.typ)) return { grund: 'unbekannte Art' };
  if (!backup && r.datum > addDays(todayIso(), 1)) return { grund: 'Datum liegt in der Zukunft' };
  const o = {}, weg = [];
  if (backup) Object.keys(r).forEach((k) => { if (k !== 'id' && !(k in RUN_NUM) && !RUN_TXT.includes(k)) o[k] = r[k]; });
  o.datum = r.datum; o.typ = r.typ; if (r.ort) o.ort = r.ort === 'Band' ? 'Band' : 'draußen';
  Object.entries(RUN_NUM).forEach(([k, [lo, hi]]) => {
    const v = r[k]; if (v == null || v === '') return;
    const n = typeof v === 'number' || typeof v === 'string' ? +v : NaN;
    if (isFinite(n) && (backup || (n >= lo && n <= hi && (k !== 'ferse' || n % 1 === 0)))) o[k] = n; else weg.push(RUN_NAME[k]);
  });
  if (o.ferse != null && ![0, 1, 2, 3].includes(o.ferse)) delete o.ferse;
  RUN_TXT.forEach((k) => { if (typeof r[k] === 'string' && r[k].trim()) o[k] = r[k].trim().slice(0, 500); });
  return { r: o, weg };
}
function openImport(code) {
  if (gesperrt) { toast('Erst die beschädigten Daten sichern oder neu beginnen.'); return; }
  if (openSheetEl && openSheetEl !== $('#s-import') && isDirty(openSheetEl)) { tryClose(openSheetEl, () => openImport(code)); return; }
  $('#i-in').hidden = false;
  $('#s-import-t').textContent = 'Von Claude einfügen';
  $('#i-code').value = code || ''; $('#i-err').textContent = ''; $('#i-prev').hidden = true; $('#i-apply').disabled = true; $('#i-apply').hidden = false; $('#i-paste-btn').hidden = !(navigator.clipboard && navigator.clipboard.readText);
  pending = null;
  openSheet($('#s-import'));
  if (code) tryCode();
}
function tryCode() {
  const err = $('#i-err'); err.textContent = ''; $('#i-prev').hidden = true; $('#i-apply').disabled = true; pending = null;
  const raw = $('#i-code').value.trim(); if (!raw) return;
  try { showPreview(decodeCode(raw)); } catch (e) { err.textContent = e.message; }
}
// Baut aus Code oder Backup die Liste der Änderungen gegen den aktuellen Stand. Grundregel: Geändert wird nur, was darin steht.
function buildImport(d, backup) {
  const items = [], skip = [], belegt = new Set(), arr = (x) => (Array.isArray(x) ? x : []);
  const eq = (a, b) => LCSync.canon(a) === LCSync.canon(b);
  const add = (g, kind, id, data, label, note) => { const da = store[g][id]; items.push({ g, kind, id, data, label, note, alt: LCSync.canon(da), art: !da ? 'neu' : eq(da, data) ? 'gleich' : 'ersetzt' }); };
  arr(d.laeufe).forEach((raw) => {
    const c = cleanRun(raw, backup);
    if (!c.r) { skip.push('Lauf' + (raw && typeof raw.datum === 'string' ? ' ' + (isDate(raw.datum) ? dShort(raw.datum) : '„' + raw.datum.slice(0, 20) + '“') : '') + ': ' + c.grund); return; }
    const r = c.r, rid = raw.id == null ? null : String(raw.id); let id = okId(rid) && !belegt.has(rid) ? rid : null;
    const nah = (a, b) => Math.abs(a - b) <= 0.01 * Math.max(a, b);
    const gleich = (x) => { const p = ['km', 'dauer_s'].filter((k) => x[k] != null && r[k] != null); return x.datum === r.datum && x.typ === r.typ && (p.length ? p.every((k) => nah(x[k], r[k])) : false); };
    // Von Hand eingetragene Läufe heißen nach dem Datum. Trifft ein Code zufällig diese id, muss es auch derselbe Lauf sein.
    if (!backup && id && /^\d{4}-\d{2}-\d{2}(-\d+)?$/.test(id) && store.laeufe[id] && (r.km != null || r.dauer_s != null) && !gleich(store.laeufe[id])) id = null;
    if (!id) {   // ohne id: derselbe Lauf nur, wenn Tag, Art und Umfang passen, sonst ein eigener Eintrag
      const f = Object.entries(store.laeufe).find(([k, x]) => !belegt.has(k) && x && gleich(x));
      id = f ? f[0] : freeRunId(r.datum, belegt);
    }
    const da = store.laeufe[id], neu = { ...(da || (backup ? {} : { ort: 'draußen' })), ...r };
    const faul = backup ? '' : neu.km == null && neu.dauer_s == null ? 'weder Distanz noch Dauer' : neu.km && neu.dauer_s && (r.km != null || r.dauer_s != null) && (neu.dauer_s / neu.km < PACE_MIN || neu.dauer_s / neu.km > PACE_MAX) ? 'Distanz und Dauer passen nicht zusammen' : '';
    if (faul) { skip.push('Lauf ' + dShort(r.datum) + ': ' + faul); return; }
    belegt.add(id);
    if (da && r.typ !== 'Qualität' && da.typ === 'Qualität') ['intensitaet', 'kern', 'kern_pace_s'].forEach((k) => { if (r[k] == null) delete neu[k]; });
    const diff = da ? Object.keys(RUN_NAME).filter((k) => !eq(da[k], neu[k])).map((k) => RUN_NAME[k]) : [];
    add('laeufe', 'lauf', id, neu, dShort(r.datum) + ', ' + (TYPN[r.typ] || r.typ) + (r.km ? ', ' + de(r.km, 2) + ' km' : ''), [diff.length ? 'Geändert: ' + diff.join(', ') : '', c.weg.length ? 'Nicht übernommen, weil unplausibel: ' + c.weg.join(', ') : ''].filter(Boolean).join('. '));
  });
  const zBelegt = new Set();
  arr(d.ziele).forEach((z) => {
    if (!isObj(z) || !z.name || !isDate(z.datum) || !(+z.distanz_km > 0 && +z.distanz_km <= 1000) || !(+z.zielzeit_s > 0)) { skip.push('Wettkampf' + (z && z.name ? ' „' + String(z.name).slice(0, 40) + '“' : '') + ': Angaben unvollständig oder ungültig'); return; }
    if (!backup && (+z.zielzeit_s / +z.distanz_km < PACE_MIN || +z.zielzeit_s / +z.distanz_km > PACE_MAX)) { skip.push('Wettkampf „' + String(z.name).slice(0, 40) + '“: Zielzeit passt nicht zur Distanz'); return; }
    let id = okId(z.id) && !zBelegt.has(z.id) ? z.id : null;
    if (!id) { const f = Object.entries(store.ziele).find(([k, x]) => !zBelegt.has(k) && x && x.name === z.name && x.datum === z.datum); id = f ? f[0] : 'z' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
    zBelegt.add(id);
    const da = store.ziele[id], gd = { ...(da || {}) };   // ohne Rennplan im Code bleibt der vorhandene samt Höhenprofil stehen
    if (backup) Object.keys(z).forEach((k) => { if (!['id', 'rennplan', 'hoehe', 'renn_notiz'].includes(k)) gd[k] = z[k]; });
    Object.assign(gd, { name: String(z.name).slice(0, 80), datum: z.datum, distanz_km: +z.distanz_km, zielzeit_s: +z.zielzeit_s });
    const rp = cleanRennplan(z.rennplan), hp = cleanHoehe(z.hoehe);
    if (rp) gd.rennplan = rp;
    if (hp && gd.rennplan) gd.hoehe = hp;
    if (typeof z.renn_notiz === 'string' && z.renn_notiz.trim() && gd.rennplan) gd.renn_notiz = z.renn_notiz.trim().slice(0, 400);
    add('ziele', 'ziel', id, gd, 'Wettkampf: ' + gd.name + (rp ? ' (mit Rennplan)' : ''), z.rennplan != null && !rp ? 'Der Rennplan darin ist ungültig' + (da && da.rennplan ? ', der bisherige bleibt' : '') : !rp && da && da.rennplan ? 'Rennplan und Höhenprofil bleiben' : '');
  });
  const einst = backup && isObj(d.einst) ? d.einst : { ...(isObj(d.abhak) ? d.abhak : {}), ...(d.profil != null ? { ernaehrung: d.profil } : {}) };
  Object.entries(einst).forEach(([k, v]) => {
    const da = store.einst[k];
    if (k === 'ernaehrung') {
      const E = cleanErn(v); if (!E) { skip.push('Ernährung: Angaben unvollständig oder ungültig'); return; }
      add('einst', 'einst', k, { ...(da || {}), ...(backup ? v : {}), ...E }, 'Ernährung: ' + E.groesse_cm + ' cm, ' + de(E.gewicht_kg, 1).replace(/,0$/, '') + ' kg, ' + E.alter + ' Jahre');
    } else if (/^gym-/.test(k) && isDate(k.slice(4)) && isObj(v)) {
      const o = { ...(da || {}) };   // Haken aus Backup und Gerät zusammenlegen, keiner geht verloren
      TAGE.forEach((tk) => { const a = arr(v[tk]).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().toLowerCase().slice(0, 40)).slice(0, 6); if (a.length) o[tk] = [...new Set([...(o[tk] || []), ...a])]; });
      if (Object.keys(o).length) add('einst', 'einst', k, o, 'Gym-Haken, Woche ab ' + dShort(k.slice(4)));
    } else if (okId(k) && v != null) add('einst', 'einst', k, v, 'Weitere Einstellung: ' + k);
  });
  const W = new Map();
  Object.entries(isObj(d.plan) ? d.plan : {}).forEach(([key, v]) => {
    if (!isDate(key) || !isObj(v)) { skip.push('Wochenplan „' + key.slice(0, 20) + '“: ungültiges Datum oder Inhalt'); return; }
    const mo = monday(key), tx = (f, k, n) => (isObj(v[f]) && typeof v[f][k] === 'string' ? v[f][k].trim().slice(0, n) : ''), da = store.plan[mo];
    const it = W.get(mo) || { g: 'plan', kind: 'plan', id: mo, days: [], leer: [], extra: {}, alt: LCSync.canon(da), label: 'Wochenplan ab ' + dShort(mo) }; W.set(mo, it);
    if (backup) Object.keys(v).forEach((f) => { if (!['tage', 'details', 'kurz', 'eigen'].includes(f)) it.extra[f] = v[f]; });
    TAGE.forEach((k, i) => {
      const c = { t: tx('tage', k, 80), z: tx('kurz', k, 40), d: tx('details', k, 1500) };
      if (dayEmpty(c)) { if (isObj(v.tage) && k in v.tage && !dayEmpty(planDay(da, k))) it.leer.push(TAGN[i]); return; }
      const alt = planDay(da, k), bleibt = !c.t || c.t === alt.t;   // gleiche Einheit: im Code fehlende Teile behalten
      const neu = bleibt ? { t: c.t || alt.t, z: c.z || alt.z, d: c.d || alt.d } : c, eigen = planEigen(da, k);
      const art = dayEq(alt, neu) ? 'gleich' : dayEmpty(alt) && !eigen ? 'neu' : 'ersetzt';
      it.days = it.days.filter((x) => x.k !== k); it.days.push({ k, i, alt, neu, art, eigen, eigenNeu: backup && planEigen(v, k), wahl: art === 'ersetzt' && eigen ? null : 'code' });
    });
  });
  W.forEach((it) => {
    if (!it.days.length) { skip.push(it.label + ': enthält keine Tage'); return; }
    it.days.sort((a, b) => a.i - b.i);
    it.rest = TAGE.map((k, i) => [k, i]).filter(([k]) => !it.days.some((x) => x.k === k) && !dayEmpty(planDay(store.plan[it.id], k))).map(([, i]) => TAGN[i]).filter((n) => !it.leer.includes(n));
    it.art = !store.plan[it.id] ? 'neu' : it.days.every((x) => x.art === 'gleich') ? 'gleich' : 'ersetzt';
    items.push(it);
  });
  return { items, skip };
}
function dayPreview(it, x) {
  const im = pending.backup ? 'Im Backup' : 'Im Code';
  const name = TAGN[x.i] + ' ' + dNum(addDays(it.id, x.i)), line = (v) => (v.t || v.z || 'leer') + (v.z && v.t && x.alt.z !== x.neu.z ? ' (Bahn: ' + v.z + ')' : '');
  if (x.art === 'neu') return h('div', { class: 'vt' }, h('b', { class: 'vd', text: name }), h('div', { class: 'vx' }, h('p', null, line(x.neu)), h('small', { text: 'bisher leer' })));
  return h('div', { class: 'vt' }, h('b', { class: 'vd', text: name }), h('div', { class: 'vx' },
    h('p', null, h('small', { text: 'Bisher' }), line(x.alt)), h('p', null, h('small', { text: im }), line(x.neu)),
    x.alt.d !== x.neu.d ? h('details', null, h('summary', null, 'Details vergleichen'), h('small', { text: 'Bisher' }), h('p', { class: 'kd', text: x.alt.d || 'keine Details' }), h('small', { text: im }), h('p', { class: 'kd', text: x.neu.d || 'keine Details' })) : null,
    x.eigen ? h('p', { class: 'frage', text: 'Diesen Tag hast du selbst geändert. Welche Fassung gilt?' }) : null,
    wahlEl(name + ': Welche Fassung gilt?', [['code', pending.backup ? 'Aus dem Backup' : 'Aus dem Code'], ['mein', 'Bisherige behalten']], x.wahl, (v) => { x.wahl = v; paintApply(); })));
}
function paintApply() {
  const b = $('#i-apply'), n = pending.items.filter((it) => it.art !== 'gleich').length;
  const offen = pending.items.flatMap((it) => (it.days || []).filter((x) => !x.wahl).map((x) => TAGN[x.i]));
  b.disabled = !n || !!offen.length;
  b.textContent = !n ? 'Nichts zu übernehmen' : offen.length ? 'Erst wählen: ' + offen.slice(0, 4).join(', ') + (offen.length > 4 ? ' …' : '') : n === 1 ? 'Übernehmen' : n + ' Einträge übernehmen';
}
function showPreview(d, backup) {
  const { items, skip } = buildImport(d, backup);
  if (!items.length) { $('#i-err').textContent = skip.length ? 'Nichts davon lässt sich übernehmen. ' + skip.slice(0, 3).join('. ') + '.' : 'Der Code enthält keine Daten, die sich übernehmen lassen.'; return; }
  pending = { items, d, backup };
  const TAGA = { neu: ['neu', 'ok'], ersetzt: ['wird geändert', 'warn'], gleich: ['schon da', ''] };
  const li = (it) => {
    if (it.kind !== 'plan') return h('li', null, h('div', { class: 'vx' }, h('span', { text: it.label }), it.note ? h('small', { text: it.note }) : null), tag(...TAGA[it.art]));
    const gl = it.days.filter((x) => x.art === 'gleich').map((x) => TAGN[x.i]);
    return h('li', { class: 'wk' }, h('div', { class: 'wk-h' }, h('span', { text: it.label }), tag(...TAGA[it.art])), it.days.filter((x) => x.art !== 'gleich').map((x) => dayPreview(it, x)),
      gl.length && it.art !== 'gleich' ? h('small', { text: 'Unverändert: ' + gl.join(', ') }) : null, it.rest.length ? h('small', { text: 'Nicht enthalten, bleibt wie es ist: ' + it.rest.join(', ') }) : null,
      it.leer.length ? h('small', { text: 'Ohne Inhalt, bleibt deshalb stehen: ' + it.leer.join(', ') + '. Leeren geht mit „Frei“.' }) : null);
  };
  // Pläne mit Rückfragen immer zeigen, lange Listen (Backup) sonst kürzen
  const wichtig = items.filter((it) => it.kind === 'plan' && it.days.some((x) => x.art === 'ersetzt')), uebrig = items.filter((it) => !wichtig.includes(it)), kurz = uebrig.slice(0, 40);
  $('#i-list').replaceChildren(...[...wichtig.map(li), ...kurz.map(li), uebrig.length > kurz.length ? h('li', null, h('span', { text: 'und ' + (uebrig.length - kurz.length) + ' weitere' })) : null, skip.length ? h('li', { class: 'wk' }, h('div', { class: 'wk-h' }, h('span', { text: 'Wird nicht übernommen' }), tag(String(skip.length), 'bad')), skip.slice(0, 20).map((x) => h('small', { text: x }))) : null].filter(Boolean));
  $('#i-prev').hidden = false; paintApply();
}
$('#i-code').addEventListener('input', () => { clearTimeout(tryCode.t); tryCode.t = setTimeout(tryCode, 250); });
$('#i-paste-btn').addEventListener('click', async () => { try { $('#i-code').value = await navigator.clipboard.readText(); tryCode(); } catch (e) { $('#i-err').textContent = 'Kein Zugriff auf die Zwischenablage. Füge den Code von Hand ins Feld ein.'; } });
$('#i-apply').addEventListener('click', () => {
  if (!pending) return;
  const { items, d, backup } = pending;
  // Hat sich der Stand seit der Vorschau geändert (anderes Fenster, Abgleich), erst neu zeigen
  if (items.some((it) => LCSync.canon(store[it.g][it.id]) !== it.alt)) { showPreview(d, backup); toast('Die Daten haben sich gerade geändert. Prüf die Vorschau noch einmal.'); return; }
  let n = 0;
  items.forEach((it) => {
    if (it.art === 'gleich' || (it.days && !it.days.some((x) => x.art !== 'gleich' && x.wahl === 'code'))) return; n++;
    if (it.kind !== 'plan') { store[it.g][it.id] = it.data; return; }
    const w = { ...it.extra, ...clone(store.plan[it.id] || {}) };
    it.days.forEach((x) => { if (x.art !== 'gleich' && x.wahl === 'code') setPlanDay(w, x.k, x.neu, x.eigenNeu); });
    putWeek(it.id, w);
  });
  if (!save()) return;
  pending = null;
  closeSheet($('#s-import')); toast(n ? plural(n, 'Eintrag', 'Einträge') + ' übernommen' : 'Nichts geändert'); render();
});

// ============ Geräte-Abgleich ============
function localState() {
  const ts = Object.assign({}, meta.ts); Object.keys(syncKeys()).forEach((k) => { if (!ts[k]) ts[k] = 1; });
  return { laeufe: store.laeufe, ziele: store.ziele, plan: store.plan, einst: store.einst, ts, dead: meta.dead };
}
function applyMerged(m) {
  store.laeufe = m.laeufe; store.ziele = m.ziele; store.plan = m.plan; store.einst = m.einst || {}; meta.ts = m.ts; meta.dead = m.dead;
  meta.h = {}; const K = syncKeys(); Object.keys(K).forEach((k) => { meta.h[k] = LCSync.hash(LCSync.canon(K[k])); });
  try { persist(); } catch (e) {}
  if (openSheetEl) staleRender = true; else render();
}
const SYNC_ERR = {
  PASS: 'Das Passwort passt nicht zu den Daten im Repo. Auf allen Geräten muss exakt dasselbe stehen.',
  AUTH: 'Der Token wurde abgelehnt. Prüfe, ob er vollständig kopiert ist und noch gültig ist.',
  DENIED: 'Der Token darf dieses Repo nicht lesen oder schreiben. „Contents“ muss auf „Read and write“ stehen.',
  NOREPO: 'Repo nicht gefunden. Prüfe den Namen und ob der Token genau dieses Repo ausgewählt hat.',
  CONFLICT: 'Mehrere Geräte haben gleichzeitig geschrieben. Versuch es gleich noch einmal.',
  NET: 'Keine Verbindung zu GitHub. Es wird später erneut versucht.',
  FORMAT: 'Die Datei im Repo ist kein Lauf-Cockpit-Abgleich.'
};
const syncErrText = (e) => SYNC_ERR[e && e.code] || ('Abgleich fehlgeschlagen: ' + ((e && e.message) || e));
const fmtWhen = (ms) => { const d = new Date(ms), t = new Date(); const hm = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === t.toDateString() ? 'heute, ' + hm : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }) + ', ' + hm; };
function paintSync() {
  const on = !!cfg;
  $('#m-sync-t').textContent = on ? 'Jetzt abgleichen' : 'Geräte-Abgleich einrichten';
  $('#m-sync-s').textContent = !on ? 'Handy und Laptop über ein privates GitHub-Repo, verschlüsselt' : S.busy ? 'Gleicht gerade ab …' : S.err ? S.err : cfg.last ? 'Zuletzt abgeglichen: ' + fmtWhen(cfg.last) : 'Noch nicht abgeglichen';
  $('#m-sync-s').style.color = on && S.err && !S.busy ? 'var(--bad)' : '';
  $('#m-sync-off-li').hidden = !on;
  if (!on) { const o = $('#m-sync-off'); o.dataset.armed = ''; }
  document.querySelectorAll('.iconbtn[aria-label^="Daten"]').forEach((b) => b.classList.toggle('warn', !!(cfg && S.err && !S.offline)));
}
function syncSoon(ms) { clearTimeout(S.timer); S.timer = setTimeout(() => runSync(false), ms); }
async function runSync(manual) {
  if (!cfg || gesperrt) return;
  if (S.busy) { S.again = true; return; }
  S.busy = true; S.err = ''; S.offline = false; paintSync();
  try {
    for (let i = 0; i < 5; i++) {
      S.again = false;
      const snap = LCSync.canon(localState());
      const res = await LCSync.run(cfg, localState());
      if (LCSync.canon(localState()) !== snap) { S.again = true; }      // währenddessen lokal geändert: nicht überschreiben, nochmal
      else if (res.changedLocal) applyMerged(res.merged);
      if (!S.again) break;
    }
    cfg.last = Date.now(); saveCfg();
    if (manual) toast('Abgleich fertig');
  } catch (e) {
    S.err = syncErrText(e); S.offline = e && e.code === 'NET';
    if (manual) toast(S.err);
  } finally { S.busy = false; paintSync(); }
}
$('#m-sync').addEventListener('click', () => {
  if (cfg) { runSync(true); return; }
  closeSheet($('#s-data'), false, true);
  setTimeout(() => { $('#y-err').textContent = ''; ['y-token', 'y-pass', 'y-pass2'].forEach((id) => { $('#' + id).value = ''; }); $('#y-repo').value = 'laufcockpit/daten'; setBasis($('#s-sync')); openSheet($('#s-sync')); }, 30);
});
$('#m-sync-off').addEventListener('click', () => {
  const o = $('#m-sync-off'), t = $('#m-sync-off-t'), sub = $('#m-sync-off-s');
  if (!o.dataset.armed) { o.dataset.armed = '1'; t.textContent = 'Wirklich trennen?'; sub.textContent = 'Noch einmal tippen. Token und Passwort werden auf diesem Gerät gelöscht, deine Daten bleiben.'; return; }
  cfg = null; saveCfg(); S.err = ''; o.dataset.armed = ''; t.textContent = 'Abgleich trennen'; sub.textContent = 'Die Daten auf diesem Gerät bleiben erhalten';
  paintSync(); toast('Abgleich getrennt');
});
$('#f-sync').addEventListener('submit', async (e) => {
  e.preventDefault();
  const er = $('#y-err'), go = $('#y-go'); er.textContent = '';
  const repo = $('#y-repo').value.trim(), token = $('#y-token').value.trim(), pass = $('#y-pass').value, pass2 = $('#y-pass2').value;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { er.textContent = 'Der Repo-Name sieht so aus: konto/repo.'; return; }
  if (token.length < 20) { er.textContent = 'Füge den Token vollständig ein. Er beginnt mit „github_pat_“.'; return; }
  if (pass.length < 8) { er.textContent = 'Das Passwort braucht mindestens 8 Zeichen.'; return; }
  if (pass !== pass2) { er.textContent = 'Die beiden Passwörter sind nicht gleich.'; return; }
  go.disabled = true; go.textContent = 'Verbinde …';
  try {
    const trial = { repo, token, pass, path: LCSync.FILE };
    const res = await LCSync.run(trial, localState());
    cfg = Object.assign({}, trial, { last: Date.now() }); saveCfg(); S.err = ''; S.offline = false;
    if (res.changedLocal) applyMerged(res.merged);
    closeSheet($('#s-sync')); toast(res.pushed ? 'Verbunden und abgeglichen' : 'Verbunden, alles schon aktuell');
  } catch (ex) { er.textContent = syncErrText(ex); }
  finally { go.disabled = false; go.textContent = 'Verbinden'; paintSync(); }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cfg && Date.now() - (cfg.last || 0) > 20000) syncSoon(300); });
window.addEventListener('online', () => { if (cfg) syncSoon(500); });
setInterval(() => { if (cfg && document.visibilityState === 'visible' && !S.busy) syncSoon(0); }, 180000);

// ============ Start ============
const BOOT_HREF = location.href;
// Fehlt der Datenspeicher, obwohl es Abgleich-Angaben gibt, dürfen daraus keine Löschungen werden
if (load() === 'leer') try { localStorage.removeItem(META_KEY); } catch (e) {}
loadMeta(); loadCfg();
const entpackt = (x) => { try { return decodeURIComponent(x); } catch (e) { return x; } };
const hash = location.hash.slice(1);
if (hash.startsWith('import=')) {
  const code = entpackt(hash.slice(7));
  history.replaceState(null, '', '#heute');
  go('heute');
  setTimeout(() => openImport(code), 60);
} else go(hash || 'heute');
if (cfg) syncSoon(600);
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (v.startsWith('import=')) { const code = entpackt(v.slice(7)); history.replaceState(null, '', '#' + R_.view); openImport(code); } else if (VIEWS.includes(v) && v !== R_.view) go(v); });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded || openSheetEl) return; reloaded = true; location.reload(); });
  });
}
// ---- Installation (Edge/Chrome am Surface, Android) ----
let installEvt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#m-install-g').hidden = standalone(); });
window.addEventListener('appinstalled', () => { installEvt = null; $('#m-install-g').hidden = true; toast('Installiert. Du findest das Lauf-Cockpit jetzt im Startmenü.'); });
$('#m-install').addEventListener('click', async () => {
  if (!installEvt) return;
  closeSheet($('#s-data'), false, true);
  installEvt.prompt();
  try { await installEvt.userChoice; } catch (e) {}
  installEvt = null; $('#m-install-g').hidden = true;
});
// Doppelklick auf die Verknüpfung, während die App schon offen ist: vorhandenes Fenster nach vorn holen
// (launch_handler focus-existing) und einen mitgegebenen Import-Code trotzdem öffnen.
if ('launchQueue' in window) {
  let first = true;
  window.launchQueue.setConsumer((p) => {
    const t = p && p.targetURL; const wasFirst = first; first = false;
    if (!t || (wasFirst && t === BOOT_HREF)) return;
    const h = new URL(t).hash.slice(1);
    if (h.startsWith('import=')) openImport(entpackt(h.slice(7)));
    else if (VIEWS.includes(h) && h !== R_.view) go(h);
  });
}
window.__lc = { store, parseDur, isDate, checkDay, buildImport, get gesperrt() { return gesperrt; }, runs, save, render, weekSummary, syncNow: () => runSync(true), get cfg() { return cfg; }, get meta() { return meta; }, S };
})();
