/* The opening of a series: its photograph made of glowing grains, and a lens. Inside the lens the grains make way and
   the real photograph shows in its own colours. It follows the pointer or a finger, and roams by itself until then.
   A click takes the next picture: the shutter closes, and the grains fly across to become it. Scrolling opens the
   lens until the photograph fills the screen. */
import { keepFitted, sharpest } from './full-resolution.js';
import { clamp, createGrains } from './grains.js';
import { lightenPhotographs, widePhotograph } from './photographs.js';

lightenPhotographs(); // the line may be known from the page before this one
addEventListener('load', () => lightenPhotographs());

// The photographs of each series, and how far down each the screen looks. `light` is the colour of its grains.
const SERIES = {
  daybreak: { light: [0.98, 0.5, 0.06], shots: [['daybreak-18', 0.78], ['daybreak-11', 0.66], ['daybreak-13', 0.46], ['daybreak-10', 0.62]] },
  noon: { light: [1, 0.62, 0.16], shots: [['noon-33', 0.86], ['noon-28', 0.5], ['noon-10', 0.36], ['noon-22', 0.7]] },
  waterfront: { light: [0.94, 0.46, 0.1], shots: [['waterfront-01', 0.44], ['waterfront-04', 0.7], ['waterfront-19', 0.72], ['waterfront-14', 0.62]] },
  night: { light: [0.9, 0.72, 0.56], shots: [['night-06', 0.7], ['night-01', 0.98], ['night-05', 0.72], ['night-07', 0.98]] },
};
const FLIGHT = 2.2; // seconds the grains take to become the next photograph
const GATHER = 2.2; // and to appear at first
const EVERY = 7; // seconds between pictures while nobody takes one
const SHUTTER = 0.18; // seconds to close

const SCENE = `
uniform sampler2D here, next;
uniform vec4 crop, levels; // focus and shape of both photographs; their darkest and brightest tones
uniform vec3 lens, light; // lens: middle and radius
uniform vec2 trail;
uniform float turn, rise, burst;
vec2 spot(vec2 p, float focus, float ratio) {
  float screen = size.x / size.y;
  vec2 shown = min(vec2(1.), vec2(screen / ratio, ratio / screen));
  return (p - .5) * shown + vec2(.5, .5 + (focus - .5) * (1. - shown.y));
}
float tone(vec3 c, vec2 level) { return smoothstep(level.y, level.x, dot(c, vec3(.3, .59, .11))); } // a negative: the dark glows
void main() {
  float own = hash(cell), other = hash(cell + 7.);
  float t = smoothstep(0., 1., clamp(turn * 1.7 - own * .4 - length(cell * size - lens.xy) / size.x * .4, 0., 1.));
  float arrived = smoothstep(0., 1., clamp(rise * 1.6 - own * .6, 0., 1.));
  float bright = mix(tone(texture(here, spot(cell, crop.x, crop.y)).rgb, levels.xy), tone(texture(next, spot(cell, crop.z, crop.w)).rgb, levels.zw), t);
  float flight = max(sin(t * 3.14159), (1. - arrived) * .8);
  vec2 p = cell * size + flow(cell) * (1.6 + bright * 2.4);
  p += (vec2(own, other) - .5) * size.y * .46 * flight + vec2(0., -size.y * .14) * flight * other + flow(cell * 2.) * 40. * flight;
  vec2 outward = p - size * .5;
  p = mix(p, size * .5 + normalize(outward + .01) * (.1 + .5 * own) * size.y * smoothstep(0., .3, rise), burst * (1. - arrived));
  // The lens pushes the grains aside: they crowd around its edge, and the ones from its middle are gone.
  vec2 off = p - lens.xy;
  float far = length(off) + .001, edge = lens.z * (1.02 + .09 * own * own);
  float pushed = smoothstep(lens.z * 1.24, lens.z * .9, far);
  p = lens.xy + off / far * mix(far, max(far, edge), pushed) + trail * pushed * other * .5;
  float gone = smoothstep(.58, .86, far / max(1., lens.z));
  float twinkle = .86 + .14 * sin(time * (1. + own * 3.) + other * 6.28);
  // They thin out behind the top bar and behind the name.
  float clear = smoothstep(0., .13, cell.y) * (1. - smoothstep(.56, .98, cell.y) * .86);
  place(p, (pow(bright, .8) * 1.14 + .14 + flight * .24 + pushed * .2) * twinkle * arrived * mix(.4, 1., clear));
  vec3 glow = mix(light * .5, mix(light, vec3(1., .88, .68), smoothstep(.6, 1., bright + pushed * .4) * mix(.14, 1., step(.84, own))), smoothstep(0., .6, bright));
  tint = vec4(glow, smoothstep(0., .16, bright + .07 + flight * .2 + pushed * .1) * arrived * clear * gone);
}`;

