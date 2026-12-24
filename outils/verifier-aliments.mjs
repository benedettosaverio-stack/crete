// Vérifie que la vraie base Open Food Facts répond encore comme l'appli l'attend.
import assert from 'node:assert/strict';
import { interroger } from '../api/aliments.js';

const p = await interroger({ code: '3017620422003' }); // Nutella
console.log(p.statut, JSON.stringify(p.corps).slice(0, 700));
assert.equal(p.statut, 200);
const x = p.corps.l[0];
assert.ok(x.k > 450 && x.k < 650 && x.l > 20, 'valeurs du produit');
assert.ok(x.al.includes('en:nuts'), 'allergènes du produit');
const inconnu = await interroger({ code: '99999999999994' });
console.log('inconnu', JSON.stringify(inconnu).slice(0, 300));
assert.equal(inconnu.statut, 404);

const s = await interroger({ q: 'skyr nature' });
console.log(
  s.statut,
  s.corps.l?.length,
  JSON.stringify(s.corps.l?.slice(0, 5).map((a) => [a.n, a.br, a.k, a.c])),
);
assert.equal(s.statut, 200);
assert.ok(s.corps.l.length >= 5 && s.corps.l.some((a) => /skyr/i.test(a.n)), 'recherche');
