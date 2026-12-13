# PIEGES — Odyssée

## À retenir
(10 lignes max, les plus importantes en haut)
- [2026-12-13] Sur le téléphone de Chris, installer un APK par-dessus tourne en rond : il doit désinstaller (= perte des données) — Faire plutôt : éviter les changements natifs ; garder « natif » au plus bas build possible ; toute fonction native doit avoir un repli (ex. sauvegarde en texte à copier/coller) ; avant tout nouvel APK, lui faire exporter une sauvegarde.
- [2026-12-13] Build 11 apporte empreinte/fichiers/partage, mais « natif » reste à 10 : la v0.3.x marche sans (Od.pluginDispo) — Faire plutôt : ne relever « natif » que si l'appli ne peut vraiment pas fonctionner sans le nouveau build.
- [2026-12-13] Saisie des voyages : Chris veut du simple, sans blocage — Faire plutôt : une liste de villes dans l'ordre (case « Escale » par ville), transport entre deux villes ; doublons consécutifs fusionnés, lignes vides ignorées, dates facultatives ; seul blocage : ville non reconnue.
- [2026-12-13] GitHub Pages publie la RACINE du dépôt (pas /docs) : l'appli web est à …/Odyssee/docs/ — Faire plutôt : l'APK lit la version sur raw.githubusercontent.com (main/docs/version.json) ; garder aussi /version.json à la racine identique (lu par la v0.2.5).
- [2026-12-13] Mises à jour sans réinstaller (Chris désinstallait à chaque fois, ce qui efface ses données) — Faire plutôt : modif web = paquet zip publié par web.yml et appliqué par LiveUpdate ; ne relever « natif » dans docs/version.json (build APK minimal) que si la partie Android change.
- [2026-12-13] Capacitor.Plugins.App n'existe pas sans import — Faire plutôt : Od.plugin('Nom') (Capacitor.registerPlugin), sinon bouton retour et version installée ne marchent pas.
- [2026-12-13] Dates : jamais de sélecteur seul — Faire plutôt : saisie clavier JJ/MM/AAAA (bouton calendrier en plus) et précision Jour / Mois / Année pour les voyages anciens ; dates stockées 'AAAA-MM-JJ', 'AAAA-MM' ou 'AAAA'.
- [2026-12-13] Petites destinations introuvables (Mata-Utu, Wallis) — Faire plutôt : garder toute la base de villes (≥ 1 000 hab.), pas de seuil de population.
- [2026-12-13] Chaque version : incrémenter Od.VERSION, package.json, docs/version.json (+ copie /version.json) et CACHE_VERSION — sinon le bouton « Rechercher une mise à jour » ne voit rien (web).
- [2026-12-13] Site web dans `docs/` (GitHub Pages depuis `main` /docs) et embarqué dans l'APK (`webDir: docs`) — Faire plutôt : toute modif web passe par `docs/` ; incrémenter `CACHE_VERSION` (docs/sw.js) et `Od.VERSION` + `package.json`.
- [2026-12-13] La clé de signature est propre à Odyssée (alias « odyssee »), fournie par les secrets GitHub — Faire plutôt : ne jamais la régénérer.
- [2026-12-13] Les données hors ligne (pays, villes) sont générées par `tools/build-data.mjs` — Faire plutôt : modifier le script, pas les fichiers de `docs/data/`.

## Pièges rencontrés
- [2026-12-13] Build APK en échec « 429 Too Many Requests » sur repo.maven.apache.org : erreur passagère du serveur Maven, pas du code — relancer le workflow suffit.
