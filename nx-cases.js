/* nx-cases.js — enllaça la llista de projectes (#nx-case-list) amb la galeria 3D
   (nx-gallery.js) i amb la fitxa a pantalla completa (#nx-case-detail).
   La llista HTML és la font de veritat: títol, etiqueta, descripció, enllaç i
   imatges surten d'aquí. Sense WebGL2 o amb moviment reduït, la llista es veu
   com una graella normal i la fitxa no s'usa. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  function start() {
    const list = $('nx-case-list'), track = $('nx-cases-track'), stage = $('nx-cases-stage'), canvas = $('nx-cases-gl');
    if (!list || !track || !stage || !canvas || !window.NxGallery) return;

    const cases = Array.from(list.querySelectorAll('[data-case]')).map((li) => {
      const a = li.querySelector('a');
      return {
        img: li.dataset.img,
        full: li.dataset.full || '',
        href: a ? a.getAttribute('href') : '',
        tag: (li.querySelector('em') || {}).textContent || '',
        title: (li.querySelector('strong') || {}).textContent || '',
        desc: (li.querySelector('.d') || {}).textContent || '',
      };
    });
    const N = cases.length;
    const pad = (n) => String(n).padStart(2, '0');

    const tag = $('nxp-tag'), title = $('nxp-title'), desc = $('nxp-desc'), count = $('nxp-count');
    const dlg = $('nx-case-detail'), dImg = $('nxd-img'), dTag = $('nxd-tag'), dTitle = $('nxd-title'), dDesc = $('nxd-desc'), dVisit = $('nxd-visit');
    let active = 0, opened = -1, lastFocus = null, scrollRaf = 0;

    /* fitxa: la captura de pàgina sencera llisca sola; si l'usuari hi toca, s'atura */
    const screen = $('nxd-screen');
    const S = { y: 0, hold: 0, dir: 1, last: 0, paused: false };
    const maxY = () => Math.max(0, dImg.offsetHeight - screen.clientHeight);
    const put = () => { dImg.style.transform = 'translateY(' + (-S.y).toFixed(1) + 'px)'; };
    screen.addEventListener('pointerdown', () => { S.paused = true; });
    screen.addEventListener('wheel', (e) => {
      if (opened < 0 || !cases[opened].full) return;
      S.paused = true;
      S.y = Math.min(maxY(), Math.max(0, S.y + e.deltaY));
      put(); e.preventDefault();
    }, { passive: false });
    const tick = (now) => {
      scrollRaf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - S.last) / 1000); S.last = now;
      if (S.paused || opened < 0) return;
      if (S.hold > 0) { S.hold -= dt; return; }
      const max = maxY();
      S.y += S.dir * dt * (S.dir > 0 ? 70 : 260);
      if (S.y >= max) { S.y = max; S.dir = -1; S.hold = 1.8; }
      if (S.y <= 0) { S.y = 0; S.dir = 1; S.hold = 2.2; }
      put();
    };
    const runScroll = () => {
      cancelAnimationFrame(scrollRaf);
      S.y = 0; S.dir = 1; S.hold = 1.6; S.paused = false; S.last = performance.now(); put();
      if (!cases[opened] || !cases[opened].full) return;
      scrollRaf = requestAnimationFrame(tick);
    };

    const fill = (i) => {
      const c = cases[i];
      dTag.textContent = c.tag; dTitle.textContent = c.title; dDesc.textContent = c.desc;
      dImg.className = c.full ? '' : 'cover';
      dImg.src = c.full || c.img;
      if (c.href) { dVisit.href = c.href; dVisit.hidden = false; dVisit.textContent = document.documentElement.lang === 'ca' ? (c.full ? 'Visitar la web' : 'Veure el projecte') : (c.full ? 'Visitar la web' : 'Ver el proyecto'); }
      else dVisit.hidden = true;
      opened = i;
      if (dImg.complete) runScroll(); else dImg.onload = runScroll;
    };

    const ui = {
      active(i) {
        active = i;
        const c = cases[i];
        tag.textContent = c.tag; title.textContent = c.title; desc.textContent = c.desc;
        count.textContent = pad(i + 1) + ' / ' + pad(N);
      },
      touched(i) { if (pass) pass.sync(i, true); },
      open(i) {
        if (pass) pass.stop();
        lastFocus = document.activeElement;
        fill(i);
        dlg.hidden = false;
        requestAnimationFrame(() => dlg.classList.add('is-open'));
        document.documentElement.style.overflow = 'hidden';
        $('nxd-close').focus();
      },
    };
    const close = () => {
      dlg.classList.remove('is-open');
      opened = -1; cancelAnimationFrame(scrollRaf);
      document.documentElement.style.overflow = '';
      setTimeout(() => { dlg.hidden = true; }, 320);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };

    let pass = null;
    const mobil = document.documentElement.classList.contains('nx-m') && !!window.nxAuto;
    document.documentElement.classList.add('gal-on');
    const g = window.NxGallery.mount({ track, stage, canvas, cases, ui, auto: mobil });
    if (!g) { document.documentElement.classList.remove('gal-on'); return; }
    track.style.setProperty('--n', String(N));
    stage.tabIndex = 0;
    list.querySelectorAll('a').forEach((a) => { a.tabIndex = -1; });
    ui.active(0);
    /* al mòbil els projectes van passant sols, amb barres i pausa (nx-mobil.js) */
    if (mobil) pass = window.nxAuto({ root: stage, host: stage.querySelector('.nxp-nav'), n: N, ms: 4600, show: g.go, label: 'Proyectos', names: cases.map((c) => c.title) });

    $('nxp-prev').addEventListener('click', g.prev);
    $('nxp-next').addEventListener('click', g.next);
    $('nxp-open').addEventListener('click', () => ui.open(active));
    $('nxd-close').addEventListener('click', close);
    $('nxd-prev').addEventListener('click', () => { const i = (opened - 1 + N) % N; fill(i); g.go(i); });
    $('nxd-next').addEventListener('click', () => { const i = (opened + 1) % N; fill(i); g.go(i); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    document.addEventListener('keydown', (e) => {
      if (opened < 0) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') $('nxd-next').click();
      else if (e.key === 'ArrowLeft') $('nxd-prev').click();
      else if (e.key === 'Tab') {
        const f = Array.from(dlg.querySelectorAll('a[href]:not([hidden]), button'));
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); }
        else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
      }
    });
  }

  /* A la web de Nexmetis l'engega el component x-dc (initCases), perquè el
     marcatge el pinta React i no existeix fins al seu componentDidMount.
     En una pàgina normal s'engega sol. */
  let started = false;
  const once = () => { if (started) return; if (!document.getElementById('nx-case-list')) return; started = true; start(); };
  window.NxCases = { start: once };
  if (!document.querySelector('x-dc') && !document.getElementById('dc-root')) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', once); else once();
  }
})();
