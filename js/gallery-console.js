/* The old console under a gallery's film, the same one as in the cinema: real colour, speed, music and the weather of
   the series. Next to the film are the way into the cinema (js/games.js) and the sound button for everything. */
import { createKnob, createLever, createVolume } from './console.js';
import { effects, setOrangeScale } from './effects.js';
import { createSoundButton } from './sound.js';
import { onReturn, visit } from './visit.js';
import { createWeather } from './weather.js';

const WEATHER = {
  water: { name: 'Rain', level: 0.6 },
  lava: { name: 'Embers', level: 0.6 },
  sun: { name: 'Sunlight', level: 0.6 },
  sand: { name: 'Sand', level: 0.5 },
};
const PACE = 0.5;

/** Without movement there are no games and no player, and their controls stay away. */
export function createGalleryConsole({ stage, material, track, games, player }) {
  const spec = WEATHER[material] ?? WEATHER.water;

  // The weather covers the photographs only, so rain lands on their bottom edge.
  const canvas = Object.assign(document.createElement('canvas'), { className: 'gallery-weather' });
  canvas.setAttribute('aria-hidden', 'true');
  stage.querySelector('.collection-gallery__frame').append(canvas);
  const weather = createWeather(canvas, material);

  let amount = 0; // of weather
  let level = spec.level; // where its knob goes when the weather comes back
  const weatherKnob = createVolume({ name: spec.name, value: effects.on('weather') ? level : 0, onChange(next, byHand) {
    amount = next;
    weather.set(amount);
    track.setWeather(amount);
    if (!byHand) return;
    if (amount) level = amount;
    effects.set('weather', amount > 0);
  } });

  // Off until somebody turns it up, here or in the cinema. It is heard only while the console is out.
  const musicKnob = createVolume({ name: 'Music', value: 0, onChange(next, byHand) {
    if (byHand) visit.set('music', next);
    track.setMusic(next);
  } });
  const showMusic = () => musicKnob.set(effects.on('controls') ? visit.get('music') ?? 0 : 0);
  onReturn(showMusic);

  let pace = PACE;
  const speedKnob = player && createKnob({ name: 'Speed', value: 0, say: (value) => (value ? `${Math.round(value * 100)}%` : 'Stopped'), onChange(next, byHand) {
    if (byHand && next) pace = next;
    player.setPace(next, byHand);
  } });
  const lever = games && createLever({ name: 'Real colour', on: games.isNatural(), onChange(on, byHand) { if (byHand) games.setNatural(on); } });

  const desk = Object.assign(document.createElement('div'), { className: 'dashboard__console' });
  desk.append(...[lever, speedKnob, musicKnob, weatherKnob].filter(Boolean).map(({ element }) => element));
  stage.querySelector('.dashboard').append(desk);

  const mute = createSoundButton({ className: 'tool', hasSound: track.hasSound, wake: () => effects.set('weather', true) });
  track.listen(mute.show);
  stage.querySelector('.dashboard__end').append(mute.element);

  // Put away, the console is a closed drawer under the film. Its handle brings out the whole of Orange scale.
  const drawer = Object.assign(document.createElement('button'), { type: 'button', className: 'drawer' });
  drawer.setAttribute('aria-label', 'Open the console');
  drawer.addEventListener('click', () => {
    const dashboard = stage.querySelector('.dashboard');
    dashboard.classList.add('is-rising');
    dashboard.addEventListener('animationend', () => dashboard.classList.remove('is-rising'), { once: true });
    setOrangeScale(true);
    desk.querySelector('button, [tabindex]')?.focus({ preventScroll: true, focusVisible: false });
  });
  stage.querySelector('.dashboard').append(drawer);

  const show = () => lever?.set(games.isNatural());
  effects.listen(() => {
    if (effects.on('weather') !== amount > 0) weatherKnob.set(effects.on('weather') ? level : 0);
    if (effects.on('controls')) track.prepareMusic();
    showMusic(); // nothing plays on without its knob
    show();
  });
  if (effects.on('controls')) track.prepareMusic();
  showMusic();
  show();
  return {
    show,
    /** The arrows beside the film start and stop it, and the knob turns along. */
    showPlaying(direction) { if (!direction !== !speedKnob.value()) speedKnob.set(direction ? pace : 0); },
  };
}
