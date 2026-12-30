// Écran Aujourd'hui. En-tête : quoi faire, la semaine en blocs, puis le chemin jusqu'à l'objectif.
let semaineRoute = '';
const seancesDuJour = (d) => journee(d).w.filter((w) => w.s !== 'repos'),
  // Séances (faites ou prévues) et activités libres d'un jour, avec leur durée
  contenuDuJour = (d) => [
    ...seancesDuJour(d).map((w) => {
      const r = realise(w);
      return { s: w.s, m: r?.m || minutesSeance(w), f: !!r };
    }),
    ...journee(d)
      .a.filter((a) => !a.pris)
      .map((a) => ({ s: a.s, m: a.m, f: true })),
  ];
// La prochaine journée avec une séance, dans les 7 jours qui suivent
function prochaineJournee() {
  for (let i = 1; i < 8; i++) {
    const l = seancesDuJour(ajouterJours(aujourdhui(), i));
    if (l.length) return l;
  }
  return [];
}
const nommerJour = (d) =>
  ecartJours(aujourdhui(), d) === 1 ? 'Demain' : majuscule(dateLisible(d, { weekday: 'long' }));

// L'anneau de l'accueil : la séance du jour, sinon ce qui vient d'être fait, sinon la prochaine en veilleuse
function heros(aFaire, suite) {
  const faites = seancesDuJour(aujourdhui()).filter(realise),
    S = aFaire.length ? aFaire : faites.length ? faites : suite,
    minutes = (l, f) => dureeLisible(l.reduce((a, w) => a + f(w), 0));
  if (!S.length) return { anneau: '', bouton: '' };
  const w = S[0],
    seule = S.length === 1,
    k = seule && aFaire.length ? kmEstimes(w) : 0,
    d = aFaire.length ? minutes(S, minutesSeance) : faites.length ? minutes(S, (x) => realise(x).m) : 'Repos',
    centre = `${icone(aFaire.length ? (seule ? iconeSport(w) : 'jour') : faites.length ? 'coche' : 'repos')}<b class="${d.length > 6 ? 'long' : ''}">${d}</b>${
      aFaire.length && seule && (w.h || k >= 3)
        ? `<span>${w.h ? 'à ' + w.h : `≈ ${Math.round(k)} km`}</span>`
        : ''
    }`;
  return {
    anneau: `<button class="rond_ ${aFaire.length || faites.length ? '' : 'calme'}" data-a="ouvrir" data-x="${echapper(w.id)}" aria-label="Ouvrir ${echapper(w.t)}">${anneauSeances(S)}${centre}</button>`,
    bouton:
      aFaire.length && seule && w.x?.length
        ? `<button class="go gros" data-a="lgo" data-x="${echapper(w.id)}">${w.deb ? 'Reprendre la séance' : 'Commencer la séance'}</button>`
        : aFaire.length && seule
          ? `<button class="go gros" data-a="ouvrir" data-x="${echapper(w.id)}">Voir la séance</button>`
          : '',
  };
}
// La couleur du ciel suit la fatigue, sur toutes les pages
function humeurCiel(I) {
  const b = I.formeFiable ? Math.round(courbeCharge().at(-1).b) : 0,
    z = b > 5 ? 'frais' : b < -20 || I.effort?.niveau === 'trop' ? 'fatigue' : 'stable';
  return (document.documentElement.dataset.ciel = z);
}
function entete() {
  const I = indicateurs(),
    z = humeurCiel(I);
  // L'en-tête n'existe que sur l'accueil : inutile de le dessiner ailleurs
  if (vue !== 'jour') return;
  const T = aujourdhui(),
    aFaire = seancesDuJour(T).filter((w) => !realise(w)),
    vide = !toutesActivites().length && !Object.keys(seances).length,
    suite = prochaineJournee(),
    detail = (l) => l.map((w) => w.t + ', ' + dureeLisible(minutesSeance(w))).join(' puis ');
  $('date').textContent = majuscule(dateLisible(T));
  $('titre').textContent = vide
    ? 'Ta première marche commence ici'
    : aFaire.length > 1
      ? aFaire.length + " séances aujourd'hui"
      : aFaire.length
        ? aFaire[0].t
        : I.faites.some((x) => x.d === T)
          ? "C'est fait pour aujourd'hui"
          : "Repos aujourd'hui";
  // Une seule séance : l'anneau dit déjà la durée et l'heure
  const conseil =
    z === 'fatigue'
      ? 'Ta charge est élevée, vas-y doucement.'
      : z === 'frais'
        ? 'Tu es frais, profites-en.'
        : tonActuel().go;
  $('sous').textContent = aFaire.length
    ? [aFaire.length > 1 && detail(aFaire), conseil].filter(Boolean).join('. ')
    : suite.length
      ? nommerJour(suite[0].d) + ' : ' + detail(suite)
      : vide
        ? 'Crée une séance, ou demande une prépa à ton coach.'
        : '';
  const H = heros(aFaire, suite);
  $('heros').innerHTML = H.anneau;
  $('lance').innerHTML = H.bouton;
  $('semaine').innerHTML = vide ? '' : semaineEnBlocs(I.semaine);
  $('route').innerHTML = vide ? '' : routeObjectif();
}

