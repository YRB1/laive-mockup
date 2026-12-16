/* Laivestyle — store engine. Site by YRB Nova.
   Products come from the Google Sheet in js/config.js (or products.json if none is set).
   Buy now asks /api/checkout for a Stripe Checkout page. */
(function () {
  'use strict';
  var C = window.LAIV_CONFIG || {};
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); };
  var gbp = function (n) { return '£' + Number(n).toFixed(2); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LOGO = 'assets/img/logo/';

  var I = {
    search: '<svg class="icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    menu: '<svg class="icon" viewBox="0 0 24 24"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
    close: '<svg class="icon" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    ig: '<svg class="icon" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></svg>',
    tt: '<svg class="icon" viewBox="0 0 24 24"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 3 2.5 5 5.5 5.2"/></svg>',
    mail: '<svg class="icon" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>'
  };

  /* ---------------- products ---------------- */
  function parseCSV(text) {
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += ch;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    var head = (rows.shift() || []).map(function (h) { return h.trim().toLowerCase().replace(/\s+/g, '_'); });
    return rows.filter(function (r) { return r.join('').trim(); }).map(function (r) { var o = {}; head.forEach(function (h, j) { o[h] = (r[j] || '').trim(); }); return o; });
  }
  var list = function (v, sep) { return String(v || '').split(sep || ',').map(function (x) { return x.trim(); }).filter(Boolean); };
  function img(u) {
    var m = String(u).match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*id=)([\w-]+)/);
    return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1600' : u;
  }
  var slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  function normalise(r) {
    var name = r.name || 'Untitled';
    return {
      id: r.id || slug(name + (r.colour ? ' ' + r.colour : '')),
      name: name, colour: r.colour || '', hex: r.colour_hex || '#888',
      price: parseFloat(String(r.price).replace(/[£,]/g, '')) || 0,
      cat: r.category || 'Other', badge: r.badge || '',
      sizes: list(r.sizes).length ? list(r.sizes) : ['One size'], low: list(r.low_stock),
      imgs: list(r.images).map(img), desc: r.description || '', details: list(r.details, '|'),
      link: r.stripe_link || '', active: !/^(no|false|0|hidden)$/i.test(r.active || 'yes')
    };
  }
  function load() {
    var url = C.productsCsvUrl;
    var sheet = url ? Promise.race([
      fetch(url + (url.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(parseCSV),
      new Promise(function (_, no) { setTimeout(no, 3000); })   /* sheet slow? fall back to products.json */
    ]) : Promise.reject(0);
    return sheet.catch(function () { return fetch('products.json').then(function (r) { return r.json(); }); })
      .then(function (rows) { return rows.map(normalise).filter(function (p) { return p.active && p.imgs.length; }); })
      .catch(function () { return []; });
  }
  var L = window.LAIV = { CAT: [], byId: {}, gbp: gbp, esc: esc, I: I, $: $, $$: $$ };

  /* ---------------- header / footer / overlays ---------------- */
  var page = document.body.getAttribute('data-page') || '';
  var CATS = [];
  var lockup = '<img class="logo__icon" src="' + LOGO + 'icon.svg" alt=""><img class="logo__word" src="' + LOGO + 'wordmark.svg" alt="Laivestyle">';
  function header() {
    return '<div class="announce" aria-live="polite">' + (C.announcements || ['Everything under the light']).map(function (t, i) { return '<p' + (i ? '' : ' class="on"') + '>' + esc(t) + '</p>'; }).join('') + '</div>' +
      '<header class="header' + (page === 'home' ? ' over' : '') + '" id="hdr"><div class="wrap header__in">' +
      '<div style="display:flex;align-items:center;gap:8px"><button class="tool burger" data-open="mnav" aria-label="Menu">' + I.menu + '</button>' +
      '<nav class="nav" aria-label="Main"><a href="shop.html">Shop all</a><span data-navcats style="display:contents"></span></nav></div>' +
      '<a class="logo" href="index.html" aria-label="Laivestyle home">' + lockup + '</a>' +
      '<div class="tools"><button class="tool" data-open="search" aria-label="Search">' + I.search + '</button>' +
      (C.instagram ? '<a class="tool" href="' + esc(C.instagram) + '" target="_blank" rel="noopener" aria-label="Instagram">' + I.ig + '</a>' : '') + '</div></div></header>';
  }
  function footer() {
    return '<footer class="footer wrap" id="info"><div class="footer__cols">' +
      '<div><img src="' + LOGO + 'laivestyle.svg" alt="Laivestyle" style="height:96px;width:auto"><p class="muted" style="max-width:280px;margin:14px 0 0">Everything under the light.</p>' +
      '<div class="socials">' + (C.instagram ? '<a href="' + esc(C.instagram) + '" target="_blank" rel="noopener" aria-label="Instagram">' + I.ig + '</a>' : '') +
      (C.tiktok ? '<a href="' + esc(C.tiktok) + '" target="_blank" rel="noopener" aria-label="TikTok">' + I.tt + '</a>' : '') +
      (C.email ? '<a href="mailto:' + esc(C.email) + '" aria-label="Email">' + I.mail + '</a>' : '') + '</div></div>' +
      '<div><h5>Shop</h5><a href="shop.html">Shop all</a><span data-footcats style="display:contents"></span></div>' +
      '<div id="delivery"><h5>Delivery</h5><p class="muted" style="margin:0;max-width:240px">' + esc(C.delivery || '') + '</p></div>' +
      '<div id="returns"><h5>Returns</h5><p class="muted" style="margin:0;max-width:240px">' + esc(C.returns || '') + '</p></div>' +
      '<div id="contact"><h5>Contact</h5>' + (C.email ? '<a href="mailto:' + esc(C.email) + '">' + esc(C.email) + '</a>' : '') +
      (C.instagram ? '<a href="' + esc(C.instagram) + '" target="_blank" rel="noopener">Instagram</a>' : '') + '<a href="#" data-open="sizeguide">Size guide</a></div></div>' +
      '<div style="margin-top:40px"><div class="pay" aria-label="Payment methods"><span>VISA</span><span>Mastercard</span><span>AMEX</span><span>Apple Pay</span><span>Google Pay</span></div></div>' +
      '<div class="footer__bot"><span>© ' + new Date().getFullYear() + ' Laivestyle. Secure checkout by Stripe.</span><span>Site by <a class="credit link" href="https://yrbnova.com" target="_blank" rel="noopener">YRB Nova</a></span></div></footer>';
  }
  function sizeTable() {
    var rows = [['XS', 50, 66, 20], ['S', 53, 69, 21], ['M', 56, 72, 22], ['L', 59, 74, 23], ['XL', 62, 76, 24], ['XXL', 65, 78, 25]];
    return '<table><thead><tr><th>Size</th><th>Chest (½)</th><th>Length</th><th>Sleeve</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + r.join('</td><td>') + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function overlays() {
    return '<div class="shade" data-close></div>' +
      '<div class="mnav" id="mnav" aria-label="Menu" data-lenis-prevent><div class="mnav__top"><img src="' + LOGO + 'wordmark.svg" alt="" style="height:24px"><button class="tool" data-close aria-label="Close">' + I.close + '</button></div>' +
      '<a class="big" href="index.html">Home</a><a class="big" href="shop.html">Shop all</a><div class="cats" data-mcats></div>' +
      '<div class="small"><a href="#delivery" data-close>Delivery</a><a href="#returns" data-close>Returns</a><a href="#contact" data-close>Contact</a>' + (C.instagram ? '<a href="' + esc(C.instagram) + '">Instagram</a>' : '') + '</div></div>' +
      '<div class="search" id="search" role="dialog" aria-label="Search" data-lenis-prevent><div class="wrap"><div class="search__bar">' + I.search +
      '<label class="sr" for="q">Search</label><input id="q" type="search" placeholder="Search Laivestyle" autocomplete="off"><button class="tool" data-close aria-label="Close search">' + I.close + '</button></div><div data-sres></div></div></div>' +
      '<div class="modal" id="sizeguide" role="dialog" aria-label="Size guide"><div class="modal__box" data-lenis-prevent><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h3 class="display h3" style="font-size:22px">Size guide</h3><button class="tool" data-close aria-label="Close">' + I.close + '</button></div>' +
      sizeTable() + '<p style="font-size:12px;margin:14px 0 0;color:#6b6b6b">Measurements in cm, garment laid flat.</p></div></div>';
  }
  var hSlot = $('[data-header]'); if (hSlot) hSlot.outerHTML = header();
  var fSlot = $('[data-footer]'); if (fSlot) fSlot.outerHTML = footer();
  document.body.insertAdjacentHTML('beforeend', overlays());

  var ann = $$('.announce p'), ai = 0;
  if (ann.length > 1) setInterval(function () { ann[ai].classList.remove('on'); ai = (ai + 1) % ann.length; ann[ai].classList.add('on'); }, 4000);

  var hdr = $('#hdr');
  if (hdr && hdr.classList.contains('over')) {
    var onS = function () { hdr.classList.toggle('solid', window.scrollY > 30); };
    window.addEventListener('scroll', onS, { passive: true }); onS();
  }

  /* ---------------- overlays ---------------- */
  var shade = $('.shade');
  function open(id) {
    close(); var el = document.getElementById(id); if (!el) return;
    if (L.lenis) L.lenis.stop();
    el.classList.add(id === 'mnav' ? 'open' : 'on');
    if (id !== 'sizeguide') shade.classList.add('on');
    document.body.classList.add('lock');
    if (id === 'search') setTimeout(function () { $('#q').focus(); renderSearch($('#q').value); }, 50);
  }
  function close() {
    $$('.search.on,.modal.on').forEach(function (e) { e.classList.remove('on'); });
    $$('.mnav.open').forEach(function (e) { e.classList.remove('open'); });
    shade.classList.remove('on'); document.body.classList.remove('lock');
    if (L.lenis && !document.querySelector('.intro:not(.gone)')) L.lenis.start();
  }
  L.open = open; L.close = close;
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); open(o.getAttribute('data-open')); return; }
    if (e.target.closest('[data-close]') || e.target.classList.contains('modal')) close();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  /* ---------------- product card ---------------- */
  function siblings(p) { return L.CAT.filter(function (q) { return q.name === p.name; }); }
  L.siblings = siblings;
  L.card = function (p) {
    var sib = siblings(p), href = 'product.html?p=' + encodeURIComponent(p.id);
    return '<article class="card" data-id="' + esc(p.id) + '"><a class="card__media" href="' + href + '">' +
      (p.badge ? '<span class="badge' + (/limited|sold/i.test(p.badge) ? ' badge--pink' : '') + '">' + esc(p.badge) + '</span>' : '') +
      '<img src="' + esc(p.imgs[0]) + '" alt="' + esc(p.name + (p.colour ? ' — ' + p.colour : '')) + '" loading="lazy">' +
      (p.imgs[1] ? '<img class="alt" src="' + esc(p.imgs[1]) + '" alt="" loading="lazy">' : '') + '</a>' +
      '<div class="card__info"><div><a class="card__name" href="' + href + '">' + esc(p.name) + '</a><div class="card__sub">' + esc(p.colour) + '</div>' +
      (sib.length > 1 ? '<div class="dots">' + sib.map(function (q) { return '<i style="background:' + esc(q.hex) + '" title="' + esc(q.colour) + '"></i>'; }).join('') + '</div>' : '') +
      '</div><div class="card__price">' + gbp(p.price) + '</div></div></article>';
  };

  /* ---------------- search ---------------- */
  function renderSearch(q) {
    var box = $('[data-sres]'); q = (q || '').trim().toLowerCase();
    if (!q) { box.innerHTML = '<div class="search__hint"><span class="label muted" style="width:100%">Categories</span>' + CATS.map(function (t) { return '<button data-term="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>'; return; }
    var res = L.CAT.filter(function (p) { return (p.name + ' ' + p.colour + ' ' + p.cat).toLowerCase().indexOf(q) > -1; });
    box.innerHTML = res.length ? '<div class="search__res">' + res.map(L.card).join('') + '</div>' : '<p class="muted" style="padding:20px 0 28px">No results for “' + esc(q) + '”.</p>';
  }
  document.addEventListener('input', function (e) { if (e.target.id === 'q') renderSearch(e.target.value); });
  document.addEventListener('click', function (e) { var t = e.target.closest('[data-term]'); if (t) { $('#q').value = t.getAttribute('data-term'); renderSearch($('#q').value); } });

  /* ---------------- sliders ---------------- */
  L.slider = function (root) {
    var track = $('.slider', root), prev = $('[data-prev]', root), next = $('[data-next]', root), bar = $('.progress i', root);
    if (!track) return;
    var step = function () { var c = track.children[0]; return c ? c.getBoundingClientRect().width + 14 : 300; };
    var upd = function () {
      var max = track.scrollWidth - track.clientWidth;
      if (prev) prev.disabled = track.scrollLeft < 4; if (next) next.disabled = track.scrollLeft > max - 4;
      if (bar) { var w = track.clientWidth / Math.max(1, track.scrollWidth) * 100; bar.style.width = w + '%'; bar.style.left = (max > 0 ? track.scrollLeft / max * (100 - w) : 0) + '%'; }
    };
    if (prev) prev.addEventListener('click', function () { track.scrollBy({ left: -step() * 2, behavior: 'smooth' }); });
    if (next) next.addEventListener('click', function () { track.scrollBy({ left: step() * 2, behavior: 'smooth' }); });
    track.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); upd();
    if (root.hasAttribute('data-auto') && !reduce) {
      var hold = 0, visible = false, hit = function () { hold = Date.now() + 7000; };
      ['pointerdown', 'touchstart', 'wheel', 'mouseenter'].forEach(function (ev) { track.addEventListener(ev, hit, { passive: true }); });
      [prev, next].forEach(function (b) { if (b) b.addEventListener('click', hit); });
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(track); else visible = true;
      setInterval(function () {
        if (!visible || Date.now() < hold || document.hidden) return;
        var max = track.scrollWidth - track.clientWidth;
        if (track.scrollLeft >= max - 4) track.scrollTo({ left: 0, behavior: 'smooth' }); else track.scrollBy({ left: step(), behavior: 'smooth' });
      }, 3200);
    }
  };

  /* ---------------- scroll reveal ---------------- */
  var io = 'IntersectionObserver' in window && !reduce ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 }) : null;
  L.reveal = function (root) {
    if (!io) return;
    $$('.sec-head, .card, .tile, .post, .trust > div, .mapwrap > *, .marks > *, .news > *, .footer__cols > div, .page-head', root).forEach(function (el) {
      if (el.classList.contains('rv') || el.closest('.search,.mnav,.modal,.intro')) return;
      var sib = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty('--d', Math.min(sib, 6) * 70 + 'ms'); el.classList.add('rv'); io.observe(el);
    });
  };

  /* ---------------- hero film (img-mp4 on Apple so it plays in Low Power Mode) ---------------- */
  var hm = $('[data-hero-media]');
  if (hm) {
    var apple = /Apple/.test(navigator.vendor || '');
    /* one vertical film everywhere: full-bleed on phones, a framed panel on desktop */
    [['v-all', 'assets/media/hero-9x16.mp4']].forEach(function (f) {
      var el;
      if (apple) { el = document.createElement('img'); el.alt = ''; }
      else { el = document.createElement('video'); el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true; ['muted', 'playsinline', 'autoplay', 'loop'].forEach(function (a) { el.setAttribute(a, ''); }); el.preload = 'auto'; }
      el.className = 'hero__film ' + f[0]; el.setAttribute('aria-label', 'Laivestyle campaign film');
      el.addEventListener(apple ? 'load' : 'playing', function () { el.classList.add('on'); });
      el.addEventListener('error', function () { el.remove(); });
      el.src = f[1]; hm.appendChild(el);
      if (!apple) { var pp = el.play(); if (pp && pp.catch) pp.catch(function () {}); }
    });
    if (!apple) {
      var kick = function () { $$('video.hero__film').forEach(function (v) { if (v.paused) { var q = v.play(); if (q && q.catch) q.catch(function () {}); } }); };
      ['touchstart', 'pointerdown', 'scroll', 'keydown'].forEach(function (ev) { window.addEventListener(ev, kick, { passive: true, once: true }); });
      document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
    }
    var hb = $('.hero__bar i'), t0 = Date.now();
    if (hb) setInterval(function () { var v = $$('.hero__media video').filter(function (x) { return x.offsetParent; })[0]; if (v && v.duration) hb.style.width = (v.currentTime / v.duration * 100) + '%'; else { var D = 15200; hb.style.width = ((Date.now() - t0) % D) / D * 100 + '%'; } }, 120);
  }

  /* ---------------- intro (home only; the only place with sound) ---------------- */
  var enterSite = function () { document.body.classList.add('entered'); };
  var intro = $('#intro');
  if (!intro) enterSite();
  else {
    var music = $('#introMusic'), done = false, seen = false;
    try { seen = sessionStorage.getItem('laiv-in'); } catch (e) {}
    var fadeOut = function () { if (!music || music.paused) return; var v = music.volume, t = setInterval(function () { v -= 0.04; if (v <= 0) { clearInterval(t); music.pause(); } else music.volume = v; }, 70); };
    var finish = function () { if (done) return; done = true; intro.classList.add('gone'); document.body.classList.remove('lock'); try { sessionStorage.setItem('laiv-in', '1'); } catch (e) {} setTimeout(enterSite, 150); setTimeout(fadeOut, 1200); };
    if (seen) { intro.classList.add('gone'); enterSite(); }
    else {
      document.body.classList.add('lock');
      var pct = $('[data-pct]', intro), bar = $('.intro__load b', intro), start = Date.now();
      var tick = function () { var k = Math.min(1, (Date.now() - start) / 2300), e = 1 - Math.pow(1 - k, 3); pct.textContent = String(Math.round(e * 100)).padStart(3, '0'); bar.style.width = e * 100 + '%'; if (k < 1) requestAnimationFrame(tick); else intro.classList.add('ready'); };
      requestAnimationFrame(tick);
      $$('[data-enter]', intro).forEach(function (b) {
        b.addEventListener('click', function () {
          if (b.getAttribute('data-enter') === 'sound' && music) { music.volume = 0.9; var p = music.play(); if (p && p.catch) p.catch(function () {}); }
          intro.classList.add('playing'); setTimeout(function () { intro.classList.add('flash'); }, 2500); setTimeout(finish, 3300);
        });
      });
    }
  }

  /* ---------------- drop countdown ---------------- */
  var cd = $('[data-count]');
  if (cd) {
    var target = Date.parse(C.dropDate || ''), pad = function (n) { return String(n).padStart(2, '0'); };
    if (!target || target <= Date.now()) cd.style.display = 'none';
    else {
      var t = function () { var d = target - Date.now(); if (d <= 0) { cd.style.display = 'none'; return; } $('[data-d]', cd).textContent = pad(Math.floor(d / 864e5)); $('[data-h]', cd).textContent = pad(Math.floor(d / 36e5) % 24); $('[data-m]', cd).textContent = pad(Math.floor(d / 6e4) % 60); $('[data-s]', cd).textContent = pad(Math.floor(d / 1e3) % 60); };
      t(); setInterval(t, 1000);
    }
  }

  /* ---------------- email sign-up (free: FormSubmit emails each sign-up to the shop) ---------------- */
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('[data-news]'); if (!f) return;
    e.preventDefault();
    var email = $('input[type=email]', f).value, msg = $('[data-news-msg]', f.parentNode), btn = $('button', f);
    btn.disabled = true;
    var ok = function () { f.reset(); if (msg) msg.textContent = 'You’re on the list. Watch your inbox for the next drop.'; btn.disabled = false; };
    if (!C.email) return ok();
    fetch('https://formsubmit.co/ajax/' + encodeURIComponent(C.email), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ email: email, _subject: 'New Laivestyle sign-up', _template: 'table' }) })
      .then(ok, function () { if (msg) msg.textContent = 'Couldn’t sign you up just now. Try again in a minute.'; btn.disabled = false; });
  });

  /* ---------------- smooth scroll (Lenis, desktop wheel only; phones keep native) ---------------- */
  if (window.Lenis && !reduce) {
    L.lenis = new window.Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
    var raf = function (t) { L.lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    if (intro && !intro.classList.contains('gone')) {
      L.lenis.stop();
      new MutationObserver(function () { if (intro.classList.contains('gone')) L.lenis.start(); }).observe(intro, { attributes: true, attributeFilter: ['class'] });
    }
  }
  /* smooth in-page anchors */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'); if (!a || a.hasAttribute('data-open')) return;
    var id = a.getAttribute('href'); if (id.length < 2) return;
    var t = document.querySelector(id); if (!t) return;
    e.preventDefault();
    if (L.lenis) L.lenis.scrollTo(t, { offset: -72 }); else t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });

  /* ---------------- page transitions ---------------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.hash)) return;
    e.preventDefault(); document.body.classList.add('leaving');
    setTimeout(function () { location.href = u.href; }, reduce ? 0 : 260);
  });
  window.addEventListener('pageshow', function () { document.body.classList.remove('leaving'); });

  /* ---------------- gentle parallax ---------------- */
  if (!reduce) {
    var par = function () {
      var vh = window.innerHeight;
      $$('.tile img, .post img').forEach(function (im) {
        var r = im.parentNode.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return;
        var k = (r.top + r.height / 2 - vh / 2) / vh;
        im.style.setProperty('--py', (k * -38).toFixed(1) + 'px');
      });
      var hc = $('.hero__in');
      if (hc) { var y = Math.min(window.scrollY, vh); hc.style.transform = 'translate3d(0,' + (y * 0.25).toFixed(1) + 'px,0)'; hc.style.opacity = String(Math.max(0, 1 - y / (vh * 0.75))); }
      ticking = false;
    };
    var ticking = false, req = function () { if (!ticking) { ticking = true; requestAnimationFrame(par); } };
    window.addEventListener('scroll', req, { passive: true }); window.addEventListener('resize', req); req();
    L.parallax = req;
  }

  /* ---------------- load products, then each page renders ---------------- */
  L.ready = load().then(function (cat) {
    L.CAT = cat; cat.forEach(function (p) { L.byId[p.id] = p; });
    CATS = cat.reduce(function (a, p) { if (a.indexOf(p.cat) < 0) a.push(p.cat); return a; }, []);
    L.CATS = CATS;
    var links = function (cls) { return CATS.map(function (c) { return '<a ' + (cls ? 'class="' + cls + '" style="height:44px" ' : '') + 'href="shop.html?c=' + encodeURIComponent(c) + '">' + esc(c) + '</a>'; }).join(''); };
    var n = $('[data-navcats]'); if (n) n.innerHTML = links();
    var f = $('[data-footcats]'); if (f) f.innerHTML = links();
    var m = $('[data-mcats]'); if (m) m.innerHTML = links('btn btn--line');
    return cat;
  });
  L.ready.then(function () { setTimeout(function () { L.reveal(document); }, 0); });
})();
