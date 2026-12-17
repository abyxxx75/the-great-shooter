/* Silver grains: a photograph is only grains of silver, and so is everything drawn here.
   One honeycomb of round grains covers a canvas. A small piece of shader decides where each grain stands,
   how large it is and how brightly it glows. js/home-opening.js and js/grain-ground.js each bring their own. */

export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

const SHARED = `
in vec2 cell; out vec4 tint;
uniform vec2 size, pointer;
uniform float time, grain, density, stir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec2 flow(vec2 p) {
  return vec2(sin(p.y * 7. + time * .7) + sin(p.y * 13. - p.x * 5. + time * 1.1) * .6, cos(p.x * 6. - time * .6) + cos(p.x * 11. + p.y * 6. + time * .9) * .6);
}
void place(vec2 p, float scale) {
  gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.);
  gl_PointSize = max(1., grain * scale * density);
}`;
const FRAGMENT = `
in vec4 tint; out vec4 colour;
void main() {
  float d = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .34, d) * tint.a;
  colour = vec4(tint.rgb * a, a);
}`;

const NAMES = ['cell', 'mark', 'goal'];

/** Draws grains on `canvas`. `scene` is the shader's main(), with whatever it needs above it.
    Returns null where WebGL 2 is missing. `onRestore` runs when a phone took the canvas away and gave it back. */
export function createGrains(canvas, scene, onRestore) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const casts = [];
  const prepare = () => {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    prepare();
    casts.forEach((cast) => cast.build());
    onRestore?.();
  });
  prepare();

  const main = createCast(gl, scene);
  casts.push(main);
  return {
    picture: main.picture,
    table: main.table,
    /** Lays the honeycomb: grains `grain` pixels apart, a little past every edge. Without `grain` only the canvas changes. */
    resize({ width, height, density, grain }) {
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (!grain) return;
      const list = [];
      for (let row = -2; row * grain * 0.87 < height + grain * 2; row++) {
        for (let column = -2; column * grain < width + grain * 2; column++) list.push(((column + (row % 2 ? 0.5 : 0)) * grain) / width, (row * grain * 0.87) / height);
      }
      main.lay(list, [2]);
    },
    /** Instead of the honeycomb: grains of your own, each `sizes` numbers long (see `another`). */
    scatter: main.lay,
    /** `values` are the shader's numbers by name. `textures` are pictures and tables by sampler name. */
    draw(values, textures) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      main.draw(values, textures);
    },
    /** More grains on the same canvas, with a scene of their own, drawn over the others. They stand only where
        `scatter(points, sizes)` says. `sizes` tells how many numbers of each grain go to `cell`, `mark` and `goal`. */
    another(scene) {
      const cast = createCast(gl, scene);
      casts.push(cast);
      return { scatter: cast.lay, draw: cast.draw };
    },
  };
}

/** One set of grains and the shader that moves them. */
function createCast(gl, scene) {
  const sources = []; // everything the grains read, kept so it can be sent again after a lost context
  let cells = new Float32Array();
  let shares = [2]; // how many of a grain's numbers go to each of NAMES
  let each = 2;
  let program;
  let places;
  let shape;
  let buffer;

  function build() {
    program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, SHARED + scene], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    NAMES.forEach((name, at) => gl.bindAttribLocation(program, at, name));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader)).join('\n'));
    }
    places = new Map();
    shape = gl.createVertexArray();
    buffer = gl.createBuffer();
    sendCells();
    sources.filter((source) => source.ready).forEach(send);
  }
  function sendCells() {
    gl.bindVertexArray(shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, cells, gl.STATIC_DRAW);
    let before = 0;
    shares.forEach((count, at) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, count, gl.FLOAT, false, each * 4, before * 4);
      before += count;
    });
  }
  function send(source) {
    source.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    source.fill();
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  }
  function place(name) {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name);
  }
  build();

  return {
    build,
    lay(list, sizes) {
      cells = new Float32Array(list);
      shares = sizes;
      each = sizes.reduce((sum, count) => sum + count);
      sendCells();
    },
    /** A picture for the grains to read. It is `ready` once `loaded` settles.
        A `grey` one keeps a single number for each point, a quarter of the memory. */
    picture(source, { grey = false } = {}) {
      const image = new Image();
      image.src = source;
      const picture = { texture: null, ratio: 1, ready: false, loaded: null, fill: () => gl.texImage2D(gl.TEXTURE_2D, 0, grey ? gl.R8 : gl.RGBA, grey ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, image) };
      picture.loaded = image.decode().then(() => {
        picture.ratio = image.naturalWidth / image.naturalHeight;
        picture.ready = true;
        send(picture);
      });
      sources.push(picture);
      return picture;
    },
    /** A small table of numbers for the grains to read, four for each point, smooth in between.
        `write` sends `columns` x `rows` of them. */
    table() {
      let data = new Float32Array(4);
      let shape = [1, 1];
      const table = { texture: null, ready: true, fill: () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ...shape, 0, gl.RGBA, gl.FLOAT, data) };
      table.write = (numbers, columns, rows) => {
        data = numbers;
        shape = [columns, rows];
        gl.bindTexture(gl.TEXTURE_2D, table.texture);
        table.fill();
      };
      send(table);
      sources.push(table);
      return table;
    },
    draw(values, textures = {}) {
      gl.useProgram(program);
      gl.bindVertexArray(shape);
      Object.entries(textures).forEach(([name, picture], unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, picture.texture);
        gl.uniform1i(place(name), unit);
      });
      for (const [name, value] of Object.entries(values)) {
        const list = [value].flat();
        gl[`uniform${list.length}f`](place(name), ...list);
      }
      gl.drawArrays(gl.POINTS, 0, cells.length / each);
    },
  };
}
