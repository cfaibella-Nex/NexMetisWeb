/* nx-gallery.js — Projectes de Nexmetis com a pantalles de vidre en un espai 3D.
   WebGL2 pelat, sense llibreries (com la resta de shaders de la web).

   - Cada projecte és una pantalla corbada amb vora de vidre tornasolat.
   - Les webs (captura de pàgina sencera) es recorren soles dins la pantalla,
     com una exploració gravada; les apps (captura fixa) fan un zoom lent.
   - El scroll de la pàgina avança per les pantalles (la secció queda fixada);
     arrossegar també hi avança, i les fletxes i el teclat també.
   - Clic a la pantalla activa → fitxa a pantalla completa (DOM, accessible).
   - Sense WebGL2 o amb moviment reduït no s'activa: queda la llista HTML.

   Ús: NxGallery.mount({ track, stage, canvas, cases, ui }) → { destroy } | null */
(function () {
  'use strict';

  const VS = `#version 300 es
in vec2 aP;
uniform mat4 uVP; uniform mat4 uM; uniform float uBend;
out vec2 vUv; out vec3 vN; out vec3 vW;
void main(){
  vec3 p = vec3(aP, 0.0);
  p.z = -uBend * p.x * p.x;
  vec3 n = normalize(vec3(2.0 * uBend * p.x, 0.0, 1.0));
  vec4 w = uM * vec4(p, 1.0);
  vW = w.xyz; vN = mat3(uM) * n; vUv = aP / vec2(1.6, 1.0) + 0.5;
  gl_Position = uVP * w;
}`;

  const FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vN; in vec3 vW;
out vec4 o;
uniform sampler2D uTex; uniform float uWin; uniform float uOff; uniform float uZoom;
uniform float uAct; uniform float uT; uniform vec3 uCam; uniform float uHover; uniform float uReady; uniform float uFade;
const vec3 BLUE = vec3(0.18, 0.545, 1.0);
const vec3 CYAN = vec3(0.50, 0.77, 1.0);
vec3 irid(float x){ vec3 c = 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.18, 0.36))); return mix(c, mix(BLUE, CYAN, c.g), 0.38); }
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 p = (vUv - 0.5) * vec2(1.6, 1.0);
  float d = rbox(p, vec2(0.8, 0.5), 0.045);
  float aa = fwidth(d) * 1.2;
  float mask = 1.0 - smoothstep(-aa, aa, d);
  if (mask < 0.003) discard;
  float rim = 1.0 - smoothstep(0.0, 0.016, abs(d + 0.008));
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  uv = (uv - 0.5) / uZoom + 0.5;
  uv.y = uOff + uv.y * uWin;
  vec3 tex = texture(uTex, uv).rgb;
  tex = mix(vec3(0.03, 0.06, 0.12), tex, uReady);
  vec3 V = normalize(uCam - vW);
  vec3 N = normalize(vN);
  float fre = pow(1.0 - max(dot(N, V), 0.0), 2.0);
  float lum = dot(tex, vec3(0.299, 0.587, 0.114));
  vec3 col = mix(vec3(lum) * vec3(0.55, 0.65, 0.85), tex, 0.35 + 0.65 * uAct);
  col *= 0.42 + 0.58 * uAct;
  float streak = smoothstep(0.08, 0.0, abs(vUv.x + vUv.y * 0.6 - 0.2 - fract(uT * 0.05 + uHover * 0.25) * 2.2));
  col += vec3(0.9, 0.95, 1.0) * streak * 0.06 * (0.4 + uAct);
  col += irid(fre * 1.4 + vUv.x * 0.5 + uT * 0.03) * fre * 0.35;
  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q, q) * 0.55;
  col += irid(vUv.x * 0.9 + vUv.y * 0.4 + uT * 0.04) * rim * (0.45 + 0.9 * uAct);
  o = vec4(col, mask * uFade * (0.72 + 0.28 * uAct));
}`;

  const PVS = `#version 300 es
in vec3 aP; in float aS;
uniform mat4 uVP; uniform float uT; uniform float uPx;
out float vA;
void main(){
  vec3 p = aP;
  p.y += sin(uT * 0.25 + aP.x * 1.7) * 0.06;
  p.x += sin(uT * 0.18 + aP.z * 2.1) * 0.05;
  vec4 c = uVP * vec4(p, 1.0);
  gl_Position = c;
  gl_PointSize = aS * uPx / c.w;
  vA = clamp(1.4 - c.w * 0.12, 0.0, 1.0);
}`;
  const PFS = `#version 300 es
