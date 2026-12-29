# Kaizen

Plans d'entraînement écrits par une IA, routines et séances guidées, pour tous les sports.
HTML, CSS et JavaScript simples, sur Vercel, avec Supabase. `outils/construire.mjs` réunit et compresse tout en trois fichiers.

## Où est quoi

| Dossier | Contenu |
| --- | --- |
| `index.html` | Structure de la page et logo |
| `css/` | `app.css` pour la structure, `nuit.css` pour l'ambiance |
| `js/` | L'appli, un fichier par sujet |
| `api/` | Fonctions du serveur ; `_commun.js` contrôle le compte et appelle l'IA |
| `tests/unitaires` | Calculs : charge, saison, muscu, routines |
| `tests/parcours` | Vrai navigateur, Supabase et IA simulés |
| `docs/architecture.md` | Fonctionnement et vocabulaire |

## Commandes

- `npm ci` : installe l'outil de compression et Supabase.
- `npm test` : calculs et serveur, en une seconde.
- `npm run test:parcours` : parcours complet, quatre fichiers en parallèle. Pour un seul : `node --test tests/parcours/plan.test.mjs`. Demande `npm install --no-save playwright` une fois.
- `npm run format` : remet le code en forme.

Chaque envoi sur `main` part en ligne. Si `npm test` échoue, Vercel refuse la mise en ligne et l'ancienne version reste active. GitHub lance en plus le parcours complet.

## Réglages

- Modèle d'IA : variables `IA_MODELE` et `IA_MODELE_PLAN` dans Vercel. Aucune clé à fournir.
- Limite : 60 demandes à l'IA par compte et par jour, dans la fonction SQL `ia_consommer()`.
