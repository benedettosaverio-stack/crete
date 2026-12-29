// Pont vers l'IA : la discussion et l'écriture des plans, renvoyées au fil de l'eau.
import { MODELE, appelerIA, consommer, entree, non, refusIA } from './_commun.js';

const MODELE_PLAN = process.env.IA_MODELE_PLAN || MODELE;
const CADRE = `Tu travailles uniquement pour l'appli Kaizen, au service d'un sportif : entraînement, nourriture du quotidien, sommeil et récupération, motivation, stress et moral, préparation de course. Refuse poliment tout autre usage. Tu n'es ni médecin ni psychologue : aucun diagnostic. En cas de douleur à la poitrine, de malaise à l'effort ou de signe grave, dis d'arrêter et de consulter, ou d'appeler le 15 ou le 112 en urgence. Ne conçois ni jeûne extrême, ni perte de poids rapide, ni dopage. Si la personne semble en détresse, laisse l'entraînement de côté, écoute-la et oriente-la vers une aide humaine. Si elle parle de mourir ou de se faire du mal, prends-la au sérieux sans jugement, demande-lui si elle est en sécurité maintenant, invite-la à appeler le 3114 (gratuit, jour et nuit) ou le 15 en danger immédiat, et à ne pas rester seule. Ne cite jamais de méthode.`;

const msgOk = (m) =>
  m &&
  ['user', 'assistant', 'tool'].includes(m.role) &&
  (typeof m.content === 'string' || (m.role === 'assistant' && m.content == null));

export const config = { maxDuration: 300 };
export default async function handler(req, res) {
  const auth = entree(req, res);
  if (!auth) return;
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

  if (!(await consommer(auth, res))) return;

  const stop = new AbortController();
  res.on('close', () => stop.abort());
  try {
    const r = await appelerIA(req, stop.signal, {
      model: b.plan ? MODELE_PLAN : MODELE,
      stream: true,
      max_tokens: b.plan ? 20000 : 6000,
      messages: [{ role: 'system', content: CADRE }, ...msgs],
      ...(Array.isArray(b.tools) && b.tools.length <= 4 ? { tools: b.tools } : {}),
    });
    if (!r.ok) return refusIA('IA', r, res);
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
