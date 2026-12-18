/* Calm music for each series, written for this site. Each piece is played once out of hearing, with its own room,
   and then loops without a seam: the echo that rings past the end is laid over the start.
   Daybreak: a felt piano at first light, slow broken chords over a soft pad.
   Noon: a lazy bossa in the shade, Rhodes and vibraphone, brushes and a shaker.
   Water Front: still water, a harp-like pluck rocking in its own echo over a wide pad.
   Night: late lo-fi jazz, Rhodes, upright bass and brushes, a little dust on the record. */

const RATE = 32000;
const TAIL = 5; // seconds of echo folded back into the start
const LOUD = 0.13; // the loudness every piece is brought to, as the mean of its square root
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (name) => 12 * (Number(name.at(-1)) + 1) + STEPS[name[0]] + ({ '#': 1, b: -1 }[name[1]] ?? 0);
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const notes = (text) => text.split(' ').map(midi);
const rand = (low, high) => low + Math.random() * (high - low);
/** Lets the page draw in between. A message, not a timer: browsers slow timers down in a tab out of sight. */
const pause = () => new Promise((resolve) => { const line = new MessageChannel(); line.port1.onmessage = resolve; line.port2.postMessage(0); });

/* ---------- the studio: a room, a few channels and the instruments ---------- */

const NOISE = new AudioBuffer({ length: RATE, sampleRate: RATE });
NOISE.getChannelData(0).forEach((_, n, samples) => { samples[n] = Math.random() * 2 - 1; });

/** Small helpers to make and set the parts of a sound. */
function makeParts(audio) {
  const node = (make, settings = {}) => {
    const item = make();
    Object.entries(settings).forEach(([name, value]) => {
      if (item[name] instanceof AudioParam) item[name].value = value; else item[name] = value;
    });
    return item;
  };
  const gain = (value = 0) => node(() => audio.createGain(), { gain: value });
  const filter = (type, frequency, Q = 0.7) => node(() => audio.createBiquadFilter(), { type, frequency, Q });
  const tone = (type, frequency, detune = 0) => node(() => audio.createOscillator(), { type, frequency, detune });
  const pan = (value) => node(() => audio.createStereoPanner(), { pan: value });
  return { node, gain, filter, tone, pan };
}

