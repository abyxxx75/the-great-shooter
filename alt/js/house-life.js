/* The life of the picture house: what it wears, what each light of the day does to it, and the real things you press there.
   Places are counted from the middle of its door, on the floor: x to the right, y up, z towards you. */
import { M, add, clamp, cross, ease, mix, normal, smooth, sub, times } from './gl.js';
import { PLACES } from './light.js';
import { Mesh, makeLuck, roundRect } from './shapes.js';
import * as S from './shaders.js';

const BRASS = [0.95, 0.66, 0.34], BLACK = [0.035, 0.018, 0.01], ENAMEL = [0.62, 0.15, 0.008], CREAM = [0.74, 0.62, 0.44];
export const PLATE = { w: 2.6, h: 0.56, y: 0.51, z: 0.64 }; // the lit names under the two photographs
const LEAF = { w: 0.95, h: 2.84, z: 0.56 };
/* What each light does: the colour of the neon and of the tower, how strongly the bulbs run. */
const MOODS = {
  daybreak: { neon: [2.3, 0.86, 0.26], tower: [1.15, 0.5, 0.17], run: 0.35 },
  noon: { neon: [0.5, 0.4, 0.26], tower: [0.7, 0.36, 0.16], run: 0.12 },
  waterfront: { neon: [0.22, 1.15, 1.0], tower: [0.12, 0.72, 0.64], run: 0.6 },
  night: { neon: [3.4, 0.8, 0.07], tower: [1.75, 0.72, 0.18], run: 1 },
};
const upright = M.turnX(-Math.PI / 2), facing = M.turnX(Math.PI / 2);

/** A sign with lit letters: black means ivory, red means orange. */
function write(w, h, draw) { const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = canvas.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c, w, h); return canvas; }
const plateFor = (name, way) => write(832, 180, (c, w, h) => {
  c.font = '700 104px Satoshi';
  const wide = c.measureText(name).width, all = wide + 78, from = (w - all) / 2;
  c.fillText(name, way < 0 ? from + 78 + wide / 2 : from + wide / 2, h / 2 + 8);
  c.strokeStyle = '#f00'; c.lineWidth = 17; c.lineCap = c.lineJoin = 'round';
  const x = way < 0 ? from + 12 : from + all - 12; c.beginPath(); c.moveTo(x - way * 26, h / 2 - 30); c.lineTo(x, h / 2); c.lineTo(x - way * 26, h / 2 + 30); c.stroke();
});
const face = (mesh, w, h, z = 0) => { const s = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]].map(([x, y, u, v]) => mesh.point([x * w, y * h, z], [0, 0, 1], u, v)); mesh.index.push(s[0], s[1], s[2], s[0], s[2], s[3]); return mesh; };
/** Both sides of a leaf. */
const blade = (mesh, a, b, c) => { const n = normal(cross(sub(b, a), sub(c, a))); for (const k of [1, -1]) { const m = add(times(n, k), [0, 0.5, 0]), s = [a, b, c].map((p) => mesh.point(p, normal(m))); mesh.index.push(...(k > 0 ? s : [s[0], s[2], s[1]])); } };

