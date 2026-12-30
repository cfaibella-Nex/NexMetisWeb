/* nx-flor.js — munta la floristeria d'exemple a cada <div class="flo" data-flo>.
   nxFlor(el).posa('rosa') canvia de flor; .posa('rosa', 'Sant|Jordi') hi posa un altre nom.
   Amb data-marca, els colors de la web no canvien mai: només la flor.
   La barra parteix el nom en dues línies quan la pantalla és dreta com un mòbil. */
(function () {
  'use strict';
  var L = { es: { tulipanes: 'Tuli|panes', ranunculo: 'Ranún|culos', rosa: 'Ro|sas' }, ca: { tulipanes: 'Tuli|pes', ranunculo: 'France|silles', rosa: 'Ro|ses' } };
  var ca = document.documentElement.lang === 'ca', N = ca ? L.ca : L.es, cv = document.createElement('canvas').getContext('2d');
  function ample(t) { cv.font = '100px Anton, Impact, sans-serif'; return cv.measureText(t.toUpperCase()).width / 100 - t.length * .012; }
  function mida(b) { var p = b._t.split('|'); b.style.setProperty('--c', (ample(p.join('')) + .05).toFixed(3)); b.style.setProperty('--c2', (Math.max.apply(0, p.map(ample)) + .07).toFixed(3)); }
  window.nxFlor = function (el) {
    if (el._flor) return el._flor;
    var q = function (s) { return [].slice.call(el.querySelectorAll(s)); }, n = el.querySelector('.flo-n'), ara = null;
    function paraula(t) { var b = document.createElement('b'); t.split('|').forEach(function (p) { var i = document.createElement('i'); i.textContent = p; b.appendChild(i); }); b._t = t; mida(b); n.appendChild(b); return b; }
    var o = { posa: function (f, nom) {
      if (!el.hasAttribute('data-marca')) el.setAttribute('data-f', f);
      q('.flo-p img').forEach(function (i) { i.classList.toggle('on', i.getAttribute('data-i') === f); });
      q('.flo-t > [data-k]').forEach(function (b) { var s = b.getAttribute('data-k') === f; b.classList.toggle('on', s); if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', s); });
      nom = nom || N[f]; if (ara && ara._t === nom) return;
      var vell = ara; ara = paraula(nom); void ara.offsetWidth; ara.classList.add('on');
      if (vell) { vell.classList.remove('on'); setTimeout(function () { vell.remove(); }, 700); }
    } };
    q('.flo-t button').forEach(function (b) { b.addEventListener('click', function () { el.setAttribute('data-tocat', ''); o.posa(b.getAttribute('data-k')); }); });
    n.textContent = ''; el._flor = o; o.posa(el.getAttribute('data-f') || 'tulipanes');
    if (document.fonts && document.fonts.load) document.fonts.load('100px Anton').then(function () { q('.flo-n b').forEach(mida); });
    return o;
  };
  window.nxFlor.altra = ca ? L.es : L.ca;
  [].forEach.call(document.querySelectorAll('[data-flo]'), function (e) { window.nxFlor(e); });
})();
