/* Weather drawn over photographs: rain, embers, sunlight or night sand, on one canvas.
   The level runs from 0 (clear) to 1 (full) and eases, so weather builds up and settles instead of snapping. */
import { keepFitted, sharpest } from './full-resolution.js';

const TAU = Math.PI * 2;
const between = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** A soft round light, drawn once and stamped many times. */
function makeGlow(inner, outer) {
  const size = 64;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const context = canvas.getContext('2d');
  const light = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  light.addColorStop(0, inner);
  light.addColorStop(0.32, outer);
  light.addColorStop(1, outer.replace(/[\d.]+\)$/, '0)'));
  context.fillStyle = light;
  context.fillRect(0, 0, size, size);
  return canvas;
}
const stamp = (context, image, x, y, radius) => context.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);

/* ---------- rain ---------- */

const RAIN_LAYERS = [
  { length: [5, 9], width: 0.6, alpha: 0.28, speed: [560, 700], share: 0.48, splash: 0 },
  { length: [10, 16], width: 0.8, alpha: 0.42, speed: [900, 1080], share: 0.34, splash: 0.4 },
  { length: [18, 28], width: 1, alpha: 0.6, speed: [1280, 1520], share: 0.18, splash: 0.9 },
];
const RAIN_WIND = 0.16;
const RAIN_COLOUR = '255,244,232';

function rain() {
  let splashes = [];
  const pickLayer = () => {
    let roll = Math.random();
    return Math.max(0, RAIN_LAYERS.findIndex((layer) => (roll -= layer.share) <= 0));
  };
  return {
    shade: 0.32,
    capacity: (area) => clamp(area / 800, 64, 640),
    spawn(view, anywhere) {
      const layer = pickLayer();
      const spec = RAIN_LAYERS[layer];
      return {
        layer,
        x: between(-view.height * RAIN_WIND, view.width),
        y: anywhere ? between(0, view.height) : -between(0, view.height * 0.4) - spec.length[1],
        length: between(...spec.length),
        speed: between(...spec.speed),
        // Far drops land higher up, near drops at the edge, so the ground has depth.
        ground: view.height * [between(0.8, 0.94), between(0.88, 1), 1][layer],
      };
    },
    move(drop, seconds, view) {
      const travel = drop.speed * (0.86 + view.level * 0.28) * seconds;
      drop.y += travel;
      drop.x += travel * RAIN_WIND;
      if (drop.y < drop.ground) return true;
      if (Math.random() < RAIN_LAYERS[drop.layer].splash * (0.4 + view.level * 0.6)) {
        const size = drop.layer === 2 ? 0.6 : 0.36;
        splashes.push({ x: drop.x, y: drop.ground - 2, size, age: 0, life: between(0.36, 0.52), bits: Array.from({ length: 3 }, () => ({ x: between(-64, 64) * size, y: -between(88, 200) * size })) });
      }
      return false;
    },
    draw(context, drops, view, seconds) {
      const stretch = 0.8 + view.level * 0.5;
      context.lineCap = 'round';
      RAIN_LAYERS.forEach((spec, layer) => {
        context.beginPath();
        for (const drop of drops) {
          if (drop.layer !== layer) continue;
          const length = drop.length * stretch;
          context.moveTo(drop.x, drop.y);
          context.lineTo(drop.x - length * RAIN_WIND, drop.y - length);
        }
        context.strokeStyle = `rgba(${RAIN_COLOUR},${spec.alpha})`;
        context.lineWidth = spec.width;
        context.stroke();
      });
      splashes = splashes.filter((splash) => (splash.age += seconds) < splash.life);
      for (const { x, y, size, age, life, bits } of splashes) {
        const share = age / life;
        context.strokeStyle = `rgba(${RAIN_COLOUR},${0.5 * (1 - share)})`;
        context.lineWidth = 1;
        context.beginPath();
        context.ellipse(x, y, 2 + 14 * share * size, 1 + 4 * share * size, 0, 0, TAU);
        context.stroke();
        context.fillStyle = `rgba(${RAIN_COLOUR},${0.8 * (1 - share)})`;
        for (const bit of bits) context.fillRect(x + bit.x * age, y + bit.y * age + 700 * age * age, 1, 1);
      }
    },
  };
}

/* ---------- embers, sunlight, sand ---------- */

function embers() {
  const glow = makeGlow('rgba(255,244,220,1)', 'rgba(237,128,0,.5)');
  return {
    shade: 0.2,
    capacity: (area) => clamp(area / 9000, 20, 110),
    spawn: (view, anywhere) => ({ x: between(0, view.width), y: anywhere ? between(0, view.height) : view.height + between(8, 120), size: between(0.8, 2.2), speed: between(20, 76), sway: between(8, 32), phase: between(0, TAU) }),
    move(ember, seconds) {
      ember.phase += seconds * 1.4;
      ember.y -= ember.speed * seconds;
      ember.x += Math.cos(ember.phase) * ember.sway * seconds;
      return ember.y > -20;
    },
    draw(context, list, view) {
      context.globalCompositeOperation = 'lighter';
      for (const ember of list) {
        const height = clamp(ember.y / view.height, 0, 1);
        context.globalAlpha = clamp(height * 1.6, 0, 1) * (0.55 + 0.45 * Math.sin(ember.phase * 3.7));
        stamp(context, glow, ember.x, ember.y, ember.size * 3);
      }
    },
  };
}

