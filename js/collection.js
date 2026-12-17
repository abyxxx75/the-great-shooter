import { createGalleryControls } from './collection-controls.js';
import { effects } from './effects.js';
import { createGalleryConsole } from './gallery-console.js';
import { createFilmPlayer } from './film-player.js';
import { createGames } from './games.js';
import { createGallerySound } from './gallery-sound.js';
import { createSeriesOpening } from './series-opening.js';

/* Native vertical scrolling moves a bounded horizontal strip; no wheel interception. */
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
  let playX = null; // the exact position while the film plays by itself; page scroll only lands on whole pixels
  hint.textContent = 'Scroll or drag the film strip to browse. Arrow keys also move through the photographs. Press and rub a negative to develop it.';
  const getState = () => ({
    pinned, travel: geometry.travel, cards: geometry.cards, width: geometry.width,
    x: filmX(), scrolled: pinned ? scrollY - geometry.start : viewport.scrollLeft,
  });
  function placeFilm(x) {
    playX = x;
    if (x !== null) window.scrollTo({ top: geometry.start + x, behavior: 'instant' });
    paint();
  }
  function filmX() {
    if (!pinned) return viewport.scrollLeft;
    return playX ?? clamp(scrollY - geometry.start, 0, geometry.travel);
  }
  const collection = location.pathname.split('/').pop().replace('.html', '');
  const opening = reduced.matches ? null : createSeriesOpening(hero, collection);
  const material = page.dataset.controlMaterial || 'lava';
  const soundtrack = createGallerySound({ stage, material });
  let desk = null; // the console, once it is built
  const games = createGames({ stage, viewport, frames, images, miniatures, reduced, getState, collection, onChange: () => desk?.show() });
  createGalleryControls({ viewport, reduced, seek, getState, startPhotoPress: event => games?.press(event) ?? false });
  const player = reduced.matches ? null : createFilmPlayer({
    holder: stage.querySelector('.dashboard__film'), viewport, getState,
    moveTo: placeFilm,
    onPlay: direction => desk?.showPlaying(direction),
  });
  images.forEach(image => { image.draggable = false; });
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
    const travel = Math.max(0, track.scrollWidth - width);
    // One vertical pixel advances the film one horizontal pixel. The sticky stage
    // releases only when the trailing edge of the last photograph is visible.
    run.style.height = pinned ? `${stage.offsetHeight + travel}px` : '';
    geometry = {
      width, travel,
      runHeight: run.offsetHeight,
      inset: parseFloat(getComputedStyle(track).paddingLeft),
      start: run.getBoundingClientRect().top + window.scrollY,
      heroStart: heroRun.getBoundingClientRect().top + window.scrollY,
      heroTravel: Math.max(1, heroRun.offsetHeight - hero.offsetHeight),
      heroHeight: hero.offsetHeight,
      cards: frames.map(frame => ({ left: frame.offsetLeft, width: frame.offsetWidth })),
      viewportHeight: window.innerHeight,
    };
    miniatures.forEach((miniature, index) => { miniature.style.flexGrow = geometry.cards[index].width; });
    // The slider's handle is a gate over the part of the film now on screen.
    slider.style.setProperty('--gate', `${Math.max(16, width / track.scrollWidth * slider.clientWidth)}px`);
    // Rotation can change the page scroll offset before the resize event. Use
    // the last painted frame and offset within it, measured on the old strip.
    if (previous?.inGallery && (previousMode !== pinned || previous.width !== width || previous.travel !== travel ||
        previous.start !== geometry.start)) {
      const leading = previous.x + previous.inset;
      const index = Math.max(0, previous.cards.findLastIndex(card => card.left <= leading));
      const oldFrame = previous.cards[index];
      const newFrame = geometry.cards[index];
      const oldEnd = previous.cards[index + 1]?.left ?? oldFrame.left + oldFrame.width;
      const newEnd = geometry.cards[index + 1]?.left ?? newFrame.left + newFrame.width;
      const fraction = clamp((leading - oldFrame.left) / (oldEnd - oldFrame.left));
      const destination = previous.travel > 0 && previous.x >= previous.travel - 1 ? travel :
        clamp(newFrame.left - geometry.inset + fraction * (newEnd - newFrame.left), 0, travel);
      if (!pinned) viewport.scrollLeft = destination;
      if (pinned || previousMode !== pinned) {
        window.scrollTo({ top: geometry.start + (pinned ? destination : 0), behavior: 'instant' });
      }
    }
    slider.disabled = travel === 0;
    if (!pinned) {
      [title, ...images].forEach(element => {
        element.style.removeProperty('transform');
        element.style.removeProperty('opacity');
      });
    }
  }

  function paint() {
    const y = window.scrollY;
    const g = geometry;
    const x = filmX();
    g.x = x;
    g.inGallery = y >= g.start - 1 && y <= g.start + (pinned ? g.travel : g.runHeight) + 1;
    if (pinned) {
      const p = clamp((y - g.heroStart) / g.heroTravel);
      opening?.open(clamp(p / .84));
      title.style.transform = `translate3d(0,${p * g.heroHeight * .12}px,0)`;
      title.style.opacity = 1 - clamp(p * 2.4);
      title.inert = p > .4;
      track.style.transform = `translate3d(${-x}px,0,0)`;
    }
    let first = frames.length - 1;
    let last = 0;
    const nearby = y + g.viewportHeight * 2 >= g.start && y < g.start + g.runHeight;
    g.cards.forEach((card, index) => {
      const left = card.left - x;
      const visibleWidth = Math.min(left + card.width, g.width) - Math.max(left, 0);
      if (visibleWidth >= (card.width - g.inset * 2) / 2) {
        first = Math.min(first, index);
        last = Math.max(last, index);
      }
      // Load neighboring frames ahead of time, including on fast scrollbar jumps.
      if (nearby && left > -card.width - g.width && left < g.width * 2) {
        images[index].loading = 'eager';
      }
    });
    const progress = g.travel ? clamp(x / g.travel) : 0;
    const value = String(Math.round(progress * 1000));
    if (slider.value !== value) slider.value = value;
    const visible = first === last ? String(first + 1) : `${first + 1}–${last + 1}`;
    const label = `Photographs ${visible} of ${frames.length}`;
    if (slider.getAttribute('aria-valuetext') !== label) {
      slider.setAttribute('aria-valuetext', label);
    }
    miniatures.forEach((miniature, index) => miniature.classList.toggle('is-here', index >= first && index <= last));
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

  function seek(destination, smooth = false) {
    player?.rest();
    destination = clamp(destination, 0, geometry.travel);
    const behavior = smooth && !reduced.matches ? 'smooth' : 'instant';
    if (pinned) window.scrollTo({ top: geometry.start + destination, behavior });
    else viewport.scrollTo({ left: destination, behavior });
    schedule();
  }

  function move(direction, edge, smooth = false) {
    if (!geometry) return;
    const x = filmX();
    const anchors = geometry.cards.map(card => clamp(card.left - geometry.inset, 0, geometry.travel));
    const target = direction > 0
      ? anchors.find(anchor => anchor > x + 1) ?? geometry.travel
      : anchors.findLast(anchor => anchor < x - 1) ?? 0;
    const destination = edge === 'start' ? 0 : edge === 'end' ? geometry.travel : target;
    seek(clamp(destination, 0, geometry.travel), smooth);
  }
  slider.addEventListener('input', () => {
    if (geometry) seek(Number(slider.value) / 1000 * geometry.travel);
  });
  viewport.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1, event.key === 'Home' ? 'start' : event.key === 'End' ? 'end' : undefined);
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
