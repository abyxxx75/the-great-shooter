/* Effects: the playful layer of the site. Every visit starts without it: plain photographs in their own colours, no
   weather and no controls. Orange scale, in every footer, brings it all out, with a console in the galleries where each
   part can be turned by itself. The choice lasts for the visit. */
const KEY = 'great-shooter-effects-visit';
const listeners = new Set();

/** `controls` is Orange scale in the footer, `weather` falls over the photographs, `hue` is the old film look. */
let state = { controls: false, weather: false, hue: false };
try { state = { ...state, ...JSON.parse(sessionStorage.getItem(KEY)) }; } catch { /* Everything starts off. */ }

const showControls = () => document.documentElement.classList.toggle('has-effects', state.controls);
showControls();
function change(next) {
  state = { ...state, ...next };
  try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* It still works for this page. */ }
  showControls();
  listeners.forEach((listener) => listener());
}

export const effects = {
  on: (name) => state[name],
  set: (name, on) => { if (state[name] !== on) change({ [name]: on }); },
  /** Calls back whenever the visitor switches something. */
  listen(listener) { listeners.add(listener); },
};

/** Orange scale, and everything that comes with it. */
export const setOrangeScale = (on) => change({ controls: on, weather: on, hue: on });

const HALF = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 2.4a5.6 5.6 0 0 1 0 11.2Z" fill="currentColor"/></svg>';

/** Orange scale, next to Back to top in every footer. It says what a press will do: orange while it waits, and once
    everything else has gone orange it takes the plain colour of the site and offers the regular colours back. */
export function createOrangeScaleButton() {
  const button = Object.assign(document.createElement('button'), { type: 'button' });
  const show = () => {
    const on = state.controls;
    button.className = `gd-button ${on ? 'gd-glass' : 'gd-button-main'} orange-scale`;
    button.innerHTML = `${HALF}${on ? 'Regular colour' : 'Orange scale'}`;
  };
  button.addEventListener('click', () => { setOrangeScale(!state.controls); });
  listeners.add(show);
  show();
  return button;
}
