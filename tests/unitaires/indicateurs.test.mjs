import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charger } from './charger.mjs';

// `semaines` : pour chaque semaine passée (la plus récente d'abord), minutes de deux séances
const passe = (e, semaines, extra = '') =>
  e(`seances = {}; ${JSON.stringify(semaines)}.forEach((m, k) => [2, 5].forEach((j) => {
    seances['s' + k + j] = { d: ajouterJours(aujourdhui(), -7 * k - j), s: 'run', t: 'x', m, e: [], fait: { m, t: m } };
  })); ${extra} recalculer(); 0`);

test('sans séance faite, aucun verdict', () => {
  const e = charger();
  e(`seances = { a: { d: aujourdhui(), s: 'run', t: 'x', m: 60, e: [] } }; recalculer(); 0`);
  const i = e('indicateurs()');
  assert.equal(i.effort, null);
  assert.equal(i.formeFiable, false);
  assert.deepEqual([i.semaine.fait, i.semaine.prevu, i.prevues, i.suite], [0, 1, 0, 0]);
});

test("la séance du jour ne compte pas tant qu'elle n'est pas faite", () => {
  const e = charger();
  e(`seances = { a: { d: aujourdhui(), s: 'run', t: 'x', m: 60, e: [] } }; recalculer(); 0`);
  assert.equal(e('courbeCharge().at(-1).f'), 0);
});

test("deux semaines de recul ne suffisent pas pour juger l'effort", () => {
  const e = charger();
  passe(e, [60, 60]);
  assert.equal(e('indicateurs().effort'), null);
});

for (const [cas, semaines, niveau] of [
  ["comme d'habitude", [60, 60, 60, 60, 60], 'juste'],
  ['semaine de récup', [30, 60, 60, 60, 60], 'leger'],
  ['un peu plus', [85, 60, 60, 60, 60], 'soutenu'],
  ['le double', [120, 60, 60, 60, 60], 'trop'],
])
  test('effort, ' + cas, () => {
    const e = charger();
    passe(e, semaines);
    assert.equal(e('indicateurs().effort.niveau'), niveau);
  });

test('régularité : les séances manquées comptent, pas celle à venir', () => {
  const e = charger();
  passe(
    e,
    [60, 60],
    `seances.rate = { d: ajouterJours(aujourdhui(), -3), s: 'run', t: 'x', m: 60, e: [] }; seances.futur = { d: ajouterJours(aujourdhui(), 2), s: 'run', t: 'x', m: 60, e: [] };`,
  );
  const i = e('indicateurs()');
  assert.deepEqual([i.tenues, i.prevues], [4, 5]);
});

test('la courbe de forme attend 6 semaines', () => {
  const e = charger();
  passe(e, [60, 60, 60, 60]);
  assert.equal(e('indicateurs().formeFiable'), false);
  passe(e, [60, 60, 60, 60, 60, 60, 60]);
  assert.equal(e('indicateurs().formeFiable'), true);
});
