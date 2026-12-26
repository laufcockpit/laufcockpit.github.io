"""Auswertung ab Version 18: Tempo bei gleichem Puls, Grenze für lange Läufe, Beschwerden nach Stelle, Bericht, Läufe-Tabelle, Heute.
Nur erfundene Daten. Aufruf im Repo: python3 tests/test_auswertung.py"""
import sys
from test_modell import *
T.clear()
def lauf(D, **k): return {'datum': D, 'typ': 'Locker', 'ort': 'draußen', 'km': 7.0, 'dauer_s': 2730, **k}
def tage(n): return str(dt.date(2031, 3, 5) - dt.timedelta(days=n))
def js(a, code, *x): return a.p.evaluate(code, *x)

@test
def puls_erkennt_richtung_und_streuung(br):   # 6:30 bei 150, dann alle 10 Tage 4 s/km schneller; Puls schwankt, Umrechnung gleicht das aus
    L = {}
    for i in range(12):
        p = 390 - 4 * i; hf = 150 + (-6, 0, 6)[i % 3]; L[f'l{i}'] = lauf(tage(120 - 10 * i), km=8, dauer_s=round(p * 150 / hf * 8), hf=hf, hm=200 if i == 3 else 20)
    a = App(br, leer(laeufe=L)); E = js(a, '__lc.pulsTempo(__lc.runs())'); gl((E['ref'], len(E['X']), E['klar'], sum(x['huegel'] for x in E['X'])), (150, 12, True, 1)); assert abs(E['jetzt'] - (390 - 4 * 9)) < 1.5, E['jetzt']; assert -22 < E['diff'] < -14, E['diff']
    assert 'schneller als vor' in js(a, 'E=>__lc.pulsRichtung(E)', E); assert js(a, '__lc.pulsTempo(__lc.runs(),true)') is None
    b = App(br, leer(laeufe={f'l{i}': lauf(tage(100 - 8 * i), dauer_s=2730 + (60, -60)[i % 2], hf=150) for i in range(12)})); E = js(b, '__lc.pulsTempo(__lc.runs())'); assert not E['klar'], E['diff']; t = js(b, 'E=>__lc.pulsRichtung(E)', E); assert 'gleich' in t or 'innerhalb der Streuung' in t, t
    c = App(br, leer(laeufe={**{f'b{i}': lauf(tage(5 * i), ort='Band', hf=150) for i in range(5)}, **{f'q{i}': lauf(tage(5 * i + 1), typ='Qualität', hf=165) for i in range(6)}})); assert js(c, '__lc.pulsTempo(__lc.runs())') is None; assert js(c, '__lc.pulsTempo(__lc.runs(),true)')['ref'] == 150
    c.p.click('[data-go=analyse]'); c.p.click('.seg >> text=Puls'); t = c.p.inner_text('.view.on'); assert 'Band' in t and 'Draußen' not in t; fertig(a, b, c)
@test
def grenze_langer_lauf(br):
    a = App(br, leer(laeufe={'alt': lauf(tage(31), typ='Long', km=18, dauer_s=7000), 'neu': lauf(tage(20), typ='Long', km=13, dauer_s=5200), 'k': lauf(tage(2))})); g = js(a, '__lc.langGrenze(__lc.runs())'); gl((g['km'], g['bis']), (13, 14.3)); assert '14,3\xa0km' in a.p.inner_text('#v-heute')
    b = App(br, leer(laeufe={'x': lauf('2031-03-20')}))   # Fehler 15: Lauf nur in der Zukunft
    for v in ('kalender', 'analyse', 'koerper', 'ziel', 'heute'): b.p.click(f'[data-go={v}]'); assert 'Fehler aufgetreten' not in b.p.inner_text('.view.on'), v
    for tab in ('Umfang', 'Puls', 'Qualität', 'Long', 'Strecken', 'Läufe'): a.p.click('[data-go=analyse]'); a.p.click(f'.seg >> text={tab}'); assert 'Fehler aufgetreten' not in a.p.inner_text('.view.on'), tab
    fertig(a, b)
