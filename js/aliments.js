// Calculs de la nutrition : valeurs d'un aliment, objectif du jour, recherche, allergènes. Sans affichage.
// Un aliment noté : m repas, n nom, br marque, q quantité, u g ou ml, k kcal, p protéines, g glucides,
// l lipides, f fibres (pour 100), c code-barres, po portion, ia estimé par l'IA.
const REPAS = { matin: 'Petit-déjeuner', midi: 'Déjeuner', encas: 'Collation', soir: 'Dîner' };
// Un repas pris après minuit appartient encore à la soirée : la journée change à 4 h
const FIN_DE_SOIREE = 4,
  jourRepas = (t = new Date()) => ajouterJours(versCle(t), t.getHours() < FIN_DE_SOIREE ? -1 : 0),
  repasDuMoment = (t = new Date()) => {
    const h = t.getHours();
    return h < FIN_DE_SOIREE ? 'soir' : h < 11 ? 'matin' : h < 15 ? 'midi' : h < 18 ? 'encas' : 'soir';
  };
let repas = {}; // { 'AAAA-MM-JJ': [aliments] }

const sansAccent = (t) =>
  String(t)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const pour = (a, k) => ((+a[k] || 0) * (+a.q || 0)) / 100;
const totalAliments = (l) =>
  l.reduce(
    (t, a) => {
      for (const k of ['k', 'p', 'g', 'l', 'f']) t[k] += pour(a, k);
      return t;
    },
    { k: 0, p: 0, g: 0, l: 0, f: 0 },
  );

// Tout ce qui vient d'une base, de l'IA ou d'une saisie passe par ici
function normaliserAliment(x) {
  const n = (v, max) => Math.round(borner(+String(v ?? 0).replace(',', '.') || 0, 0, max) * 10) / 10,
    a = {
      n: String(x.n || '')
        .trim()
        .slice(0, 110),
      q: n(x.q, 5000),
      k: Math.round(n(x.k, 900)),
      p: n(x.p, 100),
      g: n(x.g, 100),
      l: n(x.l, 100),
      f: n(x.f, 100),
    };
  if (REPAS[x.m]) a.m = x.m;
  if (x.br) a.br = String(x.br).slice(0, 60);
  if (x.u === 'ml') a.u = 'ml';
  if (/^\d{8,14}$/.test(x.c || '')) a.c = x.c;
  if (+x.po > 0) a.po = n(x.po, 2000);
  if (x.ia) a.ia = 1;
  if (x.al?.length) a.al = x.al.map(String).slice(0, 30);
  if (x.tr?.length) a.tr = x.tr.map(String).slice(0, 30);
  if (x.ale) a.ale = String(x.ale).slice(0, 200);
  return a;
}

/* --- objectif --- */
const BUTS_POIDS = { perdre: 'Perdre doucement', garder: 'Garder mon poids', prendre: 'Prendre du muscle' };
const COMPENSATIONS = { 0: 'Non', 50: 'La moitié', 100: 'Tout' };
const plancherKcal = (sx) => (sx === 'f' ? 1300 : 1500);
// Perte de poids proposée seulement à un adulte dont le poids le permet
const pertePossible = (p) =>
  !(p.an && +aujourdhui().slice(0, 4) - p.an < 18) &&
  !(p.poids && p.taille && p.poids / (p.taille / 100) ** 2 < 20);
