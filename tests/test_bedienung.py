"""Bedienung ab Version 19: Dunkelmodus, Kontrast in beiden Darstellungen, Tastaturkürzel, Bewegung. Nur erfundene Daten.
Aufruf im Repo: python3 tests/test_bedienung.py"""
import os, re, sys
from test_modell import *
T.clear()
L = {f'l{i}': {'datum': str(dt.date(2031, 3, 4) - dt.timedelta(days=2 * i)), 'typ': ['Locker', 'Qualität', 'Long', 'Locker'][i % 4], 'km': 7 + i % 3, 'dauer_s': 2900 + 40 * i, 'hf': 148 + i % 4, 'hm': 40 * (i % 5), 'rpe': 3, 'ferse': i % 4, 'energie': ['gut', 'normal', 'schwer', 'kraftlos'][i % 4], 'schlaf': 'schlecht', 'magen': 'Probleme', 'strecke': 'Runde', 'notiz': 'Beispiel', 'beschwerden': [{'ort': 'Wade', 'wert': 1 + i % 3}] if i % 5 == 0 else [], **({'intensitaet': 'Schwelle', 'kern': '3×8 min', 'kern_pace_s': 300} if i % 4 == 1 else {})} for i in range(30)}
VOLL = leer(laeufe=L, plan={MO: WO, '2031-02-24': WO, '2031-03-10': WO}, ziele={'z': {'name': 'T', 'datum': '2031-06-01', 'distanz_km': 21.0975, 'zielzeit_s': 5700, 'rennplan': [{'name': 'A', 'von': 0, 'bis': 10, 'pace_s': 270, 'art': 'auf', 'hinweis': 'ruhig'}, {'name': 'B', 'von': 10, 'bis': 21.1, 'pace_s': 270, 'art': 'ab', 'hinweis': ''}], 'hoehe': [[0, 100], [10, 200], [21.1, 100]]}}, einst={'ernaehrung': {'groesse_cm': 180, 'gewicht_kg': 75, 'alter': 40, 'alltag': 1.35}})
KONTRAST = r"""()=>{const F=c=>{const m=c.match(/[\d.]+/g).map(Number);return c.startsWith('color(')?[m[0]*255,m[1]*255,m[2]*255,m[3]??1]:[m[0],m[1],m[2],m[3]??1]},
  mix=(o,u)=>[0,1,2].map(i=>o[i]*o[3]+u[i]*(1-o[3])).concat(1),lum=c=>{const l=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*l[0]+.7152*l[1]+.0722*l[2]},
  grund=e=>{const S=[];for(let x=e;x;x=x.parentElement){const b=F(getComputedStyle(x).backgroundColor);if(b[3]){S.push(b);if(b[3]===1)break}}let g=[255,255,255,1];S.reverse().forEach(b=>{g=mix(b,g)});return g},out=[];
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode,e=n.parentElement;if(!n.data.trim()||n.data==='!'||!e.getClientRects().length||e.closest('[disabled],option,script,style,#v-heute[data-himmel] .topbar .t'))continue;const s=getComputedStyle(e);if(s.visibility==='hidden')continue;let op=1;for(let x=e;x;x=x.parentElement)op*=+getComputedStyle(x).opacity;if(op<.99)continue;
    const svg=e.closest('svg'),g=grund(svg?svg.parentElement:e),c=mix(F(svg?s.fill:s.color),g),a=lum(c),b=lum(g),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),px=parseFloat(s.fontSize),gross=px>=24||(px>=18.66&&+s.fontWeight>=700);
    if(k<(gross?3:4.5))out.push([Math.round(k*100)/100,n.data.trim().slice(0,30),e.className&&e.className.baseVal!==undefined?'svg':e.className]);if(px<12.4&&!e.closest('.vh'))out.push(['klein',px,n.data.trim().slice(0,30)])}return out}"""

