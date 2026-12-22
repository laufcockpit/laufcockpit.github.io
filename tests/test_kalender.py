"""Kalender ab Version 17: Verschieben, Tauschen, Anlegen, Ausfall, Eintragen aus dem Plan, Zurücknehmen, dazu Abgleich und Backup
mit verschobenen Einheiten. Nur erfundene Daten. Aufruf im Repo: python3 tests/test_kalender.py   (BREITE=1280 prüft mit Detailspalte)"""
import sys
from test_modell import *   # Hilfen: App, Cloud, paar, leer, WO, MO, tag, gl, fertig, V16, laufe
T.clear()
def namen(a, i): return [u.get('kurz') or u.get('titel') for u in a.ein(tag(i))]
def alles(a, n=21): return a.p.evaluate('([m,n])=>{const o={};for(let i=-7;i<n;i++){const D=new Date(Date.parse(m)+i*864e5).toISOString().slice(0,10),U=__lc.einheitenAm(D);if(U.length)o[D]=U.map(u=>[u.art,u.titel,u.kurz,u.details,u.status,u.grund,__lc.istErledigt(u)].map(x=>x??null))}return o}', [MO, n])
def chip(i, was): return f'.kt[data-tag="{tag(i)}"] .ez:has-text("{was}")'
def auf(a, i, was): a.zu(); a.p.click('[data-go=kalender]'); a.ruhe(); a.p.click(chip(i, was)); a.ruhe()
def schieb(a, i, was, nach, wie='Verschieben'): auf(a, i, was); a.p.click('#tag-b >> text=Verschieben'); a.ruhe(); a.p.click(f'.mvd[aria-label*=" {int(tag(nach)[8:])}. "]'); a.p.click(f'#mv-f >> text={wie}'); a.ruhe(); a.zu()

@test
def verschieben_und_zurueck(br):
    a = App(br, leer(plan={MO: WO})); vor = alles(a); schieb(a, 3, 'Locker', 5, 'Zusätzlich')
    gl(namen(a, 3), ['Push']); gl(namen(a, 5), ['Locker 30′', 'Pull']); assert 'Rückgängig' in a.p.inner_text('#toast'); a.neu(); gl(namen(a, 5), ['Locker 30′', 'Pull'])
    schieb(a, 4, 'Locker', 6, 'Tauschen'); gl((namen(a, 4), namen(a, 6)), (['Long Run 85–90′'], ['Locker 40′'])); a.p.click('.tlink'); a.ruhe(); gl((namen(a, 4), namen(a, 6)), (['Locker 40′'], ['Long Run 85–90′']))
    schieb(a, 5, 'Locker', 3, 'Zusätzlich'); gl({k: sorted(map(str, v)) for k, v in alles(a).items()}, {k: sorted(map(str, v)) for k, v in vor.items()}); gl(a.st()['plan'], {MO: WO}); fertig(a)
@test
def ruhetag_wandert_mit(br):
    a = App(br, leer(plan={MO: {'tage': {'fr': 'Locker 40 min', 'sa': 'Frei', 'so': 'Long Run'}, 'kurz': {'fr': 'Locker 40′', 'sa': 'Frei', 'so': 'Long Run 90′'}}})); schieb(a, 4, 'Locker', 5)
    gl((namen(a, 4), namen(a, 5)), (['Frei'], ['Locker 40′'])); a.p.click('.tlink'); a.ruhe(); gl((namen(a, 4), namen(a, 5)), (['Locker 40′'], ['Frei'])); fertig(a)
@test
def haken_haengt_an_der_einheit(br):   # Haken bleibt an der verschobenen Einheit, eine neue gleichnamige bekommt ihn nicht
    a = App(br, leer(plan={MO: {'tage': {'mo': 'Gym Push', 'mi': 'Locker 30 min'}, 'kurz': {'mo': 'Push', 'mi': 'Locker 30′'}}})); schieb(a, 0, 'Push', 3); a.p.clock.run_for(86400000); a.ruhe(); a.haken(3); gl(a.status(3), [True])
    a.imp({'plan': {MO: {'tage': {'mo': 'Gym Push'}, 'kurz': {'mo': 'Push'}}}}, ok=False); assert 'verschoben und bleibt dort: Push am Do' in a.p.inner_text('#i-list'); a.p.click('text=Aus dem Code'); a.p.click('#i-apply'); a.ruhe()
    gl((a.status(0), a.status(3)), ([False], [True])); a.haken(0); gl((a.status(0), a.status(3)), ([True], [True])); a.haken(3); gl((a.status(0), a.status(3)), ([True], [False])); fertig(a)