/** The instruments. Each plays one note at `at` into `into`, and is let go after `length` seconds. */
function makeInstruments(audio) {
  const { node, gain, filter, tone } = makeParts(audio);
  const noise = NOISE;
  /** Attack, a natural fall, and a release when the key is let go. */
  function shape(param, at, peak, attack, fall, end, release) {
    param.setValueAtTime(0, at);
    param.linearRampToValueAtTime(peak, at + attack);
    param.setTargetAtTime(0, at + attack, fall);
    if (end > at + attack) param.setTargetAtTime(0, end, release);
  }
  const play = (sources, at, stop) => sources.forEach((source) => { source.start(at); source.stop(stop); });

  const felt = audio.createPeriodicWave(new Float32Array(9), Float32Array.from([0, 1, 0.5, 0.28, 0.16, 0.09, 0.05, 0.03, 0.02]));

  const instruments = {
    /** A felt upright: two strings a few cents apart, dull from the start and duller as it rings. */
    piano(into, at, note, loud, length) {
      const f = hz(note);
      const amp = gain();
      const damp = filter('lowpass', Math.min(9000, f * 6 + 1400 * loud));
      damp.frequency.setTargetAtTime(f * 2 + 400, at, 0.6);
      const strings = [-4, 3].map((cents) => { const string = tone('sine', f, cents); string.setPeriodicWave(felt); string.connect(damp); return string; });
      damp.connect(amp).connect(into);
      shape(amp.gain, at, loud * 0.45, 0.006, 1.5 * 2 ** ((60 - note) / 24), at + length, 0.3);
      play(strings, at, at + length + 2);
    },
    /** A Rhodes: a sine that bends a sine, bright at the strike and mellow after. */
    rhodes(into, at, note, loud, length) {
      const f = hz(note);
      const carrier = tone('sine', f);
      const bend = tone('sine', f);
      const depth = gain(f * (0.8 + loud * 2) * Math.min(1, 2 ** ((62 - note) / 20)));
      depth.gain.setTargetAtTime(f * 0.18, at, 0.22);
      bend.connect(depth).connect(carrier.frequency);
      const amp = gain();
      carrier.connect(amp).connect(into);
      shape(amp.gain, at, loud * 0.42, 0.004, 2.2 * 2 ** ((60 - note) / 30), at + length, 0.16);
      play([carrier, bend], at, at + length + 1.2);
    },
    /** A vibraphone bar: the note and its fourth overtone, which goes first. */
    vibes(into, at, note, loud, length) {
      const f = hz(note);
      const bar = tone('sine', f);
      const ring = tone('sine', f * 4);
      const ringing = gain();
      shape(ringing.gain, at, 0.22, 0.002, 0.25, at + length, 0.2);
      ring.connect(ringing);
      const amp = gain();
      bar.connect(amp);
      ringing.connect(amp);
      amp.connect(into);
      shape(amp.gain, at, loud * 0.4, 0.003, 2.6, at + length, 0.35);
      play([bar, ring], at, at + length + 2);
    },
    /** A pad: three saws a breath apart, spread wide, slowly opening. */
    pad(into, at, note, loud, length) {
      const f = hz(note);
      const soft = filter('lowpass', 420, 0.6);
      soft.frequency.setTargetAtTime(1100, at, length / 3);
      const amp = gain();
      const saws = [[-9, -0.6], [0, 0], [9, 0.6]].map(([cents, pan]) => {
        const saw = tone('sawtooth', f, cents + rand(-2, 2));
        const place = node(() => audio.createStereoPanner(), { pan });
        saw.connect(place).connect(soft);
        return saw;
      });
      soft.connect(amp).connect(into);
      amp.gain.setValueAtTime(0, at);
      amp.gain.linearRampToValueAtTime(loud * 0.05, at + Math.min(2, length / 2));
      amp.gain.setTargetAtTime(0, at + length, 1.1);
      play(saws, at, at + length + 6);
    },
    /** A harp-like pluck: round, short, and left to the echo. */
    pluck(into, at, note, loud, length) {
      const f = hz(note);
      const body = tone('triangle', f);
      const air = tone('sine', f * 2);
      const half = gain(0.3);
      air.connect(half);
      const soft = filter('lowpass', 2600);
      body.connect(soft);
      half.connect(soft);
      const amp = gain();
      soft.connect(amp).connect(into);
      shape(amp.gain, at, loud * 0.5, 0.004, 0.5 * 2 ** ((60 - note) / 24), at + length, 0.3);
      play([body, air], at, at + length + 2);
    },
    /** An upright bass, plucked. */
    bass(into, at, note, loud, length) {
      const f = hz(note);
      const body = tone('sine', f);
      const edge = tone('triangle', f);
      const edgeLevel = gain(0.35);
      edge.connect(edgeLevel);
      const soft = filter('lowpass', 520);
      body.connect(soft);
      edgeLevel.connect(soft);
      const amp = gain();
      soft.connect(amp).connect(into);
      shape(amp.gain, at, loud * 0.6, 0.012, 0.9, at + length, 0.07);
      play([body, edge], at, at + length + 0.8);
    },
    kick(into, at, loud) {
      const drum = tone('sine', 120);
      drum.frequency.setValueAtTime(120, at);
      drum.frequency.exponentialRampToValueAtTime(46, at + 0.11);
      const amp = gain();
      drum.connect(amp).connect(into);
      shape(amp.gain, at, loud * 0.65, 0.003, 0.15, at, 0.1);
      play([drum], at, at + 0.9);
    },
    /** Noise through a filter: brushes, hats, a shaker. */
    hiss(into, at, loud, type, frequency, Q, attack, fall) {
      const source = audio.createBufferSource();
      source.buffer = noise;
      const band = filter(type, frequency, Q);
      const amp = gain();
      source.connect(band).connect(amp).connect(into);
      shape(amp.gain, at, loud, attack, fall, at, fall);
      source.start(at, rand(0, 0.5), fall * 8 + 0.05);
    },
    brush(into, at, loud) { instruments.hiss(into, at, loud * 0.28, 'bandpass', 2400, 0.5, 0.006, 0.1); },
    hat(into, at, loud) { instruments.hiss(into, at, loud * 0.12, 'highpass', 7200, 0.7, 0.002, 0.024); },
    shaker(into, at, loud) { instruments.hiss(into, at, loud * 0.11, 'bandpass', 5600, 1.1, 0.014, 0.035); },
    /** The cross-stick of a bossa. */
    rim(into, at, loud) {
      const knock = tone('triangle', 1700);
      const amp = gain();
      knock.connect(amp).connect(into);
      shape(amp.gain, at, loud * 0.16, 0.001, 0.012, at, 0.01);
      play([knock], at, at + 0.15);
      instruments.hiss(into, at, loud * 0.1, 'bandpass', 3200, 1, 0.001, 0.012);
    },
  };

  return instruments;
}
/** How long each instrument rings after it is let go, in seconds. */
const RINGS = { piano: 2, rhodes: 1.2, vibes: 2, pad: 6, pluck: 2, bass: 0.8, kick: 0.9, brush: 1, hat: 0.3, shaker: 0.4, rim: 0.2 };
/* A pitched note is sampled once, held this long; a shorter note is let go while it is mixed, at the speed of its release. */
const HELD = { piano: 6, rhodes: 2.5, vibes: 3, pad: 14, pluck: 0.6, bass: 1.6 };
const RELEASE = { piano: 0.3, rhodes: 0.16, vibes: 0.35, pad: 1.1, pluck: 0.3, bass: 0.07 };
/* The pad has nothing above a thousand hertz, so its long notes are sampled more coarsely and stretched when mixed. */
const COARSE = { pad: 11025 };

