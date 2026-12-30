// Écriture des séances pour Intervals.icu, et envoi par le serveur.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charger } from './charger.mjs';

process.env.COFFRE_SECRET = 'secret-de-test';
const { default: handler } = await import('../../api/intervals.js');

test('une course devient des étapes lisibles par la montre', () => {
  const js = charger(),
    t = js(`(() => {
      Object.assign(config.p, { pace: 312, zr: [114, 143, 157, 165, 176] });
      return texteIcu({ s: 'run', t: 'VMA', o: '- Reste relâché\\n4x plus tard', e: [
        { n: 'Échauffement 15 min', r: 1, m: 15, p: 70, rm: 0, rp: 0 },
        { n: '400 m', r: 5, m: 1.5, p: 105, rm: 1, rp: 0 },
      ] });
    })()`);
  assert.match(t, /^Reste relâché\n4 × {1,2}plus tard/);
  assert.match(t, /\n- Échauffement min 15m 7:3\d-7:1\d\/km Pace\n/);
  assert.match(
    t,
    /\n\n5x\n- Effort 1m30s 5:01-4:53\/km Pace\n- Récup 1m \d+:\d\d-\d+:\d\d\/km Pace intensity=rest$/,
  );
  assert.equal(js("dureeIcu(0.5) + ' ' + dureeIcu(90)"), '30s 90m');
});
test('serveur : place, met à jour, remplace une séance disparue, et rend ce qui est passé avant une panne', async () => {
  const vrai = globalThis.fetch,
    vraieErreur = console.error;
  console.error = () => {};
  let vus = [],
    panne = false;
  globalThis.fetch = async (u, o) => {
    u = String(u);
    if (u.includes('/auth/v1/user')) return Response.json({ id: 'lea' });
    vus.push([o.method, u.split('/athlete/0')[1], o.body && JSON.parse(o.body), o.headers.Authorization]);
    if (u.endsWith('/events/5')) return new Response('', { status: 404 });
    if (panne && o.method === 'POST' && o.body.includes('kaizen-b')) return new Response('', { status: 500 });
    return Response.json({ id: 40 + vus.length });
  };
  const appeler = async (body) => {
    const r = { setHeader() {}, status: (s) => ((r.s = s), r), json: (j) => ((r.j = j), r) };
    vus = [];
    await handler({ method: 'POST', headers: { authorization: 'Bearer x' }, body }, r);
    return [r.s, r.j];
  };
  try {
    const [, { coffre }] = await appeler({ cle: 'ma-cle-icu' });
    assert.equal(vus[0][3], 'Basic ' + Buffer.from('API_KEY:ma-cle-icu').toString('base64'));
    const x = { d: '2027-01-08', h: '18:00', s: 'run', t: 'Footing', m: 40, txt: '- 40m' };
    let [s, r] = await appeler({ coffre, placer: [{ k: 'a', id: 5, x }], retirer: [9] });
    assert.equal(s, 200);
    assert.deepEqual(
      vus.map((v) => v[0] + ' ' + v[1]),
      ['PUT /events/bulk-delete', 'PUT /events/5', 'POST /events'],
    );
    assert.deepEqual(vus[0][2], [{ id: 9 }]);
    assert.deepEqual(
      [vus[2][2].type, vus[2][2].start_date_local, vus[2][2].moving_time],
      ['Run', '2027-01-08T18:00:00', 2400],
    );
    assert.deepEqual(r.retires, [9]);
    assert.ok(r.ids.a);
    panne = true;
    [s, r] = await appeler({
      coffre,
      placer: [
        { k: 'a', x },
        { k: 'b', x },
      ],
    });
    assert.deepEqual([s, r.code, Object.keys(r.ids)], [200, 'intervals', ['a']]);
    assert.equal((await appeler({ coffre: 'n-importe-quoi', placer: [] }))[0], 422);
    assert.equal((await appeler({ coffre, retirer: ['1 or 1'] }))[0], 400);
  } finally {
    globalThis.fetch = vrai;
    console.error = vraieErreur;
  }
});
