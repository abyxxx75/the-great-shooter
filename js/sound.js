/* One sound switch for the whole site. Every sound plays through `out`, so muting it mutes everything. The choice lasts
   for the visit: nobody comes back to a silent site and wonders why. Browsers allow sound only after a click or a key,
   so the engine waits for the first, and until then the sound button honestly says that nothing can be heard.
   An iPhone can leave a page that comes back with an engine that says it runs and plays nothing. No page can notice that,
   so there a returning page gets a fresh engine at the first touch, and everything that plays is made again in it. */
import { host, onReturn, visit } from './visit.js';

const listeners = new Set();
const parts = new Set(); // everything that plays
const waiting = new Set(); // what starts as soon as sound is allowed
const isSafari = 'GestureEvent' in window;

let hushed = false; // something else has the word: the cinema that is open over this page
let muted = visit.get('muted') ?? false;
let audio = null;
let borrowed = null; // the outlet the cinema plays through
let out = null;
let lent = false; // the engine belongs to the page around this one
let worn = false; // the engine may be dead and not say so
let fresh = null; // the engine that takes its place as soon as it runs
let asked = null; // the last press, and where the engine's clock stood then

const isHeard = () => !muted && audio?.state === 'running';
function tell() {
  document.documentElement.classList.toggle('is-silent', !isHeard()); // the volume knobs go dim
  listeners.forEach((listener) => listener());
}
tell();
const level = () => (muted || hushed ? 0 : 1);

function build() {
  const Engine = window.AudioContext || window.webkitAudioContext;
  if (!Engine) return null;
  const loan = !audio && host?.engine(); // an engine that has been allowed already
  if (loan) { loan.audio.addEventListener('statechange', tell); loan.out.gain.value = level(); return loan; }
  const next = new Engine();
  next.addEventListener('statechange', tell);
  // Without this an iPhone with its ring switch on silent plays nothing at all.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* Older phones. */ }
  return { audio: next, out: outlet(next, level()) };
}
/** Everything that plays goes through here. */
function outlet(audio, value) {
  const out = audio.createGain();
  out.gain.value = value;
  const limit = audio.createDynamicsCompressor(); // catches the rare moment when everything peaks at once
  Object.entries({ threshold: -8, knee: 6, ratio: 12, attack: 0.003, release: 0.2 }).forEach(([name, value]) => { limit[name].value = value; });
  out.connect(limit).connect(audio.destination);
  return out;
}
function renew() {
  fresh ??= build();
  const next = fresh;
  next.audio.resume().then(() => {
    if (fresh !== next) return;
    const old = { audio, out, lent };
    old.out.gain.setTargetAtTime(0, old.audio.currentTime, 0.04);
    if (!old.lent) setTimeout(() => old.audio.close().catch(() => {}), 400);
    ({ audio, out, lent = false } = next);
    fresh = null;
    worn = false;
    asked = null;
    out.gain.value = level();
    parts.forEach((part) => part(audio, out));
    tell();
  }).catch(() => { /* Not allowed yet: the next press tries again. */ });
}
/** A second after a press the clock of a living engine has moved on. */
function isDead() {
  const before = asked;
  asked = { at: performance.now(), clock: audio.currentTime };
  return !!before && asked.at - before.at > 1000 && asked.clock === before.clock;
}
function start(event) {
  if (!waiting.size && !audio) return;
  if (!audio) ({ audio, out, lent = false } = build() ?? {});
  if (!audio) return;
  if (lent) tell(); // a lent engine runs already, so nothing else would say so
  if (audio.state !== 'running' && !document.hidden) audio.resume().catch(() => {});
  const isPress = event?.type === 'click' || event?.type === 'keydown';
  if ((isPress && isDead()) || (worn && (isPress || event?.type === 'touchend'))) renew();
  const next = [...waiting];
  waiting.clear();
  next.forEach((part) => part(audio, out));
}
for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) window.addEventListener(type, start, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (audio && !lent) (document.hidden ? audio.suspend() : audio.resume()).catch(() => {});
});

/** How loud a knob's value is. Ears hear steps, not sums: this way half a turn sounds like half. */
export const loudness = (value) => value ** 1.5;

