// Écran Aujourd'hui et en-tête en marches.
function entete() {
  const I = indicateurs(),
    T = aujourdhui(),
    b = I.formeFiable ? Math.round(courbeCharge().at(-1).b) : 0,
    e = I.effort?.niveau,
    z = b > 5 ? 'frais' : b < -20 || e === 'trop' ? 'fatigue' : 'stable',
    duJour = journee(T).w.filter((w) => w.s !== 'repos'),
    aFaire = duJour.filter((w) => !realise(w)).length;
  $('ciel').dataset.ciel = z;
  // Un état de forme seulement si les données le permettent, sinon ce qu'il y a à faire
  $('titre').textContent =
    !toutesActivites().length && !Object.keys(seances).length
      ? 'Ta première marche commence ici'
      : z === 'fatigue'
        ? 'Grosse charge, lève le pied'
        : z === 'frais' && aFaire
          ? "Tu es frais, c'est le moment"
          : aFaire
            ? aFaire > 1
              ? aFaire + " séances t'attendent aujourd'hui"
              : "Une séance t'attend aujourd'hui"
            : I.faites.some((x) => x.d === T)
              ? "C'est fait pour aujourd'hui, bravo"
              : 'Rien au programme, récupère';
  const g = prochainObjectif(),
    s = I.semaine;
  $('sous').textContent =
    dateLisible(T).replace(/^./, (x) => x.toUpperCase()) +
    (g ? ' · ' + g.n + ' dans ' + ecartJours(T, g.d) + ' jours' : '');
  $('trio').innerHTML = [
    [s.prevu ? s.fait + '/' + s.prevu : s.fait, 'séances cette semaine'],
    [dureeLisible(s.fm), 'de sport'],
    [I.suite, 'semaine' + (I.suite > 1 ? 's' : '') + " d'affilée"],
  ]
    .map(([v, l]) => `<div><div class="big">${v}</div><span>${l}</span></div>`)
    .join('');
}
// Une colonne par semaine : 12 passées, la semaine en cours, 6 à venir.
function dessinerMarches() {
  const s = $('crete'),
    L = s.clientWidth,
    H = 220;
  if (!L) return;
  const T = aujourdhui(),
    lu = lundi(T),
    C = new Map(courbeCharge(ajouterJours(lu, 48)).map((p) => [p.d, p.c])),
    S_ = [],
    fin = dernierePrevue();
  for (let k = -12; k <= 6; k++) {
    const d = k ? ajouterJours(lu, 7 * k + 6) : T;
    const l = ajouterJours(lu, 7 * k);
    S_.push({ k, l, c: k > 0 && l > fin ? undefined : C.get(d) });
  }
  const V = S_.map((x) => x.c).filter((x) => x !== undefined),
    hi = Math.max(12, ...V) * 1.02,
    lo = Math.min(hi - 10, ...V) * 0.75,
    mg = Math.max(16, (L - 1120) / 2 + 16),
    pas = (L - 2 * mg) / 19,
    l = pas * 0.8,
    p = Math.min(16, pas * 0.42),
    sol = H - 34,
    max = sol - 52,
    u = max / 7;
  const h = (c) => (c > 0 ? Math.max(5, ((c - lo) / (hi - lo)) * max) : 3),
    X = (k) => mg + (k + 12) * pas,
    g = config.goals.find((g) => g.d > T && g.d < ajouterJours(lu, 49));
  const dra = (k, c) => {
    const x = X(k) + l / 2 + p / 2,
      y = sol - h(c) - p * 0.37;
    return `<path d="M${x},${y}v-32" stroke="currentColor" stroke-width="2.500"/><path d="M${x + 1},${y - 32}l17,6-17,6z" fill="var(--pink)"/>`;
  };
  const t = S_[12],
    b = g && S_.find((x) => x.l === lundi(g.d));
  s.innerHTML =
    S_.map((x) =>
      x.c === undefined
        ? ''
        : `<g ${x.k > 0 ? 'opacity=".38"' : ''}>${colonne(X(x.k), sol, l, h(x.c), p, u, max)}</g>`,
    ).join('') +
    (t.c !== undefined ? dra(0, t.c) : '') +
    (b?.c !== undefined && b !== t ? dra(b.k, b.c) : '') +
    `<path d="M0,${sol}H${L}" stroke="currentColor" stroke-width="2" opacity=".25"/><g fill="currentColor" font-size="13" font-weight="600"><text x="${mg}" y="${H - 12}">12 semaines</text><text x="${X(0) + l / 2}" y="${H - 12}" text-anchor="middle">aujourd'hui</text><text x="${L - mg}" y="${H - 12}" text-anchor="end">+ 6 sem.</text></g>`;
}
function vueAujourdhui() {
  const T = aujourdhui(),
    j = journee(T),
    lu = lundi(T),
    b = bilanPeriode(lu),
    s = saison().find((x) => x.d === lu),
    libres = j.a.filter((a) => !a.pris);
  let dem = '';
  if (!j.w.some((w) => !realise(w) && w.s !== 'repos'))
    for (let i = 1; i < 8; i++) {
      const x = journee(ajouterJours(T, i)).w.filter((w) => w.s !== 'repos');
      if (x.length) {
        dem =
          `<div class="tt" style="margin-top:26px"><h3>Prochaine séance, ${dateLisible(x[0].d, { weekday: 'long', day: 'numeric' })}</h3></div>` +
          x.map(carteSeance).join('');
        break;
      }
    }
  if (mot === null) {
    const m = memoireLocale.g('mot');
    mot = m?.d === T ? m.t : '';
  }
  const enC = Object.entries(seances).find(([, w]) => w.deb && !w.fait && w.x);
  return `${enC ? `<div class="prop" style="margin-bottom:24px"><b>${echapper(enC[1].t)} en cours</b><p class="mut sm">Commencée ${dateLisible(versCle(new Date(enC[1].deb))) === dateLisible(T) ? "aujourd'hui" : 'le ' + dateLisible(versCle(new Date(enC[1].deb)))}</p><div class="act"><button class="go" data-a="lgo" data-x="${echapper(enC[0])}">Reprendre</button></div></div>` : ''}<div class="duo"><section><div class="tt"><h2>Aujourd'hui</h2><button data-a="ajout" data-x="${T}">Ajouter</button></div>${j.w.map(carteSeance).join('') + libres.map(carteActivite).join('') || '<p class="mut">Rien de prévu. Profite, ou demande une séance au coach.</p>'}${dem}</section>
 <section class="sec"><h2>Ta semaine</h2><div class="sem7" style="margin-top:14px">${JOURS_COURTS.map(
   (n, i) => {
     const d = ajouterJours(lu, i),
       x = journee(d);
     return `<button class="${d === T ? 'auj' : ''}" data-a="aller" data-x="${d}" aria-label="${dateLisible(d)}">${n}<b>${versDate(d).getDate()}</b>${x.w
       .filter((w) => w.s !== 'repos')
       .map((w) => `<i class="pt ${realise(w) ? 'f' : ''}" style="${styleSport(w.s)}"></i>`)
       .join('')}${x.a
       .filter((a) => !a.pris)
       .map((a) => `<i class="pt f" style="${styleSport(a.s)}"></i>`)
       .join('')}</button>`;
   },
 ).join('')}</div>
 <p style="margin-top:14px"><b>${dureeLisible(b.fm)}</b> faites${b.pm ? ' sur ' + dureeLisible(b.pm) + ' prévues' : ''}, charge ${Math.round(b.ft)}${b.pt ? ' / ' + Math.round(b.pt) : ''}</p><div class="jauge"><i style="width:${b.pm ? borner((b.fm / b.pm) * 100, 0, 100) : 0}%"></i></div>${s ? `<p class="mut sm" style="margin-top:8px">${s.ph}, semaine de type ${s.t.toLowerCase()}, cible ${dureeLisible(s.h * 60)}</p>` : ''}
 <div class="sec"><div class="tt"><h2>Le mot du coach</h2></div><p class="txt" id="mot">${echapper(mot) || '<span class="mut">Ton coach lit tes derniers jours et te dit quoi faire maintenant.</span>'}</p><div class="act"><button class="${mot ? '' : 'go'}" data-a="mot">${mot ? 'Actualiser' : 'Demander au coach'}</button></div></div></section></div>`;
}
