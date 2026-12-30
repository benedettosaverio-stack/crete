// L'assistant hors de son anneau : une petite créature qui se perche sur les blocs, se cache quand tu lis et s'endort.
const PIEDS = 44, // du haut du dessin jusqu'aux pieds
  DEMI = 23;
let lutin = null; // { el, ou, socle, x, y, minuteur, touche } quand il est dehors
let sortieLutin = 0,
  attenteDecor = 0,
  finDefile = 0;
const hasard = (a, b) => a + Math.random() * (b - a),
  heureDodo = () => new Date().getHours() >= 22 || new Date().getHours() < 6;

function dessinLutin() {
  const poils = [...Array(16)]
    .map((_, i) => {
      const u = i / 15,
        a = -118 + u * 236;
      return `<path d="M0-11v-${i % 2 ? 3.6 : 5}" transform="rotate(${a.toFixed(1)})" style="stroke:${enRgb(teinte(0.1 + u * 0.85))}"/>`;
    })
    .join('');
  return `<svg viewBox="-23 -27 46 46" aria-hidden="true"><defs><radialGradient id="lpeau" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="#a98bff"/><stop offset=".55" stop-color="#6d3ff0"/><stop offset="1" stop-color="#a02bc4"/></radialGradient></defs><g class="lpieds"><rect x="-7.500" y="10" width="6" height="7" rx="3"/><rect x="1.500" y="10" width="6" height="7" rx="3"/></g><g class="lcorps"><g class="lpoils">${poils}</g><g class="lant"><path d="M0-11Q1-17 3.500-19.500"/><circle cx="4" cy="-21" r="2.600"/></g><circle r="12" cy="1" fill="url(#lpeau)"/><g class="lyeux"><g class="lcils"><rect x="-6.200" y="-3.500" width="3.800" height="6.400" rx="1.900"/><rect x="2.400" y="-3.500" width="3.800" height="6.400" rx="1.900"/></g><path class="lrit" d="M-6.700 1.200q2.400-4 4.800 0M1.900 1.200q2.400-4 4.800 0"/><path class="lferme" d="M-6.500 0q2.200 2.400 4.400 0M2.100 0q2.200 2.400 4.400 0"/></g><circle class="ljoue" cx="-7.800" cy="4.600" r="1.700"/><circle class="ljoue" cx="7.800" cy="4.600" r="1.700"/></g><g class="lobj"></g></svg><i>z</i><b>!</b>`;
}
// Envoyé au lit, il revient le lendemain
const ilDort = () => memoireLocale.g('dodo') === aujourdhui();
const lutinPermis = () =>
  pret &&
  db &&
  !CALME.matches &&
  !assistant &&
  !live &&
  !dialogue.open &&
  !document.hidden &&
  vue !== 'coach' &&
  !sansCompte() &&
  !refaitQuestionnaire &&
  !document.activeElement?.matches?.('input, textarea, select') &&
  !ilDort();

/* --- où se poser --- */
// Rien d'écrit ni de touchable sous lui : il ne gêne jamais la lecture
function placeLibre(x, y) {
  const b = { g: x - 17, d: x + 17, h: y - 40, b: y - 3 },
    vus = new Set();
  if (b.g < 4 || b.d > innerWidth - 4 || b.h < 70) return false;
  for (const px of [b.g, x, b.d])
    for (const py of [b.h, y - 20, b.b]) {
      const e = document.elementsFromPoint(px, py).find((q) => !q.closest('.lutin'));
      if (!e || e.closest('button, a, input, label, svg, img, canvas, nav, header, #bul')) return false;
      vus.add(e);
    }
  for (const e of vus)
    for (const n of e.querySelectorAll('*').length > 60 ? [e] : [e, ...e.querySelectorAll('*')])
      for (const t of n.childNodes) {
        if (t.nodeType !== 3 || !t.data.trim()) continue;
        const r = document.createRange();
        r.selectNodeContents(t);
        for (const q of r.getClientRects())
          if (q.left < b.d && q.right > b.g && q.top < b.b && q.bottom > b.h) return false;
      }
  return true;
}
const aUnBord = (e) => {
  const c = getComputedStyle(e);
  return c.backgroundImage !== 'none' || !/^(rgba\(.*, 0\)|transparent)$/.test(c.backgroundColor);
};
function perchoirs() {
  const L = [];
  for (const e of document.querySelectorAll('#tete button, #vue button, #vue div, #vue section, #vue a')) {
    const r = e.getBoundingClientRect();
    if (r.width < 110 || r.height < 34 || r.top < 120 || r.top > innerHeight - 190 || !aUnBord(e)) continue;
    const rayon = Math.min(26, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0),
      x = hasard(r.left + 20 + rayon / 2, r.right - 20 - rayon / 2);
    if (placeLibre(x, r.top)) L.push({ e, x, y: r.top });
  }
  return L;
}
const bordDuBas = () => {
  const n = $('bul').hidden ? $('nav') : $('bul'),
    r = n.getBoundingClientRect();
  return { r, ou: $('bul').hidden ? 'nav' : 'bul' };
};

