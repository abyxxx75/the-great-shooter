/* The ground of every page: the same silver grains as the home opening, small and dim, behind everything.
   They lie on one endless sheet that travels with the page, a little slower, and sideways where a gallery runs
   sideways. Scrolling fast shakes them loose, and a hand stirs them like water (js/grain-water.js).
   Over a part of the page marked `data-still-ground` they stay where they are while that part holds the screen,
   and rest while it is `covered`. */
import { keepFitted, sharpest } from './full-resolution.js';
import { createWater } from './grain-water.js';
import { clamp, createGrains } from './grains.js';

const SPACING = 5; // pixels between grains
const ROW = SPACING * 0.87;
const SHARPNESS = 1.5;
const DEPTH = 0.6; // how far the sheet travels for each pixel of scrolling
const LOOSEST = 64; // pixels the fastest scrolling shakes a grain out of place
const RESTING_FRAME = 1000 / 30; // at rest it moves slowly, so half the frames are enough
const STILL_TIME = 20; // the moment a still page shows

const SCENE = `
uniform sampler2D water;
uniform vec3 net; // columns and rows of the water's net, and the pixels between them
uniform vec2 travel, part, turns; // how far the sheet went: in pixels, within one repeat, and in whole repeats
uniform vec2 rush; // how hard the scrolling shakes
float chance(uvec2 p) { p = p * 1664525u + 1013904223u; p.x += p.y * 1664525u; p.y += p.x * 1664525u; p ^= p >> 16u; p.x += p.y * 1664525u; return float((p.x ^ (p.x >> 16u)) & 0xffffu) / 65535.; }
// Whole numbers only: the corners of neighbouring squares must agree exactly, or the swells tear.
float corner(ivec2 i) { return chance(uvec2(i + 100000)); }
float noise(vec2 p) {
  vec2 f = fract(p);
  ivec2 i = ivec2(floor(p));
  f = f * f * (3. - 2. * f);
  return mix(mix(corner(i), corner(i + ivec2(1, 0)), f.x), mix(corner(i + ivec2(0, 1)), corner(i + 1), f.x), f.y);
}
void main() {
  // Every grain keeps its own character wherever the sheet goes.
  vec2 start = cell * size;
  uvec2 name = uvec2(ivec2(round(start / vec2(grain * .5, grain * .87)) + turns * 2.) + 1000000);
  float own = chance(name), other = chance(name + 77u);
  vec2 p = start - part, q = (start - part + travel) / 400.;
  // Long, low swells of light: wide across, short from top to bottom.
  float bend = noise(q * vec2(.9, 1.4) + vec2(time * .03, 0.));
  float swell = noise(vec2(q.x * .8 - time * .05, q.y * 3.2 + bend * 2.6)) * .64 + noise(vec2(q.x * 2. + time * .04, q.y * 7. + bend * 4.)) * .36;
  float light = smoothstep(.36, .84, swell);
  vec4 wet = texture(water, (p / net.z + 1.5) / net.xy);
  vec2 off = p - pointer;
  float near = exp(-dot(off, off) / 18000.) * stir;
  float shake = length(rush) / ${LOOSEST}.;
  // Light grains are carried farther than heavy ones, which is what opens the sheet up.
  p += wet.xy * (.5 + own * .9) + rush * (own - .3) + rush.yx * (other - .5) * .3;
  p += flow(start / size) * (1.2 + shake * 5.);
  float twinkle = .84 + .16 * sin(time * (.6 + own * 1.6) + other * 6.28);
  float bright = light + near * .4 + wet.z * .8 + min(length(wet.xy) * .008, .3) + shake * .3 * own;
  place(p, (.2 + min(bright, 1.6) * .5) * twinkle);
  vec3 orange = mix(vec3(.62, .26, .04), vec3(1., .6, .18), min(bright, 1.));
  tint = vec4(orange, (.14 + min(bright, 1.3) * .36) * mix(.6, 1., own));
}`;

