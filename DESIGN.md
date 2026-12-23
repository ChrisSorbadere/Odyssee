# Odyssée — Design

## Direction retenue
**A · Nuit étoilée, plus lumineuse** (choisie le 22/12/2026, version 0.8.0) : globe 3D sur ciel étoilé, pays visités bien visibles, villes comme des lumières.
Vue **Atlas** en alternative pour la carte : planche claire, rose des vents, échelle.

## Écran Carte
- La carte occupe tout l'écran ; en-tête, boutons et carte du bas sont posés dessus. `Od.Carte.taille()` calcule la zone libre et les boutons à éviter pour les noms de villes.
- Boutons de la carte en ligne, en bas à droite (pouce). Filtre en haut à droite.
- Carte du bas : prochain départ ; de 2 jours avant le départ jusqu'au retour, prochaine réservation avec Billet et Adresse.

## Fiche de voyage
- Plein écran, raccourcis collés en haut. Ordre : billets d'abord avant et pendant le voyage ; itinéraire et notes d'abord ensuite.

## Préparatifs et valise
- Une liste par échéance, icône valise dorée sur ce qui s'emporte ; onglets « Tout » / « Valise » collés en haut. Crayon pour modifier ou retirer, pas de croix.
- Vue Valise : les éléments cochés descendent en bas à l'ouverture, jamais sous le doigt. « Retirés de ce voyage » replié en bas.

## Palette (variables dans `docs/css/app.css`)
- Fond `#070b1f`, surface `#16204a`, surface 2 `#223066`, barre `#0c1330`, texte `#f6f7ff`, texte secondaire `#c3cbec`
- Accent or `#f7cb75`, vert d'eau `#7fd6c2`, erreur `#ff9b8f`
- Globe : terres `#34457f`, prévus `#4d62a8`, visités `#7d9df0`
- Atlas : terres `#fbfaf4`, mer `#cfe3e6`, visités `#f2a93b`, prévus `#f9ddab`, encre `#10282b`
- Transports (nuit) : avion `#f4c46b`, train `#7fd6c2`, voiture `#f08a7e`, bateau `#7fb2ff`, bus `#c9a3ff`, autre `#e6e9ff`

## Polices (licence OFL, dans `docs/fonts/`)
- Fraunces 400 : titres, grands chiffres. Jost 400/500/600 : interface. Rien sous 12 px.

## Signature
- Globe au halo bleu, trajets dorés, titre « ODYSSÉE » espacé.

## Règles
- Toucher : 44 px au minimum, 48 px pour les boutons principaux.
- Date lointaine toujours avec l'année. Suppression toujours annulable 8 secondes. Saisie jamais perdue sans question.

## On s'interdit
- Dégradés violets, verre dépoli décoratif, emojis comme icônes (Lucide, ISC ; drapeaux acceptés dans les Stats).
- Mode clair global : seule la vue Atlas est claire.
