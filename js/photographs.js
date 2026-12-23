/* Where a photograph comes from. Every one exists in two sizes: `assets/photos` holds it 1600 points wide, and
   `assets/photos/middle` a lighter copy, 1200 wide (the landscapes keep their 1600). */
import { slowLine } from './line.js';
import { fullResolution, onResolution } from './full-resolution.js';

const phone = matchMedia('(max-width: 767px)');

export const middlePhotograph = (name) => `assets/photos/middle/${name}.webp`;
/** The one that fills the screen: a phone or a slow line gets the lighter copy. */
export const widePhotograph = (name) => (!fullResolution() && (phone.matches || slowLine()) ? middlePhotograph(name) : `assets/photos/${name}.jpg`);
/** The one on the cinema's screen: the lighter copy is as sharp as the screen, unless somebody asked for everything. */
export const screenPhotograph = (name) => (fullResolution() ? `assets/photos/${name}.jpg` : middlePhotograph(name));
const written = new Map(); // what each photograph's list of sizes said before it was changed
const sizesOf = (image) => image.srcset.split(',').map((one) => one.trim()).filter(Boolean);
const widthOf = (entry) => parseInt(entry.split(/\s+/)[1], 10) || 0;
/** On a slow line the photographs further down the page come as the lighter copy too. In full resolution every one is the largest. */
export function lightenPhotographs() {
  for (const [image, sizes] of written) image.srcset = sizes;
  written.clear();
  const full = fullResolution();
  if (!full && !slowLine()) return;
  for (const image of document.querySelectorAll(full ? 'img[srcset]' : 'img[loading="lazy"][srcset]')) {
    if (!full && image.complete && image.currentSrc) continue;
    const sizes = sizesOf(image);
    const only = full ? sizes.reduce((most, one) => (widthOf(one) > widthOf(most) ? one : most)) : sizes[0];
    if (image.srcset.trim() === only) continue;
    written.set(image, image.srcset);
    image.srcset = only;
  }
}
onResolution(lightenPhotographs);
