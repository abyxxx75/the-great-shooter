/* The camera is the door between both sites: a big, solid camera on a walnut table that turns all the way round. Its lens
   leads to the 2D site, the screen on its back (back.js) to the lake. The lens ring carries the four names; the sun stands on that
   ring and lights the whole studio. */
import { M, mix } from './gl.js';
import { PLACES } from './light.js';
import { COUNTER, createBack, drawMarks, KEYS, SCREEN } from './back.js';
import { createCounter } from './counter.js';
import { PREVIEW_AT } from './lens.js';
import { BOARD, ROOMS } from './room.js';
import { drawRoomIcons } from './room-switch.js';
import { Mesh, roundRect } from './shapes.js';
import * as S from './shaders.js';

const CHROME = [0.93, 0.84, 0.72];
const BLACK = [0.02, 0.015, 0.012];
const FLOOR = BOARD[0];
const RISE = 0.24; // how much higher the top plate stands, so the name plate has its own place above the lens
const LOW = 1 - 576 / 960; // the logo has the upper part of its picture, the words of the release the rest
const IRIS = { z: 0.97, pin: 0.62 }; // where the blades are, and how far from the middle the pins stand on which they swing
export const RING = { middle: 0.93, inner: 0.8, outer: 1.34 };
/** The ring you turn: twelve grips and a soft hollow between each two. `at` counts 480 steps round it. The fine ridges
    of the grips lie a little deeper, so its edge stays clean when you see it from the front. */
const GRIPS = { many: 12, radius: 1.256, hollow: 0.066, ridge: 0.016 };
const hollows = (at) => { const k = at % 40; return k < 20 ? 0 : GRIPS.hollow * (0.5 - 0.5 * Math.cos(((k - 20) / 20) * Math.PI * 2)); };
const ridges = (at) => { const k = at % 40; return hollows(at) + (k < 20 && (k % 4 === 1 || k % 4 === 2) ? GRIPS.ridge : 0); };
/** The windows of the viewfinder. In the large one you see the counter; on a narrow page only the small one is in sight, so it is there. */
const WINDOWS = [{ x: 1.76, y: 1.36 + RISE, w: 0.46, h: 0.3, size: 1 }, { x: 1.22, y: 1.36 + RISE, w: 0.28, h: 0.2, size: 0.64 }];
/** The round window on the other side of the name plate: through it you see the other room. On a narrow page it comes nearer. */
export const PORT = { x: [-1.52, -1.17], y: 1.36 + RISE, z: 0.6, radius: 0.22 };
/** The release stands on the housing, on the middle line: so it is in sight on every phone. `box` is what can be pressed. */
export const SHUTTER = { y: 2.62, sink: 0.13, box: [[-0.64, 2.26, 0.5], [0.64, 3.04, 0.5]] };
const LABEL = { w: 0.74, h: 0.222, y: 2.44 };
const upright = M.turnX(-Math.PI / 2); // a lathe stood on its end
const behind = M.turnY(Math.PI); // for what is on the back: x to the right and z towards you, as you see it from there
/** The names, cut into the ring: red the names, green the fine scale, blue the marks of paint. */
function drawRing() {
  const side = 2048, unit = side / 2.5;
  const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
  const c = canvas.getContext('2d');
  c.globalCompositeOperation = 'lighter';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  function write(text, middle, radius, font, colour, spread, under = false) {
    c.font = font; c.fillStyle = colour;
    const widths = [...text].map((letter, i) => c.measureText(text.slice(0, i + 1)).width - c.measureText(text.slice(0, i)).width + spread);
    const whole = widths.reduce((a, b) => a + b, 0);
    let at = -whole / 2;
    [...text].forEach((letter, i) => {
      const turn = (at + widths[i] / 2) / (radius * unit) * (under ? 1 : -1);
      const a = (middle * Math.PI) / 180 + turn;
      c.save();
      c.translate(side / 2 + Math.cos(a) * radius * unit, side / 2 - Math.sin(a) * radius * unit);
      c.rotate(under ? -Math.PI / 2 - a : Math.PI / 2 - a);
      c.fillText(letter, 0, 4);
      c.restore();
      at += widths[i];
    });
  }
  for (const { name, angle } of PLACES) write(name, angle, 0.925, '700 118px Satoshi', '#f00', 3);
  write('The Great Shooter', 270, 0.925, '500 66px Satoshi', '#0f0', 12, true);
  for (let i = 0; i < 180; i++) {
    const deg = i * 2, long = deg % 10 === 0;
    if (deg > 232 && deg < 308) continue;
    const a = (deg * Math.PI) / 180;
    const station = PLACES.some(({ angle }) => Math.abs(angle - deg) < 1.1);
    c.strokeStyle = station ? '#00f' : '#0f0'; c.lineWidth = station ? 12 : long ? 5 : 3;
    const from = station ? 1.02 : long ? 1.03 : 1.046;
    c.beginPath();
    for (const r of [from, 1.064]) c.lineTo(side / 2 + Math.cos(a) * r * unit, side / 2 - Math.sin(a) * r * unit);
    c.stroke();
  }
  return canvas;
}
async function drawLogo() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 960 });
  const image = new Image();
  image.src = 'assets/logo/logo.svg';
  const c = canvas.getContext('2d');
  c.font = '700 150px Satoshi'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('Shoot', 640, 576 + 100); c.fillText('Let go', 640, 768 + 100); // black here means ivory on the enamel
  try { await image.decode(); canvas.getContext('2d').drawImage(image, 0, 0, 1280, 576); } catch { /* The plate stays plain. */ }
  return canvas;
}

