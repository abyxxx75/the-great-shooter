import { createGalleryControls } from './collection-controls.js';
import { effects } from './effects.js';
import { createGalleryConsole } from './gallery-console.js';
import { createFilmPlayer } from './film-player.js';
import { createFilmStrip } from './film-strip.js';
import { createGames } from './games.js';
import { createGallerySound } from './gallery-sound.js';
import { createSeriesOpening } from './series-opening.js';

/* Native vertical scrolling moves the film sideways; no wheel interception. Scrolling has an end, the film itself is a
   loop: between the last photograph and the first one it runs over the join (`lag`), and the page stays where it is. */
const SOFT = 8; // how quickly the film follows; more is quicker

(() => {
  const page = document.querySelector('.collection-page');
  if (!page) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const heroRun = page.querySelector('.collection-hero-stage');
  const hero = page.querySelector('.collection-hero');
  const title = hero.querySelector('.collection-hero__title');
  const run = page.querySelector('.collection-run');
  const stage = run.querySelector('.collection-gallery');
  const viewport = run.querySelector('.collection-gallery__viewport');
  const track = run.querySelector('.collection-track');
  const frames = [...track.querySelectorAll('.collection-frame')];
  const images = frames.map(frame => frame.querySelector('img'));
  const slider = run.querySelector('.film-nav__range');
  const edge = run.querySelector('.film-edge');
  const perforations = [...run.querySelectorAll('.film-edge__holes')];
  // The dashboard's film is the whole gallery in miniature, frame for frame.
  const miniatures = images.map(image => {
    const miniature = new Image();
    miniature.alt = '';
    miniature.loading = 'lazy';
    miniature.src = image.getAttribute('src').replace('photos', 'thumbs');
    return miniature;
  });
  run.querySelector('.film-nav__frames').append(...miniatures);
  const hint = run.querySelector('#galleryHint');
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  let geometry;
  let request = 0;
  let needsMeasure = true;
  let pinned = false;
  let lag = 0; // how far the film is from where the page has scrolled to: it follows softly, and crosses the join
  let speed = 0; // of the lag, in pixels a second
  let easing = 0;
  let eased = 0;
  let laid = 0; // where the page was scrolled to for the film; anywhere else, the visitor scrolled
  let aim = 0; // the photograph the film rests on or is running to
  const count = frames.length;
  const mod = (value, size) => ((value % size) + size) % size;
  hint.textContent = 'Scroll, or press a photograph to bring it up. After the last one comes the first again. Arrow keys also move through the photographs. Under Orange scale, press and rub a negative to develop it.';
  const getState = () => {
    const x = filmX();
    const { start, travel, cards } = geometry;
    return {
      pinned, x, travel, loop: geometry.loop,
      cards: x > travel ? cards.map((card) => ({ left: card.left + joined(card, x), width: card.width })) : cards,
      pulled: Math.abs(scrollY - laid) > 2,
      away: scrollY < start - 2 || scrollY > start + travel + 2,
    };
  };
  const scrolledTo = () => clamp(scrollY - geometry.start, 0, geometry.travel);
  function filmX() {
    return pinned ? mod(scrolledTo() + lag, geometry.loop) : viewport.scrollLeft;
  }
  /** Over the join, the photographs that have gone by come round again behind the last one. */
  const joined = (card, x) => (pinned && x > geometry.travel && card.left + card.width <= x ? geometry.loop : 0);
  // Every photograph has its own place to rest: fully on the screen, and in the middle wherever the film allows it.
  function placeOf(x) {
    const { homes, loop } = geometry;
    const index = Math.max(0, homes.findLastIndex((home) => home <= x + 0.01));
    const next = homes[index + 1] ?? loop;
    return index + clamp((x - homes[index]) / (next - homes[index]));
  }
  function xOf(place) {
    const { homes, loop } = geometry;
    const turns = Math.floor(place / count);
    const index = Math.min(count - 1, Math.floor(place - turns * count));
    return turns * loop + homes[index] + ((homes[index + 1] ?? loop) - homes[index]) * (place - turns * count - index);
  }
  function stopEasing() {
    cancelAnimationFrame(easing);
    easing = lag = speed = 0;
  }
  /** Puts the film exactly at `x`. */
  function lay(x) {
    stopEasing();
    x = mod(x, geometry.loop);
    if (pinned) {
      window.scrollTo({ top: geometry.start + Math.min(x, geometry.travel), behavior: 'instant' });
      lag = x - scrolledTo();
      laid = scrollY;
    } else viewport.scrollLeft = x;
    paint();
  }
  /** The page goes there at once, and the film follows softly. `x` may lie before the start or after the end. */
  function runTo(x) {
    if (!pinned) { lay(x); return; }
    const from = filmX();
    const there = Math.min(mod(x, geometry.loop), geometry.travel);
    window.scrollTo({ top: geometry.start + there, behavior: 'instant' });
    lag = from - x + there - scrolledTo();
    if (!easing) { speed = 0; eased = performance.now(); easing = requestAnimationFrame(ease); }
    paint();
  }
  function ease(now) {
    const seconds = Math.min(0.25, Math.max(0, now - eased) / 1000);
    eased = now;
    const pull = speed + SOFT * lag; // a spring that never swings past its place
    const left = Math.exp(-SOFT * seconds);
    speed = (pull - SOFT * (lag + pull * seconds)) * left;
    lag = (lag + pull * seconds) * left;
    if (Math.abs(lag) < 0.5 && Math.abs(speed) < 8) easing = lag = speed = 0;
    else easing = requestAnimationFrame(ease);
    paint();
  }
  /** Nobody holds the film any more: it never stays on the join. */
  function settle() {
    const x = filmX();
    const { travel, loop } = geometry;
    if (x > travel) runTo(x > (travel + loop) / 2 ? loop : travel);
    else if (!easing) { lag = 0; paint(); }
  }
  function turnTo(place) {
    player?.rest();
    aim = mod(place, count);
    for (const near of [-1, 0, 1]) images[mod(aim + near, count)].loading = 'eager';
    runTo(xOf(place));
  }
  /** Brings up one photograph, the shorter way round. */
  function goTo(index) {
    const from = placeOf(filmX());
    turnTo(Math.round(from + mod(index - from + count / 2, count) - count / 2));
  }
  const collection = location.pathname.split('/').pop().replace('.html', '');
  const opening = reduced.matches ? null : createSeriesOpening(hero, collection);
  const material = page.dataset.controlMaterial || 'lava';
  const soundtrack = createGallerySound({ stage, material });
  let desk = null; // the console, once it is built
  const games = createGames({ stage, viewport, frames, images, miniatures, reduced, getState, collection, onChange: () => desk?.show() });
  createGalleryControls({ viewport, reduced, getState, startPhotoPress: event => games?.press(event) ?? false,
    seek(x) { player?.rest(); lay(x); },
    onLetGo: settle,
    // A press brings up the photograph under it, and on the one already there the next.
    onPress(event) {
      const { x, cards } = getState();
      const along = x + event.clientX - viewport.getBoundingClientRect().left;
      const index = cards.findIndex(({ left, width }) => along >= left && along <= left + width);
      if (index >= 0) goTo(index === aim ? aim + 1 : index);
    },
  });
  const player = reduced.matches ? null : createFilmPlayer({
    holder: stage.querySelector('.dashboard__film'), viewport, getState,
    moveTo: x => (x === null ? settle() : lay(x)),
    onPlay: direction => desk?.showPlaying(direction),
  });
  const strip = createFilmStrip({
    strip: run.querySelector('.film-nav'), miniatures,
    onPull(place) { player?.rest(); lay(xOf(place)); },
    onPick: turnTo,
  });
  [...images, ...miniatures].forEach(image => { image.draggable = false; });
  // The small copy stands in until a photograph has arrived.
  images.forEach((image, index) => { image.parentElement.style.background = `center / cover url("${miniatures[index].getAttribute('src')}")`; });
  Object.assign(slider, { min: 1, max: count, step: 1, disabled: false });
  desk = createGalleryConsole({ stage, material, track: soundtrack, games, player });

  function measure() {
    const previous = geometry;
    const previousMode = pinned;
    pinned = !reduced.matches;
    page.classList.toggle('collection-motion', pinned);
    run.classList.toggle('is-pinned', pinned);
    if (pinned) viewport.scrollLeft = 0;
    else track.style.removeProperty('transform');
    const width = viewport.clientWidth;
    // The gallery keeps room for the logo above its film. The sentence before it needs to know how much,
    // so the space above and below it can match.
    page.style.setProperty('--gallery-head', `${edge.offsetTop}px`);
    const cards = frames.map(frame => ({ left: frame.offsetLeft, width: frame.offsetWidth }));
    const inset = parseFloat(getComputedStyle(track).paddingLeft); // the same as the gap between two photographs
    const loop = cards.at(-1).left + cards.at(-1).width; // once round: from here on the first photograph comes again
    const travel = Math.max(1, loop + inset - width);
    const homes = cards.map(card => Math.min(card.left - inset, Math.max(card.left + card.width + inset - width, (card.left + card.width / 2) * travel / (loop + inset))));
    // One vertical pixel advances the film one horizontal pixel. The sticky stage
    // releases only when the trailing edge of the last photograph is visible.
    run.style.height = pinned ? `${stage.offsetHeight + travel}px` : '';
    geometry = {
      width, travel, loop, homes, cards, inset,
      runHeight: run.offsetHeight,
      start: run.getBoundingClientRect().top + window.scrollY,
      heroStart: heroRun.getBoundingClientRect().top + window.scrollY,
      heroTravel: Math.max(1, heroRun.offsetHeight - hero.offsetHeight),
      heroHeight: hero.offsetHeight,
      viewportHeight: window.innerHeight,
    };
    // Rotation can change the page scroll offset before the resize event, so the film goes back to the photograph last painted.
    if (previous?.inGallery && (previousMode !== pinned || previous.width !== width || previous.travel !== travel ||
        previous.start !== geometry.start)) {
      stopEasing();
      const destination = Math.min(xOf(previous.place), travel);
      if (!pinned) viewport.scrollLeft = destination;
      if (pinned || previousMode !== pinned) {
        window.scrollTo({ top: geometry.start + (pinned ? destination : 0), behavior: 'instant' });
      }
    }
    if (!pinned) {
      [title, ...frames].forEach(element => {
        element.style.removeProperty('transform');
        element.style.removeProperty('opacity');
      });
    }
  }

  function paint() {
    const y = window.scrollY;
    const g = geometry;
    const x = filmX();
    g.place = placeOf(x);
    if (!easing) aim = Math.round(g.place) % count;
    g.inGallery = y >= g.start - 1 && y <= g.start + (pinned ? g.travel : g.runHeight) + 1;
    if (pinned) {
      const p = clamp((y - g.heroStart) / g.heroTravel);
      opening?.open(clamp(p / .84));
      title.style.transform = `translate3d(0,${p * g.heroHeight * .12}px,0)`;
      title.style.opacity = 1 - clamp(p * 2.4);
      title.inert = p > .4;
      track.style.transform = `translate3d(${-x}px,0,0)`;
    }
    const nearby = y + g.viewportHeight * 2 >= g.start && y < g.start + g.runHeight;
    g.cards.forEach((card, index) => {
      const shift = joined(card, x);
      const left = card.left - x + shift;
      const visibleWidth = Math.min(left + card.width, g.width) - Math.max(left, 0);
      if (pinned) frames[index].style.transform = shift ? `translate3d(${shift}px,0,0)` : '';
      miniatures[index].classList.toggle('is-here', visibleWidth >= (card.width - g.inset * 2) / 2);
      // Load neighboring frames ahead of time, including on fast scrollbar jumps.
      if (nearby && left > -card.width - g.width && left < g.width * 2) {
        images[index].loading = 'eager';
      }
    });
    strip.show(g.place);
    if (slider.value !== String(aim + 1)) slider.value = aim + 1;
    const label = `Photograph ${aim + 1} of ${count}`;
    if (slider.getAttribute('aria-valuetext') !== label) slider.setAttribute('aria-valuetext', label);
    // Only the sprocket pattern moves: the slider remains a fixed, usable target.
    perforations.forEach(strip => {
      strip.style.transform = reduced.matches ? 'none' : `translate3d(${-x % 20}px,0,0)`;
    });
  }

  // The controls come and go from the footer, and on a phone they change the gallery's layout above it.
  effects.listen(() => {
    const before = run.getBoundingClientRect().bottom;
    measure();
    if (before < window.innerHeight) window.scrollBy({ top: run.getBoundingClientRect().bottom - before, behavior: 'instant' });
    paint();
  });

  function schedule(remeasure = false) {
    needsMeasure ||= remeasure;
    if (request) return;
    request = requestAnimationFrame(() => {
      request = 0;
      if (needsMeasure) {
        needsMeasure = false;
        measure();
      }
      paint();
    });
  }

  slider.addEventListener('input', () => goTo(Number(slider.value) - 1));
  // The slider has two ends, the film has none.
  slider.addEventListener('keydown', event => {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!way) return;
    event.preventDefault();
    goTo(aim + way);
  });
  viewport.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const index = { ArrowLeft: aim - 1, ArrowRight: aim + 1, Home: 0, End: count - 1 }[event.key];
    if (index === undefined) return;
    event.preventDefault();
    goTo(index);
  });
  window.addEventListener('scroll', () => schedule(), { passive: true });
  viewport.addEventListener('scroll', () => schedule(), { passive: true });
  window.addEventListener('resize', () => schedule(true));
  window.addEventListener('pageshow', () => schedule(true));
  reduced.addEventListener('change', () => schedule(true));
  document.fonts?.ready.then(() => schedule(true));
  document.addEventListener('tgs:intro-ready', () => schedule(true));

  // Measure immediately so restored scroll positions use the full gallery height.
  measure();
  needsMeasure = false;
  paint();
})();
