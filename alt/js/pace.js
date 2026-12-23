/* Keeps the 3D site smooth on every computer and phone.
   It looks at two things: how often a new picture appears, and how long the graphics chip works on one. When pictures come too
   late because the chip is busy, it goes down the ladder below, straight to the step that fits, and first gives up what you notice
   least. The motion never slows down, because everything moves by the clock and not by the picture.
   When the pictures come slowly although the chip has time left, the display itself is slow (a phone that saves power shows 30 a
   second). Then a softer picture would win nothing, so it stays as sharp as it is. */

/* The camera, the lake and the hall each have their own ladder, so what one of them had to give up never makes another one softer.
   The camera is what you look at from near, so it gives up its even 60 pictures a second before it gives up its sharpness.
   In full resolution there is no ladder at all. */

/* `size` is the share of the full number of points. `spared` 1: less smoothing of edges, and a new mirror picture every second time.
   `spared` 2: no sunbeams either. `steady`: an even 30 pictures a second. */
const LADDERS = {
  camera: [
    { size: 1, spared: 0 },
    { size: 0.8, spared: 0 },
    { size: 1, spared: 0, steady: true },
    { size: 0.7, spared: 0, steady: true },
    { size: 0.5, spared: 0, steady: true },
    { size: 0.3, spared: 0, steady: true },
  ],
  lake: [
    { size: 1, spared: 0 },
    { size: 0.75, spared: 0 },
    { size: 0.75, spared: 1 },
    { size: 0.55, spared: 1 },
    { size: 0.55, spared: 2 },
    { size: 0.55, spared: 1, steady: true },
    { size: 0.4, spared: 2, steady: true },
    { size: 0.3, spared: 2, steady: true },
  ],
  hall: [
    { size: 1, spared: 0 },
    { size: 0.7, spared: 0 },
    { size: 0.5, spared: 0 },
    { size: 0.36, spared: 0 },
    { size: 0.5, spared: 0, steady: true },
    { size: 0.3, spared: 0, steady: true },
    { size: 0.2, spared: 0, steady: true },
  ],
};
const LIGHTER = [1, 0.8, 0.72]; // what is left of the work at each `spared`
const LATE = 21, VERY_LATE = 40; // milliseconds between two pictures
const GAP = 26; // the shortest time between two pictures at an even 30 a second, on any display
const ROOM = { full: 14, steady: 28 }; // milliseconds that the chip may take for one picture
const WINDOW = 1500, SHORT = 800; // milliseconds from one check to the next
const OVERLOADED = 40; // above this many milliseconds it may go down more than two steps at once
const KEY = 'great-shooter-pace-2'; // a new name whenever the ladders change

const work = ({ size, spared }) => (0.25 + 0.75 * size) * LIGHTER[spared];
const roomIn = ({ steady }) => (steady ? ROOM.steady : ROOM.full);
const inOrder = (list) => [...list].sort((a, b) => a - b);
const middleOf = (list) => inOrder(list)[list.length >> 1];
/** The mean without the slowest few: one hitch, such as a new photograph, says nothing about the computer. */
const usualOf = (list) => { const most = inOrder(list).slice(0, Math.ceil(list.length * 0.88)); return most.reduce((sum, one) => sum + one, 0) / most.length; };

/** `change` is called after every step on the ladder, so that the new sizes can be set. `off` says that nothing may be saved now. */
export function makePace({ gl, change, off = () => false }) {
  const at = { camera: 0, lake: 0, hall: 0 };
  let slowDisplay = false, room = 'camera';
  try { const kept = JSON.parse(sessionStorage.getItem(KEY)); if (kept) { for (const name in at) at[name] = Math.min(LADDERS[name].length - 1, kept[name] | 0); slowDisplay = !!kept.slowDisplay; } } catch { /* it finds out again */ }
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ ...at, slowDisplay })); } catch { /* private window */ } };

  let gaps = [], costs = [], count = 0, timing = false, checked = 0;
  let before = null; // the step it left last, and how it went there
  let climbs = 2, tried = false, steadySince = 0;
  const now = () => LADDERS[room][off() ? 0 : at[room]];
  const stats = { gap: 0, slow: 0, cost: 0 };

  function clear(time) { gaps = []; costs = []; count = 0; checked = time; }
  function move(to, time) { at[room] = to; steadySince = time; keep(); change(); clear(time); }

  /** How long the chip needs for the picture that began at `from`: a fence is reached when all work before it is done. */
  function timeIt(from) {
    if (timing || !gl.fenceSync) return;
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush(); timing = true;
    const look = () => {
      const took = performance.now() - from;
      if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && took < 200 && !gl.isContextLost()) { setTimeout(look, 1); return; }
      gl.deleteSync(fence); timing = false; costs.push(took);
    };
    setTimeout(look, 1);
  }

  function check(time) {
    const gap = usualOf(gaps), cost = Math.min(costs.length ? middleOf(costs) : Infinity, gap);
    Object.assign(stats, { gap, cost, slow: inOrder(gaps)[Math.floor(gaps.length * 0.95)] });
    clear(time);
    const ladder = LADDERS[room], here = at[room], step = ladder[here];
    const late = step.steady ? VERY_LATE : slowDisplay ? VERY_LATE : LATE;

    if (before?.room === room) { // did the last step down help?
      const { from, gap: gapThen } = before; before = null;
      if (!step.steady && gap > LATE && gap > gapThen * 0.93 && gapThen < VERY_LATE) { // a softer picture is no faster: it gets its sharpness back
        slowDisplay = true; move(from, time); return; }
    }
    if (gap > late) {
      if (cost < ROOM.full * 0.85 || here === ladder.length - 1) return; // the chip has time left, or there is nothing more to give up
      let to = here + 1;
      const lowest = cost > OVERLOADED ? ladder.length - 1 : Math.min(ladder.length - 1, here + 2);
      while (to < lowest && cost * work(ladder[to]) / work(step) > roomIn(ladder[to])) to++;
      before = { room, from: here, gap };
      move(to, time);
      return;
    }
    if (!here) return;
    const up = ladder[here - 1], needs = cost * work(up) / work(step);
    if (climbs && !!up.steady === !!step.steady && needs < roomIn(up) * 0.75) { climbs--; move(here - 1, time); return; }
    if (step.steady && !tried && time - steadySince > 30000) { // the computer may only have been busy for a while: one try at full speed
      tried = true;
      const full = ladder.findLastIndex(({ steady }) => !steady);
      if (cost < ROOM.steady * 0.85) move(full, time); // a chip with little to do runs slower, so its time says little here
    }
  }

  return {
    stats,
    get step() { return now(); },
    get steady() { return !!now().steady; },
    get spared() { return now().spared; },
    get size() { return now().size; },
    get level() { return `${room} ${at[room]}`; },
    enter(name) { room = name; before = null; clear(performance.now()); },
    /** True when it is too early for the next picture. */
    early: (time, last) => !!now().steady && time - last < GAP,
    /** Before a picture is drawn: `calm` is false while things load or the scene has only just begun. */
    before(time, gap, calm, hurry) {
      if (off()) return;
      if (!calm) { clear(time); return; }
      count++;
      if (count > 3) gaps.push(gap); // the first ones after a change still pay for it
      if (gaps.length >= 12 && time - checked > (hurry ? SHORT : WINDOW)) check(time);
    },
    /** After it is drawn. */
    after(from) { if (!off() && count > 3 && count % 7 === 0) timeIt(from); },
  };
}
