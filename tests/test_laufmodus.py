"""Laufmodus fürs Band: Blöcke prüfen und rechnen, Ablauf am Bildschirm, Ton, Neuladen, Übernahme als Lauf. Nur erfundene Daten.
Aufruf im Repo: python3 tests/test_laufmodus.py"""
import sys
from test_modell import *
from test_bedienung import KONTRAST
T.clear()
AB = [{'art': 'ein', 'dauer_s': 600, 'kmh': 9, 'steig': 1}, {'mal': 3, 'bloecke': [{'art': 'hart', 'dauer_s': 180, 'kmh': 13, 'steig': 1, 'hinweis': 'RPE 8'}, {'art': 'trab', 'dauer_s': 120, 'kmh': 8, 'steig': 1}]}, {'art': 'aus', 'dauer_s': 300, 'kmh': 8}]   # 600 + 3×180 + 2×120 + 300 = 1680 s
E = lambda **k: {'art': 'lauf', 'typ': 'Qualität', 'titel': 'VO2max am Band: 3×3 min', 'kurz': 'VO2max 28′', 'ablauf': AB, **k}
PLAN = lambda *x: {'plan': {MO: {'einheiten': {'mi': list(x)}}}}
def mit(br, *x, **k): a = App(br, leer(), **k); a.imp(PLAN(*(x or (E(),)))); return a
def los(a): a.zu(); a.p.click('[data-go=heute]'); a.ruhe(); a.p.click('.view.on >> text=Laufmodus starten'); a.ruhe(); a.p.click('.lm-bstart .voll'); a.p.clock.run_for(300)
def vor(a, s): a.p.clock.fast_forward(int(s * 1000)); a.p.clock.run_for(400)
band = lambda a: a.p.evaluate("JSON.parse(localStorage.getItem('laufcockpit.band'))")
uhr = lambda a: a.p.inner_text('.lm-uhr')
def fertig(*A):
    for a in A: gl(a.err, []); a.ctx.close()

@test
def ablauf_pruefen_und_rechnen(br):
    a = App(br, leer()); J = lambda x: a.p.evaluate('x=>__lc.cleanAblauf(x)', x); gl(J(AB), AB)
    for x in (None, [], 'x', [{'art': 'ruhe', 'dauer_s': 60}], [{'art': 'hart', 'dauer_s': 5}], [{'art': 'hart', 'dauer_s': 60, 'kmh': 40}], [{'mal': 99, 'bloecke': [{'art': 'hart', 'dauer_s': 60}]}], [{'mal': 2, 'bloecke': []}], [{'art': 'hart', 'dauer_s': 7200}] * 3, [{'mal': 30, 'bloecke': [{'art': 'hart', 'dauer_s': 60}] * 4}]): gl(J(x), None, str(x)[:60])
    F = a.p.evaluate('x=>__lc.flach(x)', AB); gl([(b['art'], b.get('nr')) for b in F], [('ein', None), ('hart', 1), ('trab', None), ('hart', 2), ('trab', None), ('hart', 3), ('aus', None)]); gl(sum(b['dauer_s'] for b in F), 1680)
    A = a.p.evaluate('F=>__lc.ansagen(F,null)', F); gl([(e['t'], e['art']) for e in A if e['art'] != 'wechsel'], [(0, 'start'), (592, 'schneller'), (750, 'dreissig'), (772, 'langsamer'), (840, 'halbzeit'), (892, 'schneller'), (1050, 'dreissig'), (1072, 'langsamer'), (1192, 'letzter'), (1350, 'dreissig'), (1372, 'auslaufen'), (1680, 'ende')])
    for _ in range(40):
        X = a.p.evaluate('F=>__lc.ansagen(F,Math.random)', F); W = [e['t'] for e in X if e['art'] == 'einwurf']; assert len(W) <= 1 and all(t >= 300 and min(abs(t - e['t']) for e in X if e['art'] != 'einwurf') >= 25 for t in W), W
    fertig(a)