/** The desk while the piece is written: its channels are only described, and each gathers the notes played into it. */
function makeDesk() {
  const channels = [];
  const channel = (level, wet, pan = 0) => { const item = { level, wet, pan, notes: [] }; channels.push(item); return item; };
  return {
    channels,
    channel,
    /** A slow wobble of a channel's level: tremolo. */
    wobble(item, rate, depth) { item.wobble = [rate, depth]; },
    /** Two echoes that answer each other from left and right. */
    pingPong(level, wet, seconds, feedback) { const item = channel(level, wet); item.echo = [seconds, feedback]; return item; },
  };
}

/* The room, as in Freeverb: eight echoes that feed themselves and lose their highs, then four that smear them. */
const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const SMEARS = [556, 441, 341, 225];

/** The tail of the room for what was sent into it, `room` seconds long. One set of combs; left and right are smeared
    a little differently, which is enough to set them apart. */
async function reverb(input, room) {
  const scale = RATE / 44100;
  const feedback = 10 ** ((-3 * 0.034) / room); // each pass round a comb is this much quieter
  const damp = 0.32;
  const length = input.length;
  const combs = COMBS.map((size) => new Float32Array(Math.round(size * scale)));
  const at = new Int32Array(8);
  const low = new Float64Array(8);
  const tail = new Float32Array(length);
  for (let n = 0; n < length; n++) {
    const x = input[n] * 0.045;
    let sum = 0;
    for (let c = 0; c < 8; c++) {
      const line = combs[c];
      const i = at[c];
      const y = line[i];
      low[c] = y * (1 - damp) + low[c] * damp;
      line[i] = x + low[c] * feedback;
      at[c] = i + 1 === line.length ? 0 : i + 1;
      sum += y;
    }
    tail[n] = sum;
    if ((n & 262143) === 0) await pause();
  }
  const sides = [];
  for (const spread of [0, 23]) {
    const out = Float32Array.from(tail);
    for (const size of SMEARS) {
      const line = new Float32Array(Math.round((size + spread) * scale));
      let i = 0;
      for (let n = 0; n < length; n++) {
        const y = line[i];
        line[i] = out[n] + y * 0.5;
        out[n] = y - out[n];
        if (++i === line.length) i = 0;
      }
    }
    sides.push(out);
    await pause();
  }
  return sides;
}