function sunlight() {
  const glow = makeGlow('rgba(255,250,236,.9)', 'rgba(255,206,140,.3)');
  return {
    shade: 0.1,
    sharpness: 0.5, // wide, soft beams look the same with a quarter of the pixels or less, and cost far less
    capacity: (area) => clamp(area / 12000, 16, 80),
    spawn: (view, anywhere) => ({ x: between(0, view.width), y: anywhere ? between(0, view.height) : -between(8, 80), size: between(0.8, 3.2), speed: between(8, 28), phase: between(0, TAU) }),
    move(mote, seconds, view) {
      mote.phase += seconds * 0.7;
      mote.y += mote.speed * seconds;
      mote.x += (Math.cos(mote.phase) * 10 - 6) * seconds;
      return mote.y < view.height + 24;
    },
    draw(context, motes, view) {
      context.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const sway = Math.sin(view.time * 0.16 + i * 1.9);
        const top = view.width * (0.34 + i * 0.2) + sway * 24;
        const wide = view.width * (0.05 + 0.03 * (i % 2));
        const shift = view.height * 0.62;
        const beam = context.createLinearGradient(0, 0, 0, view.height);
        beam.addColorStop(0, `rgba(255,224,176,${(0.2 + 0.06 * sway) * view.level})`);
        beam.addColorStop(1, 'rgba(255,224,176,0)');
        context.fillStyle = beam;
        // Widths stacked from narrow to broad give the beam a soft edge.
        for (let spread = 0.6; spread < 3; spread += 0.3) {
          context.globalAlpha = 0.15;
          context.beginPath();
          context.moveTo(top - wide * spread * 0.4, 0);
          context.lineTo(top + wide * spread * 0.4, 0);
          context.lineTo(top - shift + wide * spread, view.height);
          context.lineTo(top - shift - wide * spread, view.height);
          context.fill();
        }
      }
      for (const mote of motes) {
        context.globalAlpha = 0.4 + 0.4 * Math.sin(mote.phase * 2);
        stamp(context, glow, mote.x, mote.y, mote.size * 2);
      }
    },
  };
}

function sand() {
  return {
    shade: 0.16,
    capacity: (area) => clamp(area / 1500, 80, 480),
    spawn: (view, anywhere) => ({ x: anywhere ? between(0, view.width) : -between(0, view.width * 0.3), y: between(-view.height * 0.2, view.height), near: Math.random() ** 2, phase: between(0, TAU) }),
    move(grain, seconds, view) {
      const gust = 0.7 + 0.5 * Math.sin(view.time * 0.6 + grain.y * 0.004);
      const speed = (150 + grain.near * 420) * gust;
      grain.phase += seconds * 2;
      grain.x += speed * seconds;
      grain.y += (speed * 0.14 + Math.sin(grain.phase) * 16) * seconds;
      grain.reach = speed * 0.016;
      return grain.x < view.width + 24;
    },
    draw(context, grains) {
      context.lineCap = 'round';
      for (let band = 0; band < 3; band++) {
        context.beginPath();
        for (const grain of grains) {
          if (Math.min(2, Math.floor(grain.near * 3)) !== band) continue;
          context.moveTo(grain.x, grain.y);
          context.lineTo(grain.x - (grain.reach ?? 6), grain.y - (grain.reach ?? 6) * 0.14);
        }
        context.strokeStyle = `rgba(255,220,180,${0.28 + band * 0.18})`;
        context.lineWidth = 0.6 + band * 0.3;
        context.stroke();
      }
    },
  };
}

const KINDS = { water: rain, lava: embers, sun: sunlight, sand };

/* ---------- one canvas of weather ---------- */

export function createWeather(canvas, kind, sharpness = 2) {
  const weather = (KINDS[kind] ?? rain)();
  const context = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const view = { width: 0, height: 0, level: 0, time: 0 };
  let target = 0;
  let items = [];
  let visible = false;
  let frame = 0;
  let last = 0;

  function draw(seconds) {
    context.clearRect(0, 0, view.width, view.height);
    if (!view.level) return;
    // A little brown shade lets pale weather show on a bright sky.
    context.fillStyle = `rgba(20,7,0,${weather.shade * view.level})`;
    context.fillRect(0, 0, view.width, view.height);
    context.save();
    weather.draw(context, items, view, seconds);
    context.restore();
  }

  function step(seconds) {
    view.time += seconds;
    view.level += (target - view.level) * Math.min(1, seconds * 2.4);
    if (Math.abs(target - view.level) < 0.004) view.level = target;
    const wanted = Math.round(weather.capacity(view.width * view.height) * view.level);
    items = items.filter((item) => weather.move(item, seconds, view));
    for (let i = 0; i < 12 && items.length < wanted; i++) items.push(weather.spawn(view, false));
  }

  function tick(now) {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(seconds);
    draw(seconds);
    frame = target || view.level ? requestAnimationFrame(tick) : 0;
  }

  // With reduced motion the weather is a still picture.
  function drawStill() {
    view.level = target;
    items = Array.from({ length: Math.round(weather.capacity(view.width * view.height) * target) }, () => weather.spawn(view, true));
    draw(0);
  }

  function update() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!view.width) return;
    if (reduced.matches) drawStill();
    else if (visible && !document.hidden && (target || view.level)) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  keepFitted(canvas, () => {
    const density = sharpest(weather.sharpness ?? sharpness);
    view.width = canvas.clientWidth;
    view.height = canvas.clientHeight;
    canvas.width = Math.round(view.width * density);
    canvas.height = Math.round(view.height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    items = [];
    if (visible && view.level) {
      items = Array.from({ length: Math.round(weather.capacity(view.width * view.height) * view.level) }, () => weather.spawn(view, true));
    }
    update();
  });
  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    update();
  }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);

  return {
    set(level) {
      target = clamp(level, 0, 1);
      if (reduced.matches || !frame) update();
    },
  };
}
