/* The back of the camera, for work: a plate of black metal with a screen that comes out on an arm, and everything you can play with.
   - the ring round the eyepiece brings the lake nearer
   - the wheel on the right sets the exposure time: the lake stands still, or a long time flows into one picture
   - the screen itself comes out and looks round for as long as you hold it
   - two keys under the screen lead to the gallery before and after
   Everything is built as you see it from behind: x to the right, y up, z towards you. */
import { M } from './gl.js';
import { Mesh, roundRect } from './shapes.js';
import { drawText } from './lettering.js';

const behind = M.turnY(Math.PI);
const CHROME = [0.93, 0.84, 0.72], DARK = [0.6, 0.5, 0.4], BLACK = [0.02, 0.015, 0.012], DEEP = [0.006, 0.004, 0.003], SATIN = [0.0085, 0.0068, 0.0058], RUBBER = [0.0075, 0.006, 0.005], ORANGE = [0.95, 0.32, 0.01];
const PLATE = 0.606; // how far the face of the plate lies behind the middle of the camera

/** The picture on the back: half its width and height, its middle, and how far behind the middle of the camera it lies. */
export const SCREEN = { w: 1.27, h: 0.74, y: 0.01, z: 0.668 };
const PANEL = { w: 2.72, h: 1.66, y: SCREEN.y }; // the black glass around it
/** The two keys on the plate, under the screen. `z` is their face, `sink` how far they go in. */
export const KEYS = { x: 1.08, y: -0.98, w: 0.5, h: 0.22, z: 0.7, sink: 0.05 };

/* The controls. `stops` are engraved; a value of 1 is the second stop, and so on. `step` is the angle between two of them. */
export const ZOOM = { y: 1.53, inner: 0.43, outer: 0.62, z: 0.78, step: 32, stops: ['24', '35', '50', '85', '135', '200'], rest: 0 };
export const TIME = { x: 1.335, y: 1.36, radius: 0.4, front: 0.76, half: 0.17, band: 0.105, step: 60, stops: ['1/1000', '1/250', '1/60', '1/8', '1', '30'], rest: 2 };
export const TILT = { most: 0.46 };
/** The window of the counter: how many photographs the gallery has. Its frame is as high as the one of the wheel on the other side. */
export const COUNTER = { x: -TIME.x, y: TIME.y, w: 0.46, h: 0.3, z: 0.642 };

const at = (x, y, z) => M.all(behind, M.move(x, y, z)); // a lathe there points at you
const lying = (x, y, z) => M.all(behind, M.move(x, y, z), M.turnX(Math.PI / 2)); // a slab there grows towards you
const inTurn = (i, set) => (i * set.step) / 360;

/** Numbers on a strip that goes once round a control: red the numbers, blue the fine scale. `where` is from 0 to 1. */
function strip(stops, where, { high, font, between }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 4096, height: high });
  const c = canvas.getContext('2d');
  c.globalCompositeOperation = 'lighter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font;
  stops.forEach((stop, i) => {
    c.fillStyle = '#f00'; c.fillText(stop, where(i) * 4096, high * 0.54);
    if (i + 1 === stops.length) return;
    for (let k = 1; k < between; k++) { c.fillStyle = '#00f'; c.fillRect(where(i + k / between) * 4096 - 3, high * 0.36, 6, high * 0.3); }
  });
  return canvas;
}
const ringPlace = (i) => (0.75 + inTurn(i, ZOOM)) % 1;
const wheelPlace = (i) => inTurn(i + 0.5, TIME);

