// Sert `dist` avec les en-têtes de production, et remplace Supabase et l'IA par des doublures.
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { extname, join, normalize } from 'node:path';
import * as moteurs from 'playwright';

// MOTEUR=webkit rejoue les tests dans le moteur de Safari, celui de l'iPhone
export const MOTEUR = process.env.MOTEUR || 'chromium';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
};
const entetes = JSON.parse(readFileSync('vercel.json')).headers.find((h) => h.source === '/(.*)').headers;

export async function ouvrirAppli(plus = {}) {
  const serveur = http.createServer((q, r) => {
    const chemin = normalize(new URL(q.url, 'http://x').pathname);
    try {
      const f = readFileSync(join('dist', chemin === '/' ? 'index.html' : chemin));
      for (const { key, value } of entetes) r.setHeader(key, value);
      r.setHeader('Content-Type', TYPES[extname(chemin)] || 'text/html');
      r.end(f);
    } catch {
      r.writeHead(404).end();
    }
  });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));

  const base = new Map(),
    demandesIA = [],
    bugs = [],
    erreurs = [];
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const fin = Math.floor(Date.now() / 1000) + 3600,
    id = '11111111-1111-1111-1111-111111111111';
  const user = {
    id,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'lea@example.com',
    app_metadata: {},
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  const session = {
    access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp: fin, role: 'authenticated' })}.x`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: fin,
    refresh_token: 'r',
    user,
  };

  const rappels = [];
  const nav = await moteurs[MOTEUR].launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await nav.newContext({
    viewport: { width: 390, height: 844 },
    ...plus,
    hasTouch: true,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
  });
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': '*',
    'content-type': 'application/json',
  };
  await ctx.route('**/*.supabase.co/**', (r) => {
    const q = r.request(),
      u = decodeURIComponent(q.url()),
      rep = (status, body) =>
        r.fulfill({ status, headers: cors, body: body === undefined ? '' : JSON.stringify(body) });
    if (q.method() === 'OPTIONS') return rep(200);
    if (u.includes('/signup')) return rep(200, session);
    if (u.includes('/auth/v1/')) return rep(200, {});
    if (u.includes('/rpc/signaler_bug')) return (bugs.push(q.postDataJSON()), rep(200, null));
    const rpc = /\/rpc\/(poser_rappels|abonner|desabonner)$/.exec(u)?.[1];
    if (rpc) return (rappels.push([rpc, q.postDataJSON()]), rep(204));
    if (u.includes('/rpc/lire_bugs')) return rep(200, null);
    if (u.includes('/rpc/supprimer_mon_compte')) return (base.clear(), rep(200, null));
    if (q.method() === 'GET')
      return rep(
        200,
        [...base].map(([chemin, data]) => ({ chemin, data })),
      );
    if (q.method() === 'POST') {
      for (const x of [q.postDataJSON()].flat()) base.set(x.chemin, x.data);
      return rep(201);
    }
    if (q.method() === 'DELETE') {
      for (const k of /chemin=in\.\(([^)]+)\)/.exec(u)[1].split(',')) base.delete(k.replaceAll('"', ''));
      return rep(200);
    }
    return rep(404);
  });

  // Open Food Facts et l'estimation d'un repas, simulés
  await ctx.route('**/api/aliments?**', (r) => {
    const u = new URL(r.request().url()).searchParams,
      biscuit = {
        c: '3017620422003',
        n: 'Biscuits fourrés',
        br: 'Marque',
        k: 480,
        p: 6,
        g: 65,
        l: 21,
        f: 3,
        po: 25,
        u: 'g',
        al: ['en:nuts', 'en:gluten'],
        tr: [],
        ing: 'farine, sucre, noisettes',
      },
      ok = u.get('code') ? u.get('code') === biscuit.c : true;
    return r.fulfill({
      status: ok ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(ok ? { l: [biscuit] } : { code: 'inconnu' }),
    });
  });
  // La montre : une clé acceptée, puis les activités posées dans `montre.l`
  const montre = { l: [], demandes: [] };
  await ctx.route('**/api/garmin', (r) => {
    const d = r.request().postDataJSON();
    montre.demandes.push(d);
    const ok = d.cle ? d.cle === 'cle-de-test-valable' : !montre.refus;
    return r.fulfill({
      status: ok ? 200 : 422,
      contentType: 'application/json',
      body: JSON.stringify(!ok ? { code: 'cle' } : d.cle ? { coffre: 'COFFRE' } : { l: montre.l }),
    });
  });
  // Intervals.icu : garde les séances reçues, comme le vrai calendrier
  const icu = {
    E: new Map([
      [7, { d: new Date(Date.now() + 864e5).toISOString().slice(0, 10), t: 'Vieux plan' }],
      [8, { d: '2099-01-01', t: 'Prépa suivante' }],
    ]),
    n: 100,
    demandes: [],
  };
  await ctx.route('**/api/intervals', (r) => {
    const d = r.request().postDataJSON(),
      rendre = (o, status = 200) =>
        r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    icu.demandes.push(d);
    if (d.cle)
      return d.cle === 'cle-icu-valable' ? rendre({ coffre: 'COFFRE2' }) : rendre({ code: 'cle' }, 422);
    if (d.depuis)
      return rendre({
        l: [...icu.E]
          .filter(([, e]) => e.d >= d.depuis && e.d <= d.jusqua)
          .map(([id, e]) => ({ id, k: '', ...e })),
      });
    const ids = {};
    for (const { k, id, x } of d.placer || []) icu.E.set((ids[k] = id || ++icu.n), { ...x, k });
    for (const id of d.retirer || []) icu.E.delete(id);
    return rendre({ ids, retires: d.retirer || [] });
  });
  await ctx.route('**/api/rappels', (r) => {
    const d = r.request().postDataJSON();
    rappels.push(['api', d]);
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        d.cle
          ? { cle: 'BAAA' }
          : d.lieu
            ? {
                l: [
                  { n: 'Marly', d: 'Moselle', la: 49.06, lo: 6.15 },
                  { n: 'Marly', d: 'Nord', la: 50.35, lo: 3.54 },
                ],
              }
            : { ok: 1 },
      ),
    });
  });
  const demandesVoix = [];
  await ctx.route('**/api/voix', (r) => {
    demandesVoix.push(r.request().postDataJSON());
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"audio":"SUQz"}' });
  });
  const demandesRepas = [];
  await ctx.route('**/api/repas', (r) => {
    demandesRepas.push(r.request().postDataJSON());
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        aliments: [
          { n: 'Riz blanc cuit', q: 150, k: 150, p: 3, g: 32, l: 0.6, f: 1 },
          { n: 'Oeuf dur', q: 110, k: 134, p: 13, g: 1, l: 9, f: 0 },
        ],
        note: '',
      }),
    });
  });

  // L'IA répond un footing sur chaque date autorisée, ou propose une routine dans la discussion
  await ctx.route('**/api/coach', (r) => {
    const d = r.request().postDataJSON(),
      der = d.messages.at(-1);
    demandesIA.push(d);
    const flux = (...l) =>
      l
        .map((delta) => 'data: ' + JSON.stringify({ choices: [{ delta, finish_reason: null }] }) + '\n\n')
        .join('') + 'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n';
    let body;
    if (d.tools && der.role === 'user' && /J'ai couru/.test(der.content))
      body = flux({
        tool_calls: [
          {
            index: 0,
            id: 'n',
            function: {
              name: 'noter_seance_faite',
              arguments: JSON.stringify({
                sport: 'run',
                titre: 'Footing',
                minutes: 45,
                km: 8.2,
                fc_moyenne: 148,
                effort: 4,
                ressenti: 'Bonnes jambes',
              }),
            },
          },
        ],
      });
    else if (d.tools && der.role === 'user')
      body = flux({
        tool_calls: [
          {
            index: 0,
            id: 'c',
            function: {
              name: 'proposer_changements',
              arguments: JSON.stringify({
                changements: [
                  {
                    action: 'routine',
                    jours: ['mardi'],
                    heure: '19:30',
                    seance: { s: 'autre', sn: 'Boxe', t: 'Boxe club', m: 90 },
                  },
                ],
              }),
            },
          },
        ],
      });
    else if (/Donne le mot du coach/.test(der.content))
      // D'abord une séance inventée, puis la bonne quand l'appli le reprend
      body = flux({
        content: /Ta réponse précédente/.test(der.content)
          ? 'Ce soir, ton footing facile. Écoute ton dos.'
          : "Aujourd'hui, muscu jambes comme prévu.",
      });
    else if (der.role === 'tool') body = flux({ content: 'Voilà.' });
    else {
      // Course et muscu : l'IA reçoit l'ossature et rend des consignes personnalisées
      const oss = /COURSES À PERSONNALISER :\n(\[.*\])/.exec(der.content);
      const l = oss
        ? JSON.parse(oss[1]).map((x) => ({
            ...x,
            s: 'run',
            t: x.t + ' (perso)',
            o: 'Consignes propres à cet athlète, courtes.',
          }))
        : [...der.content.matchAll(/^(\d{4}-\d\d-\d\d) \S+ : \d+ min max/gm)].map((m) => ({
            d: m[1],
            s: 'run',
            t: 'Footing',
            m: 40,
            o: '',
            e: [{ n: 'Facile', r: 1, m: 40, p: 74 }],
          }));
      body = flux({ content: JSON.stringify({ mot: 'Progressif.', seances: l }) });
    }
    return r.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body });
  });

  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => /Content Security Policy/.test(m.text()) && erreurs.push(m.text()));
  await page.goto(`http://127.0.0.1:${serveur.address().port}/?invitation=1`);
  return {
    page,
    base,
    demandesIA,
    demandesRepas,
    montre,
    icu,
    demandesVoix,
    rappels,
    bugs,
    erreurs,
    fermer: async () => (await nav.close(), serveur.close()),
  };
}

