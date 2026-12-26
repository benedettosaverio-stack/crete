// Créer ou modifier une séance ou une routine : une feuille plein écran, pensée pour le pouce.
const SPORTS_TUILES = [
  ['run', 'Course'],
  ['bike', 'Vélo'],
  ['swim', 'Nage'],
  ['force', 'Muscu'],
];
const NIVEAUX_ETAPE = ['Très facile', 'Facile', 'Modéré', 'Seuil', 'Très dur'],
  POURCENTS = { run: [66, 75, 88, 98, 110], bike: [50, 66, 84, 98, 112], swim: [75, 85, 93, 100, 108] },
  pourcent = (s, z) => (POURCENTS[s] || [55, 68, 82, 94, 105])[z];

function ouvrirEditeur(w, id) {
  edition = { id, w: structuredClone(w) };
  edition.txt = !!(id && (w.o || w.t));
  dessinerEditeur();
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = 0;
  montrerJourChoisi();
}

/* --- briques --- */
// Une ligne : libellé à gauche, valeur à droite. Le vrai champ, invisible, couvre la ligne :
// chaque téléphone ouvre ainsi son propre sélecteur, sans casser la mise en page.
const rangee = (nom, val, champ, fin = '') =>
  `<div class="rg"><label><span>${nom}</span><b class="${val ? '' : 'vide'}">${val || 'Ajouter'}</b>${champ}</label>${fin}</div>`;
const pasa = (nom, val, action, bas, haut) =>
  `<div class="st"><span>${nom}</span><div><button data-a="${action}" data-x="${bas}" aria-label="${nom}, moins">${signe('moins')}</button><b>${val}</b><button data-a="${action}" data-x="${haut}" aria-label="${nom}, plus">${signe('plus')}</button></div></div>`;
const puces = (L) =>
  `<div class="chips">${L.map(([a, x, t, on]) => `<button data-a="${a}" data-x="${echapper(x)}" class="${on ? 'on' : ''}" aria-pressed="${!!on}">${t}</button>`).join('')}</div>`;
const lireRepos = (s) => (s < 60 ? s + ' s' : allure(s).replace(/:00$/, '') + ' min');

function blocSports(w, r) {
  const autre = !SPORTS_TUILES.some(([s]) => s === w.s);
  return `<div class="tuiles">${SPORTS_TUILES.map(([s, n]) => `<button data-a="edsport" data-x="${s}" class="${w.s === s ? 'on' : ''}" aria-pressed="${w.s === s}" style="${styleSport(s)}">${icone(s)}<span>${n}</span></button>`).join('')}<label class="${autre ? 'on' : ''}" style="${styleSport(autre ? w.s : 'autre')}">${icone(autre ? iconeSport(w) : 'autre')}<span>${autre ? (w.s === 'comp' ? 'Jour J' : echapper(nomSport(w) || 'Autre')) : 'Autre'}</span><select id="es" data-c="ew" data-k="s" aria-label="Autre sport">${autre ? '' : '<option value="" selected disabled>Choisir…</option>'}${optionsSport(w, r)}</select></label></div>
  ${horsListe(w) ? `<label class="champ">Nom du sport<input id="esn" data-c="ew" data-k="sn" maxlength="40" placeholder="Capoeira" value="${echapper(w.sn || '')}"></label>` : ''}`;
}

const jourCourt = (d, sem) =>
  dateLisible(d, { ...(sem && { weekday: 'short' }), day: 'numeric', month: 'short' });
function pucesJours(w, action = 'edjour') {
  const T = aujourdhui(),
    // Pour déplacer une séance lointaine, on part de la semaine qui la précède
    avant = ajouterJours(w.d, -6),
    debut = action === 'depl' && avant > T ? avant : T,
    J = [...Array(14)].map((_, i) => ajouterJours(debut, i));
  if (estDate(w.d) && !J.includes(w.d)) J.push(w.d);
  return J.sort()
    .map(
      (d) =>
        `<button data-a="${action}" data-x="${d}" class="${d === w.d ? 'on' : ''}" aria-pressed="${d === w.d}" aria-label="${dateLisible(d)}"><span>${d === T ? 'Auj.' : JOURS_COURTS[jourSemaine(d)]}</span><b>${versDate(d).getDate()}</b><small>${dateLisible(d, { month: 'short' })}</small></button>`,
    )
    .join('');
}
const blocQuand = (w) =>
  `<div class="jours" id="edj">${pucesJours(w)}</div>
  <div class="grp">${rangee('Autre date', jourCourt(w.d, true), `<input type="date" id="ed" data-c="ew" data-k="d" value="${w.d}">`)}${rangeeHeure(w)}</div>`;
