// Petites scènes en blocs 3D : des cubes par paquets, que l'on tourne du doigt. WebGL, sans bibliothèque.
const VS_SCENE = `#version 300 es
in vec3 a;in vec3 n;in vec2 t;in vec4 p;in vec4 c;
uniform vec3 F,K;uniform float ang,asp,zoom,pente;
out vec4 C;out vec3 N;out vec2 T;
void main(){
  vec3 w=p.xyz+a*p.w*F-K,m=n;
  float k=cos(ang),s=sin(ang),b=pente,cb=cos(b),sb=sin(b);
  vec3 v=vec3(w.x*k+w.z*s,w.y,-w.x*s+w.z*k);
  N=vec3(m.x*k+m.z*s,m.y,-m.x*s+m.z*k);
  v=vec3(v.x,v.y*cb-v.z*sb,v.y*sb+v.z*cb);
  N=vec3(N.x,N.y*cb-N.z*sb,N.y*sb+N.z*cb);
  float z=430.-v.z;
  gl_Position=vec4(v.x*4.2*zoom/asp,v.y*4.2*zoom,(z-200.)/460.*z*2.-z,z);
  C=c;T=t;
}`,
  FS_SCENE = `#version 300 es
precision mediump float;
in vec4 C;in vec3 N;in vec2 T;out vec4 o;
void main(){
  vec3 n=normalize(N);
  float l=.45+.65*max(0.,dot(n,normalize(vec3(-.45,.65,.75))));
  vec2 e=min(T,1.-T);
  float bord=smoothstep(0.,.12,min(e.x,e.y)),r=pow(1.-max(0.,n.z),2.5);
  vec3 k=C.rgb*l*mix(.7,1.,bord)+vec3(.42,.2,.95)*r*.3+C.rgb*max(0.,n.y)*.25;
  o=vec4(mix(k,C.rgb,C.a),1.);
}`;
function creerScene3d({ classe, nom, dessiner, toucher }) {
  const el = document.createElement('div');
  el.className = classe;
  el.innerHTML = `<canvas role="img" aria-label="${nom}"></canvas>`;
  const cv = el.firstChild,
    gl = cv.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const S = {
    el,
    cv,
    ang: 0,
    v: 0,
    tour: 0,
    L: 0,
    H: 0,
    vu: false,
    paquets: {},
    K: [0, 0, 0],
    zoom: 1,
    pente: 0.13,
  };
  let u,
    P,
    image = 0,
    avant = 0,
    cube;
  const compiler = (t, s) => {
    const x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error('Scène 3D : ' + gl.getShaderInfoLog(x));
    return x;
  };
  const lier = (b, L, pas, div) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    let o = 0;
    for (const [n, k] of L) {
      const i = gl.getAttribLocation(P, n);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, k, gl.FLOAT, false, pas * 4, o * 4);
      gl.vertexAttribDivisor(i, div);
      o += k;
    }
  };
  const preparer = () => {
    P = gl.createProgram();
    gl.attachShader(P, compiler(gl.VERTEX_SHADER, VS_SCENE));
    gl.attachShader(P, compiler(gl.FRAGMENT_SHADER, FS_SCENE));
    gl.linkProgram(P);
    gl.useProgram(P);
    const F = [];
    for (let axe = 0; axe < 3; axe++)
      for (const s of [-1, 1])
        for (const [i, j] of s > 0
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
          p[(axe + 1) % 3] = i - 0.5;
          p[(axe + 2) % 3] = j - 0.5;
          n[axe] = s;
          F.push(...p, ...n, i, j);
        }
    cube = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cube);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(F), gl.STATIC_DRAW);
    lier(
      cube,
      [
        ['a', 3],
        ['n', 3],
        ['t', 2],
      ],
      8,
      0,
    );
    u = Object.fromEntries(
      ['F', 'K', 'ang', 'asp', 'zoom', 'pente'].map((k) => [k, gl.getUniformLocation(P, k)]),
    );
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    for (const k in S.paquets) S.paquets[k].b = null;
  };
  // Un paquet : [x, y, z, taille, r, v, b, lueur] pour chaque bloc
  S.poser = (k, l) => {
    S.paquets[k] = { d: new Float32Array(l), n: l.length / 8, b: S.paquets[k]?.b, neuf: true };
  };
  // F étire tous les blocs du paquet en largeur, hauteur et profondeur
  S.tracer = (k, F = [1, 1, 1]) => {
    const q = S.paquets[k];
    if (!q?.n) return;
    if (!q.b || q.neuf) {
      q.b ||= gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, q.b);
      gl.bufferData(gl.ARRAY_BUFFER, q.d, gl.DYNAMIC_DRAW);
      q.neuf = false;
    }
    lier(
      q.b,
      [
        ['p', 4],
        ['c', 4],
      ],
      8,
      1,
    );
    gl.uniform3fv(u.F, F);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, q.n);
  };
  // Même projection que la carte graphique, pour le doigt et les étiquettes
  S.projeter = (q) => {
    const [x, y, z] = q.map((v, i) => v - S.K[i]),
      C = Math.cos(S.ang),
      s = Math.sin(S.ang),
      X = x * C + z * s,
      Z = -x * s + z * C,
      cb = Math.cos(S.pente),
      sb = Math.sin(S.pente),
      p = 430 - (y * sb + Z * cb);
    return [
      S.L / 2 + ((X * 4.2 * S.zoom) / p) * (S.H / 2),
      S.H / 2 - (((y * cb - Z * sb) * 4.2 * S.zoom) / p) * (S.H / 2),
      p,
    ];
  };
  const imager = (t) => {
    image = 0;
    if (!S.vu || !el.isConnected) return;
    const dt = avant ? Math.min(50, t - avant) : 16,
      r = Math.min(2, devicePixelRatio || 1);
    avant = t;
    S.L = el.clientWidth;
    S.H = el.clientHeight;
    if (!S.L || !S.H) return;
    const l = Math.round(S.L * r),
      h = Math.round(S.H * r);
    if (cv.width !== l || cv.height !== h) {
      cv.width = l;
      cv.height = h;
    }
    let encore = false;
    if (S.tour > 0) {
      const d = Math.min(S.tour, dt * 0.0011 * Math.min(1, S.tour + 0.08));
      S.ang += d;
      S.tour = S.tour - d < 0.01 ? 0 : S.tour - d;
      encore = true;
    } else if (Math.abs(S.v) > 0.00004) {
      S.ang += S.v * dt;
      S.v *= Math.exp(-dt / 420);
      encore = true;
    }
    gl.viewport(0, 0, l, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(u.ang, S.ang);
    gl.uniform1f(u.asp, S.L / S.H);
    gl.uniform3fv(u.K, S.K);
    gl.uniform1f(u.zoom, S.zoom);
    gl.uniform1f(u.pente, S.pente);
    if (dessiner(S, dt)) encore = true;
    if (encore) image = requestAnimationFrame(imager);
  };
  S.animer = () => {
    if (image) return;
    avant = 0;
    image = requestAnimationFrame(imager);
  };
  preparer();
  cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => {
    preparer();
    S.animer();
  });
  let doigt = null;
  cv.addEventListener('pointerdown', (e) => {
    doigt = { x: e.clientX, x0: e.clientX, y: e.clientY, t: performance.now(), bouge: 0 };
    S.v = S.tour = 0;
    cv.setPointerCapture?.(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!doigt) return;
    const dx = (e.clientX - doigt.x) * 0.011,
      t = performance.now();
    doigt.bouge = Math.max(doigt.bouge, Math.hypot(e.clientX - doigt.x0, e.clientY - doigt.y));
    S.ang += dx;
    S.v = dx / Math.max(8, t - doigt.t);
    doigt.x = e.clientX;
    doigt.t = t;
    S.animer();
  });
  const lever = (e) => {
    if (!doigt) return;
    if (e.type === 'pointerup' && doigt.bouge < 8) {
      const r = cv.getBoundingClientRect();
      toucher?.(S, e.clientX - r.left, e.clientY - r.top);
    } else if (performance.now() - doigt.t > 80) S.v = 0;
    doigt = null;
    S.animer();
  };
  cv.addEventListener('pointerup', lever);
  cv.addEventListener('pointercancel', lever);
  new IntersectionObserver(([x]) => {
    S.vu = x.isIntersecting;
    if (S.vu) S.animer();
  }).observe(el);
  new ResizeObserver(() => S.animer()).observe(el);
  return S;
}
