// Le bocal à victoires : ce que tu as déjà surmonté, à ressortir quand ça devient dur.
// config.bo = { l: [{ id, t, d }] ajoutées à la main, off: [ids retirés] }
const bocal = () => config.bo || { l: [], off: [] };
const jourVictoire = (d) =>
  dateLisible(d, {
    day: 'numeric',
    month: 'long',
    ...(d.slice(0, 4) === aujourdhui().slice(0, 4) ? {} : { year: 'numeric' }),
  });
// Une séance finie dans la douleur n'est pas une victoire à rejouer
const malFini = (w) => /douleur|\bmal\b|bless|malaise|vertige/i.test(w.com || '');
function victoiresAuto() {
  const T = aujourdhui(),
    V = [],
    faites = Object.entries(parJour()).flatMap(([d, j]) =>
      j.w.filter((w) => w.s !== 'repos' && realise(w)).map((w) => ({ ...w, d })),
    );
  // Courses et compétitions terminées
  for (const w of faites)
    if (w.s === 'comp') V.push({ id: 'c' + w.id, t: `${w.t} : tu es allé au bout`, d: w.d, s: 'comp', f: 3 });
  // Séances très dures, faites quand même
  faites
    .filter((w) => w.rpe >= 8 && w.s !== 'comp' && !malFini(w))
    .sort((a, b) => (a.d < b.d ? 1 : -1))
    .slice(0, 8)
    .forEach((w) =>
      V.push({
        id: 'd' + w.id,
        t: `« ${w.t} », effort ${w.rpe} sur 10. Tu l'as finie.`,
        d: w.d,
        s: w.s,
        f: 2,
      }),
    );
  // Plus longues sorties
  for (const [s, nom, min] of [
    ['run', 'Ta plus longue course', 5],
    ['bike', 'Ta plus longue sortie vélo', 20],
    ['swim', 'Ta plus longue nage', 0.4],
  ]) {
    const a = toutesActivites()
      .filter((x) => x.s === s && x.km >= min)
      .sort((x, y) => y.km - x.km)[0];
    if (a)
      V.push({ id: 'l' + s, t: `${nom} : ${nombreLisible(Math.round(a.km * 10) / 10)} km`, d: a.d, s, f: 2 });
  }
  // Records de muscu : seulement s'il y a eu un avant
  const H = historiqueExercices(),
    R = [];
  for (const e in H) {
    const E = EXERCICES[e],
      L = H[e].flatMap((z) => z.s.map((s) => ({ d: z.d, k: s.k, r: s.r, v: maxiEstime(s.k, s.r) })));
    if (E.u || H[e].length < 2) continue;
    const top = L.reduce((a, x) => (x.v > a.v ? x : a)),
      avant = Math.max(0, ...L.filter((x) => x.d < top.d).map((x) => x.v));
    if (avant && top.v > avant * 1.002)
      R.push({
        id: 'm' + e,
        t: `Record : ${E.n}, ${serieLisible(E, top)}`,
        d: top.d,
        s: 'force',
        f: 1,
        g: top.v / avant,
      });
  }
  V.push(...R.sort((a, b) => b.g - a.g).slice(0, 6));
  // Semaines tenues en entier
  const lu = lundi(T),
    S = [];
  for (let i = 1; i <= 26; i++) {
    const d = ajouterJours(lu, -7 * i),
      w = [...Array(7)].flatMap((_, k) => seancesDuJour(ajouterJours(d, k)));
    if (w.length >= 3 && w.every(realise)) S.push([d, w.length]);
  }
  S.slice(0, 4).forEach(([d, n]) =>
    V.push({ id: 's' + d, t: `Semaine complète : ${n} séances sur ${n}`, d: ajouterJours(d, 6), f: 1 }),
  );
  const cap = [100, 50, 25, 10].find((n) => faites.length >= n);
  if (cap)
    V.push({
      id: 'n' + cap,
      t: `${cap} séances au compteur`,
      d: faites.map((w) => w.d).sort()[cap - 1],
      f: 1,
    });
  for (const x of kz().l.filter((x) => x.v === 'oui'))
    V.push({ id: 'k' + x.id, t: `Habitude gagnée : ${x.t}`, d: x.f, f: 1 });
  return V;
}
// Celles écrites par lui passent d'abord : ce sont les plus fortes
function victoires() {
  const { l, off } = bocal();
  return [
    ...l.map((x) => ({ ...x, moi: true, f: 4 })),
    ...victoiresAuto()
      .filter((v) => !off.includes(v.id))
      .sort((a, b) => (a.d < b.d ? 1 : -1)),
  ];
}
// Une séance qui fait peur : compétition, intensité, ou longue
const seanceDure = (w) =>
  w.s === 'comp' ||
  (w.s !== 'repos' &&
    (minutesSeance(w) >= 90 || (w.s !== 'force' && (w.e || []).some((e) => e.p >= 88 && e.r * e.m >= 8))));
