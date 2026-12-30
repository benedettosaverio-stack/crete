// L'assistant : un anneau qui parle le premier, exécute les ordres simples et confie le reste au coach.
const TRAITS_VOIX = 60;
let assistant = null, // { etat, niv, eclat, val, retour, trajet } quand le panneau est ouvert
  tourVoix = 0, // un nouvel ordre fait taire le précédent
  voixActive = memoireLocale.g('voix') !== false,
  ecoute = null;
const petitAnneau = () =>
  `<svg viewBox="-20 -20 40 40" aria-hidden="true">${[...Array(18)]
    .map(
      (_, i) =>
        `<path d="M0-11v-${i % 3 ? 4 : 5.5}" transform="rotate(${i * 20})" style="stroke:${enRgb(teinte(0.1 + (i / 17) * 0.85))};animation-delay:${-i * 0.3}s"/>`,
    )
    .join('')}</svg>`;

/* --- ce qu'il sait faire tout de suite, sans IA --- */
const aFaireAujourdhui = () =>
  seancesDuJour(aujourdhui()).filter((w) => !realise(w) && seances[w.id] && !w.deb);
// La même séance en moins long : on garde l'intensité, on retire du volume
function raccourcir(w, cible) {
  const v = structuredClone(w);
  if (v.x?.length) {
    if (v.ef) v.ef = Math.min(v.ef, 5);
    const place = cible - minutesFooting(v);
    while (dureeMuscu(v.x) > place) {
      const plein = v.x.reduce((a, o) => (o.n > a.n ? o : a), v.x[0]);
      if (v.x.length > 3) v.x.pop();
      else if (plein.n > 2) plein.n--;
      else break;
    }
    v.m = dureeMuscu(v.x);
  } else if (v.e?.length) {
    const k = cible / minutesSeance(v);
    for (const e of v.e)
      if (e.r > 1) e.r = Math.max(1, Math.round(e.r * k));
      else e.m = Math.max(3, Math.round(e.m * k));
    const long = v.e.filter((e) => e.r === 1).sort((a, b) => b.m - a.m)[0];
    if (long) long.m = Math.max(3, Math.round(long.m + cible - minutesSeance(v)));
    v.m = Math.round(minutesSeance(v));
  } else v.m = cible;
  // « Footing facile 45 min » ne doit pas mentir
  v.t = v.t.replace(/\d+ ?h ?\d*(?= |$)|\d+ ?min\b/, dureeLisible(Math.round(minutesSeance(v))));
  return v;
}
// Le premier jour sans séance dans les six jours après demain
const jourLibre = () =>
  [2, 3, 4, 5, 6].map((i) => ajouterJours(aujourdhui(), i)).find((d) => !seancesDuJour(d).length);
const nomDuJour = (d) => nommerJour(d).toLowerCase(),
  // « Footing facile 45 min » dit déjà sa durée, « Jambes » ne dit pas que c'est de la muscu
  enMots = (l) =>
    l
      .map((w) => {
        const t = w.s === 'force' && !/muscu/i.test(w.t) ? 'muscu ' + w.t.toLowerCase() : w.t;
        return /\d ?(min|h)\b/.test(t) ? t : `${t}, ${dureeLisible(minutesSeance(w))}`;
      })
      .join(', puis ');
