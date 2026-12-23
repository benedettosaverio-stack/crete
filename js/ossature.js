// Ossature d'une prépa : quels jours, quel type de séance, quelle durée, quelles étapes.
// Tout est calculé ici ; l'IA ne fait ensuite que personnaliser (voir coach.js).

const arrondi5 = (m) => Math.round(m / 5) * 5;
const PART_LONGUE = { 1: 1, 2: 0.58, 3: 0.44, 4: 0.36, 5: 0.32, 6: 0.28 },
  MAX_LONGUE = {
    '10k': 85,
    semi: 125,
    marathon: 165,
    trail: 210,
    sprint: 70,
    olympique: 90,
    70.3: 125,
    ironman: 160,
    hyrox: 80,
  },
  // Allure de course de l'objectif, en % de la vitesse seuil
  ALLURE_OBJECTIF = {
    '10k': 101,
    semi: 93,
    marathon: 86,
    trail: 84,
    70.3: 85,
    ironman: 78,
    olympique: 96,
    sprint: 101,
  };

const combinaisons = (l, k) =>
  k === 0 ? [[]] : l.flatMap((x, i) => combinaisons(l.slice(i + 1), k - 1).map((c) => [x, ...c]));

/* Choisit les jours d'une semaine. Une muscu ne partage son jour avec une course que s'il n'y a
   pas d'autre place et si les deux tiennent en entier : elle n'est jamais raccourcie pour rentrer. */
