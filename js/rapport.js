// Rapport de séance : ce que la séance a donné, puis la semaine se remplit sur le cadran de la prépa.
// Tout part de la séance et de la saison : rien n'est propre à une course.
let rapport = null; // { id, page: 0 | 1, apres }
const rapportOuvert = () => !!rapport;
// Records battus ce jour-là, face à ce qui avait été fait avant
function recordsSeance(w) {
  const R = [];
  if (w.s === 'force')
    for (const x of w.x || []) {
      const E = EXERCICES[x.e],
        S = (x.f || []).filter((s) => s?.r && !sansLest(E, s.k));
      if (E.u || !S.length) continue;
      const top = S.reduce((a, s) => (maxiEstime(s.k, s.r) > maxiEstime(a.k, a.r) ? s : a)),
        avant = Math.max(
          0,
          ...(historiqueExercices()[x.e] || [])
            .filter((z) => z.id !== w.id && z.d <= w.d)
            .flatMap((z) => z.s.filter((s) => !sansLest(E, s.k)).map((s) => maxiEstime(s.k, s.r))),
        );
      if (avant && maxiEstime(top.k, top.r) > avant * 1.002) R.push([E.n, serieLisible(E, top)]);
    }
  else {
    const km = kmFaits(w),
      nom = { run: 'Ta plus longue course', bike: 'Ta plus longue sortie', swim: 'Ta plus longue nage' }[w.s],
      avant =
        km && nom
          ? Math.max(
              0,
              ...toutesActivites()
                .filter((a) => a.s === w.s && a.d < w.d)
                .map((a) => a.km || 0),
              ...Object.values(seances)
                .filter((x) => x.s === w.s && x.d < w.d)
                .map((x) => x.fait?.km || 0),
            )
          : 0;
    if (avant && km > avant * 1.005) R.push([nom, nombreLisible(Math.round(km * 10) / 10) + ' km']);
  }
  return R;
}
// Kilos soulevés ; un exercice à deux haltères compte double
const tonnage = (w) =>
  (w.x || []).reduce(
    (a, x) =>
      a +
      (x.f || []).reduce(
        (q, s) =>
          q +
          (s
            ? s.k * s.r * (EXERCICES[x.e].mt === 'h' && !/goblet|dbrow|pullover|^ext/.test(x.e) ? 2 : 1)
            : 0),
        0,
      ),
    0,
  );
