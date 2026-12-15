import { getPlayhead } from './control-playheads.js?v=elements-2';
import { createFilmSwitch } from './film-switch.js';

const THEMES = {
  lava: { label: 'Lava rainfall', duration: 2.4 },
  sun: { label: 'Falling sunlight', duration: 4.8 },
  sand: { label: 'Falling sand', duration: 3.6 },
  water: { label: 'Rainfall', duration: 2.1 },
};

export function createGalleryEffects({ stage, reduced, material }) {
  const theme = THEMES[material] || THEMES.lava;
  let enabled = false;
  let visible = false;
  let pageActive = true;
  const rain = document.createElement('div');
  rain.className = 'gallery-weather';
  rain.dataset.material = material;
  rain.setAttribute('aria-hidden', 'true');
  // Fixed particle count, with decorative motion independent of gallery dragging.
  for (let i = 0; i < 30; i++) {
    const drop = document.createElement('i');
    drop.className = 'gallery-weather__particle';
    drop.style.left = `${2 + (i * 37.13) % 96}%`;
    drop.style.animationDuration = `${theme.duration + (i % 7) * .3}s`;
    drop.style.animationDelay = `${-(i * .57) % 4.2}s`;
    rain.append(drop);
  }

  // The slider and switch share artwork, but each SVG needs unique paint IDs.
  const artwork = getPlayhead(material).artwork.replace(/\sclass="[^"]*"/g, '')
    .replace(/id="([^"]+)"/g, 'id="weather-$1"')
    .replace(/url\(#([^)]+)\)/g, 'url(#weather-$1)');
  const toggle = createFilmSwitch(theme.label, 'gallery-weather-toggle',
    `<span class="gallery-weather-toggle__element">${artwork}</span>`);
  toggle.dataset.material = material;

  stage.append(rain);
  stage.querySelector('.film-strip--bottom').append(toggle);

  function update() {
    const active = enabled && visible && pageActive && !document.hidden;
    rain.classList.toggle('is-active', active);
    rain.classList.toggle('is-moving', active && !reduced.matches);
  }

  function renderToggle() {
    toggle.setAttribute('aria-checked', String(enabled));
    toggle.title = `${theme.label}: ${enabled ? 'on' : 'off'}`;
    update();
  }
  toggle.addEventListener('click', () => { enabled = !enabled; renderToggle(); });

  const resize = new ResizeObserver(() => rain.style.setProperty('--weather-travel', `${rain.clientHeight + 50}px`));
  resize.observe(rain);
  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    update();
  });
  observer.observe(stage);
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  window.addEventListener('pagehide', () => {
    pageActive = false;
    update();
  });
  window.addEventListener('pageshow', () => { pageActive = true; update(); });
  renderToggle();
}
