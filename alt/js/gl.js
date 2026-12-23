/* The small engine of the journey: vectors, matrices, programs, buffers and pictures for WebGL 2. */
export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (from, to, value) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
/** The brand's one S curve, for anything that moves by itself. */
export const ease = (t) => { const s = clamp(t); return s < 0.5 ? 4 * s ** 3 : 1 - (2 - 2 * s) ** 3 / 2; };

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const normal = (a) => times(a, 1 / (Math.hypot(...a) || 1));
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/* Matrices are sixteen numbers, column by column, as the graphics card wants them. */
export const M = {
  one: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  by(a, b) {
    const out = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
    return out;
  },
  all: (...list) => list.reduce(M.by),
  move: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  size: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  turnX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  turnY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  turnZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  lens(tan, aspect, near, far) { const k = 1 / (near - far); return [1 / (tan * aspect), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, (far + near) * k, -1, 0, 0, 2 * far * near * k, 0]; },
  box(l, r, b, t, n, f) { return [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]; },
  look(eye, right, up, ahead) { return [right[0], up[0], -ahead[0], 0, right[1], up[1], -ahead[1], 0, right[2], up[2], -ahead[2], 0, -dot(right, eye), -dot(up, eye), dot(ahead, eye), 1]; },
  point(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [0, 1, 2].map((r) => (m[r] * p[0] + m[r + 4] * p[1] + m[r + 8] * p[2] + m[r + 12]) / w).concat(w); },
};

/** Where the viewer stands and looks. `tan` is half the height of the view at distance one. */
export function makeView(eye, target, tan, aspect, near = 0.05, far = 1400) {
  const ahead = normal(sub(target, eye));
  const right = normal(cross(ahead, [0, 1, 0]));
  const up = cross(right, ahead);
  const matrix = M.by(M.lens(tan, aspect, near, far), M.look(eye, right, up, ahead));
  return { eye, ahead, right, up, tan, aspect, matrix, mirrored: false };
}
/** The same view from under the water: what the lake reflects. */
export function mirrorView(view) {
  const flip = (a) => [a[0], -a[1], a[2]];
  const back = M.size(1, -1, 1);
  return { ...view, eye: flip(view.eye), ahead: flip(view.ahead), right: flip(view.right), up: flip(view.up), matrix: M.by(view.matrix, back), mirrored: true };
}

