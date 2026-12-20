# PIEGES — Odyssée

## À retenir
(10 lignes max, les plus importantes en haut)
- [2026-12-20] Alarme de valise : pas d'e-mail (Apps Script jugé trop compliqué, retiré en 0.7.2) — Faire plutôt : notification + relances 30 min / 2 h + bandeau sur la carte ; rien qui demande une installation côté Google.
- [2026-12-13] APK : l'installer par-dessus a longtemps échoué chez Chris (désinstaller = perte des données ; marche depuis la v0.5.4) — Faire plutôt : modif web = paquet zip (web.yml) appliqué par LiveUpdate ; « natif » de version.json au plus bas (10), relevé seulement si l'appli ne peut pas marcher sans ; toute fonction native avec repli (Od.pluginDispo) ; sauvegarde exportée avant tout nouvel APK.
- [2026-12-13] Saisie des voyages : Chris veut du simple, sans blocage — Faire plutôt : une liste de villes dans l'ordre (case « Escale » par ville), transport entre deux villes ; doublons consécutifs fusionnés, lignes vides ignorées, dates facultatives ; seul blocage : ville non reconnue.
- [2026-12-13] GitHub Pages publie la RACINE du dépôt (pas /docs) : l'appli web est à …/Odyssee/docs/ — Faire plutôt : l'APK lit la version sur raw.githubusercontent.com (main/docs/version.json) ; garder aussi /version.json à la racine identique (lu par la v0.2.5).
- [2026-12-13] Capacitor.Plugins.App n'existe pas sans import — Faire plutôt : Od.plugin('Nom') (Capacitor.registerPlugin), sinon bouton retour et version installée ne marchent pas.
- [2026-12-13] Dates : jamais de sélecteur seul — Faire plutôt : saisie clavier JJ/MM/AAAA (bouton calendrier en plus) et précision Jour / Mois / Année pour les voyages anciens ; dates stockées 'AAAA-MM-JJ', 'AAAA-MM' ou 'AAAA'.
- [2026-12-13] Petites destinations introuvables (Mata-Utu, Wallis) — Faire plutôt : garder toute la base de villes (≥ 1 000 hab.), pas de seuil de population.
- [2026-12-13] Chaque version (modif web dans `docs/` uniquement) : incrémenter Od.VERSION, package.json, docs/version.json (+ copie /version.json) et CACHE_VERSION — sinon la mise à jour ne voit rien.
- [2026-12-13] La clé de signature est propre à Odyssée (alias « odyssee »), fournie par les secrets GitHub — Faire plutôt : ne jamais la régénérer.
- [2026-12-13] Les données hors ligne (pays, villes) sont générées par `tools/build-data.mjs` — Faire plutôt : modifier le script, pas les fichiers de `docs/data/`.

## Pièges rencontrés
- [2026-12-13] Build APK en échec « 429 Too Many Requests » sur repo.maven.apache.org : erreur passagère du serveur Maven, pas du code — relancer le workflow suffit.
