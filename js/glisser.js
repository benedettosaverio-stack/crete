// Calendrier au doigt : appui long sur une séance pour la poser sur un autre jour, balayage pour tourner la bande.
let vol = null, // séance tenue : { id, el, fant, dx, dy, d, bord }
  attenteVol = null;

function decoller(el, x, y) {
  const r = el.getBoundingClientRect(),
    fant = document.createElement('div'),
    w = seances[el.dataset.glisse];
  if (!w) return;
  fant.className = 'fantome';
  fant.style.cssText = styleSport(w.s);
  fant.innerHTML = `${icone(iconeSport(w))}<b>${echapper(w.t)}</b>`;
  document.body.append(fant);
  el.classList.add('partie');
  // Le mois entier défile avec la page : s'il n'est plus visible, la semaine prend sa place en haut
  if (moisEntier && $('bande').getBoundingClientRect().bottom < 160) {
    moisEntier = false;
    $('bande').classList.remove('large');
    $('bjours').classList.remove('entier');
    $('bjours').innerHTML = casesBande();
  }
  $('bande').classList.add('accueil');
  vol = { id: el.dataset.glisse, el, fant };
  navigator.vibrate?.(15);
  anime(fant, [{ opacity: 0, scale: 0.8 }, {}], 160);
  porter(x, Math.min(y, r.bottom));
}
function porter(x, y) {
  const v = vol,
    l = v.fant.offsetWidth;
  // Au-dessus du doigt, pour voir le jour visé
  v.fant.style.transform = `translate(${borner(x - l / 2, 8, innerWidth - l - 8)}px, ${y - v.fant.offsetHeight - 26}px)`;
  const cible = document.elementFromPoint(x, y)?.closest('[data-jour]');
  if (cible?.dataset.jour !== v.d) {
    v.d = cible?.dataset.jour;
    document.querySelector('.bj .vise')?.classList.remove('vise');
    cible?.classList.add('vise');
    if (cible) navigator.vibrate?.(5);
  }
  // Tenue au bord de la bande : on passe à la semaine voisine
  const b = $('bande').getBoundingClientRect(),
    bord = y > b.bottom + 10 ? 0 : x < 18 ? -1 : x > innerWidth - 18 ? 1 : 0;
  if (bord !== (v.bord || 0)) {
    clearInterval(v.tour);
    v.bord = bord;
    if (bord)
      v.tour = setInterval(() => {
        mois = decalerBande(bord);
        $('btitre').textContent = titreBande();
        $('bjours').innerHTML = casesBande();
        anime($('bjours'), [{ opacity: 0, transform: `translateX(${bord * 40}px)` }, {}], 200);
        v.d = '';
      }, 650);
  }
}
function poserVol(valide) {
  clearTimeout(attenteVol?.minuteur);
  attenteVol = null;
  if (!vol) return;
  const { id, d, fant, el, tour } = vol;
  vol = null;
  clearInterval(tour);
  fant.remove();
  el.classList.remove('partie');
  const w = seances[id];
  if (valide && w && d && d !== w.d) {
    mois = d;
    appliquerSeances([[id, { ...w, d }]], 'Déplacée au ' + dateLisible(d));
    anime(document.querySelector(`[data-jour="${d}"]`), [{ transform: 'scale(1.25)' }, {}], 320);
  } else {
    if (w) mois = lundi(mois) === lundi(w.d) ? mois : w.d;
    afficher();
  }
}

document.addEventListener(
  'touchstart',
  (e) => {
    if (vue !== 'calendrier' || dialogue.open || e.touches.length > 1) return poserVol();
    const cible = e.target,
      { clientX: x0, clientY: y0 } = e.touches[0],
      el = cible.closest?.('[data-glisse]'),
      bande = cible.closest?.('#bande');
    if (!el && !bande) return;
    let x = x0,
      y = y0;
    if (el) attenteVol = { minuteur: setTimeout(() => ((attenteVol = null), decoller(el, x, y)), 330) };
    const suivre = (e) => {
        x = e.touches[0].clientX;
        y = e.touches[0].clientY;
        if (vol) {
          e.preventDefault();
          porter(x, y);
        } else if (Math.hypot(x - x0, y - y0) > 9) {
          clearTimeout(attenteVol?.minuteur);
          attenteVol = null;
        }
        // Un balayage horizontal ne doit pas faire défiler la page
        if (bande && Math.abs(x - x0) > Math.abs(y - y0) + 6 && e.cancelable) e.preventDefault();
      },
      fin = (e) => {
        cible.removeEventListener('touchmove', suivre);
        cible.removeEventListener('touchend', fin);
        cible.removeEventListener('touchcancel', fin);
        const tenue = !!vol,
          balaye = bande && Math.abs(x - x0) > 45 && Math.abs(x - x0) > 1.5 * Math.abs(y - y0);
        // Ni l'un ni l'autre ne doit compter comme un clic
        if ((tenue || balaye) && e.cancelable) e.preventDefault();
        poserVol(e.type === 'touchend');
        if (balaye && e.type === 'touchend') tournerBande(x < x0 ? 1 : -1);
      };
    cible.addEventListener('touchmove', suivre, { passive: false });
    cible.addEventListener('touchend', fin, { passive: false });
    cible.addEventListener('touchcancel', fin);
  },
  { passive: true },
);
document.addEventListener('contextmenu', (e) => {
  if (vol || attenteVol) e.preventDefault();
});

Object.assign(ACTIONS, {
  cjour: (d) => {
    mois = d;
    afficher();
  },
  cmois: () => {
    moisEntier = !moisEntier;
    afficher();
  },
  cdec: (n) => tournerBande(+n),
});
function tournerBande(n) {
  mois = decalerBande(n);
  afficher();
  anime($('bjours'), [{ opacity: 0, transform: `translateX(${n * 40}px)` }, {}], 240);
}
