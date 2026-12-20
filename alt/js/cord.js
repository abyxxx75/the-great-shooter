/* The hand on the cord of the darkroom lamp: an invisible button that lies over its knob. Pull it down, or just press it,
   and the lamp switches with a click; let go, and the cord runs back up. How it hangs and swings is in room.js. */
const LONG = 64; // how many pixels the hand pulls it for the whole way
const KNOB = 2.2; // how high the knob is in the room

export function createCord(cord, { gate, before, lampOn, snap, still }) {
  const element = Object.assign(document.createElement('button'), { type: 'button', className: 'gate__cord', hidden: true });
  before.before(element);
  let pull = null, way = null;
  const say = () => { const name = lampOn() ? 'Switch the lamp off' : 'Switch the lamp on'; element.setAttribute('aria-label', name); };
  const switched = () => { snap(true); navigator.vibrate?.(8); say(); };
  const release = () => { if (cord.let) cord.let(); snap(false, 0.05); };
  /** A plain press: the cord goes down and up by itself. */
  function tug() {
    if (way) return;
    if (still()) { cord.turn(); switched(); return; }
    const from = performance.now();
    way = setInterval(() => { const t = (performance.now() - from) / 150; if (cord.pull(Math.min(1, t))) switched(); if (t >= 1.15) { clearInterval(way); way = null; release(); } }, 16);
  }
  element.addEventListener('pointerdown', (event) => { if (event.button || way) return; pull = { id: event.pointerId, y: event.clientY, moved: false }; element.setPointerCapture(event.pointerId); cord.pull(0.14); });
  element.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pull?.id) return;
    const by = event.clientY - pull.y;
    if (!pull.moved && Math.abs(by) < 6) return;
    pull.moved = true;
    if (cord.pull(0.14 + by / LONG)) switched();
  });
  for (const type of ['pointerup', 'pointercancel']) element.addEventListener(type, (event) => {
    if (event.pointerId !== pull?.id) return;
    const { moved } = pull; pull = null;
    if (!moved && type === 'pointerup') { tug(); return; }
    if (moved) release(); else cord.let();
  });
  element.addEventListener('click', (event) => { if (!event.detail) tug(); }); // keys and screen readers
  say();
  return {
    /** Lays the button over the knob; `place` is where that is in the room, null when there is no cord, `spot` finds it on the screen. */
    place(place, spot) {
      if (element.hidden !== !place) element.hidden = !place;
      if (!place) return;
      const [x, y, unit] = spot(place), high = Math.max(56, KNOB * unit + 24), wide = 48;
      element.style.transform = `translate(${(x - wide / 2).toFixed(1)}px, ${(y - high / 2).toFixed(1)}px)`; element.style.width = `${wide}px`; element.style.height = `${high.toFixed(1)}px`;
    },
  };
}
