/* The parts of the old console: knobs and a lever made of metal (styles in css/console.css). They turn by click, drag,
   wheel, arrow keys and touch, click like the real thing, and say what they are set to while they are in use. */
import { fetchSound, loadSound } from './recordings.js';
import { createSoundButton, sound } from './sound.js';
import { onReturn, visit } from './visit.js';

const SWEEP = 270; // degrees from one end of a knob to the other
const CLICKS = 10; // on the way
const TALKS = 900; // how long a knob keeps showing its value after the last touch, in milliseconds
const MIDDLE = 0.36; // of the knob's radius: the part that switches it off and on
const clamp = (value) => Math.max(0, Math.min(1, value));

/* What the metal sounds like, and how loud: a knob passing a line of its scale, a knob pressed off or on, a lever. */
const CLIPS = { tick: ['tick.wav', 0.2], press: ['click.wav', 0.36], lever: ['switch.wav', 0.44] };
const LATE = 0.2; // seconds: a click that comes after this is worse than none
/* They are fetched when a hand first moves, not while the page is still coming. */
const HAND = ['pointermove', 'pointerdown', 'keydown'];
function fetchClips() {
  for (const sign of HAND) removeEventListener(sign, fetchClips);
  for (const [file] of Object.values(CLIPS)) fetchSound(file).catch(() => {}); // tried again below
}
for (const sign of HAND) addEventListener(sign, fetchClips, { passive: true });
let player = null;
sound.whenAllowed((audio, out) => {
  const ready = Object.entries(CLIPS).map(([name, [file]]) => [name, loadSound(audio, file).catch(() => null)]);
  player = { audio, out, clips: Object.fromEntries(ready) };
});
async function click(name) {
  if (!player || sound.isMuted()) return;
  const { audio, out, clips } = player;
  const asked = audio.currentTime;
  const buffer = await clips[name];
  if (!buffer || audio.currentTime - asked > LATE) return;
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = buffer;
  gain.gain.value = CLIPS[name][1];
  source.connect(gain).connect(out);
  source.start();
}

function makeHolder(control, name) {
  const element = Object.assign(document.createElement('div'), { className: 'control', innerHTML: `${control}<span class="control__name" aria-hidden="true"></span>` });
  const label = element.lastElementChild;
  const part = element.firstElementChild;
  function rename(next) { name = next; label.textContent = next; part.setAttribute('aria-label', next); }
  rename(name);
  return { element, part, label, rename, name: () => name };
}

/** Click anywhere on the scale and the knob goes there; hold and it follows round. Its middle or its name switches it off
    and on again, back to where it was. A drag that starts in the middle goes up and down, as in music software.
    `say(value)` is what it shows while it is in use. `onChange(value, byHand)` hears every change. */
