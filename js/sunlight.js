/* The way between the 2D and the 3D site. The page you leave becomes a picture, the picture goes, and the other site comes
   as the next picture. This runs in <head>, so that the first paint of the page you come to already shows the way.
   PREVIEW: three ways to choose from, with ?switch=a, b or c. One stays, the other two go.
     a  Next frame: the page is a frame on a roll of film, and the roll runs on to the other site.
     b  Focus: the page goes out of focus into points of light, and the other site comes into focus.
     c  Bellows: the page draws back through the folds of a camera, and flat becomes deep.
   window.tgsSun also draws the sun of the switch (js/sun-switch.js). */
(() => {
  const KEY = 'tgs-sunlight', CHOICE = 'tgs-switch', TAU = Math.PI * 2;
  const S = 'cubic-bezier(.65,0,.35,1)';
  const SHORT = 160, NORMAL = 280, SLOW = 480, LONG = 640, SCENE = 960; // the site's own times, in ms
  const STEP = 800; // one photograph of the film to the next
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const waits = document.currentScript.hasAttribute('data-waits'); // true on the 3D site
  const store = { get(key) { try { return sessionStorage.getItem(key); } catch { return null; } }, set(key, value) { try { sessionStorage.setItem(key, value); } catch { /* The next page opens plainly. */ } } };
  const make = (parent, name, css = '') => { const part = document.createElement('div'); part.className = name; part.style.cssText = css; parent.append(part); return part; };
  const ended = (animations) => Promise.all(animations.map((a) => a.finished.catch(() => {})));
  const painted = () => new Promise((next) => { requestAnimationFrame(() => requestAnimationFrame(next)); setTimeout(next, 480); });
  /** Waits until the page draws at an even pace, so that nothing jerks when it comes. */
  const calm = () => new Promise((next) => {
    let last = performance.now(), even = 0;
    const look = (now) => { even = now - last < 40 ? even + 1 : 0; last = now; if (even > 2) next(); else requestAnimationFrame(look); };
    requestAnimationFrame(look); setTimeout(next, SCENE);
  });
  const chance = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

  const asked = new URLSearchParams(location.search).get('switch');
  if (asked && 'abc'.includes(asked)) { store.set(CHOICE, asked); store.set('tgs-film-intro-seen', '1'); }

  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    .crossing, .crossing * { position: absolute; inset: 0; box-sizing: border-box; pointer-events: none; }
    .crossing { position: fixed; z-index: 2147483000; overflow: hidden; }
    .crossing--under { background: #0e0500; }
    .crossing--over { z-index: 2147483002; view-transition-name: crossing-over; }
    html.is-lifted { overflow: hidden; background: #0e0500; }
    html.is-lifted body { z-index: 2147483001; background: #0e0500; overflow: clip; will-change: transform; }
    html.is-lifted body:not([data-at]) { position: relative; height: 100vh; height: 100dvh; }
    html.is-waiting body { opacity: .01; }
    html.is-crossing::view-transition-group(*), html.is-crossing::view-transition-image-pair(*) { animation: none; }
    html.is-crossing::view-transition-old(root) { animation: none; mix-blend-mode: normal; z-index: 1; transform-origin: 50% calc(100% - var(--seen) / 2); clip-path: inset(calc(100% - var(--seen)) 0 0); }
    /* on a phone the picture also holds what lies behind the address bar: above the page, or below it on an iPhone */
    @supports (-webkit-touch-callout: none) { html.is-crossing::view-transition-old(root) { transform-origin: 50% calc(var(--seen) / 2); clip-path: inset(0 0 calc(100% - var(--seen))); } }
    html.is-crossing::view-transition-new(root), html.is-crossing::view-transition-new(crossing-over) { animation: none; mix-blend-mode: normal; }
    .crossing__film { will-change: transform; }
    .crossing__film i { background: #1d0b04; }
    .crossing__film img { inset: auto; left: 50%; top: 50%; background: #0e0500; object-fit: cover; will-change: transform; }
    .crossing__plate { width: 100%; height: 100%; will-change: transform; }
    .crossing__light { inset: auto; border-radius: 50%; will-change: transform, opacity; }
  ` }));

  let under = null, over = null, way = null;
  const view = () => { const box = under.getBoundingClientRect(); return { w: box.width || innerWidth, h: box.height || innerHeight }; };

  /* ---------- a: the next frame ---------- */
  const PHOTOS = ['daybreak-10', 'noon-22', 'waterfront-01', 'night-06'].map((id) => `assets/thumbs/${id}.jpg`);
  const nextFrame = () => {
    const { w, h } = view(), tall = h >= w, GAP = 16;
    const size = tall ? 0.7 : 0.64; // of the screen
    const page = tall ? h * size : w * size, across = tall ? w * size : h * size;
    const photo = tall ? across * 4 / 3 : across * 3 / 4, pitch = photo + GAP;
    const rail = Math.round(Math.max(32, across * 0.09) / 2) * 2, half = (tall ? h : w) / 2;
    const first = (page + photo) / 2 + GAP; // from the page to the photograph beside it
    let past = 1; while (first + (past - 1) * pitch - page / 2 < half + GAP) past++;
    const run = first + (past - 1) * pitch; // from the page to the photograph that hides it
    const at = (x) => (tall ? `0 ${x}px` : `${x}px 0`);
    const step = pitch / Math.round(pitch / 28), rest = run % step; // the holes keep step with the photographs

    make(under, '', 'background:radial-gradient(64vmax 64vmax at 50% 50%, rgba(237,128,0,.3), rgba(150,70,8,.14) 48%, transparent)');
    const film = make(under, 'crossing__film'), wide = across + rail * 2;
    const [holeX, holeY] = tall ? [18, 12] : [12, 18];
    const cut = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${tall ? rail : step}' height='${tall ? step : rail}'><rect x='${((tall ? rail : step) - holeX) / 2}' y='${((tall ? step : rail) - holeY) / 2}' width='${holeX}' height='${holeY}' rx='4' fill='#f3b878'/></svg>`)}")`;
    const base = document.createElement('i'), strip = make(film, '', 'will-change:transform'), far = Math.ceil((run + pitch) / step) * step;
    base.style.cssText = `background:${tall ? `${cut} left top/${rail}px ${step}px repeat-y, ${cut} right top/${rail}px ${step}px repeat-y` : `${cut} left top/${step}px ${rail}px repeat-x, ${cut} left bottom/${step}px ${rail}px repeat-x`}, #1d0b04;inset:auto;will-change:transform;${tall ? `left:calc(50% - ${wide / 2}px);width:${wide}px;top:${-far}px;height:${far * 2 + h}px` : `top:calc(50% - ${wide / 2}px);height:${wide}px;left:${-far}px;width:${far * 2 + w}px`}`;
    film.prepend(base);
    const cells = [];
    const put = (cell, x) => { cell.x = x; cell.part.style.translate = at(x); };
    const cell = (index, x, deep) => {
      const part = document.createElement('img');
      part.alt = ''; part.src = PHOTOS[((index % 4) + 4) % 4]; part.decoding = 'sync';
      const [a, b] = tall ? [across, photo] : [photo, across];
      part.style.cssText = `width:${a}px;height:${b}px;margin:${-b / 2}px 0 0 ${-a / 2}px`;
      strip.append(part); const made = { index, part }; cells.push(made); put(made, x * deep); return made;
    };
    // place and size of the page move apart, so that both run beside the page's own work and keep in step with the film
    const frame = { scale: size }, whole = { scale: 1 };
    let loop = null, holes = null, sign = 1, start = 0;
    return {
      /** To the 3D site the film runs one way, back to the 2D site the other. */
      async leave(lift, deep) {
        sign = deep ? 1 : -1;
        for (let k = 1; k <= past + 2; k++) { cell(k - 1, first + (k - 1) * pitch, sign); cell(-k, -first - (k - 1) * pitch, sign); }
        const back = { duration: SLOW, easing: S, fill: 'both' };
        const away = [{ translate: at(0) }, { translate: at(-run * sign) }], on = { duration: LONG, delay: SLOW - 40, easing: S, fill: 'forwards' };
        await lift((page) => [film.animate([{ scale: 1 / size }, { scale: 1 }], back), page([whole, frame], back), strip.animate(away, on), base.animate(away, on), page(away, on)]);
        return past - 1; // the photograph that stands in the gate
      },
      hold(deep, from) {
        sign = deep ? 1 : -1; start = Number(from) || 0;
        for (let k = -3; k <= 5 + past + 3; k++) cell(start + k, k * pitch, sign);
        const steps = [];
        for (let k = 0; k < 4; k++) steps.push({ translate: at(-k * pitch * sign), offset: k / 4, easing: S }, { translate: at(-(k + 1) * pitch * sign), offset: k / 4 + 0.2, easing: S });
        loop = strip.animate([...steps, { translate: at(-4 * pitch * sign), offset: 1 }], { duration: 4 * STEP, iterations: Infinity, delay: 80, fill: 'backwards' });
        holes = base.animate([{ translate: at(-rest * sign), easing: S }, { translate: at(-(rest + pitch) * sign), offset: 0.8 }, { translate: at(-(rest + pitch) * sign) }], { duration: STEP, iterations: Infinity, delay: 80, fill: 'backwards' });
      },
      async land(lift) {
        const time = Math.max(0, (loop.currentTime ?? 0) - 80), into = time % STEP;
        if (time && into < 640) await new Promise((next) => { setTimeout(next, 640 - into); });
        const now = Math.floor((Math.max(0, (loop.currentTime ?? 0) - 80) + 160) / STEP) % 4, stand = now * pitch;
        for (const c of cells) { const beyond = c.index - start - now - past; if (beyond >= 0) put(c, (stand + run + first + beyond * pitch) * sign); }
        loop.cancel(); holes.cancel();
        const pull = { duration: LONG, easing: S, fill: 'both' }, come = { duration: LONG, delay: LONG - 40, easing: S, fill: 'both' };
        await lift((page) => [strip.animate([{ translate: at(-stand * sign) }, { translate: at(-(stand + run) * sign) }], pull),
          base.animate([{ translate: at(-rest * sign) }, { translate: at(-(rest + run) * sign) }], pull),
          page([{ translate: at(run * sign) }, { translate: at(0) }], pull), page([frame, whole], come), film.animate([{ scale: 1 }, { scale: 1 / size }], come)]);
      },
    };
  };

  /* ---------- b: focus ---------- */
  const focus = () => {
    const { w, h } = view(), COUNT = 26, small = Math.min(w, h);
    const lens = { x: w / 2, y: h * 0.54 }; // where the lens of the 3D camera stands
    const lights = Array.from({ length: COUNT }, (_, i) => {
      const x = (((i * 0.618) % 1) * 1.08 - 0.04) * w, y = (0.06 + 0.9 * ((i + 0.5) / COUNT) + (chance(i) - 0.5) * 0.12) * h;
      const wide = small * (0.12 + 0.26 * chance(i + 40) ** 1.6), tone = ['255,190,120', '255,160,70', '255,224,186', '237,128,0'][i % 4], full = 0.34 + 0.4 * chance(i + 80);
      const orbit = make(over, '', 'will-change:transform');
      const part = make(orbit, 'crossing__light', `left:${x - wide / 2}px;top:${y - wide / 2}px;width:${wide}px;height:${wide}px;opacity:0;background:radial-gradient(closest-side, rgba(${tone},.3) 0, rgba(${tone},.36) 78%, rgba(${tone},.86) 92%, rgba(${tone},0) 100%)`);
      return { x, y, wide, full, orbit, part, order: chance(i + 120) };
    });
    make(under, '', 'background:radial-gradient(80vmax 80vmax at 50% 56%, rgba(110,46,6,.42), transparent)');
    const sharp = { filter: 'blur(0px)', scale: 1, opacity: 1 }, soft = { filter: `blur(${small > 600 ? 28 : 20}px)`, scale: 1.08, opacity: 0 };
    const point = (l) => ({ translate: '0 0', scale: 4 / l.wide, opacity: 1 }), disc = (l) => ({ translate: '0 0', scale: 1, opacity: l.full });
    const inLens = (l) => ({ translate: `${lens.x - l.x + (chance(l.x) - 0.5) * small * 0.2}px ${lens.y - l.y + (chance(l.y) - 0.5) * small * 0.2}px`, scale: 6 / l.wide, opacity: 1 });
    return {
      async leave(lift, deep) {
        const each = (l) => ({ duration: LONG, delay: l.order * 160, easing: S, fill: 'both' });
        await lift((page) => [page([sharp, soft], { duration: LONG, easing: S, fill: 'both' }),
          ...lights.map((l) => l.part.animate([{ ...(deep ? point(l) : inLens(l)), opacity: 0 }, { ...(deep ? point(l) : inLens(l)), opacity: 1, offset: 0.16 }, disc(l)], each(l)))]);
        return 0;
      },
      hold() {
        lights.forEach((l, i) => {
          Object.assign(l.part.style, { opacity: l.full });
          l.orbit.animate([{ translate: '0 0' }, { translate: `${(chance(i + 7) - 0.5) * small * 0.16}px ${(chance(i + 17) - 0.5) * small * 0.16}px` }], { duration: 2400 + 1600 * chance(i), iterations: Infinity, direction: 'alternate', easing: S });
          l.part.animate([{ scale: 1 }, { scale: 0.82 + 0.1 * chance(i + 3) }], { duration: 1600 + 960 * chance(i + 9), iterations: Infinity, direction: 'alternate', easing: S });
        });
      },
      async land(lift, deep) {
        await lift((page) => [page([soft, sharp], { duration: SCENE, delay: 80, easing: S, fill: 'both' }),
          ...lights.map((l) => {
            const now = getComputedStyle(l.part).scale;
            return l.part.animate([{ ...disc(l), scale: now === 'none' ? 1 : now }, { ...(deep ? inLens(l) : point(l)), offset: 0.88 }, { ...(deep ? inLens(l) : point(l)), opacity: 0 }], { duration: SCENE, delay: l.order * 160, easing: S, fill: 'both' });
          })]);
      },
    };
  };

  /* ---------- c: the bellows ---------- */
  const GLASS = 'assets/thumbs/daybreak-10.jpg'; // stands on the ground glass while the other site gets ready
  const bellows = () => {
    const { w, h } = view(), FOLDS = 12, tall = h >= w;
    const far = tall ? 2 : 1.7, gap = far / FOLDS; // how deep the camera is drawn out, and each fold of it
    const size = (depth) => 1 / Math.max(0.8, depth); // past this size a fold is hidden behind the next one
    // `out` is how far the bellows are drawn, `into` how far you have gone in
    const pose = (depth, out, into) => size(1 + depth * out - into * far);
    const track = (depth, from, to) => Array.from({ length: 25 }, (_, i) => { const t = ease(i / 24); return { scale: pose(depth, from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t) }; });
    // every part is drawn once and then only enlarged, so the browser has nothing to redraw while it moves
    const fine = Math.min(1, 900 / Math.max(w, h));
    const plate = (draw) => {
      const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
      canvas.className = 'crossing__plate'; canvas.width = Math.round(w * fine); canvas.height = Math.round(h * fine);
      c.scale(fine, fine); draw(c); under.append(canvas);
      return canvas;
    };
    const folds = Array.from({ length: FOLDS }, (_, k) => {
      const light = (k % 2 ? 0.6 : 1.16) * (1 - k * 0.04);
      const part = plate((c) => {
        [[0, 0, w, 0, 92, 42, 18], [w, 0, w, h, 58, 24, 10], [w, h, 0, h, 32, 12, 5], [0, h, 0, 0, 70, 30, 12]].forEach(([x1, y1, x2, y2, r, g, b]) => {
          c.fillStyle = c.strokeStyle = `rgb(${r * light},${g * light},${b * light})`; c.lineWidth = 1;
          c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(w / 2, h / 2); c.closePath(); c.fill(); c.stroke();
        });
        for (let i = 0; i < 12; i++) { c.strokeStyle = `rgba(8,2,0,${0.32 * (1 - i / 12) ** 2})`; c.lineWidth = 4; c.strokeRect(4 + i * 4, 4 + i * 4, w - 8 - i * 8, h - 8 - i * 8); } // the shade along its rim
        c.strokeStyle = 'rgba(255,196,130,.44)'; c.lineWidth = 4; c.strokeRect(0, 0, w, h);
      });
      return { part, depth: k * gap };
    });
    const glass = plate((c) => {
      const glow = c.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, Math.hypot(w / 2, h * 0.6));
      glow.addColorStop(0, '#7a3608'); glow.addColorStop(0.78, '#2a0f03');
      const lines = () => { c.fillStyle = 'rgba(255,200,140,.3)'; c.fillRect(w / 2 - 1, 0, 2, h); c.fillRect(0, h / 2 - 1, w, 2); c.strokeStyle = 'rgba(255,200,140,.6)'; c.lineWidth = 8; c.strokeRect(0, 0, w, h); };
      c.fillStyle = glow; c.fillRect(0, 0, w, h); lines();
      const photo = new Image();
      photo.onload = () => { const fit = Math.min(w / photo.width, h / photo.height), pw = photo.width * fit, ph = photo.height * fit; c.drawImage(photo, (w - pw) / 2, (h - ph) / 2, pw, ph); lines(); };
      photo.fetchPriority = 'high'; photo.src = GLASS;
    });
    glass.style.scale = pose(far, 1, 0);
    const move = (page, from, to, duration) => {
      const options = { duration, fill: 'both' };
      return [page(track(far, from, to), options), glass.animate(track(far, from, to), options), ...folds.map((f) => f.part.animate(track(f.depth, from, to), options))];
    };
    return {
      async leave(lift, deep) { await lift((page) => move(page, deep ? [0, 0] : [1, 1], [1, 0], LONG + 160)); return 0; },
      hold() {
        folds.forEach((f, k) => {
          const rest = pose(f.depth, 1, 0);
          f.part.style.scale = rest;
          if (k) f.part.animate([{ scale: rest }, { scale: pose(f.depth, 0.72, 0) }], { duration: SCENE, delay: k * 40, iterations: Infinity, direction: 'alternate', easing: S });
        });
        glass.animate([{ scale: pose(far, 1, 0) }, { scale: pose(far, 0.72, 0) }], { duration: SCENE, delay: FOLDS * 40, iterations: Infinity, direction: 'alternate', easing: S });
      },
      async land(lift, deep) {
        const breath = [glass, ...folds.map((f) => f.part)].flatMap((part) => part.getAnimations());
        const turns = Math.ceil(((breath[0]?.currentTime ?? 0) - FOLDS * 40) / (SCENE * 2)) * SCENE * 2 + FOLDS * 40;
        await new Promise((next) => { setTimeout(next, Math.max(0, turns - (breath[0]?.currentTime ?? 0))); }); // it breathes out before it opens
        for (const animation of breath) animation.cancel();
        await lift((page) => {
          const comes = move(page, [1, 0], deep ? [1, 1] : [0, 0], SCENE);
          comes.push(page([{ opacity: 0 }, { opacity: 1 }], { duration: NORMAL, easing: S, fill: 'both' }));
          return comes;
        });
      },
    };
  };

  const WAYS = { a: nextFrame, b: focus, c: bellows };

  /** Lays the way over the page, or takes it away. */
  function cover() {
    under = make(root, 'crossing crossing--under'); over = make(root, 'crossing crossing--over');
    way = still ? null : WAYS[store.get(CHOICE) ?? 'a']();
  }
  function clear() {
    for (const animation of document.body?.getAnimations() ?? []) animation.cancel();
    under?.remove(); over?.remove(); under = over = way = null;
    root.classList.remove('is-crossing', 'is-lifted', 'is-waiting');
    root.style.removeProperty('--seen');
  }
  /** `moves(page)` starts every movement; `page(keyframes, options)` moves the whole page as one picture. */
  async function lift(moves) {
    root.classList.add('is-lifted');
    const all = moves((keyframes, options) => document.body.animate(keyframes, options));
    for (const animation of all) animation.pause();
    root.classList.remove('is-waiting');
    await painted(); // the picture is drawn before it moves
    for (const animation of all) animation.play();
    await ended(all);
  }
  /** The same for a page that may be scrolled: the browser takes a picture of it. */
  async function liftPicture(moves, build) {
    if (!document.startViewTransition) { build(); await ended(moves(() => under.animate([{ opacity: 0 }, { opacity: 1 }], { duration: NORMAL, easing: S }))); return; }
    root.style.setProperty('--seen', `${innerHeight}px`); // the height of the page that you see
    root.classList.add('is-crossing');
    const turn = document.startViewTransition(build);
    await turn.ready;
    await ended(moves((keyframes, options) => root.animate(keyframes, { ...options, pseudoElement: '::view-transition-old(root)' })));
  }

  /** The sun: `p` 0 is a printed disc, 1 a ball of light. */
  function ball(c, x, y, r, p, glow = 1) {
    if (p > 0.01) {
      const halo = c.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4);
      halo.addColorStop(0, `rgba(255,170,70,${0.64 * p * glow})`); halo.addColorStop(0.4, `rgba(237,128,0,${0.2 * p * glow})`); halo.addColorStop(1, 'rgba(237,128,0,0)');
      c.fillStyle = halo; c.beginPath(); c.arc(x, y, r * 3.4, 0, TAU); c.fill();
    }
    c.fillStyle = '#ed8000'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    const before = c.globalAlpha;
    c.globalAlpha = before * p;
    const body = c.createRadialGradient(x - r * 0.34, y - r * 0.4, r * 0.04, x - r * 0.1, y - r * 0.12, r * 1.14);
    [[0, '#fffdf6'], [0.22, '#ffe0a8'], [0.54, '#ff9a1f'], [0.82, '#b84c00'], [1, '#5e2000']].forEach(([at, colour]) => body.addColorStop(at, colour));
    c.fillStyle = body; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.globalAlpha = before;
  }

  const [came, from] = (store.get(KEY) ?? '0 0').split(' ');
  const arrived = Date.now() - Number(came) < 15000;
  try { sessionStorage.removeItem(KEY); } catch { /* Nothing was stored. */ }

  let landing = false;
  /** The page stands: it comes as the next picture. */
  async function land() {
    if (!under || landing) return;
    landing = true;
    if (way) { await calm(); await way.land(lift, waits); }
    else { root.classList.remove('is-waiting'); await ended([under.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHORT, easing: S, fill: 'forwards' })]); }
    clear(); landing = false;
  }

  window.tgsSun = {
    ball, still, arrived, land,
    /** True while this page is still on its way. */
    get shining() { return !!under; },
    /** Goes to the other site. */
    async leave(href) {
      const deep = !waits;
      let stand = 0;
      cover();
      if (still) await ended([under.animate([{ opacity: 0 }, { opacity: 1 }], { duration: SHORT, easing: S, fill: 'both' })]);
      else if (deep) {
        // the way is laid while the browser holds its picture of the page
        under.remove(); over.remove();
        stand = await way.leave((moves) => liftPicture(moves, () => root.append(under, over)), deep);
      } else stand = await way.leave(lift, deep);
      store.set(KEY, `${Date.now()} ${stand}`);
      location.href = href;
    },
  };
  // the browser's own way back shows this page as it was left
  addEventListener('pageshow', (event) => { if (event.persisted) clear(); });
  if (!arrived) {
    // the photographs of the film are at hand before anybody presses the switch
    addEventListener('load', () => setTimeout(() => { if (!still) for (const src of PHOTOS) new Image().src = src; }, 1200), { once: true });
    return;
  }

  root.classList.add('is-lifted', 'is-waiting');
  cover();
  way?.hold(waits, from);
  // the 3D site calls `land` when its picture stands; on a very slow line its own opening takes over
  if (waits) { setTimeout(land, 32000); return; }
  // the page is built when its scripts have run; photographs that are still on their way do not hold it up
  addEventListener('load', land, { once: true });
  addEventListener('DOMContentLoaded', () => setTimeout(land, 1600), { once: true });
  setTimeout(land, 20000);
})();
