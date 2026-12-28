// Créer ou modifier un objectif : même feuille que « Nouvelle séance », sans aucun menu.
const PRIORITES = {
  A: ['Principal', 'Toute la prépa est construite pour lui'],
  B: ['Important', 'Semaine un peu allégée juste avant'],
  C: ['Entraînement', 'Tu le fais en passant, la prépa continue'],
};
const FAMILLES_OBJECTIF = {
  course: ['Course', 'run', ['10k', 'semi', 'marathon', 'trail']],
  tri: ['Triathlon', 'swim', ['sprint', 'olympique', '70.3', 'ironman']],
  velo: ['Vélo', 'bike', ['velo']],
  hyrox: ['HYROX', 'force', ['hyrox']],
  autre: ['Autre', 'autre', ['force', 'muscle', 'forme', 'autre']],
};
const familleDe = (k) =>
  Object.keys(FAMILLES_OBJECTIF).find((f) => FAMILLES_OBJECTIF[f][2].includes(k)) || 'autre';
// Temps proposé au départ et pas des boutons − et +, en secondes
const TEMPS_OBJECTIF = {
  '10k': [3000, 15],
  semi: [7200, 60],
  marathon: [15300, 60],
  trail: [14400, 300],
  sprint: [4800, 60],
  olympique: [10200, 60],
  70.3: [21600, 300],
  ironman: [46800, 300],
  velo: [14400, 300],
  hyrox: [4800, 60],
};
const sansTemps = (k) => !TEMPS_OBJECTIF[k];
// « 1:59:00 », « 1:59 » ou « 48:30 » sur 10 km ; null si ce n'est pas un temps
function lireChrono(t, k) {
  const m = /^\s*(\d{1,2})[:h](\d\d)(?::(\d\d))?\s*$/.exec(t || '');
  if (!m) return null;
  const [a, b, c] = [+m[1], +m[2], +(m[3] || 0)],
    minutes = !m[3] && (a > 17 || (k === '10k' && a > 2));
  return minutes ? a * 60 + b : a * 3600 + b * 60 + c;
}
const ecrireChrono = (s) =>
  [Math.floor(s / 3600), deuxChiffres(Math.floor(s / 60) % 60), deuxChiffres(s % 60)].join(':');
const kmObjectif = (g) =>
  ({ semi: 21.0975, marathon: 42.195 })[g.k] ||
  (g.k === '10k' && +(/\b(5|10)\s?km/i.exec(g.n) || [])[1]) ||
  0;

// Séances à venir jusqu'à cet objectif, hors routines ; l'objectif principal d'avant garde les siennes
function seancesDeLaPrepa(g) {
  const T = aujourdhui(),
    debut = config.goals
      .filter((x) => x.id !== g.id && x.pr === 'A' && x.d >= T && x.d < g.d)
      .reduce((m, x) => (x.d > m ? x.d : m), '');
  // Une petite course n'emporte pas la prépa de l'objectif principal
  return g.pr !== 'A'
    ? []
    : Object.keys(seances).filter((id) => {
        const w = seances[id];
        return w.d >= T && w.d > debut && w.d <= g.d && !w.rt && !w.fait && !w.deb;
      });
}
let objectif = null; // { g, mode: finir | temps | texte, t: secondes }

function ouvrirObjectif(id) {
  const dernier = config.goals.at(-1),
    g = structuredClone(config.goals.find((x) => x.id === id)) || {
      n: '',
      d: ajouterJours(aujourdhui(), 84),
      k: dernier?.k || 'semi',
      sn: dernier?.sn || '',
      pr: 'A',
      o: '',
      max: '',
    },
    t = lireChrono(g.o, g.k);
  objectifEdite = id || '';
  edition = ouverte = null;
  objectif = {
    g,
    t: t ?? TEMPS_OBJECTIF[g.k]?.[0] ?? 0,
    mode: t !== null ? 'temps' : !g.o || /^finir$/i.test(g.o.trim()) ? 'finir' : 'texte',
  };
  dessinerObjectif();
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = 0;
}

