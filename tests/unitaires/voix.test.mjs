// La voix de Kaï : seules les voix prévues, et un compteur à part.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { default: handler, VOIX } = await import('../../api/voix.js');
test('serveur : une phrase courte, une voix connue, sinon rien ne part', async () => {
  const vrai = globalThis.fetch,
    vus = [];
  globalThis.fetch = async (u, o) => {
    vus.push([String(u), o]);
    return Response.json(String(u).includes('/rpc/') ? 3 : { audio: 'SUQz' });
  };
  const appeler = async (body) => {
    const r = { setHeader() {}, status: (s) => ((r.s = s), r), json: (j) => ((r.j = j), r) };
    await handler({ method: 'POST', headers: { authorization: 'Bearer x' }, body }, r);
    return [r.s, r.j];
  };
  try {
    for (const b of [
      { t: 'Salut', v: 'toString' },
      { t: '', v: 'marie' },
      { t: 'a'.repeat(701), v: 'marie' },
    ])
      assert.equal((await appeler(b))[0], 400);
    assert.equal(vus.length, 0);
    assert.deepEqual(await appeler({ t: 'Salut', v: 'marie' }), [200, { audio: 'SUQz' }]);
    assert.match(vus[0][0], /voix_consommer$/);
    assert.equal(vus[1][1].headers['ai-model-id'], VOIX.marie[0]);
  } finally {
    globalThis.fetch = vrai;
  }
});
