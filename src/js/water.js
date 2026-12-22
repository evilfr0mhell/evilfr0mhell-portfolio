import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
function animateBubbles() {
  document.querySelectorAll('.bubbles circle').forEach((bubble, index) => {
    const radius = Number(bubble.getAttribute('r'));
    const centerX = Number(bubble.getAttribute('cx'));
    const centerY = Number(bubble.getAttribute('cy'));
    const duration = 4.4 + (index % 5) * 0.45;
    const rise = Math.max(15, radius * 1.15);
    const drift = Math.max(3, radius * 0.17) * (index % 2 ? 1 : -1);
    const current = gsap.timeline({ repeat: -1 });
    current
      .fromTo(
        bubble,
        { attr: { cy: centerY + rise * 0.35, r: radius * 0.93 }, opacity: 0 },
        { attr: { cy: centerY - rise, r: radius * 1.06 }, duration, ease: 'sine.inOut' },
        0,
      )
      .fromTo(
        bubble,
        { attr: { cx: centerX } },
        { attr: { cx: centerX + drift }, duration: duration * 0.48, ease: 'sine.inOut' },
        0,
      )
      .to(
        bubble,
        { attr: { cx: centerX - drift * 0.65 }, duration: duration * 0.52, ease: 'sine.inOut' },
        duration * 0.48,
      )
      .to(bubble, { opacity: 0.9, duration: duration * 0.27 }, 0)
      .to(bubble, { opacity: 0, duration: duration * 0.28 }, duration * 0.72);
    current.progress(((index * 3) % 11) / 11);
  });
}

export function animateWater() {
  const falling = document.querySelector('.falling');
  animateBubbles();
  const water = document.querySelector('.ground');
  const diveRipple = gsap
    .timeline({ paused: true })
    .fromTo(
      '.water-ripples i',
      { opacity: 0.47, scaleX: 0.12, scaleY: 0.23 },
      {
        opacity: 0,
        scaleX: 1,
        scaleY: 1,
        duration: 1.7,
        stagger: 0.21,
        immediateRender: false,
        ease: 'power2.out',
      },
    );
  ScrollTrigger.create({
    trigger: water,
    start: 'top 88%',
    once: true,
    onEnter: () => {
      if (!falling.matches('[aria-pressed="true"]')) diveRipple?.restart();
    },
  });
  gsap.fromTo(
    '.water-light',
    { opacity: 0.46 },
    {
      opacity: 1,
      ease: 'none',
      scrollTrigger: { trigger: water, start: 'top 88%', end: 'top 20%', scrub: 0.75 },
    },
  );

  gsap.to('.jug-return', {
    xPercent: -7,
    yPercent: -38,
    rotation: -7,
    transformOrigin: '50% 70%',
    duration: 4.4,
    repeat: -1,
    yoyo: true,
    ease: 'sine.inOut',
  });
  return diveRipple;
}

