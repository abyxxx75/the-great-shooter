/* Develop: the roll starts as orange negatives. Press one and rub, and the photograph comes up under your hand,
   the way developer creeps across wet film. Let go and it slows almost to a stop. */
import { MASK } from './photo-surface.js';
import { visit } from './visit.js';

const { width: W, height: H } = MASK;
const SHEET_SECONDS = 10;

export function createDevelop({ miniatures, collection, onProgress, onRollFinished }) {
  const KEY = `roll-${collection}`;
  const masks = miniatures.map(() => ({ cells: new Float32Array(W * H), next: new Float32Array(W * H), wet: false, done: false, share: 0 }));

  let sheet = null; // seconds since every photograph began developing by itself

  function finish(index) {
    masks[index].cells.fill(1);
    masks[index].wet = false;
    masks[index].done = true;
    masks[index].share = 1;
  }
  function showStrip(active) {
    miniatures.forEach((miniature, index) => miniature.classList.toggle('is-negative', active && !masks[index].done));
  }
  function save() {
    visit.set(KEY, masks.flatMap((mask, index) => (mask.done ? [index] : [])));
  }
  (visit.get(KEY) ?? []).forEach((index) => masks[index] && finish(index));

  /** Pours developer at a point given as shares of the photograph's width and height. */
  function pour({ index, shareX, shareY }, amount) {
    const radius = 5;
    const mask = masks[index];
    if (!mask || mask.done) return;
    mask.wet = true;
    const cx = shareX * W;
    const cy = shareY * H;
    for (let y = Math.max(0, Math.floor(cy - radius)); y < Math.min(H, cy + radius); y++) {
      for (let x = Math.max(0, Math.floor(cx - radius)); x < Math.min(W, cx + radius); x++) {
        const near = 1 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radius;
        if (near > 0) mask.cells[y * W + x] = Math.min(1, mask.cells[y * W + x] + near * amount);
      }
    }
  }

  // Each cell soaks its neighbours and then develops by itself, so the edge keeps travelling outwards.
  function spread(mask, seconds) {
    const { cells, next } = mask;
    const soak = Math.min(0.24, seconds * 13);
    const grow = seconds * 5.5;
    let total = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const here = cells[i];
        const around = cells[y ? i - W : i] + cells[y < H - 1 ? i + W : i] + cells[x ? i - 1 : i] + cells[x < W - 1 ? i + 1 : i];
        const value = here + soak * (around - 4 * here) + grow * here * (1 - here);
        next[i] = value < 0.002 ? 0 : Math.min(1, value);
        total += next[i];
      }
    }
    mask.cells = next;
    mask.next = cells;
    return total / cells.length;
  }

  /** Lowers the developer one row at a time, with an uneven, dripping edge. Neighbours run slightly apart. */
  function lower(mask, index) {
    const { cells } = mask;
    const soft = 7; // rows between dry and developed
    const front = ((sheet - (index % 4) * 0.35) / SHEET_SECONDS) * (H + soft * 2 + 8) - 4;
    let total = 0;
    for (let x = 0; x < W; x++) {
      const drip = Math.sin(x * 0.31 + index * 2.1 + sheet * 0.5) * 2.4 + Math.sin(x * 0.83 - index + sheet * 0.9) * 1.3;
      for (let y = 0; y < H; y++) {
        const i = y * W + x;
        cells[i] = Math.max(cells[i], Math.min(1, Math.max(0, (front + drip - y) / soft)));
        total += cells[i];
      }
    }
    return total / cells.length;
  }

  const progress = () => masks.reduce((sum, mask) => sum + mask.share, 0) / masks.length;

  return {
    masks, pour, showStrip, progress,
    finished: () => masks.every((mask) => mask.done),
    untouched: () => masks.every((mask) => !mask.wet && !mask.done),
    /** Develops every photograph at once, row by row from the top, so each one can be watched on the way past. */
    finishAll() { sheet ??= 0; },
    reset() {
      sheet = null;
      masks.forEach((mask) => { mask.cells.fill(0); mask.next.fill(0); mask.wet = mask.done = false; mask.share = 0; });
      save();
      onProgress(0);
    },
    /** `held` is the photograph under a pressing hand, if there is one. */
    step(seconds, held) {
      let changed = false;
      if (sheet !== null) sheet += seconds;
      masks.forEach((mask, index) => {
        if (sheet !== null && !mask.done) { mask.wet = true; mask.share = lower(mask, index); }
        if (!mask.wet) return;
        if (sheet === null) {
          // Past two thirds the last corners finish by themselves.
          const pace = mask.share > 0.64 ? 1.6 : index === held ? 0.8 : 0.12;
          mask.share = spread(mask, seconds * pace);
        }
        changed = true;
        if (mask.share < 0.985) return;
        finish(index);
        miniatures[index].classList.remove('is-negative');
        save();
        if (masks.every((other) => other.done)) { sheet = null; onRollFinished(); }
      });
      if (changed) onProgress(progress());
    },
  };
}
