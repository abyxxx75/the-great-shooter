/* Every shader of the journey. Light is counted in amounts and only turned into screen colours at the very end (FINISH),
   so a photograph can be drawn in exactly its own colours: see `truly`. */
import { COVER } from './gl.js';

/* ---------- shared ---------- */

const AIR = `
uniform vec3 eye, sunDir, keyDir, sun, glow, top, middle, low, above, below, cloudLit, cloudDark;
uniform float time, fog, mist, cover, stars, moon, disc, lamps, rain;
uniform sampler2D cloth;
vec3 air(vec3 d) {
  float h = max(d.y, 0.);
  vec3 c = mix(mix(low, middle, 1. - exp(-h * 8.)), top, 1. - exp(-h * 2.1));
  float s = max(dot(d, sunDir), 0.);
  float s4 = s * s; s4 *= s4;
  return c + glow * (.1 * s4 + .34 * pow(s, 26.) + 1.1 * pow(s, 260.));
}
vec3 veil(vec3 p, vec3 c) {
  vec3 v = p - eye; float d = length(v); v /= d;
  float f = 1. - exp(-d * fog);
  f += (1. - f) * mist * (1. - exp(-max(d - 8., 0.) * .03)) * exp(-max(p.y, 0.) * .3);
  return mix(c, air(vec3(v.x, abs(v.y) * .5 + .02, v.z)), clamp(f, 0., 1.));
}`;
const BUMP = `
vec3 bump(vec3 n, vec3 p, float h, float k) {
  vec3 dx = dFdx(p), dy = dFdy(p);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  return normalize(abs(det) * n - k * sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}`;
/* Shade from the sun's own view of the place, and the warm light of the picture house. */
const FALL = `
uniform sampler2DShadow shade; uniform mat4 shadeMatrix; uniform vec4 lampAt[3];
float lightHere(vec3 p, vec3 n) {
  vec3 q = (shadeMatrix * vec4(p + n * .2, 1.)).xyz * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  float s = 0.; vec2 e = vec2(.8, .4) / 1536.;
  s += texture(shade, vec3(q.xy + e.xy, q.z)); s += texture(shade, vec3(q.xy - e.xy, q.z));
  s += texture(shade, vec3(q.xy + vec2(-e.y, e.x), q.z)); s += texture(shade, vec3(q.xy + vec2(e.y, -e.x), q.z));
  return s * .25;
}
vec3 lampLight(vec3 p, vec3 n) {
  float s = 0.;
  for (int i = 0; i < 3; i++) { vec3 l = lampAt[i].xyz - p; float d = dot(l, l); s += lampAt[i].w * max(dot(n, l) / sqrt(d) * .8 + .2, 0.) / (1. + d * .22); }
  return vec3(1.5, .72, .26) * s * lamps;
}
vec3 daylight(vec3 p, vec3 n, float shadow) {
  return sun * max(dot(n, keyDir), 0.) * shadow + mix(below, above, n.y * .5 + .5) + lampLight(p, n);
}`;

/* Cloth: a tile that repeats without a seam. Red and green are soft clouds, blue is cells, alpha is fine grain. */
export const CLOTH = [COVER, `in vec2 spot; out vec4 cloth;
vec2 h2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453) * 2. - 1.; }
float perlin(vec2 p, float period) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define G(o) dot(h2(mod(i + o, period)), f - o)
  return mix(mix(G(vec2(0)), G(vec2(1, 0)), u.x), mix(G(vec2(0, 1)), G(vec2(1)), u.x), u.y);
}
float cloud(vec2 p, float period) { float s = 0., k = .62; for (int i = 0; i < 6; i++) { s += k * perlin(p * period, period); period *= 2.; k *= .54; } return s; }
void main() {
  float near = 9.;
  vec2 q = spot * 24.; vec2 i = floor(q), f = fract(q);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec2 c = o + h2(mod(i + o, 24.)) * .4 + .5 - f; near = min(near, dot(c, c)); }
  float fine = perlin(spot * 64., 64.) * .7 + perlin(spot * 128., 128.) * .5;
  cloth = vec4(.5 + cloud(spot, 4.) * .95, .5 + cloud(spot + .37, 5.) * .95, sqrt(near), .5 + fine);
}`];

/* Waves: the slope (red, green) and height (blue) of many small waves on one repeating tile. */
export const WAVES = [COVER, `in vec2 spot; out vec4 wave;
void main() {
  vec3 s = vec3(0.); float k = 1.;
  for (float i = 1.; i < 30.; i++) {
    float a = (fract(sin(i * 91.7) * 4375.5) - .5) * 2.6 + 1.57;
    float f = 2. + i * .9;
    vec2 d = floor(vec2(cos(a), sin(a)) * f + .5);
    float p = dot(d, spot) * 6.28318 + i * 2.4 + .8 * sin(6.28318 * (spot.x * 2. + spot.y + i * .3));
    k = 1. / length(d);
    s += vec3(d * cos(p) * k * k, sin(p) * k * k);
  }
  wave = vec4(s.xy * .9, s.z, 1.);
}`];

/* ---------- sky ---------- */

export const SKY = [`uniform vec3 ahead, right, up; uniform vec2 open; uniform mat4 frame; out vec3 way;
void main() { vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1.; way = ahead + right * p.x * open.x + up * p.y * open.y; gl_Position = frame * vec4(p, 1., 1.); }`,
`${AIR}
in vec3 way; out vec4 colour; uniform sampler2D moonFace; uniform float mirror, moonUp;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 d = normalize(way);
  d.y = abs(d.y) * sign(1.); // under the horizon there is only water and land
  vec3 c = air(d);
  float s = max(dot(d, sunDir), 0.);
  float over = 0.;
  if (stars > .01 && mirror < .5) {
    vec2 q = d.xz / (d.y + .5) * 90.; vec2 cell = floor(q); float h = hash(cell);
    float r = length(fract(q) - vec2(hash(cell + 3.), hash(cell + 7.)) * .6 - .2);
    c += stars * smoothstep(.975, 1., h) * smoothstep(.11, 0., r) * 2.2 * vec3(1., .9, .78) * smoothstep(.03, .2, d.y);
    c += stars * vec3(.05, .042, .036) * smoothstep(.5, .8, texture(cloth, d.xz / (d.y + .7) * .3).r) * smoothstep(.1, .5, d.y);
  }
  if (d.y > .004) {
    vec2 move = vec2(time * .0012, time * .0005);
    vec2 p = d.xz / (d.y + .13) * .1;
    vec2 warp = texture(cloth, p * .6 + move).rg - .5;
    vec2 q = p + warp * .12 + move;
    float n = texture(cloth, q).r * .7 + texture(cloth, q * 3.2 - move * 2.).g * .3;
    vec2 to = sunDir.xz / (sunDir.y + .13) * .1 - p; to *= .016 / max(length(to), .02);
    float n2 = texture(cloth, q + to).r * .7 + texture(cloth, (q + to) * 3.2 - move * 2.).g * .3;
    over = smoothstep(1. - cover, 1.28 - cover * .9, n + .06) * smoothstep(.0, .12, d.y);
    float bright = clamp(.5 + (n - n2) * 7., 0., 1.);
    vec3 cl = mix(cloudDark, cloudLit, bright * (.55 + .45 * (1. - over)));
    cl += glow * (pow(s, 7.) * .5 + pow(s, 60.)) * (1.15 - over);
    c = mix(c, cl, over * .94);
  }
  float a = acos(min(s, 1.));
  if (moon > .02 && a < .08) {
    vec3 r = normalize(cross(sunDir, vec3(0, 1, 0))); vec3 u = cross(r, sunDir);
    vec2 m = vec2(dot(d, r), dot(d, u)) / .027;
    vec4 face = texture(moonFace, m * .48 + .5);
    c = mix(c, pow(face.rgb, vec3(2.2)) * disc * 1.15, smoothstep(.98, .93, length(m)) * moon * moonUp * (1. - over * .6));
  }
  c += glow * disc * (1. - moon) * smoothstep(.021, .017, a) * (1. - over * .8);
  colour = vec4(c, 1.);
}`];

/* ---------- land ---------- */

export const LAND = [`layout(location=0) in vec3 at; layout(location=1) in vec3 normal;
uniform mat4 view; out vec3 p, n;
void main() { p = at; n = normal; gl_Position = view * vec4(at, 1.); }`,
`${AIR}${BUMP}${FALL}
in vec3 p, n; out vec4 colour; uniform float mirror;
void main() {
  if (mirror > .5 && p.y < -.05) discard;
  float far = length(p - eye);
  float a = texture(cloth, p.xz * .011).r, b = texture(cloth, p.xz * .07).g, c = texture(cloth, p.xz * .5).r;
  float wood = smoothstep(3.5, 9., p.y + a * 5.);                         // hills are covered with trees
  float bare = smoothstep(.16, .34, 1. - n.y + (b - .5) * .3) * (1. - wood * .8);
  vec3 grass = mix(vec3(.07, .085, .026), vec3(.19, .18, .06), b * a * 1.7);
  grass = mix(grass, vec3(.24, .16, .085), smoothstep(.55, .72, a * .6 + c * .4) * .45);
  vec3 trees = mix(vec3(.02, .032, .012), vec3(.075, .095, .032), smoothstep(.35, .75, b * .6 + c * .4));
  vec3 rock = mix(vec3(.17, .135, .105), vec3(.34, .29, .24), c);
  vec3 ground = mix(mix(grass, trees, wood), rock, bare);
  float edge = smoothstep(.75, .0, p.y + (b - .5) * .5);
  ground = mix(ground, mix(vec3(.2, .145, .09), vec3(.06, .04, .025), smoothstep(.22, .0, p.y)), edge); // wet sand
  float h = b * .5 + c * .5;
  vec3 m = bump(normalize(n), p, mix(h * .5, (b + c) * 1.5, wood), .9 * smoothstep(190., 24., far));
  vec3 light = daylight(p, m, far < 130. ? lightHere(p, n) : 1.);
  colour = vec4(veil(p, ground * light), 1.);
}`];

/* ---------- leaves and reeds: cards that stand there many times ---------- */

