// Création de compte : une question par écran, puis la prépa s'écrit.
const REPONSES_VIDES = {
  i: 0,
  nom: '',
  an: '',
  poids: '',
  k: '',
  cn: '',
  d: '',
  sansD: false,
  sem: 12,
  but: 'finir',
  tps: '',
  sp: [],
  niv: '',
  now: '',
  src: '',
  dist: '5',
  chr: '',
  ftp: '',
  nage: '',
  max: '',
  rep: '',
  jr: [0, 0, 0, 0, 0, 0, 0],
  long: 6,
  force: '0',
  cour: '',
  mbut: '',
  msplit: 'auto',
  mjam: '',
  mmat: '',
  mdur: '',
  mb: '',
  ms: '',
  md: '',
  mp: '',
  sn: '',
  aut: [],
  autx: '',
  bob: [],
  notes: '',
  mat: [],
  ton: 'equilibre',
  g: null,
};
let reponses = { ...structuredClone(REPONSES_VIDES), ...(memoireLocale.g('parcours') || {}) },
  erreurQuestion = '';
const aUneCourse = () => reponses.k && !OBJECTIFS_SANS_COURSE.includes(reponses.k),
  muscuSeule = () => reponses.sp.length > 0 && reponses.sp.every((s) => s === 'force'),
  estTriathlon = () => ['sprint', 'olympique', '70.3', 'ironman'].includes(reponses.k);
const SEMAINES_MINI = {
  marathon: 16,
  ironman: 24,
  70.3: 16,
  olympique: 12,
  sprint: 8,
  semi: 10,
  trail: 12,
  hyrox: 8,
  velo: 8,
  autre: 6,
  '10k': 6,
};
const VOLUMES_PIC = {
    '10k': [3, 4.5, 6, 9],
    semi: [4, 5.5, 7, 10],
    marathon: [5, 6.5, 9, 12],
    trail: [5, 7, 9, 13],
    velo: [5, 7, 10, 14],
    sprint: [4, 6, 8, 11],
    olympique: [6, 8, 10, 14],
    70.3: [7, 9, 12, 16],
    ironman: [9, 12, 15, 20],
    hyrox: [4, 6, 8, 11],
    autre: [4, 5.5, 7, 10],
    forme: [3, 4, 6, 8],
    force: [3, 4, 5, 7],
    muscle: [3, 4.5, 6, 8],
  },
  NIVEAUX = ['débutant', 'intermédiaire', 'confirmé', 'expert'];
const autresSports = () =>
  reponses.sp.includes('autre') ? listeSports([...reponses.aut, ...String(reponses.autx).split(/[,;]/)]) : [];
const indiceNiveau = () => Math.max(0, NIVEAUX.indexOf(reponses.niv));
const boutonsChoix = (k, L, mu) =>
  `<div class="ch">${L.map(([v, t, s]) => {
    const on = mu ? reponses[k].includes(v) : reponses[k] === v;
    return `<button data-a="obv" data-x="${k}|${v}|${mu ? 1 : ''}" class="${on ? 'on' : ''}" aria-pressed="${on}"><b>${t}</b>${s ? `<span>${s}</span>` : ''}</button>`;
  }).join('')}</div>`;
const champTexte = (k, l, t = 'text', x = '') =>
  `<label>${l}<input id="o-${k}" data-o="${k}" type="${t}" value="${echapper(reponses[k])}" ${x}></label>`;