function carteDate(d) {
  const j = ecartJours(aujourdhui(), d),
    s = Math.round(ecartJours(lundi(aujourdhui()), lundi(d)) / 7) + 1;
  return `<span>${majuscule(dateLisible(d, { weekday: 'long' }))}</span><b>${dateLisible(d, { day: 'numeric', month: 'long', year: 'numeric' })}</b><small>${
    j < 0
      ? 'Passé'
      : j === 0
        ? "C'est aujourd'hui"
        : `Dans ${j} jour${j > 1 ? 's' : ''}${s > 1 ? `, ${s} semaines de prépa` : ''}`
  }</small>`;
}
function texteAllure() {
  const km = kmObjectif(objectif.g);
  return km && objectif.t ? `Soit ${allure(objectif.t / km)} au kilomètre` : '';
}
const champTemps = (k, v, max, nom) =>
  `<input data-ob="${k}" type="text" inputmode="numeric" maxlength="2" value="${k === 'th' ? v : deuxChiffres(v)}" data-max="${max}" aria-label="${nom}">`;

function dessinerObjectif() {
  const { g, mode, t } = objectif,
    f = familleDe(g.k),
    types = FAMILLES_OBJECTIF[f][2],
    libre = sansTemps(g.k),
    y = dialogue.scrollTop,
    vol = +g.max || +config.gen.max;
  dialogue.innerHTML = `<div class="edt obj"><header><button data-a="fermer" aria-label="Annuler">${signe('x')}</button><h2>${objectifEdite ? "Modifier l'objectif" : 'Nouvel objectif'}</h2></header><div class="edc">
  <div class="tuiles">${Object.entries(FAMILLES_OBJECTIF)
    .map(
      ([k, [n, s]]) =>
        `<button data-a="obfam" data-x="${k}" class="${k === f ? 'on' : ''}" aria-pressed="${k === f}" style="${styleSport(s)}">${icone(s)}<span>${n}</span></button>`,
    )
    .join('')}</div>
  ${types.length > 1 ? `<div style="margin-top:12px">${puces(types.map((k) => ['obtype', k, TYPES_OBJECTIF[k].replace('Triathlon ', '').replace(/^./, (x) => x.toUpperCase()), k === g.k]))}</div>` : ''}
  ${g.k === 'autre' ? `<label class="champ">Quel sport ?<input data-ob="sn" maxlength="40" placeholder="Football" value="${echapper(g.sn || '')}"></label>` : ''}
  <label class="champ">Nom<input data-ob="n" maxlength="60" placeholder="${echapper(nomObjectif(g))}" value="${echapper(g.n)}"></label>
  <h3>Quand ?</h3><label class="jj"><span id="obd">${carteDate(g.d)}</span>${icone('calendrier')}<input type="date" data-ob="d" value="${g.d}" aria-label="Date de l'objectif"></label>
  <h3>Tu vises quoi ?</h3>${puces([['obmode', 'finir', libre ? 'Rien de précis' : 'Finir', mode === 'finir'], ...(libre ? [] : [['obmode', 'temps', 'Un temps', mode === 'temps']]), ['obmode', 'texte', 'Autre chose', mode === 'texte']])}
  ${mode === 'temps' ? `<div class="dur chrono"><button data-a="obpas" data-x="-1" aria-label="Moins">${signe('moins')}</button><div>${champTemps('th', Math.floor(t / 3600), 29, 'Heures')}<i>:</i>${champTemps('tm', Math.floor(t / 60) % 60, 59, 'Minutes')}<i>:</i>${champTemps('ts', t % 60, 59, 'Secondes')}</div><button data-a="obpas" data-x="1" aria-label="Plus">${signe('plus')}</button></div><p class="mut sm" id="oball" style="text-align:center">${texteAllure()}</p>` : ''}
  ${mode === 'texte' ? `<label class="champ">Ton but<input data-ob="o" maxlength="160" placeholder="${libre ? 'Squat à 180 kg' : 'Battre mon frère'}" value="${echapper(lireChrono(g.o, g.k) === null ? g.o : '')}"></label>` : ''}
  <h3>Quelle importance ?</h3><div class="imp">${Object.entries(PRIORITES)
    .map(
      ([k, [n, x]]) =>
        `<button data-a="obpr" data-x="${k}" class="${g.pr === k ? 'on' : ''}" aria-pressed="${g.pr === k}"><span><b>${n}</b><small>${x}</small></span>${icone('coche')}</button>`,
    )
    .join('')}</div>
  ${g.pr === 'A' ? `<h3>Ta plus grosse semaine</h3><div class="grp">${pasa('Volume', nombreLisible(vol) + ' h', 'obvol', -0.5, 0.5)}</div>` : ''}
  ${objectifEdite ? '<button class="sup" data-a="butsup">Supprimer l\'objectif</button>' : ''}</div>
  <footer class="act"><button class="go gros" data-a="obgarder">Enregistrer</button></footer></div>`;
  dialogue.scrollTop = y;
  dialogue.querySelectorAll('.chips').forEach(centrer);
}