// Amène le choix actif au milieu d'une rangée qui défile
function centrer(rang) {
  const b = rang?.querySelector('.on');
  if (b) rang.scrollLeft = b.offsetLeft - (rang.clientWidth - b.offsetWidth) / 2;
}
const montrerJourChoisi = () => centrer($('edj'));
const rangeeHeure = (w) =>
  rangee(
    'Heure',
    echapper(w.h || ''),
    `<input type="time" id="eh" data-c="ew" data-k="h" value="${echapper(w.h || '')}">`,
    `<button class="mini" data-a="edh0" aria-label="Retirer l'heure" ${w.h ? '' : 'hidden'}>${signe('x')}</button>`,
  );

const RYTHMES = { 1: 'Chaque semaine', 2: '1 semaine sur 2', 3: '1 semaine sur 3', 4: '1 semaine sur 4' };
const blocJours = (r, w) =>
  `<h3>Quels jours ?</h3><div class="js">${JOURS_COURTS.map((n, i) => `<button data-a="rj" data-x="${i}" class="${r.j.includes(i) ? 'on' : ''}" aria-pressed="${r.j.includes(i)}" aria-label="${JOURS_LONGS[i]}">${n[0]}<small>${n.slice(1)}</small></button>`).join('')}</div><p class="et ko" role="alert" id="rerr">${echapper(edition.errJ || '')}</p>
  <div class="grp">${rangeeHeure(w)}${rangee(
    'Rythme',
    RYTHMES[r.n],
    `<select id="rn" data-c="er" data-k="n">${Object.entries(RYTHMES)
      .map(([v, l]) => `<option value="${v}" ${+v === r.n ? 'selected' : ''}>${l}</option>`)
      .join('')}</select>`,
  )}${rangee('À partir du', jourCourt(r.du), `<input type="date" id="rdu" data-c="er" data-k="du" value="${r.du}">`)}${rangee("Jusqu'au", r.au ? jourCourt(r.au) : 'Sans fin', `<input type="date" id="rau" data-c="er" data-k="au" value="${r.au || ''}">`)}</div>`;

function blocDuree(w) {
  if (w.s === 'repos') return '';
  if (w.s === 'force')
    return `<h3>Durée</h3>${puces([45, 60, 75, 90].map((m) => ['edduree', m, dureeLisible(m), Math.abs((w.m || 0) - m) <= 5]))}<p class="mut sm">Les exercices se remplissent pour tenir dans ce temps.</p><h3>Footing avant et après${w.ef ? `<span>${dureeLisible(minutesSeance(w))} en tout</span>` : ''}</h3>${puces(Object.entries(FOOTINGS_MUSCU).map(([m, t]) => ['edef', m, t, (+w.ef || 0) === +m]))}`;
  if (w.e.length) return '';
  return `<h3>Durée</h3><div class="dur"><button data-a="edpas" data-x="-5" aria-label="5 minutes de moins">${signe('moins')}</button><label><input id="em" type="text" inputmode="numeric" data-c="ew" data-k="m" value="${w.m}" aria-label="Durée en minutes" maxlength="4" style="width:${largeurDuree(w.m)}"><span>min</span></label><button data-a="edpas" data-x="5" aria-label="5 minutes de plus">${signe('plus')}</button></div>${puces([30, 45, 60, 90, 120].map((m) => ['edduree', m, dureeLisible(m), +w.m === m]))}`;
}

