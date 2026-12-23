# PIEGES — Odyssée

## À retenir
(10 lignes max, les plus importantes en haut)
- [2026-12-23] Valise et préparatifs = UNE liste (0.9.0, demande de Chris : doublons, éléments « effacés ») — Faire plutôt : `avant.js` seul, type « valise » + moment ; jamais de croix de suppression dans la liste ; tout retrait va dans `v.retires` (récupérable) ; ne pas masquer les éléments cochés.
- [2026-12-20] Alarme de valise : pas d'e-mail (Apps Script jugé trop compliqué, retiré en 0.7.2) — Faire plutôt : notification + relances 30 min / 2 h + bandeau sur la carte ; rien qui demande une installation côté Google.
- [2026-12-13] APK : l'installer par-dessus a longtemps échoué chez Chris (désinstaller = perte des données ; marche depuis la v0.5.4) — Faire plutôt : modif web = paquet zip (web.yml) appliqué par LiveUpdate ; « natif » de version.json au plus bas (10), relevé seulement si l'appli ne peut pas marcher sans ; toute fonction native avec repli (Od.pluginDispo) ; sauvegarde exportée avant tout nouvel APK.
- [2026-12-22] Coffre-fort retiré à la demande de Chris (il utilise une autre appli) — Faire plutôt : ne pas le recréer ; les documents restants ne s'effacent que par lui (Réglages › Ancien coffre, `ancien-coffre.js`).
- [2026-12-22] Base illisible ≠ aucun voyage, et « enregistré » seulement si la transaction est finie — Faire plutôt : `await Od.ecrire()` rend true/false ; ne jamais ignorer `Od.panne`.
- [2026-12-22] Toutes les applis de Chris partagent la même adresse web — Faire plutôt : dans `sw.js`, ne toucher qu'aux caches `odyssee-…`.
- [2026-12-13] Saisie des voyages : Chris veut du simple, sans blocage — Faire plutôt : une liste de villes dans l'ordre (case « Escale » par ville), transport entre deux villes ; doublons consécutifs fusionnés, lignes vides ignorées, dates facultatives ; seuls blocages : ville non reconnue ou nom porté par plusieurs villes comparables. Garder toute la base de villes (Mata-Utu).
- [2026-12-13] GitHub Pages publie la RACINE du dépôt (pas /docs) : l'appli web est à …/Odyssee/docs/ — Faire plutôt : l'APK lit la version sur raw.githubusercontent.com (main/docs/version.json) ; garder aussi /version.json à la racine identique (lu par la v0.2.5).
- [2026-12-13] Dates : jamais de sélecteur seul — Faire plutôt : saisie clavier JJ/MM/AAAA (bouton calendrier en plus) et précision Jour / Mois / Année pour les voyages anciens ; dates stockées 'AAAA-MM-JJ', 'AAAA-MM' ou 'AAAA'.
- [2026-12-13] Chaque version (modif web dans `docs/` uniquement) : incrémenter Od.VERSION, package.json, docs/version.json (+ copie /version.json) et CACHE_VERSION — sinon la mise à jour ne voit rien.

## Pièges rencontrés
- [2026-12-23] Essai « maj » sur émulateur : ajouter les voyages hors ligne et vérifier qu'ils sont là AVANT la mise à jour, sinon elle s'applique avant et l'appli paraît vidée.
- [2026-12-23] Une croix sur chaque ligne + liste qui remonte : un double appui supprimait deux éléments, « Annuler » n'en rendait qu'un. Annuler par identifiant, jamais par position.
- [2026-12-23] Fusion 0.9.0 : `v.valise`, `avant-modele` et `valise-modele` restent dans la base, non utilisés (sécurité, anciennes sauvegardes) ; la conversion se refait si `preparatifs-base` manque.
- [2026-12-22] « Aujourd'hui » : `toISOString()` donne la date universelle (fausse le soir aux Antilles) — toujours `Od.auj()`.
- [2026-12-22] IndexedDB : une mémoire pleine déclenche `onabort`, pas `onerror` ; sans lui, la promesse ne finit jamais.
- [2026-12-22] Fond de carte : la Guyane, la Martinique, etc. font partie du polygone « FR » — séparées au chargement dans `carte.js` (`OM`).
- [2026-12-22] pdf.js : fichiers nommés `.js` et non `.mjs`, sinon le type servi peut empêcher le chargement ; `getDocument` vide le tableau reçu, lui passer une copie.
- [2026-12-22] Une recherche de villes encore en route peut remplacer une autre liste : incrémenter `rechercheN` avant.
- [2026-12-13] Clé de signature propre à Odyssée (alias « odyssee »), dans les secrets GitHub : ne jamais la régénérer. Données de `docs/data/` : modifier `tools/build-data.mjs`, pas les fichiers.
- [2026-12-13] Build APK en échec « 429 Too Many Requests » sur repo.maven.apache.org : erreur passagère du serveur Maven, pas du code — relancer le workflow suffit.
- [2026-12-13] Capacitor.Plugins.App n'existe pas sans import — Faire plutôt : Od.plugin('Nom') (Capacitor.registerPlugin), sinon bouton retour et version installée ne marchent pas.
