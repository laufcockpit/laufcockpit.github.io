"""Datenmodell ab Version 16: Einheiten statt Wochentext, Abgleich zwischen alter und neuer Version, Backup, Import. Nur erfundene Daten.
Aufruf im Repo: python3 tests/test_modell.py   (braucht python-playwright mit Chromium und Commit 16d12ee = Version 15 in der Git-Historie)"""
import base64, datetime as dt, functools, http.server, json, os, random, subprocess, sys, tempfile, threading, traceback
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Srv(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve(d):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Srv, directory=d)); threading.Thread(target=s.serve_forever, daemon=True).start(); return f'http://127.0.0.1:{s.server_port}/'
def stand(commit, name):
    d = tempfile.mkdtemp(); tar = subprocess.run(['git', 'archive', commit], cwd=ROOT, capture_output=True)
    if tar.returncode: sys.exit(f'{name} (Commit {commit}) fehlt in der Git-Historie, bitte mit mehr Tiefe klonen.')
    subprocess.run(['tar', '-x', '-C', d], input=tar.stdout, check=True); return serve(d)
NEU, ALT, V16 = serve(ROOT), stand('16d12ee', 'Version 15'), stand('712d388', 'Version 16')
MO, NOW = '2031-03-03', dt.datetime(2031, 3, 5, 12, 0)
BREITE = int(os.environ.get('BREITE', 1100))
KEY, CFG = 'laufcockpit.v1', 'laufcockpit.sync.cfg'
T7 = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so']
tag = lambda i: str(dt.date(2031, 3, 3) + dt.timedelta(days=i))
def code(o): return 'LC1.' + base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
def leer(**k): return {'v': 1, 'laeufe': {}, 'ziele': {}, 'plan': {}, 'einst': {}, **k}
WO = {'tage': {'mo': 'Ruhetag', 'di': 'Schwelle 3×8 min', 'mi': 'Gym Beine', 'do': 'Locker 30 min + Gym Push', 'fr': 'Locker 40 min', 'sa': 'Gym Pull', 'so': 'Long Run 90 min'},
      'kurz': {'mo': 'Frei', 'di': 'Schwelle 55′', 'mi': 'Beine', 'do': 'Locker 30′ + Push', 'fr': 'Locker 40′', 'sa': 'Pull', 'so': 'Long Run 85–90′'},
      'details': {'di': '15 min ein\n3×8 min', 'do': 'erst laufen', 'so': 'ruhig'}}

class Cloud:   # nachgebautes GitHub: eine Datei mit sha
    def __init__(s): s.text = None; s.sha = 0; s.puts = 0
    def route(s, r):
        q = r.request; H = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'}
        if q.method == 'OPTIONS': return r.fulfill(status=204, headers=H)
        if '/contents/' not in q.url: return r.fulfill(status=200, headers=H, json={})
        if q.method == 'GET': return r.fulfill(status=404, headers=H, json={}) if s.text is None else r.fulfill(status=200, headers=H, json={'sha': str(s.sha), 'content': s.text})
        b = json.loads(q.post_data)
        if s.text is not None and b.get('sha') != str(s.sha): return r.fulfill(status=409, headers=H, json={})
        s.text = b['content']; s.sha += 1; s.puts += 1; r.fulfill(status=200, headers=H, json={})
