// Kaizen : une seule petite amélioration à la fois, testée sur soi, puis gardée ou jetée.
// quand : jour (7 jours), soir (7 soirs, noté le lendemain matin), run / force / seance (2 semaines, les jours concernés)
const IDEES = {
  sommeil: {
    t: 'Couche-toi 30 minutes plus tôt',
    q: 'soir',
    m: 'Ton réveil',
    b: ['Difficile', 'En forme'],
    p: () => [2, "C'est la récupération la moins chère qui existe."],
  },
  ecran: {
    t: 'Pas de téléphone au lit',
    q: 'soir',
    m: 'Ton réveil',
    b: ['Difficile', 'En forme'],
    p: () => [1, 'À voir si tu dors mieux sans.'],
  },
  sac: {
    t: 'Prépare ton sac la veille',
    q: 'seance',
    m: "Ton envie d'y aller",
    b: ['Aucune', 'Énorme'],
    p: (x) =>
      x.ratees
        ? [
            4,
            `${x.ratees} séance${x.ratees > 1 ? 's' : ''} manquée${x.ratees > 1 ? 's' : ''} sur 4 semaines.`,
          ]
        : [1, 'Une décision de moins au moment de partir.'],
  },
  proteines: {
    t: 'Ajoute une source de protéines au petit-déjeuner',
    q: 'jour',
    m: 'Ta faim avant midi',
    b: ['Très faim', 'Pas faim'],
    p: (x) =>
      x.prot && x.prot < 0.85 * config.nut.prot
        ? [5, `Tu es à ${Math.round(x.prot)} g par jour noté, pour ${config.nut.prot} g visés.`]
        : [1, 'Pour voir si tu tiens mieux jusqu’à midi.'],
  },
  legumes: {
    t: 'Des légumes à chaque repas principal',
    q: 'jour',
    m: 'Ta faim entre les repas',
    b: ['Souvent faim', 'Jamais faim'],
    p: () => [1, 'Du volume dans l’assiette, peu de calories.'],
  },
  avant: {
    t: 'Finis de manger 2 heures avant de courir',
    q: 'run',
    m: 'Ton énergie en courant',
    b: ['À plat', 'Au top'],
    p: (x) => [x.run ? 3 : 0, `${x.run} course${x.run > 1 ? 's' : ''} à venir pour comparer.`],
  },
  articulaire: {
    t: '5 minutes d’échauffement avant de courir',
    q: 'run',
    m: 'Tes articulations en courant',
    b: ['Douloureuses', 'Parfaites'],
    p: (x) => [
      x.run ? (/genou|cheville|hanche|tendon/i.test(config.gen.notes || '') ? 6 : 2) : 0,
      /genou/i.test(config.gen.notes || '')
        ? 'Tu as noté un genou fragile dans tes contraintes.'
        : 'Hanches, genoux et chevilles avant le premier pas.',
    ],
  },
  lent: {
    t: 'Pars trop lentement pendant 10 minutes',
    q: 'run',
    m: 'Ta fin de course',
    b: ['Dans le dur', 'Facile'],
    p: (x) => [x.run ? 2 : 0, 'Beaucoup de courses se gâchent dans le premier kilomètre.'],
  },
  repos: {
    t: 'Respecte tes repos au chrono',
    q: 'force',
    m: 'Tes dernières séries',
    b: ['Pénibles', 'Solides'],
    p: (x) => [x.force ? 2 : 0, `${x.force} séance${x.force > 1 ? 's' : ''} de muscu à venir pour comparer.`],
  },
  filme: {
    t: 'Filme une série par séance',
    q: 'force',
    m: 'Ta technique',
    b: ['Brouillonne', 'Propre'],
    p: (x) => [x.force ? 1 : 0, 'On se corrige mieux en se voyant.'],
  },
  mobilite: {
    t: '5 minutes de mobilité avant de dormir',
    q: 'soir',
    m: 'Tes jambes au réveil',
    b: ['Lourdes', 'Légères'],
    p: () => [2, 'Utile quand tu cours et que tu pousses de la fonte.'],
  },
  marche: {
    t: '10 minutes de marche après le dîner',
    q: 'jour',
    m: 'Ta soirée',
    b: ['Lourde', 'Légère'],
    p: () => [1, 'Un petit rituel facile à tenir.'],
  },
  eau: {
    t: 'Un grand verre d’eau au réveil',
    q: 'jour',
    m: 'Ton énergie le matin',
    b: ['À plat', 'Au top'],
    p: () => [0.5, 'Dix secondes, difficile de faire plus simple.'],
  },
};
const QUANDS = { jour: 'Tous les jours', soir: 'Le soir', run: 'En course', force: 'En muscu' };
const dureeTest = (q) => (q === 'jour' || q === 'soir' ? 7 : 14);
const NOTE_MIN = 2; // jours avec et jours sans nécessaires pour comparer

