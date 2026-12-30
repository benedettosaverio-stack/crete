// Quand personne ne touche l'écran, la créature s'occupe ; au retour du doigt, elle est prise sur le fait.
const note = (x, y, c) =>
  `<path class="lnote ${c}" d="M${x} ${y}v-6l3.500 1.200" /><circle class="lnote ${c}" cx="${x - 1.4}" cy="${y}" r="1.700"/>`;
// Le dessin de l'objet tenu, et ce qu'elle dit si on la surprend en la touchant
const OCCUPATIONS = {
  pompes: ['', 'Quarante-neuf… cinquante. Tu as tout vu ?'],
  haltere: [
    '<g class="lbarre"><path d="M-17-17H17"/><rect x="-20" y="-22" width="4.500" height="10" rx="1.600"/><rect x="15.500" y="-22" width="4.500" height="10" rx="1.600"/></g>',
    'Hé ! J’étais en pleine série.',
  ],
  course: [
    '<g class="lvent"><path d="M-21-5h-6M-20 2h-8M-21 9h-5"/></g><path class="lgoutte" d="M11-9q3 4 0 5.200q-3-1.200 0-5.200z"/>',
    'Je m’échauffe, c’est tout.',
  ],
  saxo: [
    `<g class="lsaxo"><path d="M4 6q5-.5 5.500 4l.5 5q.5 4 4 4t4-5l1.500-5"/><path class="lpav" d="M16.500 8.500l5.500-1.500"/></g>${note(17, -6, 'n1')}${note(22, -2, 'n2')}`,
    'Pardon, je répétais.',
  ],
  danse: [`${note(-19, -10, 'n1')}${note(19, -8, 'n2')}`, 'Tu n’as rien vu.'],
  ballon: ['<circle class="lballon" cx="0" cy="-19" r="4.500"/>', 'Record : trente jongles. Enfin, trois.'],
  papillon: [
    '<g class="lpap"><g><path d="M0 0q-5-6-6-1t6 3zM0 0q5-6 6-1t-6 3z"/></g></g>',
    'Chut ! Tu l’as fait partir.',
  ],
};
let derniereOccupation = '';
const objetLutin = () => lutin?.el.querySelector('.lobj');
// Combien de temps elle s'amuse avant de s'endormir
const finJeux = () => (heureDodo() ? 25000 : 110000);

function sOccuper() {
  const L = lutin;
  // Cachée derrière la barre, elle jette juste un œil
  if (L.el.classList.contains('cache')) {
    regarder(L.x + (Math.random() < 0.5 ? -90 : 90), L.y - 20);
    return prochainGeste(3000);
  }
  const K = Object.keys(OCCUPATIONS).filter((k) => k !== derniereOccupation),
    k = (derniereOccupation = K[Math.floor(Math.random() * K.length)]);
  objetLutin().innerHTML = OCCUPATIONS[k][0];
  regarder(L.x, L.y - 20);
  humeur(k);
  L.occupee = k;
  clearTimeout(L.minuteur);
  L.minuteur = setTimeout(
    () => {
      if (lutin !== L || L.occupee !== k) return;
      finirOccupation();
      prochainGeste(hasard(2000, 4500));
    },
    hasard(5500, 8500),
  );
}
function finirOccupation() {
  const L = lutin;
  if (!L?.occupee) return;
  L.occupee = '';
  if (L.el.dataset.h in OCCUPATIONS) humeur('');
  objetLutin().innerHTML = '';
}
// Un bond, de grands yeux, et ce qu'elle tenait tombe
function surprendre() {
  const L = lutin,
    o = objetLutin();
  if (o.firstChild) {
    const c = o.cloneNode(true);
    c.setAttribute('class', 'lchute');
    o.after(c);
    c.animate(
      [{}, { transform: `translate(${hasard(-14, 14)}px, 26px) rotate(${hasard(-70, 70)}deg)`, opacity: 0 }],
      {
        duration: 520,
        easing: 'ease-in',
        fill: 'forwards',
      },
    ).onfinish = () => c.remove();
  }
  L.surprise = L.occupee || 'dort';
  finirOccupation();
  humeur('surpris');
  L.el.firstChild.animate(
    [
      { transform: 'none' },
      { transform: 'translateY(-17px) scale(.92, 1.14)', offset: 0.22 },
      { transform: 'translateY(-17px) scale(.92, 1.14) rotate(5deg)', offset: 0.36 },
      { transform: 'translateY(0) scale(1.18, .8)', offset: 0.55 },
      { transform: 'translateX(-1.5px)', offset: 0.7 },
      { transform: 'translateX(1.5px)', offset: 0.82 },
      { transform: 'none' },
    ],
    { duration: 720, easing: 'ease-out' },
  );
  setTimeout(() => {
    if (lutin !== L) return;
    L.surprise = '';
    if (L.el.dataset.h === 'surpris') humeur('');
  }, 1300);
  prochainGeste(3200);
}