@test
def import_nach_verschieben(br):   # gefragt wird an beiden Tagen; ein Code für einen anderen Tag ändert nichts daran
    a = App(br, leer(plan={MO: WO})); schieb(a, 3, 'Locker', 4, 'Zusätzlich'); neu = {'plan': {MO: {'tage': {'do': 'Locker 50 min', 'fr': 'Schwelle'}, 'kurz': {'do': 'Locker 50′', 'fr': 'Schwelle 60′'}}}}
    a.imp(neu, ok=False); gl(a.p.inner_text('#i-apply'), 'Erst wählen: Do, Fr'); a.p.locator('.vt', has_text='Fr 7.3').get_by_text('Aus dem Code').click(); a.p.locator('.vt', has_text='Do 6.3').get_by_text('Bisherige behalten').click(); a.p.click('#i-apply'); a.ruhe()
    gl((namen(a, 3), namen(a, 4)), (['Push'], ['Schwelle 60′'])); a.imp({'plan': {MO: {'tage': {'di': 'Frei'}}}}); gl((namen(a, 3), namen(a, 4)), (['Push'], ['Schwelle 60′']))
    b = App(br, leer(plan={MO: WO})); schieb(b, 3, 'Locker', 4, 'Zusätzlich'); b.imp({'plan': {MO: {'tage': {'do': 'Frei'}}}}, ok=False); b.p.click('text=Aus dem Code'); b.p.click('#i-apply'); b.ruhe(); gl((namen(b, 3), sorted(namen(b, 4))), (['Frei'], ['Locker 30′', 'Locker 40′']))
    b.imp({'plan': {MO: {'tage': {'fr': 'Gym Pull'}}}}, ok=False); gl(b.p.inner_text('#i-apply'), 'Erst wählen: Fr'); fertig(a, b)
@test
def anlegen_aendern_loeschen(br):
    a = App(br, leer(plan={MO: WO})); p = a.p; vor = alles(a); a.auf(0); p.click('.eneu >> text=/^(Geplanter )?Lauf$/'); a.ruhe(); p.click('#f-einheit [type=submit]'); assert p.inner_text('#u-err')
    p.fill('#u-titel', 'Regeneration locker'); p.fill('#u-min', '25'); p.click('#f-einheit [type=submit]'); a.ruhe(); gl([(u['art'], u['kurz'], u['soll']) for u in a.ein(tag(0))], [('lauf', 'Regeneration 25′', {'min': 25})])   # der Ruhetag entfällt
    p.click('.tlink'); a.ruhe(); gl(alles(a), vor)
    auf(a, 6, 'Long Run'); p.click('#tag-b >> text=/^Bearbeiten$/'); a.ruhe(); p.fill('#u-details', 'Wellig'); p.click('#f-einheit [type=submit]'); a.ruhe(); u = a.ein(tag(6))[0]; gl((u['kurz'], u['titel'], u['details'], u['soll']), ('Long Run 85–90′', 'Long Run 90 min', 'Wellig', {'min': 87.5}))
    auf(a, 6, 'Long Run'); p.click('#tag-b >> text=/^Bearbeiten$/'); a.ruhe(); p.fill('#u-min', '100'); p.click('#f-einheit [type=submit]'); a.ruhe(); gl(a.ein(tag(6))[0]['kurz'], 'Long Run 100′')
    auf(a, 3, 'Push'); p.click('#tag-b >> text=/^Bearbeiten$/'); a.ruhe(); p.click('#u-del'); a.ruhe(); gl(namen(a, 3), ['Locker 30′']); a.neu(); gl(namen(a, 3), ['Locker 30′']); p.click('[data-go=heute]'); fertig(a)
@test
def ausfall_mit_grund(br):
    a = App(br, leer(plan={MO: WO})); p = a.p; auf(a, 1, 'Schwelle'); p.click('.ausfall summary'); p.click('text=krank'); a.ruhe(); u = a.ein(tag(1))[0]; gl((u['status'], u['grund']), ('entfallen', 'krank')); a.zu(); assert 'entfiel' in p.inner_text(f'.kt[data-tag="{tag(1)}"]')
    a.edit(d_di='neue Details'); gl(a.ein(tag(1))[0].get('grund'), 'krank'); a.edit(di='Schwelle 3×9 min'); gl(a.ein(tag(1))[0].get('grund'), 'krank')
    t = a.backup(); b = App(br, leer(plan={MO: WO})); b.laden(t); gl(b.ein(tag(1))[0].get('grund'), 'krank'); auf(a, 1, 'Schwelle'); p.click('text=Doch nicht entfallen'); a.ruhe(); gl(a.ein(tag(1))[0].get('status'), None); fertig(a, b)
@test
def lauf_aus_dem_plan(br):
    d = leer(plan={MO: WO}); a = App(br, d); p = a.p; auf(a, 1, 'Schwelle'); p.click('text=Lauf nachtragen'); a.ruhe()
    gl(p.evaluate("[document.querySelector('#r-datum').value,...['typ','intensitaet','ort'].map(n=>document.querySelector(`#f-run [data-chips=${n}] [aria-pressed=true]`).dataset.v),document.querySelector('#r-kern').value]"), [tag(1), 'Qualität', 'Schwelle', 'draußen', '3×8 min'])
    p.fill('#r-km', '9'); p.fill('#r-dauer', '50:00'); assert '5:33 /km' in p.inner_text('#r-hint'); p.click('#f-run [type=submit]'); a.ruhe(); a.zu(); assert '9,0' in p.inner_text(chip(1, 'Schwelle')); assert p.locator(chip(1, 'Schwelle')).get_attribute('class').count('erledigt')
    b = App(br, d); q = b.p; auf(b, 1, 'Schwelle'); q.click('text=Lauf nachtragen'); b.ruhe(); q.fill('#r-datum', tag(0)); q.fill('#r-km', '9'); q.fill('#r-dauer', '50:00'); q.click('#f-run [type=submit]'); b.ruhe(); gl((namen(b, 0), namen(b, 1)), (['Frei', 'Schwelle 55′'][1:], ['Frei']))   # am Vortag gelaufen: Einheit wandert mit, Ruhetag rückt nach
    c = App(br, leer(laeufe={f'r{i}': {'datum': f'2031-02-{10+i}', 'typ': 'Locker', 'km': 7, 'dauer_s': 2700} for i in range(5)})); c.p.click('.view.on .laufneu'); c.p.fill('#r-km', '70'); c.p.fill('#r-dauer', '4:30:00'); assert 'schneller als sonst' in c.p.inner_text('#r-hint'); fertig(a, b, c)
