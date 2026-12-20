/* Runs at the beginning of <body>, before the first paint. Who comes from the other site arrives in the light they left in:
   'light' came through the lens of the camera, 'flat' and 'deep' came with the sun that crossed the screen (js/sun-switch.js).
   window.tgsSun draws that sun; `arrived` tells the page which way you came. */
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
  /** Dusk over the whole screen with the sun in it. */
  function sheet(name) {
    const canvas = Object.assign(document.createElement('canvas'), { className: 'sunlight' });
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483000;pointer-events:none';
    const density = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
    canvas.width = w * density; canvas.height = h * density;
    const c = canvas.getContext('2d'); c.scale(density, density);
    document.body.append(canvas);
    return { canvas, w, h, middle: { x: w / 2, y: h * 0.46, r: Math.min(96, w * 0.16) }, paint(dark, x, y, r, p) { c.clearRect(0, 0, w, h); c.globalAlpha = dark; c.fillStyle = '#0e0500'; c.fillRect(0, 0, w, h); c.globalAlpha = 1; ball(c, x, y, r, p); } };
  }
  let came = null;
  try {
    const [kind, when] = (sessionStorage.getItem(KEY) ?? '').split(' ');
    sessionStorage.removeItem(KEY);
    if (kind && Date.now() - when < 15000) came = kind;
  } catch { /* Then the page opens plainly. */ }
  window.tgsSun = {
    ball, sheet, still, arrived: came,
    /** Remembers the light for the next page and goes there. */
    leave(kind, href) { try { sessionStorage.setItem(KEY, `${kind} ${Date.now()}`); } catch { /* The next page opens plainly. */ } location.href = href; },
  };
  if (!came) return;

  let cover;
  if (came === 'light') { // the screen is full of light
    cover = document.createElement('div');
    cover.className = 'sunlight';
    cover.setAttribute('aria-hidden', 'true');
    cover.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;background:#ffedcc';
    document.body.append(cover);
  } else {
    const { canvas, middle, paint } = sheet();
    paint(1, middle.x, middle.y, middle.r, came === 'deep' ? 1 : 0);
    cover = canvas;
  }
  const ready = new Promise((done) => { addEventListener('load', done, { once: true }); setTimeout(done, 1600); });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  ready.then(() => wait(came === 'light' ? 80 : 160)).then(() => {
    const gone = () => cover.remove();
    if (came !== 'light' || still) { cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: still ? 240 : 700, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' }).finished.then(gone, gone); return; }
    // the light draws together into a sun in the middle of the page, and goes out
    cover.style.mixBlendMode = 'screen';
    const from = performance.now(), LONG = 1500;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - from) / LONG)), s = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, k = 1 - s;
      const at = (far) => `${(far * k).toFixed(1)}%`;
      cover.style.background = `radial-gradient(circle, #ffedcc ${at(100)}, #ffb04a ${at(124)}, #c45a04 ${at(150)}, #4a1a00 ${at(190)}, #000 ${at(250)})`;
      cover.style.opacity = Math.min(1, k * 5);
      if (t < 1) requestAnimationFrame(step); else gone();
    };
    requestAnimationFrame(step);
  });
})();
