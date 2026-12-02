/* On-page editor for administrators: press "Edit this page", click any text or image, Save.
   The server (inc/editor.php) marks each editable element with data-tsb-edit and each image with
   data-tsb-img, and swaps saved changes in for every visitor. */
(function () {
  'use strict';
  var C = window.TSB_EDIT;
  if (!C) return;
  var on = false;
  var orig = new Map();      // element → its text (as saved) when editing started
  var before = new Map();    // element → innerHTML when editing started, for Put back
  var imgs = new Map();      // img → { src, alt } chosen
  var resets = new Set();    // keys to put back to the original
  var current = null;        // the element being edited
  var bar;

  function $(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function isAtom(n) { var t = n.nodeName.toLowerCase(); return t === 'svg' || t === 'img' || (t === 'i' && !n.textContent.trim()); }
  function atomsOf(el) {
    return $('svg, img, i', el).filter(function (n) { return isAtom(n) && !(n.parentElement && n.parentElement.closest('svg')); });
  }

  /** The edited text as the server stores it: icons and images become {{tsb:N}} and are kept as they were. */
  function serialize(el) {
    var c = el.cloneNode(true);
    atomsOf(c).forEach(function (a, i) { a.replaceWith(document.createTextNode('{{tsb:' + i + '}}')); });
    $('[contenteditable],[data-tsb-edit],[data-tsb-changed]', c).forEach(function (n) {
      n.removeAttribute('contenteditable'); n.removeAttribute('data-tsb-edit'); n.removeAttribute('data-tsb-changed');
    });
    return c.innerHTML.replace(/<div>/gi, '<br>').replace(/<\/div>/gi, '');
  }

  function changes() {
    var n = 0;
    orig.forEach(function (html, el) { if (serialize(el) !== html) n++; });
    return n + imgs.size + resets.size;
  }

  function render() {
    var n = changes();
    bar.querySelector('[data-a=save]').textContent = n ? 'Save ' + n + (n === 1 ? ' change' : ' changes') : 'Saved';
    bar.querySelector('[data-a=save]').disabled = !n;
    var r = bar.querySelector('[data-a=reset]');
    r.hidden = !(current && current.hasAttribute('data-tsb-changed') && !resets.has(keyOf(current)));
    bar.querySelector('.tsb-ed__hint').textContent = current
      ? (current.getAttribute('data-tsb-scope') === '*' ? 'Header or footer: this change shows on every page.' : 'This change shows on this page.')
      : 'Click any text to change it, or any image to swap it.';
  }

  function keyOf(el) { return el.getAttribute('data-tsb-edit') || el.getAttribute('data-tsb-img'); }

  function start() {
    if (on) return;
    on = true;
    document.documentElement.classList.add('tsb-editing');
    // WordPress's own top bar isn't page content.
    $('#wpadminbar [data-tsb-edit], #wpadminbar [data-tsb-img]').forEach(function (el) { el.removeAttribute('data-tsb-edit'); el.removeAttribute('data-tsb-img'); });
    $('[data-tsb-edit]').forEach(function (el) {
      el.setAttribute('contenteditable', 'true');
      el.setAttribute('spellcheck', 'true');
      atomsOf(el).forEach(function (a) { a.setAttribute('contenteditable', 'false'); });
      orig.set(el, serialize(el));
      before.set(el, el.innerHTML);
    });
    bar.hidden = false;
    render();
  }

  function stop(force) {
    if (!on) return;
    if (!force && changes() && !confirm('Leave without saving your changes?')) return;
    location.reload();
  }

  function save() {
    var items = [];
    orig.forEach(function (html, el) {
      var now = serialize(el);
      if (now === html) return;
      items.push({ key: el.getAttribute('data-tsb-edit'), scope: el.getAttribute('data-tsb-scope'), html: now });
    });
    imgs.forEach(function (v, img) {
      items.push({ key: img.getAttribute('data-tsb-img'), scope: img.getAttribute('data-tsb-scope'), src: v.src, alt: v.alt });
    });
    resets.forEach(function (k) {
      var el = document.querySelector('[data-tsb-edit="' + k + '"],[data-tsb-img="' + k + '"]');
      items.push({ key: k, scope: el ? el.getAttribute('data-tsb-scope') : 'page', reset: true });
    });
    var btn = bar.querySelector('[data-a=save]');
    btn.disabled = true; btn.textContent = 'Saving…';
    fetch(C.endpoint, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': C.nonce },
      body: JSON.stringify({ path: C.path, items: items })
    }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.message || 'Not saved'); return d; }); })
      .then(function () { orig.clear(); imgs.clear(); resets.clear(); location.reload(); })
      .catch(function (e) { alert('Not saved: ' + e.message + '. Please try again.'); render(); });
  }

  function pickImage(img) {
    if (!window.wp || !wp.media) { alert('The Media Library did not load. Reload the page and try again.'); return; }
    var frame = wp.media({ title: 'Choose an image', button: { text: 'Use this image' }, library: { type: 'image' }, multiple: false });
    frame.on('select', function () {
      var a = frame.state().get('selection').first().toJSON();
      var size = (a.sizes && (a.sizes.large || a.sizes.full)) || a;
      img.removeAttribute('srcset'); img.removeAttribute('sizes');
      img.src = size.url;
      if (a.alt) img.alt = a.alt;
      imgs.set(img, { src: size.url, alt: a.alt || img.alt || '' });
      img.setAttribute('data-tsb-changed', '');
      resets.delete(img.getAttribute('data-tsb-img'));
      render();
    });
    frame.open();
  }

  function build() {
    bar = document.createElement('div');
    bar.className = 'tsb-ed';
    bar.hidden = true;
    bar.innerHTML = '<span class="tsb-ed__hint"></span><span class="tsb-ed__btns">' +
      '<button type="button" data-a="reset" hidden>Put back the original</button>' +
      '<button type="button" data-a="cancel">Cancel</button>' +
      '<button type="button" data-a="save" class="tsb-ed__save">Saved</button></span>';
    document.body.appendChild(bar);
    bar.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]');
      if (!a) return;
      if (a.dataset.a === 'save') save();
      if (a.dataset.a === 'cancel') stop(false);
      if (a.dataset.a === 'reset' && current) {
        resets.add(keyOf(current));
        if (before.has(current)) current.innerHTML = before.get(current);
        imgs.delete(current);
        render();
      }
    });

    var pen = document.createElement('button');
    pen.type = 'button';
    pen.className = 'tsb-ed__pen';
    pen.setAttribute('aria-label', 'Edit this page');
    pen.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg><span>Edit this page</span>';
    pen.addEventListener('click', start);
    document.body.appendChild(pen);
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest && t.closest('#wp-admin-bar-tsb-edit, a[href="#tsb-edit"]')) { e.preventDefault(); on ? stop(false) : start(); return; }
    if (!on || (bar && bar.contains(t))) return;
    var img = t.closest && t.closest('img[data-tsb-img]');
    if (img) { e.preventDefault(); e.stopPropagation(); current = img; pickImage(img); return; }
    // While editing, links and buttons don't go anywhere: a click places the cursor.
    var link = t.closest && t.closest('a, button[type=submit], input[type=submit]');
    if (link && !link.closest('#wpadminbar')) e.preventDefault();
  }, true);

  document.addEventListener('focusin', function (e) {
    if (!on) return;
    var el = e.target.closest && e.target.closest('[data-tsb-edit]');
    if (el) { current = el; render(); }
  });
  document.addEventListener('input', function () { if (on) render(); });
  document.addEventListener('submit', function (e) { if (on) e.preventDefault(); }, true);
  // Paste as plain text, so no outside styles come in.
  document.addEventListener('paste', function (e) {
    if (!on || !e.target.closest || !e.target.closest('[data-tsb-edit]')) return;
    e.preventDefault();
    document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain'));
  });
  document.addEventListener('keydown', function (e) {
    if (!on) return;
    if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (changes()) save(); }
    if (e.key === 'Escape') { e.target.blur && e.target.blur(); }
    if (e.key === 'Enter' && e.target.closest && e.target.closest('[data-tsb-edit]')) { e.preventDefault(); document.execCommand('insertLineBreak'); }
  });
  window.addEventListener('beforeunload', function (e) { if (on && changes()) { e.preventDefault(); e.returnValue = ''; } });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  if (location.hash === '#tsb-edit') { var go = function () { start(); }; if (bar) go(); else document.addEventListener('DOMContentLoaded', go); }
})();