// Dépense d'un jour sans sport : Mifflin-St Jeor, avec une activité courante
function besoinRepos(p, sx) {
  const age = p.an ? +aujourdhui().slice(0, 4) - p.an : 30;
  return (
    (10 * (p.poids || 70) +
      6.25 * (p.taille || (sx === 'f' ? 165 : 176)) -
      5 * age +
      (sx === 'f' ? -161 : 5)) *
    1.35
  );
}
function proposerObjectif(p, sx, but) {
  const b = but === 'perdre' && !pertePossible(p) ? 'garder' : but,
    base = besoinRepos(p, sx) + { perdre: -400, garder: 0, prendre: 250 }[b];
  return {
    base: Math.max(plancherKcal(sx), Math.round(base / 50) * 50),
    prot: Math.round(Math.min(200, (p.poids || 70) * 1.8) / 5) * 5,
  };
}
// Dépense nette d'une séance (au-delà du repos)
function kcalSeance(s, minutes, km) {
  const kg = +config.p.poids || 70;
  if (s === 'run') return (km || (minutes * 60 * 0.75) / config.p.pace) * kg * 0.95;
  return ((minutes * kg) / 60) * ({ bike: 6, swim: 6, force: 3, comp: 8, repos: 0 }[s] ?? 5);
}
function kcalSport(d) {
  const j = journee(d);
  let t = 0;
  for (const w of j.w) {
    const r = realise(w);
    if (w.s === 'repos' || (!r && d < aujourdhui())) continue;
    const min = r?.m || minutesSeance(w);
    if (w.s === 'force') {
      const f = Math.min(min, minutesFooting(w));
      t +=
        kcalSeance('force', min - f) + (f ? kcalSeance('run', f, (f * EF_MUSCU * 0.6) / config.p.pace) : 0);
    } else t += kcalSeance(w.s, min, kmFaits(w) || kmEstimes(w));
  }
  for (const a of j.a) if (!a.pris) t += kcalSeance(a.s, a.m, a.km);
  return Math.round(t);
}
function objectifDuJour(d) {
  const N = config.nut;
  if (!N) return null;
  const sport = kcalSport(d),
    plus = Math.round((sport * (+N.comp || 0)) / 1000) * 10,
    k = N.base + plus,
    l = Math.round((N.base * 0.3) / 9);
  return { k, plus, sport, p: N.prot, l, g: Math.max(0, Math.round((k - N.prot * 4 - l * 9) / 4)) };
}

/* --- recherche dans la table Ciqual --- */
let tableAliments = null; // [nom, kcal, p, g, l, fibres, nom sans accent]
function chercherTable(q, max = 25) {
  const mots = sansAccent(q)
    .replace(/\boeufs\b/, 'oeuf')
    .replace(/\bcoca\b/, 'cola')
    .replace(/\bblancs? de (poulet|dinde)\b/, '$1')
    .split(' ')
    .filter(Boolean);
  if (!mots.length || !tableAliments) return [];
  const racine = (m) => (m.length > 3 ? m.replace(/s$|x$/, '') : m),
    R = mots.map(racine);
  return tableAliments
    .map((x) => {
      const c = ' ' + x[6];
      let s = 0;
      for (const [k, m] of R.entries()) {
        const i = c.indexOf(' ' + m);
        if (i < 0) return null;
        // Le mot tapé tel quel (« pâtes » plutôt que « pâté »)
        if ((c + ' ').includes(' ' + mots[k] + ' ')) s -= 22;
        // Mieux classé : le mot est en tête, entier
        s += Math.min(i, 40) + (/^(s|x|es)?( |$)/.test(c.slice(i + 1 + m.length)) ? 0 : 25);
      }
      return [
        s + c.length * 0.35 - (/aliment moyen/.test(c) ? 22 : 0) + (/preemballe|appertise/.test(c) ? 8 : 0),
        x,
      ];
    })
    .filter(Boolean)
    .sort((a, b) => a[0] - b[0])
    .slice(0, max)
    .map(([, x]) => ({
      n: x[0].replace(' (aliment moyen)', ''),
      k: x[1],
      p: x[2],
      g: x[3],
      l: x[4],
      f: x[5],
    }));
}

