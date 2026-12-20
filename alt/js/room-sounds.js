/* What the things in the rooms sound like. Small and near, made here from a little noise and a few tones. `hear` gives the
   engine of the page, or null while nothing may sound. */
export function createRoomSounds({ hear, snap, tick }) {
  let noise = null;
  const engine = () => { const now = hear(); if (now && noise?.sampleRate !== now.audio.sampleRate) { noise = now.audio.createBuffer(1, now.audio.sampleRate * 2, now.audio.sampleRate); const line = noise.getChannelData(0); for (let i = 0; i < line.length; i++) line[i] = Math.random() * 2 - 1; } return now; };
  /** A breath of noise: `shape` lists [seconds, how loud, which tone], each reached softly. */
  function breath({ audio, out }, shape, { type = 'bandpass', sharp = 0.8, later = 0 } = {}) {
    const from = audio.currentTime + later, source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    Object.assign(source, { buffer: noise, loop: true }); filter.type = type; filter.Q.value = sharp;
    gain.gain.setValueAtTime(0, from); filter.frequency.setValueAtTime(shape[0][2], from);
    for (const [at, loud, tone] of shape) { gain.gain.linearRampToValueAtTime(loud, from + at); filter.frequency.linearRampToValueAtTime(tone, from + at); }
    const end = from + shape.at(-1)[0] + 0.05;
    source.connect(filter).connect(gain).connect(out); source.start(from, Math.random()); source.stop(end);
  }
  /** Struck metal: each tone as [height, how loud, how long]. */
  function struck({ audio, out }, tones, later = 0) {
    const from = audio.currentTime + later;
    for (const [height, loud, long] of tones) {
      const tone = audio.createOscillator(), gain = audio.createGain();
      tone.frequency.value = height; gain.gain.setValueAtTime(0, from); gain.gain.linearRampToValueAtTime(loud, from + 0.004); gain.gain.exponentialRampToValueAtTime(0.00008, from + long);
      tone.connect(gain).connect(out); tone.start(from); tone.stop(from + long + 0.05);
    }
  }
  const make = (sound) => (...values) => { const now = engine(); if (now) sound(now, ...values); };
  return {
    click() { snap(true); snap(false, 0.06); },
    beat() { tick(0.07, 2.1); },
    wind: () => { for (let i = 0; i < 9; i++) tick(0.06 + i * 0.006, 1.5 + i * 0.07, i * 0.045); },
    rustle: make((now) => { const s = () => 0.8 + Math.random() * 0.4; breath(now, [[0, 0, 3200], [0.03, 0.05, 4200 * s()], [0.09, 0.012, 3000], [0.14, 0.04, 5200 * s()], [0.24, 0.008, 3600], [0.33, 0.018, 4400], [0.55, 0, 2600]], { sharp: 0.9 }); }),
    ting: make((now) => { struck(now, [[612, 0.03, 0.7], [1488, 0.02, 0.5], [2730, 0.009, 0.28]]); breath(now, [[0, 0.03, 1800], [0.03, 0, 900]]); }),
    bell: make((now) => { for (const later of [0, 0.13]) struck(now, [[1975, 0.026, 1.5], [3951, 0.01, 0.9], [5320, 0.005, 0.5]], later); }),
    flash: make((now) => {
      breath(now, [[0, 0.22, 900], [0.05, 0.09, 420], [0.22, 0, 120]], { type: 'lowpass', sharp: 0.4 });
      const { audio, out } = now, from = audio.currentTime + 0.12, tone = audio.createOscillator(), gain = audio.createGain(); // and it fills itself again
      tone.frequency.setValueAtTime(620, from); tone.frequency.exponentialRampToValueAtTime(2350, from + 1.5); gain.gain.setValueAtTime(0, from); gain.gain.linearRampToValueAtTime(0.007, from + 0.3); gain.gain.linearRampToValueAtTime(0.004, from + 1.2); gain.gain.linearRampToValueAtTime(0, from + 1.6);
      tone.connect(gain).connect(out); tone.start(from); tone.stop(from + 1.7);
    }),
    paper: make((now, long) => { breath(now, [[0, 0, 700], [long * 0.2, 0.05, 1300], [long * 0.55, 0.075, 2100], [long * 0.85, 0.03, 1500], [long, 0, 900]], { sharp: 0.6 }); breath(now, [[0, 0, 220], [0.03, 0.14, 180], [0.16, 0, 90]], { type: 'lowpass', later: long * 0.93 }); }),
    window: make((now, open) => { snap(true); snap(false, 0.1); breath(now, [[0, 0, 300], [0.12, 0.05, open ? 420 : 900], [0.5, 0.02, open ? 900 : 380], [0.75, 0, 300]], { sharp: 0.5, later: 0.08 }); if (!open) breath(now, [[0, 0.16, 240], [0.1, 0, 90]], { type: 'lowpass', later: 0.62 }); }),
  };
}
