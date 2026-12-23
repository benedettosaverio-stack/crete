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
    foc = a?.id === 'msg' ? [a.selectionStart, a.selectionEnd] : null,
    sx = v.querySelector('.sais')?.scrollLeft;
  const enOb = sansCompte() || refaitQuestionnaire;
  document.body.dataset.v = enOb ? 'ob' : vue;
  entete();
  boutonProfil();
  $('nav').innerHTML = Object.entries(ONGLETS)
    .map(
      ([k, l]) =>
        `<button data-a="vue" data-x="${k}" class="${k === vue ? 'on' : ''}" ${k === vue ? 'aria-current="page"' : ''}>${icone(k)}${l}</button>`,
    )
    .join('');
  v.innerHTML = enOb
    ? vueQuestionnaire()
    : !pret
      ? '<p class="mut">Chargement de ton carnet…</p>'
      : {
          jour: vueAujourdhui,
          calendrier: vueCalendrier,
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
  if (sx) v.querySelector('.sais').scrollLeft = sx;
  if (enOb) {
    if (reponses.i === 0 || reponses.i > questionsVisibles().length) $('ciel').dataset.ciel = 'stable';
  } else {
    if (vue === 'jour') dessinerMarches();
    if (vue === 'forme') dessinerCourbe();
  }
  scrollTo(0, y);
  if (dialogue.open && ouverte && !dialogue.contains(document.activeElement?.closest('textarea,input')))
    ouvrirFiche(ouverte);
  animerEcran();
}
function allerA(v) {
  vue = v;
  try {
    history.replaceState(null, '', '#' + v);
  } catch {}
  afficher();
  scrollTo(0, 0);
  if (v === 'coach' && discussion.length) allerEnBas();
  if (v === 'calendrier') centrerJour();
}
const centrerJour = () => {
  if (petitEcran() && mois.slice(0, 7) === aujourdhui().slice(0, 7))
    requestAnimationFrame(() => $('j' + mois)?.scrollIntoView({ block: 'center' }));
};
const modifierSeance = (id, f, msg) => {
  const w = structuredClone(seances[id]);
  f(w);
  appliquerSeances([[id, w]], msg);
};

