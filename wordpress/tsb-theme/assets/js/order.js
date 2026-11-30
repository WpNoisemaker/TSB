/* TSB order steps. State is kept in sessionStorage so a refresh doesn't lose it. */
(function () {
  var form = document.getElementById('order');
  if (!form || !window.TSB_ORDER) return;
  var C = TSB_ORDER.catalog, KEY = 'tsb-order';
  var steps = [].slice.call(form.querySelectorAll('fieldset[data-step]'));
  var next = form.querySelector('[data-next]'), back = form.querySelector('[data-back]');
  var err = form.querySelector('.form-error');
  var step = 1;

  var naira = function (n) { return '₦' + Number(n).toLocaleString('en-NG'); };
  var tier = function () { return (form.querySelector('[name=tier]:checked') || {}).value || 'pro'; };
  var order = function () { return tier() === 'premium' ? [1, 2, 3, 4] : [1, 2, 4]; };
  var $ = function (s) { return form.querySelector(s); };

  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return d; }
  function fmt(d) { return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }

  function save() {
    var data = {};
    new FormData(form).forEach(function (v, k) { if (typeof v === 'string' && k !== 'company_website') data[k] = v; });
    data._step = step;
    try { sessionStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }
  function restore() {
    var data; try { data = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
    var urlTier = new URLSearchParams(location.search).get('tier');
    if (!data) return;
    Object.keys(data).forEach(function (k) {
      if (k === '_step' || (k === 'tier' && urlTier)) return;
      form.querySelectorAll('[name="' + k + '"]').forEach(function (el) {
        if (el.type === 'radio' || el.type === 'checkbox') el.checked = el.value === data[k] || (el.type === 'checkbox' && data[k] === 'on');
        else if (el.type !== 'file') el.value = data[k];
      });
    });
    if (data._step && order().indexOf(+data._step) > -1) step = +data._step;
  }

  function update() {
    var t = tier(), tc = C.tiers[t];
    form.dataset.tier = t;
    form.dataset.finish = (form.querySelector('[name=finish]:checked') || {}).value || 'black';
    // swap card visuals to match tier / finish / layout
    form.querySelectorAll('.card').forEach(function (c) {
      if (c.closest('.pick__opt')) return;
      c.classList.remove('card--pro', 'card--premium', 'card--black', 'card--silver', 'card--colour', 'card--vertical', 'card--horizontal');
      c.classList.add('card--' + t);
      if (t === 'premium') {
        c.classList.add('card--' + form.dataset.finish);
        c.classList.add('card--' + ((form.querySelector('[name=layout]:checked') || {}).value || 'horizontal'));
      } else c.classList.add('card--black', 'card--horizontal');
    });
    var bind = { name: 'print_name', role: 'print_title', org: 'print_org', city: 'print_city' };
    var ph = { name: 'Your name', role: 'Your title', org: 'Organisation', city: 'City' };
    Object.keys(bind).forEach(function (k) {
      var v = ($('[name=' + bind[k] + ']') || {}).value || '';
      form.querySelectorAll('.preview [data-bind=' + k + '], .summary [data-bind=' + k + ']').forEach(function (el) { el.textContent = v || ph[k]; });
    });
    $('[data-sum-name]').textContent = 'TSB ' + (t === 'pro' ? 'Pro' : 'Premium') + ' · ' + tc.pack_size + (t === 'pro' ? ' plastic' : ' metal') + ' cards';
    $('[data-sum-price]').textContent = naira(tc.price);
    $('[data-sum-total]').textContent = naira(tc.price);
    $('[data-sum-case]').textContent = t === 'pro' ? 'Classic case' : 'Magnetic case and ring';
    var a = addDays(tc.delivery_days[0]), b = addDays(tc.delivery_days[1]);
    var range = tc.delivery_days[0] + '–' + tc.delivery_days[1] + ' days';
    $('[data-sum-eta]').textContent = 'Arrives in ' + range + (t === 'premium' ? ', after your proof' : ' · ' + a.getDate() + '–' + fmt(b).replace(/^\w+ /, ''));
    $('[data-eta]').textContent = fmt(a) + ' – ' + fmt(b);
    $('[data-eta-note]').textContent = t === 'pro' ? 'TSB Pro · ' + range + ', tracked to your door' : 'TSB Premium · ' + range + ', counted from when you approve your proof on WhatsApp';
    var pos = order().indexOf(step) + 1;
    document.querySelectorAll('.stepper li').forEach(function (li) {
      var n = +li.dataset.for, i = order().indexOf(n);
      li.hidden = i < 0;
      li.querySelector('i').textContent = i + 1;
      li.className = (li.className.replace(/\bis-\w+/g, '') + (n === step ? ' is-now' : order().indexOf(n) < order().indexOf(step) && i > -1 ? ' is-done' : '')).trim();
    });
    next.textContent = step === 4 ? 'Pay ' + naira(tc.price) : 'Continue';
    back.hidden = pos === 1;
  }

  function show(n) {
    step = n;
    steps.forEach(function (f) { f.hidden = +f.dataset.step !== n; });
    err.hidden = true;
    update(); save();
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  form.addEventListener('change', function () { update(); save(); });
  form.addEventListener('input', function (e) {
    if (e.target.name === 'email_handle') e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9.\-]/g, '');
    if (e.target.closest('label')) e.target.closest('label').classList.remove('is-bad');
    update(); save();
  });
  back.addEventListener('click', function () { var o = order(); show(o[o.indexOf(step) - 1]); });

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
        try { sessionStorage.removeItem(KEY); } catch (e) {}
        location.href = res.j.pay_url;
      })
      .catch(function (x) {
        err.innerHTML = '';
        err.append(x.message + ' ');
        var a = document.createElement('a'); a.href = C.links.whatsapp; a.textContent = 'Order on WhatsApp instead'; a.target = '_blank';
        err.append(a); err.hidden = false;
        next.disabled = false; update();
      });
  });

  restore();
  show(order().indexOf(step) > -1 ? step : 1);
})();
