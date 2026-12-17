/* What each gallery's weather sounds like: rain, a fire, a hot noon, a desert night. All of it is made in the browser.
   Each layer has a loudness for every level of the vial, so a drizzle patters and a downpour roars. */
import { between, makeLoop, makeNoise, playLoop, sway } from './noise.js';
import { loudness } from './sound.js';

const TAU = Math.PI * 2;
const SOFT = { rate: 22050 };

/** Drops that land close by: short, falling blips, most of them faint. */
function drops(audio) {
  const loop = makeLoop(audio, 8, SOFT);
  for (let i = 0; i < 560; i++) {
    const pitch = between(1100, 4600);
    const fade = between(0.003, 0.012);
    const loud = 0.05 + 0.5 * Math.random() ** 5;
    loop.add(between(0, 8), fade * 6, between(-0.9, 0.9), (t) => Math.sin(TAU * pitch * t * (1 - t * 9)) * Math.exp(-t / fade) * Math.min(1, t * 2400) * loud);
  }
  return loop.buffer;
}
/** Wood that snaps: dry clicks, in clusters, and now and then a pop with some body. */
function crackle(audio) {
  const loop = makeLoop(audio, 12);
  const snap = (at, place, loud) => {
    const fade = between(0.0006, 0.004);
    loop.add(at, fade * 7, place, (t) => (Math.random() * 2 - 1) * Math.exp(-t / fade) * loud);
  };
  for (let i = 0; i < 110; i++) snap(between(0, 12), between(-0.8, 0.8), between(0.06, 0.24));
  for (let i = 0; i < 22; i++) {
    const at = between(0, 12);
    const place = between(-0.7, 0.7);
    const count = Math.round(between(3, 11));
    for (let n = 0; n < count; n++) snap(at + Math.random() ** 2 * 0.34, place, between(0.14, 0.6));
  }
  for (let i = 0; i < 9; i++) {
    const at = between(0, 12);
    const place = between(-0.5, 0.5);
    const pitch = between(240, 420);
    snap(at, place, 0.9);
    loop.add(at, 0.06, place, (t) => Math.sin(TAU * pitch * t) * Math.exp(-t / 0.011) * 0.6);
  }
  return loop.buffer;
}
/** Birds some way off, each with a short phrase and a faint echo. */
function birds(audio) {
  const loop = makeLoop(audio, 22, SOFT);
  for (let bird = 0; bird < 9; bird++) {
    const at = bird * 2.4 + between(0, 1.2);
    const place = between(-0.9, 0.9);
    const pitch = between(2300, 3900);
    const loud = between(0.12, 0.34);
    const lasts = between(0.06, 0.15);
    const bend = between(-900, 900);
    const count = Math.round(between(2, 6));
    for (let n = 0; n < count; n++) {
      const start = at + n * (lasts + between(0.04, 0.07));
      const rise = pitch + (n % 2) * between(120, 420);
      const call = (t) => Math.sin(TAU * (rise * t + (bend * t * t) / (2 * lasts) + 6 * Math.sin(TAU * 26 * t) / 26)) * Math.sin((Math.PI * t) / lasts) ** 1.4;
      loop.add(start, lasts, place, (t) => call(t) * loud);
      loop.add(start + 0.13, lasts, -place * 0.5, (t) => call(t) * loud * 0.2);
    }
  }
  return loop.buffer;
}
/** The shimmer of insects in the heat. */
function cicadas(audio) {
  const loop = makeLoop(audio, 5, SOFT);
  for (const [pitch, place, beat, swell] of [[4300, -0.6, 31, 1], [4720, 0.5, 34, 2], [5150, 0.1, 28, 1]]) {
    loop.add(0, 5, place, (t) => Math.sin(TAU * pitch * t + 1.6 * Math.sin(TAU * 90 * t)) * (0.5 + 0.5 * Math.sin(TAU * beat * t)) ** 2 * (0.55 + 0.45 * Math.sin((TAU * swell * t) / 5)) * 0.3);
  }
  return loop.buffer;
}
/** Crickets: three quick pulses, a rest, and again. */
function crickets(audio) {
  const loop = makeLoop(audio, 12, SOFT);
  for (const [pitch, place, every, loud] of [[4150, -0.7, 0.75, 0.4], [4620, 0.6, 1, 0.26], [3880, 0.1, 1.5, 0.16]]) {
    for (let at = 0; at < 12; at += every) {
      const late = between(0, 0.05);
      for (let n = 0; n < 3; n++) loop.add(at + late + n * 0.042, 0.03, place, (t) => Math.sin(TAU * pitch * t) * Math.sin((Math.PI * t) / 0.03) * loud);
    }
  }
  return loop.buffer;
}

