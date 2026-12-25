/*
  RKAAYStudio — interactions and motion (editorial design).
  GSAP + ScrollTrigger + Lenis (self-hosted), WebGL from js/gl.js (window.RKGL).
  Everything degrades to a static page when motion is off or reduced.
*/
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var G = window.gsap, ST = window.ScrollTrigger;
  var motion = root.classList.contains('motion') && !!G && !!ST && !!window.Lenis;
  if (!motion) root.classList.remove('motion', 'pre', 'tr-in', 'has-cursor');
  if (motion) G.registerPlugin(ST);
  if (G) G.config({ nullTargetWarn: false });

  var lenis = null;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || doc).querySelectorAll(s)); };
  var pad2 = function (n) { return ('0' + n).slice(-2); };
  // opened straight from disk: browsers block WebGL from reading the page's photos,
  // so photo effects fall back to plain images (the 3D models still load)
  var FILE = location.protocol === 'file:';
  var isReady = !motion, queue = [];
  function whenReady(fn) { if (isReady) fn(); else queue.push(fn); }
  function setReady() { isReady = true; queue.forEach(function (f) { f(); }); queue = []; }

  function splitWords(el) {
    if (el.classList.contains('is-split')) return;
    function proc(node) {
      if (node.nodeType === 3) {
        var frag = doc.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(function (p) {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(doc.createTextNode(' ')); return; }
          var w = doc.createElement('span'); w.className = 'w';
          var i = doc.createElement('span'); i.className = 'wi'; i.textContent = p;
          w.appendChild(i); frag.appendChild(w);
        });
        return frag;
      }
      if (node.nodeType === 1) {
        var c = node.cloneNode(false);
        [].slice.call(node.childNodes).forEach(function (ch) { c.appendChild(proc(ch)); });
        return c;
      }
      return node.cloneNode(true);
    }
    var out = doc.createDocumentFragment();
    [].slice.call(el.childNodes).forEach(function (n) { out.appendChild(proc(n)); });
    var lc = el.cloneNode(true); $$('br', lc).forEach(function (b) { b.replaceWith(' '); });
    el.setAttribute('aria-label', lc.textContent.replace(/\s+/g, ' ').trim());
    el.textContent = ''; el.appendChild(out);
    $$('.w', el).forEach(function (w) { w.setAttribute('aria-hidden', 'true'); });
    el.classList.add('is-split');
  }


  /* ------------------------------------------------------------------ *
   *  Menu
   * ------------------------------------------------------------------ */
  var menuBtn = $('.menu-btn'), menu = $('#menu');
  function setMenu(open) {
    if (!menuBtn) return;
    root.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (menu) menu.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (lenis) { if (open) lenis.stop(); else lenis.start(); }
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () { setMenu(!root.classList.contains('menu-open')); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); } });
    window.matchMedia('(min-width: 901px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });
  }

  var yr = $('[data-year-now]'); if (yr) yr.textContent = new Date().getFullYear();

  /* ------------------------------------------------------------------ *
   *  Header: on the home page it arrives once the picture menu has passed;
   *  everywhere it steps aside while reading down and returns on the way up
   * ------------------------------------------------------------------ */
  var header = $('.site-header'), topEl = $('.top');
  var lastY = 0;
  function onScroll(y) {
    if (!header) return;
    var dir = y > lastY ? 1 : -1;
    if (topEl) header.classList.toggle('is-in', y > topEl.offsetHeight * .8 || window.innerWidth <= 900);
    header.classList.toggle('is-line', y > 20);
    header.classList.toggle('is-up', dir > 0 && y > 420 && !root.classList.contains('menu-open'));
    lastY = y;
  }
  onScroll(window.scrollY || 0);
  if (!motion) window.addEventListener('scroll', function () { onScroll(window.scrollY); }, { passive: true });

  /* ------------------------------------------------------------------ *
   *  Filters: the AREA sentence dims pictures; the Norm index hides rows
   * ------------------------------------------------------------------ */
  $$('[data-filters]').forEach(function (box) {
    var btns = $$('[data-cat]', box), tilesEls = $$('.tile', box), items = $$('.ni[data-category]', box), empty = $('[data-empty]', box);
    var apply = function (cat) {
      tilesEls.forEach(function (t) { t.classList.toggle('is-off', cat !== 'all' && t.getAttribute('data-category') !== cat); });
      var shown = [];
      items.forEach(function (it) { var on = cat === 'all' || it.getAttribute('data-category') === cat; it.hidden = !on; if (on) shown.push(it); });
      if (empty) empty.hidden = shown.length > 0 || !items.length;
      // lay the rows that are left out in the same a-b-c-d rhythm again, so the first one is always a full row:
      // a staggered row lifted towards the one before it would otherwise slide up over the filter tabs
      shown.forEach(function (it, i) {
        it.classList.remove('ni--a', 'ni--b', 'ni--c', 'ni--d');
        it.classList.add('ni--' + 'abcd'.charAt(i % 4));
      });
      if (motion && shown.length) {
        G.fromTo(shown, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.1, stagger: .08, ease: 'expo.out', overwrite: true });
        ST.refresh();
      }
    };
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        apply(b.getAttribute('data-cat'));
      });
    });
  });

  /* ------------------------------------------------------------------ *
   *  Lightbox
   * ------------------------------------------------------------------ */
  var triggers = $$('[data-lb]');
  if (triggers.length) {
    var lb = doc.createElement('div');
    lb.className = 'lb';
    lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Image viewer');
    lb.innerHTML =
      '<div class="lb__top"><span class="lb__count" aria-live="polite"></span><button type="button" class="lb__close">Close</button></div>' +
      '<div class="lb__stage"><img alt=""></div>' +
      '<div class="lb__cap"><span class="lb__text"></span><div class="lb__nav">' +
      '<button type="button" class="lb__prev" aria-label="Previous image"><svg width="18" height="12" viewBox="0 0 18 12" fill="none" stroke="currentColor"><path d="M17 6H1M6 1L1 6l5 5"/></svg></button>' +
      '<button type="button" class="lb__next" aria-label="Next image"><svg width="18" height="12" viewBox="0 0 18 12" fill="none" stroke="currentColor"><path d="M1 6h16M12 1l5 5-5 5"/></svg></button></div></div>';
    doc.body.appendChild(lb);
    var lbImg = $('img', lb), lbCount = $('.lb__count', lb), lbText = $('.lb__text', lb);
    var idx = 0, opener = null;
    var load = function (i, animate) {
      idx = (i + triggers.length) % triggers.length;
      var t = triggers[idx];
      lbImg.src = t.getAttribute('data-lb');
      lbImg.alt = t.getAttribute('data-alt') || '';
      lbText.textContent = t.getAttribute('data-alt') || '';
      lbCount.textContent = 'Fig. ' + pad2(idx + 1) + ' / ' + pad2(triggers.length);
      if (motion && animate) G.fromTo(lbImg, { opacity: 0, scale: .97 }, { opacity: 1, scale: 1, duration: .7, ease: 'expo.out' });
    };
    var openLb = function (i) {
      opener = doc.activeElement; load(i, true);
      lb.classList.add('is-open');
      if (lenis) lenis.stop(); else root.style.overflow = 'hidden';
      if (motion) G.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: .4 });
      $('.lb__close', lb).focus();
    };
    var closeLb = function () {
      lb.classList.remove('is-open'); lbImg.removeAttribute('src');
      if (lenis) lenis.start(); else root.style.overflow = '';
      if (opener && opener.focus) opener.focus();
    };
    triggers.forEach(function (t, i) {
      t.addEventListener('click', function () { openLb(i); });
      if (t.tagName !== 'BUTTON') t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLb(i); } });
    });
    $('.lb__close', lb).addEventListener('click', closeLb);
    $('.lb__prev', lb).addEventListener('click', function () { load(idx - 1, true); });
    $('.lb__next', lb).addEventListener('click', function () { load(idx + 1, true); });
    lb.addEventListener('click', function (e) { if (e.target.classList.contains('lb__stage')) closeLb(); });
    doc.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowLeft') load(idx - 1, true);
      else if (e.key === 'ArrowRight') load(idx + 1, true);
      else if (e.key === 'Tab') {
        var f = $$('button', lb), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ------------------------------------------------------------------ *
   *  Share
   * ------------------------------------------------------------------ */
  var share = $('[data-share]');
  if (share) {
    var out = $('[data-share-out]');
    share.addEventListener('click', function () {
      if (navigator.share) navigator.share({ title: doc.title, url: location.href }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () {
        if (out) { out.textContent = 'Link copied'; setTimeout(function () { out.textContent = ''; }, 2400); }
      });
    });
  }

  /* ------------------------------------------------------------------ *
   *  Contact form
   * ------------------------------------------------------------------ */
  var form = doc.getElementById('contact-form');
  if (form) {
    var status = doc.getElementById('form-status'), formLoaded = Date.now();
    var submit = $('button[type="submit"]', form);
    var rules = {
      name: function (v) { return v.trim().length >= 2 ? '' : 'Please enter your name.'; },
      email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Please enter a valid email address.'; },
      message: function (v) { return v.trim().length >= 10 ? '' : 'Please tell us a little about your project (at least 10 characters).'; }
    };
    var check = function (name) {
      var field = form.elements[name], wrap = field.closest('.field');
      var msg = rules[name](field.value);
      wrap.classList.toggle('has-error', !!msg);
      $('.err', wrap).textContent = msg;
      field.setAttribute('aria-invalid', msg ? 'true' : 'false');
      return !msg;
    };
    Object.keys(rules).forEach(function (n) { form.elements[n].addEventListener('blur', function () { check(n); }); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.className = 'form-status'; status.textContent = '';
      var ok = true;
      Object.keys(rules).forEach(function (n) { if (!check(n)) ok = false; });
      if (!ok) { var bad = $('.has-error input, .has-error textarea', form); if (bad) bad.focus(); return; }
      var payload = {
        name: form.elements.name.value.trim(), email: form.elements.email.value.trim(),
        phone: form.elements.phone.value.trim(), projectType: form.elements.projectType.value,
        message: form.elements.message.value.trim(), website: form.elements.website.value,
        ms: Date.now() - formLoaded
      };
      var endpoint = (form.getAttribute('data-api') || '') + '/api/contact';
      var showMail = function (lead) {
        // No backend reachable (for example the static GitHub Pages copy): hand the message to the visitor's mail app.
        var to = form.getAttribute('data-mailto') || '';
        var href = 'mailto:' + to + '?subject=' + encodeURIComponent('Website enquiry: ' + (payload.projectType || 'General')) +
          '&body=' + encodeURIComponent(payload.message + '\n\n' + payload.name + (payload.phone ? '\n' + payload.phone : '') + '\n' + payload.email);
        status.className = 'form-status bad'; status.textContent = lead + ' ';
        var a = doc.createElement('a'); a.href = href; a.textContent = 'Send it from your email app instead';
        status.appendChild(a);
      };
      submit.disabled = true;
      var label = $('span', submit), original = label.textContent;
      label.textContent = 'Sending';
      fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { return { status: r.status, ok: r.ok, body: j }; }); })
        .then(function (res) {
          if (res.ok && res.body && res.body.ok) {
            status.className = 'form-status ok';
            status.textContent = res.body.delivered === false
              ? 'Thank you. Your message has been received and we will get back to you shortly.'
              : 'Thank you. Your message has been sent and we will get back to you shortly.';
            form.reset();
          } else if (res.body && res.body.error && res.status !== 404 && res.status !== 405) {
            status.className = 'form-status bad'; status.textContent = res.body.error;
          } else { showMail('The contact service is not available on this site.'); }
        })
        .catch(function () { showMail('We could not reach the server.'); })
        .then(function () { submit.disabled = false; label.textContent = original; });
    });
  }

  var yr = $('[data-year-now]'); if (yr) yr.textContent = new Date().getFullYear();


  /* ------------------------------------------------------------------ *
   *  Featured works: liquid image slider (WebGL) beside a black card
   * ------------------------------------------------------------------ */
  var fsApi = null;
  var fsEl = $('.fs');
  if (fsEl) {
    var fSlides = $$('.fs__slide', fsEl), fDots = $$('.fs__dots button', fsEl), fItems = $$('.fc__item');
    var fLink = $('[data-fs-link]'), fLink2 = $('[data-fs-link2]'), fCount = $('[data-fs-count]');
    var fCur = 0, fBusy = false, fTimer = null, fGL = null;
    var fSet = function (i) {
      fDots.forEach(function (d, k) { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      fItems.forEach(function (it, k) { it.classList.toggle('is-active', k === i); });
      var href = fSlides[i].getAttribute('data-href'), t = fSlides[i].getAttribute('data-title');
      [fLink, fLink2].forEach(function (a) { if (a) { a.setAttribute('href', href); a.setAttribute('data-tr', t); } });
      if (fLink) fLink.setAttribute('aria-label', 'Open ' + t);
      if (fCount) fCount.textContent = pad2(i + 1) + ' / ' + pad2(fSlides.length);
    };
    var fAuto = function () { if (!motion) return; clearTimeout(fTimer); fTimer = setTimeout(function () { fGo((fCur + 1) % fSlides.length); }, 6500); };
    var fGo = function (n) {
      if (fBusy || n === fCur) return;
      fBusy = true;
      var from = fSlides[fCur], to = fSlides[n];
      if (!fGL) fSet(n); else setTimeout(function () { fSet(n); }, 550);
      if (fGL) { fGL.go(n, 1.6).then(function () { from.classList.remove('is-active'); to.classList.add('is-active'); fCur = n; fBusy = false; fAuto(); }); return; }
      if (!motion) { from.classList.remove('is-active'); to.classList.add('is-active'); fCur = n; fBusy = false; return; }
      G.set(to, { zIndex: 2, opacity: 1, clipPath: 'inset(100% 0 0 0)' });
      G.timeline({ onComplete: function () {
        from.classList.remove('is-active'); G.set(from, { clearProps: 'all' }); G.set($('img', from), { clearProps: 'all' });
        to.classList.add('is-active'); G.set(to, { clearProps: 'zIndex,clipPath,opacity' }); fCur = n; fBusy = false; fAuto();
      } })
        .to(to, { clipPath: 'inset(0% 0 0 0)', duration: 1.3, ease: 'expo.inOut' }, 0)
        .fromTo($('img', to), { scale: 1.3 }, { scale: 1, duration: 1.8, ease: 'expo.out' }, 0)
        .to($('img', from), { yPercent: -8, duration: 1.3, ease: 'expo.inOut' }, 0);
    };
    fDots.forEach(function (d, k) { d.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fGo(k); }); });
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) clearTimeout(fTimer); else fAuto(); });
    fsApi = {
      start: function () {
        fAuto();
        if (!motion || FILE || !window.RKGL || !window.RKGL.hero) return;
        var startGL = function () {
          window.RKGL.hero($('.fs__slides', fsEl), fSlides.map(function (s) { return s.getAttribute('data-gl'); })).then(function (api) {
            if (!api) return; fGL = api; fsEl.classList.add('gl-on'); if (fCur) api.go(fCur, .01);
          }).catch(function () {});
        };
        if ('IntersectionObserver' in window) {
          var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { startGL(); io.disconnect(); } }, { rootMargin: '300px' });
          io.observe(fsEl);
        } else startGL();
      }
    };
  }

  /* ------------------------------------------------------------------ *
   *  WebGL widgets: 3D model viewers and the extruded studio mark
   * ------------------------------------------------------------------ */
  (function initWidgets() {
    var GL = window.RKGL;
    $$('[data-viewer], [data-viewer-single]').forEach(function (v) {
      var stage = $('.viewer__stage', v);
      if (!GL) { v.classList.add('no-gl'); return; }
      var model = v.getAttribute('data-viewer-single') || v.getAttribute('data-initial');
      var api = null, wire = false;
      var wireBtn = $('[data-wire]', v), tabs = $$('[data-model]', v);
      var start = function () {
        if (api) return;
        try { api = GL.viewer(stage, { model: model }); if (wire) api.setWire(true); }
        catch (e) { v.classList.add('no-gl'); }
      };
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { start(); io.disconnect(); } }, { rootMargin: '250px' });
        io.observe(stage);
      } else start();
      if (wireBtn) wireBtn.addEventListener('click', function () { wire = !wire; wireBtn.setAttribute('aria-pressed', wire ? 'true' : 'false'); if (api) api.setWire(wire); });
      tabs.forEach(function (t) {
        t.addEventListener('click', function () {
          tabs.forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
          model = t.getAttribute('data-model');
          if (api) api.show(model); else start();
          var tt = $('[data-vtitle]', v), nn = $('[data-vnote]', v), ll = $('[data-vlink]', v);
          if (tt) tt.textContent = t.getAttribute('data-title');
          if (nn) nn.textContent = t.getAttribute('data-note');
          if (ll) ll.setAttribute('href', t.getAttribute('data-href'));
          if (motion) G.fromTo([tt, nn], { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .7, stagger: .06, ease: 'expo.out' });
        });
      });
    });
    $$('[data-compare]').forEach(function (sec) {
      var stage = $('.lt__stage', sec), cv = $('.lt__canvas', sec);
      if (!GL || !GL.compare) { sec.classList.add('no-gl'); return; }
      var api = null, model = sec.getAttribute('data-compare');
      var start = function () {
        if (api) return;
        try {
          api = GL.compare(cv, { model: model, onSplit: function (x) { stage.style.setProperty('--split', (x * 100).toFixed(2) + '%'); } });
          sec.classList.add('gl-on');
        } catch (e) { sec.classList.add('no-gl'); }
      };
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { start(); io.disconnect(); } }, { rootMargin: '300px' });
        io.observe(stage);
      } else start();
      var tabs = $$('[data-model]', sec);
      tabs.forEach(function (t) {
        t.addEventListener('click', function () {
          tabs.forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
          model = t.getAttribute('data-model');
          if (api) api.show(model); else start();
          var tt = $('[data-vtitle]', sec), nn = $('[data-vnote]', sec), ll = $('[data-vlink]', sec);
          if (tt) tt.textContent = t.getAttribute('data-title');
          if (nn) nn.textContent = t.getAttribute('data-note');
          if (ll) ll.setAttribute('href', t.getAttribute('data-href'));
          if (motion) G.fromTo([tt, nn], { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .8, stagger: .06, ease: 'expo.out' });
        });
      });
    });
    if (GL && GL.mark && motion) $$('[data-mark]').forEach(function (m) {
      var go = function () { try { GL.mark(m, m.getAttribute('data-mark').split('|')); } catch (e) {} };
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { go(); io.disconnect(); } }, { rootMargin: '200px' });
        io.observe(m);
      } else go();
    });
  })();

  if (!motion) { if (fsApi) fsApi.start(); return; }

  /* ------------------------------------------------------------------ *
   *  Smooth scroll
   * ------------------------------------------------------------------ */
  lenis = new window.Lenis({ duration: 1.2, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); } });
  var velocity = 0;
  lenis.on('scroll', function (e) { ST.update(); velocity = e.velocity; onScroll(e.scroll); });
  G.ticker.add(function (t) { lenis.raf(t * 1000); });
  G.ticker.lagSmoothing(0);
  if (root.classList.contains('pre')) lenis.stop();

  /* ------------------------------------------------------------------ *
   *  Cursor: an ink point that opens into a labelled disc over pictures
   * ------------------------------------------------------------------ */
  var cursor = $('.cursor');
  if (cursor && root.classList.contains('has-cursor')) {
    var cLabel = $('.cursor__label', cursor), tx = -100, ty = -100, cx = -100, cy = -100, seen = false;
    window.addEventListener('mousemove', function (e) { tx = e.clientX; ty = e.clientY; if (!seen) { cx = tx; cy = ty; seen = true; cursor.classList.remove('is-hide'); } }, { passive: true });
    doc.addEventListener('mouseleave', function () { cursor.classList.add('is-hide'); });
    doc.addEventListener('mouseenter', function () { cursor.classList.remove('is-hide'); });
    window.addEventListener('mousedown', function () { cursor.classList.add('is-down'); });
    window.addEventListener('mouseup', function () { cursor.classList.remove('is-down'); });
    var cDot = $('.cursor__dot', cursor), cRing = $('.cursor__ring', cursor), dx = -100, dy = -100;
    G.ticker.add(function () {
      // the point is exact, the ring follows on a soft spring and stretches along its path
      dx += (tx - dx) * .5; dy += (ty - dy) * .5;
      var vx = tx - cx, vy = ty - cy;
      cx += vx * .15; cy += vy * .15;
      // the plain ring stretches along its path; the disc with its turning text keeps its perfect circle
      var sp = cursor.classList.contains('is-view') ? 0 : Math.min(Math.sqrt(vx * vx + vy * vy) / 220, .35), an = sp ? Math.atan2(vy, vx) * 180 / Math.PI : 0;
      cDot.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
      cRing.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) rotate(' + an.toFixed(1) + 'deg) scale(' + (1 + sp).toFixed(3) + ',' + (1 - sp * .5).toFixed(3) + ')';
      cLabel.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) translate(-50%,-50%)';
    });
    var setState = function (target) {
      var v = target && target.closest && target.closest('[data-cursor]');
      var link = !v && target && target.closest && !!target.closest('a, button, input, select, textarea, label, [role=button]');
      if (v) cLabel.textContent = v.getAttribute('data-cursor');
      cursor.classList.toggle('is-view', !!v);
      cursor.classList.toggle('is-link', link);
    };
    doc.addEventListener('mouseover', function (e) { setState(e.target); });
    lenis.on('scroll', function () { if (seen) setState(doc.elementFromPoint(tx, ty)); });
  }

  /* magnetic buttons */
  $$('[data-magnetic]').forEach(function (el) {
    el.addEventListener('mousemove', function (e) {
      var r = el.getBoundingClientRect();
      G.to(el, { x: (e.clientX - r.left - r.width / 2) * .3, y: (e.clientY - r.top - r.height / 2) * .3, duration: .5, ease: 'power3.out' });
    });
    el.addEventListener('mouseleave', function () { G.to(el, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1,.4)' }); });
  });

  /* ------------------------------------------------------------------ *
   *  WebGL image stage: the page's pictures drawn as planes that bend
   *  with scroll speed, ripple under the pointer and separate into colour
   * ------------------------------------------------------------------ */
  var stageOn = false;
  if (!FILE && window.RKGL && window.RKGL.stage && window.innerWidth > 900) {
    try {
      var stg = window.RKGL.stage({ images: $$('.gl-img > img'), previews: $$('[data-gl-preview]') });
      if (stg) { stageOn = true; root.classList.add('gl-stage-on'); }
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ *
   *  Model gallery: the section stays on screen while scrolling builds
   *  each project's maquette, then takes it apart for the next one
   * ------------------------------------------------------------------ */
  var scEl = $('[data-showcase]');
  if (scEl && window.RKGL && window.RKGL.showcase) {
    var scApi = null;
    try { scApi = window.RKGL.showcase($('.sc__stage', scEl)); } catch (e) { scApi = null; }
    if (scApi) {
      var scItems = $$('.sc__it', scEl), scN = scItems.length, scCur = -1;
      var scPhotos = $$('.sc__ph', scEl), scPhWrap = $('.sc__photos', scEl);
      var scIdx = $('[data-sc-i]', scEl), scBar = $('[data-sc-bar]', scEl), scTitle = $('.sc__title', scEl), scHint = $('.sc__hint', scEl);
      scEl.classList.add('gl-on');
      // crop marks close in when the model reaches the view that matches its image
      G.ticker.add(function () {
        if (scApi.matched) scEl.classList.toggle('is-matched', scApi.matched());
        if (scApi.index) scShow(scApi.index());              // captions and images follow the turntable
      });
      scEl.style.setProperty('--sc-n', scN);
      var scShow = function (i) {
        if (i === scCur) return;
        scItems.forEach(function (it, k) { it.classList.toggle('is-on', k === i); it.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
        scPhotos.forEach(function (ph, k) {
          var was = ph.classList.contains('is-on');
          ph.classList.toggle('is-on', k === i);
          ph.classList.toggle('is-out', was && k !== i);
        });
        if (scIdx) scIdx.textContent = pad2(i + 1);
        scCur = i;
      };
      var scUpdate = function () {
        var r = scEl.getBoundingClientRect(), vh = window.innerHeight;
        var lead = vh * .55, total = scEl.offsetHeight - vh + lead;
        var p = Math.min(1, Math.max(0, (lead - r.top) / total));
        // the turntable follows the pinned stretch only: 0 when the section locks in place, 1 when it lets go
        scApi.progress(Math.min(1, Math.max(0, -r.top / Math.max(1, scEl.offsetHeight - vh))));
        var f = p * scN;
        if (scBar) scBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
        var tf = Math.max(0, 1 - Math.max(0, f - .25) * 2.4);
        if (scPhWrap) scPhWrap.style.opacity = Math.min(1, (1 - tf) * 3).toFixed(3);     // the image arrives as the title leaves
        if (scTitle) { scTitle.style.opacity = tf.toFixed(3); scTitle.style.transform = 'translateY(' + ((1 - tf) * -40).toFixed(1) + 'px)'; }
        if (scHint) scHint.style.opacity = f < .4 ? 1 : .35;
      };
      lenis.on('scroll', scUpdate);
      window.addEventListener('resize', scUpdate);
      scUpdate();
    }
  }

  /* liquid type: footer wordmark and the closing title */
  whenReady(function () {
    if (!window.RKGL || !window.RKGL.liquid) return;
    $$('[data-liquid]').forEach(function (el) {
      if (el.closest('.bt')) {
        // the giant titles rise from below in the opening; take over once they have landed
        setTimeout(function () { try { window.RKGL.liquid(el); } catch (e) {} }, 2400);
        return;
      }
      // the closing title and footer wordmark: each word rises from below its line, then the liquid takes over
      splitWords(el);
      var words = $$('.wi', el);
      G.set(words, { yPercent: 118 });
      ST.create({ trigger: el, start: 'top 92%', once: true, onEnter: function () {
        G.to(words, { yPercent: 0, duration: 1.4, stagger: .08, ease: 'expo.out', onComplete: function () {
          try { window.RKGL.liquid(el); } catch (e) {}
        } });
      } });
    });
  });

  /* pointer-following preview for service rows when WebGL is not drawing it */
  var prevRows = stageOn ? [] : $$('[data-preview]');
  if (prevRows.length && root.classList.contains('has-cursor')) {
    var pv = doc.createElement('div'); pv.className = 'preview'; pv.setAttribute('aria-hidden', 'true'); doc.body.appendChild(pv);
    var pCache = {};
    var qx = G.quickTo(pv, 'x', { duration: .7, ease: 'power3' }), qy = G.quickTo(pv, 'y', { duration: .7, ease: 'power3' });
    prevRows.forEach(function (r) {
      var s = r.getAttribute('data-preview');
      r.addEventListener('mouseenter', function (e) {
        if (!pCache[s]) { var im = new Image(); im.src = s; im.alt = ''; pv.appendChild(im); pCache[s] = im; }
        $$('img', pv).forEach(function (i) { i.classList.toggle('is-on', i === pCache[s]); });
        G.set(pv, { x: e.clientX + 40, y: e.clientY - pv.offsetHeight / 2 });
        pv.classList.add('is-on');
      });
      r.addEventListener('mousemove', function (e) {
        qx(Math.min(e.clientX + 40, window.innerWidth - pv.offsetWidth - 20));
        qy(Math.max(90, Math.min(e.clientY - pv.offsetHeight / 2, window.innerHeight - pv.offsetHeight - 20)));
      });
      r.addEventListener('mouseleave', function () { pv.classList.remove('is-on'); });
    });
  }

  /* ------------------------------------------------------------------ *
   *  Page transitions: a white sheet rises with the destination's name
   * ------------------------------------------------------------------ */
  var curtain = $('.curtain'), curtainT = $('.curtain__t', curtain);
  doc.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    if (a.origin !== location.origin || !/^https?:/.test(a.protocol)) return;
    if (a.pathname === location.pathname) { if (a.hash) return; e.preventDefault(); return; }
    e.preventDefault();
    var title = a.getAttribute('data-tr') || (a.textContent || '').replace(/\s+/g, ' ').replace(/[←→]/g, '').trim() || 'RKAAYStudio';
    try { sessionStorage.setItem('rk-tr', title); } catch (er) {}
    setMenu(false);
    curtainT.textContent = title;
    G.set(curtain, { clearProps: 'all' });
    G.timeline({ onComplete: function () { location.href = a.href; } })
      .fromTo(curtain, { yPercent: 100 }, { yPercent: 0, duration: .85, ease: 'expo.inOut' }, 0)
      .fromTo(curtainT, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .7, ease: 'expo.out' }, .4);
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) { G.set(curtain, { clearProps: 'all' }); root.classList.remove('tr-in'); if (lenis) lenis.start(); }
  });

  /* ------------------------------------------------------------------ *
   *  Scroll-driven motion
   * ------------------------------------------------------------------ */
  function initScroll() {
    $$('[data-split]').forEach(function (el) {
      splitWords(el);
      var words = $$('.wi', el);
      G.set(words, { yPercent: 115 });
      ST.create({ trigger: el, start: 'top 90%', once: true, onEnter: function () {
        whenReady(function () { G.to(words, { yPercent: 0, duration: 1.3, stagger: .06, ease: 'expo.out' }); });
      } });
    });
    $$('[data-scrub]').forEach(function (el) {
      splitWords(el);
      G.fromTo($$('.wi', el), { opacity: .16 }, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 85%', end: 'bottom 55%', scrub: true } });
    });
    $$('.rv').forEach(function (el) {
      ST.create({ trigger: el, start: 'top 92%', once: true, onEnter: function () {
        whenReady(function () { G.to(el, { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out' }); });
      } });
    });

    /* the curated index: pictures settle in small groups */
    ST.batch('.tile', {
      start: 'top 94%', once: true,
      onEnter: function (els) { whenReady(function () { G.fromTo(els, { opacity: 0, y: 50, scale: .94 }, { opacity: 1, y: 0, scale: 1, duration: 1.3, stagger: .07, ease: 'expo.out', clearProps: 'transform,opacity' }); }); }
    });
    G.set('.tile', { opacity: 0 });

    /* giant title: the two words drift apart as it scrolls away */
    $$('.bt').forEach(function (bt) {
      if (!(window.RKGL && window.RKGL.liquid)) {           // with WebGL the liquid surface carries the motion
        G.to($('.bt__a', bt), { xPercent: -6, ease: 'none', scrollTrigger: { trigger: bt, start: 'top 20%', end: 'bottom top', scrub: true } });
        G.to($('.bt__b', bt), { xPercent: 6, ease: 'none', scrollTrigger: { trigger: bt, start: 'top 20%', end: 'bottom top', scrub: true } });
      }
      G.to($('.bt__dash', bt), { scaleX: .35, ease: 'none', scrollTrigger: { trigger: bt, start: 'top 20%', end: 'bottom top', scrub: true } });
    });

    /* picture menu: each image keeps its own pace while the page moves */
    if (window.innerWidth > 900) $$('.tn').forEach(function (tn, i) {
      G.to(tn, { y: [-30, -80, -14, -54][i % 4], ease: 'none', scrollTrigger: { trigger: '.top', start: 'top top', end: 'bottom top', scrub: true } });
    });

    /* wide and next-project pictures (DOM fallback; WebGL planes follow the box) */
    $$('.wide').forEach(function (box) {
      if (stageOn) return;
      var im = $('img', box); if (!im) return;
      G.fromTo(im, { yPercent: -6, scale: 1.12 }, { yPercent: 6, scale: 1.12, ease: 'none', scrollTrigger: { trigger: box, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* footer columns arrive one after another */
    var ftc = $$('.ft-grid > *');
    if (ftc.length) {
      G.set(ftc, { opacity: 0, y: 30 });
      ST.create({ trigger: '.ft-grid', start: 'top 92%', once: true, onEnter: function () { G.to(ftc, { opacity: 1, y: 0, duration: 1.3, stagger: .09, ease: 'expo.out' }); } });
    }

    /* elements that animate in CSS once they arrive (hairlines, image wipes) */
    $$('.ap__s, .tx, .ni, .dw__s').forEach(function (el) {
      ST.create({ trigger: el, start: 'top 88%', once: true, onEnter: function () { whenReady(function () { el.classList.add('is-in'); }); } });
    });

    /* numbers count up as they come into view (approach figures, project facts) */
    var counters = $$('[data-count]').concat($$('.ph__facts dd').filter(function (d) { return /^\d[\d,]*/.test(d.textContent.trim()); }));
    counters.forEach(function (el) {
      var txt = el.getAttribute('data-count') || el.textContent.trim();
      var mt = txt.match(/^(\d[\d,]*)(.*)$/s); if (!mt) return;
      var digits = mt[1], rest = mt[2], end = parseInt(digits.replace(/,/g, ''), 10), width = digits.replace(/,/g, '').length;
      var isYear = end > 1900 && end < 2100 && width === 4;
      var from = isYear ? end - 12 : 0, o = { v: from };
      var fmt = function (v) {
        var n = Math.round(v), s = String(n);
        if (!isYear && width > 1 && s.length < width && digits.indexOf(',') < 0) s = ('0000' + s).slice(-width);
        if (digits.indexOf(',') >= 0) s = n.toLocaleString('en-IN');
        return s + rest;
      };
      el.textContent = fmt(from);
      ST.create({ trigger: el, start: 'top 92%', once: true, onEnter: function () {
        whenReady(function () { G.to(o, { v: end, duration: 1.8, ease: 'expo.out', onUpdate: function () { el.textContent = fmt(o.v); } }); });
      } });
    });

    /* project pages */
    if ($('.ph')) {
      // reading progress along the top edge
      var rp = doc.createElement('div'); rp.className = 'rp'; rp.setAttribute('aria-hidden', 'true'); doc.body.appendChild(rp);
      G.to(rp, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: doc.body, start: 'top top', end: 'bottom bottom', scrub: .3 } });
      // the title drifts up and fades as the reader moves on
      G.to('.ph__t', { yPercent: -18, opacity: .25, ease: 'none', scrollTrigger: { trigger: '.ph', start: 'top top', end: 'bottom top', scrub: true } });
      // facts arrive one by one
      var facts = $$('.ph__facts > div');
      if (facts.length) G.fromTo(facts, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.1, stagger: .07, ease: 'expo.out', delay: .5 });
      // the hero opens like a window as it scrolls into place (when photos are drawn by WebGL the stage handles it)
      var hero = $('.phero');
      if (hero && !stageOn) {
        G.fromTo(hero, { clipPath: 'inset(9% 7% 9% 7%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: hero, start: 'top 95%', end: 'top 25%', scrub: true } });
        G.fromTo($('img', hero), { scale: 1.22 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: hero, start: 'top 95%', end: 'bottom top', scrub: true } });
      }
      // next project: the picture eases in
      var nxi = $('.nx__img');
      if (nxi && !stageOn) G.fromTo($('img', nxi), { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.nx', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    }

    /* service titles lean in with scroll speed */
    var svT = $$('.sv__t');
    if (svT.length) G.ticker.add(function () {
      var sk = Math.max(-4, Math.min(4, velocity * .12));
      svT.forEach(function (t) { t.style.setProperty('--sk', sk.toFixed(2) + 'deg'); });
    });
  }
  initScroll();

  /* ------------------------------------------------------------------ *
   *  Entrance
   * ------------------------------------------------------------------ */
  function playIntro() {
    setReady();
    var top = $('.top');
    if (top) {
      G.fromTo('.top__logo, .top__brand .br', { yPercent: 120, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.2, stagger: .08, ease: 'expo.out' });
      G.fromTo('.tn__l', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 1, stagger: .08, ease: 'expo.out', delay: .1 });
      G.fromTo('.tn__img', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.5, stagger: .1, ease: 'expo.inOut', delay: .05, clearProps: 'clipPath' });
      G.fromTo('.tn__img img', { scale: 1.35 }, { scale: 1, duration: 2, stagger: .1, ease: 'expo.out', delay: .05, clearProps: 'transform' });
    } else if (header) {
      G.fromTo(header, { yPercent: -100 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', clearProps: 'transform' });
    }
    var bt = $('.bt');
    if (bt && bt.getBoundingClientRect().top < window.innerHeight) {
      G.fromTo($$('.bt__a > span, .bt__b > span', bt), { yPercent: 105 }, { yPercent: 0, duration: 1.5, stagger: .1, ease: 'expo.out', delay: top ? .45 : .1 });
      G.fromTo($('.bt__dash', bt), { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: 'expo.inOut', delay: top ? .6 : .25 });
    } else if (bt) {
      G.set($$('.bt__a > span, .bt__b > span', bt), { yPercent: 105 }); G.set($('.bt__dash', bt), { scaleX: 0 });
      ST.create({ trigger: bt, start: 'top 85%', once: true, onEnter: function () {
        G.to($$('.bt__a > span, .bt__b > span', bt), { yPercent: 0, duration: 1.5, stagger: .1, ease: 'expo.out' });
        G.to($('.bt__dash', bt), { scaleX: 1, duration: 1.4, ease: 'expo.inOut', delay: .15 });
      } });
    }
    if (fsApi) fsApi.start();
  }

  var pre = $('.preloader');
  if (root.classList.contains('pre') && pre) {
    var cnt = $('.pl-count', pre), paths = $$('.pl-mark path', pre), o = { v: 0 };
    paths.forEach(function (p) { var l = p.getTotalLength(); G.set(p, { strokeDasharray: l, strokeDashoffset: l }); });
    try { sessionStorage.setItem('rk-pre', '1'); } catch (er) {}
    G.timeline({ onComplete: function () { root.classList.remove('pre'); G.set(pre, { clearProps: 'all' }); lenis.start(); } })
      .fromTo('.pl-top span, .pl-city', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .9, stagger: .08, ease: 'expo.out' }, 0)
      .to(paths, { strokeDashoffset: 0, duration: 1.8, stagger: .1, ease: 'power2.inOut' }, .1)
      .to(o, { v: 100, duration: 2.1, ease: 'power2.inOut', onUpdate: function () { cnt.textContent = ('00' + Math.round(o.v)).slice(-3); } }, .1)
      .to('.pl-line i', { scaleX: 1, duration: 2.1, ease: 'power2.inOut' }, .1)
      .to(paths, { fill: '#0c0c0c', duration: .5 }, 1.9)
      .to('.pl-top, .pl-mid, .pl-bot, .pl-line', { opacity: 0, y: -20, duration: .6, stagger: .04, ease: 'power3.in' }, 2.35)
      .to(pre, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, 2.7)
      .add(playIntro, 3.0);
  } else if (root.classList.contains('tr-in') && curtain) {
    var t = ''; try { t = sessionStorage.getItem('rk-tr') || ''; sessionStorage.removeItem('rk-tr'); } catch (er) {}
    curtainT.textContent = t;
    G.timeline({ onComplete: function () { root.classList.remove('tr-in'); G.set(curtain, { clearProps: 'all' }); G.set(curtainT, { clearProps: 'all' }); } })
      .to(curtainT, { yPercent: -40, opacity: 0, duration: .5, ease: 'power2.in' }, .1)
      .fromTo(curtain, { yPercent: 0 }, { yPercent: -100, duration: 1, ease: 'expo.inOut' }, .3)
      .add(playIntro, .75);
  } else {
    playIntro();
  }

  window.addEventListener('load', function () { ST.refresh(); });
})();
