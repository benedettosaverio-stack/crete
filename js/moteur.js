// Données, calculs de charge et périodisation. Aucun affichage ici.
const SPORTS_BASE = {
  run: 'Course',
  bike: 'Vélo',
  swim: 'Natation',
  force: 'Muscu',
  autre: 'Autre sport',
  comp: 'Compétition',
  repos: 'Repos',
};
const JOURS_COURTS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
  JOURS_LONGS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const TYPES_OBJECTIF = {
    semi: 'Semi-marathon',
    marathon: 'Marathon',
    '10k': '5 ou 10 km',
    70.3: 'Triathlon 70.3',
    ironman: 'Ironman',
    olympique: 'Triathlon olympique',
    sprint: 'Triathlon sprint',
    hyrox: 'HYROX',
    velo: 'Cyclosportive',
    trail: 'Trail',
    force: 'Prise de force',
    muscle: 'Prise de muscle',
    autre: 'Autre sport',
    forme: 'Forme générale',
  },
  OBJECTIFS_SANS_COURSE = ['forme', 'force', 'muscle'];
const deuxChiffres = (n) => String(n).padStart(2, '0'),
  versDate = (s) => new Date(s + 'T12:00:00'),
  versCle = (d) => d.getFullYear() + '-' + deuxChiffres(d.getMonth() + 1) + '-' + deuxChiffres(d.getDate());
const ajouterJours = (s, n) => {
    const d = versDate(s);
    d.setDate(d.getDate() + n);
    return versCle(d);
  },
  aujourdhui = () => versCle(new Date()),
  jourSemaine = (s) => (versDate(s).getDay() + 6) % 7,
  lundi = (s) => ajouterJours(s, -jourSemaine(s)),
  ecartJours = (a, b) => Math.round((versDate(b) - versDate(a)) / 864e5);
const estDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(versDate(s)) && versCle(versDate(s)) === s;
// Préparer un format de date coûte cher : chacun n'est construit qu'une fois
const FORMATS_DATE = new Map();
const dateLisible = (s, o = { weekday: 'long', day: 'numeric', month: 'long' }) => {
  const cle = Object.entries(o).join();
  let f = FORMATS_DATE.get(cle);
  if (!f) FORMATS_DATE.set(cle, (f = new Intl.DateTimeFormat('fr-FR', o)));
  return f.format(versDate(s));
};
const majuscule = (t) => t.replace(/^./, (x) => x.toUpperCase());
const echapper = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const dureeLisible = (m) => {
  m = Math.round(m || 0);
  return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + deuxChiffres(m % 60) : '');
};
const allure = (s) => {
    s = Math.round(s);
    return Math.floor(s / 60) + ':' + deuxChiffres(s % 60);
  },
  borner = (x, a, b) => Math.min(b, Math.max(a, +x || 0)),
  nouvelId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const CONFIG_DEFAUT = {
  p: {
    nom: '',
    ltR: 170,
    ltB: 162,
    max: 190,
    rep: 60,
    pace: 330,
    ftp: 200,
    css: 130,
    poids: '',
    zr: [105, 134, 150, 158, 167],
    zb: [95, 118, 142, 154, 167],
  },
  defaut: true,
  goals: [],
  dispo: [
    { m: 0, s: [] },
    { m: 60, s: ['run'] },
    { m: 45, s: ['force'] },
    { m: 60, s: ['run'] },
    { m: 0, s: [] },
    { m: 90, s: ['swim', 'bike'] },
    { m: 120, s: ['run', 'bike'] },
  ],
  gen: { now: 4, max: 7, cyc: 3, force: 1, niveau: 'intermédiaire', mat: '', notes: '' },
  maj: '',
};
let config = structuredClone(CONFIG_DEFAUT),
  seances = {},
  activites = {},
  pret = false,
  db = null,
  racine = '';
const cheminDoc = (k) => (k === 'cfg/main' ? racine : racine + '/' + (k === 'chat/main' ? 'x/chat' : k)); // espace privé de la personne connectée

