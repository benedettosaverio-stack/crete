# Fonctionnement

Les scripts de `js/` sont chargés dans l'ordre d'`index.html` et partagent leurs noms globaux.

- **Calcul** : `moteur.js` (dates, charge, saison, sauvegarde), `muscu.js`, `routines.js`.
- **IA** : `coach.js` (consignes, écriture des plans, discussion). Toute réponse passe par `normaliserSeance`, et la personne valide avant tout changement.
- **Affichage** : `base-affichage.js`, puis un fichier `vue-*.js` par onglet, `profil.js`, `parcours.js` (questionnaire).
- **Mouvement** : `mouvement.js` (entrées d'écran, fête), `lancement.js` (logo au démarrage).
- **Gestes** : `gestes.js`. Un bouton `data-a="nom"` appelle `ACTIONS.nom(data-x)`. Un champ `data-c="nom"` est traité dans l'écouteur `change`.
- **Liens extérieurs** : `pont.js` (Supabase et IA), `compte.js` (connexion), `bugs.js` (journal des erreurs), `import.js` (.tcx, .gpx).

## Données

Table `carnet` : une ligne par document, protégée par compte (RLS).
`cfg` profil, objectifs et routines ; `w/<id>` séance ; `a/<mois>` activités importées ; `x/chat` discussion ; `x/photo` photo.

Une séance : `d` date, `h` heure, `s` sport, `sn` nom du sport libre, `t` titre, `m` minutes, `o` consignes, `e` étapes, `x` exercices, `fait` réalisé, `rpe` effort, `rt` et `rd` routine et date d'origine.
Une étape : `n` nom, `r` répétitions, `m` minutes, `p` % du seuil, `rm` et `rp` récupération.
Un exercice : `e` exercice, `n` séries, `lo` à `hi` répétitions, `rir` réserve, `rs` repos, `c` part de charge, `f` séries faites (`k` kilos, `r` répétitions).

## Routines

Une routine est une règle. `genererOccurrences` crée ses séances en mémoire, 60 jours en arrière et un an en avant. Une occurrence n'est enregistrée que si la personne y touche.

## Bugs

`bugs.js` envoie message, écran, version et navigateur à `signaler_bug` (30 par compte et par jour). Seuls les comptes de `prive.admins` voient la liste, dans leur profil.