function briefing(sansSalut) {
  const T = aujourdhui(),
    salut = `${new Date().getHours() < 17 ? 'Bonjour' : 'Bonsoir'} ${config.p.nom || ''}`.trim() + '.';
  if (!sansSalut && memoireLocale.g('brief') === T) return `${salut} Je t'écoute.`;
  const l = seancesDuJour(T),
    reste = l.filter((w) => !realise(w)),
    suite = prochaineJournee(),
    h = reste[0]?.h ? ` à ${reste[0].h.replace(':', ' h ')}` : '';
  return [
    sansSalut ? '' : salut,
    reste.length
      ? `Aujourd'hui : ${enMots(reste)}${reste.length === 1 ? h : ''}.`
      : l.length
        ? "C'est fait pour aujourd'hui, bien joué."
        : "Repos aujourd'hui.",
    suite.length ? `${nommerJour(suite[0].d)} : ${enMots(suite)}.` : '',
    reste.length && document.documentElement.dataset.ciel === 'fatigue'
      ? 'Ta charge est haute, vas-y doucement.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}
function pointPrepa() {
  const M = etatPrepa(),
    s = indicateurs().semaine,
    semaine = s.prevu
      ? `Cette semaine, ${s.fait} séance${s.fait > 1 ? 's' : ''} sur ${s.prevu}.`
      : 'Rien de prévu cette semaine.';
  if (!M) return semaine;
  const P = semainesPrepa(M),
    j = ecartJours(aujourdhui(), M.but.d);
  return `${P.ici >= 0 ? `Semaine ${P.ici + 1} sur ${P.n}. ` : ''}${semaine} ${M.but.n}, ${j ? `c'est dans ${j} jour${j > 1 ? 's' : ''}` : "c'est aujourd'hui"}.`;
}
function pointSemaine() {
  const T = aujourdhui(),
    s = indicateurs().semaine,
    l = [...Array(7)]
      .map((_, i) => ajouterJours(lundi(T), i))
      .filter((d) => d >= T)
      .flatMap((d) => seancesDuJour(d).filter((w) => !realise(w)));
  if (!l.length) return s.fait ? 'Ta semaine est bouclée.' : 'Rien de prévu cette semaine.';
  const m = l.reduce((a, w) => a + minutesSeance(w), 0),
    g = l.reduce((a, w) => (minutesSeance(w) > minutesSeance(a) ? w : a));
  return `Il te reste ${l.length} séance${l.length > 1 ? 's' : ''}, ${dureeLisible(m)}.${l.length > 1 ? ` La plus longue : ${g.t}, ${g.d === T ? "aujourd'hui" : nomDuJour(g.d)}.` : ''}`;
}

/* --- le panneau --- */
function choixAssistant(L) {
  const c = $('achoix');
  if (!c) return;
  c.replaceChildren(
    ...L.filter(Boolean).map(([t, f, fort], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t;
      b.className = fort ? 'fort' : '';
      b.style.animationDelay = i * 60 + 'ms';
      b.onclick = f;
      return b;
    }),
  );
}
// Ce qu'il propose dépend de l'écran ouvert derrière lui
function choixDeBase() {
  const l = aFaireAujourdhui(),
    longue = l.length === 1 && minutesSeance(l[0]) > 35 && l[0].s !== 'comp',
    ia = (t, q, s) => [t, () => demanderAssistant(q, s)];
  choixAssistant(
    assistant?.retour
      ? [
          ['Annuler', annulerAssistant],
          ["Où j'en suis ?", () => repondre("Où j'en suis ?", pointPrepa)],
        ]
      : {
          calendrier: [
            ['Ma semaine', () => repondre('Ma semaine', pointSemaine)],
            ia('Je suis fatigué', 'Je suis fatigué, adapte ma semaine', 'entrainement'),
          ],
          nutrition: [
            ia('On mange quoi ?', 'Je mange quoi au prochain repas ?', 'nourriture'),
            ia('Avant ma séance', 'Que manger avant ma prochaine séance ?', 'nourriture'),
          ],
          forme: [ia('Je progresse ?', 'Est-ce que je progresse ces 4 dernières semaines ?', 'entrainement')],
          prepa: [
            ["Où j'en suis ?", () => repondre("Où j'en suis ?", pointPrepa)],
            ia('Le plus dur ?', "Quelle est la semaine la plus dure qui m'attend ?", 'entrainement'),
          ],
        }[vue] || [
          longue && ['30 min max', () => ordreCourt(l[0].id)],
          l.length === 1 && l[0].s !== 'comp' && ['À demain', () => ordreDemain(l[0].id)],
          ["Où j'en suis ?", () => repondre("Où j'en suis ?", pointPrepa)],
          !l.length && ['Ma semaine', () => repondre('Ma semaine', pointSemaine)],
        ],
  );
}
function etatAssistant(e) {
  if (assistant) assistant.etat = e;
}
const motsAnimes = (t, pas) =>
  t
    .split(/\s+/)
    .map((x, i) => `<span style="animation-delay:${Math.min(i * pas, 2600)}ms">${echapper(x)}</span>`)
    .join(' ');
function taireVoix() {
  tourVoix++;
  try {
    speechSynthesis.cancel();
  } catch {}
  ecoute?.abort();
  ecoute = null;
}
// Écrit la phrase mot à mot, et la dit si la voix est active
function dire(t, tour = tourVoix) {
  if (!assistant || tour !== tourVoix) return;
  etatAssistant('parle');
  $('adit').className = '';
  $('adit').innerHTML = `<p>${motsAnimes(t, 70)}</p>`;
  $('adit').scrollTop = 0;
  let fini = false;
  const fin = () => {
    if (fini || tour !== tourVoix) return;
    fini = true;
    etatAssistant('repos');
  };
  const duree = t.split(/\s+/).length * 330 + 900;
  if (voixActive && window.speechSynthesis)
    try {
      speechSynthesis.cancel();
      const s = new SpeechSynthesisUtterance(t.replace(/[*_#•]/g, ''));
      s.lang = 'fr-FR';
      s.rate = 1.05;
      const V = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang));
      s.voice =
        V.find((v) => /premium|enhanced|am.lior/i.test(v.name)) || V.find((v) => v.lang === 'fr-FR') || null;
      s.onend = fin;
      speechSynthesis.speak(s);
    } catch {}
  // L'iPhone oublie parfois de dire qu'il a fini
  setTimeout(fin, voixActive ? duree * 1.4 : duree * 0.5);
}
// Ce que la personne vient de demander, puis un temps de réflexion
function entendre(t) {
  taireVoix();
  choixAssistant([]);
  etatAssistant('pense');
  $('adit').className = 'moi';
  $('adit').innerHTML = `<p>${motsAnimes(t, 60)}</p>`;
  return tourVoix;
}
const apres = (tour, f) => setTimeout(() => tour === tourVoix && assistant && f(), CALME.matches ? 0 : 750);
function repondre(question, texte) {
  const tour = entendre(question);
  apres(tour, () => {
    dire(texte());
    choixDeBase();
  });
}
// Applique, montre l'effet derrière le panneau, et garde de quoi annuler
function executer(L, phrase) {
  const avant = L.map(([id]) => [id, seances[id] || null]);
  appliquerSeances(L);
  assistant.retour = () => appliquerSeances(avant);
  assistant.eclat = 1;
  navigator.vibrate?.(12);
  dire(phrase);
  choixDeBase();
}
function annulerAssistant() {
  taireVoix();
  assistant.retour?.();
  assistant.retour = null;
  assistant.eclat = 1;
  dire("C'est annulé, tout est comme avant.");
  choixDeBase();
}
function ordreCourt(id) {
  const tour = entendre("J'ai 30 minutes maximum");
  apres(tour, () => {
    const w = seances[id];
    if (!w) return choixDeBase();
    const v = raccourcir(w, 30),
      m = Math.round(minutesSeance(v));
    executer(
      [[id, v]],
      m <= 33
        ? `C'est fait : ${dureeLisible(m)}, sans changer l'intensité.`
        : `J'ai gardé l'essentiel : ${dureeLisible(m)}. Plus court, elle n'aurait plus de sens.`,
    );
  });
}
function ordreDemain(id) {
  const tour = entendre('Décale à demain');
  apres(tour, () => {
    const w = seances[id],
      D = ajouterJours(aujourdhui(), 1),
      deja = seancesDuJour(D),
      libre = jourLibre(),
      vers = (d) => () => {
        taireVoix();
        executer([[id, { ...w, d }]], `C'est noté pour ${nomDuJour(d)}.`);
      };
    if (!w) return choixDeBase();
    if (!deja.length) return vers(D)();
    dire(
      `Demain, tu as déjà ${enMots(deja)}.${libre ? ` ${nommerJour(libre)} est libre, je la mets là ?` : ' Je la mets quand même ?'}`,
    );
    choixAssistant([
      libre && [`Oui, ${nomDuJour(libre)}`, vers(libre), 1],
      [libre ? 'Demain' : 'Oui, demain', vers(D), !libre],
      ['Laisse', () => (taireVoix(), dire('Je ne touche à rien.'), choixDeBase())],
    ]);
  });
}
// Le reste passe par le coach : même discussion, mêmes propositions à valider
async function demanderAssistant(txt, s) {
  txt = txt.trim();
  if (!txt) return;
  // « Kaï, décale ma séance » : la dictée écrit son nom de plusieurs façons
  const sansNom = txt.replace(
    /^((hé|hey|eh|ok|dis|salut|bonjour|coucou)[ ,]+)?(ka[iï]|kaï|caille|kaille|kay)(?![\p{L}-])[\s,.!?:]*/iu,
    '',
  );
  if (!sansNom) memoireLocale.s('dodo', false);
  if (!sansNom) return repondre(txt, () => auHasard(['Oui ?', "Je t'écoute.", 'Présent !']));
  if (
    /^(comment (tu t'appelles|t'appelles[- ]tu)|(c'est quoi|quel est) ton (nom|prénom)|(tu es|t'es) qui|qui es[- ]tu)\W*$/iu.test(
      sansNom.replace(/’/g, "'"),
    )
  )
    return repondre(txt, () => "Moi, c'est Kaï, comme dans Kaizen. Je veille sur ton entraînement.");
  txt = sansNom;
  // Il obéit quand on l'envoie se coucher
  const dodo = /^(va |retourne )?(te )?(dormir|coucher|au lit|dors|dodo)\W*$/i.test(txt);
  if (
    dodo ||
    /^(debout|reviens|sors de là|r[ée]veilles?([- ]toi)?|(tu es|t'es|t es) o[uù]|o[uù] (es[- ]tu|t'es|tu es)|je (te|t'|ne te) vois (plus|pas).*)\W*$/i.test(
      txt.replace(/’/g, "'"),
    )
  ) {
    const t = entendre(txt);
    memoireLocale.s('dodo', dodo && aujourdhui());
    return apres(t, () => {
      dire(dodo ? "Bonne nuit. Je reviens demain, ou dès que tu m'appelles." : 'Me revoilà.');
      choixDeBase();
    });
  }
  if (coachOccupe) {
    taireVoix();
    return dire('Une seconde, je finis de répondre à ta dernière question.');
  }
  s ||= vue === 'nutrition' ? 'nourriture' : 'entrainement';
  const tour = entendre(txt),
    aide = appelleALAide(txt);
  if (aide) $('adit').innerHTML = carteAide();
  $('banneau').classList.add('occupe');
  const m = await envoyerAuCoach(txt, s);
  $('banneau').classList.remove('occupe');
  if (!assistant || tour !== tourVoix) return $('banneau').classList.toggle('neuf', !assistant);
  if (aide) {
    etatAssistant('repos');
    return choixAssistant([['Continuer à parler', () => ouvrirDiscussion(s)]]);
  }
  dire(m.t);
  const i = filDe(s).indexOf(m);
  if (m.p?.etat === 'attente') {
    $('adit').insertAdjacentHTML(
      'beforeend',
      `<ul>${m.p.txt.map((t) => `<li>${echapper(t)}</li>`).join('')}</ul>`,
    );
    choixAssistant([
      [
        m.p.k === 'fait' ? 'Noter' : 'Appliquer',
        () => {
          taireVoix();
          if (m.p.k === 'fait') fermerAssistant();
          const avant = m.p.L.map(([id]) => [id, seances[id] || null]);
          appliquerProposition(s, i);
          if (!assistant) return;
          // Le bouton Annuler est dans le panneau, pas derrière
          $('bul').hidden = true;
          if (avant.length && !m.p.R?.length)
            assistant.retour = () => {
              m.p.etat = 'attente';
              appliquerSeances(avant);
              enregistrerFil(s);
            };
          assistant.eclat = 1;
          dire("C'est fait.");
          choixDeBase();
        },
        1,
      ],
      [
        'Non merci',
        () => (taireVoix(), refuserProposition(s, i), dire('Je ne touche à rien.'), choixDeBase()),
      ],
    ]);
  } else choixAssistant([['Ouvrir la discussion', () => ouvrirDiscussion(s)]]);
}
function ouvrirDiscussion(s) {
  fermerAssistant();
  allerA('coach');
  ACTIONS.disc(s);
}

/* --- le micro, quand le téléphone le permet --- */
const Dictee = window.SpeechRecognition || window.webkitSpeechRecognition;
const microPossible = () => !!Dictee && memoireLocale.g('sansmicro') !== VERSION;
function sansMicro() {
  memoireLocale.s('sansmicro', VERSION);
  ecoute = null;
  $('amicro')?.remove();
  etatAssistant('repos');
  $('adit').className = '';
  $('adit').innerHTML = "<p>Le micro n'est pas disponible ici. Utilise celui du clavier.</p>";
  $('atexte')?.focus();
}
function ecouter() {
  if (!microPossible()) return $('atexte').focus();
  if (ecoute) return ecoute.stop();
  taireVoix();
  choixAssistant([]);
  const tour = tourVoix,
    r = (ecoute = new Dictee());
  let entendu = '',
    demarre = false;
  r.lang = 'fr-FR';
  r.interimResults = true;
  r.onaudiostart = () => (demarre = true);
  r.onresult = (e) => {
    entendu = [...e.results].map((x) => x[0].transcript).join('');
    $('adit').innerHTML = `<p>${echapper(entendu)}</p>`;
  };
  r.onerror = (e) => {
    if (tour === tourVoix && /not-allowed|not-supported|audio-capture/.test(e.error)) sansMicro();
  };
  r.onend = () => {
    if (ecoute !== r || tour !== tourVoix) return;
    ecoute = null;
    if (entendu.trim()) return demanderAssistant(entendu);
    etatAssistant('repos');
    $('adit').innerHTML = "<p>Je n'ai rien entendu.</p>";
    choixDeBase();
  };
  etatAssistant('ecoute');
  $('adit').className = 'moi';
  $('adit').innerHTML = "<p>Je t'écoute…</p>";
  try {
    r.start();
  } catch {
    return sansMicro();
  }
  setTimeout(() => ecoute === r && !demarre && !entendu && (r.abort(), sansMicro()), 6000);
}

/* --- ouverture, fermeture, dessin --- */
const HAUT_PARLEUR = '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>';
const iconeVoix = () =>
  `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${HAUT_PARLEUR}${voixActive ? '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="m16 10 4.500 4.500M20.500 10 16 14.500"/>'}</svg>`;
function ouvrirAssistant() {
  if (assistant || !pret || sansCompte()) return;
  const b = departAnneau(),
    e = document.createElement('div');
  e.id = 'assistant';
  e.innerHTML = `<div class="avoile" data-a="afermer"></div><section role="dialog" aria-label="Kaï"><button class="arond" data-a="aparler" aria-label="Parler"><canvas width="450" height="450"></canvas></button><button class="ason" data-a="avoix" aria-label="Voix" aria-pressed="${voixActive}">${iconeVoix()}</button><button class="aferme" data-a="afermer" aria-label="Fermer">${signe('x')}</button><div id="adit" aria-live="polite"></div><div id="achoix"></div><form id="ademande"><input id="atexte" aria-label="Demande" placeholder="Demande à Kaï" autocomplete="off" enterkeyhint="send" maxlength="600">${microPossible() ? `<button type="button" id="amicro" data-a="aparler" aria-label="Dicter"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg></button>` : ''}</form></section>`;
  document.body.append(e);
  document.body.classList.add('assiste');
  if (vue === 'jour') scrollTo({ top: 0, behavior: 'smooth' });
  assistant = { etat: 'repos', niv: 0, eclat: 0, val: Array(TRAITS_VOIX).fill(0), retour: null };
  $('banneau').classList.remove('neuf');
  const f = e.lastChild,
    r = f.querySelector('.arond');
  const R = r.getBoundingClientRect();
  anime(f, [{ transform: 'translateY(100%)' }, {}], 420);
  anime(
    r,
    [
      {
        transform: `translate(${b.left + b.width / 2 - R.left - R.width / 2}px, ${b.top + b.height / 2 - R.top - R.height / 2 - f.offsetHeight}px) scale(.3)`,
      },
      {},
    ],
    560,
    0,
    'cubic-bezier(.3, 1.15, .4, 1)',
  );
  requestAnimationFrame(dessinerVoix);
  const tour = ++tourVoix,
    texte = briefing();
  memoireLocale.s('brief', aujourdhui());
  // Sans attendre : l'iPhone n'autorise la voix que dans le geste
  dire(texte, tour);
  choixDeBase();
}
function fermerAssistant() {
  if (!assistant) return;
  taireVoix();
  assistant = null;
  document.body.classList.remove('assiste');
  sortirBientot(900);
  const e = $('assistant'),
    f = e.lastChild;
  e.id = '';
  e.className = 'part';
  // Deux panneaux ne partagent jamais les mêmes noms
  e.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  if (CALME.matches || !f.animate) return e.remove();
  f.animate([{}, { transform: 'translateY(104%)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => e.remove(), 260);
}
function dessinerVoix(t) {
  const A = assistant,
    cv = document.querySelector('#assistant canvas');
  if (!A || !cv) return;
  const x = cv.getContext('2d'),
    R = cv.width / 2,
    T = 2 * Math.PI,
    calme = CALME.matches,
    vif = A.etat === 'parle' || A.etat === 'ecoute';
  if (calme) t = 0;
  A.niv +=
    ((vif ? (calme ? 0.5 : 0.45 + 0.55 * Math.abs(Math.sin(t / 170) * Math.sin(t / 67 + 1))) : 0) - A.niv) *
    0.18;
  A.eclat *= 0.94;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, 2 * R, 2 * R);
  x.translate(R, R);
  x.lineCap = 'round';
  x.lineWidth = R * 0.034;
  for (let i = 0; i < TRAITS_VOIX; i++) {
    const u = i / TRAITS_VOIX,
      a = u * T - Math.PI / 2;
    let c = 0.12 + 0.06 * Math.sin(t / 800 + u * T * 3),
      op = 1;
    if (A.etat === 'ecoute')
      c =
        0.12 + A.niv * (0.35 + 0.65 * Math.abs(Math.sin(u * T * 5 + t / 90) * Math.cos(u * T * 3 - t / 140)));
    if (A.etat === 'parle')
      c =
        0.12 +
        A.niv * (0.5 + 0.5 * Math.sin(u * T * 4 - t / 160)) * (0.6 + 0.4 * Math.sin(u * T * 7 + t / 210));
    if (A.etat === 'pense') {
      const q = (((t / 900 - u) % 1) + 1) % 1;
      c = 0.1 + 0.55 * Math.max(0, 1 - q * 2.6);
      op = 0.25 + 0.75 * Math.max(0, 1 - q * 1.6);
    }
    A.val[i] += (c - A.val[i]) * 0.25;
    const v = A.val[i] + A.eclat * 0.35,
      blanc = Math.min(1, (A.etat === 'ecoute' ? 0.65 : 0) + A.eclat * 0.8),
      // La couleur fait l'aller-retour, pour que le tour se referme sans couture
      col = teinte(1 - Math.abs(((((u + t / 9000) % 1) + 1) % 1) * 2 - 1)).map((z) =>
        Math.round(z + (255 - z) * blanc),
      ),
      r0 = R * 0.6,
      r1 = r0 + R * 0.36 * v;
    x.strokeStyle = `rgba(${col.join()},${op})`;
    x.beginPath();
    x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    x.stroke();
  }
  const g = x.createRadialGradient(0, 0, 0, 0, 0, R * 0.52);
  g.addColorStop(0, `rgba(160,96,255,${0.35 + A.niv * 0.5 + A.eclat * 0.15})`);
  g.addColorStop(1, 'rgba(160,96,255,0)');
  x.fillStyle = g;
  x.fillRect(-R, -R, 2 * R, 2 * R);
  // Son regard : il cligne, lève les yeux quand il réfléchit, les plisse quand c'est fait
  const pense = A.etat === 'pense',
    ecoute_ = A.etat === 'ecoute',
    ferme = !calme && t % 4300 < 130 ? 0.1 : 1,
    dx = R * (pense ? 0.05 * Math.sin(t / 500) : 0.03 * Math.sin(t / 1900)),
    dy = R * (pense ? -0.07 : 0.012 * Math.sin(t / 700)),
    l = R * (ecoute_ ? 0.12 : 0.105),
    h = R * (ecoute_ ? 0.27 : 0.22) * ferme;
  x.fillStyle = x.strokeStyle = '#fff';
  for (const c of [-1, 1]) {
    const cx = c * R * 0.15 + dx;
    x.beginPath();
    if (A.eclat > 0.12) {
      x.lineWidth = R * 0.045;
      x.arc(cx, dy + R * 0.05, R * 0.075, Math.PI * 1.08, Math.PI * 1.92);
      x.stroke();
    } else {
      x.ellipse(cx, dy, l / 2, Math.max(h / 2, R * 0.012), 0, 0, T);
      x.fill();
    }
  }
  if (calme) setTimeout(() => requestAnimationFrame(dessinerVoix), 200);
  else requestAnimationFrame(dessinerVoix);
}
Object.assign(ACTIONS, {
  assistant: ouvrirAssistant,
  afermer: fermerAssistant,
  aparler: () => ecouter(),
  avoix: () => {
    voixActive = !voixActive;
    memoireLocale.s('voix', voixActive);
    if (!voixActive)
      try {
        speechSynthesis.cancel();
      } catch {}
    const b = document.querySelector('.ason');
    b.innerHTML = iconeVoix();
    b.setAttribute('aria-pressed', voixActive);
  },
});
$('banneau').innerHTML = petitAnneau();
$('banneau').classList.toggle('neuf', memoireLocale.g('brief') !== aujourdhui());
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'ademande') return;
  e.preventDefault();
  const v = $('atexte').value;
  $('atexte').value = '';
  $('atexte').blur();
  demanderAssistant(v);
});
document.addEventListener('keydown', (e) => e.key === 'Escape' && !dialogue.open && fermerAssistant());
// Le clavier de l'iPhone recouvre le bas de l'écran : le panneau monte avec lui
window.visualViewport?.addEventListener('resize', () => {
  const v = window.visualViewport;
  $('assistant')?.style.setProperty(
    '--clavier',
    Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) + 'px',
  );
});
// Tirer le panneau vers le bas le referme
{
  let y0 = null,
    f = null;
  document.addEventListener(
    'touchstart',
    (e) => {
      f = e.target.closest?.('#assistant section');
      y0 = f && !e.target.closest('input, #adit') ? e.touches[0].clientY : null;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (e) => {
      if (y0 === null) return;
      f.style.transform = `translateY(${Math.max(0, e.touches[0].clientY - y0)}px)`;
      if (e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener('touchend', (e) => {
    if (y0 === null) return;
    const d = e.changedTouches[0].clientY - y0;
    y0 = null;
    f.style.transform = '';
    if (d > 70) fermerAssistant();
  });
}
