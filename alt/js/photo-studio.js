/* The photo studio behind the camera: a roll of paper, lamps on stands and a tall window. The sun on the lens ring shines
   through that window: its light moves over the paper as the day goes on. Same size, same way of working as darkroom.js. */
import { M, mix, normal, smooth } from './gl.js';
import { Mesh, roundRect } from './shapes.js';
import { block, panel, turned } from './darkroom.js';

const GROUND = -30.4, TOP = 74, BACK = -124, LEFT = -38, RIGHT = 92, NEAR = 60;
const WHITE = [0.62, 0.55, 0.46], STEEL = [0.6, 0.55, 0.48], DARK = [0.03, 0.026, 0.023];
const OPEN = { z: [-104, -60], y: [-13, 50] }; // the opening of the window in the left wall
const PAPER = { x: 4, w: 66, z: -113, y: 33, r: 2.1 };
const SOFT = { at: [37, 12.5, -76], turn: -1.02, w: 17, h: 23 };
const PANE = (OPEN.z[1] - OPEN.z[0] - 1.2) / 3, ROW = (OPEN.y[1] - OPEN.y[0] - 1) / 5;
/** The part of the window that opens: it hangs at its far side, in the middle column, two panes high. */
export const SASH = { x: LEFT - 3.5, y: OPEN.y[0] + ROW * 2, z: OPEN.z[0] + 0.6 + PANE, w: PANE, h: ROW * 2 };
const SPOT = { at: [-31.8, 0.6, -90], yaw: Math.PI - 1.02, pitch: -0.3 };

