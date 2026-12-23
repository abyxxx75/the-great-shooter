/* The sound of the hall: the piece of the gallery on the screen and, softly under it, the projector, both as in the 2D cinema.
   Nothing is made or fetched before somebody walks in. */
import { createCinemaSound } from '../../js/cinema-sound.js';
import { loudness, PROJECTOR, sound } from '../../js/sound.js';

const MUSIC = 2; // the knob all the way up, as loud as in the 2D cinema

export function createSong() {
  let parts = null, asked = false, music = 0, projector = true, inside = false, gallery = null;
  function update() {
    if (!parts) return;
    const { audio, volume, own, machine } = parts;
    volume.gain.setTargetAtTime(inside ? loudness(music) * MUSIC : 0, audio.currentTime, inside ? 0.2 : 0.4);
    own.gain.setTargetAtTime(inside && projector ? PROJECTOR : 0, audio.currentTime, inside ? 0.05 : 0.4);
    if (gallery) machine.choose(gallery);
    machine.play(inside);
  }
  function ask() {
    if (asked) return;
    asked = true;
    sound.whenAllowed((audio, out) => {
      const [volume, own] = [0, 1].map(() => { const gain = audio.createGain(); gain.gain.value = 0; gain.connect(out); return gain; });
      parts = { audio, volume, own, machine: createCinemaSound(audio, volume, gallery, own) };
      update();
    });
  }
  return {
    get state() { return { made: !!parts, inside, gallery, loud: parts?.volume.gain.value ?? 0, projector: parts?.own.gain.value ?? 0 }; },
    setMusic(value) { music = value; update(); },
    setProjector(on) { projector = on; update(); },
    choose(next) { gallery = next; update(); },
    enter() { inside = true; ask(); update(); },
    leave() { inside = false; update(); },
    run(pace, moving) { parts?.machine.run(pace, moving); },
  };
}
