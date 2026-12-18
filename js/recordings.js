/* The recorded sounds in assets/sounds (all free to use: CC0 from OpenGameArt, the sand in Night made by us): fetched only when they are about to be heard. */
const folder = new URL('../assets/sounds/', import.meta.url);
const files = new Map();

/** Downloads a sound once, however often it is asked for. A failed download may be tried again. */
export function fetchSound(file) {
  if (!files.has(file)) {
    files.set(file, fetch(new URL(file, folder)).then((answer) => {
      if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
      return answer.arrayBuffer();
    }).catch((problem) => { files.delete(file); throw problem; }));
  }
  return files.get(file);
}
// Decoding empties what it is given, so it gets a copy.
export const loadSound = async (audio, file) => audio.decodeAudioData((await fetchSound(file)).slice(0));

const EDGE = 0.1; // seconds cut from both ends: compressed files can have a little silence there
const BLEND = 1.5; // seconds over which the end runs into the start

/** A recording that goes round without a seam: its end is blended into its start. */
export async function loadLoop(audio, file) {
  const whole = await loadSound(audio, file);
  const edge = Math.round(EDGE * whole.sampleRate);
  const blend = Math.round(BLEND * whole.sampleRate);
  const length = whole.length - edge * 2 - blend;
  const loop = audio.createBuffer(whole.numberOfChannels, length, whole.sampleRate);
  for (let channel = 0; channel < whole.numberOfChannels; channel++) {
    const from = whole.getChannelData(channel).subarray(edge);
    const to = loop.getChannelData(channel);
    to.set(from.subarray(0, length));
    for (let i = 0; i < blend; i++) to[i] = from[i] * Math.sqrt(i / blend) + from[length + i] * Math.sqrt(1 - i / blend);
  }
  return loop;
}