export function createEngine(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', stencil: false });
  if (!gl) return null;
  if (!gl.getExtension('EXT_color_buffer_float')) gl.getExtension('EXT_color_buffer_half_float');
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  const empty = gl.createVertexArray();
  /* A blank for every picture a program asks for and does not get: the wrong kind left in its place stops the drawing. */
  const blank = (shadow) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (shadow) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, new Uint32Array([0xffffffff])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); }
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
    return texture;
  };
  const blanks = { flat: blank(false), shadow: blank(true) };

  const building = new Set(), parallel = gl.getExtension('KHR_parallel_shader_compile');
  /** Waits until every program is built, without holding up the page. Where the browser cannot tell, it does not wait. */
  async function built() {
    const until = performance.now() + 8000;
    while (parallel && performance.now() < until && [...building].some((item) => !gl.getProgramParameter(item, parallel.COMPLETION_STATUS_KHR))) await new Promise((resolve) => { setTimeout(resolve, 8); });
  }

  function program(name, vertex, fragment) {
    const item = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp sampler2DShadow;\n${source}`);
      gl.compileShader(shader);
      gl.attachShader(item, shader);
    }
    gl.linkProgram(item);
    building.add(item);
    const places = new Map();
    const units = new Map();
    let known = false;
    /** The graphics card builds many programs at once, as long as nobody asks how far it is. So the asking waits for the first use. */
    function know() {
      known = true;
      building.delete(item);
      if (!gl.getProgramParameter(item, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getAttachedShaders(item).map((shader) => gl.getShaderInfoLog(shader)).join(' ')} ${gl.getProgramInfoLog(item)}`);
      const count = gl.getProgramParameter(item, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(item, i);
        const key = info.name.replace('[0]', '');
        const isPicture = info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_SHADOW;
        if (isPicture) units.set(key, units.size);
        places.set(key, { at: gl.getUniformLocation(item, info.name), type: info.type, size: info.size, isPicture });
      }
      // Every picture gets its own place at once: two kinds of picture may never share one, even an unused one.
      gl.useProgram(item);
      units.forEach((unit, key) => gl.uniform1i(places.get(key).at, unit));
    }
    const self = {
      use(...sets) {
        if (!known) know();
        gl.useProgram(item);
        units.forEach((unit, key) => {
          if (sets.some((set) => set[key])) return;
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, places.get(key).type === gl.SAMPLER_2D_SHADOW ? blanks.shadow : blanks.flat);
        });
        sets.forEach(self.set);
        return self;
      },
      set(values) {
        for (const key in values) {
          const place = places.get(key);
          const value = values[key];
          if (!place || value == null) continue;
          if (place.isPicture) { const unit = units.get(key); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, value.texture ?? value); gl.uniform1i(place.at, unit); }
          else if (place.type === gl.FLOAT) { if (place.size > 1) gl.uniform1fv(place.at, value); else gl.uniform1f(place.at, value); }
          else if (place.type === gl.FLOAT_VEC2) gl.uniform2fv(place.at, value);
          else if (place.type === gl.FLOAT_VEC3) gl.uniform3fv(place.at, value);
          else if (place.type === gl.FLOAT_VEC4) gl.uniform4fv(place.at, value);
          else if (place.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(place.at, false, value);
          else gl.uniform1i(place.at, value);
        }
        return self;
      },
    };
    return self;
  }

  /** Points in space. `shares` tells how many numbers go to each attribute, in order of `layout(location)`.
      `each` holds one set of numbers per copy, for things that stand there many times. */
  function shape({ points, shares, index, each, eachShares }) {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    let at = 0;
    const lay = (numbers, list, divisor) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, numbers instanceof Float32Array ? numbers : new Float32Array(numbers), gl.STATIC_DRAW);
      const stride = list.reduce((a, b) => a + b);
      let before = 0;
      for (const count of list) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, count, gl.FLOAT, false, stride * 4, before * 4);
        gl.vertexAttribDivisor(at, divisor);
        before += count;
        at++;
      }
      return numbers.length / stride;
    };
    const count = lay(points, shares, 0);
    const copies = each ? lay(each, eachShares, 1) : 0;
    if (index) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return {
      copies,
      draw(mode = gl.TRIANGLES, many = copies) {
        gl.bindVertexArray(array);
        if (index) each ? gl.drawElementsInstanced(mode, index.length, gl.UNSIGNED_INT, 0, many) : gl.drawElements(mode, index.length, gl.UNSIGNED_INT, 0);
        else each ? gl.drawArraysInstanced(mode, 0, count, many) : gl.drawArrays(mode, 0, count);
      },
    };
  }
  const solid = (mesh) => shape({ points: mesh.numbers, shares: [3, 3, 2, 3, 1], index: mesh.index });

  /** Any picture: an image, a canvas, or plain numbers. It can be filled again and again. */
  function picture(source, { repeat = false, mips = true, linear = true, format = gl.RGBA8, flip = true } = {}) {
    const texture = gl.createTexture();
    const item = {
      texture, width: 0, height: 0,
      fill(next) {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
        const w = next.naturalWidth || next.width, h = next.naturalHeight || next.height;
        // The same size again: the new points go where the old ones were.
        if (w && w === item.width && h === item.height) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, next);
        else { gl.texImage2D(gl.TEXTURE_2D, 0, format, gl.RGBA, gl.UNSIGNED_BYTE, next); item.width = w; item.height = h; }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      },
    };
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : linear ? gl.LINEAR : gl.NEAREST);
    if (anisotropy && mips) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    if (source) item.fill(source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 10, 4, 255]));
    return item;
  }

  /** A canvas in memory. `samples` smooths edges; `depth` lets near things cover far ones. */
  function target({ samples = 0, depth = false, format = gl.RGBA16F, repeat = false, mips = false } = {}) {
    const item = { width: 0, height: 0, texture: null, frame: gl.createFramebuffer() };
    /** Smooth edges more or less. Only for a canvas that began with `samples`: its size is set again after this. */
    item.smooth = (much) => { if (much !== samples) { samples = much; item.width = item.height = 0; } };
    const layered = samples > 0;
    let colour = null;
    let deep = null;
    item.resize = (width, height) => {
      width = Math.max(1, Math.round(width)); height = Math.max(1, Math.round(height));
      if (width === item.width && height === item.height) return;
      Object.assign(item, { width, height });
      gl.bindFramebuffer(gl.FRAMEBUFFER, item.frame);
      if (layered) {
        gl.deleteRenderbuffer(colour);
        colour = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, colour);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colour);
      } else {
        gl.deleteTexture(item.texture);
        item.texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, item.texture);
        gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1, format, width, height);
        const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        for (const [key, value] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
        if (anisotropy && mips) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, item.texture, 0);
      }
      if (depth) {
        gl.deleteRenderbuffer(deep);
        deep = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, deep);
        if (layered) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, height);
        else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
      }
    };
    item.open = (clear = true) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, item.frame);
      gl.viewport(0, 0, item.width, item.height);
      if (clear) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | (depth ? gl.DEPTH_BUFFER_BIT : 0)); }
    };
    return item;
  }
  /** Depth seen from the sun, for shadows. */
  function shadowTarget(side) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, side, side);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.drawBuffers([gl.NONE]);
    return { texture, open() { gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, side, side); gl.clear(gl.DEPTH_BUFFER_BIT); } };
  }
  return {
    gl, program, built, shape, solid, picture, target, shadowTarget,
    /** One big triangle over the whole view. */
    cover() { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    copy(from, to) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.frame);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.frame);
      gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    },
  };
}
export const COVER = 'out vec2 spot; void main() { vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1.; spot = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }';
