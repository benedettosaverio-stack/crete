// Mission : la prépa comme un vol. Un bloc de trajectoire par séance, un étage de fusée par phase.
const ETAGES = [
  { n: 'Base', ph: ['Base', 'Préparation', 'Volume', 'Transition'], c: 0.12 },
  { n: 'Spécifique', ph: ['Spécifique', 'Intensité'], c: 0.5 },
  { n: 'Affûtage', ph: ['Affûtage'], c: 0.8 },
];
let mvol = null, // la scène, gardée d'un affichage à l'autre
  blocTouche = '';
function etatMission() {
  const T = aujourdhui(),
    Z = saison(),
    but = Z[0]?.but;
  if (!but) return null;
  // La mission part de la création de l'objectif, ou du lendemain de l'objectif précédent
  const avant = config.goals
      .filter((g) => g.d < T)
      .reduce((m, g) => (g.d > m ? g.d : m), but.cr ? ajouterJours(but.cr, -1) : ''),
    L = Object.entries(parJour())
      .filter(([d]) => d > avant && d <= but.d)
      .flatMap(([d, j]) => j.w.filter((w) => w.s !== 'repos').map((w) => ({ ...w, d, ok: !!realise(w) })))
      .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)),
    S = Z.filter((x) => x.but === but),
    vides = S.filter((x) => x.ph !== 'Jour J' && !L.some((w) => lundi(w.d) === x.d)).length,
    parSemaine = (+config.gen.courses || 0) + (+config.gen.force || 0) || 4,
    // Une séance manquée sort de la route : le vol arrive toujours à destination
    route = L.filter((w) => w.ok || w.d >= T),
    faites = route.filter((w) => w.ok).length,
    phase = S[0].ph,
    fin = S.findLast((x) => x.ph === phase);
  return {
    but,
    L,
    route: [...route.filter((w) => w.ok), ...route.filter((w) => !w.ok)],
    faites,
    total: Math.max(1, route.length + vides * parSemaine),
    etages: ETAGES.map((e) => S.some((x) => e.ph.includes(x.ph))),
    phase,
    semaines: S.filter((x) => x.ph === phase).length,
    fin: ajouterJours(fin.d, 6),
    suivante: L.find((w) => !w.ok && w.d >= T),
  };
}

/* --- le décor --- */
const PLANETE = 40,
  SOL = -60,
  ARRIVEE = 70;
// La trajectoire : une spirale qui décolle droit et se referme sur l'arrivée
function pointVol(t) {
  const r = 37 * Math.sin(Math.PI * (0.02 + 0.93 * t)) ** 0.85,
    a = 0.5 + 5.2 * t;
  return [Math.cos(a) * r, SOL + 4 + (ARRIVEE - 14 - SOL) * (0.25 * t + 0.75 * t ** 1.15), Math.sin(a) * r];
}
const couleurBloc = (t, k = 1) => teinte(t).map((v) => (v / 255) * k);
function boule(c, r, pas, couleur) {
  const o = [],
    n = Math.ceil(r / pas),
    d = (i, j, k) => Math.hypot(i, j, k) * pas <= r;
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++)
      for (let k = -n; k <= n; k++) {
        if (!d(i, j, k)) continue;
        if (
          d(i + 1, j, k) &&
          d(i - 1, j, k) &&
          d(i, j + 1, k) &&
          d(i, j - 1, k) &&
          d(i, j, k + 1) &&
          d(i, j, k - 1)
        )
          continue;
        o.push(c[0] + i * pas, c[1] + j * pas, c[2] + k * pas, pas * 0.95, ...couleur(i, j, k), 0);
      }
  return o;
}
function decorVol(S) {
  const relief = (i, j, k) =>
    Math.sin(i * 0.62 + 1) + Math.sin(k * 0.55 + j * 0.3) + Math.sin((i + k) * 0.31);
  const o = boule([0, SOL - PLANETE, 0], PLANETE, 3.4, (i, j, k) =>
    relief(i, j, k) > 0.75 ? [0.5, 0.36, 0.98] : [0.27, 0.19, 0.55],
  );
  // La destination : une planète rouge et son anneau
  o.push(...boule([0, ARRIVEE, 0], 11, 2.4, (i, j) => (j % 3 === 0 ? [1, 0.36, 0.3] : [0.86, 0.14, 0.24])));
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * 2 * Math.PI;
    o.push(Math.cos(a) * 19, ARRIVEE + Math.sin(a) * 5, Math.sin(a) * 19, 1.9, 1, 0.76, 0.35, 0.25);
  }
  // Étoiles, toujours les mêmes
  let g = 7;
  const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const a = h() * 2 * Math.PI,
      r = 75 + h() * 60;
    o.push(Math.cos(a) * r, -95 + h() * 195, Math.sin(a) * r, 0.5 + h() * 0.7, 0.85, 0.8, 1, 0.9);
  }
  S.poser('decor', o);
}
// La fusée se dresse le long de y ; chaque étage est un paquet pour pouvoir se détacher
const PF = 2.3,
  HE = 5; // blocs de haut par étage
