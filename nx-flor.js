/* nx-flor.js · munta la floristeria d'exemple a cada <div class="flo" data-flo>.
   nxFlor(el).posa('tienda') obre la pàgina de la botiga; .posa('rosas') la de rams amb aquella portada.
   Mesura els títols perquè omplin la paret. El formulari és de mostra: no envia res. */
(function () {
  'use strict';
  var cv = document.createElement('canvas').getContext('2d'), ca = document.documentElement.lang === 'ca';
  function ample(t) { cv.font = '100px Retol, Georgia, serif'; return (cv.measureText(t).width / 100).toFixed(3); }
  window.nxFlor = function (el) {
    if (el._flor) return el._flor;
    var q = function (s) { return [].slice.call(el.querySelectorAll(s)); }, m = el.querySelector('.flo-m'), ultima = null;
    /* el text que es veu ara (n'hi pot haver un per llengua) */
    function text(e) { return [].map.call(e.childNodes, function (n) { return n.nodeType === 3 ? n.data : n.tagName === 'SPAN' && getComputedStyle(n).display !== 'none' ? n.textContent : ''; }).join('').trim(); }
    function mida() { q('.flo-f').forEach(function (f) { var b = f.querySelectorAll('.flo-r b'); if (!b.length) return; var x = text(b[0]), y = text(b[1]); f.style.setProperty('--r1', ample(x)); f.style.setProperty('--r2', ample(y)); if (m && f.classList.contains('on')) { m.textContent = x + ' ' + y; el.style.setProperty('--r', ample(x + ' ' + y)); } }); }
    var o = { mida: mida, posa: function (f) {
      var t = f === 'tienda'; if (!t) ultima = f;
      el.setAttribute('data-pag', t ? 'tienda' : 'ramos');
      q('.flo-f').forEach(function (i) { i.classList.toggle('on', i.getAttribute('data-i') === f); });
      q('.flo-t > button').forEach(function (b) { var s = b.getAttribute('data-k') === f; b.classList.toggle('on', s); b.setAttribute('aria-pressed', s); });
      q('.flo-h > [data-p]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-p') === (t ? 'tienda' : 'ramos')); });
      mida();
    } };
    q('.flo-t button').forEach(function (b) { b.addEventListener('click', function () { el.setAttribute('data-tocat', ''); o.posa(b.getAttribute('data-k')); }); });
    q('.flo-h > button').forEach(function (b) { b.addEventListener('click', function () { var p = b.getAttribute('data-p'), i; el.setAttribute('data-tocat', ''); o.posa(p === 'ramos' ? ultima || 'temporada' : 'tienda'); if (p === 'contacto' && (i = el.querySelector('.flo-x input')) && i.offsetParent) i.focus({ preventScroll: true }); }); });
    q('button.flo-y').forEach(function (b) { b.addEventListener('click', function () { el.setAttribute('data-tocat', ''); b.parentNode.classList.add('obert'); el.querySelector('.flo-x input').focus({ preventScroll: true }); }); });
    q('form.flo-x').forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); el.setAttribute('data-tocat', ''); f.querySelector('button').textContent = ca ? 'Rebut. Et contestem avui.' : 'Recibido. Te contestamos hoy.'; }); });
    el._flor = o; o.posa(el.getAttribute('data-f') || 'tienda');
    if (document.fonts && document.fonts.load) document.fonts.load('100px Retol').then(mida);
    return o;
  };
  [].forEach.call(document.querySelectorAll('[data-flo]'), function (e) { window.nxFlor(e); });
})();