const kz = () => config.kz || { c: null, l: [] };
const concerne = (q, w) => (q === 'seance' ? w.s !== 'repos' : w.s === q);
// Les jours où le test se joue, du premier au dernier
function joursTest(c) {
  const n = ecartJours(c.d, c.f) + 1;
  return [...Array(n)]
    .map((_, i) => ajouterJours(c.d, i))
    .filter(
      (d) =>
        c.n[d] ||
        c.q === 'jour' ||
        c.q === 'soir' ||
        journee(d).w.some((w) => concerne(c.q, w) && (d >= jourRepas() || realise(w))),
    );
}
// Un soir se note le lendemain ; une séance, une fois faite
function notable(c, d) {
  const T = jourRepas();
  if (c.q === 'soir') return d < T;
  if (c.q === 'jour') return d <= T;
  return d < T || (d === T && journee(d).w.some((w) => concerne(c.q, w) && realise(w)));
}
const testFini = (c) => (c.q === 'soir' ? jourRepas() > ajouterJours(c.f, 1) : jourRepas() > c.f);
function aNoter(c) {
  const L = joursTest(c).filter((d) => notable(c, d) && !c.n[d]);
  // Au-delà de 3 jours, on ne se souvient plus honnêtement
  return L.filter((d) => ecartJours(d, jourRepas()) <= 3).at(-1) || '';
}
function comparer(c) {
  const N = Object.values(c.n).filter((x) => x[1]),
    moy = (l) => (l.length ? l.reduce((a, x) => a + x[1], 0) / l.length : 0),
    a = N.filter((x) => x[0]),
    s = N.filter((x) => !x[0]);
  return { a: moy(a), na: a.length, s: moy(s), ns: s.length };
}
function phraseBilan(r) {
  if (r.na + r.ns < 3)
    return "Pas assez de jours notés pour dire quoi que ce soit. Tu peux prolonger d'une semaine.";
  if (r.na < NOTE_MIN)
    return "Tu l'as trop peu fait pour juger. Peut-être que l'idée ne colle pas à ta vie, et c'est déjà une réponse.";
  if (r.ns < NOTE_MIN)
    return "Tu l'as fait presque à chaque fois : bravo, mais il manque des jours sans pour comparer. Fie-toi à ce que tu as senti.";
  const d = r.a - r.s;
  return Math.abs(d) < 0.5
    ? 'Pas de vraie différence entre les jours avec et les jours sans.'
    : d > 0
      ? "C'était mieux les jours où tu l'as fait. Sur si peu de jours, c'est un indice, pas une preuve."
      : "C'était plutôt moins bien les jours où tu l'as fait. Sur si peu de jours, c'est un indice, pas une preuve.";
}
function proposerIdees() {
  const T = aujourdhui(),
    K = kz(),
    vus = new Set([...K.l.map((x) => x.id), K.c?.id]),
    J = [...Array(14)].flatMap((_, i) => seancesDuJour(ajouterJours(T, i))),
    R = config.nut
      ? [...Array(7)].map((_, i) => ajouterJours(T, -1 - i)).filter((d) => repas[d]?.length > 2)
      : [],
    I = indicateurs(),
    x = {
      run: J.filter((w) => w.s === 'run').length,
      force: J.filter((w) => w.s === 'force').length,
      ratees: Math.max(0, I.prevues - I.tenues),
      prot: R.length > 1 ? R.reduce((a, d) => a + totalAliments(repas[d]).p, 0) / R.length : 0,
    };
  return Object.entries(IDEES)
    .filter(([id]) => !vus.has(id))
    .map(([id, i]) => {
      const [score, raison] = i.p(x);
      return { id, ...i, score, raison };
    })
    .filter((i) => i.score > 0)
    .sort((a, b) => b.score - a.score);
}