/* --- séances : une étape = {n nom, r répétitions, m minutes, p % du seuil, rm récup min, rp récup %} --- */
const normaliserEtape = (e) => ({
  n: String(e.n || '').slice(0, 90),
  r: Math.round(borner(e.r || 1, 1, 40)),
  m: borner(e.m, 0, 600),
  p: borner(e.p, 0, 180),
  rm: borner(e.rm, 0, 60),
  rp: borner(e.rp, 0, 120),
});
const minutesEtape = (e) => e.r * (e.m + e.rm);
// Muscu : `m` est le temps des exercices, `ef` les minutes de footing facile avant ET après
const EF_MUSCU = 74,
  minutesFooting = (w) => (w.s === 'force' ? 2 * (+w.ef || 0) : 0);
const minutesSeance = (w) =>
  w.e?.length ? w.e.reduce((a, e) => a + minutesEtape(e), 0) : (+w.m || 0) + minutesFooting(w);
const chargeMuscu = (total, footing) =>
  Math.max(0, total - footing) * 0.55 + (Math.min(total, footing) / 60) * (EF_MUSCU / 100) ** 2 * 100;
function chargePrevue(w) {
  if (w.s === 'repos') return 0;
  const m = minutesSeance(w);
  if (w.s === 'force') return chargeMuscu(m, minutesFooting(w));
  if (!w.e?.length || !w.e.some((e) => e.p)) return m * coefSport(w);
  return (w.e.reduce((a, e) => a + e.r * (e.m * (e.p / 100) ** 2 + e.rm * (e.rp / 100) ** 2), 0) / 60) * 100;
}
const BORNES_ZONES = { run: [70, 82, 93, 101], bike: [56, 76, 91, 106], swim: [80, 90, 97, 103] };
const zoneDe = (s, p) => {
  const z = BORNES_ZONES[s] || [60, 75, 88, 100];
  let k = 1;
  for (const b of z) if (p >= b) k++;
  return k;
};
function plageFC(s, z) {
  const f = s === 'bike' ? config.p.zb : config.p.zr;
  if (!f || f.length < 5) return '';
  return z === 5 ? '> ' + f[4] + ' bpm' : f[z - 1] + '-' + (f[z] - 1) + ' bpm';
}
function cibleEtape(s, p) {
  if (!p) return s === 'force' ? '120-150 bpm' : '';
  const z = zoneDe(s, p),
    P = config.p;
  if (s === 'run')
    return (
      allure((P.pace * 100) / (p + 1.5)) +
      '-' +
      allure((P.pace * 100) / Math.max(1, p - 1.5)) +
      '/km · ' +
      plageFC(s, z)
    );
  if (s === 'bike')
    return (
      Math.round((P.ftp * (p - 3)) / 100) +
      '-' +
      Math.round((P.ftp * (p + 3)) / 100) +
      ' W · ' +
      plageFC(s, z)
    );
  if (s === 'swim') return allure((P.css * 100) / p) + '/100 m · zone ' + z;
  return 'Zone ' + z + ' · ' + plageFC(s, z);
}
function kmEstimes(w) {
  if (minutesFooting(w)) return (minutesFooting(w) * EF_MUSCU * 0.6) / config.p.pace;
  if (!w.e?.length || !BORNES_ZONES[w.s] || w.s === 'bike') return 0;
  const v = w.s === 'run' ? 1 / config.p.pace : 0.1 / config.p.css;
  return w.e.reduce((a, e) => a + e.r * (e.m * e.p + e.rm * e.rp) * 0.6 * v, 0);
}

/* --- activités importées --- */
function chargeActivite(a) {
  const h = a.m / 60,
    P = config.p;
  if (a.s === 'force') return a.m * 0.55;
  if (a.s === 'bike' && a.np) return h * (a.np / P.ftp) ** 2 * 100;
  const lt = a.s === 'bike' ? P.ltB : P.ltR,
    f = (x) => {
      const r = borner((x - P.rep) / (P.max - P.rep), 0, 1);
      return r * 0.64 * Math.exp(1.92 * r);
    };
  return a.hr ? (h * 100 * f(a.hr)) / f(lt) : a.m * coefSport(a);
}
const toutesActivites = () => Object.values(activites).flat();

