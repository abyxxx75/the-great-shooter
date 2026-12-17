/* Effects: the playful layer of the site. Every visit starts without it: plain photographs in their own colours, no
   weather and no controls. The switch in every footer brings it all out, with a console in the galleries where each
   part can be turned by itself. The choice lasts for the visit. */
const KEY = 'great-shooter-effects-visit';
const listeners = new Set();

/** `controls` is the switch in the footer, `weather` falls over the photographs, `hue` is the old film look. */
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

/** The main switch, for the corner of the footer. */
export function createEffectsSwitch() {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'effects-button', title: 'Effects', innerHTML: '<span></span>' });
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-label', 'Effects');
  const show = () => button.setAttribute('aria-checked', String(state.controls));
  button.addEventListener('click', () => { const on = !state.controls; change({ controls: on, weather: on, hue: on }); });
  listeners.add(show);
  show();
  return button;
}
