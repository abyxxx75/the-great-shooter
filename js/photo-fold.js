import { createFilmSwitch } from './film-switch.js';

// R/G encode which nearby photo pixels to sample. Blue encodes the light
// across each pleat. The same curved folds drive both texture and shading.
function makeFoldMap(width, height, point, radius) {
  const canvas = document.createElement('canvas');
  const density = Math.min(1, 256 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * density));
  canvas.height = Math.max(1, Math.round(height * density));
  const context = canvas.getContext('2d');
  const map = context.createImageData(canvas.width, canvas.height);

  for (let row = 0; row < canvas.height; row++) {
    for (let col = 0; col < canvas.width; col++) {
      const x = ((col + .5) * width / canvas.width - point.x) / radius;
      const y = ((row + .5) * height / canvas.height - point.y) / radius;
      const r = Math.hypot(x, y);
      const angle = Math.atan2(y, x);
      const falloff = Math.exp(-1.65 * r * r);
      const envelope = falloff * (1 - Math.exp(-6 * r));
      const phase = 6 * angle + 1.8 * r + .85 * Math.sin(2 * angle + .4);
      const fold = Math.sin(phase) * envelope;
      const acrossX = -Math.sin(angle);
      const acrossY = Math.cos(angle);
      const index = (row * canvas.width + col) * 4;
      map.data[index] = 127.5 + 127.5 * ((1.2 * x + .25) * falloff + .6 * acrossX * fold);
      map.data[index + 1] = 127.5 + 127.5 * ((1.2 * y - .38) * falloff + .6 * acrossY * fold);
      map.data[index + 2] = 127.5 + 127.5 * Math.cos(phase) * envelope * (.8 * acrossX - .6 * acrossY);
      // Alpha carries the grip's reach. A sideways pull moves nearby pixels most.
      map.data[index + 3] = 127.5 * (1 + falloff);
    }
  }
  context.putImageData(map, 0, 0);
  return canvas.toDataURL();
}