/* --- rapprochement prévu / réalisé --- */
let cacheJours = null;
// Appelé quand les séances ont pu changer ; intervals.js y branche l'envoi vers la montre
let apresCalcul = () => {};
const recalculer = () => {
  cacheJours = null;
  cacheHisto = null;
  genererOccurrences();
  apresCalcul();
};
// Heure de départ en ms ; un fichier importé la porte dans son identifiant
const debutActivite = (a) => a.z || (a.id?.[0] === 'f' ? +a.id.slice(1) : 0);
function rattacherMuscu(w, A) {
  const act = A.filter((a) => !a.pris && a.s === 'force').sort(
    (x, y) => Math.abs(x.m - (w.m || 45)) - Math.abs(y.m - (w.m || 45)),
  )[0];
  if (act) {
    act.pris = true;
    w.act = act;
  }
  if (!w.ef || !(act || w.fait)) return;
  const z = act && debutActivite(act),
    fin = z + (act?.m || 0) * 6e4,
    L = A.filter((r) => {
      const d = debutActivite(r);
      if (r.pris || r.s !== 'run' || r.m > Math.max(w.ef * 1.8, w.ef + 8)) return false;
      return !z || !d || (d < fin + 90 * 6e4 && d + r.m * 6e4 > z - 90 * 6e4);
    })
      .sort((x, y) => debutActivite(x) - debutActivite(y))
      .slice(0, 2);
  if (!L.length) return;
  L.forEach((r) => (r.pris = true));
  const milieu = z ? z + act.m * 3e4 : 0;
  w.tapis =
    L.length > 1 ? { a: L[0], p: L[1] } : milieu && debutActivite(L[0]) > milieu ? { p: L[0] } : { a: L[0] };
}
function parJour() {
  if (cacheJours) return cacheJours;
  const J = {},
    g = (d) => (J[d] ??= { w: [], a: [] });
  for (const [id, w0] of Object.entries(seances)) {
    const w = { ...w0, id };
    g(w.d).w.push({ ...w, act: null });
  }
  for (const j of Object.values(J))
    j.w.sort((a, b) => ((a.h || '99') < (b.h || '99') ? -1 : (a.h || '99') > (b.h || '99') ? 1 : 0));
  for (const a of toutesActivites()) g(a.d).a.push({ ...a });
  for (const j of Object.values(J)) {
    // La muscu d'abord : elle garde pour elle les petits footings qui l'entourent
    for (const w of j.w) if (w.s === 'force') rattacherMuscu(w, j.a);
    const avecTapis = j.w.some((w) => w.s === 'force' && w.ef);
    for (const w of j.w) {
      if (w.act || w.s === 'force') continue;
      const ok = j.a.filter((a) => !a.pris),
        prevu = minutesSeance(w),
        memes = ok
          .filter((a) => a.s === w.s && !(avecTapis && a.s === 'run' && a.m < prevu * 0.45))
          .sort((x, y) => Math.abs(x.m - prevu) - Math.abs(y.m - prevu));
      const a = memes[0] || (w.s === 'comp' && ok.sort((x, y) => y.m - x.m)[0]);
      if (a) {
        a.pris = true;
        w.act = a;
      }
    }
  }
  return (cacheJours = J);
}
const journee = (d) => parJour()[d] || { w: [], a: [] };
// Les footings faits autour d'une muscu : relevés par la montre, sinon notés à la main
const footingsFaits = (w) => ['a', 'p'].map((k) => w.tapis?.[k] || w.tap?.[k]).filter(Boolean),
  chargeFooting = (f) => (f.id ? chargeActivite(f) : chargeMuscu(f.m, f.m));
const kmFaits = (w) =>
  w.s === 'force'
    ? Math.round(footingsFaits(w).reduce((a, f) => a + (f.km || 0), 0) * 100) / 100
    : w.act?.km || w.fait?.km || 0;
