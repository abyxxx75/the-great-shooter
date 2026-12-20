/* The darkroom behind the camera: an orange safelight, trays and an enlarger in the dark, the photographs of the chosen
   gallery drying on a line, and a lamp with a cord. One unit is 2.6 centimetres, so the room has its true size next to the
   camera. Nothing here draws; room.js does. Its light is worked out beforehand (see bake.mjs in the tools of the journey):
   after a change of `build` or `lights` that has to be done again, or the room falls back to plain light. */
import { M, mix3 } from './gl.js';
import { Mesh, roundRect } from './shapes.js';

const GROUND = -30.4, TOP = 70, BACK = -88, SIDE = 72, BENCH = -5.5;
const BROWN = [0.2, 0.062, 0.012], WHITE = [0.7, 0.66, 0.58], STEEL = [0.62, 0.56, 0.48], DARK = [0.03, 0.026, 0.023];
const upright = M.turnX(-Math.PI / 2);

/** A flat piece with a grid of points, so that light can change across it. */
export function panel(mesh, corner, across, up, columns, rows) {
  const n = [across[1] * up[2] - across[2] * up[1], across[2] * up[0] - across[0] * up[2], across[0] * up[1] - across[1] * up[0]];
  const wide = Math.hypot(...across), tall = Math.hypot(...up);
  return mesh.sheet(columns, rows, (c, r) => { const a = c / columns, b = r / rows; return [corner.map((v, i) => v + across[i] * a + up[i] * b), n, a * wide, b * tall]; });
}
/** A block made of such pieces: x, y, z is the middle of its foot. */
export function block(mesh, [x, y, z], [w, h, d], step = 4) {
  const c = (size) => Math.max(1, Math.ceil(size / step)), l = x - w / 2, r = x + w / 2, b = z - d / 2, f = z + d / 2;
  panel(mesh, [l, y, f], [w, 0, 0], [0, h, 0], c(w), c(h)); panel(mesh, [r, y, b], [-w, 0, 0], [0, h, 0], c(w), c(h));
  panel(mesh, [r, y, f], [0, 0, -d], [0, h, 0], c(d), c(h)); panel(mesh, [l, y, b], [0, 0, d], [0, h, 0], c(d), c(h));
  return panel(mesh, [l, y + h, f], [w, 0, 0], [0, 0, -d], c(w), c(d));
}
/** Something turned on a lathe, standing at a place. Its profile is [radius, height] from the foot up. */
export const turned = (mesh, at, profile, options) => mesh.at(M.all(M.move(...at), upright), (m) => m.lathe([...profile].reverse(), { around: 20, soft: true, ...options }));

const SAFE = { x: -28.4, y: 18.4, z: BACK + 4.4, w: 8.4, h: 6.4 };
const TRAYS = [-53, -34.5, -16];

