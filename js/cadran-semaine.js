// Dans une semaine du cadran : sept jours en anneau fin, et les séances à venir se déplacent du bout du doigt.
const TRAITS_JOUR = 8, // traits par jour
  MINUTES_TRAIT = 13;
let semDedans = '', // le lundi de la semaine ouverte
  jourVise = '',
  volCadran = null; // séance tenue : { o, d, x, y }
const semaineOuverte = (P) => semDedans && P.S.find((x) => x.d === semDedans);
// Les séances d'un jour, prévues, faites ou relevées par la montre
const seancesCadran = (c, d) => [
  ...c.W.filter((w) => w.d === d).map((w) => {
    const f = realise(w);
    return {
      id: w.id,
      s: w.s,
      i: iconeSport(w),
      t: w.t,
      m: Math.round(f ? f.m : minutesSeance(w)),
      v: mesureSeance(w, c.mesure),
      ok: !!f,
      manquee: !f && d < aujourdhui(),
      bouge: !f && !!seances[w.id],
    };
  }),
  ...c.A.filter((a) => a.d === d).map((a) => ({
    id: a.id,
    s: a.s,
    i: a.s,
    t: a.t,
    m: Math.round(a.m),
    v: mesureActivite(a, c.mesure),
    ok: true,
  })),
];
// Répartit les traits d'un jour entre ses séances, au milieu de sa part
function placerTraits(l) {
  const v = l.map((o) => Math.max(2, Math.round(o.m / MINUTES_TRAIT))),
    k = Math.min(1, TRAITS_JOUR / v.reduce((a, b) => a + b, 0)),
    c = v.map((n) => Math.max(1, Math.floor(n * k)));
  let n = Math.max(0, Math.floor((TRAITS_JOUR - c.reduce((a, b) => a + b, 0)) / 2));
  return l.map((o, i) => ({ o, a: n, b: (n += c[i]) }));
}
const angleTrait = (j, k) => ((j + ((k + 0.5) / TRAITS_JOUR) * 0.88 + 0.06) / 7) * 2 * Math.PI - Math.PI / 2;
const coul = (s) => `var(--${SPORTS_BASE[s] ? s : 'autre'})`;
function anneauSemaine(c) {
  const v = volCadran;
  return [...Array(7)]
    .map((_, j) => {
      const d = ajouterJours(c.d, j),
        l = seancesCadran(c, d).filter((o) => o.id !== v?.o.id);
      // La place que prendra la séance tenue
      if (v?.d === d) l.push({ ...v.o, fantome: true });
      const P = placerTraits(l),
        traits = [...Array(TRAITS_JOUR)]
          .map((_, k) => {
            const p = P.find((x) => k >= x.a && k < x.b),
              a = angleTrait(j, k);
            return `<path d="M${pointCadran(87, a)}L${pointCadran(114, a)}" ${p ? `class="${p.o.fantome ? 'fant' : p.o.ok ? 'ok' : p.o.manquee ? 'manq' : 'prev'}" style="--c:${coul(p.o.s)}"` : ''}/>`;
          })
          .join(''),
        icones = P.filter((x) => !x.o.fantome)
          .map((x) => {
            const a = angleTrait(j, (x.a + x.b - 1) / 2);
            return `<g transform="translate(${pointCadran(129, a)})" class="${x.o.manquee ? 'manq' : ''}" style="color:${coul(x.o.s)}">${icone(x.o.i).replace('<svg ', '<svg x="-8.500" y="-8.500" width="17" height="17" ')}</g>`;
          })
          .join(''),
        m = ((j + 0.5) / 7) * 2 * Math.PI - Math.PI / 2,
        vu = v ? v.d : jourVise;
      return `<g class="cadj ${vu ? (vu === d ? 'on' : 'loin') : ''}" style="--x:${(Math.cos(m) * 4).toFixed(2)}px;--y:${(Math.sin(m) * 4).toFixed(2)}px">${traits}${icones}<text x="${(156 * Math.cos(m)).toFixed(1)}" y="${(152 * Math.sin(m) + 4.5).toFixed(1)}" text-anchor="middle" class="${d === aujourdhui() ? 'auj' : ''}">${dateLisible(d, { weekday: 'short' }).replace('.', '')}</text></g>`;
    })
    .join('');
}
function centreSemaine(c) {
  const v = volCadran,
    nom = (d) => dateLisible(d, { weekday: 'long' }),
    l = jourVise ? seancesCadran(c, jourVise) : [],
    [gros, petit] = v
      ? [v.o.t, v.d ? 'vers ' + nom(v.d) : 'lâche pour annuler']
      : jourVise
        ? [
            l.length
              ? direMesure(
                  l.reduce((a, o) => a + o.v, 0),
                  c.mesure,
                )
              : 'Repos',
            nom(jourVise) + (l.length > 1 ? `, ${l.length}\u00a0séances` : ''),
          ]
        : [
            direMesure(c.mesure === 'h' ? c.minutes : c.fait + c.reste, c.mesure),
            `${dateLisible(c.d, { day: 'numeric', ...(c.d.slice(0, 7) === ajouterJours(c.d, 6).slice(0, 7) ? {} : { month: 'short' }) })} au ${dateLisible(ajouterJours(c.d, 6), { day: 'numeric', month: 'short' })}`,
          ],
    court = gros.length > 14 ? gros.slice(0, 13).trim() + '…' : gros;
  return `<circle r="76" fill="transparent"/><text class="big_" text-anchor="middle" y="6" style="font-size:${Math.min(34, Math.round(205 / Math.max(5, court.length)))}px">${echapper(court)}</text>${sousCentre(petit, v || (jourVise && !l.length) ? '' : c.mesure, 30)}`;
}
function dessinSemaine(c) {
  const zones = [...Array(7)]
    .map((_, j) => {
      const d = ajouterJours(c.d, j),
        l = seancesCadran(c, d),
        t = (k) => (k / 7) * 2 * Math.PI - Math.PI / 2;
      return `<path class="zone" d="${arcCadran(122, t(j), t(j + 1))}" data-a="cadjour" data-x="${d}" role="button" tabindex="0" aria-label="${dateLisible(d)}, ${l.map((o) => echapper(o.t)).join(', ') || 'repos'}"/>`;
    })
    .join('');
  return `<svg class="cad cadsm" viewBox="-170 -170 340 340" role="group" aria-label="Semaine du ${dateLisible(c.d, { day: 'numeric', month: 'long' })}"><g id="cadq">${anneauSemaine(c)}</g><g class="cads">${zones}</g><g class="cadc" data-a="cadsort">${centreSemaine(c)}</g><g id="cadv"></g></svg>`;
}
// Le contenu change, les zones touchées restent : sinon le geste en cours se perdrait
function rafraichirSemaine(c) {
  $('cadq').innerHTML = anneauSemaine(c);
  $('cad').querySelector('.cadc').innerHTML = centreSemaine(c);
}
function montrerCadran(sens) {
  const M = etatCadran(),
    P = semainesPrepa(M, mesureCadran),
    c = semaineOuverte(P);
  $('cad').innerHTML = `${c ? '' : pilulesCadran(P)}${c ? dessinSemaine(c) : dessinCadran(M, P)}`;
  montrerFicheCadran(M);
  const cad = $('cad');
  if (sens > 0)
    cad.querySelectorAll('.cadj').forEach((g, j) => {
      g.querySelectorAll('path').forEach(
        (e, k) =>
          e.parentNode === g && anime(e, [{ opacity: 0, transform: 'scale(.72)' }, {}], 300, j * 55 + k * 9),
      );
      g.querySelectorAll('g, text').forEach((e) => anime(e, [{ opacity: 0 }, {}], 260, j * 55 + 140));
    });
  else
    cad
      .querySelectorAll('.cads')
      .forEach((e, i, L) =>
        anime(e, [{ opacity: 0, transform: 'scale(.86)' }, {}], 300, (i / L.length) * 260),
      );
  anime(cad.querySelector('.cadc'), [{ opacity: 0 }, {}], 260, 60);
}
// Les autres semaines s'effacent, puis les jours font le tour
function entrerSemaine(d) {
  semDedans = semTouche = d;
  jourVise = '';
  reecriture = false;
  const L = CALME.matches
    ? []
    : [...$('cad').querySelectorAll('.cads, .cadm, .cadk, .cad > text, .cadi, .cadb')];
  L.forEach((e) =>
    e.animate([{}, { opacity: 0, ...(e.dataset.x === d ? { transform: 'scale(1.25)' } : {}) }], {
      duration: 190,
      fill: 'forwards',
      easing: 'ease-in',
    }),
  );
  setTimeout(() => $('cad') && semDedans === d && montrerCadran(1), L.length ? 180 : 0);
}
const pilulesCadran = (P) => {
  const L = [
    ['charge', 'Charge'],
    ['km', 'Km à pied'],
    ['h', 'Heures'],
  ].filter(([k]) => k !== 'km' || P.aPied);
  return `<div class="cadm" role="group" aria-label="Mesure affichée">${L.map(([k, n]) => `<button data-a="cadmes" data-x="${k}" aria-pressed="${mesureCadran === k}">${n}</button>`).join('')}</div>`;
};
// Le doigt attrape la séance la plus proche dans le jour touché
function attraperSeance(c, j, angle) {
  const P = placerTraits(seancesCadran(c, ajouterJours(c.d, j))),
    ecart = (x) => {
      const e = Math.abs(angleTrait(j, (x.a + x.b - 1) / 2) - angle) % (2 * Math.PI);
      return Math.min(e, 2 * Math.PI - e);
    };
  return P.sort((a, b) => ecart(a) - ecart(b))[0]?.o;
}
function porterSeance(c, x, y, d) {
  const v = volCadran,
    change = d !== v.d;
  v.d = d;
  $('cadv').innerHTML ||=
    `<g style="color:${coul(v.o.s)}"><circle r="22"/>${icone(v.o.i).replace('<svg ', '<svg x="-12" y="-12" width="24" height="24" ')}</g>`;
  $('cadv').setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  if (!change) return;
  rafraichirSemaine(c);
  navigator.vibrate?.(5);
}
function lacherSeance(c, valide) {
  const { o, d } = volCadran,
    w = seances[o.id];
  volCadran = null;
  jourVise = '';
  if (valide && w && d && d !== w.d) {
    memoireLocale.s('cad-deplace', 1);
    appliquerSeances([[o.id, { ...w, d }]], 'Déplacée au ' + dateLisible(d));
    anime(
      $('cad')?.querySelectorAll('.cadj')[ecartJours(c.d, d)],
      [{ transform: 'scale(1.09)' }, {}],
      380,
      0,
      REBOND,
    );
  } else {
    $('cadv').innerHTML = '';
    rafraichirSemaine(c);
  }
}
Object.assign(ACTIONS, {
  cadmes: (k) => {
    mesureCadran = k;
    const M = etatCadran(),
      P = semainesPrepa(M, k);
    $('cad').innerHTML = pilulesCadran(P) + dessinCadran(M, P);
    $('cad')
      .querySelectorAll('.cads')
      .forEach((g) =>
        g
          .querySelectorAll('.ok, .aven, .vide')
          .forEach((e, i) => anime(e, [{ opacity: 0 }, {}], 200, i * 32)),
      );
  },
  cadentre: entrerSemaine,
  cadsort: () => {
    if (jourVise) return ACTIONS.cadjour(jourVise);
    semDedans = '';
    montrerCadran(-1);
  },
  cadtout: () => {
    semDedans = jourVise = semTouche = '';
    montrerCadran(-1);
  },
  cadcentre: () => {
    const M = etatCadran();
    reecriture = false;
    viserSemaine('', M, semainesPrepa(M, mesureCadran));
    montrerFicheCadran(M);
  },
  cadjour: (d) => {
    const M = etatCadran();
    jourVise = jourVise === d ? '' : d;
    rafraichirSemaine(semaineOuverte(semainesPrepa(M, mesureCadran)));
    montrerFicheCadran(M);
  },
});
