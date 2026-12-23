/* The home page opening: four collections, each one photograph made of glowing grains. The grains drift, part for
   the pointer, and fly across to become the next photograph. It changes slowly by itself until somebody touches it.
   Reduced motion gets the same grains, standing still. */
import { keepFitted, sharpest } from './full-resolution.js';
import { clamp, createGrains } from './grains.js';
import { widePhotograph } from './photographs.js';

const COLLECTIONS = [
  { id: 'daybreak', name: 'Daybreak' },
  { id: 'noon', name: 'Noon' },
  { id: 'waterfront', name: 'Water Front' },
  { id: 'night', name: 'Night' },
];
// One photograph for each collection, and how far down it the screen looks. `share` is the least of its width
// to show: a tall screen then steps back, and the grains dissolve past its upper and lower edge.
const WIDE = { files: ['daybreak-10', 'noon-22', 'waterfront-01', 'night-06'], focus: [0.62, 0.7, 0.46, 0.96], share: [0, 0, 0, 0] };
const TALL = { files: ['daybreak-10', 'noon-28', 'waterfront-01', 'night-06'], focus: [0.5, 0.5, 0.26, 0.5], share: [0, 0, 0.78, 0] };
const EVERY = 7; // seconds between collections
const FLIGHT = 2.6; // seconds the grains take to become the next photograph
const GATHER = 2.2; // seconds they take to appear at first
const SHARPNESS = 1.5;
const STILL_TIME = 12; // the moment a still opening shows

const SCENE = `
uniform sampler2D here, next;
uniform vec4 crop; // focus and shape of each photograph
uniform vec2 trail, share;
uniform float turn, rise, burst; // burst: 1 when the sand clock of the intro blew up and these are its grains
vec4 look(sampler2D photo, vec2 p, float focus, float ratio, float share) {
  float screen = size.x / size.y;
  vec2 shown = min(vec2(1.), vec2(screen / ratio, ratio / screen));
  shown *= max(1., share / shown.x);
  vec2 q = (p - .5) * shown + vec2(.5, .5 + (focus - .5) * (1. - shown.y));
  float inside = shown.y > 1. ? smoothstep(0., .1, q.y) * smoothstep(1., .8, q.y) : 1.;
  return vec4(texture(photo, q).rgb, inside);
}
float tone(vec3 c) {
  return smoothstep(.62, .08, dot(c, vec3(.3, .59, .11))); // as in a negative, what was dark glows
}
void main() {
  float own = hash(cell), other = hash(cell + 7.);
  float t = smoothstep(0., 1., clamp(turn * 1.7 - own * .4 - cell.x * .3, 0., 1.));
  float arrived = smoothstep(0., 1., clamp(rise * 1.6 - own * .6, 0., 1.));
  vec4 a = look(here, cell, crop.x, crop.y, share.x), b = look(next, cell, crop.z, crop.w, share.y);
  float bright = mix(tone(a.rgb) * a.a, tone(b.rgb) * b.a, t);
  float flight = max(sin(t * 3.14159), (1. - arrived) * .8);
  vec2 p = cell * size;
  // Bright grains stand closer to you than dark ones, and lean with the pointer.
  p += flow(cell) * (1.6 + bright * 2.4);
  p += (pointer - size * .5) * (bright - .4) * .02 * stir;
  p += (vec2(own, other) - .5) * size.y * .5 * flight + vec2(0., -size.y * .16) * flight * other + flow(cell * 2.) * 40. * flight;
  vec2 outward = p - size * .5;
  p = mix(p, size * .5 + normalize(outward + .01) * (.1 + .5 * own) * size.y * smoothstep(0., .3, rise), burst * (1. - arrived));
  // The pointer parts them, and they flow back.
  vec2 off = p - pointer;
  float near = exp(-dot(off, off) / (size.y * size.y * .016)) * stir;
  p += (normalize(off + .001) * 46. * own + trail * (.6 + other)) * near;
  float twinkle = .86 + .14 * sin(time * (1. + own * 3.) + other * 6.28);
  // They thin out behind the logo and behind the name, and leave the bottom edge to the page's own grains.
  float clear = smoothstep(0., .13, cell.y) * (1. - smoothstep(.54, .96, cell.y));
  place(p, (pow(bright, .8) * 1.16 + .12 + flight * .24 + near * .24) * twinkle * arrived * mix(.4, 1., clear));
  vec3 orange = mix(vec3(.56, .24, .04), mix(vec3(.98, .5, .06), vec3(1., .86, .62), smoothstep(.6, 1., bright + near * .5) * mix(.14, 1., step(.84, own))), smoothstep(0., .6, bright));
  tint = vec4(orange, smoothstep(0., .16, bright + .07 + flight * .2) * arrived * clear);
}`;

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const isStill = () => reduced.matches;
const burst = root.classList.contains('intro-pending') ? 1 : 0;

const stage = document.querySelector('.stage');
const title = stage.querySelector('.stage__name');
const stops = COLLECTIONS.map(({ name }) => Object.assign(document.createElement('button'), { type: 'button', textContent: name }));
stage.querySelector('.stage__stops').replaceChildren(...stops);

