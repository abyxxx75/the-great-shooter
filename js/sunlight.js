/* The way between the 2D and the 3D site is the sand clock of the logo. It draws itself in one line, its sand runs while
   the other site loads, and when that site stands the clock turns over, once, and lets you in. To 3D it turns to the
   right, back to 2D to the left. This runs in <head>, so that the first paint of the page you come to already shows the
   clock, with its sand where it was. Only transform and opacity move, so it runs on while a page is busy loading.
   window.tgsSun also draws the sun of the switch (js/sun-switch.js). */
(() => {
  const KEY = 'tgs-sunlight', TAU = Math.PI * 2;
  const S = 'cubic-bezier(.65,0,.35,1)';
  const SHORT = 160, NORMAL = 280, SLOW = 480, LONGEST = 16000; // ms
  /** How much of the sand is down after `ms`: most of it soon, the last of it only when the other site stands. */
  const down = (ms) => { const t = ms * ms / (ms + 160); return 0.86 * (1 - Math.exp(-t / 800)) + 0.1 * (1 - Math.exp(-t / 4000)); };
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const deep = document.currentScript.hasAttribute('data-waits'); // true on the 3D site
  const wait = (ms) => new Promise((next) => { setTimeout(next, ms); });
  const ended = (...animations) => Promise.all(animations.map((one) => one.finished.catch(() => {})));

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

  /* ---------- the clock ---------- */
  const RIBBON = 'M213.38,177.35A66.13,66.13,0,0,0,207,188.62,72.65,72.65,0,0,0,203,200.81c-.31-.19-.33-.47-.42-.68-6-14.19-16.5-23.1-31.46-26.39-11.79-2.6-22.87-.25-32.86,6.55a42,42,0,0,0-18.38,28.38A43.37,43.37,0,0,0,166.39,259a43.58,43.58,0,0,0,38.22-34,39.1,39.1,0,0,0,.93-8.08,72.65,72.65,0,0,1,.71-10.1A61.35,61.35,0,0,1,214,184.39a63.92,63.92,0,0,1,35.09-28.94,62.25,62.25,0,0,1,23.57-3.27,64.12,64.12,0,0,1,56,39.25,62.17,62.17,0,0,1,4.86,27.35,64,64,0,0,1-49.59,59.52,61.38,61.38,0,0,1-20,1.31c-16.61-1.6-30.49-8.73-41.85-20.87a37,37,0,0,1-3.34-4A68.06,68.06,0,0,0,229,231.13c.39.19.4.57.51.85a43.29,43.29,0,0,0,32.71,26.56C283.68,262.45,305,249,311.07,228a40.52,40.52,0,0,0,1.72-11.45c-.08-11.69-3.93-21.93-12.11-30.4a43,43,0,0,0-24.77-12.85,40.48,40.48,0,0,0-23.85,3.35c-12.63,5.9-20.85,15.57-24.35,29.13a45.7,45.7,0,0,0-1.29,10.93,61.73,61.73,0,0,1-7.24,28.9c-9.26,17.15-23.47,28-42.37,32.73a61,61,0,0,1-17.36,1.5,64.08,64.08,0,0,1-55.86-38.63,65.85,65.85,0,0,1-4.83-18.37,62.91,62.91,0,0,1,.31-15.75,62.18,62.18,0,0,1,10.28-26.63A63.37,63.37,0,0,1,146.92,154a60.68,60.68,0,0,1,20.31-1.72c18.44,1.5,33.39,9.67,45.21,23.77.26.3.49.62.73.94A2.76,2.76,0,0,1,213.38,177.35Z'; // assets/logo/icon.svg
  const WIDE = 241.2, RING = 53.8 / WIDE, ROOM = 37 / WIDE; // of that drawing: from the middle to a ring, and the room for sand in it
  const SLOPE = 0.34; // of the heap that grows below and the hollow that forms above
  const LENGTH = 2.06; // of the sand, in radii of a ring: enough to fill it

  /** Fine grains, as long as a ring is high. The front is a heap and the back a hollow, so it fills one ring as it empties the other. */
  function sand(r) {
    const paper = document.createElement('canvas'), sharp = Math.max(2, devicePixelRatio || 1);
    const high = r * (LENGTH + SLOPE), step = Math.max(2, r / 14);
    paper.width = r * 2 * sharp; paper.height = high * sharp;
    paper.style.cssText = `left:0;top:${-r * SLOPE}px;width:${r * 2}px;height:${high}px`;
    const c = paper.getContext('2d');
    c.scale(sharp, sharp);
    for (let row = 0; row * step * 0.87 < high; row++) for (let i = 0; i * step < r * 2; i++) {
      const x = (i + (row % 2) / 2) * step, y = row * step * 0.87, back = r * SLOPE - Math.abs(x - r) * SLOPE;
      if (y < back || y > back + r * LENGTH) continue;
      const chance = Math.abs(Math.sin(row * 127.1 + i * 311.7) * 43758.5453) % 1;
      c.fillStyle = chance > 0.72 ? '#ffa842' : '#ffd69e';
      // each grain lies a little off the grid, else a plain screen draws the rows as stripes
      c.beginPath(); c.arc(x + (chance - 0.5) * step * 0.8, y + ((chance * 7) % 1 - 0.5) * step * 0.8, step * (0.26 + chance * 0.1), 0, TAU); c.fill();
    }
    return paper;
  }

  let dark = null, clock = null, runs = [], finish = null;
  const put = (parent, css, inside = '') => { const part = document.createElement('div'); part.style.cssText = `position:absolute;${css}`; part.innerHTML = inside; parent.append(part); return part; };

  /** Lays the dark over the page, with the clock in the middle. `side` 1 turns it to the right, -1 to the left. */
  function cover(side) {
    const tall = Math.min(208, Math.round(innerHeight * 0.16) * 2), r = tall * ROOM, middle = tall / 2;
    dark = put(root, 'position:fixed;inset:0;z-index:2147483000;overflow:hidden;pointer-events:none;background:#0e0500 radial-gradient(circle at 50% 50%,rgba(150,68,8,.24),transparent 280px)');
    dark.setAttribute('aria-hidden', 'true');
    clock = put(dark, `left:calc(50% - ${middle}px);top:calc(50% - ${middle}px);width:${tall}px;height:${tall}px;will-change:transform`, `
      <style>.sand-ring canvas,.sand-fall i{position:absolute;will-change:transform}</style>
      <svg viewBox="95.4 95.4 241.2 241.2" style="position:absolute;inset:0;width:100%;height:100%;rotate:90deg;overflow:visible">
        <mask id="sand-line" maskUnits="userSpaceOnUse" x="60" y="60" width="320" height="320"><path pathLength="1" stroke-dasharray="1 1" fill="none" stroke="#fff" stroke-width="42" d="M216 216A53.8 53.8 0 0 1 323.6 216A53.8 53.8 0 0 1 216 216A53.8 53.8 0 0 0 108.4 216A53.8 53.8 0 0 0 216 216"/></mask>
        <path fill="#ed8000" d="${RIBBON}"/></svg>`);
    const rings = [-1, 1].map((way) => {
      // in both rings the neck is at the lower edge: the lower one stands on its head
      const ring = put(clock, `left:${middle - r}px;top:${middle + way * RING * tall - r}px;width:${r * 2}px;height:${r * 2}px;border-radius:50%;overflow:hidden;rotate:${way > 0 ? 180 : 0}deg`);
      ring.className = 'sand-ring';
      ring.append(sand(r));
      return ring;
    });
    const high = tall * (0.06 + RING + ROOM);
    const fall = put(clock, `left:${middle - 1}px;top:${middle - tall * 0.06}px;width:2px;height:${high}px;overflow:hidden;opacity:0`,
      '<i style="left:0;bottom:0;width:2px;height:800%;background:radial-gradient(circle,#ffd69e 1px,transparent 1.2px) 0 0/2px 6px"></i>');
    fall.className = 'sand-fall';
    const [upper, lower] = rings.map((ring) => ring.firstChild);
    const lies = (share) => [`translateY(${share * (LENGTH + 0.1) * r}px)`, `translateY(${(share - 1) * LENGTH * r}px)`];
    if (still) { lower.style.transform = lies(0)[1]; return; }
    const start = (part, frames, timing) => { const one = part.animate(frames, timing); one.pause(); runs.push(one); };
    const times = Array.from({ length: 65 }, (_, i) => (i / 64) ** 2.4); // close together at first, where the sand is quick
    [upper, lower].forEach((part, i) => start(part, times.map((offset) => ({ offset, transform: lies(down(offset * LONGEST))[i] })), { duration: LONGEST, fill: 'both' }));
    start(fall, [{ opacity: 0 }, { opacity: 1 }], { duration: SHORT, easing: S, fill: 'both' });
    start(fall.firstChild, [{ transform: 'none' }, { transform: `translateY(${Math.floor(high) * 6}px)` }], { duration: 960, iterations: Infinity }); // the stream is even, so its round has no seam

    /** The last sand falls while the clock leans back, and then it turns over. Set out in one go, so a busy page cannot break it. */
    finish = () => {
      const share = down(Math.min(LONGEST, runs[0].currentTime)), rest = { duration: NORMAL, easing: S, fill: 'forwards' };
      [upper, lower].forEach((part, i) => part.animate([{ transform: lies(share)[i] }, { transform: lies(1)[i] }], rest));
      fall.animate([{ opacity: 1 }, { opacity: 0 }], rest);
      clock.animate([
        { transform: 'rotate(0deg) scale(1)', easing: S },
        { transform: `rotate(${-16 * side}deg) scale(.92)`, easing: S, offset: NORMAL / (NORMAL + SLOW) },
        { transform: `rotate(${180 * side}deg) scale(1.2)` },
      ], { duration: NORMAL + SLOW, fill: 'forwards' });
    };
  }
  /** Lets the sand run, from `ms` after its beginning. */
  function run(ms) { for (const one of runs) { one.currentTime = ms; one.play(); } }
  function clear() {
    for (const one of runs) one.cancel();
    dark?.remove(); dark = clock = finish = null; runs = [];
  }

  const [came, side] = (() => { try { return (sessionStorage.getItem(KEY) ?? '0 1').split(' ').map(Number); } catch { return [0, 1]; } })();
  const arrived = Date.now() - came < 15000;
  try { sessionStorage.removeItem(KEY); } catch { /* Nothing was stored. */ }

  /** Resolves once the page draws evenly: the first pictures of the 3D site hold everything up for a moment. */
  const calm = () => new Promise((done) => {
    const began = performance.now();
    let last = began, even = 0;
    const look = (now) => {
      even = now - last < 40 ? even + 1 : 0; last = now;
      if (even >= 3 || now - began > 1600) done(); else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    setTimeout(done, 1600);
  });

  let landing = false, leaving = false;
  const openers = [], shown = () => { for (const tell of openers.splice(0)) tell(); };
  /** The page stands: the last sand falls, the clock turns over once, and the page is there. `opens` is called when it starts to show. */
  async function land(opens) {
    if (typeof opens === 'function') openers.push(opens);
    if (landing || leaving) return; // a late timer of the arrival must not end the clock of the next way out
    landing = true;
    if (dark) await calm();
    if (!dark) { shown(); landing = false; return; }
    const turns = finish ? NORMAL + 200 : 0; // the dark goes in the middle of the turn, where it is quickest
    finish?.();
    setTimeout(shown, turns);
    await Promise.race([wait(turns + SLOW), ended(dark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: still ? SHORT : NORMAL, delay: turns, easing: S, fill: 'forwards' }))]);
    clear(); landing = false;
    shown(); // for a call that came while the page was opening
  }

  window.tgsSun = {
    ball, still, arrived, land,
    /** True while this page is still behind the clock. */
    get shining() { return !!dark; },
    /** Goes to the other site. */
    async leave(href) {
      if (leaving) return;
      leaving = true;
      if (dark) clear();
      const way = deep ? -1 : 1;
      cover(way);
      const comes = (part, duration, delay = 0) => part.animate([{ opacity: 0 }, { opacity: 1 }], { duration, delay, easing: S, fill: 'both' });
      if (still) await Promise.race([wait(NORMAL), ended(comes(dark, SHORT))]);
      else {
        const [mask, ribbon] = clock.querySelectorAll('path');
        ribbon.setAttribute('mask', 'url(#sand-line)');
        // a page that draws slowly must not hold up the way out: each wait has an end
        await Promise.race([wait(SLOW + SHORT), ended(
          comes(dark, SHORT),
          mask.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: SLOW, easing: S, fill: 'both' }),
          ...[...clock.querySelectorAll('.sand-ring')].map((ring) => comes(ring, NORMAL, SLOW - NORMAL)),
        )]);
        ribbon.removeAttribute('mask');
        run(0);
        await Promise.race([wait(SHORT), Promise.all(runs.map((one) => one.ready))]); // else Safari leaves with the sand standing still
      }
      try { sessionStorage.setItem(KEY, `${Date.now() - (runs[0]?.currentTime ?? 0)} ${way}`); } catch { /* The next page opens plainly. */ }
      location.href = href;
    },
  };
  // the browser's own way back shows this page as it was left
  addEventListener('pageshow', (event) => { if (event.persisted) { leaving = false; clear(); } });
  if (!arrived) return;

  cover(side);
  run(Date.now() - came);
  // the first picture comes a moment after this line: the clock then takes up the time the other page has reached
  runs[0]?.ready.then(() => { if (!landing) for (const one of runs) one.currentTime = Date.now() - came; }, () => {});
  // the 3D site calls `land` when its picture stands; on a very slow line its own opening takes over
  if (deep) { setTimeout(land, 32000); return; }
  // the page is built when its scripts have run; photographs that are still on their way do not hold it up
  addEventListener('load', land, { once: true });
  addEventListener('DOMContentLoaded', () => setTimeout(land, 1600), { once: true });
  setTimeout(land, 20000);
})();
