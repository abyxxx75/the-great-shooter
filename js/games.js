/* Develop the roll, then watch it in the cinema. In the old film look the photographs are negatives to rub clear; the
   cinema (cinema.html, the same one as from the home page) is the reward, and its button is locked until the whole roll
   has been developed once. */
import { effects } from './effects.js';
import { keepFitted, sharpest } from './full-resolution.js';
import { createDevelop } from './game-develop.js';
import { createPhotoSurface } from './photo-surface.js';
import { visit } from './visit.js';
import { enterCinema } from './way-in.js';

const icon = (path, name = '') => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="${name}">${path}</svg>`;
const REEL = icon('<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2.6a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4Zm0 9.4a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4ZM7.3 9.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4Zm9.4 0a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4Z"/>');

/** `onChange()` is called when the look of the photographs changes. */
export function createGames({ stage, viewport, frames, images, miniatures, reduced, getState, collection, onChange }) {
  if (reduced.matches) return null; // both are made of movement
  const holder = stage.querySelector('.collection-gallery__frame');
  const layer = (name) => {
    const canvas = Object.assign(document.createElement('canvas'), { className: name });
    canvas.setAttribute('aria-hidden', 'true');
    holder.append(canvas);
    return canvas;
  };
  const surface = createPhotoSurface(layer('gallery-surface'), images);
  if (!surface) return null;
  const playCanvas = layer('gallery-play');
  const context = playCanvas.getContext('2d');
  const view = { width: 0, height: 0 };
  let developing = false; // the negatives are out
  let visible = false;
  let frame = 0;
  let last = 0;
  let time = 0;
  let hold = null; // the pointer now pressing, and where it is

  const makeButton = (className, label, html) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', className, title: label, innerHTML: html });
    button.setAttribute('aria-label', label);
    return button;
  };
  const button = makeButton('tool tool--reel gd-button gd-glass gd-button-icon', 'Cinema', REEL);
  stage.querySelector('.dashboard__start').append(button);
  const EARNED = `projector-${collection}`;
  let earned = visit.get(EARNED) ?? false;

  /** The hidden button is the last hole in the film, bottom right. On an unfinished roll it develops everything;
      on a finished one it puts the negatives back. */
  const secret = makeButton('secret-hole', '', '');
  secret.tabIndex = -1;
  secret.setAttribute('aria-hidden', 'true');
  secret.addEventListener('click', () => {
    if (!effects.on('hue')) return;
    if (develop.finished()) develop.reset();
    else develop.finishAll();
    choose(true);
  });
  stage.querySelector('.dashboard').append(secret);

  function showLock() {
    button.title = earned ? 'Cinema' : 'Cinema, locked until every photograph is developed';
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-disabled', String(!earned));
  }
  const isNatural = () => !effects.on('hue') || develop.finished();
  const openCinema = () => enterCinema(button, `cinema.html?reel=${collection}`);

  const develop = createDevelop({
    miniatures, collection,
    onProgress: showProgress,
    onRollFinished() {
      earned = true;
      visit.set(EARNED, true);
      showLock();
      onChange();
      button.classList.add('is-unlocked');
      setTimeout(() => {
        if (develop.finished() && visible && !document.hidden && effects.on('controls')) openCinema(); // the reward comes up by itself
      }, 960); // after the unlocking, as long as in css/gallery-effects.css
    },
  });

  function showProgress(share) {
    button.style.setProperty('--progress', share);
    showLock();
  }

  /** Warm light on the film: under the pressing hand, or showing how it is done before the first touch. */
  function drawLight(x, y, radius, strength) {
    const light = context.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, `rgba(255,214,168,${strength})`);
    light.addColorStop(1, 'rgba(255,170,90,0)');
    context.fillStyle = light;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function drawHint() {
    const { x, cards } = getState();
    const card = cards.find((item) => item.left + item.width - x > view.width * 0.5) ?? cards[0];
    const beat = (time * 0.45) % 1;
    const centre = card.left - x + card.width / 2;
    for (let i = 0; i < 12; i++) {
      const t = Math.max(0, beat - i * 0.012);
      const along = t * t * (3 - 2 * t);
      drawLight(centre + (along - 0.5) * 140, view.height * 0.55 + Math.sin(along * Math.PI * 3) * 16, 18 - i, Math.sin(beat * Math.PI) * 0.4 * (1 - i / 12));
    }
  }

  function tick(now) {
    const seconds = Math.max(0, Math.min(0.04, (now - last) / 1000));
    last = now;
    time += seconds;
    context.clearRect(0, 0, view.width, view.height);
    if (hold) pourAt(hold.point, 2.4 * seconds * 20);
    develop.step(seconds, hold ? photoAt(hold.point)?.index : undefined);
    const { x, cards } = getState();
    const drawn = surface.draw({ x, cards, time, masks: develop.masks });
    frames.forEach((item, index) => item.classList.toggle('is-on-surface', drawn.has(index)));
    if (hold) drawLight(hold.point.x, hold.point.y, 56, 0.5);
    else if (develop.untouched()) drawHint();
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!developing) {
      context.clearRect(0, 0, view.width, view.height);
      surface.clear();
      frames.forEach((item) => item.classList.remove('is-on-surface'));
    } else if (visible && view.width && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function choose(next) {
    developing = next;
    hold = null;
    develop.showStrip(developing);
    update();
    onChange();
  }
  button.addEventListener('click', () => {
    if (earned) { openCinema(); return; }
    // Still locked: a small shake, and the negatives come up to show the way.
    button.animate({ translate: ['0', '-4px', '4px', '-2px', '0'] }, 320);
    setNatural(false);
  });
  /** The film look brings the negatives, also on a roll that was already developed. */
  function setNatural(natural) {
    if (natural === isNatural()) return;
    if (natural) { effects.set('hue', false); return; }
    if (develop.finished()) develop.reset();
    if (effects.on('hue')) choose(true);
    else effects.set('hue', true);
  }
  const toPoint = (event) => {
    const box = viewport.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  function photoAt(point) {
    const { x, cards } = getState();
    const along = x + point.x;
    const index = cards.findIndex((card) => along >= card.left && along <= card.left + card.width);
    return index < 0 ? null : { index, shareX: (along - cards[index].left) / cards[index].width, shareY: point.y / view.height };
  }
  function pourAt(point, amount) {
    const spot = photoAt(point);
    if (spot) develop.pour(spot, amount);
  }
  viewport.addEventListener('pointermove', (event) => {
    if (hold?.id !== event.pointerId) return;
    const point = toPoint(event);
    // Fill the gap since the last event, so a quick rub leaves a whole stroke.
    const steps = Math.ceil(Math.hypot(point.x - hold.point.x, point.y - hold.point.y) / 16);
    for (let i = 1; i <= steps; i++) {
      pourAt({ x: hold.point.x + ((point.x - hold.point.x) * i) / steps, y: hold.point.y + ((point.y - hold.point.y) * i) / steps }, 0.6);
    }
    hold.point = point;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    viewport.addEventListener(type, (event) => {
      if (hold?.id === event.pointerId) hold = null;
    });
  }

  keepFitted(playCanvas, () => {
    const density = sharpest(2);
    view.width = playCanvas.clientWidth;
    view.height = playCanvas.clientHeight;
    playCanvas.width = Math.round(view.width * density);
    playCanvas.height = Math.round(view.height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    surface.resize(view.width, view.height);
    update();
  });
  new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; update(); }, { rootMargin: '200px' }).observe(stage);
  document.addEventListener('visibilitychange', update);
  showProgress(develop.progress());
  // A visitor who already developed this roll comes back to finished photographs.
  let hue = effects.on('hue');
  choose(!isNatural());
  effects.listen(() => {
    const before = hue;
    hue = effects.on('hue');
    if (hue !== before) choose(!isNatural());
  });

  return {
    isNatural, setNatural,
    /** True when the press develops a negative. On a photograph that is already developed, a drag moves the film instead. */
    press(event) {
      if (!developing || hold) return false;
      const point = toPoint(event);
      const spot = photoAt(point);
      if (!spot || develop.masks[spot.index].done) return false;
      pourAt(point, 1);
      hold = { id: event.pointerId, point };
      viewport.setPointerCapture(event.pointerId);
      return true;
    },
  };
}
