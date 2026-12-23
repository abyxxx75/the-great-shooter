/* The cinema's picture: a slow film of one series. The view travels through each tall photograph, then the claw of the
   projector pulls the next one down. It looks like old film, or like the plain photograph in its real colours. */
import { keepFitted, sharpest } from './full-resolution.js';
import { screenPhotograph } from './photographs.js';
import { REELS } from './reels.js';

const HASH = 'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }';
/* What is the same for the whole picture is worked out here, once: how it shakes, its scratches (place, strength) and its
   dust (place, stretch, strength). */
const VERTEX = `#version 300 es
uniform float film, time;
flat out vec2 shake, dim;
flat out vec2 scratch[4];
flat out vec4 dust[7];
${HASH}
void main() {
  gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0., 1.);
  float beat = floor(time * 16.); // old film has sixteen pictures a second
  shake = (vec2(hash(vec2(beat, 1.)), hash(vec2(beat, 2.))) - .5) * vec2(.0016, .0028) * film; // it shakes in its gate
  dim = vec2(beat, 1. - hash(vec2(beat, 60.)) * .09);
  for (int n = 0; n < 4; n++) { // scratches stay a while and tremble
    float i = float(n), life = sin(time * (.5 + i * .23) + i * 2.4);
    float at = .12 + .24 * i + .05 * sin(time * .4 + i * 3.) + (hash(vec2(beat, i)) - .5) * .003;
    scratch[n] = vec2(at, (mod(i, 2.) < .5 ? .34 : -.3) * hash(vec2(beat, i + 9.)) * step(-.1, life));
  }
  for (int n = 0; n < 7; n++) { // dust, and now and then a hair
    float i = float(n);
    dust[n] = vec4(hash(vec2(beat, i + 30.)), hash(vec2(beat, i + 40.)), mix(1., .24, step(.8, hash(vec2(beat, i + 50.)))), mod(i, 3.) < .5 ? -.5 : .5);
  }
}`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D now, after;
uniform vec2 size, marks; // the picture in points, and the size that its grain and its marks are made for
uniform vec4 fit; // ratio and place in the photograph, of this one and the next
uniform float go, film, flare;
flat in vec2 shake, dim;
flat in vec2 scratch[4];
flat in vec4 dust[7];
out vec4 paint;
${HASH}
vec3 photo(sampler2D from, vec2 p, float ratio, float place) {
  float s = size.x / size.y;
  vec2 part = ratio < s ? vec2(1., ratio / s) : vec2(s / ratio, 1.);
  float finer = log2(float(textureSize(from, 0).x) * part.x / size.x) - .6; // a much smaller picture takes a smaller photograph
  return textureLod(from, clamp(p * part + (1. - part) * place, .002, .998), max(finer, 0.)).rgb;
}
void main() {
  vec2 glass = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
  vec2 p = glass + shake;
  float y = p.y - go * 1.04;
  vec3 tint = y > 0. ? photo(now, vec2(p.x, y), fit.x, fit.y) : y > -.04 ? vec3(.02, .008, 0.) : photo(after, vec2(p.x, y + 1.04), fit.z, fit.w);
  if (film < .001) { paint = vec4(mix(tint, vec3(1., .86, .66), flare), 1.); return; } // the plain photograph

  float light = dot(tint, vec3(.3, .59, .11));
  vec3 faded = mix(tint, light * vec3(1.16, .9, .62), .52) * .9 + vec3(.085, .045, .02); // a warm print that has aged
  faded += (hash(floor(gl_FragCoord.xy * marks / size / 1.5) + dim.x * 17.) - .5) * .13;
  for (int i = 0; i < 4; i++) faded += scratch[i].y * smoothstep(1.4 / marks.x, 0., abs(glass.x - scratch[i].x));
  for (int i = 0; i < 7; i++) faded += dust[i].w * smoothstep(2.6, 1., length((glass - dust[i].xy) * marks * vec2(1., dust[i].z)));
  faded *= dim.y;
  faded *= 1. - .34 * pow(length(glass * 2. - 1.) * .74, 3.);
  paint = vec4(mix(mix(tint, faded, film), vec3(1., .86, .66), flare), 1.);
}`;

const PULL = 0.4; // seconds for the next photograph to come down
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
/** Seconds each photograph stays, for a pace from 0 (stands still) to 1. */
export const holdOf = (pace) => 2 + (1 - pace) ** 2 * 14;
export const STOPS = 0.02; // below this pace the film stands still

/** Draws with the graphics card. Null where the browser cannot. */
function createFilm(canvas, madeFor) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const places = {};
  const set = (name, ...values) => { gl[`uniform${values.length}f`](places[name] ??= gl.getUniformLocation(program, name), ...values); };
  gl.uniform1i(gl.getUniformLocation(program, 'after'), 1);
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  return {
    async take(image) {
      const wide = Math.min(image.naturalWidth, 1400);
      const bitmap = await createImageBitmap(image, { resizeWidth: wide, resizeHeight: Math.round((wide * image.naturalHeight) / image.naturalWidth), resizeQuality: 'high' }).catch(() => image);
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      gl.generateMipmap(gl.TEXTURE_2D);
      return texture;
    },
    drop: (texture) => gl.deleteTexture(texture),
    resize: () => gl.viewport(0, 0, canvas.width, canvas.height),
    draw(here, after, values) {
      [here, after].forEach((photo, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, photo.picture); });
      const finer = madeFor ? madeFor / canvas.clientWidth : 1;
      set('size', canvas.width, canvas.height);
      set('marks', canvas.width * finer, canvas.height * finer);
      for (const [name, value] of Object.entries(values)) set(name, ...[value].flat());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
/** The same film without the old look, for a browser that has no WebGL. */
function createPlainFilm(canvas) {
  const context = canvas.getContext('2d');
  const put = ({ picture, ratio }, place, shift) => {
    const { width, height } = canvas;
    const wide = Math.max(width, height * ratio);
    const tall = wide / ratio;
    context.drawImage(picture, (width - wide) / 2, shift + (height - tall) * place, wide, tall);
  };
  return {
    take: async (image) => image, drop() {}, resize() {},
    draw(here, after, { fit, go }) {
      put(here, fit[1], go * canvas.height);
      if (go) { context.save(); context.beginPath(); context.rect(0, 0, canvas.width, go * canvas.height); context.clip(); put(after, fit[3], (go - 1) * canvas.height); context.restore(); }
    },
  };
}

/** `onPhoto` is called with every new photograph and the colour of the light it throws. `madeFor`: the width in pixels that the
    grain and the scratches are made for, where the canvas itself may be smaller. */
export function createScreen(canvas, { onPhoto, madeFor }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const film = createFilm(canvas, madeFor) ?? createPlainFilm(canvas);
  const photos = new Map();
  function load(file) {
    if (photos.has(file)) return photos.get(file);
    const item = { ready: false, failed: false };
    photos.set(file, item);
    const image = new Image();
    image.src = screenPhotograph(file.replace('.jpg', ''));
    image.decode().then(async () => {
      item.ratio = image.naturalWidth / image.naturalHeight;
      item.picture = await film.take(image);
      const speck = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
      speck.drawImage(image, 0, 0, 1, 1);
      item.light = [...speck.getImageData(0, 0, 1, 1).data].slice(0, 3).join(' ');
      item.ready = true;
    }).catch(() => { item.failed = true; });
    return item;
  }

  let reel = REELS[0];
  let index = 0;
  let target = 1; // the photograph that comes next
  let along = 0; // how long this one has been on, from 0 to 1
  let go = 0; // how far the next one is down
  let moving = false;
  let pace = 0;
  let time = 0;
  let shown = null;
  let look = 1;
  let wantsLook = 1;
  let flare = 1; // the empty white light, until there is a photograph
  const at = (i) => reel.photos[((i % reel.photos.length) + reel.photos.length) % reel.photos.length];
  // Down one photograph, up the next.
  const placeOf = (i, t) => { const s = t * t * (3 - 2 * t); return i % 2 ? 0.92 - s * 0.84 : 0.08 + s * 0.84; };
  function tidy() {
    const used = new Set([at(index - 1), at(index), at(index + 1)]);
    for (const [file, item] of photos) if (!used.has(file) && item.ready) { film.drop(item.picture); photos.delete(file); }
  }

  keepFitted(canvas, () => {
    const density = sharpest(1.5);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * density));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * density));
    film.resize();
  });

  return {
    /** Puts on another series, and answers once its first photograph can be shown. */
    async show(id) {
      reel = REELS.find((item) => item.id === id);
      index = 0; target = 1; along = 0; go = 0; moving = false; shown = null;
      flare = 1;
      const first = load(at(0));
      const tired = performance.now() + 8000;
      while (!first.ready && !first.failed && performance.now() < tired) await new Promise((resolve) => { setTimeout(resolve, 40); });
    },
    /** The next photograph (1) or the one before (-1). */
    turn(way) { if (!moving) { target = index + way; moving = true; } },
    setPace(value) { pace = value; },
    setFilmLook(on) { wantsLook = on ? 1 : 0; },
    step(seconds) {
      if (!still) time += seconds; // without it the old film does not flicker
      look += (wantsLook - look) * Math.min(1, seconds * 5);
      const here = load(at(index));
      const next = load(at(target));
      if (next.failed) { target += target < index ? -1 : 1; return; } // a photograph that cannot load is left out
      if (here.failed && next.ready) { index = target; target = index + 1; return; }
      if (!here.ready) return;
      flare += (0 - flare) * Math.min(1, seconds * 5);
      if (shown !== at(index)) { shown = at(index); onPhoto({ light: here.light }); }
      if (pace > STOPS) along += seconds / holdOf(pace);
      if (along >= 1) moving = true;
      if (moving && next.ready) {
        go += seconds / PULL;
        if (go >= 1) { index = target; target = index + 1; along = 0; go = 0; moving = false; load(at(target)); tidy(); return; }
      }
      film.draw(here, next.ready ? next : here, {
        fit: [here.ratio, placeOf(index, clamp(along)), (next.ready ? next : here).ratio, placeOf(target, 0)],
        go: next.ready ? ease(clamp(go)) : 0, film: look, flare, time: time % 600,
      });
    },
    /** For the sound and the reels: how fast the film runs, and whether it runs at all. */
    motion: () => [moving ? 3 : pace * 1.4, pace > STOPS || moving ? 1 : 0],
  };
}
