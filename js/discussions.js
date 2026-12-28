// Une discussion par sujet : chacune a sa mémoire, ses idées et ses consignes.
const SUJETS = {
  entrainement: {
    n: 'Entraînement',
    ic: 'run',
    c: 'run',
    d: 'Ton plan, tes séances, ta semaine',
    acc: 'Demande-moi un changement : rien ne bouge sans ton accord.',
    idees: [
      ['coche', "J'ai fait une séance, je te raconte"],
      ['calme', 'Adapte ma semaine, je suis fatigué'],
      ['calendrier', "Je ne peux pas m'entraîner demain"],
      ['forme', 'Analyse mes 4 dernières semaines'],
    ],
    ia: "l'entraînement : plan, séances, charge, progression.",
  },
  nourriture: {
    n: 'Nourriture',
    ic: 'nutrition',
    c: 'autre',
    d: 'Repas, protéines, avant et après séance',
    acc: 'Je vois ce que tu notes dans ton journal. Qu’est-ce qu’on mange ?',
    idees: [
      ['nutrition', 'Que manger avant ma prochaine séance ?'],
      ['autre', 'Un dîner simple et riche en protéines'],
      ['forme', 'Regarde mes derniers repas'],
    ],
    ia: "la nourriture du quotidien et autour du sport : idées de repas simples, quantités, protéines, hydratation. Tiens compte de son but et de ses allergies : ne propose jamais un aliment qui en contient. Déficit modéré au maximum, aucun aliment interdit, aucune culpabilité. S'il parle de se priver, de crises, de vomir ou de compenser par le sport, ne donne ni chiffre ni régime : dis que ça mérite d'en parler à un médecin ou un diététicien.",
  },
  recup: {
    n: 'Récup',
    ic: 'repos',
    c: 'swim',
    d: 'Sommeil, courbatures, douleurs',
    acc: 'Comment va ton corps ? Dis-moi où ça tire, ou comment tu dors.',
    idees: [
      ['repos', 'Je dors mal en ce moment'],
      ['calme', "J'ai des courbatures, je fais quoi ?"],
      ['alerte', "J'ai une douleur, j'adapte comment ?"],
    ],
    ia: 'la récupération : sommeil, fatigue, courbatures, douleurs. Pour une douleur, demande où, depuis quand, combien sur 10 et ce qui la déclenche, avant de conseiller. Tu ne poses pas de diagnostic : tu allèges, et tu dis quand voir un kiné ou un médecin.',
  },
  mental: {
    n: 'Mental',
    ic: 'coeur',
    c: 'bike',
    d: 'Motivation, stress, coup de mou',
    acc: "Ici, on ne parle pas de chrono si tu n'en as pas envie. Qu'est-ce que tu as en tête ?",
    idees: [
      ['calme', "Je n'ai plus envie en ce moment"],
      ['comp', 'Je stresse pour ma course'],
      ['coach', "J'ai besoin de vider mon sac"],
    ],
    ia: "le mental : motivation, stress, confiance, coup de mou, et ce qui pèse à côté du sport. Écoute d'abord : reformule en une phrase ce qu'il vit, pose une seule question à la fois, et ne donne un conseil que s'il est utile ou demandé. Ne ramène pas tout à l'entraînement. Le ton cash ne sert qu'à la motivation : s'il va mal, sois simplement calme et chaleureux. Tu n'es pas psychologue : aucun diagnostic. Si le mal-être dure ou déborde, encourage-le à en parler à un proche et à un professionnel, sans couper la conversation.",
  },
  jourj: {
    n: 'Jour J',
    ic: 'comp',
    c: 'force',
    d: 'Allure, ravitaillement, matériel',
    acc: 'On prépare ta course ensemble, du réveil à la ligne.',
    idees: [
      ['comp', 'Quelle stratégie pour ma prochaine course ?'],
      ['nutrition', 'Que manger et boire pendant la course ?'],
      ['coche', 'Fais-moi une liste pour ne rien oublier'],
    ],
    ia: "le jour de course : stratégie d'allure, échauffement, ravitaillement, matériel, organisation. Rien de nouveau le jour J : ce qui n'a pas été testé à l'entraînement ne s'essaie pas en course.",
  },
};
let discussions = {},
  sujet = '', // discussion ouverte ; vide : la liste
  brouillons = {};
