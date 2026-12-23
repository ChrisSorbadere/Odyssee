"""Essais de robustesse d'Odyssée (pannes, voyage réel, gestes), données fictives uniquement.
Usage : python3 tests/robustesse.py [numéros]  → doit finir par « TOUT EST BON »."""
import threading, http.server, time, os, sys, io
from playwright.sync_api import sync_playwright
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
LENT = {'d': 0}
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=D, **k)
    def log_message(s, *a): pass
    def do_GET(s):
        if LENT['d']: time.sleep(LENT['d'])
        try: super().do_GET()
        except (BrokenPipeError, ConnectionResetError): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/'
MOCK = '''(()=>{window.__ln={prog:{}};window.__ev={};window.__cred=null;window.__lu=[];window.__share='cancel';
const P={LocalNotifications:{createChannel:async()=>{},checkPermissions:async()=>({display:'granted'}),requestPermissions:async()=>({display:'granted'}),
schedule:async o=>{o.notifications.forEach(n=>__ln.prog[n.id]={at:+n.schedule.at,extra:n.extra})},cancel:async o=>{o.notifications.forEach(n=>delete __ln.prog[n.id])},
getPending:async()=>({notifications:Object.keys(__ln.prog).map(id=>({id:+id}))}),addListener:()=>{}},
App:{getInfo:async()=>({build:'12'}),addListener:(e,f)=>{(__ev[e]=__ev[e]||[]).push(f)},getLaunchUrl:async()=>null,exitApp:()=>{window.__sorti=1}},
LiveUpdate:{ready:async()=>{__lu.push('ready')},downloadBundle:async()=>{__lu.push('dl')},setNextBundle:async()=>{__lu.push('next')},reload:async()=>{__lu.push('reload')}},
NativeBiometric:{deleteCredentials:async()=>{window.__efface=1}},Filesystem:{writeFile:async o=>{window.__fic=o.data;return{uri:'file:///x'}}},Share:{share:async()=>{if(__share)throw new Error('Share canceled')}}};
window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:n=>!!P[n],registerPlugin:n=>P[n],getPlatform:()=>'android'}})();'''
def V(n, cc, la, lo): return dict(n=n, cc=cc, lat=la, lon=lo)
ZGZ = V('Saragosse', 'ES', 41.656, -.877); ATH = V('Athènes', 'GR', 37.984, 23.728); FDF = V('Fort-de-France', 'MQ', 14.6, -61.07); PAR = V('Paris', 'FR', 48.853, 2.349)
VAL = [dict(t='Passeport', ok=False), dict(t='Chargeur', ok=False)]
def voyage(id, titre, statut, d, f, et, **k): return dict(id=id, titre=titre, statut=statut, debut=d, fin=f, etapes=et, trajets=[dict(mode='avion', escales=[]) for _ in et[1:]], **k)
def resa(**k): return dict(dict(id='r1', type='vol', titre='Vol aller', date='2027-02-10', heure='08:35', de='', a='', numero='', confirmation='ABC123', adresse='', contact='', prix=None, devise='EUR', notes='', photos=[], dateFin='', heureFin=''), **k)
def fut(**k): return voyage('v1', 'Athènes', 'prevu', '2027-02-10', '2027-02-17', [ZGZ, ATH], valise=[dict(x) for x in VAL], **k)
N0 = '2026-12-22T10:00:00+01:00'
def ctx(b, natif=True, tz='Europe/Madrid', quand=N0, sw='block'):
    c = b.new_context(viewport={'width': 360, 'height': 740}, device_scale_factor=2, has_touch=True, is_mobile=True, timezone_id=tz, locale='fr-FR', service_workers=sw, accept_downloads=True)
    c.route(lambda u: '127.0.0.1' not in u and not u.startswith(('blob:', 'data:')), lambda r: r.abort())
    if natif: c.route('**/capacitor.js', lambda r: r.fulfill(content_type='text/javascript', body=MOCK))
    pg = c.new_page(); pg.set_default_timeout(8000); pg.err = []; pg.on('pageerror', lambda e: pg.err.append(str(e)))
    if quand: pg.clock.install(time=quand)
    return c, pg
def pret(pg): pg.wait_for_function('window.Od&&Od.ui&&Od.demarre'); pg.evaluate('Od.demarre'); pg.wait_for_timeout(1200)
def seme(pg, voyages=None, autres=None):
    pg.goto(URL); pret(pg); e = dict(autres or {})
    if voyages is not None: e['voyages'] = voyages
    pg.evaluate('async e=>{for(const k in e)await Od.ecrire(k,e[k])}', e); pg.reload(); pret(pg)
def ouvrir(pg, id='v1'): pg.evaluate('id=>{Od.ui.detailVoyage(id)}', id); pg.wait_for_timeout(300)
def retour(pg): pg.evaluate('__ev.backButton[0]()'); pg.wait_for_timeout(300)
def boite(pg, v): pg.click(f'#dialogue [data-rep="{"1" if v else ""}"]'); pg.wait_for_timeout(400)
def alarmes(pg): return pg.evaluate('Object.values(__ln.prog).map(x=>new Date(x.at).toISOString()).sort()')
IMG = "async([w,h])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#000';x.font='40px sans-serif';x.fillText('SPECIMEN',40,80);const b=await new Promise(o=>c.toBlob(o,'image/jpeg'));return Array.from(new Uint8Array(await b.arrayBuffer()))}"
def image(pg, w=1200, h=800): return bytes(pg.evaluate(IMG, [w, h]))
def pdf(n=2):
    o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[%s]/Count %d>>' % (' '.join(f'{4+2*i} 0 R' for i in range(n)), n), '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
    for i in range(n):
        t = f'BT /F1 36 Tf 60 700 Td (BILLET FICTIF {i+1}) Tj ET'
        o += [f'<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R>>>>/Contents {5+2*i} 0 R>>', f'<</Length {len(t)}>>stream\n{t}\nendstream']
    s = b'%PDF-1.4\n'; pos = []
    for i, x in enumerate(o): pos.append(len(s)); s += f'{i+1} 0 obj{x}endobj\n'.encode()
    d = len(s); s += f'xref\n0 {len(o)+1}\n0000000000 65535 f \n'.encode() + b''.join(b'%010d 00000 n \n' % p for p in pos) + f'trailer<</Size {len(o)+1}/Root 1 0 R>>startxref\n{d}\n%%EOF'.encode()
    return s
