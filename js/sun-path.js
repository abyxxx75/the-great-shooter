/* The way of the sun on an upright screen: one true circle, so large that it leaves the screen on both sides. Wide screens
   keep their own arc. Everything is measured in halves of the screen's width, the same across and up, so it is never
   stretched; `y` goes up from the top of the circle. The sun's angle is 165 at Daybreak and 15 at Night, as everywhere else. */
const ROUND = 1.5;
const ENDS = 0.76; // how far from the middle Daybreak and Night stand
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const circle = (x) => ({ x, y: Math.sqrt(ROUND * ROUND - x * x) - ROUND });

export const wideSky = {
  above: 1.3, // the top of the circle over the horizon of the 2D footer
  sky: 0.335, // and how steeply you look up at it from the 3D lake
  place: (angle) => circle(((165 - angle) / 75 - 1) * ENDS),
  angleAt: (x) => 90 - (clamp(x, -ENDS, ENDS) / ENDS) * 75,
  line: Array.from({ length: 49 }, (_, i) => circle(-1.1 + (2.2 * i) / 48)),
};
/** An upright screen: clearly taller than it is wide. */
export const isUpright = (width, height) => width / height < 0.8;