const WIND = `vec3 wind(vec3 p, float k) { float t = time * 1.1; return vec3(sin(t + p.x * .5 + p.z * .3) + .4 * sin(t * 2.7 + p.y * 2.), .2 * sin(t * 1.9 + p.x), .5 * cos(t * .8 + p.z * .4)) * k; }`;
export const LEAF = [`layout(location=0) in vec2 corner; layout(location=1) in vec4 at; layout(location=2) in vec4 facing;
uniform mat4 view; uniform vec3 eye; uniform float time; out vec3 p, n; out vec2 uv; out float deep, odd;
${WIND}
void main() {
  odd = fract(at.x * 13.7 + at.z * 7.1);
  vec3 to = normalize(eye - at.xyz);
  vec3 f = normalize(facing.xyz * .8 + to + vec3(odd - .5, fract(odd * 7.) - .5, 0.) * .7);
  vec3 r = normalize(cross(vec3(0., 1., .01), f)); vec3 u = cross(f, r);
  float a = odd * 6.283; vec2 c = corner * 2. - 1.; c = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a));
  p = at.xyz + (r * c.x + u * c.y) * at.w + wind(at.xyz, .03 + .02 * at.w);
  n = facing.xyz; deep = facing.w; uv = corner;
  gl_Position = view * vec4(p, 1.);
}`,
`${AIR}${FALL}
in vec3 p, n; in vec2 uv; in float deep, odd; out vec4 colour; uniform sampler2D leaves; uniform float mirror, plain; uniform vec3 tone;
void main() {
  float a = texture(leaves, uv).a;
  a = plain > .5 ? a : (a - .42) / max(fwidth(a), .0001) + .5;
  if (a < (plain > .5 ? .42 : .05)) discard;
  if (mirror > .5 && p.y < 0.) discard;
  float vein = texture(leaves, uv).r;
  vec3 body = tone * mix(.55, 1.35, vein * .6 + odd * .4);
  vec3 v = normalize(p - eye);
  float away = length(p - eye);
  float dark = mix(.22, 1., deep);
  float shadow = away < 120. ? lightHere(p, n * 2.) : 1.;
  vec3 light = sun * max(dot(n, keyDir) * .7 + .3, 0.) * (.35 + .65 * shadow) * dark + mix(below, above, n.y * .5 + .5) * dark + lampLight(p, n);
  light += sun * pow(max(dot(v, keyDir), 0.), 5.) * 1.4 * deep * vec3(1.25, 1., .45); // the sun shining through
  colour = vec4(veil(p, body * light), clamp(a, 0., 1.));
}`];
export const REED = [`layout(location=0) in vec2 corner; layout(location=1) in vec4 at; layout(location=2) in vec2 lean;
uniform mat4 view; uniform vec3 eye; uniform float time; out vec3 p; out float h, odd;
${WIND}
void main() {
  h = corner.y; odd = fract(at.x * 31.7 + at.z * 17.3);
  vec3 side = normalize(cross(vec3(0, 1, 0), eye - at.xyz));
  p = at.xyz + vec3(lean.x, 0., lean.y) * h * h * at.w + vec3(0., h * at.w, 0.) + wind(at.xyz, .09) * h * h * at.w;
  p += side * corner.x * (1. - h * h) * .0062 * (1. + at.w);
  gl_Position = view * vec4(p, 1.);
}`,
`${AIR}${FALL}
in vec3 p; in float h, odd; out vec4 colour; uniform float mirror;
void main() {
  if (mirror > .5 && p.y < 0.) discard;
  vec3 body = mix(vec3(.035, .045, .014), mix(vec3(.16, .17, .05), vec3(.3, .2, .08), odd), h);
  vec3 v = normalize(p - eye);
  vec3 light = sun * (.3 + 1.3 * pow(max(dot(v, keyDir), 0.), 4.)) * (.3 + .7 * h) + mix(below, above, .7) + lampLight(p, vec3(0., 1., 0.));
  colour = vec4(veil(p, body * light), 1.);
}`];

/* ---------- water ---------- */

export const WATER = [`layout(location=0) in vec3 at; uniform mat4 view; out vec3 p; void main() { p = at; gl_Position = view * vec4(at, 1.); }`,
`${AIR}
in vec3 p; out vec4 colour;
uniform sampler2D reflection, waves, bed; uniform vec2 size; uniform vec4 pane; uniform vec3 deep, shallow; uniform float rough, orange; uniform vec4 rings[10], lampAt[3], canoe[5];
float hash(vec2 q) { vec3 v = fract(vec3(q.xyx) * .1031); v += dot(v, v.yzx + 33.33); return fract((v.x + v.y) * v.z); }
vec2 drops(vec2 q, float shift) { // rain: each cell has a drop of its own, again and again
  q = q * 1.5 + shift; vec2 cell = floor(q); float h = hash(cell); float life = fract(time * (.7 + h * .5) + h * 7.);
  vec2 c = fract(q) - .5 - (vec2(hash(cell + 5.), hash(cell + 9.)) - .5) * .5; float d = length(c);
  float r = life * .42; float w = exp(-pow((d - r) * 34., 2.)) * (1. - life) * step(d, .46);
  return c / max(d, .01) * w * sin((d - r) * 60.);
}
void main() {
  vec3 v = p - eye; float far = length(v); v /= far;
  float calm = 1. / (1. + far * .035);
  vec2 t = vec2(time * .011, time * .019);
  vec2 s = texture(waves, p.xz * .042 + t).rg * .9 + texture(waves, p.zx * vec2(.13, -.13) - t * 1.7).rg * .55 + texture(waves, p.xz * .45 + t * 3.1).rg * .42 * smoothstep(60., 8., far);
  float patch_ = texture(cloth, p.xz * .006 + time * .0012).r;              // breezes that come and go
  s *= rough * mix(.35, 1.25, smoothstep(.35, .65, patch_));
  if (rain > .02 && far < 34.) s += (drops(p.xz, 0.) + drops(p.zx, 3.7) + drops(p.xz * 1.6, 9.1)) * rain * 1.5 * smoothstep(34., 6., far);
  for (int i = 0; i < 10; i++) {
    vec2 c = p.xz - rings[i].xy; float d = length(c); float age = rings[i].z;
    s += c / max(d, .05) * rings[i].w * sin((d - age * 1.7) * 7.) * exp(-pow((d - age * 1.7) * 1.1, 2.)) * exp(-age * .8);
  }
  for (int i = 0; i < 5; i++) { // the wake: two low waves that open behind a canoe
    vec2 c = p.xz - canoe[i].xy; float behind = -c.x * sign(canoe[i].z) + 2.4; if (behind < 0. || behind > 26.) continue;
    float side = abs(c.y) - .2 - behind * .17; float w = exp(-side * side * 5.) * (1. - exp(-behind * .9)) * exp(-behind * .13) * abs(canoe[i].z) * canoe[i].w;
    s += vec2(-sign(canoe[i].z) * .5, sign(c.y)) * w * sin(side * 5. + 1.) * 2.6;
  }
  vec3 n = normalize(vec3(-s.x * .085, 1., -s.y * .085));
  float fres = .025 + .975 * pow(1. - max(dot(n, -v), 0.), 5.);
  fres = mix(fres, 1., smoothstep(30., 260., far) * .4);
  vec2 q = gl_FragCoord.xy / size;
  q += vec2(-s.x * .03, -abs(s.y) * .045 - s.y * .02) * mix(.35, 1., calm) * (pane.zw - pane.xy); // the pane is the part of the picture the lake has
  vec3 mirrored = texture(reflection, clamp(q, pane.xy + .002, pane.zw - .002)).rgb;
  float depth = texture(bed, (p.xz - vec2(-130., -110.)) / vec2(260., 140.)).r * 2.;
  if (abs(p.x) > 128. || p.z < -108.) depth = 2.;
  vec3 body = mix(shallow, deep, smoothstep(.0, 1.5, depth)) * (above * .9 + sun * .12 * max(keyDir.y, 0.) + .06);
  vec3 c = mix(body, mirrored, clamp(fres * 1.08, 0., 1.));
  vec3 h = normalize(normalize(sunDir) - v);
  float spread = mix(900., 180., smoothstep(4., 90., far));
  vec3 rough_ = normalize(vec3(-s.x * .16, 1., -s.y * .16));
  c += (sun * .9 + glow) * pow(max(dot(rough_, h), 0.), spread) * mix(5., 2.2, moon) * (1. - rain * .6);
  for (int i = 0; i < 3; i++) { vec3 l = lampAt[i].xyz - p; l.y = max(l.y, .3); vec3 k = normalize(normalize(l) - v); c += vec3(1.5, .66, .2) * lamps * lampAt[i].w * pow(max(dot(rough_, k), 0.), 240.) * .9; }
  c.g = max(c.g, min(c.r, c.b) * .94); // blue pictures and warm lamps meet in the water: their mix must not turn violet
  colour = vec4(veil(p, c), smoothstep(-.02, .16, depth));
}`];

/* ---------- solid things ---------- */

