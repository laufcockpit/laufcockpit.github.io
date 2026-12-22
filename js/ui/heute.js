/* Bereich Heute: Wochenbahn, Tagesplan, Kennzahlen. */
import { addDays, DAY, de, dLong, dShort, dur, FERSE, isoWeek, MON, monday, pace, parse, plural, TAGE, TAGN, todayIso, TYPC, typKey, WTAG } from '../datum.js';
import { einheitenAm, gymAm, heimRoh, heimTag, istErledigt, konfliktAm, kurzVon, laufGeplant, loeseKonflikt, wochenplan } from '../modell.js';
import { firstPred, nextGoal, predict, runTitle, streak, verdict, weeks, weeksLeft } from '../rechnen.js';
import { save, store, Z } from '../store.js';
import { backupSpeichern, dataBtn, laufBtn, openData } from './daten.js';
import { $, h, icon, tag, toast, topbar, typDot } from './dom.js';
import { ernCard, ernLine } from './ernaehrung.js';
import { openRun, runRow } from './lauf.js';
import { openPlan } from './plan.js';
import { go, neuZeichnen, R_, render } from './rahmen.js';
import { abhaken, openDetail } from './tag.js';

function gymRow(u) {
  const on = istErledigt(u), e = kurzVon(u);
  return h('button', { class: 'gchk' + (on ? ' on' : ''), type: 'button', role: 'checkbox', 'aria-checked': String(on), onclick: () => abhaken(u) },
    h('span', { class: 'gbox' }, icon('haken')), h('span', { class: 'gl', text: e.label + (e.dur ? ' ' + e.dur : '') }), h('span', { class: 'gs', text: on ? 'erledigt' : 'abhaken' }));
}
const kurzEl = (U) => { const E = U.map(kurzVon).filter((e) => e.label); return E.length ? h('span', { class: 'kz' }, E.map((e) => h('span', { class: 'ke' }, h('b', { text: e.label }), e.dur ? h('small', { text: e.dur }) : null))) : null; };
const SYMBOL = { lauf: 'run', gym: 'gym', ruhe: 'moon', notiz: 'moon', sonst: 'koerper' };
// Der Wochenplan wurde auf einem Gerät mit alter Version geändert, während der Tag hier schon eigene Einheiten hat
export function konfliktBox(day) {
  const v = konfliktAm(day); if (!v) return null;
  const v2 = heimRoh(day).some((u) => !u.weg && u.datum !== day) || einheitenAm(day).some((u) => heimTag(u) !== day) ? h('p', { class: 'hint', text: 'Verschobene Einheiten bleiben in beiden Fällen an ihrem Tag.' }) : null;
  const nimm = (meine) => { loeseKonflikt(day, meine); if (save()) { toast(meine ? 'Deine Fassung bleibt' : 'Andere Fassung übernommen'); neuZeichnen(); } };
  return h('div', { class: 'konflikt' }, h('p', null, 'Auf einem anderen Gerät steht für diesen Tag: ', h('b', { text: v.t || v.z || (v.d ? 'nur Details' : 'nichts geplant') }), v.d ? h('span', { class: 'kd', text: v.d }) : null),
    v2, h('div', { class: 'btnrow' }, h('button', { class: 'btn sec', type: 'button', onclick: () => nimm(true) }, 'Behalten'), h('button', { class: 'btn sec', type: 'button', onclick: () => nimm(false) }, 'Andere nehmen')));
}
// Einmaliger Hinweis nach dem Update auf Version 16, bevor sich am Plan etwas ändert
const HINWEIS_KEY = 'laufcockpit.hinweis';
export function hinweisErledigt() { try { localStorage.setItem(HINWEIS_KEY, '16'); } catch (e) {} }
function hinweis16() {
  try { if (localStorage.getItem(HINWEIS_KEY) === '16') return null; } catch (e) { return null; }
  if (!Object.keys(store.laeufe).length && !Object.keys(store.plan).length) return null;
  return h('section', { class: 'panel', id: 'hinweis16', 'aria-label': 'Hinweis zur neuen Version' }, h('div', { class: 'panel-h' }, h('h2', { text: 'Speichere jetzt ein Backup' })),
    h('p', { class: 'hint', style: 'margin-bottom:12px', text: 'Die App speichert deinen Plan ab jetzt je Einheit statt je Woche. Deine Daten bleiben, wie sie sind, das Backup ist nur zur Sicherheit.' + (Z.cfg ? ' Öffne die App danach einmal auf deinem anderen Gerät, damit beide dieselbe Version haben.' : '') }),
    h('div', { class: 'btnrow' }, h('button', { class: 'btn', type: 'button', onclick: () => { backupSpeichern(); hinweisErledigt(); render(); } }, 'Backup speichern'), h('button', { class: 'btn ghost', type: 'button', onclick: () => { hinweisErledigt(); render(); } }, 'Ausblenden')));
}
function weekLabel(off, mo) { return off === 0 ? 'Diese Woche' : off === 1 ? 'Nächste Woche' : off === -1 ? 'Letzte Woche' : 'Woche ' + isoWeek(mo); }
function weekRange(mo) { const a = parse(mo), e = parse(addDays(mo, 6)); return a.getUTCDate() + '.' + (a.getUTCMonth() !== e.getUTCMonth() ? ' ' + MON[a.getUTCMonth()] : '') + ' bis ' + e.getUTCDate() + '. ' + MON[e.getUTCMonth()]; }
export function weekNav(off, mo, onPrev, onNext, canPrev, canNext, onToday) {
  return h('div', { class: 'weeknav' },
    h('button', { class: 'arrow', type: 'button', 'aria-label': 'Vorherige Woche', disabled: !canPrev, onclick: onPrev }, h('span', { 'aria-hidden': 'true', text: '‹' })),
    h('div', { class: 'wl', 'aria-live': 'polite' }, h('b', { text: weekLabel(off, mo) }), h('span', { text: weekRange(mo) }), off !== 0 && onToday ? h('button', { class: 'link', type: 'button', onclick: onToday }, 'Zur aktuellen Woche') : null),
    h('button', { class: 'arrow', type: 'button', 'aria-label': 'Nächste Woche', disabled: !canNext, onclick: onNext }, h('span', { 'aria-hidden': 'true', text: '›' })));
}
export const WK_MAX = 8;
export function renderHeute(R) {
  const t = todayIso(), cmo = monday(t);
  const minOff = R.length ? Math.round((+parse(monday(R[0].datum)) - +parse(cmo)) / (7 * DAY)) : -1;
  R_.wk = Math.max(Math.min(R_.wk || 0, WK_MAX), Math.min(minOff, 0));
  const off = R_.wk, mo = addDays(cmo, 7 * off), isCur = off === 0;
  const di = isCur ? (parse(t).getUTCDay() + 6) % 7 : -1;
  const wk = R.filter((r) => monday(r.datum) === mo);
  const km = wk.reduce((a, r) => a + (r.km || 0), 0);
  const { tage: plan, details: det } = wochenplan(mo), D = TAGE.map((k, i) => addDays(mo, i)), hatPlan = D.some((d) => einheitenAm(d).length);
  const planned = D.filter(laufGeplant).length;
  const doneRuns = new Set(wk.map((r) => r.datum)).size;
  let gymAll = 0, gymDone = 0;
  D.forEach((d) => gymAm(d).forEach((u) => { gymAll++; if (istErledigt(u)) gymDone++; }));
  let next = null;
  if (off >= 0) for (let i = Math.max(di, 0); i < 7; i++) { if (laufGeplant(D[i]) && !wk.some((r) => r.datum === D[i])) { next = { i, p: plan[TAGE[i]] || kurzVon(einheitenAm(D[i]).find((u) => u.art === 'lauf')).label }; break; } }

  const root = h('div', { class: 'screen' });
  root.append(topbar('heute', 'Heute', dLong(t) + ', Woche ' + isoWeek(t), laufBtn(), dataBtn()));

  const hw = hinweis16(); if (hw) root.append(hw);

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
    const day = D[i], dr = wk.filter((r) => r.datum === day), U = einheitenAm(day), lauf = laufGeplant(day);
    const p = plan[TAGE[i]] || U.map((u) => kurzVon(u).label).filter(Boolean).join(' + ');
    const isNext = isCur && next && next.i === i, isToday = day === t;
    const kz = kurzEl(U), ge = gymAm(day), gb = ge.length && ge.every((u) => istErledigt(u)) ? h('span', { class: 'gbadge', title: 'Gym erledigt' }, icon('haken')) : null;
    const ics = (fb) => h('span', { class: 'ics' }, ...(U.length ? [...new Set(U.map((u) => SYMBOL[u.art] || 'run'))] : [fb]).map((k) => icon(k, 'ic')));
    let cls = 'lane', content;
    if (dr.length) {
      const k = dr.reduce((a, r) => a + (r.km || 0), 0), main = dr.slice().sort((a, b2) => (b2.km || 0) - (a.km || 0))[0];
      content = [h('span', { class: 'dn', text: TAGN[i] }), h('span', { class: 'kv' }, icon('run', 'ic'), de(k, k >= 10 ? 0 : 1)), kz, gb];
      lanes.append(h('button', { class: 'lane run' + (isToday ? ' today' : ''), type: 'button', style: '--i:' + (li++) + ';--c:' + TYPC[typKey(main.typ)], 'aria-label': TAGN[i] + ': ' + runTitle(main) + ', ' + de(k, 1) + ' km' + (gb ? ', Gym erledigt' : ''), onclick: () => openDetail(main.id) }, content));
      continue;
    }
    if (isNext) { cls += ' next'; content = [h('span', { class: 'dn', text: TAGN[i] }), ics('run'), kz, gb]; }
    else if (day < t && lauf) { cls += ' missed'; content = [h('span', { class: 'dn', text: TAGN[i] }), h('span', { class: 'kv', text: '–' }), kz, gb]; }
    else if (lauf) { cls += future ? ' next' : ''; content = [h('span', { class: 'dn', text: TAGN[i] }), ics('run'), kz, gb]; }
    else if (ge.length) { cls += ' gym'; content = [h('span', { class: 'dn', text: TAGN[i] }), ics('gym'), kz, gb]; }
    else { content = [h('span', { class: 'dn', text: TAGN[i] }), ics('moon'), kz, gb]; }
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
    else hero.append(h('div', { class: 'hero-next' }, h('span', { class: 'ic' }, icon('ziel')), h('span', { class: 'tx' }, h('b', { text: hatPlan ? 'Keine weiteren Läufe geplant' : 'Noch kein Plan für diese Woche' }), h('span', { text: hatPlan ? 'Erholung zählt auch. Mit › siehst du die nächste Woche.' : 'Leg den Plan an, dann zeigt die Bahn deine Woche.' }))));
  }
  if (isCur && di >= 0) { const ge = gymAm(t); if (ge.length) hero.append(h('div', { class: 'gchks hero-g' }, h('span', { class: 'gh' }, icon('gym'), 'Gym heute'), ...ge.map(gymRow))); }
  // Tagesplan der gewählten Woche
  if (hatPlan || wk.length || D.some((d) => konfliktAm(d))) {
    const ul = h('ul', { class: 'plan', 'aria-label': 'Plan ' + weekLabel(off, mo) });
    for (let i = 0; i < 7; i++) {
      const day = D[i], U = einheitenAm(day), p = plan[TAGE[i]] || U.map((u) => kurzVon(u).label).filter(Boolean).join(' + '), dr = wk.filter((r) => r.datum === day), dt = det[TAGE[i]] || '', kf = konfliktBox(day);
      const ge = gymAm(day), gn = ge.filter((u) => istErledigt(u)).length, gAll = ge.length > 0 && gn === ge.length;
      const dot = dr.length ? 'done' : gAll ? 'gdone' : (isCur && next && next.i === i) ? 'next' : ge.length ? 'gym' : '';
      const gst = !ge.length ? null : gAll ? tag('✓ Gym', 'ok') : gn ? tag(gn + '/' + ge.length + ' Gym', 'dusk') : (isCur && day < t ? tag('Gym offen', '') : null);
      const status = kf ? tag('zwei Fassungen', 'warn') : dr.length ? tag('✓ ' + dr.map((x) => de(x.km, 1)).join(' + ') + ' km', 'ok') : (day < t && laufGeplant(day) ? tag('offen', '') : gst);
      const cells = [h('span', { class: 'pd ' + dot, 'aria-hidden': 'true' }), h('span', { class: 'dd', text: TAGN[i] }), h('span', { class: 'tt' + (p || dr.length ? '' : ' none'), text: p || (dr.length ? runTitle(dr[0]) : '–') }), h('span', { class: 'st' }, status, (dt || dr.length || p || kf) ? icon('chev', 'chev') : null)];
      if (!dt && !dr.length && !p && !kf) { ul.append(h('li', { class: day === t ? 'today' : null }, h('div', { class: 'prow' }, cells))); continue; }
      const open = R_.openDays.has(day);
      const pid = 'pd-' + day;
      const panel = h('div', { class: 'pdet', id: pid, hidden: !open },
        kf, ernLine(day),
        dt ? h('p', { class: 'ptxt', text: dt }) : (!dr.length && !kf ? h('p', { class: 'ptxt none' }, 'Für diesen Tag sind noch keine Details hinterlegt. ', h('button', { class: 'link', type: 'button', onclick: () => openPlan(mo) }, 'Details ergänzen')) : null),
        ge.length ? h('div', { class: 'gchks' }, ge.map(gymRow)) : null,
        dr.map((r) => h('button', { class: 'prun', type: 'button', onclick: () => openDetail(r.id) }, typDot(r.typ), h('span', null, h('b', { text: 'Gelaufen: ' + runTitle(r) }), h('small', { text: [r.km ? de(r.km, 2) + ' km' : null, r.dauer_s ? dur(r.dauer_s) : null, r.pace_s ? pace(r.pace_s) + ' /km' : null, r.hf ? r.hf + ' bpm' : null].filter(Boolean).join(', ') })), h('span', { class: 'go', 'aria-hidden': 'true', text: '›' }))));
      const btn = h('button', { class: 'prow', type: 'button', 'aria-expanded': String(open), 'aria-controls': pid, onclick: () => { const o = btn.getAttribute('aria-expanded') !== 'true'; btn.setAttribute('aria-expanded', String(o)); panel.hidden = !o; if (o) R_.openDays.add(day); else R_.openDays.delete(day); } }, cells);
      ul.append(h('li', { class: (day === t ? 'today ' : '') + 'has-det' }, btn, panel));
    }
    hero.append(ul);
  }
  hero.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => openPlan(mo) }, hatPlan ? 'Plan bearbeiten' : 'Plan anlegen')));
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
  const sS = h('button', { class: 'stat', type: 'button', onclick: () => { R_.train = 'quali'; go('analyse'); } }, h('span', { class: 'k', text: 'Schwellentempo' }), h('span', { class: 'v' }, lt ? pace(lt.kern_pace_s) : '–', lt ? h('small', { text: '/km' }) : null), h('span', { class: 'd', text: lt ? dShort(lt.datum) + ', ' + (lt.kern || '') : 'Noch keine Schwelle' }));
  const sU = h('button', { class: 'stat', type: 'button', onclick: () => { R_.train = 'umfang'; go('analyse'); } }, h('span', { class: 'k', text: 'Vier-Wochen-Schnitt' }), h('span', { class: 'v' }, de(avg4, 1), h('small', { text: 'km/Woche' })), h('span', { class: 'd', text: R.length ? 'Obergrenze nächste Woche ' + de(Math.max(ckm, W[3] ? W[3].km : 0) * 1.1, 0) + ' km' : 'Noch keine Läufe' }));
  root.append(h('div', { class: 'grid2' }, sZ, sF, sS, sU));

  // Zuletzt
  const last = R.slice(-3).reverse();
  root.append(h('div', { class: 'panel-h', style: 'margin:6px 4px -6px' }, h('h2', { class: 'section-t', style: 'padding:0', text: 'Zuletzt gelaufen' }), R.length > 3 ? h('button', { class: 'link', type: 'button', onclick: () => go('verlauf') }, 'Alle anzeigen') : null));
  if (last.length) root.append(h('ul', { class: 'list' }, last.map((r) => runRow(r))));
  else root.append(h('div', { class: 'panel empty' }, h('p', { text: 'Noch keine Läufe auf diesem Gerät.' }), h('div', { class: 'btnrow', style: 'justify-content:center' }, h('button', { class: 'btn', type: 'button', onclick: () => openRun(null) }, 'Ersten Lauf eintragen'), h('button', { class: 'btn sec', type: 'button', onclick: () => openData() }, 'Backup laden'))));
  $('#v-heute').replaceChildren(root);
}
export function goalBar(p0, pred, g, compact) {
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