export function createBack(engine) {
  const mesh = new Mesh();
  const put = (matrix, build) => mesh.at(matrix, build);
  const slab = (x, y, z, w, h, r, profile) => put(lying(x, y, z), (m) => m.slab(roundRect(w, h, r, 8), profile));
  const screw = (x, y, z, r, turn) => {
    mesh.as('metal', DARK); put(at(x, y, z), (m) => m.lathe([[0, 0.014], [r * 0.8, 0.014], [r, 0.006], [r, 0]], { around: 24 }));
    mesh.as('black', BLACK); put(M.all(at(x, y, z + 0.0135), M.turnZ(turn), M.turnX(Math.PI / 2)), (m) => m.box(r * 1.7, 0.003, r * 0.3, 0.001));
  };
  const square = (w, h) => (m) => { const s = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]].map(([a, b, u, v]) => m.point([a * w, b * h, 0], [0, 0, 1], u, v)); m.index.push(s[0], s[1], s[2], s[0], s[2], s[3]); };

  /* ---------- the top plate ---------- */
  mesh.as('black', [0.01, 0.007, 0.005]); // two cut lines
  for (const side of [-1, 1]) for (const y of [1.02, 1.76]) slab(side * 1.56, y, 0.598, 1.16, 0.012, 0.005, [[0, 0], [0.004, 0]]);
  for (const [x, y, turn] of [[-2.06, 0.945, 0.5], [2.06, 0.945, 1.9], [-1.06, 0.945, 2.6], [1.06, 0.945, 0.2]]) screw(x, y, 0.6, 0.036, turn);
  // the plate behind the word on the release
  put(M.all(behind, M.move(0, 2.44, 0.475), M.turnX(Math.PI / 2)), (m) => { m.as('metal', CHROME).slab(roundRect(0.98, 0.29, 0.08, 8), [[0, 0], [0.02, 0], [0.03, 0.01]]); m.as('black', BLACK).slab(roundRect(0.94, 0.25, 0.062, 8), [[0.02, 0], [0.034, 0.004]]); });
  // the window of the counter on the left; its drums are in counter.js
  const frame = (w, h, r, profile) => put(lying(COUNTER.x, COUNTER.y, 0.596), (m) => m.slab(roundRect(w, h, r, 8), profile, true));
  mesh.as('metal', CHROME); frame(COUNTER.w + 0.16, COUNTER.h + 0.16, 0.1, [[0, 0], [0.04, 0], [0.056, 0.014], [0.056, 0.05], [0.05, 0.056]]);
  mesh.as('black', BLACK); frame(COUNTER.w + 0.048, COUNTER.h + 0.048, 0.044, [[0.05, 0], [0.042, 0.024], [0, 0.024]]);
  mesh.as('rubber', [0.0012, 0.0008, 0.0006]); slab(COUNTER.x, COUNTER.y, 0.596, COUNTER.w + 0.02, COUNTER.h + 0.02, 0.03, [[0, 0], [0.008, 0]]);

  /* ---------- the eyepiece in its ring ---------- */
  const { y, inner, outer } = ZOOM;
  mesh.as('black', BLACK); put(at(0, y, 0.6), (m) => m.lathe([[outer + 0.035, 0.026], [outer + 0.05, 0.02], [outer + 0.05, 0]], { around: 120 }).lathe([[0.3, 0.026], [outer + 0.035, 0.026]], { around: 96 }));
  mesh.as('paint', ORANGE); put(at(0, y + outer + 0.062, 0.612), (m) => m.lathe([[0, 0.012], [0.028, 0.012], [0.032, 0]], { around: 20 }));
  put(at(0, y, 0.6), (m) => { // soft black rubber round a deep eyepiece, with its glass
    const hole = 0.2, rim = inner - 0.03, tall = 0.17;
    m.as('rubber', RUBBER).lathe([[hole, 0.05], [hole + 0.01, tall * 0.8], [hole + 0.05, tall + 0.05], [rim - 0.06, tall + 0.05], [rim - 0.01, tall * 0.8], [rim, 0]], { around: 80, soft: true });
    m.as('black', [0.008, 0.006, 0.005]).lathe([[hole - 0.04, 0.02], [hole, 0.06]], { around: 64 });
    const r = hole - 0.03;
    m.as('gloss', [0.012, 0.006, 0.002]).lathe(Array.from({ length: 9 }, (_, i) => [(i / 8) * r, 0.03 + 0.034 * (1 - (i / 8) ** 2)]), { around: 48, soft: true });
  });
  const ring = new Mesh().as('metal', CHROME);
  ring.lathe([[outer, 0.04], [outer, 0.15]], { around: 88 * 4, teeth: 0.018 }).lathe([[outer - 0.03, 0.172], [outer - 0.006, 0.162], [outer, 0.15]], { around: 120 }).lathe([[inner, 0.21], [inner + 0.012, 0.21]], { around: 120 });
  ring.as('marks', BLACK).sheet(160, 1, (c, r) => { const a = (c / 160) * Math.PI * 2, from = inner + 0.012, to = outer - 0.03, q = from + (to - from) * r, tall = 0.04, long = Math.hypot(to - from, tall); return [[Math.cos(a) * q, Math.sin(a) * q, 0.21 - tall * r], [Math.cos(a) * tall / long, Math.sin(a) * tall / long, (to - from) / long], 1 - c / 160, r]; });

  /* ---------- the wheel for the thumb, with the exposure times on it ---------- */
  const wide = 2 * Math.sqrt(TIME.radius ** 2 - (TIME.radius - TIME.front + 0.6) ** 2); // of what looks out of the camera
  mesh.as('metal', CHROME); slab(TIME.x, TIME.y, 0.596, wide + 0.11, TIME.half * 2 + 0.12, 0.1, [[0, 0], [0.014, 0], [0.024, 0.012]]);
  mesh.as('black', DEEP); slab(TIME.x, TIME.y, 0.606, wide + 0.05, TIME.half * 2 + 0.05, 0.07, [[0, 0], [0.018, 0]]);
  mesh.as('paint', ORANGE); put(at(TIME.x, TIME.y + TIME.half + 0.105, 0.6), (m) => m.lathe([[0, 0.012], [0.024, 0.012], [0.028, 0]], { around: 20 }));
  const wheel = new Mesh(), { radius, half, band } = TIME;
  wheel.at(M.turnX(-Math.PI / 2), (m) => {
    m.as('metal', CHROME);
    for (const [low, high] of [[-half + 0.02, -band - 0.012], [band + 0.012, half - 0.02]]) m.lathe([[radius, high], [radius, low]], { around: 72 * 4, teeth: 0.022 });
    m.lathe([[radius - 0.12, half], [radius - 0.022, half], [radius, half - 0.02]], { around: 96 }).lathe([[radius, -half + 0.02], [radius - 0.022, -half], [radius - 0.12, -half]], { around: 96 });
    m.as('black', DEEP); for (const s of [-1, 1]) m.lathe([[radius - 0.014, s * band + 0.014], [radius - 0.014, s * band - 0.014]], { around: 96 });
  });
  wheel.as('marks', BLACK).sheet(120, 1, (c, r) => { const a = (c / 120) * Math.PI * 2, q = radius - 0.004; return [[Math.sin(a) * q, (r - 0.5) * band * 2, Math.cos(a) * q], [Math.sin(a), 0, Math.cos(a)], c / 120, r]; });

  /* ---------- the plate over the leather ---------- */
  mesh.as('satin', SATIN); slab(0, -0.14, 0.54, 4.7, 1.99, 0.16, [[0, 0], [0.05, 0], [0.066, 0.016]]);
  for (const [x, y_, t] of [[-2.2, 0.72, 0.4], [2.2, 0.72, 1.2], [-2.2, -1.0, 2.2], [2.2, -1.0, 0.9]]) screw(x, y_, PLATE, 0.04, t);
  // left: the door over the film, with its seam and its slide
  mesh.as('black', DEEP); slab(-1.82, SCREEN.y, PLATE - 0.02, 0.588, 1.488, 0.094, [[0, 0], [0.022, 0]]);
  mesh.as('satin', [0.012, 0.0095, 0.008]); slab(-1.82, SCREEN.y, PLATE - 0.02, 0.56, 1.46, 0.08, [[0, 0], [0.03, 0], [0.036, 0.006]]);
  mesh.as('black', DEEP); slab(-1.82, -0.5, 0.618, 0.26, 0.2, 0.06, [[0, 0], [0.005, 0]]);
  mesh.as('metal', CHROME); for (let i = 0; i < 4; i++) slab(-1.82, -0.56 + i * 0.04, 0.622, 0.2, 0.016, 0.007, [[0, 0], [0.012, 0], [0.016, 0.003]]);
  // right: rubber with ribs, where the thumb lies
  mesh.as('rubber', RUBBER); slab(1.82, SCREEN.y, 0.565, 0.54, 1.48, 0.12, [[0, 0], [0.05, 0], [0.075, 0.02]]);
  for (let i = 0, many = 12; i < many; i++) slab(1.82, SCREEN.y - 0.74 + (1.48 * (i + 0.9)) / (many + 0.8), 0.635, 0.42, 0.057, 0.025, [[0, 0], [0.03, 0.004], [0.05, 0.022]]);
  // the bed of the screen, to be seen when it comes out
  mesh.as('black', DEEP); slab(0, PANEL.y, PLATE - 0.02, PANEL.w + 0.06, PANEL.h + 0.04, 0.16, [[0, 0], [0.023, 0]]);
  mesh.as('satin', [0.013, 0.0105, 0.009]); slab(0, PANEL.y, PLATE - 0.01, PANEL.w - 0.1, PANEL.h - 0.12, 0.1, [[0, 0], [0.018, 0]]);
  for (const [x, y_, t] of [[-1.16, 0.6, 0.3], [1.16, 0.6, 1.4], [-1.16, -0.58, 2.1], [1.16, -0.58, 0.8]]) screw(x, y_, 0.614, 0.045, t);
  mesh.as('metal', CHROME); slab(0, PANEL.y, 0.6, 0.9, 0.9, 0.2, [[0, 0], [0.022, 0], [0.028, 0.006]]);
  // the beds of the two keys
  for (const way of [-1, 1]) { mesh.as('metal', DARK); slab(way * KEYS.x, KEYS.y, PLATE - 0.02, KEYS.w + 0.07, KEYS.h + 0.07, 0.1, [[0, 0], [0.024, 0], [0.03, 0.006]]); mesh.as('black', DEEP); slab(way * KEYS.x, KEYS.y, PLATE, KEYS.w + 0.036, KEYS.h + 0.036, 0.086, [[0, 0], [0.011, 0]]); }

  /* ---------- the keys and the screen, which move ---------- */
  const key = [-1, 1].map((way) => {
    const one = new Mesh(), tall = KEYS.z - PLATE + 0.06;
    one.at(lying(way * KEYS.x, KEYS.y, KEYS.z - tall), (m) => m.as('metal', CHROME).slab(roundRect(KEYS.w, KEYS.h, 0.07, 10), [[0, 0], [tall - 0.022, 0], [tall - 0.006, 0.007], [tall, 0.022]]));
    const n = Math.sqrt(0.75), arrow = [[0.058, 0, 1, 0], [-0.029, 0.052, -0.5, n], [-0.029, -0.052, -0.5, -n]].map(([x, z, nx, nz]) => [way * x, z, way * nx, nz]);
    one.as('paint', BLACK).at(lying(way * KEYS.x, KEYS.y, KEYS.z - 0.004), (m) => m.slab(arrow, [[0, 0], [0.006, 0]]));
    return engine.solid(one);
  });
  const panel = new Mesh();
  panel.as('satin', SATIN).at(lying(0, PANEL.y, 0.565), (m) => m.slab(roundRect(PANEL.w, PANEL.h, 0.14, 10), [[0, 0.01], [0.01, 0], [0.07, 0], [0.088, 0.018]]));
  panel.as('gloss', [0.003, 0.002, 0.002]).at(lying(0, PANEL.y, 0.565), (m) => m.slab(roundRect(PANEL.w - 0.07, PANEL.h - 0.07, 0.105, 10), [[0.06, 0], [0.095, 0], [0.101, 0.008]]));
  const face = (z) => engine.solid(new Mesh().as('gloss', [0, 0, 0]).at(at(0, SCREEN.y, z), square(SCREEN.w * 2, SCREEN.h * 2)));
  return {
    solid: engine.solid(mesh), ring: engine.solid(ring), wheel: engine.solid(wheel), key, panel: engine.solid(panel),
    arm: engine.solid(new Mesh().as('metal', CHROME).lathe([[0.09, 1], [0.09, 0]], { around: 32 }).as('black', BLACK).lathe([[0.13, 0.5], [0.13, 0]], { around: 32 })),
    joint: engine.solid(new Mesh().as('metal', CHROME).ball(0.17, 28, 18)),
    screen: face(SCREEN.z), shine: face(SCREEN.z + 0.002),
    ringMarks: engine.picture(strip(ZOOM.stops, ringPlace, { high: 216, font: '700 150px Satoshi', between: 5 }), { repeat: true }),
    wheelMarks: engine.picture(strip(TIME.stops, wheelPlace, { high: Math.round((band / (Math.PI * radius)) * 4096), font: '700 184px Satoshi', between: 1 }), { repeat: true }),
    /** Where the moving parts stand, as seen from behind, and which of their numbers counts. */
    places: {
      ring: (value) => ({ model: M.all(behind, M.move(0, ZOOM.y, 0.6), M.turnZ(inTurn(value, ZOOM) * Math.PI * 2)), chosen: ringPlace(value) }),
      wheel: (value) => ({ model: M.all(behind, M.move(TIME.x, TIME.y, TIME.front - TIME.radius), M.turnY(-wheelPlace(value) * Math.PI * 2)), chosen: wheelPlace(value) }),
      foot: M.all(behind, M.move(0, SCREEN.y, 0.55)),
    },
    /** What the shader must know: where the screen and the eyepiece throw their shade. */
    shade: { frameAt: [PANEL.w / 2, PANEL.h / 2, PANEL.y], cup: [ZOOM.y, ZOOM.outer + 0.05] },
  };
}

/** What the screen writes over the foot of the picture, as cameras do: the gallery, and what you change while you change it. */
export function drawMarks(name, value = '') {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 120 });
  const c = canvas.getContext('2d'), dot = 5.5, edge = 74, top = 8; // it nestles into the corners that the shader draws
  c.shadowColor = 'rgba(12, 5, 0, .95)'; c.shadowBlur = 16;
  for (let i = 0; i < 3; i++) { // each time the soft shade under the letters gets deeper
    c.fillStyle = '#fff3e2'; drawText(c, name, edge, top, dot);
    if (value) { c.fillStyle = '#ffac52'; drawText(c, value, 1280 - edge, top, dot, true); }
  }
  return canvas;
}