/** A flat plate that faces you, with its picture. */
function flat(mesh, w, h, y, z, [u0, v0, u1, v1] = [0, 0, 1, 1]) {
  const s = [[-0.5, -0.5, u0, v0], [0.5, -0.5, u1, v0], [0.5, 0.5, u1, v1], [-0.5, 0.5, u0, v1]].map(([a, b, u, v]) => mesh.point([a * w, y + b * h, z], [0, 0, 1], u, v));
  mesh.index.push(s[0], s[1], s[2], s[0], s[2], s[3]);
}

export function createStudio(engine, cloth, programs, lens, room) {
  const { gl } = engine;
  const P = { backdrop: engine.program('backdrop', ...S.BACKDROP), table: engine.program('table', ...S.TABLE), iris: engine.program('iris', ...S.IRIS), sunlit: engine.program('sunlit', ...S.SUNLIT), display: engine.program('display', ...S.DISPLAY), solid: programs.solid };
  const mesh = new Mesh();
  const put = (matrix, build) => mesh.at(matrix, build);
  const plan = (w, d) => roundRect(w, d, d / 2 - 0.001, 22);

  // The body: leather between two plates of brushed metal.
  mesh.as('metal', CHROME);
  put(M.move(0, FLOOR, 0), (m) => m.slab(plan(5.4, 1.2), [[0, 0.05], [0.05, 0], [0.22, 0], [0.25, 0.03]]));
  mesh.as('leather', [0.062, 0.036, 0.022]);
  put(M.move(0, FLOOR + 0.25, 0), (m) => m.slab(plan(5.34, 1.14), [[0, 0.03], [0.02, 0], [2.0, 0], [2.02, 0.03]]));
  mesh.as('metal', CHROME);
  put(M.move(0, 0.87, 0), (m) => m.slab(plan(5.4, 1.2), [[0, 0.03], [0.03, 0], [0.72 + RISE, 0], [0.77 + RISE, 0.012], [0.81 + RISE, 0.06]]));
  // the housing over the lens, on the same middle line: it carries the name plate and the shoe
  put(M.move(0, 0.9, 0), (m) => m.slab(roundRect(1.84, 1.25, 0.1, 8), [[0, 0], [1.28, 0], [1.33, 0.014], [1.36, 0.06]]));
  // a fine black line where leather and metal meet
  mesh.as('black', BLACK);
  for (const y of [FLOOR + 0.24, 0.852]) put(M.move(0, y, 0), (m) => m.slab(plan(5.36, 1.16), [[0, 0], [0.03, 0]]));

  // Windows of the viewfinder.
  const standing = M.turnX(Math.PI / 2);
  for (const { x, y, w, h } of WINDOWS) {
    put(M.all(M.move(x, y, 0.585), standing), (m) => m.as('black', BLACK).slab(roundRect(w + 0.12, h + 0.12, 0.08, 6), [[0, 0], [0.045, 0], [0.06, 0.016], [0.06, 0.05], [0.052, 0.06], [0, 0.06]], true));
    put(M.all(M.move(x, y, 0.585), standing), (m) => m.as('rubber', [0.0012, 0.0008, 0.0006]).slab(roundRect(w + 0.02, h + 0.02, 0.03, 4), [[0, 0], [0.02, 0]]));
  }

  // On top: the dial, the lever that winds the film, and the rewind knob.
  const knob = (x, y, z, r, tall, teeth) => put(M.all(M.move(x, y, z), upright), (m) => {
    m.as('metal', CHROME).lathe([[r - 0.05, tall], [r - 0.012, tall - 0.012], [r, tall - 0.04]], { around: 64 });
    m.lathe([[0, tall], [r - 0.05, tall]], { around: 48 });
    m.lathe([[r, tall - 0.04], [r, 0.05]], { around: teeth * 4, teeth: 0.02 });
    m.as('black', BLACK).lathe([[r - 0.02, 0.05], [r - 0.02, 0]], { around: 48 });
  });
  knob(-1.95, 1.68 + RISE, 0, 0.36, 0.26, 40);
  knob(2.1, 1.68 + RISE, 0, 0.3, 0.34, 36);
  put(M.all(M.move(-1.95, 1.94 + RISE, 0), upright), (m) => m.as('paint', [0.9, 0.3, 0.01]).lathe([[0, 0.006], [0.035, 0.006], [0.035, 0]], { around: 20 }));
  put(M.all(M.move(-1.34, 1.68 + RISE, 0.08), upright), (m) => m.as('metal', CHROME).lathe([[0.15, 0.12], [0.2, 0.12], [0.22, 0.1], [0.22, 0]], { around: 56 }).as('black', BLACK).lathe([[0, 0.05], [0.15, 0.05], [0.15, 0.12]], { around: 40 }));
  // the release: a plate with one word, and a milled collar
  mesh.as('metal', CHROME);
  put(M.move(0, 2.25, 0), (m) => m.slab(roundRect(1.16, 0.96, 0.1, 8), [[0, 0.03], [0.02, 0], [0.33, 0], [0.35, 0.014], [0.37, 0.05]]));
  put(M.all(M.move(0, LABEL.y, 0.475), M.turnX(Math.PI / 2)), (m) => { m.as('metal', CHROME).slab(roundRect(0.98, 0.29, 0.08, 8), [[0, 0], [0.02, 0], [0.03, 0.01]]); m.as('black', BLACK).slab(roundRect(0.94, 0.25, 0.062, 8), [[0.02, 0], [0.034, 0.004]]); });
  put(M.all(M.move(0, SHUTTER.y, 0), upright), (m) => {
    m.as('metal', CHROME).lathe([[0.46, 0.06], [0.46, 0.12]], { around: 46 * 4, teeth: 0.016 }).lathe([[0.37, 0.135], [0.44, 0.135], [0.46, 0.12]], { around: 88 });
    m.as('black', BLACK).lathe([[0, 0.02], [0.37, 0.02], [0.37, 0.135]], { around: 64 });
  });
  // The front: the logo, the self timer, the release of the lens, screws.
  // the name plate: black enamel in a metal rim, halfway between the lens and the top edge, with the logo in its middle
  put(M.all(M.move(0, 1.78, 0.62), M.turnX(Math.PI / 2)), (m) => {
    m.as('metal', CHROME).slab(roundRect(1.34, 0.7, 0.1, 8), [[0, 0], [0.05, 0], [0.065, 0.012]]);
    m.as('black', BLACK).slab(roundRect(1.28, 0.64, 0.074, 8), [[0.05, 0], [0.072, 0.004]]);
  });
  put(M.move(-0.52, 1.78 - 0.234, 0.696), (m) => { const s = [[0, 0, 0, LOW], [1.04, 0, 1, LOW], [1.04, 0.468, 1, 1], [0, 0.468, 0, 1]].map(([x, y, u, v]) => m.as('logo', BLACK).point([x, y, 0], [0, 0, 1], u, v)); m.index.push(s[0], s[1], s[2], s[0], s[2], s[3]); });
  put(M.move(-1.95, -0.1, 0.57), (m) => {
    m.as('metal', CHROME).lathe([[0, 0.12], [0.12, 0.12], [0.15, 0.09], [0.15, 0]], { around: 40 });
    m.at(M.move(0, -0.34, 0.06), (k) => k.at(M.turnX(Math.PI / 2), (j) => j.slab(roundRect(0.14, 0.72, 0.068, 8), [[0, 0.01], [0.012, 0], [0.04, 0], [0.056, 0.014]])));
    m.as('paint', [0.9, 0.3, 0.01]).at(M.move(0, -0.58, 0.118), (k) => k.lathe([[0, 0.002], [0.03, 0.002], [0.03, 0]], { around: 20 }));
  });
  put(M.move(1.5, -0.62, 0.57), (m) => m.as('metal', CHROME).lathe([[0, 0.1], [0.09, 0.1], [0.11, 0.08], [0.11, 0]], { around: 36 }));
  for (const [x, y] of [[-2.3, 1.1], [2.3, 1.1], [-2.3, 1.5 + RISE], [2.35, 1.5 + RISE]]) put(M.move(x * 0.9, y, 0.6), (m) => m.as('metal', [0.6, 0.5, 0.4]).lathe([[0, 0.008], [0.03, 0.008], [0.04, 0]], { around: 16 }));
  for (const s of [-1, 1]) put(M.all(M.move(s * 2.7, 1.2, 0), M.turnY(s * Math.PI / 2)), (m) => m.as('metal', CHROME).lathe([[0, 0.08], [0.07, 0.08], [0.09, 0.05], [0.09, 0]], { around: 24 }).lathe([[0.1, 0.11], [0.15, 0.11], [0.15, 0.07], [0.1, 0.07], [0.1, 0.11]], { around: 32 }));

  // The back is in back.js.

  // The lens, from deep inside to the front, over the ring with the names, and back along the barrel.
  mesh.as('black', [0.012, 0.009, 0.008]);
  mesh.as('rubber', [0.0004, 0.0003, 0.0003]).lathe([[0, 0.8], [0.66, 0.8]], { around: 48 }).as('black', [0.012, 0.009, 0.008]);
  mesh.lathe([[0.64, 0.82], [0.64, 1.1], [0.69, 1.12], [0.69, 1.24], [0.74, 1.26], [0.74, 1.38], [0.79, 1.4], [0.79, 1.43]], { around: 120 });
  mesh.as('names').lathe([[0.79, 1.43], [1.075, 1.53]], { around: 160 });
  mesh.as('black', BLACK).lathe([[1.12, 1.42], [1.12, 1.04]], { around: 96 });
  mesh.as('metal', CHROME).lathe([[1.1, 1.04], [1.155, 1.04], [1.165, 1.03]], { around: 120 }).lathe([[1.165, 1.03], [1.165, 0.92]], { around: 120 * 4, teeth: 0.012 });
  mesh.as('black', BLACK).lathe([[1.14, 0.92], [1.14, 0.76]], { around: 96 });
  mesh.as('metal', CHROME).lathe([[1.14, 0.75], [1.27, 0.75], [1.3, 0.72], [1.3, 0.59]], { around: 140 });
  put(M.move(0, 1.1, 0.84), (m) => m.as('paint', [1, 0.34, 0.01]).at(M.turnX(-Math.PI / 2), (k) => k.lathe([[0, 0.05], [0.04, 0.05], [0.045, 0.03]], { around: 20 })));
  const body = engine.solid(mesh);
  // The ring round it turns with the sun, which sits on it.
  const turning = new Mesh().as('metal', CHROME).lathe([[1.075, 1.53], [1.09, 1.56], [1.12, 1.56], [1.135, 1.53], [1.135, 1.5]], { around: 160 });
  const { radius: wide } = GRIPS, around = GRIPS.many * 40, smoothly = { around, teeth: hollows }, ridged = { around, teeth: ridges };
  turning.as('black', BLACK).lathe([[1.135, 1.5], [1.135, 1.4]], { around: 120 });
  turning.as('satin', [0.012, 0.0095, 0.008]).lathe([[1.1, 1.424], [wide - 0.018, 1.424]], smoothly);
  turning.as('metal', CHROME).lathe([[wide - 0.018, 1.424], [wide, 1.404], [wide, 1.39]], smoothly);
  turning.as('black', [0.026, 0.02, 0.016]).lathe([[wide - 0.004, 1.39], [wide - 0.004, 1.14]], ridged);
  turning.as('metal', CHROME).lathe([[wide, 1.14], [wide, 1.126], [wide - 0.018, 1.106]], smoothly).as('black', BLACK).lathe([[wide - 0.018, 1.106], [1.1, 1.106]], smoothly);
  turning.as('metal', CHROME).at(M.move(1.105, 0, 1.55), (m) => m.lathe([[0.045, 0.02], [0.06, 0.02], [0.068, 0.008], [0.068, 0]], { around: 28 })); // the seat of the sun
  turning.as('paint', [1, 0.34, 0.01]).at(M.move(1.178, 0, 1.422), (m) => m.lathe([[0, 0.008], [0.016, 0.008], [0.02, 0]], { around: 16 }));
  const ringOf = engine.solid(turning);

  const press = engine.solid(new Mesh().as('paint', [0.42, 0.095, 0.003]).at(upright, (m) => m.lathe([[0, 0.32], [0.14, 0.317], [0.24, 0.304], [0.31, 0.275], [0.342, 0.235], [0.35, 0.2]], { around: 72, soft: true }).lathe([[0.35, 0.2], [0.35, -0.1]], { around: 72 })));
  // the light that says: here. A band of lit glass under the collar; the button glows with it.
  const band = engine.solid(new Mesh().as('lamp', [3.4, 0.82, 0.03]).at(upright, (m) => m.lathe([[0.47, 0], [0.475, 0.03], [0.47, 0.06]], { around: 88, soft: true })));
  const words = [576, 768].map((top) => {
    const low = 1 - (top + 192) / 960, high = 1 - top / 960, plate = new Mesh().as('logo', BLACK);
    for (const side of [M.one(), behind]) plate.at(side, (m) => flat(m, LABEL.w, LABEL.h, LABEL.y, 0.512, [0.25, low, 0.75, high]));
    return engine.solid(plate);
  });
  const counter = createCounter(engine);
  const dark = WINDOWS.map(({ w, h }, i) => engine.solid(new Mesh().as('window', i ? [0.2, 0.12, 0.05] : [0.05, 0.026, 0.01]).at(standing, (m) => m.slab(roundRect(w, h, 0.03, 4), [[0, 0], [0.006, 0]]))));
  const clear = [...WINDOWS, COUNTER].map(({ w, h }) => engine.solid(new Mesh().as('glass').at(standing, (m) => m.slab(roundRect(w, h, 0.03, 4), [[0, 0], [0.002, 0]]))));
  // the round window: a milled rim, the wheel with the glasses behind it, and a small lens over both
  const port = engine.solid(new Mesh().as('metal', CHROME).lathe([[0.172, 0.05], [0.18, 0.064], [0.204, 0.064], [0.214, 0.052]], { around: 88 }).lathe([[0.214, 0.052], [0.214, 0.012]], { around: 36 * 4, teeth: 0.007 }).lathe([[0.214, 0.012], [0.22, 0]], { around: 64 })
    .as('black', BLACK).lathe([[0.158, 0.018], [0.172, 0.05]], { around: 64 }).as('filters').lathe([[0, 0.018], [0.16, 0.018]], { around: 48 }));
  const portGlass = engine.solid(new Mesh().as('glass').lathe(Array.from({ length: 7 }, (_, i) => [(i / 6) * 0.172, 0.048 + 0.026 * (1 - (i / 6) ** 2)]), { around: 48, soft: true }));
  const icons = engine.picture(drawRoomIcons(ROOMS.map(({ id }) => id)));
  const rear = createBack(engine), overlay = engine.picture(drawMarks(''));
  const crank = engine.solid(new Mesh().as('metal', CHROME).at(M.move(-0.36, 0, 0), (m) => m.slab(roundRect(0.94, 0.2, 0.098, 10), [[0, 0.01], [0.012, 0], [0.045, 0], [0.06, 0.014]])).as('black', BLACK).at(M.move(-0.72, 0.05, 0.02), (m) => m.box(0.18, 0.05, 0.16, 0.03)));
  const iris = engine.solid(new Mesh().as('black').lathe(Array.from({ length: 9 }, (_, i) => [(i / 8) * 0.655, IRIS.z + 0.05 * (1 - (i / 8) ** 2)]), { around: 64, soft: true })); // a little domed, as the blades lie on one another
  const dome = (radius, z, high) => engine.solid(new Mesh().as('glass').lathe(Array.from({ length: 13 }, (_, i) => { const r = (i / 12) * radius; return [r, z + high * Math.sqrt(Math.max(0, 1 - (r / radius) ** 2 * 0.86))]; }), { around: 64, soft: true }));
  const sunBead = engine.solid(new Mesh().as('lamp', [9, 4.6, 1.5]).ball(0.05));
  const glasses = [dome(0.63, 0.99, 0.2), dome(0.775, 1.18, 0.3)];
  const hole = engine.solid(new Mesh().lathe([[0, PREVIEW_AT.z], [PREVIEW_AT.radius, PREVIEW_AT.z]], { around: 48 }));
  const table = engine.shape({ points: [[-1, 30], [1, 30], [1, BOARD[1]], [-1, 30], [1, BOARD[1]], [-1, BOARD[1]]].flatMap(([side, z]) => [side * BOARD[2], FLOOR, z]), shares: [3] });
  const names = engine.picture(drawRing());
  const logo = engine.picture(null);
  drawLogo().then((canvas) => logo.fill(canvas));

  return {
    /** The two drums that show how many photographs the gallery has. */
    counter,
    /** What the screen writes over its picture. */
    write(name, value) { overlay.fill(drawMarks(name, value)); },
    /** Sunlight over the whole picture, to be seen through the lens. `middle` is where the lens is. */
    sunlight(view, { time, middle, strong }) {
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      P.sunlit.use({ cloth, time, strong, middle_: middle, ratio: view.aspect > 1 ? [view.aspect, 1] : [1, 1 / view.aspect] });
      engine.cover();
    },
    /** `spin` is how far the camera is turned, `open` 0..1 the iris, `pressed` the shutter, `held` changes its word, `glow` is
        its light. `back` tells how the controls on its back stand (`play`) and what its screen shows. What was drawn before
        shows `through` the lens or, at the end of a flight, through the screen. */
    draw(view, light, { time, model, spin, open, pressed, through, lift, ring, held, glow, back, pixel, swap }) {
      const narrow = view.aspect < 0.8 ? 1 : 0, { play } = back, { swing, out } = play.screen;
      const shared = { ...light, view: view.matrix, eye: view.eye, time, cloth, scene: 0, mirror: 0, stretch: [1, 1, 1], names, logo, marks: rear.ringMarks, bead: light.angle, engrave: ring, lamps: 1, hall: 0, ...rear.shade, out_: out, chosen: -9, warm: 0, faint: 0, pushed: 0 };
      const hidden = M.all(model, behind)[10] < -0.35 && !through; // turned away: nothing of the back can be seen
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
      if (through) { // keep what is already behind the open blades
        gl.colorMask(false, false, false, false);
        P.solid.use(shared, { model: through === 'lens' ? model : M.by(model, swing) });
        (through === 'lens' ? hole : rear.screen).draw();
        gl.colorMask(true, true, true, true);
      }
      const onBack = (base) => {
        P.solid.set({ model: base }); rear.solid.draw();
        counter.draw(P.solid, M.all(base, behind, M.move(COUNTER.x, COUNTER.y, COUNTER.z)));
        const panel = M.by(base, swing);
        for (const [part, marks, place, stops] of [[rear.ring, rear.ringMarks, rear.places.ring, play.zoom], [rear.wheel, rear.wheelMarks, rear.places.wheel, play.time]]) {
          const { model: there, chosen } = place(stops.value);
          P.solid.set({ model: M.by(base, there), chosen, marks, warm: stops.warm }); part.draw();
        }
        if (out > 0.01) {
          const reach = Math.max(0.02, out - 0.12), foot = M.by(base, rear.places.foot);
          P.solid.set({ model: M.by(foot, M.size(1, 1, reach)) }); rear.arm.draw();
          P.solid.set({ model: M.by(foot, M.move(0, 0, reach)) }); rear.joint.draw();
        }
        P.solid.set({ model: panel }); rear.panel.draw();
        rear.key.forEach((key, i) => { P.solid.set({ model: M.by(base, M.move(0, 0, play.keys[i].deep * KEYS.sink)), pushed: play.keys[i].lit }); key.draw(); });
        P.solid.set({ pushed: 0 });
      };
      const turn = (light.angle * Math.PI) / 180, turnedRing = M.turnZ(turn); // the ring stands where the sun stands
      const parts = (base, faint = 0) => {
        P.solid.use(shared, { model: base, faint });
        body.draw();
        if (model[10] > -0.85) { P.solid.set({ model: M.by(base, turnedRing) }); ringOf.draw(); } // else the body hides it
        if (model[10] > -0.4) { // the two windows at the front, with the counter behind one of them
          const here = WINDOWS[narrow], other = WINDOWS[1 - narrow];
          P.solid.set({ model: M.by(base, M.move(other.x, other.y, 0.64)) }); dark[1 - narrow].draw();
          counter.draw(P.solid, M.by(base, M.move(here.x, here.y, 0.64)), here.size);
          P.solid.set({ model: M.by(base, M.move(PORT.x[narrow], PORT.y, PORT.z)), marks: icons, chosen: swap.turn, warm: swap.warm }); port.draw(); P.solid.set({ chosen: -9, warm: 0 });
        }
        P.solid.set({ model: M.by(base, M.move(0, SHUTTER.y - pressed * SHUTTER.sink, 0)), lamps: 1 + glow }); press.draw();
        P.solid.set({ model: M.by(base, M.move(0, SHUTTER.y, 0)), lamps: 0.05 + glow }); band.draw();
        P.solid.set({ model: base, lamps: 1 + glow }); words[held ? 1 : 0].draw();
        P.solid.set({ lamps: 1 });
        P.solid.set({ model: M.all(base, M.move(-1.34, 1.7 + RISE, 0.08), M.turnY(0.18)) }); crank.draw();
        P.solid.set({ model: M.all(base, turnedRing, M.move(1.105, 0, 1.575)) }); sunBead.draw();
        if (!hidden) onBack(base);
      };
      const display = (base, only = 0) => { P.display.use({ view: view.matrix, model: M.by(base, swing), picture: back.picture, marks: overlay, shape: [SCREEN.w * 2, SCREEN.h * 2], looks: back.looks, round_: 0.05 * back.round, lit: back.lit, shown: back.looks, only }); rear.screen.draw(); };
      // the camera first, then its reflection, so that nothing is painted that the camera hides, and then the table over the reflection
      if (!hidden && through !== 'screen') display(model);
      parts(model);
      const flip = M.all(M.move(0, 2 * FLOOR, 0), M.size(1, -1, 1));
      if (!hidden) display(M.by(flip, model));
      parts(M.by(flip, model), 1);
      // the room stands behind everything, so it is painted only where neither the camera nor its reflection is
      P.backdrop.use({ blur: room.blur, room: room.picture, cloth, roomView: room.matrix, eye: view.eye, ahead: view.ahead, right: view.right, up: view.up, open: [view.tan * view.aspect, view.tan], board: BOARD, lift });
      engine.cover();
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      P.table.use(light, { view: view.matrix, eye: view.eye, cloth, model: M.one(), lift, turned: [Math.cos(spin), Math.sin(spin)], board: BOARD, roomTone: room.tone() });
      table.draw();
      gl.disable(gl.BLEND);
      gl.enable(gl.BLEND); gl.depthMask(false);
      if (model[10] > 0.05) {
        if (!through) lens.draw(view, model, { time, pixel });
        // the blades: how far each has swung on its pin, and so how far the middle of its edge has come; they turn with the ring
        const away = S.CURVE + 0.012 - open * 0.68, swing_ = Math.asin(Math.min(1, Math.max(0, away) / (2 * IRIS.pin)));
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        P.iris.use(shared, { model, away: Math.max(0, away), first: turn + swing_ * 1.6, roll: lens.roll });
        iris.draw();
      }
      const calm = through ? 1 : mix(0.24, 0.12, lens.open); // over the blades and over a picture the glass mirrors less
      gl.blendColor(calm, calm, calm, 1); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
      P.solid.use(shared, { model });
      glasses.forEach((glass) => glass.draw());
      const glazed = (i, place) => { P.solid.set({ model: M.all(model, place) }); clear[i].draw(); }; // the glass over the counter
      gl.blendColor(0.26, 0.26, 0.26, 1);
      if (model[10] > 0) { P.solid.set({ model: M.all(model, M.move(PORT.x[narrow], PORT.y, PORT.z)) }); portGlass.draw(); }
      if (model[10] > 0) glazed(narrow, M.move(WINDOWS[narrow].x, WINDOWS[narrow].y, 0.643));
      if (!hidden) glazed(2, M.all(behind, M.move(COUNTER.x, COUNTER.y, COUNTER.z + 0.003)));
      if (!hidden) {
        P.solid.set({ model: M.by(model, swing) });
        if (back.looks > 0.01) { gl.blendColor(0, 0, 0, back.looks * (1 - 0.4 * Math.min(1, out * 3))); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); rear.shine.draw(); }
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        if (through === 'screen') display(model, 1);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    },
  };
}
