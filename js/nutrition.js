// Écran Nutrition : journal du jour, ajout d'un aliment (recherche, scan, photo, description), réglages.
let jourNut = jourRepas(),
  jourOuvert = jourNut, // journée en cours quand l'écran a été affiché
  ajoutNut = null, // fenêtre d'ajout : { m repas, e écran, a aliment, i index modifié, ... }
  brouillonNut = {},
  choixNut = [], // aliments affichés dans la liste, par position
  minuteurRecherche;
const kcalLisible = (v) => Math.round(v).toLocaleString('fr-FR'),
  alimentsDu = (d, m) => (repas[d] || []).filter((a) => a.m === m);
const ERREURS_NUT = {
  connexion: 'Ta session a expiré. Reconnecte-toi.',
  quota: "Tu as atteint la limite d'aide de l'IA pour aujourd'hui.",
  credit: "L'IA n'est plus disponible pour le moment.",
  charge: 'Trop de demandes en ce moment. Réessaie dans une minute.',
  reseau: 'Pas de connexion. Réessaie.',
  camera: "L'appareil photo n'est pas accessible. Autorise-le, ou tape le code sous les barres.",
};
const erreurNut = (e) => ERREURS_NUT[e?.code] || "Ça n'a pas marché. Réessaie.";

// L'appli restée ouverte la nuit doit se retrouver sur la bonne journée
function suivreJournee() {
  const j = jourRepas();
  if (j === jourOuvert) return false;
  jourNut = jourOuvert = j;
  return true;
}

/* --- données --- */
function noterRepas(d, l) {
  const avant = repas[d];
  if (l.length) repas[d] = l;
  else delete repas[d];
  ecrire([['n/' + d, l.length ? { r: l } : null]]).catch(() => {});
  afficher();
  return () => noterRepas(d, avant || []);
}
async function chargerTable() {
  if (tableAliments) return;
  const r = await fetch('/donnees/aliments.json');
  if (!r.ok) throw { code: 'reseau' };
  tableAliments = (await r.json()).map((x) => [...x, sansAccent(x[0])]);
}

