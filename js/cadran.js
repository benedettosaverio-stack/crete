// Le cadran : toute la prépa sur un tour, un secteur par semaine jusqu'à l'objectif.
// La longueur donne la charge ; vif = fait, sombre = à venir.
const CRANS_SEMAINE = 10, // blocs par secteur
  RAYON_CADRAN = 82, // rayon du premier bloc
  PAS_CADRAN = 6.2;
let semTouche = '', // le lundi de la semaine touchée
  mesureCadran = 'charge'; // ce que montre la longueur : charge, km ou h
// Premier jour de la prépa : sa première séance prévue. Les routines et l'historique de la montre
// n'en font pas partie, et après trois semaines sans rien c'est une autre période.
function debutPrepa(limite, fin) {
  const T = aujourdhui(),
    J = Object.entries(parJour())
      .filter(([d, j]) => d > limite && d <= fin && j.w.some((w) => w.s !== 'repos' && !w.rt))
      .map(([d]) => d)
      .sort();
  let debut = J[0];
  for (let i = 1; i < J.length && J[i] <= T; i++) if (ecartJours(J[i - 1], J[i]) > 21) debut = J[i];
  return debut && debut < T ? debut : lundi(T);
}
// Sans prépa : tous les entraînements des derniers mois
function etatLibre() {
  const T = aujourdhui(),
    jusqu = ajouterJours(lundi(T), 6),
    avant = ajouterJours(lundi(T), -25 * 7 - 1);
  return Object.entries(parJour()).some(
    ([d, j]) => d > avant && d <= jusqu && (j.a.length || j.w.some(realise)),
  )
    ? { libre: true, jusqu, avant, vides: [] }
    : null;
}
const etatCadran = () => etatPrepa() || etatLibre();
function etatPrepa() {
  const T = aujourdhui(),
    Z = saison(),
    but = Z[0]?.but;
  if (!but) return null;
  // La prépa part de la création de l'objectif, ou du lendemain de l'objectif précédent
  const limite = config.goals
      .filter((g) => g.d < T)
      .reduce((m, g) => (g.d > m ? g.d : m), but.cr ? ajouterJours(but.cr, -1) : ''),
    avant = [limite, ajouterJours(debutPrepa(limite, but.d), -1)].sort()[1],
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
    jusqu: but.d,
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
// Semaine par semaine : charge faite, charge encore prévue.
// Pendant une prépa, seules ses séances comptent ; sinon, tout ce qui a été fait.
function semainesPrepa(M, mesure = 'charge') {
  const T = aujourdhui(),
    J = parJour(),
    dans = (d) => d > M.avant && d <= M.jusqu,
    premier = Object.keys(J)
      .filter((d) => dans(d) && ((M.libre && J[d].a.length) || J[d].w.some((w) => w.s !== 'repos')))
      .sort()[0],
    // Au plus un an, pour rester lisible
    d0 = lundi([premier && premier < T ? premier : T, ajouterJours(M.jusqu, -51 * 7)].sort().at(-1)),
    n = ecartJours(d0, lundi(M.jusqu)) / 7 + 1,
    S = [...Array(n)].map((_, i) => {
      const d = ajouterJours(d0, 7 * i),
        jours = [...Array(7)].map((_, k) => ajouterJours(d, k)).filter(dans),
        W = jours.flatMap((j) =>
          journee(j)
            .w.filter((w) => w.s !== 'repos')
            .map((w) => ({ ...w, d: j })),
        ),
        A = M.libre ? jours.flatMap((j) => journee(j).a.filter((a) => !a.pris)) : [],
        vide = M.vides.find((x) => x.d === d),
        // Une séance manquée ne sera plus faite : elle laisse un creux
        reste = W.filter((w) => !realise(w) && w.d >= T);
      const F = W.filter(realise),
        somme = (l, f) => l.reduce((a, x) => a + f(x), 0),
        // Pour chaque mesure : fait, puis encore prévu. Une semaine pas encore écrite suit la durée visée
        V = {
          charge: [
            somme(F, (w) => realise(w).t) + somme(A, chargeActivite),
            somme(reste, chargePrevue) + (vide ? vide.h * 45 : 0),
          ],
          h: [
            somme(F, (w) => realise(w).m) + somme(A, (a) => a.m),
            somme(reste, minutesSeance) + (vide ? vide.h * 60 : 0),
          ],
          km: [
            somme(F, (w) => (['run', 'force'].includes(w.s) ? kmFaits(w) : 0)) +
              somme(A, (a) => (a.s === 'run' ? a.km || 0 : 0)),
            somme(reste, (w) => (['run', 'force'].includes(w.s) ? kmEstimes(w) : 0)),
          ],
        };
      return {
        d,
        mesure,
        W,
        A,
        vide: !!vide,
        fait: V[mesure][0],
        reste: V[mesure][1],
        aPied: V.km[0] + V.km[1] > 1,
        minutes:
          W.reduce((a, w) => a + (realise(w)?.m || (w.d >= T ? minutesSeance(w) : 0)), 0) +
          A.reduce((a, x) => a + x.m, 0) +
          (vide ? vide.h * 60 : 0),
      };
    });
  return {
    S,
    n,
    mesure,
    aPied: S.some((x) => x.aPied),
    ici: S.findIndex((x) => x.d === lundi(T)),
    max: Math.max(1, ...S.map((x) => x.fait + x.reste)),
  };
}
const pointCadran = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`,
  arcCadran = (r, a, b) =>
    `M${pointCadran(r, a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${pointCadran(r, b)}`;
// Au centre : le compte à rebours, ou la semaine choisie
// Une valeur dans la mesure choisie
const direMesure = (v, mesure) =>
    mesure === 'charge'
      ? String(Math.round(v))
      : mesure === 'km'
        ? Math.round(v) + '\u00a0km'
        : dureeLisible(Math.round(v)),
  // Un nombre seul ne se comprend pas : la charge porte son nom
  sousCentre = (petit, mesure, y) =>
    mesure === 'charge'
      ? `<text text-anchor="middle" y="${y}" class="pt_">de charge</text><text text-anchor="middle" y="${y + 18}" class="pt_">${petit}</text>`
      : `<text text-anchor="middle" y="${y}" class="pt_">${petit}</text>`,
  mesureSeance = (w, mesure) => {
    const f = realise(w);
    return mesure === 'charge'
      ? f
        ? f.t
        : chargePrevue(w)
      : mesure === 'km'
        ? ['run', 'force'].includes(w.s)
          ? f
            ? kmFaits(w)
            : kmEstimes(w)
          : 0
        : f
          ? f.m
          : minutesSeance(w);
  },
  mesureActivite = (a, mesure) =>
    mesure === 'charge' ? chargeActivite(a) : mesure === 'km' ? (a.s === 'run' ? a.km || 0 : 0) : a.m;
function centreCadran(M, { S, n, ici, mesure }, c) {
  const j = ecartJours(aujourdhui(), M.jusqu),
    jour = (d) => dateLisible(d, { day: 'numeric', month: 'short' }),
    [gros, petit] = c
      ? [
          !c.minutes ? 'Repos' : direMesure(mesure === 'h' ? c.minutes : c.fait + c.reste, mesure),
          `${jour(c.d)} au ${jour(ajouterJours(c.d, 6))}`,
        ]
      : M.libre
        ? [`${S.reduce((a, x) => a + x.A.length + x.W.filter(realise).length, 0)}`, 'séances']
        : [j ? 'J-' + j : 'Jour J', n > 1 ? `semaine ${ici + 1} sur ${n}` : 'dernière semaine'];
  return `<circle r="${RAYON_CADRAN - 6}" fill="transparent"/><text class="big_" text-anchor="middle" y="8" style="font-size:${gros.length > 6 ? 27 : gros.length > 5 ? 32 : 38}px">${gros}</text>${sousCentre(petit, c?.minutes ? mesure : '', 33)}`;
}
// gagne : charge de la séance qu'on vient de finir, pour faire pousser ses blocs
function dessinCadran(M, P = semainesPrepa(M), gagne = 0) {
  const { S, n, ici, max } = P,
    tour = 2 * Math.PI,
    jeu = Math.min(0.03, tour / n / 7),
    T = aujourdhui(),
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
        : i === n - 1 && !M.libre
          ? `<path class="cadb" d="${arcCadran(bout + 3.5, a, b)}"/>`
          : ''
    }${x.mois || ''}`;
  }).join('');
  const k = c ? S.indexOf(c) : ici;
  return `<svg class="cad ${c ? 'choix_c' : ''}" viewBox="-170 -170 340 340" role="group" aria-label="${M.libre ? 'Tes entraînements' : 'Ta prépa'}, ${n} semaine${n > 1 ? 's' : ''}">${secteurs}<g class="cadc" ${c ? 'data-a="cadcentre"' : ''}>${centreCadran(M, P, c)}</g><g class="cadk" style="transform:rotate(${(((k + 0.5) / n) * 360).toFixed(2)}deg)" aria-hidden="true"><circle cy="${-bout - 4}" r="6.500"/></g><g class="cadr" aria-hidden="true"><path d="M0-${RAYON_CADRAN - 4}V-${bout + 6}"/></g></svg>`;
}
function ficheCadran(M) {
  const ligne = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`,
    T = aujourdhui(),
    c = semTouche && semainesPrepa(M).S.find((x) => x.d === semTouche);
  // La semaine touchée : ses séances, dans l'ordre. Ouverte, on peut n'en garder qu'un jour
  if (c) {
    const dedans = semDedans === c.d,
      l = [
        ...c.W.map((w) => {
          const f = realise(w);
          return [
            w.d,
            `<button class="relw ${f ? 'faite' : ''}" data-a="ouvrir" data-x="${echapper(w.id)}"><span><b>${echapper(w.t)}</b><small>${majuscule(dateLisible(w.d, { weekday: 'long' }))}, ${dureeLisible(Math.round(f ? f.m : minutesSeance(w)))}${mesureCadran === 'charge' ? `, charge ${Math.round(mesureSeance(w, 'charge'))}` : ''}${f ? '' : w.d < T ? ', manquée' : ''}</small></span>${signe(f ? 'coche' : 'droite')}</button>`,
          ];
        }),
        ...c.A.map((a) => [
          a.d,
          `<div class="relw faite"><span><b>${echapper(a.t)}</b><small>${majuscule(dateLisible(a.d, { weekday: 'long' }))}, ${dureeLisible(Math.round(a.m))}${mesureCadran === 'charge' ? `, charge ${Math.round(chargeActivite(a))}` : ''}</small></span>${signe('coche')}</div>`,
        ]),
      ]
        .filter((x) => !dedans || !jourVise || x[0] === jourVise)
        .sort((a, b) => (a[0] < b[0] ? -1 : 1));
    if (dedans)
      return `<div class="osem">${memoireLocale.g('cad-deplace') || !c.W.some((w) => !realise(w) && seances[w.id]) ? '' : '<p>Glisse une séance vers un autre jour</p>'}<div class="actions"><button data-a="cadtout">Retour</button><button data-a="aller" data-x="${c.d}">Calendrier</button></div></div>${l.map((x) => x[1]).join('')}`;
    return `${l.length ? `<button class="go gros ouvs" data-a="cadentre" data-x="${c.d}">Ouvrir la semaine</button>` : ''}${outilsSemaine(c.d)}${l.map((x) => x[1]).join('') || `<p>${c.vide ? 'Séances pas encore écrites' : 'Aucune séance cette semaine'}</p>`}`;
  }
  if (M.libre) {
    const S = semainesPrepa(M).S,
      W = S.flatMap((x) => x.W.filter(realise)),
      A = S.flatMap((x) => x.A),
      total = Math.round(W.reduce((a, w) => a + realise(w).m, 0) + A.reduce((a, x) => a + x.m, 0)),
      km = Math.round(
        W.reduce((a, w) => a + (['run', 'force'].includes(w.s) ? kmFaits(w) : 0), 0) +
          A.reduce((a, x) => a + (x.s === 'run' ? x.km : 0), 0),
      );
    return cellules([
      [total < 60 ? dureeLisible(total) : Math.round(total / 60) + '\u00a0h', 'de sport'],
      [dureeLisible(Math.round(total / S.length)), 'par semaine'],
      km && [km, 'km à pied'],
    ]);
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
  const M = etatCadran();
  if (!M) return '';
  const g = M.but,
    P = semainesPrepa(M, mesureCadran),
    c = semaineOuverte(P),
    corps = `<div id="cad">${c ? dessinSemaine(c) : pilulesCadran(P) + dessinCadran(M, P)}</div><div class="dblf" id="relf" aria-live="polite">${ficheCadran(M)}</div></section>`;
  if (M.libre)
    return `<section class="cdbl crel"><h2>${semainesPrepa(M).n > 1 ? `Tes ${semainesPrepa(M).n} dernières semaines` : 'Ta semaine'}</h2>${corps}`;
  return `<section class="cdbl crel"><button class="relt" data-a="but" data-x="${echapper(g.id)}" aria-label="Modifier l'objectif ${echapper(g.n)}"><span><b>${echapper(g.n)}</b><small>${echapper(nomObjectif(g))}, ${dateLisible(g.d, { day: 'numeric', month: 'long' })}${g.o ? '. But\u00a0:\u00a0' + echapper(g.o).replace(/ /g, '\u00a0') : ''}</small></span>${signe('droite')}</button>${corps}`;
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
  s.querySelectorAll('.cadi, .cadb, .cadk, .cad > text').forEach((e) =>
    anime(e, [{ opacity: 0 }, {}], 400, duree),
  );
  anime(s.querySelector('.cadc'), [{ opacity: 0, transform: 'scale(.8)' }, {}], 420, 250, REBOND);
}
// Choisit une semaine sans redessiner : le secteur s'avance, le bouton le suit par le plus court chemin
function viserSemaine(d, M, P) {
  const svg = $('cad').querySelector('.cad'),
    c = P.S.find((x) => x.d === d),
    k = c ? P.S.indexOf(c) : P.ici,
    b = svg.querySelector('.cadk'),
    avant = parseFloat(b.style.transform.slice(7)),
    but = ((k + 0.5) / P.n) * 360,
    centre = svg.querySelector('.cadc');
  semTouche = c ? d : '';
  svg.classList.toggle('choix_c', !!c);
  svg.querySelectorAll('.cads').forEach((e) => {
    const oui = !!c && e.dataset.x === d;
    e.classList.toggle('on', oui);
    e.setAttribute('aria-pressed', oui);
  });
  b.style.transform = `rotate(${(avant + ((((but - avant) % 360) + 540) % 360) - 180).toFixed(2)}deg)`;
  centre.innerHTML = centreCadran(M, P, c);
  if (c) {
    centre.dataset.a = 'cadcentre';
  } else delete centre.dataset.a;
}
function montrerFicheCadran(M) {
  $('relf').innerHTML = ficheCadran(M);
  $('relf')
    .querySelectorAll('.relw')
    .forEach((e, i) => anime(e, [{ opacity: 0, transform: 'translateY(10px)' }, {}], 240, i * 35));
}
// Le doigt suit l'anneau comme une molette. Un geste vertical franc fait défiler la page, comme partout.
{
  let g = null,
    fini = 0;
  // La part du tour sous le doigt, sur n parts
  const part = (x, y, n) => {
      const a = Math.atan2(y - g.cy, x - g.cx) + Math.PI / 2,
        t = 2 * Math.PI;
      return Math.floor((((a % t) + t) % t) / (t / n)) % n;
    },
    poser = (cible, x, y) => {
      const svg = cible.closest?.('#cad .cad');
      g = null;
      if (!svg) return;
      const r = svg.getBoundingClientRect(),
        cx = r.left + r.width / 2,
        cy = r.top + r.height / 2,
        u = Math.hypot(x - cx, y - cy) / (r.width / 340);
      // Le centre et les coins laissent la page défiler
      if (u < RAYON_CADRAN - 8 || u > RAYON_CADRAN + CRANS_SEMAINE * PAS_CADRAN + 24) return;
      g = { cx, cy, x, y, t: performance.now(), mene: false, e: r.width / 340 };
      if (semDedans) {
        g.c = semaineOuverte(semainesPrepa(etatCadran(), mesureCadran));
        g.j = part(x, y, 7);
      }
    },
    // Vrai quand le geste pilote le cadran
    bouger = (x, y, souris) => {
      if (!g) return false;
      if (!g.mene) {
        const dx = Math.abs(x - g.x),
          dy = Math.abs(y - g.y);
        if (Math.max(dx, dy) < 5) return false;
        if (!souris && dy > dx && performance.now() - g.t < 140) {
          g = null;
          return false;
        }
        g.mene = true;
        g.M = etatCadran();
        g.P = semainesPrepa(g.M, mesureCadran);
        reecriture = false;
        if (g.c) {
          const o = attraperSeance(g.c, g.j, Math.atan2(g.y - g.cy, g.x - g.cx));
          if (o?.bouge) {
            volCadran = { o, d: ajouterJours(g.c.d, g.j) };
            jourVise = '';
          }
        }
      }
      if (g.c) {
        const X = (x - g.cx) / g.e,
          Y = (y - g.cy) / g.e,
          d = Math.hypot(X, Y) > 58 ? ajouterJours(g.c.d, part(x, y, 7)) : '';
        if (volCadran) porterSeance(g.c, X, Y, d);
        else if (d && d !== jourVise) {
          jourVise = d;
          rafraichirSemaine(g.c);
          navigator.vibrate?.(4);
        }
        return true;
      }
      const d = g.P.S[part(x, y, g.P.n)].d;
      if (d !== g.d) {
        g.d = d;
        viserSemaine(d, g.M, g.P);
        navigator.vibrate?.(4);
      }
      return true;
    },
    lacher = (e) => {
      if (g?.mene) {
        fini = performance.now();
        if (volCadran) lacherSeance(g.c, e?.type !== 'touchcancel' && e?.type !== 'touchstart');
        if ($('relf')) montrerFicheCadran(g.M);
      }
      g = null;
    };
  document.addEventListener(
    'touchstart',
    (e) => (e.touches.length === 1 ? poser(e.target, e.touches[0].clientX, e.touches[0].clientY) : lacher(e)),
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (e) => {
      if (g && bouger(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener('touchend', lacher);
  document.addEventListener('touchcancel', lacher);
  document.addEventListener('mousedown', (e) => e.button === 0 && poser(e.target, e.clientX, e.clientY));
  document.addEventListener('mousemove', (e) => g && e.buttons && bouger(e.clientX, e.clientY, true));
  document.addEventListener('mouseup', lacher);
  // Le clic qui suit un glissement ne doit pas annuler le choix
  addEventListener(
    'click',
    (e) => {
      if (performance.now() - fini < 350 && e.target.closest?.('#cad')) {
        e.stopPropagation();
        fini = 0;
      }
    },
    true,
  );
}
Object.assign(ACTIONS, {
  // Un premier toucher choisit la semaine, un second l'ouvre
  cadsem: (d) => {
    const M = etatCadran(),
      P = semainesPrepa(M, mesureCadran),
      c = P.S.find((x) => x.d === d);
    if (semTouche === d && c && c.W.length + c.A.length) return entrerSemaine(d);
    reecriture = false;
    viserSemaine(semTouche === d ? '' : d, M, P);
    montrerFicheCadran(M);
  },
});