echecs = []; TESTS = []
def ok(c, m):
    print(('OK    ' if c else 'ECHEC ') + m, flush=True)
    if not c: echecs.append(m)
def T(f): TESTS.append(f); return f

@T
def t01_base_illisible(b):
    c, pg = ctx(b); seme(pg, [fut()])
    c.add_init_script("if(sessionStorage.casse){const g=IDBObjectStore.prototype.get;IDBObjectStore.prototype.get=function(k){if(k==='voyages')throw new DOMException('x','UnknownError');return g.call(this,k)}}")
    pg.evaluate("sessionStorage.casse=1"); pg.reload(); pret(pg)
    ok('Rien n’a été effacé' in pg.inner_text('#panne'), 'base illisible : écran d’erreur')
    ok(pg.evaluate("Od.ecrire('voyages',[])") is False, 'base illisible : écriture refusée')
    pg.evaluate("sessionStorage.removeItem('casse')"); pg.click('#pa-re'); pret(pg)
    ok(pg.evaluate('Od.ui.voyages().length') == 1, 'base relue : voyage intact')
@T
def t02_memoire_pleine(b):
    c, pg = ctx(b); seme(pg, [fut()])
    pg.evaluate("()=>{const p=IDBObjectStore.prototype.put;window.__p=p;IDBObjectStore.prototype.put=function(v,k){const r=p.call(this,v,k),t=this.transaction;r.onsuccess=()=>{try{t.abort()}catch{}};return r}}")
    pg.evaluate("Od.ui.aller('voyages')"); pg.click('#b-nouveau'); pg.wait_for_timeout(300)
    for i, n in enumerate(['Paris', 'Lyon']): pg.locator(f'[data-chemin="p:{i}"] input').fill(n)
    pg.click('#ed-ok'); pg.wait_for_timeout(1200)
    ok('Pas enregistré' in pg.inner_text('#ed-erreur') and pg.evaluate('Od.ui.voyages().length') == 1, 'mémoire pleine : pas de faux « Voyage ajouté », saisie gardée')
    pg.evaluate("()=>{IDBObjectStore.prototype.put=__p}"); pg.click('#ed-ok'); pg.wait_for_timeout(1000)
    ok(pg.evaluate("Od.lire('voyages',[]).then(v=>v.length)") == 2, 'place libérée : le voyage s’enregistre')
    pg.evaluate("()=>{IDBObjectStore.prototype.put=function(v,k){const r=__p.call(this,v,k),t=this.transaction;r.onsuccess=()=>{try{t.abort()}catch{}};return r}}")
    ouvrir(pg); pg.click('[data-avant][data-vue=valise]'); pg.wait_for_timeout(300); pg.locator('[data-av-coche]').first.check(); pg.wait_for_timeout(500)
    ok(pg.locator('#non-enregistre').is_visible(), 'case cochée non enregistrée : bandeau rouge')
    pg.evaluate("()=>{IDBObjectStore.prototype.put=__p}"); pg.click('#non-enregistre'); pg.wait_for_timeout(500)
    ok(not pg.locator('#non-enregistre').is_visible() and pg.evaluate("Od.lire('voyages').then(v=>Object.keys(v[0].avant).length===1)"), 'Réessayer : enregistré')
    a = pg.evaluate("()=>{IDBObjectStore.prototype.put=function(v,k){const r=__p.call(this,v,k),t=this.transaction;r.onsuccess=()=>{try{t.abort()}catch{}};return r};return Od.remplacerTout([['voyages',[]]]).then(()=>'ok',()=>'refus')}")
    pg.evaluate("()=>{IDBObjectStore.prototype.put=__p}"); ok(a == 'refus' and pg.evaluate("Od.lire('voyages').then(v=>v.length)") == 2, 'restauration ratée : ancien contenu intact')
@T
def t03_retour_et_saisie(b):
    c, pg = ctx(b); seme(pg, [fut(reservations=[resa()])]); ouvrir(pg); pg.click('#d-modif'); pg.wait_for_timeout(300)
    retour(pg); a = pg.inner_text('#f-titre'); retour(pg)
    ok(a == 'Athènes' and not pg.evaluate('Od.ui.ouverte()'), 'Retour après Modifier : fiche puis carte')
    pg.evaluate("Od.ui.aller('voyages')")
    for g in ('croix', 'retour'):
        pg.click('#b-nouveau'); pg.wait_for_timeout(300); pg.fill('#ed-titre', 'Grand tour')
        pg.click('#f-fermer') if g == 'croix' else retour(pg)
        ok(pg.locator('#dialogue').is_visible(), f'saisie en cours, {g} : question posée'); 
        retour(pg); ok(pg.input_value('#ed-titre') == 'Grand tour', 'Retour sur la question : la saisie continue')
        pg.click('#f-fermer'); boite(pg, True); ok(not pg.evaluate('Od.ui.ouverte()'), 'Abandonner : fermé')
    pg.click('#b-nouveau'); pg.wait_for_timeout(300); pg.mouse.click(180, 6); pg.wait_for_timeout(300); ok(not pg.evaluate('Od.ui.ouverte()'), 'rien saisi : fermeture sans question')
    ouvrir(pg); pg.click('[data-resa]'); pg.wait_for_timeout(200); retour(pg); ok(pg.inner_text('#f-titre') == 'Athènes', 'Retour depuis une réservation : fiche du voyage')
    pg.click('[data-resa]'); pg.click('#rd-modif'); pg.fill('#re-titre', 'X'); retour(pg); boite(pg, True); ok(pg.inner_text('#f-titre') == 'Vol aller', 'Retour depuis une modification abandonnée : la réservation')
