/* The picture house, inside: the hall of the 2D site's cinema, made solid. The outside is in fronts.js. */
import { M, clamp, mix, smooth } from './gl.js';
import { Mesh, roundRect } from './shapes.js';

/** The middle of its front, on the ground. */
export const HOUSE = { x: 10.6, z: -54, floor: 1.05 };
export const HALL = { x: HOUSE.x, floor: 0.6, near: HOUSE.z - 1, far: HOUSE.z - 22, wide: 5.6, tall: 7.4, screen: { w: 3.92, h: 4.9, y: 4.5, z: HOUSE.z - 20.6 }, eyeZ: HOUSE.z - 10.4 };

const BRASS = [0.95, 0.66, 0.34];

export function createHall(engine, cloth, programs) {
  const { gl } = engine;
  const { x, floor, near, far, wide, tall, screen } = HALL;
  const room = new Mesh();
  const block = (px, py, pz, w, h, d, bevel = 0.02) => room.at(M.move(px, py, pz), (m) => m.box(w, h, d, bevel));
  const long = near - far;
  const upright = M.turnX(Math.PI / 2); // a slab stood up, its top towards you
  room.at(M.move(x, floor, 0), () => {
    room.as('floor', [0.2, 0.085, 0.04]);
    for (let i = 0; i < 22; i++) { const a = -wide + i * (wide * 2 / 22); room.tint = [0.2 + (i * 37 % 10) * 0.004, 0.085 + (i * 53 % 7) * 0.003, 0.04]; room.quad([a, 0, far], [a, 0, near], [a + wide / 11, 0, near], [a + wide / 11, 0, far], long, wide / 11); }
    room.as('velvet', [0.3, 0.05, 0.018]);
    room.quad([-0.68, 0.012, near], [0.68, 0.012, near], [0.68, 0.012, far + 2.4], [-0.68, 0.012, far + 2.4]);
    room.as('metal', BRASS);
    for (const side of [-1, 1]) block(side * 0.7, 0, (near + far) / 2 + 1.2, 0.03, 0.02, long - 2.6, 0.004);
    for (const side of [-1, 1]) {
      const wall = side * wide;
      const sheet = (y0, y1, stuff, tint) => { room.as(stuff, tint); if (side < 0) room.quad([wall, y0, near], [wall, y0, far], [wall, y1, far], [wall, y1, near]); else room.quad([wall, y0, far], [wall, y0, near], [wall, y1, near], [wall, y1, far]); };
      sheet(0, 1.5, 'wood', [0.26, 0.11, 0.05]);
      sheet(1.5, tall, 'plaster', [0.3, 0.085, 0.04]);
      room.as('metal', BRASS); block(wall - side * 0.04, 1.48, (near + far) / 2, 0.08, 0.06, long, 0.01);
      for (let i = 0; i < 7; i++) {
        const pz = -63 + 3.2 * (2 - i);
        room.as('plaster', [0.2, 0.06, 0.03]);
        block(wall - side * 0.1, 1.5, pz + 1.6, 0.24, tall - 1.5, 0.5, 0.05);
        // a brass shell with the light behind it
        room.as('metal', BRASS); block(wall - side * 0.16, 2.02, pz, 0.12, 0.5, 0.34, 0.03);
        room.as('lamp', [2.4, 1.15, 0.36]); block(wall - side * 0.12, 2.5, pz, 0.14, 0.05, 0.42, 0.01); block(wall - side * 0.12, 1.96, pz, 0.14, 0.05, 0.42, 0.01);
      }
    }
    room.as('plaster', [0.13, 0.045, 0.022]);
    room.quad([-wide, tall, near], [wide, tall, near], [wide, tall, far], [-wide, tall, far]);
    for (let i = 0; i < 8; i++) { room.as('plaster', [0.2, 0.07, 0.034]); block(0, tall - 0.42, near - 1.5 - i * 2.7, wide * 2, 0.42, 0.5, 0.06); }
    room.as('plaster', [0.07, 0.022, 0.01]);
    room.quad([-wide, 0, far], [wide, 0, far], [wide, tall, far], [-wide, tall, far]);
    room.quad([wide, 0, near], [-wide, 0, near], [-wide, tall, near], [wide, tall, near]);
    // the stage, the black frame of the screen, and the arch around it
    room.as('wood', [0.2, 0.08, 0.036]); block(0, 0, screen.z + 1.1, wide * 2, 0.86, 2.6, 0.05);
    room.as('metal', BRASS); block(0, 0.8, screen.z + 2.42, wide * 2, 0.06, 0.06, 0.01);
    room.as('black', [0.012, 0.006, 0.004]); room.at(M.all(M.move(0, screen.y - floor, screen.z - 0.14), upright), (m) => m.slab(roundRect(screen.w + 0.26, screen.h + 0.26, 0.25, 10), [[0, 0], [0.1, 0], [0.12, 0.02]]));
    for (let k = 0; k < 3; k++) {
      room.as(k === 1 ? 'metal' : 'plaster', k === 1 ? BRASS : [0.34, 0.12, 0.05]);
      const w = wide - 0.02 - k * 0.24, t = 0.26, z = screen.z + 2 - k * 0.14;
      for (const side of [-1, 1]) block(side * (w - t / 2), 0.86, z, t, tall - 0.95 - k * 0.24, 0.16, 0.03);
      block(0, tall - 0.35 - k * 0.24, z, w * 2, 0.28, 0.16, 0.03);
    }
  });
  const walls = engine.solid(room);

  // Velvet in deep, close folds, lit on their ridges and dark in between: one half of the curtain, and the short one above.
  const folds = (p) => Math.sin(p * 19 + 1.6 * Math.sin(p * 3.4)) * 0.6 + Math.sin(p * 7.3 + 2) * 0.3 + Math.sin(p * 41) * 0.1;
  const drape = (width, height, columns, deep, shadeTop) => {
    const mesh = new Mesh().as('velvet');
    const e = 0.004;
    mesh.sheet(columns, 8, (c, r) => {
      const p = (c / columns) * width, v = r / 8;
      const ridge = Math.max(0, 0.5 + folds(p) * 0.5) ** 1.6 * mix(shadeTop, 1, smooth(0, 0.3, v));
      mesh.tint = [0.03 + 1.15 * ridge, 0.0035 + 0.19 * ridge, 0.0008 + 0.036 * ridge];
      const s = ((folds(p + e) - folds(p - e)) / (2 * e)) * deep, k = 1 / Math.hypot(s, 1);
      return [[p, -v * height, folds(p) * deep * (0.85 + 0.25 * v)], [-s * k, 0, k], p, v * height];
    });
    return mesh;
  };
  const curtainWide = wide - 0.4, across = wide * 2 - 0.8;
  const curtain = engine.solid(drape(curtainWide, 6.2, 520, 0.085, 0.35));
  const valance = engine.solid(drape(across, 1.02, 900, 0.06, 0.5));
  // a twisted cord and a fringe hang on its straight lower edge
  const trim = new Mesh();
  const hem = [x - across / 2, tall + floor - 1.62, screen.z + 1.74];
  for (let i = 0; i < 620; i++) { const age = 0.7 + ((i * 37) % 11) * 0.045; trim.as('metal', [1 * age, 0.6 * age, 0.22 * age]); trim.at(M.move(hem[0] + (i / 620) * across, hem[1] - 0.2, hem[2]), (m) => m.box(0.011, 0.18, 0.012, 0.002)); }
  trim.as('metal', [1, 0.68, 0.32]).sheet(8, 900, (c, r) => { const s = (r / 900) * across, a = (c / 8) * Math.PI * 2, big = 0.04 * (1 + 0.2 * Math.sin(3 * a + s * 70)); return [[hem[0] + s, hem[1] + Math.cos(a) * big, hem[2] + 0.02 + Math.sin(a) * big], [0.35 * Math.sin(3 * a + s * 70), Math.cos(a), Math.sin(a)], s, c / 8]; }, true);
  const fringe = engine.solid(trim);

  /* The seats of the 2D cinema, seen from behind and really solid: a tufted velvet back with a fine metal line round it,
     over a walnut shell with a brass number, and brass on the armrests. One row is made once and stands many times. */
  const EACH = 5, GAP = 1.02, AISLE = 1.02;
  const line = new Mesh();
  const puff = (a) => Math.abs(Math.sin(Math.PI * 2 * (a + 1))) ** 0.55;
  const back = (a, v) => {
    const w = 0.4 * (1 - 0.1 * Math.max(0, (v - 0.4) / 0.6) ** 3), top = 0.7 * (1 - 0.2 * Math.abs(a) ** 3.2);
    const full = Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 5)) * Math.sqrt(Math.max(0, 1 - v ** 7));
    return [a * w, 0.46 + top * v, 0.11 * full + puff(a) * 0.026 * full - 0.05 * v];
  };
  function seat(px) {
    line.at(M.move(px, 0, 0), (m) => {
      m.as('velvet').sheet(40, 12, (c, r) => {
        const a = (c / 40) * 2 - 1, v = r / 12, e = 0.012;
        const u0 = back(Math.max(-1, a - e), v), u1 = back(Math.min(1, a + e), v), v0 = back(a, Math.max(0, v - e)), v1 = back(a, Math.min(1, v + e));
        const n = [0, 1, 2].map((i) => (u1[(i + 1) % 3] - u0[(i + 1) % 3]) * (v1[(i + 2) % 3] - v0[(i + 2) % 3]) - (u1[(i + 2) % 3] - u0[(i + 2) % 3]) * (v1[(i + 1) % 3] - v0[(i + 1) % 3]));
        const deep = (0.22 + 0.78 * puff(a)) * mix(0.45, 1, smooth(0, 0.35, v));
        m.tint = [0.62 * deep, 0.085 * deep, 0.03 * deep];
        return [back(a, v), n, a, v];
      });
      const edge = [[-1, 0.1], [-1, 0.4], [-1, 0.7], [-1, 0.9], ...Array.from({ length: 21 }, (_, i) => [-1 + i * 0.1, 1]), [1, 0.9], [1, 0.7], [1, 0.4], [1, 0.1]].map(([a, v]) => { const [bx, by, bz] = back(a, v); return [bx * 1.016, by + 0.006, bz + 0.004]; });
      m.as('metal', [1, 0.78, 0.5]).tube(edge, edge.map(() => 0.0115), 8);
      m.as('wood', [0.17, 0.07, 0.032]).at(M.move(0, 0, 0), (k) => k.box(0.72, 0.5, 0.14, 0.03));
      m.as('wood', [0.1, 0.04, 0.018]).at(M.move(0, 0.03, 0.068), (k) => k.box(0.54, 0.42, 0.012, 0.004));
      m.as('wood', [0.2, 0.085, 0.04]).at(M.move(0, 0.045, 0.07), (k) => k.box(0.51, 0.39, 0.016, 0.004));
    });
  }
  function arm(px) {
    line.as('wood', [0.14, 0.055, 0.025]).at(M.move(px, 0, -0.16), (m) => m.box(0.09, 0.62, 0.36, 0.015));
    line.as('metal', [1, 0.72, 0.4]).at(M.move(px, 0.62, -0.15), (m) => m.slab(roundRect(0.14, 0.42, 0.068, 8), [[0, 0.008], [0.012, 0], [0.034, 0], [0.046, 0.012]]));
  }
  const places = [];
  for (const side of [-1, 1]) for (let i = 0; i < EACH; i++) { const px = side * (AISLE + i * GAP); seat(px); arm(px - side * GAP / 2); places.push([px, i * 2 + (side < 0 ? 1 : 2)]); if (i === EACH - 1) arm(px + side * GAP / 2); }
  const row = engine.solid(line);
  // the numbers, engraved in small brass plates
  const tags = Object.assign(document.createElement('canvas'), { width: 1024, height: 256 });
  const plates = new Mesh();
  { const c = tags.getContext('2d');
    places.forEach(([px, number], i) => {
      const cx = (i % 5) * 204 + 4, cy = Math.floor(i / 5) * 128 + 4;
      const shine = c.createLinearGradient(0, cy, 0, cy + 88); shine.addColorStop(0, '#f6dcae'); shine.addColorStop(0.45, '#c08c4e'); shine.addColorStop(1, '#6b3e17');
      c.fillStyle = shine; c.beginPath(); c.roundRect(cx, cy, 190, 88, 14); c.fill();
      c.fillStyle = '#2a1204'; c.font = '700 50px Manrope, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`F ${number}`, cx + 95, cy + 47);
      const [u0, u1, v0, v1] = [cx / 1024, (cx + 190) / 1024, 1 - (cy + 88) / 256, 1 - cy / 256];
      const s = [[-0.075, 0.33, u0, v0], [0.075, 0.33, u1, v0], [0.075, 0.4, u1, v1], [-0.075, 0.4, u0, v1]].map(([a, b, u, v]) => plates.point([px + a, b, 0.09], [0, 0, 1], u, v));
      plates.index.push(s[0], s[1], s[2], s[0], s[2], s[3]);
    });
  }
  const tag = engine.picture(tags), tagCards = engine.solid(plates);
  // the front row stands a step higher, so it is the one you see over the console; the others are behind it
  const FRONT = HALL.eyeZ - 5.9;
  const rows = Array.from({ length: 12 }, (_, i) => M.move(x, floor + (i ? -0.24 : 0.12), FRONT + i * 1.16));

  // The projector stands in the aisle, in line with the front row: bronze, with its cooling slots and two turning reels.
  const machine = new Mesh();
  const spot = [x, floor + 0.78, HALL.eyeZ - 5.95], SCALE = 0.8;
  machine.at(M.all(M.move(...spot), M.size(SCALE)), () => {
    machine.as('metal', [0.62, 0.34, 0.17]);
    machine.slab(roundRect(0.6, 0.56, 0.09, 8), [[0, 0.03], [0.03, 0], [0.33, 0], [0.37, 0.04]]);
    machine.as('black', [0.02, 0.01, 0.006]);
    for (let i = 0; i < 5; i++) machine.at(M.move(0, 0.085 + i * 0.044, 0.276), (m) => m.box(0.32, 0.02, 0.012, 0.004));
    machine.as('metal', BRASS);
    machine.at(M.move(0, 0.2, -0.4), (m) => m.lathe([[0.075, 0.16], [0.085, 0.12], [0.085, 0], [0.07, -0.02]], { around: 32 }));
    machine.as('black', [0.05, 0.025, 0.012]);
    for (const [px, pz] of [[-0.2, 0.2], [0.2, 0.2], [0, -0.2]]) machine.tube([[px, 0.02, pz], [px * 1.7, -1, pz * 1.6]], [0.026, 0.02], 10);
    for (const side of [-1, 1]) machine.at(M.move(side * 0.17, 0.35, 0), (m) => m.box(0.06, 0.2, 0.07, 0.015));
    machine.as('lamp', [3, 1.2, 0.2]).at(M.move(0.23, 0.05, 0.278), (m) => m.ball(0.013, 10, 6));
  });
  const projector = engine.solid(machine);
  const wheel = new Mesh();
  { const s = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]].map(([a, b, u, v]) => wheel.point([a, b, 0], [0, 0, 1], u, v)); wheel.index.push(s[0], s[1], s[2], s[0], s[2], s[3]); }
  const card = engine.solid(wheel);
  const spool = new Mesh().as('plaster', [0.2, 0.075, 0.02]).lathe([[0.2, 0.022], [0, 0.022]], { around: 48 }).lathe([[0, -0.022], [0.2, -0.022]], { around: 48 });
  spool.as('metal', [1, 0.74, 0.46]).lathe([[0.168, 0.036], [0.168, 0.044], [0.215, 0.044], [0.222, 0.036], [0.222, -0.036], [0.215, -0.044]], { around: 72 }).lathe([[0, 0.05], [0.066, 0.05], [0.07, 0.04]], { around: 40 });
  for (let i = 0; i < 5; i++) spool.at(M.all(M.turnZ((i / 5) * Math.PI * 2), M.move(0, 0.118, 0.04)), (m) => m.at(M.move(0, -0.06, 0), (k) => k.box(0.05, 0.12, 0.009, 0.003)));
  spool.as('paint', [1, 0.34, 0.01]).lathe([[0, 0.062], [0.026, 0.062], [0.03, 0.05]], { around: 24 });
  const reel = engine.solid(spool);

  // The beam, four faces from the lens to the corners of the screen.
  const from = [spot[0], spot[1] + 0.2 * SCALE, spot[2] - 0.45 * SCALE];
  const cone = [];
  const ends = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * screen.w / 2, screen.y + b * screen.h / 2, screen.z + 0.02]);
  for (let layer = 1; layer > 0.2; layer -= 0.3) ends.forEach((a, i) => { const b = ends[(i + 1) % 4]; const inner = (p) => [mix(x, p[0], layer), mix(screen.y, p[1], layer), p[2]]; cone.push(...from, i, 0, ...inner(a), i, 1, ...inner(b), i + 1, 1); });
  const beam = engine.shape({ points: cone, shares: [3, 2] });
  const beamProgram = programs.beam;

  let turned = 0;
  return {
    /** `state`: open 0..1 is the curtain, house 0..1 the lights in the room, lit 0..1 the film; speed turns the reels. */
    draw(view, time, state, film, seconds) {
      const shared = { view: view.matrix, eye: view.eye, time, cloth, scene: 2, mirror: 0, hall: state.house, screenAt: [x, screen.y, screen.z + 0.1], screenLight: state.light, screenLit: state.lit, stretch: [1, 1, 1], gain: 1, lamps: 1, engrave: 0, sunDir: [0, 1, 0], keyDir: [0, 1, 0], lampAt: new Float32Array(12) };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
      programs.solid.use(shared, { model: M.one() });
      walls.draw(); projector.draw(); fringe.draw();
      const hang = [screen.z + 1.35, tall + floor - 0.7];
      const shut = mix(1, clamp((wide - 0.4 - screen.w / 2 - 0.12) / curtainWide, 0.3, 0.9), state.open);
      programs.solid.set({ stretch: [1 / shut, 1, 1], model: M.by(M.move(x - wide + 0.4, hang[1], hang[0]), M.size(shut, 1, 1)) }); curtain.draw();
      programs.solid.set({ model: M.by(M.move(x + wide - 0.4, hang[1], hang[0]), M.size(-shut, 1, 1)) }); curtain.draw();
      programs.solid.set({ stretch: [1, 1, 1], model: M.move(x - across / 2, tall + floor - 0.6, screen.z + 1.62) }); valance.draw();
      for (const at of rows) if (at[14] < view.eye[2] - 0.5) { programs.solid.set({ model: at }); row.draw(); }
      turned += seconds * state.speed * 2.2;
      for (const side of [-1, 1]) { programs.solid.set({ model: M.all(M.move(spot[0] + side * 0.235 * SCALE, spot[1] + 0.64 * SCALE, spot[2]), M.turnZ(-turned + side), M.size(SCALE)) }); reel.draw(); }
      programs.card.use(shared, { mode: 5, photo: tag });
      for (const at of rows) if (at[14] < view.eye[2] - 0.5) { programs.card.set({ model: at }); tagCards.draw(); }
      programs.card.set({ mode: 4, photo: film, model: M.all(M.move(x, screen.y, screen.z), M.size(screen.w, screen.h, 1)) });
      card.draw();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      beamProgram.use({ view: view.matrix, cloth, time, on: state.lit * smooth(0.2, 1, state.open), tone: state.light.map((v) => v * 0.8 + 0.35) });
      beam.draw();
      gl.depthMask(true); gl.disable(gl.BLEND);
    },
    card,
    /** Beside the projector, at the height of its body. */
    beside: [spot[0] + 0.56 * SCALE, spot[1] + 0.2 * SCALE, spot[2] + 0.28 * SCALE],
  };
}
