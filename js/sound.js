/* One sound switch for the whole site. Every sound plays through `out`, so muting it mutes everything. The choice lasts
   for the visit: nobody comes back to a silent site and wonders why. Browsers allow sound only after a click or a key,
   so the engine waits for the first, and until then the sound button honestly says that nothing can be heard.
   An iPhone can leave a page that comes back with an engine that says it runs and plays nothing. No page can notice that,
   so there a returning page gets a fresh engine at the first touch, and everything that plays is made again in it. */
import { onReturn, visit } from './visit.js';

const listeners = new Set();
const parts = new Set(); // everything that plays
const waiting = new Set(); // what starts as soon as sound is allowed
const isSafari = 'GestureEvent' in window;

let muted = visit.get('muted') ?? false;
let audio = null;
let out = null;
let worn = false; // the engine may be dead and not say so
let fresh = null; // the engine that takes its place as soon as it runs
let asked = null; // the last press, and where the engine's clock stood then

const isHeard = () => !muted && audio?.state === 'running';
function tell() {
  document.documentElement.classList.toggle('is-silent', !isHeard()); // the volume knobs go dim
  listeners.forEach((listener) => listener());
}
tell();

function build() {
  const Engine = window.AudioContext || window.webkitAudioContext;
  if (!Engine) return null;
  const audio = new Engine();
  audio.addEventListener('statechange', tell);
  // Without this an iPhone with its ring switch on silent plays nothing at all.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* Older phones. */ }
  const out = audio.createGain();
  out.gain.value = muted ? 0 : 1;
  const limit = audio.createDynamicsCompressor(); // catches the rare moment when everything peaks at once
  Object.entries({ threshold: -8, knee: 6, ratio: 12, attack: 0.003, release: 0.2 }).forEach(([name, value]) => { limit[name].value = value; });
  out.connect(limit).connect(audio.destination);
  return { audio, out };
}
function renew() {
  fresh ??= build();
  const next = fresh;
  next.audio.resume().then(() => {
    if (fresh !== next) return;
    const old = { audio, out };
    old.out.gain.setTargetAtTime(0, old.audio.currentTime, 0.04);
    setTimeout(() => old.audio.close().catch(() => {}), 400);
    ({ audio, out } = next);
    fresh = null;
    worn = false;
    asked = null;
    out.gain.value = muted ? 0 : 1;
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
  if (!audio) ({ audio, out } = build() ?? {});
  if (!audio) return;
  if (audio.state !== 'running' && !document.hidden) audio.resume().catch(() => {});
  const isPress = event?.type === 'click' || event?.type === 'keydown';
  if ((isPress && isDead()) || (worn && (isPress || event?.type === 'touchend'))) renew();
  const next = [...waiting];
  waiting.clear();
  next.forEach((part) => part(audio, out));
}
for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) window.addEventListener(type, start, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (audio) (document.hidden ? audio.suspend() : audio.resume()).catch(() => {});
});

/** How loud a knob's value is. Ears hear steps, not sums: this way half a turn sounds like half. */
export const loudness = (value) => value ** 1.5;

export const sound = {
  isMuted: () => muted,
  setMuted(next) {
    muted = next;
    visit.set('muted', muted);
    if (out) out.gain.setTargetAtTime(muted ? 0 : 1, audio.currentTime, 0.05);
    tell();
  },
  /** Calls `part(audio, out)` now if the browser allows sound, otherwise at the next click or key. It is called again if
      the engine has to be made anew, and then builds everything in the new one. */
  whenAllowed(part) {
    parts.add(part);
    waiting.add(part);
    if (audio?.state === 'running' || (navigator.userActivation?.hasBeenActive ?? true)) start();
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

/** The projector runs softly under the music: a way out for the machine alone, in both cinemas. */
export function underMusic(audio, out) {
  const soft = audio.createGain();
  soft.gain.value = 0.36;
  soft.connect(out);
  return soft;
}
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
