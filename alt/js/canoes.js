/* The canoes. Near you they are solid: a long dugout with a high bow, a man who kneels at the stern and paddles, as in the
   photographs of Water Front. Far away the cut-outs from those photographs are enough. Each lane has one direction, nobody
   turns round, and nobody passes close by: a canoe that would come too near rests on its paddle until you have gone on. */
import { M, add, clamp, cross, mix, mix3, normal, smooth, sub, times } from './gl.js';
import { Mesh } from './shapes.js';

const LONG = 5.8; // metres from stern to bow
const TALL = 1.2; // how large the people are in it
const CLOSEST = 13; // no canoe comes nearer to you than this
const NEAR = 44, BLEND = 3; // up to here they are solid, and over the next metres they become cut-outs
const STROKE = 3.4, MIST = 7;

/** Their colours, as in the photographs. */
const LOOK = { hull: [0.2, 0.125, 0.075], inside: [0.27, 0.18, 0.115], rim: [0.3, 0.2, 0.13], skin: [0.085, 0.045, 0.028], shirt: [0.055, 0.05, 0.048], cloth: [0.07, 0.06, 0.052], mate: [0.34, 0.31, 0.27] };

/** The shape of the hull at `t`, from 0 at the stern to 1 at the bow: half its width, its edge and its keel. */
function hullAt(t) {
  const wide = 0.47 * Math.min(1, (t + 0.02) / 0.16) ** 0.5 * (1 - smooth(0.52, 1, t) * 0.97);
  return { x: (t - 0.5) * LONG, wide, edge: 0.29 + 0.05 * smooth(0.2, 0, t) + 0.86 * smooth(0.5, 1.04, t) ** 1.7, keel: -0.2 + 0.2 * smooth(0.2, 0, t) + 1.14 * smooth(0.62, 1.03, t) ** 1.9 };
}
function buildHull(look) {
  const mesh = new Mesh();
  const COLUMNS = 40, ROWS = 14;
  const skin = (inside) => (c, r) => {
    const at = (i, j) => {
      const { x, wide, edge, keel } = hullAt(clamp(i / COLUMNS)), a = (j / ROWS) * Math.PI, w = Math.max(0.01, wide - inside);
      const deep = Math.sin(a) ** 0.72; // a round bilge with rather straight sides
      return [x, mix(edge, Math.min(edge, keel + inside * 1.6), deep), Math.cos(a) * w];
    };
    const p = at(c, r), e = 0.4;
    let n = normal(cross(sub(at(c + e, r), at(c - e, r)), sub(at(c, Math.min(ROWS, r + e)), at(c, Math.max(0, r - e)))));
    const out = normal([0, p[1] - hullAt(c / COLUMNS).edge - 0.12, p[2] * 1.2]);
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = times(n, -1);
    if (inside) n = times(n, -1);
    return [p, n, (c / COLUMNS) * LONG, r * 0.12];
  };
  mesh.as('wood', look.hull).sheet(COLUMNS, ROWS, skin(0));
  mesh.as('wood', look.inside).sheet(COLUMNS, ROWS, skin(0.045));
  // the edge, one long round rail on each side
  const rail = (side, down, out, r, many = 26) => { const path = [], radii = []; for (let i = 0; i <= many; i++) { const { x, wide, edge } = hullAt(i / many); path.push([x, edge - down, side * (wide + out)]); radii.push(r * (1 - 0.5 * smooth(0.9, 1, i / many))); } mesh.tube(path, radii, 7); };
  mesh.as('wood', look.rim); for (const side of [-1, 1]) rail(side, 0, -0.012, 0.034);
  for (const t of [0.3, 0.5, 0.68]) { const { x, wide, edge } = hullAt(t); mesh.at(M.move(x, edge - 0.09, 0), (m) => m.box(0.2, 0.035, wide * 2 - 0.04, 0.01)); }
  // what they carry: a coil of net between the seats
  mesh.as('bark', [0.2, 0.17, 0.12]);
  for (let i = 0; i < 4; i++) { const path = [], radii = []; for (let k = 0; k <= 18; k++) { const a = (k / 18) * 6.2832; path.push([-0.95 + Math.cos(a) * (0.3 - i * 0.035), 0.06 + i * 0.06, Math.sin(a) * (0.24 - i * 0.03)]); radii.push(0.045); } mesh.tube(path, radii, 6); }
  return mesh;
}
/** A person from the hip upwards; the hip is at zero, and they look along x. `sits` adds the legs apart, for they stay still. */
function buildTrunk(look, shirt) {
  const mesh = new Mesh();
  mesh.as('plaster', shirt);
  mesh.sheet(16, 12, (c, r) => { // the trunk: wide and flat at the shoulders, narrow at the waist
    const t = r / 12, a = (c / 16) * 6.2832, y = mix(-0.06, 0.62, t);
    const half = mix(0.15, 0.225, smooth(0.1, 0.72, t)) * Math.sqrt(1 - smooth(0.74, 1.06, t) ** 2 * 0.86), deep = mix(0.12, 0.135, smooth(0.1, 0.6, t)) * Math.sqrt(1 - smooth(0.72, 1.05, t) ** 2 * 0.8);
    const back = 0.035 * Math.sin(t * Math.PI); // a little bent
    return [[Math.cos(a) * deep - back, y, Math.sin(a) * half], normal([Math.cos(a) / deep, 4 * smooth(0.7, 1.02, t), Math.sin(a) / half]), c / 16, t];
  }, true);
  for (const side of [-1, 1]) mesh.at(M.move(-0.005, 0.5, side * 0.2), (m) => m.ball(0.066, 12, 8));
  mesh.as('plaster', look.skin).tube([[0, 0.56, 0], [0.02, 0.72, 0]], [0.058, 0.05], 10);
  mesh.at(M.all(M.move(0.045, 0.81, 0), M.turnZ(-0.12), M.size(0.098, 0.128, 0.082)), (m) => m.ball(1, 16, 12));
  mesh.at(M.all(M.move(0.075, 0.755, 0), M.size(0.062, 0.06, 0.052)), (m) => m.ball(1, 10, 8)); // the jaw
  for (const side of [-1, 1]) mesh.at(M.all(M.move(0.035, 0.805, side * 0.084), M.size(0.022, 0.034, 0.012)), (m) => m.ball(1, 8, 6));
  return mesh;
}
function buildLegs(look, kneels) {
  const mesh = new Mesh();
  mesh.as('plaster', look.cloth);
  mesh.at(M.all(M.move(0, 0, 0), M.size(0.15, 0.12, 0.18)), (m) => m.ball(1, 14, 8));
  for (const side of [-1, 1]) {
    mesh.as('plaster', look.cloth).tube(kneels ? [[0, 0, side * 0.1], [0.2, 0.0, side * 0.14], [0.42, -0.09, side * 0.16]] : [[0, 0, side * 0.1], [0.22, 0.09, side * 0.13], [0.42, 0.2, side * 0.15]], [0.09, 0.088, 0.062], 10);
    mesh.as('plaster', look.skin).tube(kneels ? [[0.42, -0.1, side * 0.16], [0.2, -0.18, side * 0.15], [0.02, -0.2, side * 0.14]] : [[0.42, 0.2, side * 0.15], [0.52, 0, side * 0.15], [0.56, -0.22, side * 0.15], [0.68, -0.24, side * 0.15]], kneels ? [0.06, 0.054, 0.04] : [0.062, 0.05, 0.04, 0.03], 8);
  }
  return mesh;
}
const unitLimb = (r0, r1) => new Mesh().as('plaster', [1, 1, 1]).tube([[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], [r0, (r0 + r1) / 2 * 1.04, r1], 9);
function buildPaddle(look) { // its blade is at zero and its end at two metres
  const mesh = new Mesh();
  mesh.as('wood', look.rim).tube([[0, 0.3, 0], [0, 1.1, 0], [0, 1.9, 0]], [0.021, 0.02, 0.018], 8);
  mesh.at(M.move(0, 1.9, 0), (m) => m.ball(0.032, 10, 6));
  mesh.sheet(12, 10, (c, r) => { const t = r / 10, a = (c / 12) * 6.2832, w = 0.1 * Math.sin(Math.min(1, t * 1.02 + 0.08) * Math.PI) ** 0.6; return [[Math.cos(a) * 0.013, mix(-0.12, 0.42, t), Math.sin(a) * Math.max(0.014, w)], normal([Math.cos(a) / 0.013, 0, Math.sin(a) / 0.1]), c / 12, t]; }, true);
  return mesh;
}

/** A limb from `a` to `b`: a matrix, and what its normals need. */
function limb(a, b) {
  const way = sub(b, a), long = Math.hypot(...way) || 0.001, y = times(way, 1 / long), x = normal(cross(Math.abs(y[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], y)), z = cross(x, y);
  return { model: [...x, 0, ...way, 0, ...z, 0, ...a, 1], stretch: [1, 1 / (long * long), 1] };
}
/** Where the elbow is, when the hand is there: it falls down and to the side. */
function elbow(from, to, upper, lower, fall) {
  const way = sub(to, from), long = Math.min(upper + lower - 0.004, Math.hypot(...way)), d = normal(way);
  const along = (upper * upper - lower * lower + long * long) / (2 * long), off = Math.sqrt(Math.max(0, upper * upper - along * along));
  const down = normal(sub(fall, times(d, fall[0] * d[0] + fall[1] * d[1] + fall[2] * d[2])));
  return add(add(from, times(d, along)), times(down, off));
}

export function createCanoes(engine, { small }) {
  const boatPicture = engine.picture(null);
  const image = new Image();
  image.src = 'assets/footer/boats.png';
  image.decode().then(() => boatPicture.fill(image)).catch(() => {});
  const plate = new Mesh();
  const cut = (x0, y0, x1, y1, uv) => { plate.numbers = []; plate.index = []; const s = [[x0, y0, uv[0], uv[1]], [x1, y0, uv[2], uv[1]], [x1, y1, uv[2], uv[3]], [x0, y1, uv[0], uv[3]]].map(([x, y, u, v]) => plate.point([x, y, 0], [0, 0, 1], u, v)); plate.index.push(s[0], s[1], s[2], s[0], s[2], s[3]); return engine.solid(plate); };
  const flatOne = cut(-2.9, -0.06, 2.9, 1.94, [0, 0.255, 1, 1]);
  const tinted = (mesh, tint) => { for (let i = 8; i < mesh.numbers.length; i += 12) mesh.numbers.splice(i, 3, ...tint); return engine.solid(mesh); };
  const part = { hull: engine.solid(buildHull(LOOK)), trunk: engine.solid(buildTrunk(LOOK, LOOK.shirt)), mate: engine.solid(buildTrunk(LOOK, LOOK.mate)), kneel: engine.solid(buildLegs(LOOK, true)), sit: engine.solid(buildLegs(LOOK, false)), paddle: engine.solid(buildPaddle(LOOK)),
    upper: tinted(unitLimb(0.054, 0.043), LOOK.skin), lower: tinted(unitLimb(0.042, 0.03), LOOK.skin), hand: tinted(new Mesh().as('plaster').at(M.size(0.046, 0.05, 0.036), (m) => m.ball(1, 10, 8)), LOOK.skin) };

  const LANE = small ? 30 : 50; // half as long as the lane
  // the lanes lie between two photographs, so a canoe never goes through one
  const canoes = [
    { z: -10.45, way: -1, x: small ? 4 : 9, pull: 1.5, glide: 0.8, stroke: 0.1 },
    { z: -22.05, way: 1, x: small ? -9 : -13, pull: 1.6, glide: 0.75, stroke: 0.6, mate: true },
    { z: -10.45, way: -1, x: (small ? 4 : 9) - LANE, pull: 1.5, glide: 0.8, stroke: 0.45, mate: true },
    { z: -30.75, way: -1, x: small ? 12 : 22, pull: 1.6, glide: 0.75, stroke: 0.95 },
    { z: -22.05, way: 1, x: (small ? -9 : -13) + LANE, pull: 1.5, glide: 0.7, stroke: 0.35 },
  ];
  for (const boat of canoes) Object.assign(boat, { speed: boat.glide, through: 0, shown: 1, rest: 0, far: 50, model: M.one() });
  const wakes = new Float32Array(canoes.length * 4);

  function sail(seconds, time, eye, splash) {
    canoes.forEach((boat, i) => {
      const before = boat.stroke, across = boat.x - eye[0], along = boat.z - eye[2];
      boat.far = Math.hypot(across, along);
      // would it cross right in front of you? Then it waits at the side; if it is already there, it makes haste
      const comes = across * boat.way < 0, side = Math.abs(across), close = Math.abs(along) < CLOSEST + 3;
      const next = canoes.some((other) => other !== boat && other.z === boat.z && (other.x - boat.x) * boat.way > 0 && (other.x - boat.x) * boat.way < 11);
      const waits = (close && comes && side < CLOSEST + 4 && side > CLOSEST - 3) || next;
      const hurries = close && side <= CLOSEST - 3;
      boat.rest += ((waits ? 1 : 0) - boat.rest) * Math.min(1, seconds * 1.4);
      const cadence = hurries ? 1.7 : 1;
      if (boat.rest < 0.5 || boat.stroke > 0.02) boat.stroke = (boat.stroke + (seconds / STROKE) * cadence) % 1; // a rest begins when the paddle is back in front
      if (boat.rest > 0.5 && boat.stroke < before) boat.stroke = 0;
      const pulling = boat.stroke < 0.46 && boat.rest < 0.6;
      boat.through = boat.stroke < 0.46 ? smooth(0, 1, boat.stroke / 0.46) : 1 - smooth(0, 1, (boat.stroke - 0.46) / 0.54);
      const wanted = waits ? 0 : (pulling ? boat.pull : boat.glide) * (hurries ? 2 : 1);
      boat.speed += (wanted - boat.speed) * Math.min(1, seconds * (waits ? 0.9 : 1.6));
      boat.x += boat.way * boat.speed * seconds;
      if (boat.x * boat.way > LANE) boat.x -= boat.way * LANE * 2;
      boat.shown = smooth(LANE, LANE - MIST, Math.abs(boat.x)) * smooth(6, 9, boat.far);
      boat.time = time + i * 2;
      const bob = Math.sin(boat.time * 0.9) * 0.028;
      boat.model = M.all(M.move(boat.x, bob, boat.z), M.turnY(boat.way > 0 ? 0 : Math.PI), M.turnX(Math.sin(boat.time * 0.7) * 0.02 + (pulling ? 0.018 : 0)), M.turnZ(bob * 0.35 + (boat.through - 0.5) * 0.014));
      wakes.set([boat.x, boat.z, boat.way, boat.speed * 0.8 * boat.shown], i * 4);
      if (seconds && boat.shown > 0.6 && boat.speed > 0.3 && ((boat.stroke < before) || (before < 0.46 && boat.stroke >= 0.46))) splash(boat.x - boat.way * (boat.stroke < before ? 0.95 : 2.25), boat.z + boat.way * 0.7, 1.5);
    });
  }
  /** One canoe, piece by piece. `put(part, model, stretch)` draws. */
  function pose(boat, part, put) {
    const base = boat.model, one = [1, 1, 1];
    put(part.hull, base, one);
    const hip = [0, 0, 0], man = M.all(base, M.move(-LONG / 2 + 0.78, 0.3, 0), M.size(TALL)); // he kneels at the stern, his hip is at zero
    // the stroke: the blade goes in far in front, comes back through the water, and is carried forward over it
    const t = boat.through, out = boat.stroke >= 0.46 ? Math.sin(((boat.stroke - 0.46) / 0.54) * Math.PI) : 0, rest = smooth(0.4, 1, boat.rest);
    const lean = mix(mix(0.42, 0.08, t), 0.14, rest);
    const trunk = M.all(man, M.move(...hip), M.turnZ(-lean)), shoulder = (side) => [hip[0] + Math.sin(lean) * 0.5, hip[1] + Math.cos(lean) * 0.5, side * 0.2];
    let blade = [hip[0] + mix(0.98, -0.12, t), hip[1] - 0.66 + out * 0.5, 0.62 + out * 0.12], top = [hip[0] + mix(0.62, 0.36, t), hip[1] + mix(1.0, 1.08, t), 0.14];
    blade = mix3(blade, [hip[0] + 0.62, hip[1] + 0.02, 1.0], rest); top = mix3(top, [hip[0] + 0.4, hip[1] + 0.42, -0.78], rest); // it lies over the knees
    const shaft = normal(sub(top, blade)), on = (k) => add(blade, times(shaft, k));
    const reach = Math.min(1.78, Math.hypot(...sub(top, blade)));
    const stick = limb(blade, add(blade, shaft));
    put(part.paddle, M.by(man, stick.model), one);
    put(part.kneel, M.by(man, M.move(...hip)), one);
    put(part.trunk, trunk, one);
    for (const [side, grip] of [[-1, on(mix(reach, 0.98, rest))], [1, on(mix(0.86, 0.5, rest))]]) {
      const from = shoulder(side), bend = elbow(from, grip, 0.31, 0.3, [-0.3, -1, side * 0.5]);
      for (const [piece, a, b] of [[part.upper, from, bend], [part.lower, bend, grip]]) { const l = limb(a, b); put(piece, M.by(man, l.model), l.stretch); }
      put(part.hand, M.by(man, M.move(...grip)), one);
    }
    if (!boat.mate) return;
    const seat = [0, 0, 0], friend = M.all(base, M.move(0.1, 0.24, 0), M.size(TALL)), sway = Math.sin(boat.time * 0.6) * 0.04;
    put(part.sit, M.by(friend, M.move(...seat)), one);
    put(part.mate, M.all(friend, M.move(...seat), M.turnZ(0.1 + sway), M.turnY(Math.sin(boat.time * 0.23) * 0.3)), one);
    for (const side of [-1, 1]) {
      const from = [seat[0] - 0.05, seat[1] + 0.5, side * 0.2], to = side > 0 ? [0.26, 0.12, 0.34] : [0.34, 0.24, -0.16], bend = elbow(from, to, 0.31, 0.3, [-0.6, -1, side * 0.7]);
      for (const [piece, a, b] of [[part.upper, from, bend], [part.lower, bend, to]]) { const l = limb(a, b); put(piece, M.by(friend, l.model), l.stretch); }
      put(part.hand, M.by(friend, M.move(...to)), one);
    }
  }
  return {
    wakes, sail,
    where: () => canoes.map(({ x, z, far, speed, rest, shown }) => ({ shown: +(shown ?? 0).toFixed(2), x: +x.toFixed(1), z, far: +far.toFixed(1), speed: +speed.toFixed(2), rest: +rest.toFixed(2) })),
    place(i, x) { canoes[i].x = x; }, // for the tests
    /** The near ones, solid, into the picture and into the mirror of the water. `solid` is the program, already in use. */
    solid(solid) {
      for (const boat of canoes) {
        const gone = 1 - boat.shown * smooth(NEAR + BLEND, NEAR, boat.far);
        if (gone > 0.98) continue;
        solid.set({ gone });
        pose(boat, part, (piece, model, stretch) => { solid.set({ model, stretch }); piece.draw(); });
      }
      solid.set({ gone: 0, model: M.one(), stretch: [1, 1, 1] });
    },
    /** The far ones, flat. */
    flat(card, shared) {
      card.use(shared, { photo: boatPicture, mode: 1, stretch: [1, 1, 1] });
      for (const boat of canoes) {
        const seen = boat.shown * smooth(NEAR, NEAR + BLEND, boat.far);
        if (seen < 0.01) continue;
        card.set({ model: M.all(M.move(boat.x, 0, boat.z), M.size(-boat.way, 1, 1)), seen, lean: [0.019 - 0.035 * boat.through, 0.024 * boat.through] });
        flatOne.draw();
      }
    },
  };
}
