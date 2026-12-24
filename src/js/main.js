import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const theme = document.querySelector('#theme');
const root = document.documentElement;
function readTheme() {
  try {
    return localStorage.getItem('nikita-simple-theme');
  } catch {
    return 'light';
  }
}

function setTheme(dark) {
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', String(dark));
}

setTheme(readTheme() === 'dark');
theme.hidden = false;
theme.addEventListener('click', () => {
  setTheme(root.dataset.theme !== 'dark');
  try {
    localStorage.setItem('nikita-simple-theme', root.dataset.theme);
  } catch {
    return;
  }
});

const filters = document.querySelector('#filters');
const cards = document.querySelectorAll('#gallery article');
const filterStatus = document.querySelector('#filter-status');
filters.hidden = false;
filters.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button || button.getAttribute('aria-pressed') === 'true') return;

  const category = button.dataset.filter;
  for (const filter of filters.querySelectorAll('button')) {
    filter.setAttribute('aria-pressed', String(filter === button));
  }
  for (const card of cards) {
    card.hidden = category !== 'all' && card.dataset.category !== category;
  }
  const visibleCards = document.querySelectorAll('#gallery article:not([hidden])');
  filterStatus.textContent = `Показано работ: ${visibleCards.length}`;
  gsap.killTweensOf(cards);
  gsap.set(cards, { clearProps: 'opacity,transform' });
  if (visibleCards.length && !reducedMotion.matches) {
    gsap.from(visibleCards, { opacity: 0.6, y: 14, duration: 0.38, stagger: 0.06, clearProps: 'opacity,transform' });
  }
  ScrollTrigger.refresh();
});

gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  gsap.from('#intro h1, #intro p, #intro .cta', {
    opacity: 0.5, y: 24, duration: 0.65, stagger: 0.09, ease: 'power2.out', clearProps: 'opacity,transform',
  });

  for (const section of ['#works', '#contacts']) {
    gsap.from(`${section} h2, ${section} #filters, ${section} address`, {
      opacity: 0.55, y: 18, duration: 0.55, stagger: 0.08, immediateRender: false,
      scrollTrigger: { trigger: section, start: 'top 90%', once: true },
      clearProps: 'opacity,transform',
    });
  }
});

const dialog = document.querySelector('#preview');
const previewTitle = document.querySelector('#preview-title');
const previewImage = document.querySelector('#preview-image');
const previewDescription = document.querySelector('#preview-description');
let descriptions;
let opener;
let closing = false;

async function loadDescriptions() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}work-descriptions.json`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json() ?? {};
  } catch {
    return {};
  }
}

document.querySelector('#gallery').addEventListener('click', async (event) => {
  const link = event.target.closest('.work');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (dialog.open) return;

  opener = link;
  const title = link.querySelector('h3');
  previewTitle.textContent = title.textContent;
  previewImage.alt = link.querySelector('img').alt;
  previewImage.src = link.href;
  previewDescription.textContent = '';
  dialog.showModal();
  if (!reducedMotion.matches) {
    gsap.from(dialog, { opacity: 0.4, y: 20, scale: 0.98, duration: 0.4, ease: 'power2.out', clearProps: 'opacity,transform' });
  }

  if (!descriptions) descriptions = loadDescriptions();
  const data = await descriptions;
  if (dialog.open && opener === link) previewDescription.textContent = data[title.id] ?? '';
});

function closePreview() {
  if (closing) return;
  closing = true;
  const finish = () => {
    dialog.close();
    gsap.set(dialog, { clearProps: 'opacity,transform' });
    opener.focus();
    closing = false;
  };
  if (reducedMotion.matches) {
    gsap.killTweensOf(dialog);
    finish();
  } else {
    gsap.to(dialog, { opacity: 0, y: 12, scale: 0.98, duration: 0.22, overwrite: true, onComplete: finish });
  }
}

document.querySelector('#close').addEventListener('click', closePreview);
dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closePreview();
});
