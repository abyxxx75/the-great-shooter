/* The things in the two rooms that answer a touch, and what they do: prints, lamp, enlarger, clock and safelight in the
   darkroom; window, spot, paper and flash in the photo studio. This file knows how they stand in this moment. room.js draws
   them, things.js finds the hand, room-sounds.js lets them be heard. */
import { ease } from './gl.js';
import { darkroom } from './darkroom.js';
import { photoStudio } from './photo-studio.js';

const EXPOSE = 8; // seconds the clock of the enlarger runs
const UNROLL = 1.9; // seconds the paper takes to come down
export const PAPERS = [[0.45, 0.28, 0.16], [0.6, 0.17, 0.022], [0.66, 0.55, 0.4], [0.06, 0.05, 0.042]]; // brown, orange, cream, nearly black

/** Something that hangs or turns and comes to rest again. */
const swing = (pull, rub) => {
  let at = 0, speed = 0;
  return {
    get at() { return at; }, get moving() { return Math.abs(at) + Math.abs(speed) > 0.002; },
    push(by) { speed += by; },
    put(to) { at = to; speed = 0; },
    step(bit, to = 0) { speed += ((to - at) * pull - speed * rub) * bit; at += speed * bit; },
  };
};

export function createLife({ still, sounds }) {
  const prints = [0, 1, 2, 3, 4].map(() => ({ swing: swing(15, 1.5), fresh: 1, going: false, change: null }));
  const lamp = swing(9, 0.75), sash = swing(16, 6.4);
  const at = { safe: 1, enlarger: 0, spot: 1, flash: 0 }; // how far each is switched on
  const goal = { safe: 1, enlarger: 0, spot: 1, open: 0 };
  let clock = 0, wound = 0, beat = 0, byClock = false; // the seconds still to go, how far its hand is turned back
  let paper = 0, next = null, down = 0;
  const towards = (from, to, k) => (Math.abs(to - from) < 0.003 ? to : from + (to - from) * k);

  const doing = {
    print(i) {
      const one = prints[i];
      sounds.rustle(); one.swing.push(i % 2 ? -2.3 : 2.3);
      for (const k of [i - 1, i + 1]) prints[k]?.swing.push(0.5 * (k - i)); // the line takes the others with it
      one.going = true;
      if (still()) { one.fresh = 1; one.going = false; one.change?.(); }
    },
    lamp() { sounds.ting(); lamp.push(lamp.at > 0 ? -0.42 : 0.42); },
    enlarger() { sounds.click(); goal.enlarger = goal.enlarger ? 0 : 1; byClock = false; },
    clock() {
      if (clock > 0) { clock = 0; sounds.click(); if (byClock) goal.enlarger = 0; return; }
      sounds.wind(); clock = EXPOSE; beat = 0; byClock = !goal.enlarger; goal.enlarger = 1;
    },
    safelight() { sounds.click(); goal.safe = goal.safe ? 0 : 1; },
    window() { goal.open = goal.open ? 0 : 1; sounds.window(goal.open); },
    spot() { sounds.click(); goal.spot = goal.spot ? 0 : 1; },
    flash() { sounds.flash(); if (!still()) at.flash = 1; },
    paper() { if (next !== null) return; next = (paper + 1) % PAPERS.length; down = 0; sounds.paper(UNROLL); if (still()) { paper = next; next = null; } },
  };
  /** What each is called: the name says what a press does now. */
  const names = {
    lamp: () => 'Push the lamp', enlarger: () => (goal.enlarger ? 'Switch the enlarger off' : 'Switch the enlarger on'), clock: () => (clock > 0 ? 'Stop the clock' : 'Start the clock'),
    safelight: () => (goal.safe ? 'Switch the safelight off' : 'Switch the safelight on'),
    window: () => (goal.open ? 'Close the window' : 'Open the window'), spot: () => (goal.spot ? 'Switch the spot off' : 'Switch the spot on'), flash: () => 'Fire the flash', paper: () => 'Pull down another paper',
  };

  return {
    prints, at,
    get lamp() { return lamp.at; },
    get sash() { return sash.at; },
    get open() { return goal.open; },
    get wound() { return wound; },
    get dark() { return (1 - at.safe) * (1 - at.enlarger * 0.5); }, // then the clock shines by itself
    get paper() { return { from: PAPERS[paper], to: PAPERS[next ?? paper], down: next === null ? 0 : ease(down) }; },
    get moving() { return lamp.moving || prints.some((one) => one.swing.moving); },
    /** Everything that has to be drawn again when it changes. */
    get key() { return [at.safe, at.enlarger, at.spot, at.flash, sash.at, wound, paper, down, ...prints.map((one) => one.fresh)].map((v) => v.toFixed(3)).join(); },
    touch(id) { const [kind, i] = id.split(' '); doing[kind]?.(+i); },
    nudge(id) { const [kind, i] = id.split(' '); if (kind === 'print' && !still() && !prints[i].swing.moving) prints[i].swing.push(0.35); },
    name(id) { const [kind, i] = id.split(' '); return kind === 'print' ? `Change photograph ${+i + 1} on the line` : names[kind](); },
    say: () => ({ ...goal, clock, wound, paper: next ?? paper, lamp: lamp.at, flash: at.flash, fresh: prints.map((one) => +one.fresh.toFixed(2)) }),

    /** Where the things of a room are: the middle, how wide and how high. The nearest stand first. */
    things(id, { hang, lineAt, lampAt }) {
      if (id === 'darkroom') return [
        ...hang.map((x, i) => [`print ${i}`, [x, lineAt(x) - 4.1, darkroom.line.z], 6.2, 8.8]),
        ['lamp', [lampAt[0], lampAt[1] + 2, lampAt[2]], 10.6, 6.4],
        ...darkroom.things,
      ];
      return photoStudio.things;
    },

    step(seconds) {
      const calm = still(), quick = (speed) => (calm ? 1 : 1 - Math.exp(-seconds * speed));
      at.safe = towards(at.safe, goal.safe, quick(goal.safe ? 5 : 12)); at.enlarger = towards(at.enlarger, goal.enlarger, quick(14)); at.spot = towards(at.spot, goal.spot, quick(goal.spot ? 8 : 5));
      at.flash = at.flash > 0.004 ? at.flash * Math.exp(-seconds * 9) : 0;
      const bits = Math.max(1, Math.ceil(seconds / 0.01)), bit = seconds / bits;
      for (let i = 0; i < bits; i++) { lamp.step(bit); sash.step(bit, goal.open); for (const one of prints) one.swing.step(bit); }
      if (calm) { lamp.put(0); for (const one of prints) one.swing.put(0); sash.put(goal.open); }
      for (const one of prints) {
        if (one.going) { one.fresh = Math.max(0, one.fresh - seconds * 2.2); if (!one.fresh) { one.change?.(); one.going = false; } } else if (one.fresh < 1) one.fresh = Math.min(1, one.fresh + seconds / 2.2);
      }
      if (clock > 0) {
        clock -= seconds; beat += seconds;
        if (beat > 0.5) { beat -= 0.5; sounds.beat(); }
        if (clock <= 0) { clock = 0; sounds.bell(); if (byClock) goal.enlarger = 0; }
      }
      // the hand is turned back quickly, then runs home in small jumps, two a second
      wound = calm ? Math.ceil(clock * 2) / 2 / EXPOSE : towards(wound, Math.ceil(clock * 2) / 2 / EXPOSE, quick(clock > EXPOSE - 0.5 ? 9 : 30));
      if (next !== null) { down += seconds / UNROLL; if (down >= 1) { paper = next; next = null; down = 0; } }
    },
  };
}