class App:
    def __init__(s, br, daten=None, url=NEU, cloud=None, now=NOW, meta=None, **k):
        s.ctx = br.new_context(viewport={'width': BREITE, 'height': 900}, locale='de-DE', **k); s.ctx.set_default_timeout(6000); s.err = []; s.url = url; s.alt = url != NEU
        s.ctx.route('**/fonts.g*/**', lambda r: r.abort())
        if cloud: s.ctx.route('https://api.github.com/**', cloud.route)
        s.p = p = s.ctx.new_page(); p.on('pageerror', lambda e: s.err.append(str(e))); p.clock.install(time=now); p.goto(url + 'manifest.webmanifest')
        p.evaluate('([k,a,c,b,m])=>{ if(a) localStorage.setItem(k,a); if(m) localStorage.setItem("laufcockpit.sync.meta",m); if(b) localStorage.setItem(c,b); }', [KEY, json.dumps(daten) if daten else None, CFG, json.dumps({'repo': 'a/b', 'token': 't' * 30, 'pass': 'geheim123', 'path': 'data.enc.json'}) if cloud else None, json.dumps(meta) if meta else None])
        p.goto(url)
    def neu(s): s.p.goto(s.url + 'manifest.webmanifest'); s.p.goto(s.url)   # App schließen und wieder öffnen
    def st(s): return s.p.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
    def ruhe(s): s.p.clock.run_for(600); s.p.wait_for_timeout(50); s.p.clock.run_for(600)
    def wo(s, mo=MO): return {k: v for k, v in s.p.evaluate('m=>__lc.wochenplan(m)', mo).items() if v}
    def tg(s, k): w = s.wo(); return w['tage'].get(k, '')
    def ein(s, D): return s.p.evaluate('d=>__lc.einheitenAm(d)', D)
    def sync(s): s.p.clock.run_for(1000); s.fertig(); s.p.evaluate('__lc.syncNow()'); s.fertig(); s.ruhe(); s.fertig(); assert not s.p.evaluate('__lc.S.err'), s.p.evaluate('__lc.S.err')
    def fertig(s):   # die Uhr der Seite steht, die Verschlüsselung braucht echte Zeit
        for _ in range(200):
            if not s.p.evaluate('__lc.S.busy'): return
            s.p.wait_for_timeout(20)
    def imp(s, o, ok=True):
        p = s.p; s.daten(); p.click('#m-import'); s.ruhe(); p.fill('#i-code', code(o)); s.ruhe()
        if ok: p.click('#i-apply'); s.ruhe()
    def edit(s, **f):   # di='Text' ändert den Titel, kz_di den Bahn-Text, d_di die Details
        if s.alt: s.p.click('text=Plan bearbeiten')
        else: s.zu(); s.p.click('[data-go=kalender]'); s.ruhe(); s.p.click(f'[data-fk="ks-{MO}"]'); s.ruhe(); s.p.click('#s-tag >> text=Plan bearbeiten')
        s.ruhe()
        for k, v in f.items(): s.p.fill('#' + ('pk-' + k[3:] if k.startswith('kz_') else 'pd-' + k[2:] if k.startswith('d_') else 'p-' + k), v)
        s.p.click('#f-plan [type=submit]'); s.ruhe(); assert not s.p.inner_text('#p-err')
    def daten(s): s.p.click('.view.on .iconbtn') if s.alt else (s.zu(), s.p.click('#nav-daten'))
    def zu(s):   # offene Detailspalte schließen
        if s.p.locator('#s-tag[open]').count(): s.p.click('#s-tag [data-close]'); s.ruhe()
    def haken(s, i, n=0):   # Gym-Haken setzen oder lösen, über die Oberfläche der jeweiligen Version (künftige Tage direkt, dort bietet die App keinen Haken an)
        if s.alt: s.auf(i); s.p.locator('.view.on ul.plan > li').nth(i).locator('.gchk').nth(n).click(); s.ruhe(); return
        id = s.p.evaluate('([d,n])=>__lc.einheitenAm(d).filter(u=>u.art==="gym")[n].id', [tag(i), n])
        if tag(i) > s.p.evaluate('new Date().toISOString().slice(0,10)'): s.p.evaluate('([d,id])=>{const u=__lc.einheitenAm(d).find(x=>x.id===id);__lc.setzeErledigt(u,!__lc.istErledigt(u));__lc.save();__lc.render()}', [tag(i), id]); return
        s.zu(); s.p.click('[data-go=kalender]'); s.ruhe(); s.p.click(f'.kt[data-tag="{tag(i)}"] .ez[data-id="{id}"]'); s.ruhe(); s.p.click('#s-tag >> text=/^(Abhaken|Haken entfernen)$/'); s.ruhe(); s.zu()
    def auf(s, i):
        if not s.alt: s.zu(); s.p.click('[data-go=kalender]'); s.ruhe(); s.p.click(f'.kt[data-tag="{tag(i)}"]', position={'x': 60, 'y': 8}); s.ruhe(); return
        b = s.p.locator('.view.on ul.plan > li').nth(i).locator('button.prow')
        if b.get_attribute('aria-expanded') == 'false': b.click()
    def status(s, i): return s.p.evaluate('d=>__lc.einheitenAm(d).filter(u=>u.art==="gym").map(u=>__lc.istErledigt(u))', tag(i))
    def backup(s):
        s.daten()
        with s.p.expect_download() as d: s.p.click('#m-backup')
        s.ruhe(); s.p.keyboard.press('Escape'); s.ruhe(); return open(d.value.path()).read()
    def laden(s, text, ok=True):
        f = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False); f.write(text); f.close()
        s.daten(); s.p.set_input_files('#m-file', f.name); s.p.wait_for_timeout(120); s.ruhe(); os.unlink(f.name)
        if ok: s.p.click('#i-apply'); s.ruhe()

T = []
def test(f): T.append(f); return f
def gl(a, b, was=''): assert a == b, f'{was}: {a!r} statt {b!r}'
def fertig(*A): 
    for a in A: assert not a.err, a.err

@test
def lesen_aendert_nichts(br):   # Öffnen und Blättern legt nichts an, der Plan sieht aus wie vorher
    d = leer(plan={MO: WO}, einst={'gym-' + MO: {'mi': ['beine']}}); a = App(br, d); p = a.p
    for v in ('kalender', 'analyse', 'koerper', 'ziel', 'heute'): p.click(f'[data-go={v}]')
    p.evaluate('__lc.save()'); gl(a.st(), d); gl(a.wo(), WO)
    gl([(u['art'], u.get('typ')) for i in range(7) for u in a.ein(tag(i))], [('ruhe', None), ('lauf', 'Qualität'), ('gym', None), ('lauf', 'Locker'), ('gym', None), ('lauf', 'Locker'), ('gym', None), ('lauf', 'Long')])
    gl([u.get('soll') for u in a.ein(tag(3))], [{'min': 30}, None]); gl([u.get('titel') for u in a.ein(tag(3))], ['Locker 30 min', 'Gym Push']); fertig(a)
@test
def texte_verlustfrei(br):   # zufällige Tagestexte: Titel, Bahn-Text und Details bleiben, wie sie sind
    a = App(br, leer()); rnd = random.Random(7); W = ['Locker', 'Gym', 'Push', 'Frei', 'Long Run', '40 min', '3×8 min', 'Krank', 'ausgefallen', 'Rumpf', '30′', '+', ' + ', '/', ',', '–', 'Rad', 'Auslaufen', 'ü', '(optional)', '85–90′', '"x"']
    F = [{'t': ' '.join(rnd.choices(W, k=rnd.randint(0, 6))), 'z': ' + '.join(rnd.choices(['Locker 30′', 'Push', 'Frei', 'Long Run 85–90′', 'Rad', 'Beine', 'x'], k=rnd.randint(0, 3))), 'd': rnd.choice(['', 'a\n\nb', 'Details'])} for _ in range(3000)]
    N = a.p.evaluate('F=>F.map(f=>__lc.normText(f))', F); eng = lambda x: ' '.join(x.split())
    for f, n in zip(F, N): gl((eng(n['t']), n['z'], n['d']), (eng(f['t']), f['z'], f['d']), str(f))
    fertig(a)
