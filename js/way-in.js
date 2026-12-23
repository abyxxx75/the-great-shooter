/* The way into the cinema, the same from the home page and from every gallery: light from a lens fills the screen, the
   room goes dark, and the cinema opens. It opens inside this page, in a frame over it. A browser lets a new page play
   sound only after another touch, but this page has just been clicked: the cinema plays through its sound engine, so film
   and sound start by themselves. The address and Back work as if it were a page, and it is one: cinema.html. */
import { sound } from './sound.js';
import { visit } from './visit.js';

const CURVE = 'cubic-bezier(.65,0,.35,1)';
const still = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
let light = null;
let room = null; // the open cinema

function open(href) {
  const frame = Object.assign(document.createElement('iframe'), { className: 'cinema-frame', src: href, title: 'Cinema' });
  const behind = [...document.body.children].filter((part) => !part.inert);
  const long = behind.filter((part) => part.matches('main, footer'));
  long.forEach((part) => { part.style.height = `${part.getBoundingClientRect().height}px`; }); // so the page keeps its place
  behind.forEach((part) => { part.inert = true; });
  sound.hush(true);
  visit.set('cinema-seen', true);
  document.body.append(frame);
  let ready;
  room = { frame, behind, long, title: document.title, shown: new Promise((resolve) => { ready = resolve; }), ready: () => { ready(); } };
  frame.addEventListener('load', ready);
  room.shown.then(() => { if (room?.frame === frame) { root.classList.add('has-cinema'); frame.focus(); } });
}
function close() {
  const { frame, behind, long, title } = room;
  room = null;
  root.classList.remove('has-cinema');
  long.forEach((part) => { part.style.height = ''; });
  behind.forEach((part) => { part.inert = false; });
  document.title = title;
  sound.hush(false);
  const gone = () => frame.remove();
  if (still.matches) gone();
  else frame.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: CURVE, fill: 'both' }).finished.then(gone, gone);
}

/** What the cinema in the frame may ask of this page (`host` in js/visit.js). */
window.tgsCinema = {
  engine: sound.lend,
  ready: () => room?.ready(),
  leave: () => history.back(),
  /** Another roll: the address of this page follows. */
  changed(href, title) { history.replaceState(history.state, '', href); document.title = title; },
};

/** `lens` is what the light comes out of. */
export async function enterCinema(lens, href) {
  if (light || room) return;
  sound.wake(); // within the click
  const box = lens.getBoundingClientRect();
  if (!still.matches) {
    const at = `${box.left + box.width / 2}px ${box.top + box.height / 2}px`;
    light = Object.assign(document.createElement('div'), { className: 'way-in' });
    light.style.background = `radial-gradient(circle at ${at}, #fffaf0, #ffe2b0 30%, #ffb054 70%, #ed8000)`;
    document.body.append(light);
    await light.animate([{ clipPath: `circle(0 at ${at})` }, { clipPath: `circle(150vmax at ${at})` }], { duration: 640, easing: CURVE, fill: 'both' }).finished;
  }
  history.pushState({ cinema: true }, '', href);
  open(href);
  if (!light) return;
  const { shown } = room;
  await light.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(0)' }], { duration: 480, easing: CURVE, fill: 'both' }).finished;
  await shown;
  await light?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: CURVE, fill: 'both' }).finished;
  light?.remove();
  light = null;
}
window.addEventListener('popstate', () => {
  if (history.state?.cinema) { if (!room) open(location.href); } else if (room) { light?.remove(); light = null; close(); }
});