/* `scene` 0 is the studio where the camera stands, 1 the lake, 2 the hall of the picture house. */
/* What stands round the camera and shines on it, seen in the direction `d`. */
const LAMPS = `uniform float faint; uniform vec3 behind;
float soft(vec3 d, vec3 c, vec3 r, vec2 half_, float blur) { // a lamp with a wide cloth in front of it
  vec3 u = normalize(cross(c, r)); float k = dot(d, c); if (k <= 0.) return 0.;
  vec2 q = abs(vec2(dot(d, normalize(cross(u, c))), dot(d, u)) / k) - half_;
  return smoothstep(blur, -blur, q.x) * smoothstep(blur, -blur, q.y);
}
vec3 studio(vec3 d, float rough) {
  float b = .04 + rough * 1.1;
  vec3 c = mix(vec3(.02, .009, .003), vec3(.085, .042, .018), smoothstep(-.4, .9, d.y));
  c += sun * .9 * soft(d, normalize(vec3(keyDir.x * .9, keyDir.y * .7 + .25, .62)), vec3(0, 1, 0), vec2(.5, .34), b) / (1. + rough * 1.4);
  c += (glow + sun * .4) * .7 * soft(d, normalize(vec3(-1., .12, .28)), vec3(0, 1, 0), vec2(.16, .9), b) / (1. + rough);
  c += behind * soft(d, normalize(vec3(-.3, .66, -.7)), vec3(0, 1, 0), vec2(1., .42), b + .16); // the room behind it, on every edge
  if (faint > .5) return c + vec3(.06, .036, .018); // seen in the table
  c += (glow + sun * .4) * .5 * soft(d, normalize(vec3(1., .3, .1)), vec3(0, 1, 0), vec2(.12, .9), b) / (1. + rough);
  c += (vec3(.3, .19, .1) + sun * .1 + glow * .12) * soft(d, normalize(vec3(-.12, .34, 1.)), vec3(0, 1, 0), vec2(1.1, .3), b + .3);
  c += vec3(.5, .4, .3) * .5 * soft(d, normalize(vec3(.1, 1., -.1)), vec3(1, 0, 0), vec2(1., .5), b);
  return c;
}`;
export const SOLID = [`layout(location=0) in vec3 at; layout(location=1) in vec3 normal; layout(location=2) in vec2 place; layout(location=3) in vec3 tint; layout(location=4) in float stuff;
uniform mat4 view, model; uniform vec3 stretch; out vec3 p, n, own, tone; out vec2 uv; flat out int kind;
void main() { vec4 w = model * vec4(at, 1.); p = w.xyz; own = at; n = mat3(model) * (normal * stretch); uv = place; tone = tint; kind = int(stuff + .5); gl_Position = view * w; }`,
`${AIR}${BUMP}${FALL}
in vec3 p, n, own, tone; in vec2 uv; flat in int kind; out vec4 colour; ${LAMPS}
#ifdef HALL
const int scene = 2; const float pushed = 0.; uniform float hall, screenLit; uniform vec3 screenAt, screenLight;
#else
uniform int scene; uniform float mirror, bead, engrave, hall, screenLit; uniform vec3 screenAt, screenLight; uniform sampler2D names, logo, marks; uniform vec4 within; uniform mat4 model; uniform vec3 frameAt; uniform vec2 cup; uniform float out_, chosen, warm, pushed, gone, word, run, wet; uniform vec2 crop; uniform vec3 neon, tower;
vec3 window_(vec3 d) { // what black glass shows: a tall window on the left with its bars, and a strip of light on the right
  vec3 c = normalize(vec3(-.46, .1, .88)), r = vec3(0., 1., 0.), u = normalize(cross(c, r)); float k = max(dot(d, c), .001);
  vec2 q = vec2(dot(d, normalize(cross(u, c))), dot(d, u)) / k; vec2 bars = smoothstep(.006, .016, abs(vec2(q.x - .06, abs(q.y) - .0)));
  vec3 l = (sun * .8 + glow * .5 + .25) * smoothstep(.02, -.02, abs(q.x - .06) - .34) * smoothstep(.02, -.02, abs(q.y) - .13) * bars.x * bars.y * step(.0011, k);
  return l + (glow * .3 + sun * .12 + .08) * soft(d, normalize(vec3(.62, .1, .78)), vec3(0, 1, 0), vec2(.05, .8), .03) + vec3(.01, .006, .004);
}
#endif
vec3 around(vec3 d, float rough) {
#ifndef HALL
  if (scene == 0) return studio(d, rough);
  if (scene == 1) { vec3 c = air(vec3(d.x, abs(d.y), d.z)) * mix(.45, 1., smoothstep(-.25, .25, d.y)); return mix(c, vec3(dot(c, vec3(.3, .5, .2))), .6); }
#endif
  vec3 l = normalize(screenAt - p);
  return vec3(.03, .012, .004) + vec3(.62, .33, .15) * (.3 + hall) * (smoothstep(.1, .9, d.y) * .8 + smoothstep(.3, 1., d.z) * .7) + screenLight * screenLit * pow(max(dot(d, l), 0.), mix(60., 6., rough)) + vec3(.5, .2, .06) * hall * pow(max(abs(d.x), 0.), 6.) * .5;
}
vec3 hallLight(vec3 m) {
  vec3 l = screenAt - p; float d = length(l); l /= d;
  vec3 c = screenLight * screenLit * 9. * max(dot(m, l) * .85 + .15, 0.) * max(-l.z * 1.2 + .1, .04) / (1. + d * d * .16);
  float z = round((p.z + 63.) / 3.2) * 3.2 - 63.;
  for (float s = -1.; s < 2.; s += 2.) { vec3 k = vec3(screenAt.x + s * 5.1, 2.9, z) - p; float e = dot(k, k); c += vec3(1.7, .7, .22) * hall * max(dot(m, k) / sqrt(e) * .7 + .3, 0.) / (1. + e * .5); }
  return c + vec3(.03, .015, .008) * (.3 + hall);
}
void main() {
#ifndef HALL
  if (mirror > .5 && p.y < -.02) discard;
  if (gone > 0.) { vec2 q = floor(gl_FragCoord.xy); if (fract(52.9829 * fract(dot(q, vec2(.06711, .00584)))) < gone) discard; } // it goes into the mist
  if (within.w > 0. && length(cross(p, within.xyz)) > within.w) discard; // the blades stay inside the barrel
#endif
  vec3 m = normalize(n); vec3 v = normalize(eye - p); if (scene != 1 && dot(m, v) < 0.) m = -m;
#ifndef HALL
  if (kind == 17) { colour = vec4(tone + window_(reflect(-v, m)) * (.05 + .95 * pow(1. - max(dot(m, v), 0.), 5.)), 1.); return; } // black glass
#endif
  vec3 body = tone; float metal = 0., rough = .8, gleam = 1.; vec3 shine = vec3(0.);
  vec4 grit = texture(cloth, own.xy * .21 + own.z * .13);
  float close = smoothstep(60., 8., length(p - eye));
  if (kind == 0) { float g = texture(cloth, (own.xy + own.zz) * 1.3).a; body *= .82 + .3 * grit.r; m = bump(m, p, g * .004, close); rough = .9; }
  else if (kind == 1 || kind == 14) { vec2 q = uv * vec2(.12, 1.6) + tone.rg * 7.; float g = texture(cloth, q).r * .7 + texture(cloth, q * vec2(2., 7.)).a * .3; body *= .45 + 1.1 * g; m = bump(m, p, g * .01, close); rough = kind == 14 ? .26 : .62; }
  else if (kind == 2) { metal = 1.; float g = texture(cloth, vec2(own.x * .06 + own.z * .05, own.y * 5.)).a; rough = .2 + g * .16; body *= (.86 + g * .22) * (1. - pushed * .5); m = bump(m, p, texture(cloth, own.xy * 1.6).a * .0003, 1.); } // a key that is down lies in the shade of its bed
  else if (kind == 3) { rough = .36; body = tone * (.8 + .4 * grit.a); m = bump(m, p, texture(cloth, own.xy * 2.5 + own.z).a * .0006, 1.); gleam = 1.5; }
  else if (kind == 4) { vec2 q = uv * 1.15; float g = texture(cloth, q).b; float h = smoothstep(.0, .55, g); m = bump(m, p, -h * .009, 1.); body *= .5 + .7 * (1. - h); rough = .5; }
  else if (kind == 5) { rough = 1.; body *= .7 + .5 * texture(cloth, uv * .8).a; shine = tone * pow(1. - max(dot(m, v), 0.), 3.) * .5; gleam = .1;
#ifndef HALL
    shine *= hallLight(m);
#endif
  }
  else if (kind == 6) { shine = tone * (scene == 2 ? .25 + hall : lamps); }
#ifndef HALL
  else if (kind == 7) { rough = .05; gleam = 2.4; shine = tone * lamps * (scene == 1 ? 1. : 0.); if (scene == 1 && p.y < 4.6) { float fold = sin(p.x * 9. + sin(p.x * 23.) * .7); shine *= mix(.34, 1.15, smoothstep(1., 4.2, p.y)) * (.8 + .2 * fold) * mix(vec3(1., .74, .5), vec3(1.), smoothstep(1., 3.6, p.y)); } if (scene == 1 && p.y > 4.6) shine = shine.r * .62 * tower * (.9 + .1 * sin(time * 7. + p.y * 2.) * step(1.1, tower.r)); body = vec3(.01); }
  else if (kind == 9) { float a = texture(cloth, own.xz * .17 + own.y * .11).r, b = texture(cloth, own.xy * .62 + own.z * .43).g; body *= .55 + .9 * mix(a, b, .5); m = bump(m, p, a * .34 + b * .12, .9); rough = .95; gleam = .5; if (wet > .01) { body *= 1. - .45 * wet; rough = mix(.95, .12, wet * smoothstep(.3, .9, m.y)); gleam = .5 + 1.1 * wet; } }
  else if (kind == 10) { float g = texture(cloth, uv * vec2(1.4, .22)).r; body *= .5 + g; m = bump(m, p, g * .05, 1.); rough = 1.; gleam = .3; }
  else if (kind == 11) { // the ring with the names cut into it, filled with paint, and lit where the sun stands
    vec2 q = own.xy / 2.5 + .5; vec4 cut = texture(names, q);
    m = bump(m, p, -(cut.r + cut.g + cut.b) * .012, 1.); float g = texture(cloth, vec2(atan(own.y, own.x) * .02, length(own.xy) * 9.)).a;
    rough = .3 + g * .14; body = vec3(.012, .009, .007); metal = .2;
    float near = exp(-pow((degrees(atan(own.y, own.x)) - bead) / 15., 2.));
    body = mix(body, vec3(.86, .78, .68), cut.r); body = mix(body, vec3(.7, .6, .5) * .5, cut.g); body = mix(body, vec3(1., .4, .03), cut.b);
    shine = cut.r * (vec3(.16, .12, .08) + vec3(2.6, 1.15, .28) * near) * engrave + cut.g * vec3(.06, .04, .026) + cut.b * vec3(.5, .17, .01);
    shine += vec3(1.6, .62, .12) * exp(-pow((degrees(atan(own.y, own.x)) - bead) / 5., 2.)) * smoothstep(.06, .0, abs(length(own.xy) - .8)) * 1.5;
  }
  else if (kind == 12) { rough = .36; gleam = 1.5; vec4 cut = texture(logo, uv); vec3 paint_ = cut.r > .5 ? vec3(1., .4, .03) : vec3(.88, .8, .7); body = mix(tone, paint_, cut.a); shine = (scene == 0 ? tone * (1. - cut.a) * (.1 + max(lamps - 1., 0.) * 5.5) * step(.1, tone.r) : vec3(0.)) + paint_ * cut.a * (cut.r > .5 ? .34 : .13) + (scene == 0 ? vec3(1., .5, .16) * cut.a * max(lamps - 1., 0.) * 1.1 : scene == 1 ? paint_ * cut.a * lamps * .9 + tone * lamps * .3 * (1. - cut.a) : vec3(0.)); } // the logo, ivory and orange on the enamel
#endif
  else if (kind == 13) { rough = .4; shine = tone * (.1 + (scene == 0 ? max(lamps - 1., 0.) * 5.5 : 0.)) + vec3(2.6, .66, .03) * pushed; } // the release of the camera lights up from inside
#ifndef HALL
  else if (kind == 18) { float g = texture(cloth, (own.xy + own.zz) * 2.6).a; body *= .6 + .8 * g; m = bump(m, p, g * .0024, 1.); rough = .92; gleam = .3; } // rubber
  else if (kind == 19) { float g = texture(cloth, own.xy * 3.1 + own.z).a; body *= .7 + .6 * g; m = bump(m, p, g * .0012, 1.); rough = .46; gleam = .5; } // metal with a black skin
  else if (kind == 20) { // the numbers of a control, and more light on the one that counts
    vec4 cut = texture(marks, uv); float near = exp(-pow((fract(uv.x - chosen + .5) - .5) * 17., 2.)); m = bump(m, p, -(cut.r + cut.b) * .004, 1.);
    rough = .34; gleam = 1.3; body = mix(mix(vec3(.014, .01, .008), vec3(.86, .78, .68), cut.r), vec3(.4, .33, .27), cut.b);
    body *= 1. - cut.r * near * .8; shine = cut.r * mix(vec3(.1, .072, .048), vec3(3., .9, .05) * (.7 + .6 * warm), near) + cut.b * vec3(.05, .034, .02);
  }
  else if (kind == 29) { // a drum with numbers; warm is how fast it rolls, and it gets darker where it goes round
    float cut = 0.; for (float i = -2.; i < 2.5; i++) cut += texture(marks, uv + vec2(0., i * warm)).r; cut *= .2;
    float deep = smoothstep(.47, .14, abs(normalize(n).y)); rough = .42; gleam = .9;
    body = mix(vec3(.013, .009, .007), vec3(.88, .79, .68), cut) * (.12 + .88 * deep); shine = cut * vec3(.44, .31, .19) * deep;
  }
  else if (kind == 30) { // the round window: a wheel of glasses lies behind it, orange and daylight in turns, each with the icon of its room
    vec3 e = normalize(transpose(mat3(model)) * v); vec2 q = own.xy - e.xy / max(e.z, .3) * .035; q.y += .34; // it lies a little deeper than the rim
    float a = chosen * 1.5708, c = cos(a), s = sin(a); q = mat2(c, s, -s, c) * q;
    float slot = round(atan(q.x, q.y) / 1.5708); a = slot * 1.5708; c = cos(a); s = sin(a); q = mat2(c, s, -s, c) * q - vec2(0., .34);
    float which = mod(slot + 8., 2.), r = length(q), glass = smoothstep(.15, .146, r), edge = smoothstep(.012, .0, abs(r - .153));
    vec3 light = mix(vec3(1., .33, .02), vec3(1., .74, .46), which);
    vec4 cut = texture(marks, vec2((clamp(q.x / .31 + .5, .01, .99) + which) * .5, q.y / .31 + .5));
    float deep = smoothstep(.168, .13, length(own.xy)); rough = .3; gleam = .7;
    body = mix(vec3(.05, .04, .032), light * .012, glass) + edge * .16;
    shine = glass * deep * light * (cut.r * 1.5 + cut.g * .5 + .03) * (1. + .7 * warm);
  }
  else if (kind == 36) { // a bulb: each has its number, and the light runs from one to the next
    float on = .55 + .45 * sin(time * 3.2 - uv.x * 1.5708); shine = tone * (mix(.16, .45, run) + run * .95 * on * on); body = tone * .12 + .1; rough = .2; }
  else if (kind == 37) { shine = neon * (.9 + .1 * sin(time * 1.3 + own.x)); body = vec3(.5, .46, .4); rough = .15; } // a glass tube
  else if (kind == 38) { // cloth: striped where it counts along, and the sun comes through
    body = mix(vec3(.7, .2, .02), tone, step(.5, fract(uv.x))); if (uv.x == .25) body = tone; m = bump(m, p, sin(uv.x * 6.28) * .01, 1.); rough = 1.; gleam = .3; shine = body * sun * .16 * max(dot(-m, keyDir), 0.); }
  else if (kind == 35) { // the photograph at the bottom of the lens, in orange, with the word over it; crop makes it fill the round, cup lets it lie deeper than its glass
    float r = length(uv - .5) * 2.; vec2 q = (uv - .5) * (crop.x > 0. ? vec2(1., crop.y) : vec2(1.)) * (.86 + .1 * r * r) + .5 + cup; vec3 t = texture(marks, q).rgb;
    float g = smoothstep(.02, .95, dot(t, vec3(.3, .59, .11))); vec3 o = g < .5 ? mix(vec3(.1, .026, 0.), vec3(.86, .34, .012), g * 2.) : mix(vec3(.86, .34, .012), vec3(1., .8, .46), g * 2. - 1.);
    o = mix(o, t * vec3(1., .72, .42), .16) * (1. - .8 * smoothstep(.5, 1.02, r));
    vec2 w = (uv - .5) * 1.72 + .5; float cut = texture(logo, w).a, under = textureLod(logo, w + vec2(-.012, .018), 3.5).a;
    o = mix(o * (1. - .5 * under), vec3(1., .955, .88), cut);
    body = vec3(0.); rough = .3; gleam = .2; shine = -log(1. - min(pow(o, vec3(2.2)), vec3(.985))) * lamps;
  }
  else if (kind == 39) { // the foyer behind the doors: a long room that is only worked out, so that it has depth when you pass
    vec3 d = normalize(p - eye), q0 = vec3(own.xy, 0.); vec2 half_ = vec2(1.18, 1.42); float tx = ((d.x > 0. ? half_.x : -half_.x) - q0.x) / d.x, ty = ((d.y > 0. ? half_.y : -half_.y) - q0.y) / d.y, tz = -7.5 / min(d.z, -.001), t = min(tx, min(ty, tz));
    vec3 q = q0 + d * t, c; float bay = fract(-q.z / 1.5) - .5, deep = -q.z / 7.5;
    if (t == tz) { // at its end the curtain of the hall, with the light of the film between its halves
      float gap = .1 + .05 * (1. - q.y / half_.y), x = abs(q.x), fold = .5 + .5 * sin(q.x * 26. + sin(q.x * 9.) * 1.4), arch = length(vec2(q.x, max(q.y - .35, 0.))) - .86;
      c = mix(vec3(.2, .022, .006), vec3(.8, .12, .022), fold) * (.7 + .5 * smoothstep(1.2, -1.2, q.y)); c = mix(c, vec3(1.9, .62, .12), smoothstep(gap, gap * .5, x)); c += vec3(.9, .3, .06) * exp(-x * 5.);
      c = mix(c, vec3(.8, .3, .065), smoothstep(.07, .05, abs(arch - .03))); c = mix(c, vec3(.2, .07, .024), smoothstep(.08, .1, arch));
    } else if (t == ty && d.y < 0.) { float x = abs(q.x); c = mix(vec3(.5, .055, .014), vec3(.17, .08, .034), smoothstep(.62, .64, x)); c = mix(c, vec3(1.1, .5, .13), smoothstep(.03, .015, abs(x - .66))); c *= .5 + .9 * deep; c += vec3(1.1, .4, .08) * exp(-abs(q.x) * 4.) * deep * deep; c += vec3(.5, .2, .05) * exp(-bay * bay * 22.) * smoothstep(.5, 1.1, x); }
    else if (t == ty) { vec2 k = vec2(q.x, bay * 1.5); c = vec3(.46, .17, .05) + vec3(3.2, 1.35, .36) * smoothstep(.2, .17, length(k)) + vec3(.7, .27, .06) * exp(-dot(k, k) * 7.); }
    else { vec2 k = vec2(bay * 1.5, q.y - .3); float fan = smoothstep(.0, .3, k.y + .16) * smoothstep(.3, .1, length(k)); c = vec3(.56, .13, .03) * (.55 + .5 * exp(-dot(k, k) * 1.4)) + vec3(2.6, 1.1, .28) * fan + vec3(.6, .22, .05) * exp(-dot(k, k) * 6.); c *= mix(.45, 1., smoothstep(.47, .43, abs(bay))); if (q.y < -.66) c = c * vec3(.5, .42, .36); c = mix(c, vec3(1., .45, .12), smoothstep(.025, .01, abs(q.y + .66))); }
    body = vec3(0.); rough = .5; gleam = 0.; shine = c * lamps;
  }
  else if (kind == 15) { body = vec3(0.); rough = .3; shine = mix(mix(below, low, smoothstep(0., .44, uv.y)), middle, smoothstep(.5, 1., uv.y)) * .7; } // the lake on the screen, as the table mirrors it
  else if (kind == 8) { // coated glass: the lamps in front, and their small coloured echoes from the elements behind
    float edge = pow(1. - max(dot(m, v), 0.), 5.);
    vec3 a = studio(reflect(-v, m), .02) * (.06 + .9 * edge) * vec3(1., .84, .62);
    vec3 b = studio(reflect(-v, normalize(vec3(-m.xy * .9, m.z))), .05) * .085 * vec3(.3, .95, .74);
    vec3 d = studio(reflect(-v, normalize(vec3(-m.xy * 2.1, m.z))), .04) * .075 * vec3(1., .42, .08);
    colour = vec4(a + b + d, 1.); return;
  }
#endif
  if (kind == 14 && scene == 2) gleam = 1.;
  float face = max(dot(m, v), 0.);
  vec3 base = mix(vec3(.04) * gleam, body, metal);
  vec3 bounce = base + (max(vec3(1. - rough), base) - base) * pow(1. - face, 5.);
  vec3 mirror_ = around(reflect(-v, m), rough); if (scene == 2) mirror_ = min(mirror_, vec3(.9)); // no sparks on thin edges
#ifdef HALL
  vec3 lit = hallLight(m), c = body * (1. - metal * .5) * lit + mirror_ * bounce + shine * (kind == 5 ? lit : vec3(1.));
  colour = vec4(c, 1.);
#else
  vec3 c;
  if (scene == 0) {
    vec3 key = normalize(vec3(keyDir.x * .9, keyDir.y * .7 + .25, .62));
    vec3 light = sun * max(dot(m, key) * .8 + .2, 0.) * .42 + vec3(.05, .026, .012) + glow * .07 * max(-m.x, 0.);
    float fallen = 1.;
    vec3 from = transpose(mat3(model)) * key; // the light as the camera sees it, however it is turned
    if (own.z > .3 && own.z < .68) fallen = mix(1., mix(.1, 1., smoothstep(.98, 1.9, length(own.xy + from.xy * vec2(.46, .56)))), smoothstep(0., .3, from.z));
    if (own.z < -.5 && own.z > -.64) { // the screen and the eyepiece throw a little shade on the back
      vec2 w = own.xy - from.xy * vec2(.1, .12) * (1. + out_ * 3.), q = abs(w - vec2(0., frameAt.z)) - frameAt.xy; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
      fallen = mix(.22, 1., smoothstep(-.04, .16 + out_ * .7, d)) * mix(.3, 1., smoothstep(-.02, .2, length(w - vec2(0., cup.x)) - cup.y));
    }
    if (own.y < -1.05) fallen *= .7;
    c = body * (1. - metal) * light * fallen + mirror_ * bounce * mix(fallen, 1., .25);
  } else if (scene == 1) {
    float s = length(p - eye) < 130. ? lightHere(p, normalize(n)) : 1.;
    c = body * (1. - metal) * daylight(p, m, s) + mirror_ * bounce * (kind == 9 ? .12 + wet * .8 : kind == 10 ? .12 : .8 * (1. - rough * .7)) + body * metal * lampLight(p, m) * .6;
  } else c = body * (1. - metal) * hallLight(m) + mirror_ * bounce + body * metal * hallLight(m) * .5;
  c += shine;
  colour = vec4(scene == 1 ? veil(p, c) : c, 1.);
#endif
}`];
/* The same for the cinema alone, with only what stands in it. It is more than twice as quick there: the lamps are worked out once,
   and nothing is cut away, so the graphics card can leave out what lies behind something else. */
