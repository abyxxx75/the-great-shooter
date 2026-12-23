/* The sound of the hall: the piece of the gallery on the screen and, softly under it, the projector, both as in the 2D cinema.
   Nothing is made or fetched before somebody walks in. */
import { createCinemaSound } from '../../js/cinema-sound.js';
import { loudness, sound, underMusic } from '../../js/sound.js';

const MUSIC = 2; // the knob all the way up, as loud as in the 2D cinema

export function createSong() {
  let parts = null, asked = false, music = 0, inside = false, gallery = null;
  function update() {
    if (!parts) return;
    const { audio, volume, machine } = parts;
    volume.gain.setTargetAtTime(inside ? loudness(music) * MUSIC : 0, audio.currentTime, inside ? 0.2 : 0.4);
    if (gallery) machine.choose(gallery);
    machine.play(inside);
  }
  function ask() {
    if (asked) return;
    asked = true;
    sound.whenAllowed((audio, out) => {
      const volume = audio.createGain();
      volume.gain.value = 0;
      volume.connect(out);
      parts = { audio, volume, machine: createCinemaSound(audio, volume, gallery, underMusic(audio, volume)) };
      update();
    });
  }
  return {
    get state() { return { made: !!parts, inside, gallery, loud: parts?.volume.gain.value ?? 0 }; },
    setMusic(value) { music = value; update(); },
    choose(next) { gallery = next; update(); },
    enter() { inside = true; ask(); update(); },
    leave() { inside = false; update(); },
    run(pace, moving) { parts?.machine.run(pace, moving); },
  };
}
