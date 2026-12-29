// L'anneau de blocs : la signature de l'appli. 60 crans, chacun avec sa couleur et sa longueur.
const CRANS = 60;
// L : [couleur, longueur de 0 à 1, éteint] par cran
const dessinAnneau = (L, classe = '') =>
  `<svg class="ann ${classe}" viewBox="-110 -110 220 220" aria-hidden="true">${L.map(
    ([c, l = 0.5, off], i) =>
      `<rect x="-2.300" y="${(-80 - 8 - l * 18).toFixed(1)}" width="4.600" height="${(8 + l * 18).toFixed(1)}" rx="2.300" transform="rotate(${(i * 360) / CRANS})" ${off ? 'class="off"' : `style="fill:${c}"`}/>`,
  ).join('')}</svg>`;
// Une part pleine, aux couleurs du K
const anneauPart = (part) => {
  const n = part <= 0 ? 0 : borner(Math.round(part * CRANS), 1, CRANS);
  return dessinAnneau(
    [...Array(CRANS)].map((_, i) => [enRgb(teinte(0.08 + (i / CRANS) * 0.92)), i % 5 ? 0.42 : 0.72, i >= n]),
  );
};
// Le déroulé d'une ou plusieurs séances, enroulé : la couleur dit la zone, la longueur l'intensité
function anneauSeances(S) {
  const P = [];
  for (const w of S) {
    const ef = minutesFooting(w) / 2;
    if (ef) P.push([ef, 'var(--z2)', 0.3]);
    if (w.e?.length)
      for (const e of w.e)
        for (let i = 0; i < e.r; i++) {
          P.push([e.m, `var(--z${zoneDe(w.s, e.p)})`, borner((e.p - 50) / 60, 0.08, 1)]);
          if (e.rm) P.push([e.rm, 'var(--z1)', 0]);
        }
    else if (w.x?.length) {
      const m = Math.max(1, minutesSeance(w) - ef * 2),
        n = w.x.reduce((a, x) => a + x.n, 0);
      w.x.forEach((x, k) => {
        const c = enRgb(teinte(0.2 + (k / Math.max(1, w.x.length - 1)) * 0.75));
        P.push([(m * x.n) / n, c, 0.85 - (k / w.x.length) * 0.45]);
      });
    } else P.push([Math.max(1, minutesSeance(w)), `var(--${w.s})`, 0.5]);
    if (ef) P.push([ef, 'var(--z2)', 0.3]);
  }
  const tot = P.reduce((a, x) => a + x[0], 0);
  return dessinAnneau(
    [...Array(CRANS)].map((_, i) => {
      let t = ((i + 0.5) / CRANS) * tot;
      const p = P.find((x) => (t -= x[0]) <= 0) || P.at(-1);
      return [p[1], p[2]];
    }),
  );
}