/* Each layer: what plays (the noise, unless it makes its own), its filters, its loudness at a level from 0 to 1, and for some the pitch of the last filter. */
const WEATHER = {
  water: [
    { filters: [['highpass', 420], ['lowpass', 3000]], loud: (l) => 0.2 + 0.5 * l, bright: (l) => 1600 + 6400 * l },
    { make: drops, filters: [['highpass', 700]], loud: (l) => 0.5 + 0.3 * l },
    { filters: [['bandpass', 260, 0.5]], loud: (l) => 1.1 * l * l },
  ],
  lava: [
    { filters: [['bandpass', 240, 0.6]], loud: (l) => 0.3 + 0.9 * l, sways: [[0.41, 0.16], [1.7, 0.22]] },
    { filters: [['highpass', 500], ['lowpass', 1800]], loud: (l) => 0.06 + 0.2 * l, sways: [[0.7, 0.2], [2.9, 0.3]] },
    { make: crackle, filters: [['highpass', 480]], loud: (l) => 0.5 + 0.7 * l },
  ],
  sun: [
    { filters: [['highpass', 260], ['lowpass', 1300]], loud: (l) => 0.2 + 0.24 * l, sways: [[9, 0.34], [5.3, 0.2]] },
    { make: birds, filters: [['highpass', 900]], loud: () => 0.7 },
    { make: cicadas, filters: [['bandpass', 4700, 0.8]], loud: (l) => 0.5 * l * l },
  ],
  sand: [
    { filters: [['bandpass', 420, 3]], loud: (l) => 0.5 + 1.2 * l, sways: [[11, 0.4]], drift: [13, 170] },
    { filters: [['bandpass', 820, 7]], loud: (l) => 1.5 * l, sways: [[7.3, 0.6]], drift: [9, 260] },
    { filters: [['highpass', 3800]], loud: (l) => 0.3 * l, sways: [[11, 0.6]] },
    { make: crickets, filters: [], loud: () => 0.22 },
  ],
};
// Brings the four to the same loudness.
const TRIM = { water: 0.5, lava: 0.5, sun: 0.75, sand: 0.5 };

const LOUDEST = 3; // the knob all the way up

export function createWeatherSound(audio, out, material) {
  const volume = audio.createGain();
  volume.gain.value = 0;
  volume.connect(out);
  const noise = makeNoise(audio);
  const playing = [];
  let level = 0;
  function tune({ player, loud, bright }) {
    const now = audio.currentTime;
    player.gain.gain.setTargetAtTime(loud(level), now, 0.2);
    if (bright) player.filters.at(-1).frequency.setTargetAtTime(bright(level), now, 0.3);
  }
  function add(layer) {
    const player = playLoop(audio, volume, layer.make?.(audio) ?? noise, layer.filters);
    if (layer.sways) { // gusts and flickers, as a share of the layer's own loudness
      const gust = audio.createGain();
      player.gain.disconnect();
      player.gain.connect(gust).connect(volume);
      layer.sways.forEach(([period, depth]) => sway(audio, gust.gain, period, depth));
    }
    if (layer.drift) sway(audio, player.filters.at(-1).frequency, ...layer.drift);
    playing.push({ ...layer, player });
    tune(playing.at(-1));
  }
  // One layer at a time, so the page keeps moving while they are made.
  const ready = WEATHER[material].reduce((before, layer) => before.then(() => new Promise((resolve) => {
    setTimeout(() => { add(layer); resolve(); });
  })), Promise.resolve());
  return {
    ready,
    /** The volume knob: more is louder, and also heavier. `share` is 0 out of hearing. */
    setVolume(value, share = 1) { this.set(loudness(value) * LOUDEST * share, 0.4 + value * 0.6); },
    /** `loud` is the volume of the whole, `next` how much weather there is. */
    set(loud, next) {
      level = next;
      volume.gain.setTargetAtTime(loud * TRIM[material], audio.currentTime, 0.12);
      playing.forEach(tune);
    },
  };
}