@test
def arten_aus_text(br):   # Fehler 13: Freitext richtig einordnen
    a = App(br, leer()); S = {'Gym + Locker': 'gym,lauf', 'Kein Lauf': 'ruhe', 'Kein Lauf, Rumpf daheim': 'ruhe', 'Rad 60 min': 'sonst', 'Yoga': 'sonst', 'Krank': 'notiz', 'Dienstreise': 'notiz', 'Radlager': 'lauf', 'Locker 40 min + Strides': 'lauf', 'Oberkörper kompakt': 'gym', 'Freitagslauf': 'lauf', 'Schwelle 3×8 min + 10 min aus': 'lauf', 'Long Run ausgefallen': 'lauf!', '': '', 'Ruhetag': 'ruhe', '—': 'ruhe'}
    for t, soll in S.items(): gl(a.p.evaluate("t=>__lc.ausText({t}).map(u=>u.art+(u.status==='entfallen'?'!':'')).join()", t), soll, t)
    gl(a.p.evaluate("__lc.ausText({t:'Krank',z:'Locker 30′ + Push'}).map(u=>u.art+(u.status||''))"), ['laufentfallen', 'gym'])
    gl(a.p.evaluate("__lc.ausText({t:'Locker',z:'Locker 30′ + Strides'}).map(u=>u.art)"), ['lauf', 'sonst']); fertig(a)
@test
def erste_aenderung_legt_nur_diesen_tag_an(br):
    a = App(br, leer(plan={MO: WO})); a.edit(do='Locker 35 min + Gym Push'); s = a.st(); gl(s['plan'][MO], WO); gl(sorted(s['einst']), ['u-2031-03-06-0', 'u-2031-03-06-1'])
    gl(a.tg('do'), 'Locker 35 min + Gym Push'); ts = a.p.evaluate('__lc.meta.ts'); assert ts['e:u-2031-03-06-0'] > 1 and ts['e:u-2031-03-06-1'] == 1, ts
    a.neu(); gl({**a.wo(), 'eigen': 0}, {**WO, 'tage': {**WO['tage'], 'do': 'Locker 35 min + Gym Push'}, 'eigen': 0}); fertig(a)
@test
def eigen_marke_aus_v15(br):
    a = App(br, leer(plan={MO: {**WO, 'eigen': {'di': 1, 'fr': 1}}})); a.haken(2); a.edit(d_fr='neu'); gl(a.wo()['eigen'], {'di': 1, 'fr': 1})
    a.imp({'plan': {MO: {'tage': {'di': 'A', 'mi': 'B', 'fr': 'C'}}}}, ok=False); gl(a.p.inner_text('#i-apply'), 'Erst wählen: Di, Fr'); fertig(a)
@test
def geraete_aendern_verschiedene_tage(br):   # Fehler 2
    c = Cloud(); d = leer(plan={MO: WO}); a, b = App(br, d, cloud=c), App(br, d, cloud=c); a.sync(); b.sync()
    a.edit(di='Schwelle A'); a.haken(2); b.edit(do='Locker B', kz_do='Locker 25′'); b.haken(5)
    a.sync(); b.sync(); a.sync()
    for x in (a, b): gl((x.tg('di'), x.tg('do')), ('Schwelle A', 'Locker B')); gl((x.status(2), x.status(5)), ([True], [True]))
    gl(a.wo(), b.wo()); gl(a.st()['einst'], b.st()['einst']); n = c.puts; a.sync(); b.sync(); gl(c.puts, n, 'Abgleich kommt zur Ruhe'); fertig(a, b)
@test
def geraete_am_selben_tag(br):   # verschiedene Einheiten desselben Tages; ergänzte Einheiten bleiben beide
    c = Cloud(); d = leer(plan={MO: WO}); a, b = App(br, d, cloud=c), App(br, d, cloud=c); a.sync(); b.sync()
    a.haken(3); b.edit(do='Locker 45 min + Gym Push', kz_do='Locker 45′ + Push'); a.edit(sa='Gym Pull + Rumpf', kz_sa='Pull + Rumpf'); b.edit(sa='Gym Pull + Yoga', kz_sa='Pull + Yoga')
    a.sync(); b.sync(); a.sync(); gl(a.wo(), b.wo()); gl(a.tg('do'), 'Locker 45 min + Gym Push'); gl(a.status(3), [True]); gl(sorted(u['kurz'] for u in a.ein(tag(5))), ['Pull', 'Rumpf', 'Yoga']); fertig(a, b)
