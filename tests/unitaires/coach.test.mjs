import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charger } from './charger.mjs';

const course = (d, m, p) => ({ d, s: 'run', t: d + p, m, e: [{ n: '', r: 1, m, p, rm: 0, rp: 0 }] });
const SEMAINE = [
  course('2027-01-12', 40, 75),
  course('2027-01-13', 45, 98),
  course('2027-01-14', 55, 75),
  course('2027-01-16', 41, 110),
  course('2027-01-17', 90, 75),
];

test('trop de courses : on garde la sortie longue et la qualité', () => {
  const e = charger();
  e('config.gen.courses = 3; 0');
  assert.deepEqual(e(`limiterSemaines(${JSON.stringify(SEMAINE)}).map((w) => w.d)`), [
    '2027-01-13',
    '2027-01-16',
    '2027-01-17',
  ]);
});

test("sans limite choisie, rien n'est retiré", () => {
  assert.equal(charger()(`limiterSemaines(${JSON.stringify(SEMAINE)}).length`), 5);
});

test('une routine de course compte dans la limite', () => {
  const e = charger();
  e(
    `config.gen.courses = 3; config.rout = [{ id: 'r1', s: 'run', t: 'Club', m: 60, e: [], j: [4], n: 1, du: '2027-01-04', sauf: [] }]; recalculer(); 0`,
  );
  assert.equal(e(`limiterSemaines(${JSON.stringify(SEMAINE)}).length`), 2);
});

test('une muscu remplacée par une course ne garde ni exercices ni footings', () => {
  const js = charger();
  const r = js(`(() => {
    const push = { id: 'a', d: '2027-01-06', h: '18:00', s: 'force', mt: 'push', ef: 10, t: 'Push', m: 60, e: [], o: 'Vieux', x: [{ e: 'bench', n: 3 }] },
      course = normaliserSeance({ d: '2027-01-06', s: 'run', t: 'Footing 8 km', m: 52, e: [] });
    return [remplacerSeance(push, course), sansRestes({ ...push, s: 'run' }), sansRestes({ ...push })];
  })()`);
  for (const w of r.slice(0, 2)) assert.ok(!('x' in w || 'mt' in w || 'ef' in w));
  assert.deepEqual([r[0].id, r[0].h, r[0].t, r[0].m], ['a', '18:00', 'Footing 8 km', 52]);
  assert.equal(r[2].x.length, 1);
});