@test
def ziehen_mit_der_maus(br):
    a = App(br, leer(plan={MO: WO})); p = a.p; p.click('[data-go=kalender]'); a.ruhe(); vor = alles(a)
    def zieh(i, was, D, esc=False):
        x = p.locator(chip(i, was)).bounding_box(); z = p.locator(f'.kt[data-tag="{D}"]').bounding_box(); p.mouse.move(x['x'] + 20, x['y'] + 8); p.mouse.down(); p.mouse.move(x['x'] + 40, x['y'] + 12); p.mouse.move(z['x'] + 30, z['y'] + 60, steps=4)
        if esc: p.keyboard.press('Escape')
        p.mouse.up(); p.clock.run_for(400); a.ruhe()
    zieh(4, 'Locker', '2031-03-12', esc=True); gl(alles(a), vor); zieh(4, 'Locker', '2031-02-25'); gl(alles(a), vor); assert not p.locator('dialog[open]').count()   # Vergangenheit nimmt nichts an
    zieh(4, 'Locker', '2031-03-12'); gl(a.ein('2031-03-12')[0]['kurz'], 'Locker 40′'); gl(a.ein(tag(4)), []); assert not p.locator('.geist').count()
    zieh(6, 'Long Run', '2031-03-12'); assert 'Tauschen oder zusätzlich' in p.inner_text('#mv-b'); p.click('#mv-f >> text=Tauschen'); a.ruhe(); gl((a.ein('2031-03-12')[0]['kurz'], namen(a, 6)), ('Long Run 85–90′', ['Locker 40′'])); fertig(a)
@test
def hinweis_beim_verschieben(br):
    a = App(br, leer(plan={MO: WO})); H = lambda i, k, j: a.p.evaluate('([v,k,n])=>{const u=__lc.einheitenAm(v).find(x=>x.kurz===k);return __lc.hinweise([{u,nach:n}],new Map())}', [tag(i), k, tag(j)])
    gl(H(2, 'Beine', 4), []); gl(len(H(2, 'Beine', 5)), 1); assert '48 Stunden' in H(2, 'Beine', 5)[0]; assert 'direkt aufeinander' in H(1, 'Schwelle 55′', 5)[0]; gl(H(5, 'Pull', 6), []); gl(H(4, 'Locker 40′', 5), []); fertig(a)
@test
def zwei_geraete_verschieben(br):
    a, b = paar(br, leer(plan={MO: WO})); schieb(a, 3, 'Locker', 5, 'Zusätzlich'); b.haken(2); b.edit(mi='Gym Beine schwer'); a.sync(); b.sync(); a.sync()
    for x in (a, b): gl((namen(x, 3), namen(x, 5), x.tg('mi'), x.status(2)), (['Push'], ['Locker 30′', 'Pull'], 'Gym Beine schwer', [True]))
    schieb(a, 4, 'Locker', 6, 'Tauschen'); b.p.clock.run_for(60000); schieb(b, 4, 'Locker', 3, 'Zusätzlich'); a.sync(); b.sync(); a.sync(); gl(alles(a), alles(b)); X = [n for i in range(7) for n in namen(a, i)]; gl(sorted(X), sorted(['Frei', 'Schwelle 55′', 'Beine', 'Push', 'Locker 30′', 'Pull', 'Locker 40′', 'Long Run 85–90′'])); fertig(a, b)
@test
def alte_versionen_im_abgleich(br):   # Geräte mit Version 15 und 16 reichen Verschobenes unverändert durch
    for alt in (ALT, V16):
        c = Cloud(); d = leer(plan={MO: WO}); a, b = App(br, d, cloud=c), App(br, d, url=alt, cloud=c); a.sync(); b.sync(); schieb(a, 3, 'Locker', 5, 'Zusätzlich'); auf(a, 1, 'Schwelle'); a.p.click('.ausfall summary'); a.p.click('text=müde'); a.ruhe(); a.zu(); vor = alles(a); a.sync(); b.sync(); b.haken(2); b.edit(fr='Locker alt', kz_fr='Locker 20′'); b.sync(); a.sync()
        jetzt = alles(a); gl({k: v for k, v in jetzt.items() if k not in (tag(2), tag(4))}, {k: v for k, v in vor.items() if k not in (tag(2), tag(4))}, alt); gl((namen(a, 4), a.status(2)), (['Locker 20′'], [True])); fertig(a, b)
