/* The photographer's walk, in silver grains. The page holds still while the scroll moves only the walker, step by
   step, in from the right side of the screen and out to the edge. There the view comes closer until it is as wide as the screen, and the grains slowly
   become the photograph. Its sky fades into the brown of the page. Scrolling back undoes it.
   While he walks, his introduction is written in the sky beside him (js/walk-words.js). */
import { keepFitted, sharpest } from './full-resolution.js';
import { clamp, createGrains } from './grains.js';
import { createWords } from './walk-words.js';
import { whileVisible } from './while-visible.js';

const COLUMNS = 20; // of the sheet assets/film/walk.jpg: every step of the walk, one after the other
const ROWS = 11;
const STEPS = COLUMNS * ROWS;
const ENTERS = 9; // the first step with his whole height in the frame. The frame's right side still cuts him,
const EARLY = 0.36; // he sets off this share of a screen before the scene fills it, so he arrives as the last film strip leaves
const WHOLE = 22; // and from this step on he is whole
const RATIO = 9 / 16; // of the film's frame
const WALK_ENDS = 0.58; // parts of the way through the section
const PICTURE_STARTS = 0.69;
const PICTURE_STANDS = 0.92;
const HANDS = 206; // the step at which his hands start for his waist. They are there six steps later
const at = (step) => ((step - ENTERS) / (STEPS - 1 - ENTERS)) * WALK_ENDS;
// When each line is written and when it blows away. The last one waits for his hands, and stays.
const LINES = [
  { comes: [0.02, 0.09], goes: [0.155, 0.195] },
  { comes: [0.185, 0.26], goes: [0.335, 0.375] },
  { comes: [0.365, 0.44], goes: [0.505, 0.54] },
  { comes: [at(HANDS), at(HANDS) + 0.06], goes: [2, 3] },
];
const HEAD = 0.713; // where the standing figure is in the photograph, from its top
const FEET = 0.94;
const CLOSER = 1.3; // how much wider than an upright screen the photograph ends
const SCATTER = 0.3; // how far the colours reach past the photograph's sides while it comes closer, in its widths

