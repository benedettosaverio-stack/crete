// Import d'une activité exportée de Garmin Connect, Strava, Coros… (.tcx ou .gpx)
function lireActivite(txt, nom) {
  const x = new DOMParser().parseFromString(txt, 'text/xml');
  if (x.querySelector('parsererror')) throw 0;
  const g = (t) => [...x.getElementsByTagNameNS('*', t)];
  const tcx = g('Activity')[0],
    P = g(tcx ? 'Trackpoint' : 'trkpt')
      .map((p) => {
        const v = (t) => p.getElementsByTagNameNS('*', t)[0];
        return {
          t: Date.parse(v(tcx ? 'Time' : 'time')?.textContent),
          h: +(tcx ? v('HeartRateBpm')?.getElementsByTagNameNS('*', 'Value')[0] : v('hr'))?.textContent || 0,
          w: +(v('Watts') || v('power'))?.textContent || 0,
          la: +p.getAttribute('lat'),
          lo: +p.getAttribute('lon'),
        };
      })
      .filter((p) => p.t);
  const t0 = P[0]?.t || Date.parse(g('Id')[0]?.textContent || g('time')[0]?.textContent);
  if (!t0) throw 0;
  let s = 0,
    m = 0;
  if (tcx)
    for (const l of g('Lap')) {
      const c = (t) => [...l.children].find((e) => e.localName === t)?.textContent;
      s += +c('TotalTimeSeconds') || 0;
      m += +c('DistanceMeters') || 0;
    }
  else
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1],
        b = P[i],
        dt = (b.t - a.t) / 1000,
        R = Math.PI / 180,
        q =
          Math.sin(((b.la - a.la) * R) / 2) ** 2 +
          Math.cos(a.la * R) * Math.cos(b.la * R) * Math.sin(((b.lo - a.lo) * R) / 2) ** 2;
      if (dt > 0 && dt < 60) s += dt;
      m += 12742000 * Math.asin(Math.sqrt(q));
    }
  if (s < 60) throw 0;
  const ty = (tcx?.getAttribute('Sport') || g('type')[0]?.textContent || '') + ' ' + nom,
    H = P.map((p) => p.h).filter(Boolean),
    W4 = P.map((p) => p.w);
  let np = 0;
  if (W4.some(Boolean) && W4.length > 60) {
    let q = 0,
      n = 0;
    for (let i = 29; i < W4.length; i++) {
      let z = 0;
      for (let j = i - 29; j <= i; j++) z += W4[j];
      q += (z / 30) ** 4;
      n++;
    }
    np = Math.round((q / n) ** 0.25);
  }
  const sp = /run|course|trail/i.test(ty)
      ? 'run'
      : /bik|cycl|ride|v[ée]lo/i.test(ty)
        ? 'bike'
        : /swim|nata/i.test(ty)
          ? 'swim'
          : /strength|muscu/i.test(ty)
            ? 'force'
            : 'autre',
    v = m / s,
    d = new Date(t0);
  return {
    id: 'f' + t0,
    d: versCle(d),
    s: sp,
    t: (g('name')[0]?.textContent || nom.replace(/\.\w+$/, '') || SPORTS_BASE[sp]).slice(0, 80),
    m: Math.round(s / 6) / 10,
    km: Math.round(m / 10) / 100,
    hr: H.length ? Math.round(H.reduce((a, b) => a + b, 0) / H.length) : 0,
    mx: H.length ? Math.max(...H.slice(0, 2e5).reduce((a, b) => [Math.max(a[0], b)], [0])) : 0,
    np,
    al: sp === 'run' && v > 0.5 ? allure(1000 / v) + ' /km' : '',
  };
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'fic') return;
  const L = [...e.target.files].slice(0, 60);
  let n = 0,
    ko = 0;
  const M = structuredClone(activites);
  for (const f of L) {
    try {
      if (f.size > 25e6) throw 0;
      const a = lireActivite(await f.text(), f.name),
        k = a.d.slice(0, 7);
      M[k] = (M[k] || [])
        .filter((x) => x.id !== a.id)
        .concat(a)
        .sort((x, y) => (x.id < y.id ? -1 : 1));
      n++;
    } catch {
      ko++;
    }
  }
  e.target.value = '';
  if (n) {
    const ops = Object.keys(M)
      .filter((k) => JSON.stringify(M[k]) !== JSON.stringify(activites[k]))
      .map((k) => ['a/' + k, { l: M[k] }]);
    activites = M;
    recalculer();
    ecrire(ops).catch(() => {});
    afficher();
  }
  bulle(
    [
      n ? n + ' activité' + (n > 1 ? 's' : '') + ' importée' + (n > 1 ? 's' : '') : '',
      ko ? ko + ' fichier' + (ko > 1 ? 's' : '') + ' illisible' + (ko > 1 ? 's' : '') : '',
    ]
      .filter(Boolean)
      .join(', '),
  );
});
