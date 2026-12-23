// Profil : photo, présentation, réglages rangés par thème.
let pageProfil = '',
  vueRetour = '',
  photo = '',
  cadrage = null;
const avatar = (c = '') =>
  photo
    ? `<img class="av ${c}" src="${photo}" alt="">`
    : `<span class="av ${c}" aria-hidden="true">${echapper((config.p.nom || 'K')[0].toUpperCase())}</span>`;
function boutonProfil() {
  const b = $('breg');
  b.innerHTML = pret && config.compte ? avatar('p') : icone('profil');
  b.classList.toggle('on', vue === 'reglages');
  b.dataset.bugs = BUGS.liste?.length || '';
}
async function lirePhoto() {
  try {
    const s = await db.doc(cheminDoc('x/photo')).get(),
      i = s.exists && s.data().i;
    photo = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(i || '') ? i : '';
    boutonProfil();
    if (vue === 'reglages') afficher();
  } catch {}
}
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
const PAGES_PROFIL = {
  moi: ['Modifier mon profil', 'profil'],
  seuils: ['Seuils et zones', 'coeur'],
  dispo: ['Disponibilités et volume', 'calendrier'],
  muscu: ['Muscu', 'force'],
  sante: ['Santé et matériel', 'calme'],
  activites: ['Importer mes activités', 'fichier'],
  bugs: ['Bugs signalés', 'autre'],
  compte: ['Compte et confidentialité', 'cle'],
};
const resumePage = (k) =>
  ({
    seuils: () => allure(config.p.pace) + '/km, FTP ' + config.p.ftp + ' W, FC max ' + config.p.max,
    dispo: () => dureeLisible(config.dispo.reduce((a, x) => a + x.m, 0)) + ' max par semaine',
    muscu: () =>
      config.gen.force
        ? config.gen.force + ' par semaine, ' + BUTS_MUSCU[reglagesMuscu().but].toLowerCase()
        : 'Aucune séance',
    sante: () => (config.gen.notes ? 'Renseigné' : 'À compléter'),
    activites: () =>
      toutesActivites().length
        ? toutesActivites().length + ' importée' + (toutesActivites().length > 1 ? 's' : '')
        : 'Garmin, Strava, Coros',
    bugs: () => (BUGS.liste?.length ? BUGS.liste.length + ' à corriger' : 'Aucun'),
    compte: () => CRETE.session?.user.email || '',
  })[k]?.() || '';
const lignePage = (k) =>
  `<button data-a="pg" data-x="${k}">${icone(PAGES_PROFIL[k][1])}<span>${PAGES_PROFIL[k][0]}<small>${echapper(resumePage(k))}</small></span></button>`;
const champsZones = (k) =>
  `<p class="sm mut" style="margin-top:16px">Tes zones, début en bpm</p><div class="zs">${config.p[k].map((v, i) => `<label><u style="height:${14 + i * 13}px;background:var(--z${i + 1})"></u>Z${i + 1}<input id="${k}${i}" data-c="z" data-k="${k}" data-i="${i}" type="number" inputmode="numeric" value="${v}"></label>`).join('')}</div>`;
const champValeur = (k, l, u = '', t = 'number', x = 'inputmode="numeric"') =>
  `<label class="va">${l}<span><input id="p-${k}" data-c="p" data-k="${k}" type="${t}" ${x} value="${echapper(['pace', 'css'].includes(k) ? allure(config.p[k]) : (config.p[k] ?? ''))}">${u ? `<i>${u}</i>` : ''}</span></label>`;
const groupe = (s, t, h, ic = s) =>
    `<div class="gp" style="${styleSport(s)}"><h3>${icone(ic)}${t}</h3>${h}</div>`,
  attrsAllure = 'inputmode="numeric" pattern="\\d+:\\d\\d"';
