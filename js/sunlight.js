/* Runs in <head>, so that the first paint already has the light in it. Who comes from the other site arrives in the light they left in:
   'light' came through the lens of the camera, 'flat' and 'deep' came with the sun that leaves its switch (js/sun-switch.js).
   window.tgsSun holds that sun; `arrived` tells the page which way you came. */
(() => {
  const KEY = 'tgs-sunlight';
  const TAU = Math.PI * 2;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  const S_CURVE = 'cubic-bezier(.65,0,.35,1)', DUSK = '#0e0500';
  const eased = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  const cover = (one) => { one.setAttribute('aria-hidden', 'true'); (document.body ?? document.documentElement).append(one); };
  const layer = (parent, tag = 'div', css = '') => { const one = document.createElement(tag); one.style.cssText = `position:absolute;left:0;top:0;${css}`; parent.append(one); return one; };
  /** A square picture that hangs around the point 0, 0 of its parent. */
  function picture(parent, size, paint, density = 1) {
    const canvas = layer(parent, 'canvas', `left:${-size / 2}px;top:${-size / 2}px;width:${size}px;height:${size}px;will-change:transform,opacity`);
    canvas.width = canvas.height = size * density;
    const c = canvas.getContext('2d'); c.scale(density, density); c.translate(size / 2, size / 2);
    paint(c, size / 2);
    return canvas;
  }
  /** Light without an edge: white only in its very middle, so that no disc can be seen in it, then amber, then nothing. */
  const paintGlow = (stops) => (c, r) => {
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, r);
    stops.forEach(([at, colour]) => glow.addColorStop(at, `rgba(${colour})`));
    c.fillStyle = glow; c.fillRect(-r, -r, r * 2, r * 2);
  };
  const WHITE = [[0, '255,253,246,1'], [0.012, '255,247,226,.96'], [0.03, '255,232,184,.84'], [0.06, '255,212,142,.68'], [0.11, '255,186,98,.52'], [0.19, '250,156,56,.36'], [0.32, '237,128,0,.21'], [0.5, '212,100,0,.1'], [0.72, '184,78,0,.035'], [1, '160,60,0,0']];
  const AMBER = [[0, '255,176,84,.62'], [0.06, '254,170,76,.56'], [0.14, '252,158,58,.44'], [0.24, '248,144,36,.31'], [0.38, '237,128,0,.18'], [0.58, '204,96,0,.07'], [1, '160,60,0,0']];
  /** Soft beams, no two alike. `turn` makes another set. */
  const paintRays = (turn) => (c, r) => {
    if (!c.createConicGradient) return;
    const beams = c.createConicGradient(turn, 0, 0);
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * TAU, wave = Math.sin(a * 5 + turn) + Math.sin(a * 8 + turn * 3.1) + 0.8 * Math.sin(a * 13 + turn * 5.3) + 0.5 * Math.sin(a * 21 + turn * 1.7);
      beams.addColorStop(i / 180, `rgba(255,190,104,${(Math.max(0, wave / 3.3) ** 1.6).toFixed(3)})`);
    }
    c.fillStyle = beams; c.fillRect(-r, -r, r * 2, r * 2);
    c.globalCompositeOperation = 'destination-in';
    const reach = c.createRadialGradient(0, 0, 0, 0, 0, r);
    [[0, 0.2], [0.08, 0.4], [0.2, 0.42], [0.5, 0.16], [1, 0]].forEach(([at, a]) => reach.addColorStop(at, `rgba(0,0,0,${a})`));
    c.fillStyle = reach; c.fillRect(-r, -r, r * 2, r * 2);
  };

  /** The star that a small aperture draws around a light: fine points, long and short by turns. */
  const paintStar = (c, r) => {
    for (let i = 0; i < 16; i++) {
      const long = r * (i % 2 ? 0.34 : 0.62) * (0.88 + 0.12 * Math.sin(i * 2.4)), half = r * 0.011;
      const fade = c.createLinearGradient(0, 0, long, 0);
      [[0, 0.9], [0.12, 0.56], [0.4, 0.2], [1, 0]].forEach(([at, a]) => fade.addColorStop(at, `rgba(255,226,170,${a})`));
      c.save(); c.rotate((i / 16) * TAU + 0.2); c.fillStyle = fade;
      c.beginPath(); c.moveTo(0, -half); c.lineTo(long, 0); c.lineTo(0, half); c.fill(); c.restore();
    }
  };

  /** The sun leaves its switch, grows into light and never stands still until it lands. The browser moves the layers by itself,
      so that the next page can load and build under them. `time` goes on where the page before stopped.
      `from` is the sun in the switch, `p` 0 when it is printed there. */
  function shine({ from, p, time = 0 }) {
    const w = innerWidth, h = innerHeight, middle = { x: w / 2, y: h * 0.46 }, widest = Math.max(w, h) * 0.9;
    const reach = (ms) => 16 + widest * (1 - Math.exp(-((ms / 900) ** 1.6))) * (0.82 + 0.18 * Math.min(1, ms / 14000)); // quick, then ever slower
    const host = Object.assign(document.createElement('div'), { className: 'sunlight' });
    host.style.cssText = 'position:fixed;inset:0;overflow:hidden;z-index:2147483000;pointer-events:none';
    const dusk = layer(host, 'div', `right:0;bottom:0;background:${DUSK};will-change:opacity`);
    const at = (spot) => `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px)`, SIZE = 512;
    const place = layer(host, 'div', 'will-change:transform'), end = layer(place), breath = layer(end), grown = layer(breath);
    const rays = [0.4, 2.6].map((turn) => picture(grown, SIZE, paintRays(turn)));
    rays.push(picture(grown, SIZE, paintStar, 2));
    const heart = picture(grown, SIZE, paintGlow(WHITE));
    cover(host);
    place.style.transform = at(middle); grown.style.transform = `scale(${(reach(1400) * 2) / SIZE})`;
    const begin = performance.now() - time, now = () => performance.now() - begin; // an animation's own clock stops at its end, this one goes on
    const moves = [];
    const move = (one, frames, options) => { const m = one.animate(frames, { fill: 'both', ...options }); m.currentTime = now(); moves.push(m); };
    if (still) move(host, [{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
    else {
      const small = picture(place, 96, (c) => ball(c, 0, 0, 13 - p, p), 3);
      move(small, [{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: S_CURVE });
      move(dusk, [{ opacity: 0 }, { opacity: 1 }], { duration: 640, easing: S_CURVE });
      move(place, [{ transform: at(from) }, { transform: at(middle) }], { duration: 960, easing: S_CURVE });
      const LONG = 14000, marks = [...Array(30).keys()].map((i) => i * 100).concat([...Array(23).keys()].map((i) => 3000 + i * 500));
      move(grown, marks.map((ms) => ({ offset: ms / LONG, transform: `scale(${((reach(ms) * 2) / SIZE).toFixed(4)})` })), { duration: LONG });
      const forever = { iterations: Infinity, direction: 'alternate', easing: S_CURVE };
      move(breath, [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }], { duration: 1800, ...forever });
      rays.forEach((ray, i) => move(ray, [{ transform: `rotate(${i % 2 ? 9 : -7}deg)` }, { transform: `rotate(${i % 2 ? -9 : 7}deg)` }], { duration: i ? 7600 : 6000, ...forever }));
    }
    if (time) requestAnimationFrame(() => moves.forEach((m) => { m.currentTime = now(); })); // a page that is still loading starts its animations late
    let landed = null;
    const remove = () => { moves.forEach((m) => m.cancel()); host.remove(); };
    /** It goes out: into the sun of the lake when `spot` says where that stands on the screen, else over the whole page. */
    async function land(spot) {
      if (still) { await host.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.catch(() => {}); return remove(); }
      await new Promise((done) => { setTimeout(done, Math.max(0, 1400 - now())); });
      const inSky = spot && spot.x > 0 && spot.x < w && spot.y > 0 && spot.y < h, last = inSky ? Math.min(w, h) * 0.12 / reach(now()) : 2.4;
      const options = { duration: 960, fill: 'forwards' }, steps = [...Array(25).keys()].map((i) => i / 24);
      if (inSky) place.animate([{ transform: at(middle) }, { transform: at(spot) }], { ...options, easing: S_CURVE });
      end.animate(steps.map((t) => ({ transform: `scale(${(last ** eased(t)).toFixed(4)})` })), options);
      const night = dusk.animate([{ opacity: 1 }, { opacity: 0 }], { ...options, easing: S_CURVE }).finished.catch(() => {});
      if (!inSky) {
        const ember = picture(grown, SIZE, paintGlow(AMBER)), cooling = { duration: 480, easing: S_CURVE, fill: 'both' }; // white light turns grey when it fades, so its white draws together and goes out in amber
        heart.animate([{ scale: 1, opacity: 1 }, { opacity: 1, offset: 0.7 }, { scale: 0.08, opacity: 0 }], cooling);
        ember.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], cooling);
        place.animate([{ opacity: 1 }, { opacity: 1, offset: 0.24 }, { opacity: 0 }], { ...options, easing: S_CURVE });
      }
      await night;
      if (inSky) await grown.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: S_CURVE, fill: 'forwards' }).finished.catch(() => {}); // it stands in the sun now, and becomes it
      remove();
    }
    return { from, now, remove, land: (spot) => (landed ??= land(spot)), get landed() { return !!landed; } };
  }

  let came = null, before = [], shining = null;
  try {
    const [kind, when, ...rest] = (sessionStorage.getItem(KEY) ?? '').split(' ');
    sessionStorage.removeItem(KEY);
    if (kind && Date.now() - when < 15000) { came = kind; before = rest.map(Number); if (before.length) before[0] += Date.now() - when; }
  } catch { /* Then the page opens plainly. */ }
  window.tgsSun = {
    ball, shine, still, arrived: came,
    /** True while the light that came along still covers this page. */
    get shining() { return !!shining && !shining.landed; },
    /** The page under the light stands: `spot` is its own sun, if it has one. */
    land: (spot) => shining?.land(spot) ?? Promise.resolve(),
    /** Remembers the light for the next page and goes there. A `light` that shines is remembered until this page has gone. */
    leave(kind, href, light) {
      const keep = () => {
        try { sessionStorage.setItem(KEY, [kind, Date.now(), ...(light ? [Math.round(light.now()), Math.round(light.from.x), Math.round(light.from.y)] : [])].join(' ')); } catch { /* The next page opens plainly. */ }
        if (light) requestAnimationFrame(keep);
      };
      keep();
      location.href = href;
    },
  };
  if (!came) return;

  if (came !== 'light') {
    const [time = 1000, x = innerWidth / 2, y = innerHeight * 0.46] = before;
    shining = shine({ from: { x, y }, p: came === 'deep' ? 0 : 1, time });
  }
  if (came === 'deep') { setTimeout(() => shining.land(), 10000); return; } // the 3D site lands it when its picture stands; on a very slow line the ring of the opening takes over

  const flood = document.createElement('div'); // the screen is full of light
  if (came === 'light') {
    flood.className = 'sunlight';
    flood.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;background:#ffedcc';
    cover(flood);
  }
  const ready = new Promise((done) => { addEventListener('load', done, { once: true }); setTimeout(done, 1600); });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  ready.then(() => wait(came === 'light' ? 80 : 160)).then(() => {
    if (shining) { shining.land(); return; }
    const gone = () => flood.remove();
    if (still) { flood.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' }).finished.then(gone, gone); return; }
    // the light draws together into a sun in the middle of the page, and goes out
    flood.style.mixBlendMode = 'screen';
    const from = performance.now(), LONG = 1500;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - from) / LONG)), s = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, k = 1 - s;
      const at = (far) => `${(far * k).toFixed(1)}%`;
      flood.style.background = `radial-gradient(circle, #ffedcc ${at(100)}, #ffb04a ${at(124)}, #c45a04 ${at(150)}, #4a1a00 ${at(190)}, #000 ${at(250)})`;
      flood.style.opacity = Math.min(1, k * 5);
      if (t < 1) requestAnimationFrame(step); else gone();
    };
    requestAnimationFrame(step);
  });
})();
