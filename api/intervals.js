// Envoie les séances prévues dans Intervals.icu, qui les transmet à la montre Garmin.
// La clé Garmin personnelle ne sait que lire : c'est le seul chemin pour écrire.
import { compte, entree, non } from './_commun.js';
import { chiffrer, dechiffrer } from './garmin.js';

const ICU = 'https://intervals.icu/api/v1/athlete/0';
const TYPES = { run: 'Run', bike: 'Ride', swim: 'Swim', force: 'WeightTraining' };
const erreur = (code, statut) => Object.assign(Error(code), { code, statut });

async function icu(cle, chemin, methode = 'GET', corps) {
  const r = await fetch(ICU + chemin, {
    method: methode,
    headers: {
      Authorization: 'Basic ' + Buffer.from('API_KEY:' + cle).toString('base64'),
      Accept: 'application/json',
      ...(corps ? { 'Content-Type': 'application/json' } : {}),
    },
    body: corps && JSON.stringify(corps),
    signal: AbortSignal.timeout(15000),
  });
  if (r.ok) return r;
  if (r.status === 404 && methode === 'PUT') return null; // supprimée là-bas
  console.error('Intervals', methode, r.status, (await r.text()).slice(0, 200));
  throw r.status === 401 || r.status === 403
    ? erreur('cle', 422)
    : r.status === 429
      ? erreur('charge', 429)
      : erreur('intervals', 502);
}

const estJour = (d) => /^\d{4}-\d\d-\d\d$/.test(d || ''),
  numero = (n) => Number.isSafeInteger(n) && n > 0;
// Seuls les champs attendus partent, à la bonne taille
export function evenement(k, x) {
  if (!/^[\w-]{1,40}$/.test(k || '') || !estJour(x?.d)) throw erreur('demande', 400);
  return {
    category: 'WORKOUT',
    type: TYPES[x.s] || 'Workout',
    start_date_local: `${x.d}T${/^\d\d:\d\d$/.test(x.h || '') ? x.h : '00:00'}:00`,
    name: String(x.t || 'Séance').slice(0, 100),
    description: String(x.txt || '').slice(0, 4000),
    moving_time: Math.round(Math.min(1440, Math.max(1, +x.m || 1)) * 60),
    external_id: 'kaizen-' + k,
  };
}
async function placer(cle, { k, id, x }) {
  const ev = evenement(k, x),
    r = numero(id) ? await icu(cle, '/events/' + id, 'PUT', ev) : null,
    fait = await (r || (await icu(cle, '/events', 'POST', ev))).json();
  if (!numero(fait?.id)) throw erreur('intervals', 502);
  return fait.id;
}

export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  const auth = entree(req, res);
  if (!auth) return;
  if (!process.env.COFFRE_SECRET) return non(res, 503, 'indisponible');
  const { cle, coffre, placer: A = [], retirer: R = [], depuis, jusqua } = req.body || {};
  if (cle ? !/^[\x21-\x7e]{8,200}$/.test(cle) : typeof coffre !== 'string' || coffre.length > 2000)
    return non(res, 400, cle ? 'cle' : 'demande');
  if (![A, R].every((l) => Array.isArray(l) && l.length <= 200) || !R.every(numero))
    return non(res, 400, 'demande');
  const qui = await compte(auth, res);
  if (!qui) return;
  // Ce qui est déjà passé est toujours rendu, même si la suite échoue : rien ne sera envoyé deux fois
  const ids = {},
    retires = [];
  try {
    if (cle) {
      await icu(cle, '');
      return res.status(200).json({ coffre: chiffrer(cle, qui + '|icu') });
    }
    let c;
    try {
      c = dechiffrer(coffre, qui + '|icu');
    } catch {
      return non(res, 422, 'cle');
    }
    if (depuis) {
      if (!estJour(depuis) || !estJour(jusqua)) return non(res, 400, 'demande');
      const q = new URLSearchParams({ oldest: depuis, newest: jusqua, category: 'WORKOUT' }),
        l = await (await icu(c, '/events?' + q)).json();
      return res.status(200).json({
        l: (Array.isArray(l) ? l : [])
          .filter((e) => e.category === 'WORKOUT' && numero(e.id))
          .map((e) => ({
            id: e.id,
            d: String(e.start_date_local).slice(0, 10),
            t: String(e.name || 'Séance').slice(0, 100),
            k: /^kaizen-/.test(e.external_id || '') ? e.external_id.slice(7) : '',
          })),
      });
    }
    if (R.length) {
      await icu(
        c,
        '/events/bulk-delete',
        'PUT',
        R.map((id) => ({ id })),
      );
      retires.push(...R);
    }
    for (let i = 0; i < A.length; i += 4) {
      const l = await Promise.allSettled(A.slice(i, i + 4).map((x) => placer(c, x)));
      l.forEach((r, j) => r.status === 'fulfilled' && (ids[A[i + j].k] = r.value));
      const rate = l.find((r) => r.status === 'rejected');
      if (rate) throw rate.reason;
    }
    return res.status(200).json({ ids, retires });
  } catch (e) {
    if (!e.statut) console.error('Intervals', e?.name, e?.message);
    const code = e.statut ? e.code : 'intervals';
    if (retires.length || Object.keys(ids).length) return res.status(200).json({ ids, retires, code });
    return non(res, e.statut || 502, code);
  }
}