const filDe = (s) => (discussions[s] ??= []);
// L'ancienne discussion unique devient celle de l'entraînement
const cleFil = (s) => (s === 'entrainement' ? 'chat/main' : 'x/chat-' + s);
const enregistrerFil = (s = sujet) =>
  ecrire([[cleFil(s), { l: JSON.parse(JSON.stringify(filDe(s).slice(-40))) }]]).catch(() => {});
async function lireDiscussions() {
  for (const s in SUJETS)
    try {
      const x = await db.doc(cheminDoc(cleFil(s))).get();
      if (x.exists && !filDe(s).length) discussions[s] = structuredClone(x.data().l || []);
    } catch {}
}
// Des mots qui ne se laissent pas à une IA seule : l'aide humaine s'affiche tout de suite
const appelleALAide = (t) =>
  /suicid|me tuer|me foutre en l.air|en finir avec (la|ma) vie|envie d.en finir|envie de mourir|veux mourir|(plus|pas) envie de vivre|me faire du mal|me mutil|me scarif/i.test(
    t,
  );
const carteAide = () =>
  `<div class="aide" role="alert"><b>Tu comptes, et tu n'as pas à porter ça seul.</b><p>Au 3114, quelqu'un te répond jour et nuit, gratuitement. En danger immédiat, appelle le 15.</p><div class="act"><a class="go" href="tel:3114">Appeler le 3114</a><a href="tel:15">Appeler le 15</a></div></div>`;
const jourMessage = (q) => {
  const d = versCle(new Date(q)),
    e = ecartJours(d, aujourdhui());
  return e === 0
    ? "Aujourd'hui"
    : e === 1
      ? 'Hier'
      : majuscule(dateLisible(d, { weekday: 'long', day: 'numeric', month: 'long' }));
};
const quandCourt = (q) => {
  if (!q) return '';
  const d = versCle(new Date(q)),
    e = ecartJours(d, aujourdhui());
  return e === 0
    ? new Date(q).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : e === 1
      ? 'Hier'
      : dateLisible(d, { day: 'numeric', month: 'short' });
};
function vueListeDiscussions() {
  const L = Object.entries(SUJETS);
  return `<div class="tt"><h2>Ton coach</h2>${boutonTon()}</div><div class="discs">${L.map(([s, x]) => {
    const der = filDe(s).at(-1),
      t = coachOccupe === s ? 'Ton coach écrit…' : der ? (der.r === 'user' ? 'Toi : ' : '') + der.t : x.d;
    return `<button data-a="disc" data-x="${s}" style="--c:var(--${x.c})"><i class="pav">${icone(x.ic)}</i><span><b>${x.n}<time>${quandCourt(der?.q)}</time></b><small>${echapper(
      t
        .replace(/\*\*|^#+ /gm, '')
        .replace(/\s+/g, ' ')
        .slice(0, 140),
    )}</small></span></button>`;
  }).join('')}</div>`;
}
Object.assign(ACTIONS, {
  disc: (s) => {
    if (!SUJETS[s]) return;
    sujet = s;
    saisie = brouillons[s] || '';
    afficher();
    scrollTo(0, 0);
    if (filDe(s).length) allerEnBas();
  },
  discs: () => {
    fermerDiscussion();
    afficher();
    scrollTo(0, 0);
  },
  vider: () => {
    const s = sujet,
      v = filDe(s);
    if (coachOccupe === s) arretCoach?.abort();
    discussions[s] = [];
    afficher();
    scrollTo(0, 0);
    enregistrerFil(s);
    bulle('Discussion effacée', () => {
      discussions[s] = v;
      afficher();
      enregistrerFil(s);
    });
  },
});
// Un message commencé attend dans sa discussion
function fermerDiscussion() {
  if (sujet) brouillons[sujet] = saisie;
  sujet = '';
  saisie = '';
}
// Ce que le coach doit savoir en plus, selon le sujet
function contexteSujet(s) {
  if (s !== 'nourriture' || !config.nut) return '';
  const T = jourRepas(),
    J = [2, 1, 0].map((i) => ajouterJours(T, -i)).filter((d) => repas[d]?.length);
  return `ALLERGIES DÉCLARÉES : ${config.nut.al.join(', ') || 'aucune'}\nREPAS NOTÉS : ${
    J.map(
      (d) =>
        `${d} : ${repas[d].map((a) => `${a.n} ${Math.round(a.q)} ${a.u || 'g'}${REPAS[a.m] ? ' (' + REPAS[a.m].toLowerCase() + ')' : ''}`).join(', ')}`,
    ).join('\n') || 'rien ces 3 derniers jours'
  }\n\n`;
}
