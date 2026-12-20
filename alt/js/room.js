/* Draws the room behind the camera into a picture of its own: softly out of focus, so that the camera stays the main thing,
   and only when something in it has changed. darkroom.js and photo-studio.js say what stands in it. */
import { M, add, clamp, makeView, mix, smooth } from './gl.js';
import { Mesh } from './shapes.js';
import { darkroom, turned } from './darkroom.js';
import { photoStudio } from './photo-studio.js';
import * as S from './shaders.js';

export const ROOMS = [darkroom, photoStudio];
/** The table: its height, its far edge and half its width. */
export const BOARD = [-1.4, -13, 34];
const DROP = 2.6; // how far the cord comes down at most
const PRINTS = { daybreak: ['10', '04', '12', '17', '08'], noon: ['28', '33', '12', '20', '09'], waterfront: ['01', '10', '14', '24', '07'], night: ['06', '01', '03', '05', '07'] };

export function createRoom(engine, cloth, { still }) {
  const { gl } = engine;
  const P = { room: engine.program('room', ...S.ROOM), soft: engine.program('room soft', ...S.ROOM_SOFT) };
  const format = gl.getExtension('EXT_color_buffer_float') ? gl.RGBA16F : gl.RGBA8;
  const stage = engine.target({ samples: Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), depth: true, format }), flat = engine.target({ format }), soft = engine.target({ format, mips: true });
  let room = null, wanted = null, parts = null, dirty = 2, count = 0, drawn = 0, seen = '', matrix = M.one();
  let on = 0, onGoal = 0, pop = 0, stir = 0; // the lamp with the cord, the flash, and how much the prints swing
  const cord = { pull: 0, speed: 0, held: 0, side: 0, sideSpeed: 0, done: false };
  const built = {};

  /* ---------- what stands still ---------- */
  async function load(id) {
    return built[id] ??= (async () => {
      const one = ROOMS.find((item) => item.id === id), { numbers, index } = one.build(), corners = numbers.length / 12;
      let light = null;
      try {
        const file = await (await fetch(`alt/rooms/${id}.light`)).arrayBuffer();
        if (new DataView(file).getUint32(0, true) === corners) light = new Uint8Array(file, 16); else console.warn(`The light of the room "${id}" is older than its shapes: run bake.mjs`);
      } catch (problem) { console.warn('The light of the room could not be loaded', problem); }
      const points = new Float32Array(corners * 16);
      for (let i = 0; i < corners; i++) { for (let k = 0; k < 12; k++) points[i * 16 + k] = numbers[i * 12 + k]; for (let k = 0; k < 4; k++) points[i * 16 + 12 + k] = light ? light[i * 4 + k] / 255 : 0.4; }
      return { one, solid: engine.shape({ points, shares: [3, 3, 2, 3, 1, 4], index }), hung: id === 'darkroom' ? hang() : null };
    })();
  }

  /* ---------- what hangs: the line with the prints, the lamp and its cord ---------- */
  function hang() {
    const { w, h } = darkroom.print, { from, to, sag, z } = darkroom.line;
    const lineAt = (x) => { const t = (x - from[0]) / (to[0] - from[0]); return mix(from[1], to[1], t) - sag * 4 * t * (1 - t); };
    const rope = new Mesh().as('paper', [0.5, 0.4, 0.3]).tube(Array.from({ length: 41 }, (_, i) => { const x = mix(from[0], to[0], i / 40); return [x, lineAt(x), z]; }), Array(41).fill(0.075), 6);
    const prints = [0, 1, 2, 3, 4].map((i) => {
      const bend = [0.5, -0.36, 0.42, -0.3, 0.46][i], one = new Mesh().as('print', [1, 1, 1]); // paper curls while it dries
      one.sheet(6, 8, (c, r) => { const x = (c / 6 - 0.5) * 2, y = r / 8, k = bend * (1 - y) ** 1.6; return [[x * w / 2, -0.35 - h * (1 - y), k * (x * x - 0.3) + 0.5 * bend * (1 - y) ** 2], [-k * 2 * x / (w / 2), 0, 1], c / 6, y]; });
      one.as('wood', [0.5, 0.3, 0.15]); for (const s of [-1, 1]) one.at(M.move(s * w * 0.3, -0.5, 0), (m) => m.box(0.34, 1.5, 0.5, 0.06));
      return engine.solid(one);
    });
    const shade = new Mesh().as('paint', [0.085, 0.05, 0.03]);
    turned(shade, [0, 0, 0], [[5.2, 0], [5.05, 0.5], [3.1, 2.7], [1.7, 3.6], [1.3, 5], [0.9, 5.3]], { around: 40 });
    shade.as('paint', [0.7, 0.62, 0.5]); shade.at(M.turnX(Math.PI / 2), (m) => m.lathe([[5.12, 0], [3, -2.6], [0, -3.3]], { around: 40, soft: true }));
    shade.as('lamp', [0.02, 1, 0]).at(M.move(0, 1.1, 0), (m) => m.ball(1.5, 18, 12));
    shade.as('black', [0.03, 0.025, 0.02]).tube([[0, 5, 0], [0, 60, 0]], [0.16, 0.16], 6);
    const string = new Mesh().as('paper', [0.62, 0.5, 0.36]).tube([[0, 0, 0], [0, -1, 0]], [0.07, 0.07], 6);
    const knob = new Mesh().as('metal', [0.95, 0.66, 0.32]); turned(knob, [0, 0, 0], [[0, -1.9], [0.36, -1.8], [0.62, -1.35], [0.56, -0.8], [0.26, -0.3], [0.2, 0.1], [0, 0.14]], { around: 20 });
    return { lineAt, z, rope: engine.solid(rope), prints, shade: engine.solid(shade), string: engine.solid(string), knob: engine.solid(knob) };
  }
  /* The photographs on the line, five of each gallery side by side in one picture. */
  const sheets = {};
  const sheet = (id) => sheets[id] ??= (() => {
    const item = { ready: false, picture: engine.picture(null) };
    const canvas = Object.assign(document.createElement('canvas'), { width: 1600, height: 436 }), c = canvas.getContext('2d');
    Promise.all(PRINTS[id].map(async (number, i) => { const image = Object.assign(new Image(), { src: `assets/thumbs/${id}-${number}.jpg` }); try { await image.decode(); } catch { return; } const k = Math.max(320 / image.width, 436 / image.height); c.save(); c.beginPath(); c.rect(i * 320, 0, 320, 436); c.clip(); c.drawImage(image, i * 320 + 160 - (image.width * k) / 2, 218 - (image.height * k) / 2, image.width * k, image.height * k); c.restore(); }))
      .then(() => { item.picture.fill(canvas); item.ready = true; });
    return item;
  })();
  let shown = null, develop = 0;

  const tall = (aspect) => smooth(1, 0.72, aspect), spread = (aspect) => clamp(aspect / 1.6, 0.76, 1.2); // on a page that is less wide, what hangs comes nearer together
  const place = (aspect) => { const k = tall(aspect), { narrow, wide } = room.one; return { wide: mix(wide.view.wide, narrow.view.wide, k), up: mix(wide.view.up, narrow.view.up, k), narrow: k > 0.5, apart: k > 0.5 ? 1 : spread(aspect) }; };
  const lampAt = ({ narrow, apart }) => { const { at: [x, y, z], cord: long, beside } = narrow ? darkroom.narrow.lamp : darkroom.lamp; return { at: [x * apart, y, z], cord: long, beside }; };

  const self = {
    get id() { return room?.one.id ?? null; },
    get wanted() { return wanted; },
    get picture() { return soft; },
    get matrix() { return matrix; },
    get lampOn() { return onGoal > 0.5; },
    get state() { return { id: self.id, on, develop, pull: cord.pull, drawn, shown }; },
    async choose(id) { wanted = id; const next = await load(id); if (wanted !== id) return; room = next; dirty = 2; },
    /** The light of this room falls on the camera and the table too. */
    light: (light) => (room ? room.one.camera(light, on) : light),
    tone: () => (parts ? parts.tone : [0, 0, 0]),
    flash() { if (!still()) pop = 1; },

    /* ---------- the cord ---------- */
    cord: {
      /** Where its knob is in the room, or null when this room has none. */
      at(aspect) { if (!room?.hung) return null; const { at, cord: long, beside } = lampAt(place(aspect)); return [at[0] + beside[0] + Math.sin(cord.side) * long, at[1] - long - cord.pull - 0.9, at[2] + beside[1]]; },
      /** The hand pulls it down; 1 is all the way. Gives true in the moment the lamp switches. */
      pull(by) { cord.held = clamp(by, 0, 1.15); if (by > 0.72 && !cord.done) { cord.done = true; self.cord.turn(); return true; } return false; },
      let() { cord.held = 0; cord.done = false; stir = Math.max(stir, still() ? 0 : 1); if (!still()) cord.sideSpeed += 0.5; },
      turn() { onGoal = onGoal ? 0 : 1; dirty = 2; },
    },

    /** One moment further. `gallery` is the chosen one, its photographs hang on the line. */
    step(seconds, gallery) {
      if (!room) return;
      const calm = still(), before = [on, pop, cord.pull, develop].join();
      on += (onGoal - on) * (calm ? 1 : 1 - Math.exp(-seconds * (onGoal ? 9 : 6))); if (Math.abs(onGoal - on) < 0.002) on = onGoal;
      pop = pop > 0.004 ? pop * Math.exp(-seconds * 9) : 0;
      stir *= Math.exp(-seconds * 0.7);
      const bits = Math.max(1, Math.ceil(seconds / 0.01)), bit = seconds / bits; // in small steps, so that the spring stays calm on a slow computer
      for (let i = 0; i < bits; i++) {
        cord.speed += ((cord.held * DROP - cord.pull) * (cord.held ? 420 : 190) - cord.speed * (cord.held ? 38 : 13)) * bit; cord.pull += cord.speed * bit;
        cord.sideSpeed += (-cord.side * 11 - cord.sideSpeed * 1.1) * bit; cord.side += cord.sideSpeed * bit;
      }
      if (calm) { cord.pull = cord.held * DROP; cord.speed = cord.side = cord.sideSpeed = 0; } else if (!cord.held && Math.abs(cord.pull) + Math.abs(cord.speed) < 0.002) cord.pull = cord.speed = 0; // at rest, so nothing has to be drawn again
      if (room.hung) {
        const next = sheet(gallery);
        if (shown !== gallery) { develop = calm ? 0 : Math.max(0, develop - seconds * 2.6); if (!develop && next.ready) { shown = gallery; if (calm) develop = 1; } } else develop = calm ? 1 : Math.min(1, develop + seconds / 2.4);
      }
      if (before !== [on, pop, cord.pull, develop].join()) dirty = Math.max(dirty, 1);
    },

    /** Draws the room as `view` sees it, if anything has changed. `size` is that of the whole picture. */
    shoot(view, light, { time, width, height }) {
      if (!room) return;
      const { one, solid, hung } = room, at = place(view.aspect), k = Math.min(0.54, 820 / Math.max(width, height)), w = Math.round(width * k), h = Math.round(height * k);
      const now = [one.id, w, h, ...view.matrix.map((v, i) => v.toFixed(i < 12 ? 3 : 2)), light.angle.toFixed(1)].join(), moving = hung && !still();
      count++;
      const changed = now !== seen || dirty;
      if (!changed && !(moving && count % (stir > 0.1 ? 2 : 3) === 1) && !(light.rain > 0.02 && one.window && !still() && count % 3 === 0)) return;
      if (changed && dirty < 2 && !(count % 2) && parts) return; // also in motion every second picture is enough for what is so soft
      seen = now; dirty = 0; drawn++;
      for (const target of [stage, flat, soft]) target.resize(w, h);
      matrix = M.all([1 / at.wide, 0, 0, 0, 0, 1 / at.wide, 0, 0, 0, 0, 1, 0, 0, at.up, 0, 1], makeView(view.eye, add(view.eye, view.ahead), view.tan, view.aspect, 1, 420).matrix);
      const amount = one.window ? pop : on, shine = one.shine(light, amount), glow = one.glow(light, amount), sun = one.sun?.(light), lamp = lampAt(at);
      parts = { tone: one.window ? shine[0].map((v, i) => v * 0.5 + shine[1][i] * 0.16) : shine[0].map((v, i) => v * 0.3 + shine[1][i] * 0.2) };
      const lamps = one.window ? [[-38, 18, -82, 24], [...photoStudio.soft, 9], [...photoStudio.spot, 2.4]] : [[...darkroom.safe, 4.6], [lamp.at[0], lamp.at[1] + 1.2, lamp.at[2], 2.2], [0, 0, 0, 0]];
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
      stage.open();
      P.room.use({ view: matrix, model: M.one(), eye: view.eye, cloth, time: still() ? 0 : time, shine: shine.flat(), lampGlow: glow.flat(), lampAt: lamps.flat(), loose: 0, focus: one.focus, softness: one.softness, photos: shown ? sheets[shown].picture : null,
        sunTone: sun ? sun.tone : [0, 0, 0], sunWay: sun ? sun.way : [-1, 0, 0], opening: one.window ? [...one.window.z, ...one.window.y] : [0, 1, 0, 1], openingAt: one.window?.x ?? 0, skyTop: light.middle.map((v) => v * mix(1.5, 1.2, light.moon)), skyLow: light.low.map((v, i) => mix(v * 1.7 + light.glow[i] * 0.3, light.middle[i] * [2.4, 2.5, 2.2][i], light.moon)), rainy: light.rain });
      solid.draw();
      if (hung) {
        const list = at.narrow ? darkroom.narrow.hang : darkroom.hang, t = still() ? 0 : time, [x, y, z] = lamp.at;
        P.room.set({ loose: 1 }); hung.rope.draw();
        list.forEach((where, i) => {
          const px = where * at.apart;
          const k_ = 0.4 + stir * 1.8, lean = (Math.sin(t * 0.9 + i * 1.7) * 0.03 + Math.sin(t * 2.3 + i * 2.6) * 0.012) * k_, twist = [0.1, -0.12, 0.06, 0.12, -0.08][i] + Math.sin(t * 0.55 + i * 2.3) * 0.06 * k_, slope = (hung.lineAt(px + 1) - hung.lineAt(px - 1)) / 2;
          P.room.set({ model: M.all(M.move(px, hung.lineAt(px), hung.z), M.turnZ(Math.atan(slope) * 0.7), M.turnY(twist), M.turnX(lean)), which: i, develop }); hung.prints[i].draw();
        });
        const tip = Math.sin(t * 0.5) * 0.008 + cord.pull * 0.012;
        P.room.set({ model: M.all(M.move(x, y + 46, z), M.turnZ(tip), M.move(0, -46, 0)) }); hung.shade.draw();
        const long = lamp.cord + cord.pull, foot = M.all(M.move(x + lamp.beside[0], y + 0.3, z + lamp.beside[1]), M.turnZ(cord.side + Math.sin(t * 0.7) * 0.01));
        P.room.set({ model: M.by(foot, M.size(1, long, 1)) }); hung.string.draw();
        P.room.set({ model: M.by(foot, M.move(0, -long, 0)) }); hung.knob.draw();
      }
      engine.copy(stage, flat);
      gl.disable(gl.DEPTH_TEST);
      soft.open(false); P.soft.use({ picture: flat, aspect: w / h }); engine.cover();
      gl.bindTexture(gl.TEXTURE_2D, soft.texture); gl.generateMipmap(gl.TEXTURE_2D);
    },
  };
  return self;
}