@T
def t04_deplacer(b):
    c, pg = ctx(b); seme(pg, [fut(alarmeValise='2027-02-09T19:00', reservations=[resa()])]); pg.clock.run_for(3000); pg.wait_for_timeout(300)
    ouvrir(pg); pg.click('#d-modif'); pg.wait_for_timeout(200); pg.fill('#ed-debut', '15/06/2027'); pg.fill('#ed-fin', '22/06/2027'); pg.click('#ed-ok'); pg.wait_for_timeout(600)
    ok('repoussé de 125 jours' in pg.inner_text('#dialogue'), 'voyage déplacé : question posée'); boite(pg, True); pg.clock.run_for(3000); pg.wait_for_timeout(300)
    v = pg.evaluate("Od.lire('voyages').then(v=>v[0])")
    ok(v['alarmeValise'] == '2027-06-14T19:00' and v['reservations'][0]['date'] == '2027-06-15' and alarmes(pg)[0] == '2027-06-14T17:00:00.000Z', 'alarme et réservation décalées et reprogrammées')
    ok('2027' in pg.inner_text('.al-ligne'), 'alarme lointaine : année affichée')
@T
def t05_fuseaux(b):
    c, pg = ctx(b, tz='America/Martinique', quand='2027-02-17T20:30:00-04:00'); seme(pg, [fut()])
    ok(pg.evaluate('Od.ui.voyages()[0].statut') == 'prevu' and 'jour 8 sur 8' in pg.inner_text('#info-carte'), 'Antilles, 20 h 30 le dernier jour : toujours en voyage')
    ouvrir(pg); pg.click('[data-dep-nouv]'); ok(pg.input_value('#dp-date') == '17/02/2027', 'dépense du soir : bonne date')
@T
def t06_appli_ouverte(b):
    c, pg = ctx(b, quand='2027-02-16T10:00:00+01:00'); seme(pg, [fut()]); a = pg.inner_text('#info-carte')
    pg.clock.set_fixed_time('2027-02-20T10:00:00+01:00'); pg.evaluate("__ev.appStateChange.forEach(f=>f({isActive:true}))"); pg.wait_for_timeout(300)
    ok('jour 7 sur 8' in a and 'Dernier voyage' in pg.inner_text('#info-carte'), 'retour dans l’appli 4 jours après : voyage terminé')
@T
def t07_dates(b):
    c, pg = ctx(b); seme(pg, [voyage('v1', 'Japon', 'prevu', '2027', '2027', [ZGZ, ATH])])
    ok('l’an prochain' in pg.inner_text('#info-carte'), 'voyage « 2027 » : l’an prochain')
    ok(pg.evaluate("[Od.dans('2026-12'),Od.dans('2027-01'),Od.dans('2027-04'),Od.dans('2029')].join()") == 'ce mois-ci,le mois prochain,dans 4 mois,dans 3 ans', 'dates au mois et à l’année')
    pg.evaluate("()=>{const v=Od.ui.voyages()[0];v.debut='2027-11-10';v.fin='2027-11-20'}"); ouvrir(pg); pg.click('[data-avant]'); ok('sept. 2027' in pg.inner_text('#f-corps'), 'échéances lointaines : année affichée')
@T
def t08_outre_mer(b):
    c, pg = ctx(b); seme(pg, [voyage('v1', 'Martinique', 'fait', '2020-01-01', '2020-01-05', [ZGZ, PAR, FDF]), voyage('v2', 'Guyane', 'prevu', '2027-03-01', '2027-03-05', [ZGZ, V('Cayenne', 'GF', 4.93, -52.33)])])
    ok(pg.inner_text('#sous-titre').startswith('2 pays, 3 villes'), 'Martinique comptée avec la France')
    t = pg.evaluate("Od.Avant._tests.taches(Od.ui.voyages()[1]).map(x=>x.id)")
    ok('a2' not in t and 'b4' not in t and 'b2' in t and 'a3' in t, 'Guyane : ni visa ni permis international, carte européenne, vaccins signalés')
    pg.evaluate("Od.ui.fichePays('MQ')"); f = pg.inner_text('#f-corps'); ok('Visité' in f and 'carte européenne valable' in f and 'diplomatie' not in pg.inner_html('#f-corps'), 'fiche Martinique')
    pg.evaluate("Od.ui.fermer();Od.ui.aller('stats')"); pg.wait_for_timeout(300); s = pg.inner_text('#liste-stats'); ok('Martinique' in s and '2\npays' in s.replace('\n\n', '\n') and '3\nvilles' in s.replace('\n\n', '\n'), 'Stats : mêmes totaux que la carte')
