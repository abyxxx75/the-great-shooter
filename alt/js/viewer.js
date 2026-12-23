/* A photograph comes to you, whole and in its own shape. Arrows, a swipe or the keys go to the next one; Escape, the
   cross or a click beside it sends it back to its place on the water. */
import { clamp } from './gl.js';
import { fullResolution } from '../../js/full-resolution.js';
import { slowLine } from '../../js/line.js';

const CURVE = 'cubic-bezier(.65,0,.35,1)';
const ICON = {
  back: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M10.6 2.2 12 3.6 7.6 8l4.4 4.4-1.4 1.4L4.8 8Z"/></svg>',
  on: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5.4 2.2 4 3.6 8.4 8 4 12.4l1.4 1.4L11.2 8Z"/></svg>',
  shut: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.3 2.9 8 6.6l3.7-3.7 1.4 1.4L9.400 8l3.7 3.7-1.4 1.4L8 9.4l-3.7 3.7-1.4-1.4L6.6 8 2.9 4.3Z"/></svg>',
};
export { ICON };
export const makeButton = (icon, name, act) => {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'gd-button gd-glass gd-button-icon', innerHTML: ICON[icon], title: name });
  button.setAttribute('aria-label', name);
  button.addEventListener('click', act);
  return button;
};

/** `spot(i)` answers where photograph i is on the screen. `onMove` hears which one is shown, null when it is closed. */
export function createViewer(dialog, { still, spot, onMove }) {
  let list = [];
  let at = 0;
  let frame = null;
  let busy = false;
  const count = Object.assign(document.createElement('p'), { className: 'viewer__count' });
  count.setAttribute('aria-live', 'polite');
  const bar = Object.assign(document.createElement('div'), { className: 'viewer__bar' });
  const back = makeButton('back', 'Photograph before', () => turn(-1));
  const on = makeButton('on', 'Next photograph', () => turn(1));
  bar.append(back, count, on, makeButton('shut', 'Close', () => close()));
  dialog.append(bar);

  const room = ({ ratio }) => {
    const wide = innerWidth - (innerWidth < 600 ? 24 : 160);
    const tall = innerHeight - 76 - (innerWidth < 600 ? 48 : 56);
    const w = Math.min(wide, tall * ratio);
    return { w, h: w / ratio };
  };
  function make(i) {
    const photo = list[i];
    const image = Object.assign(new Image(), { className: 'viewer__frame', alt: `${photo.series}, photograph ${i + 1} of ${list.length}`, draggable: false });
    const { w, h } = room(photo);
    image.style.width = `${w}px`; image.style.height = `${h}px`;
    image.style.backgroundImage = `url(${photo.middle})`; // the middle size is already here while the full one loads
    const lighter = `assets/photos/middle/${photo.file.replace('.jpg', '.webp')}`;
    image.sizes = `${Math.round(w)}px`;
    image.srcset = fullResolution() ? `assets/photos/${photo.file} 1600w` : photo.ratio > 1 || slowLine() ? `${lighter} 1600w` : `${lighter} 1200w, assets/photos/${photo.file} 1600w`;
    image.src = `assets/photos/${photo.file}`;
    image.decoding = 'async';
    return image;
  }
  function tell() {
    count.textContent = `${at + 1} of ${list.length}`;
    back.disabled = at === 0;
    on.disabled = at === list.length - 1;
    onMove(at);
  }
  /** The way from its place on the water to the middle of the screen, or back. */
  const path = (box) => { const { w, h } = room(list[at]); return { transform: `translate(${box.x + box.w / 2 - innerWidth / 2}px, ${box.y + box.h / 2 - (innerHeight - 76) / 2}px) perspective(900px) rotateY(${box.turn}deg) scale(${box.w / w}, ${box.h / h})` }; };

  function open(photos, i) {
    if (dialog.open) return;
    list = photos; at = i;
    frame = make(i);
    const box = spot(i);
    dialog.prepend(frame);
    dialog.showModal();
    on.focus({ preventScroll: true });
    tell();
    if (box && !still()) frame.animate([path(box), { transform: 'none' }], { duration: 640, easing: CURVE });
    else frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    bar.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: CURVE });
  }
  function turn(way) {
    const next = at + way;
    if (next < 0 || next >= list.length) { frame.animate([{ translate: '-50% -50%' }, { translate: `calc(-50% - ${way * 24}px) -50%` }, { translate: '-50% -50%' }], { duration: 280, easing: CURVE }); return; }
    const old = frame;
    at = next;
    frame = make(at);
    dialog.prepend(frame);
    const far = still() ? 0 : innerWidth * 0.6 * way;
    old.animate([{ opacity: 1, transform: `translateX(${shift}px)` }, { opacity: 0, transform: `translateX(${-far}px)` }], { duration: 280, easing: CURVE, fill: 'forwards' }).finished.then(() => old.remove());
    frame.animate([{ opacity: 0, transform: `translateX(${far}px)` }, { opacity: 1, transform: 'none' }], { duration: 280, easing: CURVE });
    shift = 0;
    tell();
  }
  async function close() {
    if (!dialog.open || busy) return;
    busy = true;
    onMove(at, true);
    await new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
    const box = spot(at);
    bar.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
    if (box && !still()) await frame.animate([{ transform: `translateX(${shift}px)` }, path(box)], { duration: 480, easing: CURVE, fill: 'forwards' }).finished;
    busy = false;
    shift = 0;
    bar.getAnimations().forEach((one) => one.cancel());
    frame.remove();
    dialog.close();
    onMove(null);
  }
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  dialog.addEventListener('keydown', (event) => { if (event.key === 'ArrowRight') turn(1); if (event.key === 'ArrowLeft') turn(-1); });
  // A swipe moves the photograph with the finger.
  let from = null;
  let shift = 0;
  dialog.addEventListener('pointerdown', (event) => { if (!event.target.closest('button')) from = { x: event.clientX, y: event.clientY, on: event.target === frame }; });
  dialog.addEventListener('pointermove', (event) => { if (!from) return; shift = event.clientX - from.x; if (Math.abs(shift) > 6) frame.style.transform = `translateX(${shift}px)`; });
  for (const type of ['pointerup', 'pointercancel']) dialog.addEventListener(type, (event) => {
    if (!from) return;
    const moved = event.clientX - from.x, down = event.clientY - from.y, beside = !from.on;
    from = null;
    frame.style.transform = '';
    if (Math.abs(moved) > 48) { shift = clamp(moved, -innerWidth, innerWidth); turn(moved < 0 ? 1 : -1); } else if (down > 96) close();
    else { shift = 0; if (beside && Math.hypot(moved, down) < 6) close(); }
  });
  addEventListener('resize', () => { if (dialog.open) { const { w, h } = room(list[at]); frame.style.width = `${w}px`; frame.style.height = `${h}px`; } });
  return { open, close, isOpen: () => dialog.open };
}
