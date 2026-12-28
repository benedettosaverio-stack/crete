// Ton double : un corps en blocs qui tourne sous le doigt, éclairé par tes séances. WebGL, sans bibliothèque.
const PAS = 2.5, // taille d'un bloc, en cm
  CLES_ZONES = Object.keys(ZONES),
  NEUTRE = CLES_ZONES.length,
  SOCLE = NEUTRE + 1;
let double_ = null, // la scène, gardée d'un affichage à l'autre
  zoneChoisie = '';

/* --- le corps, sculpté en volumes puis découpé en blocs --- */
function sculpter() {
  const ell = (p, c, r) => Math.hypot((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]) - 1;
  // Un membre : cylindre qui s'affine de a vers b
  const membre = (p, a, b, ra, rb) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [p[0] - a[0], p[1] - a[1], p[2] - a[2]],
      t = borner((v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0, 1);
    return Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t) / (ra + (rb - ra) * t) - 1;
  };
  // Tronc : largeur et profondeur à chaque hauteur
  const TR = [
    [84, 13, 9.5],
    [92, 16.5, 10.5],
    [100, 15.8, 9.8],
    [108, 14.2, 9],
    [118, 17, 10],
    [128, 21, 11.4],
    [137, 21.5, 11.6],
    [144, 17.5, 10],
    [149, 9, 7.5],
    [152, 6.5, 6.5],
  ];
  const tronc = (p) => {
    if (p[1] < TR[0][0] || p[1] > TR.at(-1)[0]) return 1;
    const i = Math.min(
        TR.length - 2,
        TR.findIndex((_, k) => p[1] <= TR[k + 1]?.[0]),
      ),
      [y0, w0, d0] = TR[i],
      [y1, w1, d1] = TR[i + 1],
      t = (p[1] - y0) / (y1 - y0),
      n = 2.6;
    return (Math.abs(p[0]) / (w0 + (w1 - w0) * t)) ** n + (Math.abs(p[2]) / (d0 + (d1 - d0) * t)) ** n - 1;
  };
  const zone = (x, y, z) => {
    const p = [x, y, z]; // x toujours positif : le corps est symétrique
    if (ell(p, [0, 167, 1], [8.2, 11.5, 9.8]) < 0) return NEUTRE;
    if (membre(p, [0, 146, -1], [0, 160, 0], 8, 6.2) < 0) return NEUTRE;
    const k = (n) => CLES_ZONES.indexOf(n);
    if (ell(p, [24, 139.5, -0.5], [9.4, 9.8, 9.2]) < 0) return k('epa');
    if (ell(p, [9.8, 132, 8.4], [11.2, 8.8, 7.4]) < 0 && z > 2) return k('pec');
    if (membre(p, [26, 136, -0.5], [31.5, 111, 0], 7.2, 5.2) < 0 && y > 111)
      return y > 129 ? k('epa') : z > -0.3 ? k('biceps') : k('triceps');
    if (membre(p, [31.5, 113, 0], [36, 89, 5], 6, 3.4) < 0) return NEUTRE;
    if (ell(p, [37.3, 82, 6.5], [3.8, 6.8, 5]) < 0) return NEUTRE;
    if (ell(p, [8.2, 88, -6.5], [9.4, 9.5, 8.2]) < 0 && z < -1) return k('fess');
    if (tronc(p) < 0) {
      if (z < -1 && y > 106 && y < 147) return k('dos');
      if (z > 3 && x < 9.5 && y > 96 && y < 126) return k('abdos');
      return NEUTRE;
    }
    if (membre(p, [10.2, 88, 0.5], [12.3, 52, 0.5], 11.2, 7.2) < 0 && y > 53)
      return y < 57 ? NEUTRE : z > -1 ? k('quad') : y < 82 ? k('ischio') : k('fess');
    if (ell(p, [13, 36, -3.4], [7.2, 14, 7]) < 0 && z < 0) return k('mollet');
    if (membre(p, [12.3, 54, 0], [13.4, 9, -1], 6.9, 4.4) < 0) return NEUTRE;
    if (ell(p, [14.4, 3.5, 5], [5.4, 5.8, 13.5]) < 0 && y > 0) return NEUTRE;
    return -1;
  };
  const N = 18,
    H = 73,
    P = 8,
    G = new Map(),
    cle = (i, j, k) => i + ',' + j + ',' + k,
    pos = (i, j, k) => [(i + 0.5) * PAS, (j + 0.5) * PAS, k * PAS];
  for (let i = -N; i < N; i++)
    for (let j = 0; j < H; j++)
      for (let k = -P; k <= P; k++) {
        const [x, y, z] = pos(i, j, k),
          q = zone(Math.abs(x), y, z);
        if (q >= 0) G.set(cle(i, j, k), [i, j, k, q]);
      }
  const o = [];
  for (const [i, j, k, q] of G.values()) {
    // Seuls les blocs visibles sont gardés
    if (
      G.has(cle(i + 1, j, k)) &&
      G.has(cle(i - 1, j, k)) &&
      G.has(cle(i, j + 1, k)) &&
      G.has(cle(i, j - 1, k)) &&
      G.has(cle(i, j, k + 1)) &&
      G.has(cle(i, j, k - 1))
    )
      continue;
    const [x, y, z] = pos(i, j, k),
      n = CLES_ZONES[q],
      // Sillons : milieu du torse et du dos, tablettes
      creux =
        ((n === 'pec' || n === 'abdos' || n === 'dos') && Math.abs(x) < PAS) ||
        (n === 'abdos' && (j === 41 || j === 44 || j === 47)),
      grain = 0.94 + ((((i * 73 + j * 151 + k * 37) % 13) + 13) % 13) / 110;
    o.push(x, y, z, q, creux ? 0.62 : grain);
  }
  // Le socle : un anneau de blocs
  for (let a = 0; a < 60; a++) {
    const t = (a / 60) * 2 * Math.PI;
    for (const r of a % 5 ? [39] : [39, 42]) o.push(Math.cos(t) * r, -2, Math.sin(t) * r, SOCLE, 1);
  }
  return new Float32Array(o);
}
// Point d'accroche d'une zone, côté droit
const ANCRES = {
  pec: [10, 133, 13],
  dos: [11, 128, -11],
  epa: [27, 143, 2],
  biceps: [29, 121, 5],
  triceps: [28, 121, -6],
  abdos: [5, 112, 10],
  fess: [10, 88, -14],
  quad: [13, 72, 9],
  ischio: [12, 68, -8],
  mollet: [14, 37, -9],
};
const VS = `#version 300 es
in vec3 a;in vec3 n;in vec2 t;in vec3 p;in vec2 q;
uniform float ang,asp,scan,sel;uniform vec3 col[${NEUTRE + 2}];
out vec3 c;out vec3 N;out vec2 T;out float L;
void main(){
  float d=scan-p.y,s=q.x>${SOCLE - 1}.5?.8:clamp(d/9.,0.,1.);
  vec3 w=p+a*${(PAS * 0.94).toFixed(3)}*s;
  float C=cos(ang),S=sin(ang);
  vec3 v=vec3(w.x*C+w.z*S,w.y-84.,-w.x*S+w.z*C);
  N=vec3(n.x*C+n.z*S,n.y,-n.x*S+n.z*C);
  float b=.13,cb=cos(b),sb=sin(b);
  v=vec3(v.x,v.y*cb-v.z*sb,v.y*sb+v.z*cb);
  N=vec3(N.x,N.y*cb-N.z*sb,N.y*sb+N.z*cb);
  float z=430.-v.z;
  gl_Position=vec4(v.x*4.2/asp,v.y*4.2,(z-300.)/260.*z*2.-z,z);
  int i=int(q.x+.5);
  c=col[i]*q.y;
  if(sel>=0.&&abs(sel-q.x)>.5)c*=i==${SOCLE}?1.:.5;
  L=i==${SOCLE}?0.:smoothstep(26.,0.,d)*step(d,60.)*step(scan,186.);
  T=t;
}`,
  FS = `#version 300 es
precision mediump float;
in vec3 c;in vec3 N;in vec2 T;in float L;out vec4 o;
void main(){
  vec3 n=normalize(N);
  float l=.5+.62*max(0.,dot(n,normalize(vec3(-.45,.65,.75))));
  vec2 e=min(T,1.-T);
  float bord=smoothstep(0.,.13,min(e.x,e.y));
  float r=pow(1.-max(0.,n.z),2.5);
  vec3 k=c*l*mix(.66,1.,bord)+vec3(.42,.2,.95)*r*.42+c*max(0.,n.y)*.25;
  o=vec4(mix(k,vec3(1.,.82,.95),L*.85),1.);
}`;

