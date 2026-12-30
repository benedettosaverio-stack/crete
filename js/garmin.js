// La montre Garmin : relier son compte, récupérer les séances, et compléter le tapis oublié.
const PAGE_CLE_GARMIN = 'https://connect.garmin.com/app/settings/personalApiToken',
  HISTORIQUE_GARMIN = 180, // jours repris à la première liaison
  REPOS_GARMIN = 10 * 60e3; // une vérification toutes les 10 minutes au plus
let montre = null, // { c: clé chiffrée, vu: dernier jour récupéré }
  garminOccupe = false,
  garminErreur = '',
  garminDernier = 0;
const MOTS_GARMIN = {
  cle: 'Garmin refuse cette clé. Crées-en une nouvelle, puis colle-la ici.',
  charge: 'Garmin demande de patienter. Réessaie dans quelques minutes.',
  reseau: 'Pas de réseau. Réessaie.',
  connexion: 'Reconnecte-toi à Kaizen, puis réessaie.',
};
const motGarmin = (e) => MOTS_GARMIN[e?.code] || 'Garmin ne répond pas. Réessaie plus tard.';

const contenuTrie = (o) => JSON.stringify(o, Object.keys(o).sort()),
  memeContenu = (x, y) => contenuTrie(x) === contenuTrie(y);
// Ajoute les activités de la montre à celles déjà connues. Un fichier importé pour la même séance s'efface.
function fusionnerMontre(L, avant) {
  const M = structuredClone(avant),
    neuves = [];
  for (const { z, ...r } of L) {
    const k = r.d.slice(0, 7),
      a = {
        ...r,
        z,
        t: r.t || SPORTS_BASE[r.s],
        al: r.s === 'run' && r.km ? allure((r.m * 60) / r.km) + ' /km' : '',
      },
      l = (M[k] ||= []),
      i = l.findIndex((x) => x.id === a.id);
    // La base range les champs dans un autre ordre : on compare le contenu
    if (i >= 0) {
      if (memeContenu(l[i], a)) continue;
      l[i] = a;
    } else {
      neuves.push(a);
      M[k] = l
        .filter((x) => !(x.id[0] === 'f' && x.s === a.s && Math.abs(debutActivite(x) - z) < 3 * 60e3))
        .concat(a);
    }
    M[k].sort((x, y) => debutActivite(x) - debutActivite(y));
  }
  return { M, neuves };
}
async function lireMontre() {
  try {
    const s = await db.doc(cheminDoc('x/garmin')).get();
    montre = s.exists ? s.data() : null;
  } catch {}
  if (vue === 'reglages') afficher();
  recupererMontre();
}
async function recupererMontre(demande) {
  if (!montre?.c || garminOccupe || (!demande && Date.now() - garminDernier < REPOS_GARMIN)) return;
  garminOccupe = true;
  garminDernier = Date.now();
  if (demande) afficher();
  const T = aujourdhui(),
    lien = montre;
  try {
    const { l } = await CRETE.api('/api/garmin', {
      coffre: lien.c,
      // Une montre se synchronise parfois avec quelques jours de retard
      depuis: ajouterJours(lien.vu || T, lien.vu ? -5 : -HISTORIQUE_GARMIN),
      jusqua: ajouterJours(T, 1),
    });
    // Un enregistrement est en route : ses données d'abord
    await fileEcriture;
    if (montre !== lien) return;
    const { M, neuves } = fusionnerMontre(l, activites),
      ops = Object.keys(M)
        .filter((k) => JSON.stringify(M[k]) !== JSON.stringify(activites[k]))
        .map((k) => ['a/' + k, { l: M[k] }]);
    garminErreur = '';
    if (lien.vu !== T) {
      montre = { ...lien, vu: T };
      ops.push(['x/garmin', montre]);
    }
    activites = M;
    recalculer();
    if (ops.length) ecrire(ops).catch(() => {});
    if (neuves.length)
      bulle(
        neuves.length > 1 ? neuves.length + ' séances récupérées' : `${neuves[0].t} récupérée de ta montre`,
      );
    else if (demande) bulle('Tout est à jour');
  } catch (e) {
    garminErreur = motGarmin(e);
    if (demande) bulle(garminErreur);
  } finally {
    garminOccupe = false;
    if (!live && !rapportOuvert() && !dialogue.open) afficher();
  }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !live) recupererMontre();
});

