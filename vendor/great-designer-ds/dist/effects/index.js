// src/effects/runtime.ts
var SIMPLE_CLASS = "gd-simple";
var SIMPLE_EVENT = "gd:simple";
var once = (stop) => {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    stop();
  };
};
var pointer = { x: 0, y: 0, movedAt: -Infinity, boost: 1 };
var pointerListeners = /* @__PURE__ */ new Set();
var onPointer = (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.movedAt = performance.now();
  pointerListeners.forEach((listener) => listener(event));
};
function trackPointer(listener = () => {
}) {
  const own = (event) => listener(event);
  if (pointerListeners.size === 0) {
    if (pointer.movedAt === -Infinity) Object.assign(pointer, { x: innerWidth / 2, y: innerHeight * 0.3 });
    addEventListener("pointermove", onPointer, { passive: true });
    addEventListener("pointerdown", onPointer, { passive: true });
  }
  pointerListeners.add(own);
  return once(() => {
    pointerListeners.delete(own);
    if (pointerListeners.size > 0) return;
    removeEventListener("pointermove", onPointer);
    removeEventListener("pointerdown", onPointer);
  });
}
var MAX_LIGHTS = 3;
var lights = /* @__PURE__ */ new Set();
function addLight(light) {
  lights.add(light);
  return once(() => lights.delete(light));
}
var activeLights = () => [...lights].slice(0, MAX_LIGHTS);
var lightListeners = /* @__PURE__ */ new Set();
var refreshLights = () => lightListeners.forEach((listener) => listener());
function onLightsRefresh(listener) {
  lightListeners.add(listener);
  return once(() => lightListeners.delete(listener));
}
var isSimpleView = () => document.documentElement.classList.contains(SIMPLE_CLASS);
function setSimpleView(simple, storageKey = "gd-view") {
  document.documentElement.classList.toggle(SIMPLE_CLASS, simple);
  try {
    localStorage.setItem(storageKey, simple ? "simple" : "full");
  } catch {
  }
  dispatchEvent(new Event(SIMPLE_EVENT));
}
function onSimpleViewChange(listener) {
  addEventListener(SIMPLE_EVENT, listener);
  return once(() => removeEventListener(SIMPLE_EVENT, listener));
}
var simpleViewScript = (storageKey = "gd-view") => `try{if(localStorage.getItem(${JSON.stringify(storageKey)})==='simple')document.documentElement.classList.add('${SIMPLE_CLASS}')}catch(e){}`;
function watchMotion(listener) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const report = () => listener(isSimpleView() ? "off" : reduced.matches ? "still" : "moving");
  reduced.addEventListener("change", report);
  const stopSimple = onSimpleViewChange(report);
  report();
  return once(() => {
    reduced.removeEventListener("change", report);
    stopSimple();
  });
}
function startLoop(draw, interval = 0) {
  const wait = interval - 6;
  let last = performance.now();
  let timer = 0;
  let frame = 0;
  const request = () => {
    frame = requestAnimationFrame(tick);
  };
  const tick = (now) => {
    if (wait > 0) timer = window.setTimeout(request, wait);
    else request();
    const elapsed = Math.min(64, Math.max(0, now - last));
    last = now;
    draw(now, elapsed);
  };
  request();
  return once(() => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  });
}
var follow = (share, elapsed) => 1 - (1 - share) ** (elapsed / (1e3 / 60));

// src/effects/background.ts
var VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
var PEAK = "0.36";
var FRAGMENT = `precision highp float;
uniform vec2 r;uniform float t;uniform vec3 m;uniform vec3 s[${MAX_LIGHTS}];
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  float k=1.4/r.y;
  vec2 uv=gl_FragCoord.xy*k;
  float sun=0.;
  for(int i=0;i<${MAX_LIGHTS};i++){float d=length(uv-s[i].xy*k);sun+=exp(-d*d*1.5)*s[i].z;}
  float T=t*.035;
  vec2 q=vec2(fbm(uv+vec2(0.,T)),fbm(uv+vec2(5.2,1.3)-T));
  vec2 w=vec2(fbm(uv+3.6*q+vec2(1.7,9.2)+T*1.4),fbm(uv+3.6*q+vec2(8.3,2.8)-T*1.1));
  float f=fbm(uv+3.8*w);
  float vein=smoothstep(.05,0.,abs(f-.5))+.35*smoothstep(.08,0.,abs(fbm(uv*2.2+2.4*w)-.5));
  vec3 base=mix(vec3(.055,.020,0.),vec3(.150,.060,.004),smoothstep(.2,.9,f));
  float d=length(uv-m.xy*k);
  float hand=exp(-d*d*5.)*m.z;
  vec3 orange=vec3(.93,.50,0.);
  vec3 col=base*(.82+.5*hand+.55*sun)+orange*vein*(.035+hand*.55+sun*.4)+orange*hand*.10+orange*sun*.09;
  vec2 c=gl_FragCoord.xy/r-.5;col*=1.-dot(c,c)*1.1;
  col/=max(1.,col.r/${PEAK});
  gl_FragColor=vec4(col,1.);}`;