const SCENE = `
uniform sampler2D walk, photograph;
uniform vec4 frame; // where the frame of film lies on the screen: left, top, width, height
uniform vec2 trail;
uniform vec3 orange, ground; // the tint of the photograph, the same as in css/home.css
uniform float number, pace, arrive, become;
const vec2 sheet = vec2(${COLUMNS}., ${ROWS}.);
float shade(float n, vec2 q) {
  // Past its sides the view runs on, folded back and forth over the part where nobody stands.
  if (q.x < 0.) { q.x = .7 - abs(mod(-q.x, 1.4) - .7); n = 0.; }
  if (q.x > 1.) { q.x = .3 + abs(mod(q.x - 1., 1.4) - .7); n = ${STEPS - 1}.; }
  n = clamp(n, 0., ${STEPS - 1}.);
  vec2 at = vec2(mod(n, sheet.x), floor(n / sheet.x));
  return texture(walk, (at + clamp(q, vec2(.005), vec2(.995))) / sheet).r;
}
// The view without him: he is on the right in the first step and on the left in the last one.
float view(vec2 q) { return mix(shade(0., q), shade(${STEPS - 1}., q), smoothstep(.35, .6, q.x)); }
// His height in the frame. He walks straight away from the camera, so it shrinks evenly in perspective.
float height(float n) { return 1. / (1.3 + .0148 * (min(n, 170.) - ${WHOLE}.)); }
// On a wide screen the frame's right side is far from the screen's. He starts past the screen's side, where nobody
// sees him cut, and comes over to his own place in the film in a straight line.
float aside(float n) {
  float gap = max(0., (size.x - frame.x) / frame.z - 1.);
  float outside = .4 * pow(clamp((${WHOLE}. - n) / ${WHOLE - ENTERS}., 0., 1.), 1.2);
  return outside + gap * clamp((height(n) - height(170.)) / (height(${WHOLE}.) - height(170.)), 0., 1.);
}
// Only what is dark around him is him, and not the dark spots on the rock.
float body(float n, vec2 q) {
  float tall = height(n);
  float middle = .7 + 1.4 * (tall - .72);
  if (abs(q.x - middle) > tall * .3 + .06 || q.y < .92 - tall || q.x > 1. || q.x < 0.) return 0.;
  return smoothstep(.2, .08, shade(n, q));
}
float ease(float x) { return x < .5 ? 4. * x * x * x : 1. - pow(2. - 2. * x, 3.) / 2.; }
void main() {
  float own = hash(cell), other = hash(cell + 7.);
  vec2 start = cell * size;
  vec2 q = (start - frame.xy) / frame.zw;
  // Each grain goes to the next step at its own moment, so a leg never shows twice.
  float n = floor(number + own);
  float l = view(q);
  vec2 his = q - vec2(aside(number), 0.);
  float beyond = max(0., abs(q.x - .5) - .5);
  float figure = body(n, his);
  // The sky lights him from above and from the right, so he has a round side and a dark one.
  vec2 light = vec2(.8, -.36);
  float rim = figure * (1. - (body(n, his + light * .014) + body(n, his + light * .036) + body(n, his + light * .064)) / 3.);
  rim += figure * (1. - body(n, his - vec2(.02, .008))) * .3;
  float scene = smoothstep(.74, .2, l) * .45 * exp(-beyond * .8);
  // Some grains let go late: they hang where the walker just was and drift up like dust.
  float late = step(.7, other) * (1. - figure);
  float ago = floor(number - sign(pace) * (2. + own * 9.));
  float before = late * body(ago, q - vec2(aside(ago), 0.)) * min(1., abs(pace) * .08);
  float bright = max(max(figure * (.6 + .4 * min(rim, 1.)), scene), before * .6 * (1. - own * .5));

  // First the view comes closer, then the real colours spread out from the standing figure.
  vec2 far = (q - vec2(.1, .82)) * vec2(${RATIO}, 1.);
  float turn = ease(clamp((become - .3) * 3.2 - length(far) * .8 - own * .4, 0., 1.));
  turn *= smoothstep(0., .25, (1. - max(0., beyond - .1) / ${SCATTER}) * 1.25 - other);
  // The photograph comes out of the brown of the page above his head and goes back into it at the foot.
  float top = max(0., frame.y), head = frame.y + frame.w * ${HEAD};
  float there = smoothstep(top, top + min((head - top) * 1.5, size.y * .44), start.y) * smoothstep(size.y, size.y * .84, start.y);
  there = max(there, figure);
  float loose = sin(turn * 3.1416);

  vec2 p = start + flow(cell) * (1. + bright * 1.4) * (1. - turn);
  p += vec2(own - .5, -.4 - own) * before * 26.;
  p += (vec2(own, other) - .5) * loose * grain * 5.;
  vec2 off = p - pointer;
  float near = exp(-dot(off, off) / (size.y * size.y * .014)) * stir * (1. - turn * .6);
  // In the silver they make way for the pointer. In the photograph they only come loose.
  p += (mix(normalize(off + .001) * own, vec2(own, other) - .5, turn) * 42. + trail * (.6 + other)) * near;
  float twinkle = mix(.88 + .12 * sin(time * (1. + own * 3.) + other * 6.28), 1., turn * there);
  float clear = mix(smoothstep(0., .16, cell.y) * (1. - smoothstep(.9, 1., cell.y)) * arrive, pow(there, 1.6), turn);
  float silver = (pow(bright, .8) * 1.16 + .1 + near * .24) * twinkle * mix(.4, 1., clear);
  place(p, mix(silver, mix(.4, 1.72, smoothstep(0., .3, there)), turn)); // at 1.72 neighbouring grains close every gap

  vec3 silvers = mix(vec3(.56, .24, .04), mix(vec3(.98, .5, .06), vec3(1., .86, .62), smoothstep(.6, 1., bright) * mix(.16, 1., step(.8, own))), smoothstep(0., .6, bright));
  // Past its sides the picture is mirrored. Beside the figure the colours come from a little farther in,
  // so he never shows twice.
  vec2 across = 1. - abs(1. - abs(q));
  vec3 real = texture(photograph, across).rgb;
  float beside = step(q.x, 0.) * smoothstep(.67, .72, q.y) * smoothstep(.935, .92, q.y);
  real = mix(real, texture(photograph, vec2(across.x + .22, across.y)).rgb, beside);
  real = 1. - (1. - dot(real, vec3(.3, .59, .11)) * orange) * (1. - ground);
  tint = vec4(mix(silvers, real, smoothstep(.2, .9, turn)), mix(smoothstep(0., .2, bright + near * .2), 1., turn) * clear);
}`;

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const about = document.querySelector('.home-about');
const canvas = Object.assign(document.createElement('canvas'), { className: 'walk__grains' });
const grains = still ? null : createGrains(canvas, SCENE);
if (grains) start();

