// Pages de réglages du profil : entraînement, disponibilités, muscu, santé, identité.
const MATERIEL = [
  'Piste',
  'Tapis de course',
  'Salle de sport',
  'Haltères à la maison',
  'Home trainer',
  'Vélo de route',
  'Capteur de puissance',
  'Piscine',
  'Eau libre',
  'Ceinture cardio',
];
let jourDispo = null;

/* --- briques, sur le même modèle que l'éditeur de séance --- */
const nombreLisible = (v) => String(v).replace('.', ',');
// Liste déroulante : la ligne montre la valeur, le vrai champ est posé dessus
const ligneChoix = (nom, attrs, options, val) =>
  rangee(
    nom,
    echapper(options[val] ?? ''),
    `<select ${attrs}>${Object.entries(options)
      .map(([v, l]) => `<option value="${v}" ${String(val) === v ? 'selected' : ''}>${l}</option>`)
      .join('')}</select>`,
  );
const ligneSaisie = (nom, champ, unite = '') =>
  `<div class="rg"><label><span>${nom}</span><span class="sai">${champ}${unite ? `<i>${unite}</i>` : ''}</span></label></div>`;
const lignePas = (nom, k, val, pas, texte = nombreLisible(val)) =>
  pasa(nom, texte, 'gpas', `${k}|${-pas}`, `${k}|${pas}`);

function pageDispo() {
  const g = config.gen,
    j = (jourDispo ??= jourSemaine(aujourdhui())),
    D = config.dispo[j],
    total = config.dispo.reduce((a, x) => a + x.m, 0),
    max = Math.max(120, ...config.dispo.map((x) => x.m));
  return `<p class="mut">Touche un jour pour le régler. Ton coach ne dépasse jamais ces durées.</p>
  <div class="sem">${config.dispo
    .map(
      (x, i) =>
        `<button data-a="djour" data-x="${i}" class="${i === j ? 'on' : ''}" aria-pressed="${i === j}" aria-label="${JOURS_LONGS[i]}, ${x.m ? dureeLisible(x.m) : 'repos'}"><small>${x.m ? dureeLisible(x.m) : ''}</small><i style="height:${x.m ? Math.max(10, (x.m / max) * 96) : 4}px"></i><span>${JOURS_COURTS[i]}</span></button>`,
    )
    .join('')}</div>
  <div class="grp jd"><div class="jt"><h3>${JOURS_LONGS[j]}</h3><span>${dureeLisible(total)} sur la semaine</span></div>${pasa('Temps max', D.m ? dureeLisible(D.m) : 'Repos', 'dmin', '-15', '15')}
  <div class="tuiles">${['run', 'bike', 'swim', 'force', 'autre'].map((s) => `<button data-a="dsp" data-x="${j}|${s}" class="${D.m && D.s.includes(s) ? 'on' : ''}" aria-pressed="${!!D.m && D.s.includes(s)}" style="${styleSport(s)}">${icone(s)}<span>${{ run: 'Course', bike: 'Vélo', swim: 'Nage', force: 'Muscu', autre: 'Autre' }[s]}</span></button>`).join('')}</div>${D.m && !D.s.length ? '<p class="et ko">Choisis au moins un sport pour ce jour.</p>' : ''}</div>
  <div class="grp seul">${ligneSaisie('Autres sports', `<input id="gaut" class="vis" data-c="aut" maxlength="200" placeholder="Foot, yoga…" value="${echapper((g.aut || []).join(', '))}">`)}</div>
  <h3>Volume par semaine</h3><div class="grp">${lignePas('Actuel', 'now', g.now, 0.5, nombreLisible(g.now) + ' h')}${lignePas('Au plus haut', 'max', g.max, 0.5, nombreLisible(g.max) + ' h')}${lignePas('Courses à pied', 'courses', g.courses || 0, 1, g.courses ? String(g.courses) : 'Libre')}</div>
  <h3>Progression</h3><div class="grp">${ligneChoix('Récupération', 'id="gcyc" data-c="gen" data-k="cyc"', { 2: '1 semaine sur 3', 3: '1 semaine sur 4' }, +g.cyc || 3)}${ligneChoix('Niveau', 'id="gniv" data-c="gen" data-k="niveau"', Object.fromEntries(['débutant', 'intermédiaire', 'confirmé', 'expert'].map((n) => [n, n.replace(/^./, (c) => c.toUpperCase())])), g.niveau)}</div>`;
}

function pageMuscu() {
  const M = reglagesMuscu(),
    choix = (nom, k, L) => ligneChoix(nom, `id="mu-${k}" data-c="mu" data-k="${k}"`, L, M[k]),
    rang = (k, L) => puces(Object.entries(L).map(([v, l]) => ['mupuce', `${k}|${v}`, l, String(M[k]) === v]));
  return `<div class="grp">${lignePas('Séances par semaine', 'force', config.gen.force, 1)}${choix('But', 'but', BUTS_MUSCU)}${choix('Répartition', 'split', SPLIT)}${choix('Matériel', 'mat', MATERIELS_MUSCU)}${choix('Jambes', 'jam', CHOIX_JAMBES)}</div>
  <h3>Durée des exercices</h3>${rang('duree', DUREES_MUSCU)}
  <h3>Footing avant et après</h3>${rang('ef', FOOTINGS_MUSCU)}
  <p class="mut sm">Ces réglages servent aux prochaines séances créées.</p>
  <h3>Tes maxis</h3><div class="grp">${[
    ['bench', 'Développé couché'],
    ['squat', 'Squat'],
    ['dead', 'Soulevé de terre'],
    ['press', 'Développé militaire'],
  ]
    .map(([k, l]) =>
      ligneSaisie(
        l,
        `<input id="mx-${k}" class="vis" data-c="mx" data-k="${k}" type="text" inputmode="decimal" placeholder="Ajouter" value="${echapper(nombreLisible(M.mx[k]))}">`,
        M.mx[k] ? 'kg' : '',
      ),
    )
    .join(
      '',
    )}</div><p class="mut sm">Sur une répétition. Ils donnent tes premières charges, ensuite tes séances prennent le relais.</p>${Object.values(seances).some((w) => w.s === 'force' && !w.rt && !w.x && !w.fait && w.d >= aujourdhui()) ? '<div class="act"><button class="go gros" data-a="muprevu">Passer mes séances prévues en guidé</button></div>' : ''}`;
}

