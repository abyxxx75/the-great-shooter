/* The counter of the photographs, as in a real camera: two small drums with numbers, which roll through every number on the way
   to the next one. It is there twice, behind a window at the front and beside the eyepiece at the back, always with the same number. */
import { M, clamp, smooth } from './gl.js';
import { Mesh } from './shapes.js';

const RADIUS = 0.3, WIDE = 0.19, GAP = 0.016, TURN = Math.PI * 2;

/** The numbers 0 to 9 one under the other, for once round a drum. */
function drawNumbers() {
  const side = 256, canvas = Object.assign(document.createElement('canvas'), { width: side, height: side * 10 }), c = canvas.getContext('2d');
  c.fillStyle = '#f00'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = '700 268px Satoshi';
  for (let i = 0; i < 10; i++) c.fillText(i, side / 2, side * (i + 0.5) + 95);
  return canvas;
}

export function createCounter(engine) {
  const numbers = engine.picture(drawNumbers(), { repeat: true });
  // a number stands in front when the drum is turned by it; the next one comes up from below
  const drum = engine.solid(new Mesh().as('drum').sheet(1, 80, (c, r) => { const a = (r / 80) * TURN; return [[(c - 0.5) * WIDE, Math.sin(a) * RADIUS, Math.cos(a) * RADIUS], [0, Math.sin(a), Math.cos(a)], c, r / 80 - 0.05]; }));
  let from = 0, to = 0, value = 0, passed = 1, long = 1, fast = 0;
  return {
    get value() { return value; },
    get goal() { return to; },
    set(many, atOnce = false) {
      if (many === to && !atOnce) return;
      from = atOnce ? many : value; to = many; passed = atOnce ? 1 : 0; long = 0.9 + Math.min(0.5, Math.abs(to - from) * 0.02);
      if (atOnce) value = many;
    },
    /** Gives true when a number has just gone by. */
    step(seconds, still) {
      const before = value;
      passed = still ? 1 : clamp(passed + seconds / long);
      value = passed === 1 ? to : from + (to - from) * smooth(0, 1, passed);
      fast = seconds ? Math.abs(value - before) : 0;
      return !still && Math.round(before) !== Math.round(value);
    },
    /** `place` is the middle of the window, where the drums come nearest to its glass. */
    draw(solid, place, size = 1) {
      const ones = ((value % 10) + 10) % 10, tens = Math.floor(value / 10) + Math.max(0, ones - 9); // the tens go on while the nine leaves
      [[tens, -1], [ones, 1]].forEach(([shown, side]) => {
        const speed = side > 0 ? fast : ones > 9 ? fast : 0;
        solid.set({ marks: numbers, warm: Math.min(0.024, speed * 0.02), model: M.all(place, M.size(size), M.move((side * (WIDE + GAP)) / 2, 0, -RADIUS), M.turnX((-shown * TURN) / 10)) });
        drum.draw();
      });
      solid.set({ warm: 0 });
    },
  };
}
