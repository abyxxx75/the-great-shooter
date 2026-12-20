/* Where the things of the room are on the page. Each has a button of its own for the keyboard and for screen readers, laid
   over it. A finger or the mouse goes straight to the picture, because the camera stands before many of them: `under` says
   what lies beneath the hand. A finger needs 44 pixels, so each is at least as large as that. */
const LEAST = 44;

export function createThings({ main, life, where, spot, reach, still }) {
  const element = Object.assign(document.createElement('section'), { className: 'room-things', hidden: true });
  element.setAttribute('aria-label', 'In the room');
  main.append(element); // last of all: the camera and the ways on come first
  let shown = '', items = [], over = null;
  const inside = ({ box }, x, y) => box && Math.abs(x - box.x) < box.w / 2 && Math.abs(y - box.y) < box.h / 2;
  const say = () => { for (const item of items) { const name = life.name(item.id); if (item.name !== name) { item.name = name; item.button.setAttribute('aria-label', name); } } };
  const touch = (id) => { life.touch(id); navigator.vibrate?.(6); say(); };

  function list(ids) {
    element.replaceChildren();
    items = ids.map((id) => {
      const button = Object.assign(document.createElement('button'), { type: 'button' }), item = { id, button, box: null, name: '', laid: '' };
      button.dataset.thing = id.split(' ')[0];
      button.addEventListener('click', () => touch(id));
      // the keyboard comes to it: you step back, and look at it
      button.addEventListener('focus', () => { if (button.matches(':focus-visible')) reach(item.middle); });
      element.append(button);
      return item;
    });
  }
  return {
    element,
    /** Lays the buttons over the things, as the room stands in the picture now. */
    place(room, size) {
      const all = where(room);
      if (!all) return;
      const ids = all.map(([id]) => id), key = `${room}${ids.length}`;
      if (key !== shown) { shown = key; list(ids); }
      all.forEach(([, middle, wide, high], i) => {
        const item = items[i], at = spot(middle);
        item.middle = middle;
        item.box = at && at[0] > -40 && at[0] < size.w + 40 && at[1] > -40 && at[1] < size.h + 40 ? { x: at[0], y: at[1], w: Math.max(LEAST, wide * at[2]), h: Math.max(LEAST, high * at[2]), far: at[3] } : null;
        const box = item.box ?? { x: -200, y: size.h / 2, w: LEAST, h: LEAST };
        const laid = `translate(${(box.x - box.w / 2).toFixed(0)}px, ${(box.y - box.h / 2).toFixed(0)}px) ${box.w.toFixed(0)} ${box.h.toFixed(0)}`;
        if (laid === item.laid) return;
        item.laid = laid; item.button.style.transform = laid.slice(0, laid.indexOf(')') + 1); item.button.style.width = `${box.w.toFixed(0)}px`; item.button.style.height = `${box.h.toFixed(0)}px`;
      });
      say();
    },
    /** What is beneath the hand: what stands in front first, and of things side by side the one whose middle is nearer. */
    under(x, y) {
      let best = null;
      for (const item of items) if (inside(item, x, y)) { const off = Math.hypot(x - item.box.x, y - item.box.y); if (!best || item.box.far < best.box.far - 8 || (item.box.far < best.box.far + 8 && off < best.off)) best = { ...item, off }; }
      return best?.id ?? null;
    },
    /** The mouse moves over it: what can be touched stirs a little. */
    hover(id) { if (id === over) return; over = id; if (id) life.nudge(id); },
    touch,
  };
}
