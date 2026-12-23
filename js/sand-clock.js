/* The sand clock of the intro. The mark of the logo, stood upright, is an hourglass: its ribbon is the glass, and the
   sand runs from one ring into the other. When it blows up, its grains fly out and land as the page: the letters of
   the title and the logo. The rest of the page gathers its own grains at the same moment. js/intro.js decides when. */
import { sharpest } from './full-resolution.js';
import { clamp, createGrains } from './grains.js';

const SCENE = `
in vec3 mark; // sand: where it lies in the lower ring, and its turn to fall. The ribbon has no turn (-1)
in vec2 goal; // its place in the page, in pixels. Below zero it has none, and is only splash
uniform vec3 clock; // the middle, and the height
uniform float drain, spin, whirl, burst, fade;
void main() {
  float self = hash(cell), own = hash(cell * 31. + goal * .017), other = hash(cell * 17. + goal * .031 + 3.);
  float isSand = step(0., mark.z);
  vec2 c = cell;
  float moving = 0.;
  if (isSand > .5) {
    float t = clamp((drain * 1.24 - mark.z) / .24, 0., 1.);
    float slide = min(1., t * 2.), drop = max(0., t * 2. - 1.);
    float thin = (self - .5) * .014;
    c = t < .5 ? mix(cell, vec2(thin, 0.), slide * slide) : vec2(mix(thin, mark.x, drop * drop * drop), mark.y * drop * drop);
    moving = step(.001, t) * step(t, .999);
  }
  // Round it goes, and the grains lean outwards.
  c *= 1. + whirl * (.04 + .1 * self * self);
  float s = sin(spin), k = cos(spin);
  vec2 turned = vec2(k * c.x - s * c.y, s * c.x + k * c.y) * clock.z;
  vec2 p = clock.xy + turned + flow(cell * 4.) * (.35 + whirl * 1.6);

  float thrown = 1. - exp(-burst * 8.);
  vec2 way = normalize(turned + (vec2(own, other) - .5) * clock.z * .5);
  float reach = (.12 + .88 * own * own) * max(size.x * .5, size.y * .62);
  vec2 blown = p + (way + vec2(-way.y, way.x) * .45) * reach * thrown + flow(way + own) * 26. * burst + vec2(0., size.y * .16 * burst * burst);
  float hasGoal = step(0., goal.x);
  float land = clamp((burst - .2 - .2 * other) / .52, 0., 1.);
  land = land * land * land * (land * (land * 6. - 15.) + 10.) * hasGoal;
  p = mix(mix(p, blown, step(.0001, burst)), goal, land);

  vec3 ribbon = mix(vec3(.93, .5, 0.), vec3(1., .68, .3), step(.8, self) * .8);
  vec3 sand = mix(vec3(1., .84, .62), vec3(1., .66, .26), step(.72, self));
  vec3 colour = mix(ribbon, sand, isSand);
  colour = mix(colour, vec3(1., .9, .74), max(whirl * .5, step(.0001, burst) * exp(-burst * 5.)));
  colour = mix(colour, vec3(1., .97, .94), smoothstep(.3, 1., land));
  float splash = (1. - hasGoal) * smoothstep(.12, .8, burst);
  float twinkle = .92 + .08 * sin(time * (2. + self * 4.) + self * 40.);
  float scale = mix(1.1, 1., isSand) * twinkle + moving * .1;
  place(p, mix(scale * (1. + burst * .8 * (1. - land)), 1.16, land));
  tint = vec4(colour, (1. - splash) * (1. - fade) * mix(1., .9, isSand));
}`;

// The mark in its own drawing: 241.2 wide, with the two rings 53.8 to either side of the middle.
const MARK = { x: 95.4, y: 149.1, width: 241.2, height: 133.9, middle: [216, 216] };
const RING = 53.8 / MARK.width;
const ROOM = 37 / MARK.width; // how far the sand reaches inside a ring
const SLOPE = 0.34; // of the hollow that forms above and of the heap that grows below

/** Every point of a honeycomb inside a box for which `test` holds. */
function comb(left, top, width, height, step, test) {
  const found = [];
  for (let row = 0; row * step * 0.87 <= height; row++) {
    for (let column = 0; column * step <= width; column++) {
      const x = left + (column + (row % 2 ? 0.5 : 0)) * step;
      const y = top + row * step * 0.87;
      if (test(x, y)) found.push([x, y]);
    }
  }
  return found;
}
/** Draws on a sheet of paper and tells which points are covered. */
function ink(width, height, sharp, paint) {
  const paper = document.createElement('canvas');
  paper.width = Math.max(1, Math.round(width * sharp));
  paper.height = Math.max(1, Math.round(height * sharp));
  const pen = paper.getContext('2d', { willReadFrequently: true });
  pen.scale(sharp, sharp);
  paint(pen);
  const { data } = pen.getImageData(0, 0, paper.width, paper.height);
  return (x, y) => {
    const column = Math.round(x * sharp);
    const row = Math.round(y * sharp);
    return column >= 0 && row >= 0 && column < paper.width && row < paper.height && data[(row * paper.width + column) * 4 + 3] > 120;
  };
}

