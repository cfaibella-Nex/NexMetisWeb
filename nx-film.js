/* nx-film.js — la pel·lícula de la portada.
   So: els navegadors no deixen sonar res fins que el visitant toca la pàgina. Per
   això es prova amb música i, si no es pot, comença muda amb el botó ben visible.
   En passar-hi el ratolí per sobre també s'encén (nx-so.js). Un clic al botó, o a la pel·lícula, la torna a començar amb música.
   En acabar torna a començar, amb la música si estava encesa. */
(function () {
  'use strict';
  var box = document.getElementById('nx-top'), v = document.getElementById('flm-v');
  if (!box || !v) return;
  var so = document.getElementById('flm-so'), pp = document.getElementById('flm-p'), lb = so.querySelector('span');
  var quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var dret = matchMedia('(max-width: 700px) and (orientation: portrait)').matches;
  var c = navigator.connection || {}, base = 'media/' + v.dataset.film + (dret ? '-m' : '');
  var gran = !dret && !c.saveData && innerWidth * Math.min(devicePixelRatio || 1, 2) > 1300;
  var visible = true, parat = false, iniciat = false, fos = 0;
  var get = function () { try { return sessionStorage.getItem('nx-so'); } catch (e) { return null; } };
  var set = function (x) { try { sessionStorage.setItem('nx-so', x); } catch (e) {} };

  v.muted = true; v.defaultMuted = true;
  v.poster = base + '-poster.webp';
  v.src = base + (dret ? '' : gran ? '-1080' : '-720') + '.mp4?v=5';

  var hv = window.nxSo ? window.nxSo({ box: box, v: v, zona: v.parentNode }) : null;
  function pinta() {
    var sona = !v.muted && !v.paused;
    box.classList.toggle('is-so', sona); box.classList.toggle('is-parat', v.paused);
    so.setAttribute('aria-pressed', sona ? 'true' : 'false');
    lb.textContent = sona ? so.dataset.on : so.dataset.off;
    pp.setAttribute('aria-label', v.paused ? pp.dataset.play : pp.dataset.pausa);
  }
  function volum(a, fi) {
    clearInterval(fos); var n = 0, d = v.volume;
    fos = setInterval(function () { n++; try { v.volume = Math.max(0, Math.min(1, d + (a - d) * n / 8)); } catch (e) {} if (n >= 8) { clearInterval(fos); if (fi) fi(); } }, 30);
  }
  function mut() { v.muted = true; var p = v.play(); if (p) p.catch(pinta); }
  function ambSo(desDe0) {
    iniciat = true; parat = false; clearInterval(fos);
    v.muted = false; try { v.volume = 0.9; if (desDe0) v.currentTime = 0; } catch (e) {}
    var p = v.play(); if (p) p.then(pinta, function () { if (!visible) return; mut(); });
  }
  function comenca() { iniciat = true; mut(); }

  /* so: true (ha clicat "amb música"), false (sense), null (s'obre sola) */
  function entra(x) {
    if (x === false) set('0');
    if (x === true) { set('1'); ambSo(true); return; }
    if (quiet) { pinta(); return; }
    if (x === null && get() === null && !location.hash && !/enviado=/.test(location.search)) ambSo(true); else comenca();
  }
  window.nxFilm = { entra: entra };

  so.addEventListener('click', function () {
    if (hv) hv.clic(v.muted || v.paused);
    if (v.muted || v.paused) { set('1'); ambSo(v.muted && v.currentTime > 1.2 || v.paused && !iniciat); }
    else { set('0'); v.muted = true; pinta(); }
  });
  v.addEventListener('click', function () { if (v.muted) { if (hv) hv.clic(true); set('1'); ambSo(true); } });
  pp.addEventListener('click', function () { if (v.paused) { parat = false; iniciat = true; var p = v.play(); if (p) p.catch(pinta); } else { parat = true; v.pause(); } });
  /* es repeteix sencer, amb la música si estava encesa; qui demana menys moviment el veu un sol cop */
  v.loop = !quiet;
  ['play', 'pause', 'volumechange', 'playing'].forEach(function (n) { v.addEventListener(n, pinta); });

  new IntersectionObserver(function (e) {
    visible = e[e.length - 1].isIntersecting;
    if (!iniciat || parat) return;
    if (visible) { var p = v.play(); if (p) p.catch(pinta); if (!v.muted) volum(0.9); }
    else if (v.muted) v.pause(); else volum(0, function () { if (!visible) v.pause(); });
  }, { threshold: 0.2 }).observe(v);
  document.addEventListener('visibilitychange', function () {
    if (!iniciat || parat) return;
    if (document.hidden) v.pause(); else if (visible) { var p = v.play(); if (p) p.catch(pinta); }
  });

  pinta();
  if (quiet) { v.poster = base + '-poster2.webp'; v.preload = 'none'; }
  /* amb l'animació del logo al davant, espera que acabi */
  if (document.documentElement.classList.contains('nx-intro')) { v.preload = 'auto'; return; }
  entra(null);
})();