const materielActuel = () =>
  (config.gen.mat || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
function pageSante() {
  const L = materielActuel(),
    perso = L.filter((x) => !MATERIEL.includes(x));
  return `<p class="mut">Ton coach en tient compte dans chaque séance.</p>
  <h3>Blessures et contraintes</h3><textarea id="gnotes" class="libre" data-c="gen" data-k="notes" maxlength="2500" aria-label="Blessures, douleurs, préférences, obligations" placeholder="Une douleur, un jour impossible, ce que tu n'aimes pas…">${echapper(config.gen.notes)}</textarea>
  <h3>Ton matériel<span>${L.length || 'aucun'}</span></h3><div class="mat">${[...MATERIEL, ...perso].map((x) => `<button data-a="mateq" data-x="${echapper(x)}" class="${L.includes(x) ? 'on' : ''}" aria-pressed="${L.includes(x)}">${echapper(x)}</button>`).join('')}</div>
  <div class="grp seul">${ligneSaisie('Autre matériel', '<input id="gmat" class="vis" data-c="matplus" maxlength="60" placeholder="Ajouter">')}</div>
  <p class="mut sm">Ces informations sont transmises à l'IA.</p>`;
}

const pageMoi = () => {
  const P = config.p,
    ch = (k, l, u, attrs) =>
      ligneSaisie(
        l,
        `<input id="p-${k}" class="vis" data-c="p" data-k="${k}" ${attrs} value="${echapper(P[k] ?? '')}">`,
        P[k] ? u : '',
      );
  return `<div class="phot">${avatar('g')}<div class="act"><label class="lsel" for="fph" role="button" tabindex="0">${photo ? 'Changer la photo' : 'Ajouter une photo'}</label>${photo ? '<button data-a="phsup">Retirer</button>' : ''}</div></div>
  <div class="grp" style="margin-top:22px">${ch('nom', 'Prénom', '', 'maxlength="40" placeholder="Ajouter"')}${ch('ville', 'Ville', '', 'maxlength="60" placeholder="Ajouter"')}${ch('an', 'Année de naissance', '', 'inputmode="numeric" placeholder="Ajouter"')}${ch('poids', 'Poids', 'kg', 'inputmode="decimal" placeholder="Ajouter"')}${ch('taille', 'Taille', 'cm', 'inputmode="numeric" placeholder="Ajouter"')}</div>
  <h3>Présentation</h3><textarea id="p-bio" class="libre" data-c="p" data-k="bio" maxlength="200" aria-label="Présentation" placeholder="Ce que tu pratiques, ce que tu prépares">${echapper(P.bio || '')}</textarea>
  <p class="mut sm">Toi seul vois ton profil. Ta photo, ta ville et ta présentation ne sont pas envoyées à l'IA.</p>`;
};

/* --- gestes --- */
// Les zones de texte prennent la hauteur de leur contenu
function ajusterTextes() {
  document.querySelectorAll('textarea.libre, #msg').forEach((t) => {
    t.style.height = '';
    if (t.value) t.style.height = Math.max(46, t.scrollHeight) + 'px';
  });
}
document.addEventListener('input', (e) => {
  if (e.target.matches('textarea.libre, #msg')) ajusterTextes();
});
document.addEventListener('change', (e) => {
  if (e.target.dataset?.c !== 'matplus') return;
  const v = e.target.value.replace(/,/g, ' ').trim();
  e.target.value = '';
  if (v && !materielActuel().includes(v)) majConfig((c) => (c.gen.mat = [...materielActuel(), v].join(', ')));
});
const BORNES_GEN = { now: [1, 30], max: [2, 35], courses: [0, 7], force: [0, 6] };
Object.assign(ACTIONS, {
  gpas: (x) => {
    const [k, d] = x.split('|');
    majConfig((c) => (c.gen[k] = borner((+c.gen[k] || 0) + +d, ...BORNES_GEN[k])));
  },
  djour: (i) => {
    jourDispo = +i;
    afficher();
  },
  dmin: (d) =>
    majConfig((c) => {
      const x = c.dispo[jourDispo];
      x.m = borner(x.m + +d, 0, 600);
    }),
  dsp: (x) => {
    const [i, s] = x.split('|');
    majConfig((c) => {
      const j = c.dispo[i];
      // Choisir un sport un jour de repos ouvre ce jour
      if (!j.m) {
        j.m = 60;
        j.s = [...new Set([...j.s, s])];
      } else j.s = j.s.includes(s) ? j.s.filter((y) => y !== s) : [...j.s, s];
    });
  },
  mupuce: (x) => {
    const [k, v] = x.split('|');
    majConfig((c) => (c.mu = { ...reglagesMuscu(), [k]: +v }));
  },
  mateq: (x) => {
    const L = materielActuel();
    majConfig((c) => (c.gen.mat = (L.includes(x) ? L.filter((y) => y !== x) : [...L, x]).join(', ')));
  },
});
