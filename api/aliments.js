// Recherche dans Open Food Facts (licence ODbL) : un code-barres, ou quelques mots.
// Le détour par le serveur garde la page fermée aux autres sites, et réduit la réponse à l'utile.
const SB = process.env.SUPABASE_URL || 'https://eytozctcmvkrdiybruae.supabase.co';
const PUB = process.env.SUPABASE_KEY || 'sb_publishable_906ZiBXB2PlR2yBEGmxYlw_Z1hT2ehe';
const AGENT = 'Kaizen/1.0 (https://crete-ochre.vercel.app)';
const CHAMPS =
  'code,product_name,product_name_fr,brands,quantity,serving_quantity,nutriments,allergens_tags,traces_tags,ingredients_text,ingredients_text_fr';

const nb = (v) => (v === '' || v == null || Number.isNaN(+v) ? null : Math.round(+v * 10) / 10);
export function reduire(p) {
  const n = p.nutriments || {},
    marque = Array.isArray(p.brands) ? p.brands[0] : (p.brands || '').split(',')[0],
    kcal =
      nb(n['energy-kcal_100g']) ?? (nb(n.energy_100g) === null ? null : Math.round(n.energy_100g / 4.184));
  return {
    c: String(p.code || ''),
    n: String(p.product_name_fr || p.product_name || '').slice(0, 110),
    br: String(marque || '')
      .replace(/^[a-z]{2}:/, '')
      .trim()
      .slice(0, 60),
    k: kcal === null ? null : Math.round(kcal),
    p: nb(n.proteins_100g) ?? 0,
    g: nb(n.carbohydrates_100g) ?? 0,
    l: nb(n.fat_100g) ?? 0,
    f: nb(n.fiber_100g) ?? 0,
    po: nb(p.serving_quantity) || 0,
    u: /\d\s*(c|m)?l\b/i.test(p.quantity || '') ? 'ml' : 'g',
    al: (p.allergens_tags || []).map(String).slice(0, 30),
    tr: (p.traces_tags || []).map(String).slice(0, 30),
    ing: String(p.ingredients_text_fr || p.ingredients_text || '').slice(0, 1500),
  };
}

// Renvoie { statut, corps }. Séparé du reste pour être vérifiable sur la vraie base (outils/verifier-aliments.mjs).
export async function interroger({ code, q }) {
  const url = code
    ? `https://world.openfoodfacts.org/api/v2/product/${code}?fields=${CHAMPS}`
    : `https://search.openfoodfacts.org/search?${new URLSearchParams({ q, langs: 'fr,en', page_size: '30', fields: CHAMPS })}`;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(9000) });
    if (code && r.status === 404) return { statut: 404, corps: { code: 'inconnu' } };
    if (!r.ok) {
      console.error('Aliments', r.status);
      return { statut: 503, corps: { code: [429, 503].includes(r.status) ? 'charge' : 'indisponible' } };
    }
    const d = await r.json();
    if (code)
      return d.product
        ? { statut: 200, corps: { l: [reduire({ ...d.product, code })] } }
        : { statut: 404, corps: { code: 'inconnu' } };
    return { statut: 200, corps: { l: (d.hits || []).map(reduire).filter((x) => x.n && x.k !== null) } };
  } catch (e) {
    console.error('Aliments', e?.name, e?.message);
    return { statut: 503, corps: { code: 'indisponible' } };
  }
}

const non = (res, status, code) => res.status(status).json({ code });
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return non(res, 405, 'methode');
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return non(res, 401, 'connexion');
  const code = String(req.query.code || ''),
    q = String(req.query.q || '').trim();
  if (code ? !/^\d{8,14}$/.test(code) : q.length < 2 || q.length > 80) return non(res, 400, 'demande');
  const moi = await fetch(SB + '/auth/v1/user', { headers: { apikey: PUB, Authorization: auth } }).catch(
    () => null,
  );
  if (!moi) return non(res, 503, 'indisponible');
  if (!moi.ok) return non(res, 401, 'connexion');

  const { statut, corps } = await interroger({ code, q });
  return res.status(statut).json(corps);
}