const QUESTIONS = [
  {
    id: 'nom',
    t: 'On fait connaissance ?',
    p: 'Ton année de naissance sert à estimer ta FC max. Le poids est facultatif.',
    h: () =>
      `<div class="gri">${champTexte('nom', 'Prénom', 'text', 'autocomplete="given-name" maxlength="40"')}${champTexte('an', 'Année de naissance', 'number', 'inputmode="numeric" placeholder="1998"')}${champTexte('poids', 'Poids en kg (facultatif)', 'number', 'inputmode="decimal" step="any"')}</div>`,
    ok: () =>
      !reponses.nom.trim()
        ? 'Dis-moi au moins ton prénom.'
        : !(+reponses.an >= 1925 && +reponses.an <= new Date().getFullYear() - 15)
          ? 'Entre ton année de naissance sur 4 chiffres. Kaizen est réservée aux 15 ans et plus.'
          : '',
  },
  {
    id: 'k',
    t: () => `${reponses.nom.trim()}, tu prépares quoi ?`,
    h: () =>
      boutonsChoix('k', [
        ['10k', '5 ou 10 km'],
        ['semi', 'Semi-marathon'],
        ['marathon', 'Marathon'],
        ['trail', 'Trail'],
        ['sprint', 'Triathlon sprint'],
        ['olympique', 'Triathlon olympique'],
        ['70.3', 'Triathlon 70.3'],
        ['ironman', 'Ironman'],
        ['velo', 'Cyclosportive'],
        ['hyrox', 'HYROX'],
        ['force', 'Prendre en force'],
        ['muscle', 'Prendre du muscle'],
        ['autre', 'Un autre sport', 'Foot, tennis, boxe, danse…'],
        ['forme', 'Rester en forme', 'Sans course au bout'],
      ]) +
      (reponses.k === 'autre'
        ? `<div style="margin-top:16px"><label>Quel sport ?<input id="o-sn" data-o="sn" list="lspo" maxlength="40" placeholder="Football" value="${echapper(reponses.sn)}"><datalist id="lspo">${Object.keys(
            AUTRES_SPORTS,
          )
            .map((s) => `<option value="${s}">`)
            .join('')}</datalist></label></div>`
        : ''),
    ok: () =>
      reponses.k === 'autre' && !nettoyerNom(reponses.sn)
        ? 'Écris le nom de ton sport.'
        : reponses.k
          ? ''
          : "Choisis un objectif, tu pourras en ajouter d'autres.",
  },
  {
    id: 'date',
    t: () => (aUneCourse() ? "C'est pour quand ?" : 'Sur combien de temps ?'),
    h: () => {
      const n =
        reponses.d && estDate(reponses.d) ? Math.floor(ecartJours(aujourdhui(), reponses.d) / 7) : null;
      return (
        (aUneCourse()
          ? `<div class="gri">${champTexte('cn', reponses.k === 'autre' ? "Nom de l'échéance (facultatif)" : 'Nom de la course (facultatif)', 'text', 'maxlength="80"')}${reponses.sansD ? '' : champTexte('d', 'Date', 'date', `min="${ajouterJours(aujourdhui(), 7)}"`)}</div><div class="act"><button class="tog ${reponses.sansD ? 'on' : ''}" aria-pressed="${reponses.sansD}" data-a="obsd">Je n'ai pas encore de date</button></div>`
          : '') +
        (reponses.sansD || !aUneCourse()
          ? `<div style="margin-top:16px">${boutonsChoix('sem', [
              [8, '8 semaines'],
              [12, '12 semaines'],
              [16, '16 semaines'],
              [24, '24 semaines'],
            ])}</div>`
          : n !== null && n > 0 && n < (SEMAINES_MINI[reponses.k] || 0)
            ? `<p class="note">${n} semaines, c'est court : on recommande plutôt ${SEMAINES_MINI[reponses.k]} semaines pour ce format. Le plan reste possible si tu as déjà une bonne base, en visant de finir.</p>`
            : '')
      );
    },
    ok: () =>
      aUneCourse() && !reponses.sansD && (!estDate(reponses.d) || ecartJours(aujourdhui(), reponses.d) < 7)
        ? 'Choisis une date à au moins une semaine, ou coche « pas encore de date ».'
        : '',
  },
  {
    id: 'but',
    si: aUneCourse,
    t: 'Tu vises quoi ce jour-là ?',
    h: () =>
      reponses.k === 'autre'
        ? boutonsChoix('but', [
            ['finir', 'Être prêt', 'Arriver en forme'],
            ['progresser', 'Progresser', 'Passer un cap'],
          ])
        : boutonsChoix('but', [
            ['finir', 'Finir', 'Et profiter'],
            ['progresser', 'Progresser', 'Faire mieux que la dernière fois'],
            ['temps', 'Un temps précis'],
          ]) +
          (reponses.but === 'temps'
            ? `<div style="margin-top:16px">${champTexte('tps', 'Temps visé', 'text', 'placeholder="1:55:00" maxlength="12"')}</div>`
            : ''),
    ok: () =>
      reponses.but === 'temps' && !lireTemps(reponses.tps)
        ? 'Écris ton temps en heures:minutes:secondes, par exemple 1:55:00.'
        : '',
  },
  {
    id: 'sp',
    t: 'Quels sports dans ta semaine ?',
    p: () =>
      estTriathlon()
        ? 'Course, vélo et natation sont déjà cochés pour un triathlon.'
        : 'Plusieurs choix possibles.',
    h: () =>
      boutonsChoix(
        'sp',
        [
          ['run', 'Course'],
          ['bike', 'Vélo'],
          ['swim', 'Natation'],
          ['force', 'Muscu'],
          ['autre', 'Autre sport', 'HYROX, foot, yoga…'],
        ],
        1,
      ),
    ok: () => (reponses.sp.length ? '' : 'Choisis au moins un sport.'),
  },
  {
    id: 'aut',
    si: () => reponses.sp.includes('autre'),
    t: 'Quels autres sports ?',
    p: 'Choisis-en autant que tu veux, ou écris le tien.',
    h: () =>
      boutonsChoix(
        'aut',
        [
          ...new Set([
            ...reponses.aut,
            'HYROX',
            'Football',
            'Basket',
            'Tennis',
            'Padel',
            'Boxe',
            'Escalade',
            'Yoga',
            'Randonnée',
            'CrossFit',
          ]),
        ].map((x) => [x, echapper(x)]),
        1,
      ) +
      `<div style="margin-top:16px">${champTexte('autx', 'Un autre, séparé par des virgules', 'text', 'maxlength="120" placeholder="Capoeira, roller"')}</div>`,
    ok: () => (autresSports().length ? '' : 'Choisis ou écris au moins un sport.'),
  },
  {
    id: 'niv',
    t: "Où en es-tu aujourd'hui ?",
    p: 'Sois honnête : un plan trop dur blesse, un plan juste fait progresser.',
    h: () =>
      boutonsChoix('niv', [
        ['débutant', 'Je débute', "Moins d'un an, ou je reprends"],
        ['intermédiaire', 'Intermédiaire', 'Régulier, 2 à 4 fois par semaine'],
        ['confirmé', 'Confirmé', 'Plusieurs prépas derrière moi'],
        ['expert', 'Expert', 'Je vise la performance'],
      ]),
    ok: () => (reponses.niv ? '' : 'Choisis le niveau le plus proche.'),
  },
  {
    id: 'now',
    t: "Combien d'heures par semaine en ce moment ?",
    p: 'La moyenne de ton dernier mois, tous sports compris.',
    h: () =>
      champTexte('now', 'Heures par semaine', 'number', 'inputmode="decimal" step="any" min="0" max="30"'),
    ok: () =>
      reponses.now !== '' && +reponses.now >= 0 && +reponses.now <= 30
        ? ''
        : "Entre un nombre d'heures entre 0 et 30.",
  },
  {
    id: 'chr',
    si: () => reponses.sp.includes('run'),
    t: 'Une course récente comme repère ?',
    p: "Elle fixe tes allures d'entraînement.",
    h: () =>
      boutonsChoix('src', [
        ...(reponses.g?.pace ? [['garmin', 'Mon seuil actuel', allure(reponses.g.pace) + '/km']] : []),
        ['course', "J'ai un temps récent", 'Moins de 6 mois'],
        ['non', 'Je ne sais pas', 'On estime, tu corrigeras'],
      ]) +
      (reponses.src === 'course'
        ? `<div class="gri" style="margin-top:16px"><label>Distance<select id="o-dist" data-o="dist">${[
            ['5', '5 km'],
            ['10', '10 km'],
            ['21.1', 'Semi'],
            ['42.2', 'Marathon'],
          ]
            .map(([v, l]) => `<option value="${v}" ${v === reponses.dist ? 'selected' : ''}>${l}</option>`)
            .join(
              '',
            )}</select></label>${champTexte('chr', 'Temps', 'text', 'placeholder="25:30" maxlength="10"')}</div>${allureSeuil() ? `<p class="note">Allure seuil estimée : ${allure(allureSeuil())}/km.</p>` : ''}`
        : ''),
    ok: () =>
      !reponses.src
        ? 'Choisis une option.'
        : reponses.src === 'course' && !allureSeuil()
          ? 'Écris ton temps, par exemple 25:30 ou 1:55:00.'
          : '',
  },
  {
    id: 'ftp',
    si: () => reponses.sp.includes('bike'),
    t: 'Tu connais ta FTP à vélo ?',
    p: 'La puissance que tu tiens environ une heure. Laisse vide si tu ne sais pas : tu auras un test plus tard.',
    h: () => champTexte('ftp', 'FTP en watts', 'number', 'inputmode="numeric" placeholder="Je ne sais pas"'),
    ok: () =>
      reponses.ftp === '' || (+reponses.ftp >= 60 && +reponses.ftp <= 500)
        ? ''
        : 'Une FTP se situe entre 60 et 500 W.',
  },
  {
    id: 'nage',
    si: () => reponses.sp.includes('swim'),
    t: "Et dans l'eau ?",
    h: () =>
      boutonsChoix('nage', [
        ['0', 'Je débute en crawl', 'Moins de 200 m sans pause'],
        ['1', 'Je tiens 200 à 800 m'],
        ['2', 'Je nage 1 km et plus'],
        ['3', 'Je nage en club, ou presque'],
      ]),
    ok: () => (reponses.nage ? '' : 'Choisis le plus proche.'),
  },
  {
    id: 'fc',
    t: 'Ton cœur, si tu connais',
    p: "Laisse vide pour une estimation d'après ton âge.",
    h: () =>
      `<div class="gri">${champTexte('max', 'FC max', 'number', 'inputmode="numeric" placeholder="≈ ' + fcMaxEstimee() + '"')}${champTexte('rep', 'FC de repos', 'number', 'inputmode="numeric" placeholder="60"')}</div>`,
    ok: () =>
      reponses.max !== '' && !(+reponses.max >= 130 && +reponses.max <= 230)
        ? 'Une FC max se situe entre 130 et 230.'
        : reponses.rep !== '' && !(+reponses.rep >= 30 && +reponses.rep <= 100)
          ? 'Une FC de repos se situe entre 30 et 100.'
          : '',
  },
  {
    id: 'jr',
    t: "Quand peux‑tu t'entraîner ?",
    p: 'Le temps maximum par jour. Le plan ne dépassera jamais.',
    h: () =>
      JOURS_LONGS.map(
        (n, i) =>
          `<div class="djo"><b>${n}</b><select id="o-j${i}" data-j="${i}" aria-label="Temps le ${n}">${[0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((m) => `<option value="${m}" ${m === reponses.jr[i] ? 'selected' : ''}>${m ? dureeLisible(m) : 'Repos'}</option>`).join('')}</select></div>`,
      ).join('') +
      `<p style="margin-top:12px"><b>${dureeLisible(reponses.jr.reduce((a, b) => a + b, 0))}</b> au maximum par semaine</p>${muscuSeule() ? '' : `<label style="margin-top:14px">${reponses.sp.some((s) => ['run', 'bike'].includes(s)) ? 'Jour de la longue sortie' : 'Jour de la séance la plus longue'}<select id="o-long" data-o="long">${JOURS_LONGS.map((n, i) => `<option value="${i}" ${i === +reponses.long ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`}`,
    ok: () =>
      reponses.jr.filter((x) => x).length < 2
        ? 'Il faut au moins deux jours pour progresser.'
        : !muscuSeule() && !reponses.jr[+reponses.long]
          ? 'Ta séance la plus longue tombe un jour de repos.'
          : '',
  },
  {
    id: 'cour',
    si: () => reponses.sp.includes('run'),
    t: 'Combien de courses par semaine ?',
    p: "Ton coach ne dépassera pas ce nombre, même si tu as d'autres jours libres.",
    h: () =>
      boutonsChoix('cour', [
        ['2', '2 par semaine', 'Léger pour les jambes'],
        ['3', '3 par semaine', 'Le bon compromis'],
        ['4', '4 par semaine', 'Pour progresser'],
        ['5', '5 ou plus', 'Coureur habitué'],
      ]),
    ok: () => (+reponses.cour ? '' : 'Choisis un nombre de courses.'),
  },
  {
    id: 'force',
    si: () => reponses.sp.includes('force'),
    t: 'Combien de séances de muscu ?',
    h: () =>
      boutonsChoix('force', [
        ['1', '1 par semaine', 'Entretenir'],
        ['2', '2 par semaine', 'Équilibre'],
        ['3', '3 par semaine', 'La force compte autant'],
        ['4', '4 par semaine', 'Priorité à la force'],
      ]),
    ok: () => (+reponses.force ? '' : 'Choisis un nombre de séances.'),
  },
  {
    id: 'mbut',
    si: () => reponses.sp.includes('force') && reponses.k !== 'force' && reponses.k !== 'muscle',
    t: 'La muscu, pour quoi faire ?',
    h: () =>
      boutonsChoix('mbut', [
        ['entretien', 'Entretenir', 'Garder ta force pendant la prépa'],
        ['force', 'Prendre en force', 'Soulever plus lourd'],
        ['muscle', 'Prendre du muscle', 'Plus de volume'],
      ]),
    ok: () => (reponses.mbut ? '' : 'Choisis un but.'),
  },
  {
    id: 'mmat',
    si: () => reponses.sp.includes('force'),
    t: "Tu t'entraînes avec quoi ?",
    h: () =>
      boutonsChoix('mmat', [
        ['salle', 'Salle complète', 'Barres, machines, poulies'],
        ['halt', 'Haltères et banc'],
        ['corps', 'Poids du corps'],
      ]),
    ok: () => (reponses.mmat ? '' : 'Choisis ton matériel.'),
  },
  {
    id: 'mdur',
    si: () => reponses.sp.includes('force'),
    t: 'Combien de temps par séance de muscu ?',
    p: 'Échauffement compris. Tes séances rempliront vraiment ce temps.',
    h: () =>
      boutonsChoix('mdur', [
        ['45', '45 min', 'Efficace'],
        ['60', '1 heure', 'Le plus courant'],
        ['75', '1 h 15', 'Volume confortable'],
        ['90', '1 h 30', 'Tu aimes prendre ton temps'],
      ]),
    ok: () => (+reponses.mdur ? '' : 'Choisis une durée.'),
  },
  {
    id: 'msplit',
    si: () => reponses.sp.includes('force') && +reponses.force > 1,
    t: 'Comment répartir tes séances ?',
    p: 'Dans le doute, laisse Kaizen choisir.',
    h: () =>
      boutonsChoix('msplit', [
        ['auto', 'Kaizen choisit'],
        ['full', 'Full body', 'Tout le corps à chaque fois'],
        ['ul', 'Haut / Bas'],
        ['ppl', 'Push / Pull / Jambes'],
        ['ppu', 'Push / Pull / Haut', 'Sans séance jambes'],
      ]),
  },
  {
    id: 'mjam',
    si: () => reponses.sp.includes('force') && reponses.sp.some((s) => ['run', 'bike', 'autre'].includes(s)),
    t: 'Et les jambes, à la salle ?',
    p: "La veille d'une grosse sortie, elles seront allégées de toute façon.",
    h: () =>
      boutonsChoix('mjam', [
        ['oui', 'Oui, normalement'],
        ['leger', 'Oui, mais léger'],
        ['non', 'Non', 'Mes autres sports suffisent'],
      ]),
    ok: () => (reponses.mjam ? '' : 'Choisis une option.'),
  },
  {
    id: 'mmx',
    si: () => reponses.sp.includes('force') && reponses.mmat === 'salle',
    t: 'Tu connais tes maxis ?',
    p: 'Le plus lourd que tu passes une fois, en kg. Laisse vide si tu ne sais pas : on trouvera tes charges à la première séance.',
    h: () =>
      `<div class="gri">${[
        ['mb', 'Développé couché'],
        ['ms', 'Squat'],
        ['md', 'Soulevé de terre'],
        ['mp', 'Développé militaire'],
      ]
        .map(([k, l]) =>
          champTexte(k, l, 'number', 'inputmode="decimal" step="any" placeholder="Je ne sais pas"'),
        )
        .join('')}</div>`,
    ok: () =>
      ['mb', 'ms', 'md', 'mp'].every((k) => reponses[k] === '' || (+reponses[k] >= 10 && +reponses[k] <= 500))
        ? ''
        : 'Un maxi se situe entre 10 et 500 kg.',
  },
  {
    id: 'sante',
    t: 'Quelque chose à ménager ?',
    p: "Le plan s'adapte. Ces réponses restent dans ton compte et sont transmises à l'IA pour écrire tes séances.",
    h: () =>
      boutonsChoix(
        'bob',
        ['Genou', 'Dos', 'Cheville ou pied', "Tendon d'Achille", 'Tibia', 'Hanche', 'Épaule'].map((x) => [
          x,
          x,
        ]),
        1,
      ) +
      `<label style="margin-top:16px">Autre chose à savoir ?<textarea id="o-notes" data-o="notes" maxlength="1500" placeholder="Horaires, préférences, traitement, ce que tu détestes">${echapper(reponses.notes)}</textarea></label><p class="note">Douleur à la poitrine, malaise à l'effort ou maladie cardiaque connue : vois un médecin avant de commencer.</p>`,
  },
  {
    id: 'mat',
    si: () => !muscuSeule(),
    t: 'Tu as quoi sous la main ?',
    h: () =>
      boutonsChoix(
        'mat',
        [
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
        ].map((x) => [x, x]),
        1,
      ),
  },
  {
    id: 'ton',
    t: 'Quel coach te fait avancer ?',
    h: () =>
      boutonsChoix('ton', [
        ['doux', 'Bienveillant', 'Il rassure et explique'],
        ['equilibre', 'Équilibré', 'Direct, avec le sourire'],
        ['exigeant', 'Exigeant', 'Il ne laisse rien passer'],
      ]),
  },
];
const lireTemps = (t) => {
  const m = /^(?:(\d{1,2})[:h])?([0-5]?\d|\d{2,3})[:h]([0-5]\d)$/.exec(String(t).trim());
  return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : 0;
};
const allureSeuil = () => {
  const t = lireTemps(reponses.chr),
    k = +reponses.dist;
  if (!t) return 0;
  const p = 3600 / (k * (3600 / t) ** (1 / 1.06));
  return t / k > 140 && p < 720 ? p : 0;
};
const fcMaxEstimee = () =>
  Math.round(208 - 0.7 * (new Date().getFullYear() - (+reponses.an || new Date().getFullYear() - 35)));
const questionsVisibles = () => QUESTIONS.filter((q) => !q.si || q.si()),
  texteOuFonction = (x) => (typeof x === 'function' ? x() : x || '');

// L'escalier : une marche s'allume à mesure qu'on avance, le drapeau monte avec
function dessinerEscalier(f) {
  const N = 9,
    l = 38,
    p = 17,
    sol = 170,
    u = 15.5,
    k = Math.min(N - 1, Math.floor(f * N - 0.001)),
    y = (k) => sol - (k + 1) * u;
  let s = '';
  for (let i = 0; i < N; i++)
    s += `<g ${i > k ? 'opacity=".22"' : ''}>${colonne(8 + i * l, sol, l, (i + 1) * u, p, u, N * u)}</g>`;
  const x = 8 + k * l + l / 2 + p / 2;
  return `<svg viewBox="0 -22 376 192" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${s}<path d="M${x},${y(k) - 6}v-30" stroke="currentColor" stroke-width="3"/><path d="M${x + 1},${y(k) - 36}l19,7-19,7z" fill="var(--btn)"/></svg>`;
}
function vueQuestionnaire() {
  const L = questionsVisibles();
  if (reponses.i === 0)
    return `<div class="ob acc"><div class="obc">${LOGO}<h1>Le plan d'entraînement qui s'adapte à ta vie</h1><p>Course, vélo, natation, muscu ou tout autre sport. Réponds à quelques questions, ton coach écrit ta prépa et la réajuste avec toi.</p><div class="act"><button class="go gros" data-a="obn">Créer mon compte</button></div><p class="sm">Environ 3 minutes.</p></div><div class="sc">${dessinerEscalier(1)}</div></div>`;
  if (reponses.i > L.length) return vueConstruction();
  const q = L[reponses.i - 1];
  return `<form class="ob" id="fob"><div class="obh"><button type="button" class="ic" data-a="obp" aria-label="Question précédente">‹</button><div class="pro" role="progressbar" aria-valuemin="0" aria-valuemax="${L.length}" aria-valuenow="${reponses.i}" aria-label="Progression"><i style="width:${(reponses.i / L.length) * 100}%"></i></div><span class="sm">${reponses.i} sur ${L.length}</span></div><div class="obq"><h1>${echapper(texteOuFonction(q.t))}</h1>${q.p ? `<p class="aid">${echapper(texteOuFonction(q.p))}</p>` : ''}<div class="rep">${q.h()}</div><p class="et ko" role="alert" id="oberr">${echapper(erreurQuestion)}</p></div><div class="obf"><button class="go gros">${reponses.i === L.length ? 'Construire mon plan' : 'Continuer'}</button></div><div class="sc bas">${dessinerEscalier(reponses.i / (L.length + 1))}</div></form>`;
}
function vueConstruction() {
  const p = prepa,
    Z = saison(),
    g = prochainObjectif();
  if (!p || p.etat === 'err')
    return `<div class="ob acc"><div class="obc"><h1>${p ? "Le plan n'a pas pu être écrit" : 'Ton profil est prêt'}</h1><p>${echapper(p?.err || 'Il ne manque que les séances.')}</p><div class="act"><button class="go gros" data-a="obgen">${p ? 'Réessayer' : 'Écrire mes séances'}</button><button class="gros" data-a="obent">Entrer sans plan</button></div></div><div class="sc">${dessinerEscalier(0.9)}</div></div>`;
  if (p.etat === 'cours') {
    const et = [
      ['Tes seuils et tes zones', 1],
      ['Ta saison, ' + Z.length + ' semaines', 1],
      ...p.sem.map((s, i) => ['Semaine du ' + dateLisible(s.d, { day: 'numeric', month: 'long' }), p.n > i]),
    ];
    return `<div class="ob acc"><div class="obc"><h1>Ton coach écrit ton plan</h1><p>Garde la page ouverte, il réfléchit à chaque séance.</p><ul class="cons">${et.map(([t, f]) => `<li class="${f ? 'f' : ''}">${icone(f ? 'forme' : 'autre')}${echapper(t)}<span>${f ? 'prêt' : '…'}</span></li>`).join('')}</ul></div><div class="sc">${dessinerEscalier(0.35 + (0.6 * p.n) / p.sem.length)}</div></div>`;
  }
  const s1 = p.l.slice(0, 5),
    al_ = controlerPlan(p.l);
  return `<div class="ob fin"><div class="obq"><h1>${echapper(config.p.nom)}, ton plan est prêt</h1><div class="trio"><div><div class="big">${Z.length}</div><span>semaines</span></div><div><div class="big">${p.l.length}</div><span>séances écrites</span></div>${g ? `<div><div class="big">${ecartJours(aujourdhui(), g.d)}</div><span>jours avant le but</span></div>` : ''}</div>${p.mot ? `<p class="txt" style="margin-top:18px">${echapper(p.mot)}</p>` : ''}${p.err ? `<p class="et ko" style="margin-top:10px">${echapper(p.err)} Les ${p.n} premières semaines sont là.</p>` : ''}${al_.length ? `<p class="note">À vérifier : ${echapper(al_.slice(0, 4).join(' ; '))}</p>` : ''}<h2 style="margin:26px 0 8px">Tes premières séances</h2>${s1
    .map(
      (w) =>
        `<div class="pre" style="${styleSport(w.s)}"><span>${JOURS_COURTS[jourSemaine(w.d)]} ${versDate(w.d).getDate()}</span><div><b>${echapper(w.t)}</b>${
          w.x
            ? `<span class="mut sm" style="display:block">${w.x
                .slice(0, 3)
                .map((x) => EXERCICES[x.e].n)
                .join(', ')}</span>`
            : profilSeance(w, 34)
        }</div><em>${dureeLisible(minutesSeance(w))}</em></div>`,
    )
    .join(
      '',
    )}<p class="mut sm" style="margin-top:12px">Tu pourras réécrire la suite dans Plan à tout moment, à partir de ce que tu auras vraiment fait.</p></div><div class="obf"><button class="go gros" data-a="obfin">Commencer</button></div></div>`;
}

function profilDepuis() {
  const n = indiceNiveau(),
    G = reponses.g || {},
    max = +reponses.max || G.max || fcMaxEstimee(),
    lt = G.ltR || Math.round(max * [0.86, 0.88, 0.9, 0.91][n]),
    lb = G.ltB || lt - 7,
    dispo = reponses.jr.reduce((a, b) => a + b, 0) / 60,
    now = Math.max(1, +reponses.now || 1),
    po = +reponses.poids || 72;
  const zn = (l) => [0.65, 0.81, 0.89, 0.94, 1].map((x) => Math.round(l * x)),
    bon = (z, l) =>
      Array.isArray(z) && z.length === 5 && z.every((x, i) => x > 40 && (!i || x > z[i - 1])) ? z : zn(l);
  const pic =
      Math.round(Math.max(now, Math.min(VOLUMES_PIC[reponses.k][n], dispo, Math.max(3, now * 2.5))) * 2) / 2,
    but = {
      finir: reponses.k === 'autre' ? 'Être prêt' : 'Finir',
      progresser: 'Progresser par rapport à la dernière fois',
      temps: 'Viser ' + reponses.tps,
    }[reponses.but];
  const d =
    aUneCourse() && !reponses.sansD ? reponses.d : ajouterJours(lundi(aujourdhui()), reponses.sem * 7 - 1);
  return {
    p: {
      ...CONFIG_DEFAUT.p,
      ...(refaitQuestionnaire
        ? { bio: config.p.bio || '', ville: config.p.ville || '', taille: config.p.taille || '' }
        : {}),
      nom: reponses.nom.trim(),
      poids: +reponses.poids || '',
      an: +reponses.an,
      ltR: lt,
      ltB: lb,
      max,
      rep: +reponses.rep || G.rep || 60,
      pace: Math.round(
        reponses.src === 'garmin'
          ? G.pace
          : reponses.src === 'course'
            ? allureSeuil()
            : [400, 345, 300, 265][n],
      ),
      ftp: +reponses.ftp || Math.round(po * [1.7, 2.3, 3, 3.7][n]),
      css: [165, 135, 115, 98][+reponses.nage || 0],
      zr: bon(G.zr, lt),
      zb: bon(G.zb, lb),
    },
    goals: [
      {
        id: nouvelId(),
        n:
          reponses.cn.trim() ||
          (aUneCourse()
            ? nomObjectif({ k: reponses.k, sn: nettoyerNom(reponses.sn) })
            : 'Cap de ' + reponses.sem + ' semaines'),
        d,
        k: reponses.k,
        ...(reponses.k === 'autre' ? { sn: nettoyerNom(reponses.sn) } : {}),
        pr: 'A',
        o: aUneCourse() ? but + (reponses.sansD ? ' (date provisoire)' : '') : '',
        max: pic,
      },
    ],
    dispo: reponses.jr.map((m) => ({ m, s: m ? [...reponses.sp] : [] })),
    gen: {
      now,
      max: pic,
      cyc: n === 0 ? 2 : 3,
      force: reponses.sp.includes('force') ? +reponses.force : 0,
      courses: reponses.sp.includes('run') ? +reponses.cour % 5 : 0,
      niveau: reponses.niv,
      long: +reponses.long,
      ton: reponses.ton,
      aut: autresSports(),
      mat: reponses.mat.join(', '),
      notes: [
        reponses.bob.length ? 'Zones à ménager : ' + reponses.bob.join(', ') + '.' : '',
        !reponses.ftp && reponses.sp.includes('bike') ? 'FTP estimée, prévoir un test.' : '',
        reponses.src === 'non' && reponses.sp.includes('run')
          ? 'Allure seuil estimée, prévoir un test facile à doser.'
          : '',
        reponses.sp.includes('swim')
          ? 'Natation : ' +
            [
              'débute en crawl, moins de 200 m sans pause',
              'tient 200 à 800 m',
              'nage 1 km et plus',
              'bon nageur',
            ][+reponses.nage || 0] +
            '.'
          : '',
        reponses.notes.trim(),
      ]
        .filter(Boolean)
        .join('\n'),
    },
    maj: config.maj || '',
    mu: {
      but: reponses.mbut || 'entretien',
      split: reponses.msplit,
      mat: reponses.mmat || 'salle',
      duree: +reponses.mdur || 60,
      jam: reponses.mjam || 'oui',
      mx: {
        bench: +reponses.mb || '',
        squat: +reponses.ms || '',
        dead: +reponses.md || '',
        press: +reponses.mp || '',
      },
    },
  };
}
function questionSuivante() {
  const L = questionsVisibles(),
    q = L[reponses.i - 1];
  erreurQuestion = q?.ok?.() || '';
  if (erreurQuestion) {
    afficher();
    $('oberr').scrollIntoView({ block: 'nearest' });
    return;
  }
  if (q?.id === 'k') {
    if (estTriathlon()) reponses.sp = [...new Set(['run', 'bike', 'swim', ...reponses.sp])];
    else if (!reponses.sp.length)
      reponses.sp =
        reponses.k === 'velo'
          ? ['bike']
          : reponses.k === 'hyrox'
            ? ['run', 'force', 'autre']
            : reponses.k === 'autre'
              ? ['autre']
              : OBJECTIFS_SANS_COURSE.includes(reponses.k)
                ? reponses.k === 'forme'
                  ? []
                  : ['force']
                : ['run'];
    if (reponses.k === 'hyrox') reponses.aut = [...new Set(['HYROX', ...reponses.aut])];
    if (reponses.k === 'autre') {
      if (reponses.but === 'temps') reponses.but = 'finir';
      reponses.sp = [...new Set(['autre', ...reponses.sp])];
      reponses.aut = [...new Set([nettoyerNom(reponses.sn), ...reponses.aut])];
    }
    if (OBJECTIFS_SANS_COURSE.includes(reponses.k)) reponses.sansD = false;
    if (reponses.k === 'force' || reponses.k === 'muscle') {
      reponses.mbut = reponses.k;
      reponses.sp = [...new Set(['force', ...reponses.sp])];
    }
  }
  reponses.i++;
  garderReponses();
  if (reponses.i > L.length) {
    const x = profilDepuis();
    config = { ...config, ...x, defaut: false };
    recalculer();
    lancerPlan();
    return;
  }
  afficher();
  scrollTo(0, 0);
}
const garderReponses = () => {
  if (!refaitQuestionnaire) memoireLocale.s('parcours', reponses);
};
function lancerPlan() {
  ecrirePrepa(lundi(aujourdhui()), 0);
  scrollTo(0, 0);
}
function terminerCreation(L) {
  if (refaitQuestionnaire) {
    refaitQuestionnaire = false;
    const T = aujourdhui(),
      fin = L?.length ? L.at(-1)[1].d : '';
    L = [
      ...Object.entries(seances)
        .filter(([, w]) => L && !w.rt && w.d >= T && w.d <= ajouterJours(lundi(fin), 6) && !w.fait)
        .map(([i]) => [i, null]),
      ...(L || []),
    ];
  }
  config.compte ??= { cree: new Date().toISOString() };
  memoireLocale.s('parcours', null);
  reponses = structuredClone(REPONSES_VIDES);
  const c = JSON.parse(JSON.stringify(config));
  ecrire([['cfg/main', c]]).catch(() => {});
  vue = 'jour';
  if (L) {
    appliquerSeances(L);
    bulle('Bienvenue, ton calendrier est rempli');
  }
  afficher();
  scrollTo(0, 0);
  if (!L) bulle('Bienvenue. Écris ton plan quand tu veux dans Plan.');
}
const sansCompte = () => pret && !config.compte;
Object.assign(ACTIONS, {
  obn: () => {
    if (reponses.i === 0) reponses.i = 1;
    garderReponses();
    afficher();
    scrollTo(0, 0);
  },
  obp: () => {
    if (refaitQuestionnaire && reponses.i === 1) {
      refaitQuestionnaire = false;
      afficher();
      return;
    }
    reponses.i = Math.max(1, reponses.i - 1);
    erreurQuestion = '';
    garderReponses();
    afficher();
  },
  obsd: () => {
    reponses.sansD = !reponses.sansD;
    garderReponses();
    afficher();
  },
  obgen: lancerPlan,
  obent: () => {
    prepa = null;
    terminerCreation(null);
  },
  obfin: () => {
    const L = prepa.l.map((w) => {
      const id = nouvelId();
      return [id, { ...w, id }];
    });
    prepa = null;
    terminerCreation(L);
  },
  obv: (x) => {
    let [k, v, m] = x.split('|');
    if (k === 'sem') v = +v;
    if (m) reponses[k] = reponses[k].includes(v) ? reponses[k].filter((y) => y !== v) : [...reponses[k], v];
    else reponses[k] = v;
    erreurQuestion = '';
    garderReponses();
    afficher();
  },
  refaire: () => {
    dialogue.close();
    const P = config.p,
      G = config.gen,
      g = prochainObjectif();
    reponses = {
      ...structuredClone(REPONSES_VIDES),
      i: 1,
      nom: P.nom,
      an: P.an || '',
      poids: P.poids,
      niv: G.niveau,
      now: String(G.now),
      max: String(P.max),
      rep: String(P.rep),
      ftp: String(P.ftp),
      jr: config.dispo.map((x) => x.m),
      long: G.long ?? 6,
      ton: G.ton || 'equilibre',
      force: String(G.force),
      cour: G.courses ? String(G.courses) : '',
      sn: g?.sn || '',
      aut: G.aut || [],
      mbut: reglagesMuscu().but,
      msplit: reglagesMuscu().split,
      mjam: reglagesMuscu().jam,
      mmat: reglagesMuscu().mat,
      mdur: String(reglagesMuscu().duree),
      mb: String(reglagesMuscu().mx.bench),
      ms: String(reglagesMuscu().mx.squat),
      md: String(reglagesMuscu().mx.dead),
      mp: String(reglagesMuscu().mx.press),
      k: g?.k || '',
      cn: g?.n || '',
      d: g?.d || '',
      g: { pace: P.pace, ltR: P.ltR, ltB: P.ltB, zr: P.zr, zb: P.zb },
      src: 'garmin',
    };
    refaitQuestionnaire = true;
    afficher();
    scrollTo(0, 0);
  },
  effacer: () => {
    dialogue.innerHTML = `<div class="dl"><h2>Supprimer ton compte ?</h2><p>Ton profil, tes objectifs, tes ${Object.keys(seances).length - occurrences.size} séances, tes ressentis et ta discussion avec le coach seront effacés avec ton accès. C'est définitif.</p><div class="act"><button data-a="fermer">Garder mon compte</button><button class="go" data-a="effacer2">Tout supprimer</button></div></div>`;
    dialogue.showModal();
  },
  effacer2: async () => {
    dialogue.close();
    const ops = [
      ...Object.keys(seances).map((i) => ['w/' + i, null]),
      ...Object.keys(activites).map((i) => ['a/' + i, null]),
      ['chat/main', null],
      ['cfg/main', null],
    ];
    try {
      await ecrire(ops);
      seances = {};
      activites = {};
      discussion = [];
      prepa = null;
      mot = '';
      config = structuredClone(CONFIG_DEFAUT);
      memoireLocale.s('mot', null);
      memoireLocale.s('parcours', null);
      reponses = structuredClone(REPONSES_VIDES);
      recalculer();
      afficher();
      scrollTo(0, 0);
    } catch {}
  },
});
let refaitQuestionnaire = false;
document.addEventListener('input', (e) => {
  const k = e.target.dataset?.o;
  if (k) {
    reponses[k] = e.target.value;
    garderReponses();
    if (erreurQuestion && $('oberr')) {
      erreurQuestion = '';
      $('oberr').textContent = '';
    }
  }
});
document.addEventListener('change', (e) => {
  const t = e.target,
    d = t.dataset;
  if (d.j !== undefined) {
    reponses.jr[d.j] = +t.value;
    garderReponses();
    afficher();
  } else if (d.o === 'd' || d.o === 'chr' || d.o === 'dist') {
    garderReponses();
    if (t.tagName === 'SELECT' || t.type === 'date') {
      t.blur();
      afficher();
    }
  }
});
document.addEventListener('submit', (e) => {
  if (e.target.id === 'fob') {
    document.activeElement?.blur();
    questionSuivante();
  }
});
