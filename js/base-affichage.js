// Icônes, petits composants et outils communs à toutes les vues.
const ICONES = {
  nutrition:
    '<path d="M12 7c-2-2-7-1.500-7 4.500C5 16 8 21 10 21c1 0 1.300-.6 2-.6s1 .6 2 .6c2 0 5-5 5-9.500C19 5.500 14 5 12 7zM12 7c0-2.500 1-4 3-4.500"/>',
  scan: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M14 9v6M16.500 9v6"/>',
  photo: '<path d="M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.200 3.200 0 1 0 .01 0"/>',
  crayon: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  balance: '<path d="M4 4h16v16H4zM7.500 11a4.500 4.500 0 0 1 9 0zM12 11l1.500-2.500"/>',
  marches: '<path d="M4 20v-4.500h5.300V11h5.300V6.500H20V20z"/>',
  liste: '<path d="M4 6.500h16M4 12h16M4 17.500h10"/>',
  cadran: '<path d="M12 4a8 8 0 1 0 .01 0M12 8v4l2.500 2.500"/>',
  bocal:
    '<path d="M7 3.500h10v3H7zM8 6.500c0 2-3 2.500-3 5.500v6.500a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V12c0-3-3-3.500-3-5.500M8.500 16.500h3M13 16.500h2.500M10.500 13h3"/>',
  chrono: '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 13.500V9.500M9.500 3h5M12 3v3"/>',
  cloche: '<path d="M12 4a6 6 0 0 0-6 6c0 5-2 6-2 7h16c0-1-2-2-2-7a6 6 0 0 0-6-6zM10 20.500h4"/>',
  alerte: '<path d="M12 4 2.500 20h19zM12 10v4.500M12 17.300v.2"/>',
  lieu: '<path d="M12 21c5-5 7-8 7-11a7 7 0 0 0-14 0c0 3 2 6 7 11zM12 7.500a2.500 2.500 0 1 0 .01 0"/>',
  coeur:
    '<path d="M12 20C5 15 3 12 3 8.500a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1C21 12 19 15 12 20z"/>',
  point: '<path d="M5 12.500l4.500 4.500L19 7"/>',
  coche: '<path d="M5 12.500l4.500 4.500L19 7"/>',
  retour: '<path d="M9 6 4 11l5 5M4 11h10a5 5 0 0 1 0 10h-2"/>',
  copier: '<path d="M8 8h12v12H8zM16 8V4H4v12h4"/>',
  corbeille: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  loupe: '<path d="M11 5a6 6 0 1 0 .01 0M15.500 15.500 20 20"/>',
  run: '<path d="M14 5a1.6 1.6 0 1 0 .01 0M5 12l4-3 4 1 2 3h4M13 10l-3 5 4 3v4M10 15l-2 3H4"/>',
  bike: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5 9 9h6l3.500 7.500M9 9l3 7.500 3-7.500M14 6h2.500"/>',
  swim: '<path d="M3 18c2 0 2-1.500 4.500-1.500S10 18 12 18s2-1.500 4.500-1.500S19 18 21 18M4 13l6-5 4 5M17.500 9.500a1.700 1.700 0 1 0 .01 0"/>',
  force: '<path d="M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10"/>',
  autre: '<path d="M13 3 5 14h6l-1 7 9-12h-6z"/>',
  comp: '<path d="M6 21V4h12l-3 4 3 4H6"/>',
  repos: '<path d="M19 14A8 8 0 0 1 10 5a8 8 0 1 0 9 9z"/>',
  jour: '<path d="M4 11l8-7 8 7v9h-5.500v-5.500h-5V20H4z"/>',
  calendrier: '<path d="M4 6h16v14H4zM4 11h16M8 3v4M16 3v4"/>',
  forme: '<path d="M4 18 9 11l4 4 7-10"/>',
  prepa: '<path d="M6 21V4h12l-3 4 3 4H6"/>',
  coach: '<path d="M4 5h16v11h-9l-5 4v-4H4z"/>',
  sync: '<path d="M20 11A8 8 0 0 0 6 6.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.500l2-2.500M20 20v-5h-5"/>',
  reglages:
    '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.700"/><circle cx="8" cy="17" r="2.700"/>',
};
// Décalage du dessin par rapport au centre de son carré : on le compense pour que tout tombe juste
const DECALAGES = {
  nutrition: [0, -0.25],
  crayon: [-0.5, 0.5],
  marches: [0, 1.25],
  coeur: [0, 0.43],
  retour: [-0.5, 1.5],
  loupe: [0.5, 0.5],
  run: [-0.5, 1.5],
  bike: [0, 1],
  swim: [0, 1],
  comp: [0, 0.5],
  prepa: [0, 0.5],
  repos: [-0.96, 0.96],
  calendrier: [0, -0.5],
  forme: [0, -0.5],
  coach: [0, 0.5],
  raquette: [0, -0.25],
  poing: [0, 0.5],
  mont: [0, 0.5],
  calme: [0, -1.2],
  profil: [0, 0.5],
  cle: [0, -1],
};
// Croix, flèches, plus et moins : de vrais dessins, un caractère de texte n'est jamais centré
const SIGNES = {
  x: 'M6.500 6.500l11 11M17.500 6.500l-11 11',
  gauche: 'M15.250 5.500 8.750 12l6.500 6.500',
  droite: 'M8.750 5.500l6.500 6.500-6.500 6.500',
  plus: 'M12 5v14M5 12h14',
  moins: 'M5 12h14',
  coche: 'M5 12.250l4.500 4.500L19 7.250',
};
const signe = (k) =>
    `<svg class="i sg" viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGNES[k]}"/></svg>`,
  icone = (k) =>
    `<svg class="i" viewBox="${(DECALAGES[k] || [0, 0]).join(' ')} 24 24" aria-hidden="true">${ICONES[k]}</svg>`,
  $ = (i) => document.getElementById(i),
  ONGLETS = {
    jour: 'Accueil',
    calendrier: 'Calendrier',
    nutrition: 'Nutrition',
    prepa: 'Plan',
    forme: 'Progrès',
    coach: 'Coach',
  };