@T
def t09_villes(b):
    c, pg = ctx(b); seme(pg, [voyage('v1', 'A', 'fait', '2024', '2024', [ZGZ, V('Valence', 'FR', 44.93, 4.89)]), voyage('v2', 'B', 'fait', '2025', '2025', [ZGZ, V('Valence', 'FR', 44.11, .89)])])
    ok(pg.evaluate('Od.bilan(Od.ui.voyages()).villes.size') == 3, 'deux Valence en France : deux villes')
    pg.evaluate("Od.ui.aller('voyages')"); pg.click('#b-nouveau'); pg.wait_for_timeout(200)
    pg.locator('[data-chemin="p:0"] input').fill('Paris'); pg.locator('[data-chemin="p:1"] input').fill('Valence'); pg.click('#ed-ok'); pg.wait_for_timeout(1500)
    ok('plusieurs villes' in pg.inner_text('#ed-erreur') and pg.locator('.suggestions button').count() >= 2, '« Valence » ambigu : on demande laquelle')
    pg.locator('.suggestions button', has_text='France').first.click(); pg.click('#ed-ok'); pg.wait_for_timeout(700)
    ok(pg.evaluate("Od.ui.voyages()[2].etapes.map(e=>e.n+e.cc).join()") == 'ParisFR,ValenceFR', 'ville précisée puis enregistrée (Paris pris d’office)')
@T
def t10_lieu(b):
    c, pg = ctx(b, quand=None); seme(pg, []); pg.evaluate("Od.ui.aller('voyages')"); pg.click('#b-nouveau'); pg.wait_for_timeout(200)
    pg.locator('[data-chemin="p:0"] input').fill('Pointe-à-Pitre'); pg.wait_for_timeout(1500); pg.locator('.suggestions button').first.click()
    pg.locator('[data-chemin="p:1"] input').fill('Deshaies'); pg.wait_for_timeout(700); pg.click('.sugg-ajout'); pg.wait_for_timeout(1300)
    q = pg.locator('#carte').bounding_box(); z = pg.locator('#zone-carte').bounding_box(); pg.screenshot(path='/tmp/placer.png')
    pg.mouse.click(q['x'] + 175, z['y'] + z['height'] / 2 - 6); pg.wait_for_timeout(900)
    ok('Guadeloupe' in pg.inner_text('#placer'), 'lieu à la main : ' + pg.inner_text('#placer').split('\n')[0]); pg.click('#pl-ok'); pg.wait_for_timeout(500)
    ok(pg.input_value('[data-chemin="p:1"] input') == 'Deshaies' and pg.input_value('[data-chemin="p:0"] input') == 'Pointe-à-Pitre', 'retour à la saisie, rien de perdu'); pg.click('#ed-ok'); pg.wait_for_timeout(700)
    ok(pg.inner_text('#f-titre') == 'Deshaies' and pg.evaluate("Od.chercherVilles('desh').then(l=>l[0].n)") == 'Deshaies', 'lieu enregistré et proposé ensuite')
@T
def t11_billets(b):
    c, pg = ctx(b, quand=None); seme(pg, [fut()]); ouvrir(pg); pg.click('[data-resa-nouv]'); pg.fill('#re-titre', 'Vol'); f = pg.locator('.re-photo').nth(1)
    f.set_input_files(dict(name='billet.pdf', mimeType='application/pdf', buffer=pdf())); pg.wait_for_selector('#re-vig .vignette'); f.set_input_files(dict(name='a.jpg', mimeType='image/jpeg', buffer=image(pg))); pg.wait_for_function("document.querySelectorAll('#re-vig .vignette').length==2")
    f.set_input_files(dict(name='x.pdf', mimeType='application/pdf', buffer=b'%PDF casse')); pg.wait_for_timeout(700); ok('PDF illisible' in pg.inner_text('#toast'), 'PDF abîmé : message clair')
    f.set_input_files(dict(name='x.jpg', mimeType='image/jpeg', buffer=b'xx')); pg.wait_for_timeout(500); ok('Image illisible' in pg.inner_text('#toast'), 'image abîmée : message clair')
    pg.click('#re-ok'); pg.wait_for_timeout(500); pg.click('#f-corps [data-billet]'); pg.wait_for_selector('.vue-page canvas'); pg.wait_for_timeout(300)
    ok(pg.inner_text('.vue-bas .num') == '1 / 3', 'PDF de 2 pages + photo : 3 pages'); pg.screenshot(path='/tmp/billet.png')
    noir = pg.evaluate("(()=>{const c=document.querySelector('.vue-page canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]<90)n++;return n})()"); ok(noir > 300, 'PDF : texte réellement dessiné')
    pg.click('.vue-bas [data-p="1"]'); pg.click('.vue-bas [data-p="1"]'); pg.wait_for_selector('.vue-page img')
    s = c.new_cdp_session(pg)
    for t, d in (('touchStart', 40), ('touchMove', 80), ('touchMove', 120), ('touchEnd', 0)): s.send('Input.dispatchTouchEvent', dict(type=t, touchPoints=[] if t == 'touchEnd' else [dict(x=180 - d, y=370, id=1), dict(x=180 + d, y=370, id=2)]))
    ok('scale(3)' in pg.get_attribute('.vue-page', 'style'), 'zoom à deux doigts ×3'); retour(pg)
    ok(pg.locator('.visionneuse').count() == 0 and pg.evaluate('Od.ui.ouverte()'), 'Retour ferme le billet, pas la fiche')
    ids = pg.evaluate("Od.cles().then(l=>l.filter(k=>k.startsWith('photo:')).length)"); ouvrir(pg); pg.click('#d-suppr'); pg.click('#d-oui'); pg.wait_for_timeout(400); pg.click('#toast button'); pg.wait_for_timeout(400)
    ok(ids == 2 and pg.evaluate("Od.lire('voyages').then(v=>v.length)") == 1, 'suppression annulée : voyage rétabli')
    ouvrir(pg); pg.click('#d-suppr'); pg.click('#d-oui'); pg.wait_for_timeout(300); pg.evaluate("v=>Od.ecrire('voyages',v)", [voyage('z', 'Z', 'fait', '2020', '2020', [ZGZ, PAR])]); pg.reload(); pret(pg); pg.wait_for_timeout(7000)
    ok(pg.evaluate("Od.cles().then(l=>l.filter(k=>k.startsWith('photo:')).length)") == 0, 'billets sans voyage effacés au démarrage suivant')
