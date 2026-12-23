# Odyssée — Cahier des charges
Version : 1.2 — 22 décembre 2026

> **0.8.0** : le coffre-fort est retiré à la demande de Chris (il utilise une autre appli). Les passages qui le décrivent ne s'appliquent plus.

## 1. But
Garder en un seul endroit, beau et rapide, la mémoire de mes voyages (carte, trajets, souvenirs), mes documents importants et mes outils pour préparer un voyage. Aujourd'hui, ces informations sont éparpillées (mémoire, photos, papiers, favoris).

## 2. Utilisateurs et appareils
- Utilisateur unique : Chris.
- Téléphone Android : APK Capacitor (compilé par GitHub Actions).
- Version web conservée sur GitHub Pages (dépôt `odyssee`).
- Interface en français.
- Usage : consultation fréquente de la carte, saisie après chaque voyage, coffre consulté en déplacement.

## 3. Usages principaux (parcours)
1. **Regarder la carte** (action la plus fréquente, écran d'accueil) : voir pays visités, villes, trajets ; toucher un pays ou une ville pour voir ses voyages et notes.
2. **Ajouter un voyage** : dates, étapes (villes avec autocomplétion hors ligne), moyen de transport par trajet, statut (réalisé / prévu).
3. **Écrire une note** : rattachée à un pays, une ville ou un voyage ; texte, date, lien vers un album Google Photos.
4. **Consulter le coffre** : déverrouillage par empreinte ou mot de passe maître ; voir un document et son scan.
5. **Ouvrir un lien utile** pour préparer un voyage.

## 4. Écrans
Navigation par barre en bas : Carte · Voyages (liste + statistiques) · Notes · Coffre · Liens.

- **Carte**
  - Deux vues, avec un bouton pour passer de l'une à l'autre (choix mémorisé) :
    - **Globe** (par défaut, direction « Nuit étoilée ») : globe 3D sur ciel étoilé, rotation au doigt, trajets lumineux.
    - **Atlas** (direction « Atlas ») : planisphère à plat façon planche de cartographe, rose des vents, échelle.
  - Zoom dans les deux vues : pincement, double tap, boutons + / −, bouton « recentrer ». Zoom jusqu'à l'échelle d'une région (frontières des pays et villes ; pas de rues, car hors ligne).
  - Fond vectoriel intégré (hors ligne), déplacement fluide.
  - Pays visités colorés, villes en points, trajets en arcs.
  - Couleur et icône par moyen de transport : avion, train, bateau, voiture, bus, autre.
  - Voyages prévus en pointillés.
  - Filtres : année, moyen de transport, réalisés / prévus.
  - Fiche pays / ville : voyages, notes, dates.
- **Voyages** (depuis la carte)
  - Liste chronologique (frise) ; création / modification / suppression.
  - Un voyage = titre, dates, suite d'étapes, transports, statut, checklist de valise (pour un voyage prévu).
  - **Escales** : chaque trajet peut avoir zéro, une ou plusieurs escales (ville + durée facultative). Sur la carte, le trajet passe par les escales ; une escale ne compte pas comme ville visitée sauf si je le coche.
- **Notes**
  - Liste filtrable (pays, ville, voyage, recherche texte).
  - Une note = titre, texte, date, rattachement, lien Google Photos facultatif.
- **Coffre-fort**
  - Verrouillé à l'ouverture et après inactivité.
  - Fiches par type : passeport, carte d'identité, permis, assurance santé, assurance voyage, carte européenne d'assurance maladie, autre.
  - Champs : titulaire, numéro, dates d'émission et d'expiration, contacts d'urgence, notes, scans (photos chiffrées).
  - Alertes d'expiration (badge et bandeau, par ex. 6 mois avant pour un passeport).
- **Liens**
  - Liste fournie par catégories : vols (Google Flights…), logement (Airbnb, Booking…), trains, traduction en direct (Google Traduction, mode conversation), cartes, devises, météo.
  - Ajout, modification, réorganisation de mes propres liens.
- **Statistiques**
  - Nombre de pays et de villes, % des pays du monde, km parcourus (total et par transport), frise par année.
- **Préparatifs et valise** (une seule liste depuis la 0.9.0)
  - Liste de base modifiable, proposée dans chaque voyage prévu ; chaque élément : « à faire » ou « valise », et un moment (2 mois, 1 mois, 1 semaine, la veille, le matin du départ).
- **Réglages**
  - Export / import de la sauvegarde chiffrée, mot de passe maître, délai de verrouillage, délai des alertes.

## 5. Données (contenu, stockage, confidentialité)
- Tout est stocké **sur l'appareil** (IndexedDB). Aucun serveur, aucune donnée sur GitHub.
- Voyages, notes, liens, checklists : stockage local non chiffré.
- **Coffre** : textes et scans chiffrés (AES-GCM, clé dérivée du mot de passe maître, PBKDF2) ; empreinte digitale sur l'APK pour déverrouiller.
- Mot de passe maître perdu = coffre irrécupérable (à afficher clairement à la création).
- Fond de carte (frontières des pays) et base de villes (avec coordonnées) intégrés à l'appli.
- Photos de voyage : simples liens vers Google Photos (non stockées).
- Sauvegarde : export / import d'un fichier unique chiffré (toutes les données).

## 6. Contraintes techniques
- 100 % hors ligne, sauf l'ouverture des liens externes et des albums Google Photos.
- Démarrage rapide, carte fluide sur téléphone de milieu de gamme.
- PWA (manifest, service worker) + APK Capacitor via GitHub Actions, clé de signature dans les secrets GitHub (comme Alarmes / Cabas).
- Aucun service payant, aucune clé d'API.
- Style : direction **C « Nuit étoilée »** retenue (thème principal, vue Globe) ; vue **Atlas** (direction B) en alternative pour la carte. Maquettes : `docs/maquettes/odyssee-maquettes.png`.

## 7. Périmètre
**V1, livrée en 3 étapes**
1. Carte + voyages (trajets, villes, voyages prévus) + statistiques.
2. Notes + liens.
3. Coffre-fort + checklist de valise + sauvegarde chiffrée.

**Plus tard**
- Convertisseur de devises.
- Tampons virtuels façon passeport.
- Sauvegarde automatique sur Google Drive.
- Import depuis l'historique Google Maps.

**Hors périmètre**
- Réservation dans l'appli.
- Partage avec d'autres personnes, synchronisation entre appareils.
- Stockage des photos de voyage dans l'appli.
- Plusieurs langues d'interface.

## 8. Critères de réussite (checklist de tests)
- [ ] J'ouvre l'appli → la carte s'affiche en moins de 2 s, même en mode avion.
- [ ] J'ajoute un voyage Saragosse → Paris en train → l'arc apparaît avec la couleur « train », la France est colorée.
- [ ] Je tape « Lis » hors ligne → Lisbonne est proposée.
- [ ] J'ajoute un vol Saragosse → Madrid → New York (escale Madrid) → le trajet passe par Madrid, Madrid n'est pas comptée comme ville visitée.
- [ ] Je pince le globe → il zoome ; « recentrer » → retour à la vue d'ensemble.
- [ ] Je bascule Globe ↔ Atlas → mêmes trajets, même filtre ; le choix est gardé après redémarrage.
- [ ] J'ajoute un voyage prévu → il apparaît en pointillés, la checklist de valise est créée.
- [ ] Je touche la France sur la carte → je vois ses voyages et ses notes.
- [ ] J'écris une note liée à Rome avec un lien Google Photos → le lien ouvre l'album (en ligne).
- [ ] J'ouvre le coffre → il demande empreinte ou mot de passe ; mauvais mot de passe → refus.
- [ ] J'ajoute un passeport qui expire dans 3 mois → une alerte s'affiche.
- [ ] Je photographie mon passeport → le scan s'affiche dans le coffre et n'est pas lisible dans les données brutes.
- [ ] J'exporte la sauvegarde, je réinstalle, j'importe → tout est revenu.
- [ ] J'ajoute un lien personnel → il apparaît dans sa catégorie.
- [ ] Statistiques → nombre de pays, % du monde et km corrects sur un jeu de test.
- [ ] Appli vide au premier lancement → la carte invite à ajouter un premier voyage.
- [ ] Petit écran (360 px) → rien ne déborde.

## 9. Questions ouvertes
- Délai d'alerte d'expiration : 6 mois par défaut, réglable.
- Verrouillage automatique du coffre : 2 min par défaut, réglable.
