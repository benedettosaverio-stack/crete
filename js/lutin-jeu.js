// Jouer avec la créature : la toucher la fait parler, on l'attrape, on la lance, on la garde sous le doigt pour un câlin.
let priseLutin = null, // le doigt posé sur elle
  bulleLutin = null,
  finBulle = 0,
  dernierMot = '',
  chatouilles = [];

/* --- ce qu'elle dit --- */
const auHasard = (L) => {
  const l = L.filter((x) => x !== dernierMot);
  return (dernierMot = l[Math.floor(Math.random() * l.length)] || L[0]);
};
// Une phrase qui sert, et le geste qui va avec
function motLutin() {
  const T = aujourdhui(),
    jour = seancesDuJour(T),
    w = jour.find((x) => !realise(x)),
    s = indicateurs().semaine,
    but = etatPrepa()?.but,
    j = but ? ecartJours(T, but.d) : 0,
    reste = s.prevu - s.fait,
    L = [];
  if (w) {
    const h = w.h ? ` à ${w.h.replace(':00', ' h').replace(':', ' h ')}` : '';
    L.push(`${w.t}${h}. Je suis prêt, et toi ?`, `${w.t}${h}. Je t'attends.`);
  } else if (jour.length)
    L.push("C'est fait pour aujourd'hui. Je suis fier de toi.", 'Bien joué. On souffle ?');
  else L.push("Repos aujourd'hui. Je m'entraîne à dormir.", "Rien aujourd'hui. Profites-en.");
  if (j > 0) L.push(`${but.n}, dans ${j} jour${j > 1 ? 's' : ''}. J'ai déjà fait mon sac.`);
  if (reste > 0) L.push(`Encore ${reste} séance${reste > 1 ? 's' : ''} cette semaine. On y va tranquille.`);
  if (vue === 'nutrition') L.push('Ça sent bon ici. Tu me gardes une part ?');
  if (vue === 'forme') L.push('Ton double est plus musclé que moi.');
  if (heureDodo()) L.push("Il est tard. C'est la nuit que tu progresses.");
  return { t: auHasard(L), w: w && seances[w.id] ? w : null };
}
function fermerBulleLutin() {
  clearTimeout(finBulle);
  bulleLutin?.remove();
  bulleLutin = null;
}
function parlerLutin(t, boutons = [], ms = 6000) {
  fermerBulleLutin();
  const L = lutin;
  if (!L) return;
  const b = (bulleLutin = document.createElement('div'));
  b.className = 'lbulle';
  b.setAttribute('role', 'status');
  b.append(Object.assign(document.createElement('p'), { textContent: t.replace(/ ([?!])/g, '\u00a0$1') }));
  if (boutons.length) {
    const d = document.createElement('div');
    for (const [n, f] of boutons)
      d.append(
        Object.assign(document.createElement('button'), {
          type: 'button',
          textContent: n,
          onclick: () => (fermerBulleLutin(), f()),
        }),
      );
    b.append(d);
  }
  document.body.append(b);
  // Mesurée hors de son animation d'entrée
  const r = { width: b.offsetWidth, height: b.offsetHeight },
    y = L.ou === 'page' && L.socle?.isConnected ? L.socle.getBoundingClientRect().top : L.y,
    g = Math.max(12, Math.min(innerWidth - r.width - 12, L.x - r.width / 2)),
    dessous = y - 56 - r.height < 70;
  b.classList.toggle('bas', dessous);
  b.style.left = g + 'px';
  b.style.top = (dessous ? y + 12 : y - 54 - r.height) + 'px';
  b.style.setProperty('--px', Math.max(18, Math.min(r.width - 18, L.x - g)) + 'px');
  finBulle = setTimeout(fermerBulleLutin, ms);
  prochainGeste(ms + 1500);
}

