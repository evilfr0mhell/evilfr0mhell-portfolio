import gsap from 'gsap';

function animateGreeting() {
  const typed = document.querySelector('#typed');
  const greeting = document.querySelector('.greeting-visual');
  const staticMessage = typed.textContent;
  const intro = gsap.timeline({ repeat: -1 });
  let time = 0;
  ['Привет,', 'нужен', 'Дизайнер?'].forEach((word, index) => {
    const emphasized = index === 2;
    for (let count = 1; count <= word.length; count += 1) {
      intro.call(
        () => {
          greeting.classList.toggle('greeting-emphasis', emphasized);
          typed.textContent = word.slice(0, count);
          const weight = emphasized ? ((count - 1) / (word.length - 1)) * 0.035 : 0;
          typed.style.setProperty('--letter-weight', weight.toFixed(4) + 'em');
        },
        [],
        time,
      );
      time += 0.115;
    }
    time += emphasized ? 1.65 : 0.68;
  });
  intro.call(() => {}, [], time);
  typed.textContent = 'П';
  gsap.to('.cursor', { opacity: 0, duration: 0.48, repeat: -1, yoyo: true, ease: 'steps(1)' });
  return () => {
    typed.textContent = staticMessage;
    typed.style.removeProperty('--letter-weight');
    greeting.classList.remove('greeting-emphasis');
  };
}

function selectStar(event) {
  const choices = Array.from(event.currentTarget.querySelectorAll('.star')).filter(
    (star) => star.getClientRects().length,
  );
  const index = choices.indexOf(event.target);
  const steps = { ArrowLeft: -1, ArrowRight: 1, Home: -index, End: choices.length - 1 - index };
  if (index < 0 || !Object.hasOwn(steps, event.key)) return;
  event.preventDefault();
  choices[(index + steps[event.key] + choices.length) % choices.length].focus();
}

export function animateSky() {
  const resetGreeting = animateGreeting();
  const moon = document.querySelector('.moon');
  const stars = document.querySelector('.stars');
  let moonTurn = 0;

  function turnMoon() {
    moonTurn += 125;
    gsap.to(moon, { '--moon-turn': moonTurn + 'deg', duration: 0.27, ease: 'power3.out', overwrite: 'auto' });
  }

  function flashStar(event) {
    const spark = event.target.closest('.star')?.querySelector('.star-spark');
    if (!spark) return;
    gsap.fromTo(
      spark,
      { scale: 1.85, rotation: 30, filter: 'drop-shadow(0 0 5px #ffcf6d)' },
      {
        scale: 1,
        rotation: 0,
        filter: 'drop-shadow(0 0 0 transparent)',
        duration: 0.55,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform,filter',
      },
    );
  }

  moon.addEventListener('click', turnMoon);
  stars.addEventListener('click', flashStar);
  const buttons = Array.from(stars.querySelectorAll('.star'));
  function setEnabled(value) {
    moon.disabled = !value;
    for (const button of buttons) button.disabled = !value;
  }
  setEnabled(true);
  stars.addEventListener('keydown', selectStar);
  gsap.to('.moon-shape', { rotation: '-=25', duration: 1.7, repeat: -1, yoyo: true, ease: 'sine.inOut' });
  gsap.to('.star-core', {
    scale: (index) => (index % 3 === 0 ? 0.58 : 0.76),
    opacity: 0.42,
    duration: 0.85,
    stagger: { each: 0.16, repeat: -1, yoyo: true },
    ease: 'sine.inOut',
  });
  return () => {
    resetGreeting();
    setEnabled(false);
    stars.removeEventListener('keydown', selectStar);
    gsap.killTweensOf([moon, ...stars.querySelectorAll('.star-spark')]);
    gsap.set('.star-spark', { clearProps: 'transform,filter' });
    moon.removeEventListener('click', turnMoon);
    moon.style.removeProperty('--moon-turn');
    stars.removeEventListener('click', flashStar);
  };
}
