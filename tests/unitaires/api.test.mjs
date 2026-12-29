// Les fonctions du serveur, avec Supabase et l'IA simulés.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import coach from '../../api/coach.js';
import repas from '../../api/repas.js';

const vraiFetch = globalThis.fetch,
  vraieErreur = console.error;
afterEach(() => {
  globalThis.fetch = vraiFetch;
  console.error = vraieErreur;
});
async function appeler(f, { methode = 'POST', auth = 'Bearer x', body = {}, compte = 5, ia } = {}) {
  const vus = [],
    r = { statut: 200, corps: null, ecrit: '' };
  console.error = () => {};
  globalThis.fetch = async (url, o) => {
    vus.push([String(url), o]);
    if (!String(url).includes('ia_consommer')) return ia();
    return compte === null ? new Response('{}', { status: 401 }) : Response.json(compte);
  };
  const res = {
    setHeader() {},
    on() {},
    writeHead: (s) => (r.statut = s),
    write: (c) => (r.ecrit += Buffer.from(c)),
    end() {},
    status: (s) => ((r.statut = s), res),
    json: (c) => ((r.corps = c), res),
  };
  await f({ method: methode, headers: { authorization: auth, 'x-vercel-oidc-token': 'jeton' }, body }, res);
  return { ...r, vus };
}
const question = { messages: [{ role: 'user', content: 'Salut' }] };

test('serveur : méthode, connexion, demande et limite contrôlées avant tout appel à l’IA', async () => {
  const cas = [
    [{ methode: 'GET' }, 405, 'methode'],
    [{ auth: '' }, 401, 'connexion'],
    [{ body: {} }, 400, 'demande'],
    [{ compte: null }, 401, 'connexion'],
    [{ compte: -1 }, 429, 'quota'],
  ];
  for (const [o, statut, code] of cas) {
    const r = await appeler(coach, { body: question, ...o });
    assert.deepEqual([r.statut, r.corps.code], [statut, code]);
    assert.ok(!r.vus.some(([u]) => u.includes('ai-gateway')));
  }
});
test('coach : la réponse est relayée telle quelle, avec le cadre et le jeton de Vercel', async () => {
  const r = await appeler(coach, { body: question, ia: () => new Response('data: bonjour\n\n') });
  assert.deepEqual([r.statut, r.ecrit], [200, 'data: bonjour\n\n']);
  const [, o] = r.vus.at(-1),
    corps = JSON.parse(o.body);
  assert.equal(o.headers.Authorization, 'Bearer jeton');
  assert.equal(corps.stream, true);
  assert.deepEqual([corps.messages[0].role, corps.messages[1].content], ['system', 'Salut']);
});
test('IA en panne, saturée ou sans crédit : un code clair', async () => {
  for (const [s, statut, code] of [
    [402, 402, 'credit'],
    [429, 429, 'charge'],
    [500, 502, 'ia'],
  ])
    for (const [f, body] of [
      [coach, question],
      [repas, { texte: 'du riz' }],
    ]) {
      const r = await appeler(f, { body, ia: () => new Response('non', { status: s }) });
      assert.deepEqual([r.statut, r.corps.code], [statut, code]);
    }
});
test('repas : le JSON de l’IA est extrait et limité', async () => {
  const content = 'Voici : ' + JSON.stringify({ aliments: Array(20).fill({ n: 'Riz' }), note: 'ok' });
  const r = await appeler(repas, {
    body: { texte: 'du riz' },
    ia: () => Response.json({ choices: [{ message: { content } }] }),
  });
  assert.deepEqual([r.statut, r.corps.aliments.length, r.corps.note], [200, 15, 'ok']);
});