const tonnes = (kg) => nombreLisible(Math.round(kg / 100) / 10) + '\u00a0t';
// Les lignes du relevé : [intitulé, valeur, genre]
function releve(w) {
  const f = realise(w),
    L = [],
    prevu = w.hp ? 0 : minutesSeance(w),
    ecart = Math.round(f.m - prevu);
  if (prevu)
    L.push([
      `Prévu ${dureeLisible(prevu)}`,
      Math.abs(ecart) <= Math.max(2, prevu * 0.08)
        ? 'Tenu'
        : `${ecart > 0 ? '+' : '−'}${dureeLisible(Math.abs(ecart))}`,
    ]);
  if (w.s === 'force' && w.x?.length) {
    const n = w.x.reduce((a, x) => a + (x.f || []).filter(Boolean).length, 0),
      kg = tonnage(w),
      avant = Object.entries(seances)
        .filter(
          ([id, x]) => id !== w.id && x.s === 'force' && x.t === w.t && x.d < w.d && x.fait && tonnage(x),
        )
        .sort((a, b) => (a[1].d < b[1].d ? 1 : -1))[0]?.[1];
    if (n)
      L.push([
        'Séries',
        `${n} sur ${Math.max(
          n,
          w.x.reduce((a, x) => a + x.n, 0),
        )}`,
      ]);
    if (kg)
      L.push([avant ? `Soulevé, contre ${tonnes(tonnage(avant))} la dernière fois` : 'Soulevé', tonnes(kg)]);
  } else {
    const km = kmFaits(w),
      al = (!w.fait?.main && w.act?.al) || allureFaite(w.s, f.m, km),
      hr = w.act?.hr || w.fait?.hr;
    if (al) L.push([w.s === 'bike' ? 'Vitesse' : 'Allure', echapper(al)]);
    // Une moyenne ne se compare à une cible que si l'effort est le même du début à la fin
    const c =
      hr &&
      w.e?.length === 1 &&
      w.e[0].r === 1 &&
      ciblesSeance(w).find((x) => x[0] === 'Fréquence cardiaque');
    if (c) {
      const [a, b] = c[1].match(/\d+/g).map(Number),
        bas = b ? a : 0,
        haut = b || a;
      L.push([
        `Cible ${c[1]} bpm`,
        hr > haut ? `${hr - haut} au-dessus` : hr < bas ? `${bas - hr} en dessous` : 'Dedans',
      ]);
    }
  }
  if (w.s === 'force' && kmFaits(w))
    L.push([
      `Tapis, ${dureeLisible(footingsFaits(w).reduce((a, f) => a + f.m, 0))}`,
      nombreLisible(kmFaits(w)) + ' km',
    ]);
  if (w.s !== 'force') L.push(['Charge', Math.round(f.t)]);
  const R = recordsSeance(w);
  R.slice(0, 3).forEach(([n, v]) => L.push([n, v, 'record']));
  return { L, records: R.length };
}
const seanceRapport = () => {
  const s = seances[rapport?.id];
  return s && journee(s.d).w.find((x) => x.id === rapport.id);
};
// La prépa en cours, si cette séance en fait partie
function prepaDe(w) {
  const M = etatPrepa();
  return M?.L.some((x) => x.id === w.id && x.ok) ? M : null;
}
const champRapport = (k, nom, v, u, aide) =>
  `<label><span>${nom}</span><div><input id="rp-${k}" data-rp="${k}" type="text" inputmode="decimal" maxlength="5" value="${v ? nombreLisible(v) : ''}" style="--n:${Math.max(2, String(v ? nombreLisible(v) : aide || '').length)}" placeholder="${aide || '–'}" aria-label="${nom}"><small>${u}</small></div></label>`;
