/* The treasure hunt of the 2D site. A few fireflies lead you, without a word, to what the site hides: they leave your
   hand, fly to the nearest thing you have not found yet, light its edge and come back for you. After two trips they try
   another one. There are as many fireflies as things left to find: each find sends one home into a hole of the film at
   the left edge of the screen. Plain controls that you can already see are left alone. The finds last for the visit. */
import { effects } from './effects.js';
import { sharpest, onResolution } from './full-resolution.js';
import { visit } from './visit.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const TRIP = 7.4; // seconds from your hand to the thing, round it and back
const REST = 40; // seconds before they try again what you did not follow
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const one = (query) => document.querySelector(query);
const played = () => effects.on('controls');

/* `at()` is where it is (nothing while it cannot be used), `round` its corners, `later` puts it behind the others,
   `click`, `press` and `over` are the part of the page that counts as finding it, `done()` finds it by its effect. */
const FINDS = [
  { id: 'menu', at: () => one('.film-menu__edge') && new DOMRect(0, 0, 14, 132), round: 2, later: 500, done: () => one('.film-menu.is-open') },
  { id: 'lens', at: () => { const lens = one('.series__lens'); return lens && lens.offsetWidth < 320 ? lens : null; }, click: '.collection-hero-stage' },
  { id: 'console', at: () => (played() ? null : handle() ?? one('.orange-scale')), round: 12, done: played },
  { id: 'develop', at: () => played() && one('.collection-frame'), round: 12, press: '.collection-gallery__viewport' },
  { id: 'roll', at: () => played() && found.has('develop') && one('.secret-hole'), round: 4, click: '.secret-hole' },
  { id: 'cinema', at: () => one('.way') ?? one('.tool--reel:not([aria-disabled="true"])'), round: 24, done: () => visit.get('cinema-from') },
  { id: 'moon', at: () => one('.footer__arc a[href="night.html"]'), round: 16, over: '.footer__arc a[href="night.html"]' },
  { id: 'deep', at: () => one('.top-bar:not(.is-at-footer) .sun-switch'), round: 22, later: 420, click: '.sun-switch' },
];
let found = new Set(visit.get('finds') ?? []);
let lit = new Set(found); // the holes that glow: a new find has to fly there first

/** The brass handle of the drawer, while it is on screen. */
function handle() {
  const box = one('.drawer')?.getBoundingClientRect();
  return box?.width && box.bottom > 0 && box.top < innerHeight ? new DOMRect(box.left + box.width / 2 - 52, box.top + 4, 104, 24) : null;
}
function place(find) {
  const part = find.at();
  const box = part && (part.getBoundingClientRect?.() ?? part);
  if (!box?.width || !box.height) return null;
  const w = box.width / 2, h = box.height / 2;
  return { id: find.id, x: box.left + w, y: box.top + h, w, h, r: Math.min(find.round ?? 999, w, h), later: find.later ?? 0 };
}

