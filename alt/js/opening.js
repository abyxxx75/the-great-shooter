/* What you see while the place is being built: the shut blades of a shutter, as large as the screen. They are the blades of the
   lens on the camera, the same steel and the same light. When everything stands they swing open in one move. */
import { M, clamp, mix } from './gl.js';
import { lightAt } from './light.js';
import * as S from './shaders.js';

const OPEN = 1500; // milliseconds
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const flow = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

export function createOpening({ engine, cloth, canvas }) {
  const { gl } = engine, box = document.querySelector('.opening'), sheen = box.querySelector('.opening__sheen');
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const blades = engine.program('blades', ...S.BLADES_WIDE), light = lightAt(128, { reach: 0.4, rise: 0.33 });
  const still = Object.assign(document.createElement('canvas'), { className: 'opening__blades' });
  let place = null, playing = null;
  const middle = [0.5, 0.55]; // about where the lens will stand
  /** The blades over whatever is on the screen. `open` goes from 0 to 1. */
  function lay(open, x, y, turn, roll) {
    const w = innerWidth, h = innerHeight, far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    const away = Math.max(0, S.CURVE + 0.012 - open * 0.68), swing = Math.asin(Math.min(1, away / 1.24)); // as in studio.js
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    blades.use({ ...light, cloth, behind: [0.3, 0.16, 0.07], faint: 0, model: M.one(), eye: [0, 0.1, 1.7], centre: [x, h - y], size_: [w, h], far, away, first: turn + swing * 1.6, roll });
    engine.cover(); gl.disable(gl.BLEND);
  }
  const drawShut = () => { // one picture of them is enough while the computer is busy; only the light over it moves
    const dense = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (innerWidth * innerHeight)));
    canvas.width = still.width = Math.round(innerWidth * dense); canvas.height = still.height = Math.round(innerHeight * dense);
    gl.clearColor(0, 0, 0, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
    lay(0, middle[0] * innerWidth, middle[1] * innerHeight, 0, 0);
    still.getContext('2d').drawImage(canvas, 0, 0);
    box.prepend(still);
  };
  drawShut();
  return {
    lens(ring) { place = ring; },
    /** They give way to the camera. `show` is called when the picture behind them may be seen. */
    async open(show) {
      if (quiet) { show(); return this.skip(); }
      await wait(260);
      show(); sheen.style.opacity = 0;
      await new Promise((done) => { playing = { from: 0, done }; });
      playing = null; box.remove();
    },
    /** One moment of it, over the finished picture. */
    draw() {
      if (!playing) return;
      // its time begins when the first picture of it stands, so that a slow computer misses nothing
      if (!playing.from) { box.hidden = true; playing.from = performance.now(); }
      const t = clamp((performance.now() - playing.from) / OPEN), k = flow(t), to = place ?? { x: innerWidth / 2, y: middle[1] * innerHeight }, near = clamp(t * 2.2);
      lay(k, mix(middle[0] * innerWidth, to.x, near), mix(middle[1] * innerHeight, to.y, near), k * 0.95, Math.sin(k * Math.PI));
      if (t === 1) playing.done();
    },
    async skip() { box.classList.add('is-gone'); await wait(520); box.remove(); },
  };
}