@test
def beschwerden_mit_ort(br):
    a = App(br, leer(laeufe={'x': lauf('2031-03-04', ferse=0, neu=[1])})); p = a.p
    def auf(): p.click('[data-go=analyse]'); p.click('.seg >> text=Läufe'); p.click('.ltab tbody tr'); a.ruhe(); p.click('#s-tag >> text=/earbeiten$/'); a.ruhe()
    auf(); assert not p.evaluate("document.querySelector('#r-orte').open"); p.click('#r-orte summary'); p.click('[data-chips=b-wade] >> text=spürbar'); p.click('[data-chips=b-frei] >> text=deutlich'); p.click('#f-run [type=submit]'); assert 'welche Stelle' in p.inner_text('#r-err')
    p.fill('#r-bort', 'Hüfte links'); p.click('#f-run [type=submit]'); a.ruhe(); r = a.st()['laeufe']['x']; gl((r['beschwerden'], r['ferse'], r['neu']), ([{'ort': 'Wade', 'wert': 1}, {'ort': 'Hüfte links', 'wert': 2}], 0, [1]))
    a.zu(); assert 'Wade spürbar' in js(a, '__lc.weekSummary()') and 'Hüfte links deutlich' in js(a, '__lc.weekSummary()'); p.click('[data-go=koerper]'); t = p.inner_text('.view.on'); assert 'Hüfte links' in t and 'Ferse' in t
    auf(); assert p.evaluate("document.querySelector('#r-orte').open"); p.fill('#r-notiz', 'n'); p.click('#f-run [type=submit]'); a.ruhe(); gl(len(a.st()['laeufe']['x']['beschwerden']), 2); auf(); p.click('[data-chips=b-wade] >> text=spürbar'); p.fill('#r-bort', ''); p.click('[data-chips=b-frei] >> text=deutlich'); p.click('#f-run [type=submit]'); a.ruhe(); assert 'beschwerden' not in a.st()['laeufe']['x']
    a.imp({'laeufe': [{'id': 'x', 'datum': '2031-03-04', 'typ': 'Locker', 'beschwerden': [{'ort': 'Vorfuß', 'wert': 'spürbar'}, {'ort': 'Knie', 'wert': 9}, 'quatsch']}, {'id': 'y', 'datum': '2031-03-03', 'typ': 'Locker', 'km': 5, 'dauer_s': 1900, 'beschwerden': 5}]}, ok=False); assert 'Beschwerden' in p.inner_text('#i-list'); p.click('#i-apply'); a.ruhe(); s = a.st()['laeufe']; gl((s['x']['beschwerden'], s['x']['km'], 'beschwerden' in s['y']), ([{'ort': 'Vorfuß', 'wert': 1}], 7.0, False))
    t = a.backup(); b = App(br, leer()); b.laden(t); gl(b.st()['laeufe'], s); c = Cloud(); o = App(br, leer(), url=ALT, cloud=c); n = App(br, a.st(), cloud=c); n.sync(); o.sync(); gl(o.st()['laeufe']['x']['beschwerden'], s['x']['beschwerden']); fertig(a, b, o, n)
@test
def bericht_mit_frage_und_aenderungen(br):
    a = App(br, leer(plan={MO: WO, '2031-02-24': WO}), permissions=['clipboard-read', 'clipboard-write']); p = a.p; js(a, "([d,n])=>{const u=__lc.einheitenAm(d);__lc.verschiebe(u[0].id,d,n);__lc.falleAus(__lc.einheitenAm('2031-03-07')[0].id,'2031-03-07','krank');__lc.save();__lc.render()}", [tag(3), tag(5)])
    a.daten(); p.click('#m-week'); a.ruhe(); p.fill('#b-frage', 'Passt das so?'); p.click('#b-kopieren'); p.wait_for_timeout(100); a.ruhe(); t = p.evaluate('navigator.clipboard.readText()')
    for x in ('Diese Woche (3. Mär bis 9. Mär)', 'Von mir am Plan geändert: Locker von Do 6. Mär auf Sa 8. Mär verschoben | Locker am Fr 7. Mär entfallen (krank)', 'Vorwoche (24. Feb', 'Meine Frage: Passt das so?'): assert x in t, (x, t)
    assert not p.locator('#s-bericht[open]').count(); p.click('[data-go=kalender]'); p.click('.kakt >> text=Woche an Claude'); a.ruhe(); p.click('#b-zurueck'); assert 'Letzte Woche' in p.inner_text('#b-woche'); p.click('#b-det summary'); t = p.inner_text('#b-text'); assert 'Woche (24. Feb' in t and 'Frage' not in t and 'geändert' not in t, t; fertig(a)