// Muscu suivie dans le cockpit ET à la montre : on garde le relevé le plus complet,
// la montre est souvent lancée en cours de route
function realiseMuscu(w) {
  const F = footingsFaits(w),
    r = {
      m: w.act.m + F.reduce((a, f) => a + f.m, 0),
      t: chargeActivite(w.act) + F.reduce((a, f) => a + chargeFooting(f), 0),
    };
  // La montre a tout vu d'affilée, footings compris : son relevé est complet,
  // et un chrono de Kaizen plus long a seulement été oublié
  const { a, p } = w.tapis || {},
    fin = (x) => debutActivite(x) + x.m * 6e4;
  if (a && p && debutActivite(w.act) - fin(a) < 15 * 6e4 && debutActivite(p) - fin(w.act) < 15 * 6e4)
    return r;
  return +w.fait?.m > r.m ? { m: +w.fait.m, t: w.fait.t ?? r.t } : r;
}
// Une durée corrigée à la main passe avant tout le reste
const realise = (w) =>
  w.fait?.main
    ? { m: w.fait.m, t: w.fait.t }
    : w.act
      ? w.s === 'force'
        ? realiseMuscu(w)
        : { m: w.act.m, t: chargeActivite(w.act) }
      : w.fait
        ? {
            m: +w.fait.m || minutesSeance(w),
            t: w.fait.t ?? chargePrevue({ ...w, e: null, ef: 0, m: +w.fait.m || minutesSeance(w) }),
          }
        : null;
function etatSeance(w) {
  if (w.s === 'repos') return ['pr', 'Repos'];
  const f = realise(w);
  if (!f) return w.d < aujourdhui() ? ['ko', 'Manquée'] : ['pr', 'Prévue'];
  if (w.hp) return ['ok', 'Faite'];
  const r = f.m / Math.max(1, minutesSeance(w));
  return r >= 0.8 && r <= 1.2
    ? ['ok', 'Conforme']
    : r >= 0.5 && r <= 1.5
      ? ['moy', r < 1 ? 'Écourtée' : 'Plus longue']
      : r > 1
        ? ['moy', 'Bien plus longue']
        : ['ko', 'Très écourtée'];
}
function bilanPeriode(d0, n = 7) {
  const o = { pm: 0, pt: 0, fm: 0, ft: 0, sp: {}, spp: {} };
  for (let i = 0; i < n; i++) {
    const j = journee(ajouterJours(d0, i));
    for (const w of j.w) {
      const m = minutesSeance(w) * (w.s !== 'repos'),
        f = realise(w);
      o.pm += m;
      o.pt += chargePrevue(w);
      o.spp[w.s] = (o.spp[w.s] || 0) + m;
      if (f) {
        o.fm += f.m;
        o.ft += f.t;
        const s = w.act?.s || w.s;
        o.sp[s] = (o.sp[s] || 0) + f.m;
      }
    }
    for (const a of j.a)
      if (!a.pris) {
        o.fm += a.m;
        o.ft += chargeActivite(a);
        o.sp[a.s] = (o.sp[a.s] || 0) + a.m;
      }
  }
  return o;
}

/* --- condition (42 j), fatigue (7 j), fraîcheur --- */
function courbeCharge(fin = aujourdhui()) {
  const T = aujourdhui(),
    l = toutesActivites()
      .map((a) => a.d)
      .concat(
        Object.values(seances)
          .filter((w) => w.fait)
          .map((w) => w.d),
      )
      .sort(),
    d0 = l[0] && l[0] < T ? l[0] : ajouterJours(T, -42),
    out = [];
  const v = (d) => {
    const b = bilanPeriode(d, 1);
    // Aujourd'hui, seul le réalisé compte ; le prévu ne sert qu'à la projection
    return d < T || (d === T && fin <= T) ? b.ft : Math.max(b.ft, b.pt);
  };
  let s = 0,
    n = Math.min(28, Math.max(7, ecartJours(d0, T)));
  for (let i = 0; i < n; i++) s += v(ajouterJours(d0, i));
  let c = l.length ? s / n : 0,
    f = c;
  for (let d = d0; d <= fin; d = ajouterJours(d, 1)) {
    const t = v(d),
      fr = c - f;
    c += (t - c) / 42;
    f += (t - f) / 7;
    out.push({ d, t, c, f, b: fr });
  }
  return out;
}

/* --- indicateurs : seulement ce que les données permettent d'affirmer --- */
function seancesFaites() {
  const l = [];
  for (const [d, j] of Object.entries(parJour())) {
    for (const w of j.w)
      if (w.s !== 'repos') {
        const f = realise(w);
        if (f) l.push({ d, m: f.m, s: w });
      }
    for (const a of j.a) if (!a.pris) l.push({ d, m: a.m, s: a });
  }
  return l;
}
function semainesAffilee(l) {
  const S_ = new Set(l.map((x) => lundi(x.d)));
  let d = lundi(aujourdhui()),
    n = 0;
  if (!S_.has(d)) d = ajouterJours(d, -7);
  while (S_.has(d)) {
    n++;
    d = ajouterJours(d, -7);
  }
  return n;
}