/** The desk: each channel's track through its level, place, tremolo and echo, a share of it into the room, and the
    whole through a gentle top cut. */
async function mixDown({ room, bright }, channels, total) {
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const send = new Float32Array(total);
  for (const { level, wet, pan, wobble, echo, track } of channels) {
    const [inLeft, inRight] = track;
    const angle = ((pan + 1) * Math.PI) / 4; // equal power: the middle is as loud as either side
    const toLeft = Math.cos(angle) * Math.SQRT2;
    const toRight = Math.sin(angle) * Math.SQRT2;
    const swing = wobble ? (Math.PI * 2 * wobble[0]) / RATE : 0;
    const size = echo ? Math.round(echo[0] * RATE) : 0;
    const lineLeft = new Float32Array(size || 1);
    const lineRight = new Float32Array(size || 1);
    let at = 0;
    for (let n = 0; n < total; n++) {
      let a = inLeft[n] * toLeft;
      let b = inRight[n] * toRight;
      if (wobble) { const w = 1 + wobble[1] * Math.sin(swing * n); a *= w; b *= w; }
      if (size) { // two echoes that answer each other from left and right
        const fromLeft = lineLeft[at];
        const fromRight = lineRight[at];
        lineLeft[at] = (a + b) * 0.5 + fromRight * echo[1];
        lineRight[at] = fromLeft * echo[1];
        if (++at === size) at = 0;
        a += (fromLeft * 0.9 + fromRight * 0.25) * 0.5;
        b += (fromRight * 0.9 + fromLeft * 0.25) * 0.5;
      }
      left[n] += a * level;
      right[n] += b * level;
      send[n] += (a + b) * 0.5 * level * wet;
    }
    await pause();
  }
  const [wetLeft, wetRight] = await reverb(send, room);
  const cut = 1 - Math.exp((-Math.PI * 2 * bright) / RATE);
  for (const [dry, wetSide] of [[left, wetLeft], [right, wetRight]]) {
    let one = 0;
    let two = 0;
    for (let n = 0; n < total; n++) {
      one += (dry[n] + wetSide[n] - one) * cut;
      two += (one - two) * cut;
      dry[n] = two;
    }
  }
  return [left, right];
}

/* ---------- the pieces ---------- */

/* A chord is its root, its fifth and the notes between, as an open hand plays them. */
const chord = (root, fifth, middle) => ({ root: midi(root), fifth: midi(fifth), middle: notes(middle) });
/** "beat:note beat:note", one string a bar or a chord. */
const tune = (line) => (line ? line.split(' ').map((item) => { const [beat, name] = item.split(':'); return [Number(beat), midi(name)]; }) : []);

