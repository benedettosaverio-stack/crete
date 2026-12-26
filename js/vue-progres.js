// Écran Progrès : est-ce que je tiens, est-ce que j'en fais trop, est-ce que j'avance.
const TEXTES_EFFORT = {
  leger: [
    "Semaine plus légère que d'habitude",
    "Parfait si c'est une semaine de récup. Sinon, tu as de la marge.",
  ],
  juste: [
    'Tu charges comme il faut',
    "Ton effort reste proche de tes habitudes : c'est là qu'on progresse sans se blesser.",
  ],
  soutenu: ['Grosse semaine', 'Ça passe de temps en temps. Prévois du plus facile la semaine prochaine.'],
  trop: [
    "Tu en fais beaucoup plus que d'habitude",
    "Ton corps n'est pas encore prêt pour cette dose. Allège les prochains jours.",
  ],
};
const nbSeances = (n) => n + ' séance' + (n > 1 ? 's' : '');

// La semaine en escalier : une marche par séance, colorée dès qu'elle est faite
function blocSemaine(I) {
  const s = I.semaine,
    lu = lundi(aujourdhui()),
    L = [...Array(7)].flatMap((_, i) => {
      const d = ajouterJours(lu, i),
        j = journee(d);
      return [
        ...j.w.filter((w) => w.s !== 'repos').map((w) => ({ d, f: realise(w), m: minutesSeance(w) })),
        ...j.a.filter((a) => !a.pris).map((a) => ({ d, f: a, m: a.m })),
      ];
    });
  if (!L.length)
    return '<section><h2>Cette semaine</h2><p class="mut" style="margin-top:8px">Rien de prévu, profite pour récupérer.</p></section>';
  const n = L.length,
    pas = Math.min(84, 330 / n),
    l = pas * 0.74,
    u = Math.min(20, 100 / n),
    haut = 146 - (26 + (n - 1) * u) - 12,
    reste = L.filter((x) => !x.f && x.d >= aujourdhui()).reduce((a, x) => a + x.m, 0),
    marches = L.map((x, i) => {
      const h = 26 + i * u,
        X = 2 + i * pas,
        y = 146;
      return `<g>${x.f ? colonne(X, y, l, h, 10, 14, 26 + (n - 1) * u) : `<rect x="${X + 1}" y="${y - h}" width="${l}" height="${h}" rx="5" class="vid"/>`}<text x="${X + l / 2}" y="164" text-anchor="middle">${JOURS_COURTS[jourSemaine(x.d)]}</text></g>`;
    }).join('');
  return `<section><h2>Cette semaine</h2><div class="big gros">${s.fait}<small> sur ${nbSeances(n)}</small></div>
    <svg class="marches" viewBox="0 ${haut} ${Math.max(200, n * pas + 12)} ${170 - haut}" style="max-width:${Math.max(200, n * pas + 12)}px" role="img" aria-label="${s.fait} séance${s.fait > 1 ? 's' : ''} faite${s.fait > 1 ? 's' : ''} sur ${n}">${marches}</svg>
    <p class="mut">${[s.fm && dureeLisible(s.fm) + ' faites', reste && dureeLisible(reste) + ' à venir'].filter(Boolean).join(', ') || 'Semaine terminée'}</p></section>`;
}

