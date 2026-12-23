/* Between the 2D and the 3D site it gets dark for a moment, and the other site comes up out of the dark. This runs in <head>,
   so that the first paint is already dark. `arrived` tells the page that you came from the other site.
   window.tgsSun also draws the sun of the switch (js/sun-switch.js). */
(() => {
  const KEY = 'tgs-sunlight', TAU = Math.PI * 2;
  const DARK = '#0e0500', S_CURVE = 'cubic-bezier(.65,0,.35,1)';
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
  let dark = null;
  function cover() {
    dark = document.createElement('div');
    dark.className = 'sunlight';
    dark.style.cssText = `position:fixed;inset:0;z-index:2147483000;pointer-events:none;background:${DARK}`;
    (document.body ?? document.documentElement).append(dark);
  }
  /** The page stands: the dark goes. */
  function land() {
    const going = dark;
    dark = null;
    if (!going) return;
    const gone = () => going.remove();
    going.animate([{ opacity: 1 }, { opacity: 0 }], { duration: still ? 160 : 480, easing: S_CURVE, fill: 'forwards' }).finished.then(gone, gone);
  }

  let arrived = false;
  try {
    arrived = Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 15000;
    sessionStorage.removeItem(KEY);
  } catch { /* Then the page opens plainly. */ }

  window.tgsSun = {
    ball, still, arrived, land,
    /** True while this page still waits in the dark. */
    get shining() { return !!dark; },
    /** Goes to the other site through the dark. */
    async leave(href) {
      cover();
      await dark.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still ? 160 : 280, easing: S_CURVE, fill: 'both' }).finished.catch(() => {});
      try { sessionStorage.setItem(KEY, Date.now()); } catch { /* The next page opens plainly. */ }
      location.href = href;
    },
  };
  // the browser's own way back shows this page as it was left: in the dark
  addEventListener('pageshow', (event) => { if (event.persisted) { dark?.remove(); dark = null; } });
  if (!arrived) return;

  cover();
  // the 3D site calls `land` when its picture stands; on a very slow line its own opening takes over
  if (document.currentScript.hasAttribute('data-waits')) { setTimeout(land, 10000); return; }
  addEventListener('load', land, { once: true });
  setTimeout(land, 1600);
})();
