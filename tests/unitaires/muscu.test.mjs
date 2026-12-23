import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charger } from './charger.mjs';

const DERNIERE = (jours, series, extra = '') =>
  `seances = { z: { d: ajouterJours(aujourdhui(), -${jours}), s: 'force', t: 'Push', m: 50, e: [], fait: { m: 50 }, x: [{ e: 'bench', n: 3, lo: 6, hi: 8, rir: 2, rs: 90, c: 1, ${extra} f: ${JSON.stringify(series.map(([k, r]) => ({ k, r })))} }] } }; recalculer(); 0`;
const CIBLE = `{ e: 'bench', n: 3, lo: 6, hi: 8, rir: 2, rs: 90, c: 1 }`;

for (const [cas, jours, series, attendu] of [
  [
    'toutes les séries réussies : +2,5 kg',
    7,
    [
      [80, 8],
      [80, 8],
      [80, 8],
    ],
    82.5,
  ],
  [
    'séries partielles : même charge',
    7,
    [
      [80, 8],
      [80, 7],
      [80, 6],
    ],
    80,
  ],
  [
    'sous le minimum : un cran plus bas',
    7,
    [
      [80, 6],
      [80, 5],
      [80, 4],
    ],
    75,
  ],
  [
    'une série manquante : pas de hausse',
    7,
    [
      [80, 8],
      [80, 8],
    ],
    80,
  ],
  [
    "un mois sans l'exercice : reprise à 90 %",
    30,
    [
      [80, 8],
      [80, 8],
      [80, 8],
    ],
    70,
  ],
])
  test('charge, ' + cas, () => {
    const e = charger();
    e(DERNIERE(jours, series));
    assert.equal(e(`chargeConseillee(${CIBLE}).k`), attendu);
  });

test("sans historique ni maxi, l'appli ne propose pas de charge au hasard", () => {
  assert.equal(charger()(`chargeConseillee(${CIBLE}).k`), null);
});

test("les jambes sont allégées la veille d'une grosse séance", () => {
  const e = charger();
  e(
    `config.mu = { ...MUSCU_DEFAUT, but: 'muscle' }; seances = { l: { d: '2027-01-08', s: 'run', t: 'Long', m: 100, e: [] } }; recalculer(); 0`,
  );
  const x = e(`construireMuscu('fullA', '2027-01-07', 60).x`).find((x) => x.e === 'squat');
  assert.equal(x.n, 2);
  assert.ok(x.c <= 0.8);
});

test('une séance construite ne dépasse pas le temps donné', () => {
  const e = charger();
  for (const mt of ['push', 'pull', 'jambes', 'upper', 'fullA', 'fullB'])
    assert.ok(e(`construireMuscu('${mt}', '2027-01-07', 45).m`) <= 45, mt);
});

test('matériel : au poids du corps, aucun exercice de salle', () => {
  const e = charger();
  e(`config.mu = { ...MUSCU_DEFAUT, mat: 'corps' }; 0`);
  assert.ok(e(`construireMuscu('fullA', '2027-01-07', 60).x.every((x) => EXERCICES[x.e].mt === 'c')`));
});

test('footing avant et après la muscu : compté dans la durée, les km et la charge', () => {
  const e = charger();
  const [sans, avec] = [0, 10].map((ef) =>
    e(
      `(() => { const w = normaliserSeance({ d: '2027-01-07', s: 'force', mt: 'push', m: 45, ef: ${ef}, x: [${CIBLE}] }); return { w, m: minutesSeance(w), c: chargePrevue(w), k: kmEstimes(w) }; })()`,
    ),
  );
  assert.equal(sans.m, 45);
  assert.equal(sans.k, 0);
  assert.equal(avec.w.m, 45);
  assert.equal(avec.m, 65);
  assert.ok(avec.k > 1.5 && avec.k < 4);
  assert.ok(avec.c - sans.c > 15 && avec.c - sans.c < 22);
  // Relire puis réenregistrer ne change rien
  assert.deepEqual(e(`normaliserSeance(${JSON.stringify(avec.w)})`), avec.w);
});
