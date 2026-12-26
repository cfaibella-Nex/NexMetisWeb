/* Punter de la portada, igual a totes les pàgines: un anell petit que segueix el
   ratolí i, sobre un enllaç o un botó, es fa gran i blau amb una paraula ("Ir",
   o la de data-cursor). Només amb ratolí; al mòbil no hi és. */
(function () {
  if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  function start() {
    if (document.getElementById('nx-cursor')) return;
    var dot = document.createElement('div');
    dot.id = 'nx-cursor';
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText = 'position:fixed;top:0;left:0;z-index:1100;width:12px;height:12px;margin:-6px 0 0 -6px;border:1px solid rgba(255,255,255,.75);border-radius:50%;pointer-events:none;opacity:0;transition:opacity 300ms,width 260ms cubic-bezier(0.16,1,0.3,1),height 260ms cubic-bezier(0.16,1,0.3,1),margin 260ms cubic-bezier(0.16,1,0.3,1),background-color 260ms;display:grid;place-content:center;';
    var label = document.createElement('span');
    label.style.cssText = "font-family:'Archivo',sans-serif;font-size:8px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#0A0A0A;opacity:0;white-space:nowrap;";
    label.textContent = 'Ir';
    dot.appendChild(label);
    document.body.appendChild(dot);
    var x = -100, y = -100, tx = -100, ty = -100, big = false;
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      dot.style.opacity = '1';
      var hit = e.target && e.target.closest ? e.target.closest('a, button, summary, [data-cursor]') : null;
      /* data-cursor="no": el cercle no creix, per no tapar el text de llistes i pestanyes */
      if (hit && hit.getAttribute('data-cursor') === 'no') hit = null;
      if (!!hit !== big) {
        big = !!hit;
        dot.style.width = big ? '72px' : '12px';
        dot.style.height = big ? '72px' : '12px';
        dot.style.margin = big ? '-36px 0 0 -36px' : '-6px 0 0 -6px';
        dot.style.backgroundColor = big ? '#2E8BFF' : 'transparent';
        label.style.opacity = big ? '1' : '0';
      }
      if (hit) label.textContent = (hit.dataset && hit.dataset.cursor) ? hit.dataset.cursor : 'Ir';
    }, { passive: true });
    document.addEventListener('pointerleave', function () { dot.style.opacity = '0'; });
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    (function loop() {
      x += (tx - x) * (still ? 1 : 0.18);
      y += (ty - y) * (still ? 1 : 0.18);
      dot.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      requestAnimationFrame(loop);
    })();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
