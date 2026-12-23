/* The footer is one day over the water. The sun crosses the sky past the four collections:
   it follows the pointer, stops over the collection you point at, and turns into the full moon at Night.
   This file draws the sky; js/footer-lake.js draws the hills, the water and the boats in front of it. */
import { createLake } from './footer-lake.js';
import { keepFitted, sharpest } from './full-resolution.js';
import { drawFullMoon, drawSunlight } from './sky-lights.js';
import { isUpright, wideSky } from './sun-path.js';

const STATIONS = [165, 115, 65, 15]; // degrees along the arc, left to right
const radians = (degrees) => (degrees * Math.PI) / 180;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smooth = (value) => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t); };

export function createFooterScene(footer) {
  const canvas = footer.querySelector('.footer__scene');
  const context = canvas.getContext('2d');
  const links = [...footer.querySelectorAll('.footer__arc a')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() ** 1.4, size: Math.random() < 0.2 ? 2 : 1, phase: Math.random() * 6 }));
  let lake = null;
  let size = { width: 0, height: 0 };
  let angle = 140;
  let goal = null; // where the visitor points; null lets the day pass by itself
  let visible = false;
  let frame = 0;
  let last = 0;
  let time = 0;

  const onSky = ({ x, y }) => ({ x: size.centre * (1 + x), y: size.horizon - (wideSky.above + y) * size.centre });
  const place = (degrees) => (size.upright ? onSky(wideSky.place(degrees)) : {
    x: size.centre + Math.cos(radians(degrees)) * size.reach,
    y: size.horizon - Math.sin(radians(degrees)) * size.rise,
  });

  function measure() {
    const density = sharpest(1.25); // the sky is soft light, so this is sharp enough
    const width = footer.clientWidth;
    const height = footer.clientHeight;
    const horizon = Math.round(height * 0.62);
    size = { width, height, horizon, centre: width / 2, reach: Math.min(width / 2 - 52, 560), rise: horizon - 80, upright: isUpright(width, height) };
    canvas.width = Math.round(width * density);
    const tall = lake ? horizon + 2 : height; // the lake covers everything below
    canvas.style.height = `${tall}px`;
    canvas.height = Math.round(tall * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    lake?.resize(width, height, horizon);
    links.forEach((link, index) => {
      const point = place(STATIONS[index]);
      link.style.left = `${point.x}px`;
      link.style.top = `${point.y}px`;
    });
  }

  /** Plain dark water, for a browser that cannot draw the lake and for the moment before it arrives. */
  function drawStillWater(sun, night) {
    const { width, height, horizon } = size;
    const water = context.createLinearGradient(0, horizon, 0, height);
    water.addColorStop(0, '#2c1000');
    water.addColorStop(1, '#0e0500');
    context.fillStyle = water;
    context.fillRect(0, horizon, width, height - horizon);
    const path = context.createLinearGradient(sun.x - 90, 0, sun.x + 90, 0);
    path.addColorStop(0, 'rgba(255,172,92,0)');
    path.addColorStop(0.5, `rgba(255,172,92,${0.2 - 0.12 * night})`);
    path.addColorStop(1, 'rgba(255,172,92,0)');
    context.fillStyle = path;
    context.fillRect(sun.x - 90, horizon, 180, height - horizon);
  }

  function draw(seconds = 0) {
    const { width, height, horizon, centre } = size;
    const sun = place(angle);
    const night = smooth((48 - angle) / 28);
    const low = 1 - Math.sin(radians(angle)); // near the horizon the light is warmer and wider
    const radius = width < 600 ? 12 : 18;
    context.clearRect(0, 0, width, height);

    // sky
    const glow = context.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, Math.max(width * 0.5, 320));
    glow.addColorStop(0, `rgba(237,128,0,${0.36 - 0.28 * night})`);
    glow.addColorStop(1, 'rgba(237,128,0,0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, width, horizon);
    const dusk = context.createLinearGradient(0, horizon, 0, horizon - height * 0.36);
    dusk.addColorStop(0, `rgba(255,150,50,${(0.12 + 0.3 * low) * (1 - night * 0.8)})`);
    dusk.addColorStop(1, 'rgba(255,150,50,0)');
    context.fillStyle = dusk;
    context.fillRect(0, 0, width, horizon);
    for (const star of stars) {
      context.fillStyle = `rgba(255,240,224,${night * (0.4 + 0.3 * Math.sin(time * 1.2 + star.phase))})`;
      context.fillRect(star.x * width, star.y * horizon, star.size, star.size);
    }

    // The sky grows out of the page. The sun and the moon come after this, so they stay bright in the soft part.
    const rise = context.createLinearGradient(0, 0, 0, clamp(innerHeight * 0.21, 124, 172));
    rise.addColorStop(0, 'transparent');
    rise.addColorStop(1, '#000');
    context.globalCompositeOperation = 'destination-in';
    context.fillStyle = rise;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'source-over';

    // the day's path
    context.strokeStyle = 'rgba(255,236,220,.2)';
    context.lineWidth = 1;
    context.setLineDash([4, 8]);
    context.beginPath();
    if (size.upright) {
      context.strokeStyle = 'rgba(255,226,196,.34)';
      context.lineWidth = 1.2;
      wideSky.line.map(onSky).forEach(({ x, y }) => context.lineTo(x, y));
    } else context.ellipse(centre, horizon, size.reach, size.rise, 0, Math.PI, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);

    drawSunlight(context, sun.x, sun.y, radius, { strength: 1 - night, low, time });
    if (night > 0) drawFullMoon(context, sun.x, sun.y, radius * 1.15, night);

    if (lake?.ready) lake.draw({ sun, night, low, time, seconds });
    else drawStillWater(sun, night);

    links.forEach((link, index) => link.classList.toggle('is-lit', Math.abs(angle - STATIONS[index]) < 10));
  }

  function tick(now) {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += seconds;
    const target = goal ?? 90 + 75 * Math.cos(time * 0.12 + 0.6);
    angle += (target - angle) * Math.min(1, seconds * 3.2);
    draw(seconds);
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!size.width || !visible || document.hidden) return;
    if (reduced.matches) {
      angle = goal ?? 140;
      draw();
    } else {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function aim(degrees) {
    goal = degrees;
    if (reduced.matches) update();
  }

  links.forEach((link, index) => {
    link.addEventListener('pointerenter', () => aim(STATIONS[index]));
    link.addEventListener('focus', () => aim(STATIONS[index]));
    link.addEventListener('blur', () => aim(null));
  });
  footer.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || event.target.closest('.footer__arc a')) return;
    const across = (event.clientX - canvas.getBoundingClientRect().left - size.centre) / size.reach;
    goal = reduced.matches ? goal : (Math.acos(clamp(across, -0.98, 0.98)) * 180) / Math.PI;
  });
  footer.addEventListener('pointerleave', () => aim(null));

  // A hand on the water leaves rings.
  let wet = { x: 0, y: 0 };
  function stir(event, strength, apart) {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    if (!lake || reduced.matches || y < size.horizon + 12 || Math.hypot(x - wet.x, y - wet.y) < apart) return;
    wet = { x, y };
    lake.touch(x, y, strength);
  }
  footer.addEventListener('pointermove', (event) => { if (event.pointerType !== 'touch') stir(event, 0.7, 56); });
  footer.addEventListener('pointerdown', (event) => stir(event, 1.6, 0));

  // The lake is only made when the visitor comes near, so it never slows the page's start.
  const near = new IntersectionObserver((entries) => {
    if (!entries.at(-1).isIntersecting) return;
    near.disconnect();
    const front = document.createElement('canvas');
    front.className = 'footer__lake';
    front.setAttribute('aria-hidden', 'true');
    lake = createLake(front, update);
    if (!lake) return;
    canvas.after(front);
    measure();
  }, { rootMargin: '800px' });
  near.observe(canvas);

  keepFitted(footer, () => { measure(); update(); });
  new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; update(); }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
}
