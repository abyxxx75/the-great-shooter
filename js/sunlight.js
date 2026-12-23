/* The way between the 2D and the 3D site is the camera lens of the 3D opening (alt/index.html), small and clean. Its scale
   spins fast while the other site loads. When that site stands, the lens bursts open past you and you are in. To 3D it spins
   one way, back to 2D the other. This runs in <head>, so that the first paint of the page you come to already shows the lens,
   as far as it was. Only transform and opacity move, so it runs on while a page is busy.
   window.tgsSun also draws the sun of the switch (js/sun-switch.js). */
(() => {
  const KEY = 'tgs-sunlight', TAU = Math.PI * 2;
  const S = 'cubic-bezier(.65,0,.35,1)';
  const SHORT = 160, NORMAL = 280, SLOW = 480, LONGEST = 32000; // ms
  const TURN = 640; // ms for one turn of the scale
  /** How far the scale has turned after `ms`, in degrees: up to speed within the first moments, then steady. */
  const spun = (ms) => 360 / TURN * (ms - SHORT * (1 - Math.exp(-ms / SHORT)));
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

  /* ---------- the lens ---------- */
  const ROUND = 'border-radius:50%;corner-shape:round';

  let dark = null, ground = null, lens = null, rays = null, runs = [];
  const put = (parent, css, inside = '') => { const part = document.createElement('div'); part.style.cssText = `position:absolute;${css}`; part.innerHTML = inside; parent.append(part); return part; };

  /** Lays the dark over the page, with the lens in the middle. `side` is 1 to 3D, -1 back to 2D. */
  function cover(side) {
    dark = put(root, 'position:fixed;inset:0;z-index:2147483000;overflow:hidden;pointer-events:none');
    ground = put(dark, 'inset:0;background:#0e0500 radial-gradient(circle at 50% 50%,rgba(150,68,8,.24),transparent 280px)');
    dark.setAttribute('aria-hidden', 'true');
    const middle = 'left:calc(50% - 88px);top:calc(50% - 88px);width:176px;height:176px';
    const drawing = (inside) => `<svg viewBox="-120 -120 240 240" style="position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:#ff9a2e">${inside}</svg>`;
    // fine lines around the lens, unseen until it opens
    const line = (i) => { const from = 124 + (i % 3) * 8, to = from + 10 + (i * 7 % 5) * 6; return `<path d="M0-${from}V-${to}" transform="rotate(${i * 10})"/>`; };
    rays = put(dark, `${middle};opacity:0`, drawing(`<g stroke-width="1" stroke-linecap="round">${Array.from({ length: 36 }, (_, i) => line(i)).join('')}</g>`));
    rays.firstChild.style.overflow = 'visible';
    lens = put(dark, middle);
    const marks = ['0.5', '0.7', '1', '1.5', '3', '10', '∞'].map((mark, i) => `<text y="-97" transform="rotate(${i * 40})">${mark}</text>`).join('');
    put(lens, 'inset:0', drawing('<circle r="118" stroke-opacity=".24"/><path d="M0-86-5-78H5Z" fill="#ff9a2e" stroke="none"/>'));
    const scale = put(lens, 'inset:0;will-change:transform', drawing(`<circle r="92" pathLength="360" transform="rotate(-90.2)" stroke-width="6" stroke-opacity=".5" stroke-dasharray=".8 7.2"/>
      <g style="font:700 13px/1 var(--gd-font-display,sans-serif);fill:#f4e6d6;stroke:none;text-anchor:middle">${marks}</g>`));
    // dark, clean glass: one soft sheen from above and nothing else
    put(lens, `inset:22%;${ROUND};background:linear-gradient(150deg,rgba(255,206,150,.12),transparent 46%),radial-gradient(circle at 50% 42%,#2c1306,#140700 62%,#0a0300);box-shadow:inset 0 0 0 1px rgba(255,190,120,.24),inset 0 0 0 6px rgba(8,3,0,.5),inset 0 0 0 7px rgba(255,190,120,.1)`);

    if (still) return;
    const steps = Array.from({ length: 49 }, (_, i) => (i / 48) ** 3); // close together at first, where it gathers speed
    const one = scale.animate(steps.map((offset) => ({ offset, transform: `rotate(${side * -spun(offset * LONGEST)}deg)` })), { duration: LONGEST, fill: 'both' });
    one.pause();
    runs = [one];
  }
  /** The lens opens past you: it grows and turns still faster, fine lines fly out with it, and the page is there. */
  function burst(side) {
    lens.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.4 }, { transform: `scale(8) rotate(${side * -180}deg)`, opacity: 0 }], { duration: SLOW, easing: S, fill: 'forwards' });
    rays.animate([{ transform: 'scale(.8)', opacity: 0 }, { opacity: 0.9, offset: 0.4 }, { transform: `scale(6) rotate(${side * -40}deg)`, opacity: 0 }], { duration: SLOW, easing: S, fill: 'forwards' });
  }
  /** Lets the lens turn, from `ms` after its beginning. */
  function run(ms) { for (const one of runs) { one.currentTime = ms; one.play(); } }
  function clear() {
    for (const one of runs) one.cancel();
    dark?.remove(); dark = ground = lens = rays = null; runs = [];
  }

  const [came, side] = (() => { try { return (sessionStorage.getItem(KEY) ?? '0 1').split(' ').map(Number); } catch { return [0, 1]; } })();
  const arrived = Date.now() - came < 15000;
  try { sessionStorage.removeItem(KEY); } catch { /* Nothing was stored. */ }

  /** Resolves once the page draws evenly: the first pictures of the 3D site hold everything up for a moment. */
  const calm = () => new Promise((done) => {
    const began = performance.now();
    let last = began, even = 0;
    const look = (now) => {
      even = now - last < 60 ? even + 1 : 0; last = now;
      if (even >= 2 || now - began > 640) done(); else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    setTimeout(done, 640);
  });

  let landing = false, leaving = false;
  const openers = [], shown = () => { for (const tell of openers.splice(0)) tell(); };
  /** The page stands: the lens bursts open, and the page is there. `opens` is called when its signs may come in. */
  async function land(opens) {
    if (typeof opens === 'function') openers.push(opens);
    if (landing || leaving) return; // a late timer of the arrival must not end the lens of the next way out
    landing = true;
    if (dark) await calm();
    if (!dark) { shown(); landing = false; return; }
    if (still) { shown(); await Promise.race([wait(SLOW), ended(dark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHORT, easing: S, fill: 'forwards' }))]); }
    else {
      burst(side);
      if (!deep) setTimeout(shown, SHORT); // the signs of the 3D site come after the lens: laying them out would make it stutter
      ground.animate([{ opacity: 1 }, { opacity: 0 }], { duration: NORMAL, delay: SHORT, easing: S, fill: 'forwards' });
      await wait(SLOW);
    }
    clear(); landing = false;
    shown(); // for a call that came while the page was opening
  }

  window.tgsSun = {
    ball, still, arrived, land,
    /** True while this page is still behind the lens. */
    get shining() { return !!dark; },
    /** Goes to the other site. */
    async leave(href) {
      if (leaving) return;
      leaving = true;
      if (dark) clear();
      const way = deep ? -1 : 1;
      cover(way);
      const comes = (part, duration) => part.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: S, fill: 'both' });
      if (still) await Promise.race([wait(NORMAL), ended(comes(dark, SHORT))]);
      else {
        run(0);
        // a page that draws slowly must not hold up the way out: each wait has an end
        await Promise.race([wait(NORMAL), ended(comes(dark, SHORT))]);
        await Promise.race([wait(SHORT), Promise.all(runs.map((one) => one.ready))]); // else Safari leaves with the lens standing still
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
  // the first picture comes a moment after this line: the lens then takes up the time the other page has reached
  runs[0]?.ready.then(() => { if (!landing) for (const one of runs) one.currentTime = Date.now() - came; }, () => {});
  // the 3D site calls `land` when its picture stands; on a very slow line its own opening takes over
  if (deep) { setTimeout(land, 32000); return; }
  // the page is built when its scripts have run; photographs that are still on their way do not hold it up
  addEventListener('DOMContentLoaded', () => land(), { once: true });
  setTimeout(land, 20000);
})();
