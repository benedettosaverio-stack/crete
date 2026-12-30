// Les séances prévues vers la montre, en passant par Intervals.icu. Kaizen n'envoie que ce qui a changé.
const PAGE_CLE_ICU = 'https://intervals.icu/settings',
  JOURS_ENVOI = 200,
  // Une nouvelle façon d'écrire les séances les renvoie toutes
  FORMAT_ENVOI = 1;
let lienIcu = null, // { c: clé chiffrée, i: { séance: [numéro là-bas, contenu envoyé] } }
  icuOccupe = false,
  icuErreur = '',
  icuAttente = 0,
  anciennesIcu = null; // séances à venir qui ne viennent pas de Kaizen
const MOTS_ICU = {
  cle: 'Intervals.icu refuse cette clé. Copie-la à nouveau, puis colle-la ici.',
  charge: 'Intervals.icu demande de patienter. Réessaie dans quelques minutes.',
  reseau: 'Pas de réseau. Réessaie.',
  connexion: 'Reconnecte-toi à Kaizen, puis réessaie.',
};
const motIcu = (e) => MOTS_ICU[e?.code] || 'Intervals.icu ne répond pas. Réessaie plus tard.';

/* --- une séance dans leur écriture --- */
// « m » veut dire minutes ; 1,5 min s'écrit 1m30s
const dureeIcu = (m) => {
  const s = Math.max(1, Math.round(m * 60));
  return (s >= 60 ? Math.floor(s / 60) + 'm' : '') + (s % 60 ? (s % 60) + 's' : '');
};
function cibleIcu(s, p) {
  const P = config.p;
  if (s === 'run')
    return `${allure((P.pace * 100) / Math.max(1, p - 1.5))}-${allure((P.pace * 100) / (p + 1.5))}/km Pace`;
  if (s === 'bike') return `${Math.round((P.ftp * (p - 3)) / 100)}-${Math.round((P.ftp * (p + 3)) / 100)}w`;
  return `${allure((P.css * 100) / (p - 1.5))}-${allure((P.css * 100) / (p + 1.5))}/100m Pace`;
}
// Dans un texte libre, un tiret en tête ou « 4x » serait pris pour une étape
const texteLibre = (t) =>
  String(t || '')
    .replace(/(\d)\s*x(?=\s|$|\d)/gi, '$1 × ')
    .replace(/^\s*[-–•*]\s*/gm, '')
    .trim();