function placerSemaine(s, avecCourse = true, derniereLongue = 0) {
  // En fin de journée, on ne place plus rien pour le jour même
  const T = new Date().getHours() >= 17 ? ajouterJours(aujourdhui(), 1) : aujourdhui(),
    course = config.goals.find((g) => estDate(g.d) && lundi(g.d) === s.d),
    routinesDe = (sp) =>
      [0, 1, 2, 3, 4, 5, 6].flatMap((j) => journee(ajouterJours(s.d, j)).w).filter((w) => w.rt && w.s === sp)
        .length,
    J = [0, 1, 2, 3, 4, 5, 6]
      .map((j) => ({ j, d: ajouterJours(s.d, j), sp: config.dispo[j].s }))
      .map((x) => ({ ...x, m: minutesLibres(x.d) }))
      .filter((x) => x.d >= T && !(x.d === T && journee(T).a.length > 0) && x.m >= 25)
      .filter((x) => !course || ecartJours(x.d, course.d) > 1),
    entiers = [0, 1, 2, 3, 4, 5, 6].filter((j) => ajouterJours(s.d, j) >= T).length,
    part = (n) => (n > 0 ? Math.max(1, Math.round((n * entiers) / 7)) : 0),
    dM = +reglagesMuscu().duree || 60,
    Jc = avecCourse ? J.filter((x) => x.sp.includes('run')) : [],
    Jf = J.filter((x) => x.sp.includes('force')),
    voulues = config.gen.courses || (s.h < 3 ? 2 : s.h < 5 ? 3 : s.h < 7 ? 4 : 5),
    leger = /Récup|Affûtage|Jour J/.test(s.t);
  let nC = Math.min(Jc.length, part(Math.max(0, voulues - routinesDe('run')))),
    nF = Math.min(Jf.length, part(Math.max(0, config.gen.force - routinesDe('force'))));
  const demandees = nF;
  if (course) {
    nC = Math.min(nC, 2);
    nF = course.pr === 'C' ? Math.min(nF, 1) : 0;
  } else if (s.t === 'Affûtage') nF = Math.min(nF, 1);
  // Le sommeil passe avant : au moins un jour de repos complet
  const ecartMin = (l) =>
    l.length < 2 ? 7 : Math.min(...l.map((x, i) => (l[(i + 1) % l.length].j - x.j + 7) % 7 || 7));
  let best = null;
  for (let kF = nF; kF >= 0 && !best; kF--)
    for (const C of combinaisons(Jc, nC)) {
      const longue = C.find((x) => x.j === config.gen.long) || [...C].sort((a, b) => b.m - a.m)[0],
        ecart = (x) => Math.min((x.j - longue.j + 7) % 7, (longue.j - x.j + 7) % 7),
        reste = C.filter((x) => x !== longue).sort((a, b) => ecart(b) - ecart(a) || a.j - b.j),
        nQ = course || nC < 2 ? 0 : nC >= 5 ? 2 : nC === 2 && config.gen.niveau === 'débutant' ? 0 : 1,
        qualite = reste.filter((x) => ecart(x) >= 2).slice(0, nQ);
      for (const F of combinaisons(Jf, kF)) {
        const deux = F.filter((x) => C.includes(x));
        if (deux.some((x) => x === longue || qualite.includes(x) || x.m < dM + 30)) continue;
        if (new Set([...C, ...F]).size > 6) continue;
        const avant = (x, y) => y && (y.j - x.j + 7) % 7 === 1,
          note =
            (longue?.j === config.gen.long ? 60 : 0) +
            ecartMin(C) * 9 +
            ecartMin(F) * 7 +
            qualite.length * 25 +
            C.reduce((a, x) => a + Math.min(x.m, x === longue ? 150 : 60), 0) / 12 +
            F.reduce((a, x) => a + (Math.min(x.m, dM) / dM) * 30 - (x.sp.length > 2 ? 4 : 0), 0) -
            deux.length * 45 -
            F.filter((x) => avant(x, longue)).length * 10 -
            F.filter((x) => qualite.some((q) => avant(x, q))).length * 6;
        if (!best || note > best.note) best = { note, C, F, longue, qualite, deux };
      }
    }
  if (!best) return { courses: [], force: [], manque: demandees };

  // Durées : la muscu d'abord, entière ; la course se partage le reste du volume
  const allege = leger ? 0.75 : 1,
    force = best.F.map((x) => ({ d: x.d, m: arrondi5(Math.min(x.m, dM) * allege) })),
    // Une muscu retirée (affûtage) ne se transforme pas en volume de course
    totalF = Math.max(
      force.reduce((a, x) => a + x.m, 0),
      Math.min(Jf.length, part(config.gen.force)) * dM * allege,
    ),
    routinesM = minutesSemaineRoutines(s.d),
    volume = Math.max(best.C.length * 30, s.h * 60 * (entiers / 7) - totalF - routinesM),
    // Une semaine entamée réduit le nombre de séances, pas la sortie longue
    volumePlein = Math.max(volume, s.h * 60 - config.gen.force * dM * allege - routinesM),
    n = best.C.length,
    nPlein = Math.max(n, Math.min(voulues, config.dispo.filter((x) => x.m && x.s.includes('run')).length)),
    // La sortie longue monte de 15 % au plus, et redescend franchement quand il faut récupérer
    maxL = Math.min(
      MAX_LONGUE[s.but.k] || 100,
      best.longue?.m || 0,
      derniereLongue ? derniereLongue * (leger ? 0.75 : 1.15) + (leger ? 0 : 3) : 999,
    ),
    mL = n ? arrondi5(borner(volumePlein * (PART_LONGUE[Math.min(6, nPlein)] || 0.28), 30, maxL)) : 0,
    parAutre = n > 1 ? Math.max(30, (volume - mL) / (n - 1)) : 0;
  const courses = best.C.map((x) => {
    const role = course
        ? 'facile'
        : x === best.longue
          ? 'longue'
          : best.qualite.includes(x)
            ? 'qualite'
            : 'facile',
      place = x.m - (best.deux.includes(x) ? dM : 0);
    return {
      d: x.d,
      role,
      m:
        role === 'longue'
          ? mL
          : arrondi5(
              borner(
                parAutre * (role === 'qualite' ? 1.08 : 0.95),
                role === 'qualite' ? Math.min(45, place) : 30,
                Math.min(place, course ? 30 : 75),
              ),
            ),
    };
  });
  return { courses, force, manque: Math.max(0, demandees - best.F.length - (course || leger ? 9 : 0)) };
}
const minutesSemaineRoutines = (l) =>
  [0, 1, 2, 3, 4, 5, 6].reduce((a, j) => a + minutesRoutines(ajouterJours(l, j)), 0);

/* Une course : échauffement, corps, retour au calme, avec une progression au fil de la phase.
   `rang` : combien de semaines de charge déjà passées dans cette phase. */
