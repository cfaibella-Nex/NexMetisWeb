/* Menú del mòbil: botó ☰ a la capçalera que obre les seccions a pantalla completa.
   Accessible: aria-expanded, tecla Esc, el focus no surt del menú obert, i en
   tancar torna al botó. Va per delegació al document perquè a la portada React
   pot tornar a pintar la capçalera. El fan servir index, servicios i proyectos. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var CA = document.documentElement.lang === 'ca';
  var isOpen = function () { var b = $('nx-mbtn'); return !!b && b.getAttribute('aria-expanded') === 'true'; };
  var links = function () { var m = $('nx-mmenu'); return m ? [].slice.call(m.querySelectorAll('a')) : []; };
  function open() {
    var b = $('nx-mbtn'), m = $('nx-mmenu');
    if (!b || !m) return;
    m.hidden = false;
    requestAnimationFrame(function () { m.classList.add('on'); });
    b.setAttribute('aria-expanded', 'true');
    b.setAttribute('aria-label', CA ? 'Tancar el menú' : 'Cerrar menú');
    document.documentElement.classList.add('nx-mm-open');
    var l = links(); if (l[0]) l[0].focus();
  }
  function close(back) {
    var b = $('nx-mbtn'), m = $('nx-mmenu');
    if (!b || !m) return;
    m.classList.remove('on');
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-label', CA ? 'Obrir el menú' : 'Abrir menú');
    document.documentElement.classList.remove('nx-mm-open');
    setTimeout(function () { if (!isOpen()) m.hidden = true; }, 320);
    if (back) b.focus();
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : null;
    if (!t) return;
    if (t.closest('#nx-mbtn')) { isOpen() ? close(true) : open(); return; }
    if (isOpen() && t.closest('#nx-mmenu a')) close(false);
  });
  document.addEventListener('keydown', function (e) {
    if (!isOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    if (e.key === 'Tab') {
      var l = links().concat([$('nx-mbtn')]), i = l.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); l[l.length - 1].focus(); }
      else if (!e.shiftKey && i === l.length - 1) { e.preventDefault(); l[0].focus(); }
    }
  });
  window.addEventListener('resize', function () { if (window.innerWidth > 960 && isOpen()) close(false); });
})();
