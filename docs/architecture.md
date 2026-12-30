# Fonctionnement

Les scripts de `js/` sont réunis dans l'ordre d'`index.html` et partagent leurs noms globaux : un nom ne peut servir qu'une fois. Un nouveau script s'ajoute dans `index.html`, rien d'autre. Dans `dist/code`, chaque fichier porte l'empreinte de son contenu : le téléphone le garde un an et ne recharge que ce qui change.

- **Calcul** : `moteur.js` (dates, charge, saison, sauvegarde), `muscu.js`, `routines.js`.
- **Structure des prépas** : `ossature.js` choisit les jours, les types de séances, les durées et les étapes. `personnaliser` (dans `coach.js`) laisse ensuite l'IA adapter les courses ; `fusionner` écarte ce qui n'est pas sain. Avec d'autres sports que course et muscu, l'IA écrit ces séances autour de la muscu déjà placée.
- **IA** : `coach.js` (consignes, écriture des plans, discussion). Toute réponse passe par `normaliserSeance`, et la personne valide avant tout changement.
- **Affichage** : `base-affichage.js`, puis un fichier `vue-*.js` par onglet, `profil.js`, `parcours.js` (questionnaire).
- **Mouvement** : `mouvement.js` (entrées d'écran, fête), `lancement.js` (logo au démarrage).
- **Gestes** : `gestes.js`. Un bouton `data-a="nom"` appelle `ACTIONS.nom(data-x)`. Un champ `data-c="nom"` est traité dans l'écouteur `change`.
- **Liens extérieurs** : `pont.js` (Supabase et IA), `compte.js` (connexion), `bugs.js` (journal des erreurs), `import.js` (.tcx, .gpx).

- **Cadran et assistant** : `cadran.js` (la prépa en semaines), `cadran-semaine.js` (sept jours, déplacer une séance), `assistant.js` (l'anneau : ordres simples sans IA, le reste passe par `envoyerAuCoach`).
- **Rappels** : `rappels.js` pose dans la table `rappels` un message par jour pour 30 jours. Toutes les 5 min, pg_cron (`prive.sonner`) appelle `api/rappels.js` s'il y en a un à envoyer ; `sw.js` l'affiche.
- **Créature** : `lutin.js`, l'assistant hors de son anneau ; `placeLibre` lui interdit les textes et les boutons.
- **Séances vers la montre** : `intervals.js` compare le plan au dernier envoi (`x/icu`) et n'envoie que les écarts ; `api/intervals.js` parle à Intervals.icu, qui remplit Garmin pour 7 jours.
- **Nutrition** : `aliments.js` (calculs, objectif, recherche, allergènes), `scan.js` (code-barres, zxing dans `tiers/`), `nutrition.js` (écrans). `api/aliments.js` interroge Open Food Facts, `api/repas.js` fait estimer un repas par l'IA. `donnees/aliments.json` vient de la table Ciqual 2025 (`outils/ciqual.mjs`).

## Données

Table `carnet` : une ligne par document, protégée par compte (RLS).
`cfg` profil, objectifs et routines ; `w/<id>` séance ; `a/<mois>` activités importées ; `n/<date>` repas du jour ; `x/chat` discussion ; `x/photo` photo.

Une séance : `d` date, `h` heure, `s` sport, `sn` nom du sport libre, `t` titre, `m` minutes, `o` consignes, `e` étapes, `x` exercices, `fait` réalisé, `rpe` effort, `rt` et `rd` routine et date d'origine.
Une étape : `n` nom, `r` répétitions, `m` minutes, `p` % du seuil, `rm` et `rp` récupération.
Un exercice : `e` exercice, `n` séries, `lo` à `hi` répétitions, `rir` réserve, `rs` repos, `c` part de charge, `f` séries faites (`k` kilos, `r` répétitions).

## Routines

Une routine est une règle. `genererOccurrences` crée ses séances en mémoire, 60 jours en arrière et un an en avant. Une occurrence n'est enregistrée que si la personne y touche.

## Bugs

`bugs.js` envoie message, écran, version et navigateur à `signaler_bug` (30 par compte et par jour). Seuls les comptes de `prive.admins` voient la liste, dans leur profil.

## Inscriptions

Fermées depuis le 29 décembre 2026. Un déclencheur sur `auth.users` refuse toute adresse absente de `prive.invitations` (en minuscules). Pour inviter quelqu’un : ajouter son adresse dans cette table, puis lui donner le lien `/?invitation=1`, qui affiche la création de compte.
