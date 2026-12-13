# PIEGES — Odyssée

## À retenir
(10 lignes max, les plus importantes en haut)
- [2026-12-13] Site web dans `docs/` (GitHub Pages depuis `main` /docs) et embarqué dans l'APK (`webDir: docs`) — Faire plutôt : toute modif web passe par `docs/` ; incrémenter `CACHE_VERSION` (docs/sw.js) et `Od.VERSION` + `package.json`.
- [2026-12-13] La clé de signature est propre à Odyssée (alias « odyssee »), fournie par les secrets GitHub — Faire plutôt : ne jamais la régénérer.
- [2026-12-13] Les données hors ligne (pays, villes) sont générées par `tools/build-data.mjs` — Faire plutôt : modifier le script, pas les fichiers de `docs/data/`.

## Pièges rencontrés
