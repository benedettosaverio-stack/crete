# Kaizen
Plans d'entraînement écrits par une IA. HTML et JavaScript sans étape de build, sur Vercel, avec Supabase.

- `parcours.js` questionnaire, `moteur.js` charge et périodisation, `coach.js` consignes de l'IA, `routines.js` sports libres et routines, `profil.js` profil et réglages, `muscu.js` séances guidées, charges et records, `marque.js` logo et blocs, `vues.js` écrans, `compte.js` connexion, `pont.js` lien avec Supabase et l'IA, `import.js` fichiers .tcx et .gpx.
- `api/coach.js` appelle Vercel AI Gateway. Aucune clé à fournir sur Vercel.
- Changer de modèle : variables `IA_MODELE` et `IA_MODELE_PLAN` dans Vercel (ex. `anthropic/claude-haiku-5.5`, qui demande du crédit acheté), puis redéployer.
- Données : table `carnet` protégée par compte (RLS). Limite : 60 demandes à l'IA par compte et par jour, dans `ia_consommer()`.
