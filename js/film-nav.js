/* The menu is a piece of film with one undeveloped photograph for each page and its name printed on it.
   Its edge always shows at the left of the screen. Point at its top or bottom end, tap it or pull it, and the
   film comes out. The long middle does nothing, so it never comes out by accident.
   Computers get five tall frames across the screen, phones get the reel. */
import { createFilmReel } from './film-reel.js';
import { createSunSwitch } from './sun-switch.js';

(() => {
  const frames = [
    { href: 'index.html', name: 'Home', photo: 'assets/thumbs/daybreak-10.jpg' },
    { href: 'daybreak.html', name: 'Daybreak', photo: 'assets/thumbs/daybreak-01.jpg' },
    { href: 'noon.html', name: 'Noon', photo: 'assets/thumbs/noon-01.jpg' },
    { href: 'night.html', name: 'Night', photo: 'assets/thumbs/night-06.jpg' },
    { href: 'waterfront.html', name: 'Water Front', photo: 'assets/thumbs/waterfront-01.jpg' },
  ];
  const file = location.pathname.split('/').pop() || 'index.html';
  const page = file.endsWith('.html') ? file : `${file}.html`;
  const svg = (path) => `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;

  // a series opens its own light on the lake of the 3D site, every other page opens the camera
  const series = page.replace('.html', '');
  const deep = page !== 'index.html' && frames.some(({ href }) => href === page) ? `?at=lake&light=${series}` : '';

  const CROSS = svg('M4.3 2.9 8 6.6l3.7-3.7 1.4 1.4L9.400 8l3.7 3.7-1.4 1.4L8 9.400l-3.7 3.7-1.4-1.4L6.6 8 2.9 4.3Z').replace('<path', '<path stroke="currentColor" stroke-width=".8" stroke-linejoin="round"');

  const bar = document.createElement('header');
  bar.className = 'top-bar';
  bar.innerHTML = `
    <a class="top-bar__logo" href="index.html" aria-label="The Great Shooter, home"><svg aria-hidden="true"><use href="#tgs-logo"></use></svg></a>`;
  bar.append(createSunSwitch({ deep: false, where: () => `alt/index.html${deep}` }));

  const here = frames.findIndex(({ href }) => href === page);
  const menu = document.createElement('div');
  menu.className = 'film-menu';
  menu.innerHTML = `
    <button class="film-menu__edge" type="button" aria-label="Menu" aria-expanded="false" aria-controls="filmMenu"><span class="film-menu__word">Menu</span></button>
    <div class="film-menu__shade"></div>
    <nav class="film-menu__film" id="filmMenu" aria-label="Main navigation" inert>
      <canvas class="film-menu__reel" aria-hidden="true"></canvas>
      <div class="film-menu__roll">${frames.map(({ href, name, photo }, index) => `
        <a href="${href}"${page === href ? ' aria-current="page"' : ''} style="--i:${index}" draggable="false">
          <span class="film-menu__negative"><img src="${photo}" alt="" draggable="false"></span><span class="film-menu__name">${name}</span>
        </a>`).join('')}</div>
      <button class="film-menu__close gd-button gd-glass gd-button-icon" type="button" aria-label="Close menu">${CROSS}</button>
    </nav>`;
  document.body.prepend(menu, bar);

  const backdrop = menu.querySelector('.film-menu__shade');
  const edge = menu.querySelector('.film-menu__edge');
  const film = menu.querySelector('nav');
  const links = [...film.querySelectorAll('a')];
  const phone = matchMedia('(max-width: 767px)');
  const reel = createFilmReel({
    canvas: menu.querySelector('canvas'), frames, still: matchMedia('(prefers-reduced-motion: reduce)'),
    onPick: index => links[index].click(),
    onLeave: () => setOpen(false),
  });

  /** Opens one frame and holds its negative up to the light. -1: the page you are on. */
  function point(index) {
    const lit = index < 0 ? here : index;
    links.forEach((link, i) => link.classList.toggle('is-lit', i === lit));
  }
  links.forEach((link, index) => {
    link.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') point(index); });
    link.addEventListener('focus', () => {
      if (!link.matches(':focus-visible')) return;
      point(index);
      if (phone.matches) reel.rollTo(index);
    });
  });
  film.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || phone.matches) return;
    film.style.setProperty('--drift-x', `${((event.clientX / innerWidth - 0.5) * -32).toFixed(1)}px`);
    film.style.setProperty('--drift-y', `${((event.clientY / innerHeight - 0.5) * -16).toFixed(1)}px`);
  });
  point(-1);

  let sharp = false;
  let reached = false; // whether the pointer has been on the film since it opened
  let settled = 0;
  function setOpen(open) {
    if (open === !film.inert) return;
    menu.classList.toggle('is-open', open);
    film.inert = !open;
    edge.setAttribute('aria-expanded', String(open));
    menu.classList.remove('is-peeking', 'is-settled');
    clearTimeout(settled);
    reached = false;
    if (!open) return;
    point(-1);
    settled = setTimeout(() => menu.classList.add('is-settled'), 800);
    if (phone.matches) { reel.start(Math.max(0, here)); return; }
    if (sharp) return;
    // The frames start from the small copies and sharpen once the full photographs arrive.
    sharp = true;
    links.forEach(link => {
      const image = link.querySelector('img');
      const full = new Image();
      full.src = image.getAttribute('src').replace('thumbs', 'photos/middle').replace('.jpg', '.webp');
      full.decode().then(() => { image.src = full.src; }, () => {});
    });
  }
  phone.addEventListener('change', () => setOpen(false));

  // The ends of the edge: click, pull, or just point at them. From the keyboard there is no place to check.
  const END = 0.15; // of the height of the screen
  const atEnd = ({ clientY }) => clientY < innerHeight * END || clientY > innerHeight * (1 - END);
  let pull = null;
  edge.addEventListener('click', event => {
    if (pull?.opened) { pull = null; return; }
    if (event.detail !== 0 && !atEnd(event)) return;
    setOpen(true);
    // Opened from the keyboard: go straight to the page you are on.
    if (event.detail === 0) links[Math.max(0, here)].focus({ focusVisible: true });
  });
  edge.addEventListener('pointerdown', event => {
    pull = null;
    if (!atEnd(event)) return;
    pull = { x: event.clientX, opened: false };
    edge.setPointerCapture(event.pointerId);
  });
  edge.addEventListener('pointermove', event => {
    if (!pull || pull.opened || !event.buttons || event.clientX - pull.x < 16) return;
    pull.opened = true;
    setOpen(true);
  });
  for (const type of ['pointerenter', 'pointermove']) edge.addEventListener(type, event => {
    if (event.pointerType !== 'mouse') return;
    edge.style.cursor = atEnd(event) ? '' : 'default';
    if (atEnd(event) && !event.buttons) setOpen(true);
  });
  film.addEventListener('pointermove', () => { reached = true; });
  // Leaving the film closes it, except upwards: the cross is there.
  backdrop.addEventListener('pointermove', event => { if (reached && !phone.matches && event.pointerType === 'mouse' && event.clientY > film.getBoundingClientRect().top) setOpen(false); });
  backdrop.addEventListener('click', () => setOpen(false));
  menu.querySelector('.film-menu__close').addEventListener('click', () => { setOpen(false); edge.focus(); });

  // On the way to another page the film stays out, so the chosen frame can grow into that page's cover.
  film.addEventListener('click', event => {
    // The page you are on does not load again: the film goes away and the page runs back to its start.
    if (here < 0 || event.target.closest('a') !== links[here]) return;
    event.preventDefault();
    setOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  film.addEventListener('focusout', event => {
    if (event.relatedTarget && !film.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (film.inert) return;
    if (event.key === 'Escape') { setOpen(false); edge.focus(); return; }
    const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!way) return;
    event.preventDefault();
    const lit = links.findIndex(link => link.classList.contains('is-lit'));
    links[(lit + way + links.length) % links.length].focus({ focusVisible: true });
  });
  window.addEventListener('pagehide', () => setOpen(false));

  // Once a visit the film peeks out, so people can find it without a button.
  const peek = () => setTimeout(() => {
    try {
      if (sessionStorage.getItem('great-shooter-peeked')) return;
      sessionStorage.setItem('great-shooter-peeked', '1');
    } catch { return; }
    if (film.inert) menu.classList.add('is-peeking');
  }, 1200);
  edge.addEventListener('animationend', () => menu.classList.remove('is-peeking'));
  if (document.documentElement.classList.contains('intro-pending')) document.addEventListener('tgs:intro-ready', peek, { once: true });
  else peek();

  // The gallery keeps its own clear band under the bar, so the shade is only for running content.
  const gallery = document.querySelector('.collection-gallery');
  const opening = document.querySelector('.hero, .collection-hero-stage');
  const caption = document.querySelector('.stage__caption'); // the large name on the home page must not run into the logo
  const footer = document.querySelector('.site-footer');
  function shade() {
    const box = gallery?.getBoundingClientRect();
    const overGallery = box && box.top <= 1 && box.bottom > 80;
    // The footer has the large logo, so the small one and the sun step aside, and its sky needs no shade.
    const atFooter = footer.getBoundingClientRect().top < innerHeight * 0.4;
    bar.classList.toggle('is-at-footer', atFooter);
    bar.classList.toggle('is-over', !atFooter && !overGallery && (caption?.getBoundingClientRect().top ?? opening.getBoundingClientRect().bottom) < 80);
  }
  window.addEventListener('scroll', shade, { passive: true });
  window.addEventListener('load', shade);
  shade();
  document.body.classList.add('film-ready');
})();
