/* The cinema's sound: the record and the projector on one volume, the weather of the series on its own. */
import { makeMusic } from './cinema-music.js';
import { createCinemaSound } from './cinema-sound.js';
import { loudness, sound } from './sound.js';
import { createWeatherSound } from './weather-sound.js';

const MUSIC = 2; // the knob all the way up

export function createSoundtrack() {
  const weathers = {}; // one for each kind, made the first time it is heard
  let music = 0;
  let weather = 0;
  let material = null;
  let parts = null;
  function update() {
    if (!parts) return;
    const { audio, out, volume } = parts;
    volume.gain.setTargetAtTime(loudness(music) * MUSIC, audio.currentTime, 0.05);
    if (weather && material) weathers[material] ??= createWeatherSound(audio, out, material);
    for (const [name, item] of Object.entries(weathers)) item.setVolume(weather, name === material ? 1 : 0);
  }
  makeMusic(); // played through out of hearing, so it is ready at the first click
  sound.whenAllowed((audio, out) => {
    const volume = audio.createGain();
    volume.gain.value = 0;
    volume.connect(out);
    parts = { audio, out, volume, machine: createCinemaSound(audio, volume) };
    update();
  });
  return {
    setMusic(value) { music = value; update(); },
    /** A volume. It changes only what is heard: louder rain is also heavier rain, but none falls in the cinema. */
    setWeather(value) { weather = value; update(); },
    setSeries(next) { material = next; update(); },
    run(speed, moving) { parts?.machine.run(speed, moving); },
  };
}