// Le nom d'une étape : des lettres seulement, un nombre serait lu comme une durée
const nomEtapeIcu = (t, base) =>
  String(t || '')
    .replace(/[^\p{L}' ]/gu, ' ')
    .split(/\s+/)
    .filter((x) => x.length > 1)
    .join(' ')
    .slice(0, 30) || base;
function etapesIcu(w) {
  if (!BORNES_ZONES[w.s] || !w.e?.length) return '';
  const ligne = (n, m, p, repos) =>
    `- ${n} ${dureeIcu(m)} ${cibleIcu(w.s, p || 60)}${repos ? ' intensity=rest' : ''}`;
  return w.e
    .map((e) => {
      const l = [ligne(nomEtapeIcu(e.n, 'Effort'), e.m, e.p)];
      if (e.rm) l.push(ligne('Récup', e.rm, e.rp, true));
      return (e.r > 1 ? `${e.r}x\n` : '') + l.join('\n');
    })
    .join('\n\n');
}
function texteIcu(w) {
  const fc =
      w.e?.length && BORNES_ZONES[w.s]
        ? plageFC(w.s, zoneDe(w.s, Math.max(...w.e.map((e) => e.p || 0))))
        : '',
    exos = (w.x || []).map((x) => `${EXERCICES[x.e].n} : ${x.n} séries de ${fourchette(x)}`);
  return [
    texteLibre(w.o),
    fc ? `Fréquence cardiaque au plus fort : ${fc}` : '',
    w.ef ? `Footing facile de ${w.ef} min avant et après` : '',
    exos.join('\n'),
    etapesIcu(w),
  ]
    .filter(Boolean)
    .join('\n\n');
}
const versIcu = (w) => ({
  d: w.d,
  h: w.h || '',
  s: w.s,
  t: w.t,
  m: Math.round(minutesSeance(w)),
  txt: texteIcu(w),
});
// Empreinte courte d'un contenu, pour ne renvoyer que ce qui change
function empreinte(x) {
  let h = 5381;
  for (const c of JSON.stringify([FORMAT_ENVOI, x])) h = ((h * 33) ^ c.codePointAt(0)) >>> 0;
  return h.toString(36);
}
// Ce qu'il faut placer, retirer et oublier par rapport au dernier envoi
function ecartsIcu(connues) {
  const T = aujourdhui(),
    fin = ajouterJours(T, JOURS_ENVOI),
    placer = [],
    retirer = [],
    garde = {};
  for (const [k, w] of Object.entries(seances)) {
    if (w.d < T || w.d > fin || ['repos', 'comp'].includes(w.s) || realise(w)) continue;
    const x = versIcu(w),
      [id, e] = connues[k] || [];
    if (id && e === empreinte(x)) garde[k] = connues[k];
    else placer.push({ k, ...(id ? { id } : {}), x });
  }
  const enRoute = new Set(placer.map((x) => x.k));
  for (const [k, v] of Object.entries(connues)) {
    if (garde[k] || enRoute.has(k)) continue;
    const w = seances[k];
    // Faite ou passée, elle reste là-bas, à côté de l'activité. Effacée de Kaizen, elle s'efface aussi.
    if (!w || (w.d >= T && !realise(w))) retirer.push([k, v[0]]);
  }
  return { placer, retirer, garde };
}

/* --- envoi --- */
async function envoyerPlan(demande) {
  if (!lienIcu?.c || icuOccupe || !pret || !db) return;
  if (demande) await fileEcriture;
  else if (attente || live) return envoyerBientot();
  icuOccupe = true;
  if (demande) afficher();
  try {
    // Un autre appareil a pu envoyer entre-temps
    const s = await db.doc(cheminDoc('x/icu')).get();
    lienIcu = s.exists ? s.data() : null;
    if (!lienIcu?.c) return;
    const lien = lienIcu,
      { placer, retirer, garde } = ecartsIcu(lien.i || {});
    if (placer.length || retirer.length) {
      const lot = placer.slice(0, 100),
        r = await CRETE.api('/api/intervals', {
          coffre: lien.c,
          placer: lot,
          retirer: retirer.map((x) => x[1]),
        }),
        i = { ...garde };
      for (const { k, id, x } of placer)
        if (r.ids[k]) i[k] = [r.ids[k], empreinte(x)];
        else if (id) i[k] = [id, ''];
      for (const [k, id] of retirer) if (!r.retires.includes(id)) i[k] = [id, ''];
      if (lienIcu !== lien) return;
      lienIcu = { ...lien, i };
      await ecrire([['x/icu', lienIcu]]);
      if (r.code) throw r;
      if (placer.length > lot.length) envoyerBientot();
    }
    icuErreur = '';
    if (demande) {
      await chercherAnciennes();
      bulle('Tes séances sont envoyées');
    }
  } catch (e) {
    icuErreur = motIcu(e);
    if (demande) bulle(icuErreur);
  } finally {
    icuOccupe = false;
    if (demande || (vue === 'reglages' && !dialogue.open)) afficher();
  }
}
function envoyerBientot() {
  if (!lienIcu?.c) return;
  clearTimeout(icuAttente);
  icuAttente = setTimeout(envoyerPlan, 4000);
}
apresCalcul = envoyerBientot;
async function lireIcu() {
  try {
    const s = await db.doc(cheminDoc('x/icu')).get();
    lienIcu = s.exists ? s.data() : null;
  } catch {}
  envoyerBientot();
}
// Les séances d'une autre appli, jusqu'à la fin du plan de Kaizen : après, c'est peut-être une autre prépa
async function chercherAnciennes() {
  const T = aujourdhui(),
    fin = Object.values(seances).reduce((m, w) => (w.d > m ? w.d : m), T),
    max = ajouterJours(T, JOURS_ENVOI),
    { l } = await CRETE.api('/api/intervals', {
      coffre: lienIcu.c,
      depuis: T,
      jusqua: fin < max ? fin : max,
    }),
    miennes = new Set(Object.values(lienIcu.i || {}).map((v) => v[0]));
  anciennesIcu = l.filter((e) => !e.k && !miennes.has(e.id)).sort((a, b) => (a.d < b.d ? -1 : 1));
}

// Cherchées à l'ouverture de la page, pour que le bouton soit là sans avoir à vérifier
let chercheIcu = false;
async function preparerAnciennes() {
  if (chercheIcu || icuOccupe || anciennesIcu || !lienIcu?.c) return;
  chercheIcu = true;
  try {
    await chercherAnciennes();
  } catch (e) {
    anciennesIcu = [];
    icuErreur = motIcu(e);
  }
  chercheIcu = false;
  if (vue === 'reglages' && !dialogue.open) afficher();
}

const blocIcu = () => {
  if (lienIcu?.c && !anciennesIcu) setTimeout(preparerAnciennes);
  const n = Object.keys(lienIcu?.i || {}).length,
    A = anciennesIcu || [],
    erreur = icuErreur ? `<p class="note" role="alert">${icuErreur}</p>` : '';
  if (!lienIcu?.c)
    return `<h3 style="margin-top:30px">Tes séances sur la montre</h3><p class="mut">Tes séances prévues partent sur ta montre par Intervals.icu, et suivent tes changements.</p><ol class="pas_"><li><span>Dans les réglages d'Intervals.icu, coche « Upload planned workouts » pour Garmin.<a href="${PAGE_CLE_ICU}" target="_blank" rel="noopener">Ouvrir Intervals.icu</a></span></li><li><span>Tout en bas de cette page, copie ta clé API et colle-la ici. Elle est chiffrée.</span></li></ol><div class="grp">${ligneSaisie('Clé Intervals.icu', '<input id="icle" class="vis" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Coller">')}</div>${erreur}<div class="act"><button class="go gros" data-a="irelier" ${icuOccupe ? 'disabled' : ''}>${icuOccupe ? 'Envoi…' : 'Envoyer mes séances'}</button></div>`;
  return `<h3 style="margin-top:30px">Tes séances sur la montre</h3><div class="grp mtr icu"><div class="ok_">${icone('coche')}<span><b>${n ? `${n} séance${n > 1 ? 's' : ''} envoyée${n > 1 ? 's' : ''}` : 'Reliée'}</b><small>La montre reçoit les 7 prochains jours</small></span></div></div>${erreur}${
    A.length
      ? `<p class="mut" style="margin-top:16px">${A.length > 1 ? `${A.length} anciennes séances sont` : 'Une ancienne séance est'} encore prévue${A.length > 1 ? 's' : ''} d'ici la fin de ton plan :</p><ul class="mut anc">${A.slice(
          0,
          12,
        )
          .map((e) => `<li>${dateLisible(e.d, { day: 'numeric', month: 'short' })}, ${echapper(e.t)}</li>`)
          .join('')}${A.length > 12 ? `<li>et ${A.length - 12} autres</li>` : ''}</ul>`
      : ''
  }<div class="act">${A.length ? `<button class="go gros" data-a="ianc" ${icuOccupe ? 'disabled' : ''}>Retirer ${A.length > 1 ? `ces ${A.length} séances` : 'cette séance'}</button>` : ''}<button class="${A.length ? '' : 'go '}gros" data-a="imaj" ${icuOccupe ? 'disabled' : ''}>${icuOccupe ? 'Envoi…' : 'Vérifier maintenant'}</button><button class="nu" data-a="idelier">Ne plus envoyer</button></div>`;
};
Object.assign(ACTIONS, {
  imaj: () => envoyerPlan(true),
  irelier: async () => {
    const cle = $('icle').value.replace(/\s+/g, '');
    if (!cle) return $('icle').focus();
    icuOccupe = true;
    icuErreur = '';
    afficher();
    try {
      const { coffre } = await CRETE.api('/api/intervals', { cle });
      lienIcu = { c: coffre, i: {} };
      await ecrire([['x/icu', lienIcu]]);
      icuOccupe = false;
      await envoyerPlan(true);
    } catch (e) {
      icuErreur = motIcu(e);
    }
    icuOccupe = false;
    afficher();
  },
  // Retirées par numéro : seulement celles que la personne vient de lire
  ianc: async () => {
    const A = anciennesIcu || [];
    if (!A.length || icuOccupe) return;
    icuOccupe = true;
    afficher();
    try {
      const { retires } = await CRETE.api('/api/intervals', {
        coffre: lienIcu.c,
        retirer: A.slice(0, 200).map((e) => e.id),
      });
      anciennesIcu = A.filter((e) => !retires.includes(e.id));
      icuErreur = '';
      bulle(A.length > 1 ? 'Anciennes séances retirées' : 'Ancienne séance retirée');
    } catch (e) {
      icuErreur = motIcu(e);
    }
    icuOccupe = false;
    afficher();
  },
  idelier: () => {
    const l = lienIcu;
    lienIcu = anciennesIcu = null;
    icuErreur = '';
    ecrire([['x/icu', null]]).catch(() => {});
    afficher();
    bulle('Envoi arrêté, les séances envoyées restent', () => {
      lienIcu = l;
      ecrire([['x/icu', l]]).catch(() => {});
      afficher();
    });
  },
});
