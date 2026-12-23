/* A gallery's soundtrack: its weather and the record, each as loud as its knob says. It is heard only while the gallery is
   on screen, and nothing is made until there is something to hear. */
import { createRecord } from './cinema-sound.js';
import { fetchPiece } from './pieces.js';
import { REELS } from './reels.js';
import { slowLine } from './line.js';
import { loudness, sound } from './sound.js';
import { createWeatherSound } from './weather-sound.js';

const MUSIC = 2; // the knob all the way up, as loud as in the cinema

export function createGallerySound({ stage, material }) {
  const series = REELS.find((reel) => reel.material === material)?.id;
  const parts = {}; // weather and record, once made
  const asked = new Set();
  const listeners = new Set();
  let level = 0;
  let music = 0;
  let onScreen = false;

  function need(name, make) {
    if (!onScreen || asked.has(name)) return;
    asked.add(name);
    sound.whenAllowed((audio, out) => { parts[name] = make(audio, out); update(); });
  }
  function update() {
    if (level) need('weather', (audio, out) => createWeatherSound(audio, out, material));
    if (music) need('record', (audio, out) => { const record = createRecord(audio, out); record.choose(series); return record; });
    const near = onScreen ? 1 : 0;
    parts.weather?.setVolume(level, near);
    parts.record?.set(near * loudness(music) * MUSIC, music > 0);
  }
  function changed() {
    update();
    listeners.forEach((listener) => listener());
  }
  new IntersectionObserver((entries) => { onScreen = entries.at(-1).isIntersecting; update(); }, { threshold: 0.4 }).observe(stage);

  return {
    setWeather(next) { level = next; changed(); },
    setMusic(next) { music = next; changed(); },
    /** Fetches the music, so it starts the moment its knob is turned. */
    prepareMusic() { if (!slowLine()) fetchPiece(series, 'piece'); },
    hasSound: () => level > 0 || music > 0,
    listen(listener) { listeners.add(listener); },
  };
}