@test
def alte_version_im_abgleich(br):   # altes Gerät reicht Einheiten unverändert durch, neue sieht Änderungen des alten
    c = Cloud(); d = leer(plan={MO: WO}); a, b = App(br, d, cloud=c), App(br, d, url=ALT, cloud=c); a.sync(); b.sync()
    a.edit(di='Schwelle A'); a.haken(2); vor = a.st()['einst']; b.edit(do='Locker alt', kz_do='Locker 25′'); b.haken(5)
    b.sync(); a.sync(); b.sync(); a.sync()
    gl({k: b.st()['einst'][k] for k in vor}, vor); gl((a.tg('di'), a.tg('do'), a.wo()['kurz']['do']), ('Schwelle A', 'Locker alt', 'Locker 25′')); gl(a.status(2), [True])
    a.p.click('[data-go=kalender]'); assert '2/2 Gym' in a.p.inner_text(f'[data-fk="ks-{MO}"]'); gl(a.p.evaluate('D=>D.filter(d=>__lc.konfliktAm(d))', [tag(i) for i in range(7)]), [])
    b = App(br, b.st(), cloud=c, meta=b.p.evaluate("JSON.parse(localStorage.getItem('laufcockpit.sync.meta'))")); gl(b.wo(), a.wo()); b.sync(); a.sync(); gl(b.wo(), a.wo()); fertig(a, b)   # danach bekommt auch das alte Gerät das Update
@test
def alter_plan_folgt_wenn_unberuehrt(br):   # nur Haken gesetzt: neuer Plan des alten Geräts kommt an, Haken bleibt an der Einheit
    c = Cloud(); d = leer(plan={MO: WO}); a, b = App(br, d, cloud=c), App(br, d, url=ALT, cloud=c); a.sync(); b.sync(); a.haken(3); a.sync(); b.sync()
    b.edit(do='Schwelle 20 min + Gym Push', kz_do='Schwelle 20′ + Push'); b.sync(); a.sync()
    gl(a.tg('do'), 'Schwelle 20 min + Gym Push'); gl(a.status(3), [True]); assert not a.p.evaluate('d=>!!__lc.konfliktAm(d)', tag(3))
    a.haken(3); gl(a.status(3), [False]); gl(a.tg('do'), 'Schwelle 20 min + Gym Push'); a.neu(); gl(a.tg('do'), 'Schwelle 20 min + Gym Push'); gl(a.wo()['eigen'], {'do': 1}); fertig(a, b)
@test
def zwei_fassungen(br):
    for meine in (True, False):
        c = Cloud(); d = leer(plan={MO: WO}); a, b = App(br, d, cloud=c), App(br, d, url=ALT, cloud=c); a.sync(); b.sync(); a.edit(do='Meins', kz_do='Locker 20′'); b.edit(do='Anderes', kz_do='Locker 50′', d_do='dort'); a.sync(); b.sync(); a.sync()
        gl(a.tg('do'), 'Meins'); a.p.click('[data-go=kalender]'); assert 'Zwei Fassungen' in a.p.get_attribute(f'.kt[data-tag="{tag(3)}"]', 'aria-label'); a.auf(3); assert 'Anderes' in a.p.inner_text('.konflikt') and 'dort' in a.p.inner_text('.konflikt')
        a.edit(d_do='weiter bearbeitet'); a.auf(3); assert 'Anderes' in a.p.inner_text('.konflikt')   # Bearbeiten entscheidet nicht still
        a.p.click('.konflikt >> text=Behalten' if meine else '.konflikt >> text=Andere nehmen'); a.ruhe(); assert not a.p.locator('.konflikt').count(); a.neu(); gl(a.tg('do'), 'Meins' if meine else 'Anderes'); a.auf(3); assert not a.p.locator('.konflikt').count()
        n = App(br, d, cloud=c); a.sync(); n.sync(); gl(n.wo(), a.wo()); n.auf(3); assert not n.p.locator('.konflikt').count(); fertig(a, b, n)
@test
def verschiedene_codes_auf_zwei_geraeten(br):   # der jüngere Import gilt, keine Mischung
    c = Cloud(); a, b = App(br, leer(), cloud=c), App(br, leer(), cloud=c); a.sync(); b.sync()
    a.imp({'plan': {MO: {'tage': {'di': 'Locker + Gym Push'}, 'kurz': {'di': 'Locker + Push'}}}}); b.p.clock.run_for(60000); b.imp({'plan': {MO: {'tage': {'di': 'Schwelle'}, 'kurz': {'di': 'Schwelle 50′'}}}}); a.sync(); b.sync(); a.sync()
    for x in (a, b): gl((x.tg('di'), x.wo()['kurz']['di']), ('Schwelle', 'Schwelle 50′'))
    c = Cloud(); a, b = App(br, leer(), cloud=c), App(br, leer(), cloud=c); w = {'plan': {MO: WO}}; a.imp(w); b.imp(w); a.sync(); b.sync(); a.sync(); gl(a.wo(), WO); gl(b.wo(), WO); fertig(a, b)
@test
def import_ersetzt_und_leert(br):
    a = App(br, leer(plan={MO: WO})); a.haken(3); a.imp({'plan': {MO: {'tage': {'do': 'Gym Push + Rumpf', 'fr': 'Frei'}, 'kurz': {'do': 'Push + Rumpf 15′'}}}})
    gl([u['kurz'] for u in a.ein(tag(3))], ['Push', 'Rumpf 15′']); gl(a.status(3), [True, False]); gl([(u['art'], u['titel']) for u in a.ein(tag(4))], [('ruhe', 'Frei')])
    a.edit(do='', kz_do='', d_do=''); gl(a.ein(tag(3)), []); a.neu(); gl(a.ein(tag(3)), []); gl(a.wo()['eigen'], {'do': 1}); fertig(a)
