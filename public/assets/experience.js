(() => {
  'use strict';

  const base = new URL('./', document.currentScript.src);
  const story = document.querySelector('[data-journey]');
  const intro = document.querySelector('[data-hero]');
  const progressBar = document.querySelector('[data-progress]');
  const motionToggle = document.querySelector('[data-global-motion]');
  const contactBackdrop = document.querySelector('[data-vanta]');
  const header = document.querySelector('.story-header');
  if (!story || !intro || !progressBar || !motionToggle || !header) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(min-width: 651px) and (hover: hover) and (pointer: fine)');
  const chapters = [...story.querySelectorAll('[data-chapter]')];
  const navLinks = [...document.querySelectorAll('.story-header a[href^="#"]')];
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const integrationAvailable = gsap && ScrollTrigger;
  if (integrationAvailable) gsap.registerPlugin(ScrollTrigger);

  let preference = null;
  try {
    const saved = localStorage.getItem('portfolio-motion');
    if (saved === 'on' || saved === 'off') preference = saved;
  } catch { /* motion preferences still work for this page session */ }

  let scrollEngine = null;
  let animationContext = null;
  let scheduled = false;
  let paused = true;
  let vantaInRange = false;
  let networkEffect = null;
  let vantaImports = null;
  let loadingVanta = false;
  let vantaFailed = false;
  let lastChapter = -1;
  let scrollRange = 1;
  let chapterBoundary = 0;
  let chapterTops = [];
  let layoutDirty = true;
  let cursorTrail = null;
  let cursorTrailImport;

  function updatePosition() {
    scheduled = false;
    const y = window.scrollY;
    if (layoutDirty) {
      scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      chapterBoundary = Math.max(125, header.offsetHeight + window.innerHeight * 0.24);
      chapterTops = chapters.map(section => section.getBoundingClientRect().top + y);
      layoutDirty = false;
    }
    progressBar.style.transform = `scaleX(${Math.min(1, y / scrollRange)})`;
    let chapter = 0;
    for (const [index, top] of chapterTops.entries()) {
      if (top <= y + chapterBoundary) chapter = index;
    }
    if (y >= scrollRange - 4) chapter = chapters.length - 1;

    if (chapter !== lastChapter) {
      lastChapter = chapter;
      const ref = `#${chapters[chapter]?.id || 'top'}`;
      for (const link of navLinks) {
        if (link.getAttribute('href') === ref) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
  }

  function schedulePosition() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(updatePosition);
  }

  function refreshLayout() {
    layoutDirty = true;
    schedulePosition();
  }

  if (typeof ResizeObserver === 'function') {
    const layout = new ResizeObserver(refreshLayout);
    layout.observe(story);
    layout.observe(header);
  }

  function animateFrame(time) {
    scrollEngine?.raf(time * 1000);
  }

  function activateMotion() {
    if (!integrationAvailable || !finePointer.matches) return;
    if (typeof window.Lenis === 'function') {
      scrollEngine = new window.Lenis({ autoRaf: false, duration: 1.12, smoothWheel: true, syncTouch: false });
      scrollEngine.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(animateFrame);
    }
    animationContext = gsap.context(() => {
      for (const node of story.querySelectorAll('[data-reveal]')) {
        if (node.getBoundingClientRect().top < window.innerHeight * 0.94) continue;
        gsap.from(node, {
          y: 31,
          opacity: 0.58,
          duration: 0.68,
          ease: 'power2.out',
          scrollTrigger: { trigger: node, start: 'top 93%', once: true },
        });
      }
    }, story);
  }

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.addEventListener('load', resolve, { once: true });
      script.addEventListener('error', reject, { once: true });
      document.head.append(script);
    });
  }

  async function syncNetwork() {
    if (paused || !vantaInRange || !finePointer.matches) {
      if (networkEffect) {
        const renderer = networkEffect.renderer;
        networkEffect.destroy();
        renderer?.dispose();
        networkEffect = null;
        contactBackdrop.removeAttribute('data-network-ready');
      }
      return;
    }
    if (!contactBackdrop || networkEffect || loadingVanta || vantaFailed || !window.WebGL2RenderingContext) return;
    loadingVanta = true;
    try {
      vantaImports ??= Promise.all([
        import(new URL('vendor/vanta-three.js', base)),
        loadScript(new URL('vendor/vanta.net.min.js', base)),
      ]);
      const [three] = await vantaImports;
      if (paused || !vantaInRange || !finePointer.matches || !window.VANTA?.NET) return;
      networkEffect = window.VANTA.NET({
        el: contactBackdrop,
        THREE: { ...three, VertexColors: true },
        mouseControls: false,
        touchControls: false,
        gyroControls: false,
        backgroundColor: 0x100e0d,
        backgroundAlpha: 0,
        color: 0xeb663d,
        points: 8,
        maxDistance: 18,
        spacing: 19,
        showDots: true,
        scale: 1.35,
        scaleMobile: 1.5,
      });
      if (networkEffect?.renderer) contactBackdrop.dataset.networkReady = 'true';
    } catch {
      vantaFailed = true;
    } finally {
      loadingVanta = false;
    }
  }

  function applyMotionPreference() {
    paused = preference === 'off' || (preference === null && reducedMotion.matches);
    motionToggle.textContent = paused ? 'Resume motion' : 'Pause motion';
    motionToggle.setAttribute('aria-pressed', String(paused));
    document.body.classList.toggle('motion-paused', paused);
    if (paused || !finePointer.matches) {
      animationContext?.revert();
      animationContext = null;
      if (scrollEngine) {
        gsap.ticker.remove(animateFrame);
        scrollEngine.destroy();
        scrollEngine = null;
      }
      cursorTrail?.reset();
    } else if (!animationContext) {
      activateMotion();
    }
    window.dispatchEvent(new CustomEvent('portfolio:motion', { detail: { paused } }));
    schedulePosition();
    syncNetwork();
  }

  motionToggle.hidden = false;
  motionToggle.addEventListener('click', () => {
    preference = paused ? 'on' : 'off';
    try { localStorage.setItem('portfolio-motion', preference); } catch { /* browser privacy settings */ }
    applyMotionPreference();
  });
  reducedMotion.addEventListener('change', applyMotionPreference);
  finePointer.addEventListener('change', applyMotionPreference);
  window.addEventListener('scroll', schedulePosition, { passive: true });
  window.addEventListener('resize', refreshLayout, { passive: true });
  window.addEventListener('portfolio:scroll-to', ({ detail }) => {
    if (!scrollEngine || !Number.isFinite(detail?.top)) return;
    detail.handled = true;
    scrollEngine.scrollTo(detail.top, { duration: 0.95 });
  });
  document.addEventListener('click', (event) => {
    if (!scrollEngine || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('.story a[href^="#"]');
    if (!link || link.matches('.skip, [data-relay-jump], [data-tour-jump]')) return;
    const fragment = link.getAttribute('href');
    const target = document.getElementById(fragment.slice(1));
    if (!target) return;
    event.preventDefault();
    if (location.hash !== fragment) history.pushState(null, '', fragment);
    const scrollTarget = target === header ? 0 : target;
    scrollEngine.scrollTo(scrollTarget, { offset: -header.offsetHeight, duration: 0.85 });
    if (!event.detail) {
      if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  });

  if (contactBackdrop && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      vantaInRange = entry.isIntersecting;
      syncNetwork();
    }, { rootMargin: '100px' }).observe(contactBackdrop);
  }

  for (const card of story.querySelectorAll('[data-spotlight]')) {
    card.addEventListener('pointermove', (event) => {
      if (paused || !finePointer.matches || event.pointerType === 'touch') return;
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', `${event.clientX - bounds.left}px`);
      card.style.setProperty('--spot-y', `${event.clientY - bounds.top}px`);
      card.dataset.lit = '';
    }, { passive: true });
    card.addEventListener('pointerleave', () => card.removeAttribute('data-lit'), { passive: true });
  }

  let sparkModule;
  intro.addEventListener('click', (event) => {
    const button = event.target.closest('[data-relay-failover], [data-relay-jump], [data-tour-jump]');
    if (paused || !button || button.disabled || !event.detail) return;
    const point = { x: event.clientX, y: event.clientY };
    sparkModule ??= import(new URL('signal-feedback.js', base)).catch(() => null);
    sparkModule.then((feedback) => {
      if (!paused) feedback?.showSelection?.(point);
    });
  });

  window.addEventListener('pointermove', event => {
    if (paused || !finePointer.matches || event.pointerType === 'touch' || document.documentElement.dataset.boot) return;
    if (cursorTrail) {
      cursorTrail.move(event.clientX,event.clientY);
      return;
    }
    cursorTrailImport ??= import(new URL('cursor-trail.js', base))
      .then(module => { cursorTrail = module.createCursorTrail(); })
      .catch(() => null);
  }, { passive:true });
  document.documentElement.addEventListener('pointerleave', () => cursorTrail?.fade(), { passive:true });

  applyMotionPreference();
})();
