// Partagé par les fonctions du serveur : réponses, contrôle du compte, limite d'appels et accès à l'IA.
// Le tiret bas du nom empêche Vercel d'en faire une adresse publique.
const SB = process.env.SUPABASE_URL || 'https://eytozctcmvkrdiybruae.supabase.co';
const PUB = process.env.SUPABASE_KEY || 'sb_publishable_906ZiBXB2PlR2yBEGmxYlw_Z1hT2ehe';
export const MODELE = process.env.IA_MODELE || 'mistral/mistral-medium-3.5';

export const non = (res, status, code) => res.status(status).json({ code });

/** Vérifie la méthode et la présence d'un jeton. Rend l'en-tête de connexion, ou rien si la réponse est partie. */
export function entree(req, res, methode = 'POST') {
  res.setHeader('Cache-Control', 'no-store');
  const auth = req.headers.authorization || '';
  if (req.method !== methode) non(res, 405, 'methode');
  else if (!auth.startsWith('Bearer ')) non(res, 401, 'connexion');
  else return auth;
}

export const demander = (chemin, auth, plus = {}) =>
  fetch(SB + chemin, {
    ...plus,
    headers: { apikey: PUB, ...(auth && { Authorization: auth }), ...plus.headers },
  }).catch(() => null);

/** Rend l'identifiant du compte connecté, ou rien si la réponse est partie. */
export async function compte(auth, res) {
  const r = await demander('/auth/v1/user', auth);
  if (r?.ok) return (await r.json()).id;
  if (r) non(res, 401, 'connexion');
  else non(res, 503, 'indisponible');
}

/** Vérifie la session et compte l'appel à l'IA, en une seule requête. Rend vrai si l'appel est permis. */
export async function consommer(auth, res, compteur = 'ia_consommer') {
  const r = await demander('/rest/v1/rpc/' + compteur, auth, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!r) non(res, 503, 'indisponible');
  else if (!r.ok) non(res, r.status < 500 ? 401 : 503, r.status < 500 ? 'connexion' : 'indisponible');
  else if ((await r.json()) < 0) non(res, 429, 'quota');
  else return true;
}

export const jeton = (req) =>
  process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
/** Interroge le modèle. Le site n'a aucune clé : Vercel signe chaque appel avec un jeton temporaire (OIDC). */
export const appelerIA = (req, signal, corps) =>
  fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
    method: 'POST',
    signal,
    headers: {
      Authorization: 'Bearer ' + jeton(req),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(corps),
  });

export async function refusIA(nom, r, res) {
  console.error(nom, r.status, (await r.text()).slice(0, 400));
  const code = { 402: 'credit', 429: 'charge' }[r.status];
  return non(res, code ? r.status : 502, code || 'ia');
}