/** Crée un compte puis répond au questionnaire. `reponses` associe un nom de question à une action. */
export async function creerCompte(page, reponses) {
  await page.click('[data-x=creer]');
  await page.fill('#a-mail', 'lea@example.com');
  await page.fill('#a-mdp', 'motdepasse9');
  await page.check('#a-ok');
  await page.click('.obf button');
  await page.waitForSelector('#o-nom');
  for (let i = 0; i < 25 && (await page.locator('#fob').count()); i++) {
    const q = await page.evaluate('questionsVisibles()[reponses.i - 1].id');
    await reponses[q]?.();
    await page.click('#fob .go.gros');
    if (await page.locator('#oberr').count()) {
      const e = await page.locator('#oberr').innerText();
      if (e) throw Error(`question ${q} : ${e}`);
    }
  }
  await page.click('[data-a=obfin]');
  await page.waitForSelector('nav button');
}

export const choisir = (p, x) => () => p.click(`[data-x^="${x}|"]`);
export const dansUnAn = () => new Date(Date.now() + 100 * 864e5).toISOString().slice(0, 10);
export async function attendre(f, quoi) {
  for (let i = 0; i < 60; i++) {
    if (await f()) return;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw Error('attendu : ' + quoi);
}

/** Le compte de Léa, footballeuse qui court trois fois par semaine : le point de départ des parcours. */
export async function compteDeLea({ page: p, base }) {
  await creerCompte(p, {
    nom: async () => (await p.fill('#o-nom', 'Léa'), p.fill('#o-an', '1995')),
    k: async () => (await p.click('[data-x^="k|autre|"]'), p.fill('#o-sn', 'Football')),
    date: async () => (await p.fill('#o-d', dansUnAn()), p.press('#o-d', 'Tab')),
    sp: choisir(p, 'sp|run'),
    niv: choisir(p, 'niv|intermédiaire'),
    now: () => p.fill('#o-now', '3'),
    cour: choisir(p, 'cour|3'),
    chr: choisir(p, 'src|non'),
    jr: async () => {
      for (const j of [1, 3, 6]) await p.selectOption('#o-j' + j, '90');
    },
  });
  await attendre(
    () => base.has('cfg') && [...base.keys()].some((k) => k.startsWith('w/')),
    'profil et séances enregistrés',
  );
}
