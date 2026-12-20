# E-mail de rappel de l'alarme de valise (Google Apps Script)

À faire une seule fois, depuis un ordinateur, avec le compte Google qui doit recevoir les e-mails.

1. Ouvre https://script.google.com › **Nouveau projet**. Renomme-le « Odyssée rappels ».
2. Efface le contenu de `Code.gs` et colle tout le fichier `Rappels.gs` de ce dossier. Enregistre (icône disquette).
3. En haut, choisis la fonction **installer** puis **Exécuter**. Google demande des autorisations (envoyer des e-mails, déclencheurs) : accepte (« Paramètres avancés › Accéder à Odyssée rappels » si l'avertissement apparaît).
4. Dans **Journal d'exécution**, copie le **jeton** affiché.
5. **Déployer › Nouveau déploiement** › type **Application Web** :
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
   - Déployer, puis copie l'**URL de l'application Web** (elle finit par `/exec`).
6. Dans Odyssée : **Réglages › E-mail de rappel** : colle l'adresse et le jeton, **Enregistrer**, puis **Envoyer un e-mail de test**.

Le jeton n'est ni dans le code ni dans le dépôt (il est dans les propriétés du script). Pour le changer : supprime la propriété `JETON` (Paramètres du projet › Propriétés du script), relance `installer`, et colle le nouveau jeton dans Odyssée.

Ce que reçoit le script : le nom du voyage, l'heure de l'alarme et la liste des objets non cochés. Rien d'autre.
