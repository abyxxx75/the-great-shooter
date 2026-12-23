/* The recorded sounds in assets/sounds (the galleries were made by us, the clicks are CC0 from OpenGameArt): fetched only when they are about to be heard. */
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