let vue = 'jour',
  mois = aujourdhui(),
  edition = null,
  ouverte = null,
  saisie = '',
  mot = null,
  periodePrepa = ['', 0], // début, nombre de semaines (0 : jusqu'à l'objectif)
  reecriture = false,
  objectifEdite = null,
  detailsOuverts = {},
  plan = 'prepa';
const memoireLocale = {
  g: (k) => {
    try {
      return JSON.parse(localStorage.getItem('crete-' + k));
    } catch {
      return null;
    }
  },
  s: (k, v) => {
    try {
      localStorage.setItem('crete-' + k, JSON.stringify(v));
    } catch {}
  },
};
const styleSport = (s) => `--c:var(--${s})`;
function bandeauInfo(t) {
  const e = $('info');
  e.hidden = !t;
  e.firstElementChild.textContent = t;
}
let minuteurBulle, laBulle;
function bulle(t, f) {
  const b = (laBulle ??= $('bul')),
    d = $('dlg');
  // Une fenêtre ouverte passe devant la page et la bloque : le message doit être dedans
  (d.open ? d : document.body).append(b);
  d.onclose = () => document.body.append(b);
  b.innerHTML = petitAnneau();
  b.append(t);
  if (f) {
    const x = document.createElement('button');
    x.textContent = 'Annuler';
    x.onclick = () => {
      b.hidden = true;
      f();
    };
    b.append(x);
  }
  b.hidden = false;
  clearTimeout(minuteurBulle);
  minuteurBulle = setTimeout(() => (b.hidden = true), f ? 9000 : 4500);
}
const allerEnBas = () => requestAnimationFrame(() => scrollTo(0, document.documentElement.scrollHeight)),
  enBas = () => document.documentElement.scrollHeight - innerHeight - scrollY < 140;

function profilSeance(w, h = 72) {
  if (!w.e?.length) return '';
  const B = [];
  for (const e of w.e)
    for (let i = 0; i < e.r; i++) {
      B.push([e.m, e.p]);
      if (e.rm) B.push([e.rm, e.rp]);
    }
  return `<div class="prof" style="height:${h}px" aria-hidden="true">${B.map(([m, p]) => `<i style="flex:${m} 1 0;height:${borner(p / 1.25, 8, 100)}%;background:var(--z${zoneDe(w.s, p)})"></i>`).join('')}</div>`;
}
const badgeSport = (x) => {
  const w = typeof x === 'string' ? { s: x } : x;
  return `<span class="sp" style="${styleSport(w.s)}">${icone(iconeSport(w))}${echapper(nomSport(w))}${w.rt ? `<span class="ri" title="Routine">${icone('sync')}</span>` : ''}</span>`;
};
function carteSeance(w) {
  const [c, l] = etatSeance(w),
    k = kmEstimes(w),
    f = realise(w);
  return `<button class="se" data-a="ouvrir" data-x="${echapper(w.id)}"><span class="tt" style="margin:0">${badgeSport(w)}<span class="et ${c}" style="margin-left:auto">${l}</span></span><h3>${echapper(w.t)}</h3><span class="met">${w.h && !f ? `<span><b>${w.h}</b></span>` : ''}<span>${f ? `<b>${dureeLisible(f.m)}</b> sur ${dureeLisible(minutesSeance(w))} prévues` : `<b>${dureeLisible(minutesSeance(w))}</b>`}</span>${k && !f ? `<span>≈ <b>${k.toFixed(k < 3 ? 1 : 0).replace('.', ',')} km</b></span>` : ''}<span>charge <b>${Math.round(f ? f.t : chargePrevue(w))}</b></span></span>${profilSeance(w)}${w.x && !f ? `<span class="mut sm" style="display:block;margin-top:8px">${w.x.map((x) => EXERCICES[x.e].n).join(', ')}</span>` : ''}</button>`;
}
const carteActivite = (a) =>
  `<button class="se" data-a="acte" data-x="${echapper(a.id)}">${badgeSport(a)}<h3>${echapper(a.t)}</h3><span class="met"><span><b>${dureeLisible(a.m)}</b></span>${a.km ? `<span><b>${String(a.km).replace('.', ',')} km</b></span>` : ''}<span>charge <b>${Math.round(chargeActivite(a))}</b></span>${a.hr ? `<span>FC moy <b>${a.hr}</b></span>` : ''}</span></button>`;