// Un bloc en volume, à la couleur du sport. (x, y) = coin bas gauche de la face.
function blocSport(x, y, l, h, p, s) {
  const k = p * 0.7,
    cote = `M${x + l},${y}l${p},${-k}v${-h}l${-p},${k}z`,
    dessus = `M${x},${y - h}l${p},${-k}h${l}l${-p},${k}z`;
  return `<path d="M${x},${y}v${-h}h${l}v${h}z${cote}${dessus}" fill="var(--${s})"/><path d="${dessus}" fill="#fff" opacity=".42"/><path d="${cote}" fill="#1a0838" opacity=".38"/>`;
}
function semaineEnBlocs(s) {
  const T = aujourdhui(),
    lu = lundi(T),
    J = [...Array(7)].map((_, i) => {
      const d = ajouterJours(lu, i),
        l = contenuDuJour(d);
      return { d, l, m: l.reduce((a, x) => a + x.m, 0) };
    }),
    max = Math.max(100, ...J.map((j) => j.m)),
    H = 78;
  return `<div class="sj">${J.map(({ d, l, m }) => {
    let y = 100;
    const passe = d < T,
      fini = l.length && l.every((x) => x.f);
    return `<button data-a="aller" data-x="${d}" class="${d === T ? 'auj' : ''}" aria-label="${dateLisible(d)}, ${l.length ? dureeLisible(m) + (fini ? ', fait' : ' prévues') : 'repos'}"><small>${m ? dureeLisible(m) : ''}</small><svg viewBox="0 0 44 102" aria-hidden="true">${
      l.length
        ? l
            .map((x) => {
              const h = Math.max(9, (x.m / max) * H),
                g = `<g ${passe && !x.f ? 'opacity=".3"' : ''}>${blocSport(4, y, 27, h, 10, x.s)}</g>`;
              y -= h + 2;
              return g;
            })
            .join('')
        : '<path d="M8,99h24" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".28"/>'
    }${fini ? `<path d="M11,${y + 14}l5,5 9-10" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>` : ''}</svg><span>${JOURS_COURTS[jourSemaine(d)]}</span></button>`;
  }).join(
    '',
  )}</div><p class="bilan">${s.prevu ? (s.fait ? `<b>${s.fait} sur ${s.prevu}</b> ${s.prevu > 1 ? 'séances faites' : 'séance faite'} cette semaine` : `<b>${nbSeances(s.prevu)}</b> à faire cette semaine`) : s.fait ? `<b>${s.fait}</b> séance${s.fait > 1 ? 's' : ''} cette semaine` : 'Rien de prévu cette semaine'}</p>`;
}

