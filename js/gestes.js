// Affichage général et réponse aux gestes (boutons data-a, champs data-c).
let renduEnAttente = false;
function afficher() {
  if (live) {
    renduEnAttente = true;
    return;
  }
  const a = document.activeElement;
  if (a && $('vue').contains(a) && a.matches('input,textarea') && a.id !== 'msg') {
    renduEnAttente = true;
    return;
  }
  renduEnAttente = false;
  const v = $('vue'),
    y = scrollY,
    foc = a?.id === 'msg' ? [a.selectionStart, a.selectionEnd] : null;
  const enOb = sansCompte() || refaitQuestionnaire;
  document.body.dataset.v = enOb ? 'ob' : vue;
  entete();
  boutonProfil();
  barreDuBas();
  v.innerHTML = enOb
    ? vueQuestionnaire()
    : !pret
      ? '<p class="mut">Chargement de ton carnet…</p>'
      : {
          jour: vueAujourdhui,
          calendrier: vueCalendrier,
          nutrition: vueNutrition,
          forme: vueProgres,
          prepa: vuePlan,
          coach: vueCoach,
          reglages: vueProfil,
        }[vue]();
  if (a?.id && document.activeElement !== a && a.matches?.('button,select') && $(a.id))
    $(a.id).focus({ preventScroll: true });
  if (foc && $('msg')) {
    $('msg').focus({ preventScroll: true });
    $('msg').setSelectionRange(...foc);
  }
  if (enOb) {
    if (reponses.i === 0 || reponses.i > questionsVisibles().length)
      document.documentElement.dataset.ciel = 'stable';
  } else {
    if (vue === 'forme') {
      monterDouble();
      dessinerCourbe();
    }
  }
  scrollTo(0, y);
  if (dialogue.open && ouverte && !dialogue.contains(document.activeElement?.closest('textarea,input')))
    ouvrirFiche(ouverte);
  ajusterTextes();
  animerEcran();
}
// Créée une seule fois : l'onglet ouvert peut ainsi s'élargir en douceur.
function barreDuBas() {
  if (!$('nav').firstChild)
    $('nav').innerHTML = Object.entries(ONGLETS)
      .map(([k, l]) => `<button data-a="vue" data-x="${k}">${icone(k)}<span>${l}</span></button>`)
      .join('');
  for (const b of $('nav').children) {
    const ouvert = b.dataset.x === vue;
    b.classList.toggle('on', ouvert);
    if (ouvert) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
}
function allerA(v) {
  fermerDiscussion();
  vue = v;
  reecriture = false;
  semTouche = semDedans = jourVise = '';
  try {
    history.replaceState(null, '', '#' + v);
  } catch {}
  afficher();
  scrollTo(0, 0);
}
function deplacerSeance(d) {
  const id = ouverte,
    w = seances[id];
  if (!estDate(d) || !w || d === w.d) return;
  dialogue.close();
  appliquerSeances([[id, { ...w, d }]], 'Déplacée au ' + dateLisible(d));
}
const modifierSeance = (id, f, msg) => {
  const w = structuredClone(seances[id]);
  f(w);
  appliquerSeances([[id, w]], msg);
};

function appliquerProposition(fil, x) {
  const p = filDe(fil)[x].p,
    avant = p.L.map(([id]) => [id, seances[id] || null]);
  p.etat = 'oui';
  if (p.R?.length)
    majConfig((c) => {
      c.rout = [...(c.rout || []), ...structuredClone(p.R)];
    });
  if (!p.L.length) {
    bulle('Routine ajoutée au calendrier');
    afficher();
  } else {
    appliquerSeances(p.L);
    // Annuler remet aussi la carte en attente
    const dire = () =>
      bulle(p.k === 'fait' ? 'Séance notée' : 'Calendrier mis à jour', () => {
        if (!p.R?.length) p.etat = 'attente';
        appliquerSeances(avant);
        enregistrerFil(fil);
      });
    // Une séance racontée au coach a droit à son rapport ; l'annulation attend sa fermeture
    if (p.k === 'fait' && p.L.length === 1) ouvrirRapport(p.L[0][0], dire);
    else dire();
  }
  enregistrerFil(fil);
  if (p.k === 'fait' && p.L.length > 1) feter(16);
}
function refuserProposition(fil, x) {
  filDe(fil)[x].p.etat = 'non';
  afficher();
  enregistrerFil(fil);
}

const ACTIONS = {
  vue: (x) => {
    pageProfil = '';
    vueRetour = '';
    if (x === 'calendrier') mois = aujourdhui();
    allerA(x);
  },
  plan: (x) => {
    plan = x;
    afficher();
  },
  aller: (x) => {
    // On ouvre la semaine sur son premier jour d'entraînement
    mois = [...Array(7)].map((_, i) => ajouterJours(x, i)).find((d) => seancesDuJour(d).length) || x;
    allerA('calendrier');
  },
  mois: (x) => {
    mois = +x
      ? versCle(new Date(versDate(mois).getFullYear(), versDate(mois).getMonth() + +x, 1, 12))
      : aujourdhui();
    afficher();
    if (+x) scrollTo(0, 0);
  },
  ouvrir: ouvrirFiche,
  acte: ouvrirActivite,
  route: (x) => {
    semaineRoute = x;
    $('route').innerHTML = routeObjectif();
  },
  neuve: (x) => ouvrirEditeur({ d: x, s: 'run', t: '', e: [], o: '', m: 45 }, null),
  deplacer: () => {
    deplacement = !deplacement;
    ouvrirFiche(ouverte);
  },
  depl: deplacerSeance,
  fermer: () => dialogue.close(),
  modifier: () => {
    const w = seances[ouverte];
    ouvrirEditeur({ ...w, e: w.e || [], o: w.o || '', x: w.x }, ouverte);
    ouverte = null;
  },
  suppr: () => {
    const i = ouverte;
    dialogue.close();
    appliquerSeances([[i, null]], 'Séance supprimée');
  },
  dupliquer: () => {
    const w = structuredClone(seances[ouverte]),
      id = nouvelId();
    for (const k of ['fait', 'rpe', 'com', 'ana', 'deb', 'tap']) delete w[k];
    w.x?.forEach((x) => delete x.f);
    delete w.rt;
    delete w.rd;
    w.id = id;
    w.d = ajouterJours(w.d, 7);
    dialogue.close();
    appliquerSeances([[id, w]], 'Copiée au ' + dateLisible(w.d));
  },
  fait: () => {
    const id = ouverte;
    modifierSeance(ouverte, (w) => {
      delete w.deb;
      w.fait = { m: Math.round(minutesSeance(w)), t: Math.round(chargePrevue(w)) };
    });
    ouvrirRapport(id);
  },
  pasfait: () =>
    modifierSeance(ouverte, (w) => {
      delete w.fait;
    }),
  rpe: (x) =>
    modifierSeance(ouverte, (w) => {
      w.rpe = +x;
    }),
  analyser: async (x, b) => {
    const id = ouverte,
      w = journee(seances[id].d).w.find((q) => q.id === id);
    b.disabled = true;
    $('ana').textContent = 'Ton coach regarde ta séance…';
    $('ana').scrollIntoView({ block: 'center', behavior: 'smooth' });
    try {
      const t = await analyser(w, (t) => {
        if (ouverte === id && $('ana')) $('ana').textContent = t;
      });
      if (seances[id])
        modifierSeance(id, (w) => {
          w.ana = t;
        });
    } catch (e) {
      if ($('ana')) $('ana').textContent = messageErreurIA(e);
      b.disabled = false;
    }
  },
  mot: async (x, b) => {
    b.disabled = true;
    $('mot').textContent = 'Ton coach lit tes derniers jours…';
    try {
      mot = await motDuJour((t) => {
        if ($('mot')) $('mot').textContent = t;
      });
      memoireLocale.s('mot', { d: aujourdhui(), t: mot });
      afficher();
    } catch (e) {
      if ($('mot')) $('mot').textContent = messageErreurIA(e);
      b.disabled = false;
    }
  },
  vol: (x) => {
    $('lvol').textContent = x;
  },
  but: (id) => ouvrirObjectif(id),
  // Ses séances à venir partent avec lui si on veut, pour repartir de zéro avec une autre prépa
  butsup: () => {
    const g = config.goals.find((g) => g.id === objectifEdite),
      n = seancesDeLaPrepa(g).length;
    if (!n) return ACTIONS.butsup2('');
    dialogue.innerHTML = `<div class="dl"><h2>Supprimer ${echapper(g.n)} ?</h2><p>${n > 1 ? `${n} séances sont prévues` : 'Une séance est prévue'} d'ici là. Ce que tu as déjà fait et tes routines restent dans tous les cas.</p><div class="act choix_"><button class="go" data-a="butsup2" data-x="1">Supprimer avec ${n > 1 ? `les ${n} séances` : 'la séance'}</button><button data-a="butsup2" data-x="">Garder ${n > 1 ? 'les séances' : 'la séance'}</button><button class="nu" data-a="fermer">Annuler</button></div></div>`;
  },
  butsup2: (tout) => {
    const i = objectifEdite,
      g = config.goals.find((g) => g.id === i),
      L = tout ? seancesDeLaPrepa(g).map((id) => [id, seances[id]]) : [];
    dialogue.close();
    prepa = null;
    majConfig((c) => {
      c.goals = c.goals.filter((g) => g.id !== i);
    });
    if (L.length) appliquerSeances(L.map(([id]) => [id, null]));
    bulle(L.length ? 'Prépa supprimée' : 'Objectif supprimé', () => {
      majConfig((c) => {
        c.goals.push(g);
      });
      if (L.length) appliquerSeances(L);
    });
  },
  reecrire: () => {
    reecriture = !reecriture;
    afficher();
  },
  // Sans précision (« Relancer »), on reprend la même période
  generer: (x) => {
    if (x) {
      const [debut, nb] = x.split('|');
      periodePrepa = [debut, +nb];
    }
    prepa = null;
    reecriture = false;
    ecrirePrepa(...periodePrepa);
    scrollTo(0, 0);
  },
  stop: () => prepa?.ctl.abort(),
  jeter: () => {
    prepa = null;
    afficher();
  },
  accepter: () => {
    accepterPrepa();
    allerA('calendrier');
    feter(26);
  },
  dire: (x) => envoyerAuCoach(x),
  taire: () => arretCoach?.abort(),
  oui: (x) => appliquerProposition(sujet, x),
  non: (x) => refuserProposition(sujet, x),
  eplus: () => {
    edition.w.e.push(etape('Bloc', 1, edition.w.e.length ? 10 : edition.w.m || 10, 75));
    edition.ouvEx = edition.w.e.length - 1;
    dessinerEditeur();
  },
  esup: (x) => {
    edition.w.e.splice(+x, 1);
    edition.ouvEx = null;
    if (!edition.w.e.length) edition.w.m = 30;
    dessinerEditeur();
  },
  garder: () => {
    if (edition.r) return enregistrerRoutine();
    const w = edition.w;
    if (!estDate(w.d)) {
      $('ed').focus();
      return;
    }
    const id = edition.id || nouvelId(),
      n = normaliserSeance(w);
    if (seances[id] && !n.x) delete seances[id].x;
    if (seances[id]) {
      seances[id] = { ...seances[id] };
      delete seances[id].h;
      delete seances[id].sn;
      delete seances[id].ef;
    }
    dialogue.close();
    appliquerSeances([[id, { ...(seances[id] || {}), ...n, id }]], 'Séance enregistrée');
  },
  seia: async () => {
    const e = edition;
    e.dem = $('dem').value;
    e.att = true;
    e.err = '';
    dessinerEditeur();
    try {
      const w = await ecrireSeanceIA(e.dem, e.w.d);
      e.w = { ...w, h: e.w.h };
      e.txt = true;
      e.coach = false;
      e.ouvEx = null;
    } catch (x) {
      e.err = messageErreurIA(x);
    }
    e.att = false;
    if (edition === e && dialogue.open) dessinerEditeur();
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b) {
    e.preventDefault();
    ACTIONS[b.dataset.a]?.(b.dataset.x, b);
  } else if (e.target === dialogue) dialogue.close();
});
dialogue.addEventListener('close', () => {
  // L’événement arrive après coup : la fenêtre a pu être rouverte entre-temps
  if (!dialogue.open) edition = ouverte = null;
});
document.addEventListener(
  'toggle',
  (e) => {
    if (e.target.id?.startsWith('d-')) detailsOuverts[e.target.id.slice(2)] = e.target.open;
    if (e.target.id === 'd-courbe' && e.target.open) dessinerCourbe();
  },
  true,
);
const lireAllure = (t) => {
  const m = /^(\d+):([0-5]\d)$/.exec(t.trim());
  return m ? +m[1] * 60 + +m[2] : 0;
};
document.addEventListener('input', (e) => {
  const t = e.target,
    d = t.dataset;
  if (t.id === 'msg') saisie = t.value;
  if (!edition) return;
  if (d.c === 'ee') {
    edition.w.e[d.i][d.k] = d.k === 'n' ? t.value : +t.value || 0;
  } else if (d.c === 'ew' && t.tagName !== 'SELECT') {
    edition.w[d.k] = d.k === 'm' ? +t.value || 0 : t.value;
    if (d.k === 'm') marquerDuree();
  }
});
document.addEventListener('change', (e) => {
  const t = e.target,
    d = t.dataset;
  let v = t.value;
  switch (d.c) {
    case 'ew':
      if (d.k === 's') changerSport(v);
      break;
    case 'gen':
      majConfig((c) => {
        c.gen[d.k] = ['notes', 'mat', 'niveau'].includes(d.k)
          ? v
          : d.k === 'force' || d.k === 'courses'
            ? borner(v, 0, 7)
            : d.k === 'cyc'
              ? +v
              : borner(v, 1, 35);
      });
      break;
    case 'aut':
      majConfig((c) => {
        c.gen.aut = listeSports(v);
      });
      break;
    case 'p': {
      let n = v;
      if (d.k === 'pace' || d.k === 'css') {
        n = lireAllure(v);
        if (n < 60 || n > 900) {
          bulle("Écris l'allure en minutes:secondes, par exemple 5:07");
          t.value = allure(config.p[d.k]);
          return;
        }
      } else if (d.k === 'an' || d.k === 'taille' || d.k === 'poids') {
        n = v === '' ? '' : +v.replace(',', '.');
        const [a, b] = { an: [1925, new Date().getFullYear() - 15], taille: [100, 230], poids: [30, 250] }[
          d.k
        ];
        if (n !== '' && !(n >= a && n <= b)) {
          bulle('Entre une valeur entre ' + a + ' et ' + b);
          t.value = config.p[d.k] ?? '';
          return;
        }
      } else if (!['nom', 'bio', 'ville'].includes(d.k)) {
        n = +v;
        if (!(n >= 25 && n <= 600)) {
          bulle('Valeur hors limites');
          t.value = config.p[d.k];
          return;
        }
      }
      majConfig((c) => {
        c.p[d.k] = n;
        c.defaut = false;
      });
      break;
    }
    case 'z': {
      const l = [...config.p[d.k]];
      l[d.i] = +v;
      if (l.some((x, i) => !(x > 40) || x > 230 || (i && x <= l[i - 1]))) {
        bulle('Chaque zone doit commencer plus haut que la précédente');
        t.value = config.p[d.k][d.i];
        return;
      }
      majConfig((c) => {
        c.p[d.k] = l;
        c.defaut = false;
      });
      break;
    }
    case 'depl':
      deplacerSeance(v);
      break;
    case 'com':
      if (ouverte)
        modifierSeance(ouverte, (w) => {
          w.com = v;
        });
      break;
  }
});
document.addEventListener('focusout', () =>
  setTimeout(() => {
    if (renduEnAttente) afficher();
  }, 120),
);
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'saisie') {
    const t = saisie.trim();
    if (t && coachOccupe) bulle(`Ton coach finit de répondre dans ${SUJETS[coachOccupe].n}`);
    else if (t) {
      saisie = '';
      $('msg').value = '';
      envoyerAuCoach(t);
    }
  }
});
let glisse = null;
document.addEventListener('dragstart', (e) => {
  glisse = e.target.dataset?.id;
  if (glisse) e.dataTransfer.setData('text/plain', glisse);
});
document.addEventListener('dragover', (e) => {
  const j = e.target.closest?.('.jr');
  if (glisse && j) {
    e.preventDefault();
    if (!j.classList.contains('vise')) {
      document.querySelector('.vise')?.classList.remove('vise');
      j.classList.add('vise');
    }
  }
});
document.addEventListener('dragend', () => {
  glisse = null;
  document.querySelector('.vise')?.classList.remove('vise');
});
document.addEventListener('drop', (e) => {
  const j = e.target.closest?.('.jr');
  if (glisse && j) {
    e.preventDefault();
    const i = glisse;
    glisse = null;
    if (seances[i] && seances[i].d !== j.dataset.d)
      appliquerSeances([[i, { ...seances[i], d: j.dataset.d }]], 'Déplacée au ' + dateLisible(j.dataset.d));
  }
});
for (const n of ['pointermove', 'pointerdown'])
  document.addEventListener(n, (e) => {
    const s = e.target.closest?.('#pmc');
    if (!s || !repereCourbe) return;
    const x = e.clientX - s.getBoundingClientRect().left,
      i = Math.round(((x - repereCourbe.mg) / (repereCourbe.L - repereCourbe.mg - 8)) * repereCourbe.N);
    lirePointCourbe(repereCourbe.c[Math.round(borner(i, 0, repereCourbe.N))]);
  });
let largeur = innerWidth,
  minuteurTaille;
addEventListener('resize', () => {
  if (innerWidth === largeur) return;
  largeur = innerWidth;
  clearTimeout(minuteurTaille);
  minuteurTaille = setTimeout(afficher, 120);
});
addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (h !== vue && (ONGLETS[h] || h === 'reglages')) allerA(h);
});

// Entrée envoie le message au coach ; Maj + Entrée passe à la ligne
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229 || e.target.id !== 'msg') return;
  e.preventDefault();
  $('saisie').requestSubmit();
});
