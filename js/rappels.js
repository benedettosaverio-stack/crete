// Les rappels de séance : l'appli prépare ceux des prochains jours, la base les envoie à l'heure.
const JOURS_RAPPELS = 30,
  AVANCES = { 1: '1 h avant', 2: '2 h avant', 3: '3 h avant' };
let rappelsIci = null, // l'abonnement de cet appareil
  rappelOccupe = false,
  rappelErreur = '',
  rappelAttente = 0,
  rappelsPoses = '',
  lieuxTrouves = null;
const reglageRappels = () => ({ av: 2, ...config.rap });
const pushPossible = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const heureDite = (h) => h.replace(/^0/, '').replace(':00', '\u00a0h').replace(':', '\u00a0h\u00a0');

/* --- ce qui sera dit, et quand --- */
// Un seul rappel par jour, avant la première séance qui reste ; jamais entre 21 h et 8 h
function rappelDuJour(d) {
  const L = seancesDuJour(d)
    .filter((w) => w.s !== 'repos' && !realise(w))
    .sort((a, b) => ((a.h || '99') < (b.h || '99') ? -1 : 1));
  if (!L.length) return null;
  const [w, ...suite] = L,
    { av, lieu } = reglageRappels(),
    debut = new Date(`${d}T${w.h || '09:00'}:00`),
    quand = new Date(debut - (w.h ? av * 36e5 : 0));
  let titre = w.h ? `${w.t} à ${heureDite(w.h)}` : `Aujourd'hui : ${w.t}`;
  if (quand.getHours() < 8 || versCle(quand) !== d) {
    quand.setTime(new Date(`${ajouterJours(d, -1)}T20:00:00`));
    titre = `Demain ${heureDite(w.h)} : ${w.t}`;
  } else if (quand.getHours() >= 21) quand.setHours(20, 45);
  const fc =
      BORNES_ZONES[w.s] && w.e?.length
        ? plageFC(w.s, zoneDe(w.s, Math.max(...w.e.map((e) => e.p || 0))))
        : '',
    corps = [
      w.s === 'comp'
        ? "C'est le jour J. Fais-toi confiance."
        : `${dureeLisible(minutesSeance(w))}${fc ? `, FC ${fc}` : ''}.`,
      suite.length ? `Puis ${suite.map((x) => x.t + (x.h ? ` à ${heureDite(x.h)}` : '')).join(', ')}.` : '',
    ]
      .filter(Boolean)
      .join('\n');
  return {
    jour: d,
    quand: quand.toISOString(),
    x: {
      t: titre.slice(0, 120),
      c: corps.slice(0, 400),
      id: w.id || '',
      ...(lieu && w.h && ['run', 'bike'].includes(w.s)
        ? { lieu: { la: lieu.la, lo: lieu.lo, z: debut.toISOString() } }
        : {}),
    },
  };
}
function listeRappels() {
  if (!config.rap?.on) return [];
  const T = aujourdhui(),
    vers = new Date().toISOString();
  return [...Array(JOURS_RAPPELS)]
    .map((_, i) => rappelDuJour(ajouterJours(T, i)))
    .filter((r) => r && r.quand > vers);
}
async function poserRappels() {
  if (!pret || !db || config.rap === undefined) return;
  if (attente || live) return rappelsBientot();
  const l = listeRappels(),
    k = JSON.stringify(l);
  if (k === rappelsPoses) return;
  const { error } = await CRETE.sb.rpc('poser_rappels', { l });
  if (!error) rappelsPoses = k;
}
function rappelsBientot() {
  if (config.rap === undefined) return;
  clearTimeout(rappelAttente);
  rappelAttente = setTimeout(() => poserRappels().catch(() => {}), 3000);
}
{
  const avant = apresCalcul;
  apresCalcul = () => {
    avant();
    rappelsBientot();
  };
}

/* --- cet appareil --- */
const envoiDe = (s) => {
  const j = s.toJSON();
  return { a: j.endpoint, p: j.keys.p256dh, s: j.keys.auth };
};
async function abonner(s) {
  const { a, p, s: x } = envoiDe(s),
    { error } = await CRETE.sb.rpc('abonner', { p_adresse: a, p_p256dh: p, p_auth: x });
  if (error) throw { code: 'reseau' };
  rappelsIci = s;
}
// À chaque ouverture : l'iPhone peut changer l'adresse de l'appareil sans prévenir
async function lireRappels() {
  if (!pushPossible()) return;
  try {
    const r = await navigator.serviceWorker.getRegistration();
    rappelsIci = (await r?.pushManager.getSubscription()) || null;
    if (rappelsIci && Notification.permission === 'granted') await abonner(rappelsIci);
  } catch {}
  rappelsBientot();
}
async function quitterRappels() {
  try {
    if (!rappelsIci) return;
    await CRETE.sb.rpc('desabonner', { p_adresse: rappelsIci.endpoint });
    await rappelsIci.unsubscribe();
  } catch {}
  rappelsIci = null;
}