function creerDouble() {
  const el = document.createElement('div');
  el.className = 'dbl';
  el.innerHTML =
    '<canvas role="img" aria-label="Ton corps en blocs, éclairé selon ce que tu as travaillé"></canvas><svg aria-hidden="true"></svg><div class="etq"></div>';
  const cv = el.firstChild,
    gl = cv.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const S = {
    el,
    cv,
    gl,
    ang: -0.5,
    v: 0,
    scan: 0,
    cible: null,
    tour: 0,
    blocs: sculpter(),
    L: 0,
    H: 0,
    vu: false,
  };
  const compiler = (t, s) => {
    const x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error('Double : ' + gl.getShaderInfoLog(x));
    return x;
  };
  const preparer = () => {
    const P = gl.createProgram();
    gl.attachShader(P, compiler(gl.VERTEX_SHADER, VS));
    gl.attachShader(P, compiler(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(P);
    gl.useProgram(P);
    const F = [];
    for (let axe = 0; axe < 3; axe++)
      for (const s of [-1, 1])
        for (const [u, v] of s > 0
          ? [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 0],
              [1, 1],
              [0, 1],
            ]
          : [
              [0, 0],
              [1, 1],
              [1, 0],
              [0, 0],
              [0, 1],
              [1, 1],
            ]) {
          const p = [0, 0, 0],
            n = [0, 0, 0];
          p[axe] = s / 2;
          p[(axe + 1) % 3] = u - 0.5;
          p[(axe + 2) % 3] = v - 0.5;
          n[axe] = s;
          F.push(...p, ...n, u, v);
        }
    const lier = (d, L, pas, div) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      let o = 0;
      for (const [nom, k] of L) {
        const i = gl.getAttribLocation(P, nom);
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, k, gl.FLOAT, false, pas * 4, o * 4);
        gl.vertexAttribDivisor(i, div);
        o += k;
      }
    };
    lier(
      new Float32Array(F),
      [
        ['a', 3],
        ['n', 3],
        ['t', 2],
      ],
      8,
      0,
    );
    lier(
      S.blocs,
      [
        ['p', 3],
        ['q', 2],
      ],
      5,
      1,
    );
    S.u = Object.fromEntries(
      ['ang', 'asp', 'scan', 'sel', 'col'].map((k) => [k, gl.getUniformLocation(P, k)]),
    );
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
  };
  preparer();
  // L'iPhone peut reprendre la carte graphique en arrière-plan
  cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => {
    preparer();
    teindreDouble();
    animerDouble();
  });
  let doigt = null;
  cv.addEventListener('pointerdown', (e) => {
    doigt = { x: e.clientX, y: e.clientY, x0: e.clientX, t: performance.now(), bouge: 0 };
    S.v = 0;
    S.cible = null;
    S.tour = 0;
    cv.setPointerCapture?.(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!doigt) return;
    const dx = e.clientX - doigt.x,
      t = performance.now();
    doigt.bouge = Math.max(doigt.bouge, Math.hypot(e.clientX - doigt.x0, e.clientY - doigt.y));
    S.ang += dx * 0.011;
    S.v = (dx * 0.011) / Math.max(8, t - doigt.t);
    doigt.x = e.clientX;
    doigt.t = t;
    animerDouble();
  });
  const lever = (e) => {
    if (!doigt) return;
    if (e.type === 'pointerup' && doigt.bouge < 8) toucherDouble(e);
    else if (performance.now() - doigt.t > 80) S.v = 0;
    doigt = null;
    animerDouble();
  };
  cv.addEventListener('pointerup', lever);
  cv.addEventListener('pointercancel', lever);
  new IntersectionObserver(([x]) => {
    S.vu = x.isIntersecting;
    if (S.vu) animerDouble();
  }).observe(el);
  new ResizeObserver(() => animerDouble()).observe(el);
  return S;
}
// Même projection que la carte graphique, pour les étiquettes et le doigt
function projeter(S, [x, y, z]) {
  const C = Math.cos(S.ang),
    s = Math.sin(S.ang),
    X = x * C + z * s,
    Z = -x * s + z * C,
    Y = y - 84,
    cb = Math.cos(0.13),
    sb = Math.sin(0.13),
    p = 430 - (Y * sb + Z * cb);
  return [S.L / 2 + ((X * 4.2) / p) * (S.H / 2), S.H / 2 - (((Y * cb - Z * sb) * 4.2) / p) * (S.H / 2), p];
}
function toucherDouble(e) {
  const S = double_,
    r = S.cv.getBoundingClientRect(),
    x = e.clientX - r.left,
    y = e.clientY - r.top;
  // Le bloc le plus proche de l'œil sous le doigt ; un peu de marge pour les petites zones
  let mieux = null;
  for (let i = 0; i < S.blocs.length; i += 5) {
    const q = S.blocs[i + 3];
    if (q >= SOCLE) continue;
    const [a, b, p] = projeter(S, [S.blocs[i], S.blocs[i + 1], S.blocs[i + 2]]),
      d = Math.hypot(a - x, b - y);
    if (d > 13) continue;
    const n = p + d * 1.6 + (q === NEUTRE ? 9 : 0);
    if (!mieux || n < mieux.n) mieux = { n, q };
  }
  choisirZone(mieux && mieux.q < NEUTRE ? CLES_ZONES[mieux.q] : '');
}
function choisirZone(k) {
  zoneChoisie = k === zoneChoisie ? '' : k;
  if (zoneChoisie && double_) {
    // Tourne par le plus court chemin pour montrer la zone de face
    const but = ZONES[zoneChoisie].dos ? Math.PI + 0.4 : -0.4,
      tour = 2 * Math.PI;
    double_.v = double_.tour = 0;
    double_.cible = but + Math.round((double_.ang - but) / tour) * tour;
  }
  legenderDouble();
  animerDouble();
}
let imageDouble = 0,
  avantDouble = 0;
