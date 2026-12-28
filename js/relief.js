// Ta prépa en relief : une colonne par jour, une rangée par semaine.
// La hauteur donne la charge, la couleur l'intensité ; plein = fait, en fines tranches = à venir.
const COULEURS_RELIEF = [
    [0.5, 0.42, 0.72], // très facile
    [0.5, 0.32, 1], // facile
    [0.8, 0.2, 0.86], // soutenu
    [1, 0.24, 0.5], // dur
    [1, 0.58, 0.2], // très dur
    [0.2, 0.74, 0.86], // muscu
  ],
  MUSCU_RELIEF = 5,
  OR = [1, 0.78, 0.36],
  SOL = -34, // le plateau
  SOMMET = 58, // hauteur de la plus grosse journée
  TRANCHE = 2.3;
let rel3 = null, // la scène, gardée d'un affichage à l'autre
  jourTouche = '';
function etatPrepa() {
  const T = aujourdhui(),
    Z = saison(),
    but = Z[0]?.but;
  if (!but) return null;
  // La prépa part de la création de l'objectif, ou du lendemain de l'objectif précédent
  const avant = config.goals
      .filter((g) => g.d < T)
      .reduce((m, g) => (g.d > m ? g.d : m), but.cr ? ajouterJours(but.cr, -1) : ''),
    L = Object.entries(parJour())
      .filter(([d]) => d > avant && d <= but.d)
      .flatMap(([d, j]) => j.w.filter((w) => w.s !== 'repos').map((w) => ({ ...w, d, ok: !!realise(w) })))
      .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)),
    S = Z.filter((x) => x.but === but),
    vides = S.filter((x) => x.ph !== 'Jour J' && !L.some((w) => lundi(w.d) === x.d)),
    parSemaine = (+config.gen.courses || 0) + (+config.gen.force || 0) || 4,
    // Une séance manquée ne compte plus dans ce qui reste
    route = L.filter((w) => w.ok || w.d >= T),
    phase = S[0].ph,
    fin = S.findLast((x) => x.ph === phase);
  return {
    but,
    L,
    avant,
    vides,
    faites: route.filter((w) => w.ok).length,
    total: Math.max(1, route.length + vides.length * parSemaine),
    phase,
    semaines: S.filter((x) => x.ph === phase).length,
    fin: ajouterJours(fin.d, 6),
    suivante: L.find((w) => !w.ok && w.d >= T),
  };
}
// Charge d'une séance répartie par couleur : [[couleur, charge], …], du plus facile au plus dur
function partsCharge(w) {
  const t = realise(w)?.t ?? chargePrevue(w);
  if (!(t > 0)) return [];
  if (w.s === 'force') return [[MUSCU_RELIEF, t]];
  const P = {};
  for (const e of w.e || []) {
    const z = zoneDe(w.s, e.p) - 1;
    P[z] = (P[z] || 0) + e.r * e.m * (e.p / 100) ** 2;
    if (e.rm) P[0] = (P[0] || 0) + e.r * e.rm * (e.rp / 100) ** 2;
  }
  const s = Object.values(P).reduce((a, x) => a + x, 0);
  return s ? Object.entries(P).map(([z, x]) => [+z, (t * x) / s]) : [[1, t]];
}
// Une activité sans séance prévue : sa FC moyenne donne la zone
function partActivite(a) {
  const Z = a.s === 'bike' ? config.p.zb : config.p.zr;
  return [
    [
      a.s === 'force' ? MUSCU_RELIEF : a.hr ? Math.max(0, Z.filter((x) => a.hr >= x).length - 1) : 1,
      chargeActivite(a),
    ],
  ];
}
// Toutes les journées de la prépa, semaine par semaine
function donneesRelief(M) {
  const T = aujourdhui(),
    J = parJour(),
    premier = Object.keys(J)
      .filter((d) => d > M.avant && d <= M.but.d && (J[d].a.length || J[d].w.some((w) => w.s !== 'repos')))
      .sort()[0],
    // Au plus un an, pour rester lisible
    d0 = lundi([premier && premier < T ? premier : T, ajouterJours(M.but.d, -51 * 7)].sort().at(-1)),
    n = ecartJours(d0, lundi(M.but.d)) / 7 + 1,
    D = [];
  for (let s = 0; s < n; s++) {
    const vide = M.vides.find((x) => x.d === ajouterJours(d0, 7 * s));
    for (let k = 0; k < 7; k++) {
      const d = ajouterJours(d0, 7 * s + k),
        j = d > M.avant && d <= M.but.d ? journee(d) : { w: [], a: [] },
        W = j.w.filter((w) => w.s !== 'repos'),
        fait = [
          ...W.filter(realise).flatMap(partsCharge),
          ...j.a.filter((a) => !a.pris).flatMap(partActivite),
        ],
        reste = W.filter((w) => !realise(w)).flatMap(partsCharge);
      // Semaine pas encore écrite : une hauteur moyenne, d'après la durée visée
      if (vide && d >= T && k < 6) reste.push([-1, (vide.h * 45) / 6]);
      const tri = (l) => l.sort((a, b) => a[0] - b[0]);
      D.push({ d, s, k, fait: tri(fait), reste: tri(reste), manque: d < T });
    }
  }
  const somme = (x) => [...x.fait, ...x.reste].reduce((a, [, t]) => a + t, 0);
  D.forEach((x) => (x.t = somme(x)));
  return { d0, n, D, max: Math.max(70, ...D.map((x) => x.t)) };
}

