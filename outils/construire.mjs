// Prépare le dossier `dist` mis en ligne. Le code est réuni en trois fichiers compressés, nommés d'après
// leur contenu : le téléphone les garde, et ne recharge que ce qui a changé.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build, transform } from 'esbuild';

const PUBLICS = [
  'confidentialite.html',
  'app.webmanifest',
  'sw.js',
  'favicon.svg',
  'icone.svg',
  'icone-180.png',
  'icone-192.png',
  'icone-512.png',
  'polices',
  'donnees',
  'tiers',
];
const version = (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7);
const CIBLES = ['safari17.5', 'chrome123', 'firefox128'];

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/code', { recursive: true });
mkdirSync('dist/js');
for (const f of PUBLICS) cpSync(f, 'dist/' + f, { recursive: true });
// Lu par miseajour.js pour savoir si une version plus récente est en ligne
const declareVersion = `const VERSION = '${version}';\n`;
writeFileSync('dist/js/version.js', declareVersion);

const lire = (f) => (f === 'js/version.js' ? declareVersion : readFileSync(f, 'utf8'));
function deposer(nom, ext, contenu) {
  const f = `code/${nom}.${createHash('sha256').update(contenu).digest('hex').slice(0, 10)}.${ext}`;
  writeFileSync('dist/' + f, contenu);
  return f;
}
const compresser = async (code, loader) =>
  (await transform(code, { loader, minify: true, target: CIBLES, legalComments: 'none' })).code;

// De Supabase, l'appli n'utilise que les comptes et la base : le temps réel, les fichiers et les fonctions restent dehors
const supabase = await build({
  stdin: {
    contents: `import { createClient } from '@supabase/supabase-js'; globalThis.supabase = { createClient };`,
    resolveDir: '.',
  },
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: CIBLES,
  legalComments: 'none',
  plugins: [
    {
      name: 'sans-le-superflu',
      setup(b) {
        b.onResolve({ filter: /^@supabase\/(realtime|storage|functions)-js$/ }, (x) => ({
          path: x.path,
          namespace: 'vide',
        }));
        b.onLoad({ filter: /.*/, namespace: 'vide' }, () => ({
          contents: `class Vide { setAuth() {} }
export { Vide as RealtimeClient, Vide as StorageClient, Vide as FunctionsClient };
export const FunctionRegion = {}, FunctionsError = Vide, FunctionsFetchError = Vide, FunctionsHttpError = Vide, FunctionsRelayError = Vide, StorageApiError = Vide;`,
        }));
      },
    },
  ],
});

// index.html donne l'ordre des scripts, qui partagent leurs noms : on les réunit sans les isoler
let page = readFileSync('index.html', 'utf8');
const SCRIPT = /<script src="(js\/[\w-]+\.js)"><\/script>\n?/g,
  STYLE = /<link rel="stylesheet" href="(css\/[\w-]+\.css)">\n?/g,
  tous = [...page.matchAll(SCRIPT)].map((m) => m[1]),
  debut = 'js/lancement.js',
  corps = tous.filter((f) => f !== debut),
  styles = [...page.matchAll(STYLE)].map((m) => m[1]);
const fichiers = {
  lancement: deposer('lancement', 'js', await compresser(lire(debut), 'js')),
  supabase: deposer('supabase', 'js', supabase.outputFiles[0].text),
  appli: deposer('appli', 'js', await compresser(corps.map(lire).join('\n;'), 'js')),
  style: deposer('style', 'css', await compresser(styles.map(lire).join('\n'), 'css')),
};
page = page
  .replace(SCRIPT, '')
  .replace(STYLE, '')
  .replace(
    '</head>',
    `<link rel="stylesheet" href="${fichiers.style}">
<script src="${fichiers.lancement}"></script>
<script defer src="${fichiers.supabase}"></script>
<script defer src="${fichiers.appli}"></script>
</head>`,
  );
writeFileSync('dist/index.html', page);
console.log(`dist prêt, version ${version} : ${corps.length} scripts réunis`);