const ACTIONS = {
  vue: (x) => {
    pageProfil = '';
    vueRetour = '';
    allerA(x);
  },
  plan: (x) => {
    plan = x;
    afficher();
  },
  aller: (x) => {
    mois = x;
    allerA('calendrier');
  },
  mois: (x) => {
    mois = +x
      ? versCle(new Date(versDate(mois).getFullYear(), versDate(mois).getMonth() + +x, 1, 12))
      : aujourdhui();
    afficher();
    +x ? scrollTo(0, 0) : centrerJour();
  },
  ouvrir: ouvrirFiche,
  acte: ouvrirActivite,
  neuve: (x) => ouvrirEditeur({ d: x, s: 'run', t: '', e: [], o: '', m: 45 }, null),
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
    for (const k of ['fait', 'rpe', 'com', 'ana', 'deb']) delete w[k];
    w.x?.forEach((x) => delete x.f);
    delete w.rt;
    delete w.rd;
    w.id = id;
    w.d = ajouterJours(w.d, 7);
    dialogue.close();
    appliquerSeances([[id, w]], 'Copiée au ' + dateLisible(w.d));
  },
  fait: () => {
    modifierSeance(ouverte, (w) => {
      delete w.deb;
      w.fait = { m: Math.round(minutesSeance(w)), t: Math.round(chargePrevue(w)) };
    });
    feter(16);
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
  sem: (x) => {
    semaineChoisie = +x;
    afficher();
  },
  but: ouvrirObjectif,
  butsup: () => {
    const i = objectifEdite,
      g = config.goals.find((g) => g.id === i);
    dialogue.close();
    majConfig((c) => {
      c.goals = c.goals.filter((g) => g.id !== i);
    });
    bulle('Objectif supprimé', () =>
      majConfig((c) => {
        c.goals.push(g);
      }),
    );
  },
  dsp: (x) => {
    const [i, s] = x.split('|');
    majConfig((c) => {
      const l = c.dispo[i].s;
      c.dispo[i].s = l.includes(s) ? l.filter((y) => y !== s) : [...l, s];
    });
  },
  generer: () => {
    prepa = null;
    ecrirePrepa(debutPrepa, nbSemaines);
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
  vider: () => {
    const v = discussion;
    discussion = [];
    afficher();
    ecrire([['chat/main', { l: [] }]]).catch(() => {});
    bulle('Discussion effacée', () => {
      discussion = v;
      afficher();
      ecrire([['chat/main', { l: JSON.parse(JSON.stringify(v.slice(-30))) }]]).catch(() => {});
    });
  },
  oui: (x) => {
    const p = discussion[x].p;
    p.etat = 'oui';
    if (p.R?.length)
      majConfig((c) => {
        c.rout = [...(c.rout || []), ...structuredClone(p.R)];
      });
    if (!p.L.length) {
      bulle('Routine ajoutée au calendrier');
      afficher();
    } else appliquerSeances(p.L, 'Calendrier mis à jour');
    enregistrerFil();
  },
  non: (x) => {
    discussion[x].p.etat = 'non';
    afficher();
    enregistrerFil();
  },
  eplus: () => {
    edition.w.e.push(etape('Bloc', 1, edition.w.e.length ? 10 : edition.w.m || 10, 75));
    detailsOuverts.etapes = true;
    dessinerEditeur();
  },
  esup: (x) => {
    edition.w.e.splice(+x, 1);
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
    } catch (x) {
      e.err = messageErreurIA(x);
    }
    e.att = false;
    if (edition === e && dialogue.open) dessinerEditeur();
  },
};
const enregistrerFil = () =>
  ecrire([['chat/main', { l: JSON.parse(JSON.stringify(discussion.slice(-30))) }]]).catch(() => {});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b) {
    e.preventDefault();
    ACTIONS[b.dataset.a]?.(b.dataset.x, b);
  } else if (e.target === dialogue) dialogue.close();
});
dialogue.addEventListener('close', () => {
  edition = ouverte = null;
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
  } else return;
  if ($('ap'))
    $('ap').innerHTML =
      profilSeance({ ...edition.w, e: edition.w.e.map(normaliserEtape) }) +
      `<p class="sm mut">${dureeLisible(minutesSeance({ ...edition.w, e: edition.w.e.map(normaliserEtape) }))}, charge ${Math.round(chargePrevue({ ...edition.w, e: edition.w.e.map(normaliserEtape) }))}</p>`;
});
document.addEventListener('change', (e) => {
  const t = e.target,
    d = t.dataset;
  let v = t.value;
  switch (d.c) {
    case 'ew':
      if (d.k === 's') {
        const s0 = v.split(':');
        v = s0[0];
        edition.w.s = v;
        delete edition.w.sn;
        if (v === 'autre') edition.w.sn = s0[1] || '';
        if (v === 'force' || v === 'repos') {
          edition.w.m = v === 'repos' ? 0 : Math.round(minutesSeance(edition.w));
          edition.w.e = [];
        }
        if (v === 'force') {
          const m_ = rotationMuscu()[indiceSuivant(rotationMuscu())];
          edition.w = {
            ...edition.w,
            ...construireMuscu(m_, edition.w.d, config.dispo[jourSemaine(edition.w.d)]?.m || 60),
            d: edition.w.d,
          };
        } else {
          delete edition.w.x;
          delete edition.w.mt;
        }
        dessinerEditeur();
      } else if (d.k === 'h') edition.w.h = v;
      break;
    case 'mod':
      if (v) {
        const b_ = MODELES_SEANCES[v];
        delete edition.w.x;
        delete edition.w.sn;
        edition.w = {
          ...edition.w,
          ...structuredClone(b_),
          ...(b_.mt
            ? construireMuscu(b_.mt, edition.w.d, config.dispo[jourSemaine(edition.w.d)]?.m || 60)
            : {}),
          d: edition.w.d,
        };
        edition.w.e ??= [];
        edition.w.o ??= '';
        dessinerEditeur();
      }
      break;
    case 'dispo':
      majConfig((c) => {
        c.dispo[d.i].m = Math.round(borner(v, 0, 600));
      });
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
    case 'gend':
      debutPrepa = v;
      break;
    case 'genn':
      nbSemaines = +v;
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
        n = v === '' ? '' : +v;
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
      if (estDate(v) && ouverte) {
        const i = ouverte,
          w = seances[i];
        dialogue.close();
        appliquerSeances([[i, { ...w, d: v }]], 'Déplacée au ' + dateLisible(v));
      }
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
    if (t && !coachOccupe) {
      saisie = '';
      $('msg').value = '';
      envoyerAuCoach(t);
    }
  }
  if (e.target.id === 'fbut') {
    const g = {
      id: objectifEdite || nouvelId(),
      n: $('gn').value.trim(),
      d: $('gd').value,
      k: $('gk').value,
      ...($('gk').value === 'autre' ? { sn: nettoyerNom($('gsn').value) } : {}),
      pr: $('gp').value,
      o: $('go').value.trim(),
      max: +$('gm').value || '',
    };
    dialogue.close();
    majConfig((c) => {
      c.goals = c.goals.filter((x) => x.id !== g.id).concat(g);
    });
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
