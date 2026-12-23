// Identité Kaizen : le logo et les blocs éclairés, du violet (en bas) au jaune (en haut).
const AUBE = [
  [91, 43, 224],
  [194, 47, 208],
  [255, 61, 127],
  [255, 122, 60],
  [255, 194, 61],
];
const teinte = (t) => {
    t = Math.min(1, Math.max(0, t)) * 4;
    const i = Math.min(3, Math.floor(t));
    return AUBE[i].map((v, k) => v + (AUBE[i + 1][k] - v) * (t - i));
  },
  enRgb = (c) => `rgb(${c.map(Math.round)})`;
// Un bloc en volume : dessus clair, face, côté dans l'ombre. (x,y) = coin bas gauche de la face.
function bloc(x, y, l, h, p, t, dessus = true) {
  const f = teinte(t),
    c = enRgb(f.map((v) => v + (255 - v) * 0.45)),
    o = enRgb(teinte(t - 0.3).map((v) => v * 0.8)),
    k = p * 0.75,
    n = (v) => v.toFixed(1);
  return `<path d="M${n(x + l)},${n(y)}l${n(p)},${n(-k)}v${n(-h)}l${n(-p)},${n(k)}z" fill="${o}"/>${dessus ? `<path d="M${n(x)},${n(y - h)}l${n(p)},${n(-k)}h${n(l)}l${n(-p)},${n(k)}z" fill="${c}"/>` : ''}<path d="M${n(x)},${n(y)}v${n(-h)}h${n(l)}v${n(h)}z" fill="${enRgb(f)}"/>`;
}
// Une colonne de blocs ; la couleur dépend du niveau, comme dans le K.
function colonne(x, y, l, h, p, u, max) {
  let s = '';
  for (let b = 0; b < h - 0.5; b += u) {
    const e = Math.min(u, h - b);
    s += bloc(x, y - b, l, e, p, b / Math.max(1, max - u), b + u >= h - 0.5);
  }
  return s;
}
const LOGO =
  '<span class="lg" role="img" aria-label="Kaizen"><svg class="k"><use href="#kz"/></svg><svg class="m"><use href="#kmot"/></svg></span>';
// Installée sur l'écran d'accueil : la barre d'état reste noire.
if (navigator.standalone || matchMedia('(display-mode: standalone)').matches)
  document.querySelectorAll('meta[name=theme-color]').forEach((e) => (e.content = '#000000'));
