/* Run at the beginning of <body>, before the first paint of the page content.
   The first page of a visit opens with the sand clock (js/sand-clock.js). Its sand runs while the page loads; then it
   spins, blows up, and its grains land as the page. Skip, Escape or a click anywhere blows it up at once. */
(() => {
  const SESSION_KEY = 'tgs-film-intro-seen';
  const MAX_WAIT_MS = 4500;
  const RUN = 1.5; // seconds the sand needs at least
  const SPIN = 1.05;
  const BURST = 1.7; // until the last grain has landed
  const root = document.documentElement;
  const navigation = performance.getEntriesByType('navigation')[0];
  if (navigation?.type === 'back_forward' || location.hash) return;
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return;
  } catch { /* Storage can be unavailable in private browsing. */ }
  if (window.tgsSun?.arrived) { // you come out of the light of the 3D site: that is the opening
    try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* It plays next time. */ }
    return;
  }
  if (!('HTMLDialogElement' in window)) return;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const intro = document.createElement('dialog');
  intro.className = 'film-intro';
  intro.setAttribute('aria-label', 'The Great Shooter is loading');
  intro.innerHTML = `
    <img class="film-intro__mark" src="assets/logo/icon.svg" alt="" width="320" height="178"${still ? '' : ' hidden'}>
    <canvas class="film-intro__sand" aria-hidden="true"></canvas>
    <span class="film-intro__flash" aria-hidden="true"></span>
    <button class="film-intro__skip gd-button gd-glass" type="button" autofocus>Skip intro</button>`;
  document.body.append(intro);
  let clock = null;
  let loaded = false;
  let phase = 'sand'; // then 'spin', 'burst', 'done'
  let since = 0; // when the phase began
  let drain = 0;
  let last = 0;
  let spun = 0;

  /** The page is free to use from here on, whatever still flies over it. */
  function letGo() {
    clearTimeout(deadline);
    try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* It plays again next time. */ }
    root.classList.remove('intro-pending');
    intro.close();
    intro.setAttribute('open', '');
    intro.inert = true;
    intro.setAttribute('aria-hidden', 'true');
    document.dispatchEvent(new Event('tgs:intro-ready'));
  }
  function remove() {
    root.classList.remove('intro-landing', 'intro-landed');
    intro.remove();
  }
  /** Without the clock: a plain fade. */
  function fadeAway() {
    if (phase === 'done') return;
    phase = 'done';
    letGo();
    intro.classList.add('is-leaving');
    setTimeout(remove, parseFloat(getComputedStyle(intro).transitionDuration) * 1000 || 0);
  }
  function enter(next, now) {
    phase = next;
    since = now;
    if (next === 'spin') clock.aim();
    if (next !== 'burst') return;
    root.classList.add('intro-landing');
    intro.classList.add('is-bursting');
    letGo();
  }
  function tick(now) {
    if (phase === 'done') return;
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    const gone = (now - since) / 1000;
    let whirl = 0;
    let burst = 0;
    let fade = 0;
    if (phase === 'sand') {
      // While the page is on its way the sand slows down, but never stands still.
      drain = Math.min(1, drain + seconds / (loaded ? RUN : RUN + drain * drain * 14));
      if (drain === 1) enter('spin', now);
    } else if (phase === 'spin') {
      const share = Math.min(1, gone / SPIN);
      whirl = share * share;
      spun = share ** 2.8 * Math.PI * 7;
      if (share === 1) enter('burst', now);
    } else {
      burst = Math.min(1, gone / BURST);
      whirl = 1;
      fade = (gone - BURST * 0.94) / 0.5;
      if (burst > 0.92 && root.classList.contains('intro-landing')) {
        root.classList.replace('intro-landing', 'intro-landed');
      }
      if (fade >= 1) {
        phase = 'done';
        remove();
        return;
      }
    }
    clock.draw({ drain, spin: spun, whirl, burst, fade, time: now / 1000, shrink: 1 - whirl * 0.14 });
    requestAnimationFrame(tick);
  }
  function skip() {
    if (!clock) fadeAway();
    else if (phase === 'sand' || phase === 'spin') {
      if (phase === 'sand') clock.aim();
      enter('burst', performance.now());
    }
  }

  root.classList.add('intro-pending');
  const deadline = setTimeout(() => {
    loaded = true;
    if (!clock) fadeAway();
  }, MAX_WAIT_MS);
  try { intro.showModal(); } catch {
    clearTimeout(deadline);
    remove();
    root.classList.remove('intro-pending');
    return;
  }
  intro.addEventListener('click', skip);
  intro.addEventListener('cancel', (event) => { event.preventDefault(); skip(); });
  window.addEventListener('pagehide', () => {
    if (phase === 'done') return;
    phase = 'done';
    letGo();
    remove();
  }, { once: true });

  const clockReady = still ? Promise.resolve() : import('./sand-clock.js')
    .then(({ createSandClock }) => createSandClock(intro.querySelector('canvas')))
    .then((made) => {
      if (phase === 'done') return;
      clock = made;
      if (!clock) return;
      last = since = performance.now();
      requestAnimationFrame(tick);
    })
    .catch(() => { /* The page opens without it. */ });

  document.addEventListener('DOMContentLoaded', async () => {
    const hero = document.querySelector('.project-hero__media img');
    const stage = document.querySelector('.stage'); // the home opening says itself when its first photograph is in
    if (hero) hero.fetchPriority = 'high';
    const imageReady = stage ? new Promise((resolve) => {
      if (stage.classList.contains('is-ready')) resolve();
      else stage.addEventListener('tgs:opening-ready', resolve, { once: true });
    }) : hero?.decode();
    const fontsReady = document.fonts && Promise.all([document.fonts.load('700 16px Satoshi'), document.fonts.load('400 16px Manrope')]);
    await Promise.allSettled([imageReady, fontsReady, clockReady]);
    loaded = true;
    if (!clock) requestAnimationFrame(() => requestAnimationFrame(fadeAway));
  }, { once: true });
})();
