// Relie l'appli à Supabase (comptes, carnet) et à /api/coach (IA).
const SB_URL = 'https://eytozctcmvkrdiybruae.supabase.co',
  SB_CLE = 'sb_publishable_906ZiBXB2PlR2yBEGmxYlw_Z1hT2ehe';
const sb = supabase.createClient(SB_URL, SB_CLE, { auth: { flowType: 'pkce', detectSessionInUrl: true } });
const CRETE = { sb, session: null };
{
  const cache = new Map(),
    ecoute = new Set();
  let moi = '',
    lu = null;
  const rel = (p) => {
    const r = 'data/users/' + moi + '/profil';
    if (p === r) return 'cfg';
    if (!p.startsWith(r + '/')) throw { code: 'invalid_argument' };
    return p.slice(r.length + 1);
  };
  const code = (e) => (/JWT|401|session/i.test(e?.message || '') ? 'revoked' : 'unavailable');
  const snap = (k) => ({
    id: k.split('/').pop(),
    exists: cache.has(k),
    data: () => cache.get(k),
    metadata: { fromCache: false },
  });
  const col = (k) => ({
    docs: [...cache.keys()].filter((x) => x.startsWith(k + '/')).map(snap),
    metadata: { fromCache: false },
  });
  const dire = () => ecoute.forEach((f) => f());
  async function lire() {
    const T = new Map();
    for (let i = 0; ; i += 1000) {
      const { data, error } = await sb
        .from('carnet')
        .select('chemin,data')
        .order('chemin')
        .range(i, i + 999);
      if (error) throw { code: code(error) };
      data.forEach((x) => T.set(x.chemin, x.data));
      if (data.length < 1000) break;
    }
    cache.clear();
    T.forEach((v, k) => cache.set(k, v));
  }
  const pret = () =>
    (lu ??= lire().catch((e) => {
      lu = null;
      throw e;
    }));
  const suivre = (f, s, err) => {
    const g = () => f(s());
    pret().then(
      () => {
        ecoute.add(g);
        g();
      },
      (e) => err?.(e),
    );
    return () => ecoute.delete(g);
  };
  const db = {
    // Plusieurs changements d'un coup : les ajouts partent en une seule requête, tout ou rien
    lot: async (ops) => {
      const L = [...new Map(ops.map(([p, v]) => [rel(p), v]))],
        maj = new Date().toISOString(),
        plus = L.filter(([, v]) => v),
        moins = L.filter(([, v]) => !v).map(([k]) => k);
      if (plus.length) {
        const { error } = await sb
          .from('carnet')
          .upsert(plus.map(([k, v]) => ({ user_id: moi, chemin: k, data: v, maj })));
        if (error) throw { code: code(error) };
      }
      for (let i = 0; i < moins.length; i += 80) {
        const { error } = await sb
          .from('carnet')
          .delete()
          .eq('user_id', moi)
          .in('chemin', moins.slice(i, i + 80));
        if (error) throw { code: code(error) };
      }
      plus.forEach(([k, v]) => cache.set(k, structuredClone(v)));
      moins.forEach((k) => cache.delete(k));
      dire();
    },
    doc: (p) => {
      const k = rel(p);
      return {
        get: async () => {
          await pret();
          return snap(k);
        },
        set: async (v) => {
          const { error } = await sb
            .from('carnet')
            .upsert({ user_id: moi, chemin: k, data: v, maj: new Date().toISOString() });
          if (error) throw { code: code(error) };
          cache.set(k, structuredClone(v));
          dire();
        },
        delete: async () => {
          const { error } = await sb.from('carnet').delete().eq('user_id', moi).eq('chemin', k);
          if (error) throw { code: code(error) };
          cache.delete(k);
          dire();
        },
        onSnapshot: (f, e) => suivre(f, () => snap(k), e),
      };
    },
    collection: (p) => {
      const k = rel(p);
      return { onSnapshot: (f, e) => suivre(f, () => col(k), e) };
    },
  };
  // Au retour sur l'onglet, reprend ce qu'un autre appareil a pu changer
  let vu = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      vu = Date.now();
      return;
    }
    if (moi && Date.now() - vu > 6e4 && !attente) lire().then(dire, () => {});
  });

  const ERR = { connexion: 'connexion', quota: 'quota', credit: 'credit', charge: 'charge' };
  async function tour(messages, o) {
    const {
      data: { session },
    } = await sb.auth.getSession();
    if (!session) throw { code: 'connexion' };
    let r;
    try {
      r = await fetch('/api/coach', {
        method: 'POST',
        signal: o.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({
          messages,
          plan: !!o.plan,
          tools: o.tools?.map((t) => ({
            type: 'function',
            function: { name: t.name, description: t.description, parameters: t.inputSchema },
          })),
        }),
      });
    } catch (e) {
      throw { code: o.signal?.aborted ? 'aborted' : 'reseau' };
    }
    if (!r.ok) throw { code: ERR[(await r.json().catch(() => ({}))).code] || 'ia' };
    const l = r.body.getReader(),
      d = new TextDecoder();
    let b = '',
      t = '',
      fin = '';
    const outils = [];
    for (;;) {
      const { done, value } = await l.read();
      b += done ? '\n' : d.decode(value, { stream: true });
      const L = b.split('\n');
      b = L.pop();
      for (const x of L) {
        if (!x.startsWith('data:')) continue;
        const j = x.slice(5).trim();
        if (!j || j === '[DONE]') continue;
        let e;
        try {
          e = JSON.parse(j);
        } catch {
          continue;
        }
        if (e.error) throw { code: 'ia' };
        const c = e.choices?.[0];
        if (!c) continue;
        if (c.finish_reason) fin = c.finish_reason;
        if (typeof c.delta?.content === 'string') {
          t += c.delta.content;
          o.onTexte?.(t);
        }
        for (const q of c.delta?.tool_calls || []) {
          const z = (outils[q.index ?? 0] ??= { id: '', nom: '', a: '' });
          if (q.id) z.id = q.id;
          if (q.function?.name) z.nom += q.function.name;
          if (q.function?.arguments) z.a += q.function.arguments;
        }
      }
      if (done) break;
    }
    if (!fin) throw { code: 'coupe' };
    return { t, outils: outils.filter(Boolean), fin };
  }
  // Appel simple à nos services (aliments, repas) : sans corps, c'est une lecture
  CRETE.api = async (url, corps) => {
    const {
      data: { session },
    } = await sb.auth.getSession();
    if (!session) throw { code: 'connexion' };
    let r;
    try {
      r = await fetch(url, {
        method: corps ? 'POST' : 'GET',
        headers: {
          Authorization: 'Bearer ' + session.access_token,
          ...(corps ? { 'Content-Type': 'application/json' } : {}),
        },
        body: corps && JSON.stringify(corps),
      });
    } catch {
      throw { code: 'reseau' };
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw { code: j.code || 'indisponible' };
    return j;
  };
  async function sample(q, o = {}) {
    const m = typeof q === 'string' ? [{ role: 'user', content: q }] : q.map((x) => ({ ...x }));
    let tout = '';
    for (let i = 0; i < 5; i++) {
      const av = tout,
        r = await tour(m, { ...o, onTexte: (t) => o.onText?.({ text: av + t }) });
      tout = av + r.t;
      if (!r.outils.length) return { text: tout.trim() };
      m.push({
        role: 'assistant',
        content: r.t || null,
        tool_calls: r.outils.map((x) => ({
          id: x.id,
          type: 'function',
          function: { name: x.nom, arguments: x.a || '{}' },
        })),
      });
      for (const x of r.outils) {
        let s;
        try {
          const f = o.tools.find((t) => t.name === x.nom);
          s = f ? await f.execute(JSON.parse(x.a || '{}')) : 'Outil inconnu';
        } catch (e) {
          s = 'Erreur : ' + (e?.message || 'demande invalide');
        }
        m.push({ role: 'tool', tool_call_id: x.id, content: String(s) });
      }
      if (tout && !/\s$/.test(tout)) tout += '\n\n';
    }
    return { text: tout.trim() };
  }
  sample.json = async (q, o = {}) => {
    const t = (await sample(q, { ...o, plan: o.modelTier === 'complex' })).text,
      a = t.indexOf('{'),
      z = t.lastIndexOf('}');
    try {
      return JSON.parse(t.slice(a, z + 1));
    } catch {
      throw { code: 'vide' };
    }
  };
  window.claude = {
    use: async (n) =>
      n === 'db' ? db : n === 'user' ? { id: async () => moi } : n === 'sample' ? sample : null,
  };
  CRETE.ouvrir = (s) => {
    CRETE.session = s;
    moi = s.user.id;
  };
}
