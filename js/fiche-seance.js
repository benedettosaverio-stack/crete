// Fiche d'une séance et formulaire d'objectif.
function listeEtapes(w) {
  return (w.e || [])
    .map(
      (e) =>
        `<div class="ep"><i style="background:var(--z${zoneDe(w.s, e.p)})"></i><div><b>${e.r > 1 ? e.r + ' × ' + dureeEtape(e.m) + ', ' : ''}${echapper(e.n)}</b><br><span class="mut sm">${echapper(cibleEtape(w.s, e.p))}${e.rm ? `<br>récup ${dureeEtape(e.rm)}${e.rp ? ' à ' + Math.round(e.rp) + ' %' : ''}` : ''}</span></div><em>${e.r > 1 ? dureeLisible(minutesEtape(e)) : dureeEtape(e.m)}<br><span class="mut">${e.p ? Math.round(e.p) + ' %' : ''}</span></em></div>`,
    )
    .join('');
}
const dureeEtape = (m) =>
  m % 1 && m < 10 ? (m < 1 ? Math.round(m * 60) + ' s' : allure(m * 60) + ' min') : dureeLisible(m);
const dialogue = $('dlg');
let deplacement = false;
// L'effort qui compte : le plus intense, s'il dure au moins 8 minutes au total
function etapeCle(w) {
  const l = (w.e || []).filter((e) => e.p),
    longues = l.filter((e) => (e.r || 1) * e.m >= 8);
  return (longues.length ? longues : l).reduce((a, e) => (!a || e.p > a.p ? e : a), null);
}
// Ce qu'il faut tenir pendant la séance, à lire d'un coup d'œil : [nom, valeur, unité]
function ciblesSeance(w) {
  const o = w.o || '',
    e = etapeCle(w),
    // La FC écrite dans les consignes vaut pour l'effort facile, pas pour des répétitions
    facile = w.e?.length === 1 || e?.p < 80,
    // Une consigne écrite dans la séance passe avant la zone calculée
    note =
      o.match(/FC cible (\d{2,3})\s?[-–]\s?(\d{2,3})/) ||
      (w.s === 'force' && o.match(/(\d{3})\s?[-–]\s?(\d{3}) bpm/)),
    sous = facile && o.match(/FC sous (\d{2,3})/);
  if (w.s === 'force')
    return [
      ['FC pendant les séries', note ? `${note[1]}–${note[2]}` : '120–150', 'bpm'],
      ...(w.x?.length ? [['Au programme', w.x.reduce((a, x) => a + x.n, 0), 'séries']] : []),
    ];
  if (!e) return [];
  const morceaux = cibleEtape(w.s, e.p).split(' · '),
    lire = (t) => t.replace('-', '–').match(/^(.*?)\s?(\/km|\/100 m|W|bpm)$/),
    fc = morceaux.find((t) => t.endsWith('bpm')),
    exacte = w.s === 'run' && e.n.match(/(\d:\d\d)\s?\/km/),
    effort = lire(morceaux[0]);
  const C = [];
  if (exacte) C.push(['Allure', exacte[1], '/km']);
  else if (effort && effort[2] !== 'bpm')
    C.push([w.s === 'bike' ? 'Puissance' : 'Allure', effort[1], effort[2]]);
  if (facile && note) C.push(['Fréquence cardiaque', `${note[1]}–${note[2]}`, 'bpm']);
  else if (sous) C.push(['Fréquence cardiaque', '< ' + sous[1], 'bpm']);
  else if (fc) C.push(['Fréquence cardiaque', lire(fc)?.[1] ?? fc, 'bpm']);
  return C;
}
// Le pavé de consignes, une idée par ligne
function consignes(o) {
  const L = String(o || '')
    .replace(/([.!?])\s+(?=[A-ZÀ-Ý])/g, '$1\n')
    .split('\n')
    .map((t) => t.trim())
    .filter(Boolean);
  if (!L.length) return '';
  const genre = (t) =>
    /douleur|vertige|malaise|arrête|: stop/i.test(t)
      ? 'alerte'
      : /^(stade|fitness|piscine|gymnase|salle|parc)\b/i.test(t)
        ? 'lieu'
        : /\bFC\b|bpm/.test(t)
          ? 'coeur'
          : 'point';
  // Les alertes ferment la liste
  return `<h3>À retenir</h3><ul class="retenir">${L.map((t) => [genre(t), t])
    .sort((a, b) => (a[0] === 'alerte') - (b[0] === 'alerte'))
    .map(
      ([g, t]) =>
        `<li class="${g}">${icone(g)}<span>${echapper(t.replace(/\.$/, '').replace(/ (?=[:;!?])/g, '\u00a0'))}</span></li>`,
    )
    .join('')}</ul>`;
}
const cellules = (L) =>
  `<div class="cel">${L.filter(Boolean)
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`)
    .join('')}</div>`;
const nomEtape = (e) => (e.r > 1 ? e.r + ' × ' : '') + e.n;
function ouvrirFiche(id) {
  const w = journee(seances[id]?.d).w.find((x) => x.id === id) || (seances[id] && { ...seances[id], id });
  if (!w) {
    dialogue.close();
    return;
  }
  const nouvelle = ouverte !== id || !dialogue.open;
  if (nouvelle) deplacement = false;
  ouverte = id;
  edition = null;
  const f = realise(w),
    [c, l] = etatSeance(w),
    k = kmEstimes(w),
    km = (v) => String(v).replace('.', ',') + ' km',
    routine = w.rt && routineDe(w.rt),
    passee = w.d <= aujourdhui() && w.s !== 'repos',
    cle = etapeCle(w),
    C = ciblesSeance(w),
    ligne = (a, i, t, attrs = '') => `<button data-a="${a}" ${attrs}>${icone(i)}<span>${t}</span></button>`;
  const principal = f
    ? w.ana || w.s === 'repos'
      ? ''
      : '<button class="go gros" data-a="analyser">Analyser la séance</button>'
    : w.x?.length
      ? `<button class="go gros" data-a="lgo">${w.deb ? 'Reprendre la séance' : 'Commencer la séance'}</button>`
      : w.s === 'force'
        ? '<button class="go gros" data-a="guider">Passer en séance guidée</button>'
        : passee
          ? '<button class="go gros" data-a="fait">Marquer faite</button>'
          : '';
  const corps = `<div class="fs"><div class="tt" style="margin:0">${badgeSport(w)}<span class="et ${c}">${l}</span></div><h2 class="nn">${echapper(w.t)}</h2>${routine ? `<p class="mut">Routine : ${joursLisibles(routine).toLowerCase()}</p>` : ''}
  ${f ? `<h3>Réalisé</h3>${cellules([[dureeLisible(f.m), 'durée'], w.act?.km && [km(w.act.km), 'distance'], w.act?.al && [echapper(w.act.al), 'allure'], w.act?.hr && [w.act.hr, 'FC moyenne'], w.act?.mx && [w.act.mx, 'FC max'], [Math.round(f.t), 'charge']])}<h3>Prévu</h3>` : ''}
  ${C.length && !f ? `${w.e?.length > 1 && cle ? `<p class="mut coeur_">Le cœur de la séance : ${echapper(nomEtape(cle))}</p>` : ''}<div class="cib">${C.map(([n, v, u]) => `<div><span>${n}</span><b>${echapper(v)}</b><small>${u}</small></div>`).join('')}</div>` : ''}
  ${w.s === 'repos' ? '' : cellules([[dureeLisible(minutesSeance(w)), 'durée'], k && ['≈ ' + km(k.toFixed(1)), 'distance'], [Math.round(chargePrevue(w)), 'charge']])}
  ${w.e?.length > 1 ? `<h3>Déroulé</h3>${profilSeance(w, 84)}<div class="grp etapes">${listeEtapes(w)}</div>` : ''}
  ${w.x ? `<h3>${w.fait ? 'Tes séries' : 'Exercices'}</h3><div class="grp etapes">${listeExercices(w)}</div>` : ''}
  ${consignes(w.o)}
  ${f || w.rpe ? `<h3>C'était dur ?</h3><div class="rpe">${[...Array(10)].map((_, i) => `<button data-a="rpe" data-x="${i + 1}" class="${w.rpe === i + 1 ? 'on' : ''}" aria-pressed="${w.rpe === i + 1}">${i + 1}</button>`).join('')}</div><p class="mut sm bornes"><span>Facile</span><span>Maximal</span></p><label class="champ">Commentaire<textarea id="com" data-c="com" maxlength="800" placeholder="Sensations, douleur, météo">${echapper(w.com || '')}</textarea></label>` : ''}
  ${f && w.s !== 'repos' ? `<h3>Analyse du coach</h3><p class="txt ${w.ana ? '' : 'mut'}" id="ana" role="status">${echapper(w.ana || 'Ton coach compare ce que tu as fait avec ce qui était prévu.')}</p>${w.ana ? '<button class="nu" data-a="analyser">Refaire l\'analyse</button>' : ''}` : ''}
  <h3>Gérer</h3><div class="li ico ges">${!w.act && w.fait ? ligne('pasfait', 'retour', 'Marquer non faite') : ''}${passee && !f && w.s === 'force' ? ligne('fait', 'coche', 'Marquer faite') : ''}${ligne('deplacer', 'calendrier', 'Changer de jour', `aria-expanded="${deplacement}"`)}</div>${deplacement ? `<div class="depl"><div class="jours" id="edj">${pucesJours(w, 'depl')}</div><div class="grp">${rangee('Autre date', jourCourt(w.d, true), `<input type="date" id="depl" data-c="depl" value="${w.d}">`)}</div></div>` : ''}<div class="li ico ges">${ligne('modifier', 'crayon', w.rt ? 'Modifier cette fois' : 'Modifier')}${routine ? ligne('rouvrir', 'sync', 'Modifier la routine', `data-x="${echapper(w.rt)}"`) : `${ligne('dupliquer', 'copier', 'Copier à la semaine suivante')}${w.s === 'repos' || w.s === 'comp' ? '' : ligne('enrout', 'sync', 'En faire une routine')}`}${ligne('suppr', 'corbeille', routine ? 'Supprimer cette fois' : 'Supprimer', 'class="danger"')}</div></div>`;
  dialogue.innerHTML = cadreFiche(jourFiche(w.d) + (w.h ? ', ' + w.h : ''), corps, principal);
  if (!dialogue.open) dialogue.showModal();
  if (nouvelle) dialogue.scrollTop = 0;
  if (deplacement) montrerJourChoisi();
}
const jourFiche = (d) =>
  dateLisible(d, { weekday: 'short', day: 'numeric', month: 'long' }).replace(/^./, (x) => x.toUpperCase());
const cadreFiche = (titre, corps, pied = '') =>
  `<div class="edt fiche"><header><button data-a="fermer" aria-label="Fermer">×</button><h2>${titre}</h2></header><div class="edc">${corps}</div>${pied ? `<footer class="act">${pied}</footer>` : ''}</div>`;
function ouvrirActivite(id) {
  const a = toutesActivites().find((x) => x.id === id);
  if (!a) return;
  ouverte = edition = null;
  dialogue.innerHTML = cadreFiche(
    jourFiche(a.d),
    `<div class="fs">${badgeSport(a)}<h2 class="nn">${echapper(a.t)}</h2><p class="mut">Activité hors plan</p>${cellules([[dureeLisible(a.m), 'durée'], a.km && [String(a.km).replace('.', ',') + ' km', 'distance'], a.al && [echapper(a.al), 'allure'], a.hr && [a.hr, 'FC moyenne'], a.mx && [a.mx, 'FC max'], a.np && [a.np + ' W', 'puissance'], [Math.round(chargeActivite(a)), 'charge']])}</div>`,
  );
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = 0;
}
function ouvrirObjectif(id) {
  const g = config.goals.find((x) => x.id === id) || {
    n: '',
    d: ajouterJours(aujourdhui(), 84),
    k: config.goals.at(-1)?.k || 'semi',
    sn: config.goals.at(-1)?.sn || '',
    pr: 'A',
    o: '',
    max: '',
  };
  objectifEdite = id || '';
  edition = ouverte = null;
  dialogue.innerHTML = `<form class="dl" id="fbut"><button type="button" class="x" data-a="fermer">Annuler</button><h2>${id ? "Modifier l'objectif" : 'Nouvel objectif'}</h2><div class="gri" style="margin-top:14px"><label>Nom<input id="gn" required maxlength="80" value="${echapper(g.n)}"></label><label>Date<input id="gd" type="date" required value="${g.d}"></label><label>Type<select id="gk">${Object.entries(
    TYPES_OBJECTIF,
  )
    .map(([k, l]) => `<option value="${k}" ${k === g.k ? 'selected' : ''}>${l}</option>`)
    .join(
      '',
    )}</select></label><label id="gsnl" ${g.k === 'autre' ? '' : 'hidden'}>Quel sport ?<input id="gsn" list="lsp" maxlength="40" placeholder="Football" value="${echapper(g.sn || '')}"><datalist id="lsp">${Object.keys(
    AUTRES_SPORTS,
  )
    .map((s) => `<option value="${s}">`)
    .join('')}</datalist></label><label>Priorité<select id="gp">${[
    ['A', 'A, toute la prépa pour lui'],
    ['B', 'B, important, léger allègement'],
    ['C', "C, course d'entraînement"],
  ]
    .map(([k, l]) => `<option value="${k}" ${k === g.pr ? 'selected' : ''}>${l}</option>`)
    .join(
      '',
    )}</select></label><label>Volume au pic (h/sem)<input id="gm" type="number" step=".5" min="2" max="35" placeholder="${config.gen.max}" value="${echapper(g.max || '')}"></label><label>But<input id="go" maxlength="160" placeholder="Finir, ou un temps" value="${echapper(g.o)}"></label></div><div class="act"><button class="go" style="flex:1">Enregistrer</button>${id ? '<button type="button" data-a="butsup">Supprimer</button>' : ''}</div></form>`;
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = 0;
}
