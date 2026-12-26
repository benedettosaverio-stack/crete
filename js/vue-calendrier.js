// Écran Calendrier.
const puceSeance = (w) => {
  const f = realise(w),
    [c, l] = etatSeance(w);
  return `<button class="pu ${f ? 'fait' : c === 'ko' ? 'rate' : ''}" style="${styleSport(w.s)}" draggable="${!f}" data-id="${echapper(w.id)}" data-a="ouvrir" data-x="${echapper(w.id)}">${echapper(w.t)}<span>${w.rt ? `<i class="ri">${icone('sync')}</i>` : ''}${w.h ? w.h + ' · ' : ''}${w.s === 'repos' ? '' : dureeLisible(f ? f.m : minutesSeance(w))}${f || c === 'ko' ? ' · ' + l.toLowerCase() : ''}</span></button>`;
};
const vueCalendrier = () => (petitEcran() ? vueCalendrierPoche() : vueCalendrierLarge());
function vueCalendrierLarge() {
  const m = mois.slice(0, 7),
    d0 = lundi(m + '-01'),
    fin = versCle(new Date(versDate(m + '-01').getFullYear(), versDate(m + '-01').getMonth() + 1, 0)),
    T = aujourdhui(),
    Z = Object.fromEntries(saison().map((s) => [s.d, s]));
  let h = JOURS_COURTS.map((x) => `<div class="h">${x}</div>`).join('') + '<div class="h">Semaine</div>';
  for (let l = d0; l <= fin; l = ajouterJours(l, 7)) {
    const b = bilanPeriode(l),
      z = Z[l];
    const res = `<div class="res" style="--o:1"><b>${dureeLisible(b.fm || b.pm)}</b><span>${b.fm && b.pm ? 'sur ' + dureeLisible(b.pm) + ' prévues' : b.fm ? 'faites' : b.pm ? 'prévues' : ''}</span><span>charge ${Math.round(b.ft || b.pt)}</span>${z ? `<span class="mut">${z.ph}${b.pm || b.fm ? '' : (z.t === 'Charge' || z.t === z.ph ? '' : ', ' + z.t.toLowerCase()) + ', cible ' + dureeLisible(z.h * 60)}</span>` : ''}</div>`;
    const js = JOURS_COURTS.map((n, i) => {
      const d = ajouterJours(l, i),
        j = journee(d),
        g = config.goals.filter((g) => g.d === d && !j.w.some((w) => w.s === 'comp'));
      return `<div class="jr ${d === T ? 'auj' : ''} ${d.slice(0, 7) !== m ? 'hors' : ''}" data-d="${d}" id="j${d}"><div class="n"><span><span class="jl">${n} </span>${versDate(d).getDate()}</span><button class="plus" data-a="ajout" data-x="${d}" aria-label="Ajouter le ${dateLisible(d)}">${signe('plus')}</button></div><div class="lst">${g.map((g) => `<div class="pu fait" style="--c:var(--comp)">${echapper(g.n)}<span>objectif ${g.pr}</span></div>`).join('')}${j.w.map(puceSeance).join('')}${j.a
        .filter((a) => !a.pris)
        .map(
          (a) =>
            `<button class="pu fait" style="${styleSport(a.s)}" data-a="acte" data-x="${echapper(a.id)}">${echapper(a.t)}<span>${dureeLisible(a.m)} · ${g.length ? 'course' : 'hors plan'}</span></button>`,
        )
        .join('')}</div></div>`;
    }).join('');
    h += js + res;
  }
  return `<div class="tt mo"><h2>${dateLisible(m + '-01', { month: 'long', year: 'numeric' }).replace(/^./, (x) => x.toUpperCase())}</h2><button data-a="mois" data-x="-1" aria-label="Mois précédent">${signe('gauche')}</button><button data-a="mois" data-x="0">Aujourd'hui</button><button data-a="mois" data-x="1" aria-label="Mois suivant">${signe('droite')}</button></div><div class="cal">${h}</div><p class="mut sm" style="margin-top:12px">Glisse une séance pour la déplacer. <i class="ri">${icone('sync')}</i>routine. Plein : réalisé. Clair : prévu. Contour rouge : manqué.</p>`;
}
const petitEcran = () => innerWidth <= 800;