@test
def links_in_den_details(br):
    a = App(br, leer()); st = lambda z: [(x.get('text'), x.get('url'), x.get('name'), x.get('video')) for x in js(a, 'z=>__lc.stuecke(z)', z)]; Y = 'https://youtu.be/abc'
    gl(st('Ashley 10 min: ' + Y), [(None, Y, 'Ashley 10 min', True)]); gl(st(f'Video: MadFit ({Y}), ruhig atmen.'), [(None, Y, 'MadFit', True), ('ruhig atmen.', None, None, None)])
    gl(st(Y), [(None, Y, 'Video ansehen', True)]); gl(st(Y + ' Core 12 min'), [(None, Y, 'Core 12 min', True)]); gl([x[2] for x in st(f'A: {Y} | B: www.youtube.com/watch?v=x&t=5')], ['A', 'B']); gl(st('Text: https://example.org/a_(b).')[0][1:3], ('https://example.org/a_(b)', 'Text'))
    gl(st('3×8 min bei 4 %, z.B. am Band'), [('3×8 min bei 4 %, z.B. am Band', None, None, None)]); gl(st('javascript:alert(1) data:text/html,x mail@www.example.org'), [('javascript:alert(1) data:text/html,x mail@www.example.org', None, None, None)]); assert all(x[1] is None for x in st('https://'))
    gl(js(a, 't=>__lc.ohneLinks(t)', f'- Rumpf: {Y}\n- {Y}\nruhig\n\nEnde'), '- Rumpf\nruhig\n\nEnde'); fertig(a)
@test
def rumpf_und_fuesse(br):
    Y = 'https://youtu.be/'; a = App(br, leer(plan={MO: {'tage': {'mo': 'Rumpf 10 min', 'di': 'Fußball', 'mi': 'Rumpf 12 min + Füße', 'do': 'Fußkräftigung'}, 'details': {'mo': 'Core Eins: ' + Y + 'a', 'mi': '- Core Zwei: ' + Y + 'b'}}}, einst={'ernaehrung': {'groesse_cm': 180, 'gewicht_kg': 75, 'alter': 40, 'alltag': 1.35}})); p = a.p
    gl([u['art'] for i in range(4) for u in a.ein(tag(i))], ['gym', 'lauf', 'gym', 'gym', 'gym']); M = lambda i: js(a, 'd=>__lc.ernTag(d).parts.map(x=>[x[0],Math.round(x[1]/75/.04)])', tag(i)); gl(M(2), [['Rumpf', 12], ['Füße', 5]]); gl(M(3), [['Fußkräf', 5]])
    assert 'Zuletzt' not in p.inner_text('.dran'); p.click('text=Ausblenden'); gl(p.get_attribute('.dran a.verweis', 'href'), Y + 'b'); gl((p.get_attribute('.dran a.verweis', 'target'), p.get_attribute('.dran a.verweis', 'rel')), ('_blank', 'noopener noreferrer')); gl(p.locator('.bl[data-tag="2031-03-05"] use').evaluate_all('E=>E.map(e=>e.getAttribute("href"))'), ['#i-rumpf', '#i-fuesse'])
    a.haken(0); p.click('[data-go=heute]'); a.ruhe(); assert 'Zuletzt am 3. Mär: Core Eins' in p.inner_text('.dran'), p.inner_text('.dran'); p.click('[data-go=kalender]'); a.ruhe(); p.click('.seg >> text=Woche'); a.ruhe(); assert 'youtu' not in p.inner_text('#v-kalender') and 'Core Zwei' in p.inner_text('#v-kalender'); fertig(a)
@test
def leere_woche_ist_kompakt(br):
    a = App(br, leer(plan={MO: WO, '2031-03-17': WO})); p = a.p; W = p.locator('.wk'); p.set_viewport_size({'width': 412, 'height': 915}); a.ruhe(); p.click('[data-go=kalender]'); a.ruhe(); gl([W.nth(i).locator('.wt').count() for i in range(4)], [7, 0, 7, 0]); H = W.nth(1).bounding_box()['height']; assert H < 130, H; assert 'Kein Plan' in W.nth(1).inner_text()
    p.click('#kl-2031-03-12'); a.ruhe(); assert 'Mittwoch, 12. März' in p.inner_text('#s-tag-t'); p.click('.eneu >> text=/^Lauf$/'); a.ruhe(); p.fill('#u-titel', 'Locker 30 min'); p.click('#s-einheit [type=submit]'); a.ruhe(); gl(W.nth(1).locator('.wt').count(), 7)
    p.evaluate('scrollTo(0,1e6)'); p.wait_for_timeout(300); assert W.count() > 6, W.count(); fertig(a)