export const HALL_SOLID = SOLID.map((source) => `#define HALL\n${source}`);
/* The iris: curved blades of thin dark steel, each on its own pin at the rim. The edge of a blade is part of a circle as wide as
   the barrel; as the blade swings on its pin, the middle of that circle moves away from the middle of the lens by `away`, and
   the opening is what lies inside all the circles. Every blade lies over the next one, all the way round.
   `first` is where the middle of the first circle lies, `roll` how much the blades are moving. */
export const BLADES = 10, CURVE = 0.67; // how many, and the radius of their edge
export const IRIS = [`layout(location=0) in vec3 at; uniform mat4 view, model; out vec3 p, own;
void main() { vec4 w = model * vec4(at, 1.); p = w.xyz; own = at; gl_Position = view * w; }`,
`${AIR}${LAMPS}
in vec3 p, own; out vec4 colour; uniform mat4 model; uniform float away, first, roll;
const int N = ${BLADES}; const float CURVE = ${CURVE}, THICK = .011;
vec2 middleOf(int i) { float a = first + float(i) * 6.2831853 / float(N); return vec2(cos(a), sin(a)) * away; }
/* One blade at the place x: c is the middle of its circle, deep how far from its edge, over the shade of the one above. */
vec3 steel(vec2 x, vec2 c, float deep, float over, vec3 v, float px) {
  vec2 g = normalize(x - c), t = vec2(-g.y, g.x), k = normalize(c + 1e-5);
  float along = atan(dot(g, vec2(-k.y, k.x)), dot(g, k)); // the brushed lines run along the blade and turn with it
  float brush = texture(cloth, vec2(along * .16, deep * 3.6)).a, fine = texture(cloth, vec2(along * .3 + .4, deep * 11.)).a;
  // thin steel is never quite flat: it bends down from its edge, and twists a little while it swings
  vec3 m = vec3(g * (mix(.3, .03, smoothstep(0., .34, deep)) + (brush - .5) * .07) + t * (.07 + roll * .3) * (1. - deep * 1.6), 1.);
  float cut = smoothstep(THICK + px, THICK - px, deep); // its edge has a thickness of its own, which looks into the opening
  m = normalize(mix(m, vec3(-g * 1.15, .8), cut));
  m = normalize(mat3(model) * m);
  float rough = .2 + fine * .22, face = max(dot(m, v), 0.);
  vec3 base = mix(vec3(.19, .158, .13), vec3(.52, .43, .34), cut) * (.8 + .4 * fine);
  vec3 c_ = studio(reflect(-v, m), rough) * (base + (1. - rough) * .5 * pow(1. - face, 5.));
  c_ += base * .05 * (sun * max(dot(m, normalize(vec3(keyDir.x * .9, keyDir.y * .7 + .25, .62))), 0.) + glow);
  return c_ * over;
}
void main() {
  vec2 x = own.xy; float r = length(x), px = length(fwidth(x)) * .6;
  vec3 v = normalize(eye - p), key = transpose(mat3(model)) * normalize(vec3(keyDir.x * .9, keyDir.y * .7 + .25, .62));
  float d[N]; int top_ = -1; float nearest = -9.;
  for (int i = 0; i < N; i++) { d[i] = length(x - middleOf(i)) - CURVE; nearest = max(nearest, d[i]); }
  for (int i = 0; i < N; i++) if (d[i] > -px && d[(i + N - 1) % N] <= -px) top_ = i;
  float rim = smoothstep(.67, .55, r); // it gets dark where they go into the barrel
  if (top_ < 0) {
    if (nearest < 0.) { colour = vec4(0., 0., 0., .85 * exp(nearest / .05)); return; } // the opening, with the shade of the blades on what lies behind
    top_ = 0; for (int i = 1; i < N; i++) if (d[(i + N - 1) % N] < d[(top_ + N - 1) % N]) top_ = i; // the very middle, when they are shut
  }
  int above_ = (top_ + N - 1) % N, under = (top_ + 1) % N;
  vec2 lean = key.xy * .035;
  // the shade a blade throws on the next one: deep where they touch, soft further away
  #define SHADE(i) (1. - .56 * exp(min(d[i], 0.) / .02) - .42 * exp(min(length(x + lean - middleOf(i)) - CURVE, 0.) / .1))
  float whole = clamp(d[top_] / px * .5 + .5, 0., 1.);
  vec4 c = vec4(steel(x, middleOf(top_), max(d[top_], 0.), SHADE(above_), v, px), 1.);
  if (whole < 1.) {
    vec4 below_ = d[under] > -px ? vec4(steel(x, middleOf(under), max(d[under], 0.), SHADE(top_), v, px), 1.) : vec4(0., 0., 0., .85);
    c = mix(below_, c, whole);
  }
  colour = vec4(c.rgb * mix(.12, 1., rim), c.a);
}`];
/* For shadows only the place matters. */
export const SHADE_SOLID = [`layout(location=0) in vec3 at; uniform mat4 view; void main() { gl_Position = view * vec4(at, 1.); }`, 'void main() {}'];

