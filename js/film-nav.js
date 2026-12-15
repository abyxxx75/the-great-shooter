/* The 2D site shares one film-edged navigation menu across all five pages. */
(() => {
  const collections = [
    { id: 'daybreak', name: 'Daybreak' },
    { id: 'noon', name: 'Noon' },
    { id: 'night', name: 'Night' },
    { id: 'waterfront', name: 'Water Front' },
  ];
  const page = location.pathname.split('/').pop() || 'index.html';
  const homePage = page === 'index.html';
  const index = document.createElement('div');
  index.className = 'film-index';
  index.innerHTML = `
    <button class="film-index__trigger" type="button" aria-expanded="false"
      aria-controls="filmPanel" aria-label="Open navigation"></button>
    <nav class="film-index__panel" id="filmPanel" aria-label="Main navigation" aria-hidden="true" inert>
      <a class="film-index__brand" href="index.html" aria-label="The Great Shooter — home">The Great Shooter</a>
      <div class="film-index__links">
        ${collections.map(item => `
          <a class="film-index__link" href="${item.id}.html"
            ${page === `${item.id}.html` ? 'aria-current="page"' : ''}>
            <span>${item.name}</span>
          </a>`).join('')}
        <a class="film-index__link" href="${homePage ? '#about' : 'index.html#about'}"><span>About</span></a>
      </div>
      <a class="film-index__mode" href="alt/${page}" aria-label="Switch to the 3D interface" title="Switch to 3D">3D</a>
    </nav>`;
  document.body.append(index);

  const trigger = index.querySelector('.film-index__trigger');
  const panel = index.querySelector('.film-index__panel');
  function setOpen(open, focusFirst = false) {
    index.classList.toggle('is-open', open);
    panel.inert = !open;
    panel.setAttribute('aria-hidden', String(!open));
    trigger.setAttribute('aria-expanded', String(open));
    trigger.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    if (focusFirst) panel.querySelector('a').focus({ preventScroll: true });
  }
  index.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') setOpen(true);
  });
  index.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !index.querySelector(':focus-visible')) setOpen(false);
  });
  trigger.addEventListener('click', event => {
    const open = panel.inert;
    setOpen(open, open && event.detail === 0);
  });
  index.addEventListener('focusout', event => {
    if (event.relatedTarget && !index.contains(event.relatedTarget)) setOpen(false);
  });
  panel.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    if (link.classList.contains('film-index__mode')) {
      try { localStorage.setItem('tgs-ui', 'alt'); } catch {}
    }
    setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (!panel.inert && event.key === 'Escape') {
      event.preventDefault();
      trigger.focus({ preventScroll: true });
      setOpen(false);
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!panel.inert && !index.contains(event.target)) setOpen(false);
  });
  window.addEventListener('pagehide', () => setOpen(false));
  document.body.classList.add('film-ready');
})();

/* Enhance photographic links without intercepting navigation or browser history. */
(() => {
  if (!('onpageswap' in window)) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.project-hero__media');
  let pendingCover = null;
  let pendingUrl = '';
  let namedCover = null;

  function reset() {
    hero?.style.removeProperty('view-transition-name');
    namedCover?.style.removeProperty('view-transition-name');
    pendingCover = namedCover = null;
    pendingUrl = '';
  }
  document.addEventListener('click', event => {
    pendingCover = null;
    pendingUrl = '';
    if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
      event.ctrlKey || event.shiftKey || event.altKey || reducedMotion.matches) return;
    const link = event.target.closest('a[href]');
    if (!link || link.target || link.hasAttribute('download')) return;
    const destination = new URL(link.href, location.href);
    if (destination.origin !== location.origin ||
      !/\/(daybreak|noon|night|waterfront)(?:\.html)?$/.test(destination.pathname)) return;
    const image = link.querySelector('img');
    if (!image) return;
    pendingCover = link.querySelector('.collection-next__media') || image;
    pendingUrl = destination.href;
  });
  window.addEventListener('pageswap', event => {
    if (!event.viewTransition || reducedMotion.matches || !pendingCover ||
      event.activation?.entry?.url !== pendingUrl) return;
    // Only one element in each document may hold the shared transition name.
    if (hero) hero.style.viewTransitionName = 'none';
    namedCover = pendingCover;
    namedCover.style.viewTransitionName = 'collection-cover';
    event.viewTransition.finished.then(reset, reset);
  });
  window.addEventListener('pageshow', reset);
})();
