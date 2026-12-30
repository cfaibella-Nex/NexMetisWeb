/* nx-so.js: la música s'encén en passar el ratolí per sobre d'un vídeo i s'apaga en sortir-ne.
   Els navegadors no deixen sonar res fins que el visitant ha fet almenys un clic a la web.
   Per això, si el navegador ho bloqueja, surt un avís sobre el vídeo i qualsevol clic l'engega.
   nxSo({ box, v, zona }): box = tot el bloc, v = el vídeo, zona = on es passa el ratolí. */
(function () {
  'use strict';
  var ca = document.documentElement.lang === 'ca', FI = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  /* es pregunta al navegador si deixa sonar abans de tocar el vídeo: si no, Chrome l'atura */
  function permes() {
    var u = navigator.userActivation, C = window.AudioContext || window.webkitAudioContext, k, ok = false;
    if (u && u.hasBeenActive) return true;
    try { k = new C(); ok = k.state === 'running'; k.close(); } catch (e) {}
    return ok;
  }
  window.nxSo = function (o) {
    var v = o.v, z = o.zona, a = document.createElement('span'), sobre = false, meu = false, apagat = false, primer = true, fos = 0;
    a.textContent = ca ? 'Fes clic per sentir la música' : 'Haz clic para oír la música'; a.setAttribute('aria-hidden', 'true');
    a.style.cssText = "position:absolute;z-index:3;left:50%;bottom:26px;padding:15px 24px 16px;border-radius:999px;background:#FDFAF5;color:#071423;font:600 18px/1 Archivo,system-ui,sans-serif;white-space:nowrap;pointer-events:none;opacity:0;transform:translate(-50%,12px);transition:opacity 220ms,transform 220ms;box-shadow:0 14px 44px rgba(3,8,20,.45)";
    z.appendChild(a);
    function avis(x) { a.style.opacity = x ? 1 : 0; a.style.transform = x ? 'translate(-50%,0)' : 'translate(-50%,12px)'; }
    function vol(q, fi) { clearInterval(fos); var t0 = performance.now(), d = v.volume; fos = setInterval(function () { var k = Math.min(1, (performance.now() - t0) / 260); v.volume = Math.max(0, Math.min(1, d + (q - d) * k)); if (k === 1) { clearInterval(fos); if (fi) fi(); } }, 25); }
    function no() { meu = false; v.muted = true; v.volume = .9; var q = v.play(); if (q) q.catch(function () {}); avis(sobre); }
    function encen(seu) {
      if (!v.muted && !v.paused) return;
      if (!permes()) { avis(sobre); return; }
      clearInterval(fos); v.volume = 0; v.muted = false; meu = !seu;
      var p = v.play(); if (!p) return;
      p.then(function () { if (v.paused) return no(); avis(false); if (primer) { primer = false; try { v.currentTime = 0; } catch (e) {} } vol(.9); }, no);
    }
    /* si ja sona i s'hi fa clic, es queda encesa encara que el ratolí en surti */
    z.addEventListener('click', function () { if (v.muted || v.paused) return; clearInterval(fos); v.volume = .9; meu = false; apagat = false; });
    if (FI) {
      z.addEventListener('pointermove', function (e) { if (sobre || e.pointerType !== 'mouse') return; sobre = true; if (!apagat) encen(false); });
      o.box.addEventListener('pointerleave', function () { avis(false); if (!sobre) return; sobre = false; if (meu && !v.muted) { meu = false; vol(0, function () { if (!sobre) { v.muted = true; v.volume = .9; } }); } });
      z.addEventListener('pointerleave', function () { avis(false); sobre = sobre && meu; });
      /* el primer clic en un lloc buit de la pàgina també val, si el vídeo es veu */
      document.addEventListener('click', function g(e) {
        if (apagat || !v.muted || e.target.closest('a, button, input, label, select, textarea, video')) return;
        var r = v.getBoundingClientRect(), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); if (h < r.height * .6) return;
        document.removeEventListener('click', g); encen(true);
      });
    }
    return { clic: function (x) { apagat = !x; meu = false; primer = false; clearInterval(fos); avis(false); } };
  };
})();