export const sound = {
  isMuted: () => muted,
  setMuted(next) {
    muted = next;
    visit.set('muted', muted);
    if (out) out.gain.setTargetAtTime(level(), audio.currentTime, 0.05);
    tell();
  },
  /** Silences this page and its engine goes on, while the cinema that is open over it plays (js/way-in.js). */
  hush(next) {
    hushed = next;
    if (!next) { borrowed?.disconnect(); borrowed = null; }
    sound.setMuted(visit.get('muted') ?? muted); // the cinema may have changed it
  },
  /** An outlet of this page's engine, for the cinema. */
  lend() {
    if (!audio) return null;
    borrowed?.disconnect();
    borrowed = outlet(audio, 0);
    return { audio, out: borrowed, lent: true };
  },
  /** Within a click: from now on this page can play. */
  wake() { if (!audio) ({ audio, out, lent = false } = build() ?? {}); start(); },
  /** For a page that is all film and sound: tries without waiting for a click. Some browsers allow it. */
  tryNow: () => start(),
  /** Calls `part(audio, out)` now if the browser allows sound, otherwise at the next click or key. It is called again if
      the engine has to be made anew, and then builds everything in the new one. */
  whenAllowed(part) {
    parts.add(part);
    waiting.add(part);
    if (lent || host || audio?.state === 'running' || (navigator.userActivation?.hasBeenActive ?? true)) start();
  },
  listen(listener) { listeners.add(listener); },
};
onReturn(() => {
  const next = visit.get('muted') ?? false;
  if (next !== muted) sound.setMuted(next);
  if (!audio) return;
  audio.resume().catch(() => {});
  worn = isSafari;
});

const SPEAKER = '<path d="M4.4 9.4v5.2h3.2l4.6 3.8V5.6L7.6 9.4Z"/>';
const draw = (inside) => `<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">${inside}</svg>`;
const ON = draw(`${SPEAKER}<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.4a8 8 0 0 1 0 11.2"/>`);
const OFF = draw(`<g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${SPEAKER}<path d="m16.4 9.8 4.4 4.4m0-4.4-4.4 4.4"/></g>`);

/** How loud the projector runs in both cinemas: softly under the music, and by itself when the Music knob is off. */
export const PROJECTOR = loudness(0.6) * 0.72;
/** The speaker, with its waves or crossed out. */
export const speaker = (on) => (on ? ON : OFF);

/** The sound button: one press and you hear it, one press and you don't. In a gallery, `hasSound()` says whether anything
    there is turned up, and `wake()` turns it up. */
export function createSoundButton({ className, hasSound = () => true, wake = () => {} }) {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: `${className} gd-button gd-glass gd-button-icon` });
  button.setAttribute('aria-label', 'Sound');
  let on = null;
  let pressed = null; // what the button said when the finger went down: the same press may just have woken the sound
  function show() {
    const next = isHeard() && hasSound();
    if (next === on) return;
    on = next;
    button.innerHTML = speaker(on);
    button.title = on ? 'Mute' : 'Turn sound on';
    button.setAttribute('aria-pressed', String(on));
  }
  button.addEventListener('pointerdown', () => { pressed = on; });
  button.addEventListener('click', () => {
    const was = pressed ?? on;
    pressed = null;
    sound.setMuted(was);
    if (!was && !hasSound()) wake();
  });
  listeners.add(show);
  show();
  return { element: button, show };
}

/** The button beside the projector, in both cinemas: it silences that machine alone and leaves the music to its knob. */
export function createProjectorButton(onChange) {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'projector-sound gd-button gd-glass gd-button-icon' });
  let on = visit.get('projector') ?? true;
  let pressed = null; // as in the sound button above
  let shown = null;
  function show() {
    const next = isHeard() && on;
    if (next === shown) return;
    shown = next;
    button.innerHTML = speaker(shown);
    button.title = shown ? 'Mute projector' : 'Projector sound on';
    button.setAttribute('aria-label', button.title);
  }
  button.addEventListener('pointerdown', () => { pressed = shown; });
  button.addEventListener('click', () => {
    on = !(pressed ?? shown);
    pressed = null;
    visit.set('projector', on);
    if (on && muted) sound.setMuted(false);
    onChange(on);
    show();
  });
  listeners.add(show);
  onChange(on);
  show();
  return button;
}