const grains = createGrains(stage.querySelector('.stage__scene'), SCENE, () => update());
// Without WebGL the photograph itself stands in.
const photograph = grains ? null : Object.assign(new Image(), { className: 'stage__photograph', alt: '' });
if (photograph) stage.prepend(photograph);
const size = { width: 0, height: 0, density: 1, grain: 6 };
const pointer = { x: 0, y: 0, inside: false, seen: false };
const spot = { x: 0, y: 0, vx: 0, vy: 0 }; // where the grains feel the pointer, a little behind it
const pictures = new Map();
let set = WIDE;
let index = Math.max(0, COLLECTIONS.findIndex(({ id }) => `#${id}` === location.hash));
let from = index;
let turn = 1;
let rise = 0;
let stir = 0;
let touched = false;
let waited = 0;
let visible = true;
let frame = 0;
let last = 0;
let time = 0;

function picture(at) {
  const file = set.files[at];
  if (!pictures.has(file)) {
    const item = grains.picture(`assets/grains/${file}.jpg`);
    pictures.set(file, item);
    item.loaded.then(() => {
      if (!stage.classList.contains('is-ready')) {
        stage.classList.add('is-ready');
        stage.dispatchEvent(new Event('tgs:opening-ready'));
        // The first photograph comes alone, then the others.
        COLLECTIONS.forEach((_, i) => picture(i));
      }
      if (isStill()) update();
    }, () => { /* A photograph that cannot load leaves the plain ground. */ });
  }
  return pictures.get(file);
}

function label() {
  const { id, name } = COLLECTIONS[index];
  title.textContent = name;
  title.href = `${id}.html`;
  stops.forEach((stop, i) => stop.toggleAttribute('aria-current', i === index));
  if (photograph) photograph.src = widePhotograph(set.files[index]);
}
function show(next) {
  if (next === index) return;
  from = turn > 0.5 ? index : from;
  index = next;
  turn = 0;
  waited = 0;
  label();
  if (isStill()) update();
  else title.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 640, easing: 'cubic-bezier(.65,0,.35,1)' });
}
/** From the first touch on, the visitor decides when it changes. */
function choose(next) {
  touched = true;
  show((next + COLLECTIONS.length) % COLLECTIONS.length);
}

function follow(seconds) {
  const { width, height } = size;
  const before = { x: spot.x, y: spot.y };
  const goal = pointer.seen ? pointer : { x: width / 2, y: height / 2 };
  stir += ((pointer.inside ? 1 : 0) - stir) * Math.min(1, seconds * 4);
  spot.x += (goal.x - spot.x) * Math.min(1, seconds * 9);
  spot.y += (goal.y - spot.y) * Math.min(1, seconds * 9);
  for (const [speed, at] of [['vx', 'x'], ['vy', 'y']]) {
    const push = clamp((spot[at] - before[at]) / Math.max(0.004, seconds) / 12, -60, 60);
    spot[speed] += (push - spot[speed]) * Math.min(1, seconds * 5);
  }
}
function drawGrains(still) {
  if (!grains) return;
  const now = picture(index);
  const old = still ? now : picture(from);
  if (!now.ready || !old.ready) return;
  const { width, height, density, grain } = size;
  grains.draw({
    size: [width, height], density, grain,
    crop: [set.focus[still ? index : from], old.ratio, set.focus[index], now.ratio],
    share: [set.share[still ? index : from], set.share[index]],
    pointer: [spot.x, spot.y], trail: [spot.vx, spot.vy], stir: still ? 0 : stir,
    turn: still ? 1 : turn, rise: still ? 1 : rise, burst, time: still ? STILL_TIME : time,
  }, { here: old, next: now });
}
function tick(now) {
  const seconds = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  time += seconds;
  // The opening waits for the intro to leave and for its first photograph.
  if (!root.classList.contains('intro-pending') && (!grains || picture(index).ready)) {
    rise = Math.min(1, rise + seconds / GATHER);
    waited += seconds;
    if (!touched && waited > EVERY) show((index + 1) % COLLECTIONS.length);
  }
  if (!grains || picture(index).ready) turn = Math.min(1, turn + seconds / FLIGHT);
  follow(seconds);
  drawGrains(false);
  frame = requestAnimationFrame(tick);
}
/** Starts, stops or repaints, whichever the page needs now. */
function update() {
  cancelAnimationFrame(frame);
  if (!size.width) return;
  stage.classList.toggle('is-still', isStill());
  if (isStill()) {
    drawGrains(true);
    return;
  }
  if (!visible || document.hidden) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

function track(event) {
  const box = stage.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
  pointer.inside = pointer.seen = true;
}
const leave = () => { pointer.inside = false; };
stage.addEventListener('pointermove', track);
stage.addEventListener('pointerdown', track);
stage.addEventListener('pointerleave', leave);
stage.addEventListener('pointercancel', leave);
stage.addEventListener('click', (event) => { if (!event.target.closest('a, button')) choose(index + 1); });
stage.addEventListener('keydown', (event) => {
  const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (way) choose(index + way);
});
stops.forEach((stop, i) => stop.addEventListener('click', () => choose(i)));
reduced.addEventListener('change', update);
document.addEventListener('visibilitychange', update);

keepFitted(stage, () => {
  size.width = stage.clientWidth;
  size.height = stage.clientHeight;
  size.density = sharpest(SHARPNESS);
  size.grain = clamp(Math.sqrt((size.width * size.height) / 84000), 2.6, 6);
  set = size.width > size.height ? WIDE : TALL;
  grains?.resize(size);
  if (photograph) label();
  update();
});
new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; update(); }).observe(stage);
label();
