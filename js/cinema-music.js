/* The picture house piano: a short piece written for this site, in the manner of silent film accompaniment. The left
   hand goes "bum, ba-dum", the right hand plays the tune. It is played once out of hearing, on a slightly untuned
   upright, recorded on a worn disc, and then loops. */
import { between } from './noise.js';

const BEAT = 60 / 132; // seconds
const SWING = 2 / 3; // where in the beat the second, short note falls
const RATE = 22050; // an old record needs no more
const OVERTONES = [1, 0.62, 0.4, 0.3, 0.16, 0.12, 0.05, 0.06];
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (name) => 12 * (Number(name.at(-1)) + 1) + STEPS[name[0]] + (name[1] === '#' ? 1 : 0);

// Bass note, the fifth under beat three, and the chord between them.
const CHORDS = {
  C: ['C3', 'G2', 'C4 E4 G4'], A7: ['A2', 'E3', 'C#4 E4 G4'], D7: ['D3', 'A2', 'C4 D4 F#4'], G7: ['G2', 'D3', 'B3 D4 F4'],
  Am: ['A2', 'E3', 'A3 C4 E4'], E7: ['E2', 'B2', 'G#3 B3 D4'], Dm: ['D3', 'A2', 'A3 D4 F4'],
};
/* One line is one bar: its chord, then eight short notes. A dot holds the note before it, a dash is silence. */
const OPENING = `
C  E5 D#5 E5 G5 . E5 C5 .
C  E5 D#5 E5 C6 . G5 . .
A7 E5 D#5 E5 A5 . G5 E5 .
A7 C#5 E5 G5 . E5 C#5 A4 .
D7 D5 C#5 D5 F#5 . A5 F#5 .
G7 F5 E5 D5 B4 . G4 B4 D5`;
const TURN = `
C  C5 . E5 G5 C6 . . -
G7 B5 . G5 F5 D5 . . -`;
const CLOSE = `
C  C5 E5 G5 E5 C6 . . -
C  C6 - G5 - C5 . . -`;
const SHADOWS = `
Am A4 . C5 . E5 . . E5
Am D5 C5 B4 C5 A4 . . -
E7 G#4 . B4 . D5 . . D5
E7 C5 B4 A#4 B4 G#4 . . -
Dm F5 . E5 D5 . A4 D5 F5
Am E5 . D5 C5 . A4 C5 E5
D7 F#5 . A5 F#5 D5 . C5 .
G7 B4 D5 F5 D5 G5 . . -`;
const BARS = (OPENING + TURN + OPENING + CLOSE + SHADOWS + OPENING + CLOSE).trim().split('\n').map((line) => line.trim().split(/\s+/));

/** Every key that is struck: [time, pitch, loudness, how long it rings]. */
function score() {
  const keys = [];
  BARS.forEach(([chord, ...tune], bar) => {
    const at = (eighth) => (bar * 4 + Math.floor(eighth / 2) + (eighth % 2) * SWING) * BEAT;
    const [low, fifth, names] = CHORDS[chord];
    const middle = names.split(' ').map(pitch);
    [[0, low], [4, fifth]].forEach(([eighth, name]) => {
      keys.push([at(eighth), pitch(name), 0.6, 0.9], [at(eighth), pitch(name) - 12, 0.34, 0.8]); // bum
      middle.slice(0, 2).forEach((note) => keys.push([at(eighth + 1), note, 0.13, 0.16])); // ba
      middle.forEach((note) => keys.push([at(eighth + 2), note, 0.25, 0.3])); // dum
    });
    tune.forEach((name, eighth) => {
      if (name === '.' || name === '-') return;
      let end = eighth + 1;
      while (tune[end] === '.') end++;
      const rings = (end >= 8 ? (bar + 1) * 4 * BEAT : at(end)) - at(eighth) + 0.12;
      const loud = eighth % 4 === 0 ? 0.52 : 0.42;
      keys.push([at(eighth), pitch(name), loud, rings], [at(eighth), pitch(name) - 12, loud * 0.36, rings]);
    });
  });
  return keys;
}

/** One key of an old upright: two strings that are not quite together, and the knock of the hammer. Each overtone is
    a little sharp, as on real strings, and dies sooner than the one below it. */