/* --- écran du jour --- */
function jaugeBlocs(part) {
  const n = 16,
    pas = 340 / n,
    pleins = part <= 0 ? 0 : Math.max(1, Math.min(n, Math.round(part * n)));
  return `<svg class="jb" viewBox="0 0 345 34" aria-hidden="true">${[...Array(n)]
    .map(
      (_, i) =>
        `<g ${i < pleins ? '' : 'opacity=".17"'}>${bloc(1 + i * pas, 33, pas - 6, 25, 7, i / (n - 1))}</g>`,
    )
    .join('')}</svg>`;
}
const barreMacro = (nom, v, but, c) => {
  const n = v > 0 ? borner(Math.round((v / Math.max(1, but)) * 8), 1, 8) : 0;
  return `<div><span>${nom}</span><b>${v >= 0.5 ? `${Math.round(v)}<small> / ${but} g</small>` : `${but}<small> g</small>`}</b><i style="--c:${c}">${[...Array(8)].map((_, i) => `<u class="${i < n ? 'ok' : ''}"></u>`).join('')}</i></div>`;
};
function ligneAliment(a, attrs, droite = '') {
  const v = verifierAllergies(a);
  return `<div class="na"><button ${attrs}><span><b>${v?.niveau === 'oui' ? '<em class="ale">Allergène</em> ' : ''}${echapper(a.n)}</b><small>${[a.br && echapper(a.br), a.q ? `${nombreLisible(a.q)} ${a.u || 'g'}` : '', a.ia ? 'estimé' : ''].filter(Boolean).join(' · ')}</small></span><strong>${a.q ? kcalLisible(pour(a, 'k')) : a.k}<small> kcal${a.q ? '' : `<br>/100 ${a.u || 'g'}`}</small></strong></button>${droite}</div>`;
}
function carteRepas(m) {
  const l = alimentsDu(jourNut, m),
    hier = alimentsDu(ajouterJours(jourNut, -1), m);
  return `<section class="grp rep_"><div class="nt"><h3>${REPAS[m]}</h3>${l.length ? `<span>${kcalLisible(totalAliments(l).k)} kcal</span>` : ''}<button class="plusr" data-a="nplus" data-x="${m}" aria-label="Ajouter au ${REPAS[m].toLowerCase()}">${signe('plus')}</button></div>${l
    .map((a) => ligneAliment(a, `data-a="nmodif" data-x="${repas[jourNut].indexOf(a)}"`))
    .join(
      '',
    )}${!l.length && hier.length ? `<button class="hier" data-a="nhier" data-x="${m}">Reprendre hier : ${kcalLisible(totalAliments(hier).k)} kcal</button>` : ''}</section>`;
}
function vueNutrition() {
  if (!config.nut) return vueDebutNutrition();
  suivreJournee();
  const T = jourRepas(),
    O = objectifDuJour(jourNut),
    t = totalAliments(repas[jourNut] || []),
    reste = O.k - Math.round(t.k),
    ecart = ecartJours(aujourdhui(), jourNut),
    titre =
      { 0: "Aujourd'hui", '-1': 'Hier', 1: 'Demain' }[ecart] ||
      dateLisible(jourNut, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (x) =>
        x.toUpperCase(),
      ),
    S = [...Array(7)].map((_, i) => {
      const d = ajouterJours(jourNut > T ? jourNut : T, i - 6),
        k = Math.round(totalAliments(repas[d] || []).k);
      return { d, k, o: objectifDuJour(d).k };
    }),
    max = Math.max(1, ...S.map((x) => Math.max(x.k, x.o))),
    notes = S.filter((x) => x.k && x.d < T);
  return `<div class="nj"><button data-a="njour" data-x="${ajouterJours(jourNut, -1)}" aria-label="Jour précédent">${signe('gauche')}</button><h2>${titre}</h2><button data-a="njour" data-x="${ajouterJours(jourNut, 1)}" aria-label="Jour suivant">${signe('droite')}</button></div>
  <section class="nh"><button class="rond_" data-a="nobj" aria-label="Changer l'objectif, ${kcalLisible(Math.abs(reste))} ${reste >= 0 ? 'kcal restantes' : "kcal au-dessus de l'objectif"}">${anneauPart(t.k / O.k)}<b>${kcalLisible(Math.abs(reste))}</b><span>${reste >= 0 ? 'kcal restantes' : 'kcal au-dessus'}</span></button><button class="nobj" data-a="nobj">${t.k ? `${kcalLisible(t.k)} notées sur ${kcalLisible(O.k)}` : `Objectif du jour`}${O.plus ? `, dont ${kcalLisible(O.plus)} pour ton sport` : ''}${icone('crayon')}</button>
  <div class="mac">${barreMacro('Protéines', t.p, O.p, 'var(--run)')}${barreMacro('Glucides', t.g, O.g, 'var(--force)')}${barreMacro('Lipides', t.l, O.l, 'var(--acc)')}</div></section>
  <div class="mode">${boutonsAjout()}</div>
  ${Object.keys(REPAS).map(carteRepas).join('')}
  <section class="sec"><div class="tt"><h2>7 jours</h2>${notes.length ? `<span class="mut">${kcalLisible(notes.reduce((a, x) => a + x.k, 0) / notes.length)} kcal par jour noté</span>` : ''}</div><div class="sem nsem">${S.map(({ d, k, o }) => `<button data-a="njour" data-x="${d}" class="${d === jourNut ? 'on' : ''}" aria-label="${dateLisible(d)}, ${k ? kcalLisible(k) + ' kcal' : 'rien de noté'}, objectif ${kcalLisible(o)}"><small>${k ? kcalLisible(k) : ''}</small><div style="height:${(o / max) * 96}px"><i style="height:${k ? Math.max(6, (k / max) * 96) : 0}px"></i></div><span>${JOURS_COURTS[jourSemaine(d)]}</span></button>`).join('')}</div></section>
  ${cartePoids()}
  <button class="ajou" data-a="pg" data-x="nutri">Objectif et allergies</button>
  `;
}
const boutonsAjout = () =>
  `<button data-a="nscan">${icone('scan')}<span>Scanner</span></button><label for="frep" role="button" tabindex="0">${icone('photo')}<span>Photo</span></label><button data-a="ndecrire">${icone('crayon')}<span>Décrire</span></button><button data-a="nplus" data-x="">${icone('loupe')}<span>Chercher</span></button>`;

// Carte de l'accueil
function carteNutrition() {
  if (!config.nut) return '';
  const T = jourRepas(),
    O = objectifDuJour(T),
    k = totalAliments(repas[T] || []).k,
    r = O.k - Math.round(k);
  return `<button class="cn" data-a="nouvrir"><span><b>Nutrition${T === aujourdhui() ? '' : " d'hier"}</b><span><strong>${kcalLisible(Math.abs(r))}</strong> kcal ${r >= 0 ? 'restantes' : 'au-dessus'}</span></span>${jaugeBlocs(k / O.k)}</button>`;
}

