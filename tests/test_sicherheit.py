"""Datensicherheit: Import, Plan-Editor, Dialoge, Speicher. Nur erfundene Daten.
Aufruf im Repo: python3 tests/test_sicherheit.py   (braucht python-playwright mit Chromium)
BREITE=1280 davor prüft dasselbe mit der Detailspalte statt mit Dialogen."""
import base64, datetime as dt, functools, http.server, json, os, sys, tempfile, threading, traceback
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Srv(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Srv, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'
MO = '2031-03-03'   # erfundene Woche
NOW = dt.datetime(2031, 3, 5, 12, 0)
BREITE = int(os.environ.get('BREITE', 1100)); SPALTE = BREITE >= 1200
KEY, META = 'laufcockpit.v1', 'laufcockpit.sync.meta'

def code(o): return 'LC1.' + base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
def leer(**k): return {'v': 1, 'laeufe': {}, 'ziele': {}, 'plan': {}, 'einst': {}, **k}
VOLL = {'tage': {k: 'Locker ' + k for k in ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so']}, 'details': {'di': 'Alt Di', 'do': 'Alt Do'}, 'kurz': {'di': 'Locker 30′'}}

class App:
    def __init__(s, br, daten=None, roh=None, meta=None, **ctx):
        s.ctx = br.new_context(viewport={'width': BREITE, 'height': 900}, locale='de-DE', **ctx); s.ctx.set_default_timeout(6000); s.err = []
        s.ctx.route('**/fonts.g*/**', lambda r: r.abort())
        s.p = s.seite(erst=(roh if roh is not None else json.dumps(daten) if daten else None, json.dumps(meta) if meta else None))
    def seite(s, erst=None, url=URL):
        p = s.ctx.new_page(); p.on('pageerror', lambda e: s.err.append(str(e)))
        p.clock.install(time=NOW)
        if erst and (erst[0] or erst[1]):
            p.goto(URL + 'manifest.webmanifest')
            p.evaluate('([k,a,m,b])=>{ if(a) localStorage.setItem(k,a); if(b) localStorage.setItem(m,b); }', [KEY, erst[0], META, erst[1]])
        p.goto(url); return p
    def st(s, p=None): return (p or s.p).evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
    def wo(s, mo=MO, p=None):   # wirksamer Plan einer Woche, wie ihn die App nach dem Speichern liest
        w = (p or s.p).evaluate('m=>__lc.wochenplan(m)', mo); return {k: v for k, v in w.items() if v}
    def gym(s, mo=MO): return s.p.evaluate('m=>Object.fromEntries([0,1,2,3,4,5,6].map(i=>new Date(Date.parse(m)+i*864e5).toISOString().slice(0,10)).map(d=>[d,__lc.einheitenAm(d).filter(u=>u.art==="gym").map(u=>[u.kurz||u.titel,__lc.istErledigt(u)])]).filter(x=>x[1].length))', mo)
    def ruhe(s, p=None): (p or s.p).clock.run_for(600); (p or s.p).wait_for_timeout(60); (p or s.p).clock.run_for(600)
    def imp(s, o, p=None):
        p = p or s.p; p.click('#nav-daten'); p.click('#m-import'); s.ruhe(p)
        p.fill('#i-code', o if isinstance(o, str) else code(o)); s.ruhe(p)
    def ok(s): s.p.click('#i-apply'); s.ruhe()
    def tag(s, D, p=None):   # Tag im Kalender öffnen
        p = p or s.p; p.click('[data-go=kalender]'); s.ruhe(p); p.click(f'.kt[data-tag="{D}"]', position={'x': 60, 'y': 8}); s.ruhe(p)
    def plan(s, p=None, mo=MO): p = p or s.p; p.click('[data-go=kalender]'); s.ruhe(p); p.click(f'[data-fk="ks-{mo}"]'); s.ruhe(p); p.click('#s-tag >> text=Plan bearbeiten'); s.ruhe(p)
    def verlauf(s, p=None): p = p or s.p; p.click('[data-go=analyse]'); s.ruhe(p); p.click('.seg >> text=Läufe'); p.click('.ltab tbody tr'); s.ruhe(p); p.click('#s-tag >> text=/^(Lauf )?[Bb]earbeiten$/'); s.ruhe(p)

T = []
def test(f): T.append(f); return f
def gl(a, b, was=''): assert a == b, f'{was}: {a!r} statt {b!r}'

@test
def teilimport_laesst_andere_tage(br):
    a = App(br, leer(plan={MO: VOLL})); a.imp({'plan': {MO: {'tage': {'di': 'Gym Push'}}}})
    t = a.p.inner_text('#i-list'); assert 'Locker di' in t and 'Gym Push' in t and 'bleibt wie es ist: Mo, Mi, Do' in t, t
    a.ok(); w = a.wo()
    gl(w['tage'], {**VOLL['tage'], 'di': 'Gym Push'}); gl(w['details'], {'do': 'Alt Do'}); assert 'kurz' not in w; return a
@test
def import_gleiche_einheit_behaelt_details(br):
    a = App(br, leer(plan={MO: VOLL})); a.imp({'plan': {MO: {'tage': {'di': 'Locker di'}, 'kurz': {'di': 'Locker 40′'}}}}); a.ok()
    w = a.wo(); gl(w['details']['di'], 'Alt Di'); gl(w['kurz']['di'], 'Locker 40′'); return a
@test
def import_fragt_bei_eigenem_tag(br):
    a = App(br, leer(plan={MO: VOLL})); a.plan(); a.p.fill('#p-do', 'Mein Do'); a.p.click('#f-plan [type=submit]'); a.ruhe()
    gl(a.wo()['eigen'], {'do': 1})
    neu = {'plan': {MO: {'tage': {'di': 'Neu Di', 'do': 'Neu Do'}}}}
    a.imp(neu); assert a.p.is_disabled('#i-apply'); gl(a.p.inner_text('#i-apply'), 'Erst wählen: Do')
    a.p.locator('.vt', has_text='Mein Do').get_by_text('Bisherige behalten').click(); a.ok()
    w = a.wo(); gl((w['tage']['di'], w['tage']['do'], w['details']['do'], w['eigen']), ('Neu Di', 'Mein Do', 'Alt Do', {'do': 1}))
    a.imp(neu); a.p.locator('.vt', has_text='Mein Do').get_by_text('Aus dem Code').click(); a.ok()
    w = a.wo(); gl(w['tage']['do'], 'Neu Do'); assert 'eigen' not in w; return a
@test
def selbst_geleerter_tag_wird_erfragt(br):
    a = App(br, leer(plan={MO: {'tage': {'di': 'Locker'}}})); a.plan(); a.p.fill('#p-di', ''); a.p.click('#f-plan [type=submit]'); a.ruhe()
    a.imp({'plan': {MO: {'tage': {'di': 'Locker', 'mi': 'Gym'}}}}); gl(a.p.inner_text('#i-apply'), 'Erst wählen: Di'); return a
@test
def neue_woche_wie_bisher(br):
    a = App(br, leer()); a.imp({'plan': {MO: VOLL}}); assert not a.p.locator('.wahl').count(); a.ok(); gl(a.wo(), VOLL); return a
@test
def vorschau_veraltet_wird_neu_gezeigt(br):
    a = App(br, leer(plan={MO: VOLL})); a.imp({'plan': {MO: {'tage': {'di': 'Neu'}}}})
    b = a.seite(); a.plan(b); b.fill('#p-di', 'Fenster 2'); b.click('#f-plan [type=submit]'); a.ruhe(b); a.ruhe()
    a.ok(); gl(a.wo()['tage']['di'], 'Fenster 2'); gl(a.p.inner_text('#i-apply'), 'Erst wählen: Di'); return a
@test
def editor_zwei_fenster(br):
    a = App(br, leer(plan={MO: VOLL})); a.plan(); b = a.seite(); a.plan(b)
    b.fill('#p-do', 'B Do'); b.fill('#p-di', 'B Di'); b.click('#f-plan [type=submit]'); a.ruhe(b); a.ruhe()
    a.p.fill('#p-mo', 'A Mo'); a.p.fill('#p-di', 'A Di'); a.p.click('#f-plan [type=submit]')
    gl(a.wo()['tage']['di'], 'B Di'); assert 'Dienstag' in a.p.inner_text('#p-err')
    a.p.click('text=Meine Fassung'); a.p.click('#f-plan [type=submit]'); a.ruhe()
    t = a.wo()['tage']; gl((t['mo'], t['di'], t['do'], t['fr']), ('A Mo', 'A Di', 'B Do', 'Locker fr')); return a
@test
def lauf_zwei_fenster(br):
    a = App(br, leer(laeufe={'x': {'datum': '2031-03-04', 'typ': 'Locker', 'km': 8.004, 'dauer_s': 3000, 'zukunft': [1]}}))
    b = a.seite(); a.verlauf(); a.verlauf(b)
    b.fill('#r-notiz', 'aus B'); b.click('#f-run [type=submit]'); a.ruhe(b); a.ruhe()
    a.p.fill('#r-hf', '140'); a.p.click('#f-run [type=submit]'); a.ruhe()
    r = a.st()['laeufe']['x']; r.pop('geaendert'); gl(r, {'datum': '2031-03-04', 'typ': 'Locker', 'km': 8.004, 'dauer_s': 3000, 'zukunft': [1], 'notiz': 'aus B', 'hf': 140}); return a
@test
def rueckfrage_vor_verwerfen(br):
    a = App(br, leer(plan={MO: VOLL})); p = a.p; a.plan(); p.fill('#p-mo', 'Entwurf')
    for wie in ('bereich' if SPALTE else 'klick', 'x', 'esc', 'esc', 'zurueck'):
        if wie == 'klick': p.mouse.click(5, 450)
        elif wie == 'bereich': p.click('[data-go=ziel]')
        elif wie == 'x': p.click('#s-plan [data-close]')
        elif wie == 'esc': p.keyboard.press('Escape')
        else: p.evaluate('history.back()'); p.wait_for_timeout(100)
        a.ruhe(); assert p.locator('#s-plan .ask').count() == 1, wie; gl(p.input_value('#p-mo'), 'Entwurf', wie)
        if wie != 'esc': p.click('text=Weiter bearbeiten')
    p.click('#s-plan [aria-label="Nächste Woche"]'); p.click('text=Hier bleiben'); gl(p.input_value('#p-mo'), 'Entwurf')
    p.click('#s-plan [aria-label="Nächste Woche"]'); p.click('text=Speichern und wechseln'); gl(p.input_value('#p-mo'), ''); gl(a.wo()['tage']['mo'], 'Entwurf')
    p.keyboard.press('Escape'); a.ruhe(); assert not p.locator('#s-plan[open]').count()
    p.click('.view.on .laufneu'); p.fill('#r-km', '5'); p.click('#s-run [data-close]'); p.click('text=Verwerfen'); a.ruhe(); assert not p.locator('dialog[open]').count(); return a
@test
def laeufe_ohne_id(br):
    a = App(br, leer(laeufe={'2031-03-04': {'datum': '2031-03-04', 'typ': 'Locker', 'km': 5, 'dauer_s': 1800, 'notiz': 'meine'}}))
    L = [{'datum': '2031-03-04', 'typ': 'Locker', 'km': 5, 'dauer_s': 1800, 'hf': 140}, {'datum': '2031-03-04', 'typ': 'Locker', 'km': 3, 'dauer_s': 1100}, {'datum': '2031-03-04', 'typ': 'Locker', 'km': 4, 'dauer_s': 1500}]
    a.imp({'laeufe': L}); a.ok(); s = a.st()['laeufe']
    gl({k: v['km'] for k, v in s.items()}, {'2031-03-04': 5, '2031-03-04-2': 3, '2031-03-04-3': 4}); gl((s['2031-03-04']['notiz'], s['2031-03-04']['hf']), ('meine', 140))
    a.imp({'laeufe': L}); gl(a.p.inner_text('#i-apply'), 'Nichts zu übernehmen'); return a
@test
def ziel_ohne_rennplan(br):
    z = {'name': 'Testlauf', 'datum': '2031-05-04', 'distanz_km': 10, 'zielzeit_s': 3000, 'rennplan': [{'name': 'A', 'von': 0, 'bis': 10, 'pace_s': 300, 'art': 'flach', 'hinweis': ''}], 'hoehe': [[0, 100], [10, 120]], 'renn_notiz': 'n', 'extra': 1}
    a = App(br, leer(ziele={'t': z})); a.imp({'ziele': [{'id': 't', 'name': 'Testlauf', 'datum': '2031-05-04', 'distanz_km': 10, 'zielzeit_s': 2900}]}); a.ok(); gl(a.st()['ziele']['t'], {**z, 'zielzeit_s': 2900}); return a
@test
def speicher_unlesbar(br):
    roh = '{"v":1,"laeufe":{"a":{"dat'; m = {'h': {'l:a': 'x'}, 'ts': {'l:a': 5}, 'dead': {}}
    a = App(br, roh=roh, meta=m); p = a.p
    assert 'lassen sich nicht lesen' in p.inner_text('.view.on'); assert not p.locator('.laufneu:visible').count()
    p.evaluate('__lc.save()'); gl(p.evaluate('k=>localStorage.getItem(k)', KEY), roh); gl(p.evaluate('k=>JSON.parse(localStorage.getItem(k)).dead', META), {})
    with p.expect_download() as d: p.click('text=Datei sichern')
    gl(open(d.value.path()).read(), roh)
    p.click('text=Neu beginnen'); p.click('text=Wirklich neu beginnen?'); gl(a.st(), leer()); gl(p.evaluate('__lc.meta.dead'), {}); gl(p.evaluate("localStorage.getItem('laufcockpit.v1.defekt')"), roh); return a
@test
def speicher_fehlt_verteilt_keine_loeschungen(br):
    a = App(br, meta={'h': {'l:a': 'x'}, 'ts': {'l:a': 5}, 'dead': {}}); a.p.evaluate('__lc.save()'); gl(a.p.evaluate('__lc.meta.dead'), {}); return a
@test
def unbekannte_felder_bleiben(br):
    d = leer(plan={MO: {**VOLL, 'neu': 7}}, einst={'u-1': {'v': 2}, 'gym-' + MO: {'di': ['push']}}, laeufe={'x': {'datum': '2031-03-04', 'typ': 'Locker', 'km': 8, 'dauer_s': 3000, 'ort': 'draußen', 'orte': ['a']}}, spaeter={'a': 1})
    a = App(br, d); a.plan(); a.p.fill('#p-mo', 'X'); a.p.click('#f-plan [type=submit]'); a.ruhe(); s = a.st(); gl((s['plan'][MO]['neu'], s['spaeter'], s['einst']['u-1']), (7, {'a': 1}, {'v': 2}))
    a.p.click('#nav-daten')
    with a.p.expect_download() as dl: a.p.click('#m-backup')
    f = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False); f.write(open(dl.value.path()).read()); f.close()
    b = App(br, leer()); b.p.click('#nav-daten'); b.p.set_input_files('#m-file', f.name); b.p.wait_for_timeout(150); b.ruhe(); b.ok(); os.unlink(f.name)
    t = b.st(); [gl(t[k], s[k], k) for k in ('laeufe', 'plan', 'einst')]; gl(b.wo(), a.wo()); gl(b.wo()['tage']['mo'], 'X'); a.err += b.err; return a
@test
def backup_im_alten_format(br):
    a = App(br, leer(einst={'gym-' + MO: {'di': ['pull']}})); f = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False)
    json.dump({'app': 'laufcockpit', 'version': 1, 'laeufe': {'a': {'datum': '2031-02-04', 'typ': 'Long', 'km': 12, 'dauer_s': 4800, 'ort': 'Band'}}, 'ziele': {}, 'plan': {MO: VOLL}, 'einst': {'gym-' + MO: {'di': ['push']}}}, f); f.close()
    a.p.click('#nav-daten'); a.p.set_input_files('#m-file', f.name); a.p.wait_for_timeout(150); a.ruhe(); a.ok(); os.unlink(f.name); s = a.st()
    gl(s['plan'][MO], VOLL); gl(sorted(s['einst']['gym-' + MO]['di']), ['pull', 'push']); gl(s['laeufe']['a']['km'], 12); return a
@test
def einfuegen_knopf(br):
    a = App(br, leer(), permissions=['clipboard-read', 'clipboard-write']); a.p.evaluate('c=>navigator.clipboard.writeText(c)', code({'plan': {MO: VOLL}}))
    a.p.click('#nav-daten'); a.p.click('#m-import'); a.ruhe(); a.p.click('#i-paste-btn'); a.p.wait_for_timeout(100); a.ok(); gl(a.wo(), VOLL)
    gl(a.p.evaluate('()=>{const i=[...document.querySelectorAll("[id]")].map(e=>e.id);return i.filter((x,n)=>i.indexOf(x)!==n)}'), [], 'doppelte IDs'); return a
@test
def zeiten(br):
    a = App(br, leer()); D = a.p.evaluate("""()=>[['1:35',21.0975],['1:35:00',21.0975],['25:00',5],['45',10],['0:45',10],['1.35',21.0975],['1:05',10],['95',21.0975],['45:08',7],['7041',10],['7041',null],['1:10',null],['45:00',null],['1:75',10],['abc',5],['',5],['1:35',5],['10:00:00',10]].map(([t,k])=>{const v=__lc.parseDur(t,k);return Number.isNaN(v)?'x':v})""")
    gl(D, [5700, 5700, 1500, 2700, 2700, 5700, 3900, 5700, 2708, 'x', 'x', 'x', 2700, 'x', 'x', None, 5700, 'x'])
    a.p.click('[data-go=ziel]'); a.p.locator('.view.on button', has_text='Wettkampf').first.click(); a.ruhe(); a.p.fill('#g-name', 'T'); a.p.fill('#g-datum', '2031-05-04'); a.p.fill('#g-zeit', '1:35')
    assert '1:35:00' in a.p.inner_text('#g-hint'); a.p.click('#f-goal [type=submit]'); a.ruhe(); gl(list(a.st()['ziele'].values())[0]['zielzeit_s'], 5700); return a
@test
def lauf_formular_prueft(br):
    a = App(br, leer()); p = a.p; p.click('.view.on .laufneu'); a.ruhe(); p.fill('#r-km', '10'); p.fill('#r-dauer', '7041'); p.click('#f-run [type=submit]'); assert p.inner_text('#r-err')
    p.fill('#r-dauer', '55:00'); p.fill('#r-datum', '2031-03-20'); p.click('#f-run [type=submit]'); assert 'Zukunft' in p.inner_text('#r-err')
    p.fill('#r-datum', '2031-03-05'); p.click('#f-run [type=submit]'); a.ruhe(); r = list(a.st()['laeufe'].values())[0]; assert list(a.st()['laeufe'])[0].startswith('2031-03-05-h'); gl((r['km'], r['dauer_s'], r['ort'], r['typ']), (10, 3300, 'draußen', 'Locker')); return a
@test
def mitternacht(br):
    a = App(br, leer(plan={MO: {'tage': {'mi': 'Gym Push', 'do': 'Gym Pull'}, 'kurz': {'mi': 'Push', 'do': 'Pull'}}})); p = a.p
    assert 'Mittwoch' in p.inner_text('.view.on .topbar'); p.clock.run_for(12 * 3600 * 1000 + 30000); assert 'Donnerstag' in p.inner_text('.view.on .topbar')
    p.click('.view.on >> text=Abhaken'); a.ruhe(); gl(a.gym()['2031-03-06'], [['Pull', True]]); gl(a.gym()['2031-03-05'], [['Push', False]])
    p.clock.run_for(4 * 24 * 3600 * 1000); assert 'Montag' in p.inner_text('.view.on .topbar'); p.click('[data-go=kalender]'); gl(p.get_attribute('.kw.jetzt', 'data-woche'), '2031-03-10'); return a
@test
def import_prueft_werte(br):
    a = App(br, leer()); a.imp({'laeufe': [{'id': 'a', 'datum': '2031-13-45', 'typ': 'Locker', 'km': 5}, {'id': 'b', 'datum': '2031-02-30', 'typ': 'Locker', 'km': 5}, {'id': 'c', 'datum': '2031-03-04', 'typ': 'Locker', 'km': 5, 'dauer_s': 1800, 'hf': 900}, {'id': 'd', 'datum': '2031-03-04', 'typ': 'Locker', 'km': 50, 'dauer_s': 60}, None], 'ziele': 'quatsch', 'plan': {'2031-99-01': {'tage': {'mo': 'x'}}}})
    t = a.p.inner_text('#i-list'); assert 'Wird nicht übernommen' in t and 'Ø Puls' in t, t
    a.ok(); s = a.st(); gl((list(s['laeufe']), 'hf' in s['laeufe']['c'], s['plan']), (['c'], False, {}))
    for v in ('kalender', 'analyse', 'koerper', 'ziel', 'heute'): a.p.click(f'[data-go={v}]'); assert 'Fehler aufgetreten' not in a.p.inner_text('.view.on')
    for c in ('null', '[]', '5', '{"laeufe":5}'): a.p.click('#nav-daten'); a.p.click('#m-import'); a.ruhe(); a.p.fill('#i-code', 'LC1.' + base64.urlsafe_b64encode(c.encode()).decode()); a.ruhe(); assert a.p.inner_text('#i-err') and a.p.is_disabled('#i-apply'), c; a.p.keyboard.press('Escape'); a.ruhe()
    return a
@test
def altes_ungueltiges_datum_und_link(br):
    a = App(br, leer(laeufe={'k': {'datum': '2031-13-45', 'typ': 'Locker', 'km': 5}, 'g': {'datum': '2031-03-04', 'typ': 'Locker', 'km': 5, 'dauer_s': 1800}}))
    for v in ('kalender', 'analyse', 'koerper', 'ziel', 'heute'): a.p.click(f'[data-go={v}]'); assert 'Fehler aufgetreten' not in a.p.inner_text('.view.on'), v
    a.p.evaluate('__lc.save()'); assert 'k' in a.st()['laeufe']
    q = a.seite(url=URL + '#import=%'); a.ruhe(q); assert q.inner_text('.view.on') and 'Kein Import-Code' in q.inner_text('#i-err'); return a

@test
def doppelklick_auf_rueckfrage(br):
    a = App(br, leer(plan={MO: VOLL})); p = a.p
    for knopf in ('Verwerfen', 'Weiter bearbeiten'):
        a.plan(); p.fill('#p-mo', 'Entwurf'); p.click('#s-plan [data-close]')
        b = p.locator('#s-plan .ask').get_by_text(knopf).bounding_box(); p.mouse.dblclick(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); p.wait_for_timeout(100); a.ruhe()
        gl(a.wo(), VOLL, knopf)
    gl(p.input_value('#p-mo'), 'Entwurf'); return a
@test
def aehnliche_laeufe_werden_nicht_vermischt(br):
    m = {'datum': '2031-03-04', 'typ': 'Locker', 'km': 5, 'dauer_s': 1800, 'hf': 140, 'notiz': 'meine', 'ort': 'Band'}
    a = App(br, leer(laeufe={'2031-03-04': m, '77': {**m, 'datum': '2031-03-03'}}))
    a.imp({'laeufe': [{'datum': '2031-03-04', 'typ': 'Locker', 'km': 5, 'dauer_s': 2160}, {'id': '2031-03-04', 'datum': '2031-03-04', 'typ': 'Long', 'km': 14, 'dauer_s': 5500}, {'id': 77, 'datum': '2031-03-03', 'typ': 'Locker', 'ferse': 1}]}); a.ok()
    s = a.st()['laeufe']; gl(s['2031-03-04'], m); gl(s['77'], {**m, 'datum': '2031-03-03', 'ferse': 1}); gl(sorted((v['km'], v.get('hf')) for k, v in s.items() if k not in ('77', '2031-03-04')), [(5, None), (14, None)]); return a
@test
def leerer_tag_im_code_wird_gemeldet(br):
    a = App(br, leer(plan={MO: VOLL})); a.imp({'plan': {MO: {'tage': {'di': '', 'do': 'Long 90', 'fr': 'Frei'}}}, 'abhak': {'gym-' + MO: {'mo': ['push']}}}); assert 'bleibt deshalb stehen: Di' in a.p.inner_text('#i-list')
    a.ok(); s = a.st(); w = a.wo()['tage']; gl((w['di'], w['fr'], s['einst']['gym-' + MO]), ('Locker di', 'Frei', {'mo': ['push']})); return a
@test
def alte_fehlzeit_heilt(br):
    a = App(br, leer(laeufe={'x': {'datum': '2031-03-04', 'typ': 'Long', 'km': 15, 'dauer_s': 95}})); p = a.p; a.verlauf()
    p.click('#f-run [type=submit]'); a.ruhe(); gl(a.st()['laeufe']['x']['dauer_s'], 5700); return a
@test
def konfliktwahl_gilt_nur_fuer_gezeigten_stand(br):
    a = App(br, leer(plan={MO: VOLL})); a.plan(); b = a.seite(); s = lambda p: p.click('#f-plan [type=submit]')
    a.plan(b); b.fill('#p-di', 'B1'); s(b); a.ruhe(b); a.ruhe(); a.p.fill('#p-di', 'A1'); s(a.p); a.p.click('text=Meine Fassung')
    a.plan(b); b.fill('#p-di', 'B2'); s(b); a.ruhe(b); a.ruhe(); s(a.p); gl(a.wo()['tage']['di'], 'B2'); assert a.p.inner_text('#p-err')
    a.p.click('text=Die andere'); a.p.fill('#p-di', 'A2'); s(a.p); assert a.p.inner_text('#p-err'); a.p.click('text=Meine Fassung'); s(a.p); a.ruhe(); gl(a.wo()['tage']['di'], 'A2'); return a
@test
def ziel_zwei_fenster(br):
    a = App(br, leer(ziele={'t': {'name': 'T', 'datum': '2031-05-04', 'distanz_km': 10, 'zielzeit_s': 3000}})); b = a.seite()
    for p in (a.p, b): p.click('[data-go=ziel]'); p.locator('.view.on button', has_text='earbeiten').first.click(); a.ruhe(p)
    b.fill('#g-zeit', '48:00'); b.click('#f-goal [type=submit]'); a.ruhe(b); a.ruhe(); a.p.fill('#g-name', 'Neu'); a.p.click('#f-goal [type=submit]'); a.ruhe(); z = a.st()['ziele']['t']; gl((z['name'], z['zielzeit_s']), ('Neu', 2880)); return a

with sync_playwright() as pw:
    br = pw.chromium.launch(); schlecht = 0; nur = sys.argv[1:]
    for f in T:
        if nur and f.__name__ not in nur: continue
        try:
            a = f(br); assert not a.err, a.err
        except Exception as e:
            schlecht += 1; tb = traceback.extract_tb(e.__traceback__); z = [x for x in tb if x.filename == __file__ or x.filename.endswith('test_sicherheit.py')][-2:]; print('FEHLER', f.__name__, [x.lineno for x in z], str(e)[:420])
        for c in br.contexts: c.close()
    print(f'{len(T) if not nur else len(nur)} Tests, {schlecht} Fehler'); br.close()
sys.exit(1 if schlecht else 0)