def dunkel(a, v='dunkel'): a.zu(); a.p.click('#nav-daten') if a.p.locator('#nav-daten:visible').count() else a.p.click('.view.on .datenbtn'); a.ruhe(); a.p.click(f'[data-chips=darstellung] [data-v={v}]'); a.p.click('#s-data [data-close]'); a.ruhe()
@test
def darstellung_gilt_je_geraet(br):
    a = App(br, VOLL, color_scheme='dark'); p = a.p; hat = lambda: p.evaluate("[document.documentElement.dataset.theme||'hell',document.querySelector('meta[name=theme-color]').content]"); gl(hat(), ['hell', '#C4DAE6'])   # bleibt hell, bis der Nutzer wählt
    dunkel(a, 'auto'); gl(hat(), ['dunkel', '#24384C']); p.emulate_media(color_scheme='light'); p.wait_for_function("!document.documentElement.dataset.theme||document.documentElement.dataset.theme==='hell'", timeout=3000); gl(hat()[0], 'hell'); dunkel(a); gl(hat()[0], 'dunkel'); a.neu(); gl(hat(), ['dunkel', '#24384C']); gl(a.st()['einst'], VOLL['einst']); assert 'darstellung' not in a.backup(); dunkel(a, 'hell'); gl(hat()[0], 'hell'); p.click('[data-go=kalender]'); gl(hat(), ['hell', '#F4EEEA']); fertig(a)
@test
def kontrast_und_schriftgroesse(br):
    for v in ('hell', 'dunkel'):
        for w in (412, 1440):
            a = App(br, VOLL, reduced_motion='reduce'); p = a.p; p.set_viewport_size({'width': w, 'height': 900}); a.ruhe(); p.click('text=Ausblenden'); dunkel(a, v); S = []
            def sieh(wo): S.extend([wo] + x for x in p.evaluate(KONTRAST))
            for b in ('heute', 'kalender', 'koerper', 'ziel', 'analyse'): p.click(f'[data-go={b}]'); a.ruhe(); [d.evaluate('e=>e.open=true') for d in p.locator('.view.on details').all()]; sieh(b)
            for t in ('Puls', 'Qualität', 'Long', 'Strecken', 'Läufe'): p.click(f'.view.on .seg >> text={t}'); sieh(t)
            p.click('[data-go=kalender]'); a.ruhe(); D = lambda i: p.click(f'#v-kalender .kt[data-tag="{tag(i)}"], #kl-{tag(i)}', position={'x': 20, 'y': 8})
            for i in (0, 1, 3): D(i); a.ruhe(); sieh('Tag'); a.zu()
            D(3); a.ruhe(); p.click('#tag-b >> text=Verschieben'); a.ruhe(); p.click('.mvd:not([disabled]) >> nth=2'); sieh('Verschieben'); p.click('#s-move [data-close]'); a.ruhe(); p.click('.view.on .laufneu'); a.ruhe(); p.click('#r-orte summary'); p.click('[data-chips=ferse] [data-v="0"]'); sieh('Lauf'); p.click('#s-run [data-close]'); p.click('text=Verwerfen'); a.ruhe()
            p.click('.datenbtn:visible'); a.ruhe(); sieh('Daten'); p.click('#s-data [data-close]'); a.ruhe(); p.set_viewport_size({'width': 857, 'height': 363}); a.ruhe(); p.click('[data-go=kalender]'); a.ruhe(); sieh('quer'); p.click('[aria-label="Nächste Woche"]'); a.ruhe(); sieh('quer später'); gl(S, [], f'{v} {w}'); fertig(a); a.ctx.close()
