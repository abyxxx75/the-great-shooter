/* What you can hold in the cinema: the film, the console and the sound of the 2D site, for the hall in house.js. */
import { createScreen, holdOf, STOPS } from '../../js/cinema-screen.js';
import { createKnob, createLever, createVolume } from '../../js/console.js';
import { REELS } from '../../js/reels.js';
import { createProjectorButton } from '../../js/sound.js';
import { createSong } from './song.js';

/** The width of the film in pixels, where its screen is large enough for that. */
export const FILM = 720;
const PACE = 0.5;
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export function createTheatre({ desk, canvas, still }) {
  const state = { open: 0, house: 1, lit: 0, speed: 0, light: [0.7, 0.4, 0.2] };
  let wants = { open: 0, house: 1, lit: 0 };
  const colour = (text) => text.split(' ').map((v) => Math.max(0.03, (Number(v) / 255) ** 2.2));
  let light = state.light;
  const screen = createScreen(canvas, { madeFor: FILM, onPhoto: (photo) => { if (photo.light) light = colour(photo.light); } });
  const song = createSong();
  let inside = false;
  let volume = 0.6;

  const speed = createKnob({ name: 'Speed', value: still() ? 0 : PACE, onChange: screen.setPace, say: (pace) => (pace > STOPS ? `${Math.round(holdOf(pace))} s a photo` : 'Stopped') });
  const music = createVolume({ name: 'Music', value: volume, keptAs: 'cinema-music', onChange: (value) => { volume = value; song.setMusic(value); } });
  const real = createLever({ name: 'Real colour', on: false, onChange: (on) => screen.setFilmLook(!on) });
  desk.querySelector('.desk__side').append(speed.element, real.element, music.element);
  const button = createProjectorButton(song.setProjector);
  button.hidden = true; // until it is known where the projector stands
  desk.before(button);

  let showing = null;
  const tins = REELS.map(({ id, name, photos }) => {
    const tin = Object.assign(document.createElement('button'), { type: 'button', className: 'tin', innerHTML: `<span class="tin__can"><img src="assets/thumbs/${photos[Math.min(3, photos.length - 1)]}" alt="" draggable="false"></span>${name}` });
    tin.addEventListener('click', () => putOn(id));
    return { id, tin };
  });
  desk.querySelector('.tins').append(...tins.map(({ tin }) => tin));
  async function putOn(id) {
    if (id === showing) return;
    const first = !showing;
    showing = id;
    song.choose(id);
    tins.forEach(({ id: other, tin }) => tin.setAttribute('aria-pressed', String(other === id)));
    wants = { open: 0, house: 0.5, lit: 0 };
    if (!first && !still()) await wait(900);
    if (showing !== id) return;
    await Promise.all([screen.show(id), still() ? null : wait(400)]);
    if (showing === id && inside) wants = { open: 1, house: 0.12, lit: 1 };
  }
  return {
    state,
    enter(id) { inside = true; state.open = 0; state.house = 1; state.lit = 0; wants = { open: 0, house: 1, lit: 0 }; showing = null; song.setMusic(volume); song.enter(); return () => putOn(id); },
    get series() { return showing; },
    leave() { inside = false; showing = null; song.leave(); },
    song,
    /** Puts the button at a point of the window, or away while the projector is not in the picture. */
    besideProjector(spot) {
      button.hidden = !spot;
      if (spot) button.style.translate = `${spot[0]}px ${spot[1]}px`;
    },
    turn: (way) => screen.turn(way),
    pause() { speed.set(speed.value() > STOPS ? 0 : PACE); },
    step(seconds) {
      const quick = still() ? 1 : Math.min(1, seconds * 2.6);
      for (const key in wants) state[key] += (wants[key] - state[key]) * quick;
      state.light = state.light.map((v, i) => v + (light[i] - v) * Math.min(1, seconds * 3));
      screen.step(seconds);
      const [pace, moving] = screen.motion();
      state.speed = moving ? 0.4 + pace : 0;
      song.run(pace, moving);
    },
  };
}