// De cette semaine à l'objectif : une colonne par semaine, sa hauteur est le temps d'entraînement
function routeObjectif() {
  const T = aujourdhui(),
    lu = lundi(T),
    g = prochainObjectif();
  if (!g) return '';
  const n = Math.round(ecartJours(lu, lundi(g.d)) / 7) + 1,
    j = ecartJours(T, g.d),
    tete = `<button class="ro" data-a="vue" data-x="prepa"><b>${echapper(g.n)}</b><span>${j ? 'J-' + j : "C'est aujourd'hui"}</span></button>`;
  if (n < 2 || n > 30) return tete;
  const S = [...Array(n)].map((_, i) => {
      const l = ajouterJours(lu, 7 * i),
        w = [...Array(7)].flatMap((_, k) => seancesDuJour(ajouterJours(l, k)));
      return { l, n: w.length, m: w.reduce((a, x) => a + minutesSeance(x), 0) };
    }),
    max = Math.max(60, ...S.map((x) => x.m)),
    L = 340,
    H = 112,
    pas = (L - 10) / n,
    l = Math.min(30, pas * 0.7),
    p = Math.min(10, pas * 0.3),
    sol = H - 11,
    haut = sol - 29,
    c = S.find((x) => x.l === semaineRoute) || S[0],
    pic = S.reduce((a, x) => (x.m > a.m ? x : a));
  const quand =
      c.l === lu ? 'Cette semaine' : 'Semaine du ' + dateLisible(c.l, { day: 'numeric', month: 'short' }),
    texte = !c.n
      ? 'rien de prévu'
      : `${c.n} séance${c.n > 1 ? 's' : ''}, ${dureeLisible(c.m)}${c === pic && n > 2 ? ', la plus grosse' : ''}`;
  return `${tete}<svg viewBox="0 0 ${L} ${H}" role="group" aria-label="Temps prévu par semaine jusqu'à l'objectif">${S.map(
    (x, i) => {
      const X = 2 + i * pas,
        h = x.m ? Math.max(5, (x.m / max) * haut) : 3;
      return `<g class="sm_ ${x === c ? 'on' : ''}" data-a="route" data-x="${x.l}" role="button" tabindex="0" aria-label="Semaine du ${dateLisible(x.l, { day: 'numeric', month: 'long' })}, ${dureeLisible(x.m)}"><path d="M${X - 1},0h${pas}v${H}h${-pas}z" fill="transparent"/>${colonne(X, sol, l, h, p, haut / 5, haut)}${i === n - 1 ? `<path d="M${X + l / 2 + p / 2},${sol - h - p * 0.4}v-25" stroke="currentColor" stroke-width="2.500"/><path d="M${X + l / 2 + p / 2 + 1},${sol - 25 - h - p * 0.4}l-16,5.500 16,5.500z" fill="var(--pink)"/>` : ''}${x === c ? `<circle cx="${X + l / 2}" cy="${H - 3.5}" r="3" fill="currentColor"/>` : ''}</g>`;
    },
  ).join('')}</svg><p class="rt_"><b>${quand}</b> : ${texte}</p>`;
}
function vueAujourdhui() {
  const T = aujourdhui(),
    j = journee(T),
    libres = j.a.filter((a) => !a.pris),
    // La séance du jour est déjà en grand au-dessus
    enGrand = seancesDuJour(T).filter((w) => !realise(w)),
    jour =
      j.w
        .filter((w) => enGrand.length !== 1 || w.id !== enGrand[0].id)
        .map(carteSeance)
        .join('') + libres.map(carteActivite).join(''),
    suite = enGrand.length > 1 ? [] : prochaineJournee();
  {
    const m = memoireLocale.g('mot');
    // Écrit pour d'autres séances, il ne vaut plus rien
    mot = m?.d === T && m.c === etatDuMot() ? m.t : '';
  }
  const enC = Object.entries(seances).find(([, w]) => w.deb && !w.fait && w.x);
  return `${enC && !(enGrand.length === 1 && enGrand[0].id === enC[0]) ? `<div class="prop" style="margin-bottom:24px"><b>${echapper(enC[1].t)} en cours</b><p class="mut sm">Commencée ${dateLisible(versCle(new Date(enC[1].deb))) === dateLisible(T) ? "aujourd'hui" : 'le ' + dateLisible(versCle(new Date(enC[1].deb)))}</p><div class="act"><button class="go" data-a="lgo" data-x="${echapper(enC[0])}">Reprendre</button></div></div>` : ''}<div class="duo"><section>${carteTapis()}${
    jour || !suite.length
      ? `<div class="tt"><h2>Aujourd'hui</h2><button data-a="ajout" data-x="${T}">Ajouter</button></div>${jour || '<p class="mut">Rien de prévu. Profite, ou demande une séance au coach.</p>'}`
      : ''
  }${suite.length ? `<div class="tt" ${jour ? 'style="margin-top:26px"' : ''}><h2>${nommerJour(suite[0].d)}</h2>${jour ? '' : `<button data-a="ajout" data-x="${suite[0].d}">Ajouter</button>`}</div>${suite.map(carteSeance).join('')}` : ''}</section>
 <section class="sec">${carteBocal()}${carteKaizen()}${carteNutrition()}<div class="tt"><h2>Le mot du coach</h2>${boutonTon()}</div><p class="txt" id="mot">${echapper(mot) || '<span class="mut">Ton coach lit tes derniers jours et te dit quoi faire maintenant.</span>'}</p><div class="act"><button class="${mot ? '' : 'go'}" data-a="mot">${mot ? 'Actualiser' : 'Demander au coach'}</button></div></section></div>`;
}
