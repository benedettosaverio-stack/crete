// Le ton du coach : une façon de parler, jamais une imitation de quelqu'un.
const TONS = {
  doux: {
    n: 'Bienveillant',
    d: 'Il rassure et explique',
    ex: 'Ça arrive. On la replace jeudi et on repart tranquillement.',
    ia: 'bienveillant, rassurant, explique le pourquoi',
    go: "L'important, c'est d'y aller à ton rythme.",
    bocal: 'Souviens-toi de ça avant de partir.',
  },
  equilibre: {
    n: 'Équilibré',
    d: 'Direct, avec le sourire',
    ex: 'Séance manquée. On la décale à jeudi, le reste ne bouge pas.',
    ia: 'équilibré, direct',
    go: '',
    bocal: "Tu l'as déjà fait.",
  },
  exigeant: {
    n: 'Exigeant et pro',
    d: "Le détail et la régularité, dans l'esprit de Ronaldo",
    ex: "La régularité fait la différence. Elle passe à jeudi, et tu la fais bien, de l'échauffement au retour au calme.",
    ia: "exigeant et professionnel : souci du détail, régularité, sommeil et récupération pris aussi au sérieux que l'entraînement, ambition assumée, jamais blessant",
    go: 'Soigne chaque détail.',
    bocal: 'Voilà ton niveau. Tiens-le.',
  },
  cash: {
    n: 'Sans excuses',
    d: "Cash et mental, dans l'esprit de Goggins",
    ex: "Tu ne l'as pas faite. Pas d'histoires : jeudi, tu y es.",
    ia: "cash et sans excuses : phrases courtes, il met l'athlète face à ses engagements et à ce qu'il a réellement fait, il rappelle que l'envie n'est pas nécessaire pour commencer. Il n'insulte pas, n'humilie pas et ne culpabilise jamais sur le poids ou la nourriture",
    go: "Pas besoin d'en avoir envie pour commencer.",
    bocal: "Tu l'as déjà fait. Va le chercher.",
  },
};
const tonActuel = () => TONS[config.gen.ton] || TONS.equilibre;
// Quel que soit le ton, la santé passe avant
const consigneTon = () =>
  `${tonActuel().ia}. C'est un style : n'imite, ne cite et ne fais parler aucune personne réelle. Quel que soit le ton, une douleur, une blessure, une maladie ou une vraie fatigue se respecte : tu allèges ou tu fais arrêter sans reproche, et un jour de repos prévu reste un jour de repos.`;
function dessinerTon() {
  const y = dialogue.open ? dialogue.scrollTop : 0,
    a = config.gen.ton in TONS ? config.gen.ton : 'equilibre';
  dialogue.innerHTML = `<div class="edt tonf"><header><button data-a="fermer" aria-label="Fermer">${signe('x')}</button><h2>Ton coach</h2></header><div class="edc"><h2 class="nn">Comment tu veux qu'il te parle ?</h2><p class="mut">La même situation, quatre façons de te le dire : tu as raté ta séance.</p><div class="tons">${Object.entries(
    TONS,
  )
    .map(
      ([k, t]) =>
        `<button data-a="tonchoix" data-x="${k}" class="${k === a ? 'on' : ''}" aria-pressed="${k === a}"><b>${t.n}</b><small>${t.d}</small><q>${t.ex}</q></button>`,
    )
    .join(
      '',
    )}</div><p class="mut sm">Le ton change, pas le fond : si tu as mal ou que tu es à bout, il te dira toujours de lever le pied.</p></div></div>`;
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = y;
}
const boutonTon = () =>
  `<button data-a="ton" aria-label="Ton du coach : ${tonActuel().n}">${tonActuel().n}</button>`;
Object.assign(ACTIONS, {
  ton: () => {
    edition = ouverte = null;
    dessinerTon();
    dialogue.scrollTop = 0;
  },
  tonchoix: (k) => {
    if (!TONS[k] || k === config.gen.ton) return;
    // Le mot du jour était écrit avec l'ancien ton
    mot = '';
    memoireLocale.s('mot', null);
    majConfig((c) => (c.gen.ton = k));
    dessinerTon();
  },
});
