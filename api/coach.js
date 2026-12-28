// Pont vers l'IA. Le site n'a aucune clé : Vercel signe chaque appel avec un jeton temporaire (OIDC).
const SB = process.env.SUPABASE_URL || 'https://eytozctcmvkrdiybruae.supabase.co';
const PUB = process.env.SUPABASE_KEY || 'sb_publishable_906ZiBXB2PlR2yBEGmxYlw_Z1hT2ehe';
const MODELE = process.env.IA_MODELE || 'mistral/mistral-medium-3.5';
const MODELE_PLAN = process.env.IA_MODELE_PLAN || MODELE;
const CADRE = `Tu travailles uniquement pour l'appli Kaizen, au service d'un sportif : entraînement, nourriture du quotidien, sommeil et récupération, motivation, stress et moral, préparation de course. Refuse poliment tout autre usage. Tu n'es ni médecin ni psychologue : aucun diagnostic. En cas de douleur à la poitrine, de malaise à l'effort ou de signe grave, dis d'arrêter et de consulter, ou d'appeler le 15 ou le 112 en urgence. Ne conçois ni jeûne extrême, ni perte de poids rapide, ni dopage. Si la personne semble en détresse, laisse l'entraînement de côté, écoute-la et oriente-la vers une aide humaine. Si elle parle de mourir ou de se faire du mal, prends-la au sérieux sans jugement, demande-lui si elle est en sécurité maintenant, invite-la à appeler le 3114 (gratuit, jour et nuit) ou le 15 en danger immédiat, et à ne pas rester seule. Ne cite jamais de méthode.`;

const non = (res, status, code) => res.status(status).json({ code });
const msgOk = (m) =>
  m &&
  ['user', 'assistant', 'tool'].includes(m.role) &&
  (typeof m.content === 'string' || (m.role === 'assistant' && m.content == null));

export const config = { maxDuration: 300 };
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return non(res, 405, 'methode');
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return non(res, 401, 'connexion');
  const b = req.body || {},
    msgs = b.messages;
  if (
    !Array.isArray(msgs) ||
    !msgs.length ||
    msgs.length > 40 ||
    !msgs.every(msgOk) ||
    JSON.stringify(b).length > 120000
  )
    return non(res, 400, 'demande');

  // Vérifie la session et compte l'appel, en une seule requête
  const q = await fetch(SB + '/rest/v1/rpc/ia_consommer', {
    method: 'POST',
    headers: { apikey: PUB, Authorization: auth, 'Content-Type': 'application/json' },
    body: '{}',
  }).catch(() => null);
  if (!q) return non(res, 503, 'indisponible');
  if (!q.ok) return non(res, q.status < 500 ? 401 : 503, q.status < 500 ? 'connexion' : 'indisponible');
  if ((await q.json()) < 0) return non(res, 429, 'quota');

  const cle =
    process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  const stop = new AbortController();
  res.on('close', () => stop.abort());
  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      signal: stop.signal,
      headers: { Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: b.plan ? MODELE_PLAN : MODELE,
        stream: true,
        max_tokens: b.plan ? 20000 : 6000,
        messages: [{ role: 'system', content: CADRE }, ...msgs],
        ...(Array.isArray(b.tools) && b.tools.length <= 4 ? { tools: b.tools } : {}),
      }),
    });
    if (!r.ok) {
      console.error('IA', r.status, (await r.text()).slice(0, 400));
      return non(
        res,
        r.status === 402 ? 402 : r.status === 429 ? 429 : 502,
        r.status === 402 ? 'credit' : r.status === 429 ? 'charge' : 'ia',
      );
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
    for await (const c of r.body) res.write(c);
    res.end();
  } catch (e) {
    if (stop.signal.aborted) return;
    console.error('IA', e?.message);
    if (res.headersSent) res.end();
    else non(res, 502, 'ia');
  }
}
