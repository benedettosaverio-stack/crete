import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { reduire } from '../../api/aliments.js';
import { charger } from './charger.mjs';

const table = readFileSync(new URL('../../donnees/aliments.json', import.meta.url), 'utf8');
const prete = () => {
  const e = charger('2027-01-06T10:00:00'); // un mercredi
  e(`tableAliments = ${table}.map((x) => [...x, sansAccent(x[0])]); 0`);
  e(`config.p = { ...config.p, poids: 100, taille: 180, an: 2002, pace: 312 };
     config.nut = { sx: 'h', but: 'perdre', base: 2000, comp: 100, prot: 180, al: [] }; 0`);
  return e;
};

test('table des aliments : valeurs plausibles', () => {
  const T = JSON.parse(table);
  assert.ok(T.length > 3000);
  for (const [n, k, p, g, l] of T) {
    assert.ok(n && k >= 0 && k <= 900, n);
    assert.ok(p + g + l <= 104, `${n} ${p + g + l}`);
  }
});

test('un repas pris la nuit compte pour la veille au soir', () => {
  const e = prete();
  for (const [h, jour, repas] of [
    ['23:59', '2027-01-06', 'soir'],
    ['00:06', '2027-01-05', 'soir'],
    ['03:59', '2027-01-05', 'soir'],
    ['04:00', '2027-01-06', 'matin'],
    ['12:30', '2027-01-06', 'midi'],
  ]) {
    const t = `new Date('2027-01-06T${h}:00')`;
    assert.equal(e(`jourRepas(${t}) + ' ' + repasDuMoment(${t})`), `${jour} ${repas}`, h);
  }
});

