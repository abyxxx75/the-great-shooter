/* The switch between the 2D and the 3D site is the sun. In 2D it is a printed disc, in 3D a ball of light over the water.
   Pressed, the lens spins while it gets dark, and bursts open on the start page of the other site (js/sunlight.js). */
const TAU = Math.PI * 2;
const WIDE = 104, HIGH = 44, SHORE = 30; // as in css/sun-switch.css; the water begins at SHORE
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const tween = (ms, paint) => new Promise((done) => {
  const begin = performance.now();
  const step = (now) => { const t = Math.min(1, Math.max(0, (now - begin) / ms)); paint(ease(t)); if (t < 1) requestAnimationFrame(step); else done(); };
  requestAnimationFrame(step);
});

/** Fetches the page at `href` and the programs and styles it names, once, so that they are here when you go there. */
let fetched = false;
async function fetchAhead(href) {
  if (fetched) return;
  fetched = true;
  const get = (url) => {
    const link = document.createElement('link');
    if (link.relList.supports?.('prefetch')) document.head.append(Object.assign(link, { rel: 'prefetch', href: url }));
    else fetch(url, { priority: 'low' }).catch(() => {}); // Safari
  };
  try {
    get(href);
    const page = new DOMParser().parseFromString(await (await fetch(href)).text(), 'text/html');
    const base = new URL(page.querySelector('base')?.getAttribute('href') ?? '.', href);
    for (const part of page.querySelectorAll('link[rel=modulepreload], link[rel=stylesheet], link[rel=preload], script[src]')) {
      const url = new URL(part.getAttribute('href') ?? part.getAttribute('src'), base);
      if (url.origin === location.origin) get(url.href);
    }
    if (page.querySelector('script[data-waits]')) { // the 3D site asks for the light of its room in a script
      let room; try { room = localStorage.getItem('great-shooter-room'); } catch { /* not allowed here */ }
      get(new URL(`alt/rooms/${room === 'studio' ? room : 'darkroom'}.light`, base).href);
    }
  } catch { /* It is fetched on the way, then. */ }
}

/** `deep` is true on the 3D site. The switch always leads to the start page of the other one. */
export function createSunSwitch({ deep }) {
  const sun = window.tgsSun, still = sun.still;
  const link = Object.assign(document.createElement('a'), { className: 'sun-switch', href: deep ? 'index.html' : 'alt/index.html', draggable: false });
  link.setAttribute('aria-label', deep ? 'Switch to 2D' : 'Switch to 3D');
  link.innerHTML = '<canvas></canvas><span class="sun-switch__word sun-switch__word--deep">3D</span><span class="sun-switch__word sun-switch__word--flat">2D</span>';
  const [canvas, toDeep, toFlat] = link.children;
  const density = Math.max(2, devicePixelRatio || 1);
  canvas.width = WIDE * density; canvas.height = HIGH * density;
  const c = canvas.getContext('2d');
  c.scale(density, density);

  const here = deep ? 1 : 0;
  let shown = here; // 0 the printed disc, 1 the ball of light
  let lift = 0, over = false, peek = 0; // how far it opens under the pointer, or for a moment by itself
  let busy = false;

  function draw(time) {
    const p = mix(shown, 1 - shown, lift * 0.24);
    c.clearRect(0, 0, WIDE, HIGH);
    c.fillStyle = '#2a1004'; c.fillRect(0, 0, WIDE, HIGH);
    if (p < 1) { // printed dots
      c.fillStyle = `rgba(255,170,90,${0.3 * (1 - p)})`;
      for (let row = 0; row < 12; row++) for (let i = 0; i < 27; i++) { c.beginPath(); c.arc(i * 4 + (row % 2) * 2, row * 4, 0.3 + row * 0.07, 0, TAU); c.fill(); }
    }
    c.globalAlpha = p;
    const sky = c.createLinearGradient(0, 0, 0, SHORE);
    sky.addColorStop(0, '#1d0902'); sky.addColorStop(1, '#a04a0a');
    c.fillStyle = sky; c.fillRect(0, 0, WIDE, SHORE);
    c.fillStyle = '#130500'; c.beginPath(); c.moveTo(0, SHORE); c.quadraticCurveTo(14, 20, 30, 27); c.quadraticCurveTo(44, 22, 58, SHORE); c.fill();
    c.globalAlpha = 1;
    const x = mix(22, 80, p);
    sun.ball(c, x, 22 - Math.sin(p * Math.PI) * 6 - p * 4, 13 - p, p);
    c.globalAlpha = p;
    const lake = c.createLinearGradient(0, SHORE, 0, HIGH);
    lake.addColorStop(0, '#6a2c06'); lake.addColorStop(1, '#140600');
    c.fillStyle = lake; c.fillRect(0, SHORE, WIDE, HIGH - SHORE);
    for (let i = 0; i < 7; i++) { // its light on the water
      const half = (11 - i * 0.7) * (0.7 + 0.3 * Math.sin(time * 1.9 + i * 1.7));
      c.fillStyle = `rgba(255,${206 - i * 14},${130 - i * 14},${0.92 - i * 0.1})`;
      c.fillRect(x - half + Math.sin(time * 1.3 + i * 2.1) * 1.6, SHORE + 0.4 + i * 1.9, half * 2, 1);
    }
    c.globalAlpha = 1;
    toDeep.style.opacity = shown < 0.4 ? 1 : 0; toFlat.style.opacity = shown > 0.6 ? 1 : 0;
  }

  /* It draws only while something moves: on the 3D site the water always does, on the 2D site it mostly rests. */
  let frame = 0, last = 0;
  function step(now) {
    const seconds = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; // the first picture can carry an earlier time than `wake`
    peek = Math.max(0, peek - seconds);
    const goal = busy ? 0 : over ? 1 : Math.sin((peek / 1.6) * Math.PI) ** 2;
    lift = still ? goal : lift + (goal - lift) * (1 - Math.exp(-seconds * 9));
    if (!deep || getComputedStyle(link).visibility === 'visible') draw(still ? 0 : now / 1000);
    frame = busy || peek > 0 || Math.abs(goal - lift) > 0.002 || (deep && !still) ? requestAnimationFrame(step) : 0;
  }
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
  if (!still) setInterval(() => { if (!busy && !over && !document.hidden) { peek = 1.6; wake(); } }, 7000); // now and then it shows what it does

  link.addEventListener('pointerenter', (event) => { over = event.pointerType === 'mouse'; wake(); });
  link.addEventListener('pointerleave', () => { over = false; wake(); });
  // the other site is fetched before you press: when the pointer comes near, or in a quiet moment
  const ahead = () => fetchAhead(link.href);
  for (const sign of ['pointerenter', 'focus', 'pointerdown']) link.addEventListener(sign, ahead, { once: true });
  const quiet = () => setTimeout(() => (window.requestIdleCallback ?? setTimeout)(ahead), 2000);
  if (!navigator.connection?.saveData) { if (document.readyState === 'complete') quiet(); else addEventListener('load', quiet, { once: true }); }

  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // another tab is the browser's business
    event.preventDefault();
    if (busy) return;
    busy = true; over = false; wake();
    tween(still ? 1 : 280, (t) => { shown = mix(here, 1 - here, t); });
    sun.leave(link.href);
  });
  // the browser's own way back shows this page as it was left
  addEventListener('pageshow', (event) => { if (!event.persisted) return; busy = false; shown = here; wake(); });

  draw(0); wake();
  return link;
}
