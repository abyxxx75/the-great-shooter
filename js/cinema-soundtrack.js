/* The cinema's sound: the record of the series and, softly under it, the projector. The music follows its knob, the projector its own button. */
import { createCinemaSound } from './cinema-sound.js';
import { fetchPiece } from './pieces.js';
import { loudness, PROJECTOR, sound } from './sound.js';

const MUSIC = 2; // the knob all the way up

export function createSoundtrack() {
  let music = 0;
  let projector = true;
  let series = null;
  let parts = null;
  function update() {
    if (!parts) return;
    const { audio, volume, own, machine } = parts;
    volume.gain.setTargetAtTime(loudness(music) * MUSIC, audio.currentTime, 0.05);
    own.gain.setTargetAtTime(projector ? PROJECTOR : 0, audio.currentTime, 0.05);
    if (series) machine.choose(series);
  }
  sound.whenAllowed((audio, out) => {
    const [volume, own] = [0, 1].map(() => { const gain = audio.createGain(); gain.gain.value = 0; gain.connect(out); return gain; });
    parts = { audio, volume, own, machine: createCinemaSound(audio, volume, series, own) };
    update();
  });
  return {
    setMusic(value) { music = value; update(); },
    setProjector(on) { projector = on; update(); },
    /** Fetched as soon as the series is known, so it is ready at the first click. */
    setSeries(next) { series = next; fetchPiece(next, 'piece'); update(); },
    run(speed, moving) { parts?.machine.run(speed, moving); },
  };
}
