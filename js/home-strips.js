/* The collections on the home page: one strip of film each, running past each other and pushed along by the scroll.
   With the effects on, the photographs are undeveloped orange negatives. The strip under the pointer shows its real
   colours; without a pointer, the strip in the middle of the screen does. */
import { effects } from './effects.js';
import { whileVisible } from './while-visible.js';

const REPEATS = 4; // enough copies of a strip to run past the widest screen
const DRIFT = 24; // pixels a second
const PUSH = 0.5; // how far a strip runs for each pixel of scrolling

const previews = document.querySelector('.previews');
const links = [...previews.querySelectorAll('.strip')];

/** Turns what is drawn on `ink` into an undeveloped orange negative. */
function develop(ink) {
  for (const [mix, colour] of [['saturation', '#000'], ['difference', '#fff'], ['color-dodge', '#4c4c4c'], ['multiply', '#d9600f']]) {
    ink.globalCompositeOperation = mix;
    ink.fillStyle = colour;
    ink.fillRect(0, 0, ink.canvas.width, ink.canvas.height);
  }
}
/** Resolves to the address of the photograph's negative, cut to the shape of a film frame. */
async function makeNegative(photo) {
  await photo.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 320 });
  const ink = canvas.getContext('2d');
  const wide = Math.min(photo.naturalWidth, photo.naturalHeight * 0.8);
  const tall = wide * 1.25;
  ink.drawImage(photo, (photo.naturalWidth - wide) / 2, (photo.naturalHeight - tall) * 0.64, wide, tall, 0, 0, canvas.width, canvas.height);
  develop(ink);
  return URL.createObjectURL(await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.86); }));
}

const strips = links.map((link, i) => {
  const roll = link.firstElementChild;
  roll.innerHTML = roll.innerHTML.repeat(REPEATS);
  const strip = { link, roll, way: i % 2 ? 1 : -1, at: i * 160, speed: 1, repeat: 0 };
  // Each copy is as long as a whole number of film holes, so the holes never jump where the copies meet.
  new ResizeObserver(() => {
    const hole = parseFloat(getComputedStyle(roll).getPropertyValue('--holes')) * 1.4;
    roll.style.setProperty('--fill', '0px');
    const length = roll.getBoundingClientRect().width / REPEATS;
    strip.repeat = Math.ceil(length / hole) * hole;
    roll.style.setProperty('--fill', `${strip.repeat - length}px`);
  }).observe(roll);
  return strip;
});
let negatives; // made the first time the effects are turned on
function makeNegatives() {
  const all = [...previews.querySelectorAll('img')];
  return Promise.allSettled([...new Set(all.map((photo) => photo.src))].map(async (source) => {
    const photos = all.filter((photo) => photo.src === source);
    const negative = await makeNegative(photos[0]);
    for (const photo of photos) photo.before(Object.assign(new Image(), { className: 'strip__negative', src: negative, alt: '', draggable: false }));
  }));
}
async function showEffects() {
  if (effects.on('hue')) await (negatives ??= makeNegatives());
  previews.classList.toggle('has-negatives', effects.on('hue'));
}
effects.listen(showEffects);
showEffects();

if (matchMedia('(hover: none)').matches) {
  const middle = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => target.classList.toggle('is-clear', isIntersecting)), { rootMargin: '-48% 0px -48% 0px' });
  links.forEach((link) => middle.observe(link));
}

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!still) {
  let scrolled = scrollY;
  whileVisible(previews, (seconds) => {
    const pushed = scrollY - scrolled;
    scrolled = scrollY;
    for (const strip of strips) {
      if (!strip.repeat) continue;
      const held = strip.link.matches(':hover, :focus-visible');
      strip.speed += ((held ? 0 : 1) - strip.speed) * Math.min(1, seconds * 5);
      strip.at += DRIFT * seconds * strip.speed + pushed * PUSH;
      const place = strip.at - Math.floor(strip.at / strip.repeat) * strip.repeat;
      strip.roll.style.transform = `translate3d(${(strip.way < 0 ? -place : place - strip.repeat).toFixed(2)}px, 0, 0)`;
    }
  });
}
