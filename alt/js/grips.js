/* The hand on the back of the camera: invisible elements that lie over its ring, its wheel, its screen and its two keys, for
   the mouse, a finger, the arrow keys and a screen reader. What they move is in play.js, how it looks in back.js. */
import { clamp } from './gl.js';
import { KEYS, SCREEN, TILT, TIME, ZOOM } from './back.js';

/** `touchAt` tells where a finger meets a plane of the camera, `ready` whether the camera stands there, `unit` how many pixels
    one unit is, `press` goes into the lake, `choose` one gallery on or back, `tick` clicks one stop,
    `snap` one of the two keys, down or up. The elements go in before `before`. */
export function createGrips(play, { gate, before, touchAt, ready, dragged, unit, press, choose, tick, snap }) {
  const turn = (a) => ((a + 540) % 360) - 180;
  const { screen } = play;
  const stepsAt = { // how many stops lie between two places on a control
    zoom: (to, from) => turn(to - from) / ZOOM.step,
    time: (to, from) => (from - to) / ((TIME.step * Math.PI / 180) * TIME.radius),
  };
  const placeAt = {
    zoom(event) { const hit = touchAt(event, -ZOOM.z); return hit && (Math.atan2(hit[1] - ZOOM.y, -hit[0]) * 180) / Math.PI; },
    time(event) { const hit = touchAt(event, -TIME.front); return hit && -hit[0]; },
  };
  const mark = { zoom: () => 90, time: () => TIME.x }; // where the orange dot is

  function grip(name, label, { x, y, z, w, h }) {
    const element = Object.assign(document.createElement('div'), { className: `gate__play gate__play--${name}`, tabIndex: 0, hidden: true });
    element.setAttribute('role', 'slider'); element.setAttribute('aria-label', label);
    before.before(element);
    const part = play[name], tilts = name === 'screen';
    let pull = null, stop = null, rolled = 0;
    function say() {
      const all = tilts ? [-100, 100, Math.round((-screen.sideGoal / TILT.most) * 100)] : [0, part.last, +part.goal.toFixed(1)];
      ['min', 'max', 'now'].forEach((key, i) => element.setAttribute(`aria-value${key}`, all[i]));
      element.setAttribute('aria-valuetext', play.spoken[name]());
      const now = tilts ? (screen.sideGoal || screen.nodGoal ? 1 : 0) : Math.round(part.goal); // it clicks at each stop, and when the screen goes home
      if (stop !== null && now !== stop && (!tilts || !now)) { tick(); navigator.vibrate?.(4); }
      stop = now;
    }
    element.addEventListener('pointerdown', (event) => {
      if (event.button || pull || !ready()) return;
      pull = { id: event.pointerId, x: event.clientX, y: event.clientY, from: tilts ? null : placeAt[name](event), goal: part.goal, side: screen.side, nod: screen.nod, moved: false };
      part.held = true; element.setPointerCapture(event.pointerId); navigator.vibrate?.(6);
    });
    element.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pull?.id) return;
      const dx = event.clientX - pull.x, dy = event.clientY - pull.y;
      if (!pull.moved && Math.hypot(dx, dy) < 6) return;
      pull.moved = true;
      if (tilts) { const k = 1 / (unit() * 2.3); play.tilt(pull.side + dx * k, pull.nod + dy * k); say(); return; }
      const here = placeAt[name](event);
      if (here === null || pull.from === null) return;
      pull.goal += stepsAt[name](here, pull.from); pull.from = here; part.set(pull.goal); say();
    });
    function letGo(event) {
      if (event.pointerId !== pull?.id) return;
      const { moved, from } = pull;
      pull = null; part.held = false;
      if (tilts) {
        play.tilt(0, 0); // let go, and a spring takes it home
        if (!moved && event.type === 'pointerup') press();
      } else if (moved) { if (name === 'time') part.set(Math.round(part.goal)); } else if (event.type === 'pointerup') {
        // a plain press: to the number under the finger, or one further
        const off = from === null ? 1 : stepsAt[name](mark[name](), from), wanted = Math.round(part.goal + off);
        part.set(Math.abs(off) > 0.4 && wanted >= 0 && wanted <= part.last ? wanted : part.goal >= part.last ? 0 : Math.floor(part.goal) + 1);
      }
      say();
    }
    element.addEventListener('pointerup', letGo); element.addEventListener('pointercancel', letGo);
    const near = (on) => () => { part.near = on; };
    element.addEventListener('pointerenter', near(true)); element.addEventListener('pointerleave', near(false)); element.addEventListener('blur', near(false));
    element.addEventListener('focus', () => { if (element.matches(':focus-visible')) part.near = true; });
    element.addEventListener('keydown', (event) => {
      const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
      if (way && tilts) play.tilt(screen.sideGoal - way[0] * 0.15, screen.nodGoal + way[1] * 0.13);
      else if (way) part.nudge(way[0] || way[1]);
      else if (event.key === 'Home' && !tilts) part.set(0); else if (event.key === 'End' && !tilts) part.set(part.last); else return;
      event.preventDefault(); event.stopPropagation(); say();
    });
    if (tilts) {
      const home = () => { if (!part.held) { play.tilt(0, 0); say(); } };
      element.addEventListener('keyup', home); element.addEventListener('blur', home);
      element.setAttribute('aria-description', 'Hold an arrow key');
    } else element.addEventListener('wheel', (event) => {
      event.preventDefault(); event.stopPropagation();
      const by = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (name === 'zoom') part.set(part.goal - clamp(by, -80, 80) * 0.008);
      else { rolled += by; if (Math.abs(rolled) <= 60) return; part.nudge(-Math.sign(rolled)); rolled = 0; }
      say();
    }, { passive: false });
    say();
    return { element, say, box: [x - w, y - h, x + w, y + h, z] };
  }

  const keys = [-1, 1].map((way, i) => {
    const element = Object.assign(document.createElement('button'), { type: 'button', className: 'gate__way', hidden: true }), key = play.keys[i];
    let since = 0; // when it went down: it never comes up, to the eye or the ear, in the same moment
    const up = () => { if (!key.held) return; key.held = false; snap(false, Math.max(0, 0.11 - (performance.now() - since) / 1000)); };
    element.addEventListener('click', (event) => { if (dragged()) return; if (!event.detail) { play.press(key); snap(true); snap(false, 0.11); } choose(way); });
    element.addEventListener('pointerdown', (event) => { if (event.button) return; key.held = true; since = performance.now(); play.press(key); snap(true); navigator.vibrate?.(6); });
    for (const kind of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) element.addEventListener(kind, up);
    element.addEventListener('pointerenter', (event) => { key.near = event.pointerType === 'mouse'; }); element.addEventListener('pointerleave', () => { key.near = false; });
    before.before(element);
    return { element, way, box: [way * KEYS.x - KEYS.w / 2, KEYS.y - KEYS.h / 2, way * KEYS.x + KEYS.w / 2, KEYS.y + KEYS.h / 2, KEYS.z] };
  });
  const ring = ZOOM.outer + 0.04;
  const grips = [ // the screen lies under the others
    grip('screen', 'Look round with the screen', { x: 0, ...SCREEN }),
    grip('zoom', 'Zoom', { x: 0, y: ZOOM.y, z: ZOOM.z, w: ring, h: ring }),
    grip('time', 'Exposure time', { x: TIME.x, y: TIME.y, z: TIME.front, w: 0.33, h: TIME.half + 0.04 }),
  ];
  keys.forEach(({ element }) => before.before(element));
  const all = [...grips, ...keys];
  return {
    /** Lays everything over the camera again. `back` says whether its back can be reached, `lay` puts an element over a box
        seen from behind, `named` tells the gallery before or after. Gives true if the focus was on something that is gone now. */
    place(back, lay, named) {
      let lost = false;
      for (const { element, box } of all) {
        if (element.hidden === back) { lost ||= !back && element === document.activeElement; element.hidden = !back; }
        if (back) lay(element, box);
      }
      if (back) for (const key of keys) {
        const name = named(key.way);
        if (key.said !== name) { key.said = name; key.element.setAttribute('aria-label', `${key.way > 0 ? 'Next' : 'Previous'} gallery: ${name}`); }
      }
      return lost;
    },
    say() { grips.forEach((one) => one.say()); },
  };
}