function strike(note) {
  const tone = 440 * 2 ** ((note - 69) / 12);
  const rings = 0.95 * 2 ** ((60 - note) / 26);
  const samples = new Float32Array(Math.round(RATE * 1.7));
  OVERTONES.forEach((share, i) => {
    const order = i + 1;
    for (const untuned of [-7, 6]) {
      const turn = (Math.PI * 2 * tone * order * Math.sqrt(1 + 0.0004 * order * order) * 2 ** (untuned / 1200)) / RATE;
      if (turn > Math.PI * 0.9) continue;
      // Each turn of this pair is the next sample of a sine that fades: quicker than working out every sine.
      const fade = Math.exp(-(1 + 0.4 * i) / (rings * RATE));
      const next = 2 * fade * Math.cos(turn);
      const back = fade * fade;
      let before = 0;
      let now = Math.sin(turn) * fade * share;
      for (let n = 0; n < samples.length; n++) {
        samples[n] += now;
        [before, now] = [now, next * now - back * before];
      }
    }
  });
  for (let n = 0; n < samples.length; n++) {
    const t = n / RATE;
    samples[n] = (samples[n] * (0.45 + 0.55 * Math.exp(-t / 0.09)) + (Math.random() - 0.5) * 0.5 * Math.exp(-t / 0.004)) * Math.min(1, t / 0.002);
  }
  return samples;
}
const pause = () => new Promise((resolve) => { setTimeout(resolve); }); // lets the page draw in between

async function play() {
  const length = Math.round(BARS.length * 4 * BEAT * RATE);
  const Engine = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const audio = new Engine(1, length + RATE, RATE);
  const piano = audio.createBuffer(1, length + RATE, RATE);
  const samples = piano.getChannelData(0);
  const keys = new Map();
  let worked = performance.now();
  for (const [time, note, loud, rings] of score()) {
    if (!keys.has(note)) keys.set(note, strike(note));
    const key = keys.get(note);
    const start = Math.round(Math.max(0, time + between(-0.005, 0.007)) * RATE);
    const force = loud * between(0.88, 1.08) * 0.3;
    const held = Math.round(rings * RATE);
    const end = Math.min(key.length, held + RATE * 0.2);
    for (let n = 0; n < end; n++) {
      const damped = n < held ? 1 : Math.exp(-(n - held) / (RATE * 0.035));
      samples[(start + n) % length] += key[n] * force * damped; // what rings past the end runs into the start
    }
    if (performance.now() - worked > 8) { await pause(); worked = performance.now(); }
  }
  samples.copyWithin(length, 0, RATE); // a second more, so the horn is already sounding where the loop closes

  // The horn of a gramophone: no depth, no air, and a nasal middle.
  const filter = (type, frequency, q = 0.7, gain = 0) => {
    const node = audio.createBiquadFilter();
    Object.entries({ frequency, Q: q, gain }).forEach(([name, value]) => { node[name].value = value; });
    node.type = type;
    return node;
  };
  const worn = audio.createWaveShaper();
  worn.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 1.8) / 1.8);
  const source = audio.createBufferSource();
  source.buffer = piano;
  source.connect(filter('highpass', 190)).connect(filter('peaking', 1150, 0.9, 5)).connect(filter('lowpass', 3700)).connect(worn).connect(audio.destination);
  source.start();
  const played = (await audio.startRendering()).getChannelData(0);

  const finished = audio.createBuffer(1, length, RATE);
  const groove = finished.getChannelData(0);
  groove.set(played.subarray(0, length));
  groove.set(played.subarray(length, length + RATE / 10)); // the true start, with the end still ringing
  // Dust.
  for (let i = 0; i < length; i++) groove[i] += (Math.random() - 0.5) * 0.006;
  for (let i = 0; i < (length / RATE) * 9; i++) {
    const at = Math.floor(Math.random() * (length - 60));
    const loud = 0.015 + 0.1 * Math.random() ** 6;
    for (let n = 0; n < 40; n++) groove[at + n] += (Math.random() * 2 - 1) * Math.exp(-n / 7) * loud;
  }
  return finished;
}

let record;
/** The finished piece, played once and then kept. */
export const makeMusic = () => (record ??= play());
