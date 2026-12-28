// Muscu : bibliothèque, construction des séances, charges qui progressent, séance guidée et records.
/* id, nom, mouvement, matériel (b barre, h haltères, m machine, c poids du corps), palier de charge, maxi de référence, part de ce maxi, groupe */
const LISTE_EXERCICES = [
  ['bench', 'Développé couché', 'pousseH', 'b', 2.5, 'bench', 1, 'pec'],
  ['dbbench', 'Développé couché haltères', 'pousseH', 'h', 2, 'bench', 0.4, 'pec'],
  ['chestpress', 'Presse pectoraux', 'pousseH', 'm', 2.5, 'bench', 0.9, 'pec'],
  ['push', 'Pompes', 'pousseH', 'c', 2.5, '', 0, 'pec'],
  ['press', 'Développé militaire', 'pousseV', 'b', 2.5, 'press', 1, 'epa'],
  ['dbpress', 'Développé épaules haltères', 'pousseV', 'h', 2, 'press', 0.42, 'epa'],
  ['shpress', 'Presse épaules', 'pousseV', 'm', 2.5, 'press', 1, 'epa'],
  ['pike', 'Pompes piquées', 'pousseV', 'c', 2.5, '', 0, 'epa'],
  ['row', 'Rowing barre', 'tireH', 'b', 2.5, 'bench', 0.8, 'dos'],
  ['dbrow', 'Rowing haltère', 'tireH', 'h', 2, 'bench', 0.38, 'dos'],
  ['cablerow', 'Tirage horizontal', 'tireH', 'm', 2.5, 'bench', 0.75, 'dos'],
  ['invrow', 'Rowing inversé', 'tireH', 'c', 2.5, '', 0, 'dos'],
  ['lat', 'Tirage vertical', 'tireV', 'm', 2.5, 'bench', 0.75, 'dos'],
  ['pull', 'Tractions', 'tireV', 'c', 2.5, '', 0, 'dos'],
  ['pullover', 'Pull-over haltère', 'tireV', 'h', 2, 'bench', 0.28, 'dos'],
  ['squat', 'Squat', 'squat', 'b', 2.5, 'squat', 1, 'jam'],
  ['legpress', 'Presse à cuisses', 'squat', 'm', 5, 'squat', 1.6, 'jam'],
  ['goblet', 'Squat gobelet', 'squat', 'h', 2, 'squat', 0.35, 'jam'],
  ['squatc', 'Squat lent au poids du corps', 'squat', 'c', 2.5, '', 0, 'jam'],
  ['dead', 'Soulevé de terre', 'charniere', 'b', 5, 'dead', 1, 'jam'],
  ['rdl', 'Soulevé de terre roumain', 'charniere', 'b', 2.5, 'dead', 0.65, 'jam'],
  ['hip', 'Hip thrust', 'charniere', 'b', 5, 'dead', 0.8, 'jam'],
  ['dbrdl', 'Soulevé roumain haltères', 'charniere', 'h', 2, 'dead', 0.26, 'jam'],
  ['pont', 'Pont fessier une jambe', 'charniere', 'c', 2.5, '', 0, 'jam'],
  ['split', 'Squat bulgare', 'fente', 'h', 2, 'squat', 0.16, 'jam'],
  ['lunge', 'Fentes marchées', 'fente', 'h', 2, 'squat', 0.15, 'jam'],
  ['step', 'Montées sur banc', 'fente', 'c', 2.5, '', 0, 'jam'],
  ['curlj', 'Leg curl', 'ischio', 'm', 2.5, 'dead', 0.25, 'jam'],
  ['nordic', 'Nordic assisté', 'ischio', 'c', 2.5, '', 0, 'jam'],
  ['calf', 'Mollets debout', 'mollet', 'm', 5, 'squat', 0.6, 'jam'],
  ['calfc', 'Mollets une jambe', 'mollet', 'c', 2.5, '', 0, 'jam'],
  ['incl', 'Développé incliné haltères', 'pec', 'h', 2, 'bench', 0.34, 'pec'],
  ['fly', 'Écarté à la poulie', 'pec', 'm', 2.5, 'bench', 0.14, 'pec'],
  ['pushd', 'Pompes pieds surélevés', 'pec', 'c', 2.5, '', 0, 'pec'],
  ['lraise', 'Élévations latérales', 'epaule', 'h', 1, 'press', 0.13, 'epa'],
  ['cable', 'Élévations à la poulie', 'epaule', 'm', 2.5, 'press', 0.12, 'epa'],
  ['ylift', 'Élévations en Y au sol', 'epaule', 'c', 1, '', 0, 'epa'],
  ['face', 'Face pull', 'arriere', 'm', 2.5, 'press', 0.35, 'epa'],
  ['rear', 'Oiseau haltères', 'arriere', 'h', 1, 'press', 0.12, 'epa'],
  ['superm', 'Superman tenu', 'arriere', 'c', 1, '', 0, 'dos', 's'],
  ['curl', 'Curl haltères', 'biceps', 'h', 1, 'bench', 0.14, 'bra'],
  ['ez', 'Curl barre', 'biceps', 'b', 2.5, 'bench', 0.33, 'bra'],
  ['chin', 'Tractions supination', 'biceps', 'c', 2.5, '', 0, 'bra'],
  ['pushdown', 'Extension à la poulie', 'triceps', 'm', 2.5, 'bench', 0.28, 'bra'],
  ['ext', 'Extension nuque haltère', 'triceps', 'h', 2, 'bench', 0.2, 'bra'],
  ['dips', 'Dips', 'triceps', 'c', 2.5, '', 0, 'bra'],
  ['plank', 'Gainage', 'tronc', 'c', 2.5, '', 0, 'tro', 's'],
  ['side', 'Gainage latéral', 'tronc', 'c', 2.5, '', 0, 'tro', 's'],
  ['deadbug', 'Dead bug', 'tronc', 'c', 2.5, '', 0, 'tro'],
  ['pallof', 'Pallof press', 'tronc', 'm', 2.5, 'bench', 0.15, 'tro'],
];
const EXERCICES = Object.fromEntries(
  LISTE_EXERCICES.map(([id, n, mv, mt, pas, ref, part, g, u]) => [
    id,
    { id, n, mv, mt, pas, ref, part, g, u: u || '' },
  ]),
);
const MOUVEMENTS = {
  pousseH: 'Poussée horizontale',
  pousseV: 'Poussée verticale',
  tireH: 'Tirage horizontal',
  tireV: 'Tirage vertical',
  squat: 'Squat',
  charniere: 'Hanches et ischios lourds',
  fente: 'Jambes, une à la fois',
  ischio: 'Ischios',
  mollet: 'Mollets',
  pec: 'Pectoraux',
  epaule: 'Épaules',
  arriere: "Arrière d'épaule",
  biceps: 'Biceps',
  triceps: 'Triceps',
  tronc: 'Tronc',
};
const GROUPES = { pec: 'Pectoraux', dos: 'Dos', epa: 'Épaules', bra: 'Bras', jam: 'Jambes', tro: 'Tronc' },
  MOUVEMENTS_JAMBES = ['squat', 'charniere', 'fente', 'ischio', 'mollet'];