// Au-delà de la dernière séance écrite, projeter reviendrait à supposer un arrêt complet
const dernierePrevue = () =>
  Object.values(seances).reduce((m, w) => (w.s !== 'repos' && w.d > m ? w.d : m), aujourdhui());
const NIVEAUX_EFFORT = [
  [0.7, 'leger'],
  [1.3, 'juste'],
  [1.5, 'soutenu'],
  [Infinity, 'trop'],
];
function indicateurs() {
  const T = aujourdhui(),
    lu = lundi(T),
    faites = seancesFaites().sort((a, b) => (a.d < b.d ? -1 : 1)),
    debut = faites[0]?.d,
    recul = debut ? ecartJours(debut, T) : 0,
    b = bilanPeriode(lu);
  const semaine = { fait: faites.filter((x) => x.d >= lu).length, prevu: 0, fm: b.fm, pm: b.pm };
  for (let i = 0; i < 7; i++) {
    const j = journee(ajouterJours(lu, i));
    semaine.prevu += j.w.filter((w) => w.s !== 'repos').length + j.a.filter((a) => !a.pris).length;
  }
  // Séances prévues tenues sur 28 jours ; celle d'aujourd'hui n'est pas encore manquée
  let tenues = 0,
    prevues = 0;
  for (let i = 0; i < 28; i++)
    for (const w of journee(ajouterJours(T, -i)).w) {
      if (w.s === 'repos' || (i === 0 && !realise(w))) continue;
      prevues++;
      if (realise(w)) tenues++;
    }
  // Effort des 7 derniers jours, comparé à une semaine habituelle (jusqu'à 4 semaines avant)
  const n = Math.min(4, Math.floor((recul - 6) / 7)),
    e7 = bilanPeriode(ajouterJours(T, -6)).ft,
    hab = n >= 2 ? bilanPeriode(ajouterJours(T, -6 - 7 * n), 7 * n).ft / n : 0,
    ratio = hab > 0 ? e7 / hab : null;
  return {
    faites,
    debut,
    semaine,
    suite: semainesAffilee(faites),
    tenues,
    prevues,
    effort: ratio === null ? null : { ratio, niveau: NIVEAUX_EFFORT.find(([x]) => ratio <= x)[1] },
    joursAvantEffort: Math.max(1, 20 - recul),
    // La courbe de forme a besoin de 6 semaines pour vouloir dire quelque chose
    formeFiable: recul >= 42 && faites.length >= 12,
  };
}

