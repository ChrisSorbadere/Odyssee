"""Parcours de test d'Odyssée (Playwright). Usage : python3 tests/parcours.py [dossier_captures]
Sert docs/ sur http://localhost:8765 puis teste les écrans principaux."""
import sys, os, threading, http.server, functools, json
from playwright.sync_api import sync_playwright

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/odyssee-captures'
os.makedirs(OUT, exist_ok=True)
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=RACINE)
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:8765/'

erreurs, echecs = [], []
def ok(cond, msg):
    print(('OK   ' if cond else 'ECHEC ') + msg)
    if not cond: echecs.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: m.type == 'error' and erreurs.append(m.text))
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(1200)
    pg.screenshot(path=f'{OUT}/01-vide.png')
    ok('premier voyage' in pg.inner_text('#info-carte'), 'état vide : invitation à ajouter un voyage')

    # exemple
    pg.click('#info-carte [data-act=exemple]'); pg.wait_for_timeout(1200)
    pg.screenshot(path=f'{OUT}/02-globe-exemple.png')
    sous = pg.inner_text('#sous-titre').lower()
    ok(sous.startswith('9 pays'), f'sous-titre après exemple : {sous}')

    # zoom +
    pg.click('#b-plus'); pg.wait_for_timeout(500); pg.click('#b-plus'); pg.wait_for_timeout(900)
    pg.screenshot(path=f'{OUT}/03-globe-zoom.png')
    pg.click('#b-centre'); pg.wait_for_timeout(800)

    # vue atlas
    pg.click('#b-vue'); pg.wait_for_timeout(900)
    pg.screenshot(path=f'{OUT}/04-atlas.png')
    pg.click('#b-plus'); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{OUT}/05-atlas-zoom.png')
    pg.reload(); pg.wait_for_timeout(1200)
    ok('Globe' in (pg.get_attribute('#b-vue', 'aria-label') or ''), 'vue Atlas gardée après rechargement')
    pg.click('#b-vue'); pg.wait_for_timeout(600)

    # liste des voyages
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/06-voyages.png', full_page=True)
    ok(pg.locator('#liste-voyages .voyage').count() == 7, 'liste : 7 voyages')

    # détail du voyage avec escale
    pg.click('text=New York'); pg.wait_for_timeout(500)
    ok('escale à Madrid' in pg.inner_text('#f-corps'), 'détail : escale à Madrid')
    pg.screenshot(path=f'{OUT}/07-detail.png')
    pg.click('#f-fermer'); pg.wait_for_timeout(300)

    # nouveau voyage : liste simple de villes
    pg.click('#b-nouveau'); pg.wait_for_timeout(400)
    V = lambda k: pg.locator(f'#f-corps [data-chemin="p:{k}"] input')
    def ville(k, texte, prendre=True):
        V(k).fill(texte); pg.wait_for_timeout(700)
        if prendre: pg.locator('.suggestions button').first.click(); pg.wait_for_timeout(150)
    V(0).fill('Mata Ut'); pg.wait_for_timeout(1500)
    sug = pg.locator('.suggestions button').first.inner_text()
    ok(sug.startswith('Mata-Utu') and 'Wallis' in sug, f'recherche « Mata Ut » → {sug.replace(chr(10), " ")}')
    ville(0, 'Sarag')
    ok(pg.input_value('[data-chemin="p:0"] input') == 'Saragosse', 'recherche « Sarag » → Saragosse')
    ville(1, 'Lis')
    ok(pg.input_value('[data-chemin="p:1"] input') == 'Lisbonne', 'recherche « Lis » → Lisbonne')
    pg.click('[data-ed=ajout]'); pg.wait_for_timeout(200); ville(2, 'Madri')
    pg.click('[data-ed=ajout]'); pg.wait_for_timeout(200); ville(3, 'Sevil')
    # ordre voulu : Saragosse, Séville (escale visitée), Madrid (escale), Lisbonne
    pg.click('[data-ed=bas][data-k="1"]'); pg.wait_for_timeout(150)   # Lisbonne ↓ : Sarag, Madrid, Lisbonne, Séville
    pg.click('[data-ed=bas][data-k="2"]'); pg.wait_for_timeout(150)   # Sarag, Madrid, Séville, Lisbonne
    pg.click('[data-ed=haut][data-k="2"]'); pg.wait_for_timeout(150)  # Sarag, Séville, Madrid, Lisbonne
    ordre = [pg.input_value(f'[data-chemin="p:{k}"] input') for k in range(4)]
    ok(ordre == ['Saragosse', 'Séville', 'Madrid', 'Lisbonne'], f'flèches : ordre {ordre}')
    pg.check('[data-escale="1"]'); pg.wait_for_timeout(150); pg.check('[data-visite="1"]')
    pg.check('[data-escale="2"]'); pg.wait_for_timeout(150)
    pg.click('[data-ed=mode][data-k="0"][data-m=train]'); pg.click('[data-ed=mode][data-k="1"][data-m=bus]'); pg.click('[data-ed=mode][data-k="2"][data-m=avion]')
    pg.locator('#ed-debut').press_sequentially('31022020'); pg.click('#ed-ok'); pg.wait_for_timeout(300)
    ok('incomplète' in pg.inner_text('#ed-erreur'), 'date : 31/02/2020 refusée')
    pg.fill('#ed-debut', ''); pg.locator('#ed-debut').press_sequentially('14022020')
    pg.click('[data-groupe-dates] [data-prec=mois]'); pg.wait_for_timeout(200)
    ok(pg.input_value('#ed-debut') == '02/2020', f"précision mois : conversion → {pg.input_value('#ed-debut')}")
    pg.fill('#ed-debut', ''); pg.fill('#ed-fin', '')
    pg.locator('#ed-debut').press_sequentially('062019')
    ok(pg.input_value('#ed-debut') == '06/2019' and pg.input_value('#ed-fin') == '06/2019', 'saisie clavier mois : 06/2019, retour rempli')
    pg.screenshot(path=f'{OUT}/08-editeur.png', full_page=True)
    pg.click('#ed-ok'); pg.wait_for_timeout(600)
    det = pg.inner_text('#f-corps')
    ok('escale à Madrid' in det and pg.inner_text('#f-titre') == 'Lisbonne, Séville', 'enregistrement : titre auto (Lisbonne + escale visitée Séville), escale Madrid')
    ok('juin 2019' in det, 'détail : date « juin 2019 »')
    ok('Séville · visitée' in det and 'Madrid · non visitée' in det, 'détail : escales visitée / non visitée')
    ok(det.index('Séville') < det.index('Madrid') and 'Train' in det and 'Bus' in det, 'détail : Séville puis Madrid, tronçons train puis bus')
    pg.screenshot(path=f'{OUT}/20-troncons.png')
    # --- cas qui bloquaient : boucle Bordeaux → escale → Bordeaux, ville répétée, sans date ---
    pg.click('#f-fermer'); pg.wait_for_timeout(300)
    pg.click('#b-nouveau'); pg.wait_for_timeout(400)
    V(0).fill('San Jos'); pg.wait_for_timeout(800)
    nb = pg.locator('.suggestions button').count()
    dt = pg.locator('.suggestions button small').first.inner_text()
    ok(nb >= 10 and 'hab.' in dt, f'homonymes : {nb} propositions avec détails ({dt})')
    box = pg.locator('.suggestions').bounding_box()
    ok(box['y'] + box['height'] <= 844, f"liste entièrement visible (bas à {int(box['y'] + box['height'])} px)")
    pg.screenshot(path=f'{OUT}/21-homonymes.png')
    V(0).fill('Bordeaux'); pg.wait_for_timeout(300); V(1).focus(); pg.wait_for_timeout(700)
    ok('ok' in pg.locator('[data-chemin="p:0"]').get_attribute('class'), 'nom tapé en entier sans toucher la liste : ville reconnue')
    ok('villes déjà dans ce voyage' in pg.inner_text('.suggestions').lower(), 'champ vide : villes du voyage proposées')
    ville(1, 'Arcachon')
    ok(pg.locator('[data-ed=retour]').count() == 1, 'bouton « Retour à Bordeaux » affiché')
    pg.click('[data-ed=retour]'); pg.wait_for_timeout(300)
    ok(pg.input_value('[data-chemin="p:2"] input') == 'Bordeaux', 'retour au départ : 3e ville Bordeaux')
    pg.check('[data-escale="1"]'); pg.wait_for_timeout(150); pg.check('[data-visite="1"]')
    pg.click('[data-ed=ajout]'); pg.wait_for_timeout(200); ville(3, 'Bordeaux')  # même ville deux fois de suite
    pg.click('[data-ed=ajout]'); pg.wait_for_timeout(200)                          # ligne vide laissée
    pg.click('#ed-ok'); pg.wait_for_timeout(900)
    ok(pg.inner_text('#f-titre') != 'Nouveau voyage', f"boucle Bordeaux → Arcachon (escale) → Bordeaux, sans date : enregistrée ({pg.inner_text('#f-titre')})")
    det = pg.inner_text('#f-corps')
    ok(det.count('Bordeaux') == 2 and 'Dates non précisées' in det, 'doublon fusionné, ligne vide ignorée, dates facultatives')
    pg.screenshot(path=f'{OUT}/22-boucle.png')
    # nom inconnu : message clair
    pg.click('#f-fermer'); pg.wait_for_timeout(300)
    pg.click('#b-nouveau'); pg.wait_for_timeout(400)
    ville(0, 'Paris'); V(1).fill('Zzzzqx'); pg.click('#ed-ok'); pg.wait_for_timeout(700)
    ok('n’est pas reconnue' in pg.inner_text('#ed-erreur') and pg.locator('.a-revoir').count() == 1, 'ville inconnue : message et champ entouré')
    pg.click('#f-fermer'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages >> text=Lisbonne'); pg.wait_for_timeout(400)
    pg.click('#d-voir'); pg.wait_for_timeout(1200)
    pg.screenshot(path=f'{OUT}/09-cible.png')
    vs = pg.evaluate("(async()=>{const r=indexedDB.open('odyssee');return await new Promise(o=>{r.onsuccess=()=>{const q=r.result.transaction('kv').objectStore('kv').get('voyages');q.onsuccess=()=>o(q.result.length)}})})()")
    ok(vs == 9, f'IndexedDB : {vs} voyages')

    # filtre
    pg.click('#b-filtre'); pg.wait_for_timeout(300)
    pg.click('[data-f=mode][data-v=train]'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{OUT}/10-filtre.png')
    pg.click('[data-f=ok]'); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{OUT}/11-carte-train.png')
    pg.click('#b-filtre'); pg.click('[data-f=raz]'); pg.click('[data-f=ok]'); pg.wait_for_timeout(400)

    # tap sur un pays (centre du globe après recentrage)
    pg.click('#b-centre'); pg.wait_for_timeout(900)
    box = pg.locator('#carte').bounding_box()
    pos = pg.evaluate("(()=>{const p=d3.geoOrthographic();return null})()")
    pg.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); pg.wait_for_timeout(700)
    pg.screenshot(path=f'{OUT}/12-tap.png')
    ok(pg.locator('#feuille.ouvert').count() == 1, 'tap au centre du globe : une fiche s’ouvre')
    pg.click('#f-fermer')

    # --- Étape 2 : notes ---
    pg.click('[data-onglet=notes]'); pg.wait_for_timeout(300)
    ok('Aucune note' in pg.inner_text('#liste-notes'), 'notes : état vide')
    pg.click('#b-note'); pg.wait_for_timeout(400)
    pg.click('[data-ne=rat][data-v=ville]'); pg.wait_for_timeout(200)
    pg.locator('[data-chemin=nv] input').fill('Rom'); pg.wait_for_timeout(700)
    pg.locator('.suggestions button').first.click()
    pg.fill('#ne-titre', 'Trattoria da Enzo')
    pg.fill('#ne-texte', 'Carbonara mémorable.\nRéserver à l’avance.')
    pg.fill('#ne-lien', 'photos.app/abc')
    pg.click('#ne-ok'); pg.wait_for_timeout(300)
    ok('https://' in pg.inner_text('#ne-erreur'), 'note : lien invalide refusé')
    pg.fill('#ne-lien', 'https://photos.app.goo.gl/abc123')
    pg.screenshot(path=f'{OUT}/14-note-editeur.png')
    pg.click('#ne-ok'); pg.wait_for_timeout(400)
    ok('Rome' in pg.inner_text('#f-corps') and 'album' in pg.inner_text('#f-corps').lower(), 'note : détail avec ville et album')
    pg.screenshot(path=f'{OUT}/15-note-detail.png')
    pg.click('[data-rat]'); pg.wait_for_timeout(400)
    ok('Trattoria' in pg.inner_text('#f-corps'), 'fiche ville Rome : la note apparaît')
    pg.click('#f-fermer'); pg.wait_for_timeout(300)
    pg.evaluate("Od.ui.fichePays('IT')"); pg.wait_for_timeout(400)
    ok('Trattoria' in pg.inner_text('#f-corps'), 'fiche pays Italie : la note de Rome apparaît')
    pg.click('#f-fermer'); pg.wait_for_timeout(300)
    # note depuis un voyage
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages >> text=Marrakech'); pg.wait_for_timeout(400)
    pg.click('#f-corps [data-note-nouvelle]'); pg.wait_for_timeout(400)
    ok(pg.locator('[data-ne=rat][data-v=voyage].on').count() == 1, 'note depuis un voyage : rattachement prérempli')
    pg.fill('#ne-titre', 'Riad'); pg.click('#ne-ok'); pg.wait_for_timeout(400)
    pg.click('#f-fermer'); pg.wait_for_timeout(300)
    pg.click('[data-onglet=notes]'); pg.wait_for_timeout(300)
    ok(pg.locator('#liste-notes .note').count() == 2, 'notes : 2 notes listées')
    pg.fill('#n-q', 'carbo'); pg.wait_for_timeout(300)
    ok(pg.locator('#liste-notes .note').count() == 1, 'notes : recherche « carbo »')
    pg.screenshot(path=f'{OUT}/16-notes.png')

    # --- Étape 2 : liens ---
    pg.click('[data-onglet=liens]'); pg.wait_for_timeout(300)
    n0 = pg.locator('#liste-liens a.lien').count()
    ok(n0 == 18, f'liens : {n0} liens fournis')
    pg.screenshot(path=f'{OUT}/17-liens.png', full_page=True)
    pg.click('#b-organiser'); pg.wait_for_timeout(200)
    pg.click('[data-lo=ajout]'); pg.wait_for_timeout(300)
    pg.fill('#le-nom', 'Ryanair'); pg.fill('#le-url', 'ryanair')
    pg.click('#le-ok'); ok('https://' in pg.inner_text('#le-erreur'), 'lien : adresse invalide refusée')
    pg.fill('#le-url', 'https://www.ryanair.com'); pg.click('#le-ok'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{OUT}/18-liens-orga.png')
    pg.click('#b-organiser'); pg.wait_for_timeout(200)
    ok(pg.locator('#liste-liens a.lien').count() == 19, 'liens : lien perso ajouté')
    pg.evaluate("() => { window.__ouvert = []; window.open = (u, t) => { window.__ouvert.push([u, t]); return null; }; }")
    pg.locator('#liste-liens a.lien').first.click(); pg.wait_for_timeout(200)
    ouv = pg.evaluate('window.__ouvert')
    ok(ouv and ouv[0][0].startswith('https://www.google.com/travel/flights') and ouv[0][1] == '_blank', f'lien : ouverture externe {ouv}')
    ok(pg.url.startswith('http://127.0.0.1'), 'lien : l’appli reste ouverte')
    pg.reload(); pg.wait_for_timeout(1000)
    pg.click('[data-onglet=liens]'); pg.wait_for_timeout(300)
    ok(pg.locator('#liste-liens a.lien').count() == 19, 'liens : gardés après rechargement')
    pg.click('[data-onglet=carte]'); pg.wait_for_timeout(300)

    # --- Mise à jour ---
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages [data-act=maj]'); pg.wait_for_timeout(800)
    ok('dernière version (0.2.8)' in pg.inner_text('#toast'), f"web : déjà à jour → {pg.inner_text('#toast')}")
    pg.route('**/version.json*', lambda r: r.fulfill(status=200, content_type='application/json', body='{"version":"0.3.0","natif":7}', headers={'access-control-allow-origin': '*'}))
    pg.click('#liste-voyages [data-act=maj]'); pg.wait_for_timeout(800)
    ok('0.3.0' in pg.inner_text('#f-corps'), 'web : nouvelle version proposée')
    pg.click('#mj-plus-tard'); pg.wait_for_timeout(300)
    # APK simulé : build 7 → mise à jour en direct du paquet web
    pg.evaluate("""() => {
      window.__lu = [];
      Capacitor.isNativePlatform = () => true;
      const lu = { ready: async () => ({}), downloadBundle: async o => { window.__lu.push(['dl', o.url, o.bundleId]); }, setNextBundle: async o => { window.__lu.push(['next', o.bundleId]); }, reload: async () => { window.__lu.push(['reload']); } };
      window.__build = '7';
      Od.plugin = n => n === 'LiveUpdate' ? lu : { getInfo: async () => ({ version: '0.2.5', build: window.__build }), addListener: () => {} };
      window.__url = null; Od.ouvrirExterne = u => { window.__url = u; };
    }""")
    pg.click('#liste-voyages [data-act=maj]'); pg.wait_for_timeout(800)
    ok('sans rien réinstaller' in pg.inner_text('#f-corps'), 'APK build 7 : mise à jour en direct proposée')
    pg.screenshot(path=f'{OUT}/19-maj.png')
    pg.click('#mj-ok'); pg.wait_for_timeout(1200)
    lu = pg.evaluate('window.__lu')
    ok(lu and lu[0][0] == 'dl' and lu[0][1].endswith('/releases/download/web-v0.3.0/odyssee-web-0.3.0.zip') and ['next', '0.3.0'] in lu and ['reload'] in lu, f'APK : paquet téléchargé puis appliqué {lu}')
    # APK ancien (build 6 < natif 7) → nouvel APK à installer
    rel = json.dumps({"tag_name": "v0.2.5-b7", "assets": [{"name": "Odyssee-0.2.5-b7.apk", "size": 6900000, "browser_download_url": "https://github.com/ChrisSorbadere/Odyssee/releases/download/v0.2.5-b7/Odyssee-0.2.5-b7.apk"}]})
    pg.route('https://api.github.com/**', lambda r: r.fulfill(status=200, content_type='application/json', body=rel, headers={'access-control-allow-origin': '*'}))
    pg.evaluate("window.__build = '6'")
    pg.click('#liste-voyages [data-act=maj]'); pg.wait_for_timeout(800)
    ok('build 7' in pg.inner_text('#f-corps') and 'Ne désinstalle pas' in pg.inner_text('#f-corps'), 'APK build 6 : nouvel APK demandé, avertissement données')
    pg.click('#mj-ok'); pg.wait_for_timeout(200)
    ok((pg.evaluate('window.__url') or '').endswith('Odyssee-0.2.5-b7.apk'), 'APK : téléchargement du fichier .apk')
    pg.unroute('https://api.github.com/**'); pg.unroute('**/version.json*')
    pg.reload(); pg.wait_for_timeout(1000)

    # hors ligne
    pg.wait_for_timeout(1500)
    ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(1500)
    ok('pays' in pg.inner_text('#sous-titre').lower(), 'hors ligne : appli rechargée depuis le cache')
    ctx.set_offline(False)

    # petit écran
    pg.set_viewport_size({'width': 360, 'height': 640}); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{OUT}/13-petit.png')
    larg = pg.evaluate('document.documentElement.scrollWidth')
    ok(larg <= 360, f'petit écran : pas de débordement ({larg}px)')
    b.close()

srv.shutdown()
ok(not erreurs, 'console sans erreur' + ('' if not erreurs else ' : ' + ' | '.join(erreurs[:5])))
print('\n' + ('TOUT EST BON' if not echecs else f'{len(echecs)} échec(s)'))