@test
def himmel_folgt_der_uhr(br):   # Auf- und Untergang für die Mitte Deutschlands, Sommerzeit eingerechnet
    a = App(br, VOLL, timezone_id='Europe/Berlin'); p = a.p; S = lambda *d: p.evaluate('d=>{const s=__lc.sonne(new Date(...d));return [s.auf,s.unter]}', list(d))
    for d, auf, unter in (((2026, 11, 26, 12), 8 + 24 / 60, 16 + 16 / 60), ((2027, 5, 21, 12), 5 + 4 / 60, 21 + 39 / 60), ((2027, 2, 20, 12), 6 + 22 / 60, 18 + 34 / 60)): x = S(*d); assert abs(x[0] - auf) < .14 and abs(x[1] - unter) < .14, (d, x)
    P = lambda h, m=0: p.evaluate('([h,m])=>__lc.himmelStand(new Date(2026,11,26,h,m)).phase', [h, m]); gl([P(0), P(7, 30), P(7, 45), P(9, 15), P(9, 30), P(15), P(15, 30), P(16, 45), P(17, 15), P(23, 59)], ['nacht', 'nacht', 'morgen', 'morgen', 'tag', 'tag', 'abend', 'abend', 'nacht', 'nacht']); fertig(a)
    a = App(br, VOLL, now=dt.datetime(2031, 3, 5, 16, 50)); p = a.p; ph = lambda: p.evaluate("document.querySelector('#v-heute').dataset.himmel||null"); mt = lambda: p.evaluate("document.querySelector('meta[name=theme-color]').content"); gl(ph(), 'tag'); p.clock.run_for(45 * 60000); gl((ph(), mt()), ('abend', '#432F75'))   # offen gelassen: wandert mit
    p.click('#nav-daten'); a.ruhe(); gl(p.get_attribute('[data-chips=himmel] [data-v=an]', 'aria-pressed'), 'true'); p.click('[data-chips=himmel] [data-v=aus]'); p.click('#s-data [data-close]'); a.ruhe(); gl((ph(), mt(), p.locator('.himmel').count()), (None, '#F4EEEA', 0)); a.neu(); gl((ph(), mt()), (None, '#F4EEEA')); assert 'himmel' not in a.backup()
    p.click('#nav-daten'); a.ruhe(); p.click('[data-chips=himmel] [data-v=an]'); p.click('#s-data [data-close]'); a.ruhe(); gl(ph(), 'abend'); fertig(a)
@test
def himmel_ist_lesbar(br):   # Titel und Datum gegen den Verlauf an ihrer Stelle, in allen Phasen, beiden Darstellungen und mit umbrochenem Kopf
    for now in (dt.datetime(2031, 3, 5, 12), dt.datetime(2031, 9, 24, 12)):
        for w in (320, 412, 857, 1440):
            a = App(br, VOLL, now=now); p = a.p; p.set_viewport_size({'width': w, 'height': 363 if w == 857 else 900}); a.ruhe()
            for thema in ('', 'dunkel'):
                for f in ('morgen', 'tag', 'abend', 'nacht'):
                    X = p.evaluate("""([t,f])=>{if(t)document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;const v=document.querySelector('#v-heute');v.dataset.himmel=f;const el=v.querySelector('.himmel'),H=el.getBoundingClientRect(),cs=getComputedStyle(v),F=n=>{const c=cs.getPropertyValue(n).trim();return [1,3,5].map(i=>parseInt(c.substr(i,2),16))},h=[F('--h1'),F('--h2'),F('--h3')],S=[0,H.height-100,H.height-58],
                      lum=c=>{const l=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*l[0]+.7152*l[1]+.0722*l[2]},am=y=>{y=Math.max(0,Math.min(S[2],y));const i=y<S[1]?0:1,k=(y-S[i])/(S[i+1]-S[i]);return h[i].map((v,n)=>v+(h[i+1][n]-v)*k)};
                      const bahn=v.querySelector('.bahn').getBoundingClientRect();return [...v.querySelectorAll('.topbar .t>*')].flatMap(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e).color.match(/[\\d.]+/g).map(Number).slice(0,3),px=parseFloat(getComputedStyle(e).fontSize);return [r.top,r.bottom].map(y=>{const a=lum(c),b=lum(am(y-H.top));return [(Math.max(a,b)+.05)/(Math.min(a,b)+.05),px>=24?3:4.5,e.tagName]})}).concat([[H.bottom-bahn.top,49,'reicht hinter die Bahn'],[bahn.top-v.querySelector('.topbar .t').getBoundingClientRect().bottom,30,'Platz für den Horizont']])}""", [thema, f])
                    gl([x for x in X if x[0] < x[1]], [], f'{w} {thema} {f}')
            fertig(a); a.ctx.close()
