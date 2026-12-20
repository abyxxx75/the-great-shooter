/* Two ways of looking on the page of the camera. Near: you stand before it, and a drag turns it. Stepped back: you stand in
   the room, the camera is whole and small on its table, and a drag turns your head. Two fingers, the wheel and the keys
   plus and minus lead from one to the other. This file knows where you stand and which way you look; main.js draws it. */
import { clamp, mix, smooth } from './gl.js';

const STANDS = { // where you stand after the step back: how high, how far, how wide you see, and how far down you look
  tall: { y: 7.6, z: 29, tan: 0.47, nod: -0.07 },
  wide: { y: 7.6, z: 29, tan: 0.34, nod: -0.13 },
};
const SEEN = { darkroom: [-0.7, 0.68], studio: [-0.66, 0.72] }; // how far to each side there is something to see, as angles
const NODS = [-0.22, 0.2];
const SPREAD = Math.log(2.4); // so far the fingers go for the whole way

export function createStep({ main, ready, still, free }) {
  let value = 0, goal = 0, speed = 0, held = false; // 0 is near, 1 is back in the room
  let room = 'darkroom', aspect = 1, tan = 0.4;
  const gaze = { x: 0, y: 0, gx: 0, gy: 0, held: false };

  /* ---------- how far you may look round ---------- */
  const limits = () => { const half = Math.atan(tan * aspect), [left, right] = SEEN[room]; return [Math.min(0, left + half), Math.max(0, right - half)]; };
  /** Past the end the hand pulls on rubber. */
  const rubber = (v, [low, high]) => (v < low ? low + (v - low) * 0.22 : v > high ? high + (v - high) * 0.22 : v);

  const self = {
    get value() { return value; },
    get away() { return goal > 0.5; },
    /** The room only listens as a room when you stand in it. */
    get inRoom() { return value > 0.5 && goal > 0.5; },
    get gaze() { return [gaze.x * value, gaze.y * value]; },
    go(away) {
      goal = away ? 1 : 0; held = false;
      if (still()) { value = goal; speed = 0; }
    },
    reset() { value = goal = speed = 0; Object.assign(gaze, { x: 0, y: 0, gx: 0, gy: 0, held: false }); },
    /** The hand or the wheel moves you by a part of the way; `rest` lets go, and you come to one of the two places. */
    by(part, from = goal) { held = true; goal = clamp(from + part); if (still()) value = goal; },
    rest(from) { const went = goal - from; self.go(Math.abs(went) > 0.16 ? went > 0 : from > 0.5); },

    /* ---------- looking round ---------- */
    held: () => ({ x: gaze.gx, y: gaze.gy }),
    grab() { gaze.held = true; return { x: gaze.gx, y: gaze.gy }; },
    /** The room follows the hand: `dx` and `dy` are parts of the width and height of the page. */
    look(from, dx, dy) {
      const pace = aspect < 0.8 ? 1.5 : 1.1;
      gaze.gx = rubber(from.x - dx * 2 * Math.atan(tan * aspect) * pace, limits());
      gaze.gy = rubber(from.y + dy * 2 * Math.atan(tan) * pace, NODS);
    },
    letGo(swing = 0) { gaze.held = false; gaze.gx = clamp(gaze.gx + swing, ...limits()); gaze.gy = clamp(gaze.gy, ...NODS); },
    turn(across, up) { self.towards(gaze.gx + across * 0.17, gaze.gy + up * 0.08); },
    towards(x, y) { gaze.gx = clamp(x, ...limits()); gaze.gy = clamp(y, ...NODS); if (still()) { gaze.x = gaze.gx; gaze.y = gaze.gy; } },
    /** Which way to look so that a place of the room comes to the middle. */
    facing([x, y, z]) { const at = STANDS[aspect < 0.8 ? 'tall' : 'wide']; return [Math.atan2(x, at.z - z), Math.atan2(y - at.y, Math.hypot(x, at.z - z)) - at.nod]; },

    step(seconds, id, aspect_) {
      if (id && SEEN[id] && id !== room) { room = id; self.letGo(); }
      aspect = aspect_;
      if (still()) { value = goal; speed = 0; gaze.x = gaze.gx; gaze.y = gaze.gy; return; }
      // a spring without a swing: it starts softly and arrives softly, and follows a hand closely
      const pull = held ? 260 : 26, bits = Math.max(1, Math.ceil(seconds / 0.008)), bit = seconds / bits;
      for (let i = 0; i < bits; i++) { speed += ((goal - value) * pull - speed * 2 * Math.sqrt(pull)) * bit; value += speed * bit; }
      if (!held && Math.abs(goal - value) < 0.0008 && Math.abs(speed) < 0.002) { value = goal; speed = 0; }
      const k = 1 - Math.exp(-seconds * (gaze.held ? 24 : 5));
      gaze.x += (gaze.gx - gaze.x) * k; gaze.y += (gaze.gy - gaze.y) * k;
      if (!goal && value < 0.02) gaze.gx = gaze.gy = 0; // before the camera the head is straight again
    },
    /** The place and the way you look, between the near one (`eye`, `to`) and the one back in the room. */
    view({ eye, to }, near) {
      const at = STANDS[aspect < 0.8 ? 'tall' : 'wide'], k = value;
      tan = mix(near, at.tan, smooth(0, 1, k));
      if (k < 0.0005) return { eye, to, tan };
      const z = eye[2] * (at.z / eye[2]) ** k, from = [eye[0] * (1 - k), mix(eye[1], at.y, k), z];
      const nod = mix(Math.atan2(to[1] - eye[1], eye[2] - to[2]), at.nod + gaze.y, k), yaw = gaze.x * k;
      return { eye: from, to: [from[0] + Math.sin(yaw) * Math.cos(nod), from[1] + Math.sin(nod), from[2] - Math.cos(yaw) * Math.cos(nod)], tan };
    },
  };

  /* ---------- two fingers ---------- */
  const fingers = new Map();
  let pinch = null, quiet = 0;
  const apart = () => { const [a, b] = [...fingers.values()]; return Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)); };
  addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    if (event.isPrimary) fingers.clear(); // whatever was left over
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, target: event.target });
    if (fingers.size < 2 || !ready()) return;
    event.stopPropagation(); event.preventDefault();
    if (fingers.size > 2 || pinch) return;
    // what the first finger has begun is called off: now both hold the room
    const [[id, first]] = fingers;
    pinch = { far: apart(), from: goal, id }; free(true);
    first.target.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, pointerType: 'touch', bubbles: true }));
  }, true);
  addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    finger.x = event.clientX; finger.y = event.clientY;
    if (!pinch) return;
    event.stopPropagation();
    self.by(Math.log(pinch.far / apart()) / SPREAD, pinch.from);
  }, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (event) => {
    if (!event.isTrusted && pinch && fingers.has(event.pointerId)) return; // our own calling off
    if (!fingers.delete(event.pointerId) || !pinch) return;
    event.stopPropagation();
    if (pinch.from !== null) { self.rest(pinch.from); pinch.from = null; }
    if (!fingers.size) { pinch = null; quiet = performance.now() + 400; free(false); }
  }, true);
  addEventListener('click', (event) => { if (event.detail && (pinch || performance.now() < quiet)) { event.stopPropagation(); event.preventDefault(); } }, true); // a finger of the two is no press

  /* ---------- the same on the trackpad of a Mac in Safari, which speaks of gestures ---------- */
  let gesture = null;
  addEventListener('gesturestart', (event) => { if (!ready()) return; event.preventDefault(); if (!fingers.size) gesture = { from: goal }; }, { passive: false });
  addEventListener('gesturechange', (event) => { if (!ready()) return; event.preventDefault(); if (gesture) self.by(-Math.log(event.scale) / SPREAD, gesture.from); }, { passive: false });
  addEventListener('gestureend', (event) => { if (!gesture) return; event.preventDefault(); self.rest(gesture.from); gesture = null; }, { passive: false });

  /* ---------- the wheel ---------- */
  let roll = null, rests = 0;
  /** Rolling towards you takes you back, rolling away brings you near. One notch is enough. */
  self.wheel = (event) => {
    const by = event.deltaY * (event.deltaMode ? 24 : 1) * (event.ctrlKey ? 5 : 1); // two fingers on a trackpad come as a wheel with the control key
    roll ??= { from: goal, sum: 0, done: false };
    if (!roll.done) {
      roll.sum += clamp(by, -160, 160) / 520; self.by(roll.sum, roll.from);
      if ((roll.from < 0.5 && goal >= 0.999) || (roll.from > 0.5 && goal <= 0.001)) { roll.done = true; self.go(goal > 0.5); }
    }
    clearTimeout(rests); rests = setTimeout(() => { if (!roll.done) self.rest(roll.from); roll = null; }, 170);
  };
  return self;
}