/* --- dessin --- */
// Chaque amélioration gardée ajoute une marche
function escalier(n, H = 118) {
  const N = Math.max(5, n + 1),
    pas = Math.min(62, 330 / N),
    l = pas * 0.78,
    p = Math.min(12, pas * 0.25),
    u = (H - 26) / N;
  return `<svg class="esc" viewBox="0 0 340 ${H}" role="img" aria-label="${n} amélioration${n > 1 ? 's' : ''} gardée${n > 1 ? 's' : ''}">${[
    ...Array(N),
  ]
    .map((_, i) =>
      i < n
        ? colonne(2 + i * pas, H - 2, l, (i + 1) * u, p, Math.max(7, u), N * u)
        : `<rect class="vid ${i === n ? 'proch' : ''}" x="${3 + i * pas}" y="${H - 2 - (i + 1) * u}" width="${l}" height="${(i + 1) * u}" rx="4"/>`,
    )
    .join('')}</svg>`;
}
function suiviTest(c) {
  const L = joursTest(c),
    prochain = aNoter(c);
  return `<div class="ktr" style="grid-template-columns:repeat(${Math.min(7, L.length)},minmax(0,1fr))">${L.map(
    (d) => {
      const n = c.n[d],
        peut = notable(c, d);
      return `<button data-a="kzjour" data-x="${d}" ${peut ? '' : 'disabled'} class="${n ? (n[0] ? 'avec' : 'sans') : ''} ${d === prochain ? 'ici' : ''}" aria-label="${dateLisible(d)}, ${n ? (n[0] ? 'fait' : 'pas fait') : peut ? 'à noter' : 'à venir'}"><i>${n ? n[1] || '' : ''}</i><span>${JOURS_COURTS[jourSemaine(d)]}</span></button>`;
    },
  ).join('')}</div>`;
}
let kzJour = '', // jour en train d'être noté
  kzFait = null,
  kzIdees = 0,
  kzPerso = null;