/* --- se déplacer --- */
// Fixe sur la barre du bas ; posé sur un bloc, il défile avec la page
function poserLutin() {
  const L = lutin,
    page = L.ou === 'page';
  L.el.style.position = page ? 'absolute' : 'fixed';
  L.el.style.transform = `translate(${L.x - DEMI + (page ? scrollX : 0)}px, ${L.y - PIEDS + (page ? scrollY : 0)}px)`;
}
function regarder(x, y) {
  const L = lutin,
    dx = x - L.x,
    dy = y - (L.y - 20),
    n = Math.hypot(dx, dy) || 1,
    k = Math.min(1, n / 60);
  L.el.style.setProperty('--rx', ((dx / n) * 2.6 * k).toFixed(1) + 'px');
  L.el.style.setProperty('--ry', ((dy / n) * 1.8 * k).toFixed(1) + 'px');
}
const humeur = (h) => {
  if (lutin) lutin.el.dataset.h = h;
};
async function animerLutin(cadres, options) {
  const a = lutin.el.animate(cadres, options);
  lutin.anim = a;
  try {
    await a.finished;
  } catch {
    return false; // interrompu par un autre geste
  }
  return !!lutin && lutin.anim === a;
}
async function sauter(x, y, ou, socle, depart) {
  const L = lutin;
  if (!L) return;
  if (L.ou === 'page' && L.socle?.isConnected) L.y = L.socle.getBoundingClientRect().top;
  L.anim?.cancel();
  finirOccupation();
  const x0 = L.x,
    y0 = L.y,
    d = Math.hypot(x - x0, y - y0),
    h = Math.max(26, Math.min(90, d * 0.28)),
    N = 16;
  Object.assign(L, { x, y, ou, socle });
  L.el.style.position = 'fixed';
  regarder(x + (x - x0), y + (y - y0));
  humeur('saute');
  L.el.classList.remove('cache');
  const cadres = [...Array(N + 1)].map((_, i) => {
    const u = i / N,
      s = depart ? 0.35 + 0.65 * Math.min(1, u * 2) : 1,
      e = Math.sin(u * Math.PI) * 0.1;
    return {
      transform: `translate(${x0 + (x - x0) * u - DEMI}px, ${y0 + (y - y0) * u - 4 * h * u * (1 - u) - PIEDS}px) scale(${s * (1 - e)}, ${s * (1 + e)})`,
    };
  });
  const ok = await animerLutin(cadres, { duration: 340 + Math.min(620, d * 1.1), easing: 'linear' });
  if (!ok) return;
  humeur('');
  // La page a pu animerLutin pendant le saut
  if (ou === 'page') {
    if (!socle.isConnected) return verifierDecor();
    L.y = socle.getBoundingClientRect().top;
  }
  poserLutin();
  seBaisser();
  L.el.firstChild.animate(
    [{ transform: 'scale(1.16, .8)' }, { transform: 'scale(.95, 1.07)', offset: 0.5 }, {}],
    { duration: 300, easing: 'ease-out' },
  );
  return true;
}
// Au-dessus d'un texte, seuls ses yeux dépassent de la barre
const seBaisser = () =>
  lutin?.el.classList.toggle('cache', lutin.ou === 'nav' && !placeLibre(lutin.x, lutin.y));
