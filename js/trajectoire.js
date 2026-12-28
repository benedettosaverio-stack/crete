// Trajectoire : où tu en es face à ton objectif, et où ton plan t'emmène.
// Course à pied : un temps estimé. Force : un maxi. Le reste : ta forme et ta régularité, sans faux chrono.
// config.p.refs = [{ id, d, km, t }] : chronos ajoutés à la main, en secondes
const ENDURANCE = 1.1; // un temps grandit comme la distance puissance 1,1 ; affiné par ses propres chronos
const DISTANCES_CHRONO = { 5: '5 km', 10: '10 km', 21.0975: 'Semi', 42.195: 'Marathon' };
// Sur 5 ou 10 km sans nom clair, le temps visé tranche
const distanceVisee = (g) =>
  kmObjectif(g) || (g.k === '10k' ? ((lireChrono(g.o, g.k) || 3000) < 1700 ? 5 : 10) : 0);
// Vitesse tenable une heure, déduite d'un chrono ; et l'inverse
const vitesseHeure = (km, s, k) => km * (3600 / s) ** (1 / k),
  tempsSur = (km, v, k) => 3600 * (km / v) ** k;

// Toutes les courses à pied connues : { d, km, s (secondes), hr, chrono }
function coursesFaites() {
  const L = (config.p.refs || []).map((r) => ({ d: r.d, km: r.km, s: r.t, chrono: true }));
  for (const { d, m, s: w } of seancesFaites()) {
    const km = kmFaits(w) || w.km || 0,
      s = m * 60,
      allureS = km && s / km;
    if (!['run', 'comp'].includes(w.act?.s || w.s) || km < 3 || allureS < 150 || allureS > 600) continue;
    const chrono = w.s === 'comp' && km < 43;
    if (chrono && L.some((r) => r.chrono && r.d === d)) continue;
    L.push({ d, km, s, hr: w.act?.hr || w.fait?.hr || w.hr || 0, chrono });
  }
  return L.sort((a, b) => (a.d < b.d ? -1 : 1));
}
// Son endurance à lui, dès qu'il a deux chronos sur des distances bien différentes
function enduranceDe(C) {
  const k = [];
  for (const a of C)
    for (const b of C)
      if (b.km / a.km >= 1.8 && Math.abs(ecartJours(a.d, b.d)) <= 240)
        k.push(borner(Math.log(b.s / a.s) / Math.log(b.km / a.km), 1.04, 1.16));
  return k.length ? 0.4 * ENDURANCE + (0.6 * k.reduce((a, x) => a + x, 0)) / k.length : ENDURANCE;
}
// Temps estimé sur une distance, avec ce qu'on savait ce jour-là ; null sans aucune course
function estimerTemps(km, jour, C = coursesFaites()) {
  const { ltR, rep, pace } = config.p,
    su = C.filter((c) => c.d <= jour && ecartJours(c.d, jour) <= 270),
    k = enduranceDe(su.filter((c) => c.chrono)),
    O = [],
    sansFC = [];
  for (const c of su) {
    const age = ecartJours(c.d, jour);
    if (c.chrono) O.push([vitesseHeure(c.km, c.s, k), 5 * 0.5 ** (age / 60)]);
    else if (age > 70 || c.s < 900) continue;
    else if (c.hr >= ltR * 0.78 && c.hr <= ltR * 1.08) {
      // La FC dit à quelle part de son seuil il courait ; elle dérive un peu sur les longues sorties
      const effort = (c.hr / (1 + Math.max(0, c.s / 60 - 60) * 0.0004) - rep) / (ltR - rep);
      O.push([((c.km / c.s) * 3600) / effort, 0.5 ** (age / 28) * Math.min(1, c.s / 2700)]);
    } else if (!c.hr) sansFC.push([vitesseHeure(c.km, c.s, k), 1.5 * 0.5 ** (age / 28)]);
  }
  if (!O.length && !sansFC.length) return null;
  // L'allure seuil des réglages sert de départ, puis s'efface devant les vraies courses
  O.push([3600 / pace, 0.75]);
  const moyenne = () => O.reduce((a, [v, p]) => a + v * p, 0) / O.reduce((a, [, p]) => a + p, 0);
  let v = moyenne();
  // Sans FC, une course prouve seulement qu'on va au moins aussi vite
  for (const x of sansFC) if (x[0] > v) O.push(x);
  v = moyenne();
  const poids = O.reduce((a, [, p]) => a + p, 0),
    longue = Math.max(3, ...su.filter((c) => c.chrono || ecartJours(c.d, jour) <= 70).map((c) => c.km)),
    e = Math.sqrt(0.022 ** 2 + 0.07 ** 2 / poids + (0.035 * Math.max(0, Math.log(km / longue))) ** 2),
    t = tempsSur(km, v, k);
  return { t, e, bas: t * (1 - e), haut: t * (1 + e) };
}
// Part des séances tenues sur 4 semaines ; on suppose le plan suivi tant qu'on ne sait pas
function assiduite() {
  const { tenues, prevues } = indicateurs();
  return { tenues, prevues, part: prevues >= 4 ? tenues / prevues : 1 };
}
const FIABLE = 0.05;
function trajectoireChrono(g, km) {
  const T = aujourdhui(),
    C = coursesFaites(),
    ici = estimerTemps(km, T, C);
  if (!ici) return null;
  const H = [];
  for (let d = ajouterJours(T, -7 * 20); d < T; d = ajouterJours(d, 7)) {
    const x = estimerTemps(km, d, C);
    if (x) H.push({ d, v: x.t });
  }
  const sem = borner(ecartJours(T, g.d) / 7 - 1, 0, 16),
    // Progrès prudent d'une prépa suivie : 0,25 % par semaine
    t = ici.t * (1 - 0.0025 * sem * borner(assiduite().part, 0.4, 1)),
    e = Math.sqrt(0.6 * ici.e ** 2 + (0.0015 * sem) ** 2),
    fin = { d: g.d, v: t, bas: t * (1 - e), haut: t * (1 + e) },
    but = lireChrono(g.o, g.k),
    flou = ici.e > FIABLE && (!but || (but >= fin.bas && but <= ici.haut)),
    vers = `entre ${tempsLisible(fin.bas)} et ${tempsLisible(fin.haut)}`,
    [titre, texte] = !but
      ? ['Cap sur la ligne', `Avec ton plan, tu arriverais ${vers}.`]
      : but < fin.bas
        ? ['But très ambitieux', `Ton plan t'emmène plutôt ${vers}. Il faudrait un gros progrès pour ${g.o}.`]
        : but < fin.v
          ? ['Un peu juste', `Ton plan t'emmène ${vers}. ${g.o} reste possible, sans marge.`]
          : but < ici.t
            ? ['Dans la cible', `Ton plan t'emmène ${vers}. Continue comme ça pour ${g.o}.`]
            : ['En avance', `Tu vaux déjà ton but de ${g.o}. Ton plan t'emmène ${vers}.`];
  return {
    genre: 'chrono',
    nom: `${DISTANCES_CHRONO[km]}, si tu courais aujourd'hui`,
    grand: `${tempsLisible(ici.bas)} à ${tempsLisible(ici.haut)}`,
    H,
    ici: { v: ici.t, bas: ici.bas, haut: ici.haut },
    fin,
    but,
    butNom: g.o,
    sens: -1,
    // Trop peu de courses : un but dans la fourchette reste sans verdict
    titre: flou ? 'À confirmer' : titre,
    texte: flou
      ? `Pour l'instant, ton plan t'emmènerait ${vers}. Ajoute un chrono récent ou note tes courses avec la FC : la fourchette se resserrera.`
      : texte,
    // De 1 à 5 blocs, selon la largeur de l'estimation
    precision: borner(Math.round(6.2 - ici.e * 65), 1, 5),
  };
}
const tempsLisible = (s) => {
  const x = s >= 3600 ? Math.round(s / 60) * 60 : Math.round(s / 10) * 10;
  return x >= 3600
    ? `${Math.floor(x / 3600)}\u00a0h\u00a0${deuxChiffres(Math.floor(x / 60) % 60)}`
    : `${Math.floor(x / 60)}:${deuxChiffres(x % 60)}`;
};
// « Squat à 180 kg » : l'exercice et la charge visés, s'ils sont écrits
function maxiVise(o) {
  const t = cleNom(o),
    e = [
      ['squat', /squat/],
      ['bench', /couche|bench/],
      ['dead', /terre|deadlift|sdt/],
      ['press', /militaire|press\b/],
    ].find(([, r]) => r.test(t))?.[0],
    kg = +(/(\d{2,3})\s*kg/.exec(t) || /\b(\d{2,3})\b/.exec(t) || [])[1];
  return e ? { e, kg: kg || 0 } : null;
}
function trajectoireForce(g) {
  const T = aujourdhui(),
    vise = maxiVise(g.o),
    H0 = historiqueExercices(),
    lourds = Object.keys(H0).filter(
      (e) => !EXERCICES[e].u && H0[e].length > 1 && H0[e].at(-1).s.some((s) => !sansLest(EXERCICES[e], s.k)),
    ),
    e =
      vise?.e ||
      ['bench', 'squat', 'dead', 'press'].find((x) => lourds.includes(x)) ||
      lourds.sort((a, b) => H0[b].length - H0[a].length)[0],
    S = (H0[e] || [])
      .map((z) => ({ d: z.d, v: Math.max(...z.s.map((s) => maxiEstime(s.k, s.r))) }))
      .filter((z) => z.v && ecartJours(z.d, T) <= 140);
  if (!S.length) return null;
  // Le niveau : la meilleure séance des 4 dernières semaines connues
  const niveau = (d) =>
      Math.max(...S.filter((z) => z.d <= d && ecartJours(z.d, d) <= 28).map((z) => z.v), 0) ||
      S.findLast((z) => z.d <= d)?.v,
    v = niveau(T),
    sem = borner(ecartJours(T, g.d) / 7, 0, 16),
    p = 0.004 * sem * borner(assiduite().part, 0.4, 1),
    fin = { d: g.d, v: v * (1 + p), bas: v * (1 + p * 0.2 - 0.015), haut: v * (1 + p * 1.8 + 0.015) },
    kg = (x) => kilos(Math.round(x)) + '\u00a0kg',
    but = vise?.kg || 0,
    vers = `entre ${kg(fin.bas)} et ${kg(fin.haut)}`,
    [titre, texte] = !but
      ? ['Cap vers le haut', `Avec ton plan, tu arriverais ${vers}.`]
      : but <= v
        ? ['Objectif atteint', `Tu vaux déjà ${kg(but)}. Tu peux viser plus haut.`]
        : but <= fin.v
          ? ['Dans la cible', `Ton plan t'emmène ${vers}, pour ${kg(but)} visés.`]
          : but <= fin.haut
            ? ['Un peu juste', `Ton plan t'emmène ${vers}. ${kg(but)} reste possible, sans marge.`]
            : ['But très ambitieux', `Ton plan t'emmène plutôt ${vers}, pour ${kg(but)} visés.`];
  return {
    genre: 'force',
    nom: EXERCICES[e].n + ", aujourd'hui",
    grand: kg(v),
    H: S.filter((z) => z.d < T).map((z) => ({ d: z.d, v: niveau(z.d) })),
    ici: { v, bas: v * 0.985, haut: v * 1.015 },
    fin,
    but,
    butNom: kg(but),
    sens: 1,
    titre,
    texte,
  };
}
// Triathlon, HYROX, vélo, sport libre : la forme construite, et celle que le plan écrit va ajouter
function trajectoireForme(g) {
  const T = aujourdhui(),
    bout = [g.d, dernierePrevue()].sort()[0],
    L = courbeCharge(bout > T ? bout : T),
    ici = L.findLast((x) => x.d <= T)?.c || 0,
    A = assiduite(),
    debut = indicateurs().debut || T,
    un = (d) => ecartJours(d, T) % 7 === 0,
    n = A.prevues,
    [titre, texte] =
      n < 3
        ? ['Prêt au décollage', 'Tes premières séances dessineront la suite de la courbe.']
        : A.part >= 0.85 || A.tenues >= n - 1
          ? ['Dans la cible', 'Tu tiens ton plan : ta forme suit la courbe prévue.']
          : A.part >= 0.6
            ? ['Un peu juste', 'Quelques séances manquent. Tiens les prochaines, surtout les plus longues.']
            : [
                'À relancer',
                'Beaucoup de séances ont sauté. Allège le plan si tes semaines sont trop pleines.',
              ];
  if (bout <= T && L.filter((x) => x.t).length < 3) return null;
  const P = L.filter((x) => x.d > T && (un(x.d) || x.d === bout)).map((x) => ({ d: x.d, v: x.c }));
  return {
    genre: 'forme',
    nom: n >= 3 ? 'Séances tenues en 4 semaines' : 'Ta forme',
    grand: n >= 3 ? `${A.tenues} sur ${n}` : 'Départ',
    H: L.filter((x) => x.d < T && x.d >= debut && un(x.d) && ecartJours(x.d, T) <= 140).map((x) => ({
      d: x.d,
      v: x.c,
    })),
    ici: { v: ici, bas: ici, haut: ici },
    P,
    fin: { d: g.d, v: P.at(-1)?.v ?? ici },
    sens: 1,
    titre,
    texte,
  };
}
function trajectoire() {
  const g = saison()[0]?.but;
  if (!g) return null;
  const km = distanceVisee(g),
    R =
      (km && trajectoireChrono(g, km)) ||
      (['force', 'muscle'].includes(g.k) && trajectoireForce(g)) ||
      trajectoireForme(g);
  return R && { ...R, g, km };
}

