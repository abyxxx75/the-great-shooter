/* The outside of the picture house: a rounded ivory house of the 1930s with a tower of lit glass. Two frames hang beside
   the door: on the left the gallery before the one you are in, on the right the one after it. */
import { M, mix } from './gl.js';
import { HOUSE } from './house.js';
import { Mesh, roundRect } from './shapes.js';

const BRASS = [0.95, 0.66, 0.34];
const BLACK = [0.035, 0.018, 0.01];
const GLOW = [3, 1.46, 0.46];
const LIT = [1.5, 0.66, 0.19];
export const POSTER = { w: 1.8, h: 2.4 };


const tools = (mesh) => ({
  block: (x, y, z, w, h, d, bevel = 0.03) => mesh.at(M.move(x, y, z), (m) => m.box(w, h, d, bevel)),
  slab: (x, y, z, w, d, r, profile, steps = 14) => mesh.at(M.move(x, y, z), (m) => m.slab(roundRect(w, d, r, steps), profile)),
});
const flat = (h, edge = 0.03) => [[0, edge], [edge, 0], [h - edge, 0], [h, edge]];

/** Glass doors in brass, with the curtain and the light of the hall behind them. */
function doors(mesh, { z, wide, tall, many, y = 0.12 }) {
  const { block } = tools(mesh);
  const each = wide / many;
  mesh.as('window', LIT);
  block(0, y, z, wide, tall, 0.06, 0.005);
  mesh.as('metal', BRASS);
  for (let i = 0; i <= many; i++) block(-wide / 2 + i * each, y, z + 0.06, 0.11, tall + 0.06, 0.12, 0.012);
  for (let i = 0; i < many; i++) block(-wide / 2 + (i + 0.5) * each, y, z + 0.05, 0.05, tall, 0.08, 0.008);
  for (const at of [0, tall - 0.04]) block(0, y + at, z + 0.06, wide + 0.1, 0.1, 0.12, 0.012);
  for (let i = 0; i < many; i++) for (const side of [-1, 1]) mesh.at(M.move(-wide / 2 + (i + 0.5) * each + side * 0.12, y + 0.8, z + 0.15), (m) => m.tube([[0, 0, 0], [0, 0.56, 0]], [0.022, 0.022], 8));
}
/** A frame for a photograph, with its own small lamp. */
function frame(mesh, x, y, z) {
  const { block } = tools(mesh);
  mesh.as('black', BLACK); block(x, y - POSTER.h / 2 - 0.14, z - 0.06, POSTER.w + 0.28, POSTER.h + 0.28, 0.12, 0.03);
  mesh.as('metal', BRASS);
  for (const side of [-1, 1]) { block(x + side * (POSTER.w / 2 + 0.04), y - POSTER.h / 2 - 0.08, z + 0.02, 0.07, POSTER.h + 0.16, 0.1, 0.012); block(x, y + side * (POSTER.h / 2 + 0.04) - 0.035, z + 0.02, POSTER.w + 0.14, 0.07, 0.1, 0.012); }
  mesh.at(M.move(x, y + POSTER.h / 2 + 0.2, z), (m) => m.tube([[0, 0, 0], [0, 0.14, 0.1], [0, 0.14, 0.3]], [0.02, 0.02, 0.02], 8));
  mesh.as('lamp', GLOW); block(x, y + POSTER.h / 2 + 0.27, z + 0.3, 1.1, 0.045, 0.07, 0.01);
}
function steps(mesh, wide, round) {
  const { slab, block } = tools(mesh);
  mesh.as('stone', [0.27, 0.21, 0.165]);
  for (let i = 0; i < 4; i++) slab(0, -0.42 + i * 0.16, 1.3, wide + (3 - i) * 0.8, 3.6 + (3 - i) * 0.8, round + (3 - i) * 0.4, [[0, 0], [0.13, 0], [0.16, 0.03]]);
  block(0, -1.2, -8.2, 13.4, 1.4, 17, 0.05);
}

