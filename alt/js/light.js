/* The light of the day. The sun stands at an angle on its arc, as in the footer of the 2D site: 165 is Daybreak,
   115 Noon, 65 Water Front and 15 Night. Everything that has a colour asks here what it looks like at that angle. */
import { wideSky } from '../../js/sun-path.js';
import { clamp, mix, normal, smooth } from './gl.js';

export const PLACES = [
  { id: 'daybreak', name: 'Daybreak', angle: 165, weather: 'lava' },
  { id: 'noon', name: 'Noon', angle: 115, weather: 'sun' },
  { id: 'waterfront', name: 'Water Front', angle: 65, weather: 'water' },
  { id: 'night', name: 'Night', angle: 15, weather: 'sand' },
];
/** Screen colours become amounts of light. */
const lit = (hex, k = 1) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return -Math.log(1 - 0.985 * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) * k; });

/* One look for each place. `sun` lights things, `glow` is the light in the air around it, `disc` how bright it is itself. */
const LOOKS = [
  { // Daybreak: a low gold sun behind thin mist
    sun: lit('#e8bd88', 2.5), glow: lit('#dca25a', 1.15), disc: 44, top: lit('#2b3d46'), middle: lit('#7b7d6f'), low: lit('#dcab68'),
    above: lit('#6f7670', 0.6), below: lit('#40301f', 0.5), cloudLit: lit('#f2bd80', 1.05), cloudDark: lit('#46484a'), cover: 0.46,
    fog: 0.0021, mist: 0.36, deep: lit('#141a18'), shallow: lit('#46371f'), rain: 0, stars: 0, lamps: 0.8, height: 0.2, rough: 0.8, gain: 1, rays: 1,
    tree: [0.052, 0.06, 0.02], dust: [1.5, 0.72, 0.2], dustRise: 0.016, arcTone: [1, 0.72, 0.4],
  },
  { // Noon: high white sun, blue air, round clouds
    sun: lit('#e8dfce', 2.7), glow: lit('#e2e2d8', 0.5), disc: 70, top: lit('#2c6292'), middle: lit('#6c9fc0'), low: lit('#bccfd2'),
    above: lit('#93b2c4', 0.8), below: lit('#5a5c3a', 0.45), cloudLit: lit('#ebeeee', 1.05), cloudDark: lit('#7f97a6', 0.9), cover: 0.44,
    fog: 0.0012, mist: 0.02, deep: lit('#123a40'), shallow: lit('#4f6a48'), rain: 0, stars: 0, lamps: 0.45, height: 0.82, rough: 1, gain: 1, rays: 0.5,
    tree: [0.075, 0.12, 0.028], dust: [0.9, 0.8, 0.5], dustRise: 0.004, arcTone: [1, 0.96, 0.84],
  },
  { // Water Front: silver light through rain clouds
    sun: lit('#e4d8be', 1.7), glow: lit('#e0d3b2', 1), disc: 5, top: lit('#66696a'), middle: lit('#9b9a92'), low: lit('#d6cdb6'),
    above: lit('#a8aaa4', 0.85), below: lit('#4e4a3c', 0.5), cloudLit: lit('#d9d4c4'), cloudDark: lit('#54585a'), cover: 0.82,
    fog: 0.0046, mist: 0.28, deep: lit('#23282a'), shallow: lit('#57564a'), rain: 1, stars: 0, lamps: 0.6, height: 0.5, rough: 1.3, gain: 1, rays: 0.3,
    tree: [0.05, 0.072, 0.028], dust: [0.3, 0.3, 0.26], dustRise: -0.02, arcTone: [0.9, 0.82, 0.62],
  },
  { // Night: a full moon, blue-black air and a last warm line on the hills
    sun: lit('#b9cbe0', 0.85), glow: lit('#c9d2da', 0.16), disc: 2.2, top: lit('#060a12'), middle: lit('#111d2c'), low: lit('#4a3320', 0.8),
    above: lit('#2a3a4c', 0.5), below: lit('#1a1612', 0.5), cloudLit: lit('#4a5a68', 0.8), cloudDark: lit('#0c1118'), cover: 0.34,
    fog: 0.0016, mist: 0.12, deep: lit('#060b12'), shallow: lit('#141a1c'), rain: 0, stars: 1, lamps: 1.7, height: 0.34, rough: 0.7, gain: 1.1, rays: 0,
    tree: [0.04, 0.055, 0.025], dust: [0.5, 0.3, 0.12], dustRise: 0.006, arcTone: [0.42, 0.3, 0.17],
  },
];
const KEYS = Object.keys(LOOKS[0]);

/** Everything about the light with the sun at `angle`. `reach` and `rise` are how far it travels across and up the sky. */
export function lightAt(angle, travel) {
  const along = clamp((165 - angle) / 50, 0, 3);
  const before = Math.min(2, Math.floor(along));
  const t = smooth(0, 1, along - before);
  const light = {};
  for (const key of KEYS) {
    const a = LOOKS[before][key], b = LOOKS[before + 1][key];
    light[key] = Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : mix(a, b, t);
  }
  light.moon = smooth(44, 22, angle);
  light.sunDir = skyPoint(angle, travel);
  // What you see is close to the water, so that it mirrors; the light itself falls from higher at Noon.
  const [x, y, z] = light.sunDir;
  light.keyDir = normal([x * (1.2 - light.height * 0.5), Math.max(light.height, y), z * (light.height > 0.6 ? 0.25 : 0.8)]);
  light.angle = angle;
  return light;
}
/** A point of the upright screen's sky, as a direction from the viewer. `wide` is half the width of the view. */
export const onSky = ({ x, y }, wide) => normal([x * wide, wideSky.sky + y * wide, -1]);
/** A point on the sun's arc, as a direction from the viewer. */
export function skyPoint(angle, { reach, rise, upright, wide }, far = 1) {
  if (upright) return onSky(wideSky.place(angle), wide);
  const a = (angle * Math.PI) / 180;
  const yaw = Math.cos(a) * reach * far;
  const pitch = 0.035 + Math.sin(a) * rise * far;
  return [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
}
export const placeAt = (angle) => PLACES.reduce((best, place) => (Math.abs(place.angle - angle) < Math.abs(best.angle - angle) ? place : best));