/* --- téléphone : une bande de jours toujours visible, le jour choisi dessous --- */
let moisEntier = false;
const majuscule = (t) => t.replace(/^./, (x) => x.toUpperCase());
const debutBande = () => lundi(moisEntier ? mois.slice(0, 7) + '-01' : mois);
function semainesBande() {
  if (!moisEntier) return 1;
  const [a, m] = mois.split('-').map(Number);
  return Math.ceil((ecartJours(debutBande(), versCle(new Date(a, m, 0, 12))) + 1) / 7);
}
const buts = (d) => config.goals.filter((g) => g.d === d);
function caseJour(d) {
  const j = journee(d),
    marques = [
      ...j.w
        .filter((w) => w.s !== 'repos')
        .map((w) => [w.s, realise(w) ? 'fait' : etatSeance(w)[0] === 'ko' ? 'rate' : '']),
      ...j.a.filter((a) => !a.pris).map((a) => [a.s, 'fait']),
    ],
    n = marques.length,
    but = buts(d).length;
  return `<button data-a="cjour" data-x="${d}" data-jour="${d}" class="${d === mois ? 'on' : ''} ${d === aujourdhui() ? 'auj' : ''} ${moisEntier && d.slice(0, 7) !== mois.slice(0, 7) ? 'hors' : ''}" aria-pressed="${d === mois}" aria-label="${dateLisible(d)}, ${n ? `${n} séance${n > 1 ? 's' : ''}` : 'rien de prévu'}${but ? ', objectif' : ''}"><b>${versDate(d).getDate()}</b><span>${
    but
      ? icone('prepa')
      : marques
          .slice(0, 3)
          .map(([s, c]) => `<i class="${c}" style="${styleSport(s)}"></i>`)
          .join('')
  }</span></button>`;
}
const casesBande = () => {
  const d0 = debutBande();
  return [...Array(7 * semainesBande())].map((_, i) => caseJour(ajouterJours(d0, i))).join('');
};
const titreBande = () =>
  majuscule(
    // Le bouton « Aujourd'hui » prend de la place : le mois s'abrège
    dateLisible(moisEntier ? mois : ajouterJours(lundi(mois), 3), {
      month: mois === aujourdhui() ? 'long' : 'short',
      ...(innerWidth >= 360 && { year: 'numeric' }),
    }),
  );
