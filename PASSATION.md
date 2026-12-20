# Odyssée — document de passation

Mis à jour le 20 décembre 2026, version en ligne : **0.7.1** (natif 10 ; l'alarme de valise demande l'APK 0.7.0).
À lire en premier dans toute nouvelle conversation, avec `PIEGES.md` (section « À retenir »).

## 1. Pour démarrer une nouvelle conversation

Message à coller :

> Je continue l'appli Odyssée. Dépôt GitHub `ChrisSorbadere/Odyssee` (accès en écriture). Lis d'abord `PASSATION.md` puis `PIEGES.md`, et respecte les skills `pwa-github` et `icones-appli`. Voici ce que je veux modifier : …

Ensuite, côté Claude :
1. Ajouter le dépôt à la session avec accès en écriture, le cloner, `npm ci` (plus `npm i` dans `tools/` si on régénère les données).
2. Lire `PASSATION.md`, `PIEGES.md`, puis `CAHIER-DES-CHARGES.md` et `DESIGN.md` si la demande touche le périmètre ou le style.
3. Installer Playwright si besoin (`pip install --break-system-packages playwright && playwright install chromium`).

## 2. L'appli en bref

Carnet de voyage personnel de Chris, hors ligne, en français.
- **Carte** : globe « Nuit étoilée » (orthographique) et vue « Atlas » (NaturalEarth1), zoom, pays et villes visités, arcs par trajet, escales (visitée en turquoise, non visitée en anneau gris).
- **Voyages** : liste filtrable, fiche détaillée (itinéraire, Avant de partir, Réservations, Budget, Valise, Notes), saisie simplifiée.
- **Alarme de valise** (v0.7.0) : une par voyage (jour + heure). Notification Android (plugin LocalNotifications, canal `valise`, son `res/raw/valise.wav`, icône `ic_stat_odyssee`) ; toucher la notification ouvre la valise sur « ce qui manque ». E-mail facultatif via le Google Apps Script de Chris (`apps-script/`, adresse + jeton dans Réglages, clé IndexedDB `rappel-mail`, file `rappel-file`). Sans le plugin (web, ancien APK) : la valise s'ouvre à la première ouverture après l'heure.
- **Stats** : pays, villes, continents, années, transports, records, pays à venir.
- **Notes**, **Liens** (30 liens conseillés), **Coffre** (documents officiels chiffrés, scans, alertes d'échéance, empreinte).
- **Réglages** : sauvegarde chiffrée (export/import, fichier ou texte), valise de base, préparatifs de base, mot de passe et empreinte du coffre.
- Bouton **« Rechercher une mise à jour »** (liste des voyages) + recherche automatique au démarrage et à chaque retour dans l'appli (au plus 1 fois/heure, `Od.Maj.auto`) : appliquée aussitôt si rien n'a été touché, sinon bandeau en bas, sur tous les onglets (v0.7.1).

Adresses :
- Web : https://chrissorbadere.github.io/Odyssee/docs/
- APK : page Releases du dépôt, fichier `Odyssee-<version>-b<run>.apk` (les releases `web-v…` ne contiennent que le paquet de mise à jour web).

## 3. Organisation du dépôt

| Chemin | Rôle |
|---|---|
| `docs/` | Toute l'appli web (GitHub Pages publie la racine du dépôt ; `index.html` racine redirige vers `docs/`). Embarquée dans l'APK (`webDir: docs`). |
| `docs/js/donnees.js` | Socle : `Od.VERSION`, utilitaires (`esc`, `norm`, dates avec précision jour/mois/année, `statutAuto`), icônes Lucide (`Od.ico`), modes de transport et couleurs, IndexedDB (`Od.lire/ecrire/supprimer/lireTout/remplacerTout`), recherche de villes, `segmentsTrajet`, `bilan`, `exemple()`, `Od.natif/plugin/pluginDispo`. |
| `docs/js/carte.js` | Globe et atlas (d3-geo + canvas), gestes, cadrage. |
| `docs/js/app.js` | Navigation par onglets (`ONGLETS`), feuilles (`ui.ouvrir/fermer`), liste et fiche de voyage, éditeur simplifié, fiches pays et ville, toasts. Exporte `Od.ui`. |
| `docs/js/stats.js` | Onglet Statistiques (`Od.Stats.calculer/afficher`). |
| `docs/js/avant.js` | « Avant de partir » : liste de base modifiable (`avant-modele`) + ajouts propres au voyage (`v.avantPerso`), cases (`v.avant`). |
| `docs/js/valise.js` | Valise par voyage, copiée du modèle de base, bouton « + base », vue « ce qui manque » (`Od.Valise.filtre`). |
| `docs/js/alarme.js` | Alarme de valise : notification, e-mail (file d'attente rejouée au retour du réseau), lien `odyssee://valise/<id>` (page `docs/ouvrir.html`). |
| `apps-script/` | Script Google d'envoi des e-mails de rappel + mode d'emploi (`LISEZMOI.md`). Jeton dans les propriétés du script, jamais dans le dépôt. |
| `docs/js/preparation.js` | Réservations (photos `photo:<id>`), budget, dépenses, taux BCE (Frankfurter) + taux perso. |
| `docs/js/pays.js` | Fiche pratique par pays (capitale, monnaie, langues, indicatif, décalage, conduite, urgences) + liens France Diplomatie. |
| `docs/js/coffre.js` | Coffre chiffré (scans `scan:<id>`, alertes en clair `coffre-alertes`, verrou, empreinte). |
| `docs/js/reglages.js` | Sauvegarde, restauration, modèles de base, coffre. |
| `docs/js/notes.js`, `liens.js`, `maj.js` | Notes ; liens (migration via `liens-vus`) ; mise à jour. |
| `docs/data/` | Données hors ligne générées : `villes.txt` (~135 000 villes), `pays-110m/50m.json`, `noms-pays.json`, `pays-infos.json` (avec continent `co`). |
| `tools/build-data.mjs`, `tools/build-pays.mjs` | Génèrent `docs/data/` : modifier les scripts, pas les fichiers. |
| `tools/logo-avion.png` | Source de l'icône (avion, fond blanc). |
| `tests/parcours.py` | Test complet Playwright de bout en bout (`python3 tests/parcours.py /tmp/cap` → doit finir par « TOUT EST BON »). |
| `android/` | Projet Capacitor versionné (appId `io.github.chrissorbadere.odyssee`). |
| `.github/workflows/` | `web.yml` (paquet de mise à jour web), `apk.yml` (APK signé), `preuve-apk.yml` (APK minimal pour l'Android Developer Console). |

Clés IndexedDB principales : `voyages`, `notes`, `liens`, `liens-vus`, `valise-modele`, `avant-modele`, `coffre-*`, `coffre-reglages`, `coffre-alertes`, `scan:<id>`, `photo:<id>`, `reglages`, `taux`, `taux-perso`, `derniere-sauvegarde`, `rappel-mail`, `rappel-file`. Champs voyage de l'alarme : `alarmeValise` ('AAAA-MM-JJTHH:MM', heure locale), `alarmeVue`.

## 4. Publier une modification (checklist)

1. Modifier dans `docs/` uniquement.
2. Monter la version partout :
   - `Od.VERSION` dans `docs/js/donnees.js`
   - `"version"` dans `package.json`
   - `docs/version.json` **et** sa copie `/version.json` à la racine : `{ "version": "x.y.z", "natif": 10 }`
   - `CACHE_VERSION` dans `docs/sw.js` (`odyssee-vx.y.z-1`) ; ajouter tout nouveau fichier JS à la liste du cache
   - `tests/parcours.py` : texte « dernière version (x.y.z) ». Attention : la version simulée « nouvelle » du test (`9.9.0`) doit rester supérieure.
3. Lancer `tests/parcours.py` ; ajouter un test pour la nouveauté.
4. `npx cap sync android`, commit, push sur `main`.
5. Attendre la fin du workflow « Publier… » (release `web-v<version>` avec `odyssee-web-<version>.zip`) avant d'annoncer.
6. Chris met à jour par le bouton « Rechercher une mise à jour » : pas de nouvel APK pour une modif web.

## 5. Mise à jour sans réinstaller (point sensible)

- L'APK lit `https://raw.githubusercontent.com/ChrisSorbadere/Odyssee/main/docs/version.json`.
- Si `build installé ≥ natif` et version plus récente : LiveUpdate télécharge le zip de la release `web-v<version>`, `setNextBundle`, puis recharge.
- `natif` reste à **10** : ne le relever que si l'appli ne peut vraiment pas fonctionner sans un nouvel APK.
- Plugins natifs : App, LiveUpdate, NativeBiometric, Filesystem, Share, LocalNotifications (depuis l'APK 0.7.0, permission `USE_EXACT_ALARM`). Toujours via `Od.plugin('Nom')` et tester `Od.pluginDispo('Nom')` avec une solution de repli (ex. sauvegarde en texte à copier).
- Historique : sur son téléphone, installer un APK par-dessus échouait au début (il fallait désinstaller, ce qui efface les données). Depuis la v0.5.4, l'installation par-dessus a fonctionné et conservé ses données (même clé de signature). Par précaution, avant tout nouvel APK, lui faire **exporter une sauvegarde**.
- Android répond « Share canceled » même quand le fichier a bien été enregistré : traité comme un succès incertain (v0.5.6).

## 6. APK et signature

- Workflow `apk.yml` : se lance au push, signe avec les secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD` (alias `odyssee`), publie `v<version>-b<run>`.
- **Ne jamais régénérer la clé.** Le fichier `.jks` n'est pas dans le dépôt (public) ; Chris en a une copie.
- Erreur Maven 429 pendant la compilation : relancer le workflow.
- Icône de lancement : changée seulement avec un nouvel APK (`icones.py --android`).
- Android Developer Console : paquet enregistré avec `android/app/src/main/assets/adi-registration.properties` et l'APK de preuve (`preuve-apk.yml`). À suivre jusqu'au statut « Registered » si ce n'est pas encore fait, puis mettre à jour le carnet de gestion des applis.

## 7. Choix validés par Chris (ne pas revenir dessus sans lui)

- Style C « Nuit étoilée » (fond bleu nuit, accent doré, turquoise pour les escales visitées) ; détail dans `DESIGN.md`.
- Saisie des voyages **simple et sans blocage** : liste de villes dans l'ordre, case « Escale », transport entre deux villes ; seul blocage : ville non reconnue.
- Dates au clavier (JJ/MM/AAAA) + bouton calendrier, précision jour/mois/année ; statut (prévu/réalisé) automatique selon les dates.
- Base de villes complète (Mata-Utu doit être trouvable).
- **Sauvegarde chiffrée conservée** (il a envisagé de l'enlever puis a choisi de la garder) ; le coffre garde son propre mot de passe.
- Listes de base modifiables : valise (« + base ») et préparatifs (Réglages › Préparatifs de base, « modifier » / « + base » dans chaque voyage).
- Icône : l'avion sur fond blanc, agrandi.

## 8. Façon de travailler avec Chris

- Tutoiement, français, concision.
- Problème ou question signalé → analyser, proposer, **demander avant de modifier**. Demande explicite → produire directement.
- Travail silencieux ; message final court : ce qui a été fait + quoi tester sur le téléphone.
- Vérifier avant d'annoncer : tests verts, captures regardées, workflow terminé en vert.
- Ajouter une ligne datée dans `PIEGES.md` (« À retenir », 10 lignes max) quand il corrige un choix.

## 9. Pistes non lancées

- Raccourcis en haut de la fiche voyage (vers Avant de partir, Réservations, Budget, Valise).
- Restauration plus tolérante d'une sauvegarde collée en texte (retours à la ligne, guillemets typographiques, texte autour).
- Le service Frankfurter (taux de change) n'est pas joignable depuis l'environnement de Claude : il est simulé dans les tests, mais fonctionne sur le téléphone.