/* The screen of the camera. `picture` is the lake, drawn for it alone; `looks` gives it the depth of a good display and goes
   to 0 in a flight, when the lake itself takes its place. With `only` there are just the round corners, over what is there. */
export const DISPLAY = [`layout(location=0) in vec3 at; layout(location=2) in vec2 place; uniform mat4 view, model; out vec2 uv;
void main() { uv = place; gl_Position = view * model * vec4(at, 1.); }`,
`in vec2 uv; out vec4 colour; uniform sampler2D picture, marks; uniform vec2 shape; uniform float looks, round_, only, lit, shown;
void main() {
  vec2 q = (uv - .5) * shape, far = abs(q) - shape * .5 + round_; float out_ = length(max(far, 0.)) + min(max(far.x, far.y), 0.) - round_;
  float edge = smoothstep(-.5, .5, out_ / max(fwidth(out_), .00001)); vec3 black = vec3(.003, .002, .002);
  if (only > .5) { colour = vec4(black, edge * step(.0005, round_)); return; }
  vec2 e = 1. / vec2(textureSize(picture, 0));
  vec3 c = texture(picture, uv).rgb;
  { // crisp, and never beyond its neighbours
    vec3 a = texture(picture, uv + vec2(e.x, 0.)).rgb, b = texture(picture, uv - vec2(e.x, 0.)).rgb, d = texture(picture, uv + vec2(0., e.y)).rgb, f = texture(picture, uv - vec2(0., e.y)).rgb;
    a /= 1. + a; b /= 1. + b; d /= 1. + d; f /= 1. + f; vec3 m = c / (1. + c), low = min(m, min(min(a, b), min(d, f))), high = max(m, max(max(a, b), max(d, f)));
    m = clamp(m + (m * 4. - a - b - d - f) * .5 * looks, low, high); c = m / max(1. - m, .001);
  }
  float l = max(dot(c, vec3(.3, .56, .14)), .0001); vec3 rich = c * pow(min(l, 1.6) / .5, .42); rich = max(mix(vec3(dot(rich, vec3(.3, .56, .14))), rich, .9), 0.);
  c = mix(c, rich, looks);
  vec2 g = shape * .5 - .1 - abs(q), px = fwidth(q); // four fine corners, then what is written along the foot of the picture
  float along = step(-.004, min(g.x, g.y)) * step(max(g.x, g.y), .09), corner = along * smoothstep(.0035 + px.x, .0035, min(abs(g.x), abs(g.y)));
  c = mix(c, vec3(1.5, 1.36, 1.16), corner * .8 * shown);
  float foot = .09375 * shape.x / shape.y; vec4 ink = texture(marks, vec2(uv.x, uv.y / foot), -.7) * step(uv.y, foot); c = mix(c, min(c, vec3(.7)), min(ink.a * 3., 1.) * shown); // glare never swallows the letters
  c = mix(c, pow(ink.rgb, vec3(2.2)) * 1.5, ink.a * shown);
  colour = vec4(mix(c * lit, black, edge), 1.);
}`];

/** The photograph in the lens, made of round grains of light. As in a negative, what was dark glows (see js/home-opening.js). */
export const PREVIEW = [`layout(location=0) in vec2 cell; uniform mat4 view, model; uniform sampler2D photo; uniform vec4 crop; uniform float time, rise, deep, radius, grain; out vec4 tint;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec2 flow(vec2 p) { return vec2(sin(p.y * 7. + time * .7) + sin(p.y * 13. - p.x * 5. + time * 1.1) * .6, cos(p.x * 6. - time * .6) + cos(p.x * 11. + p.y * 6. + time * .9) * .6); }
void main() {
  float own = hash(cell), other = hash(cell + 7.), arrived = smoothstep(0., 1., clamp(rise * 1.6 - own * .6, 0., 1.)), flight = (1. - arrived) * .8;
  float bright = smoothstep(.62, .08, dot(textureLod(photo, crop.xy + cell * crop.zw, 1.).rgb, vec3(.3, .59, .11)));
  vec2 p = cell + flow(cell) * (.003 + bright * .006) + (vec2(own, other) - .5) * 1.3 * flight + flow(cell * 2.) * .11 * flight;
  gl_Position = view * model * vec4(p * radius, deep, 1.);
  float twinkle = .86 + .14 * sin(time * (1. + own * 3.) + other * 6.28), rim = smoothstep(1., .72, length(cell));
  gl_PointSize = max(1., grain / gl_Position.w * (pow(bright, .8) * 1.16 + .12 + flight * .24) * twinkle * arrived);
  vec3 orange = mix(vec3(.56, .24, .04), mix(vec3(.98, .5, .06), vec3(1., .86, .62), smoothstep(.6, 1., bright) * mix(.14, 1., step(.84, own))), smoothstep(0., .6, bright));
  tint = vec4(pow(orange, vec3(2.2)) * 2.6, smoothstep(0., .16, bright + .035 + flight * .2) * arrived * mix(.35, 1., rim));
}`, `in vec4 tint; out vec4 colour; void main() { float a = smoothstep(.5, .3, length(gl_PointCoord - .5)) * tint.a; if (a < .01) discard; colour = vec4(tint.rgb * a, a); }`];

/* ---------- pictures standing in the room ---------- */

const TRULY = `vec3 truly(vec3 c, float gain) { return -log(1. - min(pow(c, vec3(2.2)), vec3(.985))) / gain; }`;
/* `mode` 0 a photograph, 1 a boat, 2 a lit sign, 3 a seat, 4 the film on the screen, 5 part of the projector. */
export const CARD = [`layout(location=0) in vec3 at; layout(location=1) in vec3 normal; layout(location=2) in vec2 place;
uniform mat4 view, model; uniform vec3 stretch; out vec3 p, n; out vec2 uv; out float front;
void main() { vec4 w = model * vec4(at, 1.); p = w.xyz; n = normalize(mat3(model) * (normal * stretch)); front = normal.z; uv = place; gl_Position = view * w; }`,
`${AIR}${FALL}${TRULY}
in vec3 p, n; in vec2 uv; in float front; out vec4 colour;
uniform int mode; uniform vec2 lean; uniform sampler2D photo; uniform float mirror, gain, born, seen, lift, hall, screenLit, soft; uniform vec3 screenAt, screenLight, tone;
void main() {
  if (mirror > .5 && p.y < -.01 && mode < 3) discard;
  vec4 t = texture(photo, uv, soft);
  if (mode == 0) {
    float g = texture(cloth, uv * vec2(1.7, 2.3) + .2).a * .6 + texture(cloth, uv * 5.).a * .4;
    float a = smoothstep(g - .12, g + .02, born * 1.3 - .1) * seen;
    if (a < .01) discard;
    vec3 c;
    if (front > .5) { c = truly(t.rgb, gain); c = mix(c, c * (sun * .3 + above * .6 + .2), .16) * (1. + lift * .06); }
    else c = vec3(.5, .4, .3) * daylight(p, n, 1.) * (front < -.5 ? .12 : 1.);
    vec3 s = p - eye; float far = length(s);
    colour = vec4(mix(c, veil(p, c), smoothstep(6., 40., far) * .8), a);
  } else if (mode == 1) {
    if (lean.x != 0.) { // the man bends over his paddle while the hull stays as it is
      float high = max(0., (uv.y * 480. - 175.) / 300.); vec4 man = texture(photo, uv + vec2(lean.x * high * high, lean.y * high));
      t = vec4(t.r, man.g * step(.36, uv.y), man.g > t.r ? man.b : t.b, 1.);
    }
    if (max(t.r, t.g) < .4 || (mirror > .5 && seen < .5)) discard;
    vec3 body = mix(vec3(.05, .03, .018), vec3(.4, .27, .16), t.b) * (t.g > t.r ? .5 : 1.);
    colour = vec4(veil(p, body * (mix(below, above, .6) + sun * .25)), seen);
  } else if (mode == 2) { colour = vec4(tone * lamps, t.a); }
  else if (mode == 3) {
    float a = (t.a - .5) / max(fwidth(t.a), .0001) + .5; if (a < .05) discard;
    vec3 l = normalize(screenAt - p); vec3 body = pow(t.rgb, vec3(2.2)); body = vec3(dot(body, vec3(.4, .4, .2))) * vec3(2.3, .62, .3); // the red velvet of the curtain
    vec3 film = dot(screenLight, vec3(.34)) * vec3(1.3, .46, .22); // film light, warm on velvet
    float rim = pow(1. - abs(n.z), 1.5);
    vec3 c = body * (vec3(.5, .24, .1) * (.15 + hall * 1.6) + film * screenLit * .5) + film * screenLit * .32 * smoothstep(.66, 1., uv.y) * (max(n.y, 0.) + rim * .5);
    colour = vec4(c, clamp(a, 0., 1.));
  } else if (mode == 4) { vec2 q = abs(uv - .5) * vec2(3.92, 4.9) - vec2(1.84, 2.33); if (length(max(q, 0.)) > .12) discard; vec3 c = truly(t.rgb, gain); colour = vec4(c * screenLit, 1.); }
  else { if (t.a < .4) discard; vec3 body = pow(t.rgb, vec3(2.2)); colour = vec4(body * (vec3(.6, .32, .16) * (.2 + hall) + screenLight * screenLit * .4), 1.); }
}`];