/* --- saison : semaines périodisées à rebours depuis chaque objectif A --- */
const SEMAINES_AFFUTAGE = {
  marathon: 3,
  ironman: 3,
  semi: 2,
  70.3: 2,
  trail: 2,
  velo: 1,
  olympique: 1,
  hyrox: 1,
  sprint: 1,
  '10k': 1,
  autre: 1,
  forme: 0,
  force: 0,
  muscle: 0,
};
function saison() {
  const T = aujourdhui(),
    out = [],
    G = config.goals.filter((g) => estDate(g.d)),
    fut = G.filter((g) => g.pr === 'A' && g.d >= T).sort((a, b) => (a.d < b.d ? -1 : 1)),
    der = G.filter((g) => g.d < T).sort((a, b) => (a.d < b.d ? 1 : -1))[0];
  const cyc = +config.gen.cyc || 3;
  let cur = lundi(T),
    h = Math.max(1.5, +config.gen.now || 4),
    trans = der && ecartJours(der.d, T) <= 9 ? 1 : 0;
  for (const g of fut) {
    const fin = lundi(g.d);
    if (fin < cur) continue;
    const n = ecartJours(cur, fin) / 7 + 1,
      aff = Math.min(SEMAINES_AFFUTAGE[g.k] ?? 1, Math.max(0, n - 2)),
      max = Math.max(2, +g.max || +config.gen.max || 7);
    const util = n - 1 - aff - trans,
      spe = Math.min(12, Math.max(util > 2 ? 2 : 0, Math.round(util * 0.45))),
      prep = util > 24 ? 4 : 0;
    let k = 0,
      pic = h;
    for (let i = 0; i < n; i++) {
      const d = ajouterJours(cur, 7 * i),
        r = n - 1 - i;
      let ph,
        t = 'Charge',
        x;
      if (!r && !OBJECTIFS_SANS_COURSE.includes(g.k)) {
        ph = 'Jour J';
        t = 'Jour J';
        x = pic * 0.4;
      } else if (r && r <= aff) {
        ph = 'Affûtage';
        t = 'Affûtage';
        x = pic * (r === 1 ? 0.5 : r === 2 ? 0.7 : 0.85);
      } else if (i < trans) {
        ph = 'Transition';
        t = 'Récup';
        x = h * 0.5;
      } else {
        ph = r <= aff + spe ? 'Spécifique' : i - trans < prep ? 'Préparation' : 'Base';
        const cap = max * (ph === 'Spécifique' ? 1 : ph === 'Base' ? 0.85 : 0.65);
        if (k && (r - aff - 1) % (cyc + 1) === cyc) {
          t = 'Récup';
          x = Math.min(h, cap) * 0.6;
        } else {
          if (k) h = Math.min(cap, h * 1.07);
          h = Math.min(h, Math.max(cap, 2));
          x = h;
          pic = Math.max(pic, h);
        }
        k++;
      }
      if (g.k === 'force' || g.k === 'muscle') {
        ph = { Base: 'Volume', Préparation: 'Volume', Spécifique: 'Intensité' }[ph] || ph;
      }
      if (uniquementMuscu()) {
        const J = config.dispo
          .map((z) => z.m)
          .filter(Boolean)
          .sort((p, q) => q - p)
          .slice(0, config.gen.force);
        x = (J.reduce((p, q) => p + Math.min(75, q), 0) / 60) * (t === 'Récup' ? 0.7 : 1);
      }
      const b = G.find((o) => o.pr !== 'A' && lundi(o.d) === d);
      if (b && r) {
        t = 'Course ' + b.pr;
        x *= 0.75;
      }
      out.push({ d, ph, t, h: Math.round(x * 4) / 4, g: r ? (b ? b.n : '') : g.n, but: g });
    }
    cur = ajouterJours(fin, 7);
    trans = n > 12 ? 3 : 2;
    h = Math.max(2, pic * 0.65);
  }
  return out;
}
const prochainObjectif = () =>
  config.goals.filter((g) => estDate(g.d) && g.d >= aujourdhui()).sort((a, b) => (a.d < b.d ? -1 : 1))[0];

/* --- modèles de séances --- */
const etape = (n, r, m, p, rm = 0, rp = 0) => ({ n, r, m, p, rm, rp });
const MODELES_SEANCES = [
  { s: 'run', t: 'Footing facile', e: [etape('Endurance, aisance respiratoire', 1, 45, 75)] },
  { s: 'run', t: 'Sortie longue', e: [etape('Facile du début à la fin', 1, 90, 74)] },
  {
    s: 'run',
    t: 'Seuil 3 × 10 min',
    e: [
      etape('Échauffement', 1, 15, 72),
      etape('Seuil', 3, 10, 98, 3, 65),
      etape('Retour au calme', 1, 10, 68),
    ],
  },
  {
    s: 'run',
    t: 'VMA 10 × 1 min',
    e: [
      etape('Échauffement', 1, 20, 72),
      etape('Vite et relâché', 10, 1, 113, 1, 60),
      etape('Retour au calme', 1, 10, 68),
    ],
  },
  { s: 'bike', t: 'Endurance', e: [etape('Endurance souple, 85-95 tr/min', 1, 75, 66)] },
  {
    s: 'bike',
    t: 'Sweet spot 3 × 12 min',
    e: [
      etape('Échauffement', 1, 12, 58),
      etape('Sweet spot', 3, 12, 90, 4, 52),
      etape('Retour au calme', 1, 8, 50),
    ],
  },
  {
    s: 'bike',
    t: 'Test FTP 20 min',
    e: [
      etape('Échauffement progressif', 1, 20, 62),
      etape('Activation', 3, 1, 105, 1, 50),
      etape('20 min à fond, régulier', 1, 20, 105),
      etape('Retour au calme', 1, 10, 48),
    ],
  },
  {
    s: 'swim',
    t: 'Technique',
    e: [
      etape('Souple', 1, 8, 78),
      etape('50 m éducatifs', 8, 1.2, 85, 0.5, 0),
      etape('100 m appliqués', 4, 2.3, 90, 0.5, 0),
      etape('Souple', 1, 5, 75),
    ],
  },
  {
    s: 'swim',
    t: 'CSS 8 × 100 m',
    e: [
      etape('Échauffement', 1, 10, 78),
      etape('100 m allure CSS', 8, 2, 100, 0.3, 0),
      etape('Souple', 1, 5, 75),
    ],
  },
  { s: 'force', t: 'Push', mt: 'push' },
  { s: 'force', t: 'Pull', mt: 'pull' },
  { s: 'force', t: 'Jambes', mt: 'jambes' },
  { s: 'force', t: 'Haut du corps', mt: 'upper' },
  { s: 'force', t: 'Full body', mt: 'fullA' },
  {
    s: 'autre',
    sn: 'HYROX',
    t: 'HYROX mixte',
    e: [
      etape('Échauffement', 1, 10, 65),
      etape('1 km puis une station', 4, 9, 92, 2, 50),
      etape('Retour au calme', 1, 6, 60),
    ],
  },
  { s: 'repos', t: 'Repos', m: 0, o: '' },
];

