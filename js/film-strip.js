/* The small film in the dashboard: every photograph of the series, joined into a loop. It runs through a gate that stands
   still in the middle, so there is always one more picture on either side. Press a picture and it comes into the gate,
   or pull the film along. Keyboards and screen readers use the slider that lies over it. */
const PITCH = 46; // from one picture to the next: 44 pixels and a thin gap
const mod = (value, size) => ((value % size) + size) % size;

/** `place` counts photographs and may lie between two of them. `onPull(place)` follows the hand; `onPick(place)` is where
    the film should come to rest, and it may lie before the first or after the last one. */
export function createFilmStrip({ strip, miniatures, onPull, onPick }) {
  const count = miniatures.length;
  let place = 0;
  let grip = null;
  let wasPulled = false; // the click that ends a pull picks nothing

  strip.addEventListener('pointerdown', (event) => {
    if (grip || event.button !== 0 || !event.isPrimary) return;
    wasPulled = false;
    grip = { id: event.pointerId, x: event.clientX, place, pulled: false, trail: [] };
  });
  strip.addEventListener('pointermove', (event) => {
    if (grip?.id !== event.pointerId) return;
    const pulled = event.clientX - grip.x;
    if (!grip.pulled) {
      if (Math.abs(pulled) < 6) return;
      grip.pulled = wasPulled = true;
      strip.setPointerCapture(event.pointerId);
      strip.classList.add('is-pulled');
    }
    grip.trail = [...grip.trail.slice(-4), { x: event.clientX, time: event.timeStamp }];
    onPull(grip.place - pulled / PITCH);
  });
  strip.addEventListener('pointerup', (event) => {
    if (grip?.id !== event.pointerId) return;
    const { pulled, trail } = grip;
    letGo();
    if (!pulled) return;
    // A quick pull runs on for a few pictures.
    const [first, last] = [trail[0], trail.at(-1)];
    const pace = event.timeStamp - last.time > 80 ? 0 : (last.x - first.x) / Math.max(16, last.time - first.time);
    onPick(Math.round(place - Math.max(-4, Math.min(4, (pace * 160) / PITCH))));
  });
  strip.addEventListener('click', (event) => {
    if (wasPulled) return;
    const box = strip.getBoundingClientRect();
    onPick(Math.round(place + (event.clientX - box.left - box.width / 2) / PITCH));
  });
  strip.addEventListener('pointercancel', (event) => {
    if (grip?.id !== event.pointerId) return;
    const { pulled } = grip;
    letGo();
    if (pulled) onPick(Math.round(place));
  });
  function letGo() {
    grip = null;
    strip.classList.remove('is-pulled');
  }

  return {
    show(next) {
      place = next;
      miniatures.forEach((miniature, index) => {
        miniature.style.translate = `${((mod(index - place + count / 2, count) - count / 2) * PITCH).toFixed(2)}px`;
      });
      strip.style.setProperty('--run', `${(-place * PITCH).toFixed(2)}px`); // the holes run along
    },
  };
}