export function createFireflies() {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'fireflies' });
  const lamp = Object.assign(document.createElement('div'), { className: 'fireflies-lamp' });
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(lamp, canvas);
  const c = canvas.getContext('2d');
  const size = { w: 0, h: 0 };
  let hand = { x: innerWidth / 2, y: innerHeight * 0.6 };
  let quiet = 0; // seconds since the last scroll or press
  let pressed = false;
  let target = null;
  let presence = 0;
  let trip = 0, trips = 0;
  let feast = -1; // seconds into the last dance, once everything is found
  const tired = new Map(); // what was not followed, and until when it rests
  const sparks = [];

  const dot = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  {
    const d = dot.getContext('2d'), light = d.createRadialGradient(32, 32, 0, 32, 32, 32);
    [[0, 'rgba(255,250,232,1)'], [0.14, 'rgba(255,214,140,.95)'], [0.4, 'rgba(255,146,36,.34)'], [1, 'rgba(237,128,0,0)']].forEach(([at, colour]) => light.addColorStop(at, colour));
    d.fillStyle = light; d.fillRect(0, 0, 64, 64);
  }
  const glow = (x, y, r, strength = 1) => { c.globalAlpha = clamp(strength); c.drawImage(dot, x - r, y - r, r * 2, r * 2); };
  const makeFly = (i) => ({ x: hand.x, y: hand.y, vx: 0, vy: 0, trail: [], late: i * 0.16, own: i * 2.39, size: i ? 11 + (i * 5) % 7 : 32 });
  let flies = FINDS.filter(({ id }) => !found.has(id)).map((_, i) => makeFly(i));

  /* ---------- the film at the left edge ---------- */
  const hole = (i) => ({ x: 7, y: (Math.floor(size.h / 40) - FINDS.length / 2 + i) * 20 + 10 });
  function drawFilm(time) {
    FINDS.forEach(({ id }, i) => {
      if (!lit.has(id)) return;
      const { x, y } = hole(i);
      c.globalAlpha = 1; c.fillStyle = '#ffb04a';
      c.beginPath(); c.roundRect(x - 3, y - 6, 6, 12, 1.5); c.fill();
      glow(x, y, 17 + Math.sin(time * 1.4 - i * 0.5) * 2, 0.8);
    });
  }

  /* ---------- finding ---------- */
  function find(id) {
    if (found.has(id)) return;
    const item = FINDS.find((one_) => one_.id === id);
    const spot = place(item) ?? target ?? hand;
    const from = { x: Math.min(size.w - 12, Math.max(12, spot.x)), y: Math.min(size.h - 12, Math.max(12, spot.y)) };
    found.add(id);
    visit.set('finds', [...found]);
    if (flies.length > 1 || found.size === FINDS.length) flies.pop();
    if (still.matches) { lit.add(id); return; }
    const to = hole(FINDS.indexOf(item));
    for (let i = 0; i < 26; i++) {
      const turn = Math.random() * TAU, reach = 60 + Math.random() * 170;
      sparks.push({ from, to, out: { x: from.x + Math.cos(turn) * reach, y: from.y + Math.sin(turn) * reach }, age: -i * 0.014, life: 1.1 + Math.random() * 0.5, size: i ? 5 + Math.random() * 8 : 22, id: i ? null : id });
    }
  }
  function drawSparks(seconds) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.age += seconds;
      if (s.age < 0) continue;
      const t = clamp(s.age / s.life), k = ease(t), u = 1 - k;
      glow(u * u * s.from.x + 2 * u * k * s.out.x + k * k * s.to.x, u * u * s.from.y + 2 * u * k * s.out.y + k * k * s.to.y, s.size * (1 - k * 0.5), 1 - k * 0.3);
      if (t < 1) continue;
      sparks.splice(i, 1);
      if (s.id) lit.add(s.id);
    }
  }

  /* ---------- where to lead ---------- */
  function choose(now) {
    const free = FINDS.filter(({ id }) => !found.has(id));
    const pick = (rested) => {
      let best = null, next = null;
      for (const item of free) {
        const spot = place(item);
        if (!spot) continue;
        const onScreen = spot.x > -4 && spot.x < size.w && spot.y > 0 && spot.y < size.h - 8;
        if (onScreen) {
          if (rested && tired.get(item.id) > now) continue;
          const far = Math.hypot(spot.x - hand.x, spot.y - hand.y) + spot.later - (target?.id === spot.id ? 160 : 0);
          if (!best || far < best.far) best = { ...spot, far };
        } else if (spot.y >= size.h - 8 && !spot.later && !(rested && tired.get('down') > now)) next = { id: 'down', x: size.w / 2, y: size.h + 26, w: 60, h: 10, r: 10 };
      }
      return best && !(best.later && next) ? best : next ?? best; // what lies further down the page comes before the way out of it
    };
    return pick(true) ?? pick(false);
  }
  /** A point on the way round it. */
  function walk({ x, y, w, h, r }, share) {
    w += 7; h += 7;
    if (Math.abs(w - h) < 4 && r > w - 10) { const a = share * TAU; return { x: x + Math.cos(a) * w, y: y + Math.sin(a) * h }; }
    let s = (((share % 1) + 1) % 1) * 4 * (w + h);
    if (s < 2 * w) return { x: x - w + s, y: y - h };
    s -= 2 * w;
    if (s < 2 * h) return { x: x + w, y: y - h + s };
    s -= 2 * h;
    if (s < 2 * w) return { x: x + w - s, y: y + h };
    return { x: x - w, y: y + h - (s - 2 * w) };
  }
  /** The edge of the thing, lit where the first firefly is. */
  function drawEdge({ x, y, w, h, r }, at, strength) {
    let light = '#ffb04a';
    if (at) {
      light = c.createRadialGradient(at.x, at.y, 0, at.x, at.y, 90);
      light.addColorStop(0, '#ffe9c4'); light.addColorStop(0.3, '#ffb04a'); light.addColorStop(1, 'rgba(237,128,0,0)');
    }
    c.strokeStyle = light;
    for (const [width, alpha] of [[14, 0.16], [6, 0.32], [2, 1]]) {
      c.lineWidth = width; c.globalAlpha = alpha * strength;
      c.beginPath(); c.roundRect(x - w - 3, y - h - 3, w * 2 + 6, h * 2 + 6, r + 3); c.stroke();
    }
  }

  /* ---------- flying ---------- */
  function fly(one_, goal, seconds, strength) {
    const pull = 46, drag = 10.6;
    one_.vx += ((goal.x - one_.x) * pull - one_.vx * drag) * seconds; one_.vy += ((goal.y - one_.y) * pull - one_.vy * drag) * seconds;
    one_.x += one_.vx * seconds; one_.y += one_.vy * seconds;
    one_.trail.unshift([one_.x, one_.y]);
    if (one_.trail.length > (one_.size > 20 ? 26 : 10)) one_.trail.pop();
    if (strength < 0.01) return;
    one_.trail.forEach(([x, y], k) => { const left = 1 - k / one_.trail.length; glow(x, y, one_.size * 0.5 * left, left ** 2 * 0.4 * strength); });
  }
  function drawFlies(seconds, time) {
    const near = target && Math.hypot(Math.max(0, Math.abs(target.x - hand.x) - target.w), Math.max(0, Math.abs(target.y - hand.y) - target.h)) < 90;
    trip += seconds;
    if (near && trip > 5.8) trip = 3; // you are there: they stay
    else if (trip > TRIP + 1) { trip = 0; trips += 1; if (trips > 1 && target) { tired.set(target.id, time + REST); target = null; } }
    flies.forEach((one_, i) => {
      const t = Math.max(0, trip - one_.late), own = time * (1.1 + i * 0.13) + one_.own;
      const home = { x: hand.x + Math.cos(own * 2.1) * (34 + i * 8), y: hand.y - 20 + Math.sin(own * 2.9) * (22 + i * 6) };
      let goal = home;
      if (target) {
        const there = walk(target, t * 0.42 + i * 0.012);
        const way = t < 1.3 ? 0 : t < 3 ? ease((t - 1.3) / 1.7) : t < 6.1 ? 1 : 1 - ease(clamp((t - 6.1) / 1.3));
        const dx = there.x - home.x, dy = there.y - home.y, far = Math.hypot(dx, dy) || 1;
        const sway = Math.sin(way * Math.PI) * Math.min(90, far * 0.24) * Math.sin(own * 1.7 + way * 5); // never in a straight line
        goal = { x: mix(home.x, there.x, way) - (dy / far) * sway, y: mix(home.y, there.y, way) + (dx / far) * sway };
        if (!i && way > 0.9) drawEdge(target, one_, presence * clamp((way - 0.9) * 10));
      }
      fly(one_, goal, seconds, presence);
      const beat = 0.72 + 0.28 * Math.sin(time * 7 + one_.own * 3) * Math.sin(time * 2.3 + one_.own);
      glow(one_.x, one_.y, one_.size * (0.8 + beat * 0.4), beat * presence);
    });
    if (flies[0]) lamp.style.transform = `translate(${flies[0].x}px, ${flies[0].y}px)`;
  }
  /** Everything is found: they leave the film once more, dance across the whole screen and go home. */
  function drawFeast(seconds, time) {
    if (feast < 0) { feast = 0; visit.set('feast', true); flies = FINDS.map((_, i) => Object.assign(makeFly(i), hole(i), { size: 20 + (i % 3) * 6 })); }
    feast += seconds;
    const out = feast < 1 ? ease(feast) : feast > 6.5 ? 1 - ease(clamp((feast - 6.5) / 1.2)) : 1;
    flies.forEach((one_, i) => {
      const a = feast * 1.5 - i * 0.2, to = hole(i);
      const goal = { x: mix(to.x, size.w / 2 + Math.sin(a) * size.w * 0.38, out), y: mix(to.y, size.h / 2 + Math.sin(a * 2 + 0.6) * size.h * 0.3, out) };
      const left = clamp((8.6 - feast) / 0.6);
      fly(one_, goal, seconds, left);
      glow(one_.x, one_.y, one_.size * (0.9 + 0.1 * Math.sin(time * 9 + i)), left);
    });
    if (feast > 8.6) flies = [];
  }

  /* ---------- every picture ---------- */
  let frame = 0, last = 0, look = 0;
  function paint(now) {
    frame = 0;
    const seconds = Math.min(0.04, Math.max(0, (now - last) / 1000)), time = now / 1000;
    last = now;
    quiet += seconds;
    look -= seconds;
    for (const { id, done } of FINDS) if (done && !found.has(id) && done()) find(id);
    if (look < 0) { // looking for the next thing means measuring the page, so not on every picture
      look = 0.16;
      const next = choose(time);
      if (next?.id !== target?.id) { presence = Math.min(presence, 0.4); trip = 0.6; trips = 0; }
      target = next;
    } else if (target && target.id !== 'down') {
      const now_ = place(FINDS.find(({ id }) => id === target.id));
      if (now_) Object.assign(target, now_);
    }
    const busy = pressed || quiet < 0.6 || !target || one('.film-menu.is-open') || one('.way-in');
    presence += ((busy ? 0 : 1) - presence) * (1 - Math.exp(-seconds * (busy ? 8 : 2.4)));
    c.clearRect(0, 0, size.w, size.h);
    drawFilm(still.matches ? 0 : time);
    const complete = lit.size === FINDS.length;
    if (still.matches) { if (target && target.id !== 'down') drawEdge(target, null, presence); } else if (complete) { if (!visit.get('feast') || feast >= 0) drawFeast(seconds, time); } else drawFlies(seconds, time);
    lamp.style.opacity = still.matches || complete ? 0 : presence;
    drawSparks(seconds);
    if (complete && !sparks.length && !flies.length) return; // nothing moves any more
    frame = requestAnimationFrame(paint);
  }
  function run() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(paint); } }
  function fit() {
    const density = sharpest(1.5);
    size.w = innerWidth; size.h = innerHeight;
    canvas.width = size.w * density; canvas.height = size.h * density;
    c.setTransform(density, 0, 0, density, 0, 0);
    run();
  }

  const listen = (types, answer) => types.forEach((type) => addEventListener(type, answer, { capture: true, passive: true }));
  const counts = (kind, event) => { const item = FINDS.find((one_) => one_[kind] && !found.has(one_.id) && event.target.closest?.(one_[kind])); if (item && (item.id !== 'develop' || played())) find(item.id); };
  listen(['pointermove', 'pointerdown'], (event) => { hand = { x: event.clientX, y: event.clientY }; });
  listen(['pointerdown'], (event) => { pressed = true; quiet = 0; counts('press', event); });
  listen(['pointerup', 'pointercancel'], () => { pressed = false; quiet = 0; });
  listen(['scroll', 'wheel', 'touchmove', 'keydown'], () => { quiet = 0; });
  listen(['click'], (event) => counts('click', event));
  listen(['pointerover', 'focusin'], (event) => counts('over', event));
  addEventListener('resize', fit);
  onResolution(fit);
  addEventListener('pageshow', (event) => { if (!event.persisted) return; pressed = false; found = new Set(visit.get('finds') ?? found); lit = new Set(found); run(); });

  if (document.documentElement.classList.contains('intro-pending')) document.addEventListener('tgs:intro-ready', fit, { once: true });
  else fit();
}
