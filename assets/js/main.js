// IT Verse Solutions — GSAP animations & interactions
(function () {
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Navbar: mobile toggle + shadow on scroll */
  var toggle = document.querySelector('.nav-toggle');
  var links = document.querySelector('.nav-links');
  if (toggle && links) toggle.addEventListener('click', function () { links.classList.toggle('open'); });
  var nav = document.querySelector('.navbar');
  window.addEventListener('scroll', function () {
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 24);
  }, { passive: true });

  /* Animated counters (works with or without GSAP) */
  function runCounter(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    var decimals = (el.getAttribute('data-count').split('.')[1] || '').length;
    var suffix = el.getAttribute('data-suffix') || '';
    if (reduced) { el.textContent = target.toFixed(decimals) + suffix; return; }
    var start = null, dur = 1900;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(decimals) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var counters = document.querySelectorAll('[data-count]');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { runCounter(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.4 });
    counters.forEach(function (c) { io.observe(c); });
  } else { counters.forEach(runCounter); }

  /* Product detail modal */
  var backdrop = document.getElementById('productModal');
  if (backdrop) {
    var box = backdrop.querySelector('.modal-box');
    document.querySelectorAll('[data-product]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tpl = document.getElementById('tpl-' + btn.getAttribute('data-product'));
        if (!tpl) return;
        box.innerHTML = '<button class="modal-close" aria-label="Close">✕</button>' + tpl.innerHTML;
        backdrop.classList.add('open');
        document.body.style.overflow = 'hidden';
        box.querySelector('.modal-close').addEventListener('click', closeModal);
        if (window.gsap && !reduced) {
          gsap.from(box.querySelectorAll('.modal-anim'), { y: 26, opacity: 0, stagger: 0.09, duration: 0.55, ease: 'power3.out' });
        }
      });
    });
    function closeModal() { backdrop.classList.remove('open'); document.body.style.overflow = ''; }
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
  }

  /* Card tilt (desktop pointers only) */
  if (!reduced && window.matchMedia('(pointer:fine)').matches) {
    document.querySelectorAll('.tilt').forEach(function (card) {
      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = 'translateY(-8px) perspective(800px) rotateX(' + (-y * 6) + 'deg) rotateY(' + (x * 6) + 'deg)';
      });
      card.addEventListener('mouseleave', function () { card.style.transform = ''; });
    });
  }

  /* GSAP animations — gsap.from so content stays visible if CDN fails */
  if (!window.gsap || reduced) return;
  gsap.registerPlugin(ScrollTrigger);

  // Hero entrance timeline
  var tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.from('.hero-badge', { y: 26, opacity: 0, duration: 0.6 })
    .from('.hero h1', { y: 44, opacity: 0, duration: 0.85 }, '-=0.35')
    .from('.hero p.lead', { y: 34, opacity: 0, duration: 0.7 }, '-=0.5')
    .from('.hero-btns .btn', { y: 26, opacity: 0, stagger: 0.13, duration: 0.55 }, '-=0.4')
    .from('.hero-trust > div', { y: 22, opacity: 0, stagger: 0.11, duration: 0.5 }, '-=0.35')
    .from('.dash', { y: 70, opacity: 0, rotate: 2, duration: 1 }, '-=0.9')
    .from('.phone', { y: 80, opacity: 0, rotate: 10, duration: 0.9 }, '-=0.65')
    .from('.chip', { scale: 0, opacity: 0, stagger: 0.14, duration: 0.55, ease: 'back.out(2.2)' }, '-=0.55');

  // Floating hero elements (continuous)
  gsap.utils.toArray('.chip').forEach(function (chip, i) {
    gsap.to(chip, { y: i % 2 ? 13 : -13, duration: 2.2 + i * 0.35, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  });
  gsap.to('.phone', { y: -14, rotate: 2.5, duration: 3, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  gsap.to('.dash', { y: -9, duration: 3.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });

  // Parallax blobs/rings on scroll
  gsap.utils.toArray('.parallax').forEach(function (el) {
    gsap.to(el, {
      y: parseFloat(el.getAttribute('data-parallax') || -70), ease: 'none',
      scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: 1 }
    });
  });

  /* Scroll reveals — IntersectionObserver driven.
     Elements are NEVER hidden up-front (no immediateRender opacity:0),
     so content can never stay invisible if a trigger misfires. */
  var revealTargets = [];
  document.querySelectorAll('.sec-head > *, .page-hero .wrap > *, .grid > *, .stats-band > *, .reveal').forEach(function (el) {
    if (revealTargets.indexOf(el) === -1) revealTargets.push(el);
  });
  function showEl(el, delay) {
    if (el.dataset.revealed) return;
    el.dataset.revealed = '1';
    gsap.fromTo(el,
      { y: 42, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.85, delay: delay || 0, ease: 'power3.out',
        immediateRender: false, overwrite: 'auto',
        onComplete: function () { gsap.set(el, { clearProps: 'opacity,transform' }); } });
  }
  if ('IntersectionObserver' in window) {
    var revealIO = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (e) { return e.isIntersecting; });
      batch.forEach(function (e, i) {
        revealIO.unobserve(e.target);
        showEl(e.target, Math.min(i * 0.09, 0.45));
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -6% 0px' });
    revealTargets.forEach(function (el) { revealIO.observe(el); });
  } else {
    revealTargets.forEach(function (el) { showEl(el, 0); });
  }

  /* Safety net: nothing may stay hidden, whatever happens above. */
  function forceVisible() {
    document.querySelectorAll('.sec-head > *, .page-hero .wrap > *, .grid > *, .stats-band > *, .reveal, .hero-badge, .hero h1, .hero p.lead, .hero-btns .btn, .hero-trust > div').forEach(function (el) {
      var cs = window.getComputedStyle(el);
      var r = el.getBoundingClientRect();
      var inView = r.bottom > 0 && r.top < window.innerHeight;
      if (inView && parseFloat(cs.opacity) < 0.99) {
        gsap.killTweensOf(el);
        el.style.opacity = '1';
        el.style.transform = 'none';
        el.dataset.revealed = '1';
      }
    });
  }
  window.addEventListener('load', function () {
    if (window.ScrollTrigger) ScrollTrigger.refresh();
    setTimeout(forceVisible, 600);
  });
  setTimeout(forceVisible, 2500);
  setTimeout(forceVisible, 5000);
})();

/* ===== Google reviews slider (random order each visit, autoplay) =====
   NOTE: To show LIVE Google reviews automatically you need a Google Places
   API key or a reviews-widget service. Until then, paste more real reviews
   into the REVIEWS array below and they will join the slider. */
(function () {
  var REVIEWS = [
    { name: 'Areeba Tahir', role: 'Beauty Salon', initials: 'AT', text: "IT Verse Solutions elevated our beauty salon's online presence remarkably. Their web design expertise and attention to aesthetic detail created a captivating, user-friendly website that perfectly mirrors our brand. Highly recommend." },
    { name: 'Ahmad Noman', role: 'Project Manager', initials: 'AN', text: 'Mardo.pk website, expertly designed by IT Verse, captivates with its enticing visuals, seamless navigation, and a delectable preview of culinary delights.' },
    { name: 'Anam Ali', role: 'Mobile App Client', initials: 'AA', text: "IT Verse delivered a stellar mobile app, showcasing exceptional skill and innovation. Their team's dedication, creativity, and technical prowess resulted in an app that exceeded our expectations. Highly recommended." },
    { name: 'Zain Attiq', role: 'Student', initials: 'ZA', text: 'I recently completed my Web Development training at IT Verse Solutions, and I can confidently say it was a game-changer for me. The trainers are truly experts — they explain everything clearly and provide real-world examples.' }
  ];
  document.querySelectorAll('.review-slider').forEach(function (slider) {
    var track = slider.querySelector('.review-track');
    var dotsWrap = slider.parentElement.querySelector('.review-dots');
    var order = REVIEWS.slice();
    for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = order[i]; order[i] = order[j]; order[j] = t; }
    track.innerHTML = order.map(function (r) {
      return '<div class="review-slide"><article class="review-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><span class="stars">★★★★★</span>' +
        '<span style="font-weight:800;background:linear-gradient(90deg,#4285f4,#ea4335,#fbbc05,#34a853);-webkit-background-clip:text;background-clip:text;color:transparent;font-size:22px">G</span></div>' +
        '<p>“' + r.text + '”</p>' +
        '<div class="testi-person"><span class="avatar">' + r.initials + '</span><span><b>' + r.name + '</b><span>' + r.role + ' · Google review</span></span></div>' +
        '</article></div>';
    }).join('');
    var idx = 0, timer = null;
    var dots = order.map(function (_, i) {
      var d = document.createElement('button');
      d.className = 'review-dot'; d.setAttribute('aria-label', 'Review ' + (i + 1));
      d.addEventListener('click', function () { go(i); restart(); });
      dotsWrap.appendChild(d); return d;
    });
    function go(i) {
      idx = (i + order.length) % order.length;
      track.style.transform = 'translateX(-' + idx * 100 + '%)';
      dots.forEach(function (d, k) { d.classList.toggle('active', k === idx); });
    }
    function restart() { clearInterval(timer); timer = setInterval(function () { go(idx + 1); }, 4500); }
    slider.parentElement.querySelector('.review-prev').addEventListener('click', function () { go(idx - 1); restart(); });
    slider.parentElement.querySelector('.review-next').addEventListener('click', function () { go(idx + 1); restart(); });
    slider.addEventListener('mouseenter', function () { clearInterval(timer); });
    slider.addEventListener('mouseleave', restart);
    go(0); restart();
  });
})();
