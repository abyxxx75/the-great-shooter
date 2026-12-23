/* What each gallery sounds like when you stand in it: its place, going round without a seam (js/pieces.js). */
import { loadPiece, loudOf, placeOf } from './pieces.js';
import { loudness } from './sound.js';

const GALLERY = { lava: 'daybreak', sun: 'noon', water: 'waterfront', sand: 'night' };
const LOUDEST = 1.5; // the knob all the way up

export function createWeatherSound(audio, out, material) {
  const gallery = GALLERY[material];
  const volume = audio.createGain();
  volume.gain.value = 0;
  volume.connect(out);
  const ready = loadPiece(audio, gallery, 'place').then((buffer) => {
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(volume);
    source.start(0, placeOf(gallery, audio, true));
  }).catch((problem) => console.error('This sound could not be played.', problem));
  return {
    ready,
    /** The volume knob. `share` is 0 out of hearing. */
    setVolume(value, share = 1) {
      volume.gain.setTargetAtTime(loudness(value) * LOUDEST * loudOf(gallery, 'place') * share, audio.currentTime, 0.12);
    },
  };
}
