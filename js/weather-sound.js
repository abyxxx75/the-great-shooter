/* What each gallery's weather sounds like: one recording each, going round without a seam. Night is a piece in its own
   order (a humming dune, something moving under the sand, slow knocks), so it starts at its beginning; the rest start anywhere. */
import { loadLoop } from './recordings.js';
import { loudness } from './sound.js';

const WEATHER = {
  water: { file: 'rain.m4a' },
  lava: { file: 'embers.m4a' },
  sun: { file: 'birds.m4a' },
  sand: { file: 'night.m4a', fromStart: true },
};
const LOUDEST = 1.5; // the knob all the way up. The recordings were brought to the same loudness before they were saved.

export function createWeatherSound(audio, out, material) {
  const { file, fromStart } = WEATHER[material];
  const volume = audio.createGain();
  volume.gain.value = 0;
  volume.connect(out);
  const ready = loadLoop(audio, file).then((buffer) => {
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(volume);
    source.start(0, fromStart ? 0 : Math.random() * buffer.duration);
  }).catch((problem) => console.error('This sound could not be played.', problem));
  return {
    ready,
    /** The volume knob. `share` is 0 out of hearing. */
    setVolume(value, share = 1) {
      volume.gain.setTargetAtTime(loudness(value) * LOUDEST * share, audio.currentTime, 0.12);
    },
  };
}
