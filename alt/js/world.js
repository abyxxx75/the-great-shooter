/* The lake: one place, made from what is in the photographs. A wide water with hills behind it, a rock with a lone tree,
   boats, reeds and a pier. The picture house (js/house.js) stands on the far shore. The photographs stand on the water
   in an avenue that starts at the pier and ends at the picture house. */
import { M, add, clamp, cross, makeView, mirrorView, mix, normal, smooth, sub, times } from './gl.js';
import { buildFront } from './fronts.js';
import { HOUSE } from './house.js';
import { skyPoint } from './light.js';
import { Mesh, hills2, makeLuck, noise2 } from './shapes.js';
import * as S from './shaders.js';

const ISLE = [-6.4, -60];
const FIRST = -3.2; // where the first photograph stands
const REACH = 44.5; // from there to the picture house, straight over the water

/** The way along the photographs. A short series goes straight to the picture house. A long one needs more room, so the way
    swings out over the lake and comes back, with the same soft bend everywhere. `at(i)` is the place of a photograph:
    where it is, the way ahead, and what is to the right. */
export function layWay(many) {
  const step = many > 26 ? 2.65 : 2.9;
  const long = Math.max(0.01, (many - 1) * step);
  const parts = 600;
  const walk = (swing) => {
    const line = [[0, FIRST, 0]];
    let x = 0, z = FIRST;
    for (let i = 0; i < parts; i++) { const a = -swing * Math.sin((2 * Math.PI * (i + 0.5)) / parts); x += (Math.sin(a) * long) / parts; z -= (Math.cos(a) * long) / parts; line.push([x, z, a]); }
    return line;
  };
  let swing = 0;
  if (long > REACH) { let low = 0, high = 1.75; for (let i = 0; i < 24; i++) { swing = (low + high) / 2; if (FIRST - walk(swing)[parts][1] > REACH) low = swing; else high = swing; } }
  const line = walk(swing);
  line[parts][2] = 0;
  return {
    widest: Math.min(...line.map(([x]) => x)),
    at(i) {
      const k = clamp((i * step) / long) * parts, a = Math.min(parts - 1, Math.floor(k)), t = k - a;
      const [x, z, turn] = line[a].map((v, j) => mix(v, line[a + 1][j], t));
      return { x, z, turn, ahead: [Math.sin(turn), 0, -Math.cos(turn)], right: [Math.cos(turn), 0, Math.sin(turn)] };
    },
  };
}

/** How high the land is. Under zero it is the bed of the lake. */
export function heightAt(x, z) {
  const wide = x < 0 ? 150 : 124;
  const bend = (noise2(x * 0.05 + 3, z * 0.05) - 0.5) * 9 + (noise2(x * 0.21, z * 0.21 + 7) - 0.5) * 2.2;
  const inside = (1 - Math.hypot(x / wide, (z + 30) / 46)) * 46 + bend; // metres from the shore
  let h = inside > 0 ? -Math.min(2.8, inside * 0.17) : 1.1 * (1 - Math.exp(inside * 0.22));
  if (inside < 0) {
    const out = -inside;
    h += smooth(10, 90, out) * Math.max(0, hills2(x * 0.016 + 5, z * 0.016 + 2, 4) - 0.2) * 34;
    h += smooth(90, 420, out) * Math.max(0, hills2(x * 0.0052 + 1.3, z * 0.0052, 5) - 0.16) * 120;
  }
  // the ground the picture house stands on, and the rock's own shallows
  const near = Math.hypot((x - HOUSE.x) / 13, (z - (HOUSE.z - 8)) / 13);
  h = mix(h, 1.0, smooth(1.12, 0.84, near));
  h = Math.max(h, -0.55 + 0.35 * smooth(9, 4, Math.hypot((x - ISLE[0]) * 0.8, z - ISLE[1])) - smooth(8, 12, Math.hypot(x - ISLE[0], z - ISLE[1])) * 4);
  return h;
}

/* ---------- things that grow ---------- */

