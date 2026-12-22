const preference = matchMedia('(prefers-reduced-motion: reduce)');
const storageKey = 'nikita-portfolio:motion';
let paused = false;

export function motionEnabled() {
  return !preference.matches && !paused;
}

export function initMotion(onChange) {
  const button = document.querySelector('.motion-toggle');
  try {
    paused = localStorage.getItem(storageKey) === 'paused';
  } catch {
  }

  function apply() {
    const enabled = motionEnabled();
    document.documentElement.classList.toggle('motion-on', enabled);
    button.hidden = preference.matches;
    const label = enabled ? 'Остановить анимацию' : 'Включить анимацию';
    button.setAttribute('aria-label', label);
    button.title = label;
    onChange(enabled);
  }

  button.addEventListener('click', () => {
    paused = !paused;
    try {
      if (paused) localStorage.setItem(storageKey, 'paused');
      else localStorage.removeItem(storageKey);
    } catch {
    }
    apply();
  });
  preference.addEventListener('change', apply);
  apply();
}