@test
def code_mit_einheiten(br):
    E = [{'art': 'lauf', 'typ': 'Qualität', 'titel': 'Schwelle 3×9 min', 'kurz': 'Schwelle 56′', 'details': 'Block A', 'soll': {'min': 56, 'km': 9.1, 'pace_s': 285, 'kern': '3×9 min'}}, {'art': 'gym', 'titel': 'Push', 'kurz': 'Push', 'details': 'Bank'}, {'art': 'quatsch'}, None]
    a = App(br, leer(plan={MO: WO})); a.imp({'plan': {MO: {'tage': {'di': 'alt'}, 'einheiten': {'di': E}}}}); U = a.ein(tag(1)); gl([(u['art'], u['titel'], u['details'], u.get('soll')) for u in U], [('lauf', 'Schwelle 3×9 min', 'Block A', E[0]['soll']), ('gym', 'Push', 'Bank', None)])
    a.edit(d_mi='anderer Tag', kz_di='Schwelle 56′  + Push'); gl([u.get('soll') for u in a.ein(tag(1))], [E[0]['soll'], None])
    a.edit(di='Schwelle 3×9 min + Push schwer'); U = a.ein(tag(1)); gl([(u['details'], u.get('soll')) for u in U], [('Block A', E[0]['soll']), ('Bank', None)])   # Rest bleibt an der Einheit
    a.imp({'plan': {MO: {'einheiten': {'mo': [{'art': 'ruhe', 'titel': 'Ruhetag', 'kurz': 'Frei', 'soll': {'kern': 'x'}}]}}}}, ok=False); assert 'neue Zielwerte' in a.p.inner_text('#i-list'); a.p.click('#i-apply'); a.ruhe(); gl(a.ein(tag(0))[0]['soll'], {'kern': 'x'}); fertig(a)
@test
def backup_hin_und_zurueck(br):
    d = leer(plan={MO: {**WO, 'neu': 7}, '2031-03-10': WO}, einst={'gym-' + MO: {'mi': ['beine']}, 'zukunft': {'x': 1}}); a = App(br, d); a.edit(di='Selbst', do=''); a.haken(5); a.imp({'plan': {'2031-03-17': WO}}); t = a.backup(); gl(json.loads(t)['version'], 2)
    b = App(br, leer()); b.laden(t); gl(b.st()['einst'], a.st()['einst']); gl(b.st()['plan'], a.st()['plan'])
    for w in (MO, '2031-03-10', '2031-03-17'): gl(b.wo(w), a.wo(w), w)
    b.laden(t, ok=False); gl(b.p.inner_text('#i-apply'), 'Nichts zu übernehmen'); fertig(a, b)
@test
def backup_auf_geraet_mit_eigenem_stand(br):
    a = App(br, leer(plan={MO: WO})); a.edit(di='Im Backup', so='Long B'); a.haken(2); t = a.backup()
    b = App(br, leer(plan={MO: WO})); b.edit(so='Mein So', fr='Mein Fr'); b.laden(t, ok=False); x = b.p.inner_text('#i-apply'); assert 'Erst wählen' in x and 'So' in x and 'Fr' in x, x
    b.p.locator('.vt', has_text='Long B').get_by_text('Aus dem Backup').click(); b.p.locator('.vt', has_text='Mein Fr').get_by_text('Bisherige behalten').click(); b.p.click('#i-apply'); b.ruhe()
    gl([b.tg(k) for k in ('di', 'mi', 'fr', 'so')], ['Im Backup', 'Gym Beine', 'Mein Fr', 'Long B']); gl(b.status(2), [True]); b.neu(); gl(b.tg('so'), 'Long B')
    o = App(br, leer(plan={MO: WO}), url=ALT); o.edit(di='Aus v15'); t = o.backup(); c = App(br, leer(plan={MO: WO})); c.edit(mi='Neu Mi'); c.laden(t, ok=False); c.p.locator('.vt', has_text='Neu Mi').get_by_text('Bisherige behalten').click(); c.p.click('#i-apply'); c.ruhe(); gl((c.tg('di'), c.tg('mi')), ('Aus v15', 'Neu Mi')); fertig(a, b, o, c)
@test
def hinweis_backup(br):
    a = App(br, leer(plan={MO: WO})); assert a.p.locator('#hinweis16').count() == 1; gl(a.st(), leer(plan={MO: WO}))
    with a.p.expect_download(): a.p.click('#hinweis16 >> text=Backup speichern')
    assert not a.p.locator('#hinweis16').count(); a.neu(); assert not a.p.locator('#hinweis16').count(); b = App(br); assert not b.p.locator('#hinweis16').count(); b.imp({'plan': {MO: WO}}); b.neu(); assert not b.p.locator('#hinweis16').count(); fertig(a, b)