// p principal, s secondaire, a accessoire
const SEANCES_TYPES = {
  push: ['Push', ['pousseH', 'p'], ['pousseV', 's'], ['pec', 'a'], ['epaule', 'a'], ['triceps', 'a']],
  pull: ['Pull', ['tireH', 'p'], ['tireV', 's'], ['arriere', 'a'], ['biceps', 'a'], ['tronc', 'a']],
  jambes: ['Jambes', ['squat', 'p'], ['charniere', 's'], ['fente', 'a'], ['ischio', 'a'], ['mollet', 'a']],
  upper: [
    'Haut du corps',
    ['pousseH', 'p'],
    ['tireV', 's'],
    ['pousseV', 's'],
    ['tireH', 's'],
    ['triceps', 'a'],
    ['biceps', 'a'],
  ],
  fullA: ['Full body A', ['squat', 'p'], ['pousseH', 'p'], ['tireH', 's'], ['epaule', 'a'], ['tronc', 'a']],
  fullB: [
    'Full body B',
    ['charniere', 'p'],
    ['pousseV', 'p'],
    ['tireV', 's'],
    ['fente', 'a'],
    ['tronc', 'a'],
  ],
};
const SPLIT = {
    auto: 'Automatique',
    full: 'Full body',
    ul: 'Haut / Bas',
    ppl: 'Push / Pull / Jambes',
    ppu: 'Push / Pull / Haut',
  },
  ROTATIONS = {
    full: ['fullA', 'fullB'],
    ul: ['upper', 'jambes'],
    ppl: ['push', 'pull', 'jambes'],
    ppu: ['push', 'pull', 'upper'],
  };
const BUTS_MUSCU = { force: 'Prendre en force', muscle: 'Prendre du muscle', entretien: 'Entretenir' },
  MATERIELS_MUSCU = { salle: 'Salle complète', halt: 'Haltères et banc', corps: 'Poids du corps' },
  EQUIPEMENTS = { salle: 'bhmc', halt: 'hc', corps: 'c' },
  CHOIX_JAMBES = { oui: 'Oui, normalement', leger: 'Oui, mais léger', non: 'Non, la course suffit' };
const DUREES_MUSCU = { 45: '45 min', 60: '1 h', 75: '1 h 15', 90: '1 h 30' };
const FOOTINGS_MUSCU = { 0: 'Aucun', 5: '5 min', 10: '10 min', 15: '15 min' };
const MUSCU_DEFAUT = {
    but: 'entretien',
    split: 'auto',
    mat: 'salle',
    jam: 'oui',
    duree: 60,
    ef: 0,
    mx: { bench: '', squat: '', dead: '', press: '' },
  },
  reglagesMuscu = () => ({ ...MUSCU_DEFAUT, ...config.mu, mx: { ...MUSCU_DEFAUT.mx, ...config.mu?.mx } });
const kilos = (v) => String(Math.round(v * 100) / 100).replace('.', ','),
  maxiEstime = (k, r) => (r > 0 ? k * (1 + Math.min(r, 15) / 30) : 0);
const normaliserExercices = (l) =>
  (Array.isArray(l) ? l : [])
    .filter((x) => x && EXERCICES[x.e])
    .slice(0, 12)
    .map((x) => {
      const o = {
        e: x.e,
        n: Math.round(borner(x.n || 3, 1, 10)),
        lo: Math.round(borner(x.lo || 8, 1, 300)),
        hi: 0,
        rir: Math.round(borner(x.rir ?? 2, 0, 5)),
        rs: Math.round(borner(x.rs || 90, 15, 420)),
        c: borner(x.c || 1, 0.5, 1),
      };
      o.hi = Math.round(borner(x.hi || o.lo, o.lo, 300));
      if (Array.isArray(x.f))
        o.f = x.f
          .slice(0, 15)
          .map((f) => f && { k: borner(f.k, 0, 600), r: Math.round(borner(f.r, 0, 600)) });
      return o;
    });
const dureeMuscu = (x) =>
  Math.max(
    10,
    Math.round(
      (5 +
        x.reduce(
          (a, o) => a + (o.n * ((EXERCICES[o.e].u ? o.hi : o.hi * 4) + o.rs)) / 60 + (o.rs >= 120 ? 3 : 1),
          0,
        )) /
        5,
    ) * 5,
  );

/* --- historique : par exercice, les séries validées, de la plus ancienne à la plus récente --- */
let cacheHisto = null;
function historiqueExercices() {
  if (cacheHisto) return cacheHisto;
  const H = {};
  for (const w of Object.entries(seances)
    .map(([id, w]) => ({ ...w, id }))
    .filter((w) => w.s === 'force' && w.x)
    .sort((a, b) => (a.d < b.d ? -1 : 1)))
    for (const x of w.x) {
      const s = (x.f || []).filter((f) => f && f.r > 0);
      if (s.length)
        (H[x.e] ??= []).push({
          d: w.d,
          id: w.id,
          mt: w.mt,
          s,
          lo: x.lo,
          hi: x.hi,
          rir: x.rir,
          c: x.c || 1,
          n: x.n,
        });
    }
  return (cacheHisto = H);
}
// Charge conseillée et raison, à partir de la dernière vraie séance de cet exercice
function chargeConseillee(x, sauf) {
  const E = EXERCICES[x.e],
    rond = (v, bas = Math.floor) => Math.max(E.mt === 'b' ? 20 : 0, bas(v / E.pas + 1e-6) * E.pas),
    h = (historiqueExercices()[x.e] || []).filter((z) => z.id !== sauf),
    l = h.filter((z) => z.c === 1).at(-1) || h.at(-1);
  if (E.u)
    return {
      k: 0,
      p: l ? 'Dernière fois : ' + l.s.map((s) => s.r + ' s').join(', ') : 'Tiens la position proprement',
    };
  const allege = (k) =>
    x.c < 1
      ? { k: rond(k * x.c), p: 'Semaine allégée : ' + Math.round((1 - x.c) * 100) + ' % de moins' }
      : null;
  if (!l) {
    const m = +reglagesMuscu().mx[E.ref] || 0;
    if (!E.ref || !m)
      return {
        k: E.mt === 'c' ? 0 : null,
        p:
          E.mt === 'c'
            ? 'Poids du corps. Garde ' + x.rir + ' reps en réserve'
            : 'Première fois : trouve une charge qui te laisse ' + Math.max(2, x.rir) + ' reps en réserve',
      };
    const k = (m * E.part * (E.part === 1 ? 0.97 : 0.88)) / (1 + (x.hi + x.rir) / 30);
    return (
      allege(k) || {
        k: rond(k),
        p: E.part === 1 ? 'Calculé depuis ton maxi' : 'Estimé depuis ton maxi, ajuste si besoin',
      }
    );
  }
  const kt = Math.max(...l.s.map((s) => s.k)),
    S = l.s.filter((s) => s.k >= kt - 0.01),
    min = Math.min(...S.map((s) => s.r)),
    vieux = ecartJours(l.d, aujourdhui()) > 21;
  let k, p;
  if (vieux) {
    k = rond(kt * 0.9);
    p = 'Reprise après ' + Math.round(ecartJours(l.d, aujourdhui()) / 7) + ' semaines : 10 % de moins';
  } else if (Math.abs(l.hi - x.hi) > 2) {
    const m = Math.max(...S.map((s) => maxiEstime(s.k, s.r + Math.min(2, l.rir))));
    k = E.mt === 'c' && !kt ? 0 : Math.min(rond(m / (1 + (x.hi + x.rir) / 30)), kt * 1.25);
    p = 'Nouvelle fourchette de reps, recalculé depuis ta dernière séance';
  } else if (l.s.length >= l.n && min >= l.hi && l.c === 1) {
    k = E.mt === 'c' && min < l.hi + 2 && !kt ? 0 : kt + E.pas;
    p =
      k > kt
        ? '+' + kilos(E.pas) + ' kg : tu as réussi toutes tes séries'
        : 'Vise ' + (l.hi + 2) + " reps partout avant d'ajouter du poids";
  } else if (min < l.lo) {
    k = kt ? Math.min(rond(kt * 0.95), Math.max(0, kt - E.pas)) : 0;
    if (E.mt === 'b') k = Math.max(20, k);
    p = kt
      ? 'Un cran plus bas : certaines séries sont passées sous ' + l.lo + ' reps'
      : 'Prends un élastique ou une version plus facile si tu restes sous ' + l.lo + ' reps';
  } else {
    k = kt;
    p = "Même charge : gagne des reps jusqu'à " + l.hi + ' partout';
  }
  return allege(k) || { k, p };
}
const echauffement = (k) =>
  k < 40
    ? []
    : [[20, 8], [0.5, 5], [0.7, 3], ...(k >= 80 ? [[0.85, 1]] : [])]
        .map(([f, r]) => [f > 1 ? 20 : Math.max(20, Math.round((k * f) / 2.5) * 2.5), r])
        .filter(([v], i, l) => v < k && (!i || v > l[i - 1][0]));