// Où en est la prépa : tout ce qui est déjà derrière, jusqu'à la course
function blocPrepa() {
  const T = aujourdhui(),
    but = saison()[0]?.but,
    avant = config.goals.filter((g) => g.d < T).reduce((m, g) => (g.d > m ? g.d : m), '');
  if (!but) return '';
  const L = Object.entries(seances)
    .map(([id, w]) => ({ ...w, id }))
    .filter((w) => w.s !== 'repos' && estDate(w.d) && w.d > avant && w.d <= but.d)
    .sort((a, b) => (a.d < b.d ? -1 : 1));
  if (L.length < 5) return '';
  const l0 = lundi(L[0].d),
    n = Math.round(ecartJours(l0, lundi(but.d)) / 7) + 1,
    ici = Math.round(ecartJours(l0, lundi(T)) / 7),
    faites = L.filter(realise),
    minutes = (l) => l.reduce((a, w) => a + (realise(w)?.m || minutesSeance(w)), 0),
    km = (l) => Math.round(l.reduce((a, w) => a + (w.act?.km || (w.s === 'run' ? kmEstimes(w) : 0)), 0)),
    kf = km(faites),
    kt = km(L),
    h = (m) => (m < 60 ? dureeLisible(m) : Math.round(m / 60) + ' h');
  return `<section class="sec"><div class="tt"><h2>Vers ${echapper(but.n)}</h2></div><p class="mut" style="margin:4px 0 14px">Semaine ${borner(ici + 1, 1, n)} sur ${n}</p>
    <div class="etapes_" role="img" aria-label="${faites.length} séances faites sur ${L.length}">${[
      ...Array(n),
    ]
      .map((_, k) => {
        const l = L.filter((w) => lundi(w.d) === ajouterJours(l0, 7 * k)),
          f = l.length ? l.filter(realise).length / l.length : 0;
        return `<i class="${k === ici ? 'ici' : ''}"><u style="width:${Math.round(f * 100)}%;background:${enRgb(teinte(k / Math.max(1, n - 1)))}"></u></i>`;
      })
      .join('')}</div>
    ${cellules([
      [`${faites.length}<small> / ${L.length}</small>`, 'séances'],
      [`${h(minutes(faites))}<small> / ${h(minutes(L))}</small>`, 'de sport'],
      kt && (kf ? [`${kf}<small> / ${kt}</small>`, 'km courus'] : [kt + ' km', 'à courir']),
    ])}</section>`;
}

function blocEffort(I) {
  if (!I.effort) return '';
  const { ratio, niveau } = I.effort,
    [t, d] = TEXTES_EFFORT[niveau],
    ec = Math.round((ratio - 1) * 100),
    // La jauge va de 0 à 2 fois la semaine habituelle
    pos = borner(ratio / 2, 0.01, 0.99) * 100;
  return `<section class="sec"><h2>${t}</h2><p style="margin-top:6px">${d}</p>
    <div class="eff" role="img" aria-label="${t}"><i style="flex:35"></i><i style="flex:30"></i><i style="flex:10"></i><i style="flex:25"></i><b style="left:${pos}%"></b></div>
    <div class="ax"><span>Léger</span><span>Idéal</span><span>Trop</span></div>
    <p class="mut sm" style="margin-top:8px">Tes 7 derniers jours : ${Math.abs(ec) < 5 ? 'pareil que' : `${Math.abs(ec)} % ${ec > 0 ? 'de plus que' : 'de moins que'}`} ta semaine habituelle, en comptant la durée et l'intensité. C'est un repère : tes sensations passent avant.</p></section>`;
}

function blocRegularite(I) {
  const lu = lundi(aujourdhui());
  // Une seule semaine ne dit rien de la régularité
  if (!I.debut || lundi(I.debut) === lu) return '';
  const parJ = {},
    n = borner(Math.round(ecartJours(lundi(I.debut), lu) / 7) + 1, 2, 12);
  for (const x of I.faites) parJ[x.d] ??= x.s.s;
  const col = [...Array(n)].map((_, k) => ajouterJours(lu, 7 * (k - n + 1)));
  return `<section class="sec"><h2>${I.suite > 1 ? I.suite + " semaines d'affilée" : 'Ta régularité'}</h2><p class="mut" style="margin-top:6px">${I.prevues >= 3 ? `${I.tenues} séances tenues sur ${I.prevues} prévues en 4 semaines.` : `${nbSeances(I.faites.length)} faite${I.faites.length > 1 ? 's' : ''} depuis le début.`}</p>
    <div class="gril" style="grid-template-columns:repeat(${n},1fr);max-width:${n * 38}px" role="img" aria-label="Jours d'entraînement, semaine par semaine">${col
      .map(
        (l) =>
          `<div>${JOURS_COURTS.map((_, j) => {
            const d = ajouterJours(l, j);
            return `<i class="${d > aujourdhui() ? 'av' : ''}" ${parJ[d] ? `style="background:var(--${parJ[d]})"` : ''}></i>`;
          }).join('')}</div>`,
      )
      .join('')}</div>
    <p class="mut sm">Une colonne par semaine, du lundi au dimanche.</p></section>`;
}

