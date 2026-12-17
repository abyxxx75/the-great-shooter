/* The projector room: the motor hums, the film clatters as fast as it runs, and the record plays. Like a gramophone, the
   music winds up when it starts and winds down when it stops. A gallery has only the record. */
import { makeMusic } from './cinema-music.js';
import { between, makeLoop, makeNoise, playLoop, sway } from './noise.js';

const TAU = Math.PI * 2;
const FRAMES = 16; // a second, as in silent film: one pull of the claw for each
const MUSIC = 0.36;
const CLATTER = 0.8;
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

export function createRecord(audio, out) {
  let on = false;
  let heard = 0;
  let music = null;
  async function startMusic() {
    const record = await makeMusic();
    if (!on || music) return;
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = record;
    source.loop = true;
    source.playbackRate.value = 0.4; // the record starts slowly
    source.playbackRate.setTargetAtTime(1, audio.currentTime, 0.2);
    sway(audio, source.playbackRate, 1.8, 0.004); // and is not quite round
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(MUSIC * heard, audio.currentTime, 0.08);
    source.connect(gain).connect(out);
    source.start();
    music = { source, gain };
  }
  function stopMusic() {
    if (!music) return;
    const { source, gain } = music;
    music = null;
    const now = audio.currentTime;
    source.playbackRate.cancelScheduledValues(now);
    source.playbackRate.setTargetAtTime(0.3, now, 0.35);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.2);
    source.stop(now + 2);
  }
  return {
    /** `playing` keeps the record turning while it is out of hearing. */
    set(loud, playing = loud > 0) {
      heard = loud;
      if (playing && !on) { on = true; startMusic(); }
      if (!playing && on) { on = false; stopMusic(); }
      music?.gain.gain.setTargetAtTime(MUSIC * loud, audio.currentTime, 0.08);
    },
    /** Turning the reels fast hurries the record along. */
    hurry(fast) { music?.source.playbackRate.setTargetAtTime(fast ? 1.3 : 1, audio.currentTime, 0.4); },
  };
}

export function createCinemaSound(audio, out) {
  const record = createRecord(audio, out);
  record.set(1);
  const film = playLoop(audio, out, clatter(audio), [['highpass', 170], ['lowpass', 5200]]);
  const whirr = playLoop(audio, out, makeNoise(audio, 4), [['bandpass', 1100, 0.6]]);
  const hum = playLoop(audio, out, motor(audio), []);
  hum.gain.gain.value = 0.08;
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
      whirr.gain.gain.setTargetAtTime(moving * (0.1 + 0.06 * pace), now, 0.1);
      hum.source.playbackRate.setTargetAtTime(0.9 + 0.1 * pace, now, 0.2);
      record.hurry(speed > 5);
    },
  };
}