test('recherche : l’aliment courant arrive en tête', () => {
  const e = prete();
  for (const [q, attendu] of [
    ['banane', /^Banane/],
    ['oeuf dur', /^Oeuf dur/],
    ['œuf', /^Oeuf/],
    ['riz blanc cuit', /^Riz blanc.*cuit/],
    ['pates', /^Pâtes/],
    ['pomme de terre', /^Pomme de terre/],
    ['saumon', /^Saumon/],
    ['huile olive', /^Huile d'olive/],
  ]) {
    const r = e(`chercherTable(${JSON.stringify(q)}, 5).map((x) => x.n)`);
    assert.match(r[0] || '', attendu, q + ' → ' + r.join(' | '));
  }
  assert.deepEqual(e(`chercherTable('zzzz')`), []);
});

test('totaux et valeurs remises dans les bornes', () => {
  const e = prete();
  assert.equal(e(`totalAliments([{ q: 150, k: 200, p: 10 }, { q: 50, k: 100, p: 2 }]).k`), 350);
  const a = e(
    `normaliserAliment({ n: ' Riz ', q: '180,5', k: 99999, p: -3, g: 'x', m: 'midi', c: 'abc', ia: 1 })`,
  );
  assert.deepEqual(
    [a.n, a.q, a.k, a.p, a.g, a.m, a.c, a.ia],
    ['Riz', 180.5, 900, 0, 0, 'midi', undefined, 1],
  );
});

test('objectif : les jours de séance montent, le repos reste au réglage', () => {
  const e = prete();
  e(`seances = { a: { d: '2027-01-07', s: 'run', t: 'Footing', m: 60, e: [{ n: '', r: 1, m: 60, p: 75, rm: 0, rp: 0 }] },
     b: { d: '2027-01-05', s: 'run', t: 'Manquée', m: 60, e: [] } }; recalculer(); 0`);
  assert.equal(e(`objectifDuJour('2027-01-06').k`), 2000);
  const run = e(`objectifDuJour('2027-01-07')`);
  // 60 min à 75 % d'un seuil à 5:12/km : 8,7 km pour 100 kg
  assert.ok(run.plus > 750 && run.plus < 900, String(run.plus));
  assert.equal(run.k, 2000 + run.plus);
  assert.ok(Math.abs(run.p * 4 + run.g * 4 + run.l * 9 - run.k) < 8);
  assert.equal(e(`objectifDuJour('2027-01-05').plus`), 0, 'une séance manquée ne compte pas');
  assert.equal(e(`config.nut.comp = 50, objectifDuJour('2027-01-07').plus <= ${run.plus / 2 + 10}`), true);
});

test('objectif proposé : prudent, et sans perte de poids si elle serait risquée', () => {
  const e = prete();
  const p = (x, but) => e(`proposerObjectif(${JSON.stringify(x)}, '${x.sx || 'h'}', '${but}').base`);
  const moi = { poids: 100, taille: 180, an: 2002 };
  assert.ok(p(moi, 'garder') - p(moi, 'perdre') >= 350 && p(moi, 'garder') - p(moi, 'perdre') <= 450);
  assert.equal(
    p({ poids: 55, taille: 180, an: 2000 }, 'perdre'),
    p({ poids: 55, taille: 180, an: 2000 }, 'garder'),
  );
  assert.equal(
    p({ poids: 80, taille: 180, an: 2011 }, 'perdre'),
    p({ poids: 80, taille: 180, an: 2011 }, 'garder'),
  );
  assert.ok(p({ poids: 45, taille: 150, an: 1950, sx: 'f' }, 'perdre') >= 1300);
});

test('allergies : contient, traces, non renseigné', () => {
  const e = prete();
  const v = (al, a) => e(`(config.nut.al = ${JSON.stringify(al)}, verifierAllergies(${JSON.stringify(a)}))`);
  assert.equal(v([], { n: 'Pâte à tartiner', al: ['en:nuts'] }), null);
  assert.equal(v(['noisette'], { n: 'Biscuit', c: '3', al: ['en:nuts'] }).niveau, 'oui');
  assert.equal(v(['noisette'], { n: 'Biscuit', c: '3', ing: 'sucre, NOISETTES 13%', al: [] }).niveau, 'oui');
  assert.equal(v(['noisette'], { n: 'Chocolat praliné' }).niveau, 'oui');
  assert.equal(v(['noisette'], { n: 'Chocolat au praline' }).niveau, 'oui');
  assert.equal(
    v(['fruits à coque'], { n: 'Barre', c: '3', al: ['en:milk'], tr: ['en:nuts'] }).niveau,
    'traces',
  );
  assert.equal(v(['fruits à coque'], { n: 'Barre', c: '3', al: [], tr: [], ing: '' }).niveau, 'inconnu');
  assert.equal(v(['fruits à coque'], { n: 'Riz blanc, cuit' }), null);
  assert.equal(v(['gluten'], { n: 'Riz blanc, cuit' }), null);
});

test('habitudes : le plus noté à ce repas d’abord', () => {
  const e = prete();
  e(`repas = { '2027-01-04': [{ n: 'Skyr', q: 150, m: 'matin' }, { n: 'Riz', q: 180, m: 'midi' }],
     '2027-01-05': [{ n: 'Skyr', q: 200, m: 'matin' }] }; 0`);
  assert.deepEqual(e(`habitudes('matin').map((a) => [a.n, a.q])`), [
    ['Skyr', 200],
    ['Riz', 180],
  ]);
});

test('Open Food Facts : réponse réduite, champs absents tolérés', () => {
  const x = reduire({
    code: 123,
    product_name: 'Soda',
    brands: ['xx:Marque', 'B'],
    quantity: '33 cl',
    nutriments: { energy_100g: 180, sugars_100g: 10, carbohydrates_100g: '10.6' },
    allergens_tags: ['en:milk'],
  });
  assert.deepEqual(
    [x.c, x.n, x.br, x.k, x.g, x.p, x.u, x.al],
    ['123', 'Soda', 'Marque', 43, 10.6, 0, 'ml', ['en:milk']],
  );
  assert.equal(reduire({ code: '1' }).k, null);
});