function animerDouble() {
  if (imageDouble || !double_) return;
  avantDouble = 0;
  imageDouble = requestAnimationFrame(imagerDouble);
}
function imagerDouble(t) {
  imageDouble = 0;
  const S = double_;
  if (!S?.vu || !S.el.isConnected) return;
  const dt = avantDouble ? Math.min(50, t - avantDouble) : 16;
  avantDouble = t;
  const L = S.el.clientWidth,
    H = S.el.clientHeight,
    r = Math.min(2, devicePixelRatio || 1);
  if (!L || !H) return;
  if (S.cv.width !== Math.round(L * r) || S.cv.height !== Math.round(H * r)) {
    S.cv.width = Math.round(L * r);
    S.cv.height = Math.round(H * r);
  }
  S.L = L;
  S.H = H;
  let encore = false;
  if (S.scan < 200) {
    S.scan = CALME.matches ? 200 : S.scan + dt * 0.12;
    if (S.scan >= 200) S.el.classList.add('pret');
    encore = true;
  } else S.el.classList.add('pret');
  if (S.cible !== null) {
    const e = S.cible - S.ang;
    S.ang += CALME.matches ? e : e * (1 - Math.exp(-dt / 130));
    if (Math.abs(e) < 0.004) S.cible = null;
    else encore = true;
  } else if (S.tour > 0) {
    // À l'arrivée, un tour complet pour se présenter
    const d = Math.min(S.tour, dt * 0.0016 * Math.min(1, S.tour / 1.2 + 0.08));
    S.ang += d;
    S.tour = S.tour - d < 0.01 ? 0 : S.tour - d;
    encore = true;
  } else if (Math.abs(S.v) > 0.00004) {
    S.ang += S.v * dt;
    S.v *= Math.exp(-dt / 420);
    encore = true;
  }
  const { gl, u } = S;
  gl.viewport(0, 0, S.cv.width, S.cv.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(u.ang, S.ang);
  gl.uniform1f(u.asp, L / H);
  gl.uniform1f(u.scan, S.scan);
  gl.uniform1f(u.sel, zoneChoisie ? CLES_ZONES.indexOf(zoneChoisie) : -1);
  gl.uniform3fv(u.col, S.couleurs);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, S.blocs.length / 5);
  placerEtiquettes(S);
  if (encore) imageDouble = requestAnimationFrame(imagerDouble);
}
const CALME = matchMedia('(prefers-reduced-motion: reduce)');
function teindreDouble() {
  const S = double_;
  S.etat = etatCorps();
  const c = [];
  for (const k of CLES_ZONES) {
    const h = S.etat[k].h,
      a = teinte(0.22 + 0.78 * h),
      m = Math.min(1, h * 3.2);
    c.push(...[104, 84, 178].map((v, i) => (v + (a[i] - v) * m) / 255));
  }
  c.push(...[84, 68, 150].map((v) => v / 255), 0.62, 0.3, 0.98);
  S.couleurs = new Float32Array(c);
}
// Les trois zones les plus travaillées sont légendées ; sinon celle que l'on a touchée
function placerEtiquettes(S) {
  const svg = S.el.children[1],
    L = [...S.el.children[2].children];
  svg.setAttribute('viewBox', `0 0 ${S.L} ${S.H}`);
  svg.innerHTML = L.map((b) => {
    const gauche = b.classList.contains('g'),
      A = ANCRES[b.dataset.x],
      [p, q] = [projeter(S, A), projeter(S, [-A[0], A[1], A[2]])],
      c = gauche === p[0] < q[0] ? p : q,
      x = gauche ? b.offsetLeft + b.offsetWidth + 5 : b.offsetLeft - 5,
      y = b.offsetTop + 11,
      cache = c[2] > 430 ? 0.3 : 1;
    return `<g opacity="${cache}"><path d="M${x},${y}h${gauche ? 10 : -10}L${c[0].toFixed(1)},${c[1].toFixed(1)}"/><circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="3.500"/></g>`;
  }).join('');
}
function legenderDouble() {
  const S = double_,
    Z = S.etat,
    K = zoneChoisie
      ? [zoneChoisie]
      : CLES_ZONES.filter((k) => Z[k].h > 0.08 && mesureZone(Z[k]))
          .sort((a, b) => Z[b].h - Z[a].h)
          // Une zone par séance d'abord, pour ne pas répéter trois fois la même
          .map((k, i, L) => [k, L.findIndex((x) => Z[x].der.t === Z[k].der.t) === i ? 0 : 1])
          .sort((a, b) => a[1] - b[1])
          .slice(0, 3)
          .map((x) => x[0])
          .sort((a, b) => ANCRES[b][1] - ANCRES[a][1]);
  S.el.children[2].innerHTML = K.map((k, i) => {
    const y = borner(47 - ((ANCRES[k][1] - 84) / 205) * 88, 8, 84);
    return `<button data-a="zone" data-x="${k}" class="${i % 2 ? 'd' : 'g'}" style="top:${y}%"><b>${ZONES[k].n}</b><span>${mesureZone(Z[k]) || 'Au repos'}</span></button>`;
  }).join('');
  const f = $('dblf');
  if (f) f.innerHTML = ficheZone();
}
function ficheZone() {
  const Z = double_.etat;
  if (zoneChoisie) {
    const z = Z[zoneChoisie],
      R = recordZone(zoneChoisie),
      L = [
        (z.series || z.min) && [
          'Sur 7 jours',
          [z.series && mesureZone({ series: z.series }), z.min && dureeLisible(z.min) + ' de cardio']
            .filter(Boolean)
            .join(' et '),
        ],
        z.der && ['Dernière fois', `${echapper(z.der.t)}, ${ilYa(z.der.j)}`],
        R && ['Record', `${R.E.n}, ${serieLisible(R.E, R.s)}`],
      ].filter(Boolean);
    const seul = zoneChoisie === 'dos';
    let m = motZone(z.h);
    if (seul) m = m.replace('sollicités', 'sollicité').replace('travaillés', 'travaillé');
    if (zoneChoisie === 'epa' || zoneChoisie === 'quad')
      m = m.replace('sollicités', 'sollicitées').replace('travaillés', 'travaillées');
    return `<h3>${ZONES[zoneChoisie].n}</h3><p>${m}</p>${L.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}`;
  }
  const T = CLES_ZONES.filter((k) => Z[k].der).sort((a, b) => Z[b].h - Z[a].h);
  if (!T.length) return '<p>Fais ta première séance : les muscles qui travaillent vont s’allumer.</p>';
  const oubli = T.filter((k) => Z[k].der.j >= 6).sort((a, b) => Z[b].der.j - Z[a].der.j)[0];
  return `<div><span>Le plus travaillé</span><b>${ZONES[T[0]].n}</b></div>${oubli ? `<div><span>À réveiller</span><b>${ZONES[oubli].n}, ${ilYa(Z[oubli].der.j)}</b></div>` : ''}`;
}
const blocDouble = () =>
  `<section class="cdbl"><h2>Ton double</h2><div id="dbl"></div><div class="dblf" id="dblf" aria-live="polite"></div></section>`;
// Après chaque affichage de Progrès, on remet la même scène à sa place
function monterDouble() {
  const h = $('dbl');
  if (!h) return;
  try {
    if (!double_) {
      double_ = creerDouble();
      if (double_) double_.tour = CALME.matches ? 0 : 2 * Math.PI;
    }
  } catch (e) {
    double_ = null;
    signalerBug(e.message, e.stack);
  }
  // Sans carte graphique, on n'affiche rien plutôt qu'un cadre vide
  if (!double_) return h.closest('section').remove();
  h.replaceWith(double_.el);
  teindreDouble();
  legenderDouble();
  animerDouble();
}
Object.assign(ACTIONS, { zone: choisirZone });