precision mediump float;
in float vA; out vec4 o;
void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(q)); o = vec4(vec3(0.75, 0.88, 1.0) * a * vA * 0.55, 0.0); }`;

  /* fons: degradat, franja d'aurora i fragments de vidre tornasolat a la deriva */
  const BVS = `#version 300 es
in vec2 aP; out vec2 vP; void main(){ vP = aP; gl_Position = vec4(aP, 0.999, 1.0); }`;
  const BFS = `#version 300 es
precision highp float;
in vec2 vP; out vec4 o;
uniform float uT; uniform float uAsp; uniform float uShift;
uniform sampler2D uVid; uniform float uVidOn; uniform float uVidAsp; uniform float uPan;
const vec3 BLUE = vec3(0.18, 0.545, 1.0);
const vec3 CYAN = vec3(0.50, 0.77, 1.0);
vec3 irid(float x){ vec3 c = 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.18, 0.36))); return mix(c, mix(BLUE, CYAN, c.g), 0.38); }
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tri(vec2 p, float r){ const float k = 1.7320508; p.x = abs(p.x) - r; p.y = p.y + r / k; if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0; p.x -= clamp(p.x, -2.0 * r, 0.0); return -length(p) * sign(p.y); }
void main(){
  vec2 uv = vP * vec2(uAsp, 1.0);
  vec3 c = mix(vec3(0.010, 0.018, 0.036), vec3(0.004, 0.007, 0.016), smoothstep(-1.0, 1.0, vP.y));
  float n = sin(uv.x * 1.3 + uT * 0.05 + uShift * 0.4 + sin(uv.y * 2.0 - uT * 0.04) * 1.2);
  c += exp(-pow(vP.y + 0.35 + 0.18 * n, 2.0) * 9.0) * irid(0.55 + 0.1 * n) * 0.07;
  c += exp(-pow(vP.y - 0.55 - 0.1 * sin(uv.x * 0.9 + uT * 0.03), 2.0) * 40.0) * BLUE * 0.035;
  vec2 g = uv * 3.2 + vec2(uShift * 0.9, uT * 0.03);
  vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float hs = h1(id);
  if (hs > 0.72) {
    float a = hs * 40.0 + uT * (0.2 + hs * 0.3);
    vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * (f - (vec2(h1(id + 3.1), h1(id + 7.7)) - 0.5) * 0.4);
    q.y *= 1.8;
    float d = tri(q, 0.05 + 0.08 * h1(id + 1.3));
    float edge = smoothstep(0.012, 0.0, abs(d));
    float body = smoothstep(0.0, -0.01, d);
    c += irid(hs * 3.0 + q.x * 2.0 + uT * 0.05) * (edge * 0.5 + body * 0.05) * (0.5 + 0.5 * sin(uT + hs * 9.0)) * (1.0 - uVidOn);
  }
  if (uVidOn > 0.0) {
    /* vídeo de fons (ADN): cover, una mica ampliat, i es desplaça amb el carrusel */
    vec2 q = vP * 0.5;
    float k = uAsp / uVidAsp;
    if (k > 1.0) q.y /= k; else q.x *= k;
    q /= 1.18;
    q.x += uPan;
    vec3 v = texture(uVid, vec2(0.5 + q.x, 0.5 - q.y)).rgb;
    float vig = smoothstep(1.35, 0.25, length(vP * vec2(0.85, 1.0)));
    c = mix(c, c * 0.4 + v * (0.30 + 0.32 * vig), uVidOn);
  }
  o = vec4(c, 1.0);
}`;

  const m4 = {
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), r = 1 / (n - f); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (n + f) * r, -1, 0, 0, 2 * n * f * r, 0]; },
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    look(e, t) {
      const f = norm([t[0] - e[0], t[1] - e[1], t[2] - e[2]]);
      const s = norm([f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0]);
      const u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
      return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0,
        -(s[0] * e[0] + s[1] * e[1] + s[2] * e[2]), -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), f[0] * e[0] + f[1] * e[1] + f[2] * e[2], 1];
    },
    model(x, y, z, ry, rx, s) {
      const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
      return [cy * s, 0, -sy * s, 0, sy * sx * s, cx * s, cy * sx * s, 0, sy * cx * s, -sx * s, cy * cx * s, 0, x, y, z, 1];
    },
    apply(m, v) { const x = v[0], y = v[1], z = v[2]; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w]; },
  };
  function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function mount(o) {
    const { track, stage, canvas, cases, ui } = o;
    /* auto (mòbil): la secció fa una pantalla i l'índex el mou el dit o el passi, no l'scroll.
       El carrusel és circular, les textures són les targetes petites i el vídeo va a mida. */
    const auto = !!o.auto;
    if (!track || !stage || !canvas || !cases || !cases.length) return null;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;

    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn('[nx-gal]', gl.getShaderInfoLog(x)); return null; } return x; };
    const prog = (v, f) => { const a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); if (!a || !b) return null; const p = gl.createProgram(); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[nx-gal]', gl.getProgramInfoLog(p)); return null; } return p; };
    const P = prog(VS, FS), PP = prog(PVS, PFS), PB = prog(BVS, BFS);
    if (!P || !PP || !PB) return null;
    const U = (p, names) => { const u = {}; names.forEach((n) => { u[n] = gl.getUniformLocation(p, n); }); return u; };
    const u = U(P, ['uVP', 'uM', 'uBend', 'uTex', 'uWin', 'uOff', 'uZoom', 'uAct', 'uT', 'uCam', 'uHover', 'uReady', 'uFade']);
    const up = U(PP, ['uVP', 'uT', 'uPx']);
    const ub = U(PB, ['uT', 'uAsp', 'uShift', 'uVid', 'uVidOn', 'uVidAsp', 'uPan']);

    /* vídeo de fons opcional: <canvas data-bg-video="ruta.mp4"> */
    let vid = null, vidTex = null, vidOn = 0, vidReady = false, vidNew = true;
    if (canvas.dataset.bgVideo) {
      vid = document.createElement('video');
      vid.muted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'none';
      vid.setAttribute('muted', ''); vid.setAttribute('playsinline', '');
      vid.src = (auto && canvas.dataset.bgVideoM) || canvas.dataset.bgVideo;
      vidTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, vidTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([3, 6, 12, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      vid.addEventListener('playing', () => { vidReady = true; });
      /* al mòbil el fotograma només es puja a la gràfica quan n'hi ha un de nou */
      if (auto && vid.requestVideoFrameCallback) { const nf = () => { vidNew = true; vid.requestVideoFrameCallback(nf); }; vid.requestVideoFrameCallback(nf); }
    }

    /* malla de la pantalla: 32x1 segments per corbar-la */
    const SEG = 32, verts = [];
    for (let i = 0; i < SEG; i++) {
      const x0 = -0.8 + 1.6 * i / SEG, x1 = -0.8 + 1.6 * (i + 1) / SEG;
      verts.push(x0, -0.5, x1, -0.5, x1, 0.5, x0, -0.5, x1, 0.5, x0, 0.5);
    }
    const vaoS = gl.createVertexArray(); gl.bindVertexArray(vaoS);
    const bS = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bS); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(P, 'aP')); gl.vertexAttribPointer(gl.getAttribLocation(P, 'aP'), 2, gl.FLOAT, false, 0, 0);

    const NP = innerWidth <= 900 ? 260 : 560, pts = [];
    for (let i = 0; i < NP; i++) pts.push((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 6, -Math.random() * 9 + 1.5, 1 + Math.random() * 2.2);
    const vaoP = gl.createVertexArray(); gl.bindVertexArray(vaoP);
    const bP = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(PP, 'aP')); gl.vertexAttribPointer(gl.getAttribLocation(PP, 'aP'), 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(gl.getAttribLocation(PP, 'aS')); gl.vertexAttribPointer(gl.getAttribLocation(PP, 'aS'), 1, gl.FLOAT, false, 16, 12);

    const vaoB = gl.createVertexArray(); gl.bindVertexArray(vaoB);
    const bB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(PB, 'aP')); gl.vertexAttribPointer(gl.getAttribLocation(PB, 'aP'), 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    /* textures: es carreguen quan la secció s'acosta */
    const N = cases.length;
    const tex = cases.map(() => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 16, 32, 255]));
      return { t, ready: 0, aspect: 1.6, full: false, loading: false };
    });
    const load = (i) => {
      const T = tex[i]; if (T.loading) return; T.loading = true;
      const c = cases[i], img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, T.t);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const ext = gl.getExtension('EXT_texture_filter_anisotropic');
        if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        T.aspect = img.naturalWidth / img.naturalHeight;
        T.full = !auto && !!c.full;
        T.readyAt = performance.now();
      };
      img.src = (!auto && c.full) || c.img;
    };

    let W = 1, H = 1, dpr = 1, scale = 1;
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, auto ? 1.5 : 2) * scale;
      const r = stage.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    size();
    const onResize = () => size();
    addEventListener('resize', onResize);
    const ro = new ResizeObserver(onResize); ro.observe(stage);

    /* ── estat ── */
    let cur = 0, target = 0, hoverX = 0, hoverY = 0, hx = 0, hy = 0, visible = false, raf = 0, lastActive = -1;
    let lastScrollT = 0, idleSnap = true;
    const t0 = performance.now();
    const io = new IntersectionObserver((e) => {
      visible = e[0].isIntersecting;
      if (visible) { if (!auto) cases.forEach((_, i) => load(i)); if (!raf) { lastF = performance.now(); raf = requestAnimationFrame(frame); } }
      if (vid) { if (visible) { const pr = vid.play(); if (pr && pr.catch) pr.catch(() => {}); } else vid.pause(); }
    }, { rootMargin: auto ? '0px' : '400px 0px' });
    io.observe(track);

    const progress = () => {
      const r = track.getBoundingClientRect();
      const den = track.offsetHeight - innerHeight;
      return clamp(den > 0 ? -r.top / den : 0, 0, 1);
    };
    const mod = (i) => ((i % N) + N) % N;
    /* distància curta al voltant del cercle (només en mode auto) */
    const relTo = (i, c) => { let d = i - c; if (auto) d -= N * Math.round(d / N); return d; };
    const scrollToIndex = (i) => {
      if (auto) { target = Math.round(target) + Math.round(relTo(mod(i), Math.round(target))); return; }
      i = clamp(i, 0, N - 1);
      const den = track.offsetHeight - innerHeight;
      const top = track.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + (i / (N - 1)) * den, behavior: 'smooth' });
    };
    const onScroll = () => { lastScrollT = performance.now(); };
    addEventListener('scroll', onScroll, { passive: true });

    /* arrossegar = moure el scroll: un sol estat, sense desquadraments */
    let drag = null, moved = 0, from = 0;
    const onDown = (e) => { drag = { x: e.clientX, y: e.clientY }; moved = 0; from = Math.round(target); };
    const onMove = (e) => {
      const r = stage.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      hoverX = inside ? clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1) : 0;
      hoverY = inside ? clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1) : 0;
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) < Math.abs(dy) && moved < 6) return;
      drag.x = e.clientX; drag.y = e.clientY; moved += Math.abs(dx);
      if (auto) { target -= dx / (W * 0.55); e.preventDefault(); return; }
      const den = track.offsetHeight - innerHeight;
      scrollBy(0, (-dx / (W * 0.42)) * (den / (N - 1)));
      e.preventDefault();
    };
    const onUp = () => {
      if (auto && drag && moved > 6) {
        /* un gest curt ja passa al següent */
        const d = target - from; target = Math.abs(d) > 0.12 ? (d > 0 ? Math.ceil(target - 0.02) : Math.floor(target + 0.02)) : from;
        if (target !== from && ui.touched) ui.touched(mod(target));
      }
      drag = null;
    };
    canvas.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove, { passive: false });
    addEventListener('pointerup', onUp);
    if (auto) addEventListener('pointercancel', onUp);

    /* clic: pantalla activa → fitxa; lateral → hi anem */
    let projected = [];
    const pick = (x, y) => {
      let best = -1, bz = 1e9;
      projected.forEach((p) => { if (!p) return; if (x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1 && p.z < bz) { bz = p.z; best = p.i; } });
      return best;
    };
    canvas.addEventListener('click', (e) => {
      if (moved > 8) return;
      const r = stage.getBoundingClientRect();
      const i = pick(e.clientX - r.left, e.clientY - r.top);
      if (i < 0) return;
      if (i === mod(Math.round(cur))) ui.open(i); else { scrollToIndex(i); if (auto && ui.touched) ui.touched(i); }
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = stage.getBoundingClientRect();
      const i = pick(e.clientX - r.left, e.clientY - r.top);
      canvas.style.cursor = i < 0 ? 'grab' : 'pointer';
    });
    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { scrollToIndex(Math.round(cur) + 1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { scrollToIndex(Math.round(cur) - 1); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') { ui.open(Math.round(cur)); e.preventDefault(); }
    });

    const mob = () => W < 700 || (auto && W < H * 1.1);
    let lastF = t0, frames = 0, acc = 0, tuned = false;

    let odd = false;
    function frame(now) {
      raf = visible ? requestAnimationFrame(frame) : 0;
      if (!visible) return;
      /* quiet, 30 fotogrames per segon són de sobres */
      if (auto && !drag && (odd = !odd) && Math.abs(target - cur) < 0.004) return;
      const dt = Math.min(0.05, (now - lastF) / 1000); const rawDt = now - lastF; lastF = now;
      const t = (now - t0) / 1000;
      if (!auto) target = progress() * (N - 1);
      /* imant suau: quiet, l'índex s'assenta a la pantalla més propera */
      const idle = now - lastScrollT > 160 && !drag;
      const goal = auto ? target : idle ? Math.round(target) * 0.85 + target * 0.15 : target;
      cur += (goal - cur) * (1 - Math.exp(-dt * 7));
      hx += (hoverX - hx) * 0.06; hy += (hoverY - hy) * 0.06;

      const k = auto ? mod(Math.round(cur)) : clamp(Math.round(cur), 0, N - 1);
      if (k !== lastActive) { lastActive = k; ui.active(k); if (auto) for (let j = -2; j < 4; j++) load(mod(k + j)); }

      const asp = W / H;
      const fov = mob() ? 0.95 : 0.62;
      const proj = m4.persp(fov, asp, 0.1, 40);
      /* l'escena baixa una mica per deixar lloc al títol de la secció */
      proj[9] = mob() ? 0.08 : 0.11;
      const cam = [hx * 0.08, -hy * 0.05 + 0.02, mob() ? 3.3 : 3.0];
      const view = m4.look(cam, [0, -0.16, 0]);
      const vp = m4.mul(proj, view);

      gl.clearColor(0.01, 0.015, 0.03, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.useProgram(PB); gl.bindVertexArray(vaoB);
      gl.uniform1f(ub.uT, t); gl.uniform1f(ub.uAsp, asp); gl.uniform1f(ub.uShift, cur);
      if (vid && vidReady && vid.readyState >= 2 && (!auto || vidNew || !vid.requestVideoFrameCallback)) {
        vidNew = false;
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, vidTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vid);
        vidOn = Math.min(1, vidOn + 0.03);
      }
      if (vid) {
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, vidTex);
        gl.uniform1i(ub.uVid, 1); gl.uniform1f(ub.uVidOn, vidOn);
        /* l'hèlix del vídeo llisca amb el carrusel: una hèlix que avança pel seu eix es veu girar */
        gl.uniform1f(ub.uPan, auto ? Math.sin(cur * Math.PI * 2 / N) * 0.14 : clamp((cur - (N - 1) / 2) * 0.017, -0.072, 0.072));
        gl.uniform1f(ub.uVidAsp, vid.videoWidth ? vid.videoWidth / vid.videoHeight : 16 / 9);
        gl.activeTexture(gl.TEXTURE0);
      } else gl.uniform1f(ub.uVidOn, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(PP); gl.bindVertexArray(vaoP);
      const vpP = m4.mul(vp, m4.model(-cur * 0.35, 0, 0, 0, 0, 1));
      gl.uniformMatrix4fv(up.uVP, false, vpP); gl.uniform1f(up.uT, t); gl.uniform1f(up.uPx, canvas.height * 0.012);
      gl.drawArrays(gl.POINTS, 0, NP);

      /* pantalles: de lluny a prop perquè el vidre es fongui bé */
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(P); gl.bindVertexArray(vaoS);
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniform3fv(u.uCam, cam); gl.uniform1f(u.uT, t);
      const order = cases.map((_, i) => i).sort((a, b) => Math.abs(relTo(b, cur)) - Math.abs(relTo(a, cur)));
      projected = [];
      /* les pantalles fan una hèlix al voltant de l'eix de l'ADN: cada projecte és
         un pas de la cadena, i en avançar el carrusel tota la cadena gira */
      const HX = mob() ? 1.0 : 1.3, HR = mob() ? 0.6 : 0.78, HA = 1.9;
      for (const i of order) {
        const rel = relTo(i, cur);
        if (Math.abs(rel) > 2.9) continue;
        const ph = rel * HA;
        const act = Math.max(0, 1 - Math.abs(rel));
        const x = rel * HX;
        const y = Math.sin(ph) * HR + Math.sin(t * 0.6 + i * 1.7) * 0.02;
        const z = (Math.cos(ph) - 1) * HR - (1 - act) * 0.2;
        const ry = -rel * 0.16 + (act > 0.5 ? hx * 0.1 * act : 0);
        const rx = -Math.sin(ph) * 0.55 + (act > 0.5 ? -hy * 0.06 * act : 0);
        const s = (mob() ? 0.92 : 0.94) * (0.8 + 0.2 * act);
        const M = m4.model(x, y, z, ry, rx, s);
        const T = tex[i];
        const fade = clamp(1 - (Math.abs(rel) - 1.7) / 1.1, 0, 1);
        const ready = T.readyAt ? clamp((now - T.readyAt) / 600, 0, 1) : 0;
        gl.uniform1f(u.uFade, fade);
        let win = 1, off = 0, zoom = 1;
        if (T.full) {
          win = Math.min(1, (1.0 / 1.6) * T.aspect);
          /* recorregut: 2 s quiet a dalt, baixa, 2 s quiet a baix, torna a pujar */
          const travel = 1 - win, per = 14 + travel * 10;
          const ph = ((now - (T.readyAt || now)) / 1000 + i * 3) % per / per;
          const e = ph < 0.12 ? 0 : ph < 0.55 ? (ph - 0.12) / 0.43 : ph < 0.67 ? 1 : 1 - (ph - 0.67) / 0.33;
          const ee = e * e * (3 - 2 * e);
          off = travel * ee * (0.25 + 0.75 * act);
        } else {
          win = Math.min(1, (1.0 / 1.6) * T.aspect);
          off = (1 - win) * 0.5;
          zoom = 1.0 + 0.06 * (0.5 + 0.5 * Math.sin(t * 0.2 + i));
        }
        gl.uniformMatrix4fv(u.uM, false, M);
        gl.uniform1f(u.uBend, 0.06);
        gl.uniform1f(u.uWin, win); gl.uniform1f(u.uOff, off); gl.uniform1f(u.uZoom, zoom);
        gl.uniform1f(u.uAct, act); gl.uniform1f(u.uHover, hx); gl.uniform1f(u.uReady, ready);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(u.uTex, 0);
        gl.drawArrays(gl.TRIANGLES, 0, SEG * 6);

        const MVP = m4.mul(vp, M);
        const c = [[-0.8, -0.5, 0], [0.8, -0.5, 0], [0.8, 0.5, 0], [-0.8, 0.5, 0]].map((v) => m4.apply(MVP, v));
        const xs = c.map((q) => (q[0] * 0.5 + 0.5) * W), ys = c.map((q) => (0.5 - q[1] * 0.5) * H);
        projected.push({ i, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z: c[0][2] });
      }
      gl.bindVertexArray(null);

      if (!tuned && rawDt < 200) {
        frames++; acc += rawDt;
        if (frames === 90) { tuned = true; if (acc / frames > 24 && scale > 0.7) { scale = 0.7; dpr *= 0.7; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height); } }
      }
    }

    return {
      next: () => scrollToIndex(Math.round(cur) + 1),
      prev: () => scrollToIndex(Math.round(cur) - 1),
      go: scrollToIndex,
      destroy() { if (vid) { vid.pause(); vid.removeAttribute('src'); vid.load(); } io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); removeEventListener('resize', onResize); removeEventListener('scroll', onScroll); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); },
    };
  }

  window.NxGallery = { mount };
})();
