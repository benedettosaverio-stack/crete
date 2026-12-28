// Ce que chaque zone du corps a travaillé, d'après les séances faites. Sans affichage.
const ZONES = {
  pec: { n: 'Pectoraux', dos: 0 },
  dos: { n: 'Dos', dos: 1 },
  epa: { n: 'Épaules', dos: 0 },
  biceps: { n: 'Biceps', dos: 0 },
  triceps: { n: 'Triceps', dos: 1 },
  abdos: { n: 'Abdos', dos: 0 },
  fess: { n: 'Fessiers', dos: 1 },
  quad: { n: 'Cuisses', dos: 0 },
  ischio: { n: 'Ischios', dos: 1 },
  mollet: { n: 'Mollets', dos: 1 },
};
// Part de chaque zone dans un mouvement de muscu ou une séance d'endurance
const PARTS_MOUVEMENT = {
  pousseH: { pec: 1, triceps: 0.5, epa: 0.4 },
  pousseV: { epa: 1, triceps: 0.5 },
  tireH: { dos: 1, biceps: 0.5 },
  tireV: { dos: 1, biceps: 0.5 },
  squat: { quad: 1, fess: 0.7 },
  charniere: { ischio: 1, fess: 1, dos: 0.4 },
  fente: { quad: 1, fess: 0.8 },
  ischio: { ischio: 1 },
  mollet: { mollet: 1 },
  pec: { pec: 1 },
  epaule: { epa: 1 },
  arriere: { epa: 1, dos: 0.4 },
  biceps: { biceps: 1 },
  triceps: { triceps: 1 },
  tronc: { abdos: 1 },
};
const PARTS_SPORT = {
  run: { mollet: 1, quad: 0.7, ischio: 0.6, fess: 0.5 },
  bike: { quad: 1, fess: 0.6, mollet: 0.3 },
  swim: { dos: 1, epa: 0.8, triceps: 0.4 },
  autre: { quad: 0.6, fess: 0.4, mollet: 0.4, abdos: 0.3 },
  hyrox: { quad: 1, fess: 0.7, mollet: 0.7, epa: 0.5, dos: 0.5, abdos: 0.4 },
};
function etatCorps() {
  const T = aujourdhui(),
    Z = Object.fromEntries(Object.keys(ZONES).map((k) => [k, { u: 0, series: 0, min: 0, der: null }]));
  for (let j = 59; j >= 0; j--) {
    const d = ajouterJours(T, -j),
      J = journee(d),
      // Une séance pèse deux fois moins tous les deux jours
      poids = 0.5 ** (j / 2);
    const ajouter = (parts, unites, t, series, min) => {
      for (const k in parts) {
        const z = Z[k];
        z.u += unites * parts[k] * poids;
        if (parts[k] < 0.5) continue;
        z.der = { d, t, j };
        if (j < 7) {
          z.series += series;
          z.min += min;
        }
      }
    };
    const endurance = (s, sn, m, charge, t) =>
      ajouter(
        PARTS_SPORT[/hyrox|cross/i.test(sn + t) ? 'hyrox' : s === 'comp' ? 'run' : s] || PARTS_SPORT.autre,
        charge / 8,
        t,
        0,
        m,
      );
    for (const w of J.w) {
      const f = realise(w);
      if (!f || w.s === 'repos') continue;
      if (w.s !== 'force') {
        endurance(w.s, nomSport(w), f.m, f.t, w.t);
        continue;
      }
      const notees = (w.x || []).some((x) => x.f?.some(Boolean));
      if (w.x?.length)
        for (const x of w.x) {
          const n = notees ? (x.f || []).filter((s) => s && s.r).length : x.n;
          if (n) ajouter(PARTS_MOUVEMENT[EXERCICES[x.e].mv], n, w.t, n, 0);
        }
      else
        for (const [mv] of (SEANCES_TYPES[w.mt] || []).slice(1)) ajouter(PARTS_MOUVEMENT[mv], 3, w.t, 3, 0);
      const ef = minutesFooting(w);
      if (ef) endurance('run', '', ef, (ef / 60) * 50, w.t);
    }
    for (const a of J.a)
      if (!a.pris && a.s !== 'force') endurance(a.s, nomSport(a), a.m, chargeActivite(a), a.t);
  }
  for (const k in Z) Z[k].h = 1 - Math.exp(-Z[k].u / 7);
  return Z;
}
const motZone = (h) =>
  h > 0.6 ? 'Très sollicités' : h > 0.3 ? 'Bien sollicités' : h > 0.08 ? 'Un peu travaillés' : 'Au repos';
const mesureZone = (z) =>
  z.series ? z.series + ' série' + (z.series > 1 ? 's' : '') : z.min ? dureeLisible(z.min) : '';
const ilYa = (j) => (j === 0 ? "aujourd'hui" : j === 1 ? 'hier' : `il y a ${j} jours`);
function recordZone(k) {
  const H = historiqueExercices();
  let R = null;
  for (const e in H) {
    const E = EXERCICES[e];
    if (E.u || PARTS_MOUVEMENT[E.mv]?.[k] !== 1) continue;
    for (const z of H[e])
      for (const s of z.s) {
        const v = maxiEstime(s.k, s.r);
        if (s.k && (!R || v > R.v)) R = { v, E, s };
      }
  }
  return R;
}