@test
def import_bearbeiten_und_alte_codes(br):
    a = mit(br); u = a.ein(tag(2))[0]; gl(u['ablauf'], AB); gl(u['soll']['min'], 28)
    a.imp(PLAN(E()), ok=False); assert 'Alles schon da' in a.p.inner_text('#s-import') or a.p.locator('#i-apply:disabled').count() or 'gleich' in a.p.inner_text('#s-import').lower() or 'unverändert' in a.p.inner_text('#s-import').lower(), a.p.inner_text('#s-import'); a.p.keyboard.press('Escape'); a.ruhe()
    a.edit(d_mi='neue Notiz'); gl(a.ein(tag(2))[0]['ablauf'], AB); a.edit(mi='VO2max am Band: 5×3 min'); assert 'ablauf' not in a.ein(tag(2))[0]; fertig(a)
    a = App(br, leer()); a.imp(PLAN(E(ablauf=[{'art': 'hart', 'dauer_s': 1}])), ok=False); assert 'Ablauf für den Laufmodus nicht lesbar' in a.p.inner_text('#s-import'); a.p.click('#i-apply'); a.ruhe(); assert 'ablauf' not in a.ein(tag(2))[0]; fertig(a)
    a = App(br, leer(plan={MO: WO})); gl(a.p.locator('text=Laufmodus starten').count(), 0); fertig(a)
@test
def einheit_bearbeiten_behaelt_ablauf(br):
    a = mit(br); p = a.p; a.zu(); p.click('[data-go=heute]'); a.ruhe(); p.click('.view.on .dran >> text=Bearbeiten'); a.ruhe(); p.fill('#u-details', 'mit Handtuch'); p.click('#f-einheit [type=submit]'); a.ruhe(); gl((a.ein(tag(2))[0]['ablauf'], a.ein(tag(2))[0]['details']), (AB, 'mit Handtuch'))
    a.zu(); p.click('.view.on .dran >> text=Bearbeiten'); a.ruhe(); p.fill('#u-min', '40'); p.click('#f-einheit [type=submit]'); a.ruhe(); assert 'ablauf' not in a.ein(tag(2))[0]; fertig(a)
@test
def lauf_am_band(br):
    a = mit(br); p = a.p; los(a); gl(uhr(a), '10:00'); vor(a, 595); gl(p.locator('.lm-bgleich').count(), 1); assert '13,0' in p.inner_text('.lm-bgleich'); vor(a, 25); assert 'Hart, 1 von 3' in p.inner_text('#band-t'); gl(p.locator('.lm-bgleich').count(), 0)
    vor(a, 60); [p.click('[aria-label="Tempo 0,1 schneller"]') for _ in range(5)]; assert '13,5' in p.inner_text('.lm-bv'); vor(a, 200); assert 'Trab, danach 2 von 3' in p.inner_text('#band-t'), p.inner_text('#band-t'); assert '13,5 km/h' in p.inner_text('.lm-bnext')
    # Pause: Uhr steht, danach geht es an derselben Stelle weiter
    p.click('.lm-bpause'); x = uhr(a); vor(a, 100); gl(uhr(a), x); p.click('.lm-bpause'); p.clock.run_for(300); assert abs(int(uhr(a)[-2:]) - int(x[-2:])) <= 1
    # App neu geladen: läuft weiter, die Zeit dazwischen zählt
    r = p.inner_text('.lm-bz span'); p.clock.fast_forward(30000); a.neu(); a.ruhe(); gl(p.locator('#s-band[open]').count(), 1); s = lambda t: int(t.split()[1].split(':')[0]) * 60 + int(t.split(':')[1]); assert 29 <= s(r) - s(p.inner_text('.lm-bz span')) <= 33
    vor(a, 1300); assert 'Geschafft' in p.inner_text('#band-t'); gl(uhr(a), '28:00'); assert p.locator('.lm-berg2 tr').count() == 3
    # Schließen ohne Eintragen: Ergebnis bleibt, auch nach dem Neuladen
    p.click('#s-band [aria-label=Schließen]'); a.ruhe(); assert band(a); p.click('.view.on >> text=Lauf vom Band übernehmen'); a.ruhe(); p.click('text=Lauf übernehmen'); a.ruhe()
    V = lambda i: p.input_value(i); gl((V('#r-dauer'), V('#r-kern'), p.get_attribute('#r-q', 'hidden')), ('28:00', '3×3 min', None)); assert V('#r-notiz').startswith('Band: 13,'); gl(p.get_attribute('#f-run [data-chips=ort] [data-v=Band]', 'aria-pressed'), 'true')
    p.click('#s-run [data-close]'); a.ruhe(); p.click('#s-run >> text=Verwerfen'); a.ruhe(); assert band(a)   # verworfenes Formular verwirft nicht den Lauf
    p.click('.view.on >> text=Lauf vom Band übernehmen'); a.ruhe(); p.click('text=Lauf übernehmen'); a.ruhe(); p.click('#f-run [type=submit]'); a.ruhe(); gl(band(a), None)
    R = list(a.st()['laeufe'].values()); gl(len(R), 1); r = R[0]; km = (600 * 9 + 60 * 13 + 120 * 13.5 + 360 * 13.5 + 240 * 8 + 300 * 8) / 3600; assert abs(r['km'] - km) < .03, (r['km'], km); gl((r['dauer_s'], r['ort'], r['typ'], r['intensitaet'], r['kern']), (1680, 'Band', 'Qualität', 'VO2max', '3×3 min')); assert 266 <= r['kern_pace_s'] <= 271
    gl(p.locator('.view.on >> text=Laufmodus starten').count(), 0); fertig(a)