export function createGrainGround() {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'grain-ground' });
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const grains = createGrains(canvas, SCENE, () => update());
  if (!grains) return canvas.remove();
  const water = createWater();
  const table = grains.table();

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const run = document.querySelector('.collection-run');
  const size = { width: 0, height: 0, density: 1, grain: SPACING };
  const pointer = { x: 0, y: 0, inside: false };
  const spot = { x: 0, y: 0 };
  const travel = { x: 0, y: 0 };
  const rush = { x: 0, y: 0 };
  let hand = null; // where the pointer or finger was when the water last felt it
  let scrolled = scrollY;
  let lively = false; // something moves faster than the sheet's own slow drift
  let stir = 0;
  let time = STILL_TIME;
  let last = 0;
  let frame = 0;

  /** In a pinned gallery the photographs run sideways, so the sheet does too. */
  function runsSideways() {
    if (!run?.classList.contains('is-pinned')) return false;
    const box = run.getBoundingClientRect();
    return box.top <= 0 && box.bottom >= innerHeight;
  }
  function holdsStill(part = '[data-still-ground]') {
    const box = document.querySelector(part)?.getBoundingClientRect();
    return Boolean(box) && box.top <= 0 && box.bottom >= innerHeight;
  }
  function followScroll(seconds) {
    const way = holdsStill() ? 0 : (scrollY - scrolled) * DEPTH;
    scrolled = scrollY;
    const sideways = runsSideways();
    const moved = { x: sideways ? way : 0, y: sideways ? 0 : way };
    travel.x += moved.x;
    travel.y += moved.y;
    // A jump across the page is not a movement, so it shakes nothing.
    if (way && Math.abs(way) < size.height) water.carry(moved.x, moved.y);
    for (const axis of ['x', 'y']) {
      const goal = Math.abs(way) < size.height ? clamp((-moved[axis] / seconds) * 0.028, -LOOSEST, LOOSEST) : 0;
      rush[axis] += (goal - rush[axis]) * Math.min(1, seconds * (Math.abs(goal) > Math.abs(rush[axis]) ? 9 : 3.4));
    }
    return way !== 0 || Math.hypot(rush.x, rush.y) > 0.3;
  }
  function draw() {
    const repeat = { x: SPACING, y: ROW * 2 };
    const turns = { x: Math.floor(travel.x / repeat.x), y: Math.floor(travel.y / repeat.y) };
    grains.draw({
      size: [size.width, size.height], density: size.density, grain: size.grain,
      pointer: [spot.x, spot.y], stir, time,
      travel: [travel.x, travel.y], turns: [turns.x, turns.y],
      part: [travel.x - turns.x * repeat.x, travel.y - turns.y * repeat.y],
      rush: [rush.x, rush.y], net: [water.columns, water.rows, water.net],
    }, { water: table });
  }
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (!lively && scrollY === scrolled && now - last < RESTING_FRAME - 4) return;
    const seconds = clamp((now - last) / 1000, 0.004, 0.05);
    last = now;
    time += seconds;
    stir += ((pointer.inside ? 1 : 0) - stir) * Math.min(1, seconds * 3);
    spot.x += (pointer.x - spot.x) * Math.min(1, seconds * 10);
    spot.y += (pointer.y - spot.y) * Math.min(1, seconds * 10);
    const scrolling = followScroll(seconds);
    if (holdsStill('[data-still-ground="covered"]')) return;
    const wet = water.step(seconds);
    lively = scrolling || wet;
    table.write(water.values, water.columns, water.rows);
    draw();
  }
  function update() {
    cancelAnimationFrame(frame);
    if (!size.width || document.hidden) return;
    if (reduced.matches) {
      stir = rush.x = rush.y = 0;
      draw();
      return;
    }
    last = performance.now();
    scrolled = scrollY;
    frame = requestAnimationFrame(tick);
  }

  function feel(x, y) {
    if (reduced.matches) return;
    // Long moves are felt all along their way, so a quick sweep leaves one whole wake.
    if (hand) {
      const dx = x - hand.x;
      const dy = y - hand.y;
      const steps = Math.min(12, Math.ceil(Math.hypot(dx, dy) / 40));
      for (let i = 1; i <= steps; i++) water.drag(hand.x + (dx * i) / steps, hand.y + (dy * i) / steps, dx / steps, dy / steps);
      lively = true;
    }
    hand = { x, y };
  }
  addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const { clientX: x, clientY: y } = event;
    if (!pointer.inside && stir < 0.02) Object.assign(spot, { x, y });
    Object.assign(pointer, { x, y, inside: true });
    feel(x, y);
  }, { passive: true });
  addEventListener('pointerdown', (event) => {
    if (reduced.matches) return;
    water.press(event.clientX, event.clientY);
    lively = true;
  }, { passive: true });
  // A finger stirs the grains while it scrolls the page.
  addEventListener('touchstart', ({ touches }) => { hand = { x: touches[0].clientX, y: touches[0].clientY }; }, { passive: true });
  addEventListener('touchmove', ({ touches }) => feel(touches[0].clientX, touches[0].clientY), { passive: true });
  addEventListener('touchend', () => { hand = null; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer.inside = false; hand = null; });
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  keepFitted(canvas, () => {
    size.width = canvas.clientWidth;
    size.height = canvas.clientHeight;
    size.density = sharpest(SHARPNESS);
    grains.resize(size);
    water.resize(size.width, size.height);
    table.write(water.values, water.columns, water.rows);
    update();
  });
}
