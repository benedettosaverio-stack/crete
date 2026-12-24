// Écran Calendrier.
const puceSeance = (w) => {
  const f = realise(w),
    [c, l] = etatSeance(w);
  return `<button class="pu ${f ? 'fait' : c === 'ko' ? 'rate' : ''}" style="${styleSport(w.s)}" draggable="${!f}" data-id="${echapper(w.id)}" data-a="ouvrir" data-x="${echapper(w.id)}">${echapper(w.t)}<span>${w.rt ? `<i class="ri">${icone('sync')}</i>` : ''}${w.h ? w.h + ' · ' : ''}${w.s === 'repos' ? '' : dureeLisible(f ? f.m : minutesSeance(w))}${f || c === 'ko' ? ' · ' + l.toLowerCase() : ''}</span></button>`;
};
function vueCalendrier() {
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
      return `<div class="jr ${d === T ? 'auj' : ''} ${d.slice(0, 7) !== m ? 'hors' : ''}" data-d="${d}" id="j${d}"><div class="n"><span><span class="jl">${n} </span>${versDate(d).getDate()}</span><button class="plus" data-a="ajout" data-x="${d}" aria-label="Ajouter le ${dateLisible(d)}">+</button></div><div class="lst">${g.map((g) => `<div class="pu fait" style="--c:var(--comp)">${echapper(g.n)}<span>objectif ${g.pr}</span></div>`).join('')}${j.w.map(puceSeance).join('')}${j.a
        .filter((a) => !a.pris)
        .map(
          (a) =>
            `<button class="pu fait" style="${styleSport(a.s)}" data-a="acte" data-x="${echapper(a.id)}">${echapper(a.t)}<span>${dureeLisible(a.m)} · ${g.length ? 'course' : 'hors plan'}</span></button>`,
        )
        .join('')}</div></div>`;
    }).join('');
    h += petitEcran() ? res + js : js + res;
  }
  return `<div class="tt mo"><h2>${dateLisible(m + '-01', { month: 'long', year: 'numeric' }).replace(/^./, (x) => x.toUpperCase())}</h2><button data-a="mois" data-x="-1" aria-label="Mois précédent">‹</button><button data-a="mois" data-x="0">Aujourd'hui</button><button data-a="mois" data-x="1" aria-label="Mois suivant">›</button></div><div class="cal">${h}</div><p class="mut sm" style="margin-top:12px">${petitEcran() ? "Touche une séance pour l'ouvrir ou la déplacer." : 'Glisse une séance pour la déplacer.'} <i class="ri">${icone('sync')}</i>routine. Plein : réalisé. Clair : prévu. Contour rouge : manqué.</p>`;
}
const petitEcran = () => innerWidth <= 800;