/* --- la page --- */
function pageRappels() {
  const erreur = rappelErreur ? `<p class="note" role="alert">${rappelErreur}</p>` : '';
  if (!pushPossible())
    return `<p class="mut">Sur iPhone, les rappels marchent seulement quand Kaizen est sur l'écran d'accueil.</p><ol class="pas_"><li><span>Ouvre Kaizen dans Safari, puis touche le bouton de partage.</span></li><li><span>Choisis « Sur l'écran d'accueil ».</span></li><li><span>Ouvre Kaizen depuis son icône et reviens ici.</span></li></ol>`;
  if (Notification.permission === 'denied')
    return `<p class="mut">Les notifications de Kaizen sont bloquées sur cet appareil. Autorise-les dans ses réglages, à la rubrique Notifications, puis reviens ici.</p>`;
  if (!config.rap?.on || !rappelsIci)
    return `<p class="mut">Kaï te prévient avant ta séance, avec ta fréquence cardiaque et la météo si elle pose problème. Une fois par jour au plus, jamais la nuit.</p>${erreur}<div class="act"><button class="go gros" data-a="rapon" ${rappelOccupe ? 'disabled' : ''}>${rappelOccupe ? 'Activation…' : 'Activer les rappels'}</button></div>`;
  const { av, lieu } = reglageRappels(),
    r = listeRappels()[0],
    q = r && new Date(r.quand);
  return `${r ? `<div class="grp mtr"><div class="ok_">${icone('coche')}<span><b>${echapper(r.x.t)}</b><small>Prochain rappel ${dateLisible(versCle(q), { weekday: 'long', day: 'numeric', month: 'short' })} à ${heureDite(String(q.getHours()).padStart(2, '0') + ':' + String(q.getMinutes()).padStart(2, '0'))}</small></span></div></div>` : '<p class="mut">Aucune séance à rappeler pour le moment.</p>'}
  <h3>Quand</h3>${puces(Object.entries(AVANCES).map(([k, n]) => ['rapav', k, n, +k === av]))}
  <h3>Météo</h3>${
    lieuxTrouves
      ? lieuxTrouves.length
        ? `<div class="li">${lieuxTrouves.map((l, i) => `<button data-a="raplieu" data-x="${i}">${echapper(l.n)}<small>${echapper(l.d)}</small></button>`).join('')}</div>`
        : '<p class="mut">Ville introuvable. Vérifie son nom.</p>'
      : lieu
        ? `<p class="mut">${echapper(lieu.n)}${lieu.d ? `, ${echapper(lieu.d)}` : ''}</p>`
        : '<p class="mut">Choisis ta ville pour être prévenu du mauvais temps.</p>'
  }<div class="grp" style="margin-top:12px">${ligneSaisie('Ville', `<input id="rville" class="vis" maxlength="60" autocomplete="address-level2" value="${echapper(lieu?.n || config.p.ville || '')}">`)}</div><div class="act"><button data-a="rapville" ${rappelOccupe ? 'disabled' : ''}>Chercher la ville</button></div>${erreur}
  <div class="act" style="margin-top:26px"><button class="go gros" data-a="rapessai" ${rappelOccupe ? 'disabled' : ''}>Envoyer un essai</button><button class="nu" data-a="rapoff">Couper les rappels</button></div>`;
}
const MOTS_RAPPEL = {
  refus: "Tu as refusé les notifications. Tu peux changer d'avis dans les réglages de l'appareil.",
  reseau: 'Pas de réseau. Réessaie.',
  envoi: "La notification n'est pas partie. Coupe les rappels, puis réactive-les.",
};
async function gesteRappel(f) {
  if (rappelOccupe) return;
  rappelOccupe = true;
  rappelErreur = '';
  afficher();
  try {
    await f();
  } catch (e) {
    rappelErreur = MOTS_RAPPEL[e?.code] || 'Ça n’a pas marché. Réessaie dans un moment.';
  }
  rappelOccupe = false;
  afficher();
}
Object.assign(ACTIONS, {
  rapon: () => {
    // Demandé dans le geste : l'iPhone l'exige
    const accord = Notification.requestPermission();
    return gesteRappel(async () => {
      if ((await accord) !== 'granted') throw { code: 'refus' };
      const [{ cle }] = await Promise.all([
          CRETE.api('/api/rappels', { cle: 1 }),
          navigator.serviceWorker.register('/sw.js'),
        ]),
        r = await navigator.serviceWorker.ready;
      await abonner(
        await r.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: Uint8Array.from(atob(cle.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
            c.charCodeAt(0),
          ),
        }),
      );
      majConfig((c) => (c.rap = { ...c.rap, on: 1 }));
      if (!config.rap.lieu && config.p.ville) await chercherVille(config.p.ville).catch(() => {});
      bulle('Rappels activés');
    });
  },
  rapoff: () => {
    majConfig((c) => (c.rap = { ...c.rap, on: 0 }));
    quitterRappels().then(afficher);
    bulle('Rappels coupés');
  },
  rapav: (k) => majConfig((c) => (c.rap = { ...c.rap, av: +k })),
  rapville: () => {
    const v = $('rville').value.trim();
    if (v) return gesteRappel(() => chercherVille(v));
    $('rville').focus();
  },
  raplieu: (i) => {
    const l = lieuxTrouves[+i];
    lieuxTrouves = null;
    majConfig((c) => (c.rap = { ...c.rap, lieu: l }));
  },
  rapessai: () =>
    gesteRappel(async () => {
      await CRETE.api('/api/rappels', { essai: envoiDe(rappelsIci) });
      bulle('Essai envoyé');
    }),
});
async function chercherVille(v) {
  const { l } = await CRETE.api('/api/rappels', { lieu: v });
  lieuxTrouves = l;
}
// Toucher la notification ouvre la séance
function ouvrirDepuisRappel(id) {
  if (!id || !seances[id] || live || dialogue.open) return;
  allerA('jour');
  ACTIONS.ouvrir(id);
}
navigator.serviceWorker?.addEventListener('message', (e) => ouvrirDepuisRappel(e.data?.seance));
function rappelAuDepart() {
  const id = new URLSearchParams(location.search).get('seance');
  if (!id) return;
  history.replaceState(null, '', '/' + location.hash);
  ouvrirDepuisRappel(id);
}