var SCALE = 0.5;
var FRAME_MS = 32;
var IDLE_AFTER_MS = 2400;
function createBackground(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  const program = gl && buildProgram(gl);
  if (!gl || !program) return () => {
  };
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniforms = { size: gl.getUniformLocation(program, "r"), time: gl.getUniformLocation(program, "t"), hand: gl.getUniformLocation(program, "m"), suns: gl.getUniformLocation(program, "s") };
  const hand = { x: innerWidth / 2, y: innerHeight * 0.3, strength: 0 };
  const suns = new Float32Array(MAX_LIGHTS * 3);
  const startedAt = performance.now();
  let moving = false;
  let stopLoop = () => {
  };
  const toCanvas = (x, y) => [x * SCALE, (innerHeight - y) * SCALE];
  const paint = (seconds) => {
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, seconds);
    gl.uniform3f(uniforms.hand, ...toCanvas(hand.x, hand.y), hand.strength * pointer.boost);
    gl.uniform3fv(uniforms.suns, suns);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const placeSuns = (share) => {
    const active = activeLights();
    for (let i = 0; i < MAX_LIGHTS; i++) {
      const light = active[i];
      if (light) suns.set(toCanvas(light.x, light.y), i * 3);
      suns[i * 3 + 2] += ((light?.strength ?? 0) - suns[i * 3 + 2]) * share;
    }
  };
  const frame = (now) => {
    const idle = now - pointer.movedAt > IDLE_AFTER_MS;
    hand.x += (pointer.x - hand.x) * 0.12;
    hand.y += (pointer.y - hand.y) * 0.12;
    hand.strength += ((idle ? 0.45 : 1) - hand.strength) * 0.06;
    placeSuns(0.08);
    paint((now - startedAt) / 1e3);
  };
  const paintStill = () => {
    hand.strength = 0;
    placeSuns(1);
    paint(0);
  };
  const resize = () => {
    canvas.width = Math.ceil(innerWidth * SCALE);
    canvas.height = Math.ceil(innerHeight * SCALE);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (!moving) paintStill();
  };
  resize();
  addEventListener("resize", resize);
  const stopPointer = trackPointer();
  const stopLights = onLightsRefresh(() => {
    if (!moving) paintStill();
  });
  const stopMotion = watchMotion((state) => {
    stopLoop();
    moving = state === "moving";
    if (moving) stopLoop = startLoop(frame, FRAME_MS);
    else if (state === "still") paintStill();
  });
  return () => {
    stopLoop();
    stopMotion();
    stopPointer();
    stopLights();
    removeEventListener("resize", resize);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
}
function buildProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  return program;
}

// src/effects/spotlight.ts
function createSpotlight() {
  return trackPointer((event) => {
    const glass = event.target instanceof Element ? event.target.closest(".gd-glass") : null;
    if (!glass) return;
    const box = glass.getBoundingClientRect();
    glass.style.setProperty("--gd-x", `${event.clientX - box.left}px`);
    glass.style.setProperty("--gd-y", `${event.clientY - box.top}px`);
  });
}

// src/effects/sprites.ts
function dab(stops) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return canvas;
}
var made;
var sprites = () => made ??= {
  glow: dab([[0, "rgba(255,186,123,1)"], [0.35, "rgba(237,128,0,.5)"], [1, "rgba(237,128,0,0)"]]),
  hot: dab([[0, "rgba(255,250,232,1)"], [0.3, "rgba(255,214,140,.8)"], [1, "rgba(255,170,60,0)"]])
};
function fitCanvas(canvas, width, height) {
  const density = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const context = canvas.getContext("2d");
  context.setTransform(density, 0, 0, density, 0, 0);
  return context;
}