@test
def backup_mit_verschobenem(br):
    a = App(br, leer(plan={MO: WO, '2031-03-10': WO})); schieb(a, 3, 'Locker', 5, 'Zusätzlich'); schieb(a, 6, 'Long Run', 8, 'Tauschen'); a.haken(2); t = a.backup(); soll = alles(a)
    n = App(br, leer()); n.laden(t); gl(alles(n), soll, 'leeres Gerät'); n.neu(); gl(alles(n), soll)
    g = App(br, leer(plan={MO: WO, '2031-03-10': WO})); g.laden(t); gl(alles(g), soll, 'gleicher Plan'); g.laden(t, ok=False); gl(g.p.inner_text('#i-apply'), 'Nichts zu übernehmen')
    e = App(br, leer(plan={MO: WO, '2031-03-10': WO})); schieb(e, 3, 'Locker', 4, 'Zusätzlich'); vor = alles(e); e.laden(t, ok=False); [x.click() for x in e.p.get_by_text('Bisherige behalten').all()]; x = e.p.inner_text('#i-apply'); assert 'Erst' not in x, x; e.p.click('#i-apply') if not e.p.is_disabled('#i-apply') else None; e.ruhe(); gl(alles(e), {**vor, tag(2): soll[tag(2)]}, 'alles behalten') ; fertig(a, n, g, e)
@test
def zufall_backup_und_abgleich(br):   # beliebige Änderungen: nichts geht verloren, nichts verdoppelt sich
    JS = """([seed,n,D])=>{let s=seed;const r=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff,w=(a)=>a[Math.floor(r()*a.length)];let lief=0;
      for(let k=0;k<n;k++){const von=w(D),U=__lc.einheitenAm(von),was=r();if(!U.length&&was<.9)continue;const u=U.length?w(U):null;
        if(was<.55){const nach=w(D),da=__lc.einheitenAm(nach).filter(x=>x.art!=='ruhe'),t=r()<.4?da.map(x=>x.id):[];const vor=JSON.stringify(D.map(d=>__lc.einheitenAm(d))),z=__lc.verschiebe(u.id,von,nach,t);if(z&&r()<.2){if(!z())throw Error('zurück');if(JSON.stringify(D.map(d=>__lc.einheitenAm(d).map(x=>[x.id,x.datum,x.titel])))!==JSON.stringify(JSON.parse(vor).map(X=>X.map(x=>[x.id,x.datum,x.titel]))))throw Error('Rückweg ungleich');}}
        else if(was<.65)__lc.aendere(u.id,von,{art:u.art,typ:u.typ,titel:'T'+seed+'-'+k,kurz:'N'+seed+k});
        else if(was<.72)__lc.falleAus(u.id,von,'krank');
        else if(was<.78)__lc.entferne(u.id,von);
        else if(was<.88)__lc.setzeTag(von,{t:'E'+k+' + Gym Push',z:'E'+k+' 30′ + Push',d:''},{eigen:true});
        else if(was<.94)__lc.setzeTag(von,{t:'C'+k,z:'',d:''},{eigen:false,satz:new Date(Date.now()+k).toISOString()});
        else __lc.lege(von,{art:'lauf',typ:'Locker',titel:'Neu '+k,kurz:'Neu'+k});
        lief++;}
      __lc.save();return lief}"""
    BILD = "D=>D.map(d=>__lc.einheitenAm(d).map(u=>[u.titel||'',u.kurz||'',u.status||'',u.grund||''].join('|')).sort())"
    EINMAL = "D=>{const ids=D.flatMap(d=>__lc.einheitenAm(d).map(u=>u.id)),alle=Object.entries(__lc.store.einst).filter(([k,u])=>/^u-/.test(k)&&!u.weg).map(([k])=>k);return {doppelt:ids.length-new Set(ids).size,fehlt:alle.filter(k=>!ids.includes(k))}}"
    LADE = "([t,wahl])=>{const d=JSON.parse(t),L=(x)=>Object.entries(x).map(([id,r])=>({...r,id})),{items}=__lc.buildImport({laeufe:L(d.laeufe),ziele:L(d.ziele),plan:d.plan,einst:d.einst},true);items.forEach(i=>(i.days||[]).forEach(x=>{if(!x.wahl||wahl==='mein')x.wahl=wahl}));if(__lc.wendeAn(items)==null)throw Error('Stand');__lc.save()}"
    EXP = "()=>JSON.stringify({laeufe:__lc.store.laeufe,ziele:__lc.store.ziele,plan:__lc.store.plan,einst:__lc.store.einst})"
    D = [tag(i) for i in range(14)]; pl = {MO: WO, '2031-03-10': WO}
    for seed in range(1, 41):
        A = App(br, leer(plan=pl)); A.p.evaluate(JS, [seed, 12, D]); e = A.p.evaluate(EINMAL, D); gl(e['doppelt'], 0, str(seed)); soll = A.p.evaluate(BILD, D); t = A.p.evaluate(EXP)
        N = App(br, leer()); N.p.evaluate(LADE, [t, 'code']); gl(N.p.evaluate(BILD, D), soll, f'{seed} leer')
        G = App(br, leer(plan=pl)); G.p.evaluate(JS, [seed + 100, 8, D]); vor = G.p.evaluate(BILD, D); G2 = App(br, G.st())
        G.p.evaluate(LADE, [t, 'code']); ist = G.p.evaluate(BILD, D)
        for i, d in enumerate(D):   # im Backup geleerte Tage bleiben stehen (Regel „Ohne Inhalt bleibt“), alle anderen sind wie im Backup
            if soll[i]: gl(ist[i], soll[i], f'{seed} {d} Backup')
        gl(G.p.evaluate(EINMAL, D)['doppelt'], 0); G2.p.evaluate(LADE, [t, 'mein']); jetzt = G2.p.evaluate(BILD, D)
        for i, d in enumerate(D): gl(jetzt[i], vor[i], f'{seed} {d} behalten')
        fertig(A, N, G, G2); [x.ctx.close() for x in (A, N, G, G2)]
    for seed in range(200, 208):
        X = paar(br, leer(plan=pl))
        for k in range(3):
            for j, x in enumerate(X): x.p.clock.run_for(3000 * (j + 1)); x.p.evaluate(JS, [seed + 10 * k + j, 4, D])
            jetzt = max(y.p.evaluate('Date.now()') for y in X) + 5000; [y.p.clock.run_for(jetzt - y.p.evaluate('Date.now()')) for y in X]
            if k != 1: [y.sync() for y in X]
        X[0].sync(); X[1].sync(); X[0].sync(); gl(X[0].p.evaluate(BILD, D), X[1].p.evaluate(BILD, D), str(seed)); gl(X[0].p.evaluate(EINMAL, D)['doppelt'], 0); fertig(*X); [y.ctx.close() for y in X]
