(() => {
  'use strict';

  const base = new URL('./', document.currentScript.src);
  const story = document.querySelector('[data-journey]');
  const intro = document.querySelector('[data-hero]');
  const heroScreen = intro?.querySelector('.hero-screen');
  const progressBar = document.querySelector('[data-progress]');
  const motionToggle = document.querySelector('[data-global-motion]');
  const contactBackdrop = document.querySelector('[data-vanta]');
  const header = document.querySelector('.story-header');
  if (!story || !intro || !heroScreen || !progressBar || !motionToggle || !header) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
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
  let lastCameraProgress = -1;
  let lastChapter = -1;

  function updatePosition() {
    scheduled = false;
    const y = window.scrollY;
    const scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progressBar.style.transform = `scaleX(${Math.min(1, y / scrollRange)})`;
    const chapterBoundary = Math.max(125, header.offsetHeight + window.innerHeight * 0.24);
    let chapter = 0;
    for (const [index, section] of chapters.entries()) {
      if (section.getBoundingClientRect().top <= chapterBoundary) chapter = index;
    }
    if (y >= scrollRange - 4) chapter = chapters.length - 1;

    let heroProgress = 0;
    if (!paused) {
      const cameraRange = Math.max(intro.offsetHeight - heroScreen.offsetHeight, intro.offsetHeight * 0.28, 1);
      heroProgress = Math.min(1, Math.max(0, (header.offsetHeight - intro.getBoundingClientRect().top) / cameraRange));
    }
    if (chapter !== lastChapter || Math.abs(heroProgress - lastCameraProgress) > 0.001) {
      lastCameraProgress = heroProgress;
      lastChapter = chapter;
      const ref = `#${chapters[chapter]?.id || 'top'}`;
      for (const link of navLinks) {
        if (link.getAttribute('href') === ref) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
      window.dispatchEvent(new CustomEvent('portfolio:camera', { detail: { progress: heroProgress, chapter } }));
    }
  }

  function schedulePosition() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(updatePosition);
  }

  function animateFrame(time) {
    scrollEngine?.raf(time * 1000);
  }

  function activateMotion() {
    if (!integrationAvailable) return;
    if (typeof window.Lenis === 'function') {
      scrollEngine = new window.Lenis({ autoRaf: false, duration: 1.12, smoothWheel: true, syncTouch: false });
      scrollEngine.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(animateFrame);
    }
    animationContext = gsap.context(() => {
      if (window.scrollY < 100 && !location.hash) {
        gsap.from('.hero-copy-new > *', { y: 31, opacity: 0.24, duration: 0.85, stagger: 0.075, ease: 'power3.out' });
      }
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
    if (paused || !vantaInRange) {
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
      if (paused || !vantaInRange || !window.VANTA?.NET) return;
      const compact = matchMedia('(max-width: 580px)').matches;
      networkEffect = window.VANTA.NET({
        el: contactBackdrop,
        THREE: { ...three, VertexColors: true },
        mouseControls: false,
        touchControls: false,
        gyroControls: false,
        backgroundColor: 0x100e0d,
        backgroundAlpha: 0,
        color: 0xeb663d,
        points: compact ? 5 : 8,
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
    if (paused) {
      animationContext?.revert();
      animationContext = null;
      if (scrollEngine) {
        gsap.ticker.remove(animateFrame);
        scrollEngine.destroy();
        scrollEngine = null;
      }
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
  window.addEventListener('scroll', schedulePosition, { passive: true });
  window.addEventListener('resize', schedulePosition, { passive: true });
  document.addEventListener('click', (event) => {
    if (!scrollEngine || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('.story a[href^="#"]');
    if (!link || link.matches('.skip')) return;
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
      if (paused || event.pointerType === 'touch') return;
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', `${event.clientX - bounds.left}px`);
      card.style.setProperty('--spot-y', `${event.clientY - bounds.top}px`);
      card.dataset.lit = '';
    }, { passive: true });
    card.addEventListener('pointerleave', () => card.removeAttribute('data-lit'), { passive: true });
  }

  let sparkModule;
  intro.addEventListener('click', (event) => {
    const button = event.target.closest('[data-part]');
    if (paused || !button || button.disabled || !event.detail) return;
    const point = { x: event.clientX, y: event.clientY };
    sparkModule ??= import(new URL('signal-feedback.js', base)).catch(() => null);
    sparkModule.then((feedback) => {
      if (!paused) feedback?.showSelection?.(point);
    });
  });

  applyMotionPreference();
})();
