(() => {
  'use strict';
  const root = document.querySelector('.promo-slider');
  if (!root) return;
  const track = root.querySelector('.promo-track');
  const slides = [...track.children];
  const controls = root.querySelector('.promo-controls');
  const targets = [...controls.querySelectorAll('[data-slide]')];
  const toggle = controls.querySelector('.promo-toggle');
  const live = root.querySelector('[aria-live]');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const interval = Number(root.dataset.interval) || 5000;
  let current = 0;
  let paused = motion.matches;
  let timer;
  let touch = null;
  let hoveringButton = false;

  function schedule() {
    clearTimeout(timer);
    if (paused || document.hidden || touch || hoveringButton ||
        track.contains(document.activeElement) || document.querySelector('dialog[open]')) return;
    timer = setTimeout(() => show(current + 1), interval);
  }

  function show(index, manual = false) {
    const next = (index + slides.length) % slides.length;
    if (next !== current) {
      if (track.contains(document.activeElement)) targets[next].focus({preventScroll:true});
      current = next;
      track.style.transform = 'translateX(' + (-100 * current) + '%)';
      slides.forEach((slide, i) => {
        slide.toggleAttribute('inert', i !== current);
        if (i === current) slide.removeAttribute('aria-hidden');
        else slide.setAttribute('aria-hidden','true');
        targets[i].setAttribute('aria-pressed', String(i === current));
      });
      if (manual) live.textContent = slides[current].getAttribute('aria-label');
    }
    schedule();
  }

  function setPaused(value) {
    paused = value;
    toggle.toggleAttribute('data-stopped', paused);
    toggle.setAttribute('aria-label', paused ? '배너 자동 재생' : '자동 재생 일시정지');
    schedule();
  }

  targets.forEach((button, i) => button.addEventListener('click', () => show(i, true)));
  toggle.addEventListener('click', () => setPaused(!paused));
  root.addEventListener('keydown', e => {
    if (!['ArrowRight','ArrowLeft'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    show(current + (e.key === 'ArrowRight' ? 1 : -1), true);
    targets[current].focus({preventScroll:true});
  });
  track.addEventListener('focusin', schedule);
  track.addEventListener('focusout', () => requestAnimationFrame(schedule));
  track.querySelectorAll('button').forEach(button => {
    button.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      hoveringButton = true;
      schedule();
    });
    button.addEventListener('pointerleave', () => {hoveringButton = false; schedule()});
  });
  track.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 && !e.target.closest('button,a') ? e.touches[0] : null;
    schedule();
  }, {passive:true});
  track.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.35) show(current + (dx < 0 ? 1 : -1), true);
    else schedule();
  }, {passive:true});
  track.addEventListener('touchcancel', () => {touch = null; schedule()}, {passive:true});
  document.addEventListener('visibilitychange', schedule);
  const dialogs = new MutationObserver(schedule);
  document.querySelectorAll('dialog').forEach(el => dialogs.observe(el, {attributes:true, attributeFilter:['open']}));
  motion.addEventListener('change', e => setPaused(e.matches));
  window.addEventListener('pagehide', () => clearTimeout(timer));
  window.addEventListener('pageshow', e => { if (e.persisted) schedule(); });
  controls.hidden = false;
  setPaused(paused);
})();
