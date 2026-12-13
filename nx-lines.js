/* ===== Fons de línies que es mouen amb el cursor (el mateix de la portada) =====
   Shader del component FloatingLines de React Bits, sobre WebGL2 pelat.
   Copyright (c) 2026 David Haz — MIT + Commons Clause License Condition v1.0.
   Ús permès dins d'un lloc web o producte; prohibida la venda o redistribució
   del component, també en versió portada.
   Si no hi ha WebGL2 o es demana menys moviment, queda la imatge fixa de sota. */
(function () {
  var cv = document.getElementById('sv-lines');
  if (!cv || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var mob = window.innerWidth <= 900;
  var gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) return;
  var VS = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}';
  var FS = '#version 300 es\nprecision highp float;out vec4 o;' +
    'uniform float iTime;uniform vec3 iRes;uniform vec2 iMouse;uniform float bInf;' +
    'uniform vec2 par;uniform vec3 grad[4];uniform int nB,nM,nT;' +
    'mat2 rot(float r){return mat2(cos(r),sin(r),-sin(r),cos(r));}' +
    'vec3 gc(float t){float c=clamp(t,0.0,0.9999)*3.0;int i=int(floor(c));float f=fract(c);' +
    ' return mix(grad[i],grad[min(i+1,3)],f)*0.5;}' +
    'float wv(vec2 uv,float of,vec2 s,vec2 m){' +
    ' float a=sin(of+iTime*0.2)*0.3;float y=sin(uv.x+of+iTime*0.1)*a;' +
    ' vec2 d=s-m;y+=(m.y-s.y)*exp(-dot(d,d)*5.0)*(-0.5)*bInf;' +
    ' return 0.0175/max(abs(uv.y-y)+0.01,1e-3)+0.01;}' +
    'void main(){vec2 uv=(2.0*gl_FragCoord.xy-iRes.xy)/iRes.y;uv.y*=-1.0;uv+=par;' +
    ' vec2 m=(2.0*iMouse-iRes.xy)/iRes.y;m.y*=-1.0;vec3 c=vec3(0.0);' +
    ' for(int i=0;i<nB;++i){float fi=float(i);vec2 r=uv*rot(-1.0*log(length(uv)+1.0));' +
    '  c+=gc(fi/float(nB-1))*wv(r+vec2(0.04*fi+2.0,-0.7),1.5+0.2*fi,uv,m)*0.2;}' +
    ' for(int i=0;i<nM;++i){float fi=float(i);vec2 r=uv*rot(0.2*log(length(uv)+1.0));' +
    '  c+=gc(fi/float(nM-1))*wv(r+vec2(0.06*fi+5.0,0.0),2.0+0.15*fi,uv,m);}' +
    ' for(int i=0;i<nT;++i){float fi=float(i);vec2 r=uv*rot(-0.4*log(length(uv)+1.0));r.x*=-1.0;' +
    '  c+=gc(fi/float(nT-1))*wv(r+vec2(0.08*fi+10.0,0.5),1.0+0.2*fi,uv,m)*0.1;}' +
    ' o=vec4(c,1.0);}';
  function sh(t, src) { var x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return gl.getShaderParameter(x, gl.COMPILE_STATUS) ? x : null; }
  var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  function U(n) { return gl.getUniformLocation(pr, n); }
  var flat = [];
  ['#12467F', '#2E8BFF', '#7FC4FF', '#5DE3FF'].forEach(function (h) { flat.push(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255); });
  gl.uniform3fv(U('grad'), new Float32Array(flat));
  gl.uniform1i(U('nB'), mob ? 8 : 16); gl.uniform1i(U('nM'), mob ? 6 : 12); gl.uniform1i(U('nT'), mob ? 4 : 8);
  var uT = U('iTime'), uR = U('iRes'), uM = U('iMouse'), uI = U('bInf'), uP = U('par');
  var tm = [-1000, -1000], cm = [-1000, -1000], ti = 0, ci = 0, tp = [0, 0], cp = [0, 0];
  function resize() {
    var d = Math.min(window.devicePixelRatio || 1, mob ? 1 : 2);
    var w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform3f(uR, cv.width, cv.height, 1);
  }
  new ResizeObserver(resize).observe(cv); resize();
  window.addEventListener('pointermove', function (e) {
    if (mob) return;
    var d = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
    tm = [e.clientX * d, (H - e.clientY) * d]; ti = 1;
    tp = [((e.clientX - W / 2) / W) * 0.2, (-(e.clientY - H / 2) / H) * 0.2];
  }, { passive: true });
  /* en fer scroll les línies també es desplacen una mica, com a la portada */
  var t0 = performance.now(), live = true;
  document.addEventListener('visibilitychange', function () { live = !document.hidden; if (live) requestAnimationFrame(draw); });
  function draw() {
    if (!live) return;
    var tt = (performance.now() - t0) / 1000;
    if (mob) tp = [Math.sin(tt * 0.11) * 0.16, Math.cos(tt * 0.083) * 0.11];
    var sy = window.scrollY / Math.max(1, document.body.scrollHeight - window.innerHeight);
    cm[0] += (tm[0] - cm[0]) * 0.05; cm[1] += (tm[1] - cm[1]) * 0.05; ci += (ti - ci) * 0.05;
    cp[0] += (tp[0] - cp[0]) * 0.05; cp[1] += (tp[1] - cp[1]) * 0.05;
    gl.uniform1f(uT, tt); gl.uniform2f(uM, cm[0], cm[1]); gl.uniform1f(uI, ci);
    gl.uniform2f(uP, cp[0], cp[1] + sy * 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(function () { draw(); cv.classList.add('on'); });
})();
