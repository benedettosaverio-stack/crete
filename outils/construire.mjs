// Prépare le dossier `dist` mis en ligne : fichiers publics seulement, avec le numéro de version.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const PUBLICS = [
  'index.html',
  'confidentialite.html',
  'app.webmanifest',
  'favicon.svg',
  'icone.svg',
  'icone-180.png',
  'icone-192.png',
  'icone-512.png',
  'css',
  'js',
  'polices',
  'donnees',
  'tiers',
];
const version = (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7);

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const f of PUBLICS) cpSync(f, 'dist/' + f, { recursive: true });
writeFileSync('dist/js/version.js', `const VERSION = '${version}';\n`);
console.log('dist prêt, version', version);
