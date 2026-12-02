/* How it works and Business phone: step each scene through its beats while it is on screen.
   Tap a beat to jump to it. Reduced motion: every scene rests on its last beat. Also the Community gate. */
(function () {
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-scene]').forEach(function (sc) {
    var st = sc.querySelector('[data-stage]'), n = +sc.getAttribute('data-beats') || 1;
    var items = sc.querySelectorAll('.scene__beats li'), beat = 0, timer = null, seen = false;
    var ms = function (b) { return b === n - 1 ? 3200 : 2300; };
    var set = function (b) {
      beat = b; st.setAttribute('data-beat', b);
      items.forEach(function (li, i) { li.classList.toggle('is-on', i === b); li.classList.toggle('is-done', i < b); });
      st.querySelectorAll('[data-count]').forEach(function (el) {
        var to = +el.getAttribute('data-count'), from = to - 1;
        el.textContent = b >= n - 1 ? to : from;
      });
    };
    var tick = function () { clearTimeout(timer); timer = setTimeout(function () { set((beat + 1) % n); tick(); }, ms(beat)); };
    items.forEach(function (li, i) {
      li.querySelector('button').addEventListener('click', function () { set(i); if (!still) tick(); });
    });
    if (still || !('IntersectionObserver' in window)) { set(n - 1); return; }
    set(0);
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { sc.classList.add('is-live'); if (!seen) { seen = true; set(0); } tick(); }
        else { sc.classList.remove('is-live'); clearTimeout(timer); }
      });
    }, { threshold: 0.35 }).observe(sc);
  });

  var gate = document.getElementById('cm-gate');
  if (gate) {
    var line = gate.querySelector('.gate__line span'), last = null;
    var shut = function () { gate.hidden = true; document.body.classList.remove('gate-open'); if (last) last.focus(); };
    document.querySelectorAll('[data-gate]').forEach(function (b) {
      b.addEventListener('click', function () {
        last = b; line.textContent = 'To ' + b.getAttribute('data-gate') + ', join Community in the TSB App.';
        gate.hidden = false; document.body.classList.add('gate-open'); gate.querySelector('.gate__x').focus();
      });
    });
    gate.addEventListener('click', function (e) { if (e.target === gate || e.target.closest('.gate__x')) shut(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !gate.hidden) shut(); });
  }
})();