/* --- la toucher --- */
function toucherLutin() {
  const L = lutin;
  if (!L) return;
  const dormait = L.dormait;
  L.dormait = '';
  L.el.classList.remove('cache');
  // Une deuxième touche pendant qu'elle parle ouvre l'assistant
  if (bulleLutin?.dataset.ouvre) return (fermerBulleLutin(), ouvrirAssistant());
  chatouilles = [...chatouilles.filter((t) => Date.now() - t < 4000), Date.now()];
  // Prise sur le fait : elle garde sa tête de surprise
  if (dormait in OCCUPATIONS) return parlerLutin(OCCUPATIONS[dormait][1], [], 3200);
  if (!dormait) coucou();
  if (dormait) return parlerLutin(auHasard(['Hein ? Je dormais pas.', 'Cinq minutes encore…']), [], 2600);
  if (chatouilles.length > 3) {
    chatouilles = [];
    return parlerLutin('Arrête, ça chatouille !', [], 2200);
  }
  // La première fois, il se présente
  if (!memoireLocale.g('kai')) {
    memoireLocale.s('kai', true);
    parlerLutin("Salut, moi c'est Kaï !", [['Parler', ouvrirAssistant]]);
    bulleLutin.dataset.ouvre = 1;
    return;
  }
  const { t, w } = motLutin();
  parlerLutin(t, [
    ...(w ? [['Voir la séance', () => ACTIONS.ouvrir(w.id)]] : []),
    ['Parler', ouvrirAssistant],
  ]);
  bulleLutin.dataset.ouvre = 1;
}
function coeurs() {
  const L = lutin;
  if (!L) return;
  for (let i = 0; i < 3; i++) {
    const s = document.createElement('span');
    s.className = 'lcoeur';
    s.innerHTML =
      '<svg viewBox="0 0 12 11"><path d="M6 10.500C-3 5 1.500-1.500 6 2.300 10.500-1.500 15 5 6 10.500z"/></svg>';
    s.style.left = 8 + i * 11 + 'px';
    s.style.animationDelay = i * 170 + 'ms';
    s.onanimationend = () => s.remove();
    L.el.append(s);
  }
}
function calinLutin() {
  if (!priseLutin || priseLutin.pris || !lutin) return;
  priseLutin.calin = true;
  fermerBulleLutin();
  lutin.el.classList.remove('cache');
  humeur('rit');
  navigator.vibrate?.([12, 60, 12]);
  coeurs();
  priseLutin.coeurs = setInterval(coeurs, 900);
}