const CONTENU_PAGES = {
  moi: () => `<div class="phot">${avatar('g')}<div class="act"><label class="lsel" for="fph" role="button" tabindex="0">${photo ? 'Changer la photo' : 'Ajouter une photo'}</label>${photo ? '<button data-a="phsup">Retirer</button>' : ''}</div></div><div class="gri" style="margin-top:22px"><label>Prénom ou pseudo<input id="p-nom" data-c="p" data-k="nom" maxlength="40" value="${echapper(config.p.nom)}"></label><label>Ville<input id="p-ville" data-c="p" data-k="ville" maxlength="60" value="${echapper(config.p.ville || '')}"></label></div><label style="margin-top:12px">Présentation<textarea id="p-bio" data-c="p" data-k="bio" maxlength="200" placeholder="Ce que tu pratiques, ce que tu prépares">${echapper(config.p.bio || '')}</textarea></label>
 <h3 style="margin-top:28px">Tes mensurations</h3><div class="vs mx">${champValeur('poids', 'Poids', 'kg', 'number', 'inputmode="decimal" step="any" placeholder="…"')}${champValeur('taille', 'Taille', 'cm', 'number', 'inputmode="numeric" placeholder="…"')}${champValeur('an', 'Année de naissance', '', 'number', 'inputmode="numeric" placeholder="…"')}</div><p class="mut sm" style="margin-top:14px">Toi seul vois ton profil. Ta photo, ta ville et ta présentation ne sont pas envoyées à l'IA.</p>`,
  seuils: () =>
    `<p class="mut">${config.defaut ? 'Valeurs par défaut : remplace-les par les tiennes.' : 'Touche une valeur pour la changer. Allures, watts, FC et charges se recalculent aussitôt.'}</p><div class="gs">${groupe('run', 'Course', `<div class="vs">${champValeur('pace', 'Allure seuil', '/km', 'text', attrsAllure)}${champValeur('ltR', 'FC seuil', 'bpm')}</div>${champsZones('zr')}`)}${groupe('bike', 'Vélo', `<div class="vs">${champValeur('ftp', 'FTP', 'W')}${champValeur('ltB', 'FC seuil', 'bpm')}</div>${champsZones('zb')}`)}${groupe('swim', 'Natation', `<div class="vs">${champValeur('css', 'Allure CSS', '/100 m', 'text', attrsAllure)}</div>`)}${groupe('comp', 'Cœur', `<div class="vs">${champValeur('max', 'FC max', 'bpm')}${champValeur('rep', 'FC de repos', 'bpm')}</div>`, 'coeur')}</div>`,
  dispo: () => {
    const g = config.gen;
    return `<p class="mut">Le maximum par jour, et les sports possibles. Ton coach ne dépasse jamais. 0 : repos.</p><div style="margin-top:10px">${config.dispo.map((x, i) => `<div class="dj"><b>${JOURS_LONGS[i]}</b><input id="dm${i}" data-c="dispo" data-i="${i}" type="number" inputmode="numeric" min="0" max="600" step="5" value="${x.m}" aria-label="Minutes le ${JOURS_LONGS[i]}"><div class="pus">${['run', 'bike', 'swim', 'force', 'autre'].map((s) => `<button class="tog ${x.s.includes(s) ? 'on' : ''}" aria-pressed="${x.s.includes(s)}" data-a="dsp" data-x="${i}|${s}">${s === 'autre' ? echapper(nomsAutresSports()) : SPORTS_BASE[s]}</button>`).join('')}</div></div>`).join('')}</div>
 <label style="margin-top:18px">Tes autres sports, séparés par des virgules<input id="gaut" data-c="aut" maxlength="200" placeholder="Football, escalade, yoga" value="${echapper((g.aut || []).join(', '))}"></label><h3 style="margin:30px 0 12px">Volume et progression</h3><div class="gri"><label>Volume actuel (h/sem)<input id="gnow" data-c="gen" data-k="now" type="number" step=".5" min="1" max="30" value="${g.now}"></label><label>Pic par défaut (h/sem)<input id="gmax" data-c="gen" data-k="max" type="number" step=".5" min="2" max="35" value="${g.max}"></label><label>Rythme<select id="gcyc" data-c="gen" data-k="cyc"><option value="3" ${g.cyc == 3 ? 'selected' : ''}>3 semaines de charge, 1 de récup</option><option value="2" ${g.cyc == 2 ? 'selected' : ''}>2 semaines de charge, 1 de récup</option></select></label><label>Niveau<select id="gniv" data-c="gen" data-k="niveau">${['débutant', 'intermédiaire', 'confirmé', 'expert'].map((n) => `<option ${n === g.niveau ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>`;
  },
  muscu: () => reglagesMuscuHtml(),
  sante: () =>
    `<label>Blessures, douleurs, préférences, obligations<textarea id="gnotes" data-c="gen" data-k="notes" maxlength="2500" style="min-height:150px">${echapper(config.gen.notes)}</textarea></label><label style="margin-top:16px">Ce que tu as sous la main<textarea id="gmat" data-c="gen" data-k="mat" maxlength="1200">${echapper(config.gen.mat)}</textarea></label><p class="mut sm" style="margin-top:14px">Ces informations sont transmises à l'IA pour adapter tes séances.</p>`,
  activites: () =>
    `<p>${toutesActivites().length} importée${toutesActivites().length > 1 ? 's' : ''}. Elles se rattachent toutes seules aux séances du même jour.</p><p class="mut sm" style="max-width:66ch;margin-top:8px">Exporte ta séance depuis Garmin Connect, Strava ou Coros en .tcx ou .gpx, puis choisis le fichier. La charge vient de la puissance à vélo si elle existe, de la FC moyenne sinon, et la muscu compte 33 points par heure.</p><label class="fich" for="fic" role="button" tabindex="0">Importer des fichiers</label>`,
  bugs: () => pageBugs(),
  compte: () =>
    `<p class="mut" style="overflow-wrap:anywhere">${echapper(CRETE.session?.user.email)}</p><div class="li"><button data-a="chmdp">Changer de mot de passe</button><button data-a="exporter">Télécharger mes données</button><button data-a="confid">Confidentialité</button><button data-a="sortir">Me déconnecter</button><button class="d" data-a="effacer">Supprimer mon compte</button></div>`,
};
function vueProfil() {
  if (pageProfil && PAGES_PROFIL[pageProfil])
    return `<button class="ret" data-a="retour">‹ ${vueRetour ? ONGLETS[vueRetour] : 'Profil'}</button><h2 style="margin-bottom:12px">${PAGES_PROFIL[pageProfil][0]}</h2>${CONTENU_PAGES[pageProfil]()}`;
  const l = seancesFaites(),
    P = config.p,
    sp = {};
  for (const x of l) {
    const n = nomSport(x.s);
    sp[n] = (sp[n] || 0) + 1;
  }
  const fav = Object.entries(sp)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map((x) => x[0]);
  return `<div class="moi_">${avatar('g')}<div><h2>${echapper(P.nom) || 'Ton profil'}</h2><p class="mut">${[P.ville && echapper(P.ville), config.gen.niveau.replace(/^./, (x) => x.toUpperCase())].filter(Boolean).join(' · ')}</p></div></div>${P.bio ? `<p style="margin-top:12px;max-width:60ch;overflow-wrap:anywhere">${echapper(P.bio)}</p>` : ''}<div class="act"><button data-a="pg" data-x="moi">Modifier mon profil</button></div>
 <div class="trio" style="margin-top:22px"><div><div class="big">${l.length}</div><span>séance${l.length > 1 ? 's' : ''} faite${l.length > 1 ? 's' : ''}</span></div><div><div class="big">${Math.round(l.reduce((a, x) => a + x.m, 0) / 60)}</div><span>heures</span></div><div><div class="big">${semainesAffilee(l)}</div><span>semaine${semainesAffilee(l) > 1 ? 's' : ''} d'affilée</span></div></div>${fav.length ? `<p class="mut sm" style="margin-top:10px">Surtout ${echapper(fav.join(', ').toLowerCase())}</p>` : ''}
 <section class="sec"><h2>Mon entraînement</h2><p class="mut sm" style="margin-top:4px">Ce que ton coach utilise pour écrire tes séances.</p><div class="li ico">${['seuils', 'dispo', 'muscu', 'sante'].map(lignePage).join('')}<button data-a="refaire">${icone('prepa')}<span>Refaire le questionnaire<small>Repartir sur un nouvel objectif</small></span></button></div></section>
 <section class="sec"><h2>Mes données</h2><div class="li ico">${['activites', 'compte', ...(BUGS.liste ? ['bugs'] : [])].map(lignePage).join('')}</div></section>`;
}
Object.assign(ACTIONS, {
  pg: (x) => {
    vueRetour = vue === 'reglages' ? '' : vue;
    pageProfil = x;
    allerA('reglages');
  },
  retour: () => {
    pageProfil = '';
    const r = vueRetour;
    vueRetour = '';
    allerA(r || 'reglages');
  },
  confid: () => {
    location.href = '/confidentialite.html';
  },
  phsup: () => {
    const p = photo,
      g = (v) => ecrire([['x/photo', v ? { i: v } : null]]).catch(() => {});
    photo = '';
    g('');
    afficher();
    bulle('Photo retirée', () => {
      photo = p;
      g(p);
      afficher();
    });
  },
  phok: () => {
    const c = document.createElement('canvas');
    c.width = c.height = 360;
    dessinerPhoto(c);
    const i = c.toDataURL('image/jpeg', 0.86);
    photo = i;
    dialogue.close();
    afficher();
    ecrire([['x/photo', { i }]]).then(
      () => bulle('Photo enregistrée'),
      () => {},
    );
  },
});
/* --- recadrage de la photo --- */
function dessinerPhoto(c) {
  const { im, z, x, y } = cadrage,
    S_ = c.width,
    b = Math.max(S_ / im.naturalWidth, S_ / im.naturalHeight) * z,
    w = im.naturalWidth * b,
    h = im.naturalHeight * b,
    g = c.getContext('2d');
  g.fillStyle = '#5b2be0';
  g.fillRect(0, 0, S_, S_);
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, (S_ - w) * x, (S_ - h) * y, w, h);
}
function ouvrirCadrage() {
  dialogue.innerHTML = `<div class="dl"><button class="x" data-a="fermer">Annuler</button><h2>Cadre ta photo</h2><p class="mut">Glisse pour la déplacer.</p><canvas id="cph" width="600" height="600"></canvas><label>Zoom<input type="range" id="zph" min="1" max="4" step=".01" value="1"></label><div class="act"><button class="go gros" data-a="phok">Enregistrer</button></div></div>`;
  if (!dialogue.open) dialogue.showModal();
  dessinerPhoto($('cph'));
}
document.addEventListener('change', (e) => {
  if (e.target.id !== 'fph') return;
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (f.size > 3e7) {
    bulle('Photo trop lourde, 30 Mo maximum');
    return;
  }
  const r = new FileReader(),
    im = new Image();
  im.onload = () => {
    cadrage = { im, z: 1, x: 0.5, y: 0.5 };
    edition = ouverte = null;
    ouvrirCadrage();
  };
  im.onerror = () => bulle("Cette image ne s'ouvre pas. Essaie un JPEG ou un PNG.");
  r.onload = () => {
    im.src = r.result;
  };
  r.readAsDataURL(f);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'zph') {
    cadrage.z = +e.target.value;
    dessinerPhoto($('cph'));
  }
});
{
  let p = null;
  document.addEventListener('pointerdown', (e) => {
    if (e.target.id === 'cph') {
      p = [e.clientX, e.clientY];
      try {
        e.target.setPointerCapture(e.pointerId);
      } catch {}
    }
  });
  document.addEventListener('pointermove', (e) => {
    if (!p || e.target.id !== 'cph') return;
    const c = e.target,
      L = c.clientWidth,
      { im, z } = cadrage,
      b = Math.max(L / im.naturalWidth, L / im.naturalHeight) * z,
      m = (d, t) => (Math.abs(L - t) > 1 ? d / (L - t) : 0);
    cadrage.x = borner(cadrage.x + m(e.clientX - p[0], im.naturalWidth * b), 0, 1);
    cadrage.y = borner(cadrage.y + m(e.clientY - p[1], im.naturalHeight * b), 0, 1);
    p = [e.clientX, e.clientY];
    dessinerPhoto(c);
  });
  for (const n of ['pointerup', 'pointercancel'])
    document.addEventListener(n, () => {
      p = null;
    });
}
// Les champs fichier restent hors des vues : un rafraîchissement pendant le choix ne perd pas le fichier.
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('label[role=button]')) {
    e.preventDefault();
    $(e.target.htmlFor).click();
  }
});