@test
def nicht_aus_versehen_beenden(br):
    a = mit(br); p = a.p; los(a); p.keyboard.press('Escape'); a.ruhe(); assert p.locator('.lm-bfrage').count() and p.locator('#s-band[open]').count(); p.click('text=Weiterlaufen'); gl(p.locator('.lm-bfrage').count(), 0)
    p.go_back(); a.ruhe(); assert p.locator('.lm-bfrage').count(); p.click('text=Weiterlaufen'); p.go_back(); a.ruhe(); assert p.locator('#s-band[open]').count(); p.click('text=Beenden und eintragen'); a.ruhe(); assert 'Beendet' in p.inner_text('#band-t')
    p.click('.lm-bstart .leise'); assert band(a); p.click('.lm-bstart .leise'); a.ruhe(); gl((band(a), p.locator('#s-band[open]').count(), a.st()['laeufe']), (None, 0, {})); gl(p.locator('.view.on >> text=Laufmodus starten').count(), 1); fertig(a)
@test
def ton_und_schalter(br):
    a = mit(br); p = a.p; G = lambda: [x for x in p.evaluate('__lc.gespielt')]; los(a); p.wait_for_timeout(100); gl(G(), ['start'])
    for s in (592.5, 8): vor(a, s); p.wait_for_timeout(80)
    gl(G(), ['start', 'schneller', 'wechsel']); p.click('[aria-label=Ton]'); gl(p.get_attribute('[aria-label=Ton]', 'aria-pressed'), 'false'); vor(a, 150); p.wait_for_timeout(80); gl(len(G()), 3)
    p.click('[aria-label=Ton]'); vor(a, 200); p.wait_for_timeout(80); gl(G()[3:], [])   # Verpasstes wird nicht nachgeholt
    a.neu(); a.ruhe(); gl(p.get_attribute('[aria-label=Ton]', 'aria-pressed'), 'true'); fertig(a)
    # Fehlen die Aufnahmen, gibt es die Wahl „Stimme“ nicht. Sind sie da, wiederholt sich kein Spruch direkt.
    a = mit(br); p = a.p; a.zu(); p.click('#nav-daten'); a.ruhe(); p.click('#m-probe'); a.ruhe(); n = p.evaluate('Object.keys(__lc.STIMME).length'); gl(p.locator('#s-band >> text=Signal und Stimme').count(), 1 if n else 0)
    p.click('text=Bleibt gleich'); p.click('text=Ton ausprobieren'); p.wait_for_timeout(150); gl(p.evaluate('__lc.gespielt'), ['schneller']); fertig(a)
