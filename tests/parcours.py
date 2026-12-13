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

    # nouveau voyage avec escale
    pg.click('#b-nouveau'); pg.wait_for_timeout(400)
    champs = pg.locator('#f-corps .ville-champ input')
    champs.nth(0).fill('Mata Ut'); pg.wait_for_timeout(1500)
    sug = pg.locator('.suggestions button').first.inner_text()
    ok(sug.startswith('Mata-Utu') and 'Wallis' in sug, f'recherche « Mata Ut » → {sug.replace(chr(10), " ")}')
    champs.nth(0).fill('Sarag'); pg.wait_for_timeout(800)
    ok(pg.locator('.suggestions button').first.inner_text().startswith('Saragosse'), 'recherche « Sarag » → Saragosse')
    pg.locator('.suggestions button').first.click()
    champs.nth(1).fill('Lis'); pg.wait_for_timeout(600)
    sug = pg.locator('.suggestions button').first.inner_text()
    ok(sug.startswith('Lisbonne'), f'recherche « Lis » → {sug.splitlines()[0]}')
    pg.locator('.suggestions button').first.click()
    pg.click('[data-ed=escale]'); pg.wait_for_timeout(300)
    pg.locator('[data-chemin="s:0:0"] input').fill('Madri'); pg.wait_for_timeout(600)
    pg.locator('.suggestions button').first.click()
    pg.click('#ed-ok'); pg.wait_for_timeout(300)
    ok('date de départ' in pg.inner_text('#ed-erreur'), 'validation : date de départ demandée')
    pg.locator('#ed-debut').press_sequentially('31022020'); pg.click('#ed-ok'); pg.wait_for_timeout(200)
    ok('impossible' in pg.inner_text('#ed-erreur'), 'date : 31/02/2020 refusée')
    pg.fill('#ed-debut', ''); pg.locator('#ed-debut').press_sequentially('14022020')
    pg.click('[data-groupe-dates] [data-prec=mois]'); pg.wait_for_timeout(200)
    ok(pg.input_value('#ed-debut') == '02/2020', f"précision mois : conversion → {pg.input_value('#ed-debut')}")
    pg.fill('#ed-debut', ''); pg.fill('#ed-fin', '')
    pg.locator('#ed-debut').press_sequentially('062019')
    ok(pg.input_value('#ed-debut') == '06/2019' and pg.input_value('#ed-fin') == '06/2019', 'saisie clavier mois : 06/2019, retour rempli')
    pg.screenshot(path=f'{OUT}/08-editeur.png')
    pg.click('#ed-ok'); pg.wait_for_timeout(500)
    ok('escale à Madrid' in pg.inner_text('#f-corps') and pg.inner_text('#f-titre') == 'Lisbonne', 'enregistrement : titre auto Lisbonne, escale Madrid')
    ok('juin 2019' in pg.inner_text('#f-corps'), 'détail : date « juin 2019 »')
    pg.click('#d-voir'); pg.wait_for_timeout(1200)
    pg.screenshot(path=f'{OUT}/09-cible.png')
    vs = pg.evaluate("(async()=>{const r=indexedDB.open('odyssee');return await new Promise(o=>{r.onsuccess=()=>{const q=r.result.transaction('kv').objectStore('kv').get('voyages');q.onsuccess=()=>o(q.result.length)}})})()")
    ok(vs == 8, f'IndexedDB : {vs} voyages')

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