function blocExercices(w) {
  const L = w.x || [];
  return `<h3>Exercices${L.length ? `<span>${L.length}, environ ${dureeLisible(w.m)}</span>` : ''}</h3>
  ${puces(Object.entries(SEANCES_TYPES).map(([k, s]) => ['edtype', k, s[0], w.mt === k]))}
  <div data-tri="exercices" class="lst">${L.map((x, i) => {
    const E = EXERCICES[x.e],
      o = edition.ouvEx === i;
    return `<div class="xe ${o ? 'o' : ''}" data-rang="${i}"><div class="xt"><button class="poig" aria-label="Déplacer ${E.n}, flèches haut et bas"><i></i></button><button class="tap" data-a="edex" data-x="${i}" aria-expanded="${o}"><b>${E.n}</b><span>${x.n} × ${fourchette(x)}, repos ${lireRepos(x.rs)}</span></button></div>${
      o
        ? `<div class="xd">${pasa('Séries', x.n, 'exv', `${i}|n|-1`, `${i}|n|1`)}${pasa('Repos', lireRepos(x.rs), 'exv', `${i}|rs|-15`, `${i}|rs|15`)}${pasa(E.u ? 'Secondes, minimum' : 'Reps, minimum', x.lo, 'exv', `${i}|lo|-${E.u ? 5 : 1}`, `${i}|lo|${E.u ? 5 : 1}`)}${pasa(E.u ? 'Secondes, maximum' : 'Reps, maximum', x.hi, 'exv', `${i}|hi|-${E.u ? 5 : 1}`, `${i}|hi|${E.u ? 5 : 1}`)}<button class="sup" data-a="xsup" data-x="${i}">Retirer l'exercice</button></div>`
        : ''
    }</div>`;
  }).join('')}</div>
  <label class="ajou">+ Ajouter un exercice<select id="xadd" data-c="xadd" aria-label="Ajouter un exercice"><option value="">Choisir…</option>${optionsExercices()}</select></label>${L.length > 1 ? '<p class="mut sm">Touche un exercice pour le régler. Reste appuyé pour le déplacer.</p>' : ''}`;
}

const modelesPour = (w) =>
  MODELES_SEANCES.map((b, i) => [b, i]).filter(
    ([b]) => b.s === w.s && !b.mt && b.s !== 'repos' && (b.s !== 'autre' || nomSport(b) === nomSport(w)),
  );
function blocEtapes(w) {
  if (w.s === 'repos') return '';
  const M = modelesPour(w);
  return `<h3>Contenu${w.e.length ? `<span>${dureeLisible(minutesSeance(w))}, charge ${Math.round(chargePrevue(w))}</span>` : ''}</h3>
  ${M.length ? puces([['edlibre', '', 'Libre', !w.e.length], ...M.map(([b, i]) => ['edmod', i, echapper(b.t), w.t === b.t && w.e.length])]) : ''}
  ${w.e.length ? `<div id="ap">${profilSeance(w, 72)}</div>` : ''}
  <div data-tri="etapes" class="lst">${w.e
    .map((e, i) => {
      const o = edition.ouvEx === i,
        z = zoneDe(w.s, e.p) - 1,
        pm = e.m < 1 ? 1 / 6 : e.m < 5 ? 0.5 : e.m < 20 ? 1 : 5;
      return `<div class="xe ${o ? 'o' : ''}" data-rang="${i}" style="--c:var(--z${z + 1})"><div class="xt"><button class="poig" aria-label="Déplacer l'étape, flèches haut et bas"><i></i></button><button class="tap etp" data-a="edex" data-x="${i}" aria-expanded="${o}"><b>${echapper(e.n) || 'Étape'}</b><span>${e.r > 1 ? e.r + ' × ' : ''}${dureeEtape(e.m)}${e.rm ? ', récup ' + dureeEtape(e.rm) : ''}<br>${echapper(cibleEtape(w.s, e.p))}</span></button></div>${
        o
          ? `<div class="xd"><label class="champ">Nom<input data-c="ee" data-i="${i}" data-k="n" maxlength="90" value="${echapper(e.n)}"></label><div class="niv">${NIVEAUX_ETAPE.map((n, k) => `<button data-a="epz" data-x="${i}|${k}" class="${k === z ? 'on' : ''}" aria-pressed="${k === z}" style="--c:var(--z${k + 1})">${n}</button>`).join('')}</div>${pasa('Durée', dureeEtape(e.m), 'epv', `${i}|m|${-(e.m <= 1 ? 1 / 6 : e.m <= 5 ? 0.5 : e.m <= 20 ? 1 : 5)}`, `${i}|m|${pm}`)}${pasa('Répétitions', e.r, 'epv', `${i}|r|-1`, `${i}|r|1`)}${pasa('Récupération', e.rm ? dureeEtape(e.rm) : 'Aucune', 'epv', `${i}|rm|-0.5`, `${i}|rm|0.5`)}${pasa('% du seuil', Math.round(e.p), 'epv', `${i}|p|-1`, `${i}|p|1`)}<button class="sup" data-a="esup" data-x="${i}">Retirer l'étape</button></div>`
          : ''
      }</div>`;
    })
    .join('')}</div>
  <button class="ajou" data-a="eplus">+ ${w.e.length ? 'Ajouter une étape' : 'Détailler en étapes'}</button>`;
}