export function createPhotoFold({ viewport, stage, reduced, onModeChange }) {
  const toggle = createFilmSwitch('Squeeze photographs', 'photo-fold-switch', '<span class="photo-fold-switch__cap"></span>');
  stage.querySelector('.film-strip--bottom').prepend(toggle);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'photo-fold-defs');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<defs><filter x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feImage preserveAspectRatio="none" result="map"/>
    <feColorMatrix in="map" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1" result="pull"/>
    <feDisplacementMap in="SourceGraphic" in2="pull" xChannelSelector="R" yChannelSelector="G" scale="0" result="cloth"/>
    <feColorMatrix in="map" values="0 0 1 0 0  0 0 1 0 0  0 0 1 0 0  0 0 0 0 1" result="light"/>
    <feComposite in="light" in2="cloth" operator="arithmetic" k3="1"/>
  </filter></defs>`;
  const template = svg.querySelector('filter');
  template.remove();
  viewport.after(svg);
  const gatherMs = 180;
  const settleMs = 950;
  const photographs = new Map();
  const pointers = new Map();
  let nextId = 0;
  let enabled = !reduced.matches;
  let request = 0;

  function syncFilters(image, folds) {
    image.style.filter = [...folds].map(fold => `url(#${fold.filter.id})`).join(' ');
    if (folds.size) return;
    const frame = image.closest('.collection-frame');
    frame.classList.remove('is-squeezed');
    frame.style.removeProperty('translate');
    photographs.delete(image);
  }

  function clear() {
    cancelAnimationFrame(request);
    request = 0;
    for (const id of pointers.keys()) {
      if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
    }
    pointers.clear();
    for (const [image, folds] of photographs) {
      for (const fold of folds) fold.filter.remove();
      folds.clear();
      syncFilters(image, folds);
    }
  }

  function updateSwitch() {
    clear();
    toggle.setAttribute('aria-checked', String(enabled));
    viewport.classList.toggle('can-squeeze', enabled);
    onModeChange();
  }
  toggle.addEventListener('click', () => { enabled = !enabled; updateSwitch(); });
  updateSwitch();

  function schedule() {
    if (!request) request = requestAnimationFrame(paint);
  }

  function paint(now) {
    request = 0;
    let moving = false;
    for (const [image, folds] of photographs) {
      let shift = 0;
      let expired = false;
      for (const fold of folds) {
        const release = Math.max(0, (now - fold.release) / settleMs);
        if (release >= 1) {
          folds.delete(fold);
          fold.filter.remove();
          expired = true;
          continue;
        }
        const gather = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - fold.start) / gatherMs));
        const tension = 1 - release * release * (3 - 2 * release);
        const strength = (1 - (1 - gather) ** 3) * tension * (reduced.matches ? .32 : .78);
        fold.warp.setAttribute('scale', strength * fold.radius);
        const shade = .85 * strength;
        fold.shading.setAttribute('k1', shade);
        fold.shading.setAttribute('k3', 1 - shade / 2);
        shift += fold.pull * fold.travel * tension;
        moving ||= gather < 1 || Number.isFinite(fold.release);
      }
      if (expired) syncFilters(image, folds);
      if (folds.size) {
        const limit = folds.values().next().value.travel;
        image.closest('.collection-frame').style.translate = `${Math.max(-limit, Math.min(limit, shift))}px 0`;
      }
    }
    if (moving) schedule();
  }

  function start(event) {
    if (!enabled || pointers.has(event.pointerId)) return false;
    const image = event.target.closest('.collection-frame__viewport img');
    if (!image?.naturalWidth) return false;
    const bounds = image.getBoundingClientRect();
    const fit = Math.min(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
    const photoWidth = image.naturalWidth * fit;
    const photoHeight = image.naturalHeight * fit;
    const point = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    if (Math.abs(point.x - bounds.width / 2) > photoWidth / 2 ||
        Math.abs(point.y - bounds.height / 2) > photoHeight / 2) return false;

    const radius = Math.min(photoWidth, photoHeight) * .52;
    const filter = template.cloneNode(true);
    filter.id = `photo-fold-${++nextId}`;
    filter.querySelector('feImage').setAttribute('href', makeFoldMap(bounds.width, bounds.height, point, radius));
    const fold = {
      filter, matrix: filter.querySelector('feColorMatrix'), warp: filter.querySelector('feDisplacementMap'),
      shading: filter.querySelector('feComposite'), radius, x: event.clientX, pull: 0,
      travel: Math.min(reduced.matches ? 6 : 20, photoWidth * .045), start: performance.now(), release: Infinity,
    };
    // Each filter receives the preceding fold's output as its source photograph.
    svg.firstElementChild.append(filter);
    const folds = photographs.get(image) || new Set();
    folds.add(fold);
    photographs.set(image, folds);
    syncFilters(image, folds);
    image.closest('.collection-frame').classList.add('is-squeezed');
    pointers.set(event.pointerId, fold);
    viewport.setPointerCapture(event.pointerId);
    schedule();
    return true;
  }

  window.addEventListener('pointermove', event => {
    const fold = pointers.get(event.pointerId);
    if (!fold) return;
    fold.pull = Math.tanh((event.clientX - fold.x) / 80);
    const bias = -.14 * fold.pull;
    fold.matrix.setAttribute('values', `1 0 0 ${2 * bias} ${-bias}  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1`);
    schedule();
  }, { passive: true });

  function release(event) {
    const fold = pointers.get(event.pointerId);
    if (!fold) return;
    pointers.delete(event.pointerId);
    fold.release = reduced.matches ? -Infinity : Math.max(performance.now(), fold.start + gatherMs);
    schedule();
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  viewport.addEventListener('lostpointercapture', release);
  window.addEventListener('blur', clear);
  window.addEventListener('pagehide', clear);
  window.addEventListener('resize', clear);
  reduced.addEventListener('change', () => { enabled = !reduced.matches; updateSwitch(); });
  return start;
}
