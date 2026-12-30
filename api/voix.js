// La voix de Kaï : une phrase courte devient un son.
import { consommer, entree, jeton, non, refusIA } from './_commun.js';

const MISTRAL = 'mistral/voxtral-mini-tts-3.1',
  ELEVEN = 'elevenlabs/eleven-flash-v2.5';
export const VOIX = {
  marie: [MISTRAL, 'fr_marie_neutral'],
  joyeuse: [MISTRAL, 'fr_marie_happy'],
  curieuse: [MISTRAL, 'fr_marie_curious'],
  laura: [ELEVEN, 'FGY2WhTYpPnrIDTdsKH5'],
  jessica: [ELEVEN, 'cgSgspJ2msm6clMCkdW9'],
  will: [ELEVEN, 'bIHbv24MWmeRgasZH58o'],
  liam: [ELEVEN, 'TX3LPaxmHKxFdv7VOQHJ'],
};
export const config = { maxDuration: 30 };
export default async function handler(req, res) {
  const auth = entree(req, res);
  if (!auth) return;
  const { t, v } = req.body || {};
  if (typeof t !== 'string' || !t.trim() || t.length > 700 || !Object.hasOwn(VOIX, v))
    return non(res, 400, 'demande');
  // Un compteur à part : l'écouter ne prend rien aux demandes faites au coach
  if (!(await consommer(auth, res, 'voix_consommer'))) return;
  const [modele, voice] = VOIX[v];
  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v4/ai/speech-model', {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: {
        Authorization: 'Bearer ' + jeton(req),
        'ai-gateway-protocol-version': '0.0.1',
        'ai-speech-model-specification-version': '4',
        'ai-model-id': modele,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: t,
        voice,
        outputFormat: 'mp3',
        ...(modele === ELEVEN ? { language: 'fr' } : {}),
      }),
    });
    if (!r.ok) return refusIA('voix', r, res);
    const { audio } = await r.json();
    if (typeof audio !== 'string' || !audio) return non(res, 502, 'ia');
    return res.status(200).json({ audio });
  } catch (e) {
    console.error('voix', e?.message);
    return non(res, 502, 'ia');
  }
}
