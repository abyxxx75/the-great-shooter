/* "View in full resolution": the whole site as sharp as the screen can show it, with every effect and the largest photographs.
   Without it the site saves work where a screen has very many points, the internet is slow or the computer is weak.
   The choice is kept on this device, and it counts for the 2D and the 3D site. */
const KEY = 'great-shooter-resolution';
const listeners = new Set();
const read = () => { try { return localStorage.getItem(KEY) === 'full'; } catch { return false; } };
let full = read();

export const fullResolution = () => full;
/** How many points of the screen one point of the page gets: `limit` at most, unless everything is shown in full. */
export const sharpest = (limit) => (full ? devicePixelRatio || 1 : Math.min(limit, devicePixelRatio || 1));
/** Calls `answer` after every change of the choice. */
export const onResolution = (answer) => { listeners.add(answer); };
/** Calls `fit` when `element` changes its size, and when the choice changes. */
export function keepFitted(element, fit) { new ResizeObserver(fit).observe(element); onResolution(fit); }

function take(on) { if (on === full) return; full = on; listeners.forEach((answer) => answer(on)); }
// the choice may change in another tab, or on the page that you come back from
addEventListener('storage', ({ key }) => { if (key === KEY || key === null) take(read()); });
addEventListener('pageshow', ({ persisted }) => { if (persisted) take(read()); });

export function createResolutionButton() {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'gd-button gd-glass full-resolution' });
  const show = () => { button.textContent = full ? 'View in optimized resolution' : 'View in full resolution'; };
  button.addEventListener('click', () => {
    const on = !full;
    try { if (on) localStorage.setItem(KEY, 'full'); else localStorage.removeItem(KEY); } catch { /* private window: it counts for this page */ }
    take(on);
  });
  onResolution(show);
  show();
  return button;
}
