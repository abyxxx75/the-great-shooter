/* The preview in the lens: the photograph of the chosen gallery, made of the same glowing grains as on the 2D home page.
   When you choose another one the blades close, the picture changes behind them, and while they open the grains gather. */
import { clamp } from './gl.js';
import { PREVIEW } from './shaders.js';

// The same files as the 2D home page (js/home-opening.js). The lens looks at one part of each: how far across and down its
// middle lies, and how much of the width it takes in.
const PICTURES = { daybreak: ['daybreak-10', 0.535, 0.565, 0.84], noon: ['noon-28', 0.5, 0.5, 1], waterfront: ['waterfront-01', 0.48, 0.485, 0.86], night: ['night-06', 0.54, 0.7, 0.92] };
const CLOSE = 0.36, DARK = 0.07, OPEN = 0.9, GATHER = 1.5; // seconds: long enough to see the blades roll
const REST = 0.8; // a little stopped down, so that you see the blades
const STEP = 0.028; // from grain to grain, where the radius is 1
/** Where the picture stands in the barrel. */
export const PREVIEW_AT = { z: 0.86, radius: 0.66 };

export function createLens(engine) {
  const { gl } = engine, program = engine.program('preview', ...PREVIEW);
  const cells = [];
  for (let row = Math.ceil(-1 / (STEP * 0.87)); row * STEP * 0.87 < 1; row++) for (let x = -1 + (row % 2 ? STEP / 2 : 0); x < 1; x += STEP) if (Math.hypot(x, row * STEP * 0.87) < 1) cells.push(x, row * STEP * 0.87);
  const grains = engine.shape({ points: cells, shares: [2] });
  const pictures = Object.fromEntries(Object.entries(PICTURES).map(([id, [file, ...part]]) => [id, { file, part, ready: false, loading: null, picture: null, crop: null }]));
  let shown = null, shut = 1, dark = 0, rise = 0;

  function load(one) {
    return one.loading ??= (async () => {
      const image = Object.assign(new Image(), { src: `assets/grains/${one.file}.jpg` });
      try { await image.decode(); } catch { return; } // then the lens stays closed
      const [across, down, wide] = one.part;
      one.picture = engine.picture(image); one.crop = [across, 1 - down, wide / 2, (wide * image.naturalWidth) / image.naturalHeight / 2]; one.ready = true;
    })();
  }
  return {
    get open() { return REST * (1 - shut * shut * (3 - 2 * shut)); },
    get shut() { return shut; },
    /** How much the blades are moving. */
    get roll() { return 4 * shut * (1 - shut); },
    get state() { return { shown: shown?.file, shut, rise }; },
    /** `id` is the chosen gallery, `hold` keeps the blades closed. Gives true in the moment they meet. */
    step(seconds, id, { still, hold }) {
      const next = pictures[id], before = shut;
      if (!next.loading) load(next).then(() => Object.values(pictures).forEach(load));
      if (still) { if (next.ready) shown = next; shut = hold || shown !== next ? 1 : 0; rise = 1; return false; }
      const other = shown !== next;
      if (hold || other) {
        shut = clamp(shut + seconds / CLOSE);
        if (shut === 1) dark += seconds;
        if (other && next.ready && dark > DARK) { shown = next; rise = 0; }
      } else { dark = 0; shut = clamp(shut - seconds / OPEN); if (shut < 0.9) rise = clamp(rise + seconds / GATHER); }
      return shut === 1 && before < 1;
    },
    /** `pixel` is how many pixels one unit is at a distance of one. */
    draw(view, model, { time, pixel }) {
      if (!shown || shut === 1) return;
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      program.use({ view: view.matrix, model, photo: shown.picture, crop: shown.crop, time, rise, deep: PREVIEW_AT.z, radius: PREVIEW_AT.radius, grain: STEP * PREVIEW_AT.radius * pixel });
      grains.draw(gl.POINTS);
    },
  };
}
