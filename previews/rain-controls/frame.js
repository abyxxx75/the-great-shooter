/* Wires the shared frame: fills the reel, the arrows and the squeeze switch,
   then hands back the rain canvas and the bar slot for the option's own control. */
import { createRain, createRainSound } from './rain.js';

const CHEVRON = {
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14.7 5.3a1.2 1.2 0 0 1 0 1.7L9.7 12l5 5a1.2 1.2 0 1 1-1.7 1.7l-5.86-5.85a1.2 1.2 0 0 1 0-1.7L13 5.3a1.2 1.2 0 0 1 1.7 0Z"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.3 5.3a1.2 1.2 0 0 0 0 1.7l5 5-5 5a1.2 1.2 0 1 0 1.7 1.7l5.86-5.85a1.2 1.2 0 0 0 0-1.7L11 5.3a1.2 1.2 0 0 0-1.7 0Z"/></svg>',
};

export function mountFrame() {
  const reel = document.querySelector('.reel');
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const figure = document.createElement('figure');
    figure.innerHTML = `<img src="../../assets/photos/waterfront-0${n}.jpg" alt="" ${n > 2 ? 'loading="lazy"' : ''}>`;
    reel.append(figure);
  }

  const prev = document.querySelector('[data-nav="prev"]');
  const next = document.querySelector('[data-nav="next"]');
  prev.innerHTML = CHEVRON.prev;
  next.innerHTML = CHEVRON.next;
  const page = direction => {
    const figure = reel.querySelector('figure');
    reel.scrollBy({ left: direction * (figure.offsetWidth + 8), behavior: 'smooth' });
  };
  prev.addEventListener('click', () => page(-1));
  next.addEventListener('click', () => page(1));
  const edges = () => {
    prev.disabled = reel.scrollLeft < 4;
    next.disabled = reel.scrollLeft + reel.clientWidth > reel.scrollWidth - 4;
  };
  reel.addEventListener('scroll', edges, { passive: true });
  edges();

  const fold = document.querySelector('.switch');
  fold.addEventListener('click', () => fold.setAttribute('aria-checked', String(fold.getAttribute('aria-checked') !== 'true')));

  return {
    rain: createRain(document.querySelector('.rain')),
    sound: createRainSound(),
    slot: document.querySelector('.bar__weather'),
  };
}