/* --- objectif --- */
// Un chiffre à soi, tapé ou ajusté ; l'effet se lit en direct
let viseNut = null; // { k, comp }
function effetObjectif() {
  const N = config.nut,
    min = plancherKcal(N.sx),
    e = Math.round((viseNut.k - besoinRepos(config.p, N.sx)) / 10) * 10;
  if (!viseNut.k) return 'Tape ton objectif.';
  if (viseNut.k < min)
    return `Kaizen ne descend pas sous ${kcalLisible(min)} kcal. Plus bas, c'est à voir avec un médecin ou un diététicien.`;
  if (viseNut.k > 6000) return 'Le maximum est de 6 000 kcal.';
  if (Math.abs(e) < 100) return 'À peu près ce que tu dépenses un jour sans sport.';
  const t = `Environ ${kcalLisible(Math.abs(e))} kcal de ${e < 0 ? 'moins' : 'plus'} que ta dépense un jour sans sport.`;
  return e < -750 ? t + ' Ça fait beaucoup en pleine prépa : récupération et énergie vont en souffrir.' : t;
}
const objectifValide = () => viseNut.k >= plancherKcal(config.nut.sx) && viseNut.k <= 6000;
function dessinerCalories() {
  const N = config.nut,
    P = Object.keys(BUTS_POIDS)
      .filter((b) => b !== 'perdre' || pertePossible(config.p))
      .map((b) => [b, proposerObjectif(config.p, N.sx, b).base]),
    sport = objectifDuJour(jourNut).sport;
  dialogue.innerHTML = cadreAjout(
    'Ton objectif',
    `<div class="okc"><button data-a="nobjpas" data-x="-50" aria-label="50 kcal de moins">${signe('moins')}</button><label><input id="okcal" type="text" inputmode="numeric" maxlength="5" autocomplete="off" aria-label="Calories un jour sans sport" value="${viseNut.k || ''}"><span>kcal un jour sans sport</span></label><button data-a="nobjpas" data-x="50" aria-label="50 kcal de plus">${signe('plus')}</button></div><p id="oeffet" class="mut" role="status">${effetObjectif()}</p>
    <h3>Conseillé pour toi</h3><div class="tons">${P.map(([b, k]) => `<button data-a="nobjpris" data-x="${b}|${k}" class="${viseNut.k === k ? 'on' : ''}" aria-pressed="${viseNut.k === k}"><b>${kcalLisible(k)}</b><small>${BUTS_POIDS[b]}</small></button>`).join('')}</div>
    <h3>Ajouter les calories du sport</h3>${puces(Object.entries(COMPENSATIONS).map(([v, l]) => ['nobjcomp', v, l, +v === viseNut.comp]))}${viseNut.comp && sport ? `<p class="mut" style="margin-top:10px">Ce jour-là : ${kcalLisible(viseNut.k + Math.round((sport * viseNut.comp) / 1000) * 10)} kcal avec ton sport.</p>` : ''}`,
    `<button class="go" data-a="nobjok" ${objectifValide() ? '' : 'disabled'}>Enregistrer</button>`,
  );
  if (!dialogue.open) dialogue.showModal();
  $('okcal').oninput = (e) => {
    viseNut.k = +e.target.value.replace(/\D/g, '');
    $('oeffet').textContent = effetObjectif();
    dialogue.querySelector('[data-a=nobjok]').disabled = !objectifValide();
  };
}
Object.assign(ACTIONS, {
  nobj: () => {
    viseNut = { k: config.nut.base, comp: +config.nut.comp || 0 };
    dessinerCalories();
  },
  nobjpas: (d) => {
    viseNut.k = borner(viseNut.k + +d, plancherKcal(config.nut.sx), 6000);
    dessinerCalories();
  },
  nobjpris: (x) => {
    const [b, k] = x.split('|');
    Object.assign(viseNut, { but: b, k: +k });
    dessinerCalories();
  },
  nobjcomp: (v) => {
    viseNut.comp = +v;
    dessinerCalories();
  },
  nobjok: () => {
    if (!objectifValide()) return;
    const avant = { ...config.nut },
      { k, comp, but } = viseNut;
    dialogue.close();
    majConfig((c) => Object.assign(c.nut, { base: k, comp, ...(but && { but }) }));
    bulle(`Objectif : ${kcalLisible(k)} kcal`, () =>
      majConfig((c) => Object.assign(c.nut, { base: avant.base, comp: avant.comp, but: avant.but })),
    );
  },
});
const ligneCorps = (k, l, u) =>
  ligneSaisie(
    l,
    `<input id="p-${k}" class="vis" data-c="p" data-k="${k}" inputmode="decimal" placeholder="Ajouter" value="${echapper(config.p[k] ?? '')}">`,
    config.p[k] ? u : '',
  );
const pucesNut = (k, L, val) =>
  puces(Object.entries(L).map(([v, l]) => ['nreg', k + '|' + v, l, String(val) === v]));