function normaliserSeance(x) {
  const s = SPORTS_BASE[x.s] ? x.s : 'autre',
    sn = s === 'autre' ? majuscule(nettoyerNom(x.sn || (SPORTS_BASE[x.s] ? '' : x.s))) : '',
    w = {
      d: x.d,
      s,
      ...(sn ? { sn } : {}),
      ...(/^\d\d:\d\d$/.test(x.h) ? { h: x.h } : {}),
      t: String(x.t || sn || SPORTS_BASE[s]).slice(0, 90),
      e: (Array.isArray(x.e) ? x.e : [])
        .slice(0, 20)
        .map(normaliserEtape)
        .filter((e) => e.m > 0),
      o: String(x.o || '').slice(0, 2500),
    };
  w.m = w.e.length ? Math.round(minutesSeance(w)) : Math.round(borner(x.m, 0, 1200));
  if (s === 'force') {
    if (x.mt && SEANCES_TYPES[x.mt]) w.mt = x.mt;
    if (+x.ef > 0) w.ef = Math.round(borner(x.ef, 5, 30));
    const l = normaliserExercices(x.x);
    if (l.length) {
      w.x = l;
      w.e = [];
      w.m ||= dureeMuscu(l);
    }
  }
  return w;
}

// Une séance qui change de contenu ne garde de l'ancienne que ce qui n'en décrit pas le contenu
const remplacerSeance = (w, s) => {
  const { x, mt, ef, e, o, sn, ana, ...reste } = w || {};
  return { ...reste, ...s };
};
// Exercices et footings n'existent qu'en muscu
const sansRestes = (w) => {
  if (w.s !== 'force') for (const k of ['x', 'mt', 'ef']) delete w[k];
  return w;
};

/* --- sauvegarde --- */
let fileEcriture = Promise.resolve(),
  attente = 0;
