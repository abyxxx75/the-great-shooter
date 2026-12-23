/* What the opened dial is made of: the front of a lens. It is drawn into a picture of its own, in the light of the camera's room,
   and laid over the lake. It answers where its names and its button are, so that hands, keys and screen readers find them. */
import { M, clamp, ease, makeView, mix } from './gl.js';
import { lightAt } from './light.js';
import { laterPicture } from './later.js';
import { Mesh } from './shapes.js';
import * as S from './shaders.js';

const CHROME = [0.93, 0.84, 0.72], BLACK = [0.02, 0.015, 0.012], ENAMEL = [0.5, 0.115, 0.004];
const TILT = -14, REACH = 1.46, GLASS = 0.7; // degrees the top leans away, how far it goes from its middle, how large the button is
const PICTURES = { daybreak: 'photos/daybreak-10.webp', noon: 'photos/noon-33.webp', waterfront: 'photos/waterfront-01.webp', night: 'photos/night-06.webp', cinema: 'dial/cinema.jpg', start: 'dial/start.jpg' };
const rad = Math.PI / 180;

/** Six names, cut into a ring: red the names, green the fine scale, blue the marks of paint. */
function drawNames(stops, radius, px) {
  const side = 2048, unit = side / 2.5, canvas = Object.assign(document.createElement('canvas'), { width: side, height: side }), c = canvas.getContext('2d');
  c.globalCompositeOperation = 'lighter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${px}px Satoshi`; c.fillStyle = '#f00';
  stops.forEach(({ name }, k) => {
    const widths = [...name].map((letter, i) => c.measureText(name.slice(0, i + 1)).width - c.measureText(name.slice(0, i)).width + 3);
    let at = -widths.reduce((a, b) => a + b, 0) / 2;
    [...name].forEach((letter, i) => {
      const a = (90 - 60 * k) * rad - (at + widths[i] / 2) / (radius * unit);
      c.save(); c.translate(side / 2 + Math.cos(a) * radius * unit, side / 2 - Math.sin(a) * radius * unit); c.rotate(Math.PI / 2 - a); c.fillText(letter, 0, 4); c.restore();
      at += widths[i];
    });
  });
  return { canvas, c, side, unit };
}
function drawGo() { // black means ivory on the enamel
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), c = canvas.getContext('2d');
  c.font = '700 232px Satoshi'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Go', 256, 268);
  return canvas;
}
/** A round plate that looks at you; `high` makes it a dome. */
function disc(mesh, r, z, high = 0) {
  return mesh.sheet(64, 8, (c, k) => { const a = (c / 64) * Math.PI * 2, q = k / 8, x = Math.cos(a) * q, y = Math.sin(a) * q; const n = [x * high * 2, y * high * 2, r], l = Math.hypot(...n); return [[x * r, y * r, z + high * (1 - q * q)], n.map((v) => v / l), x * 0.5 + 0.5, y * 0.5 + 0.5]; });
}
const grip = (many, hollow, ridge) => ({ around: many * 40, teeth: (at) => { const k = at % 40; return k < 20 ? (k % 4 === 1 || k % 4 === 2 ? ridge : 0) : hollow * (0.5 - 0.5 * Math.cos(((k - 20) / 20) * Math.PI * 2)); } });

