// Suivi du poids : la tendance d'abord, car une pesée varie d'un jour à l'autre avec l'eau et les repas.
let pesees = {}; // { 'AAAA-MM-JJ': kilos }
const kgLisible = (v) => v.toFixed(1).replace('.', ',');
const datesPesees = () => Object.keys(pesees).sort();
// Moyenne qui donne plus de poids aux pesées récentes ; après une longue pause, la dernière compte davantage
function tendancePoids() {
  let t = 0,
    avant = '';
  return datesPesees().map((d) => {
    const v = pesees[d];
    t = avant ? t + (v - t) * (1 - 0.88 ** ecartJours(avant, d)) : v;
    avant = d;
    return { d, v, t };
  });
}
// Pente des 5 dernières semaines, en kilos par semaine ; null sans assez de recul
function rythmePoids(L = tendancePoids()) {
  if (!L.length) return null;
  const F = L.filter((p) => ecartJours(p.d, L.at(-1).d) <= 35);
  if (F.length < 4 || ecartJours(F[0].d, F.at(-1).d) < 14) return null;
  const x = F.map((p) => ecartJours(F[0].d, p.d)),
    mx = x.reduce((a, b) => a + b, 0) / F.length,
    my = F.reduce((a, p) => a + p.v, 0) / F.length;
  return (
    (7 * F.reduce((a, p, i) => a + (x[i] - mx) * (p.v - my), 0)) / x.reduce((a, b) => a + (b - mx) ** 2, 0)
  );
}
// On ne vise pas un poids trop bas pour sa taille (IMC 20)
const poidsPlancher = () => (config.p.taille ? Math.ceil(20 * (config.p.taille / 100) ** 2) : 50);
function phrasePoids(L) {
  const r = rythmePoids(L),
    t = L.at(-1).t,
    vise = +config.p.vise;
  if (ecartJours(L.at(-1).d, aujourdhui()) > 14)
    return `Dernière pesée le ${dateLisible(L.at(-1).d, { day: 'numeric', month: 'long' })}. Pèse-toi pour remettre la tendance à jour.`;
  if (r === null) return 'Pèse-toi une à trois fois par semaine, le matin à jeun : la tendance se précisera.';
  const allureP =
    Math.abs(r) < 0.1
      ? 'Ton poids est stable ces dernières semaines.'
      : `${r < 0 ? 'Tu perds' : 'Tu prends'} environ ${kgLisible(Math.abs(r))} kg par semaine en ce moment.`;
  if (r < -0.01 * t)
    return (
      allureP +
      " C'est rapide : mange un peu plus, surtout les jours de séance, pour garder ton muscle et tes jambes."
    );
  const reste = vise ? t - vise : 0;
  return `${allureP}${vise ? (Math.abs(reste) < 0.5 ? ' Tu es à ton poids visé.' : ` ${kgLisible(Math.abs(reste))} kg te séparent de ${kilos(vise)} kg.`) : ''}`;
}
function courbePoids(L) {
  const P = L.filter((p) => ecartJours(p.d, aujourdhui()) <= 200);
  if (P.length < 2) return '';
  const W = 340,
    H = 170,
    g = 34,
    vise = +config.p.vise,
    V = P.flatMap((p) => [p.v, p.t]),
    // Le poids visé n'écrase la courbe que s'il est proche
    proche = vise && Math.min(...V) - vise < 4 && vise - Math.max(...V) < 4,
    lo = Math.floor(Math.min(...V, ...(proche ? [vise] : [])) - 0.4),
    hi = Math.ceil(Math.max(...V, ...(proche ? [vise] : [])) + 0.4),
    n = Math.max(1, ecartJours(P[0].d, P.at(-1).d)),
    X = (d) => g + (ecartJours(P[0].d, d) / n) * (W - g - 10),
    Y = (v) => 10 + ((hi - v) / (hi - lo)) * (H - 38),
    pas = Math.max(1, Math.ceil((hi - lo) / 4)),
    reperes = [];
  for (let v = lo; v <= hi; v += pas) reperes.push(v);
  const ligne = P.map((p, i) => `${i ? 'L' : 'M'}${X(p.d).toFixed(1)},${Y(p.t).toFixed(1)}`).join(''),
    jour = (d) => dateLisible(d, { day: 'numeric', month: 'short' });
  return `<svg class="cpo" viewBox="0 0 ${W} ${H}" role="img" aria-label="Poids du ${jour(P[0].d)} au ${jour(P.at(-1).d)}, tendance de ${kgLisible(P[0].t)} à ${kgLisible(P.at(-1).t)} kilos"><defs><linearGradient id="aubep">${[0, 1, 2, 3, 4].map((i) => `<stop offset="${i / 4}" stop-color="${enRgb(teinte(i / 4))}"/>`).join('')}</linearGradient></defs>${reperes.map((v) => `<line x1="${g}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${g - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${proche ? `<line class="vise_" x1="${g}" x2="${W}" y1="${Y(vise)}" y2="${Y(vise)}"/>` : ''}${P.map((p) => `<circle cx="${X(p.d).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="3"/>`).join('')}<path d="${ligne}" stroke="url(#aubep)"/><text x="${g}" y="${H - 4}">${jour(P[0].d)}</text><text x="${W - 4}" y="${H - 4}" text-anchor="end">${jour(P.at(-1).d)}</text></svg><p class="mut sm">Points : tes pesées. Ligne : la tendance, qui gomme les écarts d'un jour à l'autre.</p>`;
}
function blocPoids() {
  const L = tendancePoids();
  if (!L.length)
    return `<section class="sec"><h2>Ton poids</h2><p class="mut" style="margin:6px 0 14px">Une à trois pesées par semaine suffisent pour voir où tu vas.</p><button class="ajou" data-a="peser">Me peser</button></section>`;
  const d = L.at(-1).t - L[0].t;
  return `<section class="sec"><div class="tt"><h2>Ton poids</h2><button data-a="peser">Me peser</button></div><div class="big gros">${kgLisible(L.at(-1).t)}<small> kg${L.length > 1 && Math.abs(d) >= 0.1 ? `, ${d > 0 ? '+' : '−'}${kgLisible(Math.abs(d))} depuis le ${dateLisible(L[0].d, { day: 'numeric', month: 'long' })}` : ''}</small></div><p style="margin-bottom:12px">${phrasePoids(L)}</p>${courbePoids(L)}</section>`;
}
// Rappel dans l'écran Nutrition
function cartePoids() {
  const L = tendancePoids(),
    der = L.at(-1);
  return `<button class="cn cpd" data-a="peser">${icone('balance')}<span><b>Poids</b><small>${der ? `${kgLisible(der.v)} kg, ${dateLisible(der.d, { day: 'numeric', month: 'long' })}` : 'Note ta première pesée'}</small></span><strong>Me peser</strong></button>`;
}

/* --- fenêtre de pesée --- */
let pesee = null; // { d, v }
function noterPesee(d, v) {
  const avant = pesees[d],
    a = d.slice(0, 4),
    poids = config.p.poids;
  if (v) pesees[d] = v;
  else delete pesees[d];
  const annee = Object.fromEntries(Object.entries(pesees).filter(([k]) => k.startsWith(a))),
    der = datesPesees().at(-1),
    ops = [['k/' + a, Object.keys(annee).length ? { r: annee } : null]];
  // La dernière pesée sert aussi aux calculs de calories et de charge
  if (der && pesees[der] !== poids) {
    config.p.poids = pesees[der];
    ops.push(['cfg/main', JSON.parse(JSON.stringify(config))]);
  }
  ecrire(ops).catch(() => {});
  afficher();
  return () => noterPesee(d, avant);
}
function dessinerPesee() {
  const { d, v } = pesee,
    der = datesPesees().slice(-5).reverse(),
    vise = +config.p.vise,
    y = dialogue.scrollTop;
  dialogue.innerHTML = `<div class="edt pes"><header><button data-a="fermer" aria-label="Fermer">${signe('x')}</button><h2>Me peser</h2></header><div class="edc">
  <div class="dur"><button data-a="pepas" data-x="-0.1" aria-label="Moins 100 grammes">${signe('moins')}</button><label><input id="pev" type="text" inputmode="decimal" maxlength="5" value="${kgLisible(v)}" aria-label="Poids en kilos">kg</label><button data-a="pepas" data-x="0.1" aria-label="Plus 100 grammes">${signe('plus')}</button></div>
  <div class="grp">${rangee('Jour', d === aujourdhui() ? "Aujourd'hui" : jourCourt(d, true), `<input type="date" id="ped" max="${aujourdhui()}" value="${d}">`)}</div>
  <h3>Poids visé</h3>${
    vise
      ? `<div class="grp">${pasa('Objectif', kilos(vise) + ' kg', 'pevise', -0.5, 0.5)}</div><button class="nu" data-a="pevise" data-x="0">Ne plus viser de poids</button>`
      : `<button class="ajou" data-a="pevise" data-x="-0.5">Fixer un poids visé</button>`
  }
  ${der.length ? `<h3>Dernières pesées</h3><div class="grp">${der.map((x) => `<div class="pel"><span>${dateLisible(x, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/^./, (c) => c.toUpperCase())}</span><b>${kgLisible(pesees[x])} kg</b><button data-a="pesup" data-x="${x}" aria-label="Supprimer la pesée du ${dateLisible(x)}">${signe('x')}</button></div>`).join('')}</div>` : ''}
  </div><footer class="act"><button class="go gros" data-a="pegarder">Enregistrer</button></footer></div>`;
  dialogue.scrollTop = y;
}
const lirePesee = () => {
  const n = parseFloat($('pev').value.replace(',', '.'));
  return n >= 30 && n <= 250 ? Math.round(n * 10) / 10 : null;
};
Object.assign(ACTIONS, {
  peser: () => {
    edition = ouverte = null;
    pesee = { d: aujourdhui(), v: pesees[datesPesees().at(-1)] || +config.p.poids || 70 };
    dessinerPesee();
    if (!dialogue.open) dialogue.showModal();
    dialogue.scrollTop = 0;
  },
  pepas: (x) => {
    pesee.v = borner(Math.round(((lirePesee() ?? pesee.v) + +x) * 10) / 10, 30, 250);
    $('pev').value = kgLisible(pesee.v);
  },
  pevise: (x) => {
    pesee.v = lirePesee() ?? pesee.v;
    const vise = +config.p.vise || Math.round(pesee.v);
    majConfig((c) => {
      c.p.vise = +x ? borner(vise + (+c.p.vise ? +x : 0), poidsPlancher(), 250) : '';
    });
    dessinerPesee();
  },
  pesup: (d) => {
    pesee.v = lirePesee() ?? pesee.v;
    noterPesee(d, null);
    dessinerPesee();
  },
  pegarder: () => {
    const v = lirePesee(),
      { d } = pesee;
    if (!v) return bulle('Écris un poids entre 30 et 250 kg');
    dialogue.close();
    bulle(`${kgLisible(v)} kg noté`, noterPesee(d, v));
  },
});
document.addEventListener('change', (e) => {
  if (e.target.id !== 'ped' || !estDate(e.target.value) || e.target.value > aujourdhui()) return;
  pesee = { d: e.target.value, v: pesees[e.target.value] || (lirePesee() ?? pesee.v) };
  dessinerPesee();
});
// Pour le coach
function resumePoids() {
  const L = tendancePoids(),
    r = rythmePoids(L);
  if (!L.length) return '';
  return `POIDS : tendance ${kgLisible(L.at(-1).t)} kg au ${L.at(-1).d}${L.length > 1 ? `, ${kgLisible(L[0].t)} kg au ${L[0].d}` : ''}${r !== null ? `, ${r > 0 ? '+' : ''}${r.toFixed(2)} kg par semaine en ce moment` : ''}${config.p.vise ? `, visé ${config.p.vise} kg` : ''}. Ne pousse jamais à perdre plus de 1 % du poids par semaine.\n`;
}