/** A tree that forks again and again. Its wood goes into `mesh`, its leaves into `leaves` as cards. */
function growTree(mesh, leaves, { at, tall, wide, seed, forks, cards, size, lean = 0.1, round = 1 }) {
  const luck = makeLuck(seed);
  const tips = [];
  const crown = [at[0], at[1] + tall * 0.64, at[2]];
  function branch(from, way, long, thick, left) {
    const path = [from];
    let p = from, d = way;
    for (let i = 0; i < 4; i++) { d = normal(add(d, [luck.between(-0.22, 0.22), luck.between(-0.06, 0.16), luck.between(-0.22, 0.22)])); p = add(p, times(d, long / 4)); path.push(p); }
    mesh.tube(path, path.map((_, i) => thick * mix(1, 0.62, i / 4) * (left === forks && i === 0 ? 1.5 : 1)), left > 1 ? 8 : 4);
    if (!left) { tips.push(p); return; }
    if (left < forks) tips.push(p);
    const many = left === forks ? 3 : luck.next() < 0.6 ? 3 : 2;
    const turn = luck.next() * 6.28;
    for (let i = 0; i < many; i++) {
      const a = turn + (i / many) * 6.28 + luck.between(-0.4, 0.4);
      const open = luck.between(0.5, 0.95) * wide;
      branch(p, normal(add(times(d, 0.9), [Math.cos(a) * open, luck.between(-0.05, 0.4), Math.sin(a) * open])), long * luck.between(0.62, 0.8), thick * 0.6, left - 1);
    }
  }
  mesh.as('bark', [0.13, 0.095, 0.07]);
  branch(at, normal([lean, 1, lean * 0.4]), tall * 0.3, tall * 0.032, forks);
  const reach = tall * 0.44;
  const each = Math.max(1, Math.round(cards / tips.length));
  for (const tip of tips) for (let i = 0; i < each; i++) {
    const d = normal([luck.between(-1, 1), luck.between(-0.7, 1), luck.between(-1, 1)]);
    const p = add(tip, times(d, tall * 0.1 * round * Math.cbrt(luck.next())));
    const out = sub(p, crown);
    const n = normal(add(times(normal(out), 0.8), add(times(d, 0.6), [0, 0.25, 0])));
    leaves.push(...p, size * luck.between(0.7, 1.25), ...n, Math.min(1, Math.hypot(...out) / reach) ** 1.4);
  }
}
/** A sprig of broad leaves, drawn once: red holds their veins, alpha their shape. */
function drawSprig() {
  const side = 256;
  const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
  const c = canvas.getContext('2d');
  const luck = makeLuck(41);
  for (let i = 0; i < 30; i++) {
    const a = luck.next() * 6.28;
    const far = side * 0.36 * Math.sqrt(luck.next());
    c.save();
    c.translate(side / 2 + Math.cos(a) * far, side / 2 + Math.sin(a) * far);
    c.rotate(a + luck.between(-0.9, 0.9));
    const l = side * luck.between(0.09, 0.15), w = l * luck.between(0.42, 0.6);
    const tone = Math.round(luck.between(70, 235));
    c.fillStyle = `rgb(${tone},${tone},${tone})`;
    c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -w * 1.5, l, 0); c.quadraticCurveTo(0, w * 1.5, -l, 0); c.fill();
    c.strokeStyle = `rgba(255,255,255,.4)`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-l, 0); c.lineTo(l, 0); c.stroke();
    c.restore();
  }
  return canvas;
}
/** Granite: a ball pushed out of shape, flat where a tree can stand. */
function rock(mesh, [x, y, z], [w, h, d], seed, tint = [0.3, 0.25, 0.21]) {
  mesh.as('stone', tint);
  const place = (a, b) => {
    const n = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)];
    const q = [n[0] * 1.3 + seed, n[1] * 1.3 + seed * 0.3, n[2] * 1.3];
    const k = 0.78 + 0.34 * noise2(q[0] + q[1], q[2] + q[1]) + 0.12 * noise2(q[0] * 3.1, q[2] * 3.1 + q[1] * 3) + 0.05 * noise2(q[0] * 9, q[2] * 9 + q[1] * 8);
    const up = n[1] > 0 ? n[1] ** 0.6 * 0.82 : n[1];
    return [x + n[0] * w * k, y + up * h * k, z + n[2] * d * k];
  };
  mesh.sheet(44, 22, (c, r) => {
    const a = (c / 44) * Math.PI * 2, b = Math.max(0.02, (r / 22) * Math.PI * 0.94);
    const p = place(a, b);
    let n = normal(cross(sub(place(a, b + 0.04), p), sub(place(a + 0.04, b), p)));
    if (n[1] < 0 && b < 1.3) n = times(n, -1);
    return [p, n, c, r];
  });
}