// La plus parlante pour ce sport, différente d'un jour à l'autre
function victoirePour(w) {
  const V = victoires();
  if (!V.length) return null;
  const note = (v) => v.f + (v.s && v.s === w.s ? 2 : 0),
    haut = Math.max(...V.map(note)),
    L = V.filter((v) => note(v) >= haut - 1);
  return L[[...w.d].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % L.length];
}

/* --- dessin : un bocal en verre, un bloc par victoire --- */
function dessinBocal(n) {
  const m = Math.min(20, n),
    l = 34,
    h = 19,
    o = [];
  for (let i = 0; i < m; i++) {
    const r = Math.floor(i / 4),
      dernier = i === m - 1;
    o.push(
      `<g class="${dernier ? 'dern' : ''}">${bloc(37 + (i % 4) * 40 + (r % 2 ? 5 : 0), 178 - r * (h + 3), l, h, 8, 0.12 + (r / 4) * 0.8)}</g>`,
    );
  }
  return `<svg class="bocal" viewBox="0 0 240 200" role="img" aria-label="${n} victoire${n > 1 ? 's' : ''} dans ton bocal"><path class="ver" d="M52,38c0,14-28,16-28,38v92c0,14 8,22 22,22h148c14,0 22-8 22-22V76c0-22-28-24-28-38z"/>${o.join('')}<path class="ref" d="M36,84v70"/><rect class="cou" x="44" y="12" width="152" height="24" rx="9"/></svg>`;
}
let pioche = null, // victoire sortie du bocal
  ajoutVictoire = null;
const carteVictoire = (v) =>
  `<div class="vic"><b>${echapper(v.t)}</b><small>${v.moi ? 'Écrite par toi' : jourVictoire(v.d)}</small></div>`;
