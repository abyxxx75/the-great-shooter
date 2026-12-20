/* The projector room: the motor hums, the film clatters as fast as it runs, and the record of the series plays.
   A gallery has only the record. */
import { makeMusic } from './cinema-music.js';
import { between, makeLoop, makeNoise, playLoop, sway } from './noise.js';

const TAU = Math.PI * 2;
const FRAMES = 16; // a second, as in silent film: one pull of the claw for each
const MUSIC = 0.6;
const CLATTER = 0.26; // the film stays under the music, a texture rather than a beat
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** The claw catches a hole, pulls the film down, and lets go: tick, tock, sixteen times a second. */
function clatter(audio) {
  const loop = makeLoop(audio, 2, { rate: 22050 });
  const strike = (at, loud, tones) => {
    const shift = between(0.97, 1.03);
    loop.add(Math.max(0, at), 0.05, between(-0.15, 0.15), (t) => {
      let value = (Math.random() * 2 - 1) * Math.exp(-t / 0.0016) * 0.7;
      for (const [pitch, fade, share] of tones) value += Math.sin(TAU * pitch * shift * t) * Math.exp(-t / fade) * share;
      return value * loud;
    });
  };
  for (let frame = 0; frame < FRAMES * 2; frame++) {
    const at = frame / FRAMES + between(-0.0016, 0.0016);
    const uneven = frame % 4 === 0 ? 1.15 : 1; // one tooth is a little worn
    strike(at, between(0.5, 0.6) * uneven, [[1750, 0.005, 0.6], [2900, 0.003, 0.4], [230, 0.013, 0.7]]);
    strike(at + 0.46 / FRAMES, between(0.24, 0.32), [[1280, 0.005, 0.6], [2300, 0.003, 0.3], [160, 0.01, 0.5]]);
  }
  return loop.buffer;
}
function motor(audio) {
  const loop = makeLoop(audio, 2, { channels: 1, rate: 22050 });
  loop.add(0, 2, 0, (t) => Math.sin(TAU * 120 * t) * 0.3 + Math.sin(TAU * 240 * t) * 0.24 + Math.sin(TAU * 360 * t + 1) * 0.12 + Math.sin(TAU * 480 * t) * 0.06);
  return loop.buffer;
}

const begun = new Map(); // when each piece began, and in which engine
/** From the start, or where it was if only the engine is new (js/sound.js). */
function placeOf(series, audio, seconds) {
  const now = performance.now() / 1000;
  const before = begun.get(series);
  const place = before && before.audio !== audio ? (now - before.at) % seconds : 0;
  begun.set(series, { audio, at: now - place });
  return place;
}

export function createRecord(audio, out) {
  let on = false;
  let heard = 0;
  let series = null;
  let music = null;
  async function startMusic() {
    const wanted = series;
    const piece = await makeMusic(wanted);
    if (!on || music || wanted !== series) return;
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = piece;
    source.loop = true;
    sway(audio, source.playbackRate, 2.6, 0.0012); // a record is never quite round
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(MUSIC * heard, audio.currentTime, 0.6); // it comes in softly
    source.connect(gain).connect(out);
    source.start(0, placeOf(wanted, audio, piece.duration));
    music = { source, gain };
  }
  function stopMusic(slowly) {
    if (!music) return;
    const { source, gain } = music;
    music = null;
    const now = audio.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, slowly ? 0.7 : 0.2);
    source.stop(now + (slowly ? 4 : 2));
  }
  return {
    /** `playing` keeps the record turning while it is out of hearing. */
    set(loud, playing = loud > 0) {
      heard = loud;
      if (playing && !on) { on = true; startMusic(); }
      if (!playing && on) { on = false; stopMusic(false); }
      music?.gain.gain.setTargetAtTime(MUSIC * loud, audio.currentTime, 0.08);
    },
    /** Each series has its own piece: the one playing fades out while the next fades in. */
    choose(next) {
      if (next === series) return;
      series = next;
      stopMusic(true);
      if (on) startMusic();
    },
  };
}

/** `machine` is where the projector alone plays, so that it can be silenced without the music. */
export function createCinemaSound(audio, out, series, machine = out) {
  const record = createRecord(audio, out);
  record.choose(series);
  record.set(1);
  const film = playLoop(audio, machine, clatter(audio), [['highpass', 240], ['lowpass', 3000]]);
  const whirr = playLoop(audio, machine, makeNoise(audio, 4), [['bandpass', 1100, 0.6]]);
  const hum = playLoop(audio, machine, motor(audio), []);
  hum.gain.gain.value = 0.03;
  let ran = 0;
  return {
    /** `speed` in photographs a second; `moving` from 0, at rest, to 1. */
    run(speed, moving) {
      const now = audio.currentTime;
      if (now - ran < 0.05) return;
      ran = now;
      const pace = clamp(0.84 + speed * 0.16, 0.84, 2.1);
      film.source.playbackRate.setTargetAtTime(pace, now, 0.08);
      film.gain.gain.setTargetAtTime(moving * CLATTER, now, 0.06);
      whirr.gain.gain.setTargetAtTime(moving * (0.035 + 0.02 * pace), now, 0.1);
      hum.source.playbackRate.setTargetAtTime(0.9 + 0.1 * pace, now, 0.2);
    },
    choose: record.choose,
  };
}