function blocVolume(I) {
  const lu = lundi(aujourdhui()),
    // On démarre à la première séance connue, sans aligner des semaines vides
    k0 = I.debut ? Math.max(-11, Math.round(ecartJours(lu, lundi(I.debut)) / 7)) : 0,
    B = [];
  // La suite du plan se lit dans l'onglet Plan : ici, seulement le chemin fait
  if (k0 > -2) return '';
  for (let k = k0; k <= 0; k++) {
    const d = ajouterJours(lu, 7 * k),
      b = bilanPeriode(d),
      reste = {};
    if (k >= 0)
      for (let i = 0; i < 7; i++)
        for (const w of journee(ajouterJours(d, i)).w)
          if (w.d >= aujourdhui() && w.s !== 'repos' && !realise(w))
            reste[w.s] = (reste[w.s] || 0) + minutesSeance(w);
    const r = Object.values(reste).reduce((a, x) => a + x, 0);
    B.push({ k, d, fait: b.fm, sp: b.sp, reste, total: b.fm + r });
  }
  const mx = Math.max(60, ...B.map((x) => x.total)),
    ty = Object.keys(SPORTS_BASE).filter((s) => B.some((x) => x.sp[s] || x.reste[s])),
    pas = B.filter((x) => x.k < 0 && x.k >= -4),
    moy = pas.length ? pas.reduce((a, x) => a + x.fait, 0) / pas.length : 0;
  if (!ty.length) return '';
  const barres = (o, x, f) =>
    ty
      .map((s) =>
        o[s] ? `<i style="height:${(o[s] / mx) * 100}%;background:var(--${s});opacity:${f}"></i>` : '',
      )
      .join('');
  return `<section class="sec"><h2>Temps d'entraînement</h2><p class="lec" id="lvol">${dureeLisible(moy)} par semaine en moyenne sur le dernier mois</p>
    <div class="vol">${B.map((x) => {
      const t = `Semaine du ${dateLisible(x.d, { day: 'numeric', month: 'short' })} : ${x.k < 0 ? dureeLisible(x.fait) + ' faites' : dureeLisible(x.fait) + ' faites, ' + dureeLisible(x.total - x.fait) + ' à venir'}`;
      return `<button class="${x.k ? '' : 'auj'}" data-a="vol" data-x="${t}" aria-label="${t}">${barres(x.reste, x, 0.38)}${barres(x.sp, x, 1)}</button>`;
    }).join('')}</div>
    <div class="ax"><span>${dateLisible(B[0].d, { day: 'numeric', month: 'short' })}</span><span>${dateLisible(B.at(-1).d, { day: 'numeric', month: 'short' })}</span></div>
    <div class="act" style="gap:4px 16px">${ty.map((s) => badgeSport(s)).join('')}</div><p class="mut sm" style="margin-top:6px">Couleur pleine : fait. Claire : prévu. Touche une semaine pour le détail.</p></section>`;
}