@test
def zurueck_taste(br):
    a = App(br, leer(plan={MO: WO})); p = a.p; on = lambda: p.evaluate("document.querySelector('.view.on').id"); zur = lambda: (p.evaluate('history.back()'), p.wait_for_timeout(150), a.ruhe())
    p.click('[data-go=kalender]'); p.click('[data-go=ziel]'); a.auf(3); assert p.locator('#s-tag[open]').count(); zur(); assert not p.locator('#s-tag[open]').count(); gl(on(), 'v-kalender'); zur(); gl(on(), 'v-heute')
    p.click('[data-go=ziel]'); p.click('[data-go=heute]'); assert p.url.startswith(NEU); zur(); assert 'manifest' in p.url, p.url; fertig(a)   # von „Heute“ führt Zurück aus der App hinaus
@test
def fokus_bleibt(br):
    a = App(br, leer(plan={MO: WO})); p = a.p; p.click('[data-go=kalender]'); p.focus(f'.kt[data-tag="{tag(2)}"]'); p.evaluate('__lc.render()'); fk = lambda: p.evaluate('document.activeElement.dataset.tag'); gl(fk(), tag(2))
    for t, D in (('ArrowRight', tag(3)), ('ArrowDown', tag(10)), ('ArrowUp', tag(3)), ('ArrowUp', '2031-02-27'), ('ArrowUp', '2031-02-20'), ('ArrowUp', '2031-02-13'), ('ArrowUp', '2031-02-06')): p.keyboard.press(t); gl(fk(), D, t)
    p.keyboard.press('Enter'); a.ruhe(); assert 'Donnerstag, 6. Februar' in p.inner_text('#s-tag-t'); p.keyboard.press('Escape'); a.ruhe(); gl(fk(), '2031-02-06'); fertig(a)
@test
def handy_und_drehen(br):
    a = App(br, leer(plan={MO: WO, '2031-03-10': WO}), is_mobile=True, has_touch=True); p = a.p
    def passt(was):
        x = p.evaluate('[document.documentElement.scrollWidth,innerWidth]'); assert x[0] <= x[1], (was, x)
    for w, h in ((412, 915), (360, 640), (600, 900), (915, 412), (640, 360), (1024, 768), (768, 1024), (1440, 960), (3440, 1300)):
        p.set_viewport_size({'width': w, 'height': h}); a.ruhe()
        for v in ('heute', 'kalender', 'analyse', 'koerper', 'ziel'): p.click(f'[data-go={v}]'); a.ruhe(); passt((w, h, v)); assert p.evaluate("()=>{const a=document.querySelector('.view.on .topbar h1').getBoundingClientRect(),b=document.querySelector('.view.on .topbar .tr').getBoundingClientRect();return a.right<=b.left+1||a.bottom<=b.top+1}"), ('Kopfzeile', w, h, v); assert not [b for b in p.evaluate("[...document.querySelectorAll('.nav button')].filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();return [r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth,b.textContent]})") if not b[0]], (w, h)
    p.set_viewport_size({'width': 412, 'height': 915}); a.ruhe(); p.click('[data-go=kalender]'); p.click('.mt[data-tag="2031-03-12"]'); a.ruhe(); assert p.locator('#kl-2031-03-12.wahl').count()
    p.set_viewport_size({'width': 915, 'height': 412}); a.ruhe(); b = p.locator('.qw .bl[data-tag="2031-03-12"].wahl').bounding_box(); assert b and b['y'] >= 0 and b['y'] + b['height'] <= 412, b
    p.set_viewport_size({'width': 412, 'height': 915}); a.ruhe(); assert p.locator('#kl-2031-03-12.wahl').count(); fertig(a)
@test
def spalte_wechselt_die_breite(br):   # Eingaben überstehen den Wechsel zwischen Detailspalte und Dialog
    a = App(br, leer(plan={MO: WO})); p = a.p; p.set_viewport_size({'width': 1400, 'height': 900}); a.ruhe(); p.click('.view.on .laufneu'); p.fill('#r-km', '7'); p.set_viewport_size({'width': 900, 'height': 900}); a.ruhe(); gl(p.input_value('#r-km'), '7'); assert p.evaluate("document.querySelector('#s-run').matches(':modal')")
    p.set_viewport_size({'width': 1400, 'height': 900}); a.ruhe(); gl(p.input_value('#r-km'), '7'); assert not p.evaluate("document.querySelector('#s-run').matches(':modal')"); p.keyboard.press('Escape'); a.ruhe(); assert p.locator('#s-run .ask').count(); fertig(a)