function fusee(S) {
  const rond = (i, k, r) => Math.hypot(i, k) <= r + 0.25,
    couche = (o, y, r, c, creux = false) => {
      for (let i = -3; i <= 3; i++)
        for (let k = -3; k <= 3; k++)
          if (rond(i, k, r) && (creux || !rond(i, k, r - 1.2)))
            o.push(i * PF, y * PF, k * PF, PF * 0.96, ...c, 0);
    };
  ETAGES.forEach((e, q) => {
    const o = [],
      c = couleurBloc(e.c),
      f = couleurBloc(e.c, 0.55);
    for (let y = 0; y < HE; y++) couche(o, y, 2, y === HE - 1 ? [0.96, 0.92, 1] : y === 0 ? f : c, y === 0);
    if (!q)
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        for (let y = -1; y < 3; y++)
          for (let d = 3; d < 5 - Math.max(0, y); d++)
            o.push(a * d * PF, y * PF, b * d * PF, PF * 0.96, ...couleurBloc(0.36), 0);
    S.poser('etage' + q, o);
  });
  const o = [];
  couche(o, 0, 2, [0.96, 0.92, 1], true);
  couche(o, 1, 2, [0.96, 0.92, 1]);
  couche(o, 2, 2, [0.3, 0.75, 0.95]);
  couche(o, 3, 1.4, [0.96, 0.92, 1], true);
  couche(o, 4, 1, couleurBloc(0.5), true);
  o.push(0, 5 * PF, 0, PF * 0.96, ...couleurBloc(0.5), 0);
  S.poser('tete', o);
}
function poserRoute(S, M, t) {
  const o = [],
    n = M.total,
    taille = borner(170 / n, 1.2, 3);
  S.points = [];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / n,
      p = pointVol(k),
      w = M.route[i],
      ok = i < M.faites && k <= t + 1e-6,
      choisi = w && w.id === blocTouche,
      suivant = !ok && i === M.faites;
    S.points.push({ p, w });
    o.push(
      ...p,
      choisi ? taille * 2 : ok ? taille : suivant ? taille * 1.15 : taille * 0.82,
      ...(choisi || suivant ? [1, 1, 1] : ok ? couleurBloc(0.12 + 0.88 * k) : [0.5, 0.42, 0.78]),
      choisi || suivant ? 0.9 : ok ? 0.45 : 0,
    );
  }
  S.poser('route', o);
}
// Base orthonormée dont l'axe y suit la trajectoire
function orienter(t) {
  const a = pointVol(Math.max(0, t - 0.01)),
    b = pointVol(Math.min(1, t + 0.012)),
    n = (v) => v.map((x) => x / (Math.hypot(...v) || 1)),
    X = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    // Un peu redressée, pour rester lisible quand la route part de côté
    k = 1 - borner(t * 8, 0, 1) * 0.75,
    d = n(b.map((x, i) => x - a[i])),
    y = n([d[0] * (1 - k), d[1] * (1 - k) + k + 0.25, d[2] * (1 - k)]),
    x = n(X(y, [0, 0, 1])),
    z = X(x, y);
  return [...x, ...y, ...z];
}
function dessinerVol(S, dt) {
  const M = S.M,
    but = M.faites / M.total;
  let encore = false;
  const V = S.suivi;
  if (V) {
    // Dans le rapport, la caméra s'approche et suit la fusée sur un seul bloc
    V.x = Math.min(1, V.x + dt / 3400);
    const doux = (x) => x * x * (3 - 2 * x),
      f = doux(borner(V.x / 0.55, 0, 1)),
      t = V.de + (V.but - V.de) * doux(borner((V.x - 0.4) / 0.5, 0, 1)),
      p = pointVol(t);
    S.K = [p[0] * f, (p[1] + 14) * f, p[2] * f];
    S.zoom = 1 + 1.25 * f;
    if (V.x >= 0.9 && !V.pose) {
      V.pose = true;
      poserRoute(S, M, V.but);
    }
    S.t = t;
    encore = V.x < 1;
  } else if (S.t < but) {
    // Avance bloc par bloc, en freinant à l'arrivée
    const av = Math.floor(S.t * M.total);
    S.t = CALME.matches ? but : Math.min(but, S.t + dt * Math.max(0.00004, (but - S.t) * 0.0016));
    if (but - S.t < 0.0005) S.t = but;
    if (Math.floor(S.t * M.total) !== av || S.t === but) poserRoute(S, M, S.t);
    encore = S.t < but;
  }
  S.allume = Math.max(0, S.allume - dt);
  encore ||= S.allume > 0;
  S.tracer('decor');
  S.tracer('route');
  const R = orienter(S.t),
    p = pointVol(S.t),
    haut = (h) => [0, 1, 2].map((i) => p[i] + R[3 + i] * h);
  let h = PF * 0.5;
  M.etages.forEach((la, q) => {
    if (la) {
      S.tracer('etage' + q, haut(h), R);
      h += HE * PF;
    } else if (S.largue?.q === q) {
      // L'étage fini se détache, bascule et s'éloigne
      const x = (S.largue.t += CALME.matches ? 1 : dt / 2600);
      if (x < 1) {
        const a = x * 2.6,
          c = Math.cos(a),
          s = Math.sin(a),
          y = [0, 1, 2].map((i) => R[3 + i] * c + R[6 + i] * s),
          z = [0, 1, 2].map((i) => R[6 + i] * c - R[3 + i] * s);
        S.tracer('etage' + q, haut(h - HE * PF - x * 46), [...R.slice(0, 3), ...y, ...z], 1 - x * x);
        encore = true;
      } else S.largue = null;
    }
  });
  S.tracer('tete', haut(h), R);
  if (encore) {
    const o = [];
    for (let i = 0; i < 16; i++) {
      const f = Math.random();
      o.push(
        (Math.random() - 0.5) * 5 * (1 - f),
        -f * 15 - 2,
        (Math.random() - 0.5) * 5 * (1 - f),
        2.6 * (1.1 - f),
        ...couleurBloc(1 - f * 0.5),
        1,
      );
    }
    S.poser('feu', o);
    S.tracer('feu', haut(0), R);
  }
  return encore;
}
function toucherVol(S, x, y) {
  if (S.suivi) return;
  let m = null;
  for (const { p, w } of S.points) {
    if (!w) continue;
    const [a, b] = S.projeter(p),
      d = Math.hypot(a - x, b - y);
    if (d < 22 && (!m || d < m.d)) m = { d, w };
  }
  blocTouche = m && m.w.id !== blocTouche ? m.w.id : '';
  poserRoute(S, S.M, S.t);
  $('volf').innerHTML = ficheVol(S.M);
}
function ficheVol(M) {
  const ligne = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`,
    w = blocTouche && M.L.find((x) => x.id === blocTouche);
  if (w)
    return `<button class="volw" data-a="ouvrir" data-x="${echapper(w.id)}"><span><b>${echapper(w.t)}</b><small>${majuscule(dateLisible(w.d))}, ${w.ok ? 'faite' : dureeLisible(minutesSeance(w))}</small></span>${signe('droite')}</button>`;
  const faites = M.L.filter((x) => x.ok),
    minutes = (l) => l.reduce((a, x) => a + (realise(x)?.m || minutesSeance(x)), 0),
    km = (l) => Math.round(l.reduce((a, x) => a + (kmFaits(x) || (x.s === 'run' ? kmEstimes(x) : 0)), 0)),
    h = (m) => (m < 60 ? dureeLisible(m) : Math.round(m / 60) + ' h'),
    sur = (a, b, f = (x) => x) => (a ? `${f(a)}<small> / ${f(b)}</small>` : f(b)),
    kt = km(M.L);
  return `${
    M.L.length > 4
      ? cellules([
          [sur(faites.length, M.L.length), 'séances'],
          [sur(minutes(faites), minutes(M.L), h), 'de sport'],
          kt && [sur(km(faites), kt), 'km à pied'],
        ])
      : ''
  }${ligne('En ce moment', `${M.phase}${M.semaines > 1 ? `, ${M.semaines}\u00a0semaines` : ', dernière semaine'}`)}${M.suivante ? ligne('Prochain bloc', `${echapper(M.suivante.t)}, ${M.suivante.d === aujourdhui() ? "aujourd'hui" : ecartJours(aujourdhui(), M.suivante.d) < 7 ? nommerJour(M.suivante.d).toLowerCase() : 'le ' + dateLisible(M.suivante.d, { day: 'numeric', month: 'long' })}`) : ''}`;
}
function blocMission() {
  const M = etatMission();
  if (!M) return '';
  const g = M.but,
    j = ecartJours(aujourdhui(), g.d);
  return `<section class="cdbl cvol"><button class="volt" data-a="but" data-x="${echapper(g.id)}" aria-label="Modifier l'objectif ${echapper(g.n)}"><span><b>${echapper(g.n)}</b><small>${echapper(nomObjectif(g))}, ${dateLisible(g.d, { day: 'numeric', month: 'long' })}${g.o ? '. But\u00a0: ' + echapper(g.o).replace(/ /g, '\u00a0') : ''}</small></span><strong>${j ? 'J-' + j : 'Jour J'}</strong></button><div id="vol"></div><div class="dblf" id="volf" aria-live="polite">${ficheVol(M)}</div></section>`;
}
// La scène, créée une seule fois ; null sans carte graphique
function creerVol(M) {
  try {
    if (!mvol) {
      mvol = creerScene3d({
        classe: 'dbl mvol',
        nom: `Ta mission : ${M.faites} séances faites sur ${M.total}`,
        dessiner: dessinerVol,
        toucher: toucherVol,
      });
      if (mvol) {
        decorVol(mvol);
        fusee(mvol);
        mvol.ang = -0.9;
        mvol.tour = CALME.matches ? 0 : 0.9;
      }
    }
  } catch (e) {
    mvol = null;
    signalerBug(e.message, e.stack);
  }
  return mvol;
}
function monterVol() {
  const h = $('vol'),
    // Le rapport tient la scène tant qu'il est ouvert
    M = h && !rapportOuvert() && etatMission();
  if (!M) return;
  // Sans carte graphique, la carte garde ses chiffres
  if (!creerVol(M)) return h.remove();
  mvol.suivi = null;
  mvol.K = [0, 0, 0];
  mvol.zoom = 1;
  h.replaceWith(mvol.el);
  // On repart d'où la fusée était à la dernière visite
  const vu = memoireLocale.g('vol'),
    meme = vu?.id === M.but.id,
    but = M.faites / M.total;
  if (!mvol.M || mvol.M.but.id !== M.but.id) {
    mvol.t = meme ? Math.min(but, vu.n / M.total) : 0;
    mvol.allume = 1400;
    mvol.largue = null;
  } else mvol.t = Math.min(mvol.t, but);
  const q = meme ? M.etages.findIndex((x, i) => !x && vu.e?.[i]) : -1;
  if (q >= 0) mvol.largue = { q, t: 0 };
  mvol.M = M;
  memoireLocale.s('vol', { id: M.but.id, n: M.faites, e: M.etages });
  poserRoute(mvol, M, mvol.t);
  mvol.animer();
}