/* --- construction d'une séance --- */
function schemaSeries(role, but, ph, debut, c) {
  let n, lo, hi, rir, rs;
  const it = /Intens|Spéc/.test(ph || '');
  if (but === 'force')
    [n, lo, hi, rir, rs] = {
      p: it ? [5, 2, 3, 1, 210] : [4, 4, 6, 2, 180],
      s: [3, 6, 8, 2, 120],
      a: [3, 8, 12, 2, 75],
    }[role];
  else if (but === 'muscle')
    [n, lo, hi, rir, rs] = {
      p: it ? [4, 5, 8, 1, 150] : [4, 6, 10, 2, 120],
      s: [3, 8, 12, 2, 90],
      a: [3, 10, 15, 1, 60],
    }[role];
  else [n, lo, hi, rir, rs] = { p: [3, 3, 5, 2, 150], s: [2, 6, 8, 2, 90], a: [2, 10, 12, 2, 60] }[role];
  if (debut) {
    rir = 3;
    if (role === 'p') [n, lo, hi, rs] = [3, 8, 10, 120];
  }
  if (c < 1) n = Math.max(2, n - 1);
  return { n, lo, hi, rir, rs, c };
}
const journeeDure = (l) =>
  l.some(
    (w) =>
      ['run', 'bike', 'autre', 'comp'].includes(w.s) &&
      (w.s === 'comp' || minutesSeance(w) >= 75 || w.e?.some((e) => e.p >= 88)),
  );