const PIECES = {
  daybreak: {
    tempo: 66, bars: 16, room: 3.4, bright: 7200,
    write({ write, desk }) {
      const piano = desk.channel(0.95, 0.42, -0.05);
      const pad = desk.channel(0.6, 0.7);
      const chords = [
        chord('D2', 'A2', 'F#3 A3 C#4 E4'), chord('B1', 'F#2', 'D3 F#3 A3 C#4'), chord('G1', 'D2', 'B2 D3 F#3 A3'), chord('A1', 'E2', 'D3 E3 G3 B3'),
        chord('G1', 'D2', 'B2 D3 F#3 C#4'), chord('F#1', 'C#2', 'A2 C#3 E3 A3'), chord('E1', 'B1', 'G2 B2 D3 F#3'), chord('A1', 'E2', 'C#3 E3 G3 B3'),
      ];
      const melody = ['2:A5 4:F#5 5:E5', '1:D5 2:F#5 4:C#5 6:B4', '2:B4 3:D5 4:A5', '2:E5 4:D5 6:B4', '1:F#5 2:A5 4:C#6 5:B5', '2:A5 4:E5 6:C#5', '1:B4 2:D5 4:F#5 6:E5', '2:G5 4:E5 5:C#5 6:A4'];
      chords.forEach(({ root, fifth, middle }, i) => {
        const start = i * 8; // two bars a chord, everything rings under the pedal until the next
        const ring = (beat) => 8 - beat + 0.3;
        write('piano', piano, start, [root], 0.5, ring(0));
        [[1, fifth, 0.26], [1.5, middle[0], 0.22], [2, middle[1], 0.2], [3, middle[2], 0.22], [4, fifth, 0.22], [5, middle[1], 0.19], [5.5, middle[2], 0.2], [6.5, middle[3], 0.2]]
          .forEach(([beat, note, loud]) => write('piano', piano, start + beat, [note], loud, ring(beat)));
        tune(melody[i]).forEach(([beat, note]) => write('piano', piano, start + beat, [note], 0.36, ring(beat)));
        write('pad', pad, start, [root + 12, ...middle], 0.55, 8);
      });
    },
  },
  noon: {
    tempo: 82, bars: 16, room: 1.8, bright: 8600,
    write({ write, desk }) {
      const keys = desk.channel(0.7, 0.3, -0.2);
      const vibes = desk.channel(0.62, 0.45, 0.25);
      const bass = desk.channel(0.85, 0.08);
      const kit = desk.channel(0.7, 0.18, 0.1);
      desk.wobble(vibes, 4.6, 0.18);
      const progression = [
        chord('C2', 'G2', 'E3 G3 B3 D4'), chord('C2', 'G2', 'E3 G3 B3 D4'), chord('D2', 'A2', 'F3 A3 C4 E4'), chord('G1', 'D2', 'F3 A3 B3 E4'),
        chord('E2', 'B2', 'G3 B3 D4 F#4'), chord('A1', 'E2', 'G3 Bb3 C#4 E4'), chord('D2', 'A2', 'F3 A3 C4 E4'), chord('G1', 'D2', 'F3 A3 C4 D4'),
      ];
      const melody = [
        '1:E5 1.5:G5 2.5:B5', '0:A5 2:G5', '1:F5 1.5:A5 2.5:C6', '0:B5 2:A5 3:E5', '1:G5 1.5:B5 2.5:D6', '0:C#6 2:Bb5 3:G5', '1:A5 2:F5 3:E5', '0:D5 2:C5',
        '0:G5 2:E5 3.5:D5', '1:E5 3:G5', '0.5:F5 1.5:E5 2:D5 3:A5', '1:G5', '0:B5 1.5:A5 2:G5', '1:E5 2.5:G5', '0:F5 1:E5 2:D5 3:C5', '0:D5',
      ];
      for (let bar = 0; bar < 16; bar++) {
        const { root, fifth, middle } = progression[bar % 8];
        const start = bar * 4;
        [[0, root, 1.4], [1.5, fifth, 0.45], [2, fifth, 1.4], [3.5, root, 0.45]].forEach(([beat, note, length]) => write('bass', bass, start + beat, [note], 0.5, length));
        (bar % 2 ? [1, 2.5] : [0, 1.5, 3]).forEach((beat) => {
          write('rhodes', keys, start + beat, middle, 0.2, 0.9);
          write('rim', kit, start + beat, null, 0.55);
        });
        [0, 1.5, 2, 3.5].forEach((beat) => write('kick', kit, start + beat, null, beat % 2 ? 0.32 : 0.48));
        for (let eighth = 0; eighth < 8; eighth++) write('shaker', kit, start + eighth / 2, null, eighth % 2 ? 0.62 : 0.36);
        tune(melody[bar]).forEach(([beat, note]) => write('vibes', vibes, start + beat, [note], 0.42, 1.5));
      }
    },
  },
  waterfront: {
    tempo: 72, bars: 16, room: 4.6, bright: 6600,
    write({ write, desk }) {
      const pad = desk.channel(0.62, 0.75);
      const harp = desk.pingPong(0.62, 0.42, 60 / 72 * 0.75, 0.42);
      const bells = desk.channel(0.42, 0.85, 0.3);
      const chords = [
        chord('Eb2', 'Bb2', 'G3 Bb3 D4 F4'), chord('C2', 'G2', 'Eb3 G3 Bb3 F4'), chord('Ab1', 'Eb2', 'C3 Eb3 G3 Bb3'), chord('Bb1', 'F2', 'Eb3 F3 Ab3 C4'),
      ];
      const high = [[[2, 'D6'], [10, 'Bb5']], [[2, 'G5'], [10, 'F5']], [[2, 'C6'], [10, 'Eb6']], [[2, 'F5'], [10, 'C6']]];
      const rocking = [0, 2, 1, 3, 2, 4, 3, 1];
      chords.forEach(({ root, fifth, middle }, i) => {
        const start = i * 16; // four bars a chord
        write('pad', pad, start, [root, root + 12, fifth + 12, ...middle], 0.6, 16);
        const tones = [fifth + 12, ...middle.map((note) => note + 12)];
        for (let eighth = 0; eighth < 32; eighth++) {
          if ((i * 32 + eighth) % 7 === 6) continue; // a breath now and then
          const swell = 0.2 + 0.12 * Math.sin((eighth / 32) * Math.PI * 2 - Math.PI / 2);
          write('pluck', harp, start + eighth / 2, [tones[rocking[eighth % 8]]], swell, 0.5);
        }
        high[i].forEach(([beat, name]) => write('vibes', bells, start + beat, [midi(name)], 0.32, 4));
      });
    },
  },
  night: {
    tempo: 70, bars: 16, room: 2.2, bright: 5600, swing: 0.62, dust: true,
    write({ write, desk }) {
      const keys = desk.channel(0.78, 0.34, -0.1);
      const bass = desk.channel(0.9, 0.06);
      const kit = desk.channel(0.62, 0.16, 0.08);
      const lead = desk.channel(0.6, 0.5, 0.15);
      desk.wobble(keys, 3.2, 0.12);
      const progression = [chord('D2', 'A2', 'F3 A3 C4 E4'), chord('G1', 'D2', 'F3 A3 B3 E4'), chord('C2', 'G2', 'E3 G3 B3 D4'), chord('A1', 'E2', 'G3 C#4 F4')];
      const melody = [
        '', '2.5:A5 3:G5', '', '0:E5', '', '2:C6 2.5:B5 3:A5', '', '1:G5',
        '0.5:E5 1:F5 2:A5', '0:B5 1.5:A5', '1:G5 2:E5 3.5:D5', '0:C#5 2:E5', '0.5:A5 1.5:C6', '0:B5 2:F5', '1:E5 1.5:G5 2:B5 3:D6', '0:C#6 2:A5',
      ];
      for (let bar = 0; bar < 16; bar++) {
        const { root, fifth, middle } = progression[bar % 4];
        const next = progression[(bar + 1) % 4].root;
        const start = bar * 4;
        write('rhodes', keys, start, middle, 0.3, 2.4);
        write('rhodes', keys, start + 2.5, middle, 0.17, 1.3);
        [[0, root, 1.5, 0.55], [2, fifth, 1, 0.42], [3.5, next + (next > root ? -1 : 1), 0.45, 0.36]].forEach(([beat, note, length, loud]) => write('bass', bass, start + beat, [note], loud, length));
        [[0, 0.62], [2.5, 0.44]].forEach(([beat, loud]) => write('kick', kit, start + beat, null, loud));
        [1, 3].forEach((beat) => write('brush', kit, start + beat, null, 0.6));
        for (let eighth = 0; eighth < 8; eighth++) write('hat', kit, start + eighth / 2, null, eighth % 2 ? 0.4 : 0.7);
        tune(melody[bar]).forEach(([beat, note]) => write('rhodes', lead, start + beat, [note], 0.3, 1.2));
      }
    },
  },
};

