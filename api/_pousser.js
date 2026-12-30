// Envoi d'une notification chiffrée au téléphone (Web Push, RFC 8291 et 8292), sans bibliothèque.
import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto';

const b64 = (b) => Buffer.from(b).toString('base64url');
const lireB64 = (t) => Buffer.from(String(t), 'base64url');
const deriver = (sel, cle, info, n) => Buffer.from(hkdfSync('sha256', cle, sel, info, n));
// Les seuls services de notification des navigateurs : rien ne part ailleurs
const SERVICES =
  /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
export function adresseOk(a) {
  try {
    const u = new URL(a);
    return u.protocol === 'https:' && !u.port && SERVICES.test(u.hostname);
  } catch {
    return false;
  }
}

// L'identité de Kaizen auprès de ces services se déduit du secret du serveur : aucune clé de plus à garder
let identite = null;
function moi() {
  if (identite) return identite;
  if (!process.env.COFFRE_SECRET) throw Error('COFFRE_SECRET manque');
  const e = createECDH('prime256v1'),
    d = deriver('kaizen', process.env.COFFRE_SECRET, 'notifications', 32);
  e.setPrivateKey(d);
  const q = e.getPublicKey();
  return (identite = {
    publique: b64(q),
    cle: createPrivateKey({
      format: 'jwk',
      key: { kty: 'EC', crv: 'P-256', d: b64(d), x: b64(q.subarray(1, 33)), y: b64(q.subarray(33)) },
    }),
  });
}
export const clePublique = () => moi().publique;

export function chiffrerMessage(texte, p256dh, auth) {
  const lui = lireB64(p256dh),
    e = createECDH('prime256v1'),
    nous = e.generateKeys(),
    sel = randomBytes(16),
    ikm = deriver(
      lireB64(auth),
      e.computeSecret(lui),
      Buffer.concat([Buffer.from('WebPush: info\0'), lui, nous]),
      32,
    ),
    c = createCipheriv(
      'aes-128-gcm',
      deriver(sel, ikm, 'Content-Encoding: aes128gcm\0', 16),
      deriver(sel, ikm, 'Content-Encoding: nonce\0', 12),
    ),
    corps = Buffer.concat([c.update(texte, 'utf8'), c.update(Buffer.from([2])), c.final(), c.getAuthTag()]),
    taille = Buffer.alloc(4);
  taille.writeUInt32BE(4096);
  return Buffer.concat([sel, taille, Buffer.from([nous.length]), nous, corps]);
}

/** Rend le statut du service : 201 envoyé, 404 ou 410 quand l'appareil s'est désabonné. */
export async function pousser({ a, p, s }, message) {
  if (!adresseOk(a)) return 410;
  const { publique, cle } = moi(),
    jwt = [
      { typ: 'JWT', alg: 'ES256' },
      {
        aud: new URL(a).origin,
        exp: Math.floor(Date.now() / 1000) + 12 * 3600,
        sub: 'https://crete-ochre.vercel.app',
      },
    ]
      .map((o) => b64(JSON.stringify(o)))
      .join('.'),
    signature = sign('sha256', Buffer.from(jwt), { key: cle, dsaEncoding: 'ieee-p1363' });
  let corps;
  try {
    corps = chiffrerMessage(JSON.stringify(message), p, s);
  } catch {
    return 410; // clés illisibles
  }
  const r = await fetch(a, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `vapid t=${jwt}.${b64(signature)}, k=${publique}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '5400',
      Urgency: 'high',
    },
    body: corps,
  });
  if (r.status >= 300) console.error('push', r.status, (await r.text()).slice(0, 200));
  return r.status;
}
