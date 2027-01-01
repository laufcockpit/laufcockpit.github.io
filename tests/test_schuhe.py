"""Schuhe: anlegen, Vorschlag beim Eintragen, Kilometer, Sammelzuordnung, Import, Backup, Abgleich mit alter Version. Nur erfundene Daten.
Aufruf im Repo: python3 tests/test_schuhe.py"""
import sys
from test_modell import *
from test_bedienung import KONTRAST
T.clear()
V25 = stand('8dca9bc', 'Version 25')
S1 = {'name': 'Testschuh Ruhig', 'fuer': ['Locker', 'Long'], 'start_km': 120}; S2 = {'name': 'Testschuh Flott', 'fuer': ['Qualität']}
L = lambda d, typ='Locker', km=8, **k: {'datum': d, 'typ': typ, 'km': km, 'dauer_s': int(km * 360), 'ort': 'draußen', **k}
def daten(**k): return leer(einst={'schuh-a': S1, 'schuh-b': S2}, laeufe={'r1': L('2031-02-10', schuh='schuh-a'), 'r2': L('2031-02-12', 'Qualität', 10, schuh='schuh-b', intensitaet='Schwelle'), 'r3': L('2031-02-16', 'Long', 15), 'r4': L('2031-02-18')}, **k)
def analyse(a): a.zu(); a.p.click('[data-go=analyse]'); a.ruhe(); a.p.click('.view.on .seg >> text=Schuhe'); a.ruhe()
an = lambda a, q: a.p.locator(q + ' [aria-pressed=true]').all_inner_texts()
def ende(*A):
    for a in A: gl(a.err, []); a.ctx.close()
def eintragen(a, d='2031-03-04'): a.zu(); a.p.click('[data-go=heute]'); a.ruhe(); a.p.click('.view.on .laufneu'); a.ruhe(); a.p.fill('#r-datum', d); a.p.dispatch_event('#r-datum', 'change')

@test
def ohne_schuhe_wie_bisher(br):
    d = leer(laeufe={'r1': L('2031-02-10')}); a = App(br, d); p = a.p; eintragen(a); gl(p.locator('#r-schuh').is_visible(), False); p.fill('#r-km', '5'); p.fill('#r-dauer', '30:00'); p.click('#f-run [type=submit]'); a.ruhe()
    gl(a.st()['laeufe']['r1'], d['laeufe']['r1']); gl([r for r in a.st()['laeufe'].values() if 'schuh' in r], []); analyse(a); assert 'Leg deine Laufschuhe an' in p.inner_text('.view.on'); ende(a)
@test
def anlegen_und_vorschlag(br):
    a = App(br, leer()); p = a.p; analyse(a); p.click('.view.on >> text=Schuh hinzufügen'); a.ruhe(); p.click('#f-schuh [type=submit]'); assert 'Namen' in p.inner_text('#sc-err')
    p.fill('#sc-name', '  Testschuh   Flott '); p.click('#sc-arten >> text=Qualität'); p.click('#sc-arten >> text=Wettkampf'); p.fill('#sc-start', '20,5'); p.fill('#sc-richt', '400'); p.click('#f-schuh [type=submit]'); a.ruhe()
    E = a.st()['einst']; gl(list(E.values()), [{'name': 'Testschuh Flott', 'fuer': ['Qualität', 'Wettkampf'], 'start_km': 20.5, 'richt_km': 400}]); flott = list(E)[0]
    p.click('.view.on >> text=Schuh hinzufügen'); a.ruhe(); p.fill('#sc-name', 'testschuh flott'); p.click('#f-schuh [type=submit]'); assert 'gibt es schon' in p.inner_text('#sc-err'); p.fill('#sc-name', 'Testschuh Ruhig'); p.click('#sc-arten >> text=Locker'); p.click('#f-schuh [type=submit]'); a.ruhe()
    eintragen(a); gl(an(a, '#r-schuh'), ['Testschuh Ruhig']); p.click('#f-run [data-chips=typ] >> text=Long Run'); gl(an(a, '#r-schuh'), ['Testschuh Ruhig']); p.click('#f-run [data-chips=typ] >> text=Qualität'); gl(an(a, '#r-schuh'), ['Testschuh Flott'])
    p.fill('#r-km', '10'); p.fill('#r-dauer', '50:00'); p.click('#f-run [type=submit]'); a.ruhe(); gl([r['schuh'] for r in a.st()['laeufe'].values()], [flott]); analyse(a); assert '31 km' in p.inner_text('.schuh >> nth=0').replace('\n', ' ') or '30 km' in p.inner_text('.schuh >> nth=0').replace('\n', ' '), p.inner_text('.schuh >> nth=0')
    # Eigene Wahl bleibt, auch wenn danach die Art wechselt
    eintragen(a); p.click('#r-schuh >> text=Testschuh Flott'); p.click('#f-run [data-chips=typ] >> text=Long Run'); gl(an(a, '#r-schuh'), ['Testschuh Flott']); p.click('#r-schuh >> text=Testschuh Flott'); p.click('#f-run [data-chips=typ] >> text=Locker'); gl(an(a, '#r-schuh'), []); ende(a)
