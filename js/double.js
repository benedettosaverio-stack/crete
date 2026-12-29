// Ton double : un hologramme de ton corps, muscle par muscle, entouré de tes constantes. WebGL, sans bibliothèque.
// Bleu au repos, rose là où tu as travaillé. Il tourne seul, et sous le doigt.
// Le modèle (donnees/corps-1.bin) vient de human-muscle-rig et BodyParts3D, CC BY 4.0 : voir confidentialite.html.
const CLES_ZONES = Object.keys(ZONES),
  NEUTRE = CLES_ZONES.length, // muscles sans zone, puis tendons et os, puis la tête
  SOCLE = NEUTRE + 3;
let double_ = null, // la scène, gardée d'un affichage à l'autre
  zoneChoisie = '';

/* --- le corps : colonnes de nombres compressées, écrites une seule fois --- */
let corpsCharge = null;
async function chargerCorps() {
  const r = await fetch('donnees/corps-1.bin');
  if (!r.ok) throw Error('Double : modèle introuvable');
  const flux = r.body.pipeThrough(new DecompressionStream('gzip')),
    B = await new Response(flux).arrayBuffer(),
    [n, m] = new Uint32Array(B, 0, 2),
    o = new Uint8Array(B);
  let p = 8;
  const octets = () => o.subarray(p, (p += n)),
    // Octets faibles puis forts ; chaque valeur est l'écart avec la précédente
    colonne = () => {
      const a = new Float32Array(n);
      let v = 0;
      for (let i = 0; i < n; i++) {
        v += ((o[p + i] | (o[p + n + i] << 8)) << 16) >> 16;
        a[i] = v * 0.0104; // en cm, pour 1 m 78
      }
      p += 2 * n;
      return a;
    };
  const P = [colonne(), colonne(), colonne()],
    N = [octets(), octets(), octets()],
    q = octets(),
    ombre = octets(),
    // Le socle : deux couronnes de traits fins, qui tournent en sens inverse
    // [angle, rayon, demi-longueur, demi-largeur, couronne]
    traits = [];
  for (let a = 0; a < 72; a++)
    traits.push([(a / 72) * 2 * Math.PI, a % 6 ? 36 : 37, a % 6 ? 1.6 : 2.8, 0.32, 1]);
  for (let a = 0; a < 48; a++) if (a % 16 < 11) traits.push([(a / 48) * 2 * Math.PI, 45, 0.35, 2.3, 0.5]);
  const total = n + traits.length * 24,
    S = new Float32Array(total * 8),
    I = new Uint16Array(m + traits.length * 36);
  for (let i = 0; i < n; i++)
    S.set(
      [P[0][i], P[1][i], P[2][i], ...N.map((c) => ((c[i] << 24) >> 24) / 127), q[i], ombre[i] / 255],
      i * 8,
    );
  // Les muscles un peu plus pleins que dans l'atlas d'anatomie
  for (let i = 0; i < n * 8; i += 8)
    if (S[i + 6] <= NEUTRE) for (let j = 0; j < 3; j++) S[i + j] += S[i + 3 + j] * 0.55;
  let v = 0;
  for (let i = 0; i < m; i++) {
    const z = o[p + i] | (o[p + m + i] << 8);
    v += (z >>> 1) ^ -(z & 1);
    I[i] = v;
  }
  let s = n,
    k = m;
  for (const [t, r, long, large, couronne] of traits) {
    const C = Math.cos(t),
      D = Math.sin(t);
    for (let axe = 0; axe < 3; axe++)
      for (const c of [-1, 1]) {
        for (const [u, w] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const x = [0, 0, 0];
          x[axe] = c;
          x[(axe + 1) % 3] = u;
          x[(axe + 2) % 3] = w;
          const X = r + x[0] * long,
            Z = x[2] * large;
          S.set([C * X - D * Z, x[1] * 0.18 - 2, D * X + C * Z, 0, 1, 0, SOCLE, couronne], s++ * 8);
        }
        const b = s - 4;
        I.set(c > 0 ? [b, b + 1, b + 2, b, b + 2, b + 3] : [b, b + 2, b + 1, b, b + 3, b + 2], k);
        k += 6;
      }
  }
  return { S, I, n, m };
}
// Point d'accroche d'une zone, côté droit
const ANCRES = {
  pec: [9, 135, 14],
  dos: [7, 134, -10],
  epa: [17, 142, 5],
  biceps: [19, 130, 4],
  triceps: [19, 129, -6],
  abdos: [6, 115, 14],
  fess: [6, 94, -10],
  quad: [11, 71, 8],
  ischio: [8, 65, -6],
  mollet: [8, 33, -7],
};
const COEUR = [3, 130, 6];
const VS = `#version 300 es
in vec3 p;in vec3 n;in vec2 q;
uniform float ang,asp,sel,t;uniform vec3 col[${SOCLE + 1}];uniform float feu[${SOCLE + 1}];
out vec3 c;out vec3 N;out float F;out float K;out float O;out vec3 V;out vec3 P;
void main(){
  int i=int(q.x+.5);
  float a=i==${SOCLE}?(q.y>.8?t*.12:-t*.2):ang,C=cos(a),S=sin(a);
  vec3 v=vec3(p.x*C+p.z*S,p.y-84.,-p.x*S+p.z*C);
  N=vec3(n.x*C+n.z*S,n.y,-n.x*S+n.z*C);
  float b=.09,cb=cos(b),sb=sin(b);
  v=vec3(v.x,v.y*cb-v.z*sb,v.y*sb+v.z*cb);
  N=vec3(N.x,N.y*cb-N.z*sb,N.y*sb+N.z*cb);
  float z=430.-v.z;
  gl_Position=vec4(v.x*4.2/asp,v.y*4.2,(z-300.)/260.*z*2.-z,z);
  c=col[i];F=feu[i];K=q.x;O=q.y;P=p;V=normalize(vec3(-v.xy,z));
  if(sel>=0.&&abs(sel-q.x)>.5&&i!=${SOCLE}){c*=.5;F=0.;}
}`,
  // Lumière qui s'ajoute au fond : le corps reste transparent
  FS = `#version 300 es
precision highp float;
in vec3 c;in vec3 N;in float F;in float K;in float O;in vec3 V;in vec3 P;
uniform float scan,t,bat,fond;out vec4 o;
void main(){
  if(K>${SOCLE - 1}.5){o=vec4(c*(O>.8?.95:.55),0.);return;}
  float d=scan-P.y;
  if(d<0.)discard;
  vec3 n=normalize(N),v=normalize(V);
  float face=abs(dot(n,v)),bord=pow(1.-face,2.2);
  float creux=O*O*(3.-2.*O);
  // Lignes de balayage, puis une onde qui monte lentement
  float ligne=.72+.28*smoothstep(.25,.75,abs(fract(P.y*.62-t*.35)*2.-1.));
  float onde=pow(max(0.,1.-abs(P.y-mod(t*26.,250.)+30.)/9.),2.);
  float l=.12+.3*max(0.,dot(n,normalize(vec3(-.5,.6,.65))))*creux+bord*1.05+F*.34*(.45+.55*creux);
  vec3 x=c*l*ligne+c*onde*.45+mix(c,vec3(1.),.6)*pow(1.-face,5.)*.55;
  float h=distance(P,vec3(${COEUR.map((v) => v.toFixed(1)).join()}));
  x+=vec3(1.,.25,.55)*bat*exp(-h*h/70.)*.9;
  x+=mix(c,vec3(1.),.6)*smoothstep(8.,0.,d)*step(scan,186.);
  // L'arrière du corps se devine à travers
  o=vec4(x*mix(1.,.3,fond),mix(.42,0.,fond));
}`;

