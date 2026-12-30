// Rappels : le message arrive déchiffrable, signé, au bon service, et la météo n'alerte qu'à raison.
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { test } from 'node:test';

process.env.COFFRE_SECRET = 'secret-de-test';
const { default: handler, avisMeteo } = await import('../../api/rappels.js');
const { adresseOk, clePublique } = await import('../../api/_pousser.js');

test('sonner : chiffre pour l’appareil, signe, oublie un appareil perdu', async () => {
  const tel = createECDH('prime256v1'),
    pub = tel.generateKeys(),
    secret = randomBytes(16),
    vrai = globalThis.fetch,
    vus = [],
    A = (a) => ({ a, p: pub.toString('base64url'), s: secret.toString('base64url') });
  globalThis.fetch = async (u, o) => {
    u = String(u);
    vus.push([u, o]);
    if (u.includes('rappels_dus'))
      return JSON.parse(o.body).p_cle === 'la-cle'
        ? Response.json([
            {
              x: {
                t: 'Footing à 18 h',
                c: '52 min.',
                id: 'r1',
                lieu: { la: 50.3, lo: 3.5, z: '2027-01-08T17:00:00Z' },
              },
              ...A('https://web.push.apple.com/un'),
            },
            { x: { t: 'x', c: 'y', id: '' }, ...A('https://web.push.apple.com/perdu') },
          ])
        : new Response('{}', { status: 403 });
    if (u.includes('open-meteo')) {
      const h = (v) => Array(24).fill(v);
      return Response.json({
        hourly: {
          weather_code: h(95),
          precipitation: h(3),
          wind_speed_10m: h(10),
          temperature_2m: h(5),
          apparent_temperature: h(4),
        },
      });
    }
    return new Response('', { status: u.endsWith('perdu') ? 410 : 201 });
  };
  const vraieErreur = console.error;
  console.error = () => {};
  const appeler = async (cle) => {
    const r = { setHeader() {}, status: (s) => ((r.s = s), r), json: (j) => ((r.j = j), r) };
    await handler({ method: 'POST', headers: { authorization: 'Bearer ' + cle }, body: { sonner: true } }, r);
    return [r.s, r.j];
  };
  try {
    assert.equal((await appeler('fausse'))[0], 401);
    assert.deepEqual(await appeler('la-cle'), [200, { n: 1 }]);
    assert.ok(vus.some(([u, o]) => u.includes('abonnement_perdu') && o.body.includes('/perdu')));
    const [, o] = vus.find(([u]) => u.endsWith('/un')),
      b = o.body,
      eux = b.subarray(21, 86),
      hk = (sel, k, info, n) => Buffer.from(hkdfSync('sha256', k, sel, info, n)),
      ikm = hk(secret, tel.computeSecret(eux), Buffer.concat([Buffer.from('WebPush: info\0'), pub, eux]), 32),
      sel = b.subarray(0, 16),
      d = createDecipheriv(
        'aes-128-gcm',
        hk(sel, ikm, 'Content-Encoding: aes128gcm\0', 16),
        hk(sel, ikm, 'Content-Encoding: nonce\0', 12),
      );
    d.setAuthTag(b.subarray(-16));
    const clair = Buffer.concat([d.update(b.subarray(86, -16)), d.final()]);
    assert.equal(clair.at(-1), 2);
    assert.deepEqual(JSON.parse(clair.subarray(0, -1)), {
      t: 'Footing à 18 h',
      c: '52 min.\nOrage prévu : tapis, ou décale.',
      id: 'r1',
    });
    const [, t, k] = /^vapid t=([^,]+), k=(.+)$/.exec(o.headers.Authorization),
      [h, c, s] = t.split('.'),
      q = Buffer.from(k, 'base64url');
    assert.equal(k, clePublique());
    assert.equal(JSON.parse(Buffer.from(c, 'base64url')).aud, 'https://web.push.apple.com');
    const cle = createPublicKey({
      format: 'jwk',
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: q.subarray(1, 33).toString('base64url'),
        y: q.subarray(33).toString('base64url'),
      },
    });
    assert.ok(
      verify(
        'sha256',
        Buffer.from(h + '.' + c),
        { key: cle, dsaEncoding: 'ieee-p1363' },
        Buffer.from(s, 'base64url'),
      ),
    );
  } finally {
    globalThis.fetch = vrai;
    console.error = vraieErreur;
  }
});
test('une adresse étrangère ne reçoit rien, et le beau temps ne dit rien', () => {
  for (const a of [
    'http://web.push.apple.com/x',
    'https://push.apple.com.pirate.fr/x',
    'https://169.254.169.254/',
    'x',
  ])
    assert.ok(!adresseOk(a), a);
  assert.ok(adresseOk('https://fcm.googleapis.com/fcm/send/x'));
  const un = (o) =>
    avisMeteo(
      Object.fromEntries(
        Object.entries({
          weather_code: 3,
          precipitation: 0,
          wind_speed_10m: 12,
          temperature_2m: 8,
          apparent_temperature: 6,
          ...o,
        }).map(([k, v]) => [k, [v]]),
      ),
      0,
    );
  assert.equal(un({}), '');
  assert.match(un({ precipitation: 1.4, weather_code: 61 }), /Pluie/);
  assert.match(un({ temperature_2m: 0, precipitation: 0.2, weather_code: 61 }), /verglas/);
  assert.match(un({ wind_speed_10m: 45 }), /45 km/);
});