@T
def t12_mode_voyage(b):
    # photo ajoutée après l'ouverture : jamais effacée par le ménage
    c, pg = ctx(b, quand=None); seme(pg, [fut()], {'photo:vieux': [1]}); pg.evaluate("Od.ecrire('photo:neuf',[1])"); pg.wait_for_timeout(7000); ok(pg.evaluate("Od.cles().then(l=>l.filter(k=>k.startsWith('photo:')).join())") == 'photo:neuf', 'ménage : seulement les billets orphelins à l’ouverture'); c.close()
    r = [resa(id='a', titre='Vol passé', date='2027-02-10'), resa(id='b', type='bateau', titre='Ferry', date='2027-02-13', heure='14:00', adresse='Port du Pirée', photos=['p1']), resa(id='c', titre='Retour', date='2027-02-17', heure='19:25')]
    c, pg = ctx(b, quand='2027-02-12T18:00:00+02:00', tz='Europe/Athens'); seme(pg, [fut(reservations=r)], {'photo:p1': [1]}); pg.evaluate("a=>Od.ecrire('photo:p1',new Uint8Array(a))", list(image(pg)))
    t = pg.inner_text('#info-carte'); ok('jour 3 sur 8' in t and 'Demain' in t and 'Ferry' in t, 'en voyage : prochaine réservation sur la carte')
    pg.click('#info-carte [data-billet]'); pg.wait_for_selector('.vue-page img'); ok(True, 'billet ouvert en 1 geste'); retour(pg)
    ok('Pir%C3%A9e' in pg.get_attribute('#info-carte a', 'href'), 'adresse en 1 geste')
    pg.evaluate("Od.ui.aller('voyages')"); ouvrir(pg); ok(pg.locator('#f-corps [data-resa]').first.inner_text().startswith('Ferry') and 'en retard' not in pg.inner_text('#f-corps'), 'fiche : billet à venir en premier, plus de « retard »')
    pg.click('[data-aller=avant]'); pg.wait_for_timeout(200); y = pg.evaluate("document.querySelector('[data-s=avant]').getBoundingClientRect().top"); ok(60 < y < 400, f'raccourci Préparatifs ({y:.0f} px)')
@T
def t13_titre(b):
    c, pg = ctx(b); seme(pg, [voyage('v1', 'Paris', 'fait', '2024-05-01', '2024-05-04', [ZGZ, PAR])]); ouvrir(pg); pg.click('#d-modif'); pg.wait_for_timeout(200)
    pg.locator('[data-chemin="p:1"] input').fill('Lisbonne'); pg.click('#ed-ok'); pg.wait_for_timeout(1500); ok(pg.inner_text('#f-titre') == 'Lisbonne', 'titre automatique : suit la ville')
@T
def t14_sauvegarde(b):
    c, pg = ctx(b); seme(pg, [fut()]); ok('sauvegarde' in pg.inner_text('#alerte-sauvegarde'), 'rappel de sauvegarde')
    pg.click('#alerte-sauvegarde [data-r=oui]'); pg.fill('#sv-1', 'azerty1'); pg.fill('#sv-2', 'azerty1'); pg.click('#sv-ok'); pg.wait_for_selector('#dialogue .bouton'); boite(pg, False)
    ok(pg.evaluate("Od.lire('derniere-sauvegarde',0)") == 0, 'partage annulé : pas notée comme faite')
    pg.evaluate("Od.Reglages.ouvrir()"); pg.wait_for_timeout(300); pg.click('#rg-exp'); pg.fill('#sv-1', 'azerty1'); pg.fill('#sv-2', 'azerty1'); pg.click('#sv-ok'); pg.wait_for_selector('#dialogue .bouton'); boite(pg, True)
    ok(pg.evaluate("Od.lire('derniere-sauvegarde',0)") > 0 and pg.locator('#alerte-sauvegarde').count() == 0, 'confirmée : notée, rappel retiré')
    x = pg.evaluate('__fic'); L = lambda t, m='azerty1': pg.evaluate("([t,m])=>Od.Reglages._tests.lire(t,m).then(()=>'ok',e=>e.message)", [t, m])
    i = x.index('"donnees":"') + 60
    ok('coupé' in L(x[:-50]) and 'abîmée' in L(x[:i] + ('A' if x[i] != 'A' else 'B') + x[i+1:]) and L(x, 'zz') == 'Mot de passe incorrect.', 'fichier coupé, abîmé, mauvais mot de passe : trois messages')
    pg.evaluate("v=>Od.ecrire('voyages',v)", [fut(), voyage('n', 'Nouveau', 'fait', '2025', '2025', [ZGZ, PAR])]); pg.reload(); pret(pg)
    pg.evaluate("Od.Reglages.ouvrir()"); pg.wait_for_timeout(300); pg.click('#rg-imp'); pg.fill('#rs-txt', x); pg.fill('#rs-mdp', 'azerty1'); pg.click('#rs-ok'); pg.wait_for_selector('#dialogue .bouton')
    ok('1 voyage' in pg.inner_text('#dialogue') and '2 voyages' in pg.inner_text('#dialogue'), 'restauration : comparaison avant de remplacer'); boite(pg, True); pg.wait_for_timeout(300); pg.clock.run_for(1200); pg.wait_for_timeout(1000); pret(pg)
    ok(pg.evaluate('Od.ui.voyages().length') == 1, 'restaurée'); pg.evaluate("Od.Reglages.ouvrir()"); pg.wait_for_timeout(400); pg.click('#rg-secours'); boite(pg, True); pg.clock.run_for(1200); pg.wait_for_timeout(1000); pret(pg)
    ok(pg.evaluate('Od.ui.voyages().length') == 2, 'retour avant la restauration')
