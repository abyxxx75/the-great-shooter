/* Lets the film run slowly by itself, backwards or forwards. It eases in and out,
   waits while a hand is on the film, and carries on from wherever the visitor leaves it. */
const SPEED = 160; // pixels a second with the knob all the way up; half way it is a quarter of that
const WAIT = 800; // how long it rests after a visitor moves the film
const icon = (path, name) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="${name}"><path d="${path}"/></svg>`;
const BACK = icon('M17.6 5.4v13.2c0 .9-1 1.4-1.7.9L6.2 12.9a1.1 1.1 0 0 1 0-1.8l9.7-6.6c.7-.5 1.7 0 1.7.9Z', 'is-off');
const FORWARD = icon('M6.4 5.4v13.2c0 .9 1 1.4 1.7.9l9.7-6.6a1.1 1.1 0 0 0 0-1.8L8.1 4.5c-.7-.5-1.7 0-1.7.9Z', 'is-off');
const PAUSE = icon('M7.5 5A1.5 1.5 0 0 1 9 6.5v11a1.5 1.5 0 0 1-3 0v-11A1.5 1.5 0 0 1 7.5 5Zm9 0A1.5 1.5 0 0 1 18 6.5v11a1.5 1.5 0 0 1-3 0v-11A1.5 1.5 0 0 1 16.5 5Z', 'is-on');

/** `onPlay(direction)` is called when the film starts or stops: -1, 0 or 1. `moveTo(x)` places the film at an exact position; `moveTo(null)` gives it back to the page's own scroll. */
export function createFilmPlayer({ holder, viewport, getState, moveTo, onPlay }) {
  let direction = 0;
  let pace = 0;
  let velocity = 0;
  let x = null; // the exact position while the player holds the film
  let held = false;
  let restUntil = 0;
  let frame = 0;
  let last = 0;

  const buttons = [[-1, 'Play backwards', BACK], [1, 'Play forwards', FORWARD]].map(([way, label, art]) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'tool tool--play', title: label, innerHTML: art + PAUSE });
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      play(direction === way ? 0 : way);
    });
    return [way, button];
  });
  holder.prepend(buttons[0][1]);
  holder.append(buttons[1][1]);

  function play(next) {
    if (next) {
      // At the end of the film, playing on starts again from the other end.
      const { x: here, travel } = getState();
      if (next > 0 ? here >= travel - 1 : here <= 1) { x = next > 0 ? 0 : travel; moveTo(x); }
    }
    restUntil = 0;
    setDirection(next);
  }
  function setDirection(next) {
    if (direction !== next) onPlay(next);
    direction = next;
    buttons.forEach(([way, button]) => button.setAttribute('aria-pressed', String(direction === way)));
    if (!frame && direction) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  function letGo() {
    velocity = 0;
    if (x === null) return;
    x = null;
    moveTo(null);
  }
  function rest() {
    restUntil = performance.now() + WAIT;
    letGo();
  }
  function tick(now) {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    const { x: here, travel, scrolled } = getState();
    if (x !== null && Math.abs(scrolled - x) > 2) rest(); // the visitor scrolled
    else if (scrolled < -2 || scrolled > travel + 2) { letGo(); setDirection(0); } // they left the gallery
    else {
      const target = held || now < restUntil ? 0 : direction * pace ** 2 * SPEED;
      velocity += (target - velocity) * Math.min(1, seconds * 2.4);
      if (!target && Math.abs(velocity) < 1) letGo();
      else {
        x = Math.max(0, Math.min(travel, (x ?? here) + velocity * seconds));
        moveTo(x);
        if (x === (velocity > 0 ? travel : 0)) { letGo(); setDirection(0); }
      }
    }
    frame = direction || velocity ? requestAnimationFrame(tick) : 0;
  }

  viewport.addEventListener('pointerdown', () => { held = true; });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, () => {
      if (!held) return;
      held = false;
      restUntil = performance.now() + WAIT / 2;
    });
  }
  window.addEventListener('wheel', () => { if (direction) rest(); }, { passive: true });
  return {
    rest() { if (direction || velocity) rest(); },
    /** From 0 to 1. By hand it also starts the film and stops it. */
    setPace(next, byHand) {
      pace = next;
      if (byHand && !pace !== !direction) play(pace ? 1 : 0);
    },
  };
}