function pageReleve(w) {
  const f = realise(w),
    { L, records } = releve(w),
    d = dureeLisible(f.m),
    modifiable = !w.act && w.s !== 'force',
    k = kmEstimes(w);
  return `<div class="rond_">${anneauSeances([w])}${icone(iconeSport(w))}<b class="${d.length > 6 ? 'long' : ''}">${d}</b></div>
  <h2>${records ? (records > 1 ? records + ' records battus' : 'Record battu') : echapper(w.t)}</h2>
  ${w.fait?.fin && !w.act ? `<p class="rpo">Séance arrêtée à ton dernier geste, à ${heureDite(new Date(w.fait.fin).toTimeString().slice(0, 5))}.</p>` : ''}<div class="rpc ${modifiable ? '' : 'seul'}">${champRapport('m', 'Durée', Math.round(f.m), 'min')}${modifiable ? `${['run', 'bike', 'swim', 'comp'].includes(w.s) ? champRapport('km', 'Distance', w.fait.km, 'km', k >= 1 ? '≈ ' + Math.round(k) : '') : ''}${champRapport('hr', 'FC moy.', w.fait.hr, 'bpm')}` : ''}</div>
  <div class="rpl">${L.map(([a, b, g]) => `<div class="${g || ''}"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
  <div class="rpe_"><p><span>Facile</span><b>C'était dur ?</b><span>Maximal</span></p><div>${[...Array(10)].map((_, i) => `<button data-a="rpnote" data-x="${i + 1}" class="${i < (w.rpe || 0) ? 'on' : ''}" style="--c:${enRgb(teinte(0.1 + i / 10))}" aria-pressed="${w.rpe === i + 1}" aria-label="Effort ${i + 1} sur 10">${i + 1}</button>`).join('')}</div></div>`;
}
function semaineRapport(w) {
  const S = [...Array(7)].flatMap((_, i) =>
      seancesDuJour(ajouterJours(lundi(w.d), i)).map((x) => ({ id: x.id, ok: !!realise(x) })),
    ),
    n = S.filter((x) => x.ok).length;
  return `<div class="rps"><div aria-hidden="true">${S.sort((a, b) => b.ok - a.ok)
    .map(
      (x, i) =>
        `<i class="${x.ok ? 'ok' : ''} ${x.id === w.id ? 'ici' : ''}" style="--c:${enRgb(teinte(0.15 + (i / Math.max(1, S.length - 1)) * 0.85))}"></i>`,
    )
    .join(
      '',
    )}</div><p>${n === S.length ? 'Semaine complète' : `<b>${n} sur ${S.length}</b> cette semaine`}</p></div>`;
}
function pageVol(w, M) {
  const reste = M.total - M.faites;
  semTouche = '';
  return `<div class="rpv">${dessinCadran(M, undefined, lundi(w.d) === lundi(aujourdhui()) ? realise(w).t : 0)}</div><h2>${reste ? (M.faites > 1 ? `${M.faites} séances faites` : 'Première séance faite') : 'Prépa terminée'}</h2><p class="rpt">${reste ? `Encore ${reste} avant ${echapper(M.but.n)}` : echapper(M.but.n)}</p>${semaineRapport(w)}`;
}
function dessinerRapport(entree) {
  const w = seanceRapport(),
    d = $('rap');
  if (!w || !realise(w)) return fermerRapport();
  const M = prepaDe(w),
    vol = rapport.page && M;
  d.innerHTML = `<div class="rph"><button class="ecr" data-a="rpferme" aria-label="Fermer">${signe('x')}</button><div><b>${vol ? 'Ta prépa' : 'Rapport de séance'}</b><span>${vol ? echapper(M.but.n) : sousTitreRapport(w)}</span></div><i></i></div><div class="rpz ${vol ? 'envol' : ''}">${vol ? pageVol(w, M) : pageReleve(w) + (M ? '' : semaineRapport(w))}</div><div class="rpp"><button class="go gros" data-a="${M && !vol ? 'rpsuite' : 'rpferme'}">${M && !vol ? 'Voir ma prépa' : 'Terminé'}</button></div>`;
  if (entree) animerRapport(vol);
}
// Sous le titre : le nom de la séance quand un record a pris sa place, sinon la date
const sousTitreRapport = (w) => (recordsSeance(w).length ? echapper(w.t) : majuscule(dateLisible(w.d)));
function animerRapport(vol) {
  const d = $('rap'),
    tout = (q) => d.querySelectorAll(q);
  d.querySelector('.rpz').scrollTop = 0;
  if (vol) {
    animerCadran(d);
    // Les blocs gagnés aujourd'hui poussent en blanc, puis prennent leur couleur
    tout('.neuf').forEach((e, i) =>
      anime(
        e,
        [{ opacity: 0, stroke: '#fff', strokeWidth: 12 }, { opacity: 1, stroke: '#fff', offset: 0.4 }, {}],
        900,
        1350 + i * 170,
      ),
    );
    tout('.rpz > :not(.rpv)').forEach((e, i) =>
      anime(e, [{ opacity: 0, transform: 'translateY(16px)' }, {}], 420, 1500 + i * 160),
    );
    anime(d.querySelector('.rps .ici'), [{ transform: 'scaleY(.2)', opacity: 0 }, {}], 600, 2100, REBOND);
    return;
  }
  // L'anneau s'allume bloc par bloc, puis les relevés tombent un à un
  tout('.ann rect').forEach((e, i) => anime(e, [{ opacity: 0.08 }, { opacity: 1 }], 160, 120 + i * 15));
  anime(d.querySelector('.rond_ b'), [{ opacity: 0, transform: 'scale(.6)' }, {}], 460, 620, REBOND);
  anime(d.querySelector('.rpz > h2'), [{ opacity: 0, transform: 'translateY(14px)' }, {}], 340, 860);
  anime(d.querySelector('.rpc'), [{ opacity: 0, transform: 'translateY(14px)' }, {}], 340, 960);
  const n = tout('.rpl > div');
  n.forEach((e, i) =>
    anime(
      e,
      [{ opacity: 0, transform: 'translateX(-18px)' }, {}],
      e.className ? 520 : 300,
      1080 + i * 150,
      e.className ? REBOND : DOUX,
    ),
  );
  anime(d.querySelector('.rpe_'), [{ opacity: 0 }, {}], 400, 1150 + n.length * 150);
  if (d.querySelector('.record')) setTimeout(() => rapport && feter(40), 1000 + n.length * 150);
}
function fermerRapport() {
  if (!rapport) return;
  const f = rapport.apres;
  rapport = null;
  $('rap').close();
  $('rap').innerHTML = '';
  afficher();
  f?.();
}
function ouvrirRapport(id, apres) {
  let d = $('rap');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'rap';
    d.setAttribute('aria-label', 'Rapport de séance');
    document.body.append(d);
    d.addEventListener('close', fermerRapport);
  }
  if (dialogue.open) dialogue.close();
  rapport = { id, page: 0, apres };
  d.innerHTML = '';
  if (!d.open) d.showModal();
  dessinerRapport(true);
}
// La durée tapée remplace celle du chrono ou de la montre ; vidée, l'ancienne revient
function corrigerDuree(w, m) {
  const r = seanceRapport();
  delete w.ana;
  if (!m) {
    if (!w.fait?.main) return;
    if (w.fait.m0) w.fait = { ...w.fait.m0 };
    else delete w.fait;
    return;
  }
  if (m === Math.round(realise(r).m)) return;
  const m0 = w.fait?.main ? w.fait.m0 : w.fait,
    { fin, ...garde } = w.fait || {},
    pied = footingsFaits(r).reduce((a, x) => a + x.m, 0);
  w.fait = { ...garde, m, main: 1 };
  if (m0) w.fait.m0 = m0;
  w.fait.t = Math.round(
    w.s === 'force'
      ? chargeMuscu(m, pied)
      : r.act
        ? (chargeActivite(r.act) * m) / r.act.m
        : chargeFaite(w, m, w.fait.hr),
  );
}
const corrigerRapport = (f) => {
  const w = structuredClone(seances[rapport.id]);
  f(w);
  appliquerSeances([[rapport.id, w]]);
  dessinerRapport();
};
Object.assign(ACTIONS, {
  rapport: () => ouvrirRapport(ouverte),
  duree: () => {
    ouvrirRapport(ouverte);
    const c = $('rp-m');
    c?.focus();
    c?.select();
  },
  rpferme: fermerRapport,
  rpsuite: () => {
    rapport.page = 1;
    dessinerRapport(true);
  },
  rpnote: (x) =>
    corrigerRapport((w) => {
      w.rpe = +x;
    }),
});
document.addEventListener('change', (e) => {
  const k = e.target.dataset?.rp;
  if (!k || !rapport) return;
  const brut = e.target.value.trim(),
    [bas, haut] = { m: [1, 1440], km: [0.05, 1000], hr: [40, 230] }[k],
    v = nombre(brut.replace(',', '.'), bas, haut);
  // Une valeur impossible est refusée, une case vidée efface la mesure
  if (brut && !v) return dessinerRapport();
  if (k === 'm') return corrigerRapport((w) => corrigerDuree(w, Math.round(v)));
  corrigerRapport((w) => {
    if (v) w.fait[k] = k === 'hr' ? Math.round(v) : Math.round(v * 100) / 100;
    else delete w.fait[k];
    w.fait.t = chargeFaite(w, w.fait.m, w.fait.hr);
    // L'ancienne analyse ne parle plus de ces chiffres
    delete w.ana;
  });
});
