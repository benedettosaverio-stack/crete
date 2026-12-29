// Lit les activités de la montre avec la clé personnelle Garmin de la personne connectée.
// La clé n'est jamais enregistrée en clair : on la rend chiffrée, liée à son compte, et seul ce serveur sait l'ouvrir.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const SB = process.env.SUPABASE_URL || 'https://eytozctcmvkrdiybruae.supabase.co';
const PUB = process.env.SUPABASE_KEY || 'sb_publishable_906ZiBXB2PlR2yBEGmxYlw_Z1hT2ehe';
const GARMIN = 'https://personal.connectapi.garmin.com';
const PAR_PAGE = 100,
  PAGES_MAX = 5;

const secret = () => createHash('sha256').update(process.env.COFFRE_SECRET).digest();
export function chiffrer(cle, qui) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', secret(), iv).setAAD(Buffer.from(qui)),
    corps = Buffer.concat([c.update(cle, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corps]).toString('base64url');
}
export function dechiffrer(coffre, qui) {
  const b = Buffer.from(coffre, 'base64url'),
    d = createDecipheriv('aes-256-gcm', secret(), b.subarray(0, 12), { authTagLength: 16 })
      .setAAD(Buffer.from(qui))
      .setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}

const sportGarmin = (t) =>
  /motor/.test(t)
    ? 'autre'
    : /run/.test(t)
      ? 'run'
      : /cycl|bik|ride/.test(t)
        ? 'bike'
        : /swim/.test(t)
          ? 'swim'
          : /strength/.test(t)
            ? 'force'
            : 'autre';
const nb = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
// Garde l'utile d'une activité Garmin ; null si elle est illisible ou trop courte
export function reduire(a) {
  const z = Date.parse(String(a?.startTimeGMT || '').replace(' ', 'T') + 'Z'),
    d = String(a?.startTimeLocal || '').slice(0, 10),
    s = nb(a?.duration);
  if (!a?.activityId || !z || !/^\d{4}-\d\d-\d\d$/.test(d) || s < 60) return null;
  return {
    id: 'g' + a.activityId,
    z,
    d,
    s: sportGarmin(String(a.activityType?.typeKey || '')),
    t: String(a.activityName || '').slice(0, 80),
    m: Math.round(s / 6) / 10,
    km: Math.round(nb(a.distance) / 10) / 100,
    hr: Math.round(nb(a.averageHR)),
    mx: Math.round(nb(a.maxHR)),
    np: Math.round(nb(a.normPower)),
  };
}

const erreur = (code, statut) => Object.assign(Error(code), { code, statut });
const lancerSi = async (r) => {
  if (r.ok) return r;
  console.error('Garmin', r.status, (await r.text()).slice(0, 200));
  throw r.status === 401 || r.status === 403
    ? erreur('cle', 422)
    : r.status === 429
      ? erreur('charge', 429)
      : erreur('garmin', 502);
};
const jetons = new Map(); // un jeton dure 24 h : on évite d'en redemander à chaque ouverture
async function jeton(cle) {
  const k = createHash('sha256').update(cle).digest('hex'),
    j = jetons.get(k);
  if (j?.fin > Date.now()) return j.t;
  const r = await lancerSi(
      await fetch(GARMIN + '/personalapitoken-service/personal-api/personal-api-key/token', {
        method: 'POST',
        headers: { Accept: '*/*', Authorization: 'ApiKey ' + cle },
        signal: AbortSignal.timeout(12000),
      }),
    ),
    t = (await r.text()).trim();
  jetons.set(k, { t, fin: Date.now() + 6 * 3600e3 });
  return t;
}
async function activites(cle, depuis, jusqua) {
  const t = await jeton(cle),
    L = [];
  for (let i = 0; i < PAGES_MAX; i++) {
    const r = await fetch(
      `${GARMIN}/activitylist-service/activities/search/activities?${new URLSearchParams({ start: i * PAR_PAGE, limit: PAR_PAGE, startDate: depuis, endDate: jusqua })}`,
      {
        headers: { Accept: 'application/json', Authorization: 'Bearer ' + t },
        signal: AbortSignal.timeout(15000),
      },
    );
    if (r.status === 401) jetons.clear();
    await lancerSi(r);
    const x = await r.text(),
      page = x ? JSON.parse(x) : [];
    if (!Array.isArray(page)) throw erreur('garmin', 502);
    L.push(...page);
    if (page.length < PAR_PAGE) break;
  }
  return L.map(reduire).filter(Boolean);
}

const non = (res, status, code) => res.status(status).json({ code });
const estJour = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '');
export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return non(res, 405, 'methode');
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return non(res, 401, 'connexion');
  if (!process.env.COFFRE_SECRET) return non(res, 503, 'indisponible');
  const { cle, coffre, depuis, jusqua } = req.body || {};
  if (cle ? !/^[\x21-\x7e]{12,4000}$/.test(cle) : typeof coffre !== 'string' || coffre.length > 8000)
    return non(res, 400, cle ? 'cle' : 'demande');
  if (!cle && !(estJour(depuis) && estJour(jusqua))) return non(res, 400, 'demande');
  const u = await fetch(SB + '/auth/v1/user', { headers: { apikey: PUB, Authorization: auth } }).catch(
    () => null,
  );
  if (!u) return non(res, 503, 'indisponible');
  if (!u.ok) return non(res, 401, 'connexion');
  const qui = (await u.json()).id;
  try {
    if (cle) {
      await jeton(cle);
      return res.status(200).json({ coffre: chiffrer(cle, qui) });
    }
    let c;
    try {
      c = dechiffrer(coffre, qui);
    } catch {
      return non(res, 422, 'cle');
    }
    return res.status(200).json({ l: await activites(c, depuis, jusqua) });
  } catch (e) {
    if (!e.statut) console.error('Garmin', e?.name, e?.message);
    return non(res, e.statut || 502, e.statut ? e.code : 'garmin');
  }
}
