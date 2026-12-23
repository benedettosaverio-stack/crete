import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charger } from './charger.mjs';

const ROUTINE = `{ id: 'r1', s: 'autre', sn: 'Football', t: 'Club', m: 90, e: [], o: '', j: [1, 3], n: 1, du: '2027-01-04', au: '', sauf: [] }`;

test('une routine remplit le calendrier les bons jours', () => {
  const e = charger();
  e(`config.rout = [${ROUTINE}]; recalculer(); 0`);
  assert.deepEqual(e(`Object.values(seances).map((w) => w.d).sort().slice(0, 4)`), [
    '2027-01-05',
    '2027-01-07',
    '2027-01-12',
    '2027-01-14',
  ]);
});

test('une semaine sur deux, avec une date de fin', () => {
  const e = charger();
  assert.deepEqual(e(`datesRoutine({ ...${ROUTINE}, n: 2, au: '2027-01-31' }, '2027-01-01', '2027-03-01')`), [
    '2027-01-05',
    '2027-01-07',
    '2027-01-19',
    '2027-01-21',
  ]);
});

test('une occurrence modifiée est gardée, sans doublon', () => {
  const e = charger();
  e(
    `config.rout = [${ROUTINE}]; recalculer(); seances['r1-2027-01-12'] = { ...seances['r1-2027-01-12'], d: '2027-01-13' }; recalculer(); 0`,
  );
  assert.equal(e(`Object.values(seances).filter((w) => w.rd === '2027-01-12').length`), 1);
  assert.equal(e(`seances['r1-2027-01-12'].d`), '2027-01-13');
});

test('supprimer une fois ne touche pas aux autres', () => {
  const e = charger();
  e(`config.rout = [${ROUTINE}]; recalculer(); appliquerSeances([['r1-2027-01-12', null]]); 0`);
  assert.equal(e(`!!seances['r1-2027-01-12']`), false);
  assert.equal(e(`!!seances['r1-2027-01-14']`), true);
});

test('en pause, elle disparaît du calendrier', () => {
  const e = charger();
  e(`config.rout = [{ ...${ROUTINE}, off: 1 }]; recalculer(); 0`);
  assert.equal(e(`Object.keys(seances).length`), 0);
});

test('le coach ne dispose que du temps laissé par les routines', () => {
  const e = charger();
  e(`config.dispo[1].m = 120; config.rout = [${ROUTINE}]; recalculer(); 0`);
  assert.equal(e(`minutesLibres('2027-01-12')`), 30);
});