function blocIntensite() {
  if (uniquementMuscu()) return '';
  const z = [0, 0, 0, 0, 0],
    T = aujourdhui();
  let n = 0;
  for (let i = 0; i < 28; i++)
    for (const w of journee(ajouterJours(T, -i)).w) {
      if (!realise(w) || !w.e?.length) continue;
      n++;
      for (const e of w.e) {
        if (e.p) z[zoneDe(w.s, e.p) - 1] += e.r * e.m;
        if (e.rm) z[zoneDe(w.s, e.rp || 1) - 1] += e.r * e.rm;
      }
    }
  const tz = z.reduce((a, b) => a + b, 0);
  if (!tz || n < 3) return '';
  const f = Math.round(((z[0] + z[1]) / tz) * 100),
    avis =
      f >= 90
        ? 'Presque tout en facile : idéal pour construire ta base.'
        : f >= 70
          ? 'Bon équilibre : le facile construit, le dur fait passer un cap.'
          : "Beaucoup d'intensité : garde tes séances faciles vraiment faciles.";
  return `<section class="sec"><h2>Facile ou dur ?</h2><p style="margin-top:6px"><b>${f} % en facile</b> sur tes 4 dernières semaines, muscu non comprise. ${avis}</p>
    <div style="margin-top:12px">${['Très facile', 'Facile', 'Modéré', 'Au seuil', 'Très dur'].map((l, i) => (z[i] ? `<div class="lig"><span>${l}</span><div><u style="width:${Math.max(1, (z[i] / Math.max(...z)) * 100)}%;background:var(--z${i + 1})"></u></div><em>${dureeLisible(z[i])}</em></div>` : '')).join('')}</div></section>`;
}

// Ce que montrent les activités importées : distances, et allure à effort égal
function blocPerformances() {
  const L = toutesActivites()
    .filter((a) => a.km > 0)
    .sort((a, b) => (a.d < b.d ? -1 : 1));
  if (!L.length) return '';
  const lignes = [],
    jm = (d) => dateLisible(d, { day: 'numeric', month: 'long' });
  for (const [s, nom] of [
    ['run', 'Plus longue course'],
    ['bike', 'Plus longue sortie vélo'],
    ['swim', 'Plus longue nage'],
  ]) {
    const a = L.filter((x) => x.s === s).sort((a, b) => b.km - a.km)[0];
    if (a) lignes.push([nom, String(Math.round(a.km * 10) / 10).replace('.', ',') + ' km', 'le ' + jm(a.d)]);
  }
  // Allure moyenne des footings en FC facile : 3 premiers contre 3 derniers
  const F = L.filter((a) => a.s === 'run' && a.m >= 20 && a.hr >= config.p.zr[0] && a.hr < config.p.zr[2]);
  if (F.length >= 6) {
    const al = (l) => l.reduce((a, x) => a + x.m * 60, 0) / l.reduce((a, x) => a + x.km, 0),
      av = al(F.slice(0, 3)),
      ap = al(F.slice(-3)),
      g = Math.round(av - ap);
    lignes.push([
      'Allure en footing facile',
      allure(ap) + ' /km',
      Math.abs(g) < 3
        ? 'stable, à FC facile'
        : `${Math.abs(g)} s/km ${g > 0 ? 'plus vite' : 'plus lent'} qu'au début, à FC facile`,
    ]);
  }
  return lignes.length
    ? `<section class="sec"><h2>Tes performances</h2><div class="perf">${lignes.map(([a, b, c]) => `<div><span>${a}<small>${c}</small></span><b>${b}</b></div>`).join('')}</div></section>`
    : '';
}