// src/effects/sun.ts
var SUN_REACH = { x: 7, y: 5 };
function drawSun(context, x, y, radius, strength = 1, seconds = 0) {
  const { glow, hot } = sprites();
  context.save();
  context.globalCompositeOperation = "lighter";
  context.globalAlpha = 0.5 * strength;
  context.drawImage(glow, x - radius * SUN_REACH.x, y - radius * SUN_REACH.y, radius * SUN_REACH.x * 2, radius * SUN_REACH.y * 2);
  context.globalAlpha = 0.7 * strength;
  context.drawImage(glow, x - radius * 2.6, y - radius * 2.6, radius * 5.2, radius * 5.2);
  for (let i = 0; i < 16; i++) {
    const seed = i * 2.39;
    const breath = 0.5 + 0.5 * (0.6 * Math.sin(seed + seconds * 0.9) + 0.4 * Math.sin(seed * 1.7 - seconds * 1.4));
    const length = radius * (1.3 + 1.7 * breath);
    const width = radius * (1 + 0.5 * breath);
    context.save();
    context.translate(x, y);
    context.rotate(i / 16 * Math.PI * 2 + 0.15 * Math.sin(seconds * 0.3 + seed));
    context.globalAlpha = strength * (0.16 + 0.2 * breath);
    context.drawImage(glow, radius * 0.1, -width / 2, length, width);
    context.restore();
  }
  const disc = context.createRadialGradient(x, y - radius * 0.3, 0, x, y, radius);
  disc.addColorStop(0, "#FFF4E6");
  disc.addColorStop(0.5, "#FFC47E");
  disc.addColorStop(0.85, "#FF9A1F");
  disc.addColorStop(1, "#E86A00");
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
  context.fillStyle = disc;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.clip();
  context.globalCompositeOperation = "lighter";
  context.globalAlpha = 0.22 * strength;
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4 + seconds * (0.12 + 0.03 * i);
    const distance = radius * (0.25 + 0.5 * (i * 0.37 % 1));
    const size = radius * (0.5 + 0.25 * Math.sin(seconds * 1.3 + i));
    context.drawImage(hot, x + Math.cos(angle) * distance - size, y + Math.sin(angle) * distance - size, size * 2, size * 2);
  }
  context.restore();
}
function createSun(canvas, { radius, strength = 1, lightsPage = true }) {
  const width = radius * SUN_REACH.x * 2;
  const height = radius * SUN_REACH.y * 2;
  const context = fitCanvas(canvas, width, height);
  const light = { x: 0, y: 0, strength: 0 };
  const removeLight = lightsPage ? addLight(light) : () => {
  };
  let visible = false;
  let motion = "off";
  let stopLoop = () => {
  };
  const placeLight = () => {
    const box = canvas.getBoundingClientRect();
    light.x = box.left + box.width / 2;
    light.y = box.top + box.height / 2;
    light.strength = visible && motion !== "off" ? strength : 0;
  };
  const paint = (seconds) => {
    placeLight();
    context.clearRect(0, 0, width, height);
    drawSun(context, width / 2, height / 2, radius, strength, seconds);
  };
  const update = () => {
    stopLoop();
    stopLoop = () => {
    };
    if (visible && motion === "moving") stopLoop = startLoop((now) => paint(now / 1e3));
    else if (visible && motion === "still") paint(0);
    else placeLight();
    refreshLights();
  };
  const onScroll = () => {
    if (!visible || motion !== "still") return;
    placeLight();
    refreshLights();
  };
  addEventListener("scroll", onScroll, { passive: true });
  const observer = new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? false;
    update();
  });
  observer.observe(canvas);
  const stopMotion = watchMotion((state) => {
    motion = state;
    update();
  });
  return () => {
    stopLoop();
    stopMotion();
    observer.disconnect();
    removeEventListener("scroll", onScroll);
    removeLight();
  };
}