function ecrire(ops) {
  attente++;
  const p = fileEcriture.then(async () => {
    if (!db) throw { code: 'absent' };
    if (!ops.length) return;
    const go = () => db.lot(ops.map(([k, v]) => [cheminDoc(k), v]));
    try {
      await go();
    } catch (e) {
      if (e.code !== 'unavailable') throw e;
      await new Promise((r) => setTimeout(r, 1500));
      await go();
    }
  });
  fileEcriture = p
    .catch((e) => {
      bandeauInfo(
        db
          ? "Une modification n'a pas pu être enregistrée (" +
              (e.code || 'erreur') +
              '). Recharge la page avant de continuer.'
          : 'Sauvegarde indisponible ici : tes changements disparaîtront à la fermeture.',
      );
    })
    .then(() => {
      attente--;
      if (!attente && suiteAttente) {
        const f = suiteAttente;
        suiteAttente = null;
        f();
      }
    });
  return p;
}
let suiteAttente = null;
// L = [[id, séance ou null]] : applique, enregistre, et garde de quoi annuler
function appliquerSeances(L, msg) {
  let sk = 0;
  for (const [id, w] of L) {
    const r = !w && seances[id]?.rt && routineDe(seances[id].rt);
    if (r) {
      r.sauf = [...new Set([...(r.sauf || []), seances[id].rd])].slice(-200);
      sk = 1;
    }
  }
  if (sk) ecrire([['cfg/main', JSON.parse(JSON.stringify(config))]]).catch(() => {});
  const av = L.map(([id]) => [id, seances[id] || null]);
  for (const [id, w] of L)
    if (w) seances[id] = w;
    else delete seances[id];
  recalculer();
  ecrire(L.map(([id, w]) => ['w/' + id, w])).catch(() => {});
  afficher();
  if (msg) bulle(msg, () => appliquerSeances(av));
}
function majConfig(f) {
  f(config);
  recalculer();
  ecrire([['cfg/main', JSON.parse(JSON.stringify(config))]]).catch(() => {});
  afficher();
}

async function brancher() {
  const c = window.claude;
  let ok = 0;
  const t = setTimeout(() => {
    if (!pret) {
      bandeauInfo('Ton carnet met du temps à répondre…');
    }
  }, 10000);
  db = c?.use ? await c.use('db') : null;
  const moi = db && (await (await c.use('user'))?.id());
  if (moi) racine = 'data/users/' + moi + '/profil';
  else db = null;
  if (!db) {
    clearTimeout(t);
    pret = true;
    bandeauInfo("Ton carnet n'a pas pu s'ouvrir. Recharge la page.");
    afficher();
    return;
  }
  const err = (e) => {
    clearTimeout(t);
    bandeauInfo('Connexion au carnet perdue (' + e.code + '). Recharge la page.');
  };
  const vu = (k, s) => {
    if (!s.metadata?.fromCache) ok |= k;
    if (ok === 7 && !pret) {
      pret = true;
      clearTimeout(t);
      bandeauInfo('');
    }
    recalculer();
    afficher();
  };
  const pose = (f) => {
    if (attente) suiteAttente = f;
    else f();
  };
  const file3 = {};
  const recu = (k, f) => {
    file3[k] = f;
    pose(() => {
      for (const i in file3) {
        file3[i]();
        delete file3[i];
      }
    });
  };
  db.doc(racine).onSnapshot(
    (s) =>
      recu(1, () => {
        if (s.exists) {
          const x = structuredClone(s.data());
          config = {
            ...structuredClone(CONFIG_DEFAUT),
            defaut: false,
            ...x,
            p: { ...CONFIG_DEFAUT.p, ...x.p },
            gen: { ...CONFIG_DEFAUT.gen, ...x.gen },
          };
        } else if (!s.metadata?.fromCache && config.compte && pret) config = structuredClone(CONFIG_DEFAUT);
        vu(1, s);
      }),
    err,
  );
  db.collection(racine + '/w').onSnapshot(
    (s) =>
      recu(2, () => {
        seances = {};
        for (const x of s.docs) {
          const v = x.data();
          if (estDate(v.d)) seances[x.id] = sansRestes({ ...v });
        }
        vu(2, s);
      }),
    err,
  );
  db.collection(racine + '/a').onSnapshot(
    (s) =>
      recu(4, () => {
        activites = {};
        for (const x of s.docs) activites[x.id] = (x.data().l || []).map((a) => ({ ...a }));
        vu(4, s);
      }),
    err,
  );
  // Le journal alimentaire n'est pas attendu pour ouvrir l'appli
  db.collection(racine + '/n').onSnapshot(
    (s) =>
      recu(5, () => {
        repas = {};
        for (const x of s.docs) if (estDate(x.id)) repas[x.id] = (x.data().r || []).map((a) => ({ ...a }));
        if (pret) afficher();
      }),
    err,
  );
  // Pesées, un document par année
  db.collection(racine + '/k').onSnapshot(
    (s) =>
      recu(6, () => {
        pesees = {};
        for (const x of s.docs)
          for (const [d, v] of Object.entries(x.data().r || {})) if (estDate(d) && v > 0) pesees[d] = +v;
        if (pret) afficher();
      }),
    err,
  );
}