export function createDialLooks(engine, cloth, solid, stops) {
  const { gl } = engine;
  const over = engine.program('over', ...S.OVER);
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const stage = engine.target({ samples, depth: true, format: gl.RGBA16F }), flat = engine.target({ format: gl.RGBA16F });
  const go = engine.picture(null);
  const photos = stops.map(({ id }) => { const picture = engine.picture(null), asked = laterPicture(`alt/${PICTURES[id]}`); asked.then((image) => { picture.fill(image); picture.ratio = image.width / image.height; }).catch(() => {}); return Object.assign(picture, { ratio: 0.75 }); });
  document.fonts.load('700 118px Satoshi').catch(() => {}).then(() => go.fill(drawGo()));
  let look = null;
  const here = () => (look ??= make());
  /** The front of a lens. Its glass shows where you would go. */
  function make() {
    const { canvas: sheet, c, side, unit } = drawNames(stops, 0.925, 112);
    for (let i = 0; i < 120; i++) { const deg = 90 - i * 3, at = i % 20 === 0; c.strokeStyle = at ? '#00f' : '#0f0'; c.lineWidth = at ? 12 : i % 5 ? 3 : 5; c.beginPath(); for (const r of [at ? 1.02 : i % 5 ? 1.046 : 1.03, 1.064]) c.lineTo(side / 2 + Math.cos(deg * rad) * r * unit, side / 2 - Math.sin(deg * rad) * r * unit); c.stroke(); }
    const ring = new Mesh().as('names').lathe([[0.76, 0.31], [1.075, 0.4]], { around: 160 });
    ring.as('metal', CHROME).lathe([[0.735, 0.3], [0.745, 0.325], [0.76, 0.31]], { around: 140 }).lathe([[1.075, 0.4], [1.09, 0.44], [1.13, 0.44], [1.145, 0.4]], { around: 160 });
    const soft = grip(12, 0.066, 0), fine = grip(12, 0.066, 0.016);
    ring.as('satin', [0.012, 0.0095, 0.008]).lathe([[1.145, 0.4], [1.3, 0.36]], soft).as('metal', CHROME).lathe([[1.3, 0.36], [1.325, 0.335], [1.325, 0.315]], soft);
    ring.as('black', [0.026, 0.02, 0.016]).lathe([[1.32, 0.315], [1.32, 0]], fine).as('metal', CHROME).lathe([[1.325, 0], [1.325, -0.03], [1.3, -0.05]], soft);
    const barrel = new Mesh().as('black', BLACK).lathe([[1.22, -0.04], [1.22, -0.2]], { around: 120 }).as('metal', CHROME).lathe([[1.22, -0.16], [1.36, -0.18], [1.36, -0.3]], { around: 140 });
    // the inside of the barrel: steps and fine threads that go down to the glass, and one line of light
    const steps = [[0.742, 0.3]]; for (let i = 0; i < 9; i++) { const r = 0.735 - i * 0.004, z = 0.285 - i * 0.02; steps.push([r, z], [r - 0.012, z - 0.004], [r - 0.012, z - 0.016]); }
    barrel.as('satin', [0.03, 0.02, 0.014]).lathe(steps, { around: 120 }).lathe([[0.69, 0.105], [0.655, 0.09], [0.65, -0.02], [0.625, -0.03], [0.62, -0.14]], { around: 120 }).as('metal', CHROME).lathe([[0.66, 0.094], [0.655, 0.1], [0.648, 0.094]], { around: 120 });
    barrel.as('paint', [1, 0.34, 0.01]).at(M.move(0, 1.36, -0.2), (m) => m.at(M.turnX(-Math.PI / 2), (k) => k.lathe([[0, 0.12], [0.05, 0.12], [0.06, 0.1], [0.06, 0]], { around: 24 })));
    const photo = new Mesh().as('photo'); disc(photo, 0.63, -0.15, 0.05);
    const band = new Mesh().as('lamp', [2.2, 0.24, 0.004]).lathe([[0.672, 0.102], [0.686, 0.108]], { around: 120 });
    const dome = (radius, z, high) => engine.solid(new Mesh().as('glass').lathe(Array.from({ length: 13 }, (_, i) => { const r = (i / 12) * radius; return [r, z + high * Math.sqrt(Math.max(0, 1 - (r / radius) ** 2 * 0.86))]; }), { around: 64, soft: true })); // as in studio.js
    return { sheet: engine.picture(sheet), ring: engine.solid(ring), still: engine.solid(barrel), photo: engine.solid(photo), band: engine.solid(band), glasses: [dome(0.62, -0.06, 0.16), dome(0.725, 0.1, 0.24)] };
  }
  const middle = { x: 0, y: 0, squeeze: 1, below: 0, unit: 1 };

  return {
    middle,
    ready() { here(); },
    /** Is this on the dial? */
    has: (x, y) => Math.hypot(x - middle.x, (y - middle.y) / middle.squeeze) < REACH * middle.unit,
    draw(canvas, light, { turn, shown, pressed, glow, lean, time }) {
      const look = here(), w = innerWidth, h = innerHeight, dense = canvas.width / w;
      stage.resize(canvas.width, canvas.height); flat.resize(canvas.width, canvas.height);
      // as large as the page allows, with room for the cross under it
      const unit = Math.min(w * 0.94, h * 0.7, 560) / 2 / REACH, far = 8.4, tan = h / 2 / (unit * far), t = ease(shown);
      const tilt = (TILT + lean.y * -5 + (1 - t) * -38) * rad, side = lean.x * 7 * rad, up = h < 560 ? 0.06 : 0.03;
      const view = makeView([0, 0, far], [0, 0, 0], tan, w / h, 1, 40);
      const base = M.all(M.move(0, up * h / unit - (1 - t) * 1.6, 0), M.size(mix(0.3, 1, t)), M.turnX(tilt), M.turnY(side));
      const spot = (p) => { const [x, y] = M.point(view.matrix, M.point(base, p)); return [(x * 0.5 + 0.5) * w, (0.5 - y * 0.5) * h]; };
      const [mx, my] = spot([0, 0, 0.2]);
      Object.assign(middle, { x: mx, y: my, squeeze: Math.cos(tilt), unit, below: REACH * unit });
      gl.bindFramebuffer(gl.FRAMEBUFFER, stage.frame); gl.viewport(0, 0, stage.width, stage.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
      const turned = turn * 60 * rad, chosen = ((Math.round(turn) % 6) + 6) % 6, sunk = M.by(base, M.move(0, 0, -pressed * 0.08));
      solid.use({ ...lightAt(150, { reach: 0.4, rise: 0.33 }), view: view.matrix, eye: view.eye, time, cloth, scene: 0, mirror: 0, stretch: [1, 1, 1], names: look.sheet, logo: go, marks: photos[chosen], bead: ((90 - turn * 60 + 540) % 360 + 360) % 360 - 180, engrave: 1, lamps: 1, hall: 0, chosen: -9, warm: 0, faint: 0, pushed: 0, gone: 0, frameAt: [0, 0, 0], cup: [0, 0], out_: 0, behind: [0.3, 0.16, 0.07], model: base });
      look.still.draw();
      solid.set({ model: M.by(base, M.turnZ(turned)) }); look.ring.draw();
      solid.set({ model: base, lamps: 0.1 + glow * 1.1 }); look.band.draw();
      // the photograph lies deep, so it moves a little against the glass over it
      solid.set({ model: sunk, lamps: 0.92 + glow * 0.22, crop: [1, photos[chosen].ratio], cup: [lean.x * 0.035, -lean.y * 0.03] }); look.photo.draw();
      solid.set({ cup: [0, 0], crop: [1, 1], lamps: 1 });
      gl.enable(gl.BLEND); gl.blendColor(0.34, 0.33, 0.3, 1); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE); gl.colorMask(true, true, true, false); gl.depthMask(false);
      look.glasses.forEach((glass) => glass.draw());
      gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
      engine.copy(stage, flat);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      over.use({ picture: flat, shown: clamp(t * 2.4), middle: [mx / w, 1 - my / h], far: (REACH * unit * 1.5) / h, ratio: w / h, squeeze: Math.cos(tilt), dense });
      engine.cover(); gl.disable(gl.BLEND);
      return {
        names: stops.map((_, i) => { const a = (90 - i * 60) * rad + turned, [x, y] = spot([Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0.36]), across = Math.abs(Math.sin(a)); return [x, y, Math.max(48, mix(0.4, 0.86, across) * unit), Math.max(44, mix(0.86, 0.4, across) * unit * Math.cos(tilt))]; }),
        go: [mx, my, GLASS * unit],
      };
    },
  };
}
