// Écran Plan : objectifs, saison, écriture et relecture de la prépa.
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
function vueMaPrepa() {
  const Z = saison(),
    T = aujourdhui(),
    G = [...config.goals].sort((a, b) => (a.d < b.d ? -1 : 1)),
    fu = G.filter((g) => g.d >= T),
    pa = G.filter((g) => g.d < T);
  semaineChoisie = Math.min(semaineChoisie, Math.max(0, Z.length - 1));
  const s = Z[semaineChoisie],
    mx = Math.max(1, ...Z.map((x) => x.h)),
    ph = [...new Set(Z.map((x) => x.ph))];
  const vides = Z.filter(
    (x) =>
      !Object.values(seances).some((w) => !w.rt && w.d >= x.d && w.d <= ajouterJours(x.d, 6) && w.d >= T),
  );
  if (!Z.some((x) => x.d === debutPrepa)) debutPrepa = (vides[0] || Z[0])?.d || '';
  return `<div class="tt"><h2>Objectifs</h2><button data-a="but">Ajouter</button></div>${fu.map((g) => `<button class="gl" data-a="but" data-x="${echapper(g.id)}"><span class="big">${ecartJours(T, g.d)}<span class="sm" style="font-weight:600"> j</span></span><span><b>${echapper(g.n)}</b><span class="mut">${echapper(nomObjectif(g))}, ${dateLisible(g.d, { day: 'numeric', month: 'long', year: 'numeric' })}, priorité ${g.pr}${g.o ? '. ' + echapper(g.o) : ''}</span></span></button>`).join('') || '<p class="mut">Ajoute une course, un match ou un cap : toute ta saison se construit autour.</p>'}${pa.length ? `<p class="mut sm" style="margin-top:10px">Passés : ${pa.map((g) => `<button class="nu sm" data-a="but" data-x="${echapper(g.id)}">${echapper(g.n)}</button>`).join(' ')}</p>` : ''}
 ${Z.length ? `<section class="sec"><h2>Ta saison, ${Z.length} semaines</h2><p class="lec" style="margin:8px 0 12px"><b>${s.d === lundi(T) ? 'Cette semaine' : 'Semaine du ' + dateLisible(s.d, { day: 'numeric', month: 'long', year: 'numeric' })}</b> : ${s.ph}${s.t === s.ph ? '' : ', ' + s.t.toLowerCase()}, ${dureeLisible(s.h * 60)}${s.g ? ', ' + echapper(s.g) : ''}</p><div class="sais"><div>${Z.map((x, i) => `<button class="${i === semaineChoisie ? 'sel' : ''}" data-a="sem" data-x="${i}" aria-label="Semaine du ${dateLisible(x.d)}, ${x.ph}, ${x.h} heures" style="height:${(x.h / mx) * 92}%;background:var(${COULEURS_PHASE[x.ph]});opacity:${x.t === 'Récup' ? 0.55 : 1}"></button>`).join('')}</div></div><div class="act" style="gap:4px 16px;font-size:14px">${ph.map((p) => `<span><i class="pt f" style="display:inline-block;--c:var(${COULEURS_PHASE[p]});margin-right:6px"></i>${p}</span>`).join('')}</div></section>` : ''}
 <section class="sec"><h2>Écrire les séances</h2>${
   Z.length
     ? `<p class="mut" style="margin:6px 0 14px">Ton coach écrit toute la prépa, jusqu'à ton objectif. Tu relis avant que quoi que ce soit change, et tu peux réécrire la suite quand tu veux, selon ce que tu as vraiment fait.</p><div class="gri"><label>À partir de<select id="gend" data-c="gend">${Z.slice(
         0,
         60,
       )
         .map(
           (x) =>
             `<option value="${x.d}" ${x.d === debutPrepa ? 'selected' : ''}>${x.d === lundi(T) ? 'Cette semaine' : dateLisible(x.d, { day: 'numeric', month: 'long', year: 'numeric' })}</option>`,
         )
         .join(
           '',
         )}</select></label><label>Durée<select id="genn" data-c="genn">${[0, 1, 2, 4, 8].map((n) => `<option value="${n}" ${n === nbSemaines ? 'selected' : ''}>${n ? n + ' semaine' + (n > 1 ? 's' : '') : "Jusqu'à l'objectif"}</option>`).join('')}</select></label></div><div class="act"><button class="go" data-a="generer" style="flex:1 1 240px;min-height:54px">Créer ma prépa</button></div>`
     : '<p class="mut" style="margin-top:6px">Il faut au moins un objectif de priorité A à venir.</p>'
 }</section>
 <section class="sec"><h2>Tes critères</h2><p class="mut sm" style="margin-top:4px">Ton coach ne sort pas de ce cadre.</p><div class="li ico">${['dispo', 'muscu', 'sante', 'seuils'].map(lignePage).join('')}</div></section>`;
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