@T
def t15_ancien_coffre(b):
    c, pg = ctx(b, quand=None); seme(pg, [fut()])
    im = list(image(pg)); pg.evaluate("""async im=>{const K=Od.crypto,sel=K.alea(16),k=await K.cle('ancien-mdp-1',sel),docs=[{id:'d1',type:'passeport',nom:'',titulaire:'Jean Fictif',numero:'ZZ99',pays:'',emis:'',exp:'2031-03-01',contact:'',notes:'',scans:['s1']}];
      await Od.ecrire('coffre',{v:1,sel,iter:310000,verif:await K.chiffrer(k,new TextEncoder().encode('odyssee')),docs:await K.chiffrer(k,K.texte(docs)),indice:'x'});await Od.ecrire('scan:s1',await K.chiffrer(k,new Uint8Array(im)));await Od.ecrire('coffre-alertes',[]);}""", im)
    pg.reload(); pret(pg); ok('Coffre' not in pg.inner_text('#nav') and pg.evaluate("Od.cles().then(l=>l.includes('coffre'))"), 'onglet Coffre retiré, documents gardés')
    pg.evaluate("Od.Reglages.ouvrir()"); pg.wait_for_timeout(400); pg.click('#rg-ancien'); pg.fill('#ac-mdp', 'faux'); pg.click('#ac-form button'); pg.wait_for_timeout(1200); ok('incorrect' in pg.inner_text('#ac-err'), 'ancien coffre : mauvais mot de passe')
    pg.fill('#ac-mdp', 'ancien-mdp-1'); pg.click('#ac-form button'); pg.wait_for_selector('.ac-photo'); ok('ZZ99' in pg.inner_text('#f-corps'), 'documents récupérables'); pg.click('[data-ac]'); pg.wait_for_timeout(300); ok(len(pg.evaluate('__fic')) > 1000, 'photo enregistrable')
    pg.click('#ac-suppr2'); boite(pg, False); ok(pg.evaluate("Od.cles().then(l=>l.includes('scan:s1'))"), 'effacement annulé'); pg.click('#ac-suppr2'); boite(pg, True)
    ok(pg.evaluate("Od.cles().then(l=>l.filter(k=>/coffre|scan/.test(k)).length)") == 0 and pg.evaluate('Od.ui.voyages().length') == 1, 'coffre effacé, voyages intacts')
@T
def t16_maj(b):
    c, pg = ctx(b, quand=None); rep = lambda r: r.fulfill(content_type='application/json', body='{"version":"9.9.0","natif":10}', headers={'access-control-allow-origin': '*'}); c.route('**raw.githubusercontent.com/**', rep)
    seme(pg, [fut()]); ok(pg.evaluate('__lu')[0] == 'ready', 'démarrage réussi : version confirmée')
    pg.evaluate("()=>{Od.Maj._touche=false;__lu.length=0;window.__r=Od.Maj.auto({force:true})}"); pg.wait_for_timeout(300); pg.evaluate("Od.ui.aller('voyages')"); pg.click('#b-nouveau'); r = pg.evaluate('__r'); ok(r == 'bandeau' and 'reload' not in pg.evaluate('__lu'), 'saisie commencée : pas de redémarrage surprise')
    pg.evaluate("localStorage.setItem('odyssee_maj_essai','9.9.0')"); ok(pg.evaluate("Od.Maj.auto({force:true})") == 'refusee', 'version qui n’a pas démarré : plus proposée d’office')
    c2, p2 = ctx(b, quand=None); c2.route('**/data/noms-pays.json', lambda r: r.fulfill(status=500, body='x')); p2.goto(URL); p2.wait_for_timeout(1500); ok('ready' not in p2.evaluate('__lu'), 'démarrage raté : version non confirmée')
@T
def t17_web(b):
    c, pg = ctx(b, natif=False, quand=None, sw='allow'); pg.goto(URL); pg.evaluate("caches.open('kiosque-v9').then(k=>k.put('/k',new Response('x'))).then(()=>caches.open('odyssee-v0.1'))"); pg.wait_for_function('navigator.serviceWorker.controller', timeout=40000); pg.wait_for_timeout(800)
    k = pg.evaluate('caches.keys()'); ok('kiosque-v9' in k and 'odyssee-v0.1' not in k, f'caches des autres applis gardés {k}')
    LENT['d'] = 12; t = time.time(); pg.goto(URL); pret(pg); LENT['d'] = 0; ok(time.time() - t < 6, f'réseau très lent : ouverte en {time.time()-t:.1f} s')
    c.set_offline(True); pg.reload(); pret(pg); ok(pg.evaluate("import('./lib/pdf.min.js').then(m=>!!m.getDocument)"), 'hors ligne : appli et lecteur PDF disponibles')
