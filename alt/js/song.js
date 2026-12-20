/* The sound of the hall: the projector of the 2D cinema, and a real recording in place of the written music: relaxing jazz by
   Alex McCulloch (Pro Sensory), CC0, https://opengameart.org/content/jazz-aug-4-2021. The maker asks to be named. */
import { between, makeLoop, makeNoise, playLoop } from '../../js/noise.js';
import { loudness, sound } from '../../js/sound.js';

const SONG = { loud: 0.7, file: 'alt/sounds/jazz.mp3' };

/* The projector, as in js/cinema-sound.js, where it comes together with the written music. If this preview becomes the
   real site, the two should share it. */
const TAU = Math.PI * 2, FRAMES = 16;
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

function createProjector(audio, out) {
  const film = playLoop(audio, out, clatter(audio), [['highpass', 240], ['lowpass', 3000]]);
  const whirr = playLoop(audio, out, makeNoise(audio, 4), [['bandpass', 1100, 0.6]]);
  const hum = playLoop(audio, out, motor(audio), []);
  hum.gain.gain.value = 0;
  let ran = 0;
  return (speed, moving) => {
    const now = audio.currentTime;
    if (now - ran < 0.05) return;
    ran = now;
    const pace = Math.max(0.84, Math.min(2.1, 0.84 + speed * 0.16));
    film.source.playbackRate.setTargetAtTime(pace, now, 0.08);
    film.gain.gain.setTargetAtTime(moving * 0.2, now, 0.06);
    whirr.gain.gain.setTargetAtTime(moving * (0.03 + 0.016 * pace), now, 0.1);
    hum.gain.gain.setTargetAtTime(moving * 0.03, now, 0.2);
  };
}

/** `quietly` is the button beside the projector (js/machine-switch.js): it silences the machine and not the song. */
export function createSong(quietly) {
  let machine = null, volume = null;
  const player = new Audio();
  player.loop = true; player.preload = 'none';
  let music = 0, inside = false, shown = 0;
  const wanted = () => (inside && !sound.isMuted() ? Math.min(1, loudness(music) * 1.6 * SONG.loud) : 0);
  function update() {
    volume?.gain.setTargetAtTime(inside ? loudness(music) * 2 : 0, volume.context.currentTime, 0.05);
    if (wanted() > 0.001) {
      if (!player.src) player.src = SONG.file;
      if (player.paused) player.play().catch(() => { /* The browser waits for the first click. */ });
    }
  }
  sound.whenAllowed((audio, out) => { volume = audio.createGain(); volume.gain.value = 0; volume.connect(out); machine = createProjector(audio, quietly.through(audio, volume)); update(); });
  sound.listen(update);
  return {
    get state() { return { playing: !player.paused, at: player.currentTime, volume: player.volume, problem: player.error?.message ?? null }; },
    setMusic(value) { music = value; update(); },
    enter() { inside = true; update(); },
    leave() { inside = false; update(); },
    run(pace, moving) { machine?.(pace, moving); },
    /** The volume glides, so nothing starts or stops with a click. */
    step(seconds) {
      shown += (wanted() - shown) * Math.min(1, seconds * 2.4);
      if (shown < 0.002 && wanted() === 0) { shown = 0; if (!player.paused) player.pause(); }
      player.volume = Math.max(0, Math.min(1, shown));
    },
  };
}
