/* The way into the cinema, the same from the home page and from every gallery: light from a lens fills the screen, the
   room goes dark, and the cinema opens. */
import { visit } from './visit.js';

const CURVE = 'cubic-bezier(.65,0,.35,1)';
const still = matchMedia('(prefers-reduced-motion: reduce)');
let light = null;

/** `lens` is what the light comes out of. */
export async function enterCinema(lens, href) {
  if (light) return;
  visit.set('cinema-from', true); // so that Back in the cinema returns here
  if (still.matches) { location.href = href; return; }
  const box = lens.getBoundingClientRect();
  const at = `${box.left + box.width / 2}px ${box.top + box.height / 2}px`;
  light = Object.assign(document.createElement('div'), { className: 'way-in' });
  light.style.background = `radial-gradient(circle at ${at}, #fffaf0, #ffe2b0 30%, #ffb054 70%, #ed8000)`;
  document.body.append(light);
  await light.animate([{ clipPath: `circle(0 at ${at})` }, { clipPath: `circle(150vmax at ${at})` }], { duration: 800, easing: CURVE, fill: 'both' }).finished;
  await light.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(0)' }], { duration: 480, easing: CURVE, fill: 'both' }).finished;
  location.href = href;
}
// Coming back, some browsers show this page exactly as it was left: in the dark.
window.addEventListener('pageshow', () => { light?.remove(); light = null; });
