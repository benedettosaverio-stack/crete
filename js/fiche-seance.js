// Fiche d'une séance, éditeur et formulaire d'objectif.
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
function ouvrirFiche(id) {
  const w = journee(seances[id]?.d).w.find((x) => x.id === id) || (seances[id] && { ...seances[id], id });
  if (!w) {
    dialogue.close();
    return;
  }
  ouverte = id;
  edition = null;
  const f = realise(w),
    [c, l] = etatSeance(w),
    k = kmEstimes(w);
  dialogue.innerHTML = `<div class="dl"><button class="x" data-a="fermer">Fermer</button>${badgeSport(w)}<h2>${echapper(w.t)}</h2><p class="mut">${dateLisible(w.d)}${w.h ? ' à ' + w.h : ''} · <span class="et ${c}">${l}</span></p>${w.rt && routineDe(w.rt) ? `<p class="sm mut">Routine : ${joursLisibles(routineDe(w.rt)).toLowerCase()}</p>` : ''}${profilSeance(w, 110)}<div class="met" style="margin:12px 0"><span><b>${dureeLisible(minutesSeance(w))}</b> prévues</span>${k ? `<span>≈ <b>${k.toFixed(1).replace('.', ',')} km</b></span>` : ''}<span>charge <b>${Math.round(chargePrevue(w))}</b></span>${w.s === 'force' ? '<span>FC <b>120-150 bpm</b></span>' : ''}</div>
 ${f ? `<div class="prop"><b>Réalisé${w.act ? ', ' + echapper(w.act.t) : ''}</b><div class="met" style="margin-top:6px"><span><b>${dureeLisible(f.m)}</b></span>${w.act?.km ? `<span><b>${String(w.act.km).replace('.', ',')} km</b></span>` : ''}${w.act?.al ? `<span><b>${echapper(w.act.al)}</b></span>` : ''}${w.act?.hr ? `<span>FC moy <b>${w.act.hr}</b>, max <b>${w.act.mx}</b></span>` : ''}<span>charge <b>${Math.round(f.t)}</b></span></div></div>` : ''}
 ${w.x?.length && !f ? `<div class="act"><button class="go gros" data-a="lgo">${w.deb ? 'Reprendre la séance' : 'Commencer la séance'}</button></div>` : w.s === 'force' && !w.x && !f ? '<div class="act"><button class="go" data-a="guider">Passer en séance guidée</button></div>' : ''}<div class="bl">${w.x ? listeExercices(w) : listeEtapes(w)}</div>${w.o ? `<p class="txt" style="margin-top:16px">${echapper(w.o)}</p>` : ''}
 ${w.d <= aujourdhui() && w.s !== 'repos' ? `<div class="bl"><h3>Ton ressenti</h3><p class="sm mut" style="margin:4px 0 8px">Effort, de 1 facile à 10 maximal</p><div class="rpe">${[...Array(10)].map((_, i) => `<button data-a="rpe" data-x="${i + 1}" class="${w.rpe === i + 1 ? 'on' : ''}" aria-pressed="${w.rpe === i + 1}">${i + 1}</button>`).join('')}</div><label style="margin-top:12px">Commentaire<textarea id="com" data-c="com" maxlength="800" placeholder="Sensations, douleur, météo">${echapper(w.com || '')}</textarea></label></div>` : ''}
 ${f ? `<div class="bl"><h3>Analyse du coach</h3><p class="txt" id="ana" style="margin-top:6px">${echapper(w.ana || '')}</p><div class="act"><button class="${w.ana ? '' : 'go'}" data-a="analyser">${w.ana ? "Refaire l'analyse" : 'Analyser la séance'}</button></div></div>` : ''}
 <div class="bl"><label>Déplacer au<input type="date" id="depl" data-c="depl" value="${w.d}"></label></div>
 <div class="act">${w.act ? '' : w.fait ? '<button data-a="pasfait">Marquer non faite</button>' : w.d <= aujourdhui() && w.s !== 'repos' ? '<button class="go" data-a="fait">Marquer faite</button>' : ''}<button data-a="modifier">Modifier${w.rt ? ' cette fois' : ''}</button>${w.rt && routineDe(w.rt) ? `<button data-a="rouvrir" data-x="${echapper(w.rt)}">Modifier la routine</button><button data-a="suppr">Supprimer cette fois</button>` : `${w.s === 'repos' || w.s === 'comp' ? '' : '<button data-a="enrout">En faire une routine</button>'}<button data-a="dupliquer">Dupliquer à J+7</button><button data-a="suppr">Supprimer</button>`}</div></div>`;
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = dialogue.scrollTop;
}
function ouvrirActivite(id) {
  const a = toutesActivites().find((x) => x.id === id);
  if (!a) return;
  ouverte = edition = null;
  dialogue.innerHTML = `<div class="dl"><button class="x" data-a="fermer">Fermer</button>${badgeSport(a)}<h2>${echapper(a.t)}</h2><p class="mut">${dateLisible(a.d)}, activité hors plan</p><div class="met" style="margin-top:14px"><span>Durée <b>${dureeLisible(a.m)}</b></span>${a.km ? `<span>Distance <b>${String(a.km).replace('.', ',')} km</b></span>` : ''}${a.al ? `<span>Allure <b>${echapper(a.al)}</b></span>` : ''}${a.hr ? `<span>FC moy <b>${a.hr}</b>, max <b>${a.mx}</b></span>` : ''}${a.np ? `<span>Puissance normalisée <b>${a.np} W</b></span>` : ''}<span>charge <b>${Math.round(chargeActivite(a))}</b></span></div></div>`;
  dialogue.showModal();
}
function ouvrirEditeur(w, id) {
  edition = { id, w: structuredClone(w) };
  dessinerEditeur();
  if (!dialogue.open) dialogue.showModal();
}
function dessinerEditeur() {
  const { w, id, r } = edition,
    y = dialogue.scrollTop,
    ch = (i, k, l, v, pas) =>
      `<label>${l}<input id="e${i}${k}" data-c="ee" data-i="${i}" data-k="${k}" type="number" inputmode="decimal" step="${pas}" min="0" value="${v}"></label>`;
  dialogue.innerHTML = `<div class="dl"><button class="x" data-a="fermer">Annuler</button><h2>${r ? (r.id ? 'Modifier la routine' : 'Nouvelle routine') : id ? 'Modifier la séance' : 'Nouvelle séance'}</h2>${r ? '' : `<p class="mut">${dateLisible(w.d)}</p>`}
 <div class="bl gri"><label>Sport<select id="es" data-c="ew" data-k="s">${optionsSport(w, r)}</select></label>${horsListe(w) ? `<label>Nom du sport<input id="esn" data-c="ew" data-k="sn" maxlength="40" placeholder="Capoeira" value="${echapper(w.sn || '')}"></label>` : ''}<label>Titre<input id="et" data-c="ew" data-k="t" maxlength="90" placeholder="${echapper(nomSport(w))}" value="${echapper(w.t)}"></label></div>
 ${r ? choixJours(r) : ''}<div class="bl gri">${r ? '' : `<label>Date<input type="date" id="ed" data-c="ew" data-k="d" value="${w.d}"></label>`}<label>Heure (facultatif)<input type="time" id="eh" data-c="ew" data-k="h" value="${echapper(w.h || '')}"></label>${w.e.length || w.s === 'repos' ? '' : `<label>Durée (min)<input id="em" type="number" inputmode="numeric" data-c="ew" data-k="m" value="${w.m}"></label>`}</div>
 ${w.s === 'force' ? editeurExercices(w) : w.s === 'repos' ? '' : `<details class="bl" id="d-etapes" ${(detailsOuverts.etapes ?? w.e.length) ? 'open' : ''}><summary>Détail de la séance<span>${w.e.length ? w.e.length + ' étape' + (w.e.length > 1 ? 's' : '') : 'facultatif'}</span></summary><div><div id="ap">${profilSeance(w, 72)}<p class="sm mut">${dureeLisible(minutesSeance(w))}, charge ${Math.round(chargePrevue(w))}</p></div>${w.e.map((e, i) => `<div class="ee"><label>Nom<input id="e${i}n" data-c="ee" data-i="${i}" data-k="n" value="${echapper(e.n)}"></label>${ch(i, 'r', 'Fois', e.r, 1)}${ch(i, 'm', 'Min', e.m, 'any')}${ch(i, 'p', '% seuil', e.p, 1)}${ch(i, 'rm', 'Récup', e.rm, 'any')}${ch(i, 'rp', '% récup', e.rp, 1)}<button data-a="esup" data-x="${i}" style="padding:0" aria-label="Retirer l'étape">×</button></div>`).join('')}<div class="act"><button data-a="eplus">Ajouter une étape</button></div></div></details>`}
 ${id ? '' : `<details ${edition.att || edition.err || detailsOuverts.aide ? 'open' : ''} id="d-aide"><summary>La faire écrire par le coach</summary><div><label>Ta demande<textarea id="dem" placeholder="Une heure de vélo au seuil, jambes lourdes">${echapper(edition.dem || '')}</textarea></label><div class="act"><button class="go" data-a="seia" ${edition.att ? 'disabled' : ''}>${edition.att ? 'Ton coach écrit…' : 'Écrire la séance'}</button></div>${edition.err ? `<p class="et ko" style="margin-top:8px">${echapper(edition.err)}</p>` : ''}<label style="margin-top:16px">Ou partir d'un modèle<select id="mod" data-c="mod"><option value="">Choisir…</option>${MODELES_SEANCES.map((b, i) => (r && b.s === 'repos' ? '' : `<option value="${i}">${echapper(nomSport(b))}, ${echapper(b.t)}</option>`)).join('')}</select></label></div></details>`}
 <label class="bl">Consignes (facultatif)<textarea id="eo" data-c="ew" data-k="o" maxlength="2500">${echapper(w.o)}</textarea></label><div class="act"><button class="go gros" data-a="garder">Enregistrer</button></div></div>`;
  dialogue.scrollTop = y;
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
    ['A', 'A, toute la saison pour lui'],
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
