// Le cadran : toute la prépa sur un tour, un secteur par semaine jusqu'à l'objectif.
// La longueur donne la charge ; vif = fait, sombre = à venir.
const CRANS_SEMAINE = 10, // blocs par secteur
  RAYON_CADRAN = 82, // rayon du premier bloc
  PAS_CADRAN = 6.2;
let semTouche = ''; // le lundi de la semaine touchée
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
// La prépa semaine par semaine : charge faite, charge encore prévue
function semainesPrepa(M) {
  const T = aujourdhui(),
    J = parJour(),
    dans = (d) => d > M.avant && d <= M.but.d,
    premier = Object.keys(J)
      .filter((d) => dans(d) && (J[d].a.length || J[d].w.some((w) => w.s !== 'repos')))
      .sort()[0],
    // Au plus un an, pour rester lisible
    d0 = lundi([premier && premier < T ? premier : T, ajouterJours(M.but.d, -51 * 7)].sort().at(-1)),
    n = ecartJours(d0, lundi(M.but.d)) / 7 + 1,
    S = [...Array(n)].map((_, i) => {
      const d = ajouterJours(d0, 7 * i),
        jours = [...Array(7)].map((_, k) => ajouterJours(d, k)).filter(dans),
        W = jours.flatMap((j) =>
          journee(j)
            .w.filter((w) => w.s !== 'repos')
            .map((w) => ({ ...w, d: j })),
        ),
        A = jours.flatMap((j) => journee(j).a.filter((a) => !a.pris)),
        vide = M.vides.find((x) => x.d === d),
        // Une séance manquée ne sera plus faite : elle laisse un creux
        reste = W.filter((w) => !realise(w) && w.d >= T);
      return {
        d,
        W,
        A,
        vide: !!vide,
        fait:
          W.filter(realise).reduce((a, w) => a + realise(w).t, 0) +
          A.reduce((a, x) => a + chargeActivite(x), 0),
        // Semaine pas encore écrite : d'après la durée visée
        reste: reste.reduce((a, w) => a + chargePrevue(w), 0) + (vide ? vide.h * 45 : 0),
        minutes:
          W.reduce((a, w) => a + (realise(w)?.m || (w.d >= T ? minutesSeance(w) : 0)), 0) +
          A.reduce((a, x) => a + x.m, 0) +
          (vide ? vide.h * 60 : 0),
      };
    });
  return {
    S,
    n,
    ici: S.findIndex((x) => x.d === lundi(T)),
    max: Math.max(1, ...S.map((x) => x.fait + x.reste)),
  };
}
const pointCadran = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`,
  arcCadran = (r, a, b) =>
    `M${pointCadran(r, a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${pointCadran(r, b)}`;
// gagne : charge de la séance qu'on vient de finir, pour faire pousser ses blocs
function dessinCadran(M, P = semainesPrepa(M), gagne = 0) {
  const { S, n, ici, max } = P,
    tour = 2 * Math.PI,
    jeu = Math.min(0.03, tour / n / 7),
    T = aujourdhui(),
    j = ecartJours(T, M.but.d),
    c = S.find((x) => x.d === semTouche),
    bout = RAYON_CADRAN + CRANS_SEMAINE * PAS_CADRAN;
  let mois = '';
  const secteurs = S.map((x, i) => {
    const a = (i / n) * tour - Math.PI / 2 + jeu,
      b = ((i + 1) / n) * tour - Math.PI / 2 - jeu,
      crans = (t) => (t > 0 ? Math.max(1, Math.round((t / max) * CRANS_SEMAINE)) : 0),
      tout = crans(x.fait + x.reste),
      plein = x.reste > 0 ? Math.min(crans(x.fait), tout - (tout > 1 ? 1 : 0)) : crans(x.fait),
      neufs = i === ici && gagne ? Math.max(0, Math.min(plein - 1, crans(x.fait - gagne))) : plein,
      col = enRgb(teinte(0.08 + (i / Math.max(1, n - 1)) * 0.92)),
      m = dateLisible(ajouterJours(x.d, 3), { month: 'short' }).replace('.', '');
    // Le nom du mois, là où il commence
    if (n > 3 && m !== mois) {
      const milieu = (a + b) / 2;
      mois = m;
      x.mois = `<text x="${((bout + 13) * Math.cos(milieu)).toFixed(1)}" y="${((bout + 13) * Math.sin(milieu) + 4).toFixed(1)}" text-anchor="middle">${m}</text>`;
    }
    const arcs = [...Array(CRANS_SEMAINE)]
      .map((_, k) => {
        const etat = k < plein ? (k >= neufs ? 'ok neuf' : 'ok') : k < tout ? (x.vide ? 'vide' : 'aven') : '';
        return `<path d="${arcCadran(RAYON_CADRAN + (k + 0.5) * PAS_CADRAN, a, b)}" class="${etat}"/>`;
      })
      .join('');
    return `<g class="cads ${c === x ? 'on' : ''}" style="--c:${col}" data-a="cadsem" data-x="${x.d}" role="button" tabindex="0" aria-pressed="${c === x}" aria-label="Semaine du ${dateLisible(x.d, { day: 'numeric', month: 'long' })}, ${dureeLisible(Math.round(x.minutes))}"><path class="zone" d="${arcCadran(RAYON_CADRAN + (CRANS_SEMAINE * PAS_CADRAN) / 2, a - jeu, b + jeu)}"/>${arcs}</g>${
      i === ici
        ? `<path class="cadi" d="${arcCadran(bout + 3.5, a, b)}"/>`
        : i === n - 1
          ? `<path class="cadb" d="${arcCadran(bout + 3.5, a, b)}"/>`
          : ''
    }${x.mois || ''}`;
  }).join('');
  const fin = c && ajouterJours(c.d, 6),
    jour = (d) => dateLisible(d, { day: 'numeric', month: 'short' }),
    [gros, petit] = c
      ? [c.minutes ? dureeLisible(Math.round(c.minutes)) : 'Repos', `${jour(c.d)} au ${jour(fin)}`]
      : [j ? 'J-' + j : 'Jour J', n > 1 ? `semaine ${ici + 1} sur ${n}` : 'dernière semaine'];
  return `<svg class="cad ${c ? 'choix_c' : ''}" viewBox="-170 -170 340 340" role="group" aria-label="Ta prépa, ${n} semaine${n > 1 ? 's' : ''}">${secteurs}<g class="cadc" ${c ? `data-a="cadsem" data-x="${c.d}"` : ''}><circle r="${RAYON_CADRAN - 6}" fill="transparent"/><text class="big_" text-anchor="middle" y="8" style="font-size:${gros.length > 6 ? 27 : gros.length > 5 ? 32 : 38}px">${gros}</text><text text-anchor="middle" y="33" class="pt_">${petit}</text></g><g class="cadr" aria-hidden="true"><path d="M0-${RAYON_CADRAN - 4}V-${bout + 6}"/></g></svg>`;
}
function ficheCadran(M) {
  const ligne = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`,
    T = aujourdhui(),
    c = semTouche && semainesPrepa(M).S.find((x) => x.d === semTouche);
  // La semaine touchée : ses séances, dans l'ordre
  if (c) {
    const l = [
      ...c.W.map((w) => {
        const f = realise(w);
        return [
          w.d,
          `<button class="relw ${f ? 'faite' : ''}" data-a="ouvrir" data-x="${echapper(w.id)}"><span><b>${echapper(w.t)}</b><small>${majuscule(dateLisible(w.d, { weekday: 'long' }))}, ${dureeLisible(Math.round(f ? f.m : minutesSeance(w)))}${f ? '' : w.d < T ? ', manquée' : ''}</small></span>${signe(f ? 'coche' : 'droite')}</button>`,
        ];
      }),
      ...c.A.map((a) => [
        a.d,
        `<div class="relw faite"><span><b>${echapper(a.t)}</b><small>${majuscule(dateLisible(a.d, { weekday: 'long' }))}, ${dureeLisible(Math.round(a.m))}</small></span>${signe('coche')}</div>`,
      ]),
    ].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    return `${outilsSemaine(c.d)}${l.map((x) => x[1]).join('') || `<p>${c.vide ? 'Séances pas encore écrites' : 'Aucune séance cette semaine'}</p>`}`;
  }
  const faites = M.L.filter((x) => x.ok),
    minutes = (l) => l.reduce((a, x) => a + (realise(x)?.m || minutesSeance(x)), 0),
    km = (l) => Math.round(l.reduce((a, x) => a + (kmFaits(x) || (x.s === 'run' ? kmEstimes(x) : 0)), 0)),
    h = (m) => (m < 60 ? dureeLisible(m) : Math.round(m / 60) + '\u00a0h'),
    sur = (a, b, f = (x) => x) => (a ? `${f(a)}<small>\u00a0/ ${f(b)}</small>` : f(b)),
    kt = km(M.L);
  return `${
    M.L.length > 4
      ? cellules([
          [sur(faites.length, M.L.length), 'séances'],
          [sur(minutes(faites), minutes(M.L), h), 'de sport'],
          kt && [sur(km(faites), kt), 'km à pied'],
        ])
      : ''
  }${ligne('En ce moment', `${M.phase}${M.semaines > 1 ? `, ${M.semaines}\u00a0semaines` : ', dernière semaine'}`)}${M.suivante ? ligne('Prochaine séance', `${echapper(M.suivante.t)}, ${M.suivante.d === aujourdhui() ? "aujourd'hui" : ecartJours(aujourdhui(), M.suivante.d) < 7 ? nommerJour(M.suivante.d).toLowerCase() : 'le ' + dateLisible(M.suivante.d, { day: 'numeric', month: 'long' })}`) : ''}`;
}
function blocCadran() {
  const M = etatPrepa();
  if (!M) return '';
  const g = M.but;
  return `<section class="cdbl crel"><button class="relt" data-a="but" data-x="${echapper(g.id)}" aria-label="Modifier l'objectif ${echapper(g.n)}"><span><b>${echapper(g.n)}</b><small>${echapper(nomObjectif(g))}, ${dateLisible(g.d, { day: 'numeric', month: 'long' })}${g.o ? '. But\u00a0:\u00a0' + echapper(g.o).replace(/ /g, '\u00a0') : ''}</small></span>${signe('droite')}</button><div id="cad">${dessinCadran(M)}</div><div class="dblf" id="relf" aria-live="polite">${ficheCadran(M)}</div></section>`;
}
// Le trait balaie le tour, les semaines s'allument sur son passage
function animerCadran(h = $('cad')) {
  const s = h?.querySelector('.cad');
  if (!s) return;
  const L = [...s.querySelectorAll('.cads')],
    duree = 1100;
  anime(
    s.querySelector('.cadr'),
    [
      { transform: 'rotate(0)', opacity: 1 },
      { transform: 'rotate(360deg)', opacity: 1 },
    ],
    duree,
    0,
    'linear',
  );
  L.forEach((e, i) => anime(e, [{ opacity: 0 }, { opacity: 1 }], 260, (i / L.length) * duree));
  s.querySelectorAll('.cadi, .cadb, .cad > text').forEach((e) => anime(e, [{ opacity: 0 }, {}], 400, duree));
  anime(s.querySelector('.cadc'), [{ opacity: 0, transform: 'scale(.8)' }, {}], 420, 250, REBOND);
}
Object.assign(ACTIONS, {
  cadsem: (d) => {
    const M = etatPrepa();
    semTouche = semTouche === d ? '' : d;
    reecriture = false;
    $('cad').innerHTML = dessinCadran(M);
    $('relf').innerHTML = ficheCadran(M);
    $('relf')
      .querySelectorAll('.relw')
      .forEach((e, i) => anime(e, [{ opacity: 0, transform: 'translateY(10px)' }, {}], 240, i * 35));
  },
});
