// Écran Plan : objectifs, frise de la prépa, écriture et relecture de la prépa.
const ongletsPlan = () =>
  `<div class="seg" role="tablist">${[
    ['prepa', 'Ma prépa'],
    ['routines', 'Mes routines'],
  ]
    .map(
      ([k, l]) =>
        `<button role="tab" data-a="plan" data-x="${k}" aria-selected="${plan === k}" class="${plan === k ? 'on' : ''}">${l}</button>`,
    )
    .join('')}</div>`;
const COULEURS_PHASE = {
  Volume: '--z2',
  Intensité: '--z4',
  Transition: '--z1',
  Préparation: '--swim',
  Base: '--z2',
  Spécifique: '--z4',
  Affûtage: '--z5',
  'Jour J': '--comp',
};
function vuePlan() {
  return ongletsPlan() + (plan === 'routines' ? vueRoutines() : prepa ? vueRelecture() : vueMaPrepa());
}
// Une semaine de la prépa : ce qui est vraiment au calendrier, sinon la durée visée
function semainePrepa(x) {
  const l = [...Array(7)].flatMap((_, k) => seancesDuJour(ajouterJours(x.d, k)));
  return {
    ...x,
    l,
    ecrite: l.length > 0,
    m: l.length ? l.reduce((a, w) => a + minutesSeance(w), 0) : x.h * 60,
  };
}
function frisePrepa(Z) {
  const S = Z.map(semainePrepa),
    lu = lundi(aujourdhui()),
    c = S[semaineChoisie],
    n = S.length,
    L = Math.max(343, n * 22),
    pas = L / n,
    p = Math.min(9, pas * 0.26),
    l = Math.min(44, pas - p - 3),
    sol = 176,
    haut = 122,
    max = Math.max(60, ...S.map((x) => x.m)),
    // Légère : nettement moins que la semaine d'avant, d'après les séances écrites
    legere = (x, i) => (x.ecrite && S[i - 1]?.ecrite ? x.m < S[i - 1].m * 0.9 : !x.ecrite && x.t === 'Récup');
  const phases = [];
  S.forEach((x, i) => (phases.at(-1)?.ph === x.ph ? phases.at(-1).n++ : phases.push({ ph: x.ph, i, n: 1 })));
  const couleur = (ph) => COULEURS_PHASE[ph].slice(2);
  const barres = S.map((x, i) => {
    const X = i * pas + (pas - l - p) / 2,
      h = Math.max(6, (x.m / max) * haut),
      cx = X + l / 2 + p / 2,
      y = sol - h - p * 0.35;
    return `<g class="sp_" data-a="sem" data-x="${i}" role="button" tabindex="0" aria-pressed="${x === c}" aria-label="Semaine du ${dateLisible(x.d, { day: 'numeric', month: 'long' })}, ${x.ph}, ${dureeLisible(x.m)}">${x === c ? `<rect class="sel" x="${i * pas}" y="0" width="${pas}" height="${sol + 8}" rx="9"/>` : `<rect x="${i * pas}" y="0" width="${pas}" height="${sol + 8}" fill="transparent"/>`}<g ${x.ecrite ? '' : 'opacity=".4"'}>${blocSport(X, sol, l, h, p, couleur(x.ph))}</g>${x.g && x.ph === 'Jour J' ? `<path d="M${cx},${y}v-26" stroke="currentColor" stroke-width="2.500"/><path d="M${cx + 1},${y - 26}l-15,5.500 15,5.500z" fill="var(--pink)"/>` : ''}</g>`;
  }).join('');
  const bandes = phases
    .map(({ ph, i, n: k }) => {
      const a = i * pas + 2,
        w = k * pas - 4;
      return `<rect x="${a}" y="${sol + 16}" width="${w}" height="4" rx="2" fill="var(${COULEURS_PHASE[ph]})"/>${w > ph.length * 6.6 ? `<text x="${a + w / 2}" y="${sol + 37}" text-anchor="middle">${ph}</text>` : ''}`;
    })
    .join('');
  const compte = [
      ['run', 'course'],
      ['force', 'muscu'],
      ['bike', 'vélo'],
      ['swim', 'natation'],
    ]
      .map(([k, nom]) => [c.l.filter((w) => w.s === k).length, nom])
      .filter(([k]) => k),
    reste = c.l.length - compte.reduce((a, [k]) => a + k, 0),
    detail = [
      ...compte.map(([k, nom]) => `${k} ${nom}${k > 1 ? 's' : ''}`),
      ...(reste
        ? [
            c.l.some((w) => w.s === 'comp') && reste === 1
              ? 'la course'
              : reste + ' autre' + (reste > 1 ? 's' : ''),
          ]
        : []),
    ].join(', ');
  return `<section class="sec"><div class="tt"><h2>Ta prépa</h2><span class="mut">${n} semaine${n > 1 ? 's' : ''}</span></div><div class="frise"><svg viewBox="0 0 ${L} ${sol + 42}" ${L > 343 ? `style="width:${L}px"` : ''} role="group" aria-label="Temps d'entraînement par semaine">${barres}${bandes}</svg></div>
  <div class="grp detail"><div><b>${c.d === lu ? 'Cette semaine' : 'Semaine du ' + dateLisible(c.d, { day: 'numeric', month: 'long' })}</b><span class="mut">${c.ph}${legere(c, semaineChoisie) ? ', semaine légère' : ''}</span></div><div class="big">${dureeLisible(c.m)}</div><p>${c.ecrite ? detail : 'Durée visée, séances pas encore écrites'}</p><div class="actions">${c.ecrite ? `<button data-a="aller" data-x="${c.d}">Voir les séances</button>` : ''}<button data-a="reecrire" aria-expanded="${reecriture}">${reecriture ? 'Annuler' : c.ecrite ? 'Réécrire' : 'Écrire'}</button></div>${reecriture ? choixReecriture(S, c) : ''}</div>${resteAEcrire(S)}</section>`;
}
// Réécrire part de la semaine touchée sur la frise : elle seule, ou toute la suite
function choixReecriture(S, c) {
  const suite = S.filter((x) => x.d >= c.d && x.d <= c.but.d),
    T = aujourdhui(),
    remplacees = (l) => {
      const n = l.flatMap((x) => x.l).filter((w) => w.d >= T && !w.rt && !w.fait && !w.act).length;
      return n ? `${n} séance${n > 1 ? 's' : ''} à remplacer` : 'Rien à remplacer';
    },
    choix = (nb, titre, l) =>
      `<button data-a="generer" data-x="${c.d}|${nb}"><span>${titre}<small>${remplacees(l)}</small></span></button>`;
  return `<div class="choix">${choix(1, 'Cette semaine seulement', [c])}${suite.length > 1 ? choix(0, `Les ${suite.length} semaines jusqu'à l'objectif`, suite) : ''}</div>`;
}
// Proposé seulement s'il manque des séances : une prépa déjà écrite n'a pas besoin d'être créée
function resteAEcrire(S) {
  const T = aujourdhui(),
    commencee = S.some((x) => x.l.some((w) => w.d >= T && !w.rt && w.s !== 'comp')),
    vide = (x) => !x.l.some((w) => !w.rt),
    i = commencee ? S.findIndex(vide) : 0;
  if (i < 0) return '';
  const debut = S[i],
    suite = S.slice(i).filter((x) => x.d <= debut.but.d),
    fin = commencee ? suite.findIndex((x) => !vide(x)) : -1,
    n = fin < 0 ? suite.length : fin,
    semaines = n > 1 ? `${n} semaines` : 'une semaine';
  return `<div class="grp reste"><b>${commencee ? `Encore ${semaines} à écrire` : 'Ta prépa reste à écrire'}</b><p class="mut">${commencee ? `À partir du ${dateLisible(debut.d, { day: 'numeric', month: 'long' })}.` : `Ton coach prépare ${n > 1 ? `les ${n} semaines` : 'la semaine'} jusqu'à ton objectif.`} Tu relis avant que ton calendrier change.</p><div class="act"><button class="go" data-a="generer" data-x="${debut.d}|${fin < 0 ? 0 : n}">${commencee ? 'Écrire la suite' : 'Créer ma prépa'}</button></div></div>`;
}
function vueMaPrepa() {
  const Z = saison(),
    T = aujourdhui(),
    G = [...config.goals].sort((a, b) => (a.d < b.d ? -1 : 1)),
    but = Z[0]?.but,
    fu = G.filter((g) => g.d >= T && g !== but),
    pa = G.filter((g) => g.d < T);
  semaineChoisie = Math.min(semaineChoisie, Math.max(0, Z.length - 1));
  return `${blocMission()}${blocTrajectoire()}${but && !fu.length ? '' : `<div class="tt"><h2>${but ? 'Tes autres objectifs' : 'Objectifs'}</h2>${but ? '' : '<button data-a="but">Ajouter</button>'}</div>`}${fu.map((g) => `<button class="gl" data-a="but" data-x="${echapper(g.id)}"><span class="big">${ecartJours(T, g.d)}<span class="sm" style="font-weight:600"> j</span></span><span><b>${echapper(g.n)}</b><span class="mut">${echapper(nomObjectif(g))}, ${dateLisible(g.d, { day: 'numeric', month: 'long', year: 'numeric' })}. ${PRIORITES[g.pr]?.[0] || 'Principal'}${g.o ? ', but : ' + echapper(g.o) : ''}</span></span></button>`).join('') || (but ? '' : '<p class="mut">Ajoute une course, un match ou un cap : ta prépa se construit autour.</p>')}${but ? '<button class="ajou" data-a="but">Ajouter un objectif</button>' : ''}${pa.length ? `<p class="mut sm" style="margin-top:10px">Passés : ${pa.map((g) => `<button class="nu sm" data-a="but" data-x="${echapper(g.id)}">${echapper(g.n)}</button>`).join(' ')}</p>` : ''}
 ${Z.length ? frisePrepa(Z) : '<p class="mut" style="margin-top:14px">Pour construire ta prépa, il faut au moins un objectif principal à venir.</p>'}
 <section class="sec"><h2>Tes critères</h2><div class="li ico">${['dispo', 'muscu', 'sante', 'seuils'].map(lignePage).join('')}</div></section>`;
}
function vueRelecture() {
  const p = prepa;
  if (p.etat === 'err')
    return `<h2>La prépa n'a pas abouti</h2><p style="margin:10px 0">${echapper(p.err)}</p><div class="act"><button class="go" data-a="generer">Relancer</button><button data-a="jeter">Fermer</button></div>`;
  const al_ = controlerPlan(p.l),
    rm = seancesRemplacees().length;
  return `<h2>${p.etat === 'cours' ? 'Ton coach écrit ta prépa' : 'Ta prépa est prête à relire'}</h2>${p.etat === 'cours' ? `<p style="margin:8px 0">Semaine ${Math.min(p.n + 1, p.sem.length)} sur ${p.sem.length}. Compte environ une minute pour 12 semaines. Tu peux changer d'onglet, garde juste la page ouverte.</p><div class="jauge"><i style="width:${Math.max(4, (p.n / p.sem.length) * 100)}%"></i></div><div class="act"><button data-a="stop">Arrêter</button></div>` : `${p.err ? `<p class="et ko" style="margin-top:8px">${echapper(p.err)} Les ${p.n} premières semaines sont utilisables.</p>` : ''}<p style="margin:8px 0">${p.l.length} séances. ${rm ? `Elles remplacent ${rm} séance${rm > 1 ? 's' : ''} déjà prévue${rm > 1 ? 's' : ''} sur la période.` : ''}${routines().some((r) => !r.off) ? ' Tes routines restent en place.' : ''}</p>${al_.length ? `<p class="et moy">À vérifier : ${echapper(al_.slice(0, 6).join(' ; '))}</p>` : '<p class="et ok">Jours, sports et durées respectent tes critères.</p>'}<div class="act"><button class="go" data-a="accepter" style="flex:1 1 220px">Mettre au calendrier</button><button data-a="jeter">Ne pas garder</button></div>`}
 ${p.mot ? `<p class="txt" style="margin-top:20px">${echapper(p.mot)}</p>` : ''}${p.sem
   .slice(0, p.n)
   .map((s) => {
     const l = p.l.filter((w) => w.d >= s.d && w.d <= ajouterJours(s.d, 6));
     return `<section class="sec"><h3>Semaine du ${dateLisible(s.d, { day: 'numeric', month: 'long' })}, ${s.ph.toLowerCase()}</h3><p class="mut" style="margin-bottom:10px">${dureeLisible(l.reduce((a, w) => a + minutesSeance(w), 0))} écrites pour ${dureeLisible(s.h * 60)} visées, charge ${Math.round(l.reduce((a, w) => a + chargePrevue(w), 0))}</p>${l.map((w) => `<details><summary style="font-size:16px"><i class="pt f" style="${styleSport(w.s)}"></i>${JOURS_COURTS[jourSemaine(w.d)]} ${versDate(w.d).getDate()}, ${echapper(w.t)}<span>${dureeLisible(minutesSeance(w))}</span></summary><div>${profilSeance(w, 54)}${w.x ? listeExercices(w) : listeEtapes(w)}<p class="txt" style="margin-top:10px">${echapper(w.o)}</p></div></details>`).join('')}</section>`;
   })
   .join('')}`;
}