export const photoStudio = {
  soft: SOFT.at, spot: SPOT.at,
  id: 'studio', name: 'Photo studio',
  window: { x: LEFT, ...OPEN },
  lights: [
    { layer: 0, corner: [LEFT - 5, OPEN.y[0], OPEN.z[1]], across: [0, 0, OPEN.z[0] - OPEN.z[1]], up: [0, OPEN.y[1] - OPEN.y[0], 0], power: 1 },
    { layer: 0, corner: [-30, 70, 40], across: [60, 0, 0], up: [0, 0, 16], power: 0.07 }, // daylight from behind you
    { layer: 1, corner: [0, 0, 0], across: [1, 0, 0], up: [0, 1, 0], power: 1, soft: true },
    { layer: 2, corner: [0, 0, 0], across: [1, 0, 0], up: [0, 1, 0], power: 1, spot: true },
  ].map((light) => { // the two lamps stand turned
    const lay = (matrix, w, h) => ({ ...light, corner: M.point(matrix, [-w / 2, -h / 2, 0]).slice(0, 3), across: [matrix[0] * w, matrix[1] * w, matrix[2] * w], up: [matrix[4] * h, matrix[5] * h, matrix[6] * h] });
    if (light.soft) return lay(M.all(M.move(...SOFT.at), M.turnY(SOFT.turn), M.move(0, 0, 0.4)), SOFT.w, SOFT.h);
    if (light.spot) return lay(M.all(M.move(...SPOT.at), M.turnY(SPOT.yaw), M.turnX(SPOT.pitch), M.move(0, 0, 4.4)), 4, 4);
    return light;
  }),
  build() {
    const mesh = new Mesh(), tall = TOP - GROUND, [z0, z1] = OPEN.z, [y0, y1] = OPEN.y;
    const left = (za, zb, ya, yb, x = LEFT) => panel(mesh, [x, ya, zb], [0, 0, za - zb], [0, yb - ya, 0], Math.ceil((zb - za) / 3.4), Math.ceil((yb - ya) / 3.4));
    mesh.as('brick', WHITE);
    panel(mesh, [LEFT, GROUND, BACK], [RIGHT - LEFT, 0, 0], [0, tall, 0], 52, 40);
    left(BACK, z0, GROUND, TOP); left(z1, NEAR, GROUND, TOP); left(z0, z1, GROUND, y0); left(z0, z1, y1, TOP);
    mesh.as('plaster', WHITE);
    panel(mesh, [RIGHT, GROUND, BACK], [0, 0, NEAR - BACK], [0, tall, 0], 16, 12); panel(mesh, [LEFT, TOP, BACK], [RIGHT - LEFT, 0, 0], [0, 0, NEAR - BACK], 16, 16);
    // the window: what is outside, the sill, the sides and the bars
    mesh.as('pane', [1, 1, 1]); panel(mesh, [LEFT - 5.2, y0, z1], [0, 0, z0 - z1], [0, y1 - y0, 0], 2, 2);
    mesh.as('plaster', WHITE);
    panel(mesh, [LEFT - 5, y0, z0], [5, 0, 0], [0, y1 - y0, 0], 3, 18); panel(mesh, [LEFT, y0, z1], [-5, 0, 0], [0, y1 - y0, 0], 3, 18);
    panel(mesh, [LEFT - 5, y1, z0], [5, 0, 0], [0, 0, z1 - z0], 3, 12);
    mesh.as('wood', [0.2, 0.1, 0.045]); block(mesh, [LEFT - 1.8, y0 - 1, (z0 + z1) / 2], [8, 1.2, z1 - z0 + 3], 4);
    mesh.as('paint', [0.07, 0.055, 0.045]);
    for (let i = 0; i <= 3; i++) block(mesh, [LEFT - 4.2, y0, mix(z0 + 0.6, z1 - 0.6, i / 3)], [1.2, y1 - y0, i % 3 ? 0.8 : 1.3], 4);
    for (let i = 0; i <= 5; i++) {
      const y = y0 + ROW * i, bar = (z, d) => block(mesh, [LEFT - 4.2, y, z], [1.1, i % 5 ? 0.8 : 1.2, d], 4);
      if (i === 3) { bar(z0 + PANE / 2, PANE); bar(z1 - PANE / 2, PANE); } else bar((z0 + z1) / 2, z1 - z0); // the sash has this one in itself
    }
    mesh.as('floor', [0.19, 0.1, 0.05]); panel(mesh, [LEFT, GROUND, NEAR], [RIGHT - LEFT, 0, 0], [0, 0, BACK - NEAR], 34, 44);

    // the paper: down from its roll, through a soft bend, and over the floor towards you
    const bend = 20, down = PAPER.y - PAPER.r - (GROUND + 0.3) - bend, round = bend * Math.PI / 2, over = 34, long = down + round + over;
    mesh.as('roll', [0.45, 0.28, 0.16]);
    mesh.sheet(34, 60, (c, r) => {
      const s = (r / 60) * long, x = (c / 34 - 0.5) * PAPER.w, wave = 0.16 * Math.sin(x * 0.42 + 1) * smooth(26, 0, s); // it hangs a little uneven near the roll
      let y = PAPER.y - s, z = PAPER.z + PAPER.r, n = [-0.067 * Math.cos(x * 0.42 + 1) * smooth(26, 0, s), 0, 1];
      if (s > down + round) { y = GROUND + 0.3; z = PAPER.z + PAPER.r + bend + s - down - round; n = [0, 1, 0]; } else if (s > down) { const a = (s - down) / bend; y = GROUND + 0.3 + bend * (1 - Math.sin(a)); z = PAPER.z + PAPER.r + bend * (1 - Math.cos(a)); n = [0, Math.sin(a), Math.cos(a)]; }
      return [[PAPER.x + x, y, z + wave], normal(n), c / 34, s];
    });
    const across = (from, to, y, z, r, around = 18, steps = 18) => mesh.tube(Array.from({ length: steps + 1 }, (_, i) => [mix(from, to, i / steps), y, z]), Array(steps + 1).fill(r), around);
    mesh.as('spool'); across(PAPER.x - PAPER.w / 2, PAPER.x + PAPER.w / 2, PAPER.y, PAPER.z, PAPER.r);
    mesh.as('metal', STEEL); across(PAPER.x - PAPER.w / 2 - 5, PAPER.x + PAPER.w / 2 + 5, PAPER.y, PAPER.z, 0.62, 12);
    const stand = (x, z, top, spread = 9, turn = 0.4) => {
      mesh.as('metal', STEEL); mesh.tube([[x, GROUND + 5, z], [x, (GROUND + top) / 2, z]], [0.62, 0.62], 10); mesh.tube([[x, (GROUND + top) / 2, z], [x, top, z]], [0.44, 0.44], 10);
      mesh.as('black', DARK); turned(mesh, [x, (GROUND + top) / 2 - 1.2, z], [[1, 0], [1, 2.4], [0.4, 2.4]], { around: 14, soft: false });
      for (let i = 0; i < 3; i++) { const a = turn + (i / 3) * Math.PI * 2; mesh.tube([[x, GROUND + 14, z], [x + Math.cos(a) * spread, GROUND + 0.5, z + Math.sin(a) * spread]], [0.36, 0.36], 8); }
    };
    for (const s of [-1, 1]) {
      const x = PAPER.x + s * (PAPER.w / 2 + 4); stand(x, PAPER.z, PAPER.y + 2);
      mesh.as('black', DARK); block(mesh, [x, PAPER.y - 1.6, PAPER.z + 0.6], [1.7, 3.2, 2.6], 4);
    }

    // a lamp behind wide white cloth
    const soft = M.all(M.move(...SOFT.at), M.turnY(SOFT.turn)), { w, h } = SOFT;
    stand(SOFT.at[0] + 5.4, SOFT.at[2] - 5.2, SOFT.at[1], 10, 1);
    mesh.as('lamp', [0, 1, 0]); mesh.at(soft, (m) => panel(m, [-w / 2, -h / 2, 0], [w, 0, 0], [0, h, 0], 6, 8));
    mesh.as('black', DARK); mesh.at(soft, (m) => {
      const edge = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], small = 2.2;
      edge.forEach(([x, y], i) => { const [a, b] = edge[(i + 1) % 4], k = (px, py, z) => [Math.sign(px) * (z ? small : w / 2), Math.sign(py) * (z ? small : h / 2), z];
        m.quad([x, y, 0.9], [x, y, 0], [a, b, 0], [a, b, 0.9]); m.quad(k(a, b, 0), k(x, y, 0), k(x, y, -8), k(a, b, -8)); });
      m.at(M.all(M.move(0, 0, -8), M.turnX(Math.PI / 2), M.move(0, -6.4, 0)), (k) => k.slab(roundRect(4.6, 4.6, 1.4, 5), [[0, 0.5], [0.4, 0], [6.4, 0]]));
    });

    // a small spot, with its four doors, that lights the paper
    stand(SPOT.at[0], SPOT.at[2], SPOT.at[1] - 2.6, 8, 0.1);
    mesh.at(M.all(M.move(...SPOT.at), M.turnY(SPOT.yaw), M.turnX(SPOT.pitch)), (m) => {
      m.as('black', DARK).lathe([[2.5, 4], [2.5, 3.4], [2.8, 3.2], [2.8, -2.4], [2, -3.4], [0, -3.6]], { around: 26 });
      m.as('lamp', [0, 0, 1]).lathe([[0, 3.7], [2.3, 3.7]], { around: 26 });
      m.as('black', DARK); for (let i = 0; i < 4; i++) m.at(M.all(M.turnZ((i * Math.PI) / 2), M.move(0, 2.6, 4), M.turnX(-0.6)), (k) => k.quad([-2.3, 0, 0], [2.3, 0, 0], [1.9, 0, 4], [-1.9, 0, 4]));
      for (const s of [-1, 1]) m.tube([[s * 3.1, -4.6, 0], [s * 3.1, 0.4, 0]], [0.24, 0.24], 8); m.tube([[-3.1, -4.6, 0], [3.1, -4.6, 0]], [0.24, 0.24], 8);
    });
    return mesh;
  },

  /** What answers a touch: the middle of each, how wide and how high. */
  things: [['spot', SPOT.at, 10, 10], ['flash', SOFT.at, 14, 24], ['window', [LEFT - 2, 24, -82], 17, 50], ['paper', [PAPER.x, 8, PAPER.z + 4], 54, 46]],
  long: PAPER.y - PAPER.r - (GROUND + 0.3) - 20 + 10 * Math.PI + 34, // of the paper, from its roll to its end on the floor
  narrow: { view: { wide: 1.9, up: 0.31 } },
  wide: { view: { wide: 1, up: 0 } },
  focus: 46, softness: 0.0044,
  /** Daylight in the colours of the chosen light, and the lamps: calm by day, the only light at night. `pop` is the flash. */
  shine(light, pop, { spot: lit, flash }) {
    const soft = light.sun.map((v, i) => v * 0.3 + light.glow[i] * 0.18 + light.middle[i] * 0.3), dark = light.moon, k = mix(0.62, 0.2, dark);
    const lamp = mix(0.28, 0.62, dark) + (pop + flash) * 2.4, spot = mix(0.85, 1.5, dark) * lit + pop * 2;
    return [soft.map((v) => v * k), [1.5 * lamp, 1.12 * lamp, 0.74 * lamp], [1.9 * spot, 1.02 * spot, 0.4 * spot]];
  },
  glow(light, pop, { spot: lit, flash }) {
    const dark = light.moon, lamp = mix(1.15, 1.7, dark) + (pop + flash) * 16, spot = 0.05 + 7.95 * lit + pop * 14;
    return [[0, 0, 0], [1.1 * lamp, 0.74 * lamp, 0.42 * lamp], [1.4 * spot, 0.84 * spot, 0.36 * spot]];
  },
  /** Where the sun stands outside the window: low in the morning, high at noon, and behind clouds where it rains. */
  sun(light) {
    const a = (light.angle * Math.PI) / 180, rise = Math.sin(a);
    const way = normal([-0.62, 0.1 + rise * 0.42, mix(0.3, 0.62, (Math.cos(a) + 1) / 2)]);
    const strong = (1 - light.rain * 0.92) * mix(1, 0.5, light.moon);
    return { way, tone: light.sun.map((v) => v * 0.62 * strong) };
  },
  camera: (light) => ({ ...light, sun: light.sun.map((v, i) => v * (1 - light.moon * 0.35) + [0.4, 0.26, 0.14][i] * light.moon), behind: light.sun.map((v, i) => v * 0.1 + light.glow[i] * 0.08) }),
};
