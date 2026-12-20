/* The menu is the camera's lens ring. Small, it waits at the foot of the screen and its sun shows where you are.
   Opened, it carries every place there is. */
import { createOrangeScaleButton } from '../../js/effects.js';
import { createSoundButton } from '../../js/sound.js';
import { PLACES } from './light.js';
import { makeButton } from './viewer.js';

const point = (degrees, r) => [250 + Math.cos((degrees * Math.PI) / 180) * r, 250 - Math.sin((degrees * Math.PI) / 180) * r].map((v) => v.toFixed(1)).join(' ');
/** A piece of the ring between two angles, and the line its name is written on. */
const sector = (from, to) => `M${point(from, 236)}A236 236 0 0 1 ${point(to, 236)}L${point(to, 156)}A156 156 0 0 0 ${point(from, 156)}Z`;
const line = (from, to, under) => (under ? `M${point(to, 203)}A203 203 0 0 0 ${point(from, 203)}` : `M${point(from, 189)}A189 189 0 0 1 ${point(to, 189)}`);

export function createDial({ dock, dialog, onGo, onStep }) {
  /* ---------- small ---------- */
  const where = Object.assign(document.createElement('p'), { className: 'dock__where' });
  where.setAttribute('aria-live', 'polite');
  const row = Object.assign(document.createElement('div'), { className: 'dock__row' });
  const mini = Object.assign(document.createElement('button'), { type: 'button', className: 'mini', title: 'Go to', innerHTML: '<span class="mini__sun"></span>' });
  mini.setAttribute('aria-haspopup', 'dialog');
  const sun = mini.firstElementChild;
  const back = makeButton('back', 'Go back', () => onStep(-1));
  const on = makeButton('on', 'Go on', () => onStep(1));
  row.append(createSoundButton({ className: 'dock__sound' }).element, back, mini, on, createOrangeScaleButton());
  dock.append(where, row);

  /* ---------- large ---------- */
  const stops = [
    ...PLACES.map(({ id, name, angle }) => ({ id, name, angle, span: 23 })),
    { id: 'start', name: 'Start', angle: 240, span: 23 },
    { id: 'cinema', name: 'Cinema', angle: 300, span: 23 },
  ];
  dialog.innerHTML = `<svg viewBox="0 0 500 500" role="list">
    <defs>
      <radialGradient id="ringGlass"><stop offset=".2" stop-color="#1c0a02"/><stop offset=".72" stop-color="#0b0300"/><stop offset="1" stop-color="#050100"/></radialGradient>
      <linearGradient id="ringEdge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0da"/><stop offset=".28" stop-color="#8a5c36"/><stop offset=".5" stop-color="#f0cfa4"/><stop offset=".74" stop-color="#5a371c"/><stop offset="1" stop-color="#d8ae80"/></linearGradient>
      <linearGradient id="ringFace" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2c1a10"/><stop offset=".5" stop-color="#150a04"/><stop offset="1" stop-color="#241409"/></linearGradient>
      <radialGradient id="ringSun"><stop stop-color="#fffaf0"/><stop offset=".3" stop-color="#ffd08a"/><stop offset="1" stop-color="#ed8000" stop-opacity="0"/></radialGradient>
    </defs>
    <circle cx="250" cy="250" r="249" fill="#070200"/><circle cx="250" cy="250" r="244" fill="none" stroke="url(#ringEdge)" stroke-width="9"/>
    <circle cx="250" cy="250" r="238" fill="url(#ringFace)"/>
    <circle cx="250" cy="250" r="235" fill="none" stroke="#f3e2cf" stroke-opacity=".5" stroke-width="7" stroke-dasharray="1.4 6.804"/>
    <circle cx="250" cy="250" r="150" fill="none" stroke="url(#ringEdge)" stroke-width="5"/><circle cx="250" cy="250" r="147" fill="url(#ringGlass)"/>
    <circle cx="250" cy="250" r="112" fill="none" stroke="#f3e2cf" stroke-opacity=".08" stroke-width="1"/><circle cx="250" cy="250" r="76" fill="none" stroke="#f3e2cf" stroke-opacity=".08" stroke-width="1"/>
    <g class="bead"><circle cx="412" cy="250" r="22" fill="url(#ringSun)"/><circle cx="412" cy="250" r="5" fill="#fff6e6"/></g>
    ${stops.map(({ id, name, angle, span }) => `<g role="listitem"><a href="#${id}" data-go="${id}" aria-label="${name}"><path class="sector" d="${sector(angle + span, angle - span)}"/><path id="line-${id}" fill="none" d="${line(angle + span + 8, angle - span - 8, angle > 180)}"/><text text-anchor="middle" aria-hidden="true"><textPath href="#line-${id}" startOffset="50%">${name}</textPath></text></a></g>`).join('')}
  </svg>`;
  const shut = makeButton('shut', 'Close', () => close());
  shut.classList.add('big-ring__shut');
  dialog.append(shut);
  const bead = dialog.querySelector('.bead');
  let angle = 165;
  let here = 'daybreak';

  function open() {
    dialog.querySelectorAll('[data-go]').forEach((link) => { if (link.dataset.go === here) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); });
    bead.style.rotate = `${-angle}deg`;
    dialog.classList.remove('is-closing');
    dialog.showModal();
    (dialog.querySelector('[aria-current]') ?? dialog.querySelector('[data-go]')).focus({ preventScroll: true });
  }
  function close(after) {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    dialog.classList.add('is-closing');
    setTimeout(() => { dialog.close(); dialog.classList.remove('is-closing'); mini.focus({ preventScroll: true }); after?.(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
  }
  mini.addEventListener('click', open);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  dialog.addEventListener('click', (event) => {
    const link = event.target.closest('[data-go]');
    if (!link) { if (!event.target.closest('button, circle')) close(); return; }
    event.preventDefault();
    close(() => onGo(link.dataset.go));
  });
  dialog.addEventListener('pointerover', (event) => { const stop = stops.find(({ id }) => id === event.target.closest?.('[data-go]')?.dataset.go); if (stop) bead.style.rotate = `${-stop.angle}deg`; });
  dialog.addEventListener('focusin', (event) => { const stop = stops.find(({ id }) => id === event.target.closest?.('[data-go]')?.dataset.go); if (stop) bead.style.rotate = `${-stop.angle}deg`; });

  let said = '';
  return {
    open, close,
    show({ angle: next, place, text, first, last }) {
      angle = next; here = place;
      const a = (next * Math.PI) / 180;
      sun.style.transform = `translate(${(Math.cos(a) * 22.5).toFixed(1)}px, ${(-Math.sin(a) * 22.5).toFixed(1)}px)`;
      if (text === said) return;
      said = text;
      where.textContent = text;
      mini.setAttribute('aria-label', `Go to. You are here: ${text}`);
      back.disabled = first; on.disabled = last;
    },
  };
}
