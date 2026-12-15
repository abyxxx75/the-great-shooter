/* Rain for the gallery previews: three depth layers on one canvas, a light wind,
   splashes on the bottom edge, and a flow level from 0 (off) to 1 (downpour).
   Density, speed and streak length all follow the level, eased so changes build up
   and settle like real weather instead of snapping. */

const LAYERS = [
  { len: [8, 14], width: .8, alpha: .24, speed: [520, 640], share: .46, splash: 0 },
  { len: [16, 24], width: 1.1, alpha: .38, speed: [820, 980], share: .34, splash: .3 },
  { len: [30, 44], width: 1.6, alpha: .58, speed: [1180, 1400], share: .2, splash: .8 },
];
const WIND = .16;
const COLOR = '196, 236, 255';

const rand = ([min, max]) => min + Math.random() * (max - min);
const pickLayer = () => {
  let roll = Math.random();
  for (let i = 0; i < LAYERS.length; i++) {
    roll -= LAYERS[i].share;
    if (roll <= 0) return i;
  }
  return 0;
};

export function moodFor(level) {
  if (level <= 0) return 'Off';
  if (level < .34) return 'Drizzle';
  if (level < .7) return 'Steady';
  return 'Downpour';
}

export function createRain(canvas) {
  const context = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let level = 0;
  let target = 0;
  let frame = 0;
  let last = 0;
  const drops = [];
  const splashes = [];

  function resize() {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(2, devicePixelRatio || 1);
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (reduced.matches) drawStill();
  }

  // Full-level drop count scales with the area, so a phone and a wide screen feel equally wet.
  const capacity = () => Math.round(Math.min(360, Math.max(80, width * height / 1300)));

  function spawn(anywhere) {
    const layer = pickLayer();
    const spec = LAYERS[layer];
    return {
      layer,
      x: Math.random() * (width + height * WIND) - height * WIND * .2,
      y: anywhere ? Math.random() * height : -Math.random() * 120 - spec.len[1],
      len: rand(spec.len),
      speed: rand(spec.speed),
    };
  }

  function splash(x, layer) {
    const size = layer === 2 ? 1 : .6;
    splashes.push({
      x, size, age: 0, life: .36 + Math.random() * .12,
      bits: Array.from({ length: 2 + Math.round(Math.random()) }, () => ({
        vx: (Math.random() - .5) * 120 * size,
        vy: -(90 + Math.random() * 110) * size,
      })),
    });
  }

  function step(seconds) {
    level += (target - level) * Math.min(1, seconds * 2.4);
    if (Math.abs(target - level) < .002) level = target;
    const wanted = Math.round(capacity() * level);
    // Add from above the frame, a few per frame, so the rain arrives instead of appearing.
    for (let i = 0; i < 8 && drops.length < wanted; i++) drops.push(spawn(false));

    const pace = .86 + level * .28;
    for (let i = drops.length - 1; i >= 0; i--) {
      const drop = drops[i];
      const travel = drop.speed * pace * seconds;
      drop.y += travel;
      drop.x += travel * WIND;
      if (drop.y - drop.len > height) {
        if (Math.random() < LAYERS[drop.layer].splash * (.4 + level * .6)) splash(drop.x, drop.layer);
        if (drops.length > wanted) drops.splice(i, 1);
        else Object.assign(drop, spawn(false));
      }
    }
    for (let i = splashes.length - 1; i >= 0; i--) {
      splashes[i].age += seconds;
      if (splashes[i].age > splashes[i].life) splashes.splice(i, 1);
    }
  }

  function draw() {
    context.clearRect(0, 0, width, height);
    const stretch = .8 + level * .5;
    context.lineCap = 'round';
    for (let layer = 0; layer < LAYERS.length; layer++) {
      const spec = LAYERS[layer];
      context.beginPath();
      for (const drop of drops) {
        if (drop.layer !== layer) continue;
        const length = drop.len * stretch;
        context.moveTo(drop.x, drop.y);
        context.lineTo(drop.x - length * WIND, drop.y - length);
      }
      context.strokeStyle = `rgba(${COLOR}, ${spec.alpha})`;
      context.lineWidth = spec.width;
      context.stroke();
    }
    for (const item of splashes) {
      const t = item.age / item.life;
      const fade = 1 - t;
      context.strokeStyle = `rgba(${COLOR}, ${.5 * fade})`;
      context.lineWidth = 1;
      context.beginPath();
      context.ellipse(item.x, height - 2, 2 + 8 * t * item.size, 1 + 2 * t * item.size, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = `rgba(${COLOR}, ${.7 * fade})`;
      for (const bit of item.bits) {
        const x = item.x + bit.vx * item.age;
        const y = height - 2 + bit.vy * item.age + 700 * item.age * item.age;
        context.fillRect(x, y, 1.4, 1.4);
      }
    }
  }

  // Reduced motion: a still image of the rain at its level, redrawn only when the level changes.
  function drawStill() {
    drops.length = 0;
    splashes.length = 0;
    level = target;
    const count = Math.round(capacity() * level);
    for (let i = 0; i < count; i++) drops.push(spawn(true));
    draw();
  }

  function tick(now) {
    const seconds = Math.min(.05, (now - last) / 1000 || 0);
    last = now;
    step(seconds);
    draw();
    if (target > 0 || drops.length || splashes.length) frame = requestAnimationFrame(tick);
    else frame = 0;
  }

  function wake() {
    if (reduced.matches) { drawStill(); return; }
    if (frame || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else wake();
  });
  reduced.addEventListener('change', wake);
  resize();

  return {
    set(value) { target = Math.max(0, Math.min(1, value)); wake(); },
    get level() { return target; },
  };
}

/* Procedural rain sound (the same recipe as js/rain-audio.js), with a volume and a
   brightness that follows the flow: a drizzle sounds soft, a downpour opens up. */
export function createRainSound() {
  let audio;
  let gain;
  let filter;

  function build() {
    const Engine = window.AudioContext || window.webkitAudioContext;
    if (!Engine) return;
    audio = new Engine();
    const buffer = audio.createBuffer(2, audio.sampleRate * 12, audio.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = buffer.getChannelData(channel);
      let low = 0;
      for (let i = 0; i < samples.length; i++) {
        const white = Math.random() * 2 - 1;
        low = low * .97 + white * .03;
        samples[i] = white * .12 + low * 1.8;
      }
      for (let tap = 0; tap < 240; tap++) {
        const start = Math.floor(Math.random() * samples.length);
        const length = Math.floor(audio.sampleRate * (.012 + Math.random() * .025));
        const frequency = 900 + Math.random() * 1800;
        const strength = .025 + Math.random() * .065;
        for (let i = 0; i < length; i++) {
          const envelope = Math.sin(Math.PI * i / length) * Math.exp(-i / length * 5);
          samples[(start + i) % samples.length] += Math.sin(i / audio.sampleRate * frequency * Math.PI * 2) * envelope * strength;
        }
      }
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    gain = audio.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  }

  return {
    // Call from a pointerdown or keydown so the browser lets the sound start.
    unlock() {
      if (!audio) build();
      if (audio && audio.state !== 'running') audio.resume().catch(() => {});
    },
    set(volume, flow) {
      if (!audio) return;
      const now = audio.currentTime;
      gain.gain.setTargetAtTime(Math.max(0, volume) * .5, now, .18);
      filter.frequency.setTargetAtTime(900 + flow * 3600, now, .24);
    },
  };
}

/* Shared drag-to-set behaviour for every control: a press that barely moves is a tap,
   anything further adjusts the value by the given axis. */
export function dragValue(element, { get, set, tap, axis = 'both', span = 160, unlock }) {
  let start;
  element.addEventListener('pointerdown', event => {
    unlock?.();
    element.setPointerCapture(event.pointerId);
    start = { x: event.clientX, y: event.clientY, value: get(), moved: false };
  });
  element.addEventListener('pointermove', event => {
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 4) return;
    start.moved = true;
    const delta = axis === 'x' ? dx : axis === 'y' ? -dy : dx - dy;
    set(start.value + delta / span, true);
  });
  const end = () => {
    if (start && !start.moved) tap?.();
    if (start) set(get(), false);
    start = null;
  };
  element.addEventListener('pointerup', end);
  element.addEventListener('pointercancel', () => { start = null; });
}

/* Arrow keys, Home and End for any role="slider"; Enter and Space call toggle. */
export function sliderKeys(element, { get, set, toggle, unlock }) {
  element.addEventListener('keydown', event => {
    const steps = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05, PageUp: .2, PageDown: -.2 };
    if (event.key in steps) set(get() + steps[event.key], false);
    else if (event.key === 'Home') set(0, false);
    else if (event.key === 'End') set(1, false);
    else if ((event.key === 'Enter' || event.key === ' ') && toggle) toggle();
    else return;
    unlock?.();
    event.preventDefault();
  });
}