// Pour que le coach parle des mêmes chiffres que l'écran
function ligneTrajectoire() {
  const R = trajectoire();
  return !R || R.genre === 'forme'
    ? ''
    : `\nTRAJECTOIRE CALCULÉE PAR L'APPLI (estimation) : ${R.nom} : ${R.grand}. ${R.titre}. ${R.texte}`;
}

/* --- le dessin --- */
function dessinTrajectoire(R) {
  const L = 360,
    h = 236,
    T = aujourdhui(),
    d0 = [R.H[0]?.d || T, ajouterJours(T, -14)].sort()[0],
    total = Math.max(1, ecartJours(d0, R.fin.d)),
    X = (d) => 14 + (ecartJours(d0, d) / total) * (L - 52),
    V = [
      ...R.H.map((x) => x.v),
      ...(R.P || []).map((x) => x.v),
      R.ici.bas,
      R.ici.haut,
      R.fin.bas ?? R.fin.v,
      R.fin.haut ?? R.fin.v,
      ...(R.but ? [R.but] : []),
    ],
    a = Math.min(...V),
    b = Math.max(...V),
    ecart = Math.max(b - a, Math.abs(b) * 0.02, 0.01),
    Y = (v) => (R.sens > 0 ? 34 + ((b - v) / ecart) * (h - 84) : 34 + ((v - a) / ecart) * (h - 84)),
    f = (x) => x.toFixed(1),
    x0 = X(T),
    x1 = X(R.fin.d),
    yBut = Y(R.but || R.fin.v),
    // Des petits blocs le long d'une ligne brisée, à intervalle régulier
    semer = (P, pas, dessin) => {
      const o = [];
      let reste = 0;
      for (let i = 1; i < P.length; i++) {
        const [p, q] = [P[i - 1], P[i]],
          l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let s = reste; s < l; s += pas)
          o.push([p[0] + ((q[0] - p[0]) * s) / l, p[1] + ((q[1] - p[1]) * s) / l]);
        reste = (Math.ceil((l - reste) / pas) * pas + reste - l) % pas;
      }
      return o.map(dessin).join('');
    },
    carre = (x, y, t, attrs) =>
      `<rect x="${f(x - t / 2)}" y="${f(y - t / 2)}" width="${t}" height="${t}" rx="1.200" ${attrs}/>`,
    passe = [...R.H.map((x) => [X(x.d), Y(x.v)]), [x0, Y(R.ici.v)]],
    futur = R.P
      ? [[x0, Y(R.ici.v)], ...R.P.map((x) => [X(x.d), Y(x.v)])]
      : [
          [x0, Y(R.ici.v)],
          [x1, Y(R.fin.v)],
        ],
    cone = R.fin.bas
      ? `<path class="tjc" d="M${f(x0)},${f(Y(R.ici.bas))}L${f(x1)},${f(Y(R.fin.bas))}L${f(x1)},${f(Y(R.fin.haut))}L${f(x0)},${f(Y(R.ici.haut))}z"/>`
      : '',
    jour = (d) => dateLisible(d, { day: 'numeric', month: 'short' });
  return `<svg class="tj" viewBox="0 0 ${L} ${h}" role="img" aria-label="${echapper(R.titre)}. ${echapper(R.texte)}"><defs><linearGradient id="tjg"><stop stop-color="#8b5cff" stop-opacity=".1"/><stop offset=".3" stop-color="#8b5cff" stop-opacity=".42"/><stop offset="1" stop-color="#ff7a4d" stop-opacity=".22"/></linearGradient></defs>
  ${R.but ? `<path class="tjb" d="M14,${f(yBut)}H${f(x1 - 20)}"/><text x="14" y="${f(x0 < 140 && Math.abs(Y(R.ici.v) - yBut + 8) < 30 && Y(R.ici.v) < yBut ? yBut + 18 : yBut - 8)}" class="tjv">${echapper(R.butNom)} visé</text>` : ''}
  ${cone}<g class="tjf">${semer(futur, 9, ([x, y]) => (x < x1 - 20 || R.but ? carre(x, y, 3.4, 'fill="#b9a2ea"') : ''))}</g>
  <g class="tjp">${semer(passe, 7, ([x, y], i, l) => carre(x, y, 5.4, `fill="${enRgb(teinte(0.15 + (0.75 * i) / Math.max(1, l.length)))}"`))}</g>
  <g class="tjd" transform="translate(${f(x1)} ${f(yBut)})"><circle r="12" fill="#e0304f"/><path d="M-11.500-3.500h23M-11.300 4h22.600" stroke="#ff7a4d" stroke-width="3"/><ellipse rx="20" ry="5.500" transform="rotate(-14)" fill="none" stroke="#ffc258" stroke-width="2.800"/></g>
  <g class="tji" transform="translate(${f(x0)} ${f(Y(R.ici.v))})"><circle r="13"/>${carre(0, 0, 11, 'fill="#fff"')}</g>
  <text x="${f(borner(x0, 36, L - 110))}" y="${h - 6}" text-anchor="middle">Aujourd'hui</text><text x="${L - 6}" y="${h - 6}" text-anchor="end">${jour(R.fin.d)}</text></svg>`;
}
function blocTrajectoire() {
  const R = trajectoire();
  if (!R) return '';
  const court = R.km > 0;
  return `<section class="cdbl ctj"><h2>Ta trajectoire</h2><p class="tjn">${R.nom}</p><div class="tjt">${R.grand}</div>${dessinTrajectoire(R)}<h3>${R.titre}</h3><p class="tjx">${echapper(R.texte)}</p>${
    court
      ? `<button class="volw" data-a="chronos"><span><b>${config.p.refs?.length ? 'Tes chronos' : 'Ajouter un chrono'}</b><small>${R.precision ? 'Précision du calcul' : "Pour estimer ton temps d'arrivée"}</small></span>${R.precision ? `<em role="img" aria-label="${R.precision} sur 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= R.precision ? 'ok' : ''}"></i>`).join('')}</em>` : ''}${signe('droite')}</button>`
      : ''
  }</section>`;
}
function animerTrajectoire() {
  const s = document.querySelector('.tj');
  if (!s) return;
  s.querySelectorAll('.tjp rect').forEach((e, i, l) =>
    anime(e, [{ opacity: 0 }, {}], 200, 250 + (i / l.length) * 700),
  );
  anime(s.querySelector('.tji'), [{ opacity: 0 }, {}], 300, 850);
  anime(
    s.querySelector('.tjc'),
    [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
    900,
    1000,
  );
  anime(s.querySelector('.tjf'), [{ opacity: 0 }, {}], 500, 1400);
}

/* --- ajouter un chrono --- */
let chrono = null; // { km, t, d }
const tempsPropose = (km) =>
  Math.round((estimerTemps(km, aujourdhui())?.t || tempsSur(km, 3600 / config.p.pace, ENDURANCE)) / 5) * 5;
function dessinerChronos() {
  const { km, t, d } = chrono,
    R = [...(config.p.refs || [])].sort((a, b) => (a.d < b.d ? 1 : -1)),
    y = dialogue.scrollTop,
    champ = (k, v, max, nom) =>
      `<input data-ch="${k}" type="text" inputmode="numeric" maxlength="2" value="${k === 'h' ? v : deuxChiffres(v)}" data-max="${max}" aria-label="${nom}">`;
  dialogue.innerHTML = `<div class="edt chr_"><header><button data-a="fermer" aria-label="Fermer">${signe('x')}</button><h2>Ajouter un chrono</h2></header><div class="edc">
  ${puces(Object.entries(DISTANCES_CHRONO).map(([k, n]) => ['chkm', k, n, +k === km]))}
  <h3>En combien ?</h3><div class="dur chrono"><button data-a="chpas" data-x="-1" aria-label="Moins">${signe('moins')}</button><div>${champ('h', Math.floor(t / 3600), 9, 'Heures')}<i>:</i>${champ('m', Math.floor(t / 60) % 60, 59, 'Minutes')}<i>:</i>${champ('s', t % 60, 59, 'Secondes')}</div><button data-a="chpas" data-x="1" aria-label="Plus">${signe('plus')}</button></div><p class="mut sm" id="chal" style="text-align:center">${allureChrono()}</p>
  <h3>Quand ?</h3><label class="jj"><span id="chd">${dateChrono(d)}</span>${icone('calendrier')}<input type="date" data-ch="d" value="${d}" max="${aujourdhui()}" min="${ajouterJours(aujourdhui(), -270)}" aria-label="Date de la course"></label>
  ${R.length ? `<h3>Tes chronos</h3><div class="grp">${R.map((r) => `<div class="pel"><span>${DISTANCES_CHRONO[r.km]}, ${dateLisible(r.d, { day: 'numeric', month: 'short' })}</span><b>${ecrireChrono(r.t).replace(/^0:/, '')}</b><button data-a="chsup" data-x="${echapper(r.id)}" aria-label="Supprimer ce chrono">${signe('x')}</button></div>`).join('')}</div>` : ''}
  </div><footer class="act"><button class="go gros" data-a="chgarder">Enregistrer</button></footer></div>`;
  dialogue.scrollTop = y;
}
const allureChrono = () => `Soit ${allure(chrono.t / chrono.km)} au kilomètre`,
  dateChrono = (d) =>
    `<span>${majuscule(dateLisible(d, { weekday: 'long' }))}</span><b>${dateLisible(d, { day: 'numeric', month: 'long', year: 'numeric' })}</b>`;
Object.assign(ACTIONS, {
  chronos: () => {
    edition = ouverte = null;
    const pris = (config.p.refs || []).map((r) => r.km),
      km = +(Object.keys(DISTANCES_CHRONO).find((k) => !pris.includes(+k)) || 5);
    chrono = { km, t: tempsPropose(km), d: aujourdhui() };
    dessinerChronos();
    if (!dialogue.open) dialogue.showModal();
    dialogue.scrollTop = 0;
  },
  chkm: (k) => {
    chrono.km = +k;
    chrono.t = tempsPropose(+k);
    dessinerChronos();
  },
  chpas: (x) => {
    const pas = chrono.km > 15 ? 60 : 5;
    chrono.t = borner((Math.round(chrono.t / pas) + +x) * pas, 600, 35999);
    dessinerChronos();
  },
  chsup: (id) => {
    const r = config.p.refs.find((x) => x.id === id);
    majConfig((c) => {
      c.p.refs = c.p.refs.filter((x) => x.id !== id);
    });
    dessinerChronos();
    bulle('Chrono supprimé', () => {
      majConfig((c) => {
        c.p.refs = [...(c.p.refs || []), r];
      });
      if (dialogue.querySelector('.chr_')) dessinerChronos();
    });
  },
  chgarder: () => {
    const { km, t, d } = chrono,
      p = t / km;
    if (p < 150 || p > 600) {
      $('chal').textContent = 'Vérifie le temps : cette allure est impossible sur cette distance.';
      $('chal').setAttribute('role', 'alert');
      return;
    }
    dialogue.close();
    majConfig((c) => {
      c.p.refs = [
        ...(c.p.refs || []).filter((r) => !(r.d === d && r.km === km)),
        { id: nouvelId(), d, km, t },
      ];
    });
    animerTrajectoire();
    bulle('Trajectoire recalculée');
  },
});
document.addEventListener('input', (e) => {
  const k = e.target.dataset?.ch;
  if (!k || !chrono) return;
  if (k === 'd') {
    const v = e.target.value;
    if (!estDate(v) || v > aujourdhui()) return;
    chrono.d = v;
    $('chd').innerHTML = dateChrono(v);
    return;
  }
  const [h, m, s] = ['h', 'm', 's'].map((x) => {
    const c = dialogue.querySelector(`[data-ch=${x}]`);
    return borner(c.value.replace(/\D/g, ''), 0, +c.dataset.max);
  });
  chrono.t = h * 3600 + m * 60 + s;
  $('chal').textContent = chrono.t ? allureChrono() : '';
});
