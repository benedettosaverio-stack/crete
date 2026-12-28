// Cockpit : la séance de muscu en plein écran, une seule chose à la fois. La liste complète reste à une touche.
const CRANS = 60;
const enCockpit = () => !!live && live.vue !== 'liste';
// La série à faire maintenant : l'exercice ouvert d'abord, sinon le premier qui n'est pas fini
function serieEnCours() {
  const libre = (x) => x?.v.findIndex((s) => !s.ok) ?? -1;
  let i = live.ouv;
  if (libre(live.x[i]) < 0) i = live.x.findIndex((x) => libre(x) >= 0);
  return i < 0
    ? null
    : { i, j: libre(live.x[i]), x: live.x[i], E: EXERCICES[live.x[i].e], s: live.x[i].v[libre(live.x[i])] };
}
// Ce que vaut une série : un maxi estimé, des reps au poids du corps, ou des secondes
const valeurSerie = (E, s) =>
  !s?.r || s.k == null ? 0 : E.u || sansLest(E, s.k) ? s.r : maxiEstime(s.k, s.r);
function tendanceExercice(c) {
  const { x, E, s } = c,
    // Avec lest ou sans, les valeurs ne se comparent pas
    lest = !E.u && !sansLest(E, s.k),
    meme = (z) => E.u || !sansLest(E, z.k) === lest,
    H = (historiqueExercices()[x.e] || [])
      .filter((z) => z.id !== live.id)
      .map((z) => Math.max(0, ...z.s.filter(meme).map((q) => valeurSerie(E, q))))
      .filter(Boolean),
    fait = Math.max(0, ...x.v.filter((z) => z.ok && meme(z)).map((z) => valeurSerie(E, z))),
    vise = Math.max(fait, valeurSerie(E, s)),
    record = H.length ? Math.max(...H) : 0;
  return {
    H: H.slice(-7),
    fait,
    vise,
    record,
    bat: !!record && vise > record * 1.002,
    lest,
    u: E.u ? ' s' : lest ? ' kg' : ' reps',
  };
}
function courbeCockpit(T) {
  const P = [...T.H, ...(T.vise ? [T.vise] : [])];
  if (!T.vise) return '';
  const lisible = (v) => kilos(T.lest ? Math.round(v * 2) / 2 : Math.round(v)),
    titre = `<div class="ckm"><span>${T.bat ? 'Record en vue' : T.lest ? 'Maxi estimé' : 'Meilleure série'}</span><b class="${T.bat ? 'bat' : ''}">${lisible(T.vise)}${T.u}</b></div>`;
  if (P.length < 2) return titre;
  const L = 330,
    h = 66,
    bas = Math.min(...P),
    haut = Math.max(...P),
    X = (i) => 10 + (i / (P.length - 1)) * (L - 26),
    Y = (v) => h - 12 - ((v - bas) / Math.max(haut - bas, haut * 0.04)) * (h - 26),
    pts = P.map((v, i) => [X(i).toFixed(1), Y(v).toFixed(1)]),
    fin = pts.at(-1),
    sur = T.fait >= T.vise;
  return `${titre}<svg class="ckc" viewBox="0 0 ${L} ${h}" role="img" aria-label="Évolution sur tes dernières séances"><defs><linearGradient id="ckg"><stop stop-color="#6d3ff0"/><stop offset=".6" stop-color="#ff3d7f"/><stop offset="1" stop-color="#ffb03d"/></linearGradient></defs><path d="M${pts
    .slice(0, -1)
    .map((p) => p.join())
    .join('L')}" class="t"/><path d="M${pts.at(-2).join()}L${fin.join()}" class="t ${sur ? '' : 'p'}"/>${pts
    .slice(0, -1)
    .map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="3"/>`)
    .join('')}<circle cx="${fin[0]}" cy="${fin[1]}" r="7" class="v ${sur ? 'ok' : ''}"/></svg>`;
}
// L'anneau : des blocs qui s'éteignent un à un
const anneau = () =>
  `<svg class="ann" viewBox="-110 -110 220 220" aria-hidden="true">${[...Array(CRANS)]
    .map(
      (_, i) =>
        `<rect x="-3.600" y="-104" width="7.200" height="${i % 5 ? 15 : 20}" rx="2" transform="rotate(${(i * 360) / CRANS})" style="--c:${enRgb(teinte(0.1 + (i / CRANS) * 0.9))}"/>`,
    )
    .join('')}</svg>`;
// Une petite case par série, regroupées par exercice
const barreSeries = () =>
  `<div class="cks" aria-hidden="true">${live.x
    .map(
      (x, i) =>
        `<div style="flex:${x.v.length}">${x.v.map((s) => `<i class="${s.ok ? 'ok' : ''} ${i === live.ouv ? 'ici' : ''}"></i>`).join('')}</div>`,
    )
    .join('')}</div>`;
const reglage = (c, k) => {
  const { i, j, E, s } = c,
    v = s[k],
    p = k === 'k' ? E.pas : E.u ? 5 : 1,
    u = k === 'k' ? unite(E) : E.u ? 'secondes' : 'reps';
  return `<div class="ckr ${k} ${v != null && kilos(v).length > 4 ? 'long' : ''}"><button data-a="lpas" data-x="${i}|${j}|${k}|${-p}" aria-label="Moins">${signe('moins')}</button><label><input id="l${i}-${j}${k}" data-c="lval" data-x="${i}|${j}|${k}" type="text" inputmode="decimal" value="${v == null ? '' : kilos(v)}" placeholder="?" size="3"><span>${u}</span></label><button data-a="lpas" data-x="${i}|${j}|${k}|${p}" aria-label="Plus">${signe('plus')}</button></div>`;
};
const serieEnMots = (E, s) => (s.k == null ? s.r + ' reps' : serieLisible(E, s));
let etapeCockpit = '';
function dessinerCockpit() {
  const L = live,
    w = seances[L.id],
    c = serieEnCours(),
    commence = L.x.some((x) => x.v.some((s) => s.ok)),
    footing = w.ef && !commence && !w.efv?.[0] && !L.sansFooting;
  let cle, corps, pied;
  if (L.tenir) {
    cle = 'tenir';
    corps = `<div class="ckt"><h2>${c.E.n}</h2><p>Tiens bon</p></div><div class="cka tient">${anneau()}<b id="ck-t"></b></div>`;
    pied = '<button class="go gros" data-a="cklache">J\'ai lâché</button>';
  } else if (L.repos && c) {
    const d = L.derniere,
      X = d && L.x[d.i],
      fini = X && c.i !== d.i;
    cle = 'repos';
    corps = `<div class="cka">${anneau()}<b id="ck-t"></b><span>Repos</span></div><div class="ckn"><span>${fini ? 'Exercice suivant' : `Ensuite, série ${c.j + 1} sur ${c.x.v.length}`}</span><b>${fini ? c.E.n : serieEnMots(c.E, c.s)}</b>${fini ? `<small>${serieEnMots(c.E, c.s)}</small>` : ''}</div>${X ? `<button class="nu" data-a="ckcorr">Noté : ${serieEnMots(EXERCICES[X.e], X.v[d.j])}. Corriger</button>` : ''}`;
    pied = `<div class="ckb"><button data-a="lrep" data-x="-15" aria-label="15 secondes de moins">−15</button><button class="go" data-a="lrep" data-x="0">Passer</button><button data-a="lrep" data-x="15" aria-label="15 secondes de plus">+15</button></div>`;
  } else if (footing) {
    cle = 'footing';
    corps = `<div class="ckt"><h2>Footing facile</h2><p>${echapper(cibleEtape('run', EF_MUSCU))}</p></div><div class="ckg"><b>${w.ef}</b><span>minutes</span></div>`;
    pied =
      '<button class="go gros" data-a="ckfoot" data-x="1">C\'est fait</button><button class="nu" data-a="ckfoot" data-x="0">Passer</button>';
  } else if (c) {
    const T = tendanceExercice(c),
      ec = !c.j && c.x.kc && c.E.mt === 'b' && c.x.rs >= 90 ? echauffement(c.x.kc) : [];
    cle = c.i + '|' + c.j;
    corps = `<div class="ckt"><h2>${c.E.n}</h2><p>Série ${c.j + 1} sur ${c.x.v.length}, vise ${fourchette(c.x)}</p></div><div class="ckv">${c.E.u ? '' : reglage(c, 'k')}${reglage(c, 'r')}</div>${ec.length ? `<p class="cke"><span>Échauffement</span>${ec.map(([k, r]) => `<b>${kilos(k)}\u00a0×\u00a0${r}</b>`).join('')}</p>` : ''}<div class="ckd">${courbeCockpit(T)}</div>`;
    pied = c.E.u
      ? `<button class="go gros" data-a="cktenir">Démarrer ${c.s.r}\u00a0s</button>`
      : `<button class="go gros" data-a="lok" data-x="${c.i}|${c.j}">Série faite</button>`;
  } else {
    const reste = w.ef && !w.efv?.[1];
    cle = 'fin';
    corps = `<div class="cka plein">${anneau()}<b>${L.x.reduce((a, x) => a + x.v.length, 0)}</b><span>séries</span></div><div class="ckt"><h2>Toutes tes séries sont faites</h2>${reste ? `<p>Il te reste ${w.ef} min de footing facile, ${echapper(cibleEtape('run', EF_MUSCU))}</p>` : ''}</div>`;
    pied = `${reste ? '<button class="gros" data-a="lef" data-x="1">Footing fait</button>' : ''}<button class="go gros" data-a="lfin">Terminer la séance</button>`;
  }
  const e = ecranSeance();
  e.classList.add('ck');
  e.innerHTML = `<div class="ckh"><button class="ecr" data-a="lquit" aria-label="Mettre en pause et fermer">${signe('gauche')}</button><div><b>${echapper(w.t)}</b><span id="l-t"></span></div><button class="ecr" data-a="ckliste" aria-label="Voir toute la séance">${icone('liste')}</button></div>${barreSeries()}<div class="ckz ${cle === etapeCockpit ? '' : 'entre'}">${corps}</div><div class="ckp">${pied}</div>`;
  etapeCockpit = cle;
  rafraichirHorloge();
}
function horlogeCockpit() {
  const r = live.tenir || live.repos,
    b = $('ck-t');
  if (!r || !b) return;
  const q = (r.fin - Date.now()) / 1000,
    n = Math.ceil(q);
  if (q <= 0) {
    if (live.tenir) return finTenir(live.tenir.d);
    live.repos = null;
    bip();
    return dessinerCockpit();
  }
  if (b.textContent !== (n <= 3 ? String(n) : minuteSeconde(n))) {
    b.textContent = n <= 3 ? n : minuteSeconde(n);
    b.parentElement.classList.toggle('trois', n <= 3);
    if (n <= 3) {
      if (!live.tenir) ticCockpit();
      if (!CALME.matches)
        b.animate([{ transform: 'scale(1.7)', opacity: 0.2 }, {}], {
          duration: 420,
          easing: 'cubic-bezier(.2,.9,.3,1)',
        });
    }
  }
  const allumes = Math.ceil(borner(q / r.d, 0, 1) * CRANS);
  [...b.parentElement.querySelectorAll('rect')].forEach((x, i) => x.classList.toggle('on', i < allumes));
}
function ticCockpit() {
  try {
    const o = contexteAudio.createOscillator(),
      g = contexteAudio.createGain(),
      t = contexteAudio.currentTime;
    o.frequency.value = 520;
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(g).connect(contexteAudio.destination);
    o.start(t);
    o.stop(t + 0.1);
  } catch {}
}
// Gainage tenu : on note le temps vraiment tenu
function finTenir(s) {
  const { i, j } = live.tenir;
  live.tenir = null;
  bip();
  live.x[i].v[j].r = Math.max(1, Math.round(s));
  ACTIONS.lok(i + '|' + j);
}
Object.assign(ACTIONS, {
  ckliste: () => {
    live.vue = 'liste';
    live.tenir = null;
    ecranSeance().classList.remove('ck');
    dessinerSeance();
    ecranSeance().scrollTop = 0;
    ecranSeance().querySelector('.lx.o')?.scrollIntoView({ block: 'center' });
  },
  ckretour: () => {
    live.vue = '';
    etapeCockpit = '';
    ecranSeance().scrollTop = 0;
    dessinerSeance();
  },
  ckcorr: () => {
    const { i, j } = live.derniere;
    live.x[i].v[j].ok = 0;
    live.ouv = i;
    live.repos = live.derniere = null;
    sauverSeance(1);
    dessinerSeance();
  },
  ckfoot: (x) => {
    if (+x) return ACTIONS.lef(0);
    live.sansFooting = true;
    dessinerSeance();
  },
  cktenir: () => {
    const { i, j, s } = serieEnCours();
    live.tenir = { i, j, d: s.r, deb: Date.now(), fin: Date.now() + s.r * 1000 };
    dessinerSeance();
  },
  cklache: () => finTenir((Date.now() - live.tenir.deb) / 1000),
});