@test
def am_lauf_mit_einem_tippen(br):
    a = App(br, daten()); p = a.p; p.click('[data-go=analyse]'); a.ruhe(); p.evaluate("__lc.openDetail && __lc.openDetail('r3')") if p.evaluate('!!__lc.openDetail') else (p.click('.view.on .seg >> text=Läufe'), a.ruhe(), p.click('.ltab tbody tr >> nth=1'))
    a.ruhe(); gl(an(a, '.schw'), []); p.click('.schw >> text=Testschuh Ruhig'); a.ruhe(); r = a.st()['laeufe']['r3']; gl((r['schuh'], r['km']), ('schuh-a', 15)); gl(an(a, '.schw'), ['Testschuh Ruhig']); p.click('#toast >> text=Rückgängig'); a.ruhe(); assert 'schuh' not in a.st()['laeufe']['r3']; gl(an(a, '.schw'), [])
    p.click('.schw >> text=Testschuh Flott'); a.ruhe(); p.click('.schw >> text=Testschuh Flott'); a.ruhe(); assert 'schuh' not in a.st()['laeufe']['r3']
    p.click('.schw >> text=Neuer'); a.ruhe(); p.fill('#sc-name', 'Testschuh Neu'); p.click('#f-schuh [type=submit]'); a.ruhe(); s = a.st(); gl(s['einst'][s['laeufe']['r3']['schuh']]['name'], 'Testschuh Neu'); gl(an(a, '.schw'), ['Testschuh Neu']); ende(a)
@test
def kilometer_und_sammeln(br):
    a = App(br, daten()); p = a.p; analyse(a); K = lambda n: p.inner_text(f'.schuh:has(h2:text-is("{n}")) .schk b'); gl((K('Testschuh Ruhig'), K('Testschuh Flott')), ('128', '10')); p.click('.view.on details summary'); a.ruhe()
    p.click('.schz li:has-text("Long Run") >> text=Zuordnen'); a.ruhe(); gl(a.st()['laeufe']['r3']['schuh'], 'schuh-a'); assert 'schuh' not in a.st()['laeufe']['r4']; gl(K('Testschuh Ruhig'), '143'); p.click('#toast >> text=Rückgängig'); a.ruhe(); assert 'schuh' not in a.st()['laeufe']['r3']
    p.click('.schuh:has-text("Testschuh Flott") >> text=Läufe ansehen'); a.ruhe(); gl(p.locator('.ltab tbody tr').count(), 1); ende(a)
@test
def ausmustern_und_loeschen(br):
    a = App(br, daten()); p = a.p; analyse(a); p.click('[aria-label="Testschuh Ruhig bearbeiten"]'); a.ruhe(); p.click('#sc-weg'); a.ruhe(); gl(a.st()['einst']['schuh-a']['weg'], '2031-03-05'); assert 'Ausgemustert' in p.inner_text('.view.on')
    eintragen(a); assert 'Testschuh Ruhig' not in p.inner_text('#r-schuh'); p.click('#s-run [data-close]'); a.ruhe(); p.click('#s-run >> text=Verwerfen') if p.locator('#s-run .ask').count() else None; a.ruhe()
    analyse(a); p.click('[aria-label="Testschuh Ruhig bearbeiten"]'); a.ruhe(); p.click('#sc-weg'); a.ruhe(); gl(a.st()['einst']['schuh-a'], S1)
    p.click('[aria-label="Testschuh Flott bearbeiten"]'); a.ruhe(); p.click('#sc-del'); assert '1 Lauf steht dann ohne' in p.inner_text('#sc-err'), p.inner_text('#sc-err'); assert 'schuh-b' in a.st()['einst']; p.click('#sc-del'); a.ruhe(); assert 'schuh-b' not in a.st()['einst']; gl(len(a.st()['laeufe']), 4)
    p.click('#toast >> text=Rückgängig'); a.ruhe(); gl(a.st()['einst']['schuh-b'], S2); ende(a)
