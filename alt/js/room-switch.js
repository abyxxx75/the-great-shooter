/* The way from one room to the other: one icon in the round window of the camera, always of the room where the next press leads.
   It is drawn in the scene (studio.js), the button only takes the hand. The wheel goes on by one glass at every press (`turn`), `warm` is a hand near it. The room you chose is there again at your next visit. */
import { clamp, smooth } from './gl.js';

const KEY = 'great-shooter-room';
/* On a field of 24. Each part may lean (degrees, round a point); `fill` is filled, `line` is a line with round ends. */
const ICONS = {
  darkroom: [ // a print that dries on the line
    { line: 'M1 2.600C7 5.600 17 5.600 23 2.600', wide: 1.4 },
    { lean: [-7, 12, 4.8], fill: 'M11.600 1.600h.8a.9.900 0 0 1 .9.900v5.200a.9.900 0 0 1-.9.900h-.8a.9.900 0 0 1-.9-.9V2.500a.9.900 0 0 1 .9-.9Z' },
    { lean: [-7, 12, 4.8], fill: 'M6.200 7.400h11.600a1.300 1.300 0 0 1 1.300 1.300v12.600a1.300 1.300 0 0 1-1.300 1.300H6.200a1.300 1.300 0 0 1-1.300-1.300V8.700a1.300 1.300 0 0 1 1.300-1.300ZM6.900 9.400v9.600h10.200V9.400ZM6.900 19l3.700-5.600 2.500 3.400 1.400-1.600 2.600 3.800ZM14.600 10.700a1.200 1.200 0 1 0 .010 0Z' },
  ],
  studio: [ // a lamp with a soft front, on its stand
    { lean: [-24, 12.6, 8], fill: 'M8.100.6a1.100 1.100 0 0 1 1.100 1.100v12.800a1.100 1.100 0 0 1-2.200 0V1.700A1.100 1.100 0 0 1 8.100.6ZM10.400 1.800 16.600 5.600a1 1 0 0 1 .5.900v3.200a1 1 0 0 1-.5.900l-6.200 3.800ZM18.300 6.400h1.300a1 1 0 0 1 1 1v1.400a1 1 0 0 1-1 1h-1.300Z' },
    { lean: [-24, 12.6, 8], line: 'M1.800 8.100h2.600M2.200 3.400l2.400.8M2.200 12.800l2.400-.8', wide: 1.7 },
    { line: 'M17.200 8.800v10M17.200 17.800l-4 4.400M17.200 17.800l4 4.400', wide: 1.7 },
  ],
};

/** Both icons beside each other: red as they are, green their glow. */
export function drawRoomIcons(ids) {
  const side = 256, scale = (side * 0.72) / 24, sheet = () => Object.assign(document.createElement('canvas'), { width: side * ids.length, height: side });
  const icons = sheet(), c = icons.getContext('2d'), canvas = sheet(), all = canvas.getContext('2d');
  c.fillStyle = c.strokeStyle = '#f00'; c.lineCap = c.lineJoin = 'round';
  ids.forEach((id, i) => ICONS[id].forEach(({ lean, fill, line, wide }) => {
    c.setTransform(scale, 0, 0, scale, (i + 0.14) * side, 0.14 * side);
    if (lean) { c.translate(lean[1], lean[2]); c.rotate((lean[0] * Math.PI) / 180); c.translate(-lean[1], -lean[2]); }
    if (fill) c.fill(new Path2D(fill), 'evenodd'); else { c.lineWidth = wide; c.stroke(new Path2D(line)); }
  }));
  all.fillRect(0, 0, canvas.width, canvas.height); // black, so that a faint glow stays faint
  all.globalCompositeOperation = 'lighter';
  all.drawImage(icons, 0, 0);
  all.shadowColor = '#0f0'; all.shadowBlur = 64; all.shadowOffsetX = icons.width * 2; // only the shadow falls into the picture
  ids.forEach((id, i) => { all.save(); all.beginPath(); all.rect(i * side, 0, side, side); all.clip(); all.drawImage(icons, i * side, 0, side, side, i * side - icons.width * 2, 0, side, side); all.restore(); });
  return canvas;
}

/** The room of the last visit, or nothing. */
export function lastRoom() { try { return localStorage.getItem(KEY); } catch { return null; } }

/** `choose(id)` changes the room and answers when it is there; `snap` is the click of a key; `dragged` tells that the hand pulled. */
export function createRoomSwitch(rooms, { chosen, choose, snap, dragged }) {
  const element = Object.assign(document.createElement('button'), { type: 'button', className: 'room-swap' });
  const other = (id) => rooms[(rooms.findIndex((room) => room.id === id) + 1) % rooms.length];
  let here = chosen, near = false, from, goal, passed = 1, turn, warm = 0;
  from = goal = turn = rooms.indexOf(other(chosen));
  function show(id) {
    const next = other(id), name = `Go to the ${next.name.toLowerCase()}`;
    here = id; element.dataset.next = next.id; element.title = name; element.setAttribute('aria-label', name);
  }
  const roll = () => { from = turn; goal += 1; passed = 0; };
  element.addEventListener('pointerenter', (event) => { near = event.pointerType !== 'touch'; });
  element.addEventListener('pointerleave', () => { near = false; });
  element.addEventListener('click', async () => {
    if (dragged()) return;
    snap(true); snap(false, 0.11);
    const before = here, next = other(here).id;
    show(next); roll();
    try { await choose(next); } catch { if (here === next) { show(before); roll(); } return; } // it could not be loaded: the old room stays
    try { localStorage.setItem(KEY, here); } catch { /* It holds for this visit. */ }
  });
  show(chosen);
  return {
    element,
    get turn() { return turn; },
    get warm() { return warm; },
    step(seconds, still) {
      passed = still ? 1 : clamp(passed + seconds / 0.64);
      turn = from + (goal - from) * smooth(0, 1, passed);
      const lit = near || element.matches(':focus-visible') ? 1 : 0;
      warm = still ? lit : warm + (lit - warm) * Math.min(1, seconds * 9);
    },
  };
}