function palm(mesh, at, tall, seed) {
  const luck = makeLuck(seed), bend = [luck.between(-0.5, 0.5), luck.between(-0.2, 0.4)], path = [], radii = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; path.push([at[0] + bend[0] * t * t * 1.6, at[1] + tall * t, at[2] + bend[1] * t * t * 1.6]); radii.push(mix(0.2, 0.115, t ** 0.6) * (i % 2 ? 1.07 : 1)); }
  mesh.as('bark', [0.24, 0.18, 0.12]).tube(path, radii, 10);
  const top = path.at(-1);
  for (let f = 0; f < 17; f++) {
    const turn = f * 2.4 + luck.between(-0.2, 0.2), lift = mix(1.15, -0.25, f / 17) + luck.between(-0.1, 0.1), long = luck.between(2.1, 2.8), rib = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, r = long * t * (1 - 0.16 * t), y = Math.sin(lift) * long * t - 1.5 * t * t * (1.1 - lift * 0.3); rib.push([top[0] + Math.cos(turn) * r * Math.cos(lift * 0.6), top[1] + y, top[2] + Math.sin(turn) * r * Math.cos(lift * 0.6)]); }
    const tone = luck.between(0.75, 1.2);
    mesh.as('plaster', [0.1 * tone, 0.135 * tone, 0.035 * tone]).tube(rib, rib.map((_, i) => 0.026 * (1 - i / 14)), 4);
    const side = [-Math.sin(turn), 0, Math.cos(turn)];
    mesh.as('plaster', [0.055 * tone, 0.1 * tone, 0.026 * tone]);
    for (let i = 1; i < 12; i++) for (const k of [-1, 1]) for (const half of [0, 0.5]) {
      const a = rib[i].map((v, j) => mix(v, rib[i + 1 > 12 ? 12 : i + 1][j], half)), out = 0.72 * Math.sin(((i + half) / 12.6) * Math.PI) ** 0.6, ahead = normal(sub(rib[Math.min(12, i + 1)], rib[i - 1]));
      blade(mesh, add(a, times(ahead, -0.035)), add(a, times(ahead, 0.035)), add(add(a, times(side, k * out)), add(times(ahead, out * 0.5), [0, -out * 0.42, 0])));
    }
  }
}
function pot(mesh, x, y, z, seed, size = 1) {
  const luck = makeLuck(seed);
  mesh.at(M.all(M.move(x, y, z), M.size(size)), (q) => {
    q.at(upright, (m) => { m.as('black', [0.07, 0.034, 0.02]).lathe([[0.24, 0.62], [0.3, 0.62], [0.33, 0.58]], { around: 40 }).lathe([[0.33, 0.58], [0.3, 0.2], [0.2, 0]], { around: 40 }); m.as('metal', BRASS).lathe([[0.315, 0.5], [0.335, 0.49], [0.33, 0.44], [0.31, 0.43]], { around: 40 }); m.as('bark', [0.08, 0.05, 0.03]).lathe([[0, 0.57], [0.25, 0.57]], { around: 20 }); });
    for (let i = 0; i < 26; i++) { const a = i * 2.4, lean = mix(0.12, 1.05, i / 26) + luck.between(-0.08, 0.08), long = luck.between(0.75, 1.1), w = [-Math.sin(a) * 0.055, 0, Math.cos(a) * 0.055], at = (t) => [Math.cos(a) * Math.sin(lean) * long * t, 0.56 + Math.cos(lean) * long * t - 0.3 * lean * t * t, Math.sin(a) * Math.sin(lean) * long * t], tone = luck.between(0.7, 1.25); q.as('plaster', [0.06 * tone, 0.115 * tone, 0.035 * tone]); const b = at(0.55), c = at(1); blade(q, sub(at(0), times(w, 0.5)), add(b, w), sub(b, w)); blade(q, sub(b, w), add(b, w), c); }
  });
}

