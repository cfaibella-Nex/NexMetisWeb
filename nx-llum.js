/* ===== Nexmetis · la llum =====
   Un feix de fibres que recorre tota la pàgina. No és un fons que es repeteix:
   té un camí propi, escrit a l'HTML, que passa per darrere de les demos i
   s'aparta dels textos. Codi propi, sense llibreries.

   Camí: data-llum a cada secció (data-llum-m per al mòbil), punts separats per «;»
     x (0-1 de l'amplada de la pantalla; amb @ davant, de l'element), y (0-1 de l'alçada de la secció), gruix en px, brillantor 0-1, desordre 0-1
   Sense WebGL2 queda el fons fix del CSS; amb moviment reduït, la llum és quieta.
   API: nxLlum.pols(element) envia un pols de llum; nxLlum.corre(a, b, ms) el fa anar d'un lloc a un altre; nxLlum.color('#hex') tenyeix la vora. */
(function () {
  var cv = document.getElementById('llum'); if (!cv) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  window.nxLlum = { pols: function () {}, corre: function () {}, color: function () {} };
  if (!gl) return;
  var small = window.matchMedia('(max-width: 960px)');

  var NOI = 'float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}';
  var BV = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}';
  var BF = '#version 300 es\nprecision highp float;out vec4 o;uniform vec2 R;uniform float Y,T;' + NOI +
    'void main(){vec2 u=gl_FragCoord.xy/R;u.y=1.-u.y;float y=u.y+Y*.35;' +
    'float a=.5+.5*sin(u.x*2.1-y*1.7+.6);float b=.5+.5*sin(u.x*1.3+y*2.3+2.4+T*.02);float e=.5+.5*sin(y*1.1-u.x*2.6+4.);' +
    'vec3 c=vec3(.032,.078,.130);c+=vec3(.050,.150,.270)*a*a*b;c+=vec3(.020,.120,.150)*e*e*(1.-a);' +
    'c+=(h(gl_FragCoord.xy)-.5)/200.;o=vec4(c,1.);}';
  /* vèrtexs: cada fibra es calcula al voltant del camí, que viu en una textura */
  var FV = '#version 300 es\nprecision highp float;precision highp sampler2D;uniform sampler2D P;uniform int I0,L,N,B;uniform vec2 V,M;uniform float S,T,MI,PS,PA;' +
    'out float d,br;flat out float hw,v;' +
    'vec4 A(int i){return texelFetch(P,ivec2(clamp(i,0,L-1),0),0);}vec4 C(int i){return texelFetch(P,ivec2(clamp(i,0,L-1),1),0);}' +
    'vec2 at(int i,float v,float k,float body,out float z){vec4 a=A(i),c=C(i);float s=c.w;' +
    'float ph=s*.00165+T*.09;float tw=cos(ph+v*.55);z=sin(ph+v*.55);' +
    'float of=v*a.z*(.30+.70*abs(tw))*sign(tw+.0001)*step(.0,1.);of=v*a.z*(tw*.82+.18);' +
    'of+=sin(s*.0042+v*2.2+T*.21)*a.z*.10;' +
    'float ca=sin(s*.0068+k*6.283+T*.23)+.7*sin(s*.0131+k*21.7-T*.17)+.5*sin(s*.0031+k*51.+T*.11);' +
    'of+=(1.-body)*c.z*ca*(a.z*.75+26.);' +
    'vec2 p=a.xy+c.xy*of;vec2 q=p-M;float g=exp(-dot(q,q)/32000.);p+=q/(length(q)+30.)*g*MI*54.;return p;}' +
    'void main(){int i=I0+gl_VertexID/2;float sd=gl_VertexID%2==0?-1.:1.;bool bd=gl_InstanceID<B;float n=float(bd?B:N-B);float j=float(bd?gl_InstanceID:gl_InstanceID-B);' +
    'v=n>1.?j/(n-1.)*2.-1.:0.;if(bd)v*=.62;float k=fract(j*.6180339);float z,zz;' +
    'vec2 p=at(i,v,k,bd?1.:0.,z);vec2 e=at(i+1,v,k,bd?1.:0.,zz)-at(i-1,v,k,bd?1.:0.,zz);e/=max(length(e),1e-3);' +
    'vec4 a=A(i),c=C(i);hw=bd?-(a.z*.62+24.):(9.+4.*z);float w=abs(hw);d=sd*w;p+=vec2(-e.y,e.x)*d;' +
    'float pu=exp(-pow((c.w-PS)/210.,2.))*PA;' +
    'br=a.w*(bd?(1.-c.z*.75):(.42+.40*z+.35*k)*(1.-.35*c.z));br*=1.+pu*2.2;br+=pu*(bd?.10:.35)*step(.02,a.w);' +
    'p.y-=S;gl_Position=vec4(p.x/V.x*2.-1.,1.-p.y/V.y*2.,0.,1.);}';
  var FF = '#version 300 es\nprecision highp float;in float d,br;flat in float hw,v;out vec4 o;uniform vec3 K;uniform float KA;' +
    'void main(){float t=v*.5+.5;vec3 c=mix(vec3(.10,.36,.95),vec3(.20,.72,1.),smoothstep(0.,.45,t));c=mix(c,vec3(.42,.94,.98),smoothstep(.4,.8,t));c=mix(c,K,smoothstep(.80,1.,t)*KA);' +
    'if(hw<0.){float q=d/hw;float g=exp(-q*q*4.2)-.015;o=vec4(c*max(g,0.)*br*.20,1.);return;}' +
    'float g=exp(-d*d*.72)*.95+exp(-d*d*.045)*.17;o=vec4(c*g*br,1.);}';
  function prog(a, b) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var f = gl.getActiveUniform(p, i).name; u[f] = gl.getUniformLocation(p, f); }
    return { p: p, u: u };
  }
  var bg = prog(BV, BF), fb = prog(FV, FF); if (!bg || !fb) return;
  gl.bindVertexArray(gl.createVertexArray());
  var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
  [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST); });
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  /* al mòbil el text ocupa tota l'amplada: la llum s'apaga quan hi passa per darrere */
  var TXT = 'h1,h2,h3,p,ul.has,li,legend,summary,form,small,figcaption,a.txt', NO = '.build,.flow,.sheet,.phone,.mini,.proof-v,.strips,.notes,.shop,.sv-vid,.stage';
  function quiet(out, y0) {
    var R = [].map.call(document.querySelectorAll('main :is(' + TXT + ')'), function (e) { if (e.closest(NO) || e.querySelector('.notes')) return null; var b = e.getBoundingClientRect(); return b.width && b.height ? [b.left, b.top + y0, b.right, b.bottom + y0] : null; }).filter(Boolean);
    var k = out.map(function (o) {
      var d = 1e9; for (var i = 0; i < R.length; i++) { var q = R[i]; d = Math.min(d, Math.hypot(Math.max(q[0] - o[0], 0, o[0] - q[2]), Math.max(q[1] - o[1], 0, o[1] - q[3]))); }
      return .1 + .9 * Math.max(0, Math.min(1, (d - o[2] * (1 + o[4]) - 16) / 46));
    });
    out.forEach(function (o, i) { var t = 0, n = 0; for (var j = -3; j <= 3; j++) if (k[i + j] !== undefined) { t += k[i + j]; n++; } o[3] *= Math.min(t / n, k[i] * 1.4); });
  }

  /* ---------- el camí ---------- */
  var L = 0, STEP = 18, ys = null, xs = null, W = 1, H = 1, last = '';
  function build() {
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
    var d = Math.min(window.devicePixelRatio || 1, small.matches ? 1.5 : 1.6), w = Math.round(W * d), h = Math.round(H * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    var pts = [], y0 = window.scrollY;
    [].forEach.call(document.querySelectorAll('[data-llum]'), function (s) {
      var r = s.getBoundingClientRect(), t = (small.matches && s.getAttribute('data-llum-m')) || s.getAttribute('data-llum');
      t.split(';').forEach(function (q) { var own = q.trim().charAt(0) === '@'; q = q.trim().replace('@', '').split(/[\s,]+/).map(Number); if (q.length > 3) pts.push([own ? r.left + q[0] * r.width : q[0] * W, r.top + y0 + q[1] * r.height, q[2] * (small.matches ? 1 : Math.max(.7, Math.min(1.35, W / 1440))), q[3], q[4] || 0]); });
    });
    if (pts.length < 2) return;
    var key = JSON.stringify(pts.map(function (p) { return [Math.round(p[0]), Math.round(p[1]), p[2], p[3], p[4]]; })); if (key === last) return; last = key;
    /* spline de Catmull-Rom, remostrejada a distància constant */
    var raw = [], g = function (i) { return pts[Math.max(0, Math.min(pts.length - 1, i))]; };
    for (var i = 0; i < pts.length - 1; i++) {
      var a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2), n = Math.max(8, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 10));
      for (var j = 0; j < n; j++) {
        var t = j / n, t2 = t * t, t3 = t2 * t, m = t2 * (3 - 2 * t), q = [];
        for (var k = 0; k < 2; k++) q.push(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t3));
        for (k = 2; k < 5; k++) q.push(b[k] + (c[k] - b[k]) * m);
        raw.push(q);
      }
    }
    raw.push(pts[pts.length - 1]);
    var len = 0; for (i = 1; i < raw.length; i++) len += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    var max = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)); STEP = Math.max(16, len / (max - 2));
    var out = [raw[0].slice()], acc = 0;
    for (i = 1; i < raw.length; i++) {
      var p = raw[i - 1], r2 = raw[i], ds = Math.hypot(r2[0] - p[0], r2[1] - p[1]); if (!ds) continue;
      while (acc + ds >= STEP) { var f = (STEP - acc) / ds; p = p.map(function (v, z) { return v + (r2[z] - v) * f; }); out.push(p); ds = Math.hypot(r2[0] - p[0], r2[1] - p[1]); acc = 0; if (!ds) break; }
      acc += ds;
    }
    /* a les corbes tancades el feix s'estreny, perquè les fibres no es pleguin */
    var ww = out.map(function (o, i) {
      var a = out[Math.max(0, i - 6)], b = out[Math.min(out.length - 1, i + 6)], x1 = o[0] - a[0], y1 = o[1] - a[1], x2 = b[0] - o[0], y2 = b[1] - o[1];
      var an = Math.abs(Math.atan2(x1 * y2 - y1 * x2, x1 * x2 + y1 * y2)), R = 6 * STEP / Math.max(an, .001); return Math.min(o[2], R * .72);
    });
    out.forEach(function (o, i) { var t = 0, n = 0; for (var j = -14; j <= 14; j++) if (ww[i + j] !== undefined) { t += ww[i + j]; n++; } o[2] = Math.min(t / n, o[2]); });
    if (small.matches) quiet(out, y0);
    L = out.length; ys = new Float32Array(L); xs = new Float32Array(L); var buf = new Float32Array(L * 8);
    for (i = 0; i < L; i++) {
      var o = out[i], A = out[Math.max(0, i - 2)], Z = out[Math.min(L - 1, i + 2)], tx1 = Z[0] - A[0], ty = Z[1] - A[1], l = Math.hypot(tx1, ty) || 1;
      ys[i] = o[1]; xs[i] = o[0]; buf.set([o[0], o[1], o[2], o[3]], i * 4); buf.set([-ty / l, tx1 / l, o[4], i * STEP], (L + i) * 4);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, L, 2, 0, gl.RGBA, gl.FLOAT, buf);
  }

  /* ---------- cada fotograma ---------- */
  var m = [-9999, -9999], cm = [-9999, -9999], mi = 0, ci = 0, pu = null, K = [1, .80, .74], CK = K.slice(), t0 = performance.now(), live = true, req = 0;
  function draw(now) {
    req = 0; if (!live || !L) return;
    var T = still ? 12 : 12 + (now - t0) / 1000, S = window.scrollY, i;
    ci += (mi - ci) * .06; for (i = 0; i < 2; i++) cm[i] += (m[i] - cm[i]) * .12; for (i = 0; i < 3; i++) CK[i] += (K[i] - CK[i]) * .05;
    gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND);
    gl.useProgram(bg.p); gl.uniform2f(bg.u.R, cv.width, cv.height); gl.uniform1f(bg.u.Y, S / H); gl.uniform1f(bg.u.T, T); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.useProgram(fb.p);
    var N = small.matches ? 34 : 60, B = 4;
    gl.uniform1i(fb.u.L, L); gl.uniform1i(fb.u.N, N + B); gl.uniform1i(fb.u.B, B); gl.uniform2f(fb.u.V, W, H); gl.uniform1f(fb.u.S, S); gl.uniform1f(fb.u.T, T);
    gl.uniform2f(fb.u.M, cm[0], cm[1] + S); gl.uniform1f(fb.u.MI, ci); gl.uniform3fv(fb.u.K, CK); gl.uniform1f(fb.u.KA, .9);
    var pa = 0, ps = 0;
    if (pu) { var k = (now - pu.t) / pu.d; if (k >= 1) pu = null; else { ps = pu.a + (pu.b - pu.a) * (pu.lin ? k : 1 - Math.pow(1 - k, 2)); pa = Math.min(1, k * 9) * Math.min(1, (1 - k) * 2.5); } }
    gl.uniform1f(fb.u.PS, ps); gl.uniform1f(fb.u.PA, pa);
    /* només els trams visibles */
    var a = -1, vis;
    for (i = 0; i <= L; i++) { vis = i < L && ys[i] > S - 330 && ys[i] < S + H + 330; if (vis && a < 0) a = i; if (!vis && a >= 0) { gl.uniform1i(fb.u.I0, a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (i - a) * 2, N + B); a = -1; } }
    if (!still) req = requestAnimationFrame(draw);
  }
  function kick() { if (!req) req = requestAnimationFrame(draw); }
  /* punt del camí més proper al centre d'un element */
  function prop(el) {
    var r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2 + window.scrollY, b = 0, D = 1e12;
    for (var i = 0; i < L; i++) { var q = (xs[i] - x) * (xs[i] - x) + (ys[i] - y) * (ys[i] - y); if (q < D) { D = q; b = i; } }
    return b * STEP;
  }
  window.nxLlum = {
    /* el pols surt una mica abans de l'element i hi arriba seguint el camí */
    pols: function (el, dur) {
      if (still || !L) return; var b = prop(el); pu = { t: performance.now(), d: dur || 1500, a: b - 1100, b: b + 900 };
    },
    /* el pols va d'un element a un altre a velocitat constant */
    corre: function (a, b, dur) { if (still || !L) return; pu = { t: performance.now(), d: dur, a: prop(a) - 80, b: prop(b) + 80, lin: 1 }; },
    color: function (h) { K = [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); if (still) { CK = K.slice(); kick(); } }
  };
  window.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; if (cm[0] < -999) cm = [e.clientX, e.clientY]; m = [e.clientX, e.clientY]; mi = 1; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { mi = 0; });
  document.addEventListener('visibilitychange', function () { live = !document.hidden; if (live) kick(); });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); live = false; cv.classList.remove('on'); });
  if (still) window.addEventListener('scroll', kick, { passive: true });
  var q = 0, re = function () { clearTimeout(q); q = setTimeout(function () { build(); kick(); }, 60); };
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(re); ro.observe(cv); ro.observe(document.querySelector('main')); } else window.addEventListener('resize', re);
  window.addEventListener('load', re); build(); kick(); cv.classList.add('on');
})();
