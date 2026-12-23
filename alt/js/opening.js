/* What you see while the place is being built: a camera lens from the front, pulling focus. It is drawn in alt/index.html and
   alt/journey.css, so that it stands before any program has come. As the parts come in, its scale turns from near to far and the
   far lights in its glass come down from wide soft rings to sharp points. Then it settles on the lens of the camera behind it, and the light opens. */
const OPEN = 1920, SETTLE = 480; // milliseconds
const GROUND = [14 / 255, 5 / 255, 0]; // --gd-color-ground-deep
const EASE = 'cubic-bezier(.65, 0, .35, 1)';
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const flow = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/* The dark draws back from the lens. A warm edge goes with it, and a few soft reflections slide along one line, as in a real lens. */
const LIGHT = [`out vec2 uv; void main() { vec2 c = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = c; gl_Position = vec4(c * 2. - 1., 0., 1.); }`, `
in vec2 uv; out vec4 colour; uniform vec2 centre, size_; uniform float far, open; uniform vec3 ground;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - .5; }
float disc(vec2 p, vec2 at, float r) { return 1. - smoothstep(r * .5, r, distance(p, at)); }
void main() {
  vec2 p = (uv * size_ - centre) / far;
  float d = length(p), there = sin(min(1., open * 1.25) * 3.14159);
  float a = smoothstep(0., .74, d + .74 - open * 1.78); a = a * a * (3. - 2. * a);
  float edge = (d - open * 1.78 + .4) / .2;
  float warm = exp(-d * d * mix(60., 5., open)) * .4 + exp(-edge * edge) * .1;
  vec2 line = vec2(.82, .57) * (.35 + open * .9); float unit = min(size_.x, size_.y) / far;
  float glass = disc(p, line * .3, unit * .05) * .16 + disc(p, line * .52, unit * .13) * .09 + disc(p, line * -.34, unit * .08) * .12 + disc(p, line * -.62, unit * .2) * .07;
  vec3 light = vec3(1., .58, .24) * warm * (1. - a * .5) + vec3(1., .7, .42) * glass;
  colour = vec4(ground * a + light * there + grain(gl_FragCoord.xy) / 160., a);
}`];

export function createOpening({ engine, canvas }) {
  const { gl } = engine, box = document.querySelector('.opening'), lens = box.querySelector('.lens');
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches, light = engine.program('opening', ...LIGHT);
  let place = null, playing = null;
  /** The drawn lens goes to the real one, and the light begins. */
  function begin() {
    const at = lens.getBoundingClientRect(), to = place ?? { x: innerWidth / 2, y: innerHeight * 0.55, unit: at.width };
    box.classList.add('is-open');
    lens.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: `translate(${to.x - at.x - at.width / 2}px, ${to.y - at.y - at.height / 2}px) scale(${to.unit * 1.06 / at.width})`, opacity: 0 }], { duration: OPEN * 0.62, easing: EASE, fill: 'forwards' });
    playing.from = performance.now();
  }
  return {
    /** Where the lens of the camera is on the screen. */
    lens(ring) { place = ring; },
    /** How much of everything stands, from 0 to 1: the lens turns by it. */
    come(share) { document.documentElement.style.setProperty('--loaded', share); },
    /** It gives way to the camera. `show` is called when the picture behind it may be seen. */
    async open(show) {
      if (quiet) { show(); return this.skip(); }
      await wait(SETTLE); // the last turn, to infinity
      show();
      await new Promise((done) => { playing = { from: 0, done }; });
      playing = null; box.remove();
    },
    /** One moment of it, over the finished picture. */
    draw() {
      if (!playing) return;
      if (!playing.from) begin(); // with the first picture, so that a slow computer misses nothing
      const w = innerWidth, h = innerHeight, t = Math.min(1, (performance.now() - playing.from) / OPEN), { x, y } = place ?? { x: w / 2, y: h * 0.55 };
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      light.use({ centre: [x, h - y], size_: [w, h], far: Math.hypot(Math.max(x, w - x), Math.max(y, h - y)), open: flow(t), ground: GROUND });
      engine.cover(); gl.disable(gl.BLEND);
      if (t === 1) playing.done();
    },
    async skip() { box.classList.add('is-gone'); await wait(520); box.remove(); },
  };
}