function questionTest(c, d) {
  const n = c.n[d],
    fait = kzJour === d && kzFait !== null ? kzFait : n ? n[0] : null,
    T = jourRepas(),
    quand =
      c.q === 'soir'
        ? ecartJours(d, T) === 1
          ? 'Hier soir'
          : 'Soir du ' + dateLisible(d, { weekday: 'long', day: 'numeric' })
        : d === T
          ? c.q === 'jour'
            ? "Aujourd'hui"
            : 'Pour cette séance'
          : majuscule(dateLisible(d, { weekday: 'long', day: 'numeric' }));
  return `<div class="kq"><p>${quand}, tu l'as fait ?</p><div class="oui"><button data-a="kzfait" data-x="${d}|1" class="${fait === 1 ? 'on' : ''}" aria-pressed="${fait === 1}">Oui</button><button data-a="kzfait" data-x="${d}|0" class="${fait === 0 ? 'on' : ''}" aria-pressed="${fait === 0}">Non</button></div>${
    fait === null
      ? ''
      : `<p>${c.m}${c.q === 'soir' ? ' le lendemain' : ''} ?</p><div class="cinq">${[1, 2, 3, 4, 5].map((v) => `<button data-a="kznote" data-x="${d}|${v}" class="${n?.[1] >= v ? 'on' : ''}" style="--t:${enRgb(teinte((v - 1) / 4))}" aria-label="${v} sur 5"><i></i></button>`).join('')}</div><div class="bornes"><span>${c.b[0]}</span><span>${c.b[1]}</span></div>`
  }</div>`;
}
// Carte de l'accueil
function carteKaizen() {
  const { c, l } = kz();
  if (!c)
    return `<button class="cn ck" data-a="kaizen">${icone('marches')}<span><b>${l.length ? 'Prochaine marche' : 'Ta petite amélioration'}</b><small>${l.length ? 'Choisis ton prochain test' : 'Teste une idée, garde ce qui marche sur toi'}</small></span></button>`;
  if (testFini(c))
    return `<button class="cn ck pret" data-a="kaizen">${icone('marches')}<span><b>C'est l'heure du bilan</b><small>${echapper(c.t)}</small></span></button>`;
  const d = aNoter(c);
  return `<div class="kc"><button class="cn ck" data-a="kaizen">${icone('marches')}<span><b>${echapper(c.t)}</b><small>${d ? 'À noter' : texteAttente(c)}</small></span></button>${d ? questionTest(c, d) : ''}</div>`;
}
function texteAttente(c) {
  const L = joursTest(c),
    T = jourRepas(),
    reste = L.filter((d) => !c.n[d] && (d >= T || !notable(c, d)));
  if (c.q === 'soir') return c.n[T] || !L.includes(T) ? 'Bilan demain' : 'À faire ce soir';
  if (reste[0] === T) return c.q === 'jour' ? "À faire aujourd'hui" : 'À tester à ta séance du jour';
  return reste.length
    ? `Prochaine fois : ${dateLisible(reste[0], { weekday: 'long', day: 'numeric' })}`
    : 'Tout est noté, bilan bientôt';
}

