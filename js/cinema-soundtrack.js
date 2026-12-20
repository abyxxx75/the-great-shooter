/* The cinema's sound: the record of the series and the projector, on one volume. The projector can be silenced alone. */
import { makeMusic } from './cinema-music.js';
import { createCinemaSound } from './cinema-sound.js';
import { loudness, sound } from './sound.js';

const MUSIC = 2; // the knob all the way up

/** `quietly` is the button beside the projector (js/machine-switch.js). */
export function createSoundtrack(quietly) {
  let music = 0;
  let series = null;
  let parts = null;
  function update() {
    if (!parts) return;
    const { audio, volume, machine } = parts;
    volume.gain.setTargetAtTime(loudness(music) * MUSIC, audio.currentTime, 0.05);
    if (series) machine.choose(series);
  }
  sound.whenAllowed((audio, out) => {
    const volume = audio.createGain();
    volume.gain.value = 0;
    volume.connect(out);
    parts = { audio, volume, machine: createCinemaSound(audio, volume, series, quietly.through(audio, volume)) };
    update();
  });
  return {
    setMusic(value) { music = value; update(); },
    /** Played through out of hearing as soon as the series is known, so it is ready at the first click. */
    setSeries(next) { series = next; makeMusic(next); update(); },
    run(speed, moving) { parts?.machine.run(speed, moving); },
  };
}