function creerDouble() {
  const el = document.createElement('div');
  el.className = 'dbl';
  el.innerHTML =
    '<canvas role="img" aria-label="Ton corps, muscle par muscle, éclairé selon ce que tu as travaillé"></canvas><svg aria-hidden="true"></svg><div class="etq"></div><div class="cst"></div>';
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
    t: 0,
    repos: 0, // la rotation attend un peu après un geste
    cible: null,
    tour: 0,
    geo: null,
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
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, S.geo.S, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, S.geo.I, gl.STATIC_DRAW);
    for (const [nom, k, de] of [
      ['p', 3, 0],
      ['n', 3, 3],
      ['q', 2, 6],
    ]) {
      const i = gl.getAttribLocation(P, nom);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, k, gl.FLOAT, false, 32, de * 4);
    }
    S.u = Object.fromEntries(
      ['ang', 'asp', 'scan', 'sel', 'col', 'feu', 't', 'bat', 'fond'].map((k) => [
        k,
        gl.getUniformLocation(P, k),
      ]),
    );
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  corpsCharge ||= chargerCorps();
  corpsCharge.then(
    (g) => {
      S.geo = g;
      preparer();
      animerDouble();
    },
    (e) => {
      // Hors ligne : on retentera à la prochaine ouverture, sans cadre vide
      corpsCharge = double_ = null;
      el.closest('section')?.remove();
      if (navigator.onLine) signalerBug(e.message, e.stack);
    },
  );
  // L'iPhone peut reprendre la carte graphique en arrière-plan
  cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => {
    if (!S.geo) return;
    preparer();
    teindreDouble();
    animerDouble();
  });
  let doigt = null;
  cv.addEventListener('pointerdown', (e) => {
    S.repos = 1e9;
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
    S.repos = 2500;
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
    cb = Math.cos(0.09),
    sb = Math.sin(0.09),
    p = 430 - (Y * sb + Z * cb);
  return [S.L / 2 + ((X * 4.2) / p) * (S.H / 2), S.H / 2 - (((Y * cb - Z * sb) * 4.2) / p) * (S.H / 2), p];
}
function toucherDouble(e) {
  const S = double_,
    r = S.cv.getBoundingClientRect(),
    x = e.clientX - r.left,
    y = e.clientY - r.top;
  // Le muscle le plus proche de l'œil sous le doigt ; un peu de marge pour les petites zones
  let mieux = null;
  const G = S.geo?.S,
    C = Math.cos(S.ang),
    s = Math.sin(S.ang);
  for (let i = 0; G && i < S.geo.n * 8; i += 8) {
    const q = G[i + 6];
    // De dos par rapport à nous : caché
    if (G[i + 5] * C - G[i + 3] * s < 0) continue;
    const [a, b, p] = projeter(S, [G[i], G[i + 1], G[i + 2]]),
      d = Math.hypot(a - x, b - y);
    if (d > 15) continue;
    const n = p + d * 1.6 + (q >= NEUTRE ? 9 : 0);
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
const TOUR_LENT = (2 * Math.PI) / 28000, // un tour en 28 secondes
  PAS_LENT = 30; // seul, il se redessine 30 fois par seconde pour ménager la batterie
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
  if (!S?.vu || !S.geo || !S.el.isConnected) return;
  if (S.calme && avantDouble && t - avantDouble < PAS_LENT) {
    imageDouble = requestAnimationFrame(imagerDouble);
    return;
  }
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
  // Sans rien toucher, il tourne et respire ; immobile si le téléphone demande moins de mouvement
  S.calme = !encore;
  if (!CALME.matches) {
    S.t += dt / 1000;
    if (S.repos > 0) S.repos -= dt;
    else if (!encore && !zoneChoisie) S.ang += dt * TOUR_LENT;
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
  gl.uniform1fv(u.feu, S.feu);
  gl.uniform1f(u.t, S.t);
  gl.uniform1f(u.bat, CALME.matches ? 0 : battement(S.t));
  // 1. l'arrière du corps, à peine visible
  gl.depthMask(false);
  gl.cullFace(gl.FRONT);
  gl.uniform1f(u.fond, 1);
  gl.drawElements(gl.TRIANGLES, S.geo.m, gl.UNSIGNED_SHORT, 0);
  // 2. la profondeur seule, pour ne garder que la peau la plus proche
  gl.cullFace(gl.BACK);
  gl.uniform1f(u.fond, 0);
  gl.depthMask(true);
  gl.colorMask(false, false, false, false);
  gl.drawElements(gl.TRIANGLES, S.geo.I.length, gl.UNSIGNED_SHORT, 0);
  // 3. la lumière
  gl.colorMask(true, true, true, true);
  gl.depthFunc(gl.LEQUAL);
  gl.drawElements(gl.TRIANGLES, S.geo.I.length, gl.UNSIGNED_SHORT, 0);
  gl.depthFunc(gl.LESS);
  placerEtiquettes(S);
  if (encore) imageDouble = requestAnimationFrame(imagerDouble);
}
const BLEU = [0.2, 0.62, 1],
  ROSE = [1, 0.24, 0.66];
// Deux coups rapprochés, au rythme du cœur au repos
function battement(t) {
  const x = (t * (coeurRepos() || 60)) / 60,
    p = x - Math.floor(x);
  return Math.exp(-((p - 0.1) ** 2) / 0.002) + 0.55 * Math.exp(-((p - 0.3) ** 2) / 0.003);
}

/* --- les constantes : seulement des valeurs mesurées ou saisies --- */
// 60 est la valeur donnée d'office : elle ne dit rien de la personne
const coeurRepos = () => (!config.defaut && config.p.rep !== 60 ? config.p.rep : 0);
function constantes() {
  const T = aujourdhui(),
    I = indicateurs(),
    J = [...Array(7)].map((_, i) => bilanPeriode(ajouterJours(T, i - 6), 1)),
    charge = Math.round(J.reduce((a, x) => a + x.ft, 0)),
    minutes = Math.round(J.reduce((a, x) => a + x.fm, 0)),
    max = Math.max(1, ...J.map((x) => x.ft)),
    kg = datesPesees().at(-1),
    L = [];
  if (coeurRepos())
    L.push({
      n: 'Cœur au repos',
      v: coeurRepos(),
      u: 'bpm',
      d: `<svg class="ecg" viewBox="0 0 84 24" style="--b:${(120 / coeurRepos()).toFixed(2)}s"><path pathLength="100" d="M0 14h10l3-4 3 4h4l3-12 4 20 3-8h12h10l3-4 3 4h4l3-12 4 20 3-8h9"/></svg>`,
    });
  if (charge)
    L.push({
      n: 'Charge, 7 jours',
      v: charge,
      d: `<svg viewBox="0 0 84 24">${J.map((x, i) => `<path d="M${i * 12 + 6} 22v-${(1 + (x.ft / max) * 18).toFixed(1)}" class="${x.ft ? '' : 'nul'}"/>`).join('')}</svg>`,
    });
  if (I.formeFiable) {
    const b = borner(courbeCharge().at(-1).b, -30, 30);
    L.push({
      n: 'Fraîcheur',
      v: b > 5 ? 'Haute' : b < -20 ? 'Basse' : 'Stable',
      d: `<svg viewBox="0 0 84 24"><path class="nul" d="M4 12h76"/><circle cx="${(42 + (b / 30) * 36).toFixed(1)}" cy="12" r="4.500"/></svg>`,
    });
  } else if (minutes) L.push({ n: 'Sport, 7 jours', v: dureeLisible(minutes) });
  if (kg || (!config.defaut && config.p.poids))
    L.push({ n: 'Poids', v: String(kg ? pesees[kg] : config.p.poids).replace('.', ','), u: 'kg' });
  return L.map(
    (x) => `<div><small>${x.n}</small><b>${x.v}${x.u ? `<i>${x.u}</i>` : ''}</b>${x.d || ''}</div>`,
  ).join('');
}
function teindreDouble() {
  const S = double_;
  S.etat = etatCorps();
  const c = [],
    F = [];
  for (const k of CLES_ZONES) {
    // Du bleu au rose, selon le travail des derniers jours
    const h = S.etat[k].h,
      m = Math.min(1, h * 1.5);
    c.push(...BLEU.map((v, i) => v + (ROSE[i] - v) * m));
    F.push(m);
  }
  // Muscles sans zone, tendons et os, tête, socle
  c.push(...BLEU, ...BLEU.map((v) => v * 0.8), ...BLEU, 0.36, 0.72, 1);
  F.push(0, 0, 0, 0);
  S.feu = new Float32Array(F);
  S.couleurs = new Float32Array(c);
  S.el.children[3].innerHTML = constantes();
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
  const Y = K.map((k) => borner(47 - ((ANCRES[k][1] - 84) / 205) * 88, 27, 56));
  // Deux étiquettes du même côté ne se touchent jamais
  if (Y.length > 2) {
    const ecart = (64 / (S.el.clientHeight || 440)) * 100;
    Y[2] = Math.min(56, Math.max(Y[2], Y[0] + ecart));
    Y[0] = Math.min(Y[0], Y[2] - ecart);
  }
  S.el.children[2].innerHTML = K.map((k, i) => {
    const y = Y[i];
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