/* --- feuille --- */
function dessinerKaizen() {
  const K = kz(),
    { c } = K,
    y = dialogue.open ? dialogue.scrollTop : 0,
    G = K.l.filter((x) => x.v === 'oui'),
    N = K.l.filter((x) => x.v !== 'oui'),
    fini = c && testFini(c),
    jour = c && !fini ? (kzJour && notable(c, kzJour) ? kzJour : aNoter(c)) : '';
  let corps,
    pied = '';
  if (kzPerso) {
    corps = `<label class="champ">Ton idée<input id="kzt" data-kz="t" maxlength="70" placeholder="Pas de café après 14 h" value="${echapper(kzPerso.t)}"></label><h3>Quand ?</h3>${puces(Object.entries(QUANDS).map(([k, n]) => ['kzquand', k, n, kzPerso.q === k]))}<label class="champ">Tu veux améliorer quoi ?<input data-kz="m" maxlength="40" placeholder="Mon sommeil" value="${echapper(kzPerso.m)}"></label><p class="mut sm">Tu le noteras de 1 à 5, les jours avec et les jours sans.</p>`;
    pied = '<button class="go gros" data-a="kzlancer">Commencer</button>';
  } else if (fini) {
    const r = comparer(c),
      h = (v) => Math.max(4, (v / 5) * 110),
      tour = (x, v, n, t) =>
        `<g>${n ? colonne(x, 128, 74, h(v), 14, 22, 110) : `<rect class="vid" x="${x}" y="98" width="74" height="30" rx="5"/>`}<text x="${x + 37}" y="148" text-anchor="middle">${t}</text><text class="v" x="${x + 40}" y="${128 - (n ? h(v) : 30) - 18}" text-anchor="middle">${n ? kgLisible(v) : '–'}</text></g>`;
    corps = `<h2 class="nn">${echapper(c.t)}</h2><p class="mut">${c.m}, sur 5</p><svg class="kbi" viewBox="0 -26 260 180" role="img" aria-label="Avec : ${kgLisible(r.a)} sur ${r.na} jours. Sans : ${kgLisible(r.s)} sur ${r.ns} jours.">${tour(20, r.a, r.na, `Avec, ${r.na} j`)}${tour(150, r.s, r.ns, `Sans, ${r.ns} j`)}</svg><p>${phraseBilan(r)}</p><h3>Tu en fais quoi ?</h3><div class="imp"><button data-a="kzverdict" data-x="oui"><span><b>Je garde</b><small>Une marche de plus à ton escalier</small></span></button><button data-a="kzverdict" data-x="non"><span><b>Je jette</b><small>Ça ne marche pas sur toi, au suivant</small></span></button><button data-a="kzverdict" data-x="encore"><span><b>Je prolonge</b><small>Une semaine de plus pour y voir clair</small></span></button></div>`;
  } else if (c) {
    corps = `${escalier(G.length)}<h3>Ton test en cours</h3><h2 class="nn">${echapper(c.t)}</h2><p class="mut">Jusqu'au ${dateLisible(c.f)}. ${texteAttente(c)}.</p>${suiviTest(c)}${jour ? questionTest(c, jour) : ''}<p class="mut sm">Un jour sans n'est pas un échec : il sert à comparer. Un seul changement à la fois, sinon tu ne sauras pas ce qui a marché.</p><button class="sup" data-a="kzarret">Arrêter ce test</button>`;
  } else {
    const L = proposerIdees(),
      trois = [0, 1, 2].map((i) => L[(kzIdees + i) % L.length]).filter((x, i, a) => x && a.indexOf(x) === i);
    corps = `${escalier(G.length)}<h2 class="nn">Une petite amélioration à la fois</h2><p class="mut">Tu la testes une ou deux semaines, tu compares les jours avec et sans, et tu ne gardes que ce qui marche sur toi.</p>${trois.length ? `<h3>Idées pour toi</h3><div class="imp">${trois.map((i) => `<button data-a="kzchoix" data-x="${i.id}"><span><b>${i.t}</b><small>${i.raison} Test de ${i.q === 'jour' || i.q === 'soir' ? '7 jours' : '2 semaines'}.</small></span></button>`).join('')}</div>` : ''}${L.length > 3 ? '<button class="nu" data-a="kzautres">Voir d\'autres idées</button>' : ''}<button class="ajou" data-a="kzperso">Tester ma propre idée</button>`;
  }
  const liste = (T, L) =>
    L.length
      ? `<h3>${T}</h3><div class="grp">${L.map((x) => `<div class="pel"><span>${echapper(x.t)}<small>${x.na && x.ns ? `${kgLisible(x.a)} avec, ${kgLisible(x.s)} sans` : dateLisible(x.f, { day: 'numeric', month: 'long' })}</small></span><button data-a="kzoubli" data-x="${K.l.indexOf(x)}" aria-label="Retirer ${echapper(x.t)}">${signe('x')}</button></div>`).join('')}</div>`
      : '';
  if (!kzPerso && !fini) corps += liste('Ce qui marche sur toi', G) + liste('Testé et jeté', N);
  dialogue.innerHTML = `<div class="edt kzf"><header><button data-a="${kzPerso ? 'kzretour' : 'fermer'}" aria-label="${kzPerso ? 'Retour' : 'Fermer'}">${kzPerso ? signe('gauche') : signe('x')}</button><h2>${kzPerso ? 'Ton idée' : fini ? 'Bilan' : 'Kaizen'}</h2></header><div class="edc">${corps}</div>${pied ? `<footer class="act">${pied}</footer>` : ''}</div>`;
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = y;
}
const majKaizen = (f) =>
  majConfig((c) => {
    c.kz ||= { c: null, l: [] };
    f(c.kz);
  });
