// Noter une séance racontée au coach. Tout passe par une carte à valider avant d'entrer au calendrier.
const cleNom = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const trouverExercice = (n) =>
  EXERCICES[n] || LISTE_EXERCICES.map((x) => EXERCICES[x[0]]).find((E) => cleNom(E.n) === cleNom(n));
// Allure ou vitesse, à partir de ce qui est raconté
function allureFaite(s, m, km) {
  if (!km || !m) return '';
  return s === 'run' || s === 'comp'
    ? allure((m * 60) / km) + '/km'
    : s === 'swim'
      ? allure((m * 6) / km) + '/100 m'
      : s === 'bike'
        ? nombreLisible(Math.round((km / m) * 600) / 10) + ' km/h'
        : '';
}
// La charge suit la FC si elle est connue, sinon la durée réelle
function chargeFaite(w, m, hr) {
  const prevu = w.hp ? 0 : minutesSeance(w);
  return Math.round(
    hr && w.s !== 'force'
      ? chargeActivite({ s: w.s, sn: w.sn, m, hr })
      : prevu
        ? (chargePrevue(w) * m) / prevu
        : w.s === 'force'
          ? chargeMuscu(m, 0)
          : m * coefSport(w),
  );
}
const nombre = (v, a, b) => (v == null || v === '' || !(+v >= a && +v <= b) ? 0 : +v);
// Traduit le récit en séance du calendrier. enCours : séances déjà proposées dans la même réponse.
function preparerNote(c, enCours = {}) {
  const T = aujourdhui();
  if (c.id && !seances[c.id] && !enCours[c.id]) throw Error('Séance inconnue : ' + c.id);
  let w = c.id && structuredClone(enCours[c.id] || { ...seances[c.id], id: c.id });
  const d = estDate(c.date) ? c.date : w && w.d <= T ? w.d : T,
    s = w ? w.s : c.sport;
  if (d > T) throw Error('Une séance faite ne peut pas être dans le futur');
  if (ecartJours(d, T) > 366) throw Error('Date trop ancienne');
  if (!w && !SPORTS_BASE[s] && s !== 'comp') throw Error('Sport manquant');
  if (s === 'repos') throw Error('Un jour de repos ne se note pas comme une séance');
  if (!w) {
    // Même sport le même jour : c'est très probablement la séance prévue
    const J = journee(d).w.filter(
        (x) => x.s === s && (s !== 'autre' || !c.nom_sport || cleNom(nomSport(x)) === cleNom(c.nom_sport)),
      ),
      prevue = J.find((x) => !realise(x) && !enCours[x.id]),
      deja = J.find(realise) || journee(d).a.find((a) => a.s === s);
    if (prevue) w = structuredClone({ ...seances[prevue.id], id: prevue.id });
    else if (deja && !c.en_plus)
      throw Error(
        `« ${deja.t} » est déjà enregistrée ce jour-là${deja.id && seances[deja.id] ? ` [${deja.id}]` : ''}. Demande si c'est la même ; si c'en est une autre, rappelle l'outil avec en_plus`,
      );
  }
  const importee = w && journee(w.d).w.find((x) => x.id === w.id)?.act,
    prevu = w && !w.hp ? minutesSeance(w) : 0,
    m = Math.round(nombre(c.minutes, 1, 1440) || (w?.fait && w.fait.m) || prevu);
  if (!m) throw Error("Durée manquante : demande-la à l'athlète");
  const neuve = !w;
  w ||= {
    ...normaliserSeance({
      d,
      s,
      sn: c.nom_sport,
      t: c.titre || (s === 'autre' ? c.nom_sport : SPORTS_BASE[s]),
      m,
      mt: c.type_muscu,
    }),
    id: nouvelId(),
    hp: 1,
  };
  w.d = d;
  const txt = [
    `${neuve ? nomSport(w) + (cleNom(w.t) === cleNom(nomSport(w)) ? '' : ' «\u00a0' + w.t + '\u00a0»') : '«\u00a0' + w.t + '\u00a0»'}, ${d === T ? "aujourd'hui" : dateLisible(d)}`,
  ];
  if (!importee) {
    const av = w.fait || {},
      km = nombre(c.km, 0.05, 1000) || av.km,
      hr = Math.round(nombre(c.fc_moyenne, 40, 230)) || av.hr;
    w.fait = {
      m,
      t: chargeFaite(w, m, hr),
      ...(km ? { km: Math.round(km * 100) / 100 } : {}),
      ...(hr ? { hr } : {}),
    };
    txt.push(
      [dureeLisible(m), km && nombreLisible(w.fait.km) + ' km', allureFaite(s, m, km), hr && 'FC ' + hr]
        .filter(Boolean)
        .join(', '),
    );
  }
  for (const y of (s === 'force' && c.exercices) || []) {
    const E = trouverExercice(y.exercice);
    if (!E)
      throw Error(
        `Exercice inconnu : ${y.exercice}. Prends l'id le plus proche dans la liste, ou écris-le dans ressenti`,
      );
    const f = (y.series || [])
      .slice(0, 15)
      .map((z) => ({ k: E.u ? 0 : nombre(z.kg, 0, 600), r: Math.round(nombre(z.reps, 1, 600)) }))
      .filter((z) => z.r);
    if (!f.length) continue;
    w.x ??= [];
    let x = w.x.find((z) => z.e === E.id);
    if (!x) {
      const { p, kc, v, ...base } = schemaSeries('a', reglagesMuscu().but, '', false, 1);
      x = { e: E.id, ...base, ...(E.u ? { lo: 30, hi: 45, rs: 45 } : {}), n: f.length };
      w.x.push(x);
    }
    x.f = f;
    txt.push(
      `${E.n} : ${f.map((z) => (E.u ? z.r + ' s' : (z.k ? kilos(z.k) + '\u00a0×\u00a0' : '') + z.r)).join(', ')}`,
    );
  }
  const rpe = Math.round(nombre(c.effort, 1, 10));
  if (rpe) {
    w.rpe = rpe;
    txt.push(`Effort ${rpe} sur 10`);
  }
  const com = String(c.ressenti || '')
    .trim()
    .slice(0, 800);
  if (com) {
    w.com = com;
    txt.push(`«\u00a0${com}\u00a0»`);
  }
  // L'ancienne analyse ne parle plus de cette séance
  delete w.ana;
  delete w.deb;
  delete w.efv;
  delete w.act;
  return { id: w.id, w, txt };
}
const outilNoter = (m) => ({
  name: 'noter_seance_faite',
  description:
    "Quand l'athlète raconte une séance déjà faite, prépare son enregistrement au calendrier. Une carte s'affiche, il la valide d'une touche. Donne l'id si elle correspond à une séance prévue du calendrier. N'invente rien : ne remplis que ce qu'il a dit. Un appel par séance.",
  inputSchema: {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'id entre crochets de la séance prévue, si elle existe' },
      date: { type: 'string', description: "AAAA-MM-JJ, aujourd'hui par défaut" },
      sport: { type: 'string', enum: ['run', 'bike', 'swim', 'force', 'autre', 'comp'] },
      nom_sport: { type: 'string', description: 'pour autre : HYROX, Football…' },
      titre: { type: 'string', description: 'court, sans la date' },
      minutes: {
        type: 'number',
        description: 'durée réelle ; facultatif si la séance prévue a été suivie telle quelle',
      },
      km: { type: 'number' },
      fc_moyenne: { type: 'number' },
      effort: { type: 'integer', description: "1 à 10, seulement s'il l'a donné" },
      ressenti: { type: 'string', description: 'ses sensations ou douleurs, avec ses mots' },
      type_muscu: { type: 'string', enum: ['push', 'pull', 'jambes', 'upper', 'fullA', 'fullB'] },
      exercices: {
        type: 'array',
        description:
          'Muscu. kg = barre comprise ; pour deux haltères, le poids d’un seul ; 0 au poids du corps. Exercices : ' +
          LISTE_EXERCICES.map((x) => `${x[0]}=${x[1]}${x[8] ? ' (reps = secondes)' : ''}`).join(', '),
        items: {
          type: 'object',
          properties: {
            exercice: { type: 'string', description: 'id de la liste' },
            series: {
              type: 'array',
              items: {
                type: 'object',
                properties: { kg: { type: 'number' }, reps: { type: 'number' } },
                required: ['reps'],
              },
            },
          },
          required: ['exercice', 'series'],
        },
      },
      en_plus: {
        type: 'boolean',
        description: 'vrai si une autre séance du même sport est déjà notée ce jour-là',
      },
    },
  },
  execute: (c) => {
    const p = m.p,
      enCours = Object.fromEntries((p?.L || []).filter(([, w]) => w)),
      n = preparerNote(c, enCours);
    m.p = {
      R: p?.R || [],
      L: [...(p?.L || []).filter(([id]) => id !== n.id), [n.id, n.w]],
      txt: [...(p?.txt || []), ...n.txt],
      k: !p || p.k === 'fait' ? 'fait' : '',
      etat: 'attente',
    };
    afficher();
    return "Carte affichée sous ta réponse. L'athlète la valide d'une touche. Il manque peut-être des détails : pose une seule question au plus, courte.";
  },
});
const CONSIGNE_NOTER =
  "S'il raconte une séance qu'il a faite, appelle noter_seance_faite tout de suite dès que tu connais le sport et la durée (ou la séance prévue suivie) ; sinon demande seulement ce qui manque. Ensuite, réagis en deux phrases à ce qu'il a fait. Si une douleur est mentionnée, note-la dans ressenti et parles-en.";
