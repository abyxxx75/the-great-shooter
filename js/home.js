/* The plain photograph appears as you reach it, where the walk is not drawn (js/home-walk.js). */
(() => {
  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('is-visible');
      observer.unobserve(target);
    }
  }, { threshold: .12, rootMargin: '0px 0px -5% 0px' });
  document.querySelectorAll('[data-home-reveal]').forEach(element => observer.observe(element));
  document.body.classList.add('home-motion');
})();