function rafraichirKaizen() {
  if (dialogue.open && dialogue.querySelector('.kzf')) dessinerKaizen();
  else afficher();
}
function lancerTest(i) {
  const d = jourRepas();
  kzPerso = null;
  kzJour = '';
  kzFait = null;
  majKaizen((K) => {
    K.c = { id: i.id, t: i.t, q: i.q, m: i.m, b: i.b, d, f: ajouterJours(d, dureeTest(i.q) - 1), n: {} };
  });
  dessinerKaizen();
  dialogue.scrollTop = 0;
}
Object.assign(ACTIONS, {
  kaizen: () => {
    edition = ouverte = null;
    kzPerso = null;
    kzJour = '';
    kzFait = null;
    dessinerKaizen();
    dialogue.scrollTop = 0;
  },
  kzchoix: (id) => lancerTest({ id, ...IDEES[id] }),
  kzautres: () => {
    kzIdees += 3;
    dessinerKaizen();
  },
  kzperso: () => {
    kzPerso = { t: '', q: 'jour', m: '' };
    dessinerKaizen();
    dialogue.scrollTop = 0;
  },
  kzretour: () => {
    kzPerso = null;
    dessinerKaizen();
  },
  kzquand: (q) => {
    kzPerso.q = q;
    dessinerKaizen();
  },
  kzlancer: () => {
    const t = kzPerso.t.trim(),
      m = kzPerso.m.trim();
    if (!t || !m) return bulle(t ? 'Dis ce que tu veux améliorer' : 'Écris ton idée en quelques mots');
    lancerTest({ id: nouvelId(), t, q: kzPerso.q, m: majuscule(m), b: ['Mauvais', 'Très bien'] });
  },
  kzjour: (d) => {
    kzJour = d;
    kzFait = null;
    dessinerKaizen();
  },
  kzfait: (x) => {
    const [d, v] = x.split('|');
    kzJour = d;
    kzFait = +v;
    if (kz().c.n[d])
      majKaizen((K) => {
        K.c.n[d][0] = +v;
      });
    rafraichirKaizen();
  },
  kznote: (x) => {
    const [d, v] = x.split('|'),
      c = kz().c,
      fait = kzJour === d && kzFait !== null ? kzFait : c.n[d]?.[0];
    if (fait == null) return;
    majKaizen((K) => {
      K.c.n[d] = [fait, +v];
    });
    kzJour = '';
    kzFait = null;
    rafraichirKaizen();
    // Une articulation qui fait mal n'est pas une donnée de test
    if (/articul|genou/i.test(c.m) && +v === 1)
      bulle('Si la douleur revient, arrête de courir dessus et vois un kiné ou un médecin.');
    else if (!dialogue.open) bulle('Noté');
  },
  kzverdict: (v) => {
    const c = kz().c;
    if (v === 'encore')
      majKaizen((K) => {
        K.c.f = ajouterJours(jourRepas(), 6);
      });
    else {
      majKaizen((K) => {
        K.l.unshift({ id: c.id, t: c.t, m: c.m, d: c.d, f: c.f, v, ...comparer(c) });
        K.l = K.l.slice(0, 80);
        K.c = null;
      });
    }
    dessinerKaizen();
    dialogue.scrollTop = 0;
  },
  kzarret: () => {
    const avant = structuredClone(kz());
    majKaizen((K) => {
      K.c = null;
    });
    dialogue.close();
    bulle('Test arrêté', () =>
      majConfig((c) => {
        c.kz = avant;
      }),
    );
  },
  kzoubli: (i) => {
    majKaizen((K) => K.l.splice(+i, 1));
    dessinerKaizen();
  },
});
document.addEventListener('input', (e) => {
  if (kzPerso && e.target.dataset?.kz) kzPerso[e.target.dataset.kz] = e.target.value;
});
// Pour le coach
function resumeKaizen() {
  const { c, l } = kz(),
    G = l.filter((x) => x.v === 'oui').map((x) => x.t),
    N = l.filter((x) => x.v !== 'oui').map((x) => x.t);
  if (!c && !l.length) return '';
  return `AMÉLIORATIONS TESTÉES SUR LUI : ${c ? `en cours « ${c.t} » jusqu'au ${c.f}. ` : ''}${G.length ? 'Gardées : ' + G.join(' ; ') + '. ' : ''}${N.length ? 'Jetées, ne les repropose pas : ' + N.join(' ; ') + '. ' : ''}N'ajoute pas d'autre changement d'habitude pendant un test.\n`;
}