// lendemain : séances du jour suivant, pour ménager les jambes avant une grosse séance
// Ce qu'on ajoute quand il reste du temps, dans l'ordre
const COMPLEMENTS = {
  push: ['pec', 'triceps', 'epaule', 'tronc'],
  pull: ['tireV', 'biceps', 'arriere', 'tronc'],
  jambes: ['fente', 'ischio', 'mollet', 'tronc'],
  upper: ['pec', 'arriere', 'epaule', 'tronc'],
  fullA: ['triceps', 'biceps', 'arriere', 'mollet'],
  fullB: ['biceps', 'triceps', 'epaule', 'mollet'],
};
// `impose` : durée choisie par la personne, elle passe avant le réglage habituel
function construireMuscu(mt, d, place, lendemain, impose) {
  const M = reglagesMuscu(),
    ef = +M.ef || 0,
    // Le footing prend sa part du créneau, sans descendre sous 45 min d'exercices
    libre = place ? Math.max(Math.min(place, 45), place - 2 * ef) : 999,
    min = impose || Math.min(libre, +M.duree || 60),
    T = SEANCES_TYPES[mt] || SEANCES_TYPES.fullA,
    s = saison().find((z) => z.d === lundi(d)),
    leg = s && /Récup|Affûtage|Course|Jour J/.test(s.t),
    c = leg ? 0.9 : 1,
    eq = EQUIPEMENTS[M.mat] || EQUIPEMENTS.salle,
    pris = new Set(),
    dure = journeeDure(lendemain || journee(ajouterJours(d, 1)).w),
    H = historiqueExercices();
  let mot = '';
  const x = [];
  const ajouter = (mv, ro) => {
    const J = MOUVEMENTS_JAMBES.includes(mv);
    if (J && M.jam === 'non') return;
    const T_ = LISTE_EXERCICES.map((z) => EXERCICES[z[0]]).filter((z) => z.mv === mv && !pris.has(z.id)),
      L = M.mat === 'salle' ? T_ : [...eq].flatMap((q) => T_.filter((z) => z.mt === q));
    if (!L.length) return;
    if (M.mat === 'salle' && mv === 'charniere' && ro === 's')
      L.sort((a, b) => (b.id === 'rdl') - (a.id === 'rdl'));
    // garde l'exercice que la personne fait déjà pour ce mouvement
    const hab = L.filter((z) => H[z.id]).sort((a, b) => (H[a.id].at(-1).d < H[b.id].at(-1).d ? 1 : -1))[0],
      E = hab || L[0];
    pris.add(E.id);
    const z = schemaSeries(ro, M.but, s?.ph, config.gen.niveau === 'débutant', c);
    if (E.u) {
      z.lo = 30;
      z.hi = 45;
      z.rs = 45;
    } else if (E.mt === 'c' && ro !== 'a') {
      z.lo = Math.max(5, z.lo);
      z.hi = Math.max(10, z.hi);
    }
    if (J && (dure || M.jam === 'leger')) {
      if (ro === 'a') return;
      z.n = 2;
      z.lo = 6;
      z.hi = 8;
      z.rir = 4;
      z.c = Math.min(z.c, 0.8);
      if (dure) mot = 'Jambes allégées : grosse séance demain.';
    }
    x.push({ e: E.id, ...z });
  };
  for (const [mv, ro] of T.slice(1)) ajouter(mv, ro);
  // Il reste du temps : d'abord d'autres exercices, puis des séries en plus
  const cible = Math.max(30, min * (leg && !impose ? 0.75 : 1));
  // Trop long : on retire les derniers exercices, puis des séries, en gardant une vraie séance
  while (dureeMuscu(x) > cible + (leg ? 3 : 0)) {
    const plein = x.reduce((a, o) => (o.n > a.n ? o : a), x[0]);
    if (x.length > 3) x.pop();
    else if (plein.n > 2) plein.n--;
    else if (x.length > 2) x.pop();
    else break;
  }
  for (const mv of [...(COMPLEMENTS[mt] || []), 'epaule', 'biceps', 'triceps', 'arriere', 'pec', 'tireV']) {
    if (dureeMuscu(x) > cible - 5 || x.length >= 8) break;
    const n = x.length;
    ajouter(mv, 'a');
    if (x.length > n && dureeMuscu(x) > cible) x.pop();
  }
  for (let tour = 0; tour < 2 && !leg; tour++)
    for (const o of x) {
      if (dureeMuscu(x) > cible - 5) break;
      if (o.c < 1 || o.n >= 5) continue;
      o.n++;
      if (dureeMuscu(x) > cible) o.n--;
    }
  return {
    s: 'force',
    mt,
    t: T[0] + (leg ? ' allégée' : ''),
    x,
    e: [],
    m: dureeMuscu(x),
    ...(ef ? { ef } : {}),
    o: [
      mot,
      leg ? 'Semaine légère : moins de séries et de charge, la récup fait le travail.' : '',
      "Repars quand tu te sens prêt, FC sous 120 bpm environ. Pendant les séries, 120-150 bpm est normal.\nDouleur vive ou qui monte : arrête l'exercice.",
    ]
      .filter(Boolean)
      .join('\n'),
  };
}
function rotationMuscu() {
  const n = config.gen.force || 1,
    M = reglagesMuscu();
  let k = M.split;
  if (k === 'auto')
    k =
      n <= 2 || (config.gen.niveau === 'débutant' && n === 3)
        ? 'full'
        : n === 3
          ? 'ppl'
          : n === 4
            ? 'ul'
            : 'ppl';
  let R = ROTATIONS[k] || ROTATIONS.full;
  if (M.jam === 'non') {
    R = R.map((z) => (/full|jambes/.test(z) ? 'upper' : z));
    if (k === 'full' || k === 'ul') R = ['push', 'pull'];
    if (n === 1) R = ['upper'];
  } else if (n === 1) R = k === 'full' || k === 'ul' ? ['fullA', 'fullB'] : R;
  return R;
}
const indiceSuivant = (R, av) => {
  const l = [...Object.values(seances), ...(av || [])]
    .filter((w) => w.s === 'force' && !w.rt && w.mt && R.includes(w.mt))
    .sort((a, b) => (a.d < b.d ? -1 : 1))
    .at(-1);
  return l ? (R.indexOf(l.mt) + 1) % R.length : 0;
};
// Donne un contenu à chaque séance de muscu d'un plan
function remplirMuscu(l) {
  const R = rotationMuscu(),
    bornes = l.map((w) => w.d).sort(),
    av = Object.values(seances).filter((w) => !w.rt && w.d < (bornes[0] || ''));
  const p = av
    .filter((w) => w.mt && R.includes(w.mt))
    .sort((a, b) => (a.d < b.d ? -1 : 1))
    .at(-1);
  let i = p ? (R.indexOf(p.mt) + 1) % R.length : 0;
  // Les jambes n'ont pas d'intérêt la veille d'une grosse séance : on les reporte à la muscu suivante
  let reporte = false;
  const choisir = (d) => {
    const dure = journeeDure(l.filter((z) => z.d === ajouterJours(d, 1)));
    if (reporte && !dure) {
      reporte = false;
      return 'jambes';
    }
    let k = R[i++ % R.length];
    if (k === 'jambes' && dure && R.length > 1) {
      reporte = true;
      k = R[i++ % R.length];
    }
    return k;
  };
  return l
    .sort((a, b) => (a.d < b.d ? -1 : 1))
    .map((w) => {
      if (w.s !== 'force' || w.x?.length) return w;
      const autres = l.filter((z) => z.d === w.d && z !== w).reduce((a, z) => a + minutesSeance(z), 0),
        b = construireMuscu(
          choisir(w.d),
          w.d,
          Math.max(25, minutesLibres(w.d) - autres || w.m),
          l.filter((z) => z.d === ajouterJours(w.d, 1)),
        );
      return { ...w, ...b, d: w.d };
    });
}
const uniquementMuscu = () =>
  config.gen.force > 0 && config.dispo.every((x) => x.s.every((s) => s === 'force'));
// Uniquement de la muscu : tout se calcule ici, sans IA
function planMuscu(sem) {
  const l = [],
    T = aujourdhui();
  for (const s of sem) {
    let J = [0, 1, 2, 3, 4, 5, 6].filter(
        (j) =>
          minutesLibres(ajouterJours(s.d, j)) >= 25 &&
          ajouterJours(s.d, j) >= T &&
          !(ajouterJours(s.d, j) === T && journee(T).a.length),
      ),
      n = Math.max(
        0,
        Math.min(
          config.gen.force -
            Object.values(seances).filter((w) => w.rt && w.s === 'force' && lundi(w.d) === s.d).length,
          J.length,
        ),
      ),
      best = null;
    const go = (i, c) => {
      if (c.length === n) {
        let g = 9;
        for (let k = 0; k < n; k++) g = Math.min(g, n > 1 ? (c[(k + 1) % n] - c[k] + 7) % 7 : 7);
        const v = g * 100 + c.reduce((a, j) => a + config.dispo[j].m, 0) / 100;
        if (!best || v > best.v) best = { v, c: [...c] };
        return;
      }
      for (let k = i; k < J.length; k++) go(k + 1, [...c, J[k]]);
    };
    go(0, []);
    for (const j of best?.c || [])
      l.push({
        d: ajouterJours(s.d, j),
        s: 'force',
        t: 'Muscu',
        m: minutesLibres(ajouterJours(s.d, j)),
        e: [],
        o: '',
      });
  }
  return remplirMuscu(l);
}

/* --- séance guidée --- */
let live = null,
  horloge = null,
  contexteAudio = null,
  verrouEcran = null;