@T
def t18_recherche(b):
    c, pg = ctx(b); seme(pg, [voyage(f'x{i}', f'Voyage {i}', 'fait', f'{2025-i}-05-10', f'{2025-i}-05-14', [ZGZ, [PAR, ATH, FDF][i % 3]]) for i in range(8)]); pg.evaluate("Od.ui.aller('voyages')")
    n = lambda q: (pg.fill('#v-q', q), pg.locator('#v-res .voyage').count())[1]
    ok([n('grece'), n('fort 2023'), n('2020'), n('zzz'), n('')] == [3, 1, 1, 0, 8], 'recherche par pays, ville, année')
@T
def t19_fluidite(b):
    c, pg = ctx(b, natif=False, quand=None); seme(pg, []); pg.click('#info-carte [data-act=exemple]'); pg.wait_for_timeout(500); o = {}
    for vue in ('globe', 'atlas'):
        if vue == 'atlas': pg.click('#b-vue')
        for i in range(5):
            pg.wait_for_timeout(900); o[f'{vue}{i}'] = pg.evaluate("""()=>new Promise(ok=>{const f=[];let p=performance.now(),n=0;const c=document.querySelector('#carte'),q=c.getBoundingClientRect();const pas=()=>{const a=performance.now();f.push(a-p);p=a;c.dispatchEvent(new WheelEvent('wheel',{deltaY:n%2?1:-1,clientX:180,clientY:300,cancelable:true}));if(++n<14)requestAnimationFrame(pas);else ok(Math.round(f.slice(3).sort((a,b)=>a-b)[5]))};requestAnimationFrame(pas)})"""); pg.evaluate('Od.Carte.zoomer(1.8)')
    print('      ms par image :', o)

@T
def t20_fusion_anciennes_donnees(b):
    """0.8.0 → 0.9.0 : rien ne se perd (coches, ajouts, listes de base, voyages passés)"""
    va = [dict(t='Passeport ou carte d’identité', ok=True), dict(t='Médicaments habituels', ok=True), dict(t='Maillot', ok=True), dict(t='Chargeur vélo', ok=False), dict(t='Maillot', ok=False), dict(t='<b>x</b> "y"', ok=True)]
    v = fut(alarmeValise='2027-02-09T19:00', avant=dict(a1=True, c4=True, d3=True, pz=True), avantPerso=[dict(id='pz', j=7, t='Garder le chat', perso=True)]); v['valise'] = va
    anc = voyage('v0', 'Ancien', 'fait', '2025-02-10', '2025-02-17', [ZGZ, PAR], valise=[dict(t='Écharpe', ok=True), dict(t='Gants', ok=False)])
    sans = voyage('v2', 'Sans valise', 'prevu', '2027-05-10', '2027-05-17', [ZGZ, FDF], avant=dict(d4=True))
    base_v = ['Passeport ou carte d’identité', 'Médicaments habituels', 'Trousse de toilette', 'Maillot', 'Téléphone et chargeur', 'Adaptateur de prise', 'Batterie externe']
    c, pg = ctx(b); seme(pg, [v, anc, sans])  # première ouverture sur listes d'origine, puis on remet l'état 0.8.0
    base_a = pg.evaluate("Od.Avant.defaut().filter(x=>/^[a-d][1-6]$/.test(x.id)).map(x=>({...x}))")
    pg.evaluate("""async([vs,bv])=>{await Od.supprimer('preparatifs-base');await Od.ecrire('valise-modele',bv);await Od.ecrire('voyages',vs)}""", [[v, anc, sans], base_v]); pg.reload(); pret(pg)
    T = lambda i: {x['t']: x for x in pg.evaluate("i=>{const v=Od.ui.voyages().find(x=>x.id===i);return Od.Avant._tests.taches(v).map(x=>({...x,ok:!!(v.avant||{})[x.id]}))}", i)}
    t = T('v1')
    ok(all(x in t for x in ['Passeport ou carte d’identité', 'Maillot', 'Chargeur vélo', 'Garder le chat', '<b>x</b> "y"', 'Ordonnances, médicaments habituels, trousse à pharmacie']) and 'Médicaments habituels' not in t and 'Boucler la valise' not in t, 'tous les éléments présents, médicaments réunis')
    ok(t['Passeport ou carte d’identité']['ok'] and not t['Chargeur vélo']['ok'] and not t['Maillot']['ok'] and t['Garder le chat']['ok'] and t['Ordonnances, médicaments habituels, trousse à pharmacie']['ok'] and t['<b>x</b> "y"']['ok'], 'coches gardées')
    ok(t['Chargeur vélo']['j'] == 1 and t['Chargeur vélo']['type'] == 'valise', 'valise → « La veille »')
    ouvrir(pg); pg.click('[data-avant][data-vue=valise]'); pg.wait_for_timeout(300); pg.click('.av-retires summary')
    ok(pg.locator('[data-av-remettre]').count() == 4 and 'Trousse de toilette' in pg.inner_text('.av-retires'), 'éléments de base absents de la valise : dans « Retirés »')
    pg.click('[data-av-remettre="v-trousse-de-toilette"]'); pg.wait_for_timeout(200); ok('Trousse de toilette' in T('v1'), 'remis d’un appui')
    a = T('v0'); ok('Écharpe' in a and 'Gants' not in a and pg.evaluate("Od.ui.voyages().find(x=>x.id==='v0').valise.length") == 2, 'voyage passé : ce qui était coché, données d’origine gardées')
    t = T('v2'); ok(t['Batterie externe']['ok'] and not t['Trousse de toilette']['ok'], 'voyage sans valise : liste proposée, ancienne coche reprise')
    n1 = pg.evaluate("JSON.stringify(Od.ui.voyages())"); pg.reload(); pret(pg); ok(pg.evaluate("JSON.stringify(Od.ui.voyages())") == n1, 'deuxième démarrage : rien ne change')
    ok(len(alarmes(pg)) == 3, 'alarme toujours programmée'); ok(not pg.err, f'aucune erreur {pg.err}')
