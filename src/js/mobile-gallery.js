import gsap from 'gsap';
import { motionEnabled } from './motion.js';

export function initMobileGallery(track, cards) {
  const controller = new AbortController();
  const { signal } = controller;
  const position = { step: 0 };
  const wrap = gsap.utils.wrap(-1, cards.length - 1);
  const turn = Math.ceil(cards.length / 2);
  let gesture;
  let dragged = false;
  let snap;
  let wheelTimer;
  let wheelLane;
  let visible = false;
  let resumeAt = 0;
  let speed = 0;
  const preview = document.querySelector('.work-dialog');

  function pauseDrift() {
    speed = 0;
    resumeAt = performance.now() + 1800;
  }

  function drift(_, deltaMs) {
    if (!visible || document.hidden || !motionEnabled() || gesture || wheelLane || snap ||
        preview.open || (track.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) ||
        performance.now() < resumeAt) {
      speed = 0;
      return;
    }
    const dt = Math.min(deltaMs, 64) / 1000;
    speed = Math.min(1, speed + dt / 1.4);
    position.step = (position.step + dt * speed * speed * (3 - 2 * speed) / 14) % cards.length;
    render();
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  observer.observe(track);
  preview.addEventListener('close', pauseDrift, { signal });
  gsap.ticker.add(drift);

  const copies = cards.map((card) => {
    const image = card.querySelector('img').cloneNode();
    image.className = 'work-peek';
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');
    return image;
  });
  track.classList.add('is-snake');
  track.append(...copies);

  const ground = track.closest('.ground');
  const chips = [];
  for (const lower of [false, true]) {
    for (const end of [false, true]) {
      for (let i = 0; i < 3; i++) {
        const chip = document.createElement('i');
        chip.className = 'frame-chip';
        chip.setAttribute('aria-hidden', 'true');
        const edge = (lower ? 42.75 : 0) + (end ? 40 : 0);
        const sign = end ? 1 : -1;
        chip.style.top = `calc(var(--gallery-top) + ${edge + sign * [2.4, 4, 2][i]}cqw)`;
        chip.style[lower ? 'left' : 'right'] = `${1 + i * 4}cqw`;
        chip.style.width = `${[1.6, 2.45, 1.95][i]}cqw`;
        chip.style.setProperty('--phase', `-${chips.length * 1.37}s`);
        chip.style.setProperty('--angle', `${chips.length * 107}deg`);
        ground.append(chip);
        chips.push({ chip, sign, lower, i });
      }
    }
  }
  function scatter(direction) {
    if (!motionEnabled()) return;
    for (const { chip, sign, lower, i } of chips) {
      gsap.killTweensOf(chip);
      gsap.timeline()
        .to(chip, {
          xPercent: (lower ? 1 : -1) * direction * (75 + i * 32),
          yPercent: sign * (110 + i * 55), rotation: sign * (32 + i * 25),
          duration: 0.32 + i * 0.06, ease: 'power2.out',
        })
        .to(chip, { xPercent: 0, yPercent: 0, rotation: 0, duration: 2 + i * 0.4, ease: 'sine.inOut' });
    }
  }
  function resetChips() {
    for (const { chip } of chips) {
      gsap.killTweensOf(chip);
      chip.style.removeProperty('transform');
    }
  }
  const alignFrame = () => {
    const top = track.getBoundingClientRect().top - ground.getBoundingClientRect().top;
    ground.style.setProperty('--gallery-top', `${top}px`);
  };
  const frameObserver = new ResizeObserver(alignFrame);
  frameObserver.observe(track.closest('.intro'));
  frameObserver.observe(track);
  alignFrame();

  function place(item, slot, lower) {
    item.classList.toggle('is-lower', lower);
    item.style.setProperty('--slot', lower ? -slot : slot);
  }

  function render() {
    cards.forEach((card, index) => {
      const top = wrap(index - position.step);
      const bottom = wrap(index - position.step - turn);
      const lower = Math.abs(bottom - 0.5) < Math.abs(top - 0.5);
      place(card, lower ? bottom : top, lower);
      place(copies[index], lower ? top : bottom, !lower);
    });
  }

  function stop() {
    pauseDrift();
    clearTimeout(wheelTimer);
    wheelLane = null;
    snap?.kill();
    snap = null;
  }

  function settle(target = Math.round(position.step)) {
    stop();
    const distance = Math.abs(target - position.step);
    if (!motionEnabled() || distance < 0.001) {
      position.step = target;
      render();
      return;
    }
    snap = gsap.to(position, {
      step: target,
      duration: Math.min(0.42, 0.17 + distance * 0.25),
      ease: 'power2.out',
      onUpdate: render,
      onComplete: () => { snap = null; },
    });
  }

  function laneAt(clientY) {
    const bounds = track.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(track).rowGap);
    return {
      sign: clientY < bounds.top + bounds.height / 2 ? 1 : -1,
      pitch: cards[0].getBoundingClientRect().width + gap,
    };
  }

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0 || gesture) return;
    stop();
    dragged = false;
    gesture = {
      ...laneAt(event.clientY),
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      origin: position.step,
      time: event.timeStamp,
      velocity: 0,
    };
    event.target.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    if (gesture?.id !== event.pointerId) return;
    const dx = gesture.x - event.clientX;
    if (!dragged) {
      const dy = gesture.y - event.clientY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        gesture = null;
        pauseDrift();
        return;
      }
      dragged = true;
      scatter(gesture.sign * Math.sign(dx));
      track.classList.add('is-dragging');
    }
    const next = gesture.origin + gesture.sign * dx / gesture.pitch;
    const elapsed = Math.max(8, event.timeStamp - gesture.time);
    gesture.velocity = (next - position.step) / elapsed;
    gesture.time = event.timeStamp;
    position.step = next;
    render();
  }

  function endDrag(event) {
    if (gesture?.id !== event.pointerId) return;
    const released = event.type === 'pointerup' && event.timeStamp - gesture.time < 90;
    const glide = released ? gsap.utils.clamp(-0.42, 0.42, gesture.velocity * 100) : 0;
    gesture = null;
    track.classList.remove('is-dragging');
    if (!dragged) return pauseDrift();
    settle(Math.round(position.step + glide));
  }

  function scrollRows(event) {
    if (gesture || event.ctrlKey) return;
    const delta = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
    if (!delta || (!event.shiftKey && Math.abs(event.deltaY) >= Math.abs(delta))) return;
    event.preventDefault();
    const lane = wheelLane ?? laneAt(event.clientY);
    if (!wheelLane) scatter(lane.sign * Math.sign(delta));
    stop();
    wheelLane = lane;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? lane.pitch : 1;
    position.step += lane.sign * delta * unit / lane.pitch;
    render();
    wheelTimer = setTimeout(settle, 110);
  }

  track.addEventListener('pointerdown', startDrag, { signal });
  track.addEventListener('pointermove', moveDrag, { signal });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    track.addEventListener(type, endDrag, { signal });
  }
  track.addEventListener('dragstart', (event) => event.preventDefault(), { signal });
  track.addEventListener('wheel', scrollRows, { signal, passive: false });
  track.addEventListener('keydown', (event) => {
    if (gesture || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    settle(Math.round(position.step) + direction);
  }, { signal });
  track.addEventListener('click', (event) => {
    if (!dragged || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    dragged = false;
  }, { signal, capture: true });

  render();
  return {
    settle() {
      resetChips();
      settle();
    },
    linkForCopy(image) {
      return cards[copies.indexOf(image)]?.querySelector('.work-link');
    },
    destroy() {
      chips.forEach(({ chip }) => {
        gsap.killTweensOf(chip);
        chip.remove();
      });
      frameObserver.disconnect();
      ground.style.removeProperty('--gallery-top');
      observer.disconnect();
      gsap.ticker.remove(drift);
      controller.abort();
      stop();
      track.classList.remove('is-snake', 'is-dragging');
      copies.forEach((copy) => copy.remove());
      cards.forEach((card) => {
        card.classList.remove('is-lower');
        card.style.removeProperty('--slot');
      });
    },
  };
}
