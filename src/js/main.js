import gsap from 'gsap';
import { initPortfolioCursor } from './cursor.js';
import { initDive } from './dive.js';
import { initGallery } from './gallery.js';
import { initMotion } from './motion.js';
import { animateSky } from './sky.js';
import { animateWater, enableWaterInteractions } from './water.js';

gsap.globalTimeline.timeScale(0.82);
const settleGallery = initGallery();
const animateDive = initDive();
const resetCursor = initPortfolioCursor();
let scene;

initMotion((enabled) => {
  scene?.revert();
  resetCursor?.();
  if (!enabled) {
    settleGallery();
    return;
  }
  scene = gsap.context(() => {
    const resetSky = animateSky();
    const resetWater = enableWaterInteractions();
    const resetDive = animateDive(animateWater());
    return () => {
      resetSky();
      resetWater();
      resetDive();
    };
  });
});
