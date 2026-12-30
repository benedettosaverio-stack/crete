// La voix de Kaï : des voix naturelles (IA), ou celles que l'appareil prête aux pages web.
const NATURELLES = {
  marie: ['Marie', 'Française, posée'],
  joyeuse: ['Marie', 'Française, joyeuse'],
  curieuse: ['Marie', 'Française, curieuse'],
  laura: ['Laura', 'Pétillante, rapide'],
  jessica: ['Jessica', 'Enjouée, rapide'],
  will: ['Will', 'Détendu, rapide'],
  liam: ['Liam', 'Énergique, rapide'],
};
const HAUTEURS = { grave: ['Grave', 0.7], normale: ['Naturelle', 1], creature: ['Petite créature', 1.6] },
  VITESSES = { posee: ['Posée', 0.9], normale: ['Normale', 1.05], vive: ['Vive', 1.25] };
// Propre à cet appareil : un autre n'a pas les mêmes voix
const reglageVoix = () => ({
  h: 'normale',
  r: 'normale',
  ...memoireLocale.g('timbre'),
  v: memoireLocale.g('voixkai') || 'ia:joyeuse',
});
const voixIA = () => {
  const k = reglageVoix().v.replace(/^ia:/, '');
  return reglageVoix().v !== k && NATURELLES[k] ? k : '';
};
function voixFrancaises() {
  const vues = new Set();
  return (window.speechSynthesis?.getVoices() || [])
    .filter((v) => /^fr/i.test(v.lang) && !vues.has(v.voiceURI) && vues.add(v.voiceURI))
    .sort((a, b) => /FR$/i.test(b.lang) - /FR$/i.test(a.lang) || a.name.localeCompare(b.name));
}
const belle = (v) => /premium|enhanced|am.lior/i.test(v.name + v.voiceURI);
function voixChoisie() {
  const V = voixFrancaises();
  return (
    V.find((v) => v.voiceURI === reglageVoix().v) ||
    V.find(belle) ||
    V.find((v) => /FR$/i.test(v.lang)) ||
    V[0]
  );
}
// Écrit comme on le prononce
const prononcer = (t) =>
  t
    .replace(/[*_#•«»]/g, '')
    .replace(/(\d+):(\d\d)\s*\/\s*km/g, '$1 minutes $2 au kilomètre')
    .replace(/\/\s*km\b/g, ' au kilomètre')
    .replace(/(\d)\s*×\s*(?=\d)/g, '$1 fois ')
    .replace(/(\d+)[  ]?h[  ]?(\d\d)\b/g, '$1 heures $2')
    .replace(/(\d)[  ]?h\b/g, '$1 heures')
    .replace(/\b1 heures/g, '1 heure')
    .replace(/(\d)[  ]?km\b/g, '$1 kilomètres')
    .replace(/(\d)[  ]?min\b/g, '$1 minutes')
    .replace(/(\d)[  ]?kg\b/g, '$1 kilos')
    .replace(/(\d)[  ]?bpm\b/g, '$1 battements par minute')
    .replace(/\s+/g, ' ')
    .trim();
let son = null, // un seul lecteur : l'iPhone ne débloque que celui lancé dans un geste
  tourSon = 0;
const sonsPrets = new Map();
function silence() {
  const o = new Uint8Array(844).fill(128),
    d = new DataView(o.buffer),
    mot4 = (p, t) => [...t].forEach((c, i) => (o[p + i] = c.charCodeAt(0)));
  mot4(0, 'RIFF');
  d.setUint32(4, 836, true);
  mot4(8, 'WAVEfmt ');
  d.setUint32(16, 16, true);
  d.setUint16(20, 1, true);
  d.setUint16(22, 1, true);
  d.setUint32(24, 8000, true);
  d.setUint32(28, 8000, true);
  d.setUint16(32, 1, true);
  d.setUint16(34, 8, true);
  mot4(36, 'data');
  d.setUint32(40, 800, true);
  return URL.createObjectURL(new Blob([o], { type: 'audio/wav' }));
}
function taireSon() {
  tourSon++;
  try {
    son?.pause();
    window.speechSynthesis?.cancel();
  } catch {}
}
async function chercherSon(t, v) {
  const k = v + '|' + t;
  if (!sonsPrets.has(k)) {
    const { audio } = await CRETE.api('/api/voix', { t, v });
    sonsPrets.set(
      k,
      URL.createObjectURL(
        new Blob([Uint8Array.from(atob(audio), (c) => c.charCodeAt(0))], { type: 'audio/mpeg' }),
      ),
    );
    if (sonsPrets.size > 25) {
      const [a, u] = sonsPrets.entries().next().value;
      URL.revokeObjectURL(u);
      sonsPrets.delete(a);
    }
  }
  return sonsPrets.get(k);
}
function parler(t, fin) {
  taireSon();
  const v = voixIA(),
    tour = tourSon,
    dit = prononcer(t).slice(0, 700);
  if (!v) return parlerAppareil(dit, fin);
  if (!son) {
    son = new Audio();
    son.vide = silence();
  }
  son.onended = null;
  son.src = son.vide;
  son.play().catch(() => {});
  chercherSon(dit, v)
    .then((u) => {
      if (tour !== tourSon) return;
      const R = reglageVoix(),
        h = { grave: 0.88, creature: 1.2 }[R.h] || 1;
      son.src = u;
      // Sans garder la hauteur d'origine, plus vite veut dire plus aigu : la petite voix vient de là
      son.preservesPitch = son.webkitPreservesPitch = h === 1;
      son.defaultPlaybackRate = son.playbackRate = h * ({ posee: 0.92, vive: 1.12 }[R.r] || 1);
      son.onended = () => tour === tourSon && fin?.();
      return son.play();
    })
    // Hors ligne ou limite atteinte : la voix de l'appareil prend le relais
    .catch(() => tour === tourSon && parlerAppareil(dit, fin));
}
function parlerAppareil(t, fin) {
  if (!window.speechSynthesis) return fin?.();
  const s = new SpeechSynthesisUtterance(t),
    R = reglageVoix(),
    v = voixChoisie();
  s.lang = v?.lang || 'fr-FR';
  if (v) s.voice = v;
  s.pitch = (HAUTEURS[R.h] || HAUTEURS.normale)[1];
  s.rate = (VITESSES[R.r] || VITESSES.normale)[1];
  if (fin) s.onend = fin;
  speechSynthesis.speak(s);
}
const PAYS_VOIX = { CA: 'Canada', BE: 'Belgique', CH: 'Suisse', LU: 'Luxembourg' };
const nomVoix = (v) => v.name.replace(/\s*\(.*$/, '').replace(/^(Microsoft|Google)\s+/, '');
function dessinerVoixKai() {
  const y = dialogue.open ? dialogue.scrollTop : 0,
    V = voixFrancaises(),
    R = reglageVoix(),
    ia = voixIA(),
    a = voixActive && !ia ? voixChoisie()?.voiceURI : '',
    ligne = (x, n, d, on) =>
      `<button data-a="voixde" data-x="${echapper(x)}" class="${on ? 'on' : ''}" aria-pressed="${on}"><b>${echapper(n)}</b>${d ? `<small>${d}</small>` : ''}</button>`,
    choix = (k, O) => puces(Object.entries(O).map(([x, [n]]) => ['voix' + k, x, n, R[k] === x]));
  dialogue.innerHTML = `<div class="edt tonf"><header><button data-a="fermer" aria-label="Fermer">${signe('x')}</button><h2>La voix de Kaï</h2></header><div class="edc"><div class="tons voixl">${Object.entries(
    NATURELLES,
  )
    .map(([k, [n, d]]) => ligne('ia:' + k, n, d, voixActive && ia === k))
    .join(
      '',
    )}${ligne('', 'Muet', 'Il écrit seulement', !voixActive)}</div><h3>Hauteur</h3>${choix('h', HAUTEURS)}<h3>Vitesse</h3>${choix('r', VITESSES)}${
    V.length
      ? `<h3>Voix de ton appareil</h3><div class="tons voixl">${V.map((v) =>
          ligne(
            v.voiceURI,
            nomVoix(v),
            [PAYS_VOIX[v.lang.slice(-2).toUpperCase()], belle(v) && 'Haute qualité']
              .filter(Boolean)
              .join(', '),
            v.voiceURI === a,
          ),
        ).join('')}</div>`
      : ''
  }</div></div>`;
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = y;
}
function changerVoix(R) {
  const { v, h, r } = { ...reglageVoix(), ...R };
  memoireLocale.s('voixkai', v);
  memoireLocale.s('timbre', { h, r });
  voixActive = true;
  memoireLocale.s('voix', true);
  boutonSon();
  dessinerVoixKai();
  // Dans le geste : l'iPhone refuse sinon de parler
  parler("Salut, moi c'est Kaï. On court ensemble ?");
}
function boutonSon() {
  const b = document.querySelector('.ason');
  if (b) b.innerHTML = iconeVoix();
}
Object.assign(ACTIONS, {
  avoix: () => {
    taireSon();
    dessinerVoixKai();
    dialogue.scrollTop = 0;
  },
  voixde: (x) => {
    if (x) return changerVoix({ v: x });
    voixActive = false;
    memoireLocale.s('voix', false);
    taireSon();
    boutonSon();
    dessinerVoixKai();
  },
  voixh: (h) => changerVoix({ h }),
  voixr: (r) => changerVoix({ r }),
});
// La liste arrive souvent après coup
window.speechSynthesis?.addEventListener?.(
  'voiceschanged',
  () => dialogue.querySelector('.voixl') && dessinerVoixKai(),
);
