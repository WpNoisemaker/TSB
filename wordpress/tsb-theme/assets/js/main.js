/* Mobile menu + reveal on scroll. Nothing else. */
(function () {
  var t = document.querySelector('.nav__toggle'), b = document.body;
  var close = function () { b.classList.remove('menu-open'); if (t) t.setAttribute('aria-expanded', 'false'); };
  if (t) t.addEventListener('click', function () {
    var open = b.classList.toggle('menu-open');
    t.setAttribute('aria-expanded', open);
    t.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
  });
  document.querySelectorAll('.mnav__item[aria-controls]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var sub = document.getElementById(btn.getAttribute('aria-controls')), open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', open); sub.hidden = !open;
    });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  document.querySelectorAll('.mnav a[href*="#"]').forEach(function (a) { a.addEventListener('click', close); });
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.sec__head, .tier, .steps li, .vs, .mail__card, .box figure, .phones figure, .rv-up, .dp-steps > div, .dp-trio > div, .doc__block, .dp-head, .scene, .dp-see > *, .pband__in, .news__lead, .news__item').forEach(function (el) {
    el.classList.add('rv'); io.observe(el);
  });
})();
