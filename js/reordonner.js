// Changer l'ordre d'une liste : appui long sur un élément, puis glisser.
// Une liste porte data-tri="nom", ses éléments data-rang="0, 1, 2…".
// TRIS[nom](de, vers) applique le changement et redessine.
const TRIS = {
  exercices: (de, vers) => {
    deplacerDans(edition.w.x, de, vers);
    edition.ouvEx = null;
    dessinerEditeur();
  },
  seance: (de, vers) => {
    const ouvert = live.x[live.ouv];
    deplacerDans(live.x, de, vers);
    if (ouvert) live.ouv = live.x.indexOf(ouvert);
    sauverSeance();
    dessinerSeance();
  },
};
const deplacerDans = (l, de, vers) => l.splice(vers, 0, ...l.splice(de, 1));

let appui = null, // doigt posé, on attend de savoir s'il reste
  prise = null; // élément en cours de déplacement

const listeTri = (nom) => document.querySelector(`[data-tri="${nom}"]`);

function poserDoigt(cible, y, x) {
  lacher();
  const el = cible.closest?.('[data-rang]'),
    liste = el?.closest('[data-tri]');
  if (!liste || liste.children.length < 2) return false;
  const poignee = cible.closest('.poig');
  // Les champs et boutons gardent leur rôle, sauf la poignée et l'en-tête d'un exercice
  if (!poignee && cible.closest('input, select, textarea, button:not(.lt, .tap), .lc')) return false;
  appui = { nom: liste.dataset.tri, rang: +el.dataset.rang, x, y };
  if (poignee) saisir();
  else appui.minuteur = setTimeout(saisir, 330);
  return true;
}

function saisir() {
  if (!appui) return;
  const { nom, rang, y } = appui;
  clearTimeout(appui.minuteur);
  // Fermer un champ en cours de saisie peut redessiner la liste : on la relit ensuite
  document.activeElement?.blur?.();
  const liste = listeTri(nom),
    el = liste?.children[rang];
  appui = null;
  if (!el) return;
  const cadre = liste.closest('dialog, #live');
  liste.classList.add('tri-actif');
  el.classList.add('prise');
  // La liste vient de se replier : on garde l'élément sous le doigt
  const r = el.getBoundingClientRect();
  cadre.scrollTop += r.top + r.height / 2 - y;
  const L = [...liste.children],
    tops = L.map((e) => e.offsetTop),
    r2 = el.getBoundingClientRect();
  prise = {
    nom,
    rang,
    vers: rang,
    el,
    L,
    cadre,
    liste,
    y,
    depart: r2.top + r2.height / 2,
    defil0: cadre.scrollTop,
    centre0: tops[rang] + el.offsetHeight / 2,
    centres: L.map((e, i) => tops[i] + e.offsetHeight / 2),
    pas:
      L.length > 1
        ? Math.abs(
            (tops[rang + 1] ?? tops[rang]) - (tops[rang + 1] === undefined ? tops[rang - 1] : tops[rang]),
          )
        : 0,
  };
  navigator.vibrate?.(15);
  bouger(y);
  defiler();
}

function bouger(y, x) {
  if (appui) {
    // Le doigt part avant la fin de l'appui : c'est un défilement
    if (Math.hypot(y - appui.y, (x ?? appui.x) - appui.x) > 9) lacher();
    return;
  }
  if (!prise) return;
  const p = prise;
  p.y = y;
  const dy = y - p.depart + (p.cadre.scrollTop - p.defil0);
  p.el.style.transform = `translateY(${dy}px)`;
  const c = p.centre0 + dy;
  let vers = 0;
  p.centres.forEach((m, i) => {
    if (i !== p.rang && c > m) vers++;
  });
  p.vers = vers;
  p.L.forEach((e, i) => {
    if (i === p.rang) return;
    const d = i > p.rang && i <= vers ? -p.pas : i < p.rang && i >= vers ? p.pas : 0;
    e.style.transform = d ? `translateY(${d}px)` : '';
  });
}

// Près d'un bord, la liste défile toute seule
function defiler() {
  if (!prise) return;
  const r = prise.cadre.getBoundingClientRect(),
    haut = prise.y - Math.max(0, r.top) - 90,
    bas = prise.y - (Math.min(innerHeight, r.bottom) - 90),
    v = haut < 0 ? haut / 8 : bas > 0 ? bas / 8 : 0;
  if (v) {
    prise.cadre.scrollTop += v;
    bouger(prise.y);
  }
  requestAnimationFrame(defiler);
}

function lacher(valide) {
  clearTimeout(appui?.minuteur);
  appui = null;
  if (!prise) return;
  const { nom, rang, vers, el, L, liste } = prise;
  prise = null;
  liste.classList.remove('tri-actif');
  el.classList.remove('prise');
  L.forEach((e) => (e.style.transform = ''));
  // Le relâchement ne doit pas compter comme un clic
  const stop = (e) => {
    e.stopPropagation();
    e.preventDefault();
  };
  addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', stop, true), 60);
  if (valide && vers !== rang) {
    TRIS[nom](rang, vers);
    const n = listeTri(nom)?.children[vers];
    n?.scrollIntoView({ block: 'nearest' });
    anime(n, [{ background: 'light-dark(#ded2ff, #4a2f8a)' }, {}], 700);
  }
}

// Doigt : les écouteurs suivent l'élément touché, même si la liste est redessinée entre-temps
document.addEventListener(
  'touchstart',
  (e) => {
    if (e.touches.length > 1) return lacher();
    const t = e.touches[0],
      cible = e.target;
    if (!poserDoigt(cible, t.clientY, t.clientX)) return;
    const suivre = (e) => {
        if (prise) e.preventDefault();
        bouger(e.touches[0].clientY, e.touches[0].clientX);
      },
      fin = (e) => {
        cible.removeEventListener('touchmove', suivre);
        cible.removeEventListener('touchend', fin);
        cible.removeEventListener('touchcancel', fin);
        if (prise && e.cancelable) e.preventDefault();
        lacher(e.type === 'touchend');
      };
    cible.addEventListener('touchmove', suivre, { passive: false });
    cible.addEventListener('touchend', fin, { passive: false });
    cible.addEventListener('touchcancel', fin);
  },
  { passive: true },
);
// Souris
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button || !poserDoigt(e.target, e.clientY, e.clientX)) return;
  const suivre = (e) => bouger(e.clientY, e.clientX),
    fin = (e) => {
      removeEventListener('pointermove', suivre);
      removeEventListener('pointerup', fin);
      removeEventListener('pointercancel', fin);
      lacher(e.type === 'pointerup');
    };
  addEventListener('pointermove', suivre);
  addEventListener('pointerup', fin);
  addEventListener('pointercancel', fin);
});
document.addEventListener('contextmenu', (e) => {
  if (prise || appui) e.preventDefault();
});
// Clavier : flèches haut et bas sur la poignée
document.addEventListener('keydown', (e) => {
  const p = e.target.closest?.('.poig'),
    s = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!p || !s) return;
  e.preventDefault();
  const liste = p.closest('[data-tri]'),
    de = +p.closest('[data-rang]').dataset.rang,
    vers = de + s,
    nom = liste.dataset.tri;
  if (vers < 0 || vers >= liste.children.length) return;
  TRIS[nom](de, vers);
  listeTri(nom)?.children[vers]?.querySelector('.poig')?.focus();
});