/* Grains: silver rises from the water and stands still as a photograph. */
export const GRAINS = [`layout(location=0) in vec4 cell;
uniform mat4 view, model; uniform float born, time, pixels, gain, leaving; uniform sampler2D photo; uniform vec2 frame; out vec4 tint;
${TRULY}
void main() {
  float wait = cell.z * .55 + cell.y * .2;
  float t = clamp((born - wait * .72) / .46, 0., 1.); t = t < .5 ? 4. * t * t * t : 1. - pow(2. - 2. * t, 3.) / 2.;
  vec3 home = (model * vec4((cell.xy - .5) * frame, .02, 1.)).xyz;
  vec3 from = (model * vec4((cell.x - .5) * frame.x * 2.4 + (cell.w - .5) * 2., 0., (cell.z - .5) * 5., 1.)).xyz; from.y = .02;
  vec3 p = mix(from, home, t);
  float fly = sin(t * 3.14159);
  p += vec3(sin(cell.w * 40. + time * 1.3 + p.y * 2.), sin(cell.z * 60. + time) * .4, cos(cell.z * 50. + time * 1.1 + p.y * 1.6)) * fly * .34;
  vec3 c = truly(textureLod(photo, cell.xy, 3.).rgb, gain);
  tint = vec4(mix(vec3(1.5, 1.1, .75) * (.3 + .7 * cell.w), c, smoothstep(.4, 1., t)), smoothstep(0., .12, t) * (1. - smoothstep(.9, 1., born) * .999));
  gl_Position = view * vec4(p, 1.);
  gl_PointSize = clamp(pixels * mix(.016, frame.y / 46. * 1.1, smoothstep(.7, 1., t)) / gl_Position.w, 1., 40.);
}`,
`in vec4 tint; out vec4 colour; void main() { float a = smoothstep(.5, .3, length(gl_PointCoord - .5)) * tint.a; if (a < .01) discard; colour = vec4(tint.rgb, a); }`];

/* ---------- light itself ---------- */

/* The sun's arc: a fine dashed line across the sky, with longer marks at its four places. */
export const ARC = [`layout(location=0) in vec3 at; uniform mat4 view; uniform vec3 eye; out vec2 k; layout(location=1) in vec2 along; void main() { k = along; gl_Position = view * vec4(eye + at * 900., 1.); }`,
`in vec2 k; out vec4 colour; uniform float seen, bead; uniform vec3 tone;
void main() { float dash = smoothstep(.0, .12, abs(fract(k.x / 2.) - .5) - .16); float near = exp(-pow((k.x - bead) / 9., 2.)); float a = (dash * .5 + near * .8) * smoothstep(1., .3, abs(k.y)) * seen * smoothstep(1., 12., k.x) * smoothstep(179., 168., k.x); colour = vec4(tone * (1. + near * 2.), a); }`];
/* A cone of light with dust in it, from the projector to the screen. */
export const BEAM = [`layout(location=0) in vec3 at; layout(location=1) in vec2 k; uniform mat4 view; out vec3 p; out vec2 q; void main() { p = at; q = k; gl_Position = view * vec4(at, 1.); }`,
`in vec3 p; in vec2 q; out vec4 colour; uniform sampler2D cloth; uniform float time, on; uniform vec3 tone;
void main() { float dust = texture(cloth, p.xz * .16 + vec2(time * .012, 0.) + p.y * .1).r; float streak = texture(cloth, vec2(q.x * .6, .3 + time * .004)).g; float a = exp(-q.y * 3.4) * smoothstep(0., .04, q.y) * smoothstep(1., .5, q.y) * .06 * (dust * 1.3) * (.5 + streak); colour = vec4(tone * vec3(1.15, .84, .56) * a * on, 1.); }`];
/* Dust, embers and spray in the air. */
export const MOTES = [`layout(location=0) in vec4 seed; uniform mat4 view; uniform vec3 eye, span, tone; uniform float time, pixels, rise; out vec4 tint;
void main() {
  vec3 p = fract(seed.xyz + vec3(sin(time * .07 + seed.w * 20.) * .03, time * rise * (.4 + seed.w), cos(time * .05 + seed.w * 30.) * .03)) * 2. - 1.;
  p = p * span + eye + vec3(0., 0., -span.z * .9);
  gl_Position = view * vec4(p, 1.);
  float d = gl_Position.w; float flick = .5 + .5 * sin(time * (.5 + seed.w) + seed.w * 60.);
  gl_PointSize = clamp(pixels * .012 * (.5 + seed.w) / max(d, .2), 1., 22.);
  tint = vec4(tone * (.4 + flick), smoothstep(.2, 1.2, d) * smoothstep(span.z * 1.9, span.z, d) * (.25 + .5 * flick));
}`, `in vec4 tint; out vec4 colour; void main() { float a = smoothstep(.5, .0, length(gl_PointCoord - .5)) * tint.a; colour = vec4(tint.rgb * a, a); }`];
/* Sunlight behind the open blades: the way to the 2D site. */
export const SUNLIT = [COVER, `in vec2 spot; out vec4 colour; uniform sampler2D cloth; uniform vec2 ratio, middle_; uniform float time, strong;
void main() { vec2 p = (spot - middle_) * ratio; float r = length(p); float n = texture(cloth, p * .3 + time * .01).r; colour = vec4((vec3(2.6, 1.05, .2) * exp(-r * r * 6.) + vec3(1.3, .36, .03) * (.6 + n * .8) + vec3(6., 4.4, 2.5) * exp(-r * r * 34.)) * strong, 1.); }`];
/* The boards of the table run towards you. No two are as wide, as dark or cut from the same place of a trunk. */
const BOARDS = `
float chance(float n) { return fract(sin(n * 91.345 + 4.1) * 47453.5453); }
float seam(float i) { return (i + (chance(i) - .5) * .44) * 2.1 + .62; }
/* number of the board, its left and its right edge */
vec3 boardAt(float x) {
  float i = floor((x - .62) / 2.1);
  if (x < seam(i)) i -= 1.; else if (x > seam(i + 1.)) i += 1.;
  return vec3(i, seam(i), seam(i + 1.));
}`;
/** The table, over the camera's reflection. `board` is its height, its far edge and half its width, `roomTone` the light of the room. */
export const TABLE = [`layout(location=0) in vec3 at; uniform mat4 view, model; out vec3 p; void main() { vec4 w = model * vec4(at, 1.); p = w.xyz; gl_Position = view * w; }`,
`${AIR}${BOARDS}
in vec3 p; out vec4 colour; uniform float lift; uniform vec2 turned; uniform vec3 board, roomTone;
vec4 cloudy(vec2 q, vec2 much, vec2 dx, vec2 dy) { return textureGrad(cloth, q * much, dx * much, dy * much); }
void main() {
  vec3 v = normalize(eye - p); vec2 dx = dFdx(p.xz), dy = dFdy(p.xz); float point = length(vec2(dx.x, dy.x));
  vec3 b = boardAt(p.x); float i = b.x; vec4 own = vec4(chance(i + .3), chance(i * 1.7 + 9.), chance(i * 2.3 + 31.), chance(i * 3.1 + 57.));
  vec2 q = vec2(p.x - (b.y + b.z) * .5, p.z), far = own.yz * 7. + i * .37; // a place of its own in the noise
  float bend = cloudy(q + far * 9., vec2(.07, .022), dx, dy).r - .5, small = cloudy(q + far * 5., vec2(.31, .06), dx, dy).g - .5;

  // a knot here and there; the rings flow around it
  float part = floor((q.y + own.x * 11.) / 11.), luck = chance(part * 5.3 + i * 13.7);
  vec2 knot = vec2(q.x - (chance(part + i * 7.) - .5) * 1.1, (q.y + own.x * 11. - (part + .25 + .5 * chance(part * 2.9 + i)) * 11.) * .5);
  float eyeOf = length(knot + vec2(small, bend) * .1), round_ = step(.6, luck) * exp(-eyeOf * eyeOf * 9.);

  // the rings of the trunk, cut lengthwise: long arches where the board passes the heart, straight lines beside it
  float deep = .2 + own.w * .5 + .32 * sin(q.y * .16 + own.y * 6.3) + bend * 1.5;
  float ring = length(vec2(q.x - (own.x - .5) * 1.7 + bend * .5, deep)) + small * .07;
  ring = mix(ring, eyeOf * .9 + small * .12, round_) * (13. + own.z * 8.);
  float edge = fwidth(ring), turn = fract(ring), late = smoothstep(.1, .86, turn) * smoothstep(1., .9, turn);
  if (edge > 1.) edge = 1.;
  late = mix(late, .42, smoothstep(.2, .8, edge)) * (.62 + .7 * chance(floor(ring) + i * 3.) * (1. - smoothstep(.2, .8, edge))); // no two years are alike
  float pores = cloudy(q + far, vec2(2.9, .1), dx, dy).a * .6 + cloudy(q + far * 3., vec2(7.3, .26), dx, dy).a * .4;

  vec3 pale = mix(vec3(.104, .036, .0108), vec3(.118, .047, .016), own.y), dark = mix(vec3(.026, .0074, .0018), vec3(.034, .0115, .0032), own.z);
  vec3 body = mix(pale, dark, late * .56 + .12) * (.7 + own.w * .5) * (.84 + .5 * bend + .3 * small) * mix(1., smoothstep(.22, .62, pores), .55);
  body = mix(body, vec3(.011, .0034, .0009), round_ * smoothstep(.3, .04, eyeOf) * .8);

  // the varnish has gone where hands and the camera rub it, and fine scratches catch the light there
  float used = smoothstep(.44, .74, cloudy(p.xz, vec2(.052, .083), dx, dy).r + .2 * exp(-dot(p.xz - vec2(0., 2.2), p.xz - vec2(0., 2.2)) * .05));
  float cuts = 0.;
  for (float k = 0.; k < 3.; k++) {
    float w = .5 + k * 1.13; mat2 m = mat2(cos(w), sin(w), -sin(w), cos(w)); vec2 much = vec2(.045, 2.6 + k);
    cuts += smoothstep(.79, .86, textureGrad(cloth, m * p.xz * much + k * .31, m * dx * much, m * dy * much).a) * smoothstep(.55, .7, texture(cloth, p.xz * .09 + k * .43).g);
  }
  float gap = min(p.x - b.y, b.z - p.x), fine = max(point, .007), groove = smoothstep(fine * 1.9, fine * .5, gap) * min(1., .016 / fine + .3);
  float rim = smoothstep(fine * 5., fine * 2., gap) * (1. - groove) * step(b.z - p.x, p.x - b.y);

  float under = 1. - exp(-pow(length((mat2(turned.x, turned.y, -turned.y, turned.x) * p.xz - vec2(0., .1)) * vec2(.36, .72)), 2.) * 1.1);
  float away = exp(-dot(p.xz, p.xz) * .035);
  vec3 light = ((sun * .5 + glow * .24) * (.35 + .65 * max(0., 1. - length(p.xz - vec2(keyDir.x * 3.4, 2.4)) * .16)) + .04) * away + roomTone * (1. - away * .6);
  float shine = pow(max(normalize(v + normalize(vec3(keyDir.x, .55, -.6))).y, 0.), 9.);
  float fres = .05 + .6 * pow(1. - max(v.y, 0.), 4.), lip = smoothstep(.34, .0, p.z - board.y);
  body = body * (1. + used * .5) + (cuts * .05 * used + rim * .012) * shine * vec3(1., .72, .46);
  colour = vec4((body * (1. - groove * .88) * light * under + roomTone * lip * .05) * lift, clamp(mix(.84, .5, fres) + used * .08 + groove * .3, 0., 1.));
}`];

