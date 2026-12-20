/* The cinema. Pick a film tin: the curtain closes, the roll is changed, and the curtain opens on another series. */
import { buildSeats } from './cinema-seats.js';
import { createScreen, holdOf, STOPS } from './cinema-screen.js';
import { createSoundtrack } from './cinema-soundtrack.js';
import { createKnob, createLever, createVolume } from './console.js';
import { createMachineSwitch } from './machine-switch.js';
import { drawProjector } from './projector-drawing.js';
import { REELS } from './reels.js';
import { sound } from './sound.js';
import { createSunSwitch } from './sun-switch.js';
import { visit } from './visit.js';
import { whileVisible } from './while-visible.js';

const CLOSES = 900; // the curtain, in milliseconds, as in css/cinema.css
const SHAPE = 0.8; // width of the screen for its height
const PACE = 0.5;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

const house = document.querySelector('.house');
const canvas = house.querySelector('.house__picture');

/* ---------- the room ---------- */

/** Hanging velvet: folds of different widths, lit from the front. */
function drawVelvet() {
  const velvet = Object.assign(document.createElement('canvas'), { width: 960, height: 4 });
  const context = velvet.getContext('2d');
  for (let x = 0; x < velvet.width; x++) {
    const wave = Math.sin(x * 0.11 + 1.6 * Math.sin(x * 0.019)) * 0.6 + Math.sin(x * 0.041 + 2) * 0.3 + Math.sin(x * 0.23) * 0.1;
    const light = Math.max(0, 0.5 + wave * 0.5) ** 1.5;
    context.fillStyle = `rgb(${24 + 138 * light}, ${7 + 46 * light}, ${1 + 10 * light})`;
    context.fillRect(x, 0, 1, velvet.height);
  }
  return `url(${velvet.toDataURL()})`;
}
house.style.setProperty('--velvet', drawVelvet());
buildSeats(house.querySelector('.seats'));
house.querySelector('.seats').insertAdjacentHTML('afterend', drawProjector('back'));
const machineSwitch = createMachineSwitch();
house.append(machineSwitch.element);

new ResizeObserver(() => {
  const { clientWidth: width, clientHeight: height } = house;
  const room = getComputedStyle(house);
  const free = height - parseFloat(room.getPropertyValue('--above')) - parseFloat(room.getPropertyValue('--below'));
  const tall = Math.round(Math.min(free, (width - 48) / SHAPE) / 2) * 2;
  house.style.setProperty('--tall', `${tall}px`);
  // Open, each curtain still hangs a little over the dark frame of the screen.
  house.style.setProperty('--open', Math.max(0.04, (width / 2 - (tall * SHAPE) / 2 - Math.min(40, width * 0.02)) / (width * 0.51)));
}).observe(house);

/* ---------- the film ---------- */

const screen = createScreen(canvas, { onPhoto: ({ light }) => house.style.setProperty('--light', light) });
const soundtrack = createSoundtrack(machineSwitch);
const reels = () => [...house.querySelectorAll('.projector__reel')].flatMap((reel) => reel.getAnimations());
whileVisible(canvas, (seconds) => {
  screen.step(seconds);
  const [speed, moving] = screen.motion();
  soundtrack.run(speed, moving);
  reels().forEach((turn) => { turn.playbackRate = moving ? 0.4 + speed * 1.6 : 0; });
});

/* ---------- the console ---------- */

const speed = createKnob({
  name: 'Speed', value: still ? 0 : PACE, onChange: screen.setPace,
  say: (pace) => (pace > STOPS ? `${Math.round(holdOf(pace))} s a photo` : 'Stopped'),
});
const music = createVolume({ name: 'Music', value: 0.6, keptAs: 'music', onChange: soundtrack.setMusic });
const colour = createLever({ name: 'Real colour', on: false, onChange: (on) => screen.setFilmLook(!on) });
// The second lever answers the first: up, everything can be heard.
const heard = createLever({ name: 'Sound', on: !sound.isMuted(), onChange: (on, byHand) => { if (byHand) sound.setMuted(!on); } });
sound.listen(() => heard.set(!sound.isMuted()));
const [left, right] = document.querySelectorAll('.desk__side');
left.append(colour.element, speed.element);
right.append(music.element, heard.element);

/* ---------- the rolls ---------- */

let showing = null;
const tins = REELS.map(({ id, name, photos }) => {
  const tin = Object.assign(document.createElement('button'), { type: 'button', className: 'tin', innerHTML: `<span class="tin__can"><img src="assets/thumbs/${photos[Math.min(3, photos.length - 1)]}" alt="" draggable="false"></span>${name}` });
  tin.addEventListener('click', () => putOn(id));
  return { id, tin };
});
document.querySelector('.tins').append(...tins.map(({ tin }) => tin));

async function putOn(id) {
  if (id === showing) return;
  const first = !showing;
  showing = id;
  const { name } = REELS.find((reel) => reel.id === id);
  tins.forEach(({ id: other, tin }) => tin.setAttribute('aria-pressed', String(other === id)));
  canvas.setAttribute('aria-label', `${name}, photographs`);
  history.replaceState(history.state, '', `?reel=${id}`);
  house.classList.remove('is-open');
  if (!first && !still) await wait(CLOSES);
  if (showing !== id) return;
  soundtrack.setSeries(id);
  await Promise.all([screen.show(id), still ? null : wait(400)]);
  if (showing === id) house.classList.add('is-open');
}
const asked = new URLSearchParams(location.search).get('reel');
putOn(REELS.some(({ id }) => id === asked) ? asked : REELS[0].id);

/* ---------- photographs by hand, and the way out ---------- */

let from = null;
canvas.addEventListener('pointerdown', (event) => { from = event.clientX; });
canvas.addEventListener('pointerup', (event) => {
  if (from !== null) screen.turn(event.clientX - from > 32 ? -1 : 1); // a swipe to the right goes back
  from = null;
});

/** Back to the page the visitor came from; without one, home. */
function leave() {
  if (visit.get('cinema-from') && history.length > 1) history.back();
  else location.href = 'index.html';
}
document.querySelector('.cinema__back').addEventListener('click', leave);
document.querySelector('.cinema__tools').prepend(createSunSwitch({ deep: false, where: () => `alt/index.html?at=cinema&light=${showing}` }));

let paceBefore = PACE;
window.addEventListener('keydown', (event) => {
  if (event.defaultPrevented) return;
  if (event.key === 'Escape') leave();
  if (event.key === 'ArrowRight') screen.turn(1);
  if (event.key === 'ArrowLeft') screen.turn(-1);
  if (event.key === ' ' && !event.target.closest('a, button')) { // stops the film and starts it again
    event.preventDefault();
    if (speed.value() > STOPS) paceBefore = speed.value();
    speed.set(speed.value() > STOPS ? 0 : paceBefore);
  }
});