// Avance d'une semaine ou d'un mois, en gardant le jour choisi quand il existe
function decalerBande(n) {
  if (!moisEntier) return ajouterJours(mois, 7 * n);
  const [a, m, j] = mois.split('-').map(Number),
    dernier = new Date(a, m + n, 0).getDate();
  return versCle(new Date(a, m - 1 + n, Math.min(j, dernier), 12));
}
const ligneSemaine = (w) => {
  const f = realise(w),
    [c, l] = etatSeance(w);
  return `<button class="lj" style="${styleSport(w.s)}" ${f ? '' : `data-glisse="${echapper(w.id)}"`} data-a="ouvrir" data-x="${echapper(w.id)}">${icone(iconeSport(w))}<span><b>${echapper(w.t)}</b><small>${[w.h, w.s === 'repos' ? '' : dureeLisible(f ? f.m : minutesSeance(w))].filter(Boolean).join(' · ')}${f || c === 'ko' ? ` · <em class="et ${c}">${l}</em>` : ''}</small></span></button>`;
};
function resteSemaine() {
  const l0 = lundi(mois),
    b = bilanPeriode(l0),
    z = saison().find((x) => x.d === l0),
    jours = [...Array(7)]
      .map((_, i) => ajouterJours(l0, i))
      .filter((d) => d !== mois && (journee(d).w.length || journee(d).a.some((a) => !a.pris)));
  if (!b.pm && !b.fm) return '';
  const resume = [
    b.fm && b.pm
      ? `${dureeLisible(b.fm)} faites sur ${dureeLisible(b.pm)}`
      : dureeLisible(b.fm || b.pm) + (b.fm ? ' faites' : ' prévues'),
    `charge ${Math.round(b.ft || b.pt)}`,
    z?.ph,
  ].filter(Boolean);
  return `<section class="sec"><h2>${l0 === lundi(aujourdhui()) ? 'Cette semaine' : 'La semaine'}</h2><p class="mut" style="margin:4px 0 12px">${resume.join(' · ')}</p>${jours
    .map(
      (d) =>
        `<div class="js_"><button data-a="cjour" data-x="${d}" aria-label="${dateLisible(d)}">${JOURS_COURTS[jourSemaine(d)]}<b>${versDate(d).getDate()}</b></button><div>${journee(d).w.map(ligneSemaine).join('')}${journee(
          d,
        )
          .a.filter((a) => !a.pris)
          .map(
            (a) =>
              `<button class="lj" style="${styleSport(a.s)}" data-a="acte" data-x="${echapper(a.id)}">${icone(iconeSport(a))}<span><b>${echapper(a.t)}</b><small>${dureeLisible(a.m)} · hors plan</small></span></button>`,
          )
          .join('')}</div></div>`,
    )
    .join('')}</section>`;
}
function vueCalendrierPoche() {
  const T = aujourdhui(),
    j = journee(mois),
    g = buts(mois).filter(() => !j.w.some((w) => w.s === 'comp')),
    cartes =
      g
        .map(
          (g) =>
            `<button class="gl" data-a="but" data-x="${echapper(g.id)}">${icone('prepa')}<span><b>${echapper(g.n)}</b><span class="mut">Objectif, ${(PRIORITES[g.pr]?.[0] || 'principal').toLowerCase()}</span></span></button>`,
        )
        .join('') +
      j.w
        .map((w) =>
          realise(w)
            ? carteSeance(w)
            : carteSeance(w).replace('<button ', `<button data-glisse="${echapper(w.id)}" `),
        )
        .join('') +
      j.a
        .filter((a) => !a.pris)
        .map(carteActivite)
        .join(''),
    deplacable = Object.values(seances).some((w) => !w.fait && lundi(w.d) === lundi(mois));
  return `<div class="bande ${moisEntier ? 'large' : ''}" id="bande"><div class="bt"><h2 id="btitre" aria-live="polite">${titreBande()}</h2>${mois === T ? '' : `<button data-a="cjour" data-x="${T}">Aujourd'hui</button>`}<button data-a="cmois" aria-pressed="${moisEntier}">${moisEntier ? 'Semaine' : 'Mois'}</button></div><div class="bh" aria-hidden="true">${JOURS_COURTS.map((n) => `<span>${n}</span>`).join('')}</div><div class="bj ${moisEntier ? 'entier' : ''}" id="bjours">${casesBande()}</div><div class="bf"><button data-a="cdec" data-x="-1" aria-label="${moisEntier ? 'Mois précédent' : 'Semaine précédente'}">${signe('gauche')}</button><button class="pg_" data-a="cmois" aria-label="${moisEntier ? 'Replier' : 'Voir le mois'}"></button><button data-a="cdec" data-x="1" aria-label="${moisEntier ? 'Mois suivant' : 'Semaine suivante'}">${signe('droite')}</button></div></div>
  <section class="cj"><div class="tt"><h2>${mois === T ? "Aujourd'hui" : majuscule(dateLisible(mois))}</h2><button class="rond" data-a="ajout" data-x="${mois}" aria-label="Ajouter une séance">${signe('plus')}</button></div>${cartes || '<p class="mut">Rien de prévu.</p>'}</section>
  ${resteSemaine()}
  ${deplacable ? '<p class="mut sm" style="margin-top:18px">Garde le doigt sur une séance, puis glisse-la sur un jour en haut pour la déplacer.</p>' : ''}`;
}
