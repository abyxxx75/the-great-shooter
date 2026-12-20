/* What the controls on the back of the camera do to the lake on its screen (see back.js for how they look, grips.js for the
   hand on them). `value` is where a control stands now and `goal` where the hand wants it; nothing here draws. */
import { M, clamp, mix, normal, smooth, sub, add, times } from './gl.js';
import { SCREEN, TILT, TIME, ZOOM } from './back.js';
import { HOUSE } from './house.js';

const SPEED = [0, 0.25, 1, 4, 10, 26]; // how fast the lake lives at each exposure time
const FRESH = [1, 1, 1, 0.3, 0.11, 0.04]; // how much of a picture is new: the less, the longer it was exposed
const LENGTHS = ZOOM.stops.map((stop) => Math.log(+stop));
const between = (list, value) => { const i = clamp(Math.floor(value), 0, list.length - 2); return mix(list[i], list[i + 1], clamp(value - i)); };
const PIVOT = 0.6;
const PRESS = 0.16; // seconds a key is down at least

/** A ring or a wheel with engraved stops. */
function createStops({ stops, rest }) {
  const last = stops.length - 1;
  const self = {
    last, value: rest, goal: rest, held: false, near: false, warm: 0, said: 0, // `said`: how long the screen still writes the value
    set(value) { self.goal = clamp(value, 0, last); },
    nudge(by) { self.set(Math.round(self.goal) + by); },
    step(seconds, quick) {
      const before = self.value;
      self.value += (self.goal - self.value) * quick(self.held ? 24 : 9);
      const went = Math.abs(self.value - before);
      self.said = went > 0.0005 ? 1.4 : Math.max(0, self.said - seconds);
      self.warm += ((self.held || self.near ? 1 : 0) - self.warm) * quick(10);
      return went;
    },
  };
  return self;
}

export function createPlay() {
  const zoom = createStops(ZOOM), time = createStops(TIME);
  const millimetres = (value) => Math.exp(between(LENGTHS, value));
  const self = {
    zoom, time,
    screen: { held: false, side: 0, sideGoal: 0, nod: 0, nodGoal: 0, out: 0, swing: M.one() }, // to the right and down, as you see it
    keys: [0, 1].map(() => ({ deep: 0, lit: 0, stay: 0, held: false, near: false })), // `stay`: how long it still has to be down
    restless: 0, // 1 while the picture moves: then a long exposure begins anew
    /** `free` goes to 0 in a flight: then the lake is seen as it is. */
    step(seconds, free, still) {
      const quick = (k) => (still ? 1 : 1 - Math.exp(-seconds * k)), { screen } = self, before = [screen.side, screen.nod];
      let went = zoom.step(seconds, quick);
      time.step(seconds, quick);
      screen.side += (screen.sideGoal - screen.side) * quick(screen.held ? 20 : 7);
      screen.nod += (screen.nodGoal - screen.nod) * quick(screen.held ? 20 : 7);
      went += Math.abs(screen.side - before[0]) + Math.abs(screen.nod - before[1]);
      self.restless = Math.max(self.restless * Math.exp(-seconds * 5), smooth(0.0003, 0.004, went));
      for (const key of self.keys) { // however short the press, it goes all the way down and lights up
        const down = key.held || key.stay > 0;
        key.stay = Math.max(0, key.stay - seconds);
        key.deep += ((down ? 1 : key.near ? 0.16 : 0) - key.deep) * quick(down ? 46 : 14);
        key.lit += ((down ? 1 : 0) - key.lit) * quick(down ? 46 : 5);
      }
      const side = screen.side * free, nod = screen.nod * free, most = Math.max(Math.abs(side), Math.abs(nod));
      screen.out = most < 0.001 ? 0 : Math.abs(Math.sin(side)) * 1.36 + Math.abs(Math.sin(nod)) * 0.83 + 0.12 * smooth(0, 0.08, most);
      screen.swing = screen.out ? M.all(M.move(0, SCREEN.y, -PIVOT - screen.out), M.turnY(side), M.turnX(-nod), M.move(0, -SCREEN.y, PIVOT)) : M.one();
    },
    press(key) { key.stay = PRESS; },
    speed: () => (time.value < 0.03 ? 0 : between(SPEED, time.value)),
    fresh: () => mix(between(FRESH, time.value), 1, self.restless),
    /** How the lake is seen: where you look, and how wide. The nearer you are, the calmer the screen looks round. */
    look({ eye, to }, tan, free) {
      const near = (millimetres(zoom.value) / 24) ** free, k = smooth(1, 3.4, near), calm = near ** -0.55 * free;
      const way = normal(sub(to, eye)), house = normal(sub([HOUSE.x, 4.1, HOUSE.z], eye)), at = normal([0, 1, 2].map((i) => mix(way[i], house[i], k)));
      const a = -self.screen.side * 1.5 * calm, up = self.screen.nod * 1.1 * calm, c = Math.cos(a), s = Math.sin(a);
      return { eye, to: add(eye, times([at[0] * c - at[2] * s, at[1] + Math.tan(up), at[0] * s + at[2] * c], 20)), tan: tan / near };
    },
    /** What the screen writes while you turn something. */
    text: () => (zoom.said > time.said ? `${Math.round(millimetres(zoom.value))} mm` : time.said ? `${TIME.stops[Math.round(time.value)]} s` : ''),
    /** In words, for a screen reader. */
    spoken: {
      zoom: () => `${Math.round(millimetres(zoom.goal))} millimetres`,
      time: () => (time.goal < 0.5 ? 'A thousandth of a second, the lake stands still' : `${TIME.stops[Math.round(time.goal)]} second${time.goal > 4.5 ? 's' : ''}`),
      screen: ({ sideGoal, nodGoal } = self.screen) => [sideGoal > 0.05 ? 'left' : sideGoal < -0.05 ? 'right' : '', nodGoal > 0.05 ? 'up' : nodGoal < -0.05 ? 'down' : ''].filter(Boolean).join(' and ') || 'Straight',
    },
    tilt(side, nod) { self.screen.sideGoal = clamp(side, -TILT.most, TILT.most); self.screen.nodGoal = clamp(nod, -TILT.most * 0.8, TILT.most * 0.8); },
  };
  return self;
}
