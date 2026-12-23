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

def fermer():
    pg.click('#f-fermer'); pg.wait_for_timeout(80)
    if pg.locator('#dialogue').is_visible(): pg.click('#dialogue [data-rep="1"]')  # saisie de test abandonnée
def restaurer():
    pg.click('#rs-ok'); pg.wait_for_selector('#dialogue [data-rep="1"]'); pg.click('#dialogue [data-rep="1"]'); pg.wait_for_timeout(3500)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: m.type == 'error' and 'ERR_TUNNEL_CONNECTION_FAILED' not in m.text and erreurs.append(m.text))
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
    fermer(); pg.wait_for_timeout(300)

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
    fermer(); pg.wait_for_timeout(300)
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
    fermer(); pg.wait_for_timeout(300)
    pg.click('#b-nouveau'); pg.wait_for_timeout(400)
    ville(0, 'Paris'); V(1).fill('Zzzzqx'); pg.click('#ed-ok'); pg.wait_for_timeout(700)
    ok('n’est pas reconnue' in pg.inner_text('#ed-erreur') and pg.locator('.a-revoir').count() == 1, 'ville inconnue : message et champ entouré')
    fermer(); pg.wait_for_timeout(300)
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
    fermer()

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
    fermer(); pg.wait_for_timeout(300)
    pg.evaluate("Od.ui.fichePays('IT')"); pg.wait_for_timeout(400)
    ok('Trattoria' in pg.inner_text('#f-corps'), 'fiche pays Italie : la note de Rome apparaît')
    fermer(); pg.wait_for_timeout(300)
    # note depuis un voyage
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages >> text=Marrakech'); pg.wait_for_timeout(400)
    pg.click('#f-corps [data-note-nouvelle]'); pg.wait_for_timeout(400)
    ok(pg.locator('[data-ne=rat][data-v=voyage].on').count() == 1, 'note depuis un voyage : rattachement prérempli')
    pg.fill('#ne-titre', 'Riad'); pg.click('#ne-ok'); pg.wait_for_timeout(400)
    fermer(); pg.wait_for_timeout(300)
    pg.click('[data-onglet=notes]'); pg.wait_for_timeout(300)
    ok(pg.locator('#liste-notes .note').count() == 2, 'notes : 2 notes listées')
    pg.fill('#n-q', 'carbo'); pg.wait_for_timeout(300)
    ok(pg.locator('#liste-notes .note').count() == 1, 'notes : recherche « carbo »')
    pg.screenshot(path=f'{OUT}/16-notes.png')

    # --- Étape 2 : liens ---
    pg.click('[data-onglet=liens]'); pg.wait_for_timeout(300)
    n0 = pg.locator('#liste-liens a.lien').count()
    ok(n0 == 30, f'liens : {n0} liens fournis')
    pg.screenshot(path=f'{OUT}/17-liens.png', full_page=True)
    pg.click('#b-organiser'); pg.wait_for_timeout(200)
    pg.click('[data-lo=ajout]'); pg.wait_for_timeout(300)
    pg.fill('#le-nom', 'Ryanair'); pg.fill('#le-url', 'ryanair')
    pg.click('#le-ok'); ok('https://' in pg.inner_text('#le-erreur'), 'lien : adresse invalide refusée')
    pg.fill('#le-url', 'https://www.ryanair.com'); pg.click('#le-ok'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{OUT}/18-liens-orga.png')
    pg.click('#b-organiser'); pg.wait_for_timeout(200)
    ok(pg.locator('#liste-liens a.lien').count() == 31, 'liens : lien perso ajouté')
    pg.evaluate("() => { window.__ouvert = []; window.open = (u, t) => { window.__ouvert.push([u, t]); return null; }; }")
    pg.locator('#liste-liens a.lien').first.click(); pg.wait_for_timeout(200)
    ouv = pg.evaluate('window.__ouvert')
    ok(ouv and ouv[0][0].startswith('https://www.google.com/travel/flights') and ouv[0][1] == '_blank', f'lien : ouverture externe {ouv}')
    ok(pg.url.startswith('http://127.0.0.1'), 'lien : l’appli reste ouverte')
    pg.reload(); pg.wait_for_timeout(1000)
    pg.click('[data-onglet=liens]'); pg.wait_for_timeout(300)
    ok(pg.locator('#liste-liens a.lien').count() == 31, 'liens : gardés après rechargement')
    pg.click('[data-onglet=carte]'); pg.wait_for_timeout(300)

    # --- Étape 3 : valise ---
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages >> text=Athènes'); pg.wait_for_timeout(400)
    ok('0/26' in pg.inner_text('#f-corps') and '0/14' in pg.inner_text('#f-corps'), 'une seule liste : 26 éléments pour la Grèce, dont 14 de valise')
    pg.click('[data-avant][data-vue=valise]'); pg.wait_for_timeout(300)
    ok(pg.locator('[data-av-coche]').count() == 14, 'vue Valise : 14 éléments')
    pg.check('[data-av-coche="v-passeport-ou-carte-d-identite"]'); pg.check('[data-av-coche="v-batterie-externe"]')
    pg.click('#av-ajout'); pg.wait_for_timeout(200)
    ok(pg.locator('#ae-type .on').get_attribute('data-type') == 'valise' and pg.locator('#ae-j .on').inner_text() == 'La veille', 'ajout depuis la valise : « Valise » et « La veille » déjà choisis')
    pg.screenshot(path=f'{OUT}/24-ajout.png')
    pg.fill('#ae-t', 'Guide de voyage'); pg.check('#ae-garder'); pg.click('#ae-ok'); pg.wait_for_timeout(400)
    ok('2/15' in pg.inner_text('.av-vues') and 'Déjà dans la valise' in pg.inner_text('#f-corps').replace('DÉJÀ', 'Déjà'), 'valise : 2/15, cochés regroupés en bas')
    ok(pg.evaluate("Od.Avant.modele().some(x => x.t === 'Guide de voyage' && x.type === 'valise')"), 'case « Garder » : dans la liste de base')
    pg.screenshot(path=f'{OUT}/25-valise.png')
    fermer(); pg.click('[data-onglet=carte]'); pg.wait_for_timeout(400)
    ok('2/15' in pg.inner_text('#info-carte'), 'carte : prochain départ avec valise 2/15')

    # --- Alarme de valise ---
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages >> text=Athènes'); pg.wait_for_timeout(400)
    vid = pg.evaluate("Od.ui.voyages().find(v => v.titre.includes('Athènes')).id")
    pg.click('[data-al=editer]'); pg.wait_for_timeout(300)
    ok(pg.locator('.al-form #al-date').count() == 1 and 'bandeau' in pg.inner_text('.al-form'), 'alarme : formulaire + info version web (bandeau)')
    pg.fill('#al-date', '01/01/2020'); pg.fill('#al-heure', ''); pg.type('#al-heure', '1830'); pg.click('.al-form [type=submit]'); pg.wait_for_timeout(300)
    ok(pg.input_value('#al-heure') == '18:30' and 'déjà passée' in pg.inner_text('#al-err'), 'alarme : heure masquée HH:MM, date passée refusée')
    pg.screenshot(path=f'{OUT}/40-alarme-form.png')
    pg.fill('#al-date', '24/12/2099'); pg.click('.al-form [type=submit]'); pg.wait_for_timeout(600)
    ok(pg.evaluate(f"Od.ui.voyages().find(v => v.id === '{vid}').alarmeValise") == '2099-12-24T18:30' and 'Alarme' in pg.inner_text('.al-ligne'), 'alarme : enregistrée (2099-12-24T18:30) et affichée')
    ok('e-mail' not in pg.inner_text('#f-corps').lower(), 'alarme : plus aucune mention d’e-mail')
    pg.screenshot(path=f'{OUT}/41-alarme.png')
    # notification simulée (APK récent) : alarme + 2 relances, annulées si tout est coché ou si la liste a été vue
    res = pg.evaluate("""async () => {
      const o = { plugin: Od.plugin, dispo: Od.pluginDispo }, appels = [];
      const ln = { checkPermissions: async () => ({ display: 'granted' }), requestPermissions: async () => ({ display: 'granted' }), createChannel: async c => appels.push(['canal', c.id, c.sound]),
        cancel: async x => appels.push(['cancel', x.notifications.map(n => n.id)]), schedule: async x => appels.push(['schedule', x.notifications]), getPending: async () => ({ notifications: [] }), addListener: () => {} };
      Od.pluginDispo = n => n === 'LocalNotifications'; Od.plugin = n => (n === 'LocalNotifications' ? ln : o.plugin(n));
      const v = { id: 'tst1', titre: 'Test', statut: 'prevu', alarmeValise: '2099-01-01T10:00', prep: 1, etapes: [], trajets: [], avant: { p2: true }, retires: Od.Avant.modele().map(x => x.id), avantPerso: [{ id: 'p1', j: 1, t: 'Chargeur', type: 'valise' }, { id: 'p2', j: 1, t: 'Passeport', type: 'valise' }] };
      const e1 = await Od.Alarme.planifier(v, { immediat: true });
      const s = (appels.find(a => a[0] === 'schedule') || [, []])[1];
      const t0 = new Date('2099-01-01T10:00').getTime();
      const r = { e1, n: s.length, ecarts: s.map(x => (x.schedule.at.getTime() - t0) / 60000), ids: s.map(x => x.id), extra: s[0] && s[0].extra.voyage, canal: s[0] && s[0].channelId, titre2: s[1] && s[1].title, corps: s[0] && s[0].body };
      // relance déjà passée : seule la dernière reste
      const v2 = { ...v, id: 'tst2', alarmeValise: new Date(Date.now() - 40 * 60000).toISOString().slice(0, 16) };
      v2.alarmeValise = (d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'))(new Date(Date.now() - 40 * 60000));
      appels.length = 0; await Od.Alarme.planifier(v2, { immediat: true });
      r.restantes = ((appels.find(a => a[0] === 'schedule') || [, []])[1]).map(x => x.title);
      // liste vue après l'heure → plus rien
      Od.Alarme.marquerVue(v2); appels.length = 0; await Od.Alarme.planifier(v2, { immediat: true });
      r.apresVue = appels.map(a => a[0]);
      v.avant.p1 = true; appels.length = 0;
      r.e2 = await Od.Alarme.planifier(v, { immediat: true }); r.apres = appels.map(a => a[0]); r.annules = (appels[0] || [, []])[1].length;
      Od.plugin = o.plugin; Od.pluginDispo = o.dispo; return r;
    }""")
    ok(res['e1'] == 'ok' and res['n'] == 3 and res['ecarts'] == [0, 30, 120] and res['extra'] == 'tst1' and res['canal'] == 'valise' and res['titre2'].startswith('Rappel') and '1 élément' in res['corps'], f'notification + relances 30 min et 2 h ({res})')
    ok(res['restantes'] == ['Rappel · Valise · Test'], f'relances déjà passées ignorées ({res["restantes"]})')
    ok(res['apresVue'] == ['cancel'], 'liste vue après l’alarme : relances annulées')
    ok(res['e2'] == 'aucune' and res['apres'] == ['cancel'] and res['annules'] == 3, 'tout coché : alarme et relances annulées')
    # ouverture sur « ce qui manque »
    fermer(); pg.wait_for_timeout(200)
    pg.evaluate(f"Od.Alarme.ouvrir('{vid}')"); pg.wait_for_timeout(600)
    ok('2/15' in pg.locator('.av-vues .on').inner_text() and pg.locator('[data-av-coche]').count() == 15, 'alarme : ouvre la vue Valise, éléments cochés visibles')
    pg.screenshot(path=f'{OUT}/43-manque.png')
    fermer(); pg.wait_for_timeout(200)
    # alarme passée → bandeau sur la carte, ouvre la valise ; reste tant que ce n'est pas coché
    pg.evaluate(f"() => {{ const v = Od.ui.voyages().find(v => v.id === '{vid}'); const d = new Date(Date.now() - 3600000); v.alarmeValise = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); Od.ui.sauverVoyages(); }}")
    pg.wait_for_timeout(400); pg.reload(); pg.wait_for_timeout(2000)
    ok(pg.locator('#alerte-valise').count() == 1 and '13 à vérifier' in pg.inner_text('#alerte-valise'), 'carte : bandeau « 13 à vérifier » après l’heure')
    ok(not pg.evaluate("document.querySelector('#feuille').classList.contains('ouvert')"), 'démarrage : rien ne s’ouvre tout seul')
    pg.screenshot(path=f'{OUT}/45-bandeau-valise.png')
    pg.click('#alerte-valise'); pg.wait_for_timeout(600)
    ok('2/15' in pg.locator('.av-vues .on').inner_text(), 'bandeau : ouvre la vue Valise')
    ok(pg.evaluate(f"(v => v.alarmeVue === v.alarmeValise)(Od.ui.voyages().find(v => v.id === '{vid}'))"), 'liste ouverte : marquée vue (plus de relance)')
    fermer(); pg.click('[data-onglet=carte]'); pg.wait_for_timeout(300)
    ok(pg.locator('#alerte-valise').count() == 1, 'bandeau toujours là tant que la valise n’est pas cochée')
    pg.evaluate(f"() => {{ const v = Od.ui.voyages().find(v => v.id === '{vid}'); v._a = v.avant; v.avant = {{ ...v.avant }}; Od.Avant._tests.taches(v).forEach(x => {{ v.avant[x.id] = true; }}); Od.ui.sauverVoyages(); }}"); pg.wait_for_timeout(300)
    ok(pg.locator('#alerte-valise').count() == 0, 'tout coché : bandeau retiré')
    pg.evaluate(f"() => {{ const v = Od.ui.voyages().find(v => v.id === '{vid}'); v.avant = v._a; delete v._a; Od.ui.sauverVoyages(); }}"); pg.wait_for_timeout(300)
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages >> text=Athènes'); pg.wait_for_timeout(400)
    pg.click('[data-al=suppr]'); pg.wait_for_timeout(300)
    ok(not pg.evaluate(f"Od.ui.voyages().find(v => v.id === '{vid}').alarmeValise") and pg.locator('#alerte-valise').count() == 0, 'alarme supprimée : plus de bandeau')
    fermer(); pg.wait_for_timeout(200)
    pg.click('[data-onglet=carte]'); pg.wait_for_timeout(300)

    # --- Avant de partir et fiche pays ---
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages >> text=Athènes'); pg.wait_for_timeout(500)
    sec = pg.inner_text('#f-corps')
    ok('2/27' in sec and 'préparatifs et valise' in sec.lower(), 'fiche : 2/27')
    pg.click('[data-avant][data-vue=tout]'); pg.wait_for_timeout(400)
    ok('Visa' not in pg.inner_text('#f-corps') and 'européenne' in pg.inner_text('#f-corps'), 'Grèce (UE) : pas de visa, carte européenne proposée')
    pg.check('[data-av-coche=a1]')
    pg.click('#av-ajout'); pg.fill('#ae-t', 'Faire garder le chat'); pg.click('#ae-j [data-j="7"]'); pg.click('#ae-ok'); pg.wait_for_timeout(400)
    ok('Faire garder le chat' in pg.inner_text('#f-corps') and not pg.evaluate("Od.Avant.modele().some(x => x.t === 'Faire garder le chat')"), 'ajout propre au voyage')
    pg.click('[data-av-edit=d5]'); pg.wait_for_timeout(300)
    pg.fill('#ae-t', 'Maison : arroser les plantes et fermer l’eau'); pg.click('#ae-ok'); pg.wait_for_timeout(400)
    ok('fermer l’eau' in pg.inner_text('#f-corps') and pg.evaluate("Od.Avant.modele().some(x => x.id === 'd5' && x.t.includes('fermer'))"), 'élément de base modifié depuis le voyage')
    pg.click('[data-av-edit=c6]'); pg.wait_for_timeout(300); pg.click('#ae-suppr'); pg.wait_for_timeout(400)
    ok(pg.locator('[data-av-coche=c6]').count() == 0 and pg.locator('[data-av-remettre=c6]').count() == 1 and pg.evaluate("Od.Avant.modele().some(x => x.id === 'c6')"), 'retiré du voyage seulement, présent dans « Retirés »')
    pg.locator('[data-av-edit^=p]').click(); pg.wait_for_timeout(300); pg.check('#ae-garder'); pg.click('#ae-ok'); pg.wait_for_timeout(400)
    ok(pg.evaluate("Od.Avant.modele().some(x => x.t === 'Faire garder le chat')") and pg.locator('.av-ligne', has_text='Faire garder le chat').count() == 1, '« Garder » sur un ajout : dans la base, sans doublon')
    pg.screenshot(path=f'{OUT}/29-avant.png')
    pg.click('[data-av-pays=GR]'); pg.wait_for_timeout(500)
    fp = pg.inner_text('#f-corps')
    ok('Athènes' in fp and 'à droite' in fp and '112' in fp and 'par rapport à Saragosse' in fp, 'fiche Grèce : capitale, conduite, 112, décalage horaire')
    pg.screenshot(path=f'{OUT}/30-fiche-pays.png')
    pg.evaluate("Od.ui.fichePays('MA')"); pg.wait_for_timeout(400)
    fm = pg.inner_text('#f-corps')
    ok('Rabat' in fm and 'MAD' in fm and 'assurance voyage indispensable' in fm, 'fiche Maroc : Rabat, dirham, pas de carte européenne')
    pg.evaluate("Od.ui.fichePays('GB')"); pg.wait_for_timeout(400)
    ok('à gauche' in pg.inner_text('#f-corps'), 'fiche Royaume-Uni : conduite à gauche')
    fermer(); pg.click('#liste-voyages >> text=Athènes'); pg.wait_for_timeout(400)
    ok('3/27' in pg.inner_text('#f-corps'), 'fiche : 3/27 après une case cochée, un ajout et un retrait')
    fermer(); pg.wait_for_timeout(300)

    # --- Statut déduit des dates ---
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#b-nouveau'); pg.wait_for_timeout(400)
    V(0).fill('Saragosse'); pg.wait_for_timeout(300); V(1).fill('Punta Cana'); pg.wait_for_timeout(300); pg.click('#ed-titre'); pg.wait_for_timeout(600)
    pg.locator('#ed-debut').press_sequentially('28122027'); pg.wait_for_timeout(200)
    ok(pg.locator('[data-ed=statut][data-v=prevu].on').count() == 1, 'date à venir : statut passe tout seul à « Prévu »')
    pg.click('[data-ed=statut][data-v=fait]'); pg.wait_for_timeout(200)
    ok(pg.locator('[data-ed=statut][data-v=prevu].on').count() == 1, 'clic sur « Réalisé » refusé pour une date à venir')
    pg.click('#ed-ok'); pg.wait_for_timeout(700)
    ok('Prévu' in pg.inner_text('#f-corps') and 'Préparatifs et valise' in pg.inner_text('#f-corps').replace('AVANT DE PARTIR', 'Préparatifs et valise'), 'voyage à venir enregistré « Prévu », préparatifs accessibles')
    vid = pg.evaluate("Od.ui.voyages().find(v => v.titre.includes('Punta')).id")
    pg.evaluate(f"""() => new Promise(o => {{ const r = indexedDB.open('odyssee'); r.onsuccess = () => {{ const s = r.result.transaction('kv', 'readwrite').objectStore('kv'); const q = s.get('voyages'); q.onsuccess = () => {{ const l = q.result; l.find(v => v.id === '{vid}').statut = 'fait'; s.put(l, 'voyages').onsuccess = o; }}; }}; }})""")
    pg.reload(); pg.wait_for_timeout(1200)
    ok(pg.evaluate(f"Od.ui.voyages().find(v => v.id === '{vid}').statut") == 'prevu', 'voyage futur enregistré « réalisé » : corrigé au démarrage')
    pg.evaluate(f"""() => {{ const l = Od.ui.voyages(); const i = l.findIndex(v => v.id === '{vid}'); l.splice(i, 1); Od.ui.sauverVoyages(); }}""")
    pg.wait_for_timeout(300)

    # --- Réservations et budget ---
    pg.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"base":"EUR","date":"2026-12-11","rates":{"USD":1.1,"GBP":0.85}}', headers={'access-control-allow-origin': '*'}))
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages >> text=Athènes'); pg.wait_for_timeout(500)
    pg.click('[data-resa-nouv]'); pg.wait_for_timeout(400)
    pg.fill('#re-titre', 'Vol Saragosse – Athènes'); pg.locator('#re-date').press_sequentially('14042027')
    pg.locator('#re-heure').press_sequentially('0835'); pg.fill('#re-de', 'Saragosse'); pg.fill('#re-a', 'Athènes')
    pg.fill('#re-num', 'Vueling VY1234'); pg.fill('#re-conf', 'XK7P2Q'); pg.fill('#re-prix', '189,90')
    pg.locator('.re-photo').nth(1).set_input_files(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'passeport-test.jpg')); pg.wait_for_timeout(1200)
    pg.click('#re-ok'); pg.wait_for_timeout(600)
    det = pg.inner_text('#f-corps')
    ok('XK7P2Q' in det and '08:35' in det and pg.locator('#rd-vig img').count() == 1, 'réservation : vol avec référence, heure et billet en photo')
    pg.click('#rd-retour'); pg.wait_for_timeout(400)
    pg.click('[data-dep-nouv]'); pg.wait_for_timeout(300)
    pg.fill('#dp-m', '100'); pg.select_option('#dp-dev', 'USD'); pg.fill('#dp-l', 'Musée'); pg.click('#dp-cats [data-c=activites]')
    pg.click('#dp-ok'); pg.wait_for_timeout(500)
    pg.click('[data-bud=regler]'); pg.fill('#bp-m', '1000'); pg.click('#bp-ok'); pg.wait_for_timeout(500)
    det = pg.inner_text('#f-corps').replace('\xa0', ' ')
    ok('280,81' in det and '1 000' in det, f"budget : 189,90 € + 100 USD = 280,81 € sur 1 000 € ({det[det.find('BUDGET') if 'BUDGET' in det else 0:][:80]!r})")
    pg.click('[data-dep-nouv]'); pg.wait_for_timeout(300)
    pg.fill('#dp-m', '200'); pg.select_option('#dp-dev', 'MAD'); pg.click('#dp-ok'); pg.wait_for_timeout(900)
    ok('MAD' in pg.inner_text('#f-titre'), 'devise sans taux BCE : taux demandé')
    pg.fill('#tx-m', '10'); pg.click('#tx-ok'); pg.wait_for_timeout(500)
    ok('300,81' in pg.inner_text('#f-corps'), 'taux perso 1 € = 10 MAD : total 300,81 €')
    pg.evaluate("() => { const c = document.querySelector('#f-corps'); const s = [...c.querySelectorAll('.section-titre')].find(x => /servations/.test(x.textContent)); c.scrollTop = s.offsetTop - 10; }")
    pg.wait_for_timeout(200); pg.screenshot(path=f'{OUT}/28-budget.png')
    pg.unroute('https://api.frankfurter.dev/**')
    fermer(); pg.wait_for_timeout(300)

    # --- Statistiques ---
    pg.click('[data-onglet=stats]'); pg.wait_for_timeout(600)
    st = pg.inner_text('#liste-stats')
    ok('fois' in st and 'Le plus long voyage' in st and 'Continents'.upper() in st.upper() and 'Le plus loin de Saragosse' in st, 'statistiques : pays, villes, années, records')
    pg.screenshot(path=f'{OUT}/32-stats.png')
    pg.click('#liste-stats [data-st-pays]'); pg.wait_for_timeout(400)
    ok(pg.locator('#feuille.ouvert').count() == 1, 'statistiques : un pays ouvre sa fiche')
    fermer(); pg.wait_for_timeout(300)

    # --- Étape 3 : sauvegarde chiffrée ---
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages [data-act=reglages]'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{OUT}/26-reglages.png')
    pg.click('#rg-avant'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{OUT}/31-preparatifs-base.png')
    pg.click('#ma-ajout'); pg.wait_for_timeout(300)
    pg.fill('#ae-t', 'Réserver le parking de l’aéroport'); pg.click('#ae-j [data-j="30"]'); pg.click('#ae-si [data-si=avion]'); pg.click('#ae-ok'); pg.wait_for_timeout(300)
    pg.locator('[data-mi]').filter(has_text='Prévenir la banque').click(); pg.wait_for_timeout(300); pg.click('#ae-suppr'); pg.wait_for_timeout(300)
    pg.click('#ma-ok'); pg.wait_for_timeout(400)
    m = pg.evaluate("Od.Avant.modele()")
    ok(any(x['t'].startswith('Réserver le parking') and x['j'] == 30 and x.get('si') == 'avion' for x in m) and not any('banque' in x['t'] for x in m), 'réglages : préparatif de base ajouté (avion, 1 mois avant) et un autre retiré')
    pg.click('#liste-voyages [data-act=reglages]') if pg.locator('#rg-exp').count() == 0 else None; pg.wait_for_timeout(300)
    pg.click('#rg-exp'); pg.wait_for_timeout(200)
    pg.fill('#sv-1', 'sauvegarde1'); pg.fill('#sv-2', 'sauvegarde1')
    with pg.expect_download() as dl:
        pg.click('#sv-ok')
    chemin = os.path.join(OUT, 'sauvegarde.json'); dl.value.save_as(chemin)
    contenu = open(chemin).read()
    ok('odyssee-sauvegarde' in contenu and 'Athènes' not in contenu and 'Lisbonne' not in contenu, f'sauvegarde chiffrée exportée ({len(contenu)//1024} Ko)')
    pg.evaluate("() => new Promise(o => { const r = indexedDB.open('odyssee'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put([], 'voyages'); t.oncomplete = o; }; })")
    pg.reload(); pg.wait_for_timeout(1200)
    ok('premier voyage' in pg.inner_text('#info-carte'), 'voyages effacés (simulation de perte)')
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages [data-act=reglages]'); pg.wait_for_timeout(500)
    pg.click('#rg-imp'); pg.wait_for_timeout(200)
    pg.set_input_files('#rs-fic', chemin); pg.wait_for_timeout(300)
    pg.fill('#rs-mdp', 'faux'); pg.click('#rs-ok'); pg.wait_for_timeout(1500)
    ok('incorrect' in pg.inner_text('#rs-err'), 'restauration : mauvais mot de passe refusé')
    pg.fill('#rs-mdp', 'sauvegarde1'); restaurer()
    ok('premier voyage' not in pg.inner_text('#info-carte') and '2/15' in pg.inner_text('#info-carte'), 'restauration : voyages et valise revenus')
    pg.click('[data-onglet=carte]'); pg.wait_for_timeout(300)

    # --- APK sans module fichiers (build 10) : sauvegarde en texte à copier puis à coller ---
    pg.evaluate("() => { Capacitor.isNativePlatform = () => true; Capacitor.isPluginAvailable = () => false; }")
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages [data-act=reglages]'); pg.wait_for_timeout(500)
    ok('version complète' in pg.inner_text('#f-corps'), 'APK sans modules : message « version complète » dans les réglages')
    pg.click('#rg-exp'); pg.wait_for_timeout(200)
    pg.fill('#sv-1', 'sauvegarde2'); pg.fill('#sv-2', 'sauvegarde2'); pg.click('#sv-ok'); pg.wait_for_timeout(2500)
    texte = pg.input_value('#st-txt')
    ok(texte.startswith('{"format":"odyssee-sauvegarde"') and pg.locator('#st-copier').count() == 1, f'sauvegarde en texte à copier ({len(texte)//1024} Ko)')
    pg.screenshot(path=f'{OUT}/27-texte.png')
    fermer(); pg.wait_for_timeout(200)
    pg.evaluate("() => new Promise(o => { const r = indexedDB.open('odyssee'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put([], 'voyages'); t.oncomplete = o; }; })")
    pg.reload(); pg.wait_for_timeout(1200)
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages [data-act=reglages]'); pg.wait_for_timeout(500)
    pg.click('#rg-imp'); pg.wait_for_timeout(200)
    pg.fill('#rs-txt', texte); pg.fill('#rs-mdp', 'sauvegarde2'); restaurer()
    ok('2/15' in pg.inner_text('#info-carte'), 'restauration par texte collé : voyages revenus')

    # --- Mise à jour ---
    pg.click('[data-onglet=voyages]'); pg.wait_for_timeout(300)
    pg.click('#liste-voyages [data-act=maj]'); pg.wait_for_timeout(800)
    ok('dernière version (0.9.0)' in pg.inner_text('#toast'), f"web : déjà à jour → {pg.inner_text('#toast')}")
    pg.route('**/version.json*', lambda r: r.fulfill(status=200, content_type='application/json', body='{"version":"9.9.0","natif":7}', headers={'access-control-allow-origin': '*'}))
    pg.click('#liste-voyages [data-act=maj]'); pg.wait_for_timeout(800)
    ok('9.9.0' in pg.inner_text('#f-corps'), 'web : nouvelle version proposée')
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
    ok(lu and lu[0][0] == 'dl' and lu[0][1].endswith('/releases/download/web-v9.9.0/odyssee-web-9.9.0.zip') and ['next', '9.9.0'] in lu and ['reload'] in lu, f'APK : paquet téléchargé puis appliqué {lu}')
    # recherche automatique (retour dans l'appli) : appliquée si rien n'a été touché, sinon bandeau sur tous les onglets
    r1 = pg.evaluate("async () => { localStorage.removeItem('odyssee_maj_essai'); window.__lu = []; Od.Maj._touche = false; const r = await Od.Maj.auto({ force: true }); await new Promise(o => setTimeout(o, 1100)); return [r, window.__lu]; }")
    ok(r1[0] == 'appliquee' and ['reload'] in r1[1], f'auto, rien touché : mise à jour appliquée {r1}')
    r2 = pg.evaluate("async () => { localStorage.removeItem('odyssee_maj_essai'); window.__lu = []; Od.Maj._touche = true; const r = await Od.Maj.auto({ force: true }); await new Promise(o => setTimeout(o, 1100)); return [r, window.__lu.map(x => x[0])]; }")
    ok(r2[0] == 'bandeau' and 'reload' not in r2[1] and 'Redémarrer' in pg.inner_text('#bandeau-maj'), f'auto, appli en cours d’usage : bandeau sans redémarrage {r2}')
    ok(pg.evaluate("Od.Maj.auto()") is not None and pg.evaluate("async () => await Od.Maj.auto()") == 'ignoree', 'auto : pas de nouvelle recherche avant une heure')
    pg.screenshot(path=f'{OUT}/44-bandeau-voyages.png')
    bb = pg.evaluate("(() => { const r = document.getElementById('bandeau-maj').getBoundingClientRect(), n = document.querySelector('nav, .onglets, #onglets'); return { haut: r.top, bas: r.bottom, nav: n ? n.getBoundingClientRect().top : null }; })()")
    ok(bb['nav'] is None or bb['bas'] <= bb['nav'], f'bandeau visible au-dessus des onglets {bb}')
    pg.click('#bandeau-maj'); pg.wait_for_timeout(300)
    ok(['reload'] in pg.evaluate('window.__lu'), 'bandeau : « Redémarrer » applique la mise à jour')
    pg.evaluate("document.getElementById('bandeau-maj').remove()")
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