function vueProgres() {
  const I = indicateurs(),
    c = I.formeFiable ? courbeCharge() : null,
    r = c ? c.at(-1).c - (c.at(-28) || c[0]).c : 0;
  return `${blocSemaine(I)}${blocPrepa()}${blocBocal()}${blocPoids()}${blocMaxis()}${blocEffort(I)}${blocPerformances()}${vueForce()}${blocRegularite(I)}${blocVolume(I)}${blocIntensite()}
    ${
      c
        ? `<section class="sec"><h2>${r > 1.5 ? 'Ta forme de fond monte' : r < -1.5 ? 'Ta forme de fond baisse' : 'Ta forme de fond est stable'}</h2><p class="mut" style="margin-top:6px">Sur les 4 dernières semaines.</p><details id="d-courbe" ${detailsOuverts.courbe ? 'open' : ''}><summary>Voir la courbe</summary><div><p class="lec" id="lec"></p><svg class="gr" id="pmc" role="img" aria-label="Forme de fond, fatigue et fraîcheur, passé et projection"></svg>
    <p class="mut sm"><b>Forme de fond</b> : ce que tes 6 dernières semaines ont construit. <b style="color:var(--pink)">Fatigue</b> : le poids de ta dernière semaine. <b>Fraîcheur</b> : positive, tu es reposé ; très négative, tu es dans le dur. Après le trait, c'est la projection si tu suis ton plan.</p></div></details></section>`
        : ''
    }${I.formeFiable ? '' : '<p class="mut sm" style="margin-top:30px">Ta régularité, ton volume et ta forme s\'ajouteront ici au fil des semaines.</p>'}`;
}
let repereCourbe = null;
function dessinerCourbe() {
  const s = $('pmc');
  if (!s) return;
  const L = s.clientWidth,
    H = 280,
    T = aujourdhui();
  if (!L) return;
  const c = courbeCharge([ajouterJours(T, 42), dernierePrevue()].sort()[0]).filter(
      (p) => p.d >= ajouterJours(T, -110),
    ),
    a = c[0].d,
    N = Math.max(1, ecartJours(a, c.at(-1).d)),
    mg = 34,
    X = (d) => mg + (ecartJours(a, d) / N) * (L - mg - 8),
    hi = Math.max(30, ...c.map((p) => Math.max(p.c, p.f))) * 1.08,
    lo = Math.min(-10, ...c.map((p) => p.b)) * 1.1,
    Y = (v) => 12 + ((hi - v) / (hi - lo)) * (H - 40),
    li = (k) => c.map((p, i) => (i ? 'L' : 'M') + X(p.d).toFixed(1) + ',' + Y(p[k]).toFixed(1)).join('');
  const pas = hi > 90 ? 40 : 20,
    g = [];
  for (let v = Math.ceil(lo / pas) * pas; v <= hi; v += pas) g.push(v);
  const mo = c
    .filter((p) => p.d.endsWith('-01'))
    .map(
      (p) =>
        `<text x="${X(p.d)}" y="${H - 6}" text-anchor="middle">${dateLisible(p.d, { month: 'short' })}</text>`,
    )
    .join('');
  s.innerHTML = `<g font-size="13" fill="var(--mut)">${g.map((v) => `<line x1="${mg}" x2="${L}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" ${v ? '' : 'stroke-width="2"'}/><text x="${mg - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${mo}</g><path d="${li('b')}L${X(c.at(-1).d)},${Y(0)}L${X(a)},${Y(0)}Z" fill="var(--sky1)" opacity=".55"/><path d="${li('f')}" fill="none" stroke="var(--z4)" stroke-width="1.800"/><path d="${li('c')}" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/><line x1="${X(T)}" x2="${X(T)}" y1="8" y2="${H - 26}" stroke="var(--acc)" stroke-width="2" stroke-dasharray="3 4"/><line id="cur" y1="8" y2="${H - 26}" stroke="var(--ink)" x1="-9" x2="-9"/>`;
  repereCourbe = { c, a, N, mg, L, X };
  lirePointCourbe(courbeCharge().at(-1));
}
function lirePointCourbe(p) {
  const l = $('lec');
  if (!l || !p) return;
  l.innerHTML = `${dateLisible(p.d, { day: 'numeric', month: 'short' })} : <b>forme ${Math.round(p.c)}</b>, <b style="color:var(--pink)">fatigue ${Math.round(p.f)}</b>, fraîcheur ${Math.round(p.b)}`;
  $('cur')?.setAttribute('x1', repereCourbe.X(p.d));
  $('cur')?.setAttribute('x2', repereCourbe.X(p.d));
}