/** The darkest and the brightest tone that count in a picture. */
function measure(image) {
  const paper = Object.assign(document.createElement('canvas'), { width: 48, height: 48 });
  const pen = paper.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0, 48, 48);
  const { data } = pen.getImageData(0, 0, 48, 48);
  const tones = Array.from({ length: 48 * 48 }, (_, i) => (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255).sort((a, b) => a - b);
  const dark = tones[Math.round(tones.length * 0.04)];
  return [dark, Math.max(dark + 0.16, tones[Math.round(tones.length * 0.62)])];
}
const decoded = async (source) => {
  const image = Object.assign(new Image(), { src: source });
  await image.decode();
  return image;
};

/** Returns null where the grains cannot be drawn: then the photograph simply fills the opening. */
export function createSeriesOpening(hero, name) {
  const series = SERIES[name];
  const canvas = Object.assign(document.createElement('canvas'), { className: 'series__grains' });
  canvas.setAttribute('aria-hidden', 'true');
  const grains = series && createGrains(canvas, SCENE, () => update());
  if (!grains) return null;
  const photo = hero.querySelector('.project-hero__media');
  const image = photo.querySelector('img');
  const ring = Object.assign(document.createElement('span'), { className: 'series__lens' });
  ring.setAttribute('aria-hidden', 'true');
  photo.before(canvas);
  photo.after(ring);
  hero.classList.add('has-lens');

  const shots = series.shots.map(([file, focus]) => ({ file, focus, grains: null, levels: [0.08, 0.62], loading: null }));
  /** Loads a picture twice: small for the grains, in full for the lens. */
  const load = (shot) => (shot.loading ??= Promise.all([
    decoded(`assets/thumbs/${shot.file}.jpg`).then((small) => {
      shot.levels = measure(small);
      shot.grains = grains.picture(small.src);
      return shot.grains.loaded;
    }),
    decoded(widePhotograph(shot.file)),
  ]));
  const frames = document.createElement('div');
  frames.className = 'series__shots';
  frames.append(...shots.map((shot, i) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', innerHTML: `<img src="assets/thumbs/${shot.file}.jpg" alt="" draggable="false">` });
    button.setAttribute('aria-label', `Photograph ${i + 1}`);
    button.addEventListener('click', () => take(i, true));
    return button;
  }));
  hero.querySelector('.collection-hero__title').append(frames);

  const root = document.documentElement;
  const burst = root.classList.contains('intro-pending') ? 1 : 0;
  const size = { width: 0, height: 0, density: 1, grain: 6 };
  const pointer = { x: 0, y: 0, inside: false };
  const lens = { x: 0, y: 0, vx: 0, vy: 0, radius: 0, shut: 0 };
  let index = 0;
  let from = 0;
  let turn = 1;
  let rise = 0;
  let wide = 0; // how far the scroll has opened the lens
  let closing = null; // the picture waiting behind the shutter
  let touched = false;
  let waited = 0;
  let visible = true;
  let frame = 0;
  let last = 0;
  let time = 0;

  function label() {
    [...frames.children].forEach((button, i) => button.toggleAttribute('aria-current', i === index));
    image.style.objectPosition = `50% ${shots[index].focus * 100}%`;
  }
  async function take(next, byHand = false) {
    touched ||= byHand;
    waited = 0;
    if (next === index || closing !== null) return;
    try { await load(shots[next]); } catch { return; }
    if (closing === null) closing = next;
  }
  /** Behind the closed shutter the picture changes. */
  function change() {
    from = turn > 0.5 ? index : from;
    index = closing;
    closing = null;
    turn = 0;
    image.removeAttribute('srcset'); // from here on the shutter chooses the picture
    image.src = widePhotograph(shots[index].file);
    label();
    load(shots[(index + 1) % shots.length]).catch(() => {});
  }

  function moveLens(seconds) {
    const { width, height } = size;
    const before = { x: lens.x, y: lens.y };
    const goal = pointer.inside ? pointer : {
      x: width * (0.5 + 0.24 * Math.sin(time * 0.37 + 0.9)),
      y: height * (0.42 + 0.13 * Math.sin(time * 0.53)),
    };
    const pull = Math.min(1, seconds * (pointer.inside ? 9 : 1.6));
    lens.x += (goal.x - lens.x) * pull;
    lens.y += (goal.y - lens.y) * pull;
    for (const [speed, at] of [['vx', 'x'], ['vy', 'y']]) {
      const push = clamp((lens[at] - before[at]) / Math.max(0.004, seconds) / 14, -60, 60);
      lens[speed] += (push - lens[speed]) * Math.min(1, seconds * 5);
    }
    lens.shut = clamp(lens.shut + (closing === null ? -seconds / 0.5 : seconds / SHUTTER));
    if (closing !== null && lens.shut === 1) change();
    const rest = clamp(Math.min(width, height) * 0.21, 76, 220) * clamp(rise * 1.6 - 0.6);
    const corner = Math.hypot(Math.max(lens.x, width - lens.x), Math.max(lens.y, height - lens.y)) + 8;
    const opened = wide * wide * (3 - 2 * wide);
    const shut = 1 - lens.shut * lens.shut * (3 - 2 * lens.shut);
    lens.radius = (rest + (corner - rest) * opened) * shut;
  }
  function draw() {
    const now = shots[index];
    const old = shots[from].grains?.ready ? shots[from] : now;
    const { width, height, density, grain } = size;
    photo.style.clipPath = wide === 1 && closing === null && lens.shut === 0 ? 'none' : `circle(${lens.radius.toFixed(1)}px at ${lens.x.toFixed(1)}px ${lens.y.toFixed(1)}px)`;
    ring.style.cssText = `translate:${lens.x.toFixed(1)}px ${lens.y.toFixed(1)}px;--radius:${lens.radius.toFixed(1)}px;opacity:${clamp(lens.radius / 40) * clamp(1 - wide * 3)}`;
    if (!now.grains?.ready) return;
    grains.draw({
      size: [width, height], density, grain, time, pointer: [0, 0], stir: 0, light: series.light,
      crop: [old.focus, old.grains.ratio, now.focus, now.grains.ratio], levels: [...old.levels, ...now.levels],
      lens: [lens.x, lens.y, Math.max(1, lens.radius)], trail: [lens.vx, lens.vy], turn, rise, burst,
    }, { here: old.grains, next: now.grains });
  }
  function tick(now) {
    const seconds = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    time += seconds;
    if (!root.classList.contains('intro-pending') && shots[index].grains?.ready) {
      rise = Math.min(1, rise + seconds / GATHER);
      waited += seconds;
      if (!touched && wide < 0.02 && waited > EVERY) take((index + 1) % shots.length);
    }
    turn = Math.min(1, turn + seconds / FLIGHT);
    moveLens(seconds);
    draw();
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (!size.width || !visible || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const follow = (event) => {
    const box = hero.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.inside = true;
  };
  const leave = () => { pointer.inside = false; };
  hero.addEventListener('pointermove', follow);
  hero.addEventListener('pointerdown', follow);
  for (const type of ['pointerleave', 'pointercancel']) hero.addEventListener(type, leave);
  hero.addEventListener('click', (event) => { if (!event.target.closest('a, button')) take((index + 1) % shots.length, true); });
  document.addEventListener('visibilitychange', update);
  keepFitted(hero, () => {
    const first = !size.width;
    size.width = hero.clientWidth;
    size.height = hero.clientHeight;
    size.density = sharpest(1.5);
    size.grain = clamp(Math.sqrt((size.width * size.height) / 84000), 2.6, 6);
    if (first) Object.assign(lens, { x: size.width / 2, y: size.height * 0.42 });
    grains.resize(size);
    update();
  });
  new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; update(); }).observe(hero);
  label();
  // Only the picture after this one is fetched ahead of time.
  load(shots[0]).then(() => load(shots[1])).catch(() => {});

  return { open(share) { wide = share; } };
}