// src/effects/torch.ts
var TORCH_TARGETS = "a[href], button:not(:disabled), summary, label:has(input), .gd-field, [data-torch]";
var TOP_LAYER_EVENT = "gd:toplayer";
var TRAIL_MS = 240;
var RIPPLE_MS = 560;
var LAP_MS = 9e3;
var easeInOut = (t) => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
function cornerExponent(style) {
  const shape = /superellipse\(([\d.]+)\)/.exec(style.getPropertyValue("corner-top-left-shape"));
  return shape ? 2 ** Number(shape[1]) : 2;
}
function traceRing(context, { x, y, w, h, r, n }) {
  const corners = [[x + w - r, y + r, -1], [x + w - r, y + h - r, 0], [x + r, y + h - r, 1], [x + r, y + r, 2]];
  context.beginPath();
  for (const [centerX, centerY, quarter] of corners) {
    for (let step = 0; step <= 12; step++) {
      const angle = (quarter + step / 12) * (Math.PI / 2);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      context.lineTo(centerX + Math.sign(cos) * Math.abs(cos) ** (2 / n) * r, centerY + Math.sign(sin) * Math.abs(sin) ** (2 / n) * r);
    }
  }
  context.closePath();
}
function createTorch(targets = TORCH_TARGETS) {
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  let stopTorch = () => {
  };
  let motion = "off";
  const update = () => {
    stopTorch();
    stopTorch = motion === "moving" && mouse.matches ? runTorch(targets) : () => {
    };
  };
  mouse.addEventListener("change", update);
  const stopMotion = watchMotion((state) => {
    motion = state;
    update();
  });
  return () => {
    stopTorch();
    stopMotion();
    mouse.removeEventListener("change", update);
  };
}
function runTorch(targets) {
  const { glow, hot } = sprites();
  const root = document.documentElement;
  const canvas = document.createElement("canvas");
  canvas.className = "gd-torch-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("popover", "manual");
  document.body.append(canvas);
  let context = fitCanvas(canvas, innerWidth, innerHeight);
  const resize = () => {
    context = fitCanvas(canvas, innerWidth, innerHeight);
  };
  const raise = () => {
    if (typeof canvas.showPopover !== "function") return;
    if (canvas.matches(":popover-open")) canvas.hidePopover();
    canvas.showPopover();
  };
  raise();
  const ring = { x: 0, y: 0, w: 20, h: 20, r: 10, n: 2 };
  let wrap = 0;
  let inside = false;
  let pressed = false;
  let settled = false;
  let stopLoop;
  let trail = [];
  let ripples = [];
  const stopPointer = trackPointer((event) => {
    if (event.pointerType !== "mouse") return;
    if (!inside) settled = false;
    inside = true;
    root.classList.add("gd-torch");
    stopLoop ??= startLoop(drawFrame);
    if (event.type !== "pointerdown") return;
    pressed = true;
    ripples.push({ x: event.clientX, y: event.clientY, at: performance.now() });
  });
  const release = () => {
    pressed = false;
  };
  const leave = () => {
    inside = false;
  };
  const leaveWindow = (event) => {
    if (!event.relatedTarget) leave();
  };
  addEventListener("resize", resize);
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  addEventListener("blur", leave);
  addEventListener(TOP_LAYER_EVENT, raise);
  document.addEventListener("mouseout", leaveWindow);
  const findTarget = () => {
    const under = document.elementFromPoint(pointer.x, pointer.y);
    const target = under?.closest(targets);
    return target?.getAttribute("data-torch") === "off" ? null : target;
  };
  const goalFor = (target) => {
    if (!target) {
      const size = pressed ? 14 : 20;
      return { x: pointer.x - size / 2, y: pointer.y - size / 2, w: size, h: size, r: size / 2, n: 2 };
    }
    const box = target.getBoundingClientRect();
    const gap = box.height > 60 ? 6 : 4;
    const style = getComputedStyle(target);
    const corner = parseFloat(style.borderTopLeftRadius) || 8;
    const height = box.height + gap * 2;
    return { x: box.left - gap, y: box.top - gap, w: box.width + gap * 2, h: height, r: Math.min(corner + gap, height / 2, box.width / 2 + gap), n: cornerExponent(style) };
  };
  const stamp = (image, x, y, size) => context.drawImage(image, x - size, y - size, size * 2, size * 2);
  const drawTrail = (now) => {
    let total = 0;
    for (let i = 1; i < trail.length; i++) total += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
    let travelled = 0;
    for (let i = 1; i < trail.length; i++) {
      const from = trail[i - 1];
      const to = trail[i];
      const distance = Math.hypot(to.x - from.x, to.y - from.y);
      const steps = Math.max(1, Math.ceil(distance / 3));
      for (let step = 0; step < steps; step++) {
        const part = step / steps;
        const along = (travelled + distance * part) / Math.max(1, total);
        const age = (now - (from.at + (to.at - from.at) * part)) / TRAIL_MS;
        context.globalAlpha = Math.max(0, 0.5 * along * (1 - age) * (1 - wrap));
        stamp(glow, from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part, Math.max(0, (3 + 14 * along) * (1 - age * 0.6)));
      }
      travelled += distance;
    }
  };
  const drawFire = () => {
    const strength = 1 - wrap;
    const scale = ring.w / 20;
    const x = ring.x + ring.w / 2;
    const y = ring.y + ring.h / 2;
    context.globalAlpha = 0.45 * strength;
    stamp(glow, x, y, 48 * scale);
    context.globalAlpha = strength;
    stamp(hot, x, y, 12 * scale);
  };
  const pointOnRing = (lap) => {
    const distance = lap % 1 * 2 * (ring.w + ring.h);
    if (distance < ring.w) return [ring.x + distance, ring.y];
    if (distance < ring.w + ring.h) return [ring.x + ring.w, ring.y + distance - ring.w];
    if (distance < 2 * ring.w + ring.h) return [ring.x + ring.w - (distance - ring.w - ring.h), ring.y + ring.h];
    return [ring.x, ring.y + ring.h - (distance - 2 * ring.w - ring.h)];
  };
  const drawRing = (now, showDot) => {
    context.globalAlpha = wrap;
    traceRing(context, ring);
    for (const [color, width] of [["rgba(237,128,0,.07)", 10], ["rgba(237,128,0,.22)", 3], ["rgba(255,226,196,.85)", 1.5]]) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.stroke();
    }
    const [x, y] = pointOnRing(now / LAP_MS);
    context.globalAlpha = wrap * 0.6;
    stamp(glow, x, y, 12);
    stamp(hot, x, y, 4);
    if (!showDot) return;
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = wrap;
    context.fillStyle = "rgba(255,236,214,.9)";
    context.beginPath();
    context.arc(pointer.x, pointer.y, 2.5, 0, Math.PI * 2);
    context.fill();
  };
  const drawRipples = (now) => {
    context.globalCompositeOperation = "source-over";
    context.strokeStyle = "#FFBA7B";
    for (const ripple of ripples) {
      const progress = Math.min(1, Math.max(0, (now - ripple.at) / RIPPLE_MS));
      context.globalAlpha = 1 - progress;
      context.lineWidth = 2.5 * (1 - progress) + 0.5;
      context.beginPath();
      context.arc(ripple.x, ripple.y, 8 + 56 * easeInOut(progress), 0, Math.PI * 2);
      context.stroke();
    }
  };
  function drawFrame(now, elapsed) {
    trail = trail.filter((point) => now - point.at <= TRAIL_MS);
    ripples = ripples.filter((ripple) => now - ripple.at < RIPPLE_MS);
    if (!inside && !trail.length && !ripples.length) {
      context.clearRect(0, 0, innerWidth, innerHeight);
      stopLoop?.();
      stopLoop = void 0;
      return;
    }
    const target = inside ? findTarget() : null;
    const goal = goalFor(target);
    const share = settled ? follow(target ? 0.22 : 0.4, elapsed) : 1;
    settled = true;
    for (const key of ["x", "y", "w", "h", "r", "n"]) ring[key] += (goal[key] - ring[key]) * share;
    wrap += ((target ? 1 : 0) - wrap) * follow(0.2, elapsed);
    pointer.boost = 1 + wrap * 0.3;
    if (inside && !target) trail.push({ x: pointer.x, y: pointer.y, at: now });
    context.clearRect(0, 0, innerWidth, innerHeight);
    context.globalCompositeOperation = "lighter";
    drawTrail(now);
    if (inside) {
      if (wrap < 0.98) drawFire();
      if (wrap > 0.02) drawRing(now, !target?.matches(".gd-field"));
    }
    drawRipples(now);
    context.globalAlpha = 1;
  }
  return () => {
    stopLoop?.();
    stopPointer();
    removeEventListener("resize", resize);
    removeEventListener("pointerup", release);
    removeEventListener("pointercancel", release);
    removeEventListener("blur", leave);
    removeEventListener(TOP_LAYER_EVENT, raise);
    document.removeEventListener("mouseout", leaveWindow);
    root.classList.remove("gd-torch");
    pointer.boost = 1;
    canvas.remove();
  };
}
export {
  MAX_LIGHTS,
  SUN_REACH,
  TOP_LAYER_EVENT,
  TORCH_TARGETS,
  addLight,
  createBackground,
  createSpotlight,
  createSun,
  createTorch,
  drawSun,
  isSimpleView,
  onSimpleViewChange,
  pointer,
  setSimpleView,
  simpleViewScript,
  startLoop,
  watchMotion
};