@test
def zahlen_wie_frueher(br):   # gleiche Daten: Bericht wie Version 15, Tagesbedarf wie Version 16, Wochensummen wie auf der alten Startseite
    rnd = random.Random(3); L = {}
    for i in range(60):
        D = str(dt.date(2031, 3, 4) - dt.timedelta(days=2 * i)); ty = ['Locker', 'Qualität', 'Long', 'Locker'][i % 4]; km = round(rnd.uniform(5, 14), 2)
        L['r%d' % i] = {'datum': D, 'typ': ty, 'ort': 'draußen', 'km': km, 'dauer_s': int(km * 400), 'hf': 150, 'ferse': i % 3 // 2, 'energie': 'gut', 'strecke': 'Runde', **({'intensitaet': 'Schwelle', 'kern': '3×8 min', 'kern_pace_s': 300} if ty == 'Qualität' else {})}
    L['do'] = {'datum': '2031-02-27', 'typ': 'Locker', 'km': 5.0, 'dauer_s': 2000}   # einzige gewollte Abweichung: Ein verpasster Lauf zeigt jetzt auch neben Gym den Strich
    d = leer(laeufe=L, plan={MO: WO, '2031-03-10': WO, '2031-02-24': WO}, ziele={'t': {'name': 'Testlauf', 'datum': '2031-05-04', 'distanz_km': 21.0975, 'zielzeit_s': 6000}}, einst={'gym-' + MO: {'mi': ['beine']}, 'ernaehrung': {'groesse_cm': 180, 'gewicht_kg': 75, 'alter': 40, 'alltag': 1.35}})
    a, b, c = App(br, d), App(br, d, url=ALT), App(br, d, url=V16); gl(a.p.evaluate('__lc.weekSummary()'), b.p.evaluate('__lc.weekSummary()'))
    for i in range(-14, 14): gl(a.p.evaluate('d=>__lc.ernTag(d)', tag(i)), c.p.evaluate('d=>__lc.ernTag(d)', tag(i)), tag(i))
    for off, w in ((0, MO), (-1, '2031-02-24'), (1, '2031-03-10')):
        x = a.p.evaluate('w=>{const W=__lc.wochenBild(w,__lc.laeufeNachTag(__lc.runs()),{});return [W.km,W.laufSoll,W.gymIst,W.gymSoll]}', w)
        if off: b.p.click('.view.on [aria-label="%s"]' % ('Vorherige Woche' if off < 0 else 'Nächste Woche'))
        h = b.p.inner_text('.view.on .hero-top'); assert ('%.1f' % x[0]).replace('.', ',') in h and str(x[1]) in h and (f'Gym {x[2]} von {x[3]}' in h or f'{x[3]} Gym geplant' in h), (h, x)
        if off: b.p.click('text=Zur aktuellen Woche')
    fertig(a, b, c)
# ---- Befunde der unabhängigen Prüfung vom 21.12.2026 ----
def paar(br, d, n=2, alt=False):
    c = Cloud(); X = [App(br, d, cloud=c) for _ in range(n)] + ([App(br, d, url=ALT, cloud=c)] if alt else [])
    for x in X: x.sync()
    return X
@test
def haken_verdraengt_keinen_plan(br):
    a, b, c = paar(br, leer(plan={MO: WO}), alt=True); c.edit(do='Schwelle 20 min + Gym Push', kz_do='Schwelle 20′ + Push'); c.sync(); a.haken(3); b.sync(); b.haken(3); a.sync(); b.sync(); a.sync()
    for x in (a, b): gl((x.tg('do'), x.status(3)), ('Schwelle 20 min + Gym Push', [True]))
    a, b = paar(br, leer(plan={MO: WO})); a.imp({'plan': {MO: {'tage': {'mi': 'Gym Beine leicht', 'sa': 'Ruhetag'}, 'details': {'mi': 'nur 2 Sätze'}, 'kurz': {'mi': 'Beine', 'sa': 'Frei'}}}}); b.p.clock.run_for(60000); b.haken(2); b.haken(5); a.sync(); b.sync(); a.sync()
    for x in (a, b): gl((x.tg('mi'), x.wo()['details']['mi'], x.tg('sa'), x.status(2)), ('Gym Beine leicht', 'nur 2 Sätze', 'Ruhetag', [True]))
    fertig(a, b, c)
@test
def backup_mit_fremder_aenderung(br):
    a, c = paar(br, leer(plan={MO: WO}), 1, True); a.haken(2); a.edit(fr='Mein Fr'); a.sync(); c.sync(); c.edit(mi='Schwelle neu + Gym Push', kz_mi='', fr='Dort Fr'); c.sync(); a.sync(); t = a.backup()
    for d in (leer(), leer(plan={MO: WO})):
        n = App(br, d); n.laden(t); gl((n.tg('mi'), n.tg('fr')), ('Schwelle neu + Gym Push', 'Mein Fr')); assert n.p.evaluate('d=>!!__lc.konfliktAm(d)', tag(4)); fertig(n)
    fertig(a, c)
@test
def editor_zerstoert_keine_einheiten(br):
    a = App(br, leer()); U = lambda i: [(u['art'], u['titel'], (u.get('soll') or {}).get('min'), u.get('details')) for u in a.ein(tag(i))]
    a.imp({'plan': {MO: {'einheiten': {'di': [{'art': 'lauf', 'titel': 'Schwelle 3×8 min', 'details': 'A', 'soll': {'min': 56, 'km': 9}}, {'art': 'gym', 'titel': 'Gym Push', 'kurz': 'Push', 'details': 'B'}], 'mi': [{'art': 'gym', 'titel': 'Zirkel 40 min'}], 'do': [{'art': 'lauf', 'titel': 'Locker 40 min'}, {'art': 'gym', 'titel': 'Zirkel'}]}}}}); a.haken(2)
    vor = [U(i) for i in (1, 2, 3)]; a.edit(d_di='A neu\n\nB', d_mi='x', d_do='y'); gl(U(1), [vor[0][0][:3] + ('A neu',), vor[0][1]]); gl(U(2), [vor[1][0][:3] + ('x',)]); gl(U(3), [vor[2][0][:3] + ('y',), vor[2][1]]); gl(a.status(2), [True])
    a.edit(do='Locker 45 min + Zirkel'); gl([u[0] for u in U(3)], ['lauf', 'gym']); a.neu(); gl([u[0] for u in U(3)], ['lauf', 'gym']); fertig(a)
@test
def eigene_eingabe_bei_offener_frage(br):
    a, c = paar(br, leer(plan={MO: {'tage': {'fr': 'Frei'}}}), 1, True); a.imp({'plan': {MO: {'tage': {'di': 'Schwelle', 'fr': 'Locker'}}}}); c.edit(di='Altes Gerät', fr='Altes Fr'); a.sync(); c.sync(); a.sync()
    a.edit(di='', fr='Frei'); gl((a.tg('di'), a.tg('fr')), ('', 'Frei')); assert a.p.evaluate('D=>D.every(d=>!!__lc.konfliktAm(d))', [tag(1), tag(4)]); fertig(a, c)
@test
def kaputte_einheit_im_backup(br):
    b = {'app': 'laufcockpit', 'laeufe': {'n': None}, 'einst': {f'u-{tag(1)}-0': {'v': 2, 'datum': tag(1), 'art': 'lauf', 'titel': {'x': 1}, 'kurz': 5, 'details': [1], 'soll': 7, 'q': {'tag': tag(1), 'stand': 'x'}}, f'u-{tag(2)}-0': {'v': 2, 'datum': tag(2), 'titel': 'ohne q'}, 'h-kaputt': {'a': 1}}}
    a = App(br, leer()); a.laden(json.dumps(b)); a.neu(); assert 'Fehler aufgetreten' not in a.p.inner_text('.view.on'); x = App(br, leer(laeufe={'n': None}, ziele={'z': None}))
    for v in ('kalender', 'analyse', 'koerper', 'ziel', 'heute'): x.p.click(f'[data-go={v}]'); assert 'Fehler aufgetreten' not in x.p.inner_text('.view.on')
    fertig(a, x)
@test
def haken_im_backup_bleiben(br):
    a = App(br, leer(plan={MO: WO})); a.haken(5); a.edit(d_mi='andere Details'); t = a.backup(); b = App(br, leer(plan={MO: WO})); b.haken(2); b.laden(t); gl((b.status(2), b.status(5), b.wo()['details']['mi']), ([True], [True], 'andere Details')); fertig(a, b)
@test
def geleerter_tag_bleibt_leer(br):
    c = Cloud(); a, b = App(br, leer(), cloud=c), App(br, leer(), cloud=c); a.sync(); b.sync(); a.imp({'plan': {MO: {'tage': {'di': 'Locker + Gym Push'}, 'kurz': {'di': 'Locker + Push'}}}}); b.p.clock.run_for(60000); b.imp({'plan': {MO: {'tage': {'di': 'Schwelle'}}}}); a.sync(); b.sync(); a.sync(); a.p.clock.run_for(60000)
    a.edit(di=''); gl(a.wo().get('tage', {}), {}); fertig(a, b)
@test
def krank_an_zweiter_stelle(br):
    a = App(br, leer(plan={MO: {'tage': {'do': 'Gym Push + Locker'}, 'kurz': {'do': 'Push + Locker 30′'}}})); st = lambda: [u.get('status') for u in a.ein(tag(3)) if u['art'] == 'lauf']
    a.edit(do='Krank'); gl(st(), ['entfallen']); a.edit(do='Gym Push, dann locker'); gl(st(), [None]); fertig(a)
@test
def gleicher_tag_verschieden_geaendert(br):
    a, b = paar(br, leer(plan={MO: WO})); a.edit(mi='Gym Push', kz_mi='Push', fr='Frei', kz_fr='Frei'); b.p.clock.run_for(60000); b.edit(mi='Gym Pull', kz_mi='Pull', fr='Schwelle', kz_fr='Schwelle 50′'); a.sync(); b.sync(); a.sync()
    for x in (a, b): gl((x.tg('mi'), x.tg('fr')), ('Gym Pull', 'Schwelle'))
    fertig(a, b)
@test
def haken_alt_nach_geloest(br):
    a, c = paar(br, leer(plan={MO: WO}), 1, True); a.haken(2); a.haken(2); a.sync(); c.haken(2); c.sync(); a.sync(); gl(a.status(2), [True]); a.haken(2); gl(a.status(2), [False]); a.neu(); gl(a.status(2), [False]); fertig(a, c)
@test
def backup_ueber_neuerem_code(br):
    a = App(br, leer()); a.imp({'plan': {MO: {'tage': {'di': 'Locker 30 min'}}}}); t = a.backup(); a.p.clock.run_for(60000); a.imp({'plan': {MO: {'tage': {'di': 'Schwelle + Gym Push'}, 'kurz': {'di': 'Schwelle + Push'}}}}); a.laden(t); gl(a.tg('di'), 'Locker 30 min'); a.neu(); gl(a.wo()['tage'], {'di': 'Locker 30 min'}); fertig(a)
@test
def andere_fassung_kommt_vollstaendig(br):
    c = Cloud(); a, b, o = App(br, leer(), cloud=c), App(br, leer(), cloud=c), App(br, leer(), url=ALT, cloud=c); [x.sync() for x in (a, b, o)]
    a.imp({'plan': {MO: {'tage': {'di': 'Locker + Gym Push'}, 'kurz': {'di': 'Locker + Push'}}}}); b.p.clock.run_for(60000); b.imp({'plan': {MO: {'tage': {'di': 'Schwelle'}}}}); a.p.clock.run_for(120000); a.edit(di='Gym Push schwer', kz_di='Push'); [x.sync() for x in (a, b, a, o)]
    o.imp({'plan': {MO: {'tage': {'di': 'Locker + Gym Push'}, 'kurz': {'di': 'Locker + Push'}}}}); o.sync(); a.sync(); a.auf(1); a.p.click('.konflikt >> text=Andere nehmen'); a.ruhe(); gl(a.tg('di'), 'Locker + Gym Push'); a.sync(); b.sync(); gl(b.tg('di'), 'Locker + Gym Push'); fertig(a, b, o)
@test
def zielwerte_und_namen(br):
    S = {'min': 56, 'km': 9, 'pace_s': 285, 'kern': '3×9 min'}; a = App(br, leer()); a.imp({'plan': {MO: {'einheiten': {'di': [{'art': 'lauf', 'typ': 'Qualität', 'titel': 'Zone 4 Block', 'soll': S}], 'mi': [{'art': 'gym', 'titel': 'Gym Push'}, {'art': 'gym', 'titel': 'Gym Rumpf'}], 'do': [{'titel': '10 km locker', 'soll': {'min': 60}}], 'fr': [{'art': 'gym', 'titel': 'Zug', 'kurz': 'Kraftausdauer Oberkörper Zug'}, {'art': 'gym', 'titel': 'Druck', 'kurz': 'Kraftausdauer Oberkörper Druck'}]}}}})
    a.edit(di='Zone 4 Block (flach)'); u = a.ein(tag(1))[0]; gl((u['typ'], u['soll']), ('Qualität', S)); gl([u['kurz'] for i in (2, 3) for u in a.ein(tag(i))], ['Push', 'Rumpf', '10 km locker 60′'])
    a.haken(2); gl(a.status(2), [True, False]); a.haken(4, 0); a.haken(4, 1); gl(a.status(4), [True, True]); gl(a.p.evaluate("__lc.ausText({t:'Gym Push + Gym Rumpf'}).length"), 1); fertig(a)
@test
def zufall_zwei_geraete(br):   # beliebige Reihenfolge: gleicher Endstand, unberührte Tage bleiben, letzte Änderung eines Tages kommt an
    for seed in range(12):
        rnd = random.Random(seed); X = paar(br, leer(plan={MO: WO})); letzte = {}
        for schritt in range(9):
            x = rnd.choice(X); k = rnd.choice(T7[:5]); was = rnd.random()
            jetzt = max(y.p.evaluate('Date.now()') for y in X) + 5000   # beide Geräte haben dieselbe Uhrzeit
            for y in X: y.p.clock.run_for(jetzt - y.p.evaluate('Date.now()'))
            if was < .45: v = f'Lauf {seed}-{schritt}'; x.edit(**{k: v, 'kz_' + k: ''}); letzte[k] = v
            elif was < .7: v = f'Locker {schritt}'; x.imp({'plan': {MO: {'tage': {k: v}}}}, ok=False); [w.click() for w in x.p.get_by_text('Aus dem Code').all()]; x.p.click('#i-apply'); x.ruhe(); letzte[k] = v
            else: x.sync()
        for _ in range(2): [y.sync() for y in X]
        gl(X[0].wo(), X[1].wo(), str(seed)); w = X[0].wo()['tage']
        for k in T7: gl(w[k], letzte.get(k, WO['tage'][k]), f'{seed} {k}')
        fertig(*X); [y.ctx.close() for y in X]
@test
def alle_module_offline(br):   # jede Datei unter js/ muss im Service Worker und in der Vorab-Liste stehen
    L = sorted(os.path.relpath(os.path.join(p, f), ROOT) for p, _, fs in os.walk(ROOT + '/js') for f in fs); sw, ix = open(ROOT + '/sw.js').read(), open(ROOT + '/index.html').read()
    gl([f for f in L if f"'{f}'" not in sw or f'href="{f}"' not in ix], [])
@test
def tempo_mit_viel_plan(br):   # 3 Jahre Einheiten: Zeichnen und Speichern bleiben flüssig
    e = {}; t0 = dt.date(2029, 1, 1)
    for i in range(1100):
        D = str(t0 + dt.timedelta(days=i))
        for j in range(2): e[f'u-{D}-{j}'] = {'v': 2, 'datum': D, 'pos': j, 'art': 'gym' if j else 'lauf', 'titel': 'T', 'kurz': 'Push' if j else 'Locker 30′', 'details': 'x' * 300, 'q': {'tag': D, 'stand': 'x'}}
    a = App(br, leer(einst=e, plan={MO: WO})); ms = a.p.evaluate("()=>{const t=n=>{const s=new Date();n();return 0}; const c=performance.now(); __lc.render(); const r=performance.now()-c; return r}"); assert ms < 150, ms; fertig(a)

def laufe():
  with sync_playwright() as pw:
    br = pw.chromium.launch(); schlecht = 0; nur = sys.argv[1:]
    for f in T:
        if nur and f.__name__ not in nur: continue
        try: f(br)
        except Exception as e:
            schlecht += 1; z = [x.lineno for x in traceback.extract_tb(e.__traceback__) if '/tests/' in x.filename][-3:]; print('FEHLER', f.__name__, z, str(e)[:700])
        for c in br.contexts: c.close()
    print(f'{len(T) if not nur else len(nur)} Tests, {schlecht} Fehler'); br.close()
  sys.exit(1 if schlecht else 0)
if __name__ == '__main__': laufe()