@test
def aufnahmen_vollstaendig_und_kurz(br):
    # Zu jeder Zahl in STIMME gehört genau eine Datei, jede lässt sich abspielen, und Signal plus Aufnahme bleibt unter fünf Sekunden (sonst stoppt Android die Musik)
    a = mit(br); p = a.p; los(a)
    while not p.evaluate('__lc.gespielt.length'): p.wait_for_timeout(50)   # erst die Startansage zu Ende laden lassen
    soll = p.evaluate('__lc.STIMME'); da = sorted(f for f in os.listdir(os.path.join(ROOT, 'ton')) if f.endswith('.mp3')); gl(da, sorted(f'{k}-{i}.mp3' for k, n in soll.items() for i in range(1, n + 1)))
    for musik in ('leiser', 'gleich'):
        X = p.evaluate("""async (musik) => { const m = await import('/js/ui/ansage.js'), z = Math.random, X = []; m.setzeTon({ art: 'signal', musik }); const S = {}; for (const k of Object.keys(m.STIMME)) { await m.spiele(k); S[k] = k === 'einwurf' ? 0 : m.laenge; }
            m.setzeTon({ art: 'stimme' }); for (const [k, n] of Object.entries(m.STIMME)) for (let i = 1; i <= n; i++) { localStorage.removeItem('laufcockpit.ansagen'); Math.random = () => (i - .5) / n; const ok = await m.spiele(k); X.push([k + '-' + i, JSON.parse(localStorage.getItem('laufcockpit.ansagen'))[k][0] === i && ok, m.laenge, m.laenge - S[k]]); } Math.random = z; return X; }""", musik)
        gl(len(X), len(da)); gl([x for x in X if not x[1] or not x[2] < 4.99 or x[3] < 1.5], [])
    # Kein Spruch kommt direkt noch einmal
    gl(p.evaluate("""async () => { const m = await import('/js/ui/ansage.js'); localStorage.removeItem('laufcockpit.ansagen'); let alt = 0, doppelt = 0; for (let i = 0; i < 30; i++) { await m.spiele('schneller'); const x = JSON.parse(localStorage.getItem('laufcockpit.ansagen')).schneller.at(-1); if (x === alt) doppelt++; alt = x; } return doppelt; }"""), 0); fertig(a)
@test
def probelauf_hinterlaesst_nichts(br):
    a = mit(br); p = a.p; vorher = a.st(); a.zu(); p.click('#nav-daten'); a.ruhe(); p.click('#m-probe'); a.ruhe(); p.click('.lm-bstart .voll'); vor(a, 170); assert 'Geschafft' in p.inner_text('#band-t'); p.click('.lm-bstart .voll'); a.ruhe(); gl((a.st(), band(a), p.locator('#s-band[open]').count()), (vorher, None, 0)); fertig(a)
@test
def lesbar_und_nichts_abgeschnitten(br):
    LANG = """()=>[...document.querySelectorAll('#band-b :is(h2,p,span,strong,b,em,button,.lm-uhr)')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('.lm-bvor,.lm-berg2')&&(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1)}).map(e=>e.textContent.slice(0,30))"""
    for v in ('hell', 'dunkel'):
        for w, h in ((320, 568), (412, 915), (915, 412), (740, 360), (1440, 960)):
            a = mit(br, reduced_motion='reduce'); p = a.p; p.evaluate("v=>{localStorage.setItem('laufcockpit.darstellung',v)}", v); a.neu(); p.set_viewport_size({'width': w, 'height': h}); a.ruhe(); S = []
            def sieh(wo): S.extend([wo] + x for x in p.evaluate(KONTRAST.replace('document.body,NodeFilter', "document.querySelector('#band-b'),NodeFilter")) if wo != 'ende'); S.extend([wo, 'raus', x] for x in p.evaluate(LANG))
            p.click('.view.on >> text=Laufmodus starten'); a.ruhe(); sieh('vor'); p.click('.lm-bstart .voll'); p.clock.run_for(300); sieh('ein'); vor(a, 595); sieh('gleich'); vor(a, 30); sieh('hart'); p.click('.lm-bpause'); sieh('pause'); p.click('.lm-bpause'); p.click('#s-band [aria-label=Schließen]'); sieh('frage'); p.click('text=Weiterlaufen'); vor(a, 1200); sieh('ende')
            gl(S, [], f'{v} {w}×{h}'); fertig(a)
if __name__ == '__main__': laufe()