function dessinerBocal() {
  const V = victoires(),
    y = dialogue.open ? dialogue.scrollTop : 0;
  let corps, pied;
  if (ajoutVictoire !== null) {
    corps = `<h2 class="nn">Qu'est-ce que tu as déjà surmonté ?</h2><p class="mut">Une course finie, un jour sans envie où tu y es allé, un truc que personne ne croyait. Écris-le comme tu le dirais à toi-même.</p><textarea id="vicx" class="libre" maxlength="160" aria-label="Ta victoire" placeholder="Mon semi, sans marcher dans les côtes">${echapper(ajoutVictoire)}</textarea>`;
    pied = '<button class="go gros" data-a="vicok">Mettre dans le bocal</button>';
  } else {
    corps = `${dessinBocal(V.length)}${
      pioche
        ? `<div class="sortie">${carteVictoire(pioche)}<p>${tonActuel().bocal}</p></div>`
        : `<h2 class="nn">${V.length ? `${V.length} victoire${V.length > 1 ? 's' : ''} dans ton bocal` : 'Ton bocal est prêt'}</h2><p class="mut">${V.length ? "Quand ça devient dur, pioches-en une : c'est la preuve que tu sais faire." : "Commence par ce que tu as déjà surmonté. Ensuite, tes séances dures, tes records et tes semaines complètes s'y ajoutent tout seuls."}</p>`
    }<button class="ajou" data-a="vicplus">Ajouter une victoire</button>${
      V.length
        ? `<h3>Dedans</h3><div class="grp">${V.map((v) => `<div class="pel"><span>${echapper(v.t)}<small>${v.moi ? 'Écrite par toi' : jourVictoire(v.d)}</small></span><button data-a="vicsup" data-x="${echapper(v.id)}" aria-label="Retirer : ${echapper(v.t)}">${signe('x')}</button></div>`).join('')}</div>`
        : ''
    }<p class="mut sm">L'idée du « cookie jar » vient de David Goggins, dans son livre Can't Hurt Me.</p>`;
    pied = V.length
      ? `<button class="go gros" data-a="piocher">${pioche ? 'Une autre' : 'Piocher une victoire'}</button>`
      : '';
  }
  dialogue.innerHTML = `<div class="edt boc"><header><button data-a="${ajoutVictoire !== null ? 'vicretour' : 'fermer'}" aria-label="${ajoutVictoire !== null ? 'Retour' : 'Fermer'}">${ajoutVictoire !== null ? signe('gauche') : signe('x')}</button><h2>Ton bocal</h2></header><div class="edc">${corps}</div>${pied ? `<footer class="act">${pied}</footer>` : ''}</div>`;
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = y;
}
// Accueil : la séance dure du jour, sinon une porte d'entrée discrète tant que le bocal est vide
function carteBocal() {
  const w = seancesDuJour(aujourdhui()).find((x) => !realise(x) && seanceDure(x)),
    v = w && victoirePour(w);
  if (v)
    return `<button class="cn ck cvic" data-a="bocal">${icone('bocal')}<span><small>Avant ta séance, rappelle-toi</small><b>${echapper(v.t)}</b></span></button>`;
  return victoires().length
    ? ''
    : `<button class="cn ck" data-a="bocal">${icone('bocal')}<span><b>Ton bocal à victoires</b><small>Mets-y ce que tu as déjà surmonté</small></span></button>`;
}
function blocBocal() {
  const n = victoires().length;
  return `<section class="sec"><h2>Ton bocal</h2><button class="cbo" data-a="bocal">${dessinBocal(n)}<span><b>${n ? `${n} victoire${n > 1 ? 's' : ''}` : 'À remplir'}</b><small>${n ? 'Pioches-en une quand ça devient dur' : 'Mets-y ce que tu as déjà surmonté'}</small></span></button></section>`;
}
// Fiche d'une séance dure à venir
function rappelVictoire(w) {
  if (realise(w) || w.d < aujourdhui() || !seanceDure(w)) return '';
  const v = victoirePour(w);
  return v
    ? `<h3>Quand ça devient dur</h3><button class="rapv" data-a="bocal">${icone('bocal')}<span><b>${echapper(v.t)}</b><small>${tonActuel().bocal}</small></span></button>`
    : '';
}
const majBocal = (f) =>
  majConfig((c) => {
    c.bo ||= { l: [], off: [] };
    f(c.bo);
  });
Object.assign(ACTIONS, {
  bocal: () => {
    edition = ouverte = null;
    pioche = ajoutVictoire = null;
    dessinerBocal();
    dialogue.scrollTop = 0;
  },
  piocher: () => {
    const V = victoires(),
      L = V.filter((v) => v.id !== pioche?.id);
    pioche = (L.length ? L : V)[Math.floor(Math.random() * (L.length || V.length))];
    dessinerBocal();
    dialogue.scrollTop = 0;
  },
  vicplus: () => {
    ajoutVictoire = '';
    dessinerBocal();
    dialogue.scrollTop = 0;
    $('vicx').focus();
  },
  vicretour: () => {
    ajoutVictoire = null;
    dessinerBocal();
  },
  vicok: () => {
    const t = $('vicx').value.trim();
    if (!t) return bulle('Écris ta victoire en quelques mots');
    ajoutVictoire = pioche = null;
    majBocal((b) => {
      b.l.unshift({ id: nouvelId(), t: t.slice(0, 160), d: aujourdhui() });
      b.l = b.l.slice(0, 100);
    });
    dessinerBocal();
    dialogue.scrollTop = 0;
  },
  vicsup: (id) => {
    const avant = structuredClone(bocal());
    if (pioche?.id === id) pioche = null;
    majBocal((b) => {
      if (b.l.some((x) => x.id === id)) b.l = b.l.filter((x) => x.id !== id);
      else b.off = [...b.off, id].slice(-200);
    });
    dessinerBocal();
    bulle('Retirée du bocal', () => {
      majConfig((c) => (c.bo = avant));
      if (dialogue.open && dialogue.querySelector('.boc')) dessinerBocal();
    });
  },
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'vicx') ajoutVictoire = e.target.value;
});
// Pour le coach
function resumeBocal() {
  const V = victoires().slice(0, 12);
  return V.length
    ? `SES VICTOIRES (vraies, à rappeler avec parcimonie quand il doute ou avant une séance dure, sans en inventer d'autres) : ${V.map((v) => v.t).join(' ; ')}\n`
    : '';
}