export function createHouseLife(engine, where) {
  const { gl } = engine;
  const light = engine.program('light', ...S.LIGHTS);
  const solid = (build) => { const mesh = new Mesh(); build(mesh); return engine.solid(mesh); };
  const strip = engine.shape({ points: [-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1], shares: [2] });
  const texts = { left: engine.picture(null), right: engine.picture(null) };
  const said = {};

  /* ---------- what it wears ---------- */
  const edge = (w, d, r, many) => { // places along the front of a round plate, evenly
    const kept = roundRect(w, d, r, 24).filter(([, z]) => z > -d * 0.32), gap = kept.map((p, i) => { const q = kept[(i + 1) % kept.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) * (p[1] < 0 && q[1] < 0 ? 1 : 0); }), cut = gap.indexOf(Math.max(...gap)) + 1;
    const line = [...kept.slice(cut), ...kept.slice(0, cut)], whole = [0]; // it begins where the back was left out
    if (line[0][0] > line.at(-1)[0]) line.reverse();
    for (let i = 1; i < line.length; i++) whole.push(whole[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    return Array.from({ length: many }, (_, k) => { const at = (k / (many - 1)) * whole.at(-1); let i = whole.findIndex((v) => v >= at); i = Math.max(1, i); const t = (at - whole[i - 1]) / (whole[i] - whole[i - 1] || 1); return [mix(line[i - 1][0], line[i][0], t), mix(line[i - 1][1], line[i][1], t)]; });
  };
  const bulb = (mesh, x, y, z, r, k) => mesh.at(M.move(x, y, z), (m) => { const before = m.numbers.length; m.ball(r, 9, 6); for (let i = before + 6; i < m.numbers.length; i += 12) m.numbers[i] = k; });
  const still = solid((m) => {
    // bulbs that run round the canopy and round the name, and the neon on the front and on the tower
    m.as('bulb', [2.7, 1.35, 0.44]);
    edge(9.74, 4.14, 1.77, 62).forEach(([x, z], i) => { bulb(m, x, 3.95, z + 1, 0.055, i); });
    edge(4.84, 4.84, 2.41, 34).forEach(([x, z], i) => { if (z > 0.2) bulb(m, x, 5.58, z - 1.02, 0.058, i); });
    m.as('neon', [1, 1, 1]);
    for (const y of [4.42, 4.68]) { const line = edge(13.14, 15.74, 2.77, 70); m.tube(line.filter(([x]) => x < -2).map(([x, z]) => [x, y, z - 7.5]), Array(70).fill(0.032).slice(0, line.filter(([x]) => x < -2).length), 6); m.tube(line.filter(([x]) => x > 2).map(([x, z]) => [x, y, z - 7.5]), Array(70).fill(0.032).slice(0, line.filter(([x]) => x > 2).length), 6); }
    for (let k = -8; k <= 8; k += 2) { const a = k * 0.172; m.tube([[Math.sin(a) * 2.02, 5.5, -1.5 + Math.cos(a) * 2.02], [Math.sin(a) * 2.02, 8.1, -1.5 + Math.cos(a) * 2.02]], [0.03, 0.03], 6); }
    for (const [r, y] of [[2.22, 8.36], [1.78, 8.6], [1.18, 8.84]]) m.tube(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2; return [Math.sin(a) * r, y, -1.5 + Math.cos(a) * r]; }), Array(41).fill(0.03), 6);
    // the carpet over the steps, between ropes
    m.as('plaster', [0.36, 0.05, 0.018]);
    const line = [[0.2, 0.6], [0.2, 3.1], [0.04, 3.1], [0.04, 3.5], [-0.12, 3.5], [-0.12, 3.9], [-0.28, 3.9], [-0.28, 4.3], [-0.5, 4.3]].map(([y, z], i) => [y + (i % 2 || !i ? 0.035 : 0.035), z + 0.02]);
    for (let i = 0; i + 1 < line.length; i++) { const [y0, z0] = line[i], [y1, z1] = line[i + 1]; m.quad([-1.2, y1, z1], [1.2, y1, z1], [1.2, y0, z0], [-1.2, y0, z0]); }
    for (const s of [-1, 1]) {
      const posts = [[1.2, 0.2], [2.9, 0.2], [4.15, -0.26]];
      m.as('metal', BRASS); for (const [z, y] of posts) m.at(M.all(M.move(s * 1.55, y, z), upright), (k) => k.lathe([[0, 1], [0.045, 0.98], [0.06, 0.93], [0.045, 0.88], [0.028, 0.86], [0.028, 0.06], [0.16, 0.03], [0.17, 0]], { around: 20, soft: true }));
      m.as('plaster', [0.4, 0.06, 0.02]); for (let i = 0; i < 2; i++) { const [z0, y0] = posts[i], [z1, y1] = posts[i + 1], rope = Array.from({ length: 13 }, (_, k) => { const t = k / 12; return [s * 1.55, mix(y0, y1, t) + 0.86 - Math.sin(t * Math.PI) * 0.24, mix(z0, z1, t)]; }); m.tube(rope, rope.map(() => 0.032), 8); }
    }
    // two searchlights on the roof
    for (const s of [-1, 1]) m.at(M.move(s * 4.9, 5.98, -1.6), (k) => { k.as('black', BLACK).box(0.5, 0.16, 0.5, 0.03); k.as('metal', BRASS); for (const q of [-1, 1]) k.at(M.move(q * 0.34, 0.1, 0), (j) => j.box(0.05, 0.6, 0.12, 0.01)); });
    // what grows there
    palm(m, [-8.6, -0.7, 0.9], 6.4, 31); palm(m, [8.5, -0.7, 0.4], 5.7, 87); palm(m, [-7.4, -0.5, -2.2], 7.6, 12);
    for (const s of [-1, 1]) { pot(m, s * 5.5, 0.1, 1.5, 9 + s, 1.12); pot(m, s * 6.15, -0.1, 2.3, 15 + s, 0.78); }
    for (const s of [-1, 1]) { m.as('wood', [0.2, 0.13, 0.085]).tube([[s * 6.9, -1.4, 3.1], [s * 6.9, 1, 3.1], [s * 6.9, 3.42, 3.1]], [0.075, 0.065, 0.055], 10); }
    // leaves that climb round the posters and over the canopy
    const luck = makeLuck(63);
    for (const s of [-1, 1]) for (let i = 0; i < 260; i++) { const t = luck.next(), x = s * mix(6.15, 2.4, t ** 1.6), y = (t < 0.5 ? mix(0.8, 3.9, luck.next()) : 3.98) + luck.between(-0.07, 0.16), z = t < 0.5 ? 0.36 - Math.max(0, Math.abs(x) - 4) ** 2 * 0.12 + luck.between(0, 0.1) : 1 + Math.sqrt(Math.max(0, 1 - Math.max(0, Math.abs(x) - 3.1) ** 2 / 3)) * 2.04 + luck.between(-0.15, 0.06); if (t < 0.5 && Math.abs(x) < 4.95) continue; if (Math.abs(x) > 4.75 && t >= 0.5) continue; const a = luck.next() * 6.28, r = luck.between(0.09, 0.17), tone = luck.between(0.7, 1.3); m.as('plaster', [0.06 * tone, 0.12 * tone, 0.03 * tone]); const p = [x, y, z + 0.05]; blade(m, add(p, [Math.cos(a) * r, Math.sin(a) * r, 0.03]), add(p, [Math.cos(a + 2.2) * r, Math.sin(a + 2.2) * r, 0]), add(p, [Math.cos(a + 4) * r, Math.sin(a + 4) * r, 0.05])); }
  });
  const beams = [-1, 1].map((s) => ({ at: [s * 4.9, 6.55, -1.6], s }));
  const beamLamp = solid((m) => { m.as('black', [0.05, 0.032, 0.02]).lathe([[0.3, 0.3], [0.3, -0.16], [0.2, -0.3], [0, -0.32]], { around: 36 }); m.as('metal', BRASS).lathe([[0.27, 0.3], [0.31, 0.32], [0.33, 0.28], [0.31, 0.24]], { around: 36 }); m.as('bulb', [3.6, 2.5, 1.4]).lathe([[0, 0.26], [0.27, 0.24]], { around: 30 }); });
  // strings of lamps from the tower to the posts by the water; each swings a little round the line between its ends
  const ends = [[[-1.2, 8.15, -0.4], [-6.9, 3.3, 3.1]], [[1.2, 8.15, -0.4], [6.9, 3.3, 3.1]], [[-1.9, 8.15, -1.7], [-6.3, 5.9, -3]], [[1.9, 8.15, -1.7], [6.3, 5.9, -3]], [[-6.9, 3.3, 3.1], [-4.4, 3.85, 1.6]], [[6.9, 3.3, 3.1], [4.4, 3.85, 1.6]]];
  const strings = ends.map(([a, b], n) => {
    const way = sub(b, a), long = Math.hypot(...way), y = times(way, 1 / long), side = normal(cross(y, [0, 1, 0])), down = cross(side, y), sag = long * 0.1, many = Math.max(4, Math.round(long / 0.62)), at = (t) => [0, t * long, Math.sin(t * Math.PI) * sag];
    const sign = down[1] < 0 ? 1 : -1;
    return { frame: [...side, 0, ...y, 0, ...times(down, sign), 0, ...a, 1], n, part: solid((m) => {
      const path = Array.from({ length: 25 }, (_, i) => at(i / 24)); m.as('black', BLACK).tube(path, path.map(() => 0.012), 5);
      for (let i = 1; i < many; i++) { const p = at(i / many); m.as('bulb', [2.9, 1.5, 0.5]); bulb(m, p[0], p[1], p[2] + 0.09, 0.075, i * 3 + n); if (n < 4) { const q = at((i + 0.5) / many); m.as('cloth', i % 2 ? CREAM : [0.74, 0.25, 0.03]); for (const k of [1, -1]) { const s = [[0, -0.14, 0], [0, 0.14, 0], [0, 0, 0.36]].map((v) => m.point([k * 0.003, q[1] + v[1], q[2] + v[2]], [k, 0, 0], 0.25, v[2])); m.index.push(...(k > 0 ? s : [s[0], s[2], s[1]])); } } }
    }) };
  });



  /* ---------- for one light only ---------- */
  const awning = (w, many) => solid((m) => { // cloth in stripes, its upper edge at zero, one metre down and one metre out
    m.as('cloth', CREAM);
    for (const k of [1, -1]) { m.sheet(many * 2, 6, (c, r) => { const t = r / 6, x = (c / (many * 2) - 0.5) * w, q = 0.12 * Math.sin(t * Math.PI); return [[x, -t * 0.72 + q * 0.5, t], [0, k * 0.81, k * 0.58], (c / (many * 2)) * many, t]; }, k < 0); m.sheet(many * 8, 2, (c, r) => { const x = (c / (many * 8) - 0.5) * w; return [[x, -0.72 - (r / 2) * (0.12 + 0.07 * Math.abs(Math.sin((c / 8) * Math.PI))), 1 + k * 0.002], [0, 0, k], (c / (many * 8)) * many, 1]; }, k < 0); }
    m.as('metal', BRASS).tube([[-w / 2, -0.72, 1], [w / 2, -0.72, 1]], [0.022, 0.022], 6);
  });
  const shades = [{ part: awning(2.5, 9), at: [-3.55, 3.34, 0.5], size: [1, 0.62, 0.95] }, { part: awning(2.5, 9), at: [3.55, 3.34, 0.5], size: [1, 0.62, 0.95] }, { part: awning(6.9, 23), at: [0, 3.94, 2.6], size: [1, 0.9, 1.5] }];
  const umbrella = [CREAM, CREAM].map((tone) => solid((m) => {
    const ribs = 8, r = 0.78, high = (q) => 0.4 * Math.sqrt(Math.max(0, 1 - (q * 0.86) ** 2)) - 0.2;
    for (const k of [1, -1]) m.as('cloth', tone).sheet(ribs * 6, 8, (c, j) => { const a = (c / (ribs * 6)) * Math.PI * 2, q = j / 8, dent = 1 - 0.07 * q * q * Math.abs(Math.sin((a * ribs) / 2)); return [[Math.cos(a) * r * q * dent, high(q) + k * 0.003, Math.sin(a) * r * q * dent], normal([Math.cos(a) * q * 0.9 * k, k, Math.sin(a) * q * 0.9 * k]), (c / (ribs * 6)) * 4 + 0.001, q]; }, k > 0);
    m.as('metal', BRASS).tube([[0, 0.34, 0], [0, 0, 0], [0, -0.62, 0]], [0.016, 0.014, 0.014], 6);
    for (let i = 0; i < ribs; i++) { const a = (i / ribs) * Math.PI * 2; m.tube([0.1, 0.5, 1].map((q) => [Math.cos(a) * r * q, high(q) + 0.008, Math.sin(a) * r * q]), [0.008, 0.008, 0.006], 4); }
    m.as('wood', [0.3, 0.16, 0.08]).tube([[0, -0.6, 0], [0, -0.74, 0], [0.04, -0.82, 0], [0.1, -0.78, 0]], [0.024, 0.024, 0.024, 0.02], 8);
  }));
  const rests = [[-4.7, 0.62, 2.9, 1.1, -1.4], [4.8, 0.62, 2.85, 1.05, -1.8]]; // open, to dry, on the steps
  const wing = solid((m) => { m.as('plaster', [0.02, 0.015, 0.012]); blade(m, [0, 0, 0.13], [0, 0, -0.16], [0.36, 0.04, -0.05]); blade(m, [0.36, 0.04, 0.02], [0.3, 0.03, -0.1], [0.78, -0.03, -0.18]); });

  /* ---------- the way in, and the names ---------- */
  const GLOW = [1, 0.085, 0.002], BRONZE = [0.42, 0.22, 0.075];
  const foyer = solid((m) => face(m.as('foyer'), LEAF.w * 2, LEAF.h));
  // a revolving door: a brass drum, and four wings that go round in it
  const DRUM = { r: 0.98, z: 0.62 };
  const drum = solid((m) => {
    m.at(upright, (k) => { k.as('metal', BRONZE).lathe([[0, LEAF.h + 0.34], [DRUM.r - 0.1, LEAF.h + 0.34], [DRUM.r + 0.05, LEAF.h + 0.24], [DRUM.r + 0.07, LEAF.h + 0.2], [DRUM.r + 0.07, LEAF.h], [DRUM.r - 0.06, LEAF.h]], { around: 72 }).lathe([[0, LEAF.h + 0.002], [DRUM.r, LEAF.h + 0.002]].reverse(), { around: 72 }).lathe([[DRUM.r + 0.05, 0.14], [DRUM.r + 0.05, 0.1]], { around: 72 }); k.as('neon').lathe([[DRUM.r + 0.085, LEAF.h + 0.13], [DRUM.r + 0.085, LEAF.h + 0.08]], { around: 72 }); });
    m.as('metal', BRONZE); for (const s of [-1, 1]) for (const a of [0.74, 1.16, 1.57]) m.at(M.all(M.turnY(s * a), M.move(0, 0.1, DRUM.r)), (k) => k.box(0.07, LEAF.h - 0.1, 0.05, 0.012));
    for (const s of [-1, 1]) for (const y of [0.12, 0.96]) m.tube(Array.from({ length: 9 }, (_, i) => { const a = s * mix(0.74, 1.57, i / 8); return [Math.sin(a) * DRUM.r, y, Math.cos(a) * DRUM.r]; }), Array(9).fill(y < 0.5 ? 0.06 : 0.024), 8);
  });
  const wings = solid((m) => {
    m.as('metal', BRONZE).tube([[0, 0.1, 0], [0, LEAF.h, 0]], [0.05, 0.05], 12);
    for (let i = 0; i < 4; i++) m.at(M.turnY((i * Math.PI) / 2), (q) => { q.at(M.move(0.87, 0.12, 0), (k) => k.box(0.08, LEAF.h - 0.16, 0.05, 0.01)); for (const [y, h] of [[0.12, 0.3], [LEAF.h - 0.12, 0.08]]) q.at(M.move(0.46, y, 0), (k) => k.box(0.84, h, 0.046, 0.01)); for (const x of [0.16, 0.76]) q.at(M.move(x, 1.16, 0), (k) => k.box(0.05, 0.07, 0.2, 0.01)); });
  });
  const bars = solid((m) => { for (let i = 0; i < 4; i++) m.at(M.turnY((i * Math.PI) / 2), (q) => { for (const k of [-1, 1]) q.as('lamp', GLOW).tube([[0.12, 1.195, k * 0.1], [0.8, 1.195, k * 0.1]], [0.026, 0.026], 10); }); });
  const plate = solid((m) => { m.as('metal', BRASS).at(facing, (k) => k.slab(roundRect(PLATE.w, PLATE.h, 0.12, 8), [[0, 0.02], [0.02, 0], [0.09, 0], [0.11, 0.015]])); face(m.as('logo', BLACK), PLATE.w - 0.1, PLATE.h - 0.1, 0.113); });
  const plateBack = solid((m) => m.as('black', BLACK).at(facing, (k) => k.slab(roundRect(PLATE.w - 0.1, PLATE.h - 0.1, 0.08, 8), [[0.1, 0], [0.112, 0]])));

  /* ---------- from moment to moment ---------- */
  const weigh = (angle) => Object.fromEntries(PLACES.map((one) => [one.id, smooth(42, 8, Math.abs(angle - one.angle))]));
  const state = { mood: weigh(165), neon: [0, 0, 0], tower: [1, 1, 1], run: 0, shade: 0, wet: 0, birds: 0, beam: 0, open: 0, plates: [0, 0], glow: 0, time: 0, turn: 0.5, pace: 0, through: null };
  const there = M.move(...where);
  const pressing = { door: false, near: false, plates: [false, false], over: [false, false] };

  return {
    state, pressing,
    /** The doors are the button, with the carpet before them: two corners of it, in the world. */
    entrance: () => [add(where, [-1.12, LEAF.h + 0.2, LEAF.z]), add(where, [1.12, 0.1, 2.6])],
    step(seconds, { time, angle, opening, calm }) {
      const mood = weigh(angle), quick = (k) => (calm ? 1 : 1 - Math.exp(-seconds * k)), sum = Object.values(mood).reduce((a, b) => a + b, 0) || 1;
      const blend = (key) => MOODS.noon[key].map((_, i) => PLACES.reduce((all, { id }) => all + MOODS[id][key][i] * mood[id], 0) / sum);
      Object.assign(state, { mood, neon: blend('neon'), tower: blend('tower'), run: PLACES.reduce((all, { id }) => all + MOODS[id].run * mood[id], 0) / sum, calm });
      state.time = calm ? 0 : time;
      state.shade += (mood.noon - state.shade) * quick(1.8); state.wet += (mood.waterfront - state.wet) * quick(1.2);
      state.birds += (mood.daybreak - state.birds) * quick(1); state.beam += (mood.night - state.beam) * quick(1);
      state.open += ((opening ? 1 : pressing.door ? 0.62 : pressing.near ? 0.5 : 0.25) - state.open) * quick(opening ? 2.7 : 4.5);
      // the door goes round by itself, and faster under a hand. When you go in, it takes you along.
      if (!opening) { state.through = null; state.pace += ((pressing.door ? 2.2 : pressing.near ? 1.5 : calm ? 0 : 0.42) - state.pace) * (1 - Math.exp(-seconds * 3)); state.turn = (state.turn + state.pace * seconds) % (Math.PI * 2); }
      else { // it carries you past its post: the space between two wings goes along with you
        const round = Math.atan2(opening.eye[0] - where[0], opening.eye[2] - where[2] - DRUM.z) + Math.PI / 4;
        state.through ??= round - state.turn + (Math.ceil((state.turn - round + Math.PI) / (Math.PI / 2)) * Math.PI) / 2;
        state.turn = round - state.through * (1 - ease(clamp(opening.time / 1.5))); state.pace = 0;
      }
      const beat = (time % 1.8) / 1.8; state.glow += ((opening ? 0.3 : pressing.door ? 1.3 : pressing.near ? 1.1 : calm ? 0.7 : 0.14 + 0.86 * Math.sin(Math.min(1, beat / 0.7) * Math.PI) ** 2) - state.glow) * quick(12);
      [0, 1].forEach((i) => { state.plates[i] += ((pressing.plates[i] ? 1 : pressing.over[i] ? 0.35 : 0) - state.plates[i]) * quick(16); });
    },
    say(names) { names.forEach((name, i) => { const key = i ? 'right' : 'left'; if (said[key] === name) return; said[key] = name; document.fonts.load('700 104px Satoshi').catch(() => {}).then(() => texts[key].fill(plateFor(name, i ? 1 : -1))); }); },
    tones: () => ({ neon: state.neon, tower: state.tower, run: state.run, wet: state.wet }),
    shade() { still.draw(); },
    /** Everything solid. The program is in use with the light of the place. */
    solid(P, light_, mirror) {
      const { time } = state, put = (part, model, more) => { P.set({ model: M.by(there, model), ...more }); part.draw(); };
      P.set({ stretch: [1, 1, 1] });
      put(still, M.one());
      for (const one of strings) { const sway = state.calm ? 0 : (Math.sin(time * 0.9 + one.n * 1.3) * 0.1 + Math.sin(time * 1.7 + one.n) * 0.04) * (1 + state.wet); put(one.part, M.by(one.frame, M.turnY(sway))); }
      for (const one of beams) { const [a, b] = this.aim(one); put(beamLamp, M.all(M.move(...one.at), M.turnY(a), M.turnX(-b)), { run: 0.05 + state.beam * 0.95 }); }
      P.set({ run: state.run });
      // the way in: a revolving door, and behind it the foyer, which gets lighter as you come
      const bright = 1 / (light_.gain ?? 1), lit = { lamps: (0.9 + state.glow * 2.4) * bright }, dim = { lamps: light_.lamps };
      put(foyer, M.move(0, 0.1 + LEAF.h / 2, 0.5), { lamps: (1.15 + state.open * 0.5) * bright }); P.set(dim);
      { const at = M.move(0, 0, DRUM.z), turned = M.by(at, M.turnY(state.turn)); put(drum, at); put(wings, turned); put(bars, turned, lit); P.set(dim); }
      // the names under the photographs
      [0, 1].forEach((i) => { const s = i ? 1 : -1, at = M.move(s * 3.55, PLATE.y, PLATE.z - state.plates[i] * 0.05); put(plateBack, at); put(plate, at, { logo: i ? texts.right : texts.left, lamps: 0.75 + state.plates[i] * 1.1 }); });
      P.set({ lamps: light_.lamps });
      // Noon: the awnings come out. Rain: umbrellas dry on the step. Daybreak: birds over the roof.
      if (state.shade > 0.02) shades.forEach(({ part, at, size }, i) => { const out = ease(clamp(state.shade * 1.3 - i * 0.1)), flap = state.calm ? 0 : Math.sin(time * 1.3 + i) * 0.015; put(part, M.all(M.move(...at), M.size(size[0], size[1] * mix(0.2, 1, out), size[2] * Math.max(0.02, out)), M.turnX(flap)), { stretch: [1, 1.2, 1] }); });
      P.set({ stretch: [1, 1, 1] });
      if (state.wet > 0.05) rests.forEach(([x, y, z, lean, turn], i) => { const size = ease(state.wet); put(umbrella[i], M.all(M.move(x, y - 0.2, z), M.turnY(turn), M.turnZ(lean), M.size(Math.max(0.05, size)))); });
      if (state.birds > 0.05 && !mirror) for (let i = 0; i < 7; i++) {
        const a = time * 0.16 + i * 0.36 + Math.sin(i * 7) * 0.3, r = 9 + (i % 3) * 1.6, at = [Math.cos(a) * r, 9.6 + Math.sin(i * 2.1) * 1.2 + Math.sin(time * 0.5 + i) * 0.4, -4 + Math.sin(a) * r * 0.7], rest = Math.sin(time * 0.35 + i) > 0.5, flap = rest ? 0.12 : Math.sin(time * 9 + i * 2) * 0.62;
        for (const s of [1, -1]) put(wing, M.all(M.move(...at), M.turnY(-a), M.size(s * state.birds, state.birds, state.birds), M.turnZ(flap)));
      }
      P.set({ model: M.one(), stretch: [1, 1, 1], run: state.run });
    },
    aim: ({ s }) => [s * (0.5 + 0.42 * Math.sin(state.time * 0.23 + s)) + Math.PI, 0.95 + 0.16 * Math.sin(state.time * 0.31 + s * 2)],
    /** What is only light or water in the air: the searchlights, the light that falls out of the door, and the rain that runs off the canopy. */
    air(view, time) {
      gl.enable(gl.BLEND); gl.depthMask(false);
      if (state.beam > 0.02) for (const one of beams) {
        const [a, b] = this.aim(one), way = M.point(M.by(M.turnY(a), M.turnX(-b)), [0, 0, 1]), from = add(where, one.at);
        gl.blendFunc(gl.ONE, gl.ONE);
        light.use({ view: view.matrix, eye: view.eye, from, to: add(from, times(way, 42)), wide: [0.26, 3.4], mode: 0, time, tone: times([0.5, 0.34, 0.17], state.beam) }); strip.draw();
      }
      gl.blendFunc(gl.ONE, gl.ONE);
      light.use({ view: view.matrix, eye: view.eye, from: add(where, [0, 0.262, 0.62]), to: add(where, [0, 0.262, 3.08]), wide: [0.95, 1.9], mode: 2, time, tone: times([1.7, 0.6, 0.13], (0.1 + state.open * 0.8 + state.glow * 0.2) * (1 - state.mood.noon * 0.55)) }); strip.draw();
      if (state.wet > 0.02) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); light.use({ view: view.matrix, eye: view.eye, from: add(where, [0, 0.16, 3.06]), to: add(where, [0, 3.5, 3.06]), wide: [3.1, 3.1], mode: 1, time, tone: times([0.85, 0.85, 0.78], state.wet) }); strip.draw(); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    },
  };
}