const blocCoach = () =>
  edition.id
    ? ''
    : `<div class="coa ${edition.coach || edition.att || edition.err ? 'o' : ''}"><button data-a="edcoach" aria-expanded="${!!edition.coach}">${icone('coach')}<span>La faire écrire par le coach</span></button>${
        edition.coach || edition.att || edition.err
          ? `<div><textarea id="dem" aria-label="Ta demande" placeholder="Une heure de vélo au seuil, jambes lourdes">${echapper(edition.dem || '')}</textarea><button class="go" data-a="seia" ${edition.att ? 'disabled' : ''}>${edition.att ? 'Ton coach écrit…' : 'Écrire la séance'}</button>${edition.err ? `<p class="et ko">${echapper(edition.err)}</p>` : ''}</div>`
          : ''
      }</div>`;

function dessinerEditeur() {
  const { w, id, r } = edition,
    y = dialogue.scrollTop,
    jx = $('edj')?.scrollLeft;
  dialogue.innerHTML = `<div class="edt"><header><button data-a="fermer" aria-label="Annuler">${signe('x')}</button><h2>${r ? (r.id ? 'Modifier la routine' : 'Nouvelle routine') : id ? 'Modifier la séance' : 'Nouvelle séance'}</h2></header>
  <div class="edc">${blocSports(w, r)}${r ? blocJours(r, w) : blocQuand(w)}${blocCoach()}${blocDuree(w)}${w.s === 'force' ? blocExercices(w) : blocEtapes(w)}
  ${edition.txt ? `<h3>Titre et consignes</h3><label class="champ">Titre<input id="et" data-c="ew" data-k="t" maxlength="90" placeholder="${echapper(nomSport(w))}" value="${echapper(w.t)}"></label><label class="champ">Consignes<textarea id="eo" data-c="ew" data-k="o" maxlength="2500">${echapper(w.o || '')}</textarea></label>` : `<button class="ajou" data-a="edtxt">+ Titre et consignes</button>`}</div>
  <footer class="act"><button class="go gros" data-a="garder">Enregistrer</button></footer></div>`;
  dialogue.scrollTop = y;
  if (jx !== undefined && $('edj')) $('edj').scrollLeft = jx;
  dialogue.querySelectorAll('.chips').forEach(centrer);
}

/* --- gestes --- */
const titreAuto = (t) =>
  !t ||
  [...MODELES_SEANCES.map((b) => b.t), ...Object.values(SEANCES_TYPES).map((x) => x[0])].includes(
    t.replace(' allégée', ''),
  );