const ecranSeance = () => $('live');
const minuteSeconde = (s) => Math.floor(s / 60) + ':' + deuxChiffres(Math.max(0, Math.round(s % 60)));
function demarrerSeance(id) {
  let w = seances[id];
  if (!w?.x?.length) return;
  dialogue.close();
  const T = aujourdhui();
  if (w.d !== T && !w.fait && !w.deb) w = { ...w, d: T };
  live = { id, deb: w.deb || Date.now(), x: structuredClone(w.x), repos: null, ouv: 0 };
  for (const x of live.x) {
    const c = chargeConseillee(x, id);
    x.p = c.p;
    x.kc = c.k;
    x.v ??= [...Array(Math.max(x.n, x.f?.length || 0))].map((_, i) =>
      x.f?.[i] ? { ...x.f[i], ok: 1 } : { k: c.k, r: x.hi },
    );
  }
  live.ouv = Math.max(
    0,
    live.x.findIndex((x) => x.v.some((s) => !s.ok)),
  );
  if (!w.deb && !w.fait) {
    seances[id] = { ...w, deb: live.deb };
    recalculer();
    ecrire([['w/' + id, seances[id]]]).catch(() => {});
  }
  ecranSeance().hidden = false;
  document.body.style.overflow = 'hidden';
  dessinerSeance();
  ecranSeance().scrollTop = 0;
  clearInterval(horloge);
  horloge = setInterval(rafraichirHorloge, 250);
  garderEcran();
}
async function garderEcran() {
  try {
    verrouEcran = await navigator.wakeLock?.request('screen');
  } catch {}
}
function fermerSeance() {
  live = null;
  clearInterval(horloge);
  verrouEcran?.release?.().catch(() => {});
  verrouEcran = null;
  ecranSeance().hidden = true;
  ecranSeance().classList.remove('ck');
  etapeCockpit = '';
  document.body.style.overflow = '';
  afficher();
}
const nettoie = (x) => {
  const { v, p, kc, ...o } = x;
  o.f = v.map((s) => (s.ok ? { k: +s.k || 0, r: +s.r || 0 } : null));
  while (o.f.length && !o.f.at(-1)) o.f.pop();
  o.n = Math.max(1, v.length);
  return o;
};
let minuteurSauvegarde;
function sauverSeance(vite) {
  clearTimeout(minuteurSauvegarde);
  const id = live.id,
    x = live.x.map(nettoie);
  seances[id] = { ...seances[id], x };
  recalculer();
  const go = () => {
    if (seances[id]) ecrire([['w/' + id, seances[id]]]).catch(() => {});
  };
  vite ? go() : (minuteurSauvegarde = setTimeout(go, 500));
}
function rafraichirHorloge() {
  if (!live) return;
  const t = $('l-t');
  if (t) t.textContent = minuteSeconde((Date.now() - live.deb) / 1000);
  if (enCockpit()) return horlogeCockpit();
  const r = live.repos,
    b = $('l-r');
  if (!r || !b) return;
  const q = (r.fin - Date.now()) / 1000;
  if (q <= 0) {
    if (!r.fini) {
      r.fini = 1;
      bip();
    }
    b.classList.add('z');
    $('l-rt').textContent = "C'est reparti";
    $('l-rb').style.width = '100%';
    if (q < -20) {
      live.repos = null;
      b.hidden = true;
    }
  } else {
    $('l-rt').textContent = minuteSeconde(Math.ceil(q));
    $('l-rb').style.width = (1 - q / r.d) * 100 + '%';
  }
}
function bip() {
  try {
    for (const [i, f] of [
      [0, 660],
      [0.18, 880],
    ]) {
      const o = contexteAudio.createOscillator(),
        g = contexteAudio.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.25, contexteAudio.currentTime + i);
      g.gain.exponentialRampToValueAtTime(0.001, contexteAudio.currentTime + i + 0.16);
      o.connect(g).connect(contexteAudio.destination);
      o.start(contexteAudio.currentTime + i);
      o.stop(contexteAudio.currentTime + i + 0.17);
    }
  } catch {}
  navigator.vibrate?.([120, 60, 120]);
}
const exercicesPour = (mv, moi) => {
    const eq = EQUIPEMENTS[reglagesMuscu().mat];
    return LISTE_EXERCICES.map((z) => EXERCICES[z[0]]).filter(
      (z) => (!mv || z.mv === mv) && z.id !== moi && eq.includes(z.mt),
    );
  },
  optionsExercices = () =>
    Object.entries(MOUVEMENTS)
      .map(([k, l]) => {
        const o = exercicesPour(k);
        return o.length
          ? `<optgroup label="${l}">${o.map((z) => `<option value="${z.id}">${z.n}</option>`).join('')}</optgroup>`
          : '';
      })
      .join('');
const fourchette = (x) => (x.lo === x.hi ? x.hi : x.lo + ' à ' + x.hi) + (EXERCICES[x.e].u ? ' s' : ' reps'),
  unite = (E) => (E.mt === 'c' ? 'kg lest' : E.mt === 'h' ? 'kg / haltère' : 'kg');
const carteFooting = (L, k) => {
  const w = seances[L.id],
    ok = w.efv?.[k];
  return w.ef
    ? `<section class="lx lef ${ok ? 'f' : ''}"><button class="lt" data-a="lef" data-x="${k}" aria-pressed="${!!ok}"><span class="ln">${ok ? signe('coche') : icone('run')}</span><span><b>Footing facile, ${w.ef} min</b><span>${ok ? 'Fait' : echapper(cibleEtape('run', EF_MUSCU)) + '. Touche quand c’est fait.'}</span></span></button></section>`
    : '';
};
function dessinerSeance() {
  if (enCockpit()) return dessinerCockpit();
  const L = live,
    fa = L.x.reduce((a, x) => a + x.v.filter((s) => s.ok).length, 0),
    to = L.x.reduce((a, x) => a + x.v.length, 0),
    y = ecranSeance().scrollTop;
  ecranSeance().innerHTML = `<div class="lh"><div class="in"><button class="x" data-a="lquit" aria-label="Mettre en pause et fermer">${signe('gauche')}</button><div><b>${echapper(seances[L.id].t)}</b><span><i id="l-t"></i> · ${fa}\u00a0/\u00a0${to}</span></div><button class="ecr" data-a="ckretour" aria-label="Revenir au cockpit">${icone('cadran')}</button><button class="go" data-a="lfin">Terminer</button></div><div class="pro"><i style="width:${to ? (fa / to) * 100 : 0}%"></i></div></div>
 <div class="in lb">${carteFooting(L, 0)}<div data-tri="seance">${L.x
   .map((x, i) => {
     const E = EXERCICES[x.e],
       ok = x.v.every((s) => s.ok),
       o = L.ouv === i,
       ec = x.kc && E.mt === 'b' && x.rs >= 90 ? echauffement(x.kc) : [];
     return `<section data-rang="${i}" class="lx ${o ? 'o' : ''} ${ok ? 'f' : ''}"><button class="lt" data-a="louv" data-x="${i}" aria-expanded="${o}"><span class="ln">${ok ? signe('coche') : i + 1}</span><span><b>${E.n}</b><span>${x.v.length} × ${fourchette(x)}${x.kc ? ', ' + kilos(x.kc) + ' ' + unite(E) : ''}</span></span></button>${
       o
         ? `<div class="lc"><p class="note">${echapper(x.p)}${E.u || /en réserve/.test(x.p) ? '' : '. Garde ' + x.rir + ' rep' + (x.rir > 1 ? 's' : '') + ' en réserve'}.</p>${ec.length ? `<p class="sm mut" style="margin-top:10px">Échauffement : ${ec.map(([k, r]) => kilos(k) + ' kg × ' + r).join(', ')}</p>` : ''}
 ${x.v.map((s, j) => `<div class="ls ${s.ok ? 'ok' : ''}"><span class="n">${j + 1}</span>${E.u ? '<span></span>' : champPas(i, j, 'k', s.k, E.pas, unite(E))}${champPas(i, j, 'r', s.r, E.u ? 5 : 1, E.u ? 's' : 'reps')}<button class="v" data-a="lok" data-x="${i}|${j}" aria-label="Valider la série ${j + 1}" aria-pressed="${!!s.ok}">${signe('coche')}</button></div>`).join('')}
 <div class="act"><button data-a="lplus" data-x="${i}">+ Série</button>${x.v.length > 1 && !x.v.at(-1).ok ? `<button data-a="lmoins" data-x="${i}">− Série</button>` : ''}<label class="lsel">Changer<select id="lch${i}" data-c="lch" data-i="${i}" aria-label="Remplacer ${E.n}"><option value="">Remplacer par…</option>${exercicesPour(
   E.mv,
   E.id,
 )
   .map((z) => `<option value="${z.id}">${z.n}</option>`)
   .join('')}<option value="-">Retirer l'exercice</option></select></label></div></div>`
         : ''
     }</section>`;
   })
   .join('')}</div>
 <label class="lsel gr">+ Ajouter un exercice<select id="ladd" data-c="ladd" aria-label="Ajouter un exercice"><option value="">Choisir…</option>${optionsExercices()}</select></label>${carteFooting(L, 1)}</div>
 <div class="lr" id="l-r" ${L.repos ? '' : 'hidden'}><i id="l-rb"></i><button data-a="lrep" data-x="-15">−15</button><div><span>Repos</span><b id="l-rt"></b></div><button data-a="lrep" data-x="15">+15</button><button data-a="lrep" data-x="0">Passer</button></div>`;
  ecranSeance().scrollTop = y;
  rafraichirHorloge();
}
const champPas = (i, j, k, v, p, u) =>
  `<span class="pa"><button data-a="lpas" data-x="${i}|${j}|${k}|${-p}" aria-label="Moins">${signe('moins')}</button><label><input id="l${i}-${j}${k}" data-c="lval" data-x="${i}|${j}|${k}" type="text" inputmode="decimal" value="${v == null ? '' : kilos(v)}" placeholder="?"><span>${u}</span></label><button data-a="lpas" data-x="${i}|${j}|${k}|${p}" aria-label="Plus">${signe('plus')}</button></span>`;
