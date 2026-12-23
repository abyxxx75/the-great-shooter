/* The journey: the camera, the lake and the picture house, one after the other. This file knows where you are, moves
   you, and tells the others what to draw. Each part also opens by itself: ?at=lake, ?at=house, ?at=cinema, &light=night. */
import { createSpotlight } from '../../vendor/great-designer-ds/dist/effects/index.js';
import { effects } from '../../js/effects.js';
import { loadSound } from '../../js/recordings.js';
import { REELS } from '../../js/reels.js';
import { sound, speaker } from '../../js/sound.js';
import { createWeatherSound } from '../../js/weather-sound.js';
import { createWeather } from '../../js/weather.js';
import { createDial } from './dial.js';
import { createSunSwitch } from '../../js/sun-switch.js';
import { createFinish, spotOf } from './finish.js';
import { M, add, clamp, createEngine, ease, makeView, mirrorView, mix, mix3, smooth, times } from './gl.js';
import { createHall, HALL, HOUSE } from './house.js';
import { createOpening } from './opening.js';
import { later, laterPicture, nowCalm } from './later.js';
import { slowLine } from '../../js/line.js';
import { lightAt, onSky, PLACES, placeAt, skyPoint } from './light.js';
import { isUpright, wideSky } from '../../js/sun-path.js';
import * as S from './shaders.js';
import { SCREEN } from './back.js';
import { createGrips } from './grips.js';
import { createStep } from './step-back.js';
import { createRoomSounds } from './room-sounds.js';
import { createThings } from './things.js';
import { createLens } from './lens.js';
import { createPlay } from './play.js';
import { createCord } from './cord.js';
import { createRoom, ROOMS } from './room.js';
import { makePace } from './pace.js';
import { createRoomSwitch, lastRoom } from './room-switch.js';
import { createStudio, PORT, RING, SHUTTER } from './studio.js';
import { createTheatre, FILM } from './theatre.js';
import { createViewer } from './viewer.js';
import { createWorld, layWay } from './world.js';
import { fullResolution, onResolution, sharpest } from '../../js/full-resolution.js';

const $ = (selector) => document.querySelector(selector);
const asked = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => calm.matches;
const touch = matchMedia('(hover: none)');
const pause = () => new Promise((resolve) => { setTimeout(resolve, 0); });
const canvas = $('.view');
const engine = createEngine(canvas);

/* The five photographs of Water Front that only the first 3D site shows. With them there are 86, as the count says. */
const ONLY_HERE = { waterfront: ['waterfront-05.jpg', 'waterfront-19.jpg', 'waterfront-21.jpg', 'waterfront-22.jpg', 'waterfront-27.jpg'] };
const SOON = 8, PAST = 2.6, KEEP = 12; // how many stops ahead a photograph rises, behind you sinks, and is put away
const SHAPES = { 'daybreak-02.jpg': 1600 / 1200, 'daybreak-03.jpg': 1600 / 843, 'noon-05.jpg': 1600 / 786, 'noon-22.jpg': 16 / 9, 'noon-23.jpg': 16 / 9, 'night-02.jpg': 4 / 3, 'night-04.jpg': 4 / 3, 'waterfront-20.jpg': 1284 / 2278 };

if (!engine) { $('.no-view').hidden = false; $('.opening').remove(); window.tgsSun.land(); } else start().catch((problem) => { console.error(problem); $('.no-view').hidden = false; $('.opening')?.remove(); window.tgsSun.land(); });

