/* The lake in the footer: hills and boats from the Water Front photographs, on water that mirrors the sky.
   js/footer-scene.js owns the sun; everything here only answers to where it stands. */
import { sharpest } from './full-resolution.js';

/* assets/footer/boats.png holds both boats, cut out of the photographs by backups/tools/boats.swift: red is the hull,
   green the man who paddles, blue the tones of the photograph. The near one (Water Front 01)
   measures 370 units across here and the far one (26) 580; `x`, `y` is the point on the waterline each turns around. */
const NEAR = { width: 370, height: 127.2, x: 185, y: 125 };
const FAR = { width: 580, height: 126.9, x: 290, y: 119 };

const MOST_PIXELS = 1.1e6; // large screens draw a little softer instead of slower
const RINGS = 8;
const STROKE = 3.4; // seconds from one pull of the paddle to the next
const TILE = 256;
const HIGHEST = 74; // the far ridge's top above the horizon, on a screen 1280 wide

const VERTEX = `#version 300 es
in vec2 corner; void main() { gl_Position = vec4(corner, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 colour;
uniform sampler2D hills, boats, waves;
uniform vec2 size, sun, lean;           // lean: how far he bends over his paddle, along the boat and down
uniform float density, top, horizon, night, low, time, unit, tilt, leanFar;
uniform vec3 paddler, fisher;           // x, y on the water, and scale
uniform vec4 rings[${RINGS}];           // x, y, age, strength
uniform float moving;                   // how many of them are still spreading

const vec3 DEEP = vec3(.052, .019, .003);
const vec3 SHADE = vec3(.024, .008, .0015);

float over(float edge) { return clamp(edge, 0., 1.); }

// Light in the air at a point above the horizon.
vec3 air(vec2 p) {
  vec2 way = (p - sun) / max(size.x * .5, 320.);
  float far = length(way * vec2(1., 1.2));
  float close = exp(-far * far * 7.), wide = exp(-far * 1.9);
  float band = exp(-max(0., horizon - p.y) / (size.y * .13)) * (.3 + .7 * exp(-abs(way.x) * 1.5));
  vec3 day = vec3(1., .52, .15) * (close * .34 + wide * .2 + band * (.1 + .34 * low)) + vec3(1., .74, .42) * close * close * .14;
  vec3 moon = vec3(.94, .78, .62) * (close * .13 + wide * .06 + band * .07);
  return mix(day, moon, night);
}

// Which level of a picture to read when it is drawn at this scale. Said outright, so branches may skip pixels.
float sharp(float scale) { return max(0., -log2(scale * density)); }

// Ridges: x = the nearest shores, y = the far ridge, z = the faintest one behind it.
vec3 ridges(vec2 p) {
  float up = horizon - p.y;
  if (up < 0. || up > ${HIGHEST}. * unit) return vec3(0.);
  float right = unit * .4, left = unit * .5, back = unit * .42, last = unit * .27;
  float wooded = textureLod(hills, vec2((1283. - (size.x - p.x) / right) / 1600., 1. - up / right / 176.), sharp(right)).g * step(0., 1283. - (size.x - p.x) / right);
  float islet = textureLod(hills, vec2((494. - p.x / left) / 1600., 1. - up / left / 176.), sharp(left)).b * step(0., 494. - p.x / left);
  // Drawn wide, and shifted, so that its peak stands once in the open and returns only behind the wooded hill.
  float u = abs(mod((p.x - size.x * .5) / (unit * 1056.) + 1.85, 2.) - 1.);
  float v = abs(mod((p.x - size.x * .5) / last / 1600. + 1.3, 2.) - 1.);
  vec3 all = vec3(max(wooded * step(up, right * 170.), islet * step(up, left * 108.)), textureLod(hills, vec2(u, 1. - up / back / 176.), sharp(back)).r * step(up, back * 174.), textureLod(hills, vec2(v, 1. - up / last / 176.), sharp(last)).r * step(up, last * 174.));
  return all;
}

vec2 turn(vec2 p, float angle) { float c = cos(angle), s = sin(angle); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
float inside(vec2 uv) { vec2 s = step(vec2(0.), uv) * step(uv, vec2(1.)); return s.x * s.y; }

// Each gives the shape, and the tone of the photograph there. A blur asks for a softer shape, for its light.
// Both men lean into every stroke.
vec2 near(vec2 p, float blur) {
  vec2 off = (p - paddler.xy) / paddler.z;
  if (abs(off.x) > 200. || off.y < -134. || off.y > 8.) return vec2(0.);
  float level = sharp(paddler.z * .36) + blur;
  vec2 q = turn(off, tilt) + vec2(${NEAR.x}., ${NEAR.y}.), box = vec2(${NEAR.width}., ${NEAR.height});
  float above = step(q.y, ${NEAR.y + 1}.);
  vec2 uv = q / box;
  vec4 hull = textureLod(boats, uv * vec2(1., ${(352 / 480).toFixed(4)}), level) * inside(uv);
  vec2 man = q;
  float high = max(0., 110. - q.y) / 100.;
  man.x += lean.x * high * high;
  man.y -= lean.y * high;
  uv = man / box;
  vec4 him = textureLod(boats, uv * vec2(1., ${(352 / 480).toFixed(4)}), level) * inside(uv);
  return vec2(max(hull.r, him.g) * above, him.g > hull.r ? him.b : hull.b);
}
vec2 far(vec2 p, float blur) {
  vec2 off = (p - fisher.xy) / fisher.z;
  if (abs(off.x) > 300. || off.y < -130. || off.y > 8.) return vec2(0.);
  vec2 q = turn(off, tilt * -.6) * vec2(-1., 1.) + vec2(${FAR.x}., ${FAR.y}.);
  float high = max(0., 82. - q.y) / 80. * step(q.x, 130.);
  q.x -= leanFar * high * high;
  vec2 uv = q / vec2(${FAR.width}., ${FAR.height});
  vec4 all = textureLod(boats, uv * vec2(.5, ${(112 / 480).toFixed(4)}) + vec2(0., .75), min(3., sharp(fisher.z * 1.13) + blur)) * inside(uv);
  return vec2(all.r * step(q.y, ${FAR.y + 1}.), all.b);
}
vec2 crew(vec2 p, float blur) { vec2 a = near(p, blur), b = far(p, blur); return a.x > b.x ? a : b; }

vec2 lamp() { return fisher.xy + vec2(96., -34.) * fisher.z; }

// The men and their boats in the light. A softened copy of the outline tells how the body turns away from the sun,
// so the light lies on the side that faces it and rolls off around them. The tones of the photograph give skin,
// cloth and wood their own answer to it.
vec3 people(vec2 p, vec2 boat) {
  bool first = abs(p.x - paddler.x) < 200. * paddler.z && p.y > paddler.y - 110. * paddler.z;
  float scale = first ? paddler.z : fisher.z * 1.5;
  vec2 toSun = normalize(sun - p);
  float facing = .34 + .66 * exp(-abs(p.x - sun.x) / (size.x * .24 + 80.));
  float edge = over(boat.x - crew(p + toSun * 1.2, 0.).x);
  float round = over((crew(p, 2.6).x - crew(p + toSun * 7. * scale, 2.6).x) * 1.7);
  vec3 warm = mix(vec3(1., .5, .15), vec3(.86, .68, .52) * .5, night);
  vec3 tone = SHADE + warm * (boat.y * (.1 + .12 * facing) + round * facing * (.1 + .2 * boat.y)) + mix(vec3(1., .56, .2) * .5, vec3(.96, .8, .64) * .34, night) * edge * facing;
  // Light thrown up by the water moves over the hull and the legs.
  float up = ((first ? paddler.y : fisher.y) - p.y) / (26. * scale);
  float dance = texture(waves, vec2(p.x / 150. + time * .02, p.y / 46. - time * .05)).w;
  tone += warm * smoothstep(.52, .86, dance) * exp(-up * up) * facing * .16;
  // The lamp lights whoever is near it.
  float near = length(p - lamp());
  float toLamp = over((crew(p, 2.).x - crew(p + normalize(lamp() - p) * 4. * fisher.z, 2.).x) * 2.);
  return tone + vec3(1., .5, .14) * night * (exp(-near / (46. * fisher.z)) * .5 + exp(-near / (210. * fisher.z)) * toLamp * .9);
}

vec3 land(vec2 p, vec3 light, vec3 ridge) {
  float near = exp(-abs(p.x - sun.x) / (size.x * .2 + 80.));
  vec3 tone = DEEP * 1.5 + light * .62;
  tone = mix(tone, DEEP * 1.25 + light * .34, ridge.y);
  return mix(tone, SHADE * 1.3 + light * .07 * near, ridge.x);
}

vec3 water(vec2 p) {
  float down = p.y - horizon, d = down / (size.y - horizon);
  float z = 1. / (d + .07);
  vec2 world = vec2((p.x - size.x * .5) / 300. * z, z * 2.6) * .2;
  vec4 a = texture(waves, world + vec2(.006, .021) * time);
  vec4 b = texture(waves, world * 2.7 + vec2(-.017, .034) * time);
  vec4 c = texture(waves, world * 6.1 + vec2(.026, -.05) * time);
  vec2 slope = (a.xy - .5) * 1.1 + (b.xy - .5) * .9 + (c.xy - .5) * .8;

  // What has touched the water: the paddle, a hand, and the boat's wake.
  for (int i = 0; i < int(moving); i++) {
    vec4 ring = rings[i];
    vec2 way = (p - ring.xy) * vec2(1., 3.1);
    if (dot(way, way) > 48400.) continue;
    float from = length(way) + .001, off = from - ring.z * 34., broad = 7. + ring.z * 6.;
    slope += way / from * sin(off * .42) * exp(-off * off / (broad * broad)) * exp(-ring.z * 1.25) * ring.w;
  }
  float behind = p.x - (paddler.x + 130. * paddler.z), arm = abs(p.y - paddler.y) * 3.1 - behind * .34;
  if (behind > 0. && behind < 1200. * paddler.z) slope.y += sin(behind * .22 - arm * .3) * exp(-arm * arm / (30. + behind * .9)) * exp(-behind / (300. * paddler.z)) * .6;

  float reach = mix(5., 64., d);
  vec2 seen = vec2(p.x + slope.x * reach, horizon - down * .92 - slope.y * reach * 1.5);
  vec3 light = air(vec2(seen.x, min(seen.y, horizon)));
  // Open water is never black: it keeps some of the whole sky, most of it far away where we look along it.
  vec3 sky = mix(vec3(.135, .054, .012), vec3(.062, .028, .011), night) * mix(1., .34, sqrt(d)) * (1. + slope.y * 1.5 + slope.x * .5);
  vec3 tone = sky + light * mix(.86, .5, sqrt(d)) * (1. + slope.y * .9);
  vec3 ridge = ridges(vec2(seen.x, min(seen.y, horizon - .5)));
  tone = mix(tone, land(seen, light, ridge) * .9, max(ridge.x, max(ridge.y, ridge.z) * .7) * (1. - d * .6));

  // The path of light: many small glints, dense in the middle and scattered at its sides.
  float climb = over((horizon - sun.y) / horizon);
  float broad = mix(14., 30., climb) + d * mix(70., 130., climb) * (.6 + .4 * unit);
  float off = (p.x - sun.x + slope.x * reach * .5) / broad;
  float path = exp(-off * off * .9);
  float spark = smoothstep(.2, .8, mix(b.w, c.w, .55) + slope.y * .16);
  float glint = smoothstep(1.02 - path * .92, 1.16 - path * .5, spark);
  float strength = mix(1.05 - .5 * d, .72 + .1 * d, climb) * (1. - .45 * smoothstep(.45, 1., d));
  vec3 warm = mix(vec3(1., .5, .13), vec3(1., .86, .64), glint * path);
  vec3 cold = vec3(1., .9, .78) * .62;
  // Calm water under the words at the foot of the page.
  float words = (p.x - size.x * .5) / 150.;
  float calm = 1. - .8 * exp(-words * words) * smoothstep(size.y - 124., size.y - 64., p.y);
  tone += mix(warm, cold, night) * (glint * strength + path * path * .16 * (1. - d * .6)) * calm;

  // The boats stand on their own mirror image, broken up by the ripples.
  float under = p.y - paddler.y, below = p.y - fisher.y;
  vec2 shake = slope * vec2(1., 1.3);
  vec2 mirrorOne = vec2(p.x + shake.x * (3. + under * .34), paddler.y - under * .96 - shake.y * (2. + under * .3));
  vec2 mirrorTwo = vec2(p.x + shake.x * (2. + below * .3), fisher.y - below * .96 - shake.y * (1. + below * .3));
  vec2 first = under > -1. ? near(mirrorOne, 0.) * vec2(exp(-under / (150. * paddler.z)), 1.) : vec2(0.);
  vec2 second = below > -1. ? far(mirrorTwo, 0.) * vec2(exp(-below / (170. * fisher.z)), 1.) : vec2(0.);
  bool isFirst = first.x > second.x;
  float image = max(first.x, second.x);
  if (image > 0.) tone = mix(tone, SHADE + (people(isFirst ? mirrorOne : mirrorTwo, vec2(1., isFirst ? first.y : second.y)) - SHADE) * .6, image * .88);

  // At night the man who sits lights a lamp.
  vec2 flame = lamp();
  float drop = p.y - fisher.y;
  if (drop > 0.) {
    float side = (p.x - flame.x + slope.x * (4. + drop * .5)) / (2.5 + drop * .12);
    tone += vec3(1., .5, .12) * exp(-side * side) * exp(-drop / 34.) * (.35 + spark * .9) * night;
  }
  return tone;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, (size.y - top) * density - gl_FragCoord.y) / density + vec2(0., top);
  vec4 paint;
  vec3 light = air(min(p, vec2(size.x, horizon)));
  if (p.y < horizon) {
    vec3 ridge = ridges(p);
    float solid = max(ridge.x, max(ridge.y, ridge.z));
    vec3 tone = land(p, light, ridge);
    // The top of each hill takes the light of the sun above it.
    vec3 above = ridges(p - vec2(0., 1.3));
    float crest = over(ridge.x - above.x) + over(ridge.y - above.y) * .5 * (1. - ridge.x);
    tone += light * crest * 1.1 * exp(-abs(p.x - sun.x) / (size.x * .24 + 60.));
    paint = vec4(tone * solid, solid);
  } else {
    paint = vec4(water(p), 1.);
  }
  // Mist lies on the far water and drifts.
  float away = abs(p.y - horizon) / (p.y < horizon ? 15. * unit : 7. * unit);
  if (away < 5.) {
    float bank = textureLod(waves, vec2(p.x / 900. - time * .004, .3), 0.).z * .6 + textureLod(waves, vec2(p.x / 380. + time * .006, .7), 0.).z * .4;
    paint.rgb += air(vec2(p.x, horizon)) * exp(-away) * smoothstep(.3, .75, bank) * (.26 + .49 * low);
  }

  vec2 boat = crew(p, 0.);
  if (boat.x > 0.) paint = mix(paint, vec4(people(p, boat), 1.), boat.x);
  float glow = length(p - lamp());
  paint.rgb += (vec3(1., .5, .12) * exp(-glow / 15.) * .5 + vec3(1., .84, .6) * exp(-glow * glow / 2.6)) * night;
  // A little grain, so that no gradient shows its steps.
  paint.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .012 * paint.a;
  colour = vec4(max(paint.rgb, 0.), paint.a);
}`;

