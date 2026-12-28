import assert from 'node:assert/strict';
import test from 'node:test';
import { charger } from './charger.mjs';

// Un vrai historique : [jour, km, minutes, FC moyenne]
const COURSES = [
  ['2026-08-17', 16.01, 114.3, 161],
  ['2026-08-24', 11.31, 77.3, 154],
  ['2026-08-26', 10.01, 67.1, 161],
  ['2026-08-31', 10.08, 64.7, 155],
  ['2026-09-08', 18.01, 118.3, 161],
  ['2026-09-15', 6.08, 39.8, 155],
  ['2026-09-19', 10, 65.1, 155],
  ['2026-09-22', 7.51, 45.2, 165],
  ['2026-09-26', 9.75, 63.2, 170],
  ['2026-10-15', 10.01, 67.9, 157],
  ['2026-11-03', 10.27, 63.6, 145],
];
const prete = (jour = '2026-12-28', courses = COURSES) => {
  const e = charger(jour + 'T10:00:00');
  e(`config.p = { ...config.p, ltR: 176, rep: 54, max: 196, pace: 330, refs: [] };
     activites = { a: ${JSON.stringify(courses.map(([d, km, m, hr], i) => ({ id: 'x' + i, s: 'run', t: 'Course', d, km, m, hr })))} }; recalculer(); 0`);
  return e;
};
const but = (e, g) =>
  e(
    `config.goals = [${JSON.stringify({ id: 'g', n: 'But', pr: 'A', o: '', max: '', ...g })}]; recalculer(); 0`,
  );

test("le calcul retrouve de vrais chronos à partir des sorties d'avant", () => {
  const e = prete();
  // Couru en 2 h 07 le 4 octobre, puis 24:43 sur 5 km le 8 novembre
  const semi = e("estimerTemps(21.0975, '2026-10-03')"),
    cinq = e("estimerTemps(5, '2026-11-07')");
  assert.ok(Math.abs(semi.t / 7644 - 1) < 0.05, `semi ${semi.t}`);
  assert.ok(Math.abs(cinq.t / 1483 - 1) < 0.06, `5 km ${cinq.t}`);
  assert.ok(semi.bas < 7644 && semi.haut > 7644);
});

test('un chrono resserre la fourchette, et deux chronos règlent son endurance', () => {
  const e = prete('2026-12-28', COURSES.slice(-1)),
    avant = e("estimerTemps(21.0975, '2026-12-28')");
  e(
    "config.p.refs = [{ id: 'a', d: '2026-10-04', km: 21.0975, t: 7644 }, { id: 'b', d: '2026-11-08', km: 5, t: 1483 }]; 0",
  );
  const apres = e("estimerTemps(21.0975, '2026-12-28')");
  assert.ok(apres.e < avant.e * 0.8);
  assert.ok(e('enduranceDe(coursesFaites().filter((c) => c.chrono))') > 1.11);
  // Une course sans FC n'abaisse jamais l'estimation
  e(
    "config.p.refs = []; activites.a.push({ id: 'z', s: 'run', t: 'Footing', d: '2026-12-27', km: 5, m: 40 }); recalculer(); 0",
  );
  assert.equal(e("estimerTemps(21.0975, '2026-12-28')").t, avant.t);
});

test('le verdict suit le temps visé', () => {
  const e = prete();
  const verdict = (o) => (but(e, { k: 'semi', d: '2027-03-14', o }), e('trajectoire().titre'));
  assert.match(verdict('1:20:00'), /très ambitieux/);
  assert.match(verdict('2:40:00'), /En avance/);
  // Peu de courses récentes et un but dans la fourchette : pas de verdict
  assert.match(verdict('1:59:00'), /À confirmer/);
  e("config.p.refs = [{ id: 'a', d: '2026-12-20', km: 10, t: 3180 }]; 0");
  assert.match(verdict('1:59:00'), /cible|avance|juste/);
  assert.match(verdict(''), /Cap sur la ligne/);
  but(e, { k: 'semi', d: '2027-03-14', o: '1:59:00' });
  const R = e('trajectoire()');
  assert.ok(R.fin.bas < R.fin.v && R.fin.v < R.fin.haut && R.fin.v <= R.ici.v);
  assert.match(e('ligneTrajectoire()'), /TRAJECTOIRE/);
});

test("chaque sorte d'objectif a sa trajectoire, sans chrono inventé", () => {
  const e = prete();
  for (const k of ['10k', 'semi', 'marathon']) {
    but(e, { k, d: '2027-04-18' });
    assert.equal(e('trajectoire().genre'), 'chrono', k);
    assert.doesNotMatch(
      e('dessinTrajectoire(trajectoire()) + trajectoire().texte + trajectoire().grand'),
      /NaN|undefined|Infinity/,
    );
  }
  for (const k of [
    'trail',
    'sprint',
    '70.3',
    'ironman',
    'velo',
    'hyrox',
    'autre',
    'forme',
    'force',
    'muscle',
  ]) {
    but(e, { k, d: '2027-04-18' });
    const R = e('trajectoire()');
    assert.equal(R.genre, 'forme', k);
    assert.doesNotMatch(R.grand + R.texte, /\d ?h|:\d\d/, k);
    assert.doesNotMatch(e('dessinTrajectoire(trajectoire())'), /NaN|undefined|Infinity/, k);
  }
  // Une prise de force suit le maxi écrit dans le but
  e(`for (const [i, [d, k]] of [['2026-12-01', 100], ['2026-12-15', 105]].entries())
       seances['f' + i] = { d, s: 'force', t: 'Jambes', m: 50, e: [], x: [{ e: 'squat', n: 1, lo: 5, hi: 5, rs: 90, rir: 2, c: 1, f: [{ k, r: 5 }] }], fait: { m: 50, t: 30 } };
     recalculer(); 0`);
  but(e, { k: 'force', d: '2027-04-18', o: 'Squat à 180 kg' });
  const F = e('trajectoire()');
  assert.deepEqual([F.genre, F.but], ['force', 180]);
  assert.match(F.nom, /Squat/);
  assert.match(F.titre, /ambitieux/);
  // Sans rien de couru, on ne devine pas de temps
  const vide = prete('2026-12-28', []);
  but(vide, { k: 'marathon', d: '2027-04-18' });
  assert.notEqual(vide('trajectoire()?.genre'), 'chrono');
  // Aucun objectif : pas de trajectoire
  assert.equal(vide('config.goals = []; trajectoire()'), null);
});
