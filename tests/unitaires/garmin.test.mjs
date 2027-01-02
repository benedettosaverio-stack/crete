import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charger } from './charger.mjs';

process.env.COFFRE_SECRET = 'secret-de-test';
const { default: handler, chiffrer, dechiffrer, reduire } = await import('../../api/garmin.js');

const brute = {
  activityId: 42,
  activityName: 'Course à pied sur tapis roulant',
  startTimeGMT: '2027-01-05 17:00:00',
  startTimeLocal: '2027-01-05 18:00:00',
  activityType: { typeKey: 'treadmill_running' },
  distance: 1640.2,
  duration: 600.4,
  averageHR: 141.6,
  maxHR: 152,
};
test('le coffre ne s’ouvre que pour le compte qui l’a fermé', () => {
  const c = chiffrer('ma-cle', 'lea');
  assert.doesNotMatch(Buffer.from(c, 'base64url').toString('latin1'), /ma-cle/);
  assert.equal(dechiffrer(c, 'lea'), 'ma-cle');
  assert.throws(() => dechiffrer(c, 'tom'));
  assert.throws(() => dechiffrer(c.slice(0, -4) + 'AAAA', 'lea'));
});
test('une activité Garmin devient une activité Kaizen', () => {
  assert.deepEqual(reduire(brute), {
    id: 'g42',
    z: Date.UTC(2027, 0, 5, 17),
    d: '2027-01-05',
    s: 'run',
    t: 'Course à pied sur tapis roulant',
    m: 10,
    km: 1.64,
    hr: 142,
    mx: 152,
    np: 0,
  });
  const s = (k) => reduire({ ...brute, activityType: { typeKey: k } }).s;
  assert.deepEqual(
    ['indoor_cycling', 'lap_swimming', 'strength_training', 'indoor_cardio', 'trail_running'].map(s),
    ['bike', 'swim', 'force', 'autre', 'run'],
  );
  assert.equal(reduire({ ...brute, duration: 20 }), null);
  assert.equal(reduire({}), null);
});
test('le serveur : connexion exigée, clé refusée, puis lecture page par page', async () => {
  const vrai = globalThis.fetch,
    appels = [];
  const appeler = async (body, auth = 'Bearer x') => {
    const r = { setHeader() {}, status: (s) => ((r.s = s), r), json: (j) => ((r.j = j), r) };
    await handler({ method: 'POST', headers: { authorization: auth }, body }, r);
    return [r.s, r.j];
  };
  let cleOk = false;
  globalThis.fetch = async (u, o) => {
    u = String(u);
    appels.push([u, o?.headers?.Authorization]);
    if (u.includes('/auth/v1/user')) return Response.json({ id: 'lea' });
    if (u.includes('/token')) return cleOk ? new Response('JETON\n') : new Response('', { status: 401 });
    const i = +new URL(u).searchParams.get('start');
    return Response.json([...Array(i ? 3 : 100)].map((_, k) => ({ ...brute, activityId: i + k + 1 })));
  };
  try {
    assert.equal((await appeler({ cle: 'une-cle-assez-longue' }, ''))[0], 401);
    assert.deepEqual(await appeler({ cle: 'une-cle-assez-longue' }), [422, { code: 'cle' }]);
    cleOk = true;
    const [s, { coffre }] = await appeler({ cle: 'une-cle-assez-longue' });
    assert.equal(s, 200);
    const [s2, { l }] = await appeler({ coffre, depuis: '2027-01-01', jusqua: '2027-01-06' });
    assert.equal(s2, 200);
    assert.equal(l.length, 103);
    assert.equal(appels.at(-1)[1], 'Bearer JETON');
    assert.equal((await appeler({ coffre: 'faux', depuis: '2027-01-01', jusqua: '2027-01-06' }))[0], 422);
    assert.equal((await appeler({ coffre, depuis: 'hier', jusqua: '2027-01-06' }))[0], 400);
  } finally {
    globalThis.fetch = vrai;
  }
});
test('les petits footings vont à la muscu, la vraie course à la course prévue', () => {
  const js = charger();
  const r = js(`(() => {
    const z = Date.parse('2027-01-05T18:00:00'), A = (id, s, m, km, dec) => ({ id, z: z + dec * 6e4, d: '2027-01-05', s, t: id, m, km, hr: 0 });
    seances = {
      f: { d: '2027-01-05', s: 'force', t: 'Push', m: 45, ef: 10, e: [] },
      r: { d: '2027-01-05', s: 'run', t: 'Footing', m: 50, e: [] },
    };
    activites = { '2027-01': [A('avant', 'run', 10, 1.5, -12), A('muscu', 'force', 45, 0, 0), A('apres', 'run', 10, 1.7, 48), A('longue', 'run', 52, 8, -500)] };
    recalculer();
    const J = journee('2027-01-05').w, f = J.find((x) => x.id === 'f'), c = J.find((x) => x.id === 'r');
    const o = { a: f.tapis.a.id, p: f.tapis.p.id, m: realise(f).m, km: kmFaits(f), c: c.act.id };
    // Échauffement déjà fait, muscu pas encore : la course prévue n'est pas cochée à sa place
    activites = { '2027-01': [A('avant', 'run', 10, 1.5, -12)] };
    recalculer();
    o.attend = journee('2027-01-05').w.map((x) => !!realise(x));
    // Chrono de Kaizen oublié, alors que la montre a tout suivi : la montre a raison
    seances.f.fait = { m: 110, t: 68 };
    activites = { '2027-01': [A('avant', 'run', 10, 1.5, -12), A('muscu', 'force', 45, 0, 0), A('apres', 'run', 10, 1.7, 48)] };
    recalculer();
    o.oubli = realise(journee('2027-01-05').w.find((x) => x.id === 'f')).m;
    // Une durée corrigée à la main passe avant la montre
    seances.f.fait = { m: 70, t: 42, main: 1 };
    recalculer();
    o.corrige = realise(journee('2027-01-05').w.find((x) => x.id === 'f'));
    delete seances.f.fait;
    // Tapis oublié sur la montre, noté à la main
    seances.f.tap = { a: { m: 10, km: 1.6 }, p: 0 };
    activites = { '2027-01': [A('muscu', 'force', 45, 0, 0)] };
    recalculer();
    const g = journee('2027-01-05').w.find((x) => x.id === 'f');
    o.main = [realise(g).m, kmFaits(g), tapisAOublier(g).length];
    // Montre lancée en cours de séance : la durée du cockpit reste
    seances.f.fait = { m: 98, t: 61 };
    recalculer();
    return { ...o, cockpit: realise(journee('2027-01-05').w.find((x) => x.id === 'f')) };
  })()`);
  assert.deepEqual(r, {
    a: 'avant',
    p: 'apres',
    m: 65,
    oubli: 65,
    corrige: { m: 70, t: 42 },
    km: 3.2,
    c: 'longue',
    attend: [false, false],
    main: [55, 1.6, 0],
    cockpit: { m: 98, t: 61 },
  });
});
test('relire la montre n’ajoute rien, et remplace un fichier importé', () => {
  const js = charger();
  const r = js(`(() => {
    const z = Date.parse('2027-01-05T18:00:00'), g = { id: 'g1', z, d: '2027-01-05', s: 'run', t: 'Course', m: 30, km: 5, hr: 140, mx: 150, np: 0 };
    const un = fusionnerMontre([g], { '2027-01': [{ id: 'f' + (z + 2000), d: '2027-01-05', s: 'run', t: 'fichier', m: 30, km: 5 }] });
    const melange = { '2027-01': un.M['2027-01'].map((a) => Object.fromEntries(Object.entries(a).reverse())) };
    const deux = fusionnerMontre([g], melange);
    return { ids: un.M['2027-01'].map((a) => a.id), al: un.M['2027-01'][0].al, n: un.neuves.length, encore: deux.neuves.length, stable: JSON.stringify(deux.M) === JSON.stringify(melange) };
  })()`);
  assert.deepEqual(r, { ids: ['g1'], al: '6:00 /km', n: 1, encore: 0, stable: true });
});