Object.assign(ACTIONS, {
  exporter: () => {
    const { user } = CRETE.session,
      reelles = Object.fromEntries(Object.entries(seances).filter(([i, w]) => occurrences.get(i) !== w)),
      contenu = {
        exporte: new Date().toISOString(),
        email: user.email,
        profil: config,
        seances: reelles,
        activites,
        discussion,
        photo,
      };
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(
      new Blob([JSON.stringify(contenu, null, 2)], { type: 'application/json' }),
    );
    lien.download = `kaizen-mes-donnees-${aujourdhui()}.json`;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(lien.href), 6e4);
  },
  copierBugs: async () => {
    const t = BUGS.liste.map(
      (b) => `${b.message}\n${b.nb} fois, version ${b.version}, écran ${b.ecran}, ${b.appareil}\n${b.detail}`,
    );
    try {
      await navigator.clipboard.writeText(t.join('\n\n'));
      bulle('Liste copiée');
    } catch {
      bulle('La copie a échoué');
    }
  },
  bugCorrige: async (id) => {
    const { data } = await CRETE.sb.rpc('clore_bug', { p_id: +id });
    if (data) BUGS.liste = BUGS.liste.filter((b) => b.id !== +id);
    bulle(data ? "Bug clos. Il reviendra s'il se reproduit." : "Ça n'a pas marché");
    afficher();
  },
});