// Portions courantes, en grammes, d'après le nom
const PORTIONS = [
  [
    /^oeufs? (?!.*(poudre|lompe|saumon))/,
    [
      ['1 œuf', 55],
      ['2 œufs', 110],
      ['3 œufs', 165],
    ],
  ],
  [/^banane/, [['1 banane', 120]]],
  [/^(pomme (?!de terre)|poire|orange|peche|nectarine)/, [['1 fruit', 150]]],
  [
    /^(kiwi|clementine|mandarine|abricot|prune)/,
    [
      ['1 fruit', 70],
      ['2 fruits', 140],
    ],
  ],
  [
    /^avocat/,
    [
      ['La moitié', 80],
      ['1 avocat', 160],
    ],
  ],
  [
    /^pains? (au chocolat|aux raisins|au lait)/,
    [
      ['1 pièce', 60],
      ['2 pièces', 120],
    ],
  ],
  [
    /^pains?.*(burger|hot ?dog|bun)/,
    [
      ['1 pain', 55],
      ['2 pains', 110],
    ],
  ],
  [
    /^pains?.*(mie|toast|complet|cereales|seigle|campagne|tranche)/,
    [
      ['1 tranche', 30],
      ['2 tranches', 60],
      ['4 tranches', 120],
    ],
  ],
  [
    /^pain|^baguette/,
    [
      ['1 tranche', 30],
      ['2 tranches', 60],
      ['1/4 baguette', 65],
    ],
  ],
  [
    /^(huile|beurre|margarine|vinaigrette|mayonnaise)/,
    [
      ['1 c. à café', 5],
      ['1 c. à soupe', 12],
    ],
  ],
  [
    /^(miel|confiture|pate a tartiner|sucre|beurre de cacahuete)/,
    [
      ['1 c. à café', 7],
      ['1 c. à soupe', 18],
    ],
  ],
  [
    /^(yaourt|skyr|fromage blanc|petit suisse|dessert)/,
    [
      ['1 pot', 125],
      ['1 bol', 250],
    ],
  ],
  [
    /^(riz|pates|semoule|quinoa|boulgour|lentille|pois chiche|haricot).*cuit/,
    [
      ['Petite', 120],
      ['Normale', 180],
      ['Grande', 250],
    ],
  ],
  [
    /^(riz|pates|semoule|quinoa|boulgour|lentille|pois chiche).*(cru|sec|seche)/,
    [
      ['Petite', 60],
      ['Normale', 80],
      ['Grande', 120],
    ],
  ],
  [
    /^(flocon|muesli|cereales|avoine)/,
    [
      ['Petite', 40],
      ['Normale', 60],
      ['Grande', 90],
    ],
  ],
  [
    /^(poulet|dinde|boeuf|veau|porc|agneau|saumon|cabillaud|thon|colin|truite|steak)/,
    [
      ['Petite', 100],
      ['Normale', 150],
      ['Grande', 200],
    ],
  ],
  [
    /^jambon/,
    [
      ['1 tranche', 45],
      ['2 tranches', 90],
    ],
  ],
  [
    /^(lait|jus|soda|cola|biere|boisson|limonade)/,
    [
      ['1 verre', 200],
      ['33 cl', 330],
      ['50 cl', 500],
    ],
  ],
  [/^vin /, [['1 verre', 125]]],
];
function portionsDe(a) {
  const n = sansAccent(a.n) + ' ',
    P = PORTIONS.find(([r]) => r.test(n))?.[1] || [];
  return [
    ...(a.po ? [['1 portion', a.po]] : []),
    ...P,
    ...(a.po || P.length
      ? []
      : [
          ['50 g', 50],
          ['100 g', 100],
          ['150 g', 150],
          ['200 g', 200],
        ].map(([t, v]) => [a.u === 'ml' ? t.replace(' g', ' ml') : t, v])),
  ].slice(0, 4);
}

// Aliments déjà notés : les plus fréquents d'abord, avec un avantage à ce repas et aux jours récents
function habitudes(m, max = 20) {
  const T = aujourdhui(),
    V = new Map();
  for (const [d, l] of Object.entries(repas)) {
    const age = ecartJours(d, T);
    if (age > 90 || age < -1) continue;
    for (const a of l) {
      const c = a.c || sansAccent(a.n + ' ' + (a.br || '')),
        v = V.get(c) || { s: 0, d: '', a };
      v.s += (a.m === m ? 2 : 1) * (age < 14 ? 2 : 1);
      if (d >= v.d) Object.assign(v, { d, a });
      V.set(c, v);
    }
  }
  return [...V.values()]
    .sort((x, y) => y.s - x.s || (x.d < y.d ? 1 : -1))
    .slice(0, max)
    .map((v) => v.a);
}

