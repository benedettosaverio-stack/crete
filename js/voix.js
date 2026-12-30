// La voix de Kaï : celles que l'appareil prête aux pages web, avec leur hauteur et leur vitesse.
const HAUTEURS = { grave: ['Grave', 0.7], normale: ['Naturelle', 1], creature: ['Petite créature', 1.6] },
  VITESSES = { posee: ['Posée', 0.9], normale: ['Normale', 1.05], vive: ['Vive', 1.25] };
// Propre à cet appareil : un autre n'a pas les mêmes voix
const reglageVoix = () => ({ v: '', h: 'normale', r: 'normale', ...memoireLocale.g('timbre') });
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
function parler(t, fin) {
  const s = new SpeechSynthesisUtterance(t.replace(/[*_#•]/g, '')),
    R = reglageVoix(),
    v = voixChoisie();
  s.lang = v?.lang || 'fr-FR';
  if (v) s.voice = v;
  s.pitch = (HAUTEURS[R.h] || HAUTEURS.normale)[1];
  s.rate = (VITESSES[R.r] || VITESSES.normale)[1];
  if (fin) s.onend = fin;
  speechSynthesis.cancel();
  speechSynthesis.speak(s);
}
const PAYS_VOIX = { CA: 'Canada', BE: 'Belgique', CH: 'Suisse', LU: 'Luxembourg' };
const nomVoix = (v) => v.name.replace(/\s*\(.*$/, '').replace(/^(Microsoft|Google)\s+/, '');
function dessinerVoixKai() {
  const y = dialogue.open ? dialogue.scrollTop : 0,
    V = voixFrancaises(),
    R = reglageVoix(),
    a = voixActive ? voixChoisie()?.voiceURI : '',
    ligne = (x, n, d, on) =>
      `<button data-a="voixde" data-x="${echapper(x)}" class="${on ? 'on' : ''}" aria-pressed="${on}"><b>${echapper(n)}</b>${d ? `<small>${d}</small>` : ''}</button>`,
    choix = (k, O) => puces(Object.entries(O).map(([x, [n]]) => ['voix' + k, x, n, R[k] === x]));
  dialogue.innerHTML = `<div class="edt tonf"><header><button data-a="fermer" aria-label="Fermer">${signe('x')}</button><h2>La voix de Kaï</h2></header><div class="edc"><div class="tons voixl">${V.map(
    (v) =>
      ligne(
        v.voiceURI,
        nomVoix(v),
        [PAYS_VOIX[v.lang.slice(-2).toUpperCase()], belle(v) && 'Haute qualité'].filter(Boolean).join(', '),
        v.voiceURI === a,
      ),
  ).join(
    '',
  )}${ligne('', 'Muet', 'Il écrit seulement', !voixActive)}</div>${V.length ? '' : '<p class="mut">Aucune voix française trouvée sur cet appareil.</p>'}<h3>Hauteur</h3>${choix('h', HAUTEURS)}<h3>Vitesse</h3>${choix('r', VITESSES)}</div></div>`;
  if (!dialogue.open) dialogue.showModal();
  dialogue.scrollTop = y;
}
function changerVoix(R) {
  memoireLocale.s('timbre', { ...reglageVoix(), ...R });
  voixActive = true;
  memoireLocale.s('voix', true);
  boutonSon();
  dessinerVoixKai();
  // Dans le geste : l'iPhone refuse sinon de parler
  if (window.speechSynthesis) parler("Salut, moi c'est Kaï. On court ensemble ?");
}
function boutonSon() {
  const b = document.querySelector('.ason');
  if (b) b.innerHTML = iconeVoix();
}
Object.assign(ACTIONS, {
  avoix: () => {
    window.speechSynthesis?.cancel();
    dessinerVoixKai();
    dialogue.scrollTop = 0;
  },
  voixde: (x) => {
    if (x) return changerVoix({ v: x });
    voixActive = false;
    memoireLocale.s('voix', false);
    window.speechSynthesis?.cancel();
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