export function createKnob({ name, value, say = (v) => (v ? `${Math.round(v * 100)}%` : 'Off'), onChange }) {
  const holder = makeHolder('<div class="knob" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100"><span class="knob__ring"></span><span class="knob__skirt"></span><span class="knob__cap"></span><span class="knob__mark"></span></div>', name);
  const { element, part: knob, label } = holder;
  let last = value || 0.6; // where it goes when it is switched on again
  let quiet = 0;
  let over = false;
  function show(byHand) {
    knob.style.setProperty('--value', value);
    knob.setAttribute('aria-valuenow', Math.round(value * 100));
    knob.setAttribute('aria-valuetext', say(value));
    onChange(value, byHand);
    if (element.classList.contains('is-talking')) label.textContent = say(value);
  }
  function hush() {
    if (over || grip) return;
    label.textContent = holder.name();
    element.classList.remove('is-talking');
  }
  function talk() {
    label.textContent = say(value);
    element.classList.add('is-talking');
    clearTimeout(quiet);
    quiet = setTimeout(hush, TALKS);
  }
  function turn(next, pressed = false) {
    const before = Math.round(value * CLICKS);
    value = clamp(next);
    if (value < 0.015) value = 0;
    if (value) last = value;
    if (pressed) click('press');
    else if (Math.round(value * CLICKS) !== before) click('tick');
    show(true);
    talk();
  }
  const flip = () => turn(value ? 0 : last, true);

  /** Where a press is: how far from the middle, as a share of the knob, and the value the scale has there. */
  function spotOf(event) {
    const box = knob.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    return { far: Math.hypot(x, y) / (box.width / 2), value: clamp(Math.atan2(x, -y) / (Math.PI * 2) * (360 / SWEEP) + 0.5) };
  }
  let grip = null;
  knob.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    const { far, value: there } = spotOf(event);
    grip = { x: event.clientX, y: event.clientY, middle: far < MIDDLE, moved: false };
    knob.setPointerCapture(event.pointerId);
    knob.classList.add('is-held');
    if (!grip.middle) turn(Math.round(there * CLICKS) / CLICKS); // a click lands on a line of the scale
  });
  knob.addEventListener('pointermove', (event) => {
    if (!grip) return;
    const across = event.clientX - grip.x;
    const down = event.clientY - grip.y;
    if (!grip.moved && Math.hypot(across, down) < 4) return;
    grip.moved = true;
    knob.classList.add('is-turning');
    if (grip.middle) {
      grip.x = event.clientX;
      grip.y = event.clientY;
      turn(value + (across - down) / 140);
      return;
    }
    const { value: there } = spotOf(event);
    // Below the knob the scale has a gap: the knob waits at its end and does not jump across to the other.
    if (Math.abs(there - value) > 0.5 && (value > 0.8 || value < 0.2)) turn(Math.round(value));
    else turn(there);
  });
  function letGo(event) {
    if (!grip) return;
    const { middle, moved } = grip;
    grip = null;
    knob.classList.remove('is-held', 'is-turning');
    if (middle && !moved && event.type === 'pointerup') flip();
    else talk();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) knob.addEventListener(type, letGo);
  label.addEventListener('click', flip);
  element.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') { over = true; talk(); } });
  element.addEventListener('pointerleave', () => { over = false; clearTimeout(quiet); quiet = setTimeout(hush, 160); });
  // The wheel belongs to the page until the knob has been chosen.
  knob.addEventListener('wheel', (event) => {
    if (document.activeElement !== knob) return;
    event.preventDefault();
    turn(value - event.deltaY / 900);
  }, { passive: false });
  knob.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); flip(); return; }
    const move = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.2, PageDown: -0.2, Home: -1, End: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    turn(value + move);
  });
  show(false);
  return {
    element,
    rename: holder.rename,
    value: () => value,
    /** Another control changed it: the knob turns by itself, so the visitor sees what happened. */
    set(next) {
      if (next === value) return;
      value = next;
      if (value) last = value;
      show(false);
    },
  };
}

/** A knob for something that can be heard. Turning it by hand is a wish to hear it, so that also ends the mute.
    With `keptAs` the visit remembers what a hand has set, and the knob starts there on the next page, unless that is silence. */
export function createVolume({ name, value, keptAs, onChange }) {
  const knob = createKnob({ name, value: (keptAs && visit.get(keptAs)) || value, onChange(next, byHand) {
    if (byHand && next && sound.isMuted()) sound.setMuted(false);
    if (byHand && keptAs) visit.set(keptAs, next);
    onChange(next, byHand);
  } });
  knob.element.classList.add('control--volume');
  if (keptAs) onReturn(() => knob.set(visit.get(keptAs) ?? knob.value()));
  return knob;
}

/** A metal toggle with a pilot lamp above it: up is on, and the lamp is lit. */
export function createLever({ name, on, onChange }) {
  const { element, part: lever, label } = makeHolder('<button class="lever" type="button" role="switch"><span class="lever__lamp"></span><span class="lever__slot"></span><span class="lever__bat"></span></button>', name);
  const show = (byHand) => { lever.setAttribute('aria-checked', String(on)); onChange(on, byHand); };
  lever.addEventListener('click', () => {
    on = !on;
    if (!on) click('lever'); // before: this may be the lever that silences everything
    show(true);
    if (on) click('lever'); // after: or the one that ends the silence
  });
  label.addEventListener('click', () => lever.click());
  show(false);
  return {
    element,
    /** Another control changed it. */
    set(next) { if (next !== on) { on = next; lever.setAttribute('aria-checked', String(on)); } },
  };
}

/** The sound button on a console: one press silences everything, the projector too. Its name says what a press will do. */
export function createMute() {
  const { element: button } = createSoundButton({ className: 'mute' });
  const element = Object.assign(document.createElement('div'), { className: 'control' });
  const label = Object.assign(document.createElement('span'), { className: 'control__name' });
  label.setAttribute('aria-hidden', 'true');
  label.addEventListener('click', () => button.click());
  const show = () => { label.textContent = button.getAttribute('aria-pressed') === 'true' ? 'Mute' : 'Sound on'; };
  element.append(button, label);
  sound.listen(show);
  show();
  return { element };
}