/* ---------- the room behind the camera ---------- */

/* Its light is worked out beforehand: `baked` tells how much of each of three lamps reaches a corner, `shine` how strong and
   of which colour they are now. What hangs and moves has no such light and asks the lamps itself (`loose`). The fourth
   number of a picture is how far it is out of focus. */
export const ROOM = [`layout(location=0) in vec3 at; layout(location=1) in vec3 normal; layout(location=2) in vec2 place; layout(location=3) in vec3 tint; layout(location=4) in float stuff; layout(location=5) in vec4 baked;
uniform mat4 view, model; out vec3 p, n, own, tone; out vec2 uv; out vec3 lit; flat out int kind;
void main() { vec4 w = model * vec4(at, 1.); p = w.xyz; own = at; n = mat3(model) * normal; uv = place; tone = tint; lit = baked.xyz; kind = int(stuff + .5); gl_Position = view * w; }`,
`${BUMP}
in vec3 p, n, own, tone; in vec2 uv; in vec3 lit; flat in int kind; out vec4 colour;
uniform vec3 eye, shine[3], lampGlow[3], skyTop, skyLow, sunWay, sunTone; uniform vec4 lampAt[3], opening; uniform sampler2D cloth, photos; uniform float loose, focus, softness, develop, which, openingAt, rainy, time, thrown, lume, rolled; uniform vec3 paperOld, paperNew;
vec3 lampSeen(vec3 d, float rough) { // the lamps, as something smooth shows them
  vec3 c = vec3(0.);
  for (int i = 0; i < 3; i++) { vec3 l = lampAt[i].xyz - p; float far = length(l), size = lampAt[i].w / far + rough * .5; float off = acos(clamp(dot(d, l / far), -1., 1.)); c += lampGlow[i] * smoothstep(size * 1.2 + .01, size * .5, off) / (1. + rough * rough * 60.); }
  return c;
}
void main() {
  vec3 m = normalize(n), v = normalize(eye - p); if (dot(m, v) < 0.) m = -m;
  vec3 body = tone, own_ = vec3(0.); float rough = .9, gleam = .5, metal = 0.; vec3 share = lit * lit;
  vec4 grit = texture(cloth, own.xy * .021 + own.z * .013);
  if (loose > .5) for (int i = 0; i < 3; i++) { vec3 l = lampAt[i].xyz - p; float d = length(l); share[i] = .16 + 9. * max(dot(m, l / d) * .55 + .45, 0.) / (12. + d * d * .05); }
  if (kind == 0) { float g = texture(cloth, (own.xy + own.zz) * .09).a; body *= .84 + .3 * grit.r; m = bump(m, p, g * .05 + grit.g * .2, .8); }
  else if (kind == 1 || kind == 14) { vec2 q = kind == 14 ? own.zx * vec2(.012, .16) : uv * vec2(.02, .22); float board = kind == 14 ? abs(fract(own.x / 5.4) - .5) : 0.; float g = texture(cloth, q).r * .65 + texture(cloth, q * vec2(2., 6.)).a * .35; body *= (.45 + 1.1 * g) * (1. - .7 * smoothstep(.485, .5, board)); rough = kind == 14 ? .5 : .55; }
  else if (kind == 2) { metal = 1.; rough = .34 + grit.a * .16; }
  else if (kind == 3) { rough = .42; gleam = 1.; }
  else if (kind == 13) { rough = .3; gleam = 1.2; body *= .9 + .2 * grit.r; }
  else if (kind == 6) { float lean = max(dot(m, v), 0.); own_ = (lampGlow[0] * tone.r + lampGlow[1] * tone.g + lampGlow[2] * tone.b) * (.62 + .38 * lean) * (.86 + .28 * grit.r); body = vec3(0.); if (tone.g > .5 && loose < .5) { vec2 c = abs(own.zy - lampAt[1].zy) / vec2(5.5, 11.); own_ *= .34 + 1.5 * exp(-dot(c, c) * 1.9); } } // a lamp behind cloth is brightest in its middle
  else if (kind == 8) { rough = .06; gleam = 1.6; own_ = body * dot(share, vec3(1.)) * 0.; body *= 1.3; }
  else if (kind == 28) { rough = .04; gleam = 2.4; body *= .4; }
  else if (kind == 22) { // a print: white paper with a margin, and the photograph that comes up in it
    vec2 q = uv * vec2(5.7, 7.6), e = min(q, vec2(5.7, 7.6) - q); float in_ = smoothstep(.2, .26, min(e.x, e.y));
    vec2 f = (q - .23) / vec2(5.24, 7.14); vec3 photo = pow(texture(photos, vec2((clamp(f.x, .004, .996) + which) / 5., f.y)).rgb, vec3(2.2));
    float dark = 1. - dot(photo, vec3(.3, .5, .2)); photo = mix(vec3(.82, .76, .66), photo, smoothstep(0., .55, develop * 1.55 - 1. + dark * .9 + (grit.r - .5) * .3));
    body = mix(vec3(.82, .76, .66), photo, in_); rough = .5; gleam = .7;
  }
  else if (kind == 23) { rough = .05; gleam = 1.; m = bump(m, p, texture(cloth, own.xz * .05).r * .02, 1.); }
  else if (kind == 24) { // glazed tiles, each a little its own
    vec2 size = vec2(5.8, 2.9), q = uv / size; q.x += .5 * mod(floor(q.y), 2.); vec2 id = floor(q), f = (fract(q) - .5) * size, e = size * .5 - abs(f); float gap = smoothstep(.16, .08, min(e.x, e.y)); float own1 = fract(sin(dot(id, vec2(12.9, 78.2))) * 4375.5);
    body *= mix(.86 + own1 * .26, .4, gap); m = normalize(m + vec3(f.x * .006 + (own1 - .5) * .03, f.y * .012 + (fract(own1 * 7.) - .5) * .03, 0.)); rough = mix(.16, .9, gap); gleam = mix(1.2, .2, gap); }
  else if (kind == 26) { // bricks under many coats of paint
    vec2 size = vec2(8.6, 3.), q = uv / size; q.x += .5 * mod(floor(q.y), 2.); vec2 id = floor(q), f = (fract(q) - .5) * size, e = size * .5 - abs(f); float gap = smoothstep(.42, .05, min(e.x, e.y)), own1 = fract(sin(dot(id, vec2(12.9, 78.2))) * 4375.5); vec4 g = texture(cloth, uv * .05);
    body *= (.84 + own1 * .2) * (.8 + .4 * g.r) * (1. - .34 * gap); m = bump(m, p, -gap * .34 + g.a * .12, 1.); }
  else if (kind == 31) { // what the enlarger throws onto the paper
    vec2 e = min(uv, 1. - uv); vec3 photo = pow(texture(photos, vec2((clamp(uv.x, .004, .996) + which) / 5., uv.y)).rgb, vec3(2.2)); float l = dot(photo, vec3(.35, .5, .15)); body = vec3(.7, .66, .58); own_ = mix(vec3(l), photo, .3) * vec3(1.15, .8, .5) * 3.4 * thrown * smoothstep(0., .03, min(e.x, e.y)); body *= 1. - thrown; rough = .9; gleam = .2; }
  else if (kind == 32) own_ = vec3(1., .42, .07) * lume; // paint that shines by itself when it is dark
  else if (kind == 33 || kind == 34) { // the paper, and the new one that comes down over it
    float hem = rolled - uv.y; vec4 g = texture(cloth, own.xy * .011 + own.z * .02); body = kind == 34 ? mix(paperOld, paperNew, step(.5, rolled)) : mix(paperOld, paperNew, smoothstep(-.04, .04, hem)); body *= .94 + .12 * g.r; m = bump(m, p, g.g * .3, 1.); rough = .95; gleam = .25;
    if (kind == 33 && rolled > .5) body *= hem > 0. ? 1. + .16 * smoothstep(.9, 0., hem) : 1. - .5 * exp(hem * .55); }
  else if (kind == 27) { vec4 g = texture(cloth, own.xy * .011 + own.z * .02); body *= .94 + .12 * g.r; m = bump(m, p, g.g * .3, 1.); rough = .95; gleam = .25; }
  if (kind == 25) { // outside the window: the sky of the chosen light, and rain on the glass
    float h = clamp((p.y - opening.z) / (opening.w - opening.z), 0., 1.); vec3 sky = mix(skyLow, skyTop, smoothstep(0., 1.1, h)); float cloud = texture(cloth, vec2(p.z * .006, p.y * .009) + time * .0006).r; sky *= .78 + .5 * cloud;
    float run = texture(cloth, vec2(p.z * .13, p.y * .012 + time * .035)).a * texture(cloth, vec2(p.z * .05, p.y * .02 + time * .02)).r; sky *= 1. + rainy * (smoothstep(.28, .5, run) * .9 - .2);
    colour = vec4(sky, softness * abs(1. - focus / length(p - eye))); return; }
  vec3 fall = shine[0] * share.x + shine[1] * share.y + shine[2] * share.z;
  float one_ = smoothstep(.5, .3, fall.g / max(fall.r, .0001)) * (kind == 22 ? 1. : .55); body = mix(body, vec3(dot(body, vec3(.6, .36, .04))), one_); // light of one colour shows no others
  if (sunTone.r > .001 && loose < .5) { // sunlight through the window, soft at its edges the further it came
    float t = (openingAt - p.x) / sunWay.x; vec2 q = (p + sunWay * t).zy; float blur_ = .12 + t * .011; vec2 e = min(q - opening.xz, opening.yw - q);
    float inside = smoothstep(-blur_, blur_, e.x) * smoothstep(-blur_, blur_, e.y); vec2 f = (q - opening.xz) / (opening.yw - opening.xz) * vec2(3., 5.), bar = abs(fract(f + .5) - .5) * (opening.yw - opening.xz) / vec2(3., 5.); inside *= smoothstep(.45 - blur_, .45 + blur_, bar.x) * smoothstep(.45 - blur_, .45 + blur_, bar.y);
    fall += sunTone * inside * max(dot(normalize(n), sunWay), 0.) * step(0.5, t) * (.82 + .36 * texture(cloth, q * .012 + time * .0004).r);
  }
  float edge = pow(1. - max(dot(m, v), 0.), 5.);
  vec3 base = mix(vec3(.04) * gleam, body, metal), mirror_ = lampSeen(reflect(-v, m), rough) * clamp(dot(share, vec3(1.4)), .1, 1.) + fall * (kind == 23 ? 1.4 : .9);
  vec3 c = body * (1. - metal) * fall + mirror_ * (base + (max(vec3(1. - rough), base) - base) * edge) + own_;
  c.g = max(c.g, min(c.r, c.b) * .94); // warm lamps on blue light must not turn violet
  colour = vec4(c, softness * abs(1. - focus / length(p - eye)));
}`];
/** The room out of focus, as a lens shows what stands behind its subject: every point of light becomes a small round disc. */
export const ROOM_SOFT = [COVER, `in vec2 spot; out vec4 colour; uniform sampler2D picture; uniform float aspect, sharp;
void main() {
  vec4 here = texture(picture, spot); float r = here.a; vec3 sum = here.rgb; float many = 1.;
  if (sharp > .5) { colour = vec4(here.rgb, 1.); return; } // stepped back the room is sharp, so nothing has to be gathered
  for (float i = 1.; i < 20.; i++) { float a = i * 2.39996, k = sqrt(i / 19.); vec4 c = texture(picture, spot + vec2(cos(a) / aspect, sin(a)) * k * r); float w = smoothstep(k * r * .6, k * r, c.a + .0002); sum += min(c.rgb, vec3(14.)) * w; many += w; }
  colour = vec4(sum / many, 1.);
}`];
/** Behind the camera: the room, and where the table is, the room upside down in its varnish. */
export const BACKDROP = [COVER, `in vec2 spot; out vec4 colour; uniform sampler2D room, cloth; uniform mat4 roomView; uniform vec3 eye, ahead, right, up, board; uniform vec2 open; uniform float lift, blur;
${BOARDS}
void main() {
  vec2 q = spot * 2. - 1.; vec3 d = normalize(ahead + right * q.x * open.x + up * q.y * open.y); vec3 c = textureLod(room, spot, 0.).rgb;
  float t = (board.x - eye.y) / d.y; vec3 p = eye + d * t;
  if (d.y < 0. && p.z > board.y && abs(p.x) < board.z) {
    float g = texture(cloth, p.xz * vec2(.9, .05)).r + (chance(boardAt(p.x).x * 1.9) - .5) * 1.6; vec4 w = roomView * vec4(p + vec3(d.x, -d.y, d.z) * 70., 1.); vec2 s = w.xy / w.w * .5 + .5; s.y += (g - .5) * .012;
    c = vec3(0.); for (float i = -2.; i < 3.; i++) c += textureLod(room, clamp(s + vec2(0., i * .022), .004, .996), blur).rgb * .2; c = c / (1. + dot(c, vec3(.12))) * smoothstep(1.5, .7, s.y); // varnish draws what it mirrors out, downwards
  }
  colour = vec4(c * lift, 1.);
}`];

