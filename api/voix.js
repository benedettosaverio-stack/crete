// La voix de Kaï : une phrase courte devient un son.
import { consommer, entree, jeton, non, refusIA } from './_commun.js';

const MODELES = [
  'google/gemini-3.8-flash-tts',
  'google/gemini-3.8-flash-lite-tts',
  'mistral/voxtral-mini-tts-3.1',
  'openai/tts-1',
  'elevenlabs/eleven-flash-v2.5',
  'elevenlabs/eleven-v4-turbo',
  'inworld/inworld-tts-2-flash',
  'microsoft/mai-voice-2.1-flash',
];
export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  const auth = entree(req, res);
  if (!auth) return;
  const { t, m, v, i, f } = req.body || {};
  if (typeof t !== 'string' || !t.trim() || t.length > 700 || !MODELES.includes(m))
    return non(res, 400, 'demande');
  if (!(await consommer(auth, res))) return;
  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v4/ai/speech-model', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + jeton(req),
        'ai-gateway-protocol-version': '0.0.1',
        'ai-speech-model-specification-version': '4',
        'ai-model-id': m,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: t, voice: v, instructions: i, language: 'fr', outputFormat: f }),
    });
    const x = await r.text();
    return res.status(200).json({ status: r.status, x: x.slice(0, 3e6) });
  } catch (e) {
    console.error('voix', e?.message);
    return non(res, 502, 'ia');
  }
}
