/* Is the internet slow here? The page measures how fast its own files arrive, and never fetches anything to find out.
   On a slow line the site sends lighter pictures, and only the ones close to you. */
import { fullResolution } from './full-resolution.js';

const SLOW = 2.4; // megabits a second: below this a sharp photograph takes more than half a second
const LEAST = 8000, MANY = 12; // bytes in a file that says something about the line, and how many of the last ones count
const KEY = 'great-shooter-line';
const connection = navigator.connection;

let speed = 0; // megabits a second; 0 is not known yet
try { speed = +sessionStorage.getItem(KEY) || 0; } catch { /* it finds out again */ }

const files = [];
function measure(entries) {
  for (const { transferSize, responseStart, responseEnd } of entries) if (transferSize > LEAST && responseStart > 0) files.push({ bytes: transferSize, from: responseStart, to: responseEnd });
  files.splice(0, files.length - MANY);
  if (files.length < 3) return;
  // files come side by side, so the time counts once for all that arrive in it
  let bytes = 0, busy = 0, end = 0;
  for (const file of [...files].sort((a, b) => a.from - b.from)) {
    bytes += file.bytes; busy += Math.max(0, file.to - Math.max(file.from, end)); end = Math.max(end, file.to);
  }
  speed = (bytes * 8) / 1000 / Math.max(busy, 1);
  try { sessionStorage.setItem(KEY, speed.toFixed(2)); } catch { /* private window */ }
}
try { new PerformanceObserver((list) => measure(list.getEntries())).observe({ type: 'resource', buffered: true }); } catch { /* an old browser: the line counts as fast */ }

/** True when lighter files are the better choice: a slow line, or somebody who asked their browser to save data.
    Never when they asked for full resolution. */
export function slowLine() {
  if (fullResolution()) return false;
  if (connection?.saveData) return true;
  if (speed) return speed < SLOW;
  return !!connection && (/2g|3g/.test(connection.effectiveType) || (connection.downlink > 0 && connection.downlink < SLOW));
}