const pageActivites = () => {
  const n = toutesActivites().length,
    vues = toutesActivites().filter((a) => a.id[0] === 'g').length;
  return `${
    montre?.c
      ? `<div class="grp mtr"><div class="ok_">${icone('coche')}<span><b>Garmin reliée</b><small>${vues ? `${vues} séance${vues > 1 ? 's' : ''} récupérée${vues > 1 ? 's' : ''}` : 'Tes séances arrivent à chaque ouverture'}</small></span></div></div>${garminErreur ? `<p class="note" role="alert">${garminErreur}</p>` : ''}<div class="act"><button class="go gros" data-a="gmaj" ${garminOccupe ? 'disabled' : ''}>${garminOccupe ? 'Récupération…' : 'Récupérer maintenant'}</button><button class="nu" data-a="gdelier">Délier ma montre</button></div>`
      : `<h3>Ta montre Garmin</h3><p class="mut">Tes séances arrivent toutes seules, et ton coach (IA de Mistral) les lit pour te conseiller.</p><ol class="pas_"><li><span>Crée une clé chez Garmin, choisis 1 an, et copie-la.<a href="${PAGE_CLE_GARMIN}" target="_blank" rel="noopener">Ouvrir Garmin Connect</a></span></li><li><span>Colle-la ici. Elle est chiffrée et ne sert qu'à lire.</span></li></ol><div class="grp">${ligneSaisie('Clé Garmin', `<input id="gcle" class="vis" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Coller">`)}</div>${garminErreur ? `<p class="note" role="alert">${garminErreur}</p>` : ''}<div class="act"><button class="go gros" data-a="grelier" ${garminOccupe ? 'disabled' : ''}>${garminOccupe ? 'Vérification…' : 'Relier ma montre'}</button></div>`
  }${blocIcu()}<h3 style="margin-top:30px">Un fichier</h3><p class="mut">${n ? `${n} activité${n > 1 ? 's' : ''} enregistrée${n > 1 ? 's' : ''}. ` : ''}Une séance d'une autre appli, en .tcx ou .gpx.</p><label class="fich" for="fic" role="button" tabindex="0">Importer des fichiers</label>`;
};

/* --- le tapis avant et après la muscu, quand la montre n'a pas tourné --- */
const tapisAOublier = (w) =>
  w.s === 'force' && w.ef && w.act ? ['a', 'p'].filter((k) => !w.tapis?.[k] && w.tap?.[k] === undefined) : [];
const carteTapis = () =>
  [aujourdhui(), ajouterJours(aujourdhui(), -1)]
    .flatMap((d) => journee(d).w)
    .filter((w) => tapisAOublier(w).length)
    .slice(0, 1)
    .map(
      (w) =>
        `<button class="se tpq" data-a="tapis" data-x="${echapper(w.id)}">${icone('run')}<span><b>${tapisAOublier(w).length > 1 ? 'Et ton tapis, avant et après ?' : tapisAOublier(w)[0] === 'a' ? 'Et ton tapis avant la muscu ?' : 'Et ton tapis après la muscu ?'}</b><small>${echapper(w.t)}, ${w.d === aujourdhui() ? "aujourd'hui" : 'hier'}</small></span>${signe('droite')}</button>`,
    )
    .join('');
let tapisOuvert = '';
function ouvrirTapis(id) {
  const w = journee(seances[id]?.d).w.find((x) => x.id === id);
  if (!w) return;
  tapisOuvert = id;
  const estime = Math.round((kmEstimes(w) / 2) * 10) / 10,
    champ = (k, nom) => {
      const r = w.tapis?.[k],
        t = w.tap?.[k];
      return r
        ? `<div class="rg"><label><span>${nom}</span><b>${nombreLisible(r.km)} km</b></label></div>`
        : ligneSaisie(
            nom,
            `<input id="tp-${k}" class="vis" inputmode="decimal" maxlength="5" placeholder="Pas fait" value="${t === undefined ? nombreLisible(estime) : t ? nombreLisible(t.km || '') : ''}">`,
            'km',
          );
    };
  ouverte = edition = null;
  dialogue.innerHTML = `<div class="edt"><header><button data-a="fermer" aria-label="Fermer">${signe('x')}</button><h2>Ton tapis</h2></header><div class="edc"><div class="grp">${champ('a', 'Avant')}${champ('p', 'Après')}</div><p class="mut sm" style="margin-top:12px">${w.ef} min à chaque fois. Mets la distance du tapis, ou vide la case si tu ne l'as pas fait.</p></div><footer class="act"><button class="go gros" data-a="tapok">Enregistrer</button></footer></div>`;
  if (!dialogue.open) dialogue.showModal();
}
Object.assign(ACTIONS, {
  gmaj: () => recupererMontre(true),
  grelier: async () => {
    const cle = $('gcle').value.replace(/\s+/g, '');
    if (!cle) return $('gcle').focus();
    garminOccupe = true;
    garminErreur = '';
    afficher();
    try {
      const { coffre } = await CRETE.api('/api/garmin', { cle });
      montre = { c: coffre };
      await ecrire([['x/garmin', montre]]);
      garminOccupe = false;
      await recupererMontre(true);
    } catch (e) {
      garminErreur = motGarmin(e);
    }
    garminOccupe = false;
    afficher();
  },
  gdelier: () => {
    const m = montre;
    montre = null;
    garminErreur = '';
    ecrire([['x/garmin', null]]).catch(() => {});
    afficher();
    bulle('Montre déliée, tes séances restent', () => {
      montre = m;
      ecrire([['x/garmin', m]]).catch(() => {});
      afficher();
    });
  },
  tapis: (x) => ouvrirTapis(x || ouverte),
  tapok: () => {
    const w = structuredClone(seances[tapisOuvert]);
    w.tap = { ...w.tap };
    for (const k of ['a', 'p']) {
      const e = $('tp-' + k);
      if (!e) continue;
      const km = nombre(e.value.trim().replace(',', '.'), 0.05, 60);
      if (e.value.trim() && !km) return e.focus();
      w.tap[k] = km ? { m: w.ef, km: Math.round(km * 100) / 100 } : 0;
    }
    delete w.ana;
    dialogue.close();
    appliquerSeances([[tapisOuvert, w]], 'Tapis enregistré');
  },
});