/* --- la scène --- */
// Le lundi devant : les grosses sorties du dimanche ne cachent pas la semaine
function mesurerRelief(R) {
  R.dx = Math.min(12, 122 / R.n);
  R.dz = 11;
  R.pos = (x) => [(x.s - (R.n - 1) / 2) * R.dx, SOL, (3 - x.k) * R.dz];
  R.haut = (x) => (x.t / R.max) * SOMMET;
}
const vers_ = (c, k, f = [0.17, 0.09, 0.34]) => c.map((v, i) => f[i] + (v - f[i]) * k);
// x : avancée de la vague qui dresse les colonnes ; q : part déjà remplie de la journée suivie
function poserRelief(S, x = 1, q = 1) {
  const { R } = S,
    T = aujourdhui(),
    sol = [],
    plein = [],
    fin = [];
  for (const j of R.D) {
    const [X, Y, Z] = R.pos(j),
      choisi = j.d === jourTouche;
    sol.push(
      X,
      Y - 0.8,
      Z,
      1,
      ...(j.d === T ? [1, 1, 1] : j.d === S.M.but.d ? OR : j.d < T ? [0.27, 0.17, 0.52] : [0.19, 0.11, 0.38]),
      j.d === T || j.d === S.M.but.d ? 0.9 : 0,
    );
    const pousse = borner(x * (R.n + 7) - j.s - j.k * 0.35, 0, 5) / 5,
      suivi = S.suivi?.d === j.d,
      // La journée suivie dans le rapport se remplit tranche par tranche
      total = Math.max(j.t ? 1 : 0, Math.round(R.haut(j) / TRANCHE)),
      N = Math.ceil(total * (1 - (1 - pousse) ** 3)),
      parts = [...j.fait.map((p) => [...p, 1]), ...j.reste.map((p) => [...p, 0])];
    let i = 0,
      cumul = parts[0]?.[1] || 0;
    for (let h = 0; h < N; h++) {
      while (i < parts.length - 1 && ((h + 0.5) / total) * j.t > cumul) cumul += parts[++i][1];
      const [c, , ok] = parts[i],
        rgb = c < 0 ? [0.4, 0.32, 0.62] : COULEURS_RELIEF[c],
        y = Y + (h + 0.5) * TRANCHE;
      if (ok && (!suivi || h < q * total))
        plein.push(
          X,
          y,
          Z,
          1,
          ...(choisi || (suivi && q < 1 && h > q * total - 2) ? [1, 1, 1] : rgb),
          choisi ? 0.7 : suivi && q < 1 && h > q * total - 2 ? 1 : 0.28 + 0.24 * (h / total),
        );
      else
        fin.push(
          X,
          y,
          Z,
          1,
          ...(choisi ? [1, 1, 1] : vers_(rgb, j.manque && !ok ? 0.14 : S.suivi ? 0.26 : 0.4)),
          0.55,
        );
    }
  }
  S.poser('sol', sol);
  S.poser('plein', plein);
  S.poser('fin', fin);
}
// Deux repères de lumière : aujourd'hui et le jour de l'objectif
function poserReperes(S) {
  const { R } = S,
    T = aujourdhui(),
    o = [];
  S.reperes = [
    [T, "Aujourd'hui", [1, 1, 1]],
    [S.M.but.d, 'Objectif', OR],
  ].flatMap(([d, nom, c], i, l) => {
    const j = R.D.find((x) => x.d === d);
    if (!j || (i && l[0][0] === d)) return [];
    const [x, y, z] = R.pos(j),
      bas = y + Math.ceil(R.haut(j) / TRANCHE) * TRANCHE + 1,
      sommet = Math.max(bas + 12, SOL + SOMMET * (i ? 1.12 : 0.92));
    for (let h = bas; h < sommet; h += 2.2) o.push(x, h, z, 1, ...c, 1);
    return [{ p: [x, sommet + 3, z], nom, i }];
  });
  S.poser('repere', o);
  S.el.querySelectorAll('.relr').forEach((e) => e.remove());
  for (const r of S.reperes) {
    r.el = document.createElement('span');
    r.el.className = 'relr' + (r.i ? ' or' : '');
    r.el.textContent = r.nom;
    S.el.append(r.el);
  }
}
function dessinerRelief(S, dt) {
  const { R, suivi: V } = S;
  let encore = false;
  if (S.x < 1) {
    S.x = CALME.matches ? 1 : Math.min(1, S.x + dt / 1900);
    poserRelief(S, S.x, V ? 0 : 1);
    encore = S.x < 1;
  }
  if (V && V.x < 1) {
    // Dans le rapport, la caméra s'approche de la journée, qui se remplit
    V.x = CALME.matches ? 1 : Math.min(1, V.x + dt / 3600);
    const doux = (x) => x * x * (3 - 2 * x),
      f = doux(borner(V.x / 0.45, 0, 1)) * (1 - 0.55 * doux(borner((V.x - 0.86) / 0.14, 0, 1))),
      q = borner((V.x - 0.42) / 0.36, 0, 1),
      j = R.D.find((x) => x.d === V.d),
      p = j ? R.pos(j) : [0, 0, 0];
    S.K = [p[0] * f, (p[1] + 16) * f, p[2] * f];
    S.zoom = 1.3 + 1.3 * f;
    if (S.x === 1) poserRelief(S, 1, q);
    encore ||= V.x < 1;
  }
  S.tracer('sol', [R.dx * 0.86, 0.9, R.dz * 0.86]);
  S.tracer('plein', [R.dx * 0.78, TRANCHE * 0.86, R.dz * 0.78]);
  S.tracer('fin', [R.dx * 0.72, TRANCHE * 0.2, R.dz * 0.72]);
  S.tracer('repere', [0.7, 1.3, 0.7]);
  for (const r of S.reperes) {
    const [x, y] = S.projeter(r.p),
      l = r.el.offsetWidth / 2;
    r.el.style.transform = `translate(${borner(x, l + 4, S.L - l - 4) - l}px, ${Math.max(0, y - 22)}px)`;
    r.el.style.opacity = S.x < 1 || x < 0 || x > S.L ? 0 : 1;
  }
  return encore;
}
function toucherRelief(S, x, y) {
  if (S.suivi) return;
  let m = null;
  for (const j of S.R.D) {
    if (!j.t) continue;
    // Toute la hauteur de la colonne répond ; devant l'emporte
    const [a, b, c] = S.R.pos(j),
      [x1, y1, p] = S.projeter([a, b, c]),
      [, y2] = S.projeter([a, b + S.R.haut(j), c]),
      loin = Math.hypot(x1 - x, y - borner(y, y2, y1)),
      e = loin + p * 0.15;
    if (loin < 20 && (!m || e < m.e)) m = { e, d: j.d };
  }
  jourTouche = m && m.d !== jourTouche ? m.d : '';
  poserRelief(S, S.x);
  $('relf').innerHTML = ficheRelief(S.M);
  S.animer();
}
function ficheRelief(M) {
  const ligne = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`,
    j = jourTouche && journee(jourTouche);
  // Le jour touché : ses séances, avec leur charge
  if (j) {
    const l = [
      ...j.w
        .filter((w) => w.s !== 'repos')
        .map((w) => {
          const f = realise(w);
          return `<button class="relw" data-a="ouvrir" data-x="${echapper(w.id)}"><span><b>${echapper(w.t)}</b><small>${f ? 'Faite' : jourTouche < aujourdhui() ? 'Manquée' : 'Prévue'}, ${dureeLisible(f ? f.m : minutesSeance(w))}, charge ${Math.round(f ? f.t : chargePrevue(w))}</small></span>${signe('droite')}</button>`;
        }),
      ...j.a
        .filter((a) => !a.pris)
        .map(
          (a) =>
            `<div class="relw"><span><b>${echapper(a.t)}</b><small>Faite, ${dureeLisible(a.m)}, charge ${Math.round(chargeActivite(a))}</small></span></div>`,
        ),
    ];
    return `<h3>${majuscule(dateLisible(jourTouche))}</h3>${l.join('') || '<p>Séances pas encore écrites</p>'}`;
  }
  const faites = M.L.filter((x) => x.ok),
    minutes = (l) => l.reduce((a, x) => a + (realise(x)?.m || minutesSeance(x)), 0),
    km = (l) => Math.round(l.reduce((a, x) => a + (kmFaits(x) || (x.s === 'run' ? kmEstimes(x) : 0)), 0)),
    h = (m) => (m < 60 ? dureeLisible(m) : Math.round(m / 60) + ' h'),
    sur = (a, b, f = (x) => x) => (a ? `${f(a)}<small> / ${f(b)}</small>` : f(b)),
    kt = km(M.L);
  return `<div class="rell" aria-hidden="true">${[
    [1, 'Facile'],
    [2, 'Soutenu'],
    [3, 'Dur'],
    [MUSCU_RELIEF, 'Muscu'],
  ]
    .map(
      ([c, n]) =>
        `<span><i style="background:${enRgb(COULEURS_RELIEF[c].map((v) => v * 255))}"></i>${n}</span>`,
    )
    .join('')}</div>${
    M.L.length > 4
      ? cellules([
          [sur(faites.length, M.L.length), 'séances'],
          [sur(minutes(faites), minutes(M.L), h), 'de sport'],
          kt && [sur(km(faites), kt), 'km à pied'],
        ])
      : ''
  }${ligne('En ce moment', `${M.phase}${M.semaines > 1 ? `, ${M.semaines}\u00a0semaines` : ', dernière semaine'}`)}${M.suivante ? ligne('Prochaine séance', `${echapper(M.suivante.t)}, ${M.suivante.d === aujourdhui() ? "aujourd'hui" : ecartJours(aujourdhui(), M.suivante.d) < 7 ? nommerJour(M.suivante.d).toLowerCase() : 'le ' + dateLisible(M.suivante.d, { day: 'numeric', month: 'long' })}`) : ''}`;
}
function blocRelief() {
  const M = etatPrepa();
  if (!M) return '';
  const g = M.but,
    j = ecartJours(aujourdhui(), g.d);
  return `<section class="cdbl crel"><button class="relt" data-a="but" data-x="${echapper(g.id)}" aria-label="Modifier l'objectif ${echapper(g.n)}"><span><b>${echapper(g.n)}</b><small>${echapper(nomObjectif(g))}, ${dateLisible(g.d, { day: 'numeric', month: 'long' })}${g.o ? '. But\u00a0:\u00a0' + echapper(g.o).replace(/ /g, '\u00a0') : ''}</small></span><strong>${j ? 'J-' + j : 'Jour J'}</strong></button><div id="rel"></div><div class="dblf" id="relf" aria-live="polite">${ficheRelief(M)}</div></section>`;
}
// La scène, créée une seule fois ; null sans carte graphique
function creerRelief(M) {
  try {
    if (!rel3) {
      rel3 = creerScene3d({
        classe: 'dbl rel3',
        nom: `Ta prépa jour par jour : ${M.faites} séances faites sur ${M.total}`,
        dessiner: dessinerRelief,
        toucher: toucherRelief,
      });
      if (rel3) {
        rel3.pente = 0.66;
        rel3.ang = -1.05;
        rel3.tour = CALME.matches ? 0 : 0.45;
        rel3.x = 0;
      }
    }
  } catch (e) {
    rel3 = null;
    signalerBug(e.message, e.stack);
  }
  return rel3;
}
function chargerRelief(S, M) {
  // Une autre prépa : les colonnes se dressent de nouveau
  if (S.M && S.M.but.id !== M.but.id) {
    S.x = 0;
    jourTouche = '';
  }
  S.M = M;
  S.R = donneesRelief(M);
  mesurerRelief(S.R);
  poserRelief(S, S.x, S.suivi ? 0 : 1);
  poserReperes(S);
  S.animer();
}
function monterRelief() {
  const h = $('rel'),
    // Le rapport tient la scène tant qu'il est ouvert
    M = h && !rapportOuvert() && etatPrepa();
  if (!M) return;
  // Sans carte graphique, la carte garde ses chiffres
  if (!creerRelief(M)) return h.remove();
  rel3.suivi = null;
  rel3.K = [0, -7, 0];
  rel3.zoom = 1.32;
  h.replaceWith(rel3.el);
  chargerRelief(rel3, M);
}
