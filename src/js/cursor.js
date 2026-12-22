import { createCursorTrail } from './cursor-trail.js';
import { motionEnabled } from './motion.js';

export function initPortfolioCursor() {
  const site = document.querySelector('.site');
  const overlay = document.querySelector('.portfolio-cursor');
  const head = overlay.querySelector('.cursor-head');
  const trail = createCursorTrail(overlay.querySelector('canvas'));
  if (!trail) return;

  const water = site.querySelector('.ground');
  const wave = site.querySelector('.wave');
  const surface = wave.querySelector('path');
  const dialog = document.querySelector('.work-dialog');
  const enabled = matchMedia(
    '(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)',
  );
  const interactive = 'a[href], button:enabled, [role="button"], input, select, textarea';
  let pointer;
  let previous;
  let needsUpdate = false;
  let frame = 0;

  function isUnderwater(x, y) {
    if (y >= water.getBoundingClientRect().top) return true;
    const bounds = wave.getBoundingClientRect();
    if (y < bounds.top || !bounds.width || !bounds.height) return false;
    const view = wave.viewBox.baseVal;
    const localX = view.x + ((x - bounds.left) * view.width) / bounds.width;
    const localY = view.y + ((y - bounds.top) * view.height) / bounds.height;
    return surface.isPointInFill(new DOMPoint(localX, localY));
  }

  function hide() {
    previous = undefined;
    site.classList.remove('has-portfolio-cursor');
    overlay.classList.remove('is-visible', 'is-interactive', 'is-pressed');
  }

  function moveHead(now) {
    const { x, y, pressed } = pointer;
    const target = document.elementFromPoint(x, y);
    if (!motionEnabled() || !enabled.matches || dialog.open || !site.contains(target)) {
      hide();
      return;
    }

    const underwater = isUnderwater(x, y);
    head.style.transform = 'translate3d(' + x + 'px, ' + y + 'px, 0)';
    overlay.classList.toggle('is-underwater', underwater);
    overlay.classList.toggle('is-interactive', !!target.closest(interactive));
    overlay.classList.toggle('is-pressed', pressed);
    overlay.classList.add('is-visible');
    site.classList.add('has-portfolio-cursor');

    if (previous && previous.underwater !== underwater) {
      trail.cross(x, y, underwater, now);
    }
    const dx = previous ? x - previous.x : 0;
    const dy = previous ? y - previous.y : 0;
    const distance = Math.hypot(dx, dy);
    if (distance >= 4) trail.emit(x, y, dx, dy, underwater, now);
    if (distance >= 4 || !previous || previous.underwater !== underwater) {
      previous = { x, y, underwater };
    }
  }

  function render(now) {
    frame = 0;
    if (pointer && needsUpdate) {
      needsUpdate = false;
      moveHead(now);
    }
    if (trail.draw(now)) frame = requestAnimationFrame(render);
  }

  function schedule() {
    if (!pointer || !motionEnabled() || !enabled.matches) return;
    needsUpdate = true;
    if (!frame) frame = requestAnimationFrame(render);
  }

  function follow(event) {
    if (event.pointerType !== 'mouse' || !enabled.matches || !motionEnabled()) return;
    pointer = { x: event.clientX, y: event.clientY, pressed: !!(event.buttons & 1) };
    schedule();
  }

  function reset() {
    pointer = undefined;
    needsUpdate = false;
    hide();
    trail.clear();
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function resize() {
    if (!enabled.matches) return;
    trail.resize();
    schedule();
  }

  document.addEventListener('pointermove', follow, { passive: true });
  document.addEventListener('pointerdown', follow, { passive: true });
  document.addEventListener('pointerup', follow, { passive: true });
  document.documentElement.addEventListener('pointerleave', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  enabled.addEventListener('change', () => {
    reset();
    resize();
  });
  new MutationObserver(reset).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  resize();
  return reset;
}