function vueDebutNutrition() {
  const B = brouillonNut,
    ok = B.sx && B.but && config.p.poids && config.p.taille,
    P = ok ? proposerObjectif(config.p, B.sx, B.but) : null;
  return `<h2>Nutrition</h2><p class="mut" style="margin:6px 0 18px">Note tes repas en scannant, en photo ou en quelques mots. D'abord, ton objectif.</p>
  <div class="grp">${ligneCorps('poids', 'Poids', 'kg')}${ligneCorps('taille', 'Taille', 'cm')}${ligneCorps('an', 'Année de naissance', '')}</div>
  <h3>Pour le calcul</h3>${pucesNut('sx', { h: 'Homme', f: 'Femme' }, B.sx)}
  <h3>Ton but</h3>${pucesNut('but', BUTS_POIDS, B.but)}
  ${B.but === 'perdre' && !pertePossible(config.p) ? '<p class="mut" style="margin-top:12px">Avec ces données, Kaizen ne propose pas de perte de poids. Vois ça avec un médecin ou un diététicien.</p>' : ''}
  ${P ? `<div class="grp prop_"><span>Un jour sans sport</span><b class="big">${kcalLisible(P.base)} kcal</b><span>${P.prot} g de protéines. Tes séances s'ajoutent. Tu pourras tout changer.</span></div>` : ''}
  <div class="act" style="margin-top:20px"><button class="go gros" data-a="ncreer" ${ok ? '' : 'disabled'}>Commencer mon journal</button></div>`;
}
function pageNutri() {
  const N = config.nut;
  if (!N) return vueDebutNutrition();
  const P = proposerObjectif(config.p, N.sx, N.but),
    libres = N.al.filter((x) => !ALLERGENES[x]);
  return `<div class="grp"><button class="st obl" data-a="nobj"><span>Jour sans sport</span><b>${kcalLisible(N.base)} kcal</b>${signe('droite')}</button>${pasa('Protéines', N.prot + ' g', 'npas', 'prot|-5', 'prot|5')}</div>
  <h3>Ton but</h3>${pucesNut('but', BUTS_POIDS, N.but)}<p class="mut sm">Kaizen te conseille ${kcalLisible(P.base)} kcal et ${P.prot} g de protéines.${P.base !== N.base || P.prot !== N.prot ? ' <button class="nu sm" data-a="nconseil">Les prendre</button>' : ''}</p>
  <h3>Ajouter les calories du sport</h3>${pucesNut('comp', COMPENSATIONS, N.comp)}
  <h3>Allergies</h3><div class="mat">${[...Object.keys(ALLERGENES), ...libres].map((x) => `<button data-a="nal" data-x="${echapper(x)}" class="${N.al.includes(x) ? 'on' : ''}" aria-pressed="${N.al.includes(x)}">${echapper(majuscule(x))}</button>`).join('')}</div>
  <div class="grp seul">${ligneSaisie('Autre', '<input id="nalib" class="vis" data-c="nalib" maxlength="40" placeholder="Noisette, kiwi…">')}</div>
  <p class="mut sm">L'alerte dépend de ce que les bases connaissent. Une photo ou une description ne révèle pas les allergènes cachés : lis toujours l'étiquette.</p>`;
}

/* --- fenêtre d'ajout --- */
function ouvrirAjout(o) {
  edition = ouverte = null;
  if (!dialogue.open) suivreJournee();
  ajoutNut = { m: repasDuMoment(), e: 'liste', q: '', ...o };
  chargerTable().then(
    () => ajoutNut?.e === 'liste' && dessinerListe(),
    () => {},
  );
  dessinerAjout();
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = 0;
}
const cadreAjout = (titre, corps, pied = '', retour = false) =>
  `<div class="edt"><header><button data-a="${retour ? 'nretour' : 'fermer'}" aria-label="${retour ? 'Retour' : 'Fermer'}">${retour ? signe('gauche') : signe('x')}</button><h2>${titre}</h2></header><div class="edc">${corps}</div>${pied ? `<footer class="act">${pied}</footer>` : ''}</div>`;
const choixRepas = () =>
  `<div class="quatre">${[
    ['matin', 'Matin'],
    ['midi', 'Midi'],
    ['encas', 'Collation'],
    ['soir', 'Soir'],
  ]
    .map(
      ([k, l]) =>
        `<button data-a="nrepas" data-x="${k}" class="${ajoutNut.m === k ? 'on' : ''}" aria-pressed="${ajoutNut.m === k}">${l}</button>`,
    )
    .join('')}</div>`;
function dessinerAjout() {
  const A = ajoutNut;
  if (A.e !== 'scan') arreterCamera();
  dialogue.innerHTML = {
    liste: () =>
      cadreAjout(
        'Ajouter',
        `${choixRepas()}<label class="rech">${icone('loupe')}<input id="nq" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" maxlength="80" placeholder="Riz, skyr, Prince…" aria-label="Chercher un aliment" value="${echapper(A.q)}"></label><div class="mode trois">${boutonsAjout().split('<button data-a="nplus"')[0]}</div><div id="nl"></div>`,
      ),
    scan: () =>
      cadreAjout(
        'Scanner',
        `<div class="cam"><video id="ncam" playsinline muted></video><div class="vis_"><i></i></div></div><p class="mut" id="nsc" role="status" style="text-align:center;margin-top:12px">Place le code-barres dans le cadre.</p><div class="grp seul">${ligneSaisie('Taper le code', '<input id="ncode" class="vis" data-c="ncode" inputmode="numeric" maxlength="14" placeholder="13 chiffres">')}</div>`,
        '',
        true,
      ),
    detail: () => ecranDetail(A),
    creer: () => ecranCreer(A),
    ia: () => ecranIA(A),
  }[A.e]();
  if (A.e === 'liste') dessinerListe();
  if (A.e === 'scan')
    demarrerCamera($('ncam'), codeTrouve).catch((e) => {
      if (ajoutNut?.e !== 'scan') return;
      $('nsc').textContent = erreurNut(ERREURS_NUT[e?.code] ? e : { code: 'camera' });
      dialogue.querySelector('.cam').hidden = true;
    });
}
function dessinerListe() {
  const A = ajoutNut,
    z = $('nl');
  if (!z) return;
  const q = sansAccent(A.q),
    H = habitudes(A.m, q ? 60 : 14).filter(
      (a) => !q || q.split(' ').every((m) => sansAccent(a.n + ' ' + (a.br || '')).includes(m)),
    ),
    B = q.length > 1 ? chercherTable(A.q, 14) : [],
    M = q.length > 2 && A.marques?.q === A.q ? A.marques.l : [];
  choixNut = [...H, ...B, ...M];
  let i = 0;
  const bloc_ = (titre, l, vite) =>
    l.length
      ? `<h3>${titre}</h3><div class="grp rep_">${l
          .map((a) => {
            const n = i++;
            return ligneAliment(
              a,
              `data-a="nchoix" data-x="${n}"`,
              vite
                ? `<button class="plusr" data-a="nvite" data-x="${n}" aria-label="Ajouter ${echapper(a.n)} tel quel">${signe('plus')}</button>`
                : '',
            );
          })
          .join('')}</div>`
      : '';
  z.innerHTML = `${bloc_(q ? 'Déjà notés' : 'Tes habitudes', H, true)}${bloc_('Aliments de base', B)}${bloc_('Produits de marque', M)}${
    A.cherche
      ? '<p class="mut" role="status" style="margin-top:18px">Je cherche les produits de marque…</p>'
      : ''
  }${A.errM ? `<p class="et ko" style="margin-top:14px">${echapper(A.errM)}</p>` : ''}${!q && !H.length ? '<p class="mut" style="margin-top:22px">Cherche un aliment, ou scanne un produit. Ce que tu notes souvent apparaîtra ici.</p>' : ''}${q.length > 1 ? '<button class="ajou" data-a="nneuf">Créer cet aliment</button>' : ''}`;
}
async function chercherMarques() {
  const A = ajoutNut,
    q = A?.q.trim();
  if (!A || sansAccent(q).length < 3) return;
  A.cherche = true;
  A.errM = '';
  dessinerListe();
  try {
    const { l } = await CRETE.api('/api/aliments?' + new URLSearchParams({ q }));
    if (ajoutNut !== A || A.q.trim() !== q) return;
    A.marques = { q: A.q, l };
  } catch (e) {
    if (ajoutNut !== A || A.q.trim() !== q) return;
    A.errM = 'Produits de marque indisponibles. ' + erreurNut(e);
  }
  A.cherche = false;
  if (A.e === 'liste') dessinerListe();
}
async function codeTrouve(code) {
  const A = ajoutNut;
  if (!A) return;
  if ($('nsc')) $('nsc').textContent = 'Code lu, je cherche le produit…';
  // Un produit déjà noté s'ouvre sans attendre le réseau
  const connu = Object.values(repas)
    .flat()
    .findLast?.((a) => a.c === code);
  try {
    const { l } = await CRETE.api('/api/aliments?code=' + code);
    if (ajoutNut !== A) return;
    const x = l[0];
    if (x.k === null || !x.n)
      return ouvrirCreation(
        { ...x, c: code },
        "Ce produit est connu, mais il manque des valeurs. Complète avec l'étiquette.",
      );
    choisirAliment({ ...x, q: connu?.q });
  } catch (e) {
    if (ajoutNut !== A) return;
    if (connu) return choisirAliment(connu);
    if (e.code === 'inconnu')
      return ouvrirCreation(
        { c: code },
        "Produit inconnu. Recopie l'étiquette, il sera retenu pour la prochaine fois.",
      );
    A.e = 'liste';
    A.errM = erreurNut(e);
    dessinerAjout();
  }
}
function choisirAliment(x) {
  Object.assign(ajoutNut, { e: 'detail', a: { ...x, q: x.q || portionsDe(x)[0]?.[1] || 100 }, i: null });
  dessinerAjout();
  dialogue.scrollTop = 0;
}
const VALEURS = [
  ['k', 'Calories', 'kcal'],
  ['p', 'Protéines', 'g'],
  ['g', 'Glucides', 'g'],
  ['l', 'Lipides', 'g'],
  ['f', 'Fibres', 'g'],
];
const valeursPour = (a) =>
  VALEURS.map(([k, l]) =>
    k === 'k'
      ? `<div class="vkc"><b>${kcalLisible(pour(a, k))}</b><span>kcal</span></div>`
      : `<div><b>${nombreLisible(Math.round(pour(a, k) * 10) / 10)} g</b><span>${l}</span></div>`,
  ).join('');