@T
def t21_liste_unique(b):
    c, pg = ctx(b); seme(pg, [fut(), dict(fut(), id='v2', titre='Autre')]); ouvrir(pg)
    L = lambda i='v1': pg.evaluate("i=>Od.Avant._tests.taches(Od.ui.voyages().find(x=>x.id===i)).map(x=>x.t)", i)
    pg.click('[data-avant][data-vue=tout]'); pg.wait_for_timeout(300); n = len(L())
    # retrait : double appui, puis « Annuler »
    e = pg.locator('[data-av-edit=b1]'); e.click(); q = pg.locator('#ae-suppr'); q.scroll_into_view_if_needed(); z = q.bounding_box(); X, Y = z['x'] + 60, z['y'] + 20
    pg.touchscreen.tap(X, Y); pg.wait_for_timeout(120); pg.touchscreen.tap(X, Y); pg.wait_for_timeout(300)
    ok(len(L()) == n - 1, 'double appui sur Retirer : un seul élément retiré')
    if pg.locator('#ae-non').count(): pg.click('#ae-non'); pg.wait_for_timeout(200); 
    if pg.locator('#toast.vu button').count(): pg.click('#toast button')
    else: pg.evaluate("document.querySelector('.av-retires').open=true"); pg.click('[data-av-remettre=b1]')
    pg.wait_for_timeout(300); ok(len(L()) == n, 'élément revenu')
    # le matin du départ (0) bien enregistré ; doublon refusé ; retiré → remis
    pg.click('#av-ajout'); pg.fill('#ae-t', 'Brosse à dents'); pg.click('#ae-type [data-type=valise]'); pg.click('#ae-j [data-j="0"]'); pg.click('#ae-ok'); pg.wait_for_timeout(300)
    ok(pg.evaluate("Od.ui.voyages()[0].avantPerso.some(x=>x.t==='Brosse à dents'&&x.j===0&&x.type==='valise')") and 'le 10 févr.' in pg.inner_text('#f-corps').lower(), 'ajout « Le matin du départ », daté du jour')
    pg.click('#av-ajout'); pg.fill('#ae-t', 'brosse a dents'); pg.click('#ae-type [data-type=valise]'); pg.click('#ae-ok'); ok('Déjà dans la liste' in pg.inner_text('#ae-err'), 'doublon signalé'); pg.click('#ae-ok'); retour(pg); boite(pg, True)
    ok(pg.locator('#av-ajout').count() == 1, 'retour Android : revient à la liste')
    # modifier pour ce voyage seulement, puis garder
    pg.check('[data-av-coche=b3]'); pg.click('[data-av-edit=b3]'); pg.fill('#ae-t', 'Appeler la banque'); pg.uncheck('#ae-garder'); pg.click('#ae-ok'); pg.wait_for_timeout(300)
    ok('Appeler la banque' in L() and 'Appeler la banque' not in L('v2') and not any('Prévenir la banque' in x for x in L()) and pg.locator('.av-ligne', has_text='Appeler la banque').locator('input').is_checked(), 'modifié pour ce voyage seulement, coche gardée')
    pg.locator('.av-ligne', has_text='Appeler la banque').locator('[data-av-edit]').click(); pg.check('#ae-garder'); pg.click('#ae-ok'); pg.wait_for_timeout(300)
    ok(L().count('Appeler la banque') == 1 and L('v2').count('Appeler la banque') == 1 and not any('Prévenir la banque' in x for x in L('v2')), 'puis gardé pour tous, sans doublon')
    # retiré de la base : reste là où c'est coché
    pg.evaluate("Od.Avant.majModele(Od.Avant.modele().filter(x=>x.id!=='b3'))"); pg.wait_for_timeout(200); ok('Appeler la banque' in L() and 'Appeler la banque' not in L('v2'), 'retiré de la base : reste dans le voyage où il est coché')
    # rien ne bouge en cochant, tout décocher annulable
    ouvrir(pg); pg.click('[data-avant][data-vue=valise]'); pg.wait_for_timeout(300); k = pg.locator('[data-av-coche]').nth(0); y = k.bounding_box()['y']; k.check(); ok(k.bounding_box()['y'] == y, 'cocher ne déplace pas la ligne')
    pg.click('[data-av-vue=tout]'); pg.click('[data-av-vue=valise]'); m = pg.inner_text('[data-n=valise]'); pg.click('#av-raz'); pg.wait_for_timeout(200); ok(pg.inner_text('[data-n=valise]').startswith('0/'), 'tout décocher'); pg.click('#toast button'); pg.wait_for_timeout(200); ok(pg.inner_text('[data-n=valise]') == m, 'annulé')
    # modification du voyage : tout suit
    a = L(); ouvrir(pg); pg.click('#d-modif'); pg.wait_for_timeout(300); pg.fill('#ed-titre', 'Neuf'); pg.click('#ed-ok'); pg.wait_for_timeout(800); ok(L() == a, 'Modifier le voyage : liste intacte'); ok(not pg.err, f'aucune erreur {pg.err}')

if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch()
        for f in TESTS:
            if sys.argv[1:] and f.__name__[1:3] not in sys.argv[1:]: continue
            print('--', f.__name__)
            try: f(b)
            except Exception as x: ok(False, f'{f.__name__} : ' + str(x).split('\n')[0][:200])
            for q in b.contexts:
                q.close()
        b.close()
    print('\nTOUT EST BON' if not echecs else f'\n{len(echecs)} ÉCHEC(S) : ' + ' | '.join(echecs)); sys.exit(bool(echecs))
