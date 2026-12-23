/* The outside of the picture house: a rounded ivory house of the 1930s with a tower of lit glass. Two windows stand
   beside the door: on the left the gallery before the one you are in, on the right the one after it. */
import { M, mix } from './gl.js';
import { HOUSE } from './house.js';
import { Mesh, roundRect } from './shapes.js';

const BRASS = [0.95, 0.66, 0.34];
const BLACK = [0.035, 0.018, 0.01];
const GLOW = [3, 1.46, 0.46];
const LIT = [1.5, 0.66, 0.19];

const tools = (mesh) => ({
  block: (x, y, z, w, h, d, bevel = 0.03) => mesh.at(M.move(x, y, z), (m) => m.box(w, h, d, bevel)),
  slab: (x, y, z, w, d, r, profile, steps = 14) => mesh.at(M.move(x, y, z), (m) => m.slab(roundRect(w, d, r, steps), profile)),
});
const flat = (h, edge = 0.03) => [[0, edge], [edge, 0], [h - edge, 0], [h, edge]];

/** The glass beside the doors, in brass, with the curtain and the light of the hall behind it. The doors are in house-life.js. */
function panels(mesh, { z, wide, tall, gap, y = 0.12 }) {
  const { block } = tools(mesh), each = (wide - gap) / 2;
  for (const side of [-1, 1]) {
    const x = side * (gap + each) / 2;
    mesh.as('window', LIT); block(x, y, z, each, tall, 0.06, 0.005);
    mesh.as('metal', BRASS);
    for (const k of [-1, 1]) block(x + (k * each) / 2, y, z + 0.06, 0.11, tall + 0.06, 0.12, 0.012);
    block(x, y, z + 0.05, 0.05, tall, 0.08, 0.008);
    for (const at of [0, tall - 0.04]) block(x, y + at, z + 0.06, each + 0.1, 0.1, 0.12, 0.012);
  }
  mesh.as('metal', BRASS); block(0, y + tall - 0.04, z + 0.06, gap, 0.1, 0.12, 0.012);
}
/* One window on each side of the door, built into the wall and going round its corner with it. The photograph fills it, whole;
   the name of the gallery stands under it, in the same frame. */
const PANE = { from: 2.64, wide: 1.95, foot: 0.26, name: 0.42, tall: 2.6, corner: 3.8, round: 2.7, wall: 0.3 };
const COLUMNS = 14;
/** A place on the wall, `s` along it from the inner edge of the window and `out` in front of it: [x, z, the way it faces]. */
function onWall(side, s, out) {
  const past = PANE.from + s - PANE.corner, turn = Math.max(0, past) / PANE.round, r = PANE.round + out;
  return past <= 0 ? [side * (PANE.from + s), PANE.wall + out, 0] : [side * (PANE.corner + Math.sin(turn) * r), PANE.wall - PANE.round + Math.cos(turn) * r, side * turn];
}
/** A sheet that follows the wall, read from left to right. */
function along(side, y, high, out, from = 0, to = PANE.wide) {
  return (c, r) => { const t = c / COLUMNS, [x, z, turn] = onWall(side, side > 0 ? mix(from, to, t) : mix(to, from, t), out); return [[x, y + r * high, z], [Math.sin(turn), 0, Math.cos(turn)], t, r]; };
}
function paneFrame(mesh, side) {
  const { foot, name, tall, wide } = PANE, top = foot + name + tall, edge = 0.06, deep = 0.25;
  mesh.as('black', BLACK).sheet(COLUMNS, 1, along(side, foot, top - foot, 0.14));
  mesh.as('metal', BRASS);
  for (const y of [foot - edge, foot + name - edge / 2, top]) {
    const reach = y === foot + name - edge / 2 ? deep - 0.05 : deep, front = along(side, y, edge, reach, -edge, wide + edge), back = along(side, y, edge, 0, -edge, wide + edge);
    mesh.sheet(COLUMNS, 1, front);
    for (const up of [0, 1]) mesh.sheet(COLUMNS, 1, (c, r) => { const [place, , u] = (r ? back : front)(c, up); return [place, [0, up ? 1 : -1, 0], u, r]; }, !up);
  }
  for (const s of [-edge / 2, wide + edge / 2]) { const [x, z, turn] = onWall(side, s, deep / 2); mesh.at(M.all(M.move(x, foot - edge, z), M.turnY(turn)), (m) => m.box(edge, top - foot + edge * 2, deep, 0.012)); }
}
/** The strip that carries the name, for house-life.js to light. */
export const nameStrip = (mesh, side) => mesh.as('logo', BLACK).sheet(COLUMNS, 1, along(side, PANE.foot, PANE.name, 0.15));
/** The photograph itself, as a shape of loose triangles: place, facing, place in the picture. */
function photoSheet(side) {
  const at = along(side, PANE.foot + PANE.name, PANE.tall, 0.16), points = [];
  for (let c = 0; c < COLUMNS; c++) for (const [i, r] of [[c, 0], [c + 1, 0], [c + 1, 1], [c, 0], [c + 1, 1], [c, 1]]) { const [place, facing, u, v] = at(i, r); points.push(...place, ...facing, u, v); }
  return points;
}
/** What a hand can press: the highest and the lowest corner of the window as you see it, from left to right. */
function paneCorners(side) {
  const inner = onWall(side, 0, 0.25), outer = onWall(side, PANE.wide, 0.25), [left, right] = side > 0 ? [inner, outer] : [outer, inner];
  return [[left[0], PANE.foot + PANE.name + PANE.tall, left[1]], [right[0], PANE.foot, right[1]]];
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
  panels(mesh, { z: 0.48, wide: 4.2, tall: 2.9, gap: 1.9 });
  for (const side of [-1, 1]) paneFrame(mesh, side);
  return { sign: { y: 4.88, z: 1.36, w: 3 } };
}

/** Builds it and answers where its windows, its sign and its lamps are in the world. */
export function buildFront() {
  const mesh = new Mesh();
  const { x, z, floor } = HOUSE;
  let plan = null;
  mesh.at(M.move(x, floor - 0.06, z), (m) => { plan = lantern(m); });
  return {
    mesh,
    /** The two windows, left and right: the shape of the photograph and what a hand can press. */
    at: [x, floor - 0.06, z],
    panes: [-1, 1].map((side) => ({ photo: photoSheet(side), corners: paneCorners(side).map(([px, py, pz]) => [x + px, floor - 0.06 + py, z + pz]) })),
    sign: { at: [x, floor - 0.06 + plan.sign.y, z + plan.sign.z], w: plan.sign.w },
    // x, y, z and strength of the light it throws on the ground and the water
    lamps: new Float32Array([x, floor + 2.7, z + 2, 5, x - 3.6, floor + 3, z + 1.4, 2.4, x + 3.6, floor + 3, z + 1.4, 2.4]),
  };
}