export function enableWaterInteractions() {
  const water = document.querySelector('.ground');
  const dialog = document.querySelector('.work-dialog');
  const beam = water.querySelector('.water-beam');
  const beamX = gsap.quickTo(beam, 'x', { duration: 0.62, ease: 'power2.out' });
  const beamY = gsap.quickTo(beam, 'y', { duration: 0.62, ease: 'power2.out' });
  const beamOpacity = gsap.quickTo(beam, 'opacity', { duration: 0.58, ease: 'sine.out' });
  const bubbleFields = Array.from(water.querySelectorAll('.bubbles'), (svg) => ({
    svg,
    bubbles: Array.from(svg.querySelectorAll('circle'), (bubble) => ({
      bubble,
      pushX: gsap.quickTo(bubble, 'x', { duration: 0.56, ease: 'power2.out' }),
      pushY: gsap.quickTo(bubble, 'y', { duration: 0.56, ease: 'power2.out' }),
    })),
  }));
  let pointer;
  let frame = 0;
  let beamActive = false;

  function moveBubbles() {
    frame = 0;
    const rect = water.getBoundingClientRect();
    const x = pointer.clientX - rect.left;
    const y = pointer.clientY - rect.top;
    if (!beamActive) {
      beamX(x, x);
      beamY(y, y);
      beamOpacity(1);
      beamActive = true;
    } else {
      beamX(x);
      beamY(y);
    }
    for (const { svg, bubbles } of bubbleFields) {
      if (!svg.getClientRects().length) continue;
      const matrix = svg.getScreenCTM();
      if (!matrix) continue;
      for (const { bubble, pushX, pushY } of bubbles) {
        const center = new DOMPoint(bubble.cx.baseVal.value, bubble.cy.baseVal.value).matrixTransform(matrix);
        const dx = center.x - pointer.clientX;
        const dy = center.y - pointer.clientY;
        const distance = Math.hypot(dx, dy);
        const reach = 96;
        const force = Math.max(0, 1 - distance / reach) ** 2 * 38;
        pushX(((distance ? dx / distance : 1) * force) / matrix.a);
        pushY(((distance ? dy / distance : 0) * force) / matrix.d);
      }
    }
  }

  function trackPointer(event) {
    if (event.pointerType !== 'mouse') return;
    pointer = event;
    if (!frame) frame = requestAnimationFrame(moveBubbles);
  }

  function resetBubbles() {
    cancelAnimationFrame(frame);
    frame = 0;
    beamActive = false;
    beamOpacity(0);
    for (const { bubbles } of bubbleFields) {
      for (const { pushX, pushY } of bubbles) {
        pushX(0);
        pushY(0);
      }
    }
  }

  const bursts = new Set();
  const bubbleReturns = new Map();

  function popBubble(event) {
    if (event.button !== 0 || event.target.closest('button, a')) return;
    let hit;
    let closest = Infinity;
    for (const { svg, bubbles } of bubbleFields) {
      const matrix = svg.getScreenCTM();
      if (!svg.getClientRects().length || !matrix) continue;
      for (const { bubble } of bubbles) {
        if (bubble.style.visibility === 'hidden' || Number(bubble.style.opacity) < 0.18) continue;
        const bounds = bubble.getBoundingClientRect();
        const distance = Math.hypot(
          event.clientX - bounds.x - bounds.width / 2,
          event.clientY - bounds.y - bounds.height / 2,
        );
        const origin = new DOMPoint(bubble.cx.baseVal.value, bubble.cy.baseVal.value).matrixTransform(matrix);
        const hitDistance = Math.min(
          distance,
          Math.hypot(event.clientX - origin.x, event.clientY - origin.y),
        );
        if (hitDistance > Math.max(12, bounds.width / 2 + 5) || hitDistance >= closest) continue;
        closest = hitDistance;
        hit = {
          bubble,
          svg,
          center: new DOMPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2).matrixTransform(
            matrix.inverse(),
          ),
        };
      }
    }
    if (!hit) return;

    const { bubble, svg, center } = hit;
    const ring = document.createElementNS(svg.namespaceURI, 'circle');
    const radius = bubble.r.baseVal.value;
    ring.setAttribute('cx', center.x);
    ring.setAttribute('cy', center.y);
    ring.setAttribute('r', radius * 0.78);
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', '#858585');
    ring.setAttribute('stroke-width', '1.4');
    svg.append(ring);
    bursts.add(ring);
    bubble.style.visibility = 'hidden';

    gsap.to(ring, {
      attr: { r: radius * 1.65 },
      opacity: 0,
      duration: 0.38,
      ease: 'power2.out',
      onComplete: () => {
        ring.remove();
        bursts.delete(ring);
      },
    });
    bubbleReturns.set(
      bubble,
      window.setTimeout(() => {
        bubble.style.removeProperty('visibility');
        bubbleReturns.delete(bubble);
      }, 1650),
    );
  }

  water.addEventListener('click', popBubble);
  dialog.addEventListener('close', resetBubbles);
  water.addEventListener('pointermove', trackPointer);
  water.addEventListener('pointerleave', resetBubbles);
  return () => {
    water.removeEventListener('click', popBubble);
    for (const ring of bursts) ring.remove();
    for (const [bubble, restore] of bubbleReturns) {
      window.clearTimeout(restore);
      bubble.style.removeProperty('visibility');
    }
    dialog.removeEventListener('close', resetBubbles);
    water.removeEventListener('pointermove', trackPointer);
    water.removeEventListener('pointerleave', resetBubbles);
    cancelAnimationFrame(frame);
  };
}
