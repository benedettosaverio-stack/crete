// Les rappels de séance : la base sonne ici quand un rappel est dû, et l'appli y règle les siens.
import { compte, demander, entree, non } from './_commun.js';
import { adresseOk, clePublique, pousser } from './_pousser.js';

const appelBase = (nom, corps) =>
  demander('/rest/v1/rpc/' + nom, undefined, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
  });

/** Ce que le temps change à une séance dehors, ou rien. */
export function avisMeteo(h, i) {
  const v = (k) => h?.[k]?.[i],
    code = v('weather_code'),
    pluie = v('precipitation') ?? 0,
    vent = Math.round(v('wind_speed_10m') ?? 0),
    res = Math.round(v('apparent_temperature') ?? 15);
  if (code == null) return '';
  if (code >= 95) return 'Orage prévu : tapis, ou décale.';
  if ([56, 57, 66, 67].includes(code) || ((v('temperature_2m') ?? 9) <= 0.5 && pluie > 0 && code < 70))
    return 'Risque de verglas : tapis, ou décale.';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Neige prévue : tapis, ou sors prudemment.';
  if (vent >= 40) return `Vent fort, ${vent} km/h : le tapis sera plus agréable.`;
  if (pluie >= 1) return 'Pluie prévue : veste, ou tapis.';
  if (res <= -5) return `Ressenti ${res} °C : couvre-toi bien, ou tapis.`;
  if (res >= 30) return `Ressenti ${res} °C : pars plus tôt et bois.`;
  return '';
}
async function meteo({ la, lo, z }) {
  try {
    const j = new Date(z).toISOString().slice(0, 10),
      r = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${+la}&longitude=${+lo}&hourly=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=GMT&start_date=${j}&end_date=${j}`,
        { signal: AbortSignal.timeout(6000) },
      );
    return r.ok ? avisMeteo((await r.json()).hourly, new Date(z).getUTCHours()) : '';
  } catch {
    return ''; // sans météo, le rappel part quand même
  }
}

async function sonner(cle, res) {
  const r = await appelBase('rappels_dus', { p_cle: cle });
  if (!r?.ok)
    return non(res, r && r.status < 500 ? 401 : 503, r && r.status < 500 ? 'connexion' : 'indisponible');
  const L = await r.json(),
    avis = new Map();
  let n = 0;
  await Promise.all(
    L.map(async ({ x, ...appareil }) => {
      const k = x.lieu && JSON.stringify(x.lieu);
      if (k && !avis.has(k)) avis.set(k, meteo(x.lieu));
      const m = k ? await avis.get(k) : '',
        s = await pousser(appareil, { t: x.t, c: [x.c, m].filter(Boolean).join('\n'), id: x.id }).catch(
          (e) => {
            console.error('push', e?.message);
            return 0;
          },
        );
      if (s === 201 || s === 200) n++;
      if (s === 404 || s === 410) await appelBase('abonnement_perdu', { p_cle: cle, p_adresse: appareil.a });
    }),
  );
  return res.status(200).json({ n });
}

export const config = { maxDuration: 30 };
export default async function handler(req, res) {
  const auth = entree(req, res);
  if (!auth) return;
  const b = req.body || {};
  if (b.sonner === true) return sonner(auth.slice(7), res);
  if (!(await compte(auth, res))) return;
  try {
    if (b.cle) return res.status(200).json({ cle: clePublique() });
    if (typeof b.lieu === 'string' && b.lieu.trim() && b.lieu.length < 80) {
      const r = await fetch(
        'https://geocoding-api.open-meteo.com/v1/search?count=6&language=fr&name=' +
          encodeURIComponent(b.lieu.trim()),
        { signal: AbortSignal.timeout(6000) },
      );
      if (!r.ok) return non(res, 502, 'meteo');
      return res.status(200).json({
        l: ((await r.json()).results || []).map((x) => ({
          n: x.name,
          d: [x.admin2 || x.admin1, x.country_code !== 'FR' && x.country].filter(Boolean).join(', '),
          la: Math.round(x.latitude * 100) / 100,
          lo: Math.round(x.longitude * 100) / 100,
        })),
      });
    }
    const e = b.essai;
    if (e && adresseOk(e.a) && [e.a, e.p, e.s].every((x) => typeof x === 'string' && x.length < 1000)) {
      const s = await pousser(e, { t: "C'est Kaï !", c: 'Tes rappels de séance arriveront ici.', id: '' });
      return s < 300 ? res.status(200).json({ ok: 1 }) : non(res, 502, 'envoi');
    }
    return non(res, 400, 'demande');
  } catch (e) {
    console.error('rappels', e?.message);
    return non(res, 502, 'indisponible');
  }
}