function lantern(mesh) {
  const { block, slab } = tools(mesh);
  const IVORY = [0.6, 0.44, 0.29];
  steps(mesh, 8.6, 1.5);
  mesh.as('black', [0.06, 0.028, 0.015]); slab(0, 0.1, -7.5, 13.1, 15.8, 2.75, [[0, 0], [0.6, 0], [0.64, 0.03]]);
  mesh.as('plaster', IVORY); slab(0, 0.7, -7.5, 13, 15.6, 2.7, [[0, 0], [4.5, 0], [4.56, 0.06]]);
  slab(0, 5.2, -7.7, 11.6, 14.6, 2.3, [[0, 0], [0.7, 0], [0.76, 0.06]]);
  mesh.as('metal', BRASS);
  for (const y of [4.3, 4.56, 4.82]) slab(0, y, -7.5, 13.1, 15.7, 2.75, flat(0.07, 0.015));
  slab(0, 5.94, -7.7, 11.72, 14.7, 2.35, flat(0.08, 0.02));
  // the tower: a dark foot that carries the name, then the lit glass between fins
  mesh.as('black', BLACK); slab(0, 3.8, -1.02, 4.7, 4.7, 2.34, flat(1.72, 0.04), 22);
  const rings = 3, high = 0.9, foot = 5.52;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    mesh.as('window', [mix(1.7, 1, t), mix(0.76, 0.42, t), mix(0.22, 0.11, t)]); slab(0, foot + i * high, -1.5, 3.5, 3.5, 1.74, [[0, 0], [high, 0]], 22);
    mesh.as('metal', BRASS); slab(0, foot + i * high - 0.04, -1.5, 3.72, 3.72, 1.85, flat(0.08, 0.02), 22);
  }
  mesh.as('plaster', IVORY);
  for (let k = -9; k <= 9; k++) { const a = k * 0.172; mesh.at(M.all(M.move(Math.sin(a) * 1.86, foot - 0.1, -1.5 + Math.cos(a) * 1.86), M.turnY(a)), (m) => m.box(0.075, rings * high + 0.2, 0.24, 0.015)); }
  for (const [i, r] of [2.15, 1.7, 1.1].entries()) { mesh.as('plaster', IVORY); slab(0, foot + rings * high + 0.06 + i * 0.24, -1.5, r * 2, r * 2, r - 0.01, flat(0.22, 0.04), 22); mesh.as('metal', BRASS); slab(0, foot + rings * high + 0.04 + i * 0.24, -1.5, r * 2 + 0.06, r * 2 + 0.06, r + 0.02, flat(0.04, 0.01), 22); }
  mesh.as('metal', BRASS).at(M.move(0, foot + rings * high + 0.76, -1.5), (m) => m.tube([[0, 0, 0], [0, 0.5, 0], [0, 1.9, 0]], [0.09, 0.05, 0.012], 10));
  // the canopy, with one thin line of light round its edge
  mesh.as('black', BLACK); slab(0, 3.5, 1, 9.6, 4, 1.7, flat(0.42, 0.05), 20);
  mesh.as('metal', BRASS); for (const y of [3.52, 3.84]) slab(0, y, 1, 9.7, 4.1, 1.75, flat(0.05, 0.012), 20);
  mesh.as('lamp', GLOW); slab(0, 3.67, 1, 9.64, 4.04, 1.72, flat(0.055, 0.01), 20);
  for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) mesh.at(M.move(-3.6 + i * 0.9, 3.5, 1 + k * 1), (m) => m.ball(0.05, 10, 6));
  mesh.as('plaster', [0.2, 0.09, 0.045]); block(0, 0.1, 0.3, 5, 3.4, 0.1);
  doors(mesh, { z: 0.48, wide: 4.2, tall: 2.9, many: 3 });
  for (const side of [-1, 1]) frame(mesh, side * 3.55, 1.95, 0.46);
  return { posters: [[-3.55, 1.95, 0.5], [3.55, 1.95, 0.5]], sign: { y: 4.72, z: 1.36, w: 3 } };
}

/** Builds it and answers where its posters, its sign and its lamps are in the world. */
export function buildFront() {
  const mesh = new Mesh();
  const { x, z, floor } = HOUSE;
  let plan = null;
  mesh.at(M.move(x, floor - 0.06, z), (m) => { plan = lantern(m); });
  return {
    mesh,
    posters: plan.posters.map(([px, py, pz]) => [x + px, floor - 0.06 + py, z + pz]),
    sign: { at: [x, floor - 0.06 + plan.sign.y, z + plan.sign.z], w: plan.sign.w },
    // x, y, z and strength of the light it throws on the ground and the water
    lamps: new Float32Array([x, floor + 2.7, z + 2, 5, x + plan.posters[0][0], floor + 3, z + 1.4, 2.4, x + plan.posters[1][0], floor + 3, z + 1.4, 2.4]),
  };
}