/* --- allergènes --- */
const ALLERGENES = {
  'fruits à coque': [
    ['en:nuts'],
    [
      'noisette',
      'amande',
      'noix',
      'cajou',
      'pistache',
      'pecan',
      'macadamia',
      'praline',
      'gianduja',
      'fruits a coque',
      'pate a tartiner',
      'nutella',
      'hazelnut',
      'nuts',
    ],
  ],
  arachide: [['en:peanuts'], ['arachide', 'cacahuete', 'peanut']],
  gluten: [['en:gluten'], ['ble', 'seigle', 'orge', 'epeautre', 'froment', 'pain', 'pates', 'semoule']],
  lait: [['en:milk'], ['lait', 'beurre', 'creme', 'fromage', 'yaourt', 'lactose']],
  œufs: [['en:eggs'], ['oeuf', 'oeufs', 'mayonnaise']],
  poisson: [['en:fish'], ['poisson', 'saumon', 'thon', 'cabillaud', 'colin', 'anchois']],
  crustacés: [['en:crustaceans'], ['crevette', 'crabe', 'homard', 'langoustine', 'crustace']],
  mollusques: [['en:molluscs'], ['moule', 'huitre', 'calamar', 'poulpe', 'saint jacques']],
  soja: [['en:soybeans'], ['soja', 'tofu']],
  sésame: [['en:sesame-seeds'], ['sesame', 'tahin']],
  moutarde: [['en:mustard'], ['moutarde']],
  céleri: [['en:celery'], ['celeri']],
  lupin: [['en:lupin'], ['lupin']],
  sulfites: [['en:sulphur-dioxide-and-sulphites'], ['sulfite', 'vin ']],
};
// Résultat : null, ou { niveau: 'oui' | 'traces' | 'inconnu', quoi: [...] }
function verifierAllergies(a) {
  const mes = config.nut?.al || [];
  if (!mes.length) return null;
  const texte = ' ' + sansAccent([a.n, a.br, a.ing].filter(Boolean).join(' ')) + ' ',
    contient = (m) => new RegExp(' ' + sansAccent(m) + '(s|es|x)? ').test(texte),
    tags = (l) => (l || []).map((t) => sansAccent(t)),
    oui = [],
    traces = [];
  for (const x of mes) {
    // Un mot libre (« noisette ») suit aussi la famille à laquelle il appartient
    const famille = ALLERGENES[x]
        ? [x]
        : Object.keys(ALLERGENES).filter((k) => ALLERGENES[k][1].includes(sansAccent(x))),
      codes = famille.flatMap((k) => ALLERGENES[k][0]).map(sansAccent),
      mots = ALLERGENES[x]
        ? ALLERGENES[x][1]
        : [
            x,
            ...(famille.includes('fruits à coque')
              ? ['praline', 'gianduja', 'fruits a coque', 'nutella', 'pate a tartiner']
              : []),
          ];
    const vu = (l) => tags(l).some((t) => codes.includes(t) || t.split(' ').includes(sansAccent(x)));
    if (vu(a.al) || mots.some(contient)) oui.push(x);
    else if (vu(a.tr)) traces.push(x);
  }
  if (oui.length) return { niveau: 'oui', quoi: oui };
  if (traces.length) return { niveau: 'traces', quoi: traces };
  // Un produit de marque sans ingrédients ni allergènes renseignés ne prouve rien
  return a.c && !a.al?.length && !a.ing ? { niveau: 'inconnu', quoi: mes } : null;
}

// Ce que le coach sait de l'alimentation, sur 7 jours
function resumeNutrition() {
  if (!config.nut) return '';
  const T = aujourdhui(),
    l = [...Array(7)]
      .map((_, i) => ajouterJours(T, i - 6))
      .filter((d) => repas[d]?.length)
      .map((d) => {
        const t = totalAliments(repas[d]);
        return `${d} : ${Math.round(t.k)} kcal notées sur ${objectifDuJour(d).k}, protéines ${Math.round(t.p)} g sur ${config.nut.prot}`;
      });
  return `NUTRITION : but « ${BUTS_POIDS[config.nut.but]} », ${config.nut.base} kcal un jour sans sport, ${config.nut.comp} % du sport en plus. ${l.length ? 'Journal (peut être incomplet) : ' + l.join(' ; ') : 'Rien de noté ces 7 jours.'}`;
}