@test
def hinweis_unten_und_eine_woche(br):
    a = App(br, leer(laeufe={'x': lauf('2031-03-04')}, plan={MO: WO})); p = a.p; Y = lambda s: p.locator(s).bounding_box()['y']; assert Y('#hinweis16') > Y('.bahn') and Y('#hinweis16') > Y('.dran'); p.click('[data-go=analyse]'); t = p.inner_text('.view.on'); assert 'eine Woche mit Plan' in t and '1 Wochen' not in t; fertig(a)
@test
def laeufe_tabelle(br):
    L = {f'l{i}': lauf(tage(9 * i), km=5 + i, dauer_s=(5 + i) * (400 - 5 * i), hf=140 + i, **({'notiz': 'Regen am See'} if i == 3 else {})) for i in range(12)}; L['ohne'] = {'datum': tage(1), 'typ': 'Long', 'dauer_s': 5000}
    a = App(br, leer(laeufe=L)); p = a.p; p.click('[data-go=analyse]'); p.click('.seg >> text=Läufe'); sp = lambda n: [x.strip() for x in p.locator(f'.ltab tbody tr td:nth-child({n})').all_inner_texts()]
    p.click('.ltab thead >> text=km'); gl(sp(4)[0], '16,00'); gl(sp(4)[-1], '–'); p.click('.ltab thead >> text=km'); gl((sp(4)[0], sp(4)[-1]), ('5,00', '–')); gl(p.evaluate('document.activeElement.dataset.sort'), 'km')
    p.click('.ltab thead >> text=Tempo'); gl(sp(6)[0], '5:45'); p.fill('#l-suche', 'see regen'); a.ruhe(); gl(p.locator('.ltab tbody tr').count(), 1); gl(p.evaluate('document.activeElement.id'), 'l-suche'); p.fill('#l-suche', ''); a.ruhe(); p.click('.lkopf >> text=Long Run'); gl(p.locator('.ltab tbody tr').count(), 1); fertig(a)
    p.set_viewport_size({'width': 412, 'height': 915}); a.ruhe(); p.click('.lkopf >> text=Alle'); p.select_option('#l-sort', 'km:ab'); assert '16,00' in p.locator('.view.on .list .row').first.inner_text(); fertig(a)
@test
def rennwoche_ist_nicht_vorbei(br):
    z = lambda D: {'z': {'name': 'T', 'datum': D, 'distanz_km': 21.0975, 'zielzeit_s': 5700}}; L = {'q': lauf(tage(5), typ='Qualität', intensitaet='Schwelle', kern='3×8', kern_pace_s=300, hf=160)}
    for D, soll, noch in (('2031-03-07', 'Rennwoche', '2Tage'), ('2031-03-05', 'Rennwoche', '0Tage'), ('2031-06-01', 'ambitioniert', '13Wochen'), ('2031-03-04', 'vorbei', '–')):
        a = App(br, leer(laeufe=L, ziele=z(D))); a.p.click('[data-go=ziel]'); t = a.p.inner_text('.zhero'); assert soll in t, (D, t); assert noch in t.replace('\n', '').replace(' ', ''), (D, t); fertig(a); a.ctx.close()
@test
def heute_zeigt_was_dran_ist(br):
    P = {MO: {'tage': {'mo': 'Schwelle 3×8 min', 'di': 'Gym Push', 'mi': 'Locker 45 min + Gym Pull', 'do': 'Frei'}, 'kurz': {'mo': 'Schwelle 50′', 'di': 'Push', 'mi': 'Locker 45′ + Pull', 'do': 'Frei'}, 'details': {'mi': '- ruhig\nZweck: Umfang'}}}
    a = App(br, leer(plan=P)); p = a.p; p.click('text=Ausblenden'); t = p.inner_text('.dran'); assert all(x in t for x in ('Heute dran', 'Locker 45 min', 'ruhig', 'Pull', 'Noch offen diese Woche', 'Schwelle', 'Push', 'Morgen', 'Frei')), t
    p.click('.dran .gchk'); a.ruhe(); gl(a.status(2), [True]); p.click('text=Diesen Lauf eintragen'); a.ruhe(); p.fill('#r-km', '7'); p.fill('#r-dauer', '46:00'); p.click('#f-run [type=submit]'); a.ruhe(); a.zu(); t = p.inner_text('.dran'); assert 'Heute erledigt' in t and '7,00 km' in t, t
    p.click('.dran .zk >> text=Schwelle'); a.ruhe(); assert 'Montag, 3. März' in p.inner_text('#s-tag-t'); a.zu(); p.click('.bl[data-tag="2031-03-04"] .ka'); a.ruhe(); assert 'Push' in p.inner_text('#tag-b h3'); a.zu()
    b = App(br, leer(plan={MO: {'tage': {'mi': 'Frei', 'fr': 'Locker 30 min'}, 'kurz': {'fr': 'Locker 30′'}}})); t = b.p.inner_text('.dran'); assert 'Als Nächstes am Freitag: Locker 30′' in t, t; c = App(br); assert 'Backup laden' in c.p.inner_text('.view.on'); fertig(a, b, c)
