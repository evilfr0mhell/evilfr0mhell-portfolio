const particleLimit = 100;
const maximumPixelCount = 4_000_000;

export function createCursorTrail(canvas) {
  const context = canvas.getContext('2d');
  if (!context) return null;

  const particles = [];
  let width = 0;
  let height = 0;

  function resize() {
    width = Math.max(1, canvas.clientWidth || window.innerWidth);
    height = Math.max(1, canvas.clientHeight || window.innerHeight);
    const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(maximumPixelCount / (width * height)));
    const pixelWidth = Math.max(1, Math.round(width * scale));
    const pixelHeight = Math.max(1, Math.round(height * scale));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
  }

  function add(particle) {
    if (particles.length === particleLimit) particles.shift();
    particles.push(particle);
  }

  function emit(x, y, dx, dy, underwater, now) {
    const distance = Math.hypot(dx, dy);
    if (distance < 1.5) return;

    const count = Math.min(5, Math.max(1, Math.ceil(distance / 13)));
    const span = Math.min(distance, 65) / distance;
    for (let index = 0; index < count; index += 1) {
      const progress = ((index + 0.6) / count) * span;
      const spread = Math.random() - 0.5;
      const prominent = Math.random() < 0.28;
      add({
        kind: underwater ? 'bubble' : prominent ? 'spark' : 'dust',
        x: x - dx * progress - (dy / distance) * spread * 9,
        y: y - dy * progress + (dx / distance) * spread * 9,
        driftX: spread * 12 - (dx / distance) * 4,
        driftY: underwater ? -14 - Math.random() * 18 : (Math.random() - 0.5) * 9,
        radius: underwater ? 1.3 + Math.random() * 2.8 : 0.8 + Math.random() * (prominent ? 3.1 : 1.1),
        duration: underwater ? 580 + Math.random() * 220 : 280 + Math.random() * 160,
        born: now,
      });
    }
  }

  function cross(x, y, underwater, now) {
    add({ kind: 'ripple', x, y, driftX: 0, driftY: 0, radius: 5, duration: 440, born: now, underwater });
    for (let index = 0; index < 7; index += 1) {
      const angle = (index / 7) * Math.PI * 2;
      const distance = 12 + Math.random() * 15;
      add({
        kind: underwater ? 'bubble' : 'spark',
        x,
        y,
        driftX: Math.cos(angle) * distance,
        driftY: Math.sin(angle) * distance * 0.58 - 9,
        radius: 1.2 + Math.random() * 2.4,
        duration: 400 + Math.random() * 130,
        born: now,
      });
    }
  }

  function paint(particle, progress) {
    const visibility = (1 - progress) ** 1.4;
    const x = particle.x + particle.driftX * progress;
    const y = particle.y + particle.driftY * progress;
    const radius = particle.radius;
    context.beginPath();

    if (particle.kind === 'ripple') {
      const extent = radius + 24 * (1 - (1 - progress) ** 2);
      context.globalAlpha = visibility * 0.62;
      context.strokeStyle = particle.underwater ? '#d9f3ff' : '#586775';
      context.lineWidth = 0.85;
      context.ellipse(x, y, extent, extent * 0.35, 0, 0, Math.PI * 2);
      context.stroke();
      return;
    }

    if (particle.kind === 'bubble') {
      context.globalAlpha = visibility * 0.72;
      context.strokeStyle = '#d7e8f4';
      context.lineWidth = 0.8;
      context.arc(x, y, radius * (1 + progress * 0.2), 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(x - radius * 0.32, y - radius * 0.34, Math.max(0.45, radius * 0.16), 0, Math.PI * 2);
      context.fillStyle = '#f0f8ff';
      context.fill();
      return;
    }

    context.globalAlpha = visibility * 0.72;
    context.fillStyle = particle.kind === 'spark' ? '#17191e' : '#53616a';
    const size = radius * (1 - progress * 0.38);
    if (particle.kind === 'spark') {
      context.moveTo(x, y - size);
      context.quadraticCurveTo(x + size * 0.11, y - size * 0.13, x + size * 0.82, y);
      context.quadraticCurveTo(x + size * 0.11, y + size * 0.13, x, y + size);
      context.quadraticCurveTo(x - size * 0.11, y + size * 0.13, x - size * 0.82, y);
      context.quadraticCurveTo(x - size * 0.11, y - size * 0.13, x, y - size);
    } else {
      context.arc(x, y, size, 0, Math.PI * 2);
    }
    context.fill();
  }

  function draw(now) {
    context.clearRect(0, 0, width, height);
    let remaining = 0;
    for (const particle of particles) {
      const progress = Math.max(0, (now - particle.born) / particle.duration);
      if (progress >= 1) continue;
      particles[remaining] = particle;
      remaining += 1;
      paint(particle, progress);
    }
    particles.length = remaining;
    context.globalAlpha = 1;
    return remaining > 0;
  }

  function clear() {
    particles.length = 0;
    context.clearRect(0, 0, width, height);
  }

  return { resize, draw, emit, cross, clear };
}