export const darkroom = {
  id: 'darkroom', name: 'Darkroom',
  /* The lights, for working out beforehand. Each is a flat piece that shines to its front, `layer` says which one it belongs to. */
  lights: [
    { layer: 0, corner: [SAFE.x - SAFE.w / 2, SAFE.y - SAFE.h / 2, SAFE.z + 0.6], across: [SAFE.w, 0, 0], up: [0, SAFE.h, 0], power: 1 },
    { layer: 0, corner: [-24, 62, 6], across: [26, 0, 0], up: [0, 0, 20], power: 0.05 }, // a second one, above and behind you
    { layer: 1, corner: [20.5, 12.4, -54], across: [7, 0, 0], up: [0, 0, 7], power: 1 }, // the lamp with the cord, shining down
    { layer: 1, corner: [-20, 66, -20], across: [40, 0, 0], up: [0, 0, 30], power: 0.05 },
    { layer: 2, corner: [33.4, -0.4, -71.6], across: [3.2, 0, 0], up: [0, 0, 3.2], power: 1 }, // the enlarger, through its lens onto the paper
  ],
  build() {
    const mesh = new Mesh();
    // the shell: plaster above, glazed tiles behind the benches
    mesh.as('plaster', [0.4, 0.33, 0.25]);
    panel(mesh, [-SIDE, 13, BACK], [SIDE * 2, 0, 0], [0, TOP - 13, 0], 60, 24);
    mesh.as('tile', [0.46, 0.4, 0.32]); panel(mesh, [-SIDE, GROUND, BACK], [SIDE * 2, 0, 0], [0, 13 - GROUND, 0], 72, 24);
    mesh.as('wood', [0.12, 0.06, 0.028]); block(mesh, [0, 13, BACK + 0.4], [SIDE * 2, 0.9, 0.9], 5);
    mesh.as('plaster', [0.36, 0.3, 0.23]);
    panel(mesh, [-SIDE, GROUND, 60], [0, 0, BACK - 60], [0, TOP - GROUND, 0], 14, 10); panel(mesh, [SIDE, GROUND, BACK], [0, 0, 60 - BACK], [0, TOP - GROUND, 0], 14, 10);
    panel(mesh, [-SIDE, TOP, BACK], [SIDE * 2, 0, 0], [0, 0, 60 - BACK], 14, 14);
    mesh.as('floor', [0.13, 0.1, 0.075]); panel(mesh, [-SIDE, GROUND, 60], [SIDE * 2, 0, 0], [0, 0, BACK - 60], 30, 30);
    // the wet bench with three trays, and the dry one
    mesh.as('metal', STEEL); block(mesh, [-37, BENCH - 1.2, -73], [66, 1.2, 25], 3);
    mesh.as('paint', [0.16, 0.085, 0.045]); block(mesh, [-37, GROUND, -73], [64, 23.6, 23], 8);
    mesh.as('wood', [0.2, 0.095, 0.04]); block(mesh, [40, BENCH - 1.4, -72], [62, 1.4, 28], 3);
    mesh.as('paint', [0.16, 0.085, 0.045]); block(mesh, [40, GROUND, -72], [60, 23.4, 26], 8);
    TRAYS.forEach((x, i) => {
      const at = M.all(M.move(x, BENCH, -70.5), M.turnY([0.05, -0.03, 0.02][i]));
      mesh.as('paint', [[0.62, 0.56, 0.48], [0.5, 0.12, 0.05], [0.62, 0.56, 0.48]][i]);
      mesh.at(at, (m) => { // a rim that leans outwards, and a floor
        const outer = roundRect(15.6, 12.4, 1.2, 4), n = outer.length;
        for (const [a, b, way] of [[[0, 0.9], [2.7, 0], 1], [[2.7, 0], [2.85, 0.35], 1], [[2.85, 0.35], [0.4, 1.3], -1]]) m.sheet(n, 1, (c, r) => { const [px, pz, nx, nz] = outer[c % n], [y, inset] = r ? b : a; return [[px - nx * inset, y, pz - nz * inset], [nx * way, 0.2, nz * way], c, y]; });
      });
      mesh.as('water', [[0.1, 0.07, 0.04], [0.12, 0.05, 0.02], [0.08, 0.06, 0.04]][i]);
      mesh.at(at, (m) => panel(m, [-7, 1.75, 5.4], [14, 0, 0], [0, 0, -10.8], 8, 6));
      // tongs, resting on the rim
      mesh.as('wood', [0.42, 0.24, 0.11]); for (const s of [-1, 1]) mesh.at(M.all(at, M.move(6.2 + s * 0.35, 2.9, 3), M.turnY(0.5 + s * 0.05), M.turnZ(0.34)), (m) => m.tube([[-3.4, 0, 0], [0, 0.1, 0], [4.8, 0, 0]], [0.16, 0.22, 0.2], 6));
    });
    // brown bottles and a measuring glass against the tiles
    const bottle = (x, z, r, h, tint = BROWN) => {
      mesh.as('glass', tint); turned(mesh, [x, BENCH, z], [[0, 0.1], [r * 0.9, 0.1], [r, 0.4], [r, h * 0.62], [r * 0.84, h * 0.72], [r * 0.36, h * 0.82], [r * 0.34, h * 0.94]]);
      mesh.as('black', DARK); turned(mesh, [x, BENCH, z], [[r * 0.42, h * 0.92], [r * 0.42, h * 1.04], [0, h * 1.04]], { around: 14, soft: false });
      mesh.as('paper', WHITE); turned(mesh, [x, BENCH, z], [[r * 1.012, h * 0.2], [r * 1.012, h * 0.5]]);
    };
    bottle(-44.4, -83, 2, 10.6); bottle(-39.6, -83.4, 2, 10.6); bottle(-25.5, -83, 1.5, 7.8); bottle(-8.4, -82.4, 2.2, 12);
    mesh.as('clear', [0.3, 0.26, 0.2]); turned(mesh, [-62.6, BENCH, -81], [[0, 0.1], [1.7, 0.1], [1.9, 0.5], [2.3, 7.4], [2.42, 7.5]]);
    // the safelight: a black box, and its orange glass
    mesh.as('black', DARK); mesh.at(M.all(M.move(SAFE.x, SAFE.y, BACK), M.turnX(Math.PI / 2)), (m) => { m.slab(roundRect(SAFE.w + 1.5, SAFE.h + 1.5, 0.8, 4), [[0, 0.5], [0.4, 0], [4.5, 0], [4.9, 0.36]]); });
    mesh.as('lamp', [1, 0, 0]); mesh.at(M.all(M.move(SAFE.x, SAFE.y, SAFE.z + 0.5), M.turnX(Math.PI / 2)), (m) => m.slab(roundRect(SAFE.w, SAFE.h, 0.5, 4), [[0, 0], [0.12, 0.05]]));
    mesh.as('black', DARK); mesh.tube([[SAFE.x, SAFE.y + 4, BACK + 0.7], [SAFE.x, TOP, BACK + 0.7]], [0.22, 0.22], 6);
    // the enlarger: board, column, head with bellows and lens
    const E = [35, BENCH, -74];
    mesh.as('wood', [0.28, 0.15, 0.07]); block(mesh, [E[0], E[1], E[2] + 2], [18, 1.1, 18], 3);
    mesh.as('paper', WHITE); block(mesh, [E[0], E[1] + 1.1, E[2] + 4], [10, 0.25, 8], 3);
    mesh.as('metal', STEEL); mesh.tube([[E[0], E[1] + 1, E[2] - 6], [E[0], 32, E[2] - 6]], [0.95, 0.95], 12); mesh.tube([[E[0] + 2.3, E[1] + 1, E[2] - 6], [E[0] + 2.3, 30, E[2] - 6]], [0.28, 0.28], 8);
    mesh.as('paint', [0.13, 0.105, 0.085]); block(mesh, [E[0], 3, E[2] - 2.6], [4.4, 5, 7.4], 3);
    mesh.as('metal', STEEL); mesh.at(M.move(E[0] + 2.6, 5.4, E[2] - 3.4), (m) => m.at(M.turnY(Math.PI / 2), (k) => k.lathe([[0, 1.6], [1, 1.6], [1.2, 1.4], [1.2, 0]], { around: 24, teeth: 0.1 })));
    mesh.as('paint', [0.13, 0.105, 0.085]); turned(mesh, [E[0], -5.4, E[2] + 4], [[3.6, 11.2], [3.9, 11.6], [3.9, 13], [3.2, 13.4], [3.2, 18.6], [2.6, 20.2], [1.4, 20.9], [0, 21]], { around: 32 });
    mesh.as('metal', STEEL); turned(mesh, [E[0], -5.4, E[2] + 4], [[3.96, 12.1], [3.96, 12.6]], { around: 32, soft: false });
    mesh.as('black', DARK); turned(mesh, [E[0], -5.4, E[2] + 4], [[1.7, 6.6], [2.1, 7], [1.8, 7.5], [2.4, 8], [2, 8.5], [2.7, 9], [2.3, 9.5], [3, 10], [2.6, 10.5], [3.4, 11.2]], { around: 28, soft: false });
    mesh.as('metal', STEEL); turned(mesh, [E[0], -5.4, E[2] + 4], [[0.9, 5.2], [1.3, 5.2], [1.3, 6.6], [1.8, 6.6]], { around: 28, soft: false });
    mesh.as('lamp', [0, 0, 1]); turned(mesh, [E[0], -5.4, E[2] + 4], [[1.34, 5.2], [1.34, 5.75]], { around: 24, soft: false }); // its light shows at the rim of the lens
    // boxes of paper, and the clock of the enlarger
    mesh.as('paper', [0.5, 0.17, 0.03]); block(mesh, [17.6, BENCH, -76], [10.4, 1.5, 8.4], 3); mesh.as('paper', [0.12, 0.075, 0.045]); block(mesh, [18.2, BENCH + 1.5, -76.4], [10.4, 1.3, 8.4], 3);
    mesh.as('paint', [0.13, 0.105, 0.085]); block(mesh, [51.4, BENCH, -75], [7.6, 7.8, 4], 3);
    mesh.as('paper', WHITE); mesh.at(M.move(51.4, BENCH + 4, -72.96), (m) => m.lathe([[0, 0.06], [2.9, 0.06]], { around: 30 }));
    mesh.as('lume', DARK);
    for (let i = 0; i < 12; i++) mesh.at(M.all(M.move(51.4, BENCH + 4, -72.85), M.turnZ((i / 12) * Math.PI * 2)), (m) => m.quad([-0.07, 2.2, 0], [0.07, 2.2, 0], [0.07, 2.65, 0], [-0.07, 2.65, 0]));
    return mesh;
  },

  /* ---------- what hangs: the line, the prints and the lamp with its cord ---------- */
  line: { z: -44, from: [-40, 16.4], to: [40, 15.4], sag: 3.8 },
  print: { w: 5.7, h: 7.6 },
  safe: [SAFE.x, SAFE.y, SAFE.z],
  /** What answers a touch and stands still: the middle of each, how wide and how high. */
  things: [['enlarger', [35, 6, -71], 13, 29], ['clock', [51.4, -1.6, -73], 8.4, 8.6], ['safelight', [SAFE.x, SAFE.y, SAFE.z], 10.6, 8.6]],
  clock: [51.4, BENCH + 4, -72.78], cast: [35, BENCH + 1.4, -70], rim: [35, -0.1, -70],
  hang: [-23.8, -7.4, 7.4, 14.2, 34], // where the prints hang, on a wide page
  lamp: { at: [24, 12.2, -50.5], cord: 8.2, beside: [3.4, 2] }, // the rim of its shade, how far the cord hangs below it, and where beside its middle
  /** On a narrow page the camera fills the width: what is above it comes nearer together. */
  narrow: { view: { wide: 1.3, up: 0.28 }, hang: [-7, 0.4, -19, 14, 22], lamp: { at: [8.4, 12.4, -50.5], cord: 3.4, beside: [-0.4, 5.3] } },
  wide: { view: { wide: 1, up: 0 } },
  focus: 34, softness: 0.0052,
  /** The colours of the lights: the safelight, and the lamp. `on` is how far the lamp is switched on. */
  shine(light, on, { safe, enlarger }) {
    const k = (1 - on * 0.82) * (0.035 + 0.965 * safe);
    return [[2.7 * k, 0.7 * k, 0.035 * k], [2.5 * on, 1.5 * on, 0.74 * on], [3 * enlarger, 1.9 * enlarger, 0.95 * enlarger]];
  },
  glow: (light, on, { safe, enlarger }) => [[2.9 * (1 - on * 0.5) * safe + 0.1 * (1 - safe), 0.4 * (1 - on * 0.5) * safe + 0.026 * (1 - safe), 0.006 * safe], [7 * on, 3.5 * on, 1.2 * on], [6 * enlarger, 3.7 * enlarger, 1.7 * enlarger]],
  /** The camera stands in the same light. */
  camera(light, on, { safe }) {
    const lit = 0.34 + 0.66 * Math.max(safe, on); // without any lamp it is only a shape with a small light on top
    const warm = (c, k) => { const l = c[0] * 0.3 + c[1] * 0.56 + c[2] * 0.14; return mix3(c, [l * 1.75, l * 0.78, l * 0.24], k).map((v) => v * lit); };
    const k = 0.5 - on * 0.36;
    return { ...light, sun: warm(light.sun, k), glow: warm(light.glow, k), behind: [0.62 * (1 - on) + 0.55 * on, 0.16 * (1 - on) + 0.36 * on, 0.014 * (1 - on) + 0.2 * on].map((v) => v * lit) };
  },
};