function ecranDetail({ a, i, m }) {
  const v = verifierAllergies(a),
    alerte =
      v &&
      {
        oui: `<p class="alerte" role="alert"><b>Contient : ${echapper(v.quoi.join(', '))}</b>Tu as signalé cette allergie. Vérifie l'étiquette.</p>`,
        traces: `<p class="alerte moy" role="alert"><b>Traces possibles : ${echapper(v.quoi.join(', '))}</b>Vérifie l'étiquette.</p>`,
        inconnu: `<p class="alerte moy"><b>Allergènes non renseignés</b>Lis l'étiquette avant d'en manger.</p>`,
      }[v.niveau];
  return cadreAjout(
    i == null ? 'Quantité' : 'Modifier',
    `<h2 class="nn">${echapper(a.n)}</h2><p class="mut">${[a.br && echapper(a.br), `${a.k} kcal pour 100 ${a.u || 'g'}`, a.ia && "estimé par l'IA"].filter(Boolean).join(' · ')}</p>${alerte || ''}
    <div class="dur"><button data-a="nq" data-x="-10" aria-label="10 de moins">${signe('moins')}</button><label><input id="nqt" type="text" inputmode="decimal" value="${nombreLisible(a.q)}" maxlength="6" style="width:${String(a.q).length * 1.05}ch" aria-label="Quantité"><span>${a.u || 'g'}</span></label><button data-a="nq" data-x="10" aria-label="10 de plus">${signe('plus')}</button></div>
    <div id="npo">${puces(portionsDe(a).map(([t, q]) => ['nport', q, t, +a.q === q]))}</div>
    <div class="grp val" id="nval">${valeursPour(a)}</div>
    <h3>Repas${nomJourNut()}</h3>${choixRepas()}${i == null ? '' : '<button class="sup" data-a="nsup">Retirer du journal</button>'}`,
    `<button class="go gros" data-a="ngarder">${i == null ? 'Ajouter au ' + REPAS[m].toLowerCase() : 'Enregistrer'}</button>`.replace(
      'au collation',
      'à la collation',
    ),
    i == null,
  );
}
function ouvrirCreation(x, note = '') {
  Object.assign(ajoutNut, { e: 'creer', a: { u: 'g', ...x }, note, err: '' });
  dessinerAjout();
}
const ecranCreer = ({ a, note, err }) =>
  cadreAjout(
    'Créer un aliment',
    `${note ? `<p style="margin-bottom:14px">${echapper(note)}</p>` : ''}<label class="champ">Nom<input id="nc-n" maxlength="110" value="${echapper(a.n || '')}" placeholder="Compote maison"></label><h3>Pour 100 g</h3><div class="grp">${VALEURS.map(([k, l, u]) => ligneSaisie(l, `<input id="nc-${k}" class="vis" inputmode="decimal" maxlength="6" placeholder="${k === 'k' ? 'Obligatoire' : '0'}" value="${a[k] || ''}">`, u)).join('')}</div><p class="et ko" role="alert">${echapper(err || '')}</p>`,
    '<button class="go gros" data-a="ncree">Continuer</button>',
    true,
  );
