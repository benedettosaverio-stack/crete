// Écran Plan : objectifs, cadran de la prépa, écriture et relecture de la prépa.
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
// Sous le cadran, quand on touche une semaine à venir : sa phase, et de quoi l'ouvrir ou la réécrire
function outilsSemaine(d) {
  const S = saison().map(semainePrepa),
    i = S.findIndex((x) => x.d === d),
    c = S[i],
    avant = S[i - 1];
  if (!c)
    return `<div class="osem"><div class="actions"><button data-a="aller" data-x="${d}">Voir au calendrier</button></div></div>`;
  // Légère : nettement moins que la semaine d'avant, d'après les séances écrites
  const legere = c.ecrite && avant?.ecrite ? c.m < avant.m * 0.9 : !c.ecrite && c.t === 'Récup';
  return `<div class="osem"><p>${c.ph}${legere ? ', semaine légère' : ''}</p><div class="actions">${c.ecrite ? `<button data-a="aller" data-x="${d}">Voir au calendrier</button>` : ''}<button data-a="reecrire" aria-expanded="${reecriture}">${reecriture ? 'Annuler' : c.ecrite ? 'Réécrire' : 'Écrire'}</button></div>${reecriture ? choixReecriture(S, c) : ''}</div>`;
}
// Réécrire part de la semaine touchée : elle seule, ou toute la suite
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
  return `${blocCadran()}${Z.length ? resteAEcrire(Z.map(semainePrepa)) : ''}${blocTrajectoire()}${but && !fu.length ? '' : `<div class="tt"><h2>${but ? 'Tes autres objectifs' : 'Objectifs'}</h2>${but ? '' : '<button data-a="but">Ajouter</button>'}</div>`}${fu.map((g) => `<button class="gl" data-a="but" data-x="${echapper(g.id)}"><span class="big">${ecartJours(T, g.d)}<span class="sm" style="font-weight:600"> j</span></span><span><b>${echapper(g.n)}</b><span class="mut">${echapper(nomObjectif(g))}, ${dateLisible(g.d, { day: 'numeric', month: 'long', year: 'numeric' })}. ${PRIORITES[g.pr]?.[0] || 'Principal'}${g.o ? ', but : ' + echapper(g.o) : ''}</span></span></button>`).join('') || (but ? '' : '<p class="mut">Ajoute une course, un match ou un cap : ta prépa se construit autour.</p>')}${but ? '<button class="ajou" data-a="but">Ajouter un objectif</button>' : ''}${pa.length ? `<p class="mut sm" style="margin-top:10px">Passés : ${pa.map((g) => `<button class="nu sm" data-a="but" data-x="${echapper(g.id)}">${echapper(g.n)}</button>`).join(' ')}</p>` : ''}
 ${Z.length ? '' : '<p class="mut" style="margin-top:14px">Pour construire ta prépa, il faut au moins un objectif principal à venir.</p>'}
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
