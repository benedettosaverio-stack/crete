import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charger } from './charger.mjs';

test("dates : semaine du lundi, passage à l'heure d'été, dates impossibles", () => {
  const e = charger();
  assert.equal(e(`lundi('2027-01-10')`), '2027-01-04');
  assert.equal(e(`ajouterJours('2027-03-27', 2)`), '2027-03-29');
  assert.equal(e(`ecartJours('2027-03-01', '2027-04-01')`), 31);
  assert.equal(e(`estDate('2027-02-30')`), false);
});

test('une heure au seuil vaut 100 de charge', () => {
  const e = charger();
  assert.equal(Math.round(e(`chargePrevue({ s: 'run', e: [etape('Seuil', 1, 60, 100)] })`)), 100);
  assert.equal(e(`chargePrevue({ s: 'repos', m: 60 })`), 0);
});

test('le texte affiché est toujours échappé', () => {
  const e = charger();
  assert.equal(e(`echapper('<img onerror="x">')`), '&lt;img onerror=&quot;x&quot;&gt;');
});

test("une séance venue de l'IA est nettoyée et bornée", () => {
  const e = charger();
  const s = e(
    `normaliserSeance({ d: '2027-01-08', s: 'boxe', t: 'x'.repeat(500), m: 99999, h: '25h', inconnu: 1 })`,
  );
  assert.equal(s.s, 'autre');
  assert.equal(s.sn, 'Boxe');
  assert.equal(s.t.length, 90);
  assert.equal(s.m, 1200);
  assert.ok(!('h' in s) && !('inconnu' in s));
});

test("la saison finit sur l'objectif, avec affûtage et semaines de récup", () => {
  const e = charger();
  e(`config.goals = [{ id: 'g', n: 'Semi', d: '2027-04-04', k: 'semi', pr: 'A', max: 7 }]; recalculer(); 0`);
  const s = e('saison()');
  assert.equal(s.at(-1).ph, 'Jour J');
  assert.deepEqual(
    s.slice(-3, -1).map((x) => x.ph),
    ['Affûtage', 'Affûtage'],
  );
  assert.ok(s.some((x) => x.t === 'Récup'));
  assert.ok(Math.max(...s.map((x) => x.h)) <= 7);
});

test('une activité importée se rattache à la séance du même sport et du même jour', () => {
  const e = charger();
  e(
    `seances = { a: { d: '2027-01-05', s: 'run', t: 'Footing', m: 45, e: [] } }; activites = { x: [{ id: 'f', d: '2027-01-05', s: 'run', t: 'Sortie', m: 44, hr: 150 }] }; recalculer(); 0`,
  );
  assert.equal(e(`etatSeance(journee('2027-01-05').w[0])[1]`), 'Conforme');
  assert.equal(e(`toutesActivites().length`), 1);
});
