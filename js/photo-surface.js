/* Draws the photographs now on screen with WebGL, so they can behave like wet film.
   Positions come from the page, so every drawn photograph sits exactly over the real one. */
import { sharpest } from './full-resolution.js';

export const MASK = { width: 48, height: 64 };

const VERTEX = `
attribute vec2 corner; varying vec2 uv; uniform vec4 box; uniform vec2 view;
void main() {
  uv = corner;
  vec2 p = (box.xy + corner * box.zw) / view * 2. - 1.;
  gl_Position = vec4(p.x, -p.y, 0., 1.);
}`;
const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D photo, mask;
uniform vec2 size;
uniform float time;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
float smoke(vec2 p) { return .55 * noise(p) + .3 * noise(p * 2.1 + 7.) + .15 * noise(p * 4.3 + 19.); }
void main() {
  vec2 p = uv * size;
  vec2 q = abs(p - size * .5) - (size * .5 - 12.);
  float edge = 1. - smoothstep(-.8, .4, length(max(q, 0.)) - 12.);

  // Wet film: the mask says how far each spot has developed.
  float wet = texture2D(mask, uv).r;
  float level = wet + (smoke(p * .022 + vec2(0., time * .05)) - .5) * 1.6 * wet * (1. - wet);
  float done = smoothstep(.42, .56, level);
  float front = exp(-pow((level - .46) / .13, 2.)) * step(.015, wet) * (1. - smoothstep(.96, 1., wet));
  vec2 push = (vec2(smoke(p * .03 + time * .3), smoke(p * .03 - time * .3 + 40.)) - .5) * 44. * front;
  vec3 colour = texture2D(photo, clamp(uv + push / size, 0., 1.)).rgb;
  vec3 flip = 1. - colour;
  float grey = dot(flip, vec3(.3, .59, .11));
  vec3 negative = mix(vec3(grey), flip, .4) * vec3(1., .46, .13) * .86 + vec3(.13, .045, .01);
  colour = mix(negative, colour, done) + front * vec3(1., .58, .2) * .85;
  gl_FragColor = vec4(colour, 1.) * edge;
}`;

export function createPhotoSurface(canvas, images) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'corner');
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name) => gl.getUniformLocation(program, name);
  const uniforms = { box: at('box'), view: at('view'), size: at('size'), photo: at('photo'), mask: at('mask'), time: at('time') };
  gl.uniform1i(uniforms.photo, 0);
  gl.uniform1i(uniforms.mask, 1);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  function makeTexture() {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return texture;
  }
  const photos = new Map(); // index -> { texture, ready, mask }
  const shrink = document.createElement('canvas');
  const maskData = new Uint8Array(MASK.width * MASK.height);
  let density = 1;
  let view = { width: 0, height: 0 };

  function load(index) {
    const entry = { texture: null, ready: false, mask: null };
    photos.set(index, entry);
    const image = images[index];
    image.loading = 'eager';
    image.decode().then(() => {
      if (photos.get(index) !== entry) return;
      // The files are larger than the screen needs; a smaller copy keeps memory low.
      const height = Math.min(Number(image.getAttribute('height')), Math.round(view.height * density));
      shrink.height = height;
      shrink.width = Math.round((height * image.naturalWidth) / image.naturalHeight);
      shrink.getContext('2d').drawImage(image, 0, 0, shrink.width, shrink.height);
      entry.texture = makeTexture();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, shrink);
      entry.ready = true;
    }).catch(() => photos.delete(index));
  }
  function drop(index) {
    const entry = photos.get(index);
    if (entry.texture) gl.deleteTexture(entry.texture);
    if (entry.mask) gl.deleteTexture(entry.mask);
    photos.delete(index);
  }

  return {
    resize(width, height) {
      const before = density;
      density = sharpest(1.5);
      if (view.width === width && view.height === height && density === before) return;
      view = { width, height };
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      [...photos.keys()].forEach(drop);
    },
    /** Draws one frame. Returns the photographs that are now on the surface. */
    draw({ x, cards, masks, time }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uniforms.view, view.width, view.height);
      gl.uniform1f(uniforms.time, time);
      const drawn = new Set();
      cards.forEach((card, index) => {
        const left = card.left - x;
        if (left > view.width * 1.6 || left + card.width < -view.width * 0.6) {
          if (photos.has(index)) drop(index);
          return;
        }
        if (!photos.has(index)) load(index);
        const entry = photos.get(index);
        if (!entry.ready) return;
        drawn.add(index);
        if (left > view.width || left + card.width < 0) return;
        gl.uniform4f(uniforms.box, left, 0, card.width, view.height);
        gl.uniform2f(uniforms.size, card.width, view.height);
        gl.activeTexture(gl.TEXTURE1);
        if (!entry.mask) entry.mask = makeTexture();
        gl.bindTexture(gl.TEXTURE_2D, entry.mask);
        const { cells } = masks[index];
        for (let i = 0; i < cells.length; i++) maskData[i] = cells[i] * 255;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, MASK.width, MASK.height, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, maskData);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, entry.texture);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      return drawn;
    },
    clear() { [...photos.keys()].forEach(drop); gl.clear(gl.COLOR_BUFFER_BIT); },
  };
}
