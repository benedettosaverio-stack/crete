// Sports libres et routines : une règle (jours, rythme) qui remplit le calendrier toute seule.
/* nom : [charge par minute, icône] */
const AUTRES_SPORTS = {
  HYROX: [0.9, 'autre'],
  CrossFit: [0.9, 'autre'],
  'Cross-training': [0.8, 'autre'],
  Football: [0.85, 'ballon'],
  Futsal: [0.85, 'ballon'],
  Basket: [0.8, 'ballon'],
  Handball: [0.85, 'ballon'],
  Rugby: [0.9, 'ballon'],
  Volley: [0.6, 'ballon'],
  Tennis: [0.7, 'raquette'],
  Padel: [0.6, 'raquette'],
  Badminton: [0.7, 'raquette'],
  Squash: [0.9, 'raquette'],
  'Tennis de table': [0.45, 'raquette'],
  Boxe: [0.95, 'poing'],
  MMA: [0.95, 'poing'],
  Judo: [0.85, 'poing'],
  Karaté: [0.75, 'poing'],
  Escalade: [0.6, 'mont'],
  Randonnée: [0.45, 'mont'],
  Ski: [0.55, 'mont'],
  Marche: [0.3, 'mont'],
  Rameur: [0.8, 'autre'],
  Elliptique: [0.65, 'autre'],
  'Corde à sauter': [0.9, 'autre'],
  Aviron: [0.8, 'swim'],
  Surf: [0.55, 'swim'],
  Danse: [0.6, 'autre'],
  Yoga: [0.25, 'calme'],
  Pilates: [0.3, 'calme'],
  Étirements: [0.15, 'calme'],
  Mobilité: [0.15, 'calme'],
  Roller: [0.65, 'autre'],
  Équitation: [0.4, 'autre'],
  Golf: [0.3, 'autre'],
};
Object.assign(ICONES, {
  ballon:
    '<circle cx="12" cy="12" r="8.500"/><path d="M12 8l3.800 2.800-1.500 4.500H9.700l-1.500-4.500zM12 3.500V8M20 10l-4.200.8M17 19l-2.700-3.700M7 19l2.700-3.700M4 10l4.200.8"/>',
  raquette:
    '<ellipse cx="10" cy="9" rx="6" ry="6.500"/><path d="M14 14l6 7M6 6.500h8M5 11h10M8 3v12M12 3v12"/>',
  poing:
    '<path d="M6 11V8a3 3 0 0 1 3-3h5a4 4 0 0 1 4 4v3a5 5 0 0 1-3 4.500V20H8v-4a5 5 0 0 1-2-5zM6 11h6M8 17h7"/>',
  mont: '<path d="M2 19 9 6l4 7 2-3 7 9zM7 10l2 2 2-2"/>',
  calme: '<path d="M12 6a1.700 1.700 0 1 0-.01 0M12 9v5M5 13l7-3 7 3M4 19c4 0 5-2 8-4 3 2 4 4 8 4z"/>',
  profil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  but: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
  fichier: '<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>',
  cle: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  coeur:
    '<path d="M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.500C20 15 12 20 12 20z"/>',
});
const nomSport = (w) =>
  w.s === 'autre' ? w.sn || (/hyrox/i.test(w.t || '') ? 'HYROX' : SPORTS_BASE.autre) : SPORTS_BASE[w.s];
const coefSport = (w) =>
  w.s === 'comp' ? 1.05 : w.s === 'autre' ? (AUTRES_SPORTS[nomSport(w)]?.[0] ?? 0.7) : 0.75;