function ecranIA({ txt, img, l, note, att, err }) {
  if (l)
    return cadreAjout(
      'Vérifie',
      `${choixRepas()}<p class="mut" style="margin:14px 0 12px">Estimation de l'IA. Ajuste les quantités si besoin.${note ? ' ' + echapper(note) : ''}</p>${l
        .map((a, i) => {
          const v = verifierAllergies(a);
          return `<div class="xe ia_"><div><b>${v ? '<em class="ale">Allergène</em> ' : ''}${echapper(a.n)}</b><span>${kcalLisible(pour(a, 'k'))} kcal, ${Math.round(pour(a, 'p'))} g de protéines</span></div><button class="mini" data-a="niax" data-x="${i}" aria-label="Retirer ${echapper(a.n)}">${signe('x')}</button><div class="stq"><button data-a="niaq" data-x="${i}|-10" aria-label="Moins">${signe('moins')}</button><b>${nombreLisible(a.q)} g</b><button data-a="niaq" data-x="${i}|10" aria-label="Plus">${signe('plus')}</button></div></div>`;
        })
        .join(
          '',
        )}${config.nut.al.length ? '<p class="mut sm">Une estimation ne détecte pas les allergènes cachés.</p>' : ''}`,
      `<button class="go gros" data-a="niaok" ${l.length ? '' : 'disabled'}>Ajouter, ${kcalLisible(totalAliments(l).k)} kcal</button>`,
      true,
    );
  return cadreAjout(
    img ? 'Photo du repas' : 'Décrire',
    `${img ? `<img class="phr" src="${img}" alt="Ton repas">` : ''}<textarea id="niat" class="libre" maxlength="1500" aria-label="Description du repas" placeholder="${img ? 'Une précision ? (facultatif)' : '150 g de riz, 2 œufs, une compote'}" ${att ? 'disabled' : ''}>${echapper(txt || '')}</textarea>${err ? `<p class="et ko" role="alert" style="margin-top:12px">${echapper(err)}</p>` : ''}`,
    `<button class="go gros" data-a="nia" ${att ? 'disabled' : ''}>${att ? 'Kaizen regarde…' : 'Estimer'}</button>`,
    true,
  );
}
async function estimerRepas() {
  const A = ajoutNut;
  A.txt = $('niat')?.value.trim() ?? A.txt;
  if (!A.txt && !A.img) {
    A.err = 'Décris ton repas en quelques mots.';
    return dessinerAjout();
  }
  Object.assign(A, { att: true, err: '' });
  dessinerAjout();
  try {
    const r = await CRETE.api('/api/repas', { texte: A.txt || '', image: A.img || '' });
    if (ajoutNut !== A) return;
    A.l = r.aliments.map((x) => normaliserAliment({ ...x, ia: 1 })).filter((a) => a.n && a.q);
    A.note = r.note;
    if (!A.l.length) {
      A.err = r.note || "Je n'ai rien reconnu. Décris ton repas avec des mots.";
      A.l = null;
    }
  } catch (e) {
    if (ajoutNut !== A) return;
    A.err = erreurNut(e);
  }
  A.att = false;
  dessinerAjout();
}
function majQuantite(q, saisie) {
  const a = ajoutNut.a;
  a.q = Math.round(borner(q || 0, 0, 5000) * 10) / 10;
  $('nval').innerHTML = valeursPour(a);
  if (!saisie) $('nqt').value = nombreLisible(a.q);
  $('nqt').style.width = Math.max(1, $('nqt').value.length) * 1.05 + 'ch';
  document.querySelectorAll('[data-a=nport]').forEach((b) => b.classList.toggle('on', +b.dataset.x === a.q));
}
const nomJourNut = () =>
  jourNut === aujourdhui() ? '' : ', ' + dateLisible(jourNut, { weekday: 'long', day: 'numeric' });