export const ICONS = {
  dropFilled: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5c-.36 0-.7.17-.92.46C9.3 5.33 5 10.9 5 14.6 5 18.68 8.13 22 12 22s7-3.32 7-7.4c0-3.7-4.3-9.27-6.08-11.64A1.15 1.15 0 0 0 12 2.5Z"/></svg>',
  dropOutline: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" d="M12 3.4c-.2 0-.4.1-.52.26C9.7 6 5.8 11.1 5.8 14.6c0 3.64 2.78 6.6 6.2 6.6s6.2-2.96 6.2-6.6c0-3.5-3.9-8.6-5.68-10.94A.65.65 0 0 0 12 3.4Z"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9.6v4.8c0 .66.54 1.2 1.2 1.2h2.9l4.16 3.5c.78.66 1.94.1 1.94-.92V5.82c0-1.02-1.16-1.58-1.94-.92L7.1 8.4H4.2c-.66 0-1.2.54-1.2 1.2Z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M16.2 9a4.2 4.2 0 0 1 0 6M18.8 6.4a8 8 0 0 1 0 11.2"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M3.8 9.6v4.8c0 .22.18.4.4.4h3.2l4.4 3.7c.26.22.6.04.6-.3V6.1c0-.34-.34-.52-.6-.3L7.4 9.2H4.2a.4.4 0 0 0-.4.4Z"/><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="m16.4 9.6 4.4 4.8m0-4.8-4.4 4.8"/></svg>',
  cloudFilled: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.4 15.2H7a4.2 4.2 0 0 1-.6-8.36A5.6 5.6 0 0 1 17 6.6a4.3 4.3 0 0 1 .4 8.6Z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="m8.4 17.6-.8 2.4m4.8-2.4-.8 2.4m4.8-2.4-.8 2.4"/></svg>',
  cloudOutline: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" d="M17.4 15H7a4 4 0 0 1-.48-7.97A5.4 5.4 0 0 1 16.8 7.3a3.85 3.85 0 0 1 .6 7.7Z"/><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="m8.4 17.6-.8 2.4m4.8-2.4-.8 2.4m4.8-2.4-.8 2.4"/></svg>',
};
