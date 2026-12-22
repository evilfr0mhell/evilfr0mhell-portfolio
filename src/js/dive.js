import gsap from 'gsap';
import { motionEnabled } from './motion.js';

export function initDive() {
  const falling = document.querySelector('.falling');
  const figure = falling.querySelector('.figure');
  const figureWindow = falling.querySelector('.figure-window');
  const splashBody = falling.querySelector('.splash-body');
  const hints = Array.from(falling.querySelectorAll('.hint'));
  let fallMotion;
  let idle;
  let splashPulse;
  let diveRipple;
  let held;
  let carried = false;
  const mask = falling.querySelector('.figure-mask');

  function figureState() {
    const shape = getComputedStyle(figure);
    return {
      y: shape.transform === 'none' ? 0 : new DOMMatrixReadOnly(shape.transform).m42,
      crop: shape.getPropertyValue('--figure-crop').trim() || '44%',
    };
  }

  const biography = document.querySelector('.bio');
  function alignFigureWithBiography() {
    const feetAtRest = falling.getBoundingClientRect().top + figure.offsetTop + figure.offsetHeight;
    const lastLine = biography.getBoundingClientRect().bottom;
    falling.style.setProperty('--drop', Math.max(0, lastLine - feetAtRest) + 'px');
  }

  const figureLayout = new ResizeObserver(alignFigureWithBiography);
  [falling, figure, biography].forEach((element) => figureLayout.observe(element));

  falling.disabled = false;
  const submerged = () => falling.getAttribute('aria-pressed') === 'true';
  function changeDepth() {
    const active = submerged();
    const start = figureState();
    fallMotion?.kill();
    gsap.set(figure, { clearProps: '--figure-y,--figure-crop' });
    if (active && idle) {
      idle.pause();
      gsap.to(figureWindow, { xPercent: 0, yPercent: 0, rotation: 0, duration: 0.3, ease: 'sine.out' });
    }
    falling.setAttribute('aria-pressed', String(!active));
    falling.setAttribute('aria-label', active ? 'Запустить падение фигуры' : 'Вернуть фигуру');
    if (falling.classList.contains('is-carried')) {
      gsap.to(mask, {
        x: 0, y: 0, rotation: 0, overwrite: true,
        duration: motionEnabled() ? 0.48 : 0, ease: 'power2.inOut',
        onComplete: () => falling.classList.remove('is-carried'),
      });
    }
    if (!motionEnabled()) return;
    const end = figureState();
    fallMotion = gsap.timeline({
      onComplete: () => {
        gsap.set(figure, { clearProps: '--figure-y,--figure-crop' });
        if (!active && motionEnabled()) idle?.restart();
      },
    });
    fallMotion.fromTo(
      figure,
      { '--figure-y': start.y + 'px' },
      {
        '--figure-y': end.y + 'px',
        duration: active ? 0.48 : 0.62,
        ease: active ? 'power2.inOut' : 'power2.in',
      },
      0,
    );
    fallMotion.fromTo(
      figure,
      { '--figure-crop': start.crop },
      {
        '--figure-crop': end.crop,
        duration: active ? 0.26 : 0.3,
        ease: 'power1.inOut',
      },
      active ? 0.12 : 0.23,
    );
    if (!active) {
      splashPulse?.restart();
      diveRipple?.restart();
    }
  }

  falling.addEventListener('click', (event) => {
    if (carried && event.detail) return;
    changeDepth();
  });

  function followPointer(_, delta) {
    if (!held || !carried) return;
    const { x, y, startX, startY, scroll } = held;
    const edge = Math.min(90, innerHeight * 0.14);
    const speed = Math.max(0, y - innerHeight + edge) - Math.max(0, edge - y);
    if (speed) window.scrollBy({ top: speed * Math.min(delta, 40) / 110, behavior: 'instant' });
    const dt = Math.min(delta, 40) / 1000;
    held.spin += (x - held.lastX) * 55 / figure.offsetWidth;
    held.lastX = x;
    held.spin += (-88 * held.angle - 10 * held.spin) * dt;
    held.angle = motionEnabled() ? gsap.utils.clamp(-13, 13, held.angle + held.spin * dt) : 0;
    gsap.set(mask, { x: x - startX, y: y - startY + scrollY - scroll, rotation: held.angle });
  }

  falling.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || held) return;
    carried = false;
    held = { id: event.pointerId, startX: event.clientX, startY: event.clientY, scroll: scrollY };
    falling.setPointerCapture(event.pointerId);
  });
  falling.addEventListener('pointermove', (event) => {
    if (event.pointerId !== held?.id) return;
    held.x = event.clientX;
    held.y = event.clientY;
    if (carried || Math.hypot(held.x - held.startX, held.y - held.startY) < 6) return;
    carried = true;
    const depth = figureState().y;
    fallMotion?.kill();
    idle?.pause();
    gsap.killTweensOf(mask);
    falling.setAttribute('aria-pressed', 'true');
    falling.setAttribute('aria-label', 'Вернуть фигуру');
    gsap.set(figure, { clearProps: '--figure-y,--figure-crop' });
    const dx = gsap.getProperty(mask, 'x');
    const dy = gsap.getProperty(mask, 'y') + depth - figureState().y;
    const rect = falling.getBoundingClientRect();
    const originX = held.startX - rect.left - dx;
    const originY = held.startY - rect.top - dy;
    held.lastX = held.startX;
    held.angle = gsap.getProperty(mask, 'rotation');
    held.spin = 0;
    held.startX -= dx;
    held.startY -= dy;
    gsap.set(mask, { transformOrigin: `${originX}px ${originY}px`, x: dx, y: dy });
    falling.classList.add('is-carried');
    gsap.ticker.add(followPointer);
  });
  function release(event) {
    if (!held || (event.pointerId != null && event.pointerId !== held.id)) return;
    gsap.ticker.remove(followPointer);
    if (!carried) {
      held = null;
      return;
    }
    const { x, y, startX, startY, scroll } = held;
    held = null;
    gsap.set(mask, { x: x - startX, y: y - startY + scrollY - scroll });
    gsap.to(mask, {
      rotation: 0, duration: motionEnabled() ? 1.1 : 0, ease: 'elastic.out(1,0.55)',
    });
    idle?.play();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    falling.addEventListener(type, release);
  }
  window.addEventListener('blur', release);

  return function animateDive(ripple) {
    diveRipple = ripple;
    idle = gsap
      .timeline({ paused: true, repeat: -1, defaults: { ease: 'sine.inOut' } })
      .to(figureWindow, { xPercent: -4, yPercent: 4, rotation: -3, duration: 0.72 })
      .to(figureWindow, { xPercent: 4, yPercent: -1, rotation: 3, duration: 1.15 })
      .to(figureWindow, { xPercent: 0, yPercent: 0, rotation: 0, duration: 0.72 });
    if (submerged()) idle.play();

    splashPulse = gsap.to(splashBody, {
      scaleX: 1.045,
      scaleY: 0.9,
      duration: 0.68,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
    gsap.to(hints, { opacity: 0.24, duration: 0.58, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    return () => {
      fallMotion?.kill();
      gsap.killTweensOf(mask, 'rotation');
      gsap.set(mask, { rotation: 0 });
      fallMotion = undefined;
      gsap.killTweensOf(figureWindow);
      gsap.set(figure, { clearProps: '--figure-y,--figure-crop' });
      gsap.set(figureWindow, { clearProps: 'transform' });
      idle = undefined;
      splashPulse = undefined;
      diveRipple = undefined;
    };
  };
}
