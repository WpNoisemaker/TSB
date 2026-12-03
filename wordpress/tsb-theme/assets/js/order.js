/* TSB order steps.
 * - Everything typed is saved on this device as you go (localStorage), so a refresh,
 *   a closed tab or a trip back to an earlier step never loses anything.
 * - Jump to any step you've reached from the step bar, or "Change" links on the last step.
 * - After going back, one tap returns you to where you were.
 * - The browser's back/forward buttons move between steps instead of leaving the page. */
(function () {
  var form = document.getElementById('order');
  if (!form || !window.TSB_ORDER) return;
  var C = TSB_ORDER.catalog, KEY = 'tsb-order-v2';
  var NAMES = { 1: 'Cards', 2: 'On the card', 3: 'Brand details', 4: 'Delivery & payment' };
  var steps = [].slice.call(form.querySelectorAll('fieldset[data-step]'));
  var next = form.querySelector('[data-next]'), back = form.querySelector('[data-back]');
  var ret = form.querySelector('[data-return]');
  var err = form.querySelector('.form-error');
  var step = 1, far = 1;

  var naira = function (n) { return '₦' + Number(n).toLocaleString('en-NG'); };
  var tier = function () { return (form.querySelector('[name=tier]:checked') || {}).value || 'pro'; };
  // Premium comes in metal or plastic; Pro is always plastic.
  var material = function () { return tier() === 'premium' && val('material') === 'plastic' ? 'plastic' : (tier() === 'premium' ? 'metal' : 'plastic'); };
  var FINISH = { metal: { black: 'Black steel', silver: 'Brushed silver', colour: 'Colour-matched' }, plastic: { black: 'Matte black', colour: 'Colour-matched' } };
  var cases = function () { return [].slice.call(form.querySelectorAll('[name="cases[]"]:checked')).map(function (c) { return c.value; }); };
  // Pro: one price, one black case. Premium: metal or plastic price, one case included, each extra colour adds extra_price.
  function price() {
    var t = tier(), tc = C.tiers[t];
    if (t === 'pro') return { base: tc.price, extra: 0, total: tc.price, cases: ['black'] };
    var base = material() === 'plastic' && tc.price_plastic ? tc.price_plastic : tc.price;
    var cs = cases(), each = (C.cases && C.cases.extra_price) || 0, n = Math.max(0, cs.length - 1);
    return { base: base, extra: n, each: each, total: base + n * each, cases: cs };
  }
  var order = function () { return tier() === 'premium' ? [1, 2, 3, 4] : [1, 2, 4]; };
  var $ = function (s) { return form.querySelector(s); };
  var val = function (n) { var el = form.querySelector('[name="' + n + '"]:checked') || form.querySelector('[name="' + n + '"]'); return el ? (el.value || '').trim() : ''; };
  var esc = function (s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; };

  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return d; }
  function fmt(d) { return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }

  /* ---------- save / restore ---------- */
  function save() {
    var data = { _step: step, _far: far, _files: {} };
    new FormData(form).forEach(function (v, k) {
      if (typeof v === 'string' && k !== 'company_website') data[k] = v;
      else if (v && v.name) data._files[k] = v.name;
    });
    form.querySelectorAll('input[type=checkbox]').forEach(function (c) { data[c.name] = c.checked ? 'on' : ''; });
    data['cases[]'] = cases().join(',');
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }
  var saved = {};
  function restore() {
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
    var urlTier = new URLSearchParams(location.search).get('tier');
    Object.keys(saved).forEach(function (k) {
      if (k.charAt(0) === '_' || (k === 'tier' && urlTier)) return;
      form.querySelectorAll('[name="' + k + '"]').forEach(function (el) {
        if (el.type === 'radio') el.checked = el.value === saved[k];
        else if (el.type === 'checkbox') el.checked = el.name === 'cases[]' ? String(saved[k]).split(',').indexOf(el.value) > -1 : saved[k] === 'on';
        else if (el.type !== 'file') el.value = saved[k];
      });
    });
    far = Math.max(1, +saved._far || 1);
    var s = +new URLSearchParams(location.search).get('step') || +saved._step || 1;
    step = order().indexOf(s) > -1 && order().indexOf(s) <= order().indexOf(reach()) ? s : 1;
  }
  // furthest step reached that still exists for the chosen tier
  function reach() { var o = order(); for (var i = o.length - 1; i >= 0; i--) if (o[i] <= far) return o[i]; return 1; }

  /* ---------- render ---------- */
  function update() {
    var t = tier(), tc = C.tiers[t];
    form.dataset.tier = t;
    var m = material();
    form.dataset.material = m;
    // a finish that doesn't exist for this material (brushed silver on plastic) falls back to black
    if (t === 'premium' && !FINISH[m][val('finish')]) { var bk = $('[name=finish][value=black]'); if (bk) bk.checked = true; }
    form.dataset.finish = val('finish') || 'black';
    if (t === 'premium' && !cases().length) { var bc = $('[name="cases[]"][value=black]'); if (bc) bc.checked = true; } // at least one case
    form.querySelectorAll('.card').forEach(function (c) {
      var pick = c.closest('.pick__opt');
      if (pick && !pick.querySelector('[value=premium]')) return; // the Pro option always shows the Pro card
      var ct = pick ? 'premium' : t; // the Premium option shows the Premium choices as they're made
      c.classList.remove('card--pro', 'card--premium', 'card--black', 'card--silver', 'card--colour', 'card--vertical', 'card--horizontal', 'card--metal', 'card--plastic');
      c.classList.add('card--' + ct);
      if (ct === 'premium') c.classList.add('card--' + (val('finish') || 'black'), 'card--' + (val('layout') || 'horizontal'), 'card--' + (val('material') === 'plastic' ? 'plastic' : 'metal'));
      else c.classList.add('card--black', 'card--horizontal');
    });
    var cap = $('[data-opt-caption]');
    if (cap) cap.textContent = 'TSB ' + (t === 'pro' ? 'Pro' : 'Premium') + ' · ' + (m === 'plastic' ? 'Plastic' : 'Metal') + ' · ' + (t === 'pro' ? 'Black' : FINISH[m][form.dataset.finish]) + ' · ' + (t === 'premium' && val('layout') === 'vertical' ? 'Vertical' : 'Horizontal');
    var bind = { name: 'print_name', role: 'print_title', org: 'print_org', city: 'print_city' };
    var ph = { name: 'Your name', role: 'Your title', org: 'Organisation', city: 'City' };
    Object.keys(bind).forEach(function (k) {
      form.querySelectorAll('[data-bind=' + k + ']').forEach(function (el) { el.textContent = val(bind[k]) || ph[k]; });
    });
    $('[data-sum-name]').textContent = 'TSB ' + (t === 'pro' ? 'Pro' : 'Premium') + ' · ' + tc.pack_size + ' ' + material() + ' cards';
    var pr = price(), cap1 = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
    $('[data-sum-price]').textContent = naira(pr.base);
    $('[data-sum-total]').textContent = naira(pr.total);
    $('[data-sum-case]').textContent = 'Case · ' + cap1(pr.cases[0] || 'black');
    var ex = $('[data-sum-extra]');
    ex.hidden = !pr.extra;
    if (pr.extra) { $('[data-sum-extra-name]').textContent = 'Extra case' + (pr.extra > 1 ? 's' : '') + ' · ' + pr.cases.slice(1).map(cap1).join(', '); $('[data-sum-extra-price]').textContent = naira(pr.extra * pr.each); }
    var a = addDays(tc.delivery_days[0]), b = addDays(tc.delivery_days[1]);
    var range = tc.delivery_days[0] + '–' + tc.delivery_days[1] + ' days';
    $('[data-sum-eta]').textContent = 'Arrives in ' + range + (t === 'premium' ? ', after your proof' : ' · ' + fmt(a) + ' – ' + fmt(b));
    $('[data-eta]').textContent = fmt(a) + ' – ' + fmt(b);
    $('[data-eta-note]').textContent = t === 'pro' ? 'TSB Pro · ' + range + ', tracked to your door' : 'TSB Premium · ' + range + ', counted from when you approve your proof on WhatsApp';

    var o = order(), r = reach();
    document.querySelectorAll('.stepper li').forEach(function (li) {
      var n = +li.dataset.for, i = o.indexOf(n), btn = li.querySelector('button');
      li.hidden = i < 0;
      li.querySelector('i').textContent = i + 1;
      li.classList.toggle('is-now', n === step);
      li.classList.toggle('is-done', n !== step && i > -1 && i <= o.indexOf(r) && (n < step || n <= r));
      btn.disabled = i < 0 || i > o.indexOf(r) || n === step;
    });
    next.textContent = step === 4 ? 'Pay ' + naira(pr.total) : 'Continue';
    back.hidden = o.indexOf(step) === 0;
    ret.hidden = !(o.indexOf(step) < o.indexOf(r) && r !== step);
    ret.textContent = 'Save and return to ' + NAMES[r];
    if (step === 4) review();
    try { var u = new URL(location.href); if (u.searchParams.get('tier') !== t) { u.searchParams.set('tier', t); history.replaceState(history.state, '', u); } } catch (e) {}
  }

  function review() {
    var t = tier(), files = (function () { var f = {}; ['logo', 'guidelines', 'font'].forEach(function (k) { var el = $('[name=' + k + ']'); f[k] = el && el.files && el.files[0] ? el.files[0].name : ''; }); return f; })();
    var rows = [
      [1, 'Cards', 'TSB ' + (t === 'pro' ? 'Pro' : 'Premium') + (t === 'premium' ? ' · ' + (material() === 'plastic' ? 'Plastic' : 'Metal') + ' · ' + (FINISH[material()][val('finish')] || '') + ' · ' + (val('layout') === 'vertical' ? 'Vertical' : 'Horizontal') + ' · ' + (cases().length > 1 ? cases().length + ' cases: ' : 'Case: ') + cases().join(', ') : ' · Plastic · Black · Case: black')],
      [2, 'On the card', [val('print_name'), val('print_title'), val('print_org'), val('print_city')].filter(Boolean).join(' · ') + (val('email_handle') ? ' · ' + val('email_handle') + '@' + C.email.pro_domain : '')]
    ];
    if (t === 'premium') {
      var lost = ['logo', 'guidelines', 'font'].filter(function (k) { return !files[k] && saved._files && saved._files[k]; });
      rows.push([3, 'Brand details', [files.logo ? 'Logo: ' + files.logo : 'No logo attached', val('brand_colours'), 'Proof to ' + (val('proof_whatsapp') || '—')].filter(Boolean).join(' · ') + (lost.length ? ' · Please attach your ' + lost.join(', ') + ' again' : '')]);
    }
    $('[data-review]').innerHTML = rows.map(function (r) {
      return '<div><dt>' + esc(r[1]) + '</dt><dd>' + esc(r[2] || '—') + '</dd><button type="button" class="link" data-go="' + r[0] + '">Change</button></div>';
    }).join('');
  }

  /* ---------- navigation ---------- */
  function show(n, fromHistory) {
    step = n;
    form.dataset.step = n;
    far = Math.max(far, n);
    steps.forEach(function (f) { f.hidden = +f.dataset.step !== n; });
    err.hidden = true;
    update(); save();
    if (!fromHistory) {
      var u = new URL(location.href); u.searchParams.set('step', n);
      try { history.pushState({ step: n }, '', u); } catch (e) {}
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    var h = form.querySelector('fieldset[data-step="' + n + '"] legend');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  function valid() {
    var f = form.querySelector('fieldset[data-step="' + step + '"]'), ok = true;
    var req = [].slice.call(f.querySelectorAll('[required]'));
    if (step === 3) req.push($('[name=proof_whatsapp]'));
    req.forEach(function (el) {
      var bad = el.type === 'checkbox' ? !el.checked : !el.value.trim() || (el.checkValidity && !el.checkValidity());
      el.closest('label').classList.toggle('is-bad', bad);
      if (bad && ok) { ok = false; el.focus(); }
    });
    var h = $('[name=email_handle]');
    if (step === 2 && h.value && !/^[a-z0-9.\-]+$/.test(h.value)) { h.closest('label').classList.add('is-bad'); ok = false; }
    if (!ok) { err.textContent = 'Please check the highlighted fields.'; err.hidden = false; }
    return ok;
  }

  function go(n) { // moving forward checks the current step; moving back never does
    if (order().indexOf(n) > order().indexOf(step) && !valid()) return;
    show(n);
  }

  form.addEventListener('change', function () { update(); save(); });
  form.addEventListener('input', function (e) {
    if (e.target.name === 'email_handle') e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9.\-]/g, '');
    if (e.target.closest('label')) e.target.closest('label').classList.remove('is-bad');
    update(); save();
  });
  back.addEventListener('click', function () { var o = order(); show(o[o.indexOf(step) - 1]); });
  function complete(n) { // quiet check: are this step's required fields filled?
    var f = form.querySelector('fieldset[data-step="' + n + '"]');
    var req = [].slice.call(f.querySelectorAll('[required]'));
    if (n === 3) req.push($('[name=proof_whatsapp]'));
    return req.every(function (el) { return el.type === 'checkbox' ? true : el.value.trim() && (!el.checkValidity || el.checkValidity()); });
  }
  // return to where you were, stopping at any step that now needs something (e.g. after switching to Premium)
  ret.addEventListener('click', function () {
    if (!valid()) return;
    var o = order(), target = reach();
    for (var i = o.indexOf(step) + 1; i < o.indexOf(target); i++) if (!complete(o[i])) { target = o[i]; break; }
    show(target);
  });
  form.addEventListener('click', function (e) { var g = e.target.closest('[data-go]'); if (g) show(+g.dataset.go); });
  document.querySelectorAll('.stepper button').forEach(function (b) {
    b.addEventListener('click', function () { go(+b.closest('li').dataset.for); });
  });
  window.addEventListener('popstate', function (e) {
    var n = e.state && e.state.step;
    if (n && order().indexOf(n) > -1) show(n, true);
  });
  window.addEventListener('pagehide', save);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!valid()) return;
    var o = order();
    if (step !== 4) return show(o[o.indexOf(step) + 1]);
    next.disabled = true; next.textContent = 'Placing your order…';
    var fd = new FormData(form);
    if (tier() === 'pro') ['logo', 'guidelines', 'font'].forEach(function (k) { fd.delete(k); });
    fetch(TSB_ORDER.endpoint, { method: 'POST', body: fd, headers: { 'X-WP-Nonce': TSB_ORDER.nonce }, credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.pay_url) throw new Error(res.j.message || 'Something went wrong.');
        try { localStorage.removeItem(KEY); } catch (e) {}
        location.href = res.j.pay_url;
      })
      .catch(function (x) {
        err.innerHTML = '';
        err.append(x.message + ' Your details are saved. ');
        var a = document.createElement('a'); a.href = C.links.whatsapp; a.textContent = 'Order on WhatsApp instead'; a.target = '_blank';
        err.append(a); err.hidden = false;
        next.disabled = false; update();
      });
  });

  restore();
  try { var u = new URL(location.href); u.searchParams.set('step', step); history.replaceState({ step: step }, '', u); } catch (e) {}
  show(step, true);
})();