/** A square of ripples that repeats without a seam: red and green are slopes, blue soft drifts of mist, alpha fine sparkle. */
function makeWaves() {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const field = (count, pick, weigh) => {
    const sum = new Float32Array(TILE * TILE);
    for (let i = 0; i < count; i++) {
      const [x, y] = pick();
      const weight = weigh(Math.hypot(x, y) || 1, y, x);
      const shift = random() * Math.PI * 2;
      const turn = (Math.PI * 2) / TILE;
      const across = Array.from({ length: TILE }, (_, n) => [Math.cos(n * x * turn + shift), Math.sin(n * x * turn + shift)]);
      for (let row = 0; row < TILE; row++) {
        const c = Math.cos(row * y * turn) * weight;
        const s = Math.sin(row * y * turn) * weight;
        for (let column = 0; column < TILE; column++) sum[row * TILE + column] += across[column][0] * c - across[column][1] * s;
      }
    }
    const spread = Math.sqrt(sum.reduce((total, value) => total + value * value, 0) / sum.length);
    return sum.map((value) => 127.5 + (value / spread) * 46);
  };
  const within = (most) => () => [Math.round((random() - 0.5) * 2 * most), Math.round((random() - 0.5) * 2 * most)];
  // Crests lie across the view, as they do when wind blows over open water.
  const crests = (least, most) => () => { const y = least + Math.round(random() * (most - least)); return [Math.round((random() - 0.5) * y * 1.1), y]; };
  const fields = [
    field(26, crests(2, 18), (length) => length ** -0.7),
    field(34, crests(2, 22), (length) => length ** -0.6),
    field(30, within(9), (length) => length ** -1.2),
    field(48, crests(8, 44), () => 1),
  ];
  const bytes = new Uint8Array(TILE * TILE * 4);
  fields.forEach((values, channel) => values.forEach((value, i) => { bytes[i * 4 + channel] = Math.max(0, Math.min(255, value)); }));
  return bytes;
}

