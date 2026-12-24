// Réduit la table Ciqual 2025 (Anses, Licence Ouverte Etalab) à ce que l'appli utilise.
// Usage : node outils/ciqual.mjs ciqual_2025_complete.json
// Sortie : donnees/aliments.json, une ligne par aliment [nom, kcal, protéines, glucides, lipides, fibres] pour 100 g.
import { readFileSync, writeFileSync } from 'node:fs';

const nombre = (c) => {
  const v = c?.valeur?.trim();
  if (!v || v === '-') return null;
  if (v === 'traces') return 0;
  const n = parseFloat(v.replace('<', '').replace(',', '.'));
  return Number.isNaN(n) ? null : v.startsWith('<') ? n / 2 : n;
};
const arrondi = (v) => Math.round(v * 10) / 10;
const L = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  .flatMap((x) => {
    const c = x.composition,
      lire = (...k) => k.map((y) => nombre(c[y])).find((v) => v !== null) ?? null;
    const kcal = lire(
        'Energie, Règlement UE N° 1169/2011 (kcal/100 g)',
        'Energie, N x facteur Jones, avec fibres (kcal/100 g)',
      ),
      p = lire('Protéines, N x 6.25 (g/100 g)', 'Protéines, N x facteur de Jones (g/100 g)');
    if (kcal === null || x.alim_nom_fr.length > 110) return [];
    // Les eaux minérales une par une n'apportent rien au journal
    if (/^Eau minérale .*(embouteillée)/.test(x.alim_nom_fr)) return [];
    return [
      [
        x.alim_nom_fr.trim(),
        Math.round(kcal),
        arrondi(p || 0),
        arrondi(lire('Glucides (g/100 g)') || 0),
        arrondi(lire('Lipides (g/100 g)') || 0),
        arrondi(lire('Fibres alimentaires (g/100 g)') || 0),
      ],
    ];
  })
  .sort((a, b) => a[0].localeCompare(b[0], 'fr'));
writeFileSync('donnees/aliments.json', '[\n' + L.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(L.length, 'aliments');