function start() {
  const screen = Object.assign(document.createElement('div'), { className: 'walk__screen' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The photographer walks out to the edge of a rock and looks over the city');
  const text = about.querySelector('.home-about__words');
  screen.append(canvas, text);
  about.className = 'walk';
  about.setAttribute('data-still-ground', '');
  about.replaceChildren(screen);
  const words = createWords(grains, screen, text);

  const pictures = { walk: grains.picture('assets/film/walk.jpg', { grey: true }), photograph: grains.picture('assets/film/walk-end.jpg') };
  const style = getComputedStyle(screen);
  const colour = (name) => style.getPropertyValue(name).trim().match(/[\da-f]{2}/gi).map((part) => parseInt(part, 16) / 255);
  const tint = { orange: colour('--photo-orange'), ground: colour('--photo-ground') };
  const size = { width: 0, height: 0, density: 1, grain: 4 };
  const pointer = { x: 0, y: 0, inside: false };
  const spot = { x: 0, y: 0, vx: 0, vy: 0 };
  const now = { step: ENTERS, pace: 0, become: 0, stir: 0, time: 0, along: 0 };

  /** The frame stands a little lower than the screen while the walk goes on, and then comes closer until the
      photograph is as wide as the screen. An upright screen is narrow: there it comes closer still, to the side of the
      photograph where he stands, or the view would step back from him. He stands with room above his head and rock
      under his feet, and the photograph always reaches the foot of the screen. */
  function layFrame(grown, upright) {
    const tall = (size.width / RATIO) * (1 + CLOSER * upright);
    const end = Math.max(size.height - tall, Math.min(size.height * 0.28 - tall * HEAD, size.height * 0.92 - tall * FEET));
    const height = size.height * 0.92 * (1 - grown) + tall * grown;
    const width = height * RATIO;
    const side = mix((size.width - width) / 2, size.width * 0.14, grown * upright); // with room at his back
    return [side, size.height * 0.04 * (1 - grown) + end * grown, width, height];
  }
  /** The middle of him on the screen and his height there: the same numbers as in the shader. */
  function findWalker([left, top, width, height]) {
    const tall = (step) => 1 / (1.3 + 0.0148 * (Math.min(step, 170) - WHOLE));
    const gap = Math.max(0, (size.width - left) / width - 1);
    const aside = 0.4 * clamp((WHOLE - now.step) / (WHOLE - ENTERS)) ** 1.2 + gap * clamp((tall(now.step) - tall(170)) / (tall(WHOLE) - tall(170)));
    const his = tall(now.step);
    return [left + (0.7 + 1.4 * (his - 0.72) + aside) * width, top + (0.92 - his / 2) * height, his * height];
  }
  const mix = (from, to, share) => from + (to - from) * share;
  const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);

  keepFitted(screen, () => {
    size.width = screen.clientWidth;
    size.height = screen.clientHeight;
    size.density = sharpest(size.width < 600 ? 2 : 1.5);
    size.grain = clamp(Math.sqrt((size.width * size.height) / 96000), 2, 5);
    grains.resize(size);
    words.resize(size);
  });
  about.addEventListener('pointermove', (event) => {
    const box = screen.getBoundingClientRect();
    Object.assign(pointer, { x: event.clientX - box.left, y: event.clientY - box.top, inside: event.pointerType !== 'touch' });
  });
  about.addEventListener('pointerleave', () => { pointer.inside = false; });

  whileVisible(about, (seconds) => {
    if (!pictures.walk.ready || !pictures.photograph.ready || !size.width) return;
    now.time += seconds;
    const box = about.getBoundingClientRect();
    const early = EARLY * size.height;
    const along = clamp((early - box.top) / (box.height - size.height + early));
    const step = now.step;
    now.step += (ENTERS + clamp(along / WALK_ENDS) * (STEPS - 1 - ENTERS) - step) * Math.min(1, seconds * 6);
    now.pace += ((now.step - step) / seconds - now.pace) * Math.min(1, seconds * 6);
    // Slower than the hand that scrolls, so the photograph always comes up gently.
    now.become += (clamp((along - PICTURE_STARTS) / (PICTURE_STANDS - PICTURE_STARTS)) - now.become) * Math.min(1, seconds * 3);
    now.along += (along - now.along) * Math.min(1, seconds * 5);
    now.stir += ((pointer.inside ? 1 : 0) - now.stir) * Math.min(1, seconds * 4);
    for (const [speed, at] of [['vx', 'x'], ['vy', 'y']]) {
      const before = spot[at];
      spot[at] += (pointer[at] - spot[at]) * Math.min(1, seconds * 9);
      spot[speed] += (clamp((spot[at] - before) / seconds / 12, -60, 60) - spot[speed]) * Math.min(1, seconds * 5);
    }
    const grown = ease(clamp(now.become / 0.56));
    // An upright screen is narrower than the film. Once he has come to its middle, the view goes along with him.
    const upright = clamp((0.75 - size.width / size.height) / 0.15);
    const frame = layFrame(grown, upright);
    const walker = findWalker(frame);
    const follow = Math.max(0, size.width / 2 - walker[0]) * (1 - grown) * upright;
    frame[0] += follow;
    walker[0] += follow;
    grains.draw({
      size: [size.width, size.height], density: size.density, grain: size.grain, time: now.time, stir: now.stir,
      pointer: [spot.x, spot.y], trail: [spot.vx, spot.vy], frame,
      number: now.step, ...tint, pace: now.pace, become: now.become, arrive: clamp(1.1 - box.top / size.height),
    }, pictures);
    const share = ([from, to]) => clamp((now.along - from) / (to - from));
    words.draw({ come: LINES.map(({ comes }) => share(comes)), gone: LINES.map(({ goes }) => share(goes)), zoom: grown, fade: clamp((now.become - 0.36) / 0.36), time: now.time, stir: now.stir, pointer: [spot.x, spot.y], walker });
  });
}
