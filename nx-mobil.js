/* nx-mobil.js — passis automàtics al mòbil: barres de progrés, pausa i lliscar amb el dit.
   El rellotge és la mateixa animació CSS de la barra: si la secció no es veu, si es prem
   pausa o si la pestanya queda amagada, s'atura. Quan el visitant toca, deixa d'anar sol.
   Amb moviment reduït no avança mai sol, però les barres i el dit funcionen igual. */
(function () {
  'use strict';
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13M16 5.5v13" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>';

  window.nxAuto = function (o) {
    /* o: root (el que s'ha de veure), host (on van els controls), n, show(i, dir), ms, names[], swipe, start */
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = -1, on = !still && o.auto !== false, vis = false;
    const bar = document.createElement('div');
    bar.className = 'nxa';
    bar.style.setProperty('--nxa-ms', (Array.isArray(o.ms) ? o.ms[0] : o.ms || 5000) + 'ms');
    const ol = document.createElement('div');
    ol.className = 'nxa-bars'; ol.setAttribute('role', 'group'); ol.setAttribute('aria-label', o.label || (document.documentElement.lang === 'ca' ? 'Passos' : 'Pasos'));
    const bs = [];
    for (let k = 0; k < o.n; k++) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'nxa-b';
      b.setAttribute('aria-label', (o.names && o.names[k]) || String(k + 1));
      if (o.text) { const t = document.createElement('span'); t.textContent = o.names[k]; b.appendChild(t); }
      if (Array.isArray(o.ms)) b.style.setProperty('--nxa-ms', o.ms[k] + 'ms');
      b.addEventListener('click', () => go(k, !o.segueix)); /* segueix: com els capítols d'un vídeo, saltar-hi no l'atura */
      ol.appendChild(b); bs.push(b);
    }
    bar.appendChild(ol);
    const pp = document.createElement('button');
    pp.type = 'button'; pp.className = 'nxa-pp';
    pp.addEventListener('click', () => { on = !on; paint(); });
    if (!still && o.auto !== false) bar.appendChild(pp);
    o.host.appendChild(bar);

    const paint = () => {
      if (o.estat) o.estat(on);
      bar.classList.toggle('is-run', on && vis);
      bar.classList.toggle('is-off', !on);
      pp.innerHTML = on ? PAUSE : PLAY;
      pp.setAttribute('aria-label', on ? (document.documentElement.lang === 'ca' ? 'Posar en pausa' : 'Pausar') : (document.documentElement.lang === 'ca' ? 'Reproduir' : 'Reproducir'));
    };
    function go(k, user, silent) {
      k = ((k % o.n) + o.n) % o.n;
      if (user) on = false;
      if (k !== i) {
        const dir = i < 0 ? 0 : (k === (i + 1) % o.n ? 1 : k > i ? 1 : -1);
        i = k;
        bs.forEach((b, j) => {
          b.classList.toggle('is-past', j < i);
          if (j === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        });
        if (!silent) o.show(i, dir);
      }
      paint();
    }
    bar.addEventListener('animationend', (e) => { if (e.animationName === 'nxa-fill' && on) go(i + 1); });
    new IntersectionObserver((e) => { vis = e[e.length - 1].isIntersecting; paint(); }, { threshold: o.threshold || 0.5 }).observe(o.root);

    const sw = o.swipe;
    if (sw) {
      let x = 0, y = 0;
      sw.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
      sw.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) go(i + (dx < 0 ? 1 : -1), true);
      }, { passive: true });
    }
    go(o.start || 0);
    return { go, stop() { on = false; paint(); }, sync(k, user) { go(k, user, true); }, get i() { return i; }, get on() { return on; }, el: bar };
  };
})();

/* nxFila: una fila que es llisca amb el dit, amb les mateixes barres i pausa.
   El lliscament és el del navegador; aquí només es mou sola i es marca on és. */
(function () {
  'use strict';
  window.nxFila = function (row, o) {
    o = o || {};
    const it = Array.from(row.children), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const x = (k) => it[k].offsetLeft - it[0].offsetLeft;
    const host = document.createElement('div');
    host.className = 'nx-fila-c' + (o.cls ? ' ' + o.cls : '');
    row.after(host);
    let t = 0;
    const a = window.nxAuto({ root: row, host, n: it.length, ms: o.ms, names: o.names, label: o.label, auto: o.auto, threshold: o.threshold,
      show(k, dir) { if (dir || row.scrollLeft) row.scrollTo({ left: x(k), behavior: still ? 'auto' : 'smooth' }); if (o.show) o.show(k); } });
    row.addEventListener('touchstart', () => a.stop(), { passive: true });
    row.addEventListener('scroll', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4, s = row.scrollLeft;
        let k = 0; it.forEach((e, j) => { if (Math.abs(x(j) - s) < Math.abs(x(k) - s)) k = j; });
        if (end) k = Math.max(k, Math.min(it.length - 1, a.i > k ? a.i : it.length - 1));
        if (k !== a.i) { a.sync(k); if (o.show) o.show(k); }
      }, 110);
    }, { passive: true });
    return a;
  };
})();
