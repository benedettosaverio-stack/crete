import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charger } from './charger.mjs';

const regler = (e, o) =>
  e(`config.goals = [{ id: 'g', n: 'But', d: '${o.fin}', k: '${o.k}', pr: 'A' }];
    config.dispo = ${JSON.stringify(o.m)}.map((m) => ({ m, s: m ? ['run', 'force'] : [] }));
    Object.assign(config.gen, { now: ${o.now}, max: ${o.max}, force: ${o.force}, courses: ${o.courses}, long: ${o.long}, niveau: '${o.niv}', cyc: 3 });
    config.mu = { ...MUSCU_DEFAUT, duree: ${o.duree}, but: '${o.but}' }; seances = {}; recalculer(); 0`);

// Tirage reproductible de profils très différents
let g = 7;
const alea = (l) => l[(g = (g * 48271) % 2147483647) % l.length];
const profil = () => {
  const m = [0, 1, 2, 3, 4]
    .map(() => alea([0, 45, 60, 60, 75, 90]))
    .concat([alea([0, 90, 120]), alea([60, 120, 180])]);
  return {
    fin: alea(['2027-02-14', '2027-03-14', '2027-05-30']),
    k: alea(['10k', 'semi', 'marathon', 'force', 'forme']),
    m,
    now: alea([2, 4, 6]),
    max: alea([5, 7, 10]),
    force: alea([0, 1, 2, 3, 4]),
    courses: alea([0, 2, 3, 4, 5]),
    long: alea([5, 6]),
    niv: alea(['débutant', 'confirmé']),
    duree: alea([45, 60, 75]),
    but: alea(['force', 'muscle', 'entretien']),
  };
};

test('600 profils : la muscu garde sa durée, et rien ne déborde', () => {
  const e = charger();
  for (let n = 0; n < 600; n++) {
    const o = profil(),
      ici = JSON.stringify(o);
    regler(e, o);
    const { l, S } = e(
      `(() => { const S = saison(); return { S: S.map((s) => ({ d: s.d, t: s.t })), l: construirePrepa(S).l.map((w) => ({ d: w.d, j: jourSemaine(w.d), lu: lundi(w.d), s: w.s, t: w.t, m: minutesSeance(w), e: w.e, x: (w.x || []).length })) }; })()`,
    );
    assert.ok(l.length || o.m.every((m) => !m), 'plan vide : ' + ici);
    for (const { d, t } of S) {
      const sem = l.filter((w) => w.lu === d),
        runs = sem.filter((w) => w.s === 'run');
      if (o.courses) assert.ok(runs.length <= o.courses, 'trop de courses : ' + ici);
      assert.ok(sem.filter((w) => w.s === 'force').length <= o.force, 'trop de muscu : ' + ici);
      assert.ok(
        new Set(sem.map((w) => w.d)).size <= 6 || sem.some((w) => w.s === 'comp'),
        'aucun repos : ' + ici,
      );
      for (let j = 0; j < 7; j++) {
        const J = sem.filter((w) => w.j === j && w.s !== 'comp');
        assert.ok(J.reduce((a, w) => a + w.m, 0) <= o.m[j] + 1, `jour trop chargé ${d} ${j} : ` + ici);
        if (J.length > 1)
          assert.ok(
            !J.some((w) => /longue|Seuil|court|Allure|Côtes/i.test(w.t)),
            'muscu collée à une grosse course : ' + ici,
          );
      }
      for (const w of sem.filter((w) => w.s === 'force')) {
        const attendu = Math.min(o.duree, o.m[w.j]) * (t === 'Charge' ? 1 : 0.75);
        assert.ok(
          w.m >= attendu - (t === 'Charge' ? 10 : 15),
          `muscu de ${w.m} min au lieu de ${attendu} (${w.t}) : ` + ici,
        );
      }
      for (const w of runs)
        if (w.e.some((x) => x.p >= 85 && x.m >= 0.5) && !/longue/.test(w.t)) {
          assert.ok(w.e[0].p < 85 && w.e[0].m >= 10, "pas d'échauffement : " + w.t + ici);
          assert.ok(w.e.at(-1).p < 85, 'pas de retour au calme : ' + w.t + ici);
        }
    }
  }
});

test("la sortie longue progresse doucement et baisse à l'affûtage", () => {
  const e = charger();
  regler(e, {
    fin: '2027-04-04',
    k: 'semi',
    m: [0, 60, 60, 60, 0, 120, 120],
    now: 4,
    max: 7,
    force: 1,
    courses: 3,
    long: 6,
    niv: 'confirmé',
    duree: 60,
    but: 'entretien',
  });
  const L = e(
    `(() => { const S = saison(); const l = construirePrepa(S).l; return S.map((s) => ({ t: s.t, m: Math.round(minutesSeance(l.find((w) => lundi(w.d) === s.d && /longue/.test(w.t)) || { m: 0 })) })); })()`,
  );
  let max = 0;
  for (const { t, m } of L) {
    if (t === 'Charge') {
      if (max) assert.ok(m <= max * 1.15 + 6, `${max} → ${m}`);
      max = Math.max(max, m);
    } else if (max && m) assert.ok(m <= max * 0.8 + 3, `${t} : ${m} pour un maximum de ${max}`);
  }
  assert.ok(max >= 90);
});

test("après 17 h, rien n'est prévu pour le jour même", () => {
  const e = charger('2027-01-06T21:00:00');
  regler(e, {
    fin: '2027-04-04',
    k: 'semi',
    m: [60, 60, 60, 60, 60, 120, 120],
    now: 5,
    max: 7,
    force: 2,
    courses: 4,
    long: 6,
    niv: 'confirmé',
    duree: 60,
    but: 'force',
  });
  assert.ok(e(`construirePrepa(saison()).l.every((w) => w.d > '2027-01-06')`));
});

test("une réponse de l'IA dangereuse est écartée, une bonne est gardée", () => {
  const e = charger();
  const base = `{ d: '2027-01-12', s: 'run', t: 'Seuil', o: '', m: 50, e: [etape('Éch', 1, 15, 74), etape('Seuil', 4, 5, 98, 2, 68), etape('Retour', 1, 7, 70)] }`;
  const f = (x) => e(`fusionner(${base}, ${x})`);
  assert.equal(f(`{ t: 'Sans échauffement', e: [etape('Seuil', 1, 50, 100)] }`).t, 'Seuil');
  assert.equal(
    f(`{ t: 'Trop long', e: [etape('É', 1, 15, 74), etape('S', 8, 5, 98, 2, 68), etape('R', 1, 7, 70)] }`).t,
    'Seuil',
  );
  assert.equal(
    f(`{ t: 'Pyramide', e: [etape('É', 1, 14, 74), etape('S', 5, 4, 99, 2, 68), etape('R', 1, 6, 70)] }`).t,
    'Pyramide',
  );
  assert.equal(f('undefined').t, 'Seuil');
});
