/* The cinema's sound: the record of the series and, softly under it, the projector. Both follow one volume. */
import { createCinemaSound } from './cinema-sound.js';
import { fetchPiece } from './pieces.js';
import { loudness, sound, underMusic } from './sound.js';

const MUSIC = 2; // the knob all the way up

export function createSoundtrack() {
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
    parts = { audio, volume, machine: createCinemaSound(audio, volume, series, underMusic(audio, volume)) };
    update();
  });
  return {
    setMusic(value) { music = value; update(); },
    /** Fetched as soon as the series is known, so it is ready at the first click. */
    setSeries(next) { series = next; fetchPiece(next, 'piece'); update(); },
    run(speed, moving) { parts?.machine.run(speed, moving); },
  };
}