/** Returns null where WebGL 2 is missing. */
export async function createSandClock(canvas) {
  const grains = createGrains(canvas, SCENE);
  if (!grains) return null;
  const [drawing, logo] = await Promise.all(['assets/logo/icon.svg', 'assets/logo/logo.svg'].map(async (source) => {
    if (!source.endsWith('icon.svg')) return Object.assign(new Image(), { src: source });
    return (await fetch(source)).text();
  }));
  const ribbon = new Path2D(new DOMParser().parseFromString(drawing, 'image/svg+xml').querySelector('path.tgs-mark').getAttribute('d'));
  const width = innerWidth;
  const height = innerHeight;
  const density = sharpest(2);
  const tall = Math.min(height * 0.46, width * 0.84, 400);
  const grain = Math.max(2.2, tall / 128);
  grains.resize({ width, height, density });

  // The glass: the ribbon of the mark, turned upright.
  const unit = tall / MARK.width;
  const across = MARK.height * unit;
  const isRibbon = ink(across, tall, 2, (pen) => {
    pen.translate(across / 2, tall / 2);
    pen.rotate(Math.PI / 2);
    pen.scale(unit, unit);
    pen.translate(-MARK.middle[0], -MARK.middle[1]);
    pen.fill(ribbon);
  });
  const glass = comb(0, 0, across, tall, grain, isRibbon).map(([x, y]) => [(x - across / 2) / tall, (y - tall / 2) / tall, 0, 0, -1]);
  // The sand: what lies at the surface above falls first, and the heap below grows from the bottom up.
  const step = (grain * 0.86) / tall;
  const within = (middle) => (x, y) => Math.hypot(x, y - middle) < ROOM;
  const above = comb(-ROOM, -RING - ROOM * 0.24, ROOM * 2, ROOM * 1.3, step, within(-RING)).sort((a, b) => a[1] + Math.abs(a[0]) * SLOPE - b[1] - Math.abs(b[0]) * SLOPE);
  const below = comb(-ROOM, RING - ROOM, ROOM * 2, ROOM * 2, step, within(RING)).sort((a, b) => b[1] - Math.abs(b[0]) * SLOPE - a[1] + Math.abs(a[0]) * SLOPE);
  const sand = above.map(([x, y], i) => [x, y, ...below[Math.min(i, below.length - 1)], i / above.length]);
  const all = [...glass, ...sand];
  const lay = (goals) => {
    const points = [];
    const most = Math.max(all.length, goals.length);
    for (let i = 0; i < most; i++) points.push(...all[i % all.length], ...(goals[i] ?? [-1, i]));
    grains.scatter(points, [2, 3, 2]);
  };
  lay([]);

  return {
    /** Looks at the page that waits behind the intro, and gives every grain a place in it. */
    aim() {
      const goals = [];
      const onScreen = (box) => box.width > 0 && box.bottom > 0 && box.top < height;
      const name = document.querySelector('.stage__name, .collection-hero__title .poster');
      const nameBox = name?.firstChild && (() => { const range = document.createRange(); range.selectNodeContents(name); return range.getBoundingClientRect(); })();
      if (nameBox && onScreen(nameBox)) {
        const style = getComputedStyle(name);
        const isInk = ink(nameBox.width, nameBox.height, 1, (pen) => {
          pen.font = `${style.fontWeight} ${parseFloat(style.fontSize)}px ${style.fontFamily}`;
          pen.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
          const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText(name.textContent);
          pen.fillText(name.textContent.trim(), 0, (nameBox.height - up - down) / 2 + up);
        });
        for (const [x, y] of comb(0, 0, nameBox.width, nameBox.height, grain * 0.94, isInk)) goals.push([x + nameBox.left, y + nameBox.top]);
      }
      const logoBox = document.querySelector('.top-bar__logo svg')?.getBoundingClientRect();
      if (logoBox && onScreen(logoBox) && logo.complete && logo.naturalWidth) {
        const isInk = ink(logoBox.width, logoBox.height, 2, (pen) => {
          const fit = Math.min(logoBox.width / logo.naturalWidth, logoBox.height / logo.naturalHeight);
          pen.drawImage(logo, (logoBox.width - logo.naturalWidth * fit) / 2, (logoBox.height - logo.naturalHeight * fit) / 2, logo.naturalWidth * fit, logo.naturalHeight * fit);
        });
        for (const [x, y] of comb(0, 0, logoBox.width, logoBox.height, 1.8, isInk)) goals.push([x + logoBox.left, y + logoBox.top]);
      }
      // Mixed, so that every part of the clock goes everywhere, and a third is only splash.
      for (let i = Math.round(goals.length / 3) + 2400; i > 0; i--) goals.push([-1, i]);
      for (let i = goals.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [goals[i], goals[j]] = [goals[j], goals[i]];
      }
      lay(goals);
    },
    draw({ drain, spin, whirl, burst, fade, time, shrink }) {
      grains.draw({
        size: [width, height], density, grain, time, pointer: [0, 0], stir: 0,
        clock: [width / 2, height / 2, tall * shrink], drain, spin, whirl, burst, fade: clamp(fade),
      });
    },
  };
}