function changerType(k) {
  const o = objectif;
  if (k === o.g.k) return;
  o.g.k = k;
  // Le temps d'un semi n'a pas de sens sur marathon : on repart du repère du nouveau type
  o.t = TEMPS_OBJECTIF[k]?.[0] || 0;
  if (sansTemps(k) && o.mode === 'temps') o.mode = 'finir';
  dessinerObjectif();
}
Object.assign(ACTIONS, {
  obfam: (f) => {
    const L = FAMILLES_OBJECTIF[f][2];
    if (!L.includes(objectif.g.k)) changerType(f === 'course' ? 'semi' : f === 'tri' ? '70.3' : L[0]);
  },
  obtype: changerType,
  obmode: (m) => {
    objectif.mode = m;
    dessinerObjectif();
    if (m === 'texte') dialogue.querySelector('[data-ob=o]').focus();
  },
  obpas: (s) => {
    const pas = TEMPS_OBJECTIF[objectif.g.k][1];
    objectif.t = borner((Math.round(objectif.t / pas) + +s) * pas, pas, 107999);
    dessinerObjectif();
  },
  obpr: (p) => {
    objectif.g.pr = p;
    dessinerObjectif();
  },
  obvol: (d) => {
    objectif.g.max = borner((+objectif.g.max || +config.gen.max) + +d, 2, 35);
    dessinerObjectif();
  },
  obgarder: () => {
    const { g, mode, t } = objectif,
      but = {
        ...g,
        id: objectifEdite || nouvelId(),
        n: g.n.trim() || nomObjectif(g),
        o:
          mode === 'temps'
            ? ecrireChrono(t)
            : mode === 'texte' && lireChrono(g.o, g.k) === null
              ? g.o.trim()
              : '',
        max: +g.max || '',
        // Le jour où la prépa commence : la mission compte à partir de là
        ...(objectifEdite ? {} : { cr: aujourdhui() }),
      };
    if (g.k === 'autre') but.sn = nettoyerNom(g.sn);
    else delete but.sn;
    dialogue.close();
    majConfig((c) => {
      c.goals = c.goals.filter((x) => x.id !== but.id).concat(but);
    });
  },
});
// Les champs se mettent à jour sans redessiner : le clavier ou le sélecteur est encore ouvert
document.addEventListener('input', (e) => {
  const k = e.target.dataset?.ob,
    v = e.target.value;
  if (!k || !objectif) return;
  if (k === 'd') {
    if (!estDate(v)) return;
    objectif.g.d = v;
    $('obd').innerHTML = carteDate(v);
  } else if (k[0] === 't') {
    const [h, m, s] = ['th', 'tm', 'ts'].map((x) => {
      const c = dialogue.querySelector(`[data-ob=${x}]`);
      return borner(c.value.replace(/\D/g, ''), 0, +c.dataset.max);
    });
    objectif.t = h * 3600 + m * 60 + s;
  } else objectif.g[k] = v;
  if ($('oball')) $('oball').textContent = texteAllure();
});
document.addEventListener('change', (e) => {
  const k = e.target.dataset?.ob;
  if (!objectif || !/^t[hms]$/.test(k || '')) return;
  const v = borner(e.target.value.replace(/\D/g, ''), 0, +e.target.dataset.max);
  e.target.value = k === 'th' ? v : deuxChiffres(v);
});
document.addEventListener('focusin', (e) => {
  if (/^t[hms]$/.test(e.target.dataset?.ob || '')) e.target.select();
});