function changerSport(v) {
  const [s, sn] = v.split(':'),
    w = edition.w,
    avant = minutesSeance(w);
  if (!s || (s === w.s && s !== 'autre')) return;
  // Un titre venu d'un modèle ne suit pas dans un autre sport
  if (titreAuto(w.t)) {
    w.t = '';
    w.o = '';
  }
  w.s = s;
  w.e = [];
  w.m = s === 'repos' ? 0 : arrondi5(avant) || 45;
  for (const k of ['sn', 'x', 'mt', 'ef']) delete w[k];
  if (s === 'autre') w.sn = sn || '';
  edition.ouvEx = null;
  if (s === 'force') remplirSeance(rotationMuscu()[indiceSuivant(rotationMuscu())]);
  dessinerEditeur();
}
function remplirSeance(mt, min) {
  const w = edition.w,
    place = min || +reglagesMuscu().duree || 60;
  const n = construireMuscu(mt, estDate(w.d) ? w.d : aujourdhui(), place, null, place);
  edition.w = { ...w, ...n, d: w.d, t: titreAuto(w.t) ? n.t : w.t, ef: w.mt ? w.ef : n.ef };
  edition.ouvEx = null;
}
Object.assign(ACTIONS, {
  edsport: changerSport,
  edjour: (d) => {
    edition.w.d = d;
    dessinerEditeur();
  },
  edh0: () => {
    edition.w.h = '';
    dessinerEditeur();
  },
  edduree: (m) => {
    if (edition.w.s === 'force') remplirSeance(edition.w.mt || 'fullA', +m);
    else edition.w.m = +m;
    dessinerEditeur();
  },
  edpas: (d) => {
    edition.w.m = Math.round(borner(+edition.w.m + +d, 5, 1200));
    dessinerEditeur();
  },
  edtype: (mt) => {
    remplirSeance(mt, arrondi5(edition.w.m) || 60);
    dessinerEditeur();
  },
  edef: (m) => {
    edition.w.ef = +m;
    dessinerEditeur();
  },
  edlibre: () => {
    edition.w.m = arrondi5(minutesSeance(edition.w)) || 45;
    edition.w.e = [];
    if (MODELES_SEANCES.some((b) => b.t === edition.w.t)) edition.w.t = '';
    dessinerEditeur();
  },
  edmod: (i) => {
    const { t, e, o } = structuredClone(MODELES_SEANCES[i]);
    Object.assign(edition.w, { t, e, o: o || edition.w.o || '' });
    edition.ouvEx = null;
    dessinerEditeur();
  },
  edex: (i) => {
    edition.ouvEx = edition.ouvEx === +i ? null : +i;
    dessinerEditeur();
  },
  exv: (v) => {
    const [i, k, d] = v.split('|'),
      x = edition.w.x[i],
      [a, b] = { n: [1, 10], rs: [15, 420], lo: [1, 300], hi: [1, 300] }[k];
    x[k] = Math.round(borner(x[k] + +d, a, b));
    if (x.hi < x.lo) x[k === 'lo' ? 'hi' : 'lo'] = x[k];
    edition.w.m = dureeMuscu(edition.w.x);
    dessinerEditeur();
  },
  epv: (v) => {
    const [i, k, d] = v.split('|'),
      e = edition.w.e[i],
      [a, b] = { m: [1 / 6, 600], r: [1, 40], rm: [0, 60], p: [30, 160] }[k];
    e[k] = Math.round(borner(e[k] + +d, a, b) * 60) / 60;
    // Une étape répétée a besoin d'une récupération, et inversement
    if (k === 'r' && e.r > 1 && !e.rm) e.rm = 1;
    if (k === 'r' && e.r === 1) e.rm = 0;
    if (e.rm && !e.rp) e.rp = 65;
    if (!e.rm) e.rp = 0;
    dessinerEditeur();
  },
  epz: (v) => {
    const [i, z] = v.split('|').map(Number);
    edition.w.e[i].p = pourcent(edition.w.s, z);
    dessinerEditeur();
  },
  edcoach: () => {
    edition.coach = !edition.coach;
    if (edition.coach) edition.err = '';
    dessinerEditeur();
    if (edition.coach) $('dem').focus();
  },
  edtxt: () => {
    edition.txt = true;
    dessinerEditeur();
    $('et').focus();
  },
});
const largeurDuree = (m) => String(m || 0).length * 1.05 + 'ch';
const marquerDuree = () => {
  $('em').style.width = largeurDuree(edition.w.m);
  document.querySelectorAll('[data-a=edduree]').forEach((b) => {
    const on = +b.dataset.x === +edition.w.m;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  });
};
// Date, heure, rythme : on met à jour le texte sans toucher au champ, dont le sélecteur est encore ouvert
document.addEventListener('change', (e) => {
  const t = e.target,
    rg = t.closest('.rg');
  const b = rg?.querySelector('b');
  // Dans les réglages, seule la valeur affichée change ici
  if (b && t.tagName === 'SELECT') b.textContent = t.selectedOptions[0].textContent;
  if (!edition || !b || t.tagName === 'SELECT') return;
  if (t.type === 'time') {
    edition.w.h = t.value;
    b.textContent = t.value || 'Ajouter';
    b.classList.toggle('vide', !t.value);
    rg.querySelector('.mini').hidden = !t.value;
  } else if (t.type === 'date') {
    b.textContent = t.value ? jourCourt(t.value, t.id === 'ed') : 'Sans fin';
    if (t.id === 'ed' && t.value) {
      edition.w.d = t.value;
      $('edj').innerHTML = pucesJours(edition.w);
      montrerJourChoisi();
    }
  }
});
// À la souris, un clic n'importe où sur la ligne ouvre le sélecteur
document.addEventListener('click', (e) => {
  if (e.pointerType === 'mouse' && e.target.matches?.('.rg input'))
    try {
      e.target.showPicker();
    } catch {}
});
TRIS.etapes = (de, vers) => {
  deplacerDans(edition.w.e, de, vers);
  edition.ouvEx = null;
  dessinerEditeur();
};