function allerSurLaBarre(depart) {
  const { r, ou } = bordDuBas(),
    X = [...Array(20)].map(() => hasard(r.left + 34, r.right - 34));
  return sauter(X.find((x) => placeLibre(x, r.top + 1)) || X[0], r.top + 1, ou, null, depart);
}
async function marcher() {
  const L = lutin,
    r = (L.socle || bordDuBas().r).getBoundingClientRect?.() || bordDuBas().r;
  let x = L.x + (Math.random() < 0.5 ? -1 : 1) * hasard(28, 80);
  x = Math.max(r.left + 32, Math.min(r.right - 32, x));
  if (Math.abs(x - L.x) < 14 || !placeLibre(x, L.y) || !placeLibre((x + L.x) / 2, L.y)) return coucou();
  const y = L.ou === 'page' ? scrollY : 0,
    t = (v) => `translate(${v - DEMI}px, ${L.y - PIEDS + y}px)`,
    de = L.x;
  regarder(x + (x - L.x) * 4, L.y - 20);
  humeur('marche');
  L.x = x;
  if (await animerLutin([{ transform: t(de) }, { transform: t(x) }], { duration: Math.abs(x - de) * 24 })) {
    poserLutin();
    humeur('');
  }
}
// Un petit bond sur place, les yeux plissés
function coucou() {
  if (!lutin) return;
  humeur('rit');
  lutin.el.firstChild.animate(
    [
      {},
      { transform: 'translateY(-9px) rotate(-7deg)', offset: 0.25 },
      { transform: 'none', offset: 0.5 },
      { transform: 'translateY(-9px) rotate(7deg)', offset: 0.75 },
      {},
    ],
    { duration: 620, easing: 'ease-in-out' },
  );
  setTimeout(() => lutin?.el.dataset.h === 'rit' && humeur(''), 1300);
}
function lutinJoie() {
  if (lutin?.ou !== 'nid') coucou();
}

