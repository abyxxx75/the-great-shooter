/* The small button beside the projector. It silences the machine alone, its clatter, whirr and hum, and leaves the music
   on. The choice lasts for the visit and is the same in both cinemas, this one and the one at the lake (alt/). */
import { speaker } from './sound.js';
import { onReturn, visit } from './visit.js';

export function createMachineSwitch() {
  let quiet = visit.get('machine-quiet') ?? false;
  let gain = null;
  const element = Object.assign(document.createElement('button'), { type: 'button', className: 'machine-switch' });
  function show() {
    element.innerHTML = `<span class="machine-switch__cap">${speaker(!quiet)}</span>`;
    element.title = quiet ? 'Let the projector be heard' : 'Mute the projector';
    element.setAttribute('aria-label', element.title);
    gain?.gain.setTargetAtTime(quiet ? 0 : 1, gain.context.currentTime, 0.06);
  }
  element.addEventListener('click', () => {
    quiet = !quiet;
    visit.set('machine-quiet', quiet);
    show();
  });
  onReturn(() => { quiet = visit.get('machine-quiet') ?? false; show(); });
  show();
  return {
    element,
    /** Everything the machine plays goes through here. */
    through(audio, out) {
      gain = audio.createGain();
      gain.gain.value = quiet ? 0 : 1;
      gain.connect(out);
      return gain;
    },
  };
}