function construireCourse({ d, role, m }, s, rang) {
  const deb = config.gen.niveau === 'débutant',
    leger = /Récup|Affûtage|Jour J|Transition/.test(s.t + s.ph),
    P = ALLURE_OBJECTIF[s.but.k] || 95;
  const w = (t, o, e) => ({ d, s: 'run', t, o, e, m });
  if (role === 'longue') {
    // En fin de prépa, une sortie longue sur deux contient de l'allure de course
    if (s.ph === 'Spécifique' && !leger && rang % 2 && m >= 70 && ALLURE_OBJECTIF[s.but.k]) {
      const bloc = Math.min(20, arrondi5((m * (deb ? 0.22 : 0.3)) / 2)),
        deb_ = m - 2 * (bloc + 5) - 10;
      return w(
        'Sortie longue avec allure objectif',
        "Reste vraiment facile au début : c'est ce qui rend les blocs utiles. Teste ici ton ravitaillement de course.\nSi les jambes ne suivent pas, termine tout en facile.",
        [
          etape('Facile', 1, deb_, 74),
          etape('Allure objectif', 2, bloc, P, 5, 72),
          etape('Retour au calme', 1, 10, 70),
        ],
      );
    }
    return w(
      leger ? 'Sortie longue allégée' : 'Sortie longue',
      'Du début à la fin, tu dois pouvoir parler en phrases. La durée compte, pas la vitesse.\n' +
        (m >= 75
          ? "Bois régulièrement, et prends de quoi manger au-delà d'une heure et quart."
          : 'Foulée courte et relâchée.'),
      [etape('Facile, aisance respiratoire', 1, m, 74)],
    );
  }
  if (role === 'facile') {
    if (m >= 40 && !leger && rang % 2 === 0)
      return w(
        'Footing + lignes droites',
        'Footing tranquille, puis 6 accélérations progressives : vite mais relâché, jamais à fond. Récupération complète en marchant ou en trottinant.',
        [
          etape('Footing facile', 1, m - 12, 74),
          etape('Lignes droites', 6, 1 / 3, 108, 1, 60),
          etape('Trot', 1, 4, 68),
        ],
      );
    return w(
      leger ? 'Footing de récup' : 'Footing facile',
      'Aisance totale. Si la FC dépasse la zone, ralentis ou marche 30 secondes.',
      [etape('Aisance respiratoire', 1, m, leger ? 72 : 75)],
    );
  }
  // Séance de qualité
  const ech = m >= 50 ? 15 : 12,
    ret = m >= 50 ? 10 : 8,
    coeur = m - ech - ret,
    bati = (t, o, nom, blocVoulu, p, rec, pr, maxDur) => {
      // Deux blocs doivent toujours tenir dans le temps disponible
      const bloc = blocVoulu < 1 ? blocVoulu : Math.min(blocVoulu, Math.max(1, Math.floor(coeur / 2 - rec)));
      const n = Math.max(
          2,
          Math.min(Math.floor(coeur / (bloc + rec)), Math.floor((maxDur * (deb ? 0.65 : 1)) / bloc)),
        ),
        libre = Math.max(0, coeur - n * (bloc + rec));
      return w(`${t} : ${n} × ${bloc < 1 ? Math.round(bloc * 60) + ' s' : bloc + ' min'}`, o, [
        etape('Échauffement progressif', 1, Math.round((ech + libre * 0.6) * 2) / 2, 74),
        etape(nom, n, bloc, deb ? p - 3 : p, rec, pr),
        etape('Retour au calme', 1, Math.round((ret + libre * 0.4) * 2) / 2, 70),
      ]);
    };
  if (leger)
    return bati(
      'Rappel de vitesse',
      "Courte et vive : tu dois finir avec l'envie d'en faire plus.",
      s.t === 'Affûtage' ? 'Allure objectif' : 'Vite et relâché',
      s.t === 'Affûtage' ? 4 : 1,
      s.t === 'Affûtage' ? P : 104,
      2,
      68,
      s.t === 'Affûtage' ? 14 : 7,
    );
  const cran = Math.min(3, Math.floor(rang / 2));
  if (s.ph === 'Préparation' || (s.ph === 'Base' && rang % 2 === 0))
    return rang % 4 === 0
      ? bati(
          'Côtes courtes',
          'Côte de 5 à 8 %. Monte dynamique, buste droit, petits pas. Redescends en marchant ou en trottinant.\nGenou sensible : fais-les sur le plat, un peu moins vite.',
          'En côte, dynamique',
          0.5,
          108,
          1.5,
          60,
          [3, 4, 5, 6][cran],
        )
      : bati(
          'Fractionné court',
          'Régulier du premier au dernier : si tu ralentis de plus de 5 s, arrête là.',
          'Vite et régulier',
          [1, 1, 1.5, 2][cran],
          106,
          [1, 1, 1.5, 1.5][cran],
          62,
          [8, 10, 14, 16][cran],
        );
  if (s.ph === 'Spécifique' && rang % 2 && ALLURE_OBJECTIF[s.but.k])
    return bati(
      'Allure objectif',
      "Cale-toi sur l'allure de ta course et apprends à la tenir sans regarder ta montre.",
      'Allure objectif',
      [8, 10, 12, 15][cran],
      P,
      2,
      70,
      40,
    );
  return bati(
    'Seuil',
    'Effort soutenu mais maîtrisé : tu peux dire quelques mots, pas une phrase. Le dernier bloc doit être aussi régulier que le premier.',
    'Au seuil',
    [5, 6, 8, 10][cran],
    98,
    2,
    68,
    32,
  );
}

