/* The sun and the full moon of the footer. Both are worked out point by point once, the first time they are needed,
   and from then on they are only pictures to place, so they cost next to nothing to draw. */
const SUN_REACH = 9; // how far the light goes, in radii of the disc
const MOON_REACH = 5;
const smooth = (from, to, value) => { const t = Math.max(0, Math.min(1, (value - from) / (to - from))); return t * t * (3 - 2 * t); };

/** A square picture. `paint(x, y)` gives [red, green, blue, opacity], with x and y in radii of the disc. */
function makePicture(side, reach, paint) {
  const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
  const context = canvas.getContext('2d');
  const image = context.createImageData(side, side);
  for (let i = 0; i < side * side; i++) {
    const x = (((i % side) + 0.5) / side * 2 - 1) * reach;
    const y = ((Math.floor(i / side) + 0.5) / side * 2 - 1) * reach;
    const [red, green, blue, opacity] = paint(x, y);
    const grit = Math.random() - 0.5; // keeps the long fades free of rings
    image.data.set([red, green, blue, opacity * 255 + grit], i * 4);
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** A disc too bright to look at: no outline, only light that falls off. `core`, `rim` and `air` are its colours. */
const makeSun = (core, rim, air) => makePicture(480, SUN_REACH, (x, y) => {
  const far = Math.hypot(x, y);
  const disc = 1 - smooth(0.82, 1.14, far);
  const edge = Math.min(1, far) ** 3;
  const fade = 1 - smooth(SUN_REACH * 0.5, SUN_REACH, far);
  const light = (0.72 * Math.exp(-Math.max(0, far - 0.9) * 1.15) + 0.36 / (1 + far * far * 0.22)) * fade;
  const whole = disc + light * (1 - disc);
  const hot = Math.exp(-Math.max(0, far - 0.95) * 2.6);
  const colour = [0, 1, 2].map((i) => {
    const inside = core[i] + (rim[i] - core[i]) * edge;
    const outside = air[i] + (rim[i] - air[i]) * hot;
    return inside * disc + outside * (1 - disc);
  });
  return [...colour, whole];
});

// The seas of the near side: place, size and depth, in radii, with north up.
const SEAS = [
  [-0.3, -0.45, 0.32, 0.28, 1], [0.2, -0.42, 0.2, 0.17, 1], [0.42, -0.14, 0.25, 0.19, 1], [0.76, -0.28, 0.1, 0.12, 1],
  [0.64, 0.1, 0.14, 0.2, 0.8], [0.42, 0.27, 0.11, 0.11, 0.8], [-0.66, -0.12, 0.26, 0.44, 0.85], [-0.52, 0.42, 0.13, 0.13, 0.9],
  [-0.2, 0.34, 0.24, 0.17, 0.75], [0.02, -0.77, 0.46, 0.06, 0.6], [-0.05, 0.02, 0.2, 0.14, 0.5],
];
// Young craters, with the bright dust they threw out: place, size, length of the rays.
const CRATERS = [[-0.1, 0.7, 0.05, 0.75], [-0.36, -0.16, 0.045, 0.24], [-0.62, -0.13, 0.03, 0.16], [0.6, 0.45, 0.03, 0.2]];

function noise(x, y) {
  const at = (column, row) => { const n = Math.sin(column * 127.1 + row * 311.7) * 43758.5453; return n - Math.floor(n); };
  const column = Math.floor(x);
  const row = Math.floor(y);
  const across = smooth(0, 1, x - column);
  const down = smooth(0, 1, y - row);
  const top = at(column, row) * (1 - across) + at(column + 1, row) * across;
  return top * (1 - down) + (at(column, row + 1) * (1 - across) + at(column + 1, row + 1) * across) * down;
}
const rough = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 5) * 0.15;

const makeMoon = () => makePicture(400, 1.04, (x, y) => {
  const far = Math.hypot(x, y);
  const cover = 1 - smooth(0.985, 1.015, far);
  if (!cover) return [0, 0, 0, 0];
  const bend = rough(x * 5 + 20, y * 5 + 20) - 0.5; // so no sea has a smooth shore
  let sea = 0;
  for (const [left, top, wide, tall, depth] of SEAS) {
    const reach = Math.hypot((x - left) / wide, (y - top) / tall) + bend * 0.9;
    sea = Math.max(sea, depth * (1 - smooth(0.72, 1.16, reach)));
  }
  let shine = 0.86 + (rough(x * 9, y * 9) - 0.5) * 0.16 - sea * (0.34 + bend * 0.14);
  for (const [left, top, wide, long] of CRATERS) {
    const away = Math.hypot(x - left, y - top);
    const ray = noise(Math.atan2(y - top, x - left) * 5 + 40, left * 9) ** 3;
    shine += 0.16 * (1 - smooth(wide * 0.4, wide * 1.8, away)) + 0.26 * ray * Math.max(0, 1 - away / long);
  }
  shine *= 1 - 0.2 * Math.min(1, far) ** 6; // lit from the front, so it hardly darkens towards the side
  return [255 * shine, 240 * shine, 218 * shine, cover];
});
const makeMoonlight = () => makePicture(240, MOON_REACH, (x, y) => {
  const far = Math.hypot(x, y);
  return [255, 226, 190, (0.34 * Math.exp(-Math.max(0, far - 1) * 1.7) + 0.12 / (1 + far * far * 0.3)) * (1 - smooth(MOON_REACH * 0.5, MOON_REACH, far))];
});

let pictures;
const place = (context, picture, x, y, wide, tall = wide) => context.drawImage(picture, x - wide, y - tall, wide * 2, tall * 2);

/** `low` is 1 on the horizon, where thick air turns the sun orange and presses it a little flat, and 0 overhead. */
export function drawSunlight(context, x, y, radius, { strength, low, time }) {
  pictures ??= {
    high: makeSun([255, 252, 240], [255, 222, 150], [245, 140, 36]),
    low: makeSun([255, 226, 160], [255, 146, 44], [226, 84, 10]),
    moon: makeMoon(), moonlight: makeMoonlight(),
  };
  const warm = smooth(0.15, 0.8, low);
  const reach = radius * SUN_REACH * (1 + 0.012 * Math.sin(time * 0.7) + 0.008 * Math.sin(time * 1.9));
  context.save();
  for (const [picture, share] of [[pictures.high, 1], [pictures.low, warm]]) {
    context.globalAlpha = strength * share;
    if (share) place(context, picture, x, y, reach * (1 + 0.12 * warm), reach * (1 + 0.04 * warm));
  }
  context.restore();
}

export function drawFullMoon(context, x, y, radius, strength) {
  context.save();
  context.globalAlpha = strength;
  place(context, pictures.moonlight, x, y, radius * MOON_REACH);
  place(context, pictures.moon, x, y, radius * 1.04);
  context.restore();
}