@test
def import_mit_schuh(br):
    a = App(br, leer(laeufe={'alt': L('2031-02-01')})); p = a.p; C = {'schuhe': [S1, S2], 'laeufe': [L('2031-03-03', schuh='testschuh flott'), L('2031-03-04', 'Long', 14), L('2031-03-05', km=6, schuh='Unbekannt XY')]}; a.imp(C, ok=False); t = p.inner_text('#s-import'); assert 'Unbekannt XY' in t and '(Vorschlag)' in t, t; p.click('#i-apply'); a.ruhe()
    s = a.st(); N = {k: v['name'] for k, v in s['einst'].items() if k.startswith('schuh-')}; gl(sorted(N.values()), ['Testschuh Flott', 'Testschuh Ruhig']); R = {r['datum']: N.get(r.get('schuh')) for r in s['laeufe'].values()}; gl(R, {'2031-02-01': None, '2031-03-03': 'Testschuh Flott', '2031-03-04': 'Testschuh Ruhig', '2031-03-05': None})
    # Derselbe Code noch einmal: kein zweiter Schuh, kein zweiter Lauf. Von Hand gewählter Schuh bleibt, wenn der Code keinen nennt.
    a.imp({'schuhe': [{'name': 'testschuh ruhig', 'richt_km': 700}], 'laeufe': [L('2031-03-04', 'Long', 14, rpe=4)]}); s2 = a.st(); gl(len([k for k in s2['einst'] if k.startswith('schuh-')]), 2); gl(len(s2['laeufe']), 4); r = next(r for r in s2['laeufe'].values() if r['datum'] == '2031-03-04'); gl((N[r['schuh']], r['rpe']), ('Testschuh Ruhig', 4)); gl([x.get('start_km') for x in s2['einst'].values() if x['name'].lower() == 'testschuh ruhig'], [120])
    for kaputt in ([None], [{}], [{'name': ' '}], [{'name': 5}], 'x', [{'name': 'Gut', 'start_km': -3, 'richt_km': 'viel', 'fuer': 'x', 'seit': 'gestern'}]): a.p.evaluate('x=>__lc.buildImport({schuhe:x,laeufe:[]})', kaputt)
    a.imp({'schuhe': [{'name': '<img src=x onerror=alert(1)>'}]}); analyse(a); gl(p.locator('.view.on img').count(), 0); ende(a)
@test
def backup_und_bericht(br):
    a = App(br, daten()); b = a.backup(); n = App(br, leer()); n.laden(b); gl(n.st()['einst'], a.st()['einst']); gl(n.st()['laeufe'], a.st()['laeufe']); ende(n)
    t = a.p.evaluate("__lc.weekSummary ? __lc.weekSummary('2031-02-10') : ''"); assert not t or 'Schuh Testschuh Ruhig' in t; ende(a)
@test
def abgleich_auch_mit_alter_version(br):
    c = Cloud(); a, b, o = App(br, daten(), cloud=c), App(br, leer(), cloud=c), App(br, leer(), url=V25, cloud=c); a.sync(); b.sync(); o.sync(); gl(b.st()['einst'], a.st()['einst']); gl(o.st()['laeufe']['r1'].get('schuh'), 'schuh-a')
    analyse(a); a.p.click('[aria-label="Testschuh Ruhig bearbeiten"]'); a.ruhe(); a.p.fill('#sc-richt', '750'); a.p.click('#f-schuh [type=submit]'); a.ruhe(); a.sync(); o.sync(); b.sync(); a.sync(); gl(b.st()['einst']['schuh-a']['richt_km'], 750); gl(a.st()['einst'], o.st()['einst']); ende(a, b, o)
@test
def lesbar_hell_und_dunkel(br):
    for dunkel in (False, True):
        a = App(br, daten()); p = a.p; p.evaluate("v=>{localStorage.setItem('laufcockpit.darstellung',v)}", 'dunkel' if dunkel else 'hell'); a.neu(); analyse(a); X = p.evaluate(KONTRAST); gl(X, [], 'Kontrast'); gl(p.evaluate('document.documentElement.scrollWidth<=innerWidth'), True); ende(a)
if __name__ == '__main__': laufe()
