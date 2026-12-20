/* The small letters a camera writes on its screen: each is five dots wide and seven high. A letter is five columns, and in each
   column the lowest bit is the dot at the top. */
const SIGNS = {
  A: '7e1111117e', B: '7f49494936', C: '3e41414122', D: '7f4141221c', E: '7f49494941', F: '7f09090901', G: '3e4149497a', H: '7f0808087f', I: '00417f4100',
  J: '2040413f01', K: '7f08142241', L: '7f40404040', M: '7f020c027f', N: '7f0408107f', O: '3e4141413e', P: '7f09090906', Q: '3e4151215e', R: '7f09192946',
  S: '4649494931', T: '01017f0101', U: '3f4040403f', V: '1f2040201f', W: '3f4038403f', X: '6314081463', Y: '0708700807', Z: '6151494543',
  a: '2054545478', b: '7f48444438', c: '3844444420', d: '384444487f', e: '3854545418', f: '087e090102', g: '0c5252523e', h: '7f08040478', i: '00447d4000',
  j: '2040443d00', k: '7f10284400', l: '00417f4000', m: '7c04180478', n: '7c08040478', o: '3844444438', p: '7c14141408', q: '081414187c', r: '7c08040408',
  s: '4854545420', t: '043f444020', u: '3c4040207c', v: '1c2040201c', w: '3c4030403c', x: '4428102844', y: '0c5050503c', z: '4464544c44',
  0: '3e4141413e', 1: '00427f4000', 2: '4261514946', 3: '2241494936', 4: '1814127f10', 5: '2745454539', 6: '3c4a494930', 7: '0171090503', 8: '3649494936', 9: '064949291e',
  '/': '2010080402',
};
const SPACE = 3;
const columns = (sign) => {
  const list = (SIGNS[sign] ?? '').match(/../g)?.map((pair) => parseInt(pair, 16)) ?? [];
  while (list.length && !list[0]) list.shift();
  while (list.length && !list.at(-1)) list.pop();
  return list;
};
/** Writes `text` with dots of `dot` pixels, from `x` on or, with `back`, up to `x`. */
export function drawText(c, text, x, y, dot, back = false) {
  const signs = [...text].map(columns), long = signs.reduce((sum, list) => sum + (list.length || SPACE) + 1, -1) * dot;
  let left = back ? x - long : x;
  c.beginPath();
  for (const list of signs) {
    list.forEach((column, i) => { for (let row = 0; row < 7; row++) if (column >> row & 1) c.rect(left + i * dot, y + row * dot, dot * 0.94, dot * 0.94); });
    left += ((list.length || SPACE) + 1) * dot;
  }
  c.fill();
}
