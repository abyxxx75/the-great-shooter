/* What he says while he walks, written in the dust that rises from him: one line comes, stays to be read, and blows
   away before the next. The page lays the lines out as ordinary text, so they wrap and are read aloud; here every
   letter is filled with fine grains in the same place. */
import { clamp } from './grains.js';

const SCENE = `
in vec2 mark; // its line, plus how far along the line its letter is; and how much of the grain lies inside the letter
uniform vec4 come, gone; // one number for each line
uniform float zoom, fade; // of the last line, which comes closer with the view and melts into the photograph
uniform vec2 middle; // of the last line
uniform vec3 walker; // the middle of him on the screen, and his height
float ease(float x) { return x * x * x * (x * (x * 6. - 15.) + 10.); }
void main() {
  float own = hash(cell), other = hash(cell + 7.);
  int line = int(mark.x);
  float order = fract(mark.x);
  float since = come[line] * 1.4 - order; // a letter takes a while to gather, so several are always on their way
  float t = ease(clamp(since / .2 * 1.5 - own * .5, 0., 1.));
  vec2 home = cell * size;
  vec2 from = walker.xy + (vec2(own, other) - .5) * vec2(.26, .8) * walker.z;
  vec2 p = mix(from, home, t);
  float flight = sin(t * 3.1416);
  p += flow(cell * 2.) * (.35 + flight * 22.);
  p.y -= flight * size.y * (.04 + .1 * other);

  // A line that has been read blows away behind him, the first letters first.
  float leave = ease(clamp(gone[line] * 1.9 - order * .5 - own * .4, 0., 1.));
  p += (vec2(.05 + .12 * other, -.03 - .1 * own) * size.y + flow(cell * 3.) * 22.) * leave;

  // The last line stays. It comes closer together with the view, and melts while the photograph comes up.
  float last = step(3., mark.x);
  float melt = last * smoothstep(0., 1., clamp(fade * 1.4 - own * .4, 0., 1.));
  float closer = mix(1., zoom, last);
  p = mix(p, middle + (p - middle) * closer, last) + (vec2(own, other) - .5) * melt * grain * 14.;

  vec2 off = p - pointer;
  float near = exp(-dot(off, off) / (size.y * size.y * .006)) * stir;
  p += normalize(off + .001) * own * 14. * near;

  float warm = 1. - smoothstep(.1, .38, since); // glowing as it lands, then it cools to silver
  vec3 silver = mix(vec3(1., .9, .76), vec3(1., .72, .36), step(.86, own) * .7);
  vec3 ember = mix(vec3(1., .56, .1), vec3(1., .78, .4), other);
  float twinkle = .95 + .05 * sin(time * (1. + own * 3.) + other * 6.28);
  place(p, mix(.8, .5 + .8 * mark.y, t) * twinkle * closer * (1. - leave * .4));
  tint = vec4(mix(silver, ember, max(warm, leave)), smoothstep(0., .1, t) * (1. - smoothstep(.3, 1., leave)) * (1. - melt));
}`;

/** `text` is the element that holds the lines, each in an element of its own, `grains` what the scene behind it is drawn with. */
export function createWords(grains, screen, text) {
  const letters = grains.another(SCENE);
  let size = null;
  let middle = [0, 0];
  let most = 1; // how far the last line can grow before it meets the edge of the screen

  /** Finds every letter where the page put it, and fills it with grains. */
  function fill({ width, height, density }) {
    const style = getComputedStyle(text);
    const tall = parseFloat(style.fontSize);
    const grain = clamp(tall / 30, 1.2, 2.6);
    const paper = document.createElement('canvas');
    const sharp = 2;
    paper.width = width * sharp;
    paper.height = height * sharp;
    const pen = paper.getContext('2d', { willReadFrequently: true });
    pen.scale(sharp, sharp);
    pen.font = `${style.fontWeight} ${tall}px ${style.fontFamily}`;
    const box = screen.getBoundingClientRect();
    const places = [];
    const points = [];
    for (const [line, { firstChild: words }] of [...text.children].entries()) {
      const range = document.createRange();
      for (let i = 0; i < words.length; i++) {
        if (!words.data[i].trim()) continue;
        range.setStart(words, i);
        range.setEnd(words, i + 1);
        const place = range.getBoundingClientRect();
        places.push({ letter: words.data[i], x: place.left - box.left, y: place.top - box.top, width: place.width, height: place.height, line, when: line + i / words.length });
      }
    }
    const range = document.createRange();
    range.selectNodeContents(text.lastElementChild);
    const last = range.getBoundingClientRect();
    middle = [last.left - box.left + last.width / 2, last.top - box.top + last.height / 2];
    most = clamp((width - middle[0] - 12) / (last.width / 2), 1.04, 1.6);
    // The lines share the same sky, so each gets a clean sheet.
    for (let line = 0; line < text.children.length; line++) {
      pen.clearRect(0, 0, width, height);
      const own = places.filter((place) => place.line === line);
      for (const { letter, x, y, height: high } of own) {
        const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText(letter);
        pen.fillText(letter, x, y + (high - up - down) / 2 + up);
      }
      findGrains(own);
    }
    size = { width, height, density, grain };
    letters.scatter(points, [2, 2]);

    function findGrains(own) {
      const pixels = pen.getImageData(0, 0, paper.width, paper.height).data;
      const covered = (x, y) => {
        // The share of the grain that is ink: five looks, the middle one twice.
        let sum = 0;
        for (const [dx, dy, weight] of [[0, 0, 2], [-0.35, 0, 1], [0.35, 0, 1], [0, -0.35, 1], [0, 0.35, 1]]) {
          const column = Math.round((x + dx * grain) * sharp);
          const row = Math.round((y + dy * grain) * sharp);
          if (column >= 0 && row >= 0 && column < paper.width && row < paper.height) sum += pixels[(row * paper.width + column) * 4 + 3] * weight;
        }
        return sum / 6 / 255;
      };
      const down = grain * 0.87;
      for (const { x, y, width: wide, height: high, when } of own) {
        for (let row = Math.ceil(y / down); row * down < y + high; row++) {
          const shift = row % 2 ? 0.5 : 0;
          for (let column = Math.ceil(x / grain - shift); (column + shift) * grain < x + wide; column++) {
            const left = (column + shift) * grain;
            const share = covered(left, row * down);
            if (share > 0.3) points.push(left / width, (row * down) / height, when, share);
          }
        }
      }
    }
  }

  return {
    resize(screenSize) {
      const style = getComputedStyle(text);
      document.fonts.load(`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, text.textContent).then(() => fill({ ...screenSize }));
    },
    /** `come` and `gone` hold a number for each line: how much of it is written, and how much has blown away.
        `zoom` and `fade` are for the last line, from 0 to 1. */
    draw(values) {
      if (size && values.come[0] > 0.001 && values.fade < 1) letters.draw({ size: [size.width, size.height], density: size.density, grain: size.grain, middle, ...values, zoom: 1 + (most - 1) * values.zoom + values.fade * 0.2 });
    },
  };
}
