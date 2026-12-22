import gsap from 'gsap';
import { motionEnabled } from './motion.js';
import { initMobileGallery } from './mobile-gallery.js';

export function initGallery() {
  const mobile = matchMedia('(width < 48rem)');
  const track = document.querySelector('.work-track');
  const dialog = document.querySelector('.work-dialog');
  const preview = document.querySelector('#preview');
  const previewStatus = document.querySelector('#preview-status');
  const previewDescription = document.querySelector('#preview-description');
  const previewPosition = document.querySelector('#preview-position');
  let desktopOffset = 0;
  let previewIndex = 0;
  let mobileGallery;
  let descriptions;
  let descriptionRequest;

  const gallery = track.closest('.gallery');
  const errorMessage = dialog.querySelector('.preview-error');
  const cards = Array.from(track.querySelectorAll('.work-card'));
  const artwork = cards.map((card) => {
    const link = card.querySelector('.work-link');
    const title = link.querySelector('img').alt;
    link.setAttribute('aria-label', 'Открыть работу «' + title + '»');
    link.setAttribute('aria-haspopup', 'dialog');
    return { link, title };
  });
  let opener;

  async function fetchDescriptions() {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}work-descriptions.json`, {
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data || !artwork.every(({ link }) => typeof data[link.dataset.work] === 'string')) {
        throw new Error('Invalid work descriptions');
      }
      descriptions = data;
    } catch {
      descriptions = undefined;
    }
  }

  function updateDescription() {
    const key = artwork[previewIndex].link.dataset.work;
    const description = descriptions?.[key] ?? '';
    previewDescription.textContent = description;
    previewDescription.hidden = !description;
  }

  function loadDescriptions() {
    if (descriptions || descriptionRequest) return;
    descriptionRequest = fetchDescriptions().finally(() => {
      descriptionRequest = undefined;
      if (dialog.open) updateDescription();
    });
  }

  function updatePreview(index) {
    previewIndex = (index + artwork.length) % artwork.length;
    const { link, title } = artwork[previewIndex];
    errorMessage.hidden = true;
    preview.hidden = false;
    preview.alt = title;
    preview.src = link.href;
    previewStatus.textContent = title;
    previewPosition.textContent = previewIndex + 1 + ' / ' + artwork.length;
    updateDescription();
  }

  preview.addEventListener('error', () => {
    preview.hidden = true;
    errorMessage.hidden = false;
  });
  function showWork(link) {
    if (dialog.open) return;
    opener = link;
    updatePreview(artwork.findIndex((work) => work.link === link));
    dialog.showModal();
    loadDescriptions();
    if (motionEnabled()) {
      gsap.fromTo(
        dialog,
        { opacity: 0, scale: 0.96 },
        { opacity: 1, scale: 1, duration: 0.22, clearProps: 'opacity,transform', overwrite: true },
      );
    }
  }

  dialog.querySelector('.preview-previous').addEventListener('click', () => updatePreview(previewIndex - 1));
  dialog.querySelector('.preview-next').addEventListener('click', () => updatePreview(previewIndex + 1));
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    updatePreview(previewIndex + (event.key === 'ArrowRight' ? 1 : -1));
  });

  let swipeStart;
  preview.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') swipeStart = { x: event.clientX, y: event.clientY };
  });
  preview.addEventListener('pointerup', (event) => {
    if (!swipeStart) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = undefined;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      updatePreview(previewIndex + (dx < 0 ? 1 : -1));
    }
  });
  preview.addEventListener('pointercancel', () => {
    swipeStart = undefined;
  });
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    swipeStart = undefined;
    const focusTarget = opener?.isConnected ? opener : track.querySelector('.work-link');
    focusTarget?.focus({ preventScroll: true });
  });
  track.addEventListener('click', (event) => {
    const link = event.target.closest('.work-link') ?? mobileGallery?.linkForCopy(event.target);
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    showWork(link);
  });

  const pendingSteps = [];
  let galleryMotion;

  function burstSpeed() {
    return Math.min(5, 2 + pendingSteps.length * 0.9);
  }

  function advance(step) {
    desktopOffset = (desktopOffset + step + cards.length) % cards.length;
  }

  function requestStep(step) {
    if (mobile.matches) return;
    if (!galleryMotion) {
      advance(step);
      renderGallery(step);
      return;
    }

    pendingSteps.push(step);
    gsap.to(galleryMotion, {
      timeScale: burstSpeed(),
      duration: 0.1,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }

  function finishStep(exit) {
    exit.remove();
    gsap.killTweensOf(galleryMotion);
    galleryMotion = null;
    if (!pendingSteps.length) return;
    const step = pendingSteps.shift();
    advance(step);
    renderGallery(step, true);
  }

  function renderGallery(step, continuing = false) {
    const next = mobile.matches
      ? cards
      : [-1, 0, 1].map((position) => cards[(desktopOffset + position + cards.length) % cards.length]);

    if (!step || !motionEnabled() || mobile.matches) {
      track.replaceChildren(...next);
      return;
    }

    const before = new Map(Array.from(track.children, (card) => [card, card.getBoundingClientRect()]));
    const leaving = Array.from(before.keys()).find((card) => !next.includes(card));
    const leavingBox = before.get(leaving);
    const trackBox = track.getBoundingClientRect();
    const exit = leaving.cloneNode(true);
    exit.classList.add('gallery-exit');
    exit.setAttribute('aria-hidden', 'true');
    exit.inert = true;
    exit.querySelector('.work-link').removeAttribute('href');
    Object.assign(exit.style, {
      left: leavingBox.left - trackBox.left + 'px',
      top: leavingBox.top - trackBox.top + 'px',
      width: leavingBox.width + 'px',
    });

    track.replaceChildren(...next);
    track.append(exit);

    const forward = step < 0;
    galleryMotion = gsap.timeline({
      defaults: { duration: 0.51, ease: continuing ? 'sine.inOut' : 'power2.inOut' },
      onComplete: () => finishStep(exit),
    });
    if (continuing) galleryMotion.timeScale(burstSpeed());
    next.forEach((card) => {
      const now = card.getBoundingClientRect();
      const old = before.get(card);
      const from = old
        ? { x: old.left - now.left, y: old.top - now.top }
        : { x: forward ? 0 : now.width, y: forward ? -now.height : 0 };
      galleryMotion.fromTo(card, from, { x: 0, y: 0, clearProps: 'transform' }, 0);
    });
    galleryMotion.to(
      exit,
      {
        x: forward ? leavingBox.width : 0,
        y: forward ? 0 : -leavingBox.height,
      },
      0,
    );
  }

  gallery.querySelector('.arrow-up').addEventListener('click', () => requestStep(1));
  gallery.querySelector('.arrow-right').addEventListener('click', () => requestStep(-1));
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  function setLayout() {
    const focused = document.activeElement;
    if (galleryMotion) {
      gsap.killTweensOf(galleryMotion);
      galleryMotion.kill();
      galleryMotion = null;
      gsap.set(cards, { clearProps: 'transform' });
      pendingSteps.forEach(advance);
      pendingSteps.length = 0;
    }
    if (!mobile.matches && dialog.open && opener) {
      desktopOffset = (artwork.findIndex((work) => work.link === opener) + 1) % cards.length;
    }
    mobileGallery?.destroy();
    renderGallery();
    mobileGallery = mobile.matches ? initMobileGallery(track, cards) : null;
    if (track.contains(focused)) focused.focus({ preventScroll: true });
    else if (focused?.matches('.work-link, .gallery-arrow'))
      track.querySelector('.work-link')?.focus({ preventScroll: true });
    gallery.querySelectorAll('.gallery-arrow').forEach((button) => {
      button.hidden = mobile.matches;
    });
  }
  gallery.classList.add('is-ready');
  mobile.addEventListener('change', setLayout);
  setLayout();
  return () => {
    if (galleryMotion) setLayout();
    mobileGallery?.settle();
  };
}