/* --- l'attraper, la lancer --- */
function figerLutin() {
  const L = lutin,
    r = L.el.getBoundingClientRect(),
    enLAir = L.anim?.playState === 'running';
  L.x = r.left + r.width / 2;
  L.y = r.top + PIEDS;
  L.anim?.cancel();
  L.anim = null;
  if (enLAir) {
    L.el.style.position = 'fixed';
    L.el.style.transform = `translate(${L.x - DEMI}px, ${L.y - PIEDS}px)`;
    humeur('');
  }
  return enLAir;
}
// Le premier bord libre sous elle, sinon la barre du bas
async function tomber(vx = 0) {
  const L = lutin;
  if (!L) return;
  const { r, ou } = bordDuBas(),
    x = Math.max(r.left + 34, Math.min(r.right - 34, L.x + vx * 170)),
    sous = [...document.querySelectorAll('#tete button, #vue button, #vue div, #vue section, #vue a')]
      .map((e) => [e, e.getBoundingClientRect()])
      .filter(
        ([e, q]) =>
          q.width >= 90 &&
          q.height >= 30 &&
          q.top >= L.y - 6 &&
          q.top > 110 &&
          q.top < r.top - 50 &&
          x > q.left + 14 &&
          x < q.right - 14 &&
          aUnBord(e) &&
          placeLibre(x, q.top),
      )
      .sort((a, b) => a[1].top - b[1].top)[0],
    y1 = sous ? sous[1].top : r.top + 1,
    x0 = L.x,
    y0 = L.y,
    tour = vx * 160,
    N = 12;
  Object.assign(L, { x, y: y1, ou: sous ? 'page' : ou, socle: sous?.[0] || null });
  L.el.style.position = 'fixed';
  humeur('saute');
  const ok = await animerLutin(
    [...Array(N + 1)].map((_, i) => {
      const u = i / N;
      return {
        transform: `translate(${x0 + (x - x0) * u - DEMI}px, ${y0 + (y1 - y0) * u * u - PIEDS}px) rotate(${tour * (1 - u)}deg)`,
      };
    }),
    { duration: Math.max(140, Math.min(620, Math.sqrt(Math.abs(y1 - y0)) * 26)), easing: 'linear' },
  );
  if (!ok) return;
  humeur('');
  if (L.ou === 'page' && !L.socle.isConnected) return verifierDecor();
  poserLutin();
  seBaisser();
  L.el.firstChild.animate(
    [{ transform: 'scale(1.3, .62)' }, { transform: 'scale(.9, 1.12)', offset: 0.45 }, {}],
    { duration: 420, easing: 'ease-out' },
  );
  if (Math.abs(vx) > 0.7 || y1 - y0 > 260) {
    humeur('sonne');
    setTimeout(() => lutin?.el.dataset.h === 'sonne' && humeur(''), 1500);
    parlerLutin(auHasard(['Encore !', 'Ouh… ça tourne.', "J'ai vu le plafond."]), [], 1900);
  } else coucou();
  prochainGeste(6000);
}
function brancherLutin(el) {
  el.addEventListener('pointerdown', (e) => {
    if (!lutin || lutin.rentre || priseLutin || e.button) return;
    lutin.dormait = lutin.occupee || (el.dataset.h === 'dort' ? 'dort' : '');
    clearTimeout(lutin.minuteur);
    const enLAir = figerLutin();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    priseLutin = { id: e.pointerId, x: e.clientX, y: e.clientY, enLAir, trace: [[e.timeStamp, e.clientX]] };
    priseLutin.minuteur = setTimeout(calinLutin, 480);
  });
  el.addEventListener('pointermove', (e) => {
    const P = priseLutin,
      L = lutin;
    if (!P || !L || e.pointerId !== P.id) return;
    if (!P.pris) {
      if (Math.hypot(e.clientX - P.x, e.clientY - P.y) < 9) return;
      P.pris = true;
      clearTimeout(P.minuteur);
      clearInterval(P.coeurs);
      fermerBulleLutin();
      el.classList.remove('cache');
      el.style.position = 'fixed';
      L.ou = 'main';
      L.socle = null;
      humeur('tenu');
    }
    P.trace = [...P.trace.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, e.clientX]];
    const [t0, x0] = P.trace[0],
      v = (e.clientX - x0) / Math.max(16, e.timeStamp - t0);
    P.vx = Math.max(-2, Math.min(2, v));
    L.x = e.clientX;
    // Tenue par les poils, au-dessus du doigt pour qu'on la voie
    L.y = Math.max(60, e.clientY - 4);
    el.style.transform = `translate(${L.x - DEMI}px, ${L.y - PIEDS}px) rotate(${(P.vx * -16).toFixed(1)}deg)`;
  });
  const lacher = (e) => {
    const P = priseLutin;
    if (!P || e.pointerId !== P.id) return;
    priseLutin = null;
    clearTimeout(P.minuteur);
    clearInterval(P.coeurs);
    if (!lutin) return;
    // Un doigt immobile avant de lâcher ne lance pas
    const arret = e.timeStamp - P.trace.at(-1)[0] > 90;
    if (P.pris) tomber(arret ? 0 : P.vx);
    else if (P.enLAir) tomber();
    else if (P.calin) {
      setTimeout(() => lutin?.el.dataset.h === 'rit' && humeur(''), 700);
      prochainGeste(3000);
    } else {
      if (lutin.el.dataset.h === 'marche') humeur('');
      prochainGeste(3000);
    }
    // Le « clic » qui suit un geste n'en est pas un
    el.dataset.geste = P.pris || P.calin || P.enLAir ? 1 : '';
  };
  el.addEventListener('pointerup', lacher);
  el.addEventListener('pointercancel', lacher);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  // La page ne défile pas et ne change pas d'onglet pendant qu'on joue
  for (const t of ['touchstart', 'touchmove', 'touchend'])
    el.addEventListener(
      t,
      (e) => {
        e.stopPropagation();
        if (t === 'touchmove' && e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!el.dataset.geste) toucherLutin();
    el.dataset.geste = '';
  });
}
document.addEventListener(
  'pointerdown',
  (e) => bulleLutin && !e.target.closest('.lbulle, .lutin') && fermerBulleLutin(),
);
addEventListener('scroll', () => bulleLutin && !priseLutin && fermerBulleLutin(), { passive: true });
