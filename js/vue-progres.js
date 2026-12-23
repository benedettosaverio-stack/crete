// Écran Progrès : condition, volume, intensité.
function vueProgres() {
  const T = aujourdhui(),
    lu = lundi(T),
    se = [...Array(16)].map((_, i) => ajouterJours(lu, 7 * (i - 11))),
    B = se.map((d) => {
      const b = bilanPeriode(d);
      return {
        d,
        b,
        m: d > lu ? b.pm : d === lu ? Math.max(b.fm, b.pm) : b.fm,
        sp: d > lu ? b.spp : d === lu && b.pm > b.fm ? b.spp : b.sp,
      };
    }),
    mx = Math.max(60, ...B.map((x) => x.m)),
    z = [0, 0, 0, 0, 0];
  for (let i = 0; i < 28; i++)
    for (const w of journee(ajouterJours(T, i)).w)
      for (const e of w.e || []) {
        if (e.p) z[zoneDe(w.s, e.p) - 1] += e.r * e.m;
        if (e.rm) z[zoneDe(w.s, e.rp || 1) - 1] += e.r * e.rm;
      }
  const tz = z.reduce((a, b) => a + b, 0);
  const c = courbeCharge(),
    n = c.at(-1),
    p = c.at(-8) || c[0],
    r = n.c - p.c,
    ty = Object.keys(SPORTS_BASE).filter((s) => B.some((x) => x.sp[s] > 0));
  return `<div class="tt"><h2>${r > 5 ? 'Ta charge grimpe vite, surveille la récup' : r > 0.5 ? 'Ta condition progresse' : r < -1 ? 'Ta condition redescend' : 'Ta condition est stable'}</h2></div><p class="mut">${r >= 0 ? '+' : ''}${r.toFixed(1).replace('.', ',')} point${Math.abs(r) >= 2 ? 's' : ''} de condition en 7 jours. Au-delà de +5 à +8 par semaine, le risque de blessure monte.</p><p class="lec" id="lec" style="margin-top:14px"></p><svg class="gr" id="pmc" role="img" aria-label="Condition, fatigue et fraîcheur, passé et projection"></svg>
 <p class="mut sm">Condition : charge moyenne sur 42 jours. Fatigue : sur 7 jours. Fraîcheur : la différence. À droite du trait, projection si tu suis le plan.</p>
 <section class="sec"><h2>Volume par semaine</h2><p class="lec" id="lvol">${dureeLisible(B[11].b.fm)} faites cette semaine</p><div class="vol">${B.map((x, i) => `<button class="${i === 11 ? 'auj' : ''}" data-a="vol" data-x="Semaine du ${dateLisible(x.d, { day: 'numeric', month: 'short' })} : ${dureeLisible(x.m)}, charge ${Math.round(i > 11 ? x.b.pt : x.b.ft)}${i > 11 ? ' prévue' : ''}" aria-label="Semaine du ${dateLisible(x.d)}, ${dureeLisible(x.m)}" style="opacity:${i > 11 ? 0.5 : 1}">${ty.map((s) => (x.sp[s] ? `<i style="height:${(x.sp[s] / mx) * 100}%;background:var(--${s})"></i>` : '')).join('')}</button>`).join('')}</div><div class="ax"><span>${dateLisible(se[0], { day: 'numeric', month: 'short' })}</span><span>${dateLisible(se[15], { day: 'numeric', month: 'short' })}</span></div><div class="act" style="gap:4px 16px">${ty.map((s) => badgeSport(s)).join('')}</div></section>
 ${uniquementMuscu() ? '' : `<section class="sec"><h2>Intensité des 4 prochaines semaines</h2>${tz ? `<p class="mut" style="margin:6px 0 10px">${Math.round(((z[0] + z[1]) / tz) * 100)} % du temps en facile (zones 1 et 2), pour un repère autour de 80 %.</p>${['1 récup', '2 endurance', '3 tempo', '4 seuil', '5 VO2'].map((l, i) => `<div class="lig"><span>${l}</span><div><u style="width:${Math.max(1, (z[i] / Math.max(...z)) * 100)}%;background:var(--z${i + 1})"></u></div><em>${dureeLisible(z[i])}</em></div>`).join('')}` : '<p class="mut" style="margin-top:8px">Aucune séance structurée prévue. Crée ta prépa dans Plan pour remplir ce graphique.</p>'}</section>`}${vueForce()}`;
}
let repereCourbe = null;
function dessinerCourbe() {
  const s = $('pmc');
  if (!s) return;
  const L = s.clientWidth,
    H = 280,
    T = aujourdhui();
  if (!L) return;
  const c = courbeCharge(ajouterJours(T, 42)).filter((p) => p.d >= ajouterJours(T, -110)),
    a = c[0].d,
    N = Math.max(1, ecartJours(a, c.at(-1).d)),
    mg = 34,
    X = (d) => mg + (ecartJours(a, d) / N) * (L - mg - 8),
    hi = Math.max(30, ...c.map((p) => Math.max(p.c, p.f))) * 1.08,
    lo = Math.min(-10, ...c.map((p) => p.b)) * 1.1,
    Y = (v) => 12 + ((hi - v) / (hi - lo)) * (H - 40),
    li = (k) => c.map((p, i) => (i ? 'L' : 'M') + X(p.d).toFixed(1) + ',' + Y(p[k]).toFixed(1)).join('');
  const pas = hi > 90 ? 40 : 20,
    g = [];
  for (let v = Math.ceil(lo / pas) * pas; v <= hi; v += pas) g.push(v);
  const mo = c
    .filter((p) => p.d.endsWith('-01'))
    .map(
      (p) =>
        `<text x="${X(p.d)}" y="${H - 6}" text-anchor="middle">${dateLisible(p.d, { month: 'short' })}</text>`,
    )
    .join('');
  s.innerHTML = `<g font-size="13" fill="var(--mut)">${g.map((v) => `<line x1="${mg}" x2="${L}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" ${v ? '' : 'stroke-width="2"'}/><text x="${mg - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${mo}</g><path d="${li('b')}L${X(c.at(-1).d)},${Y(0)}L${X(a)},${Y(0)}Z" fill="var(--sky1)" opacity=".55"/><path d="${li('f')}" fill="none" stroke="var(--z4)" stroke-width="1.800"/><path d="${li('c')}" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/><line x1="${X(T)}" x2="${X(T)}" y1="8" y2="${H - 26}" stroke="var(--acc)" stroke-width="2" stroke-dasharray="3 4"/><line id="cur" y1="8" y2="${H - 26}" stroke="var(--ink)" x1="-9" x2="-9"/>`;
  repereCourbe = { c, a, N, mg, L, X };
  lirePointCourbe(c.find((p) => p.d === T));
}
function lirePointCourbe(p) {
  const l = $('lec');
  if (!l || !p) return;
  l.innerHTML = `${dateLisible(p.d, { day: 'numeric', month: 'short' })} : <b>condition ${Math.round(p.c)}</b>, <b style="color:var(--pink)">fatigue ${Math.round(p.f)}</b>, fraîcheur ${Math.round(p.b)}`;
  $('cur')?.setAttribute('x1', repereCourbe.X(p.d));
  $('cur')?.setAttribute('x2', repereCourbe.X(p.d));
}