function reglerSerie(i, j, k, v) {
  const x = live.x[i];
  v = k === 'r' ? Math.round(borner(v, 0, 600)) : borner(v, 0, 600);
  x.v[j][k] = v;
  for (let q = j + 1; q < x.v.length; q++) if (!x.v[q].ok && k === 'k') x.v[q].k = v;
  if (x.v[j].ok) sauverSeance();
}
const meilleurMaxi = (e, sauf) =>
  Math.max(
    0,
    ...(historiqueExercices()[e] || [])
      .filter((z) => z.id !== sauf)
      .flatMap((z) => z.s.map((s) => maxiEstime(s.k, s.r))),
  );
function terminerSeance() {
  const id = live.id,
    f = live.x.map(nettoie),
    n = f.reduce((a, x) => a + x.f.filter(Boolean).length, 0);
  if (!n) {
    ecranSeance()
      .querySelector('.lb')
      .insertAdjacentHTML(
        'afterbegin',
        '<p class="note" role="alert" style="margin-bottom:12px">Valide au moins une série avant de terminer.</p>',
      );
    ecranSeance().scrollTop = 0;
    return;
  }
  clearTimeout(minuteurSauvegarde);
  const R = [];
  for (const x of f) {
    const E = EXERCICES[x.e],
      s = x.f.filter((s) => s && s.r),
      b = Math.max(0, ...s.map((s) => maxiEstime(s.k, s.r))),
      a = meilleurMaxi(x.e, id);
    if (E.u || !b || !a || b <= a * 1.002) continue;
    const t = s.find((s) => maxiEstime(s.k, s.r) === b);
    R.push({ n: E.n, k: t.k, r: t.r, b, a });
  }
  const ton = f.reduce(
      (a, x) =>
        a +
        x.f.reduce(
          (q, s) =>
            q +
            (s
              ? s.k * s.r * (EXERCICES[x.e].mt === 'h' && !/goblet|dbrow|pullover|^ext/.test(x.e) ? 2 : 1)
              : 0),
          0,
        ),
      0,
    ),
    m = borner(Math.round((Date.now() - live.deb) / 60000), 5, 240),
    footing = (+seances[id].ef || 0) * (seances[id].efv || []).filter(Boolean).length,
    w = {
      ...seances[id],
      x: f.filter((x) => x.f.length),
      fait: { m, t: Math.round(chargeMuscu(m, footing)) },
    };
  delete w.deb;
  delete w.efv;
  seances[id] = w;
  recalculer();
  ecrire([['w/' + id, w]]).catch(() => {});
  live.repos = null;
  live.vue = 'liste';
  ecranSeance().classList.remove('ck');
  clearInterval(horloge);
  ecranSeance().innerHTML = `<div class="in lfi"><h1>${R.length ? (R.length > 1 ? R.length + ' records battus' : 'Record battu') : 'Séance terminée'}</h1><div class="trio"><div><div class="big">${m}</div><span>minutes</span></div><div><div class="big">${n}</div><span>séries</span></div>${ton ? `<div><div class="big">${kilos(Math.round(ton / 100) / 10)}</div><span>tonnes soulevées</span></div>` : ''}</div>
 ${R.map((r) => `<div class="rec">${`<svg viewBox="0 0 60 44" aria-hidden="true">${colonne(4, 42, 13, 12, 6, 12, 36)}${colonne(20, 42, 13, 22, 6, 12, 36)}${colonne(36, 42, 13, 34, 6, 12, 36)}</svg>`}<div><b>${r.n}</b><span>${kilos(r.k)} kg × ${r.r}, soit un maxi estimé à ${kilos(Math.round(r.b * 2) / 2)} kg (avant : ${kilos(Math.round(r.a * 2) / 2)})</span></div></div>`).join('')}
 <h2 style="margin:26px 0 10px">C'était dur ?</h2><p class="sm mut" style="margin-bottom:8px">De 1 facile à 10 maximal</p><div class="rpe">${[...Array(10)].map((_, i) => `<button data-a="lrpe" data-x="${i + 1}">${i + 1}</button>`).join('')}</div><div class="act" style="margin-top:24px"><button class="go gros" data-a="lferme">Terminé</button></div></div>`;
  ecranSeance().scrollTop = 0;
  animerFin(R.length);
}

/* --- affichages dans l'appli --- */
const chargeLisible = (x, id) => {
  const E = EXERCICES[x.e],
    c = chargeConseillee(x, id);
  return c.k ? kilos(c.k) + ' ' + unite(E) : E.mt === 'c' ? (E.u ? '' : 'poids du corps') : 'à trouver';
};
const ligneFooting = (w, quand) =>
  w.ef
    ? `<div class="ep"><i style="background:var(--z2)"></i><div><b>Footing facile ${quand}</b><br><span class="mut sm">${echapper(cibleEtape('run', EF_MUSCU))}</span></div><em>${w.ef} min</em></div>`
    : '';
