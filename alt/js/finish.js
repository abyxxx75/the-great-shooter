/* From light to a picture on the screen: edges smoothed, a wide soft glow, rays from the sun, and fine grain. */
import { M } from './gl.js';
import * as S from './shaders.js';

const STEPS = 5; // the glow starts at a quarter of the size: softer light needs no more

export function createFinish(engine, canvas, cloth) {
  const { gl } = engine;
  const wide = !!gl.getExtension('EXT_color_buffer_float');
  const format = wide ? gl.R11F_G11F_B10F : gl.RGBA16F;
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const stage = engine.target({ samples, depth: true, format });
  const flat = engine.target({ format });
  const mirror = engine.target({ depth: true, format });
  const steps = Array.from({ length: STEPS }, () => engine.target({ format }));
  const down = engine.program('down', ...S.DOWN);
  const up = engine.program('up', ...S.UP);
  const finish = engine.program('finish', ...S.FINISH);
  let crisp = 1; // off where every point of the screen has its own: there it would add work and nothing to see
  return {
    stage, mirror, flat, format, samples,
    resize(width, height) {
      stage.resize(width, height);
      crisp = width < innerWidth * (devicePixelRatio || 1) * 0.96 ? 1 : 0;
      flat.resize(width, height);
      mirror.resize(width * 0.45, height * 0.45);
      steps.forEach((step, i) => step.resize(width / 2 ** (i + 2), height / 2 ** (i + 2)));
      if (canvas.width !== stage.width || canvas.height !== stage.height) { canvas.width = stage.width; canvas.height = stage.height; }
    },
    /** The picture without its rough edges, and its glow in five ever softer steps. */
    glow() {
      engine.copy(stage, flat);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      let from = flat;
      steps.forEach((step, i) => {
        step.open(false);
        down.use({ from, step_: [(i ? 1 : 1.5) / from.width, (i ? 1 : 1.5) / from.height], first: i ? 0 : 1 });
        engine.cover();
        from = step;
      });
      gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, 0.62);
      for (let i = STEPS - 2; i >= 0; i--) {
        steps[i].open(false);
        up.use({ from: steps[i + 1], step_: [0.5 / steps[i + 1].width, 0.5 / steps[i + 1].height] });
        engine.cover();
      }
      gl.disable(gl.BLEND);
    },
    show(values) {
      this.glow();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const aspect = canvas.width / canvas.height;
      finish.use({ picture: flat, halo: steps[0], blurred: steps[0], cloth, ratio: aspect > 1 ? [aspect, 1] : [1, 1 / aspect], crisp, ...values });
      engine.cover();
    },
  };
}
/** Where a direction is on the screen, from 0 to 1. Null behind the viewer. */
export function spotOf(view, place) {
  const [x, y, , w] = M.point(view.matrix, place);
  return w > 0 ? [x * 0.5 + 0.5, y * 0.5 + 0.5] : null;
}
