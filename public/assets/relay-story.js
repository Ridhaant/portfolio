(() => {
  'use strict';

  const scriptUrl = document.currentScript?.src;
  const story = document.querySelector('[data-relay-story]');
  const stage = story?.querySelector('[data-relay-stage]');
  const canvas = stage?.querySelector('[data-relay-canvas]');
  const steps = [...(story?.querySelectorAll('[data-relay-step]') || [])];
  if (!story || !stage || !steps.length) return;

  const controls = [...story.querySelectorAll('[data-relay-jump]')];
  const meter = story.querySelector('[data-relay-meter]');
  const chapterLabel = story.querySelector('[data-relay-label]');
  const chapterIndex = story.querySelector('[data-relay-index]');
  const failoverButton = story.querySelector('[data-relay-failover]');
  const routeLabel = story.querySelector('[data-relay-route]');
  const compact = matchMedia('(max-width: 700px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.story-header');
  const motionToggle = document.querySelector('[data-global-motion]');
  const gsap = window.gsap;
  const revealStyles = [
    { y: 19, duration: 0.52 },
    { x: -28, duration: 0.46 },
    { y: 15, scale: 0.97, duration: 0.55 },
    { x: 31, duration: 0.34 },
    { y: 24, duration: 0.60 },
  ];

  const initialMotionState = motionToggle?.getAttribute('aria-pressed');
  let paused = initialMotionState == null ? reducedMotion.matches : initialMotionState === 'true';
  let immersive = false;
  let failover = false;
  let scene;
  let sceneLoading = false;
  let sceneUnavailable = false;
  let nearStory = !('IntersectionObserver' in window);
  let frame = 0;
  let chapter = -1;
  let revealContext;
  let observer;

  const clamp = value => Math.max(0, Math.min(1, value));
  const stickyOffset = () => parseFloat(getComputedStyle(stage).top) || 0;
  const headerHeight = () => header?.offsetHeight || stickyOffset();
  const pageTop = node => node.getBoundingClientRect().top + window.scrollY;
  const storyRange = () => Math.max(1, story.offsetHeight - stage.offsetHeight);

  function scrollTo(top, allowAnimation) {
    const detail = { top: Math.max(0, top), handled: false };
    if (allowAnimation) window.dispatchEvent(new CustomEvent('portfolio:scroll-to', { detail }));
    if (!detail.handled) window.scrollTo({ top: detail.top, behavior: 'instant' });
  }

  function positionFor(index) {
    if (!immersive) return pageTop(steps[index]) - headerHeight() - 18;
    const progress = Math.min(0.97, index / Math.max(1, steps.length - 1));
    return pageTop(story) - stickyOffset() + progress * storyRange();
  }

  function showRoute() {
    story.toggleAttribute('data-failover', failover);
    if (failoverButton) {
      failoverButton.hidden = false;
      failoverButton.setAttribute('aria-pressed', String(failover));
      failoverButton.textContent = failover ? 'Restore primary route' : 'Interrupt primary route';
    }
    if (routeLabel) routeLabel.textContent = failover ? 'Snapshot fallback active' : 'Primary stream active';
  }

  function reveal(step, index, previous) {
    revealContext?.revert();
    revealContext = null;
    if (!immersive || !gsap || previous < 0 || paused) return;
    const targets = [...step.querySelectorAll('[data-relay-reveal]')];
    if (!targets.length) targets.push(...step.querySelectorAll('h1, h2, p, [data-relay-actions]'));
    if (!targets.length) return;

    const cue = revealStyles[index % revealStyles.length];
    const direction = index > previous ? 1 : -1;
    revealContext = gsap.context(() => {
      gsap.from(targets, {
        x: (cue.x || 0) * direction,
        y: (cue.y || 0) * direction,
        scale: cue.scale || 1,
        opacity: 0.25,
        duration: cue.duration,
        stagger: 0.035,
        ease: index === 3 ? 'power3.out' : 'power2.out',
        clearProps: 'transform,opacity',
        overwrite: 'auto',
      });
    }, step);
  }

  function showChapter(index, changedMode = false) {
    if (index === chapter && !changedMode) return;
    const previous = chapter;
    chapter = index;
    story.dataset.current = String(index);
    const lostFocus = immersive && steps.some((step, stepIndex) => stepIndex !== index && step.contains(document.activeElement));
    for (const [stepIndex, step] of steps.entries()) {
      step.toggleAttribute('data-active', stepIndex === index);
      step.toggleAttribute('inert', immersive && stepIndex !== index);
    }
    for (const control of controls) {
      if (Number(control.dataset.relayJump) === index) {
        control.setAttribute('aria-current', 'step');
        if (lostFocus) control.focus({ preventScroll: true });
      } else {
        control.removeAttribute('aria-current');
      }
    }
    if (chapterIndex) chapterIndex.textContent = String(index + 1).padStart(2, '0');
    if (chapterLabel) chapterLabel.textContent = steps[index].dataset.title || steps[index].querySelector('h1,h2,h3')?.textContent?.trim() || '';
    if (index !== previous) reveal(steps[index], index, previous);
  }

  function updatePosition() {
    frame = 0;
    const bounds = story.getBoundingClientRect();
    const visible = bounds.bottom > 0 && bounds.top < window.innerHeight;
    let progress;
    let index;
    let local;

    if (immersive) {
      progress = clamp((stickyOffset() - bounds.top) / storyRange());
      const position = progress * steps.length;
      index = Math.min(steps.length - 1, Math.floor(position));
      local = position - index;
    } else {
      const cursor = headerHeight() + Math.max(44, window.innerHeight * 0.22);
      index = 0;
      for (const [stepIndex, step] of steps.entries()) {
        if (step.getBoundingClientRect().top <= cursor) index = stepIndex;
      }
      progress = index / Math.max(1, steps.length - 1);
      local = 0;
    }

    showChapter(index);
    if (meter instanceof HTMLProgressElement) meter.value = progress * meter.max;
    else if (meter) meter.style.transform = `scaleX(${progress})`;
    scene?.update({ progress, chapter: index, local, paused: paused || !visible, mobile: compact.matches, failover });
  }

  function schedulePosition() {
    if (!frame) frame = requestAnimationFrame(updatePosition);
  }

  function setMode(active) {
    if (story.dataset.relayMode === (active ? 'immersive' : 'static')) return;
    const bounds = story.getBoundingClientRect();
    const anchorChapter = chapter;
    const beyondStory = bounds.bottom <= headerHeight();
    const preserveChapter = anchorChapter >= 0 && bounds.top < headerHeight() - 2 && bounds.bottom > window.innerHeight * 0.5;
    immersive = active;
    story.dataset.relayMode = active ? 'immersive' : 'static';
    if (!active) {
      revealContext?.revert();
      revealContext = null;
    }
    if (anchorChapter >= 0) showChapter(anchorChapter, true);
    if (beyondStory) {
      scrollTo(window.scrollY + story.getBoundingClientRect().bottom - bounds.bottom, false);
    } else if (preserveChapter) {
      scrollTo(positionFor(anchorChapter), false);
    }
    schedulePosition();
  }

  async function loadScene() {
    if (paused || !nearStory || !canvas || !scriptUrl || !window.WebGL2RenderingContext || scene || sceneLoading || sceneUnavailable) return;
    sceneLoading = true;
    try {
      const { createRelayScene } = await import(new URL('./relay-scene.js', scriptUrl));
      if (paused) return;
      scene = await createRelayScene(canvas);
      sceneUnavailable = !scene;
      if (scene && !paused) setMode(true);
      schedulePosition();
    } catch {
      sceneUnavailable = true;
      setMode(false);
    } finally {
      sceneLoading = false;
    }
  }

  function setMotion(value) {
    paused = value;
    setMode(!paused && Boolean(scene));
    if (!paused) loadScene();
    schedulePosition();
  }

  story.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target.closest('[data-relay-jump]');
    if (!target) return;
    const index = Number(target.dataset.relayJump);
    if (!Number.isInteger(index) || !steps[index]) return;
    event.preventDefault();
    scrollTo(positionFor(index), !paused);
  });

  failoverButton?.addEventListener('click', () => {
    failover = !failover;
    showRoute();
    schedulePosition();
  });

  if (!motionToggle) {
    reducedMotion.addEventListener('change', event => setMotion(event.matches));
  }
  window.addEventListener('portfolio:motion', event => setMotion(Boolean(event.detail?.paused)));
  canvas?.addEventListener('webglcontextlost', () => {
    sceneUnavailable = true;
    scene?.destroy();
    scene = null;
    setMode(false);
  });
  window.addEventListener('scroll', schedulePosition, { passive: true });
  window.addEventListener('resize', schedulePosition, { passive: true });
  compact.addEventListener('change', schedulePosition);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    observer?.disconnect();
    revealContext?.revert();
    scene?.destroy();
    if (frame) cancelAnimationFrame(frame);
  });

  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      nearStory = entry.isIntersecting;
      if (nearStory) loadScene();
      schedulePosition();
    }, { rootMargin: '180px' });
    observer.observe(story);
  }
  showRoute();
  setMotion(paused);
})();