function listeExercices(w) {
  const l = w.x
    .map((x) => {
      const E = EXERCICES[x.e],
        f = (x.f || []).filter(Boolean);
      return `<div class="ep"><i style="background:var(--force)"></i><div><b>${E.n}</b><br><span class="mut sm">${f.length ? f.map((s) => (E.u ? s.r + ' s' : (s.k ? kilos(s.k) + ' × ' : '') + s.r)).join(' · ') : w.fait ? 'non fait' : echapper(chargeConseillee(x, w.id).p)}</span></div><em>${f.length && w.fait ? f.length + ' séries' : x.n + ' × ' + (x.lo === x.hi ? x.hi : x.lo + '-' + x.hi) + (E.u ? ' s' : '') + `<br><span class="mut">${chargeLisible(x, w.id)}</span>`}</em></div>`;
    })
    .join('');
  return ligneFooting(w, 'au début') + l + ligneFooting(w, 'à la fin');
}
const MAXIS = {
  squat: 'Squat',
  bench: 'Développé couché',
  dead: 'Soulevé de terre',
  press: 'Développé militaire',
};
// Le maxi donné dans les réglages sert de départ, tes séries prennent le relais quand elles le dépassent
function blocMaxis() {
  const M = reglagesMuscu().mx,
    L = Object.entries(MAXIS)
      .map(([k, n]) => [n, +M[k] || 0, meilleurMaxi(k)])
      .filter(([, a, b]) => a || b);
  if (!L.length || !config.gen.force) return '';
  return `<section class="sec"><h2>Tes maxis</h2><div class="maxi">${L.map(([n, a, b]) => {
    const plus = Math.round((b - a) * 2) / 2;
    return `<div><span>${n}</span><b>${kilos(Math.round(Math.max(a, b) * 2) / 2)}<small> kg</small></b>${a && plus > 0 ? `<em>+${kilos(plus)} kg</em>` : ''}</div>`;
  }).join('')}</div></section>`;
}
let exerciceOuvert = '',
  tousExercices = false;
// Aux tractions, certains notent leur propre poids : ce n'est pas une charge
const sansLest = (E, k) => E.mt === 'c' && (!k || k >= 0.7 * (+config.p.poids || 75));
const serieLisible = (E, s) =>
  E.u ? s.r + ' s' : sansLest(E, s.k) ? s.r + ' reps' : `${kilos(s.k)}\u00a0kg\u00a0×\u00a0${s.r}`;
