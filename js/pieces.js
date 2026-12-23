/* The sound made for each gallery, in two versions of one family: `piece` is the music of the cinema, `place` is the gallery's
   own air and water with the voice far away. Each is one exact round, so its end runs into its start without a blend.
   They are written in sound-candidates/tools/gallery-sounds.mjs, next to this project. */
import { fetchSound, loadSound } from './recordings.js';

// Seconds in a round, and how much each version is turned up so that all galleries are equally loud.
const PIECES = {
  daybreak: { seconds: 88, piece: 1, place: 1.5 },
  noon: { seconds: 80, piece: 1.34, place: 1.4 },
  waterfront: { seconds: 88, piece: 1.22, place: 1.64 },
  night: { seconds: 88, piece: 0.94, place: 0.94 },
};
const EARLY = 0.15; // the files begin 0.2 s before the round and end 0.2 s after it, so any cut in there is exact

const fileOf = (gallery, version) => `${gallery}-${version}.m4a`;
export const loudOf = (gallery, version) => PIECES[gallery][version];
/** Brings a piece here before it is needed. */
export const fetchPiece = (gallery, version) => { fetchSound(fileOf(gallery, version)).catch(() => { /* asked again when it is played */ }); };

export async function loadPiece(audio, gallery, version) {
  const whole = await loadSound(audio, fileOf(gallery, version));
  const from = Math.round(EARLY * whole.sampleRate), length = Math.round(PIECES[gallery].seconds * whole.sampleRate);
  const round = audio.createBuffer(whole.numberOfChannels, length, whole.sampleRate);
  for (let channel = 0; channel < whole.numberOfChannels; channel++) round.copyToChannel(whole.getChannelData(channel).subarray(from, from + length), channel);
  return round;
}

const begun = new Map(); // where each gallery's sound stands: in which engine, and when it began by that engine's clock
/** Where to start: at the beginning, or where the gallery already is. The two versions are the same music, so they go
    together, and `stays` marks the one that keeps going. A new engine carries on where the old one was. */
export function placeOf(gallery, audio, stays = false) {
  const before = begun.get(gallery);
  const goesOn = before && (stays || before.stays || before.audio !== audio);
  const stood = goesOn ? before.audio.currentTime - before.at : 0;
  begun.set(gallery, { audio, at: audio.currentTime - stood, stays: stays || (before?.stays ?? false) });
  return stood % PIECES[gallery].seconds;
}