# ---- Befunde der unabhängigen Prüfung zu Etappe 3 ----
@test
def eingaben_neben_der_spalte(br):   # Detailspalte sperrt den Bereich nicht: jeder andere Bogen fragt erst nach
    a = App(br, leer(plan={MO: WO}, laeufe={'x': {'datum': '2031-03-04', 'typ': 'Locker', 'km': 5, 'dauer_s': 1800}}, ziele={'z': {'name': 'T', 'datum': '2031-05-04', 'distanz_km': 10, 'zielzeit_s': 3000}})); p = a.p; p.set_viewport_size({'width': 1400, 'height': 900}); a.ruhe()
    for bereich, knopf in (('kalender', '.kt >> nth=8'), ('kalender', '.ksb >> nth=3'), ('ziel', 'text=Wettkampf bearbeiten'), ('koerper', 'text=/Ernährung (bearbeiten|einrichten)/ >> nth=0'), ('analyse', '.view.on .ltab tbody tr >> nth=0'), ('ziel', '#nav-daten')):
        p.click(f'[data-go={bereich}]'); a.ruhe()
        if bereich == 'analyse': p.click('.seg >> text=Läufe')
        if p.locator('.view.on .laufneu').count(): p.click('.view.on .laufneu')
        else: p.click('[data-go=heute]'); p.click('.view.on .laufneu'); p.evaluate("()=>{document.querySelector('#v-heute').classList.remove('on');document.querySelector('#v-ziel').classList.add('on')}")
        a.ruhe(); p.fill('#r-km', '7'); p.click(('.view.on >> ' if not knopf.startswith(('#', '.view')) else '') + knopf); a.ruhe(); assert p.locator('#s-run .ask').count() == 1, knopf; gl(p.input_value('#r-km'), '7')
        p.click('#s-run .ask >> text=Weiter bearbeiten'); p.wait_for_timeout(20); a.ruhe(); p.click('#s-run [data-close]'); p.click('text=Verwerfen'); a.ruhe(); assert not p.locator('dialog[open]').count(), knopf
    p.click('[data-go=kalender]'); p.click('.view.on .laufneu'); a.ruhe(); p.fill('#r-km', '7'); p.click('.kt[data-tag="2031-03-12"]'); p.click('text=Verwerfen'); a.ruhe(); assert 'Mittwoch, 12.' in p.inner_text('#s-tag-t'); fertig(a)
@test
def import_fragt_bei_ausfall_und_eigener_art(br):
    C = {'plan': {MO: {'einheiten': {'fr': [{'art': 'lauf', 'typ': 'Locker', 'titel': 'Locker 40 min', 'kurz': 'Locker 40′', 'soll': {'min': 40, 'pace_s': 390}}]}}}}; a = App(br, leer(plan={MO: WO})); js = "([d,g])=>{__lc.falleAus(__lc.einheitenAm(d)[0].id,d,g);__lc.save();__lc.render()}"
    a.p.evaluate(js, [tag(4), 'krank']); a.imp(C, ok=False); gl(a.p.inner_text('#i-apply'), 'Erst wählen: Fr'); assert 'andere Angaben' in a.p.inner_text('#i-list'); a.p.click('text=Bisherige behalten'); a.p.keyboard.press('Escape'); a.ruhe(); gl(a.ein(tag(4))[0]['grund'], 'krank')
    a.imp(C, ok=False); a.p.click('text=Aus dem Code'); a.p.click('#i-apply'); a.ruhe(); u = a.ein(tag(4))[0]; gl((u['soll'], u['grund']), ({'min': 40, 'pace_s': 390}, 'krank')); t = a.backup(); b = App(br, leer(plan={MO: WO})); b.p.evaluate(js, [tag(4), 'müde']); b.laden(t, ok=False); assert 'Erst wählen' in b.p.inner_text('#i-apply'); fertig(a, b)
@test
def doppeltes_enter_speichert_einmal(br):   # echte Uhr, sonst greift die Schließ-Animation nicht
    a = App(br, leer()); p = a.ctx.new_page(); p.on('pageerror', lambda e: a.err.append(str(e))); p.goto(NEU)
    p.click('.view.on .laufneu'); p.fill('#r-km', '5'); p.fill('#r-dauer', '30:00'); p.keyboard.press('Enter'); p.wait_for_timeout(60); p.keyboard.press('Enter'); p.wait_for_timeout(500); p.click('.view.on .laufneu'); p.wait_for_timeout(300); p.fill('#r-km', '6'); p.fill('#r-dauer', '36:00'); p.dblclick('#f-run [type=submit]'); p.wait_for_timeout(500)
    gl(sorted(r['km'] for r in p.evaluate('Object.values(__lc.store.laeufe)')), [5, 6]); p.click('[data-go=ziel]'); p.locator('.view.on button', has_text='Wettkampf').first.click(); p.fill('#g-name', 'T'); p.fill('#g-datum', '2031-05-04'); p.fill('#g-zeit', '1:35:00'); p.keyboard.press('Enter'); p.wait_for_timeout(40); p.keyboard.press('Enter'); p.wait_for_timeout(500); gl(p.evaluate('Object.keys(__lc.store.ziele).length'), 1); fertig(a)