/* ---------- finishing ---------- */

/** A picture as it is, laid over what is there. */
export const LAY = [COVER, `in vec2 spot; out vec4 colour; uniform sampler2D picture; void main() { colour = texture(picture, spot); }`];
/** Half the size, softly: the steps down to a wide glow. */
/* A strip of light or of water between two places, always turned towards you: 0 a searchlight, 1 rain that runs off an edge, 2 light on the ground. */
export const LIGHTS = [`layout(location=0) in vec2 corner; uniform mat4 view; uniform vec3 eye, from, to; uniform vec2 wide; uniform highp int mode; out vec2 k;
void main() { vec3 p = mix(from, to, corner.y), side = mode > 0 ? vec3(1., 0., 0.) : normalize(cross(to - from, eye - p)); k = corner; gl_Position = view * vec4(p + side * corner.x * mix(wide.x, wide.y, corner.y), 1.); }`,
`in vec2 k; out vec4 colour; uniform vec3 tone; uniform float time; uniform highp int mode; uniform vec2 wide;
float hash(float n) { return fract(sin(n * 91.7) * 4375.85); }
void main() {
  if (mode == 0) { float a = pow(max(0., 1. - k.x * k.x), 2.2) * pow(1. - k.y, 1.7) * smoothstep(0., .01, k.y); colour = vec4(tone * a, 1.); return; }
  if (mode == 2) { float a = smoothstep(1., .55, abs(k.x)) * pow(1. - k.y, 1.4); colour = vec4(tone * a, 1.); return; } // light that falls out of a door
  float x = k.x * wide.x * 5.5, cell = floor(x), h = hash(cell), life = fract(time * (1.1 + h * .7) + h * 9.), high = 1. - life * life;
  float drop = smoothstep(.1, .03, abs(fract(x) - .3 - h * .4)) * smoothstep(0., .02, k.y - high + .05) * smoothstep(.12, .0, k.y - high) * step(.3, hash(cell + floor(time * (1.1 + h * .7) + h * 9.)));
  colour = vec4(tone, drop * .7);
}`];
/* Something in front of everything, with its own picture: the opened dial, and the dark it throws round itself. */
export const OVER = [COVER, `in vec2 spot; out vec4 colour; uniform sampler2D picture; uniform float shown, far, ratio, squeeze; uniform vec2 middle;
void main() { vec4 c = texture(picture, spot); vec3 lit = c.a > .001 ? pow(1. - exp(-c.rgb / c.a), vec3(1. / 2.2)) : vec3(0.);
  float d = length((spot - middle) * vec2(ratio, 1. / mix(1., squeeze, .6))) / far, dark = .62 * smoothstep(1.2, .3, d);
  float a = c.a + dark * (1. - c.a); colour = vec4(lit * c.a, a) * shown; }`];
export const DOWN = [COVER, `in vec2 spot; out vec4 colour; uniform sampler2D from; uniform vec2 step_; uniform float first;
void main() { vec3 c = texture(from, spot).rgb * 4.; c += texture(from, spot + step_).rgb + texture(from, spot - step_).rgb + texture(from, spot + step_ * vec2(1, -1)).rgb + texture(from, spot + step_ * vec2(-1, 1)).rgb; c /= 8.; if (first > .5) c = min(c, vec3(26.)); colour = vec4(c, 1.); }`];
export const UP = [COVER, `in vec2 spot; out vec4 colour; uniform sampler2D from; uniform vec2 step_;
void main() { vec2 e = step_; vec3 c = (texture(from, spot + e).rgb + texture(from, spot - e).rgb + texture(from, spot + e * vec2(1, -1)).rgb + texture(from, spot + e * vec2(-1, 1)).rgb) * 2.; c += texture(from, spot + vec2(e.x * 2., 0)).rgb + texture(from, spot - vec2(e.x * 2., 0)).rgb + texture(from, spot + vec2(0, e.y * 2.)).rgb + texture(from, spot - vec2(0, e.y * 2.)).rgb; colour = vec4(c / 12., 1.); }`];
/** Light into screen colours: glow, rays from the sun, softness behind an open photograph, Orange scale, fine grain. */
export const FINISH = [COVER, `in vec2 spot; out vec4 colour;
uniform sampler2D picture, halo, blurred, cloth; uniform vec2 sunSpot, ratio; uniform float gain, bloom, rays, soft, dim, orange, time, flash, vignette, crisp; uniform vec3 rayTone;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texture(picture, spot).rgb;
  if (crisp > .5) { // crisp edges: what differs from its neighbours differs a little more, never beyond them
    vec2 e = 1. / vec2(textureSize(picture, 0)); vec3 a = texture(picture, spot + vec2(e.x, 0.)).rgb, b = texture(picture, spot - vec2(e.x, 0.)).rgb, d = texture(picture, spot + vec2(0., e.y)).rgb, f = texture(picture, spot - vec2(0., e.y)).rgb;
    a /= 1. + a; b /= 1. + b; d /= 1. + d; f /= 1. + f; vec3 m = c / (1. + c), low = min(m, min(min(a, b), min(d, f))), high = max(m, max(max(a, b), max(d, f)));
    m = clamp(m + (m * 4. - a - b - d - f) * .3, low, high); c = m / max(1. - m, .001);
  }
  if (soft > .001) c = mix(c, texture(blurred, spot).rgb, soft);
  c += texture(halo, spot).rgb * bloom;
  float r = hash(gl_FragCoord.xy + fract(time) * 61.);
  if (rays > .001) { vec2 s = (sunSpot - spot) / 12.; vec2 q = spot + s * r; vec3 l = vec3(0.); float k = 1.; for (int i = 0; i < 11; i++) { vec3 b = texture(blurred, q).rgb; l += min(b, vec3(5.)) * smoothstep(1.9, 4.4, dot(b, vec3(.3, .5, .2))) * smoothstep(sunSpot.y - .06, sunSpot.y - .02, q.y) * k; q += s; k *= .9; } c += l * rays * .03 * rayTone; }
  c = 1. - exp(-c * gain * (1. - dim));
  vec2 v = (spot - .5) * ratio; c *= 1. - vignette * smoothstep(.35, 1.15, length(v)) ;
  c = pow(c, vec3(1. / 2.2));
  if (orange > .001) { float g = dot(c, vec3(.3, .59, .11)); g = smoothstep(-.02, 1.02, g); vec3 o = g < .5 ? mix(vec3(.055, .02, 0.), vec3(.7, .33, .03), g * 2.) : mix(vec3(.7, .33, .03), vec3(1., .9, .74), g * 2. - 1.); c = mix(c, o, orange); }
  c += (r - .5) * .022;
  colour = vec4(mix(c, vec3(1., .93, .8), flash), 1.);
}`];