// Rang de la semaine dans sa phase, en ne comptant que les semaines de charge
function rangs(sem) {
  const n = {};
  return sem.map((s) => (s.t === 'Charge' ? (n[s.ph] = (n[s.ph] ?? -1) + 1) : (n[s.ph] ?? 0)));
}
const DUREE_COURSE = {
  '10k': 50,
  semi: 120,
  marathon: 240,
  trail: 300,
  sprint: 90,
  olympique: 165,
  70.3: 360,
  ironman: 750,
  hyrox: 95,
  velo: 300,
  autre: 90,
};
function jourDeCourse(g) {
  const m = /(\d{1,2}):(\d\d)(?::\d\d)?/.exec(g.o || ''),
    min = m ? (m[0].length > 5 || +m[1] < 10 ? +m[1] * 60 + +m[2] : +m[1]) : 0;
  return {
    d: g.d,
    s: 'comp',
    t: g.n,
    m: min || DUREE_COURSE[g.k] || 90,
    e: [],
    o: `${g.o ? 'Objectif : ' + g.o + '.\n' : ''}Pars prudent sur le premier quart, installe-toi, et garde ce qu'il te reste pour la fin. Rien de nouveau aujourd'hui : ni chaussures, ni ravitaillement.`,
  };
}

// La prépa complète, prête à l'emploi même si l'IA ne répond pas
function construirePrepa(sem, avecCourse = true) {
  const R = rangs(saison()),
    S_ = saison(),
    l = [],
    manque = [];
  let derniereLongue = 0;
  for (const s of sem) {
    const p = placerSemaine(s, avecCourse, derniereLongue),
      rang = R[S_.findIndex((x) => x.d === s.d)] || 0;
    l.push(
      ...p.courses.map((x) => construireCourse(x, s, rang)),
      ...p.force.map((x) => ({ ...x, s: 'force', t: 'Muscu', e: [], o: '' })),
    );
    if (avecCourse)
      l.push(...config.goals.filter((g) => lundi(g.d) === s.d && g.d >= aujourdhui()).map(jourDeCourse));
    if (p.manque) manque.push(p.manque);
    const lg = p.courses.find((x) => x.role === 'longue');
    if (lg && s.t === 'Charge') derniereLongue = Math.max(derniereLongue, lg.m);
  }
  return { l: remplirMuscu(l.map(normaliserSeance)), manque: Math.max(0, ...manque) };
}

/* Garde ce que l'IA apporte (titre, consignes, étapes variées) seulement si la séance reste saine :
   même jour, durée proche, vrai échauffement avant l'intensité, facile qui reste facile. */
function fusionner(base, ia) {
  const x = ia && normaliserSeance({ ...ia, d: base.d, s: base.s });
  if (!x) return base;
  const w = { ...base };
  if (x.o && x.o.length > 20) w.o = x.o;
  const dureB = base.e.some((e) => e.p >= 85),
    dureX = x.e.some((e) => e.p >= 85),
    m = minutesSeance(x),
    m0 = minutesSeance(base),
    intense = (l) => l.reduce((a, e) => a + (e.p >= 85 ? e.r * e.m : 0), 0),
    ok =
      x.e.length > 0 &&
      Math.abs(m - m0) <= Math.max(5, m0 * 0.12) &&
      dureB === dureX &&
      x.e.every((e) => e.p >= 50 && e.p <= 118) &&
      (!dureX ||
        (x.e.length >= 3 && x.e[0].p < 85 && x.e[0].m >= 10 && x.e.at(-1).p < 85 && x.e.at(-1).m >= 4)) &&
      intense(x.e) <= Math.max(3, intense(base.e) * 1.25);
  if (ok) {
    w.e = x.e;
    w.m = Math.round(m);
    if (x.t) w.t = x.t;
  }
  return w;
}