/** Returns null where WebGL 2 is missing. `onReady` runs once the hills have arrived, and again after a lost context. */
export function createLake(canvas, onReady) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const hills = new Image();
  const boatsPicture = new Image();
  const waves = makeWaves();
  let rings = []; // the newest last; the oldest gives way
  const touches = new Float32Array(RINGS * 4);
  let size = { width: 0, height: 0, horizon: 0, density: 1, top: 0 };
  let places;
  let ready = false;
  let sailed = null; // where the paddler is, as a share of his whole way across
  let drifted = null; // and the one further out
  let speed = 0;
  let stroke = 0;

  function texture(unit, repeat, fill) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    fill();
    gl.generateMipmap(gl.TEXTURE_2D);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 2);
  }
  function build() {
    const program = gl.createProgram();
    const shaders = [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].map(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(shaders.map((shader) => gl.getShaderInfoLog(shader)).join('\n'));
    gl.useProgram(program);
    const names = new Map();
    places = (name) => {
      if (!names.has(name)) names.set(name, gl.getUniformLocation(program, name));
      return names.get(name);
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    texture(0, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, hills));
    texture(1, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, boatsPicture));
    texture(2, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, waves));
    ['hills', 'boats', 'waves'].forEach((name, unit) => gl.uniform1i(places(name), unit));
    gl.viewport(0, 0, canvas.width, canvas.height);
    ready = true;
    onReady();
  }
  canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); ready = false; });
  canvas.addEventListener('webglcontextrestored', build);
  hills.src = 'assets/footer/hills.png';
  boatsPicture.src = 'assets/footer/boats.png';
  Promise.all([hills.decode(), boatsPicture.decode()]).then(build, () => { /* The plain water stays. */ });

  const unitFor = (width) => Math.min(1.6, Math.max(0.62, width / 1280));
  const smooth = (value) => value * value * (3 - 2 * value);
  function touch(x, y, strength) {
    rings = [...rings, { x, y, age: 0, strength }].slice(-RINGS);
  }
  function crew() {
    const { width, height, horizon } = size;
    const deep = height - horizon;
    const unit = unitFor(width);
    const scale = 0.5 * Math.min(1.2, Math.max(0.64, unit));
    const margin = 220 * scale;
    sailed ??= width < 600 ? 0.36 : 0.3;
    drifted ??= 0.76;
    return {
      unit,
      travel: width + margin * 2,
      paddler: [width + margin - sailed * (width + margin * 2), horizon + deep * 0.36, scale],
      fisher: [width + margin - drifted * (width + margin * 2), horizon + deep * 0.12, scale * 0.36],
    };
  }

  return {
    get ready() { return ready; },
    touch,
    resize(width, height, horizon) {
      // The canvas starts just above the hills: the sky over them is not its business.
      const top = Math.floor(horizon - HIGHEST * unitFor(width) - 6);
      const density = sharpest(Math.min(2, Math.sqrt(MOST_PIXELS / (width * (height - top)))));
      size = { width, height, horizon, density, top };
      canvas.style.height = `${height - top}px`;
      canvas.width = Math.round(width * density);
      canvas.height = Math.round((height - top) * density);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw({ sun, night, low, time, seconds }) {
      const boats = crew();
      // One stroke: reach forward, pull through the water, lift and come back. The boat surges on the pull.
      const before = stroke;
      stroke = (stroke + seconds / STROKE) % 1;
      const pulling = stroke < 0.46;
      const through = pulling ? smooth(stroke / 0.46) : 1 - smooth((stroke - 0.46) / 0.54);
      speed += ((pulling ? 30 : 9) - speed) * Math.min(1, seconds * 1.6);
      sailed = (sailed + (speed * boats.paddler[2] * seconds) / boats.travel) % 1;
      drifted = (drifted + (speed * 0.4 * boats.paddler[2] * seconds) / boats.travel) % 1;
      const [x, y, scale] = boats.paddler;
      if (seconds && stroke < before) touch(x + 116 * scale, y + 3, 0.8);
      if (seconds && before < 0.46 && stroke >= 0.46) touch(x + 140 * scale, y + 3, 0.55);
      rings = rings.filter((ring) => (ring.age += seconds) < 4);
      rings.forEach((ring, i) => touches.set([ring.x, ring.y, ring.age, ring.strength], i * 4));

      const values = {
        size: [size.width, size.height], sun: [sun.x, sun.y], lean: [7 - 13 * through, 4 * through],
        density: size.density, top: size.top, horizon: size.horizon, night, low, time, unit: boats.unit,
        leanFar: 9 * Math.sin(time * 1.5),
        tilt: Math.sin(time * 0.8) * 0.008 + (through - 0.5) * 0.01,
        paddler: boats.paddler, fisher: boats.fisher, moving: rings.length,
      };
      for (const [name, value] of Object.entries(values)) {
        const list = [value].flat();
        gl[`uniform${list.length}f`](places(name), ...list);
      }
      gl.uniform4fv(places('rings'), touches);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