@test
def einheit_bogen_ueberschreibt_nichts_fremdes(br):
    a = App(br, leer(plan={MO: WO})); p = a.p; auf(a, 1, 'Schwelle'); p.click('#tag-b >> text=/^Bearbeiten$/'); a.ruhe()
    p.evaluate("d=>{const u=__lc.einheitenAm(d)[0];__lc.aendere(u.id,d,{art:u.art,typ:u.typ,titel:u.titel,kurz:u.kurz,soll:{...u.soll,kern:'3×8 min'},details:'von woanders '+'x'.repeat(1600)});__lc.save()}", tag(1)); p.fill('#u-min', '60'); p.click('#f-einheit [type=submit]'); a.ruhe(); u = a.ein(tag(1))[0]; gl((u['soll'], u['kurz'], u['details'][:12], len(u['details'])), ({'min': 60, 'kern': '3×8 min'}, 'Schwelle 60′', 'von woanders', 1613))
    a.zu(); auf(a, 1, 'Schwelle'); p.click('#tag-b >> text=/^Bearbeiten$/'); a.ruhe(); p.fill('#u-titel', 'Berg 6×2 min'); p.click('#f-einheit [type=submit]'); a.ruhe(); gl(a.ein(tag(1))[0]['soll'], {'min': 60}); fertig(a)
@test
def andere_fassung_bei_verschobenem(br):
    a, c = paar(br, leer(plan={MO: WO}), 1, True); schieb(a, 3, 'Locker', 5, 'Zusätzlich'); a.sync(); c.sync(); c.edit(d_do='von V15'); c.edit(d_sa='Pull neu'); c.sync(); a.sync()
    for i in (3, 5): a.auf(i); assert 'bleiben in beiden Fällen' in a.p.inner_text('.konflikt'); a.p.click('.konflikt >> text=Andere nehmen'); a.ruhe()
    gl((namen(a, 3), sorted(namen(a, 5))), (['Push'], ['Locker 30′', 'Pull'])); gl({u['kurz']: u.get('details') for u in a.ein(tag(5))}, {'Locker 30′': 'von V15', 'Pull': 'Pull neu'}); assert not a.p.evaluate('D=>D.some(d=>__lc.konfliktAm(d))', [tag(i) for i in range(7)]); fertig(a, c)
@test
def lauf_datum_und_id(br):
    a, b = paar(br, leer(plan={MO: {'tage': {'di': 'Schwelle 50 min'}, 'kurz': {'di': 'Schwelle 50′'}}})); p = a.p; auf(a, 1, 'Schwelle'); p.click('text=Lauf nachtragen'); a.ruhe(); p.fill('#r-datum', tag(0)); p.fill('#r-km', '9'); p.fill('#r-dauer', '50:00'); p.click('#f-run [type=submit]'); a.ruhe(); gl(namen(a, 0), ['Schwelle 50′']); p.click('.tlink'); a.ruhe(); gl((namen(a, 0), namen(a, 1)), ([], ['Schwelle 50′']))
    a.sync(); b.sync(); id = list(a.st()['laeufe'])[0]
    def lauf(x, **f): x.zu(); x.p.click('[data-go=analyse]'); x.p.click('.seg >> text=Läufe'); x.p.click('.view.on .list .row, .ltab tbody tr'); x.ruhe(); x.p.click('#s-tag >> text=/earbeiten$/'); x.ruhe(); [x.p.fill('#r-' + k, v) for k, v in f.items()]; x.p.click('#f-run [type=submit]'); x.ruhe()
    lauf(a, datum=tag(1)); b.p.clock.run_for(60000); lauf(b, notiz='x'); a.sync(); b.sync(); a.sync(); gl(list(a.st()['laeufe']), [id]); gl(len(b.st()['laeufe']), 1)
    for x in (a, b): x.zu(); x.p.click('.view.on .laufneu'); x.p.fill('#r-km', '5' if x is a else '7'); x.p.fill('#r-dauer', '40:00'); x.p.click('#f-run [type=submit]'); x.ruhe()   # zwei Läufe am selben Tag auf zwei Geräten
    a.sync(); b.sync(); a.sync(); gl(sorted(r['km'] for r in a.st()['laeufe'].values()), [5, 7, 9]); gl(a.st()['laeufe'], b.st()['laeufe']); fertig(a, b)
@test
def haken_bei_gleichen_namen(br):
    a = App(br, leer(plan={MO: {'tage': {'mo': 'Gym Push', 'di': 'Gym Beine'}, 'kurz': {'mo': 'Push', 'di': 'Beine'}}})); schieb(a, 0, 'Push', 2); a.haken(2); a.imp({'plan': {MO: {'tage': {'mi': 'Gym Push + Rumpf'}, 'kurz': {'mi': 'Push + Rumpf'}, 'details': {'mi': 'neu'}}}}, ok=False); a.p.click('text=Aus dem Code'); a.p.click('#i-apply'); a.ruhe(); gl((namen(a, 2), a.status(2)), (['Push', 'Rumpf'], [True, False]))
    a.p.evaluate("d=>{__lc.lege(d,{art:'gym',titel:'Beine',kurz:'Beine'});__lc.save();__lc.render()}", tag(1)); a.haken(1); gl(sorted(a.status(1)), [False, True]); fertig(a)