export function createWorld(engine, cloth, { small }) {
  const { gl } = engine;
  const P = Object.fromEntries(Object.entries({ sky: S.SKY, land: S.LAND, leaf: S.LEAF, reed: S.REED, water: S.WATER, solid: S.SOLID, card: S.CARD, grains: S.GRAINS, arc: S.ARC, motes: S.MOTES, shade: S.SHADE_SOLID }).map(([name, [vertex, fragment]]) => [name, engine.program(name, vertex, fragment)]));

  /* ---------- land, seen from the pier outwards ---------- */
  const SPOKES = small ? 240 : 340, RINGS = small ? 110 : 160;
  const points = [];
  const index = [];
  for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SPOKES; s++) {
    const a = ((s / SPOKES) - 0.5) * 2 * Math.PI;
    const far = 1.2 * (1100 / 1.2) ** ((r / RINGS) ** 0.86);
    const x = Math.sin(a) * far, z = 14 - Math.cos(a) * far;
    const h = heightAt(x, z), e = Math.max(0.25, far * 0.008);
    const n = normal([h - heightAt(x + e, z), e, h - heightAt(x, z + e)]);
    points.push(x, h, z, ...n);
  }
  for (let r = 0; r < RINGS; r++) for (let s = 0; s < SPOKES; s++) { const a = r * (SPOKES + 1) + s, b = a + SPOKES + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const land = engine.shape({ points, shares: [3, 3], index });
  // How deep the lake is, as a small picture for the water to read.
  const bed = engine.picture(null, { mips: false });
  const deep = new ImageData(260, 140);
  for (let i = 0; i < 260 * 140; i++) { const v = Math.max(0, -heightAt(-130 + (i % 260) + 0.5, -110 + Math.floor(i / 260) + 0.5)) * 0.5; deep.data.set([v * 255, 0, 0, 255], i * 4); }
  gl.bindTexture(gl.TEXTURE_2D, bed.texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, deep);
  const water = engine.shape({ points: [-900, 0, 40, 900, 0, 40, -900, 0, -900, 900, 0, 40, 900, 0, -900, -900, 0, -900], shares: [3] });

  /* ---------- solid things ---------- */
  const mesh = new Mesh();
  const leaves = [];
  rock(mesh, [ISLE[0], -0.5, ISLE[1]], [6.4, 2.7, 4.6], 3.1);
  rock(mesh, [ISLE[0] + 5, -0.4, ISLE[1] + 3.2], [1.5, 0.9, 1.2], 7.7);
  rock(mesh, [ISLE[0] - 6, -0.5, ISLE[1] + 1.6], [2.2, 1.3, 1.6], 11.2);
  rock(mesh, [-4.7, -0.35, 2.4], [1.7, 0.95, 1.2], 5.4);
  rock(mesh, [5.6, -0.4, 3.2], [1.3, 0.85, 1], 9.3);
  growTree(mesh, leaves, { at: [ISLE[0] + 0.3, 1.45, ISLE[1]], tall: 11.5, wide: 0.92, seed: 17, forks: 4, cards: small ? 1300 : 2200, size: 0.6 });
  const heroLeaves = leaves.length / 8;
  const luck = makeLuck(77);
  for (let i = 0, tries = 0; i < (small ? 72 : 136) && tries < 5000; tries++) {
    const a = luck.between(-1.9, 1.25), far = 30 + luck.next() ** 1.5 * 150;
    const x = Math.sin(a) * far, z = 14 - Math.cos(a) * far, h = heightAt(x, z);
    if (h < 0.5 || h > 24 || Math.hypot(x - HOUSE.x, (z - HOUSE.z + 6) * 0.9) < 14 || (z > -54 && Math.abs(x) < 20) || Math.hypot(x - ISLE[0], z - ISLE[1]) < 22) continue;
    i++;
    growTree(mesh, leaves, { at: [x, h - 0.1, z], tall: luck.between(4.5, 9) * (far > 90 ? 1.2 : 1), wide: luck.between(0.7, 1.2), seed: 100 + i * 13, forks: 2, cards: far > 110 ? 60 : 120, size: luck.between(0.95, 1.35), round: 1.5 });
  }
  // The pier: planks on posts, from the shore behind you to the water.
  for (let i = 0; i < 46; i++) {
    const z = 15 - i * 0.3, shift = luck.between(-0.04, 0.04);
    const age = luck.between(0.78, 1.16); // one wood, some planks older than others
    mesh.as('wood', [0.215 * age, 0.138 * age, 0.088 * age]);
    mesh.at(M.all(M.move(shift, 0.42 + luck.between(0, 0.012), z), M.turnY(luck.between(-0.012, 0.012))), (m) => {
      m.quad([-0.95, 0.06, 0.138], [0.95, 0.06, 0.138], [0.95, 0.06, -0.138], [-0.95, 0.06, -0.138], 1.9, 0.276);
      m.quad([-0.95, 0, 0.138], [0.95, 0, 0.138], [0.95, 0.06, 0.138], [-0.95, 0.06, 0.138]);
      m.quad([0.95, 0, 0.138], [0.95, 0, -0.138], [0.95, 0.06, -0.138], [0.95, 0.06, 0.138]);
      m.quad([-0.95, 0, -0.138], [-0.95, 0, 0.138], [-0.95, 0.06, 0.138], [-0.95, 0.06, -0.138]);
    });
  }
  mesh.as('wood', [0.17, 0.115, 0.08]);
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) mesh.at(M.move(side * 1.02, -1.4, 13 - i * 2.3), (m) => m.lathe([[0, 0]]).tube([[0, 0, 0], [0, 1, 0], [0.01, 1.9 + (i === 5 ? 0.62 : luck.between(0, 0.1)), 0], [0.01, 1.96 + (i === 5 ? 0.62 : 0.1), 0]], [0.085, 0.08, 0.075, 0.01], 10));
  const solids = engine.solid(mesh);
  const { mesh: frontShape, ...plan } = buildFront();
  const front = { ...plan, solid: engine.solid(frontShape) };
  const lamps = new Float32Array(12);
  lamps.set(front.lamps);
  const leafShares = { points: [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], shares: [2], eachShares: [4, 4] };
  const leafCards = engine.shape({ ...leafShares, each: leaves });
  const heroCards = engine.shape({ ...leafShares, each: leaves.slice(0, heroLeaves * 8) });
  const sprig = engine.picture(drawSprig());

  /* ---------- reeds ---------- */
  const blade = [];
  for (let i = 0; i < 4; i++) for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) blade.push(x, (i + y) / 4);
  const reeds = [];
  const clump = (x, z, many, wide, tall) => { for (let i = 0; i < many; i++) { const a = luck.next() * 6.28, r = wide * Math.sqrt(luck.next()); const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; const h = heightAt(px, pz); if (h < -2.2 || h > 0.9 || (Math.abs(px) < 1.25 && pz > 0)) continue; reeds.push(px, Math.max(h, -0.5), pz, tall * luck.between(0.5, 1.2) + 0.2, Math.cos(a) * luck.between(0.05, 0.4), Math.sin(a) * luck.between(0.05, 0.4)); } };
  for (let i = 0; i < (small ? 26 : 44); i++) clump(luck.between(2, 8.5) * (i % 2 ? 1 : -1), luck.between(-0.5, 5.6), 110, 0.6, luck.between(1, 1.9));
  for (let i = 0; i < 26; i++) { const a = luck.between(0, 6.28); clump(HOUSE.x + Math.cos(a) * 14, HOUSE.z - 8 + Math.sin(a) * 14, 46, 1, luck.between(0.7, 1.3)); }
  for (let i = 0; i < 14; i++) { const a = luck.between(0, 6.28); clump(ISLE[0] + Math.cos(a) * 7, ISLE[1] + Math.sin(a) * 5, 34, 0.5, 1); }
  const reedCards = engine.shape({ points: blade, shares: [2], each: reeds, eachShares: [4, 2] });

  /* ---------- boats, cut out of the photographs for the footer of the 2D site ---------- */
  const boats = engine.picture(null);
  const boatImage = new Image();
  boatImage.src = 'assets/footer/boats.png';
  boatImage.decode().then(() => boats.fill(boatImage)).catch(() => {});
  const plate = new Mesh();
  const flat = (x0, y0, x1, y1, uv) => { const s = [[x0, y0, uv[0], uv[1]], [x1, y0, uv[2], uv[1]], [x1, y1, uv[2], uv[3]], [x0, y1, uv[0], uv[3]]].map(([x, y, u, v]) => plate.point([x, y, 0], [0, 0, 1], u, v)); plate.index.push(s[0], s[1], s[2], s[0], s[2], s[3]); };
  flat(-3.6, -0.06, 3.6, 2.42, [0, 0.255, 1, 1]);
  const nearBoat = engine.solid(plate);
  plate.numbers = []; plate.index = [];
  flat(-2.6, -0.06, 2.6, 1.14, [0, 0.0, 0.5, 0.245]);
  const farBoat = engine.solid(plate);

  /* ---------- photographs ---------- */
  const print = new Mesh(); // a thin plate, one unit wide and tall; its front carries the picture
  const face = (a, b, c, d, n, uv) => { const s = [a, b, c, d].map((p, i) => print.point(p, n, ...uv[i])); print.index.push(s[0], s[1], s[2], s[0], s[2], s[3]); };
  const h = 0.5, t = 0.018, corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
  face([-h, -h, t], [h, -h, t], [h, h, t], [-h, h, t], [0, 0, 1], corners);
  face([h, -h, -t], [-h, -h, -t], [-h, h, -t], [h, h, -t], [0, 0, -1], corners);
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = [x * h - y * h, y * h + x * h], b = [x * h + y * h, y * h - x * h]; face([a[0], a[1], t], [a[0], a[1], -t], [b[0], b[1], -t], [b[0], b[1], t], [x, y, 0], corners); }
  const prints = engine.solid(print);
  const cells = [];
  for (let y = 0; y < 46; y++) for (let x = 0; x < 34; x++) cells.push((x + 0.5 + (y % 2) * 0.5 - 0.25) / 34, (y + 0.5) / 46, luck.next(), luck.next());
  const grains = engine.shape({ points: cells, shares: [4] });

  /* ---------- the sun's arc and the dust in the air ---------- */
  const arcPoints = [], arcIndex = [];
  let arcFor = '';
  let arc = null;
  function layArc(travel) {
    if (travel.upright) { arc = null; arcFor = ''; return; } // main.js draws the line of an upright screen, as fine as the one of the 2D footer
    const key = `${travel.reach.toFixed(3)} ${travel.rise.toFixed(3)}`;
    if (key === arcFor) return;
    arcFor = key;
    arcPoints.length = arcIndex.length = 0;
    for (let i = 0; i <= 180; i++) for (const side of [-1, 1]) arcPoints.push(...skyPoint(i, travel, 1 + side * 0.0035), i, side);
    for (let i = 0; i < 180; i++) { const a = i * 2; arcIndex.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    arc = engine.shape({ points: arcPoints, shares: [3, 2], index: arcIndex });
  }
  const motes = engine.shape({ points: Array.from({ length: small ? 480 : 960 }, () => Math.random()), shares: [4] });

  /* ---------- shade ---------- */
  const shade = engine.shadowTarget(1536);
  let shadeMatrix = M.one();
  let shadeFor = null;
  function castShade(light) {
    if (shadeFor && Math.hypot(...sub(shadeFor, light.keyDir)) < 0.004) return;
    shadeFor = light.keyDir;
    const centre = [0, 2, -36];
    const eye = add(centre, times(light.keyDir, 130));
    const ahead = times(light.keyDir, -1);
    const right = normal(cross(ahead, [0, 1, 0]));
    const up = cross(right, ahead);
    shadeMatrix = M.by(M.box(-44, 44, -34, 34, 10, 260), M.look(eye, right, up, ahead));
    shade.open();
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    P.shade.use({ view: shadeMatrix });
    solids.draw(); front.solid.draw();
    P.leaf.use({ view: shadeMatrix, eye, time: 0, leaves: sprig, plain: 1, mirror: 0 });
    heroCards.draw();
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  const rings = new Float32Array(40).fill(0); // six for hands, four for paddles
  let nextRing = 0, nextStroke = 0;

  /* The canoes cross the lake, each lane in its own direction, one stroke after the other, and never turn round. At the end
     of its lane a canoe goes into the mist, and it comes out of the mist again at the other end. `bow` is where the
     front of the drawing points. The stroke is the one of the footer of the 2D site. */
  const STROKE = 3.4, MIST = 7;
  const LANE = small ? 30 : 50; // half as long as the lane
  const canoes = [
    { shape: nearBoat, bow: -1, z: -21, way: -1, x: small ? 9 : 14, pull: 1.75, glide: 0.75, lean: true, stroke: 0.1 },
    { shape: nearBoat, bow: -1, z: -29, way: 1, x: small ? -9 : -13, pull: 1.6, glide: 0.7, lean: true, stroke: 0.6 },
    { shape: nearBoat, bow: -1, z: -21, way: -1, x: (small ? 9 : 14) - LANE, pull: 1.75, glide: 0.75, lean: true, stroke: 0.45 },
    { shape: nearBoat, bow: -1, z: -29, way: 1, x: (small ? -9 : -13) + LANE, pull: 1.6, glide: 0.7, lean: true, stroke: 0.95 },
    { shape: farBoat, bow: 1, z: -42, way: 1, x: -24, pull: 0.8, glide: 0.45, lean: false, stroke: 0.35 },
  ];
  for (const boat of canoes) Object.assign(boat, { speed: boat.glide, through: 0, shown: 1, model: M.one() });
  const canoeAt = new Float32Array(canoes.length * 4);
  function sail(seconds, time) {
    canoes.forEach((boat, i) => {
      const before = boat.stroke;
      boat.stroke = (boat.stroke + seconds / STROKE) % 1;
      const pulling = boat.stroke < 0.46;
      boat.through = pulling ? smooth(0, 1, boat.stroke / 0.46) : 1 - smooth(0, 1, (boat.stroke - 0.46) / 0.54);
      boat.speed += ((pulling ? boat.pull : boat.glide) - boat.speed) * Math.min(1, seconds * 1.6);
      boat.x += boat.way * boat.speed * seconds;
      if (boat.x * boat.way > LANE) boat.x -= boat.way * LANE * 2;
      boat.shown = smooth(LANE, LANE - MIST, Math.abs(boat.x));
      const bob = Math.sin(time * 0.9 + i * 2) * 0.03;
      boat.model = M.all(M.move(boat.x, bob, boat.z), M.turnZ(bob * 0.4 + (boat.through - 0.5) * 0.012), M.size(boat.way * boat.bow, 1, 1));
      canoeAt.set([boat.x, boat.z, boat.way, boat.speed * (boat.lean ? 0.8 : 0.4) * boat.shown], i * 4);
      if (seconds && boat.lean && boat.shown > 0.6 && ((boat.stroke < before) || (before < 0.46 && boat.stroke >= 0.46))) {
        rings.set([boat.x - boat.way * (boat.stroke < before ? 2.2 : 2.8), boat.z + 0.3, 0, 1.5], 24 + nextStroke * 4); nextStroke = (nextStroke + 1) % 4;
      }
    });
  }
  /** A canoe that would pass right in front of your face dissolves. */
  function drawCanoes(shared) {
    P.card.use(shared, { photo: boats, mode: 1, stretch: [1, 1, 1] });
    for (const boat of canoes) {
      const seen = boat.shown * smooth(4, 8, Math.hypot(boat.x - shared.eye[0], boat.z - shared.eye[2]));
      if (seen < 0.01) continue;
      P.card.set({ model: boat.model, seen, lean: boat.lean ? [0.019 - 0.035 * boat.through, 0.024 * boat.through] : [0, 0] });
      boat.shape.draw();
    }
  }
  sail(0, 0);

  return {
    P, boats, lamps, castShade, layArc, sprig, front,
    canoesAt: () => canoes.map(({ x, z }) => [Math.round(x * 10) / 10, z]),
    /** A hand on the water leaves rings. */
    touch(x, z, strength) { rings.set([x, z, 0, strength], nextRing * 4); nextRing = (nextRing + 1) % 6; },
    step(seconds, time) { for (let i = 0; i < 10; i++) rings[i * 4 + 2] += seconds; sail(seconds, time); },
    /** Everything the light touches. Drawn twice: from under the water for the mirror, and as you see it. */
    draw(view, light, scene) {
      const mirror = view.mirrored ? 1 : 0;
      const shared = { ...light, view: view.matrix, eye: view.eye, time: scene.time, cloth, mirror, shade, shadeMatrix, lampAt: lamps };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
      const on = (name) => !scene.only || scene.only === name;
      if (on('solids')) {
        P.solid.use(shared, { model: M.one(), stretch: [1, 1, 1], scene: 1 });
        solids.draw(); front.solid.draw();
        if (mirror) drawCanoes(shared);
      }
      if (!mirror) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      if (on('leaves')) { P.leaf.use(shared, { leaves: sprig, plain: mirror, tone: light.tree }); leafCards.draw(); }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      if (on('reeds')) { P.reed.use(shared); reedCards.draw(); }
      if (on('land')) { P.land.use(shared); land.draw(); }
      if (on('solids')) scene.signs?.(shared, P.card);
      if (!on('sky')) return;
      P.sky.use(shared, { ahead: view.ahead, right: view.right, up: view.up, open: [view.tan * view.aspect, view.tan], frame: view.frame ?? M.one(), moonFace: scene.moonFace });
      engine.cover();
    },
    water(view, light, scene, reflection, size) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      P.water.use(light, { view: view.matrix, eye: view.eye, time: scene.time, cloth, reflection, waves: scene.waves, bed, size, pane: view.pane ?? [0, 0, 1, 1], rings, canoe: canoeAt, lampAt: lamps });
      water.draw();
    },
    /** After the water and before the photographs, and without a depth of their own: so a canoe always passes behind them. */
    canoes(view, light, scene) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      drawCanoes({ ...light, view: view.matrix, eye: view.eye, time: scene.time, cloth, mirror: 0 });
      gl.depthMask(true);
    },
    photographs(view, light, scene, list) {
      const mirror = view.mirrored ? 1 : 0;
      const shared = { ...light, view: view.matrix, eye: view.eye, time: scene.time, cloth, mirror, gain: light.gain };
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      P.card.use(shared, { mode: 0, stretch: [1, 1, 1] });
      for (const photo of list) {
        if (photo.born <= 0.5 || photo.seen < 0.02) continue;
        P.card.set({ photo: photo.picture, model: M.by(photo.stand, M.size(photo.w, photo.h, 1)), born: smooth(0.62, 1, photo.born), seen: photo.seen, lift: photo.lift });
        prints.draw();
      }
      P.grains.use(shared, { pixels: scene.pixels });
      for (const photo of list) {
        if (photo.born <= 0 || photo.born >= 1 || photo.seen < 0.02) continue;
        P.grains.set({ photo: photo.picture, model: photo.stand, frame: [photo.w, photo.h], born: photo.born });
        grains.draw(gl.POINTS);
      }
    },
    light(view, light, scene) {
      gl.enable(gl.BLEND); gl.depthMask(false);
      if (scene.arc > 0.01 && arc) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        P.arc.use({ view: view.matrix, eye: view.eye, seen: scene.arc, bead: light.angle, tone: times(light.arcTone, 1) });
        arc.draw();
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      P.motes.use({ view: view.matrix, eye: view.eye, time: scene.time, pixels: scene.pixels, span: [7, 3.2, 8], tone: light.dust, rise: light.dustRise });
      motes.draw(gl.POINTS);
      gl.depthMask(true); gl.disable(gl.BLEND);
    },
  };
}
export { makeView, mirrorView };