@test
def tastaturkuerzel(br):
    a = App(br, VOLL); p = a.p; on = lambda: p.evaluate("document.querySelector('.view.on').id"); t = lambda k: (p.keyboard.press(k), a.ruhe())
    t('2'); gl(on(), 'v-kalender'); t('m'); assert 'März 2031' in p.inner_text('.view.on .topbar'); t('k'); assert 'April 2031' in p.inner_text('.view.on .topbar'); t('t'); t('w'); gl(p.locator('#v-kalender .kt').count(), 7); t('s'); gl(p.locator('#v-kalender .kt').count(), 42)
    t('n'); assert p.locator('#s-run[open]').count(); p.fill('#r-notiz', ''); p.focus('#r-notiz'); t('3'); gl((on(), p.input_value('#r-notiz')), ('v-kalender', '3')); p.click('#s-run [data-close]'); p.click('text=Verwerfen'); a.ruhe()
    t('3'); p.click('.seg >> text=Läufe'); t('/'); gl(p.evaluate('document.activeElement.id'), 'l-suche'); p.keyboard.type('5n'); gl((on(), p.input_value('#l-suche')), ('v-analyse', '5n')); p.evaluate('document.activeElement.blur()'); t('?'); assert p.locator('#s-kuerzel[open]').count(); t('1'); gl(on(), 'v-analyse'); p.keyboard.press('Escape'); a.ruhe(); p.keyboard.press('Control+1'); gl(on(), 'v-analyse'); t('1'); gl(on(), 'v-heute'); gl(p.title(), 'Heute · Lauf-Cockpit'); fertig(a)
@test
def nur_mit_tastatur(br):   # Einheit öffnen, verschieben und zurücknehmen ohne Maus
    a = App(br, leer(plan={MO: WO})); p = a.p; t = lambda *K: [(p.keyboard.press(k), a.ruhe()) for k in K]
    def zu(text):
        for _ in range(60):
            if p.evaluate("(document.activeElement.getAttribute('aria-label')||document.activeElement.textContent).trim()").startswith(text): return
            p.keyboard.press('Tab')
        raise AssertionError('nicht erreichbar: ' + text)
    t('2'); p.focus('.kt[tabindex="0"]'); t('ArrowRight', 'ArrowRight', 'Enter'); assert 'Freitag, 7.' in p.inner_text('#s-tag-t'); zu('Verschieben'); t('Enter'); zu('Mittwoch, 12.'); t('Enter'); gl(p.evaluate("document.activeElement.getAttribute('aria-pressed')"), 'true'); zu('Verschieben'); t('Enter'); gl([u['kurz'] for u in a.ein('2031-03-12')], ['Locker 40′']); a.zu(); zu('Rückgängig'); t('Enter'); gl([u['kurz'] for u in a.ein(tag(4))], ['Locker 40′']); fertig(a)
@test
def weniger_bewegung(br):
    a = App(br, VOLL, reduced_motion='reduce'); p = a.p; p.click('text=Ausblenden')
    for b in ('kalender', 'analyse', 'koerper', 'ziel', 'heute'): p.click(f'[data-go={b}]'); gl(p.evaluate("document.getAnimations().filter(x=>x.playState==='running'&&!(x instanceof CSSTransition)).length"), 0, b)
    b = App(br, VOLL); q = b.p; q.click('[data-go=kalender]'); assert q.evaluate("document.getAnimations().some(x=>x.animationName==='balken')"); b.haken(2); gl(b.status(2), [True]); fertig(a, b)
@test
def dateinamen_ohne_werbeblocker_muster(br):   # Version 18 und 19 blieben mit uBlock Origin leer: EasyPrivacy sperrt jede Datei namens /analyse.js
    V = re.compile(r'^(analy[sz]e|analy[sz]er|analytics?|stat(s|istics?|istik)?|track(er|ing)?|tag(s|manager)?|pixel|beacon|count(er)?|log(ger|ging)?|metri(cs?|ka)|telemetry|event(s)?|collect|hit(s)?|visit(s|or)?|insight(s)?|ad(s|vert)?|banner|werbung|popup|sponsor|affiliate|promo|cookie(s)?|consent|fingerprint|report(ing)?)([-_.].*)?$')
    gl([f for w, _, fs in os.walk(ROOT) if '.git' not in w for f in fs if f.endswith(('.js', '.css')) and V.match(f)], [])
@test
def startfehler_statt_leerer_seite(br):
    a = App(br, VOLL); gl(a.p.locator('#startfehler').count(), 0); a.ctx.close()
    c = br.new_context(viewport={'width': 412, 'height': 915}, service_workers='block'); p = c.new_page(); p.route('**/js/ui/auswertung.js', lambda r: r.abort()); p.goto(NEU)
    p.wait_for_selector('#startfehler', timeout=6000); assert 'konnte nicht starten' in p.inner_text('#startfehler'); p.unroute('**/js/ui/auswertung.js'); p.click('#startfehler button'); p.wait_for_selector('.view.on h1'); gl(p.locator('#startfehler').count(), 0); c.close()
if __name__ == '__main__': laufe()
