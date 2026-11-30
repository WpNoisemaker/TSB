/* Mobile menu + reveal on scroll. Nothing else. */
(function () {
  var t = document.querySelector('.nav__toggle');
  if (t) t.addEventListener('click', function () {
    var open = document.body.classList.toggle('menu-open');
    t.setAttribute('aria-expanded', open);
  });
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.sec__head, .tier, .steps li, .vs, .mail__card, .box figure, .phones figure').forEach(function (el) {
    el.classList.add('rv'); io.observe(el);
  });
})();