/* --- sortir, vivre, rentrer --- */
function sortirLutin() {
  if (lutin || !lutinPermis()) return;
  const b = $('banneau').getBoundingClientRect(),
    el = document.createElement('button');
  if (!b.width || b.bottom < 0) return;
  el.className = 'lutin';
  el.type = 'button';
  // Le bouton de l'en-tête fait déjà la même chose pour les lecteurs d'écran
  el.setAttribute('aria-hidden', 'true');
  el.tabIndex = -1;
  el.innerHTML = dessinLutin();
  brancherLutin(el);
  document.body.append(el);
  document.body.classList.add('dehors');
  lutin = { el, ou: 'nid', x: b.left + b.width / 2, y: b.bottom, touche: Date.now() };
  const P = perchoirs(),
    c = P[Math.floor(Math.random() * P.length)];
  (c ? sauter(c.x, c.y, 'page', c.e, true) : allerSurLaBarre(true)).then(
    (ok) => ok && $('banneau').classList.contains('neuf') && coucou(),
  );
  prochainGeste(4000);
}
async function rentrerLutin() {
  const L = lutin;
  if (!L || L.rentre) return;
  L.rentre = true;
  clearTimeout(L.minuteur);
  const b = $('banneau').getBoundingClientRect();
  if (b.bottom > 0 && !CALME.matches && !L.el.hidden) {
    await sauter(b.left + b.width / 2, b.bottom, 'nid', null);
    if (lutin === L)
      await L.el.firstChild
        .animate([{}, { transform: 'scale(.2)', opacity: 0 }], 160)
        .finished.catch(() => {});
  }
  oublierLutin(L);
}
function oublierLutin(L = lutin) {
  if (!L) return;
  clearTimeout(L.minuteur);
  fermerBulleLutin();
  L.el.remove();
  if (lutin !== L) return;
  lutin = null;
  document.body.classList.remove('dehors');
}
function prochainGeste(ms = hasard(5000, 12000)) {
  if (!lutin) return;
  clearTimeout(lutin.minuteur);
  lutin.minuteur = setTimeout(vivre, ms);
}
async function vivre() {
  const L = lutin;
  if (!L || L.rentre) return;
  if (priseLutin || bulleLutin) return prochainGeste(2000);
  if (!lutinPermis()) {
    if (vue === 'coach' || sansCompte() || CALME.matches || ilDort()) return rentrerLutin();
    return prochainGeste(3000);
  }
  // Personne ne touche l'écran : il s'occupe, puis il s'endort et plus rien ne tourne
  const seule = Date.now() - L.touche;
  if (seule > finJeux()) return humeur('dort');
  if (seule > 9000) return sOccuper();
  const n = Math.random();
  if (L.ou !== 'page' || n < 0.3) {
    const P = perchoirs().filter((c) => c.e !== L.socle),
      c = P[Math.floor(Math.random() * P.length)];
    if (c && n < 0.55) await sauter(c.x, c.y, 'page', c.e);
    else if (n < 0.3 && L.ou === 'page') await allerSurLaBarre();
    else await marcher();
  } else if (n < 0.65) await marcher();
  else if (n < 0.88) regarder(hasard(0, innerWidth), hasard(0, innerHeight));
  else coucou();
  prochainGeste();
}
function reveiller() {
  const L = lutin;
  if (!L) return;
  L.touche = Date.now();
  if (L.el.dataset.h === 'dort' || L.occupee) surprendre();
}
// L'écran a changé sous ses pieds
function verifierDecor() {
  if (bulleLutin && !lutin?.socle?.isConnected && lutin?.ou === 'page') fermerBulleLutin();
  const L = lutin;
  if (!L || L.rentre || priseLutin || L.el.dataset.h === 'saute') return;
  if (vue === 'coach' || sansCompte() || refaitQuestionnaire) return rentrerLutin();
  if (L.ou === 'page') {
    const r = L.socle.isConnected && L.socle.getBoundingClientRect();
    if (!r || !r.width || L.x < r.left || L.x > r.right || !placeLibre(L.x, r.top)) allerSurLaBarre();
    else {
      L.y = r.top;
      poserLutin();
    }
  } else if (L.ou !== 'nid') {
    const { r, ou } = bordDuBas();
    if (ou !== L.ou) sauter(Math.max(r.left + 30, Math.min(r.right - 30, L.x)), r.top + 1, ou, null);
    else if (Math.abs(L.y - r.top - 1) > 1) {
      L.y = r.top + 1;
      poserLutin();
    }
    seBaisser();
  }
}
function decorChange() {
  clearTimeout(attenteDecor);
  attenteDecor = setTimeout(() => {
    verifierDecor();
    if (!lutin) sortirBientot();
  }, 450);
}
function sortirBientot(ms = 2600) {
  clearTimeout(sortieLutin);
  sortieLutin = setTimeout(sortirLutin, ms);
}
// D'où part le grand anneau quand on l'appelle
function departAnneau() {
  const L = lutin;
  if (!L) return $('banneau').getBoundingClientRect();
  const r = L.el.getBoundingClientRect();
  oublierLutin();
  return r;
}
{
  const o = new MutationObserver(decorChange);
  for (const k of ['vue', 'tete']) o.observe($(k), { childList: true, subtree: k === 'tete' });
  o.observe($('bul'), { attributes: true, attributeFilter: ['hidden'] });
}
document.addEventListener(
  'pointerdown',
  (e) => {
    reveiller();
    if (lutin && !lutin.rentre) regarder(e.clientX, e.clientY);
  },
  { passive: true },
);
// Pendant la lecture il se baisse derrière la barre ; emporté hors de l'écran, il la rejoint
addEventListener(
  'scroll',
  () => {
    const L = lutin;
    if (!L || L.rentre || priseLutin) return;
    reveiller();
    L.el.classList.toggle('cache', L.ou === 'nav');
    clearTimeout(finDefile);
    finDefile = setTimeout(() => {
      if (lutin !== L || L.rentre || priseLutin) return;
      if (L.ou === 'page' && L.socle?.isConnected) {
        L.y = L.socle.getBoundingClientRect().top;
        if (L.y < 100 || L.y > innerHeight - 90) allerSurLaBarre();
      } else seBaisser();
    }, 700);
  },
  { passive: true },
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(lutin?.minuteur);
  else {
    reveiller();
    prochainGeste(2500);
    if (!lutin) sortirBientot();
  }
});
addEventListener('resize', decorChange);
