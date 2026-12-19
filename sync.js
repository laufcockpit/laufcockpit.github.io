/* Lauf-Cockpit – Geräte-Abgleich. Verschlüsselt (PBKDF2 + AES-GCM) in ein privates GitHub-Repo, Zusammenführen pro Eintrag. */
(function () {
'use strict';
const enc = new TextEncoder(), dec = new TextDecoder();
const ITER = 310000;
const FILE = 'data.enc.json';
const PRUNE_MS = 120 * 24 * 3600 * 1000;

const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(String(s).replace(/\s+/g, '')), (c) => c.charCodeAt(0));
const err = (code, msg) => { const e = new Error(msg || code); e.code = code; return e; };

// Kanonische Darstellung (sortierte Schlüssel), damit gleiche Inhalte gleich aussehen
function canon(v) { return JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x)); }
function hash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// ---- Verschlüsselung ----
const keyCache = new Map();
async function deriveKey(pass, salt, it) {
  const ck = it + '|' + pass + '|' + b64(salt);
  if (keyCache.has(ck)) return keyCache.get(ck);
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  keyCache.set(ck, k); return k;
}
async function encrypt(state, pass, saltB64) {
  const salt = unb64(saltB64), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt, ITER);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify({ v: 1, state }))));
  return JSON.stringify({ app: 'laufcockpit', v: 1, kdf: 'PBKDF2-SHA256', it: ITER, salt: saltB64, iv: b64(iv), ct: b64(ct) });
}
async function decrypt(text, pass) {
  let f; try { f = JSON.parse(text); } catch (e) { throw err('FORMAT', 'Datei nicht lesbar'); }
  if (!f || f.app !== 'laufcockpit' || !f.salt || !f.iv || !f.ct) throw err('FORMAT', 'Kein Lauf-Cockpit-Abgleich');
  const key = await deriveKey(pass, unb64(f.salt), f.it || ITER);
  let plain; try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(f.iv) }, key, unb64(f.ct)); } catch (e) { throw err('PASS', 'Passwort falsch'); }
  const obj = JSON.parse(dec.decode(plain));
  return { state: obj.state, salt: f.salt };
}

// ---- Zusammenführen ----
// Zustand: { laeufe, ziele, plan, einst, ts: {schlüssel: ms}, dead: {schlüssel: ms} }, Schlüssel: l:<id>, z:<id>, p:<montag>
function flat(s) {
  const o = {};
  Object.keys(s.laeufe || {}).forEach((id) => { o['l:' + id] = s.laeufe[id]; });
  Object.keys(s.ziele || {}).forEach((id) => { o['z:' + id] = s.ziele[id]; });
  Object.keys(s.plan || {}).forEach((id) => { o['p:' + id] = s.plan[id]; });
  Object.keys(s.einst || {}).forEach((id) => { o['e:' + id] = s.einst[id]; });
  return o;
}
function put(out, k, v) { const g = k[0], id = k.slice(2); (g === 'l' ? out.laeufe : g === 'z' ? out.ziele : g === 'e' ? out.einst : out.plan)[id] = v; }
function rec(s, F, k) {
  if (Object.prototype.hasOwnProperty.call(F, k)) return { del: false, t: (s.ts && s.ts[k]) || 1, val: F[k] };
  const d = s.dead && s.dead[k];
  return d ? { del: true, t: d } : { del: true, t: 0 };
}
function merge(local, remote, now) {
  const A = flat(local), B = flat(remote), out = { laeufe: {}, ziele: {}, plan: {}, einst: {}, ts: {}, dead: {} };
  const keys = new Set([...Object.keys(A), ...Object.keys(B), ...Object.keys(local.dead || {}), ...Object.keys(remote.dead || {})]);
  keys.forEach((k) => {
    const a = rec(local, A, k), b = rec(remote, B, k);
    let w;
    if (a.t !== b.t) w = a.t > b.t ? a : b;
    else if (a.del !== b.del) w = a.del ? b : a;      // gleicher Stand: Eintrag schlägt Löschmarker
    else w = b;                                        // beide gleich alt (nur Altbestand): Stand aus dem Repo
    if (w.del) { if (w.t && (now || Date.now()) - w.t < PRUNE_MS) out.dead[k] = w.t; }
    else { put(out, k, w.val); out.ts[k] = w.t; }
  });
  return out;
}
const normalize = (s) => { const ts = Object.assign({}, s.ts); Object.keys(flat(s)).forEach((k) => { if (!ts[k]) ts[k] = 1; }); return { laeufe: s.laeufe || {}, ziele: s.ziele || {}, plan: s.plan || {}, einst: s.einst || {}, ts, dead: s.dead || {} }; };

// ---- GitHub ----
const api = (cfg, path) => 'https://api.github.com/repos/' + cfg.repo + path;
const hdr = (cfg, extra) => Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token }, extra || {});
async function call(url, opt) { try { return await fetch(url, Object.assign({ cache: 'no-store' }, opt)); } catch (e) { throw err('NET', 'Keine Verbindung'); } }
function fail(res) {
  if (res.status === 401) return err('AUTH', 'Token abgelehnt');
  if (res.status === 403) return err('DENIED', 'Keine Berechtigung');
  if (res.status === 404) return err('NOREPO', 'Repo nicht gefunden');
  if (res.status === 409 || res.status === 422) return err('CONFLICT', 'Gleichzeitige Änderung');
  return err('HTTP', 'GitHub antwortete mit ' + res.status);
}
async function ghGet(cfg) {
  const path = '/contents/' + (cfg.path || FILE);
  const res = await call(api(cfg, path), { headers: hdr(cfg) });
  if (res.status === 404) {
    const r2 = await call(api(cfg, ''), { headers: hdr(cfg) });   // Repo da? Dann fehlt nur die Datei.
    if (r2.ok) return null;
    throw fail(r2);
  }
  if (!res.ok) throw fail(res);
  const j = await res.json();
  if (j.content) return { sha: j.sha, text: dec.decode(unb64(j.content)) };
  const raw = await call(api(cfg, path), { headers: hdr(cfg, { Accept: 'application/vnd.github.raw+json' }) });
  if (!raw.ok) throw fail(raw);
  return { sha: j.sha, text: await raw.text() };
}
async function ghPut(cfg, text, sha) {
  const body = { message: 'Abgleich', content: b64(enc.encode(text)) };
  if (sha) body.sha = sha;
  const res = await call(api(cfg, '/contents/' + (cfg.path || FILE)), { method: 'PUT', headers: hdr(cfg, { 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
  if (!res.ok) throw fail(res);
}

// Ein Abgleich: holen, zusammenführen, bei Bedarf zurückschreiben
async function run(cfg, localState) {
  const local = normalize(localState);
  for (let attempt = 0; attempt < 4; attempt++) {
    const remote = await ghGet(cfg);
    let rstate = null, salt;
    if (remote) { const d = await decrypt(remote.text, cfg.pass); rstate = normalize(d.state); salt = d.salt; }
    else salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const merged = rstate ? merge(local, rstate) : local;
    const cm = canon(merged);
    const changedLocal = cm !== canon(local);
    const needPush = !rstate || cm !== canon(rstate);
    if (needPush) {
      try { await ghPut(cfg, await encrypt(merged, cfg.pass, salt), remote ? remote.sha : undefined); }
      catch (e) { if (e.code === 'CONFLICT' && attempt < 3) continue; throw e; }
    }
    return { merged, changedLocal, pushed: needPush };
  }
}

window.LCSync = { canon, hash, merge, normalize, run, encrypt, decrypt, FILE };
})();
