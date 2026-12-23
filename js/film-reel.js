/* The menu on phones: one strip of film running over a drum, drawn as a true curve. Every page has a frame with
   its undeveloped photograph and its name printed on it. Flick to roll, tap a frame to open it. */
import { keepFitted, sharpest } from './full-resolution.js';

const STEP = Math.PI / 5; // ten frames go round the drum, so the five pages pass twice
const VIEW = 1500; // how far away the eye is, in pixels
const ORANGE = [217, 96, 15];
const mod = (value, size) => ((value % size) + size) % size;

/** `onPick(index)` opens a page, `onLeave()` puts the film away. */
export function createFilmReel({ canvas, frames, still, onPick, onLeave }) {
  const context = canvas.getContext('2d');
  const photos = frames.map(() => null);
  const size = { width: 0, height: 0, radius: 0, film: 0, density: 1 };
  let cells = [];
  let position = 0; // which frame is in front; it counts on past the last one, round and round
  let target = 0;
  let speed = 0;
  let drag = null;
  let picked = -1; // the frame that opens as soon as it has rolled to the front
  let running = 0;
  let last = 0;
  let loading = false;

  /** Prints one frame: film, holes, the negative and its name. */
  function print(index) {
    const { film, radius, density } = size;
    const tall = radius * STEP;
    const cell = Object.assign(document.createElement('canvas'), { width: Math.round(film * density), height: Math.round(tall * density) });
    const ink = cell.getContext('2d', { willReadFrequently: true });
    const x = 22;
    const y = 5;
    const wide = film - x * 2;
    const high = tall - y * 2;
    const photo = photos[index];
    if (photo) {
      const fit = Math.max((wide * density) / photo.naturalWidth, (high * density) / photo.naturalHeight);
      const cutWidth = (wide * density) / fit;
      const cutHeight = (high * density) / fit;
      ink.drawImage(photo, (photo.naturalWidth - cutWidth) / 2, (photo.naturalHeight - cutHeight) * 0.64, cutWidth, cutHeight, x * density, y * density, wide * density, high * density);
      const pixels = ink.getImageData(0, 0, cell.width, cell.height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const light = 255 - (pixels.data[i] * 0.3 + pixels.data[i + 1] * 0.59 + pixels.data[i + 2] * 0.11);
        const value = Math.max(0, Math.min(255, ((light - 128) * 1.1 + 128) * 1.36)) / 255;
        for (let c = 0; c < 3; c++) pixels.data[i + c] = ORANGE[c] * value;
      }
      ink.putImageData(pixels, 0, 0);
    }
    ink.scale(density, density);
    // The film covers everything but the rounded window of the frame.
    ink.fillStyle = '#0e0500';
    ink.beginPath();
    ink.rect(0, 0, film, tall);
    ink.roundRect(x, y, wide, high, 12);
    ink.fill('evenodd');
    ink.fillStyle = 'rgba(255,236,220,.44)';
    const holes = 10;
    for (let i = 0; i < holes; i++) {
      for (const left of [8, film - 14]) {
        ink.beginPath();
        ink.roundRect(left, ((i + 0.5) / holes) * tall - 6, 6, 12, 1.5);
        ink.fill();
      }
    }
    ink.fillStyle = '#fff';
    ink.textAlign = 'center';
    ink.textBaseline = 'alphabetic';
    ink.font = `700 ${Math.round(wide * 0.155)}px Satoshi, sans-serif`;
    if ('letterSpacing' in ink) ink.letterSpacing = `${-wide * 0.155 * 0.04}px`;
    ink.fillText(frames[index].name, film / 2, tall / 2 + wide * 0.155 * 0.35);
    return cell;
  }

  function paint() {
    const { width, height, radius, film, density } = size;
    if (!cells.length) return;
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    const centreX = width / 2;
    const centreY = height / 2;
    const tall = radius * STEP;
    const project = (angle) => {
      const scale = VIEW / (VIEW + radius * (1 - Math.cos(angle)));
      return { scale, y: centreY + radius * Math.sin(angle) * scale };
    };
    // Two-pixel slices from the top of the drum to the bottom, each taken from the film at its own angle.
    const slices = Math.floor(radius);
    for (let i = 0; i < slices; i++) {
      const from = Math.asin(-1 + (2 * i) / slices);
      const to = Math.asin(-1 + (2 * (i + 1)) / slices);
      const top = project(from);
      const bottom = project(to);
      if (bottom.y < 0 || top.y > height) continue;
      const along = position + 0.5 + from / STEP;
      const cell = cells[mod(Math.floor(along), frames.length)];
      const start = mod(along, 1) * tall;
      const length = Math.min((to - from) * radius, tall - start);
      const wide = film * top.scale;
      context.drawImage(cell, 0, start * density, cell.width, Math.max(1, length * density), centreX - wide / 2, top.y, wide, bottom.y - top.y + 0.7);
    }
    // Light falls on the front of the drum and the film turns away into the dark.
    context.globalCompositeOperation = 'source-atop';
    const shade = context.createLinearGradient(0, centreY - radius, 0, centreY + radius);
    for (let i = 0; i <= 20; i++) {
      const away = Math.abs(i / 10 - 1);
      const dark = Math.max(0, Math.min(1, (away - 0.26) / 0.7));
      shade.addColorStop(i / 20, `rgba(14,5,0,${(0.94 * dark ** 0.8).toFixed(3)})`);
    }
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'source-over';
  }

  function tick(now) {
    const seconds = Math.max(0, Math.min(0.032, (now - last) / 1000));
    last = now;
    if (drag) {
      position += (target - position) * Math.min(1, seconds * 30);
    } else {
      // A damped spring: a little weight, and it settles without wobbling.
      speed += ((target - position) * 90 - speed * 17) * seconds;
      position += speed * seconds;
      if (Math.abs(target - position) < 0.002 && Math.abs(speed) < 0.02) { position = target; speed = 0; }
    }
    paint();
    if (picked >= 0 && Math.abs(target - position) < 0.06) {
      const index = picked;
      picked = -1;
      onPick(index);
    }
    running = position !== target || drag ? requestAnimationFrame(tick) : 0;
  }
  function run() {
    if (still.matches && !drag) { position = target; speed = 0; paint(); if (picked >= 0) { onPick(picked); picked = -1; } return; }
    if (running) return;
    last = performance.now();
    running = requestAnimationFrame(tick);
  }

  function printAll() {
    if (!size.width) return;
    cells = frames.map((_, index) => print(index));
    paint();
  }
  function measure() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const density = sharpest(2);
    if (!width || (width === size.width && height === size.height && density === size.density)) return;
    size.density = density;
    size.width = width;
    size.height = height;
    size.radius = Math.round(Math.min(height * 0.53, width * 1.2));
    size.film = Math.round(Math.min(width - 56, size.radius * STEP * 1.36));
    canvas.width = Math.round(width * size.density);
    canvas.height = Math.round(height * size.density);
    printAll();
  }
  keepFitted(canvas, measure);

  /** The small copies first, so the film is never empty, then the full photographs. */
  function load() {
    if (loading) return;
    loading = true;
    const get = (index, source) => {
      const image = new Image();
      image.src = source;
      return image.decode().then(() => { photos[index] = image; if (size.width) { cells[index] = print(index); paint(); } }, () => {});
    };
    document.fonts.load('700 40px Satoshi').then(printAll, () => {});
    frames.forEach(({ photo }, index) => get(index, photo).then(() => (photo.includes('thumbs') ? get(index, photo.replace('thumbs', 'photos')) : null)));
  }

  /** The frame under a point, counted from the one in front, or null beside the film. */
  function frameAt(event) {
    const box = canvas.getBoundingClientRect();
    const down = (event.clientY - box.top - box.height / 2) / size.radius;
    if (Math.abs(down) > 0.97 || Math.abs(event.clientX - box.left - box.width / 2) > size.film / 2) return null;
    return Math.round(position + Math.asin(down) / STEP);
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button || drag) return;
    picked = -1;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: position, trail: [], axis: '' };
    target = position;
    speed = 0;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const across = event.clientX - drag.x;
    const down = event.clientY - drag.y;
    if (!drag.axis && Math.hypot(across, down) > 8) drag.axis = Math.abs(across) > Math.abs(down) * 1.4 ? 'x' : 'y';
    if (drag.axis !== 'y') return;
    target = drag.from - down / (size.radius * STEP);
    drag.trail = [...drag.trail.filter((spot) => event.timeStamp - spot.time < 90), { time: event.timeStamp, at: target }];
    run();
  });
  canvas.addEventListener('pointerup', (event) => {
    if (drag?.id !== event.pointerId) return;
    const { axis, trail, x } = drag;
    drag = null;
    if (axis === 'x') {
      target = Math.round(position);
      run();
      if (event.clientX - x < -48) onLeave(); // pushed back to where it came from
      return;
    }
    if (axis === 'y') {
      const first = trail[0];
      const time = event.timeStamp - (first?.time ?? event.timeStamp);
      speed = time > 8 ? ((trail.at(-1).at - first.at) / time) * 1000 : 0;
      target = Math.round(position + Math.max(-3, Math.min(3, speed * 0.22)));
      run();
      return;
    }
    const index = frameAt(event);
    if (index === null) { onLeave(); return; }
    target = index;
    picked = mod(index, frames.length);
    run();
  });
  canvas.addEventListener('pointercancel', () => { drag = null; target = Math.round(position); run(); });
  let settle = 0;
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    target += Math.max(-0.6, Math.min(0.6, event.deltaY / 240));
    run();
    clearTimeout(settle);
    settle = setTimeout(() => { target = Math.round(target); run(); }, 120);
  }, { passive: false });

  return {
    /** Runs in from two frames away and stops on the given page. */
    start(index) {
      load();
      measure();
      picked = -1;
      speed = 0;
      target = index;
      position = still.matches ? index : index - 2.2;
      paint();
      run();
    },
    /** Rolls the shortest way round to a page. */
    rollTo(index) {
      const away = mod(index - Math.round(target) + 2, frames.length) - 2;
      target = Math.round(target) + away;
      run();
    },
  };
}
