/* Solid things made of triangles. A Mesh is filled piece by piece; `material` and `tint` say what the next piece is
   made of (the numbers are explained in shaders.js), and `at(matrix, build)` puts a piece somewhere. */
import { M, add, cross, normal, sub, times } from './gl.js';

export const STUFF = { plaster: 0, wood: 1, metal: 2, black: 3, leather: 4, velvet: 5, lamp: 6, window: 7, glass: 8, stone: 9, bark: 10, names: 11, logo: 12, paint: 13, floor: 14, screen: 15, gloss: 17, rubber: 18, satin: 19, marks: 20, print: 22, water: 23, tile: 24, pane: 25, brick: 26, paper: 27, clear: 28, drum: 29, filters: 30, cast: 31, lume: 32, roll: 33, spool: 34, photo: 35, bulb: 36, neon: 37, cloth: 38, foyer: 39 };

export class Mesh {
  numbers = [];
  index = [];
  material = 0;
  tint = [1, 1, 1];
  matrix = M.one();

  as(material, tint = this.tint) { this.material = STUFF[material]; this.tint = tint; return this; }
  at(matrix, build) { const before = this.matrix; this.matrix = M.by(before, matrix); build(this); this.matrix = before; return this; }
  point(p, n, u = 0, v = 0) {
    const m = this.matrix;
    const [x, y, z] = p;
    const turned = normal([m[0] * n[0] + m[4] * n[1] + m[8] * n[2], m[1] * n[0] + m[5] * n[1] + m[9] * n[2], m[2] * n[0] + m[6] * n[1] + m[10] * n[2]]);
    this.numbers.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], ...turned, u, v, ...this.tint, this.material);
    return this.numbers.length / 12 - 1;
  }
  /** Four corners, anticlockwise from the front. */
  quad(a, b, c, d, wide = Math.hypot(...sub(b, a)), tall = Math.hypot(...sub(d, a))) {
    const n = normal(cross(sub(b, a), sub(d, a)));
    const s = [this.point(a, n, 0, 0), this.point(b, n, wide, 0), this.point(c, n, wide, tall), this.point(d, n, 0, tall)];
    this.index.push(s[0], s[1], s[2], s[0], s[2], s[3]);
    return this;
  }
  /** A sheet of points: `make(column, row)` gives [place, normal, u, v]. */
  sheet(columns, rows, make, flip = false) {
    const first = this.numbers.length / 12;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) this.point(...make(c, r));
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      const a = first + r * (columns + 1) + c;
      const b = a + columns + 1;
      if (flip) this.index.push(a, b, a + 1, a + 1, b, b + 1); else this.index.push(a, a + 1, b, a + 1, b + 1, b);
    }
    return this;
  }
  /** A block with its edges broken, standing on y = 0. */
  box(w, h, d, bevel = 0.01) {
    const b = Math.min(bevel, w / 2, h / 2, d / 2);
    return this.slab(roundRect(w, d, b, 1), [[0, b], [b, 0], [h - b, 0], [h, b]]);
  }
  /** An outline pulled upwards. `profile` is [height, how far the outline is drawn in], from the bottom up.
      `open` leaves its floor and its top away: a frame. */
  slab(outline, profile, open = false) {
    const count = outline.length;
    for (let i = 0; i + 1 < profile.length; i++) {
      const [y0, in0] = profile[i];
      const [y1, in1] = profile[i + 1];
      const rise = y1 - y0;
      const lean = in1 - in0;
      const long = Math.hypot(rise, lean) || 1;
      let along = 0;
      const first = this.numbers.length / 12;
      for (let k = 0; k <= count; k++) {
        const [x, z, nx, nz] = outline[k % count];
        if (k) { const p = outline[k - 1]; along += Math.hypot(x - p[0], z - p[1]); }
        const n = [nx * rise / long, lean / long, nz * rise / long];
        this.point([x - nx * in0, y0, z - nz * in0], n, along, y0);
        this.point([x - nx * in1, y1, z - nz * in1], n, along, y1);
      }
      for (let k = 0; k < count; k++) { const a = first + k * 2; this.index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
    if (!open) for (const [[y, inside], way] of [[profile[0], -1], [profile.at(-1), 1]]) {
      const centre = this.point([0, y, 0], [0, way, 0], 0, 0);
      outline.forEach(([x, z, nx, nz]) => this.point([x - nx * inside, y, z - nz * inside], [0, way, 0], x, z));
      for (let k = 0; k < count; k++) {
        const a = centre + 1 + k;
        const b = centre + 1 + ((k + 1) % count);
        if (way > 0) this.index.push(centre, b, a); else this.index.push(centre, a, b);
      }
    }
    return this;
  }
  /** Turned on a lathe around z. `profile` is [radius, z], from the front outside to wherever it ends.
      `teeth` cuts ridges of that depth into it, or as deep as it answers for each of the `around` places;
      `soft` joins the pieces without an edge. */
  lathe(profile, { around = 96, teeth = 0, soft = false } = {}) {
    const radius = (r, k) => (teeth.call ? r - teeth(k % around) : teeth && (k % 4 === 1 || k % 4 === 2) ? r - teeth : r);
    const slope = (i) => { const a = profile[Math.max(0, i)]; const b = profile[Math.min(profile.length - 1, i + 1)]; return normal([a[1] - b[1], 0, b[0] - a[0]]); };
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, z0] = profile[i];
      const [r1, z1] = profile[i + 1];
      const flat = slope(i);
      const ends = soft ? [normal(add(slope(i - 1), flat)), normal(add(flat, i + 2 < profile.length ? slope(i + 1) : flat))] : [flat, flat];
      for (let k = 0; k < around; k++) {
        const a = (k / around) * Math.PI * 2;
        const b = ((k + 1) / around) * Math.PI * 2;
        const on = (angle, r, z) => [Math.cos(angle) * r, Math.sin(angle) * r, z];
        const corners = [on(a, radius(r0, k), z0), on(b, radius(r0, k + 1), z0), on(b, radius(r1, k + 1), z1), on(a, radius(r1, k), z1)];
        const round = (angle, n) => [Math.cos(angle) * n[0], Math.sin(angle) * n[0], n[2]];
        let normals = [round(a, ends[0]), round(b, ends[0]), round(b, ends[1]), round(a, ends[1])];
        if (teeth) { const one = normal(cross(sub(corners[3], corners[0]), sub(corners[1], corners[0]))); normals = [one, one, one, one].map((n) => (n[0] * Math.cos(a) * flat[0] + n[1] * Math.sin(a) * flat[0] + n[2] * flat[2] < 0 ? times(n, -1) : n)); }
        const s = corners.map((p, j) => this.point(p, normals[j], (j === 1 || j === 2 ? k + 1 : k) / around, j < 2 ? z0 : z1));
        this.index.push(s[0], s[3], s[1], s[1], s[3], s[2]);
      }
    }
    return this;
  }
  /** A branch through `path`, each point with its own thickness, and its own colour if `tints` has them. */
  tube(path, radii, around = 8, tints = null) {
    const rings = path.map((p, i) => {
      const ahead = normal(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
      const side = normal(cross(ahead, Math.abs(ahead[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      return { p, side, up: cross(side, ahead), r: radii[i] };
    });
    return this.sheet(around, rings.length - 1, (c, r) => {
      const { p, side, up, r: radius } = rings[r];
      const angle = (c / around) * Math.PI * 2;
      if (tints) this.tint = tints[r];
      const n = add(times(side, Math.cos(angle)), times(up, Math.sin(angle)));
      return [add(p, times(n, radius)), n, c / around, r];
    });
  }
  ball(r, columns = 16, rows = 10) {
    return this.sheet(columns, rows, (c, row) => {
      const a = (c / columns) * Math.PI * 2;
      const b = (row / rows) * Math.PI;
      const n = [Math.cos(a) * Math.sin(b), Math.cos(b), -Math.sin(a) * Math.sin(b)];
      return [times(n, r), n, c / columns, row / rows];
    }, true);
  }
}

/** The outline of a rectangle with round corners, for `slab`: x, z and which way is out. */
export function roundRect(w, d, r, steps = 6) {
  const list = [];
  for (const [cx, cz, from] of [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 1], [-w / 2 + r, -d / 2 + r, 2], [w / 2 - r, -d / 2 + r, 3]]) {
    for (let i = 0; i <= steps; i++) {
      const a = (from + i / steps) * Math.PI / 2;
      list.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
    }
  }
  return list;
}

/** Random numbers that are the same at every visit. */
export function makeLuck(seed) {
  let s = seed;
  const next = () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
  return { next, between: (a, b) => a + (b - a) * next() };
}
/* The same luck for the same place. The land asks for the same places again and again, so they are remembered. */
const SIDE = 1024, known = new Float64Array(SIDE * SIDE).fill(-1);
function hash(x, y) {
  const near = x >= -512 && x < 512 && y >= -512 && y < 512;
  const key = near ? (y + 512) * SIDE + x + 512 : -1;
  if (near && known[key] >= 0) return known[key];
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453, luck = n - Math.floor(n);
  if (near) known[key] = luck;
  return luck;
}
export function noise2(x, y) {
  const c = Math.floor(x), r = Math.floor(y);
  const fx = x - c, fy = y - r;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash(c, r) * (1 - u) + hash(c + 1, r) * u) * (1 - v) + (hash(c, r + 1) * (1 - u) + hash(c + 1, r + 1) * u) * v;
}
export const hills2 = (x, y, octaves = 5) => { let sum = 0, size = 0.5; for (let i = 0; i < octaves; i++) { sum += size * noise2(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; size *= 0.5; } return sum; };