const iconeSport = (w) => (w.s === 'autre' ? AUTRES_SPORTS[nomSport(w)]?.[1] || 'autre' : w.s);
const nomObjectif = (g) => (g.k === 'autre' && g.sn) || TYPES_OBJECTIF[g.k] || g.k;
const nomsAutresSports = () => (config.gen.aut?.length ? config.gen.aut.join(', ') : SPORTS_BASE.autre);
const nettoyerNom = (v) =>
  String(v || '')
    .replace(/[|<>"]/g, '')
    .trim()
    .slice(0, 40);
const listeSports = (v) =>
  [...new Set((Array.isArray(v) ? v : String(v).split(/[,;\n]/)).map(nettoyerNom).filter(Boolean))].slice(
    0,
    8,
  );
function optionsSport(w, rout) {
  const n = w.s === 'autre' ? nomSport(w) : '',
    connu = n && (AUTRES_SPORTS[n] || (n === SPORTS_BASE.autre && 0)),
    o = (v, l, on) => `<option value="${echapper(v)}" ${on ? 'selected' : ''}>${echapper(l)}</option>`,
    perso = listeSports(config.gen.aut || []).filter((x) => !AUTRES_SPORTS[x]);
  return `<optgroup label="Principaux">${['run', 'bike', 'swim', 'force'].map((s) => o(s, SPORTS_BASE[s], s === w.s)).join('')}</optgroup><optgroup label="Tous les autres">${[
    ...perso,
    ...Object.keys(AUTRES_SPORTS),
  ]
    .sort((a, b) => a.localeCompare(b, 'fr'))
    .map((s) => o('autre:' + s, s, s === n))
    .join(
      '',
    )}${o('autre:', 'Écrire un autre sport…', w.s === 'autre' && !connu && !perso.includes(n))}</optgroup>${rout ? '' : `<optgroup label="Particulier">${o('comp', SPORTS_BASE.comp, w.s === 'comp')}${o('repos', SPORTS_BASE.repos, w.s === 'repos')}</optgroup>`}`;
}
const horsListe = (w) =>
  w.s === 'autre' && !AUTRES_SPORTS[nomSport(w)] && !listeSports(config.gen.aut || []).includes(w.sn);

/* --- les occurrences vivent dans W sans être enregistrées, tant que la personne n'y touche pas --- */
const occurrences = new Map(),
  routines = () => config.rout || [],
  routineDe = (id) => routines().find((r) => r.id === id);
function datesRoutine(r, a, b) {
  const o = [],
    d0 = r.du > a ? r.du : a,
    d1 = r.au && r.au < b ? r.au : b,
    l0 = lundi(r.du);
  for (let d = d0; d <= d1; d = ajouterJours(d, 1))
    if (
      r.j.includes(jourSemaine(d)) &&
      Math.round(ecartJours(l0, lundi(d)) / 7) % (r.n || 1) === 0 &&
      !r.sauf?.includes(d)
    )
      o.push(d);
  return o;
}
function genererOccurrences() {
  for (const [i, o] of occurrences) if (seances[i] === o) delete seances[i];
  occurrences.clear();
  const T = aujourdhui();
  for (const r of routines()) {
    if (r.off || !r.j?.length || !estDate(r.du)) continue;
    for (const d of datesRoutine(r, ajouterJours(T, -60), ajouterJours(T, 365))) {
      const i = r.id + '-' + d;
      if (seances[i]) continue;
      const o = { d, s: r.s, t: r.t, m: r.m, e: r.e || [], o: r.o || '', rt: r.id, rd: d };
      for (const k of ['sn', 'h', 'x', 'mt']) if (r[k]) o[k] = r[k];
      seances[i] = o;
      occurrences.set(i, o);
    }
  }
}
const minutesRoutines = (d) =>
    journee(d)
      .w.filter((w) => w.rt && !realise(w))
      .reduce((a, w) => a + minutesSeance(w), 0),
  minutesLibres = (d) => Math.max(0, config.dispo[jourSemaine(d)].m - minutesRoutines(d));
const joursLisibles = (r) => {
  const l = [...r.j].sort((a, b) => a - b);
  const t =
    l.length === 7
      ? 'Tous les jours'
      : l.length === 5 && !l.includes(5) && !l.includes(6)
        ? 'Du lundi au vendredi'
        : l
            .map((i) => JOURS_LONGS[i].toLowerCase())
            .join(', ')
            .replace(/, ([^,]*)$/, ' et $1')
            .replace(/^./, (x) => x.toUpperCase());
  return t + (r.n > 1 ? ', 1 semaine sur ' + r.n : '');
};
const majRoutines = (f, msg, retour) => {
  const av = structuredClone(routines());
  majConfig((c) => {
    c.rout = f(structuredClone(c.rout || []));
  });
  if (msg)
    bulle(
      msg,
      retour
        ? () =>
            majConfig((c) => {
              c.rout = av;
            })
        : null,
    );
};

/* --- éditeur : le même que celui des séances, avec les jours en plus --- */
function ouvrirRoutine(w, r, src) {
  edition = {
    id: null,
    w: { d: r.du || aujourdhui(), s: 'run', t: '', m: 45, e: [], o: '', ...structuredClone(w) },
    r: { j: [], n: 1, du: aujourdhui(), au: '', ...structuredClone(r) },
    src,
  };
  ouverte = null;
  dessinerEditeur();
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = 0;
}
const choixJours = (r) =>
  `<div class="bl"><h3>Quels jours ?</h3><div class="js">${JOURS_COURTS.map((n, i) => `<button data-a="rj" data-x="${i}" class="${r.j.includes(i) ? 'on' : ''}" aria-pressed="${r.j.includes(i)}" aria-label="${JOURS_LONGS[i]}">${n}</button>`).join('')}</div><p class="et ko" role="alert" id="rerr">${echapper(edition.errJ || '')}</p><div class="gri" style="margin-top:12px"><label>Rythme<select id="rn" data-c="er" data-k="n">${[
    [1, 'Chaque semaine'],
    [2, '1 semaine sur 2'],
    [3, '1 semaine sur 3'],
    [4, '1 semaine sur 4'],
  ]
    .map(([v, l]) => `<option value="${v}" ${v === r.n ? 'selected' : ''}>${l}</option>`)
    .join(
      '',
    )}</select></label><label>À partir du<input type="date" id="rdu" data-c="er" data-k="du" value="${r.du}"></label><label>Jusqu'au (facultatif)<input type="date" id="rau" data-c="er" data-k="au" value="${r.au || ''}"></label></div></div>`;
function enregistrerRoutine() {
  const { w, r, src } = edition;
  if (!r.j.length) {
    edition.errJ = 'Choisis au moins un jour.';
    dessinerEditeur();
    $('rerr').scrollIntoView({ block: 'center' });
    return;
  }
  if (!estDate(r.du)) {
    $('rdu').focus();
    return;
  }
  if (r.au && r.au < r.du) {
    edition.errJ = 'La fin tombe avant le début.';
    dessinerEditeur();
    $('rerr').scrollIntoView({ block: 'center' });
    return;
  }
  const { d, ...c } = normaliserSeance({ ...w, d: r.du }),
    n = {
      ...c,
      id: r.id || 'r' + nouvelId(),
      j: r.j,
      n: +r.n || 1,
      du: r.du,
      au: r.au || '',
      sauf: [...new Set([...(r.sauf || []), ...(src ? [src] : [])])].slice(-200),
    };
  if (r.off) n.off = 1;
  if (!c.m) {
    edition.errJ = 'Donne une durée à ta séance.';
    dessinerEditeur();
    $('rerr').scrollIntoView({ block: 'center' });
    return;
  }
  dialogue.close();
  majRoutines((l) => (r.id ? l.map((x) => (x.id === r.id ? n : x)) : [...l, n]));
  const p = n.off ? '' : datesRoutine(n, aujourdhui(), ajouterJours(aujourdhui(), 60))[0];
  bulle('Routine enregistrée' + (p ? ', prochaine fois ' + dateLisible(p) : ''));
}
const EXEMPLES_ROUTINES = [
  [
    'Mon entraînement en club',
    { s: 'autre', sn: 'Football', t: 'Entraînement club', m: 90, h: '19:00' },
    [1, 3],
  ],
  ['Muscu trois fois par semaine', null, [0, 2, 4]],
  [
    'Footing facile',
    {
      s: 'run',
      t: 'Footing facile',
      m: 45,
      e: [{ n: 'Endurance, aisance respiratoire', r: 1, m: 45, p: 75, rm: 0, rp: 0 }],
    },
    [1, 5],
  ],
  [
    'Mobilité du matin',
    { s: 'autre', sn: 'Mobilité', t: 'Mobilité du matin', m: 10, h: '07:00' },
    [0, 1, 2, 3, 4, 5, 6],
  ],
];
function vueRoutines() {
  const L = routines(),
    T = aujourdhui();
  if (!L.length)
    return `<h2>Tes habitudes, une fois pour toutes</h2><p class="mut" style="margin:8px 0 0;max-width:58ch">Choisis un sport et des jours : les séances apparaissent toutes seules dans ton calendrier. Ton coach construit ta prépa autour.</p><div class="act"><button class="go gros" data-a="rneuve">Créer une routine</button></div><h3 style="margin:30px 0 2px">Ou pars d'un exemple</h3><div class="li">${EXEMPLES_ROUTINES.map(([n, , j], i) => `<button data-a="rmod" data-x="${i}"><span>${n}<small>${joursLisibles({ j, n: 1 })}</small></span></button>`).join('')}</div>`;
  const act = L.filter((r) => !r.off),
    tot = act.reduce((a, r) => a + (minutesSeance(r) * r.j.length) / (r.n || 1), 0);
  return `<div class="tt"><h2>${act.length} routine${act.length > 1 ? 's' : ''} active${act.length > 1 ? 's' : ''}</h2><button class="go" data-a="rneuve">Ajouter</button></div><p class="mut">${dureeLisible(tot)} par semaine environ. Elles sont déjà dans ton calendrier.</p><div class="semr" aria-hidden="true">${JOURS_COURTS.map(
    (n, i) =>
      `<div><span>${n}</span>${act
        .filter((r) => r.j.includes(i))
        .map((r) => `<i style="${styleSport(r.s)};height:${borner(minutesSeance(r) / 2.5, 8, 46)}px"></i>`)
        .join('')}</div>`,
  ).join('')}</div>
 ${L.map((r) => {
   const p = r.off ? '' : datesRoutine(r, T, ajouterJours(T, 365))[0];
   return `<article class="rt ${r.off ? 'off' : ''}" style="${styleSport(r.s)}"><button class="rc" data-a="rouvrir" data-x="${echapper(r.id)}">${badgeSport(r)}<h3>${echapper(r.t)}</h3><span>${joursLisibles(r)}${r.h ? ' à ' + r.h : ''}, ${dureeLisible(minutesSeance(r))}</span><span class="mut sm">${r.off ? 'En pause' : p ? 'Prochaine : ' + dateLisible(p) : 'Terminée'}</span></button><div class="act"><button data-a="rouvrir" data-x="${echapper(r.id)}">Modifier</button><button data-a="rpause" data-x="${echapper(r.id)}">${r.off ? 'Reprendre' : 'Pause'}</button><button data-a="rsup" data-x="${echapper(r.id)}">Supprimer</button></div></article>`;
 }).join('')}`;
}
Object.assign(ACTIONS, {
  rneuve: (x) => {
    const d = estDate(x) ? x : aujourdhui();
    ouvrirRoutine({}, { j: estDate(x) ? [jourSemaine(x)] : [], du: d });
  },
  rj: (x) => {
    const l = edition.r.j;
    x = +x;
    edition.r.j = l.includes(x) ? l.filter((y) => y !== x) : [...l, x];
    edition.errJ = '';
    dessinerEditeur();
  },
  rmod: (x) => {
    const [, w, j] = EXEMPLES_ROUTINES[x];
    ouvrirRoutine(w || construireMuscu('fullA', aujourdhui(), 60), { j, du: aujourdhui() });
  },
  rouvrir: (x) => {
    const r = routineDe(x);
    if (!r) return;
    const { id, j, n, du, au, sauf, off, ...w } = r;
    ouvrirRoutine(w, { id, j, n, du, au, sauf, off });
  },
  rpause: (x) => {
    const r = routineDe(x);
    majRoutines(
      (l) =>
        l.map((y) => {
          if (y.id === x) {
            if (y.off) delete y.off;
            else y.off = 1;
          }
          return y;
        }),
      r.off ? 'Routine relancée' : 'Routine en pause, ses séances quittent le calendrier',
      1,
    );
  },
  rsup: (x) => {
    const T = aujourdhui(),
      L = Object.entries(seances)
        .filter(([i, w]) => w.rt === x && w.d >= T && !realise(w) && !occurrences.has(i) && !w.deb)
        .map(([i]) => [i, null]);
    const av = structuredClone(routines()),
      avW = L.map(([i]) => [i, seances[i]]);
    dialogue.close();
    if (L.length) appliquerSeances(L);
    majConfig((c) => {
      c.rout = av.filter((r) => r.id !== x);
    });
    bulle('Routine supprimée, tes séances faites restent', () => {
      majConfig((c) => {
        c.rout = av;
      });
      if (avW.length) appliquerSeances(avW);
    });
  },
  enrout: () => {
    const w = seances[ouverte];
    const { d, id, fait: _, rpe, com, ana, deb, act, ...c } = structuredClone(w);
    c.x?.forEach((x) => delete x.f);
    ouvrirRoutine(c, { j: [jourSemaine(d)], du: d < aujourdhui() ? aujourdhui() : d }, d);
  },
  ajout: (x) => {
    const d = estDate(x) ? x : aujourdhui(),
      r = (a, i, t, s) =>
        `<button data-a="${a}" data-x="${d}">${icone(i)}<span>${t}<small>${s}</small></span></button>`;
    edition = ouverte = null;
    dialogue.innerHTML = `<div class="dl"><button class="x" data-a="fermer">Fermer</button><h2>Ajouter</h2><p class="mut">${dateLisible(d).replace(/^./, (x) => x.toUpperCase())}</p><div class="li ico">${r('neuve', 'calendrier', 'Une séance', 'Une seule fois, ce jour-là')}${r('rneuve', 'sync', 'Une routine', 'Elle revient chaque semaine')}${r('nbut', 'but', 'Un objectif', 'Une course, un match, un cap')}${r('allimp', 'fichier', 'Une activité faite', 'Importer un fichier .tcx ou .gpx')}</div></div>`;
    if (!dialogue.open) dialogue.showModal();
    dialogue.scrollTop = 0;
  },
  nbut: (x) => ouvrirObjectif(''),
  allimp: () => {
    dialogue.close();
    ACTIONS.pg('activites');
  },
});
document.addEventListener('change', (e) => {
  const t = e.target,
    d = t.dataset;
  if (d.c === 'er' && edition?.r) edition.r[d.k] = d.k === 'n' ? +t.value : t.value;
  if (t.id === 'gk') {
    $('gsnl').hidden = t.value !== 'autre';
  }
});