function ligneExercice(e, H) {
  const E = EXERCICES[e],
    S = H[e],
    der = S.at(-1),
    corps = E.u || der.s.every((s) => sansLest(E, s.k)),
    val = (z) => Math.max(...z.s.map((s) => (corps ? s.r : maxiEstime(s.k, s.r)))),
    P = S.map((z) => ({ d: z.d, v: val(z) })),
    mx = Math.max(...P.map((p) => p.v)),
    top = [...der.s].sort((a, b) => (corps ? b.r - a.r : maxiEstime(b.k, b.r) - maxiEstime(a.k, a.r)))[0],
    dv = Math.round((P.at(-1).v - P[0].v) * 2) / 2,
    o = exerciceOuvert === e,
    Q = P.slice(-12),
    lo = Math.min(...Q.map((p) => p.v)) * 0.85,
    pas = 320 / Math.max(6, Q.length),
    l_ = Math.min(40, (300 / Q.length) * 0.8);
  return `<div class="xo"><button data-a="exo" data-x="${e}" aria-expanded="${o}"><span><b>${E.n}</b><small>${serieLisible(E, top)}, ${dateLisible(der.d, { day: 'numeric', month: 'short' })}</small></span><span class="v"><b>${corps ? mx : kilos(Math.round(mx * 2) / 2)}<small> ${E.u ? 's' : corps ? 'reps' : 'kg'}</small></b>${P.length > 1 && dv ? `<em class="${dv > 0 ? 'ok' : ''}">${dv > 0 ? '+' : '−'}${kilos(Math.abs(dv))}</em>` : ''}</span></button>${
    o
      ? `<div>${
          Q.length > 1
            ? `<svg viewBox="0 0 340 150" class="gfo" role="img" aria-label="${E.n}, ${Q.length} dernières séances">${Q.map(
                (p, i) =>
                  colonne(
                    6 + i * pas,
                    128,
                    l_,
                    Math.max(8, ((p.v - lo) / Math.max(1, mx - lo)) * 100),
                    8,
                    15,
                    105,
                  ) +
                  (i === 0 || i === Q.length - 1
                    ? `<text x="${6 + i * pas + l_ / 2}" y="146" text-anchor="middle" font-size="12" fill="var(--mut)">${dateLisible(p.d, { day: 'numeric', month: 'short' })}</text>`
                    : ''),
              ).join('')}</svg>`
            : ''
        }<p class="mut">Dernière fois : ${der.s.map((s) => serieLisible(E, s)).join(', ')}.</p></div>`
      : ''
  }</div>`;
}
function vueForce() {
  const H = historiqueExercices(),
    L = Object.keys(H).sort((a, b) => (H[a].at(-1).d < H[b].at(-1).d ? 1 : H[b].length - H[a].length));
  if (!L.length) return '';
  const lu = lundi(aujourdhui()),
    G = {},
    prendre = reglagesMuscu().but === 'muscle',
    repere = prendre ? 20 : 10;
  for (const e in H)
    for (const z of H[e]) if (z.d >= lu) G[EXERCICES[e].g] = (G[EXERCICES[e].g] || 0) + z.s.length;
  const muscles = Object.keys(GROUPES).filter((g) => G[g]);
  return `<section class="sec"><h2>Tes exercices</h2><div class="grp">${(tousExercices ? L : L.slice(0, 5)).map((e) => ligneExercice(e, H)).join('')}</div>${L.length > 5 ? `<button class="nu" data-a="exos">${tousExercices ? 'Réduire' : `Voir les ${L.length} exercices`}</button>` : ''}
 ${
   muscles.length
     ? `<h3 style="margin:26px 0 8px">Séries par muscle, cette semaine</h3>${muscles.map((g) => `<div class="lig"><span>${GROUPES[g]}</span><div><u style="width:${Math.min(100, (G[g] / repere) * 100)}%;background:var(--force)"></u></div><em>${G[g]}</em></div>`).join('')}`
     : ''
 }</section>`;
}
Object.assign(ACTIONS, {
  exo: (e) => {
    exerciceOuvert = exerciceOuvert === e ? '' : e;
    afficher();
  },
  exos: () => {
    tousExercices = !tousExercices;
    afficher();
  },
  lgo: (x) => {
    contexteAudio ??= new (window.AudioContext || window.webkitAudioContext)();
    contexteAudio.resume?.();
    demarrerSeance(x || ouverte);
  },
  lquit: () => {
    const n = live.x.some((x) => x.v.some((s) => s.ok));
    sauverSeance();
    if (!n) {
      clearTimeout(minuteurSauvegarde);
      const w = { ...seances[live.id] };
      delete w.deb;
      seances[live.id] = w;
      ecrire([['w/' + live.id, w]]).catch(() => {});
    }
    fermerSeance();
    if (n) bulle("Séance en pause, elle t'attend dans Aujourd'hui");
  },
  lfin: () => terminerSeance(),
  lferme: () => fermerSeance(),
  lef: (k) => {
    const v = [...(seances[live.id].efv || [0, 0])];
    v[k] = v[k] ? 0 : 1;
    seances[live.id] = { ...seances[live.id], efv: v };
    ecrire([['w/' + live.id, seances[live.id]]]).catch(() => {});
    dessinerSeance();
  },
  lrpe: (x, b) => {
    seances[live.id] = { ...seances[live.id], rpe: +x };
    ecrire([['w/' + live.id, seances[live.id]]]).catch(() => {});
    b.parentElement.querySelectorAll('button').forEach((q) => q.classList.toggle('on', q === b));
  },
  louv: (x) => {
    live.ouv = live.ouv === +x ? -1 : +x;
    dessinerSeance();
  },
  lplus: (x) => {
    const v = live.x[x].v,
      l = v.at(-1);
    v.push({ k: l?.k, r: l?.r ?? live.x[x].hi });
    dessinerSeance();
  },
  lmoins: (x) => {
    live.x[x].v.pop();
    dessinerSeance();
  },
  lpas: (x) => {
    const [i, j, k, d] = x.split('|'),
      v = live.x[i].v[j][k];
    reglerSerie(+i, +j, k, v == null ? (+d > 0 ? (EXERCICES[live.x[i].e].mt === 'b' ? 20 : +d) : 0) : v + +d);
    dessinerSeance();
  },
  lok: (x) => {
    const [i, j] = x.split('|').map(Number),
      X = live.x[i],
      s = X.v[j];
    if (!s.ok && s.k == null && !EXERCICES[X.e].u) {
      $('l' + i + '-' + j + 'k')?.focus();
      return;
    }
    s.ok = s.ok ? 0 : 1;
    live.derniere = s.ok ? { i, j } : null;
    sauverSeance(1);
    if (s.ok) {
      const reste = live.x.some((q) => q.v.some((z) => !z.ok));
      live.repos = reste ? { d: X.rs, fin: Date.now() + X.rs * 1000 } : null;
      if (X.v.every((z) => z.ok)) {
        const n = live.x.findIndex((q, k) => k > i && q.v.some((z) => !z.ok)),
          m = n < 0 ? live.x.findIndex((q) => q.v.some((z) => !z.ok)) : n;
        live.ouv = m;
      }
    }
    dessinerSeance();
    if (s.ok)
      animerSerie(
        i,
        j,
        X.v.every((z) => z.ok),
      );
    if (s.ok && live.ouv !== i) ecranSeance().querySelector('.lx.o')?.scrollIntoView({ block: 'center' });
  },
  lrep: (x) => {
    if (!live.repos) return;
    if (+x) {
      live.repos.fin += x * 1000;
      live.repos.d = Math.max(5, live.repos.d + +x);
      live.repos.fini = 0;
      if (enCockpit()) return rafraichirHorloge();
      $('l-r').classList.remove('z');
      rafraichirHorloge();
    } else {
      live.repos = null;
      if (enCockpit()) return dessinerSeance();
      $('l-r').hidden = true;
    }
  },
  guider: () => {
    const id = ouverte,
      w = seances[id],
      b = construireMuscu(
        rotationMuscu()[indiceSuivant(rotationMuscu())],
        w.d,
        Math.max(30, minutesSeance(w)),
      );
    appliquerSeances([[id, { ...w, ...b, d: w.d, id }]], 'Séance guidée prête');
    ouvrirFiche(id);
  },
  muprevu: () => {
    const l = Object.entries(seances)
        .filter(([, w]) => w.s === 'force' && !w.rt && !w.x && !w.fait && w.d >= aujourdhui())
        .map(([id, w]) => ({ ...w, id })),
      g = remplirMuscu(l);
    appliquerSeances(
      g.map((w) => [w.id, w]),
      g.length + ' séance' + (g.length > 1 ? 's' : '') + ' en mode guidé',
    );
  },
  xsup: (x) => {
    edition.w.x.splice(+x, 1);
    edition.ouvEx = null;
    edition.w.m = dureeMuscu(edition.w.x);
    dessinerEditeur();
  },
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && live) {
    garderEcran();
    rafraichirHorloge();
  }
});
document.addEventListener('change', (e) => {
  const t = e.target,
    d = t.dataset,
    v = t.value;
  switch (d.c) {
    case 'lval': {
      const [i, j, k] = d.x.split('|'),
        n = parseFloat(v.replace(',', '.'));
      if (n >= 0) reglerSerie(+i, +j, k, n);
      dessinerSeance();
      break;
    }
    case 'lch': {
      const i = +d.i;
      if (v === '-') {
        if (live.x.length > 1) live.x.splice(i, 1);
        live.ouv = Math.min(i, live.x.length - 1);
      } else if (v) {
        const x = live.x[i];
        x.e = v;
        delete x.f;
        const E = EXERCICES[v];
        if (E.u) {
          x.lo = 30;
          x.hi = 45;
        }
        const c = chargeConseillee(x, live.id);
        x.p = c.p;
        x.kc = c.k;
        x.v = x.v.map(() => ({ k: c.k, r: x.hi }));
      }
      sauverSeance();
      dessinerSeance();
      break;
    }
    case 'ladd':
      if (v) {
        const E = EXERCICES[v],
          x = { e: v, ...schemaSeries('a', reglagesMuscu().but, '', false, 1) };
        if (E.u) {
          x.lo = 30;
          x.hi = 45;
          x.rs = 45;
        }
        const c = chargeConseillee(x, live.id);
        x.p = c.p;
        x.kc = c.k;
        x.v = [...Array(x.n)].map(() => ({ k: c.k, r: x.hi }));
        live.x.push(x);
        live.ouv = live.x.length - 1;
        dessinerSeance();
      }
      break;
    case 'mu':
      majConfig((c) => {
        c.mu = { ...reglagesMuscu(), [d.k]: d.k === 'duree' || d.k === 'ef' ? +v : v };
      });
      break;
    case 'mx': {
      const n = v === '' ? '' : +v.replace(',', '.');
      if (n !== '' && !(n >= 10 && n <= 500)) {
        bulle('Un maxi se situe entre 10 et 500 kg');
        t.value = reglagesMuscu().mx[d.k];
        break;
      }
      majConfig((c) => {
        const M = reglagesMuscu();
        c.mu = { ...M, mx: { ...M.mx, [d.k]: n } };
      });
      break;
    }
    case 'xadd':
      if (v) {
        const x = { e: v, ...schemaSeries('a', reglagesMuscu().but, '', false, 1) };
        if (EXERCICES[v].u) {
          x.lo = 30;
          x.hi = 45;
          x.rs = 45;
        }
        edition.w.x = [...(edition.w.x || []), x];
        edition.w.m = dureeMuscu(edition.w.x);
        dessinerEditeur();
      }
      break;
  }
});
