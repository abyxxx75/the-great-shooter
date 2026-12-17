/* The Explore gallery button: a projector between the photograph of the walk and the footer. Its light falls on the
   photograph, and a click goes into the lens and out into the cinema. */
import { drawProjector } from './projector-drawing.js';
import { enterCinema } from './way-in.js';

const way = document.querySelector('.way');
way.insertAdjacentHTML('afterbegin', drawProjector('front'));
way.before(Object.assign(document.createElement('div'), { className: 'home-cinema__light' }));

const spin = (rate) => way.querySelectorAll('.projector__reel').forEach((reel) => reel.getAnimations().forEach((turn) => turn.updatePlaybackRate(rate)));
way.addEventListener('pointerenter', () => spin(5));
way.addEventListener('pointerleave', () => spin(1));
way.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  enterCinema(way.querySelector('.projector__lens'), way.href);
});