async function start() {
  const { gl } = engine;
  const small = Math.min(innerWidth, innerHeight) < 600;
  createSpotlight();

  /* ---------- building the place, piece by piece, behind the shut blades ---------- */
  const cloth = engine.target({ format: gl.RGBA8, repeat: true, mips: true });
  const waves = engine.target({ format: gl.RGBA16F, repeat: true, mips: true });
  for (const [target, source, side] of [[cloth, S.CLOTH, 512], [waves, S.WAVES, 512]]) {
    target.resize(side, side);
    target.open();
    gl.disable(gl.DEPTH_TEST);
    engine.program('tile', ...source).use();
    engine.cover();
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  const opening = createOpening({ engine, canvas });
  opening.come(0.66);
  await pause();
  const finish = createFinish(engine, canvas, cloth);
  opening.come(0.72);
  await pause();
  const world = createWorld(engine, cloth, { small });
  await Promise.all([document.fonts.load('700 118px Satoshi'), document.fonts.load('500 66px Satoshi')]).catch(() => {});
  opening.come(0.84);
  await pause();
  const lens = createLens(engine), room = createRoom(engine, cloth, { still, many: (id) => howMany({ id }), sounds: createRoomSounds({ hear: () => (hear && !sound.isMuted() ? hear : null), snap: (...a) => snap(...a), tick: (loud, rate, later) => playClip('click.wav', loud, rate, later) }) }), studio = createStudio(engine, cloth, world.P, lens, room);
  await room.choose([asked.get('room'), lastRoom()].find((wanted) => ROOMS.some(({ id }) => id === wanted)) ?? ROOMS[0].id);
  opening.come(0.94);
  await pause();
  const face = engine.picture(null); // the full moon of the 2D site, drawn once with js/sky-lights.js and kept as a picture
  let moonAsked = null, moonHere = false;
  const fetchMoon = () => (moonAsked ??= (async () => { const moon = Object.assign(new Image(), { src: 'alt/moon.webp' }); await moon.decode(); face.fill(moon); moonHere = true; })().catch(() => {}));
  later(fetchMoon);
  const sign = engine.picture(drawSign());
  // the screen on the back of the camera has a picture of its own, sharper than the rest and drawn in two halves, one after the other
  const own = { stage: engine.target({ samples: finish.samples, depth: true, format: finish.format }), flat: engine.target({ format: finish.format }), mirror: engine.target({ depth: true, format: finish.format }), long: engine.target({ format: gl.RGBA16F }), ready: false };
  for (const part of [own.stage, own.flat, own.mirror, own.long]) { part.resize(448, 281); part.open(); }
  const lay = engine.program('lay', ...S.LAY);
  let hall = null; // made when you come near the picture house
  const film = engine.picture(null, { mips: false });

  /* ---------- where you are ---------- */
  let at = 'loading'; // then 'camera', 'flight', 'lake', 'enter', 'hall'
  let flight = null; // which way it goes: 'in' to the lake through the screen, 'out' of it again, 'flat' through the lens to the 2D site
  let since = 0; // seconds in this part
  let held = null; // for looking at one moment of the flight
  let time = 0;
  let place = PLACES.find(({ id }) => id === asked.get('light')) ?? PLACES[0];
  let angle = place.angle;
  let angleGoal = place.angle;
  let holding = null; // the sun, held by hand
  let s = 0, speed = 0, goal = 0; // along the avenue: 0 the pier, 1 to n the photographs, n + 1 the picture house
  let goIn = false;
  let dim = 1, dimGoal = 1, flash = 0, soft = 0, softGoal = 0, orange = effects.on('controls') ? 1 : 0;
  let look = { x: 0, y: 0, vx: 0 }; // where you turn your head
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let photos = [];
  let leaving = [];
  let view = null;
  let light = null;
  const points = small ? { camera: 3.8e6, lake: 0.77e6, hall: 1.8e6 } : { camera: 8.3e6, lake: 1.2e6, hall: 4e6 }; // of one picture at most: the camera is what you look at closely, and the hall is light to draw
  const pace = makePace({ gl, change: () => measure(), off: () => asked.has('bench') || fullResolution() });
  let mirrored = false; // there is a mirror picture of the right size
  let opened = null; // the photograph in front of you
  const size = { w: 1, h: 1, aspect: 1, tan: 0.47, travel: { reach: 0.4, rise: 0.33 }, dpr: 1 };
  const numberOfPhotos = () => photos.length;
  const house = () => numberOfPhotos() + 1;

  const FINEST = { camera: 3, lake: 1.6, hall: 2 }; // points of the picture to one of the page, at most
  let drawn = 'camera'; // what is on the screen now, and so how sharp it may be
  const roomOf = (place) => (place === 'hall' ? 'hall' : place === 'loading' || place === 'camera' || (place === 'flight' && flight?.kind === 'flat') ? 'camera' : 'lake');
  function go(next) { at = next; since = 0; if (roomOf(at) !== drawn) { drawn = roomOf(at); pace.enter(drawn); measure(); } document.body.dataset.at = next; parts(); }
  function parts() {
    $('.ring-names').hidden = at !== 'camera';
    $('.gate').hidden = at !== 'camera';
    if ($('.room-things')) $('.room-things').hidden = at !== 'camera';
    $('.lake').hidden = at !== 'lake';
    $('.dock').hidden = !(at === 'lake' || at === 'hall' || at === 'enter');
    $('.desk').hidden = at !== 'hall';
  }

  /* ---------- photographs ---------- */
  const X = () => clamp(size.tan * size.aspect * 3.3, 0.98, 2.15);
  let way = layWay(16);
  const CLEAR = 1.3; // on a wide screen nothing near the pier stands further right than this: there you see the picture house
  function hangAll() {
    photos.forEach(sizeUp);
    const second = photos[1]; // the first one on the right
    const along = size.aspect < 0.8 || !second ? 0 : Math.min(0, CLEAR - second.aside - second.w / 2);
    for (const photo of photos) hang(photo, along);
  }
  function sizeUp(photo, i) {
    const area = 2.1 * 2.8;
    const ratio = photo.ratio;
    photo.h = Math.min(2.8, Math.sqrt(area / ratio)); photo.w = photo.h * ratio;
    if (size.aspect < 0.8 && photo.w > 2.5) { photo.w = 2.5; photo.h = photo.w / ratio; }
    photo.side = i % 2 ? 1 : -1;
    photo.aside = photo.side * Math.max(X(), photo.w / 2 + (size.aspect < 0.8 ? -0.3 : 0.5));
  }
  function hang(photo, along) {
    photo.way = way.at(photo.i);
    photo.way.x += along;
    photo.x = photo.way.x + photo.way.right[0] * photo.aside;
    photo.z = photo.way.z + photo.way.right[2] * photo.aside;
    photo.y = 0.36 + photo.h / 2;
  }
  /* Every photograph comes twice: small, so that it stands over the water at once, and then sharp, the nearest first. */
  const AT_ONCE = 3; // sharp ones on the way at the same time
  /** A photograph as it stands on the lake: 1024 points high, or 1600 in full resolution. */
  const standing = (file) => `${fullResolution() ? 'assets/photos/middle' : 'alt/photos'}/${file.replace('.jpg', '.webp')}`;
  const BESIDE = 3; // on a slow line, how many stops ahead a photograph becomes sharp: one at a time
  const AGAIN = 4000; // milliseconds before one that did not come is asked for again
  const FOCUS = 0.64; // seconds a sharp one takes to come into focus
  let coming = 0, sharpening = 0; // on the way now
  async function bring(photo, source, done) {
    const { picture } = photo;
    const bitmap = await createImageBitmap(await (await fetch(source)).blob(), { imageOrientation: 'flipY' });
    waiting.push(() => { if (!photo.gone && photo.picture === picture) { picture.fill(bitmap); done(); } bitmap.close(); });
  }
  async function fetchPicture(photo) {
    if (photo.asked) return;
    photo.asked = true; coming++;
    try { await bring(photo, `assets/thumbs/${photo.file}`, () => { photo.ready = true; }); }
    catch (problem) { setTimeout(() => { photo.asked = false; }, AGAIN); console.warn(`${photo.file} could not be loaded`, problem); }
    finally { coming--; }
  }
  async function fetchSharp(photo) {
    photo.sharp = true; sharpening++;
    try { await bring(photo, photo.middle, () => { photo.soft = photo.born && !still() ? 1 : 0; }); }
    catch { setTimeout(() => { photo.sharp = false; }, AGAIN); }
    finally { sharpening--; }
  }
  function sharpenNext() {
    const slow = slowLine();
    if (coming || sharpening >= (slow ? 1 : AT_ONCE)) return;
    let next = null, least = slow ? BESIDE : SOON + 2;
    for (const photo of photos) { const away = Math.abs(photo.i + 1 - s); if (photo.ready && !photo.sharp && away < least) { next = photo; least = away; } }
    if (next) fetchSharp(next);
    else if (!sharpening && photos.some(({ ready }) => ready)) nowCalm(); // everything you can see is there: the rest may come
  }
  const howMany = ({ id }) => REELS.find((reel) => reel.id === id).photos.length + (ONLY_HERE[id]?.length ?? 0);
  const waiting = []; // pictures for the graphics card, one for each frame
  function rise(delay = 0) {
    leaving.push(...photos);
    const files = [...REELS.find(({ id }) => id === place.id).photos, ...(ONLY_HERE[place.id] ?? [])];
    way = layWay(files.length);
    photos = files.map((file, i) => ({ file, i, series: place.name, ratio: SHAPES[file] ?? 0.75, middle: standing(file), picture: engine.picture(null), born: 0, wait: i < SOON ? delay + 0.25 + i * 0.16 : 0, soft: 0, seen: 1, depth: 9, lift: 0, stand: M.one() }));
    hangAll();
    listPrints();
  }
  const depthOf = (photo) => (view ? (photo.x - view.eye[0]) * view.ahead[0] + (photo.z - view.eye[2]) * view.ahead[2] : 9);
  function stepPhotos(seconds) {
    sharpenNext();
    for (const photo of photos) {
      const off = photo.i + 1 - s; // how many stops it is ahead of you
      const wanted = off < SOON && off > -PAST;
      if (!photo.asked && off < SOON + 2 && off > -PAST - 2) fetchPicture(photo);
      if (photo.ready && wanted) photo.wait -= seconds;
      if (photo.wait <= 0 && wanted && photo.born < 1) photo.born = still() ? 1 : Math.min(1, photo.born + seconds / (since < 8 ? 2.6 : 1.5));
      if (!wanted && photo.born > 0) photo.born = still() ? 0 : Math.max(0, photo.born - seconds / 0.9);
      if (photo.ready && !photo.born && Math.abs(off) > KEEP) { gl.deleteTexture(photo.picture.texture); photo.picture = engine.picture(null); photo.ready = photo.asked = photo.sharp = false; }
      if (photo.soft) photo.soft = Math.max(0, photo.soft - seconds / FOCUS);
      const bob = still() ? 0 : Math.sin(time * 0.7 + photo.i * 1.7) * 0.02;
      const turn = -photo.side * (size.aspect < 0.8 ? 0.16 : 0.3);
      photo.turn = turn;
      photo.stand = M.all(M.move(photo.x, photo.y + bob, photo.z), M.turnY(turn - photo.way.turn), M.turnZ(bob * 0.2));
      photo.depth = depthOf(photo);
      // one you have walked past makes way for the next
      photo.seen = opened === photo.i ? 0 : smooth(0.7, 1.9, photo.depth) * smooth(-0.95, -0.5, off);
      photo.lift += ((hovered === photo.i ? 1 : 0) - photo.lift) * Math.min(1, seconds * 8);
    }
    for (const photo of leaving) { photo.depth = depthOf(photo); photo.born -= seconds / (still() ? 0.01 : 0.9); }
    leaving = leaving.filter((photo) => { if (photo.born > 0) return true; photo.gone = true; gl.deleteTexture(photo.picture.texture); return false; });
  }
  let hovered = null;
  const prints = $('.prints');
  function listPrints() {
    prints.replaceChildren(...photos.map((photo) => {
      const item = document.createElement('li');
      const button = Object.assign(document.createElement('button'), { type: 'button' });
      button.setAttribute('aria-label', `${photo.series}, photograph ${photo.i + 1} of ${photos.length}`);
      button.addEventListener('click', () => { if (!dragged) showPhoto(photo.i); });
      button.addEventListener('focus', () => { if (button.matches(':focus-visible')) travel(photo.i + 1); });
      button.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') hovered = photo.i; });
      button.addEventListener('pointerleave', () => { if (hovered === photo.i) hovered = null; });
      item.append(button);
      photo.button = button;
      return item;
    }));
  }
  /** Where a photograph is on the screen, in pixels. */
  function boxOf(photo) {
    if (!view) return null;
    const corners = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].map(([a, b]) => spotOf(view, M.point(photo.stand, [a * photo.w, b * photo.h, 0])));
    if (corners.some((corner) => !corner)) return null;
    const xs = corners.map(([x]) => x * size.w), ys = corners.map(([, y]) => (1 - y) * size.h);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, turn: (photo.turn * -180) / Math.PI };
  }
  const viewer = createViewer($('.viewer'), {
    still, spot: (i) => boxOf(photos[i]),
    onMove(i, closing) {
      if (i === null) { photos[opened]?.button.focus({ preventScroll: true }); opened = null; softGoal = 0; return; } // the browser would go back to the first one
      if (closing) { softGoal = 0; return; }
      opened = i; softGoal = 1;
      goal = i + 1;
      if (Math.abs(s - goal) > 1.5) { s = goal; speed = 0; } // behind an open photograph nobody sees the walk
    },
  });
  function showPhoto(i) { if (at === 'lake' && !viewer.isOpen() && photos[i].born > 0.6) viewer.open(photos, i); }

  /* ---------- the way: where you stand and look at each stop ---------- */
  function pose(k) {
    const { tan, aspect } = size;
    const wide = tan * aspect;
    const tall = aspect < 0.8;
    if (k <= 0) return { eye: [0, 2.05, 8.6], to: [0, tall ? 2.95 : 2.62, 0] };
    if (k >= house()) { const far = clamp((tall ? 5.7 : 8.6) / wide, 12.8, 21); return { eye: [HOUSE.x - (tall ? 0 : 1.4), 2.3, HOUSE.z + far], to: [HOUSE.x, tall ? 3.3 : 4.3, HOUSE.z] }; }
    const photo = photos[k - 1];
    const far = Math.max(photo.h / (2 * tan * (tall ? 0.56 : 0.64)), photo.w / (2 * wide * (tall ? 0.8 : 0.5)));
    const { x, z, ahead, right } = photo.way;
    const spot = (aside, back, y) => [x + right[0] * aside - ahead[0] * back, y, z + right[2] * aside - ahead[2] * back];
    return { eye: spot(photo.aside * 0.26, far, photo.y + 0.06), to: spot(photo.aside * (tall ? 0.94 : 0.66), 0, photo.y - tan * far * 0.14) };
  }
  const curve = (a, b, c, d, t) => a.map((_, i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3));
  function poseAt(along) {
    const last = house();
    const k = Math.min(last - 1, Math.floor(along));
    const four = [k - 1, k, k + 1, k + 2].map((i) => pose(clamp(i, 0, last)));
    const t = along - k;
    return { eye: curve(...four.map((p) => p.eye), t), to: curve(...four.map((p) => p.to), t) };
  }
  /** A long way is not flown: it goes dark for a moment, and you walk the last steps. */
  let leap = null;
  async function far(next, then) {
    const going = leap !== null;
    leap = next;
    if (going) return;
    await fade(1);
    then?.();
    const to = clamp(leap, 0, house());
    s = clamp(to - Math.sign(to - s) * 0.8, 0, house()); goal = to; speed = 0; leap = null;
    fade(0);
  }
  function travel(next) {
    next = clamp(next, 0, house());
    look.x = look.y = 0;
    if (!still() && at === 'lake' && (leap !== null || Math.abs(next - s) > 5)) { far(next); return; }
    goal = next;
    if (still() && Math.abs(goal - s) > 0.01) { s = goal; speed = 0; dim = 0.9; }
  }
  const stepBy = (way) => travel(Math.round(goal) + way);

  function choose(next, fromStart = false) {
    angleGoal = next.angle;
    if (next === place && photos.length) { if (!fromStart) travel(0); return; }
    place = next;
    if (still()) { angle = angleGoal; dim = 0.9; }
    if (at !== 'lake') return;
    if (s > 2 && !still()) { far(0, () => rise(0.6)); return; }
    travel(0);
    rise(1);
  }
  function goTo(id) {
    const next = PLACES.find((one) => one.id === id);
    const arrive = async () => {
      if (at === 'hall') { theatre?.leave(); await fade(1); go('lake'); s = goal = id === 'start' || next ? 0 : house(); speed = 0; if (next && next !== place) { place = next; angle = angleGoal = next.angle; turning = 0; rise(0.4); } if (id !== 'start') await fade(0); }
      if (next) choose(next);
      if (id === 'cinema') { if (at !== 'lake') return; goIn = true; if (house() - s > 4) { await fade(1); s = house() - 1.2; speed = 0; travel(house()); fade(0); } else travel(house()); }
      if (id === 'start' && at === 'lake' && !still() && leap === null) { takeOff('out'); return; }
      if (id === 'start') { spin = spinGoal = tilt = tiltGoal = 0; await fade(1); leaving.push(...photos); photos = []; listPrints(); s = goal = 0; go('camera'); fade(0); $('.gate__go').focus({ preventScroll: true }); }
    };
    arrive();
  }
  const fade = (to) => { dimGoal = to; return new Promise((resolve) => { setTimeout(resolve, still() ? 60 : 420); }); };

  /* ---------- the way in ---------- */
  /* The release works like the one of a real camera: press and hold, and the lens finds its focus; let go, and it opens.
     A quick click does both. Slide off it, and nothing happens. */
  let pressed = 0, glow = 0, held_ = false, heldFor = 0, near_ = false;
  const gate = $('.gate'), release = $('.gate__go'), quietButton = $('.gate__quiet'), focusMarks = $('.gate__focus'), shine = $('.gate__glow');
  const hold = (on) => { held_ = on; heldFor = 0; };
  const over = (event) => { const box = release.getBoundingClientRect(); return event.clientX > box.left && event.clientX < box.right && event.clientY > box.top && event.clientY < box.bottom; };
  release.addEventListener('pointerdown', (event) => { if (!event.button) { hold(true); navigator.vibrate?.(8); } });
  release.addEventListener('pointermove', (event) => { if (held_ && !over(event)) hold(false); });
  release.addEventListener('pointerup', (event) => { if (held_ && over(event)) pressShutter(); hold(false); }); // a long press on a phone gives no click
  for (const type of ['pointerleave', 'pointercancel', 'blur']) release.addEventListener(type, () => hold(false));
  release.addEventListener('keydown', (event) => { if (event.key === ' ' && !event.repeat) hold(true); });
  release.addEventListener('contextmenu', (event) => event.preventDefault());
  release.addEventListener('pointerenter', () => { near_ = true; });
  release.addEventListener('pointerleave', () => { near_ = false; });
  release.addEventListener('click', () => { hold(false); pressShutter(); });
  // the speaker shows what you will hear, its name says what the next press does
  const sayQuiet = () => { const quiet = sound.isMuted(), name = quiet ? 'Turn sound on' : 'Turn sound off'; quietButton.innerHTML = speaker(!quiet); quietButton.title = name; quietButton.setAttribute('aria-label', name); };
  quietButton.addEventListener('click', () => sound.setMuted(!sound.isMuted()));
  sound.listen(sayQuiet);
  function pressShutter() {
    if (at !== 'camera' || since < 0.2) return;
    clack(); room.flash();
    $('.gate').classList.add('is-leaving');
    if (still()) { fade(1).then(() => { land(); fade(0); }); return; }
    takeOff('in');
  }
  /** Through the lens to the 2D site: the same page, in sunlight. */
  function goFlat(href) {
    $('.gate').classList.add('is-leaving');
    const leave = () => window.tgsSun.leave('light', href);
    if (still()) { flight = { kind: 'flat' }; fade(1).then(leave); return; }
    takeOff('flat');
    flight.leave = leave;
  }
  function land() { flight = null; spin = spinGoal = Math.PI; tilt = tiltGoal = 0; step.reset(); document.body.classList.remove('is-away'); go('lake'); s = goal = 0; speed = 0; $('.gate').classList.remove('is-leaving'); if (!photos.length) rise(0.5); }
  sayQuiet();
  // the sun leads to the same place in 2D, from the camera through its lens
  const flatPage = () => (at === 'lake' ? `${place.id}.html` : at === 'hall' ? `cinema.html?reel=${theatre.series ?? place.id}` : 'index.html');
  $('main').append(createSunSwitch({ deep: true, where: flatPage, through: (href) => at === 'camera' && !flight && (goFlat(href), true) }));

  /* ---------- the camera turns all the way round ---------- */
  const TURN = Math.PI * 2;
  let spin = 0, spinGoal = 0, tilt = 0, tiltGoal = 0; // how far it is turned, and how far you look at it from above
  let hasTurned = false, idle = 0, swing = 0; // until somebody turns it, it shows now and then that it can
  let body = M.one(), bench = null; // the camera as it stands now, and the view of it
  const nearest = (wanted, from) => wanted + Math.round((from - wanted) / TURN) * TURN;
  /** From -1 to 1: how much the front looks at you. */
  const facing = () => Math.cos(spin);
  /** Let go near the front or the back, and it comes to rest straight. */
  const settle = (angle) => { for (const wanted of [0, Math.PI]) { const there = nearest(wanted, angle); if (Math.abs(there - angle) < 0.5) return there; } return angle; };
  function turnBy(across, up) {
    hasTurned = true;
    if (across) spinGoal = Math.round((spinGoal + across * Math.PI / 4) / (Math.PI / 4)) * (Math.PI / 4);
    if (up) tiltGoal = clamp(tiltGoal + up * 0.16, 0, 0.48);
    if (still()) { spin = spinGoal; tilt = tiltGoal; }
  }
  /** Where a finger meets the camera: `z` is the plane, in front of its middle or (below 0) behind it. Null from the other side. */
  function touchAt(event, z) {
    if (!bench) return null;
    const a = ((event.clientX / size.w) * 2 - 1) * bench.tan * bench.aspect, b = (1 - (event.clientY / size.h) * 2) * bench.tan;
    const way = add(bench.ahead, add(times(bench.right, a), times(bench.up, b)));
    const inside = ([x, y, d]) => [body[0] * x + body[1] * y + body[2] * d, body[4] * x + body[5] * y + body[6] * d, body[8] * x + body[9] * y + body[10] * d];
    const from = inside(bench.eye), to = inside(way);
    if (to[2] * z >= 0) return null;
    const far = (z - from[2]) / to[2];
    return [from[0] + to[0] * far, from[1] + to[1] * far];
  }
  const onScreen = (event) => { const hit = touchAt(event, -SCREEN.z - play.screen.out); return !!hit && Math.abs(hit[0]) < SCREEN.w && Math.abs(hit[1] - SCREEN.y) < SCREEN.h; };
  /* ---------- the controls on the back ---------- */
  const play = createPlay();
  const grips = createGrips(play, {
    gate, before: release.nextSibling, touchAt, ready: () => at === 'camera' && !step.away, dragged: () => dragged, unit: () => ringBox.unit,
    press: () => pressShutter(), choose: (way) => choose(beside(way), true), tick, snap,
  });
  let written = null;
  studio.counter.set(howMany(place), true);
  /** Near the camera, or a step back into the room. */
  const step = createStep({ main: $('main'), still, ready: () => at === 'camera' && !viewer.isOpen() && !$('.big-ring').open, free: (on) => { dragged = on; if (on) { grip = null; holding = null; spinGoal = settle(spinGoal); document.body.classList.remove('is-dragging'); } } });
  /** Where a place of the room is in the picture: across, down, how large one unit is there, and how far away. */
  const inRoom = (p) => { const [x, y, , w] = M.point(room.matrix, p); return w > 1 ? [(x * 0.5 + 0.5) * size.w, (0.5 - y * 0.5) * size.h, size.h / 2 / (w * bench.tan), w] : null; };
  const things = createThings({ main: $('main'), life: room.life, where: () => room.things(size.aspect), spot: inRoom, still, reach(middle) { step.go(true); step.towards(...step.facing(middle)); } });
  // the keyboard comes back to the camera: so do you
  for (const part of [gate, $('.ring-names')]) part.addEventListener('focusin', (event) => { if (step.away && event.target.matches(':focus-visible') && !event.target.matches('.gate__cord, .gate__quiet')) step.go(false); });
  const cord = createCord(room.cord, { gate, before: quietButton, lampOn: () => room.lampOn, snap, still });

  // it gets dark for a moment, and you stand in the other room
  const swap = createRoomSwitch(ROOMS, {
    chosen: room.id, snap, dragged: () => dragged,
    async choose(id) {
      if (!still()) dimGoal = 1;
      try { await Promise.all([room.choose(id), still() || new Promise((done) => { setTimeout(done, 320); })]); } finally { dimGoal = 0; }
    },
  });
  gate.append(swap.element);

  /* ---------- the three flights ---------- */
  const CAMERA_TAN = 0.32;
  /** The lake as the screen shows it: as wide as the screen needs, and so that it fills your view exactly when you arrive. */
  const live = () => { const aspect = SCREEN.w / SCREEN.h, tan = Math.max(size.tan, (size.tan * size.aspect) / aspect); return { aspect, tan, near: (SCREEN.h * size.tan) / (CAMERA_TAN * tan) }; };
  function takeOff(kind) {
    step.go(false); // from the room you come to the camera on the way
    const start = kind === 'out' ? Math.PI : stands.spin;
    const end = kind === 'in' ? nearest(Math.PI, start + 0.001) : kind === 'flat' ? nearest(0, start) : TURN;
    const share = Math.abs(end - start) / Math.PI;
    const there = share < 0.02, turning = 0.5 + share; // `there`: it only has to straighten up, and you can go at once
    const zooming = kind === 'out' ? 1.8 : 2.2;
    flight = { kind, start, end, tilt: kind === 'out' ? 0 : stands.tilt, turning, zooming, away: studioFar };
    // in: first the turn, then the way forward, a little of both at once. Out: the other way round.
    flight.turnAt = kind === 'out' ? zooming * 0.62 : 0.14;
    flight.zoomAt = kind === 'out' ? 0 : 0.14 + (there ? 0 : turning * 0.62);
    flight.long = Math.max(flight.turnAt + turning, flight.zoomAt + zooming);
    if (kind === 'out') { flight.pose = { ...lookNow }; flight.back = smooth(0.6, 0.1, s); goIn = false; }
    go('flight');
  }
  function arrive() {
    const { kind } = flight;
    if (kind === 'flat') { flight.leave?.(); flight.leave = null; return; }
    if (kind === 'in') { land(); return; }
    flight = null;
    leaving.push(...photos); photos = []; listPrints();
    s = goal = 0; speed = 0;
    spin = spinGoal = 0; tilt = tiltGoal = 0;
    go('camera');
    release.focus({ preventScroll: true });
  }
  addEventListener('pageshow', (event) => { if (event.persisted && flight?.kind === 'flat') { flight = null; gate.classList.remove('is-leaving'); spin = spinGoal = 0; dim = 1; dimGoal = 0; go('camera'); } });

  const ringNames = $('.ring-names');
  const nameButtons = PLACES.map((one) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: one.name });
    button.addEventListener('click', () => { if (!dragged) choose(one, true); });
    ringNames.append(button);
    return button;
  });

  /* ---------- the sky: four names and a sun you can hold ---------- */
  const sky = $('.sky');
  const skyNames = PLACES.map((one) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'sky__name', innerHTML: `<span>${one.name}</span>` });
    button.addEventListener('click', () => { if (!dragged) choose(one); });
    sky.append(button);
    return button;
  });
  const skyLine = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  skyLine.setAttribute('class', 'sky__line');
  skyLine.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  sky.prepend(skyLine);
  const sunHandle = Object.assign(document.createElement('div'), { className: 'sky__sun', tabIndex: 0 });
  for (const [name, value] of Object.entries({ role: 'slider', 'aria-label': 'The sun', 'aria-valuemin': 0, 'aria-valuemax': 3 })) sunHandle.setAttribute(name, value);
  sunHandle.addEventListener('keydown', (event) => {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!way) return;
    event.preventDefault(); event.stopPropagation();
    choose(PLACES[clamp(PLACES.indexOf(place) + way, 0, 3)]);
  });
  sky.append(sunHandle);

  /* ---------- the ring at the foot ---------- */
  const dial = createDial({ engine, cloth, solid: world.P.solid, canvas, still, sounds: { notch: () => notch(), tick: () => tick(), press: () => snap(true) }, dock: $('.dock'), dialog: $('.big-ring'), onGo: goTo, onStep: (way) => { if (way > 0 && Math.round(goal) >= house()) enter(); else stepBy(way); } });
  const door = $('.door');
  door.addEventListener('click', () => enter());
  for (const [type, on] of [['pointerenter', true], ['focus', true], ['pointerleave', false], ['blur', false]]) door.addEventListener(type, () => { world.life.pressing.near = on; });
  for (const type of ['pointerdown', 'pointerup', 'pointerleave', 'pointercancel', 'keydown', 'keyup', 'blur']) door.addEventListener(type, () => { const down = type === 'pointerdown' || type === 'keydown'; if (down !== world.life.pressing.door) { world.life.pressing.door = down; if (down) snap(true); } });

  /* ---------- the cinema ---------- */
  let theatre = null;
  function prepareHall() {
    if (hall) return;
    world.P.beam ??= engine.program('beam', ...S.BEAM);
    hall = createHall(engine, cloth, world.P);
    theatre = createTheatre({ desk: $('.desk'), canvas: $('.film-source'), still });
  }
  let curtainUp = null;

  function enter() {
    if (at !== 'lake') return;
    goIn = false;
    prepareHall();
    curtainUp = theatre.enter(place.id);
    if (still()) { fade(1).then(() => { sit(); since = 9; fade(0); }); return; }
    go('enter');
  }
  function sit() { go('hall'); $('.desk').classList.toggle('is-low', !still()); }

  /* ---------- sound and weather ---------- */
  const voices = {};
  let hear = null;
  let clips = null;
  sound.whenAllowed((audio, out) => {
    hear = { audio, out };
    for (const id in voices) delete voices[id]; // they belong to an engine that is gone
    clips = Object.fromEntries(['switch.wav', 'click.wav'].map((file) => [file, loadSound(audio, file).catch(() => null)]));
  });
  async function playClip(file, loud, rate = 1, later = 0) {
    if (!clips || sound.isMuted()) return;
    const buffer = await clips[file];
    if (!buffer) return;
    const source = hear.audio.createBufferSource(), gain = hear.audio.createGain();
    source.buffer = buffer; gain.gain.value = loud; source.playbackRate.value = rate;
    source.connect(gain).connect(hear.out);
    source.start(hear.audio.currentTime + later);
  }
  function tick() { playClip('click.wav', 0.16, 1.7); } // one stop of a ring or a wheel
  function notch() { playClip('click.wav', 0.055, 2.3); } // the ring of the lens goes by one notch, the counter by one number
  function snap(down, later) { playClip('click.wav', down ? 0.5 : 0.26, down ? 1.1 : 1.5, later); } // a key goes down, or comes up
  function clack() { playClip('click.wav', 0.5); playClip('switch.wav', 0.5, 1, 0.11); } // the shutter
  const skies = {};
  function stepWeather() {
    const outside = at === 'lake' || at === 'enter', window_ = at === 'camera' ? room.outside * 0.8 : 0; // the lake is also heard through the open window of the studio
    for (const one of PLACES) {
      const near = (outside ? 1 : window_) * smooth(34, 8, Math.abs(angle - one.angle));
      if (hear && near > 0.02) voices[one.id] ??= createWeatherSound(hear.audio, hear.out, one.weather);
      if (voices[one.id] && voices[one.id].said !== near.toFixed(2)) { voices[one.id].said = near.toFixed(2); voices[one.id].setVolume(0.52, near); }
      // rain always falls at Water Front; with Orange scale every place has its weather, as on the 2D site
      const level = effects.on('weather') ? 0.8 : one.id === 'waterfront' ? 0.34 : 0;
      const wanted = viewer.isOpen() ? 0 : outside && near > 0.5 ? level : 0;
      if (wanted && !skies[one.id]) {
        const sheet = document.createElement('canvas');
        $('.weather').append(sheet);
        skies[one.id] = { weather: createWeather(sheet, one.weather, 1), level: -1 };
      }
      const item = skies[one.id];
      if (item && item.level !== wanted) { item.level = wanted; item.weather.set(wanted); }
    }
  }

  /* ---------- hands ---------- */
  let grip = null;
  let dragged = false;
  const main = $('main');
  main.addEventListener('pointerdown', (event) => {
    if (event.button || event.target.closest('.desk, .dock, .gate, .door')) return;
    grip = { id: event.pointerId, x: event.clientX, y: event.clientY, lx: look.x, spin: spinGoal, tilt: tiltGoal, trail: [], goal, angle: angleGoal, round: at === 'camera' && step.away ? step.grab() : null, sun: event.target === sunHandle || onRing(event), hand: at === 'camera' ? handAngle(event) : null, turned: 0, t: performance.now() };
    dragged = false;
  });
  /** On the camera the sun can be pulled round the ring. */
  function onRing(event) {
    const hit = at === 'camera' && !step.away && facing() > 0.5 && touchAt(event, 1.48);
    return !!hit && Math.hypot(...hit) > 0.7 && Math.hypot(...hit) < RING.outer;
  }
  let ringBox = null;
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'touch' || grip) { pointer.x = (event.clientX / size.w) * 2 - 1; pointer.y = (event.clientY / size.h) * 2 - 1; }
    if (!grip || event.pointerId !== grip.id) {
      if (event.pointerType === 'mouse') wet(event, 0.5, 60);
      if (event.pointerType === 'mouse' && at === 'camera') { const own_ = event.target === canvas, mine = own_ && onCamera(event), thing = own_ && !mine ? things.under(event.clientX, event.clientY) : null; canvas.style.cursor = thing || (mine && step.away) ? 'pointer' : ''; things.hover(thing); }
      return;
    }
    const dx = event.clientX - grip.x, dy = event.clientY - grip.y;
    if (!dragged && Math.hypot(dx, dy) < 8) return;
    if (!dragged) { dragged = true; grip.across = Math.abs(dx) > Math.abs(dy); try { main.setPointerCapture(grip.id); } catch { /* It has already been let go. */ } document.body.classList.add('is-dragging'); }
    if (grip.sun) {
      if (at === 'camera') { const now = handAngle(event); if (now !== null) { angleGoal = clamp(grip.angle + grip.turned + wrap(now - grip.hand), 15, 165); grip.turned = angleGoal - grip.angle; grip.hand = now; } } // the ring follows the hand, wherever you took it
      else if (view && size.travel.upright) angleGoal = wideSky.angleAt((event.clientX / size.w) * 2 - 1 - view.ahead[0] / view.ahead[2] / size.travel.wide);
      else if (view) { const yaw = Math.atan(((event.clientX / size.w) * 2 - 1) * size.tan * size.aspect) + Math.atan2(view.ahead[0], -view.ahead[2]); angleGoal = clamp((Math.acos(clamp(yaw / size.travel.reach, -1, 1)) * 180) / Math.PI, 15, 165); }
      holding = true;
    } else if (grip.round) { // you stand in the room: your head follows the hand
      step.look(grip.round, dx / size.w, dy / size.h);
      grip.trail.push([performance.now(), dx / size.w]); if (grip.trail.length > 6) grip.trail.shift();
    } else if (at === 'camera') { // the camera follows the hand, and keeps some of its swing
      hasTurned = true;
      spinGoal = grip.spin + dx / (ringBox.unit * 1.15);
      tiltGoal = clamp(grip.tilt + dy / (ringBox.unit * 3.2), 0, 0.48);
      grip.trail.push([performance.now(), spinGoal]);
      if (grip.trail.length > 6) grip.trail.shift();
    } else if (at === 'lake') {
      if (grip.across) look.x = clamp(grip.lx - (dx / size.w) * 2 * Math.atan(size.tan * size.aspect), -0.95, 0.95); // the place follows the hand
      else goal = clamp(grip.goal - (dy / size.h) * 3.2, 0, house());
    }
  });
  const wrap = (a) => ((a + 540) % 360) - 180;
  /** Where on the ring a hand is, in degrees. */
  const handAngle = (event) => { const hit = touchAt(event, 1.48); return hit && (Math.atan2(hit[1], hit[0]) * 180) / Math.PI; };
  function letGo(event) {
    if (!grip || (event.pointerId !== grip.id && event.type !== 'blur')) return;
    const held = grip;
    grip = null;
    document.body.classList.remove('is-dragging');
    if (holding) { holding = null; choose(placeAt(angleGoal), at === 'camera'); }
    else if (held.round) {
      const now = performance.now(), from = held.trail.find(([t]) => now - t < 120), last = held.trail.at(-1);
      step.letGo(dragged && from && !still() ? clamp(-((last[1] - from[1]) / Math.max(30, now - from[0])) * 120, -0.3, 0.3) : 0);
      if (!dragged && event.type === 'pointerup') tap(event);
    }
    else if (dragged && at === 'camera') {
      const now = performance.now(), from = held.trail.find(([t]) => now - t < 120);
      const swung = from && !still() ? ((spinGoal - from[1]) / Math.max(30, now - from[0])) * 420 : 0;
      spinGoal = settle(spinGoal + clamp(swung, -TURN, TURN));
    }
    else if (dragged && at === 'lake' && !held.across) {
      const way = held.y - event.clientY;
      const moved = goal - held.goal;
      travel(Math.abs(moved) < 0.5 && Math.abs(way) > 30 ? Math.round(held.goal) + Math.sign(way) : Math.round(goal));
    } else if (!dragged && event.type === 'pointerup') tap(event);
    setTimeout(() => { dragged = false; }, 0);
  }
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, letGo);
  function tap(event) {
    if (event.target !== canvas) return;
    if (at === 'camera') {
      const thing = onCamera(event) ? null : things.under(event.clientX, event.clientY);
      if (thing) { things.touch(thing); return; }
      if (step.away) { if (onCamera(event)) step.go(false); return; }
      const hit = touchAt(event, 1.2); if ((hit && Math.hypot(...hit) < 0.7) || onScreen(event)) pressShutter(); }
    if (at === 'lake') wet(event, 1.5, 0);
    if (at === 'hall') theatre.turn(1);
  }
  /** Is this on the camera, as it stands in the picture? */
  function onCamera(event, more = 6) {
    const spots = [-2.3, 2.3].flatMap((x) => [-1.5, 2.4].flatMap((y) => [-0.8, 1.6].map((z) => inPixels(spotOf(bench, M.point(body, [x, y, z])) ?? [-9, -9]))));
    const xs = spots.map(([x]) => x), ys = spots.map(([, y]) => y), wide = Math.max(more, (44 - Math.max(...xs) + Math.min(...xs)) / 2), high = Math.max(more, (44 - Math.max(...ys) + Math.min(...ys)) / 2);
    return event.clientX > Math.min(...xs) - wide && event.clientX < Math.max(...xs) + wide && event.clientY > Math.min(...ys) - high && event.clientY < Math.max(...ys) + high;
  }
  /** A hand on the water leaves rings. */
  let last = { x: 0, y: 0 };
  function wet(event, strength, apart) {
    if (at !== 'lake' || !view || still() || Math.hypot(event.clientX - last.x, event.clientY - last.y) < apart) return;
    const a = ((event.clientX / size.w) * 2 - 1) * view.tan * view.aspect, b = (1 - (event.clientY / size.h) * 2) * view.tan;
    const way = add(view.ahead, add(times(view.right, a), times(view.up, b)));
    if (way[1] > -0.04) return;
    last = { x: event.clientX, y: event.clientY };
    const far = -view.eye[1] / way[1];
    world.touch(view.eye[0] + way[0] * far, view.eye[2] + way[2] * far, strength);
  }
  let quiet = 0;
  addEventListener('wheel', (event) => {
    if (at === 'camera') { // up and down leads nearer and back; two fingers sideways turn the camera, or your head
      if (viewer.isOpen() || $('.big-ring').open) return;
      event.preventDefault();
      if (event.ctrlKey || Math.abs(event.deltaY) >= Math.abs(event.deltaX)) { step.wheel(event); return; }
      if (step.away) { step.towards(...((from) => [from.x + clamp(event.deltaX, -120, 120) * 0.0016, from.y])(step.held())); return; }
      if (still() || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      hasTurned = true; spinGoal -= clamp(event.deltaX, -120, 120) * 0.005;
      clearTimeout(quiet); quiet = setTimeout(() => { spinGoal = settle(spinGoal); }, 180);
      return;
    }
    if (at !== 'lake' || viewer.isOpen() || $('.big-ring').open) return;
    event.preventDefault();
    const by = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    const from = goal;
    goal = clamp(goal + clamp(by * (event.deltaMode ? 16 : 1), -160, 160) * 0.0042, 0, house());
    look.x *= 0.9; look.y = 0;
    clearTimeout(quiet);
    quiet = setTimeout(() => travel(by > 0 ? Math.ceil(goal - 0.22) : Math.floor(goal + 0.22)), 180);
    if (from !== goal && still()) { clearTimeout(quiet); goal = from; travel(Math.round(from) + Math.sign(by)); }
  }, { passive: false });
  addEventListener('keydown', (event) => {
    if (event.defaultPrevented || viewer.isOpen() || $('.big-ring').open || event.metaKey || event.ctrlKey) return;
    if (event.target.closest?.('.knob')) return;
    if (at === 'camera') {
      const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (way) { event.preventDefault(); if (step.away) step.turn(way[0], -way[1]); else turnBy(...way); }
      const nearer = { '+': true, '=': true, '-': false, _: false, Escape: step.away || null }[event.key];
      if (nearer !== undefined && nearer !== null) { event.preventDefault(); step.go(!nearer); }
    } else if (at === 'lake') {
      const way = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[event.key];
      if (way) { event.preventDefault(); stepBy(way); }
      if (event.key === 'Home') travel(0);
      if (event.key === 'End') travel(house());
      if (event.key === 'Enter' && (event.target === document.body || event.target === main)) { const i = Math.round(goal) - 1; if (photos[i]) showPhoto(i); else if (i >= 0) enter(); }
    } else if (at === 'hall') {
      if (event.key === 'ArrowRight') theatre.turn(1);
      if (event.key === 'ArrowLeft') theatre.turn(-1);
      if (event.key === ' ' && !event.target.closest('a, button')) { event.preventDefault(); theatre.pause(); }
      if (event.key === 'Escape') leaveHall();
    }
  });
  async function leaveHall() { if (at !== 'hall') return; theatre.leave(); await fade(1); go('lake'); s = goal = house(); speed = 0; fade(0); }

  /* ---------- size ---------- */
  function measure() {
    const w = innerWidth, h = innerHeight, aspect = w / h;
    const tan = clamp(0.46 + Math.max(0, 1 - aspect) * 0.26, 0.46, 0.6);
    const half = Math.atan(tan * aspect);
    Object.assign(size, { w, h, aspect, tan, travel: { reach: Math.min(0.5, half * 0.8), rise: 0.3, upright: isUpright(w, h), wide: tan * aspect } });
    const full = fullResolution(), whole = devicePixelRatio || 1; // full resolution: every point of the screen, wherever you are
    const density = full ? whole : Math.min(whole, Math.sqrt((points[drawn] * pace.size) / (w * h)), FINEST[drawn]);
    size.dpr = density;
    finish.stage.smooth(Math.min(finish.samples, !full && (pace.spared || (drawn !== 'lake' && density >= 1.5)) ? 2 : 4)); // where points are this small, edges need less help
    mirrored = false;
    finish.resize(w * density, h * density);
    world.layArc(size.travel);
    hangAll();
  }
  addEventListener('resize', measure);
  onResolution(measure);
  measure();

  /* ---------- the sun and the ring it sits on ---------- */
  const NOTCH = 10; // degrees from one soft tick to the next
  let turning = 0; // degrees a second
  /** They start softly, and come to rest by themselves. In the hand they follow it closely. */
  function stepAngle(seconds) {
    const before = angle;
    if (still()) { angle = angleGoal; turning = 0; return; }
    if (holding) { angle += (angleGoal - angle) * (1 - Math.exp(-seconds * 14)); turning = seconds ? (angle - before) / seconds : 0; }
    else {
      const pull = 4.4, off = angle - angleGoal, t = (turning + pull * off) * seconds, fade_ = Math.exp(-pull * seconds);
      angle = angleGoal + (off + t) * fade_; turning = (turning - pull * t) * fade_;
      if (Math.abs(angle - angleGoal) < 0.02 && Math.abs(turning) < 0.2) { angle = angleGoal; turning = 0; }
    }
    if (at === 'camera' && facing() > 0.2 && Math.floor(angle / NOTCH) !== Math.floor(before / NOTCH)) notch();
  }
  let counted = 0; // when the counter ticked last
  function stepCounter(seconds, now) {
    studio.counter.set(howMany(holding ? placeAt(angleGoal) : place), at !== 'camera' && at !== 'flight');
    if (studio.counter.step(seconds, still()) && at === 'camera' && facing() < -0.2 && now - counted > 46) { counted = now; notch(); }
  }

  /* ---------- drawing ---------- */
  const put = (element, x, y) => { element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
  const inPixels = (spot) => [spot[0] * size.w, (1 - spot[1]) * size.h];

  const scene = { time: 0, waves, moonFace: face, moonUp: 0, arc: 0, pixels: 900, signs: null };
  scene.signs = (shared, card) => {
    const plate = hallCard;
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    card.use(shared, { mode: 2, photo: sign, tone: [3.2, 1.75, 0.66], stretch: [1, 1, 1], model: M.all(M.move(...world.front.sign.at), M.size(world.front.sign.w, world.front.sign.w / 4, 1)) });
    plate.draw();
    gl.disable(gl.BLEND);
    card.set({ mode: 0, gain: shared.gain * 1.15, born: 1, seen: 1, lift: 0 });
    paneCards.forEach((pane, i) => { card.set({ photo: posterOf(beside(i ? 1 : -1).id), lift: postered === i ? 3 : 0, model: M.move(...world.front.at) }); pane.draw(); });
  };
  const hallCard = engine.shape({ points: [-0.5, -0.5, 0, 0, 0, 1, 0, 0, 0.5, -0.5, 0, 0, 0, 1, 1, 0, 0.5, 0.5, 0, 0, 0, 1, 1, 1, -0.5, -0.5, 0, 0, 0, 1, 0, 0, 0.5, 0.5, 0, 0, 0, 1, 1, 1, -0.5, 0.5, 0, 0, 0, 1, 0, 1], shares: [3, 3, 2] });
  const paneCards = world.front.panes.map(({ photo }) => engine.shape({ points: photo, shares: [3, 3, 2] }));
  /* The two photographs beside the door lead on: the gallery before this one on the left, the one after it on the right.
     The day goes round, so before Daybreak comes Night. */
  const beside = (way) => PLACES[(PLACES.indexOf(place) + way + PLACES.length) % PLACES.length];
  const POSTERS = { daybreak: 'daybreak-10.webp', noon: 'noon-33.webp', waterfront: 'waterfront-01.webp', night: 'night-06.webp' };
  const posters = {};
  function posterOf(id) { // it is asked for when the front of the house is drawn for the first time
    if (!posters[id]) { posters[id] = engine.picture(null); laterPicture(standing(POSTERS[id])).then((image) => posters[id].fill(image)); }
    return posters[id];
  }
  let postered = null;
  const waysOn = [-1, 1].map((way, i) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'way-on away' });
    button.addEventListener('click', () => { if (!dragged) choose(beside(way)); });
    for (const [type, on] of [['pointerenter', true], ['focus', true], ['pointerleave', false], ['blur', false]]) button.addEventListener(type, () => { postered = on ? i : null; world.life.pressing.over[i] = on; });
    for (const type of ['pointerdown', 'pointerup', 'pointerleave', 'pointercancel', 'keydown', 'keyup', 'blur']) button.addEventListener(type, () => { const down = type === 'pointerdown' || type === 'keydown'; if (down !== world.life.pressing.plates[i]) { world.life.pressing.plates[i] = down; if (down) snap(true); } });
    $('.lake').append(button);
    return button;
  });

  let pictures = 0; // how many have been drawn
  /** The lake, over the whole picture or, with `onto`, as a picture on the screen of the camera (see `screenOf`). */
  function drawLake(eye, to, onto = null) {
    const { aspect, tan } = onto ?? size;
    view = makeView(eye, to, tan, aspect, 0.06, 1500);
    if (onto) { view.frame = onto.frame; view.pane = onto.pane; view.matrix = M.by(onto.frame, view.matrix); }
    world.castShade(light);
    scene.pixels = ((finish.stage.height / 2) / tan) * (onto?.scale ?? 1);
    const all = [...leaving, ...photos].filter((photo) => photo.ready && photo.born > 0).sort((a, b) => b.depth - a.depth);
    if (onto || !mirrored || !pace.spared || pictures % 2) { // a weak device mirrors only every second picture: the waves hide it
      const under = mirrorView(view);
      finish.mirror.open();
      only(onto?.pane, finish.mirror);
      world.draw(under, light, scene);
      world.photographs(under, light, { ...scene, pixels: scene.pixels * 0.45 }, all);
      only(null);
      mirrored = !onto;
    }
    finish.stage.open();
    only(onto?.pane, finish.stage);
    world.draw(view, light, scene);
    world.water(view, light, scene, finish.mirror, [finish.stage.width, finish.stage.height]);
    world.farCanoes(view, light, scene);
    world.photographs(view, light, scene, all);
    world.light(view, light, scene);
    only(null);
  }
  /** The lake as a picture for the screen of the camera. One frame draws what the water mirrors, the next one the rest, so each
      costs half and the saved time goes into sharpness. `free` is 1 before the standing camera and goes to 0 in a flight. */
  function shootLake(where, free) {
    const unit = finish.stage.height / 2 / (bench.tan * Math.max(1, bench.eye[2] - SCREEN.z));
    const wide = clamp(Math.ceil((SCREEN.w * 2 * unit * 1.25) / 64) * 64, 448, small ? 960 : 1152), high = Math.round(wide * SCREEN.h / SCREEN.w);
    if (at === 'camera' && Math.abs(own.stage.width - wide) > 64) { own.stage.resize(wide, high); own.flat.resize(wide, high); own.long.resize(wide, high); own.mirror.resize(wide * 0.6, high * 0.6); own.ready = false; }
    const { aspect, tan } = live(), { eye, to, tan: seen } = play.look(where, tan, free);
    view = makeView(eye, to, seen, aspect, 0.06, 1500);
    const all = [...leaving, ...photos].filter((photo) => photo.ready && photo.born > 0).sort((a, b) => b.depth - a.depth);
    scene.pixels = own.stage.height / 2 / seen;
    if (!own.ready || pictures % 2) {
      const under = mirrorView(view);
      world.castShade(light);
      own.mirror.open();
      world.draw(under, light, scene);
      world.photographs(under, light, { ...scene, pixels: scene.pixels * 0.6 }, all);
    }
    if (!own.ready || !(pictures % 2)) {
      own.stage.open();
      world.draw(view, light, scene);
      world.water(view, light, scene, own.mirror, [own.stage.width, own.stage.height]);
      world.farCanoes(view, light, scene);
      world.photographs(view, light, scene, all);
      world.light(view, light, scene);
      engine.copy(own.stage, own.flat);
      const fresh = mix(1, play.fresh(), free);
      if (fresh > 0.995) own.layered = false;
      else { // a long time in one picture: each new one is only a thin layer over those before
        gl.bindFramebuffer(gl.FRAMEBUFFER, own.long.frame); gl.viewport(0, 0, own.long.width, own.long.height);
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, own.ready && own.layered ? fresh : 1);
        lay.use({ picture: own.flat }); engine.cover(); gl.disable(gl.BLEND); own.layered = true;
      }
      own.ready = true;
    }
  }
  /** Draws in one part of the picture only: the rest costs nothing. */
  function only(pane, target) {
    if (!pane) { gl.disable(gl.SCISSOR_TEST); return; }
    const x = Math.floor(pane[0] * target.width), y = Math.floor(pane[1] * target.height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, y, Math.ceil(pane[2] * target.width) - x, Math.ceil(pane[3] * target.height) - y);
  }
  /** Where the screen of the camera is in the picture. `frame` lays a whole picture onto it, however it is turned. */
  function screenOf(v) {
    const from = M.by(v.matrix, body), { w, h, y, z } = SCREEN;
    const part = (a, b, c, d) => [0, 1, 2, 3].map((r) => from[r] * a + from[r + 4] * b + from[r + 8] * c + from[r + 12] * d);
    const right = part(-w, 0, 0, 0), up = part(0, h, 0, 0), middle = part(0, y, -z, 1), k = 1 / middle[3];
    const spots = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = middle.map((m, i) => m + right[i] * a + up[i] * b); return [p[0] / p[3] / 2 + 0.5, p[1] / p[3] / 2 + 0.5]; });
    const xs = spots.map(([x]) => x), ys = spots.map(([, at_]) => at_);
    const { tan, aspect } = live();
    return {
      tan, aspect, scale: Math.abs(up[1] * k),
      frame: [right[0] * k, right[1] * k, 0, right[3] * k, up[0] * k, up[1] * k, 0, up[3] * k, 0, 0, 0.5, 0, middle[0] * k, middle[1] * k, 0, 1],
      pane: [clamp(Math.min(...xs)), clamp(Math.min(...ys)), clamp(Math.max(...xs)), clamp(Math.max(...ys))],
    };
  }
  /** Does the screen look at you? */
  const seesScreen = (v) => { const p = M.point(body, [0, SCREEN.y, -SCREEN.z]), out = [-body[8], -body[9], -body[10]]; return (v.eye[0] - p[0]) * out[0] + (v.eye[1] - p[1]) * out[1] + (v.eye[2] - p[2]) * out[2] > 0.3; };
  let studioFar = 14;
  const stands = { spin: 0, tilt: 0, sway: 1 }; // how the camera really stands, with the little it follows the hand
  /** How you stand before the camera: `far` away, looking down on it by `tilt`. */
  function standAt(far, tilt) {
    far += (size.aspect < 0.8 ? 0.5 : 1.5) * Math.sin(spin) ** 2; // seen from its side it reaches towards you
    const middle = size.aspect < 0.8 ? 0.24 : 0.5; // of the camera with its release
    return { eye: [0, 0.62 + Math.sin(tilt) * far, Math.cos(tilt) * far], to: [0, middle, 0] };
  }
  const studioView = (stand) => { const { eye, to, tan } = step.view(stand, CAMERA_TAN); return makeView(eye, to, tan, size.aspect, clamp((eye[2] - 2.4) * 0.2, 0.02, 2), 160); };
  /** `looks` is 1 while the screen is a screen and 0 when the lake itself is seen in its place; `round` is for its corners. */
  function drawStudio(through, open = lens.open, looks = 1, round = 1) {
    const value = play.text(), text = `${place.name}/${value}`;
    if (written !== text) { written = text; studio.write(place.name, value); }
    studio.draw(bench, room.light(light), { time, model: body, spin: Math.atan2(body[8], body[0]), open, pressed, through, pixel: finish.stage.height / 2 / bench.tan, lift: 1, ring: 1, held: heldFor > 0.3, glow, back: { play, looks, round, lit: 1, picture: own.layered ? own.long : own.flat }, swap });
  }
  const shootRoom = () => room.shoot(bench, light, { time, width: finish.stage.width, height: finish.stage.height, sharp: step.value });
  const wash = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, finish.stage.frame); gl.viewport(0, 0, finish.stage.width, finish.stage.height); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); };
  const FROM = { eye: [0, 3.1, 12.4], to: [0, 1.5, 0] }; // the lake before you walk in, as the screen shows it
  let lookNow = FROM; // how you look at the lake in this moment
  /** One moment of a flight: the camera turns, and you go into its screen or its lens, or come out again. */
  const NEAR = 0.1; // from here on the lake takes the place of its picture on the screen
  function fly(near, look_, seconds) {
    const { kind, start, end, turning, turnAt, zoomAt, zooming, away, pose: from, long } = flight;
    const turned = ease(clamp((since - turnAt) / turning));
    const zoomed = ease(clamp((since - zoomAt) / zooming)), t = kind === 'out' ? 1 - zoomed : zoomed;
    spin = mix(start, end, turned);
    body = M.turnY(spin);
    const far = kind === 'out' ? near : away, stand = standAt(far, flight.tilt);
    studioFar = far;
    if (kind === 'flat') {
      // into the lens: the blades open and there is only light
      const z = 1.3 + (stand.eye[2] - 1.3) * (0.12 / (stand.eye[2] - 1.3)) ** t, k = clamp((stand.eye[2] - z) / (stand.eye[2] - 1.42));
      bench = studioView({ eye: [0, mix(stand.eye[1], 0, k), z], to: [0, mix(stand.to[1], 0, k), 0] });
      shootRoom();
      if (lens.shut === 1) flight.openAt ??= Math.max(since, flight.zoomAt - 0.1);
      const open = flight.openAt === undefined ? 0 : smooth(flight.openAt, flight.openAt + 1.2, since);
      const middle = spotOf(bench, M.point(body, [0, 0, 0.8])) ?? [0.5, 0.5], seen = open > 0 && lens.shut === 1 && Math.cos(spin) > 0.2; // first the blades close over the preview
      finish.stage.open();
      if (seen) { studio.sunlight(bench, { time, middle, strong: smooth(0, 1, open) * mix(0.7, 1.6, t) }); wash(); }
      drawStudio(seen ? 'lens' : null, seen ? open : lens.open);
      look_.bloom = mix(0.16, 0.5, t); look_.flash = smooth(0.72, 0.99, t); look_.vignette = mix(0.42, 0, t);
    } else {
      const goal_ = SCREEN.z + live().near, z = SCREEN.z + (stand.eye[2] - SCREEN.z) * (live().near / (stand.eye[2] - SCREEN.z)) ** t, k = clamp((stand.eye[2] - z) / (stand.eye[2] - goal_));
      bench = studioView({ eye: [0, mix(stand.eye[1], SCREEN.y, k), z], to: [0, mix(stand.to[1], SCREEN.y, k), 0] });
      const back = seesScreen(bench), free = smooth(NEAR, 0, t);
      shootRoom();
      play.step(seconds, free, false);
      if (back) {
        const there = kind === 'out' ? from : pose(0), here = kind === 'out' ? mix(t, 1, 1 - flight.back) : t;
        lookNow = { eye: mix3(FROM.eye, there.eye, here), to: mix3(FROM.to, there.to, here) };
        if (t < NEAR) { shootLake(lookNow, free); finish.stage.open(); } // still a screen
        else { drawLake(lookNow.eye, lookNow.to, screenOf(bench)); wash(); } // now the lake itself, as sharp as everything
        look_.rays = t < NEAR || pace.spared > 1 ? 0 : rays(look_) * smooth(0.6, 1, t);
      } else finish.stage.open();
      drawStudio(back && t >= NEAR ? 'screen' : null, undefined, free, smooth(0.6, 0.1, t));
    }
    if (since >= long) arrive();
  }
  /** The buttons that lie on the camera follow it. */
  function overCamera() {
    const spot = (x, y, z) => inPixels(spotOf(bench, M.point(body, [x, y, z])));
    const around = (points) => { const xs = points.map(([x]) => x), ys = points.map(([, y]) => y), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
    const lay_ = (element, { x, y, w, h }) => { put(element, x, y); element.style.width = `${w.toFixed(1)}px`; element.style.height = `${h.toFixed(1)}px`; };
    const middle = spot(0, 0, 1.48), unit = size.h / 2 / (bench.tan * (Math.hypot(...bench.eye) - 1.48));
    ringBox = { x: middle[0], y: middle[1], unit };
    if (at === 'loading') { opening.lens(ringBox); return; }
    // the names stand on the front: turned away they are out of reach, and the arrows on the screen take their place
    const front = facing() > 0.3, back = facing() < -0.5;
    if (ringNames.classList.contains('away') === front) {
      if (!front && ringNames.contains(document.activeElement)) release.focus({ preventScroll: true });
      ringNames.classList.toggle('away', !front);
    }
    if (front) PLACES.forEach((one, i) => { const a = (one.angle * Math.PI) / 180; put(nameButtons[i], ...spot(Math.cos(a) * RING.middle, Math.sin(a) * RING.middle, 1.48)); nameButtons[i].setAttribute('aria-pressed', String(one === place)); });
    const port = spot(PORT.x[size.aspect < 0.8 ? 1 : 0], PORT.y, PORT.z + 0.05), across = Math.max(44, PORT.radius * 2 * unit); // the icon in the round window
    if (!front && swap.element === document.activeElement) release.focus({ preventScroll: true });
    swap.element.classList.toggle('away', !front); lay_(swap.element, { x: port[0] - across / 2, y: port[1] - across / 2, w: across, h: across });
    const over = (element, [x0, y0, x1, y1, z]) => { // from behind, left and right change places; a finger needs 44 pixels
      const box = around([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => spot(-x, y, -z))), w = Math.max(44, box.w), h = Math.max(44, box.h);
      lay_(element, { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h });
    };
    if (grips.place(back, over, (way) => beside(way).name)) release.focus({ preventScroll: true });
    const [[x0, y0, depth], [x1, y1]] = SHUTTER.box;
    lay_(release, around([x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [spot(x, y, depth), spot(x, y, -depth)]))));
    const lamp = spot(0, SHUTTER.y + 0.16, facing() * 0.36), shining = unit * 2.3;
    lay_(shine, { x: lamp[0] - shining / 2, y: lamp[1] - shining / 2, w: shining, h: shining }); shine.style.opacity = Math.min(1, glow).toFixed(3);
    const aim = back ? spot(0, SCREEN.y, -SCREEN.z) : middle, wide = unit * 1.5;
    focusMarks.style.translate = `${(aim[0] - wide / 2).toFixed(1)}px ${(aim[1] - wide / 2).toFixed(1)}px`; focusMarks.style.width = focusMarks.style.height = `${wide.toFixed(1)}px`; // not `transform`, which would grow with them
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || pace.early(now, frame.last)) return;
    const from = performance.now();
    paint(now);
    pace.after(from);
  }
  function paint(now) {
    const raw = now - (frame.last ?? now);
    frame.last = now;
    const seconds = Math.min(0.05, raw / 1000);
    pictures++;
    if (!still() || at === 'flight') time += seconds;
    since = held != null && at === 'flight' ? held : since + seconds;
    const rate = (at === 'camera' || at === 'flight') ? play.speed() ** (at === 'flight' ? 0 : 1) : 1; // the lake has a time of its own: the exposure time changes it
    if (!still() || at === 'flight') scene.time += seconds * rate;
    if (place.id === 'night') fetchMoon(); // it cannot wait there
    if (moonHere && scene.moonUp < 1) scene.moonUp = still() ? 1 : Math.min(1, scene.moonUp + seconds / 0.64);
    waiting.shift()?.();
    pace.before(now, raw, at === 'hall' ? since > 0.4 : (at !== 'loading' && since > 3 && !photos.some(({ asked, ready }) => asked && !ready)), at === 'hall' && since < 2.5); // before drawing: a new size empties the picture. In the hall it looks at once, while the flash and the shut curtain hide the change

    stepAngle(seconds);
    stepCounter(seconds, now);
    swap.step(seconds, still());
    light = lightAt(angle, size.travel);
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, seconds * 3);
    pointer.sy += (pointer.y - pointer.sy) * Math.min(1, seconds * 3);
    dim += (dimGoal - dim) * Math.min(1, seconds * (at === 'loading' ? 3 : 8));
    dial.step(seconds);
    soft += (Math.max(softGoal, dial.isOpen ? 0.86 : 0) - soft) * Math.min(1, seconds * 6);
    orange += ((effects.on('hue') ? 1 : 0) - orange) * Math.min(1, seconds * 3);
    stepWeather();
    world.step(still() ? 0 : seconds * rate, scene.time, lookNow.eye);
    world.life.step(seconds, { time, angle, opening: at === 'enter' ? { eye: lookNow.eye, time: since } : null, calm: still() }); world.life.say([-1, 1].map((way) => beside(way).name));
    stepPhotos(seconds);
    const look_ = { gain: light.gain, bloom: 0.16, rays: 0, soft: Math.min(1, soft * 1.17), dim: clamp(dim + soft * 0.46), orange, time, flash: 0, vignette: 0.42, sunSpot: [0.5, 0.5], rayTone: [1, 1, 1] };

    if (at === 'loading' || at === 'camera' || at === 'flight') {
      room.step(seconds, (holding ? placeAt(angleGoal) : place).id);
      const tall = size.aspect < 0.8;
      // on a narrow page you stand as near as the ring with the names allows, and before the back as near as its wheel allows
      const behind = Math.cos(spinGoal) < 0, wide = CAMERA_TAN * size.aspect;
      step.step(seconds, room.id, size.aspect); document.body.classList.toggle('is-away', step.away);
      const near = tall ? Math.max(9.4, behind ? 1.67 / wide + 0.6 : 1.5 / wide + 1.5) : behind ? Math.max(9.2, 2.9 / wide + 0.6) : Math.max(10.6, 3.2 / wide);
      const sway = still() || touch.matches ? 0 : 1;
      const quick = (speed_) => 1 - Math.exp(-seconds * speed_);
      if (held_) heldFor += seconds;
      const focus = held_ && heldFor > 0.22;
      // left alone, the button dips now and then, to say that it can be pressed
      const ask = still() ? 0 : 0.3 * Math.max(0, Math.sin(clamp((time % 4.5) / 0.7) * Math.PI));
      // and its light blinks, calmly, less than once a second; a hand on the button keeps it lit, and so does reduced motion
      const beat = (time % 1.5) / 1.5, blink = still() ? 0.7 : smooth(0, 0.16, beat) * smooth(0.74, 0.46, beat);
      const lit = at === 'loading' ? 0 : at === 'flight' ? 0.2 : held_ ? 1.3 : near_ ? 1 : blink;
      glow += (lit - glow) * Math.min(1, seconds * 16);
      const wanted = at === 'flight' ? (since < 0.14 && flight.kind !== 'out' ? 1 : 0) : held_ ? 0.72 : near_ ? 0.24 : ask;
      pressed += (wanted - pressed) * Math.min(1, seconds * (at === 'flight' || held_ ? 26 : 9));
      if (at !== 'loading' && lens.step(seconds, (holding ? placeAt(angleGoal) : place).id, { still: still(), hold: flight?.kind === 'flat' }) && at === 'camera' && facing() > 0.2) tick(); // the blades meet
      gate.classList.toggle('is-held', focus && at === 'camera' && Math.abs(facing()) > 0.5);
      if (at === 'flight') { stands.sway = 0; fly(near, look_, seconds); }
      else {
        studioFar += (near - (focus && !still() ? 0.9 : 0) - studioFar) * (still() ? 1 : Math.min(1, seconds * (at === 'loading' ? 0 : focus ? 4 : 1.6)));
        const pulled = grip && dragged && !grip.sun;
        spin += (spinGoal - spin) * (still() ? 1 : quick(pulled ? 22 : 4.2));
        tilt += (tiltGoal - tilt) * (still() ? 1 : quick(pulled ? 22 : 4.2));
        if (!pulled && Math.abs(spin) > TURN) { const whole = Math.trunc(spin / TURN) * TURN; spin -= whole; spinGoal -= whole; }
        // left alone and never turned, it swings a little to the side: it can be turned
        idle = at === 'camera' && !hasTurned && !grip && !held_ && !near_ && sway && !step.value ? idle + seconds : 0;
        const moment = (idle - 4) % 11;
        swing = idle > 4 && moment < 3.2 ? 0.56 * Math.sin(ease(moment / 3.2) * Math.PI) : swing * (1 - quick(6));
        stands.sway += (sway - stands.sway) * (still() ? 1 : quick(1.6));
        stands.spin = spin - swing + (pointer.sx * 0.2 + Math.sin(time * 0.32) * 0.06) * stands.sway * (1 - step.value) * (pulled ? 0.4 : 1);
        stands.tilt = tilt + (0.05 + pointer.sy * 0.05) * stands.sway;
        body = M.turnY(stands.spin);
        bench = studioView(standAt(studioFar, stands.tilt));
        const back = at === 'camera' && seesScreen(bench);
        play.step(seconds, 1, still());
        if (back) { lookNow = FROM; shootLake(FROM, 1); }
        shootRoom();
        finish.stage.open();
        drawStudio(null);
        overCamera();
        if (at === 'camera') things.place(room.id, size);
        cord.place(at === 'camera' ? room.cord.at(size.aspect) : null, (p) => { const [x, y, , w] = M.point(room.matrix, p); return [(x * 0.5 + 0.5) * size.w, (0.5 - y * 0.5) * size.h, size.h / 2 / (w * bench.tan)]; });
      }
    } else if (at === 'lake' || at === 'enter') {
      if (at === 'lake') {
        const pull = (goal - s) * 15 - speed * 7.4;
        speed += pull * seconds; s += speed * seconds;
        if (Math.abs(goal - s) < 0.0006 && Math.abs(speed) < 0.001) { s = goal; speed = 0; }
        s = clamp(s, 0, house());
      }
      let { eye, to } = poseAt(s);
      const calmly = smooth(0, 1.6, since); // out of the screen you arrive standing still
      const bob = still() ? 0 : Math.sin(time * 0.8) * 0.018 * calmly;
      eye = [eye[0], eye[1] + bob, eye[2]];
      const idle = still() ? 0 : calmly;
      const turn = look.x + pointer.sx * 0.03 * idle * (touch.matches ? 0 : 1), nod = -pointer.sy * 0.016 * idle * (touch.matches ? 0 : 1);
      const way = [to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]];
      const c = Math.cos(turn), n = Math.sin(turn), long = Math.hypot(...way);
      to = [eye[0] + way[0] * c - way[2] * n, eye[1] + way[1] + nod * long, eye[2] + way[0] * n + way[2] * c];
      if (at === 'enter') {
        const t = ease(clamp(since / 2.3));
        eye = mix3(eye, [HOUSE.x + 0.43, 2.75, HOUSE.z + 0.86], t); // past the post of the door, on the right
        to = mix3(to, [HOUSE.x, 2.7, HOUSE.z - 4], Math.min(1, t * 1.4));
        flash = smooth(0.72, 1, since / 2.3);
        if (since > 2.35) { sit(); }
      }
      const free = at === 'lake' ? smooth(0, 0.8, since) : 0;
      scene.arc += (free * mix(0.34, 1, smooth(1.2, 0.2, s)) - scene.arc) * Math.min(1, seconds * 3);
      lookNow = { eye, to };
      drawLake(eye, to);
      look_.rays = pace.spared > 1 ? 0 : rays(look_) * mix(1, 0.4, smooth(house() - 1, house(), s));
      look_.flash = at === 'enter' ? flash : 0;
      if (at === 'lake') overLake();
      if (s > 1 && !hall && Math.abs(speed) < 0.02 && since > 5) prepareHall(); // while nothing moves
      if (goIn && Math.abs(house() - s) < 0.06) enter();
    } else if (at === 'hall') {
      const deskHigh = innerHeight > 560 ? $('.desk').offsetHeight : 0;
      const far = HALL.eyeZ - HALL.screen.z;
      const side = deskHigh ? 0 : $('.desk').offsetWidth / innerWidth; // lying phone: the console stands on the right
      const free = 1 - deskHigh / innerHeight;
      const tan = Math.max(HALL.screen.h / (2 * far * free * 0.77), HALL.screen.w / (2 * far * size.aspect * (1 - side) * 0.86));
      const t = still() ? 1 : ease(clamp(since / 3.4));
      const eye = [HALL.x + pointer.sx * 0.12 * (still() ? 0 : 1), mix(2.25, 1.95, t), mix(HALL.near - 0.6, HALL.eyeZ, t)];
      // The head stays level and the picture is shifted instead, as in a view camera, so the film is never bent.
      const whole = 2 * far * tan;
      const over = Math.min((whole * free - HALL.screen.h) * 0.4, 0.8);
      const middle = HALL.screen.y + HALL.screen.h / 2 + over - whole / 2;
      view = makeView(eye, [eye[0], eye[1], HALL.screen.z], mix(0.5, tan, t), size.aspect, 0.05, 60);
      view.matrix = M.by(M.move(-side * t, (-(middle - eye[1]) / (far * tan)) * t, 0), view.matrix);
      if (curtainUp && since > (still() ? 0 : 2.5)) { curtainUp(); curtainUp = null; $('.desk').classList.remove('is-low'); }
      theatre.step(seconds);
      // The film gets the points that its screen has in this picture, and no more: a weak computer then works out a smaller one.
      const source = $('.film-source'), wanted = Math.min(FILM, Math.ceil(((HALL.screen.w / (2 * far * tan * size.aspect)) * innerWidth * size.dpr * 1.15) / sharpest(1.5) / 8) * 8);
      if (source.offsetWidth !== wanted) source.style.width = `${wanted}px`;
      film.fill(source);
      finish.stage.open();
      // What stands behind the console is never drawn. A little more than its edge is, for the glow.
      const box = $('.desk').getBoundingClientRect(), spare = 48;
      const low = deskHigh ? clamp((innerHeight - box.top - spare) / innerHeight) : 0;
      const right = deskHigh ? 1 : clamp((box.left + spare) / innerWidth);
      const { width: across, height: tall } = finish.stage;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, Math.floor(low * tall), Math.ceil(right * across), tall);
      hall.draw(view, time, theatre.state, film, seconds, low ? 1 - (box.top / innerHeight) * 2 : -1);
      gl.disable(gl.SCISSOR_TEST);
      look_.flash = 0.96 * (1 - smooth(0, 1.1, since)) * (still() ? 0 : 1);
      look_.gain = 1; look_.bloom = 0.2; look_.vignette = 0.5;
      dial.show({ angle, place: 'cinema', text: 'Cinema', first: true, last: true });
    }
    sharpen(dial.isOpen);
    finish.show(look_);
    dial.draw();
    opening.draw();
  }
  /** The opened dial is drawn as fine as the screen allows, while the place behind it stays as it is. */
  function sharpen(on) {
    const fine = on ? Math.max(size.dpr, fullResolution() ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (size.w * size.h)))) : 0, w = fine ? Math.round(size.w * fine) : finish.stage.width, h = fine ? Math.round(size.h * fine) : finish.stage.height;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  function rays(values) {
    const spot = spotOf(view, add(view.eye, times(light.sunDir, 500)));
    if (!spot) return 0;
    values.sunSpot = spot; values.rayTone = light.glow;
    return 0.5 * smooth(1.5, 0.9, Math.abs(spot[0] - 0.5) * 2) * light.rays;
  }
  /** Names, sun, photographs and the door, laid over the picture where they stand in it. */
  function overLake() {
    const near = smooth(1, 0.15, s) * smooth(0.8, 1.6, since);
    const lined = size.travel.upright && near > 0.02;
    skyLine.style.opacity = lined ? near : 0;
    if (lined) {
      const way = wideSky.line.map((point) => spotOf(view, add(view.eye, times(onSky(point, size.travel.wide), 500)))).filter(Boolean).map((spot) => inPixels(spot).map((v) => v.toFixed(1)).join(' '));
      skyLine.firstChild.setAttribute('d', way.length ? `M${way.join('L')}` : '');
    }
    PLACES.forEach((one, i) => {
      const spot = spotOf(view, add(view.eye, times(skyPoint(one.angle, size.travel), 500)));
      skyNames[i].classList.toggle('away', !spot || near < 0.5);
      if (!spot) return;
      const [x, y] = inPixels(spot);
      const half = skyNames[i].offsetWidth / 2;
      put(skyNames[i], clamp(x - half, 4, size.w - half * 2 - 4), y - 22);
      if (one === place) skyNames[i].setAttribute('aria-current', 'true'); else skyNames[i].removeAttribute('aria-current');
    });
    const sunSpot = spotOf(view, add(view.eye, times(light.sunDir, 500)));
    sunHandle.classList.toggle('away', !sunSpot || near < 0.5);
    if (sunSpot) put(sunHandle, ...inPixels(sunSpot));
    sunHandle.setAttribute('aria-valuenow', PLACES.indexOf(place)); sunHandle.setAttribute('aria-valuetext', place.name);
    for (const photo of photos) {
      const box = photo.seen > 0.4 && photo.born > 0.3 ? boxOf(photo) : null;
      const shown = !!box && box.w > 8;
      photo.button.classList.toggle('is-past', !shown);
      if (!shown) { photo.button.style.transform = `translate(${size.w / 2}px, ${size.h / 2}px)`; continue; }
      photo.button.style.transform = `translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
      photo.button.style.width = `${box.w.toFixed(1)}px`; photo.button.style.height = `${box.h.toFixed(1)}px`;
      photo.button.style.zIndex = photos.length - photo.i;
    }
    const [doorA, doorB] = world.life.entrance().map((corner) => spotOf(view, corner)), there = s > house() - 0.35 && doorA && doorB;
    door.classList.toggle('away', !there);
    if (there) { const [ax, ay] = inPixels(doorA), [bx, by] = inPixels(doorB), wide = Math.max(56, bx - ax), high = Math.max(56, by - ay); put(door, (ax + bx - wide) / 2, (ay + by - high) / 2); door.style.width = `${wide.toFixed(0)}px`; door.style.height = `${high.toFixed(0)}px`; }
    waysOn.forEach((button, i) => {
      const next = beside(i ? 1 : -1), [high, low] = world.front.panes[i].corners;
      const a = there && spotOf(view, high), b = there && spotOf(view, low);
      button.classList.toggle('away', !a || !b);
      if (!a || !b) return;
      const [ax, ay] = inPixels(a), [bx, by] = inPixels(b);
      put(button, ax, ay); button.style.width = `${(bx - ax).toFixed(0)}px`; button.style.height = `${(by - ay).toFixed(0)}px`;
      if (button.said !== next.name) { button.said = next.name; button.setAttribute('aria-label', `${i ? 'Next' : 'Previous'} gallery: ${next.name}`); }
    });
    const stop = Math.round(goal);
    const text = stop === 0 ? (touch.matches ? 'Swipe up to walk in' : 'Scroll to walk in') : stop >= house() ? 'The picture house' : `${place.name}, ${stop} of ${numberOfPhotos()}`;
    dial.show({ angle, place: stop >= house() ? 'cinema' : place.id, text, first: stop === 0, last: false });
  }
  const stats = { get ms() { return pace.stats.gap; }, get slow() { return pace.stats.slow; }, get cost() { return pace.stats.cost; }, get level() { return pace.level; }, get size() { return `${finish.stage.width}x${finish.stage.height}`; } };
  window.journey = { stats, pace, step, dial, world, life: room.life, roomThings: () => room.things(size.aspect), get song() { return theatre?.song; }, hold(moment) { held = moment; }, turn(to, up = 0) { hasTurned = true; spinGoal = to; tiltGoal = up; }, get state() { return { at, s, goal, angle, spin, tilt, back: step.value, gaze: step.gaze, flight: flight?.kind, place: place.id, photos: photos.length, born: photos.map(({ born }) => born), opened, quality: pace.size, dim, canoes: world.canoesAt(), canoe: world.canoes, glow, play: { zoom: play.zoom.value, time: play.time.value, side: play.screen.side, nod: play.screen.nod, out: play.screen.out, keys: play.keys.map((key) => key.deep), lit: play.keys.map((key) => key.lit), restless: play.restless }, lens: lens.state, counter: studio.counter.value, room: room.state }; }, goTo, travel, enter, set(zoom, time = 2, side = 0, nod = 0) { play.zoom.set(zoom); play.time.set(time); play.tilt(side, nod); grips.say(); } };

  if (asked.has('bench')) window.journey.cost = (many = 40) => { // milliseconds for one whole picture, without waiting for the display
    const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); wait();
    const from = performance.now();
    for (let i = 0; i < many; i++) paint(performance.now());
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); wait();
    const took = (performance.now() - from) / many;
    return +took.toFixed(1);
  };
  if (asked.has('bench')) window.journey.inHall = () => ({ engine, finish, hall, theatre, film, view, P: world.P, time, measure }); // to see what each part of the hall costs
  if (asked.has('bench')) window.journey.room = room; // roomcost.mjs holds it still to see what it costs
  if (asked.has('bench')) window.journey.bench = (many = 12) => { // how long each part of the picture takes
    const wait = () => { engine.copy(finish.stage, finish.flat); for (const part of [finish.mirror, finish.flat]) { gl.bindFramebuffer(gl.FRAMEBUFFER, part.frame); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); } };
    const under = mirrorView(view), all = [...photos].filter((photo) => photo.ready).sort((a, b) => b.depth - a.depth);
    const jobs = {
      mirror() { finish.mirror.open(); world.draw(under, light, scene); world.photographs(under, light, scene, all); },
      ...Object.fromEntries(['solids', 'leaves', 'reeds', 'land', 'sky'].map((name) => [name, () => { finish.stage.open(); world.draw(view, light, { ...scene, only: name }); }])),
      stage() { finish.stage.open(); world.draw(view, light, scene); },
      water() { finish.stage.open(); world.water(view, light, scene, finish.mirror, [finish.stage.width, finish.stage.height]); },
      photos() { finish.stage.open(); world.photographs(view, light, scene, all); world.light(view, light, scene); },
      copy() { finish.stage.open(); engine.copy(finish.stage, finish.flat); },
      plain() { finish.stage.open(); finish.show({ gain: 1, bloom: 0.16, rays: 0, soft: 0, dim: 0, orange: 0, time, flash: 0, vignette: 0.4, sunSpot: [0.3, 0.6], rayTone: [1, 1, 1] }); },
      glow() { finish.stage.open(); finish.glow(); },
      finish() { finish.stage.open(); finish.show({ gain: 1, bloom: 0.16, rays: 0.4, soft: 0, dim: 0, orange: 0, time, flash: 0, vignette: 0.4, sunSpot: [0.3, 0.6], rayTone: [1, 1, 1] }); },
    };
    const took = {};
    for (const [name, job] of Object.entries(jobs)) { wait(); const from = performance.now(); for (let i = 0; i < many; i++) job(); wait(); took[name] = +((performance.now() - from) / many).toFixed(2); }
    return took;
  };

  setTimeout(() => dial.looks.ready(), 4000); // the opened dial is made in a quiet moment, so that the first press does not wait for it

  /* ---------- begin ---------- */
  $('.dock').hidden = true;
  const direct = asked.get('at');
  light = lightAt(angle, size.travel);
  const toLake = ['lake', 'house', 'cinema'].includes(direct);
  if (toLake) { await engine.built(); drawLake(FROM.eye, FROM.to); }
  bench = studioView(standAt(studioFar, 0));
  studio.sunlight(bench, { time, middle: [0.5, 0.5], strong: 1 });
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4));
  opening.come(1);
  await pause();
  parts();
  requestAnimationFrame(frame);
  const inLight = window.tgsSun.shining; // they came with the sun from the 2D site: its light is the opening
  if (toLake) {
    if (inLight) opening.skip(); else await opening.skip();
    land();
    if (direct !== 'lake') { s = goal = house(); }
    if (direct === 'cinema') { prepareHall(); curtainUp = theatre.enter(place.id); sit(); }
    if (inLight) {
      dim = dimGoal = 0;
      await new Promise((seen) => { requestAnimationFrame(() => requestAnimationFrame(seen)); }); // only once the lake has been drawn is it known where its sun stands
      const own = direct === 'lake' && spotOf(view, add(view.eye, times(light.sunDir, 500))), [x, y] = own ? inPixels(own) : [];
      window.tgsSun.land(own ? { x, y } : null);
    } else fade(0);
  } else {
    if (inLight) { opening.skip(); dim = dimGoal = 0; await pause(); window.tgsSun.land(); } else await opening.open(() => { dim = dimGoal = 0; });
    go('camera');
    $('.gate').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, fill: 'backwards', easing: 'cubic-bezier(.65,0,.35,1)' });
    // the lake is drawn once out of sight: the first time takes longest, and the first turn of the camera must not wait for it
    await engine.built();
    await pause();
    if (at === 'camera') drawLake(FROM.eye, FROM.to);
    nowCalm();
  }
}

/** Letters of light over the canopy. */
function drawSign() {
  const sheet = Object.assign(document.createElement('canvas'), { width: 1024, height: 256 });
  const c = sheet.getContext('2d');
  c.font = '700 216px Satoshi'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '4px'; c.fillStyle = '#fff';
  c.fillText('Cinema', 512, 136);
  return sheet;
}