/* ---------- playing it once ---------- */

const Engine = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const PLAYED = 0.5; // every note is sampled at this loudness and scaled to its own

/** One note, played alone and kept: a piece strikes the same few notes again and again. */
const samples = new Map();
async function sample(name, note) {
  const key = `${name} ${note}`;
  const seconds = HELD[name] ?? 0;
  if (!samples.has(key)) {
    samples.set(key, (async () => {
      const rate = COARSE[name] ?? RATE;
      const audio = new Engine(2, Math.ceil((seconds + RINGS[name]) * rate), rate);
      const instrument = makeInstruments(audio)[name];
      if (note === null) instrument(audio.destination, 0, PLAYED); else instrument(audio.destination, 0, note, PLAYED, seconds);
      const done = await audio.startRendering();
      return { sides: [done.getChannelData(0), done.getChannelData(1)], step: rate / RATE };
    })());
  }
  return samples.get(key);
}

async function record(series) {
  const piece = PIECES[series] ?? PIECES.night;
  const beat = 60 / piece.tempo;
  const swing = piece.swing ?? 0.5;
  const length = Math.round(piece.bars * 4 * beat * RATE);
  const total = length + TAIL * RATE;
  const desk = makeDesk();
  /** Where a beat falls: the off-beats of a swung piece come a little late. A player is never quite on the grid. */
  const when = (beats) => {
    const whole = Math.floor(beats);
    const part = beats - whole;
    return Math.max(0, (whole + (Math.abs(part - 0.5) < 0.01 ? swing : part)) * beat + rand(-0.006, 0.008));
  };
  function write(name, into, beats, played, loud, lengthInBeats = 0) {
    const at = when(beats);
    const seconds = Math.round(lengthInBeats * beat * 10) / 10;
    if (!played) { into.notes.push([name, null, seconds, at, loud * rand(0.85, 1.08)]); return; }
    played.forEach((note, i) => into.notes.push([name, note, seconds, at + i * rand(0.004, 0.012), loud * rand(0.88, 1.06)]));
  }
  piece.write({ write, desk });

  // Each channel's notes, laid on its own track.
  let worked = performance.now();
  for (const item of desk.channels) {
    item.track = [new Float32Array(total), new Float32Array(total)];
    const sides = item.track;
    for (const [name, note, seconds, at, loud] of item.notes) {
      const sound = await sample(name, note);
      const start = Math.round(at * RATE);
      const scale = loud / PLAYED;
      const release = RELEASE[name];
      const held = release && seconds < HELD[name] ? Math.round(seconds * RATE) : Infinity;
      const fade = release ? Math.exp(-1 / (release * RATE)) : 1;
      const { sides: from, step } = sound;
      const end = Math.min(Math.floor((from[0].length - 1) / step), total - start, held + (release ?? 0) * RATE * 7);
      for (let side = 0; side < 2; side++) {
        const source = from[side];
        const into = sides[side];
        let level = scale;
        for (let n = 0; n < end; n++) {
          if (n > held) level *= fade;
          if (step === 1) { into[start + n] += source[n] * level; continue; }
          const spot = n * step;
          const i = spot | 0;
          into[start + n] += (source[i] + (source[i + 1] - source[i]) * (spot - i)) * level;
        }
      }
      if (performance.now() - worked > 16) { await pause(); worked = performance.now(); }
    }
  }
  const played = await mixDown(piece, desk.channels, total);

  const finished = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: RATE });
  let sum = 0;
  for (let side = 0; side < 2; side++) {
    const all = played[side];
    const out = all.slice(0, length);
    for (let n = 0; n < TAIL * RATE; n++) out[n] += all[length + n]; // the end rings on into the start
    if (piece.dust) {
      for (let i = 0; i < (length / RATE) * 6; i++) {
        const at = Math.floor(Math.random() * (length - 60));
        const loud = 0.006 + 0.04 * Math.random() ** 5;
        for (let n = 0; n < 40; n++) out[at + n] += (Math.random() * 2 - 1) * Math.exp(-n / 6) * loud;
      }
    }
    for (let n = 0; n < length; n++) sum += out[n] * out[n];
    finished.copyToChannel(out, side);
  }
  const scale = LOUD / Math.sqrt(sum / (length * 2) || 1);
  for (let side = 0; side < 2; side++) {
    const out = finished.getChannelData(side);
    for (let n = 0; n < length; n++) out[n] = Math.tanh(out[n] * scale * 1.2) / 1.2; // a soft ceiling, never a hard one
  }
  return finished;
}

const records = new Map();
/** The finished piece of a series, played once and then kept. */
export function makeMusic(series) {
  if (!records.has(series)) records.set(series, record(series));
  return records.get(series);
}
