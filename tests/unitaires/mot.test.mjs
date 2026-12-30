// Le mot du coach ne peut pas annoncer une séance absente du calendrier.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charger } from './charger.mjs';

test('repère une séance inventée pour aujourd’hui ou demain', () => {
  const js = charger();
  js('globalThis.seancesDuJour = (d) => journee(d).w, 0');
  js(`seances = { a: { d: aujourdhui(), s: 'run', t: 'Footing facile 8 km', m: 52, e: [] } }; recalculer()`);
  const faux = (t) => !!js(`motFaux(${JSON.stringify(t)})`);
  assert.ok(faux("Aujourd'hui, muscu jambes comme prévu. 10 min footing avant/après."));
  assert.ok(faux('Footing ce soir. Demain, seuil 2×2 km.'));
  assert.ok(!faux("Aujourd'hui, 8 km de footing facile. Demain, repos. Vendredi, seuil 2×2 km et muscu."));
  assert.ok(!faux("Aujourd'hui, pas de muscu : ton footing suffit. Tes jambes te diront merci."));
  js(
    `seances.b = { d: ajouterJours(aujourdhui(), 1), s: 'bike', t: 'Seuil 3×8', m: 60, e: [] }; recalculer()`,
  );
  assert.ok(!faux('Demain, seuil à vélo.'));
  assert.match(js('resumeCarnet(aujourdhui(), aujourdhui())'), /Footing facile 8 km/);
});
