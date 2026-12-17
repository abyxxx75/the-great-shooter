/** Calls `paint(seconds)` on every frame while the element is on screen. */
export function whileVisible(element, paint) {
  let frame = 0;
  let last = 0;
  let visible = false;
  const tick = (now) => {
    const seconds = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    paint(seconds);
    frame = requestAnimationFrame(tick);
  };
  const update = () => {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; update(); }, { rootMargin: '80px' }).observe(element);
  document.addEventListener('visibilitychange', update);
}