@test
def speicher_voll_uebernimmt_nichts_halb(br):
    a = App(br, leer()); p = a.p; p.evaluate("()=>{const s=Storage.prototype.setItem;window.__voll=true;Storage.prototype.setItem=function(k,v){if(window.__voll&&k==='laufcockpit.v1')throw new Error('voll');return s.call(this,k,v)}}"); p.click('.view.on .laufneu'); p.fill('#r-km', '5'); p.fill('#r-dauer', '30:00')
    p.click('#f-run [type=submit]'); p.click('#f-run [type=submit]'); gl(p.evaluate('Object.keys(__lc.store.laeufe).length'), 0); p.evaluate('window.__voll=false'); p.click('#f-run [type=submit]'); a.ruhe(); gl(len(a.st()['laeufe']), 1); fertig(a)
@test
def stand_passt(br):   # Versionsnummer und Prüfsummen im Service Worker gehören zu den Dateien
    r = subprocess.run([sys.executable, ROOT + '/werkzeug/stand.py', '--pruefen'], capture_output=True, text=True); assert not r.returncode, r.stdout
@test
def handy_quer_eine_woche(br):   # genau eine Woche, bildschirmfüllend, wischen blättert, Tag öffnet sich
    w = {**WO, 'details': {**WO.get('details', {}), 'di': '- Einlaufen\n- ' + 'Viel Text ' * 60}}
    a = App(br, leer(plan={MO: w, '2031-03-10': WO}), has_touch=True); p = a.p; p.set_viewport_size({'width': 857, 'height': 363}); a.ruhe(); p.click('[data-go=kalender]'); a.ruhe()
    gl((p.locator('.qw .bl').count(), p.locator('#v-kalender .kw').count(), p.inner_text('#h-kalender')), (7, 0, 'Diese Woche')); assert p.evaluate("document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth")
    gl(p.evaluate("[...document.querySelectorAll('.qw .bl')].filter(e=>{const r=e.getBoundingClientRect();return [...e.querySelectorAll('.ka,.ez')].some(k=>{const q=k.getBoundingClientRect();return q.bottom>r.bottom+1||q.right>r.right+1})||e.scrollHeight>e.clientHeight+1}).length"), 0, 'läuft über')
    wisch = lambda dx: p.evaluate("dx=>{const e=document.querySelector('.qw'),t=x=>[new Touch({identifier:1,target:e,clientX:x,clientY:200})];e.dispatchEvent(new TouchEvent('touchstart',{touches:t(400),changedTouches:t(400)}));e.dispatchEvent(new TouchEvent('touchend',{touches:[],changedTouches:t(400+dx)}))}", dx)
    wisch(-120); a.ruhe(); gl(p.inner_text('#h-kalender'), 'Nächste Woche'); wisch(20); gl(p.inner_text('#h-kalender'), 'Nächste Woche'); p.click('[aria-label="Zu heute"]'); a.ruhe(); wisch(120); a.ruhe(); gl(p.inner_text('#h-kalender'), 'Letzte Woche'); wisch(-120); a.ruhe()
    p.click('.qw .bl[data-tag="2031-03-04"]'); a.ruhe(); assert '4. März' in p.inner_text('#s-tag-t'); a.zu(); fertig(a)
@test
def wochenbahn_handy(br):   # Karten zum Wischen: heute ist zu sehen, der Überblick springt zum Tag, die Stelle bleibt beim Neuzeichnen
    a = App(br, leer(plan={MO: WO})); p = a.p; p.set_viewport_size({'width': 412, 'height': 915}); a.ruhe()
    da = lambda t: p.evaluate("t=>{const r=document.querySelector(`.bt [data-tag=\"${t}\"]`).getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}", t)
    assert da(tag(3)); assert not da('2031-03-09'); p.click('.bw [data-w="6"]'); p.wait_for_timeout(700); assert da('2031-03-09'); x = p.evaluate("document.querySelector('.bt').scrollLeft")
    p.evaluate("window.dispatchEvent(new StorageEvent('storage',{key:'laufcockpit.v1'}))"); a.ruhe(); p.wait_for_timeout(200); assert abs(p.evaluate("document.querySelector('.bt').scrollLeft") - x) < 3; p.click('.bt [data-tag="2031-03-09"]'); a.ruhe(); assert '9. März' in p.inner_text('#s-tag-t'); a.zu(); fertig(a)
@test
def zusatz_ohne_doppeltes(br):
    a = App(br, leer()); f = lambda titel, kurz, art='lauf', mi=None: a.p.evaluate("([titel,kurz,art,min])=>import('./js/planung.js').then(m=>m.zusatz({u:{id:'x',titel,kurz,art,typ:'Locker',soll:min?{min}:{}},r:null,status:'geplant'}))", [titel, kurz, art, mi])
    n = '\u00a0'
    for arg, soll in ((('Berg-Schwelle am Band: 3×8 min bei 4 % (ca. 55 min)', 'Schwelle 55′', 'lauf', 55), f'3×8{n}min bei 4{n}%'), (('Locker 45–50 min flach', 'Locker 48′', 'lauf', 48), 'flach'), (('Locker 40 min', 'Locker 40′', 'lauf', 40), ''), (('Gym Beine (Maschinen), Gewichte halten', 'Beine', 'gym'), 'Maschinen, Gewichte halten'), (('Gym Beine', 'Beine', 'gym'), ''), (('Lockerungslauf', 'Locker 30′', 'lauf', 30), 'Lockerungslauf'), (('Schwelle 3×10 min', 'Schwelle 60′', 'lauf', 60), f'3×10{n}min')): gl(f(*arg), soll, str(arg))
    fertig(a)
if __name__ == '__main__': laufe()