document.addEventListener('input', (e) => {
  const t = e.target;
  if (!ajoutNut) return;
  if (t.id === 'nq') {
    Object.assign(ajoutNut, { q: t.value, cherche: false, errM: '' });
    dessinerListe();
    clearTimeout(minuteurRecherche);
    minuteurRecherche = setTimeout(chercherMarques, 550);
  } else if (t.id === 'nqt') majQuantite(+t.value.replace(',', '.'), true);
  else if (t.id === 'niat') ajoutNut.txt = t.value;
  else if (t.id === 'ncode' && /^\d{13}$/.test(t.value.trim())) codeTrouve(t.value.trim());
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.id === 'ncode' && /^\d{8,14}$/.test(t.value.trim()) && t.value.trim().length !== 13)
    codeTrouve(t.value.trim());
  if (t.id === 'nalib' && t.value.trim()) {
    const v = t.value.trim().toLowerCase();
    t.value = '';
    if (!config.nut.al.includes(v)) majConfig((c) => c.nut.al.push(v));
  }
  if (t.id === 'frep' && t.files[0]) {
    const f = t.files[0];
    t.value = '';
    try {
      const im = await createImageBitmap(f),
        k = Math.min(1, 1024 / Math.max(im.width, im.height)),
        c = document.createElement('canvas');
      c.width = im.width * k;
      c.height = im.height * k;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      ouvrirAjout({ ...(ajoutNut ? { m: ajoutNut.m } : {}), e: 'ia', img: c.toDataURL('image/jpeg', 0.75) });
    } catch {
      bulle("Cette photo ne s'ouvre pas. Essaie avec une autre.");
    }
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && camera) {
    ajoutNut.e = 'liste';
    dessinerAjout();
  }
  if (!document.hidden && !dialogue.open && vue === 'nutrition' && suivreJournee()) afficher();
});
$('dlg')?.addEventListener('close', () => {
  if ($('dlg').open) return;
  arreterCamera();
  ajoutNut = null;
});

