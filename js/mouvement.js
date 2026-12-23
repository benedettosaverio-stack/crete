// Petites animations : entrées d'écran, marches qui montent, séries validées, blocs de fête.
// Tout passe par `anime`, qui ne fait rien si le téléphone demande moins de mouvement.
const REBOND = 'cubic-bezier(.3, 1.5, .5, 1)',
  DOUX = 'cubic-bezier(.2, .8, .3, 1)',
  mouvementReduit = matchMedia('(prefers-reduced-motion: reduce)');
let ecranAnime = '',
  debutAnime = 0,
  questionAvant = 0;

function anime(el, etapes, duration, delay = 0, easing = DOUX) {
  if (!el || mouvementReduit.matches || !el.animate) return;
  el.animate(etapes, { duration, delay, easing, fill: 'backwards' });
}

// Un bloc ou une colonne qui pousse depuis le sol
function pousser(el, delay, duration = 520) {
  if (!el) return;
  el.style.transformBox = 'fill-box';
  el.style.transformOrigin = '50% 100%';
  anime(el, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], duration, delay, REBOND);
}

// Les nombres entiers défilent jusqu'à leur valeur
function compter(el, attente) {
  if (mouvementReduit.matches || !el || !/^\d{1,4}$/.test(el.textContent)) return;
  const fin = +el.textContent,
    t0 = performance.now() + attente;
  if (fin < 2) return;
  const pas = (t) => {
    if (!el.isConnected) return;
    const x = Math.min(1, Math.max(0, (t - t0) / 600));
    el.textContent = Math.round(fin * (1 - (1 - x) ** 3));
    if (x < 1) requestAnimationFrame(pas);
  };
  if (attente > -600) pas(performance.now());
}

/* Appelée après chaque affichage. L'entrée ne se joue qu'en changeant d'écran.
   Si le même écran est redessiné pendant son entrée, elle reprend là où elle en était. */
function animerEcran() {
  const enOb = document.body.dataset.v === 'ob',
    cle = enOb
      ? 'ob' + reponses.i + (prepa?.etat || '')
      : [vue, vue === 'prepa' && plan, vue === 'reglages' && pageProfil, pret].join(),
    t = performance.now();
  if (cle !== ecranAnime) {
    ecranAnime = cle;
    // À la première ouverture, on attend que le rideau de lancement se lève
    debutAnime = document.documentElement.classList.contains('deja-lance') ? t : Math.max(t, 1450);
    if (enOb && prepa?.etat === 'pret' && reponses.i > questionsVisibles().length) feter(26);
  }
  const d = debutAnime - t;
  if (d < -1400) {
    questionAvant = reponses.i;
    return;
  }
  if (enOb) animerQuestion(d);
  else {
    const mobile = vue === 'coach' ? 0 : 14;
    [...$('vue').children].slice(0, 8).forEach((el, i) => {
      if (el.id !== 'saisie')
        anime(
          el,
          [{ opacity: 0, transform: mobile ? `translateY(${mobile}px)` : 'none' }, {}],
          320,
          d + i * 45,
        );
    });
    if (vue === 'jour') {
      document.querySelectorAll('#crete > g:not([fill])').forEach((g, i) => pousser(g, d + 80 + i * 32));
      document
        .querySelectorAll('#crete > path[fill^="var"], #crete > path[stroke-width^="2.5"]')
        .forEach((f) => anime(f, [{ opacity: 0, transform: 'translateY(-22px)' }, {}], 380, d + 640, REBOND));
    }
    document.querySelectorAll('#trio .big, .moi_ ~ .trio .big').forEach((e) => compter(e, d + 120));
    const on = document.querySelector('nav .on svg');
    anime(on, [{ transform: 'translateY(5px) scale(.8)' }, {}], 380, d, REBOND);
  }
  questionAvant = reponses.i;
}

// Questionnaire : la question arrive du bon côté, la marche gagnée monte
function animerQuestion(d) {
  const sens = reponses.i < questionAvant ? -1 : 1;
  anime(
    document.querySelector('.obq, .obc'),
    [{ opacity: 0, transform: `translateX(${sens * 16}px)` }, {}],
    300,
    d,
  );
  const marches = [...document.querySelectorAll('.sc svg > g')],
    allumees = marches.filter((g) => !g.hasAttribute('opacity'));
  if (reponses.i === 0) marches.forEach((g, i) => pousser(g, d + 100 + i * 55));
  else if (sens > 0) pousser(allumees.at(-1), d + 60);
  document
    .querySelectorAll('.sc svg > path')
    .forEach((f) =>
      anime(f, [{ transform: 'translateY(-16px)' }, {}], 420, d + (reponses.i === 0 ? 520 : 120), REBOND),
    );
}

// Série validée : la coche rebondit, et le repos glisse en place
function animerSerie(i, j, finie) {
  const ex = document.querySelectorAll('#live .lx')[i];
  anime(ex?.querySelectorAll('.ls .v')[j], [{ transform: 'scale(.6)' }, {}], 380, 0, REBOND);
  if (finie) anime(ex?.querySelector('.ln'), [{ transform: 'scale(.3) rotate(-40deg)' }, {}], 460, 0, REBOND);
  if (live?.repos) anime($('l-r'), [{ transform: 'translateY(90px)' }, {}], 340);
}

function animerFin(records) {
  const z = document.querySelector('#live .lfi');
  if (!z) return;
  [...z.children].forEach((e, i) =>
    anime(e, [{ opacity: 0, transform: 'translateY(16px)' }, {}], 340, i * 70),
  );
  z.querySelectorAll('.trio .big').forEach((e) => compter(e, 150));
  z.querySelectorAll('.rec svg').forEach((s, i) => pousser(s, 380 + i * 140));
  feter(records ? 46 : 22);
}

// Des blocs Kaizen jaillissent puis retombent
function feter(n) {
  if (mouvementReduit.matches) return;
  const c = document.createElement('div');
  c.className = 'fete';
  c.setAttribute('aria-hidden', 'true');
  c.innerHTML = [...Array(n)]
    .map((_, i) => `<svg viewBox="0 0 22 22">${bloc(1, 21, 14, 14, 7, i / (n - 1))}</svg>`)
    .join('');
  document.body.append(c);
  // En popover, les blocs passent aussi au-dessus d'une fiche ouverte
  if (c.showPopover) {
    c.popover = 'manual';
    c.showPopover();
  }
  const L = innerWidth,
    H = innerHeight;
  let fin = 0;
  [...c.children].forEach((s) => {
    const x = (Math.random() - 0.5) * Math.min(L, 620),
      haut = H * (0.35 + Math.random() * 0.4),
      tour = (Math.random() - 0.5) * 540,
      delay = Math.random() * 160,
      duration = 1300 + Math.random() * 600;
    fin = Math.max(fin, delay + duration);
    s.animate(
      [
        { transform: 'translate(0, 0) scale(.4)', easing: 'cubic-bezier(.15, .7, .4, 1)' },
        {
          transform: `translate(${x * 0.7}px, ${-haut}px) rotate(${tour * 0.5}deg)`,
          easing: 'cubic-bezier(.6, 0, .85, .6)',
          offset: 0.42,
        },
        { transform: `translate(${x}px, 60px) rotate(${tour}deg)` },
      ],
      { duration, delay, fill: 'both' },
    );
  });
  setTimeout(() => c.remove(), fin + 50);
}
