/* Raw material for the sounds. Every buffer is a loop: single sounds that run past its end carry on at its start. */
export const between = (min, max) => min + Math.random() * (max - min);

/** `rate` can be lower than the browser's own for a sound without very high tones: half the work. */
export function makeLoop(audio, seconds, { channels = 2, rate = audio.sampleRate } = {}) {
  const buffer = audio.createBuffer(channels, Math.round(rate * seconds), rate);
  const sides = Array.from({ length: channels }, (_, i) => buffer.getChannelData(i));
  const { length } = sides[0];
  return {
    buffer, seconds,
    /** Adds a short sound at `start` seconds: `wave(t)` for `lasts` seconds, from the left (-1) to the right (1). */
    add(start, lasts, place, wave) {
      const first = Math.floor(start * rate);
      const count = Math.floor(lasts * rate);
      const loud = sides.length === 1 ? [1] : [Math.sqrt((1 - place) / 2), Math.sqrt((1 + place) / 2)];
      for (let i = 0; i < count; i++) {
        const value = wave(i / rate);
        sides.forEach((side, s) => { side[(first + i) % length] += value * loud[s]; });
      }
    },
  };
}

/** Even, natural noise (pink), different in each ear. Its end is blended into its start. */
export function makeNoise(audio, seconds = 10) {
  const { buffer } = makeLoop(audio, seconds);
  const blend = Math.round(audio.sampleRate * 0.5);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    const { length } = samples;
    let a = 0;
    let b = 0;
    let c = 0;
    for (let i = 0; i < length + blend; i++) {
      const white = Math.random() * 2 - 1;
      a = 0.99765 * a + white * 0.099046;
      b = 0.963 * b + white * 0.2965164;
      c = 0.57 * c + white * 1.0526913;
      const value = (a + b + c + white * 0.1848) * 0.18;
      if (i < length) samples[i] = value;
      else {
        const t = (i - length) / blend;
        samples[i - length] = samples[i - length] * Math.sqrt(t) + value * Math.sqrt(1 - t);
      }
    }
  }
  return buffer;
}

/** A looping player through a chain of filters, [type, frequency, q], into its own volume. */
export function playLoop(audio, out, buffer, filters = []) {
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  let last = source;
  const chain = filters.map(([type, frequency, q = 0.7]) => {
    const filter = audio.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    last = last.connect(filter);
    return filter;
  });
  const gain = audio.createGain();
  gain.gain.value = 0;
  last.connect(gain).connect(out);
  source.start(0, Math.random() * buffer.duration);
  return { source, filters: chain, gain };
}

/** Lets a value drift up and down by `depth`, once in `period` seconds. */
export function sway(audio, param, period, depth) {
  const wave = audio.createOscillator();
  const amount = audio.createGain();
  wave.frequency.value = 1 / period;
  amount.gain.value = depth;
  wave.connect(amount).connect(param);
  wave.start();
}