Object.assign(ACTIONS, {
  nouvrir: () => {
    jourNut = jourRepas();
    allerA('nutrition');
  },
  njour: (d) => {
    jourNut = d;
    afficher();
  },
  nplus: (m) => ouvrirAjout(m ? { m } : {}),
  nscan: () => ouvrirAjout({ ...(ajoutNut ? { m: ajoutNut.m } : {}), e: 'scan' }),
  ndecrire: () => {
    ouvrirAjout({ ...(ajoutNut ? { m: ajoutNut.m } : {}), e: 'ia', txt: '' });
    $('niat').focus();
  },
  nretour: () => {
    if (ajoutNut.e === 'ia' && ajoutNut.l) ajoutNut.l = null;
    else ajoutNut.e = 'liste';
    dessinerAjout();
  },
  nrepas: (m) => {
    ajoutNut.m = m;
    if (ajoutNut.e === 'liste') {
      document
        .querySelectorAll('[data-a=nrepas]')
        .forEach((b) => b.classList.toggle('on', b.dataset.x === m));
      dessinerListe();
    } else dessinerAjout();
  },
  nchoix: (i) => choisirAliment(choixNut[i]),
  nvite: (i) => {
    const a = normaliserAliment({ ...choixNut[i], m: ajoutNut.m }),
      annuler = noterRepas(jourNut, [...(repas[jourNut] || []), a]);
    dialogue.close();
    bulle(`${a.n} ajouté${nomJourNut()}`, annuler);
  },
  nneuf: () => ouvrirCreation({ n: ajoutNut.q.trim() }),
  ncree: () => {
    const v = (k) => $('nc-' + k).value.trim(),
      x = { ...ajoutNut.a, n: v('n') };
    for (const [k] of VALEURS) x[k] = +v(k).replace(',', '.') || 0;
    if (!x.n || v('k') === '') {
      ouvrirCreation(x, ajoutNut.note);
      ajoutNut.err = 'Il faut au moins un nom et les calories.';
      return dessinerAjout();
    }
    if (x.p + x.g + x.l + x.f > 105 || x.k > 900) {
      ajoutNut.a = x;
      ajoutNut.err =
        'Ces valeurs dépassent ce qui est possible pour 100 g. Vérifie la colonne de l’étiquette.';
      return dessinerAjout();
    }
    choisirAliment(normaliserAliment({ ...x, q: 0 }));
  },
  nq: (d) => majQuantite(ajoutNut.a.q + +d),
  nport: (q) => majQuantite(+q),
  ngarder: () => {
    const { a, i, m } = ajoutNut;
    if (!a.q) return $('nqt').focus();
    const x = normaliserAliment({ ...a, m }),
      l = [...(repas[jourNut] || [])];
    if (i == null) l.push(x);
    else l[i] = x;
    const annuler = noterRepas(jourNut, l);
    dialogue.close();
    if (i == null) bulle(`${x.n} ajouté${nomJourNut()}`, annuler);
  },
  nmodif: (i) => {
    const a = repas[jourNut][i];
    ouvrirAjout({ e: 'detail', a: { ...a }, i: +i, m: a.m });
  },
  nsup: () => {
    const a = repas[jourNut][ajoutNut.i],
      annuler = noterRepas(
        jourNut,
        repas[jourNut].filter((_, k) => k !== ajoutNut.i),
      );
    dialogue.close();
    bulle(`${a.n} retiré`, annuler);
  },
  nhier: (m) => {
    const l = alimentsDu(ajouterJours(jourNut, -1), m).map((a) => ({ ...a }));
    bulle('Repas repris', noterRepas(jourNut, [...(repas[jourNut] || []), ...l]));
  },
  nia: estimerRepas,
  niaq: (x) => {
    const [i, d] = x.split('|').map(Number),
      a = ajoutNut.l[i];
    a.q = borner(a.q + d, 5, 3000);
    dessinerAjout();
  },
  niax: (i) => {
    ajoutNut.l.splice(+i, 1);
    dessinerAjout();
  },
  niaok: () => {
    const { l, m } = ajoutNut,
      annuler = noterRepas(jourNut, [...(repas[jourNut] || []), ...l.map((a) => ({ ...a, m }))]);
    dialogue.close();
    bulle(
      `${l.length} aliment${l.length > 1 ? 's' : ''} ajouté${l.length > 1 ? 's' : ''}${nomJourNut()}`,
      annuler,
    );
  },
  nreg: (x) => {
    const [k, v] = x.split('|');
    if (!config.nut) {
      brouillonNut[k] = v;
      return afficher();
    }
    majConfig((c) => (c.nut[k] = k === 'comp' ? +v : v));
  },
  ncreer: () =>
    majConfig((c) => {
      const { sx, but } = brouillonNut;
      c.nut = {
        sx,
        but: but === 'perdre' && !pertePossible(c.p) ? 'garder' : but,
        comp: 100,
        al: [],
        ...proposerObjectif(c.p, sx, but),
      };
    }),
  npas: (x) => {
    const [k, d] = x.split('|');
    majConfig(
      (c) =>
        (c.nut[k] =
          k === 'base'
            ? borner(c.nut.base + +d, plancherKcal(c.nut.sx), 6000)
            : borner(c.nut.prot + +d, 40, 300)),
    );
  },
  nconseil: () => majConfig((c) => Object.assign(c.nut, proposerObjectif(c.p, c.nut.sx, c.nut.but))),
  nal: (x) =>
    majConfig((c) => (c.nut.al = c.nut.al.includes(x) ? c.nut.al.filter((y) => y !== x) : [...c.nut.al, x])),
});
