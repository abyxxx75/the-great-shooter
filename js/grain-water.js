/* The surface the page's grains float on. It behaves like shallow water: a moving hand drags it along and leaves
   a warm wake, a press sends out a ring, and then it settles. A coarse net of points is enough; the grains
   read it smoothly in between. */
import { clamp } from './grains.js';

const NET = 32; // pixels between points of the net
const RETURN = 13; // how strongly it pulls back to rest
const DRAG = 2.6; // how quickly it calms down
const SPREAD = 110; // how fast a push travels outwards
const COOL = 1.3; // how quickly the wake loses its warmth
const FARTHEST = 72; // pixels a grain can be carried
const HAND = 88; // pixels around the hand that feel it
const VALUES = 4; // for each point: moved x, moved y, warmth, and one spare

export function createWater() {
  let columns = 0;
  let rows = 0;
  let now = new Float32Array();
  let next = new Float32Array();
  let speed = new Float32Array();

  /** Calls `push(point, share, dx, dy)` for each point within reach of a place, nearest strongest. */
  function around(x, y, reach, push) {
    const far = reach * 2.4;
    for (let row = Math.max(0, Math.floor((y - far) / NET) + 1); row < Math.min(rows, (y + far) / NET + 1); row++) {
      for (let column = Math.max(0, Math.floor((x - far) / NET) + 1); column < Math.min(columns, (x + far) / NET + 1); column++) {
        const dx = (column - 1) * NET - x;
        const dy = (row - 1) * NET - y;
        push(row * columns + column, Math.exp(-(dx * dx + dy * dy) / (reach * reach)), dx, dy);
      }
    }
  }

  return {
    net: NET,
    get columns() { return columns; },
    get rows() { return rows; },
    get values() { return now; },
    resize(width, height) {
      // One point past every edge, so the net never ends on screen.
      columns = Math.ceil(width / NET) + 3;
      rows = Math.ceil(height / NET) + 3;
      now = new Float32Array(columns * rows * VALUES);
      next = new Float32Array(columns * rows * VALUES);
      speed = new Float32Array(columns * rows * 2);
    },
    /** A hand at x, y that just moved by dx, dy. */
    drag(x, y, dx, dy) {
      const way = Math.hypot(dx, dy);
      if (!way) return;
      around(x, y, HAND, (point, share, awayX, awayY) => {
        const away = Math.hypot(awayX, awayY) + 1;
        speed[point * 2] += (dx * 2.4 + (awayX / away) * way * 1.2) * share;
        speed[point * 2 + 1] += (dy * 2.4 + (awayY / away) * way * 1.2) * share;
        now[point * VALUES + 2] = Math.min(1, now[point * VALUES + 2] + share * way * 0.006);
      });
    },
    press(x, y) {
      around(x, y, HAND, (point, share, awayX, awayY) => {
        const away = Math.hypot(awayX, awayY) + 1;
        speed[point * 2] += (awayX / away) * share * 560;
        speed[point * 2 + 1] += (awayY / away) * share * 560;
        now[point * VALUES + 2] = Math.min(1, now[point * VALUES + 2] + share * 0.9);
      });
    },
    /** Moves everything on the surface along with the page. */
    carry(dx, dy) {
      const stepX = dx / NET;
      const stepY = dy / NET;
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const fromX = column + stepX;
          const fromY = row + stepY;
          const to = (row * columns + column) * VALUES;
          const x = Math.floor(fromX);
          const y = Math.floor(fromY);
          const inside = x >= 0 && y >= 0 && x < columns - 1 && y < rows - 1;
          const shareX = fromX - x;
          const shareY = fromY - y;
          const at = (y * columns + x) * VALUES;
          for (let i = 0; i < 3; i++) {
            next[to + i] = inside
              ? (now[at + i] * (1 - shareX) + now[at + VALUES + i] * shareX) * (1 - shareY) + (now[at + columns * VALUES + i] * (1 - shareX) + now[at + columns * VALUES + VALUES + i] * shareX) * shareY
              : 0;
          }
        }
      }
      [now, next] = [next, now];
    },
    /** Lets time pass. Says whether anything is still moving. */
    step(seconds) {
      let most = 0;
      const turns = Math.max(1, Math.ceil(seconds * 60));
      const time = seconds / turns;
      for (let turn = 0; turn < turns; turn++) {
        for (let row = 0; row < rows; row++) {
          for (let column = 0; column < columns; column++) {
            const point = row * columns + column;
            const left = column ? point - 1 : point;
            const right = column < columns - 1 ? point + 1 : point;
            const above = row ? point - columns : point;
            const below = row < rows - 1 ? point + columns : point;
            for (let i = 0; i < 2; i++) {
              const here = now[point * VALUES + i];
              const pull = now[left * VALUES + i] + now[right * VALUES + i] + now[above * VALUES + i] + now[below * VALUES + i] - here * 4;
              speed[point * 2 + i] += (pull * SPREAD - here * RETURN - speed[point * 2 + i] * DRAG) * time;
            }
          }
        }
        for (let point = 0; point < columns * rows; point++) {
          for (let i = 0; i < 2; i++) {
            const moved = clamp(now[point * VALUES + i] + speed[point * 2 + i] * time, -FARTHEST, FARTHEST);
            now[point * VALUES + i] = moved;
            most = Math.max(most, Math.abs(moved), Math.abs(speed[point * 2 + i]) * 0.1);
          }
          now[point * VALUES + 2] *= 1 - COOL * time;
          most = Math.max(most, now[point * VALUES + 2] * 8);
        }
      }
      return most > 0.2;
    },
  };
}
