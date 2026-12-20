/* The menu. Small, it waits at the foot of the screen and its sun shows where you are. Opened, it is a real dial that you turn:
   six names, sixty degrees apart, and in its middle a button that takes you to the one that stands at the mark.
   A press on a name turns it to the mark and goes. How it looks is in dial-looks.js. */
import { createOrangeScaleButton } from '../../js/effects.js';
import { createSoundButton } from '../../js/sound.js';
import { createDialLooks } from './dial-looks.js';
import { clamp } from './gl.js';
import { PLACES } from './light.js';
import { makeButton } from './viewer.js';

export const STOPS = [...PLACES.map(({ id, name }) => ({ id, name })), { id: 'cinema', name: 'Cinema' }, { id: 'start', name: 'Start' }];
const STEP = 60; // degrees from one name to the next

export function createDial({ engine, cloth, solid, canvas, dock, dialog, onGo, onStep, still, sounds }) {
  /* ---------- small ---------- */
  const where = Object.assign(document.createElement('p'), { className: 'dock__where' });
  where.setAttribute('aria-live', 'polite');
  const row = Object.assign(document.createElement('div'), { className: 'dock__row' });
  const mini = Object.assign(document.createElement('button'), { type: 'button', className: 'mini', title: 'Go to', innerHTML: '<span class="mini__sun"></span>' });
  mini.setAttribute('aria-haspopup', 'dialog');
  const sun = mini.firstElementChild;
  const back = makeButton('back', 'Go back', () => onStep(-1));
  const on = makeButton('on', 'Go on', () => onStep(1));
  row.append(createSoundButton({ className: 'dock__sound' }).element, back, mini, on, createOrangeScaleButton());
  dock.append(where, row);

  /* ---------- large ---------- */
  const looks = createDialLooks(engine, cloth, solid, STOPS);
  const names = STOPS.map(({ name }, i) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'dial__name' });
    button.setAttribute('aria-label', name);
    button.addEventListener('click', () => { if (!moved) { turnTo(i); leaveWith = i; } });
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) turnTo(i); });
    return button;
  });
  const middle = Object.assign(document.createElement('button'), { type: 'button', className: 'dial__go', autofocus: true });
  middle.addEventListener('click', () => { if (!moved) leave(chosen()); });
  for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'pointerleave', 'keydown', 'keyup', 'blur']) middle.addEventListener(type, (event) => { held = type === 'pointerdown' || (type === 'keydown' && (event.key === ' ' || event.key === 'Enter')); });
  middle.addEventListener('pointerenter', () => { near = true; });
  middle.addEventListener('pointerleave', () => { near = false; });
  const shut = makeButton('shut', 'Close', () => close());
  shut.classList.add('dial__shut');
  dialog.replaceChildren(...names, middle, shut);

  let here = 'daybreak';
  let turn = 0, goal = 0, speed = 0; // in steps: 2 means that the third name stands at the mark
  let shown = 0, opening = 0, pressed = 0, glow = 0, time = 0;
  let held = false, near = false, moved = false, grip = null, leaveWith = null, said = -1;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const whole = (i) => ((Math.round(i) % 6) + 6) % 6;
  const chosen = () => whole(goal);
  const turnTo = (i) => { const from = Math.round(goal); goal = from + ((i - whole(from) + 9) % 6) - 3; if (still()) turn = goal; };

  function open() {
    dialog.showModal();
    middle.focus({ preventScroll: true }); // before it is set: a name that has the keys turns itself to the mark
    goal = turn = STOPS.findIndex(({ id }) => id === here); speed = 0; leaveWith = null; grip = null; moved = false;
    opening = 1;
    if (still()) shown = 1;
  }
  function close(after) {
    if (!dialog.open || !opening) return;
    opening = 0; leaveWith = null;
    setTimeout(() => { dialog.close(); mini.focus({ preventScroll: true }); after?.(); }, still() ? 0 : 300);
  }
  function leave(i) { if (!opening) return; sounds.press(); close(() => onGo(STOPS[i].id)); }
  mini.addEventListener('click', open);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });

  /* ---------- the hand ---------- */
  const angleOf = (event) => { const { x, y, squeeze } = looks.middle; return (Math.atan2((y - event.clientY) / squeeze, event.clientX - x) * 180) / Math.PI; };
  const wrap = (a) => ((a + 540) % 360) - 180;
  dialog.addEventListener('pointerdown', (event) => {
    if (event.button || event.target.closest('.dial__shut')) return;
    moved = false;
    grip = { id: event.pointerId, x: event.clientX, y: event.clientY, angle: angleOf(event), goal, sum: 0, trail: [] };
  });
  addEventListener('pointermove', (event) => {
    if (!dialog.open) return;
    if (event.pointerType === 'mouse') { lean.tx = (event.clientX / innerWidth) * 2 - 1; lean.ty = (event.clientY / innerHeight) * 2 - 1; }
    if (!grip || event.pointerId !== grip.id) return;
    if (!moved && Math.hypot(event.clientX - grip.x, event.clientY - grip.y) < 7) return;
    if (!moved) { moved = true; held = false; try { dialog.setPointerCapture(grip.id); } catch { /* It has already been let go. */ } dialog.classList.add('is-turning'); }
    const now = angleOf(event); // the dial goes round as far as the hand goes round it
    grip.sum += wrap(now - grip.angle); grip.angle = now;
    goal = grip.goal + grip.sum / STEP;
    grip.trail.push([performance.now(), goal]); if (grip.trail.length > 6) grip.trail.shift();
  });
  const letGo = (event) => {
    if (!grip || event.pointerId !== grip.id) return;
    const { trail } = grip; grip = null;
    dialog.classList.remove('is-turning');
    if (moved) { // it keeps a little of its swing and falls into the next stop
      const now = performance.now(), from = trail.find(([t]) => now - t < 120);
      goal = Math.round(goal + (from ? clamp(((goal - from[1]) / Math.max(30, now - from[0])) * 160, -2, 2) : 0));
      setTimeout(() => { moved = false; }, 0);
    } else if (event.target === dialog && !looks.has(event.clientX, event.clientY)) close();
  };
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, letGo);
  let rolled = 0;
  dialog.addEventListener('wheel', (event) => {
    event.preventDefault();
    rolled += (Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX) * (event.deltaMode ? 16 : 1);
    if (Math.abs(rolled) > 50) { goal = Math.round(goal) + Math.sign(rolled); rolled = 0; if (still()) turn = goal; }
  }, { passive: false });
  dialog.addEventListener('keydown', (event) => {
    const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!way) return;
    event.preventDefault(); event.stopPropagation();
    goal = Math.round(goal) + way; if (still()) turn = goal;
    middle.focus({ preventScroll: true });
  });

  let written = '';
  return {
    open: () => open(), close, looks,
    get isOpen() { return opening > 0 || shown > 0.01; },
    get shown() { return shown; },
    state: () => ({ turn, goal, chosen: STOPS[chosen()].id, shown }),
    /** One moment of the opened dial. */
    step(seconds) {
      if (!this.isOpen) return;
      time += seconds;
      shown = still() ? opening : clamp(shown + (opening ? seconds / 0.52 : -seconds / 0.28));
      const before = turn;
      if (still()) turn = goal;
      else if (grip && moved) { turn += (goal - turn) * (1 - Math.exp(-seconds * 18)); speed = seconds ? (turn - before) / seconds : 0; }
      else { const pull = 9, off = turn - goal, t = (speed + pull * off) * seconds, k = Math.exp(-pull * seconds); turn = goal + (off + t) * k; speed = (speed - pull * t) * k; if (Math.abs(turn - goal) < 0.001 && Math.abs(speed) < 0.01) { turn = goal; speed = 0; } }
      if (Math.floor(turn * 6 + 0.5) !== Math.floor(before * 6 + 0.5)) sounds.notch();
      if (whole(turn) !== whole(before)) sounds.tick();
      const i = chosen();
      if (said !== i) { said = i; middle.setAttribute('aria-label', `Go to ${STOPS[i].name}`); names.forEach((button, k) => { if (k === i) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current'); }); }
      if (leaveWith !== null && Math.abs(turn - goal) < 0.02) { const to = leaveWith; leaveWith = null; held = false; pressed = 1; leave(to); }
      const going = !opening && shown > 0.4;
      pressed += ((held || going ? 1 : near ? 0.16 : 0) - pressed) * Math.min(1, seconds * 18);
      const beat = (time % 1.8) / 1.8, rest = Math.abs(speed) < 0.3 && !grip;
      glow += ((held ? 1.4 : near ? 1 : !rest ? 0.1 : still() ? 0.6 : 0.16 + 0.74 * Math.sin(Math.min(1, beat / 0.7) * Math.PI) ** 2) - glow) * Math.min(1, seconds * 12);
      for (const axis of ['x', 'y']) lean[axis] += ((still() ? 0 : lean[`t${axis}`]) - lean[axis]) * Math.min(1, seconds * 4);
    },
    draw(light) {
      if (!this.isOpen) return;
      const spots = looks.draw(canvas, light, { turn, shown, pressed, glow, lean, time });
      spots.names.forEach(([x, y, w, h], i) => { const s = names[i].style; s.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px)`; s.width = `${w.toFixed(0)}px`; s.height = `${h.toFixed(0)}px`; });
      const [x, y, r] = spots.go, side = Math.max(52, r * 2);
      middle.style.transform = `translate(${(x - side / 2).toFixed(1)}px, ${(y - side / 2).toFixed(1)}px)`; middle.style.width = middle.style.height = `${side.toFixed(0)}px`;
      shut.style.top = `${Math.min(innerHeight - 64, looks.middle.y + looks.middle.below + 20).toFixed(0)}px`;
      shut.style.opacity = shown.toFixed(2);
    },
    show({ angle, place, text, first, last }) {
      here = place;
      const a = (angle * Math.PI) / 180;
      sun.style.transform = `translate(${(Math.cos(a) * 22.5).toFixed(1)}px, ${(-Math.sin(a) * 22.5).toFixed(1)}px)`;
      if (text === written) return;
      written = text;
      where.textContent = text;
      mini.setAttribute('aria-label', `Go to. You are here: ${text}`);
      back.disabled = first; on.disabled = last;
    },
  };
}