# ---- Befunde der unabhängigen Schlussprüfung ----
@test
def ausfall_zaehlt_kuenftig_nicht(br):
    a = App(br, leer(plan={MO: WO, '2031-03-10': WO}, laeufe={f'l{i}': lauf(tage(3 * i + 1)) for i in range(6)})); W = "w=>{const L=__lc.laeufeNachTag(__lc.runs()),W=__lc.wochenBild(w,L,__lc.ueblich(__lc.runs()));return [W.laufSoll,W.gymSoll,Math.round(W.min),W.kmSoll>0]}"
    gl(js(a, W, '2031-03-10'), [4, 3, 213, True]); js(a, "()=>{for(let i=10;i<17;i++){const D='2031-03-'+i;__lc.einheitenAm(D).filter(u=>u.art==='lauf').forEach(u=>__lc.falleAus(u.id,D,'krank'))}__lc.save();__lc.render()}"); gl(js(a, W, '2031-03-10'), [0, 3, 0, False]); fertig(a)
@test
def neuer_titel_aendert_den_namen(br):
    a = App(br, leer(plan={MO: {**WO, 'tage': {**WO['tage'], 'sa': 'Frei', 'do': 'Physiotermin 17 Uhr'}, 'kurz': {**WO['kurz'], 'sa': 'Frei', 'do': ''}}})); p = a.p; auf = lambda i: (a.auf(i), p.click('#tag-b >> text=/^Bearbeiten$/'), a.ruhe())
    auf(4); p.click('[data-chips=ltyp] >> text=Qualität'); p.fill('#u-titel', 'Schwelle 3×8 min'); p.fill('#u-min', '55'); p.click('#f-einheit [type=submit]'); a.ruhe(); u = a.ein(tag(4))[0]; gl((u['kurz'], u['typ']), ('Schwelle 55′', 'Qualität'))
    auf(6); p.fill('#u-titel', 'Long Run 95 min wellig'); p.click('#f-einheit [type=submit]'); a.ruhe(); gl(a.ein(tag(6))[0]['kurz'], 'Long Run 85–90′'); a.edit(sa='Dauerlauf 45 min'); gl([(u['art'], u.get('titel')) for u in a.ein(tag(5))], [('lauf', 'Dauerlauf 45 min')])
    p.click('[data-go=kalender]'); a.ruhe(); assert 'Physiotermin' in p.inner_text(f'.kt[data-tag="{tag(3)}"]') and 'Dauerlauf' in p.inner_text(f'.kt[data-tag="{tag(5)}"]'); fertig(a)
@test
def lange_notiz_und_viele_laeufe(br):
    a = App(br, leer(laeufe={**{f'm{i}': lauf(tage(i + 1), hf=150) for i in range(620)}, 'z': lauf(tage(0), typ='Long', ferse=1, notiz='https://beispiel.invalid/' + 'x' * 200)})); p = a.p; p.set_viewport_size({'width': 412, 'height': 915}); a.ruhe(); p.click('text=Ausblenden') if p.locator('text=Ausblenden').count() else None
    for b in ('heute', 'kalender', 'koerper', 'analyse'): p.click(f'[data-go={b}]'); a.ruhe(); w = p.evaluate('[document.documentElement.scrollWidth,innerWidth]'); assert w[0] <= w[1], (b, w)
    p.click('.seg >> text=Läufe'); assert p.locator('.view.on .row').count() < 300; p.select_option('#l-monat', tage(600)[:7]); p.wait_for_timeout(100); assert p.locator(f'[data-monat="{tage(600)[:7]}"]').count() == 1; p.set_viewport_size({'width': 1440, 'height': 900}); a.ruhe(); t = p.evaluate("()=>{const t=performance.now();__lc.render();return performance.now()-t}"); assert p.locator('.ltab tbody tr').count() >= 80; p.click('.ltab thead >> text=km'); fertig(a)
if __name__ == '__main__': laufe()
