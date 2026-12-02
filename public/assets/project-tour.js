(() => {
  'use strict';

  const script = new URL(document.currentScript.src);
  const base = new URL('./', script);
  const root = document.querySelector('[data-project-tours]');
  const boot = document.querySelector('[data-boot-screen]');
  const motion = document.querySelector('[data-global-motion]');
  const header = document.querySelector('.story-header');
  if (!root || !boot || !header) return;

  const shaderModules = {
    algo: ['relay-scene.js', 'createRelayScene'],
    gem: ['tour-gem-scene.js', 'createGemScene'],
    crm: ['tour-crm-scene.js', 'createCrmScene'],
    pos: ['tour-counter-scene.js', 'createCounterScene'],
    khet: ['tour-counter-scene.js', 'createCounterScene'],
    blueprint: ['tour-counter-scene.js', 'createCounterScene'],
  };
  const imports = new Map();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 650px), (hover: none) and (pointer: coarse)');
  const gsap = window.gsap;
  const documentRoot = document.documentElement;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  const mix = (a,b,t) => a + (b - a) * t;
  const activeLink = (link, active) => {
    if (active) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
  };

  const tours = [...root.querySelectorAll('[data-project-tour]')].map(section => ({
    section,
    model: section.dataset.model,
    stage: section.querySelector('[data-tour-stage]'),
    canvas: section.querySelector('[data-tour-canvas]'),
    steps: [...section.querySelectorAll('[data-tour-step]')],
    links: [...section.querySelectorAll('.tour-chapter-links [data-tour-jump]')],
    layers: [...section.querySelectorAll('[data-tour-layer]')],
    label: section.querySelector('[data-tour-label]'),
    meter: section.querySelector('[data-tour-meter]'),
    index: -1,
    focusIndex: -1,
    scene: null,
    sceneState: null,
    scrollProgress: null,
    loading: false,
    failed: false,
    contextRetries: 0,
  }));

  let paused = motion ? motion.getAttribute('aria-pressed') === 'true' : reduce.matches;
  let immersive = false;
  let capabilities;
  let active = null;
  let frame = 0;
  let bootFrame = 0;
  let bootStart = 0;
  let booting = false;
  let bootExit = 0;
  let motionBookmark;
  let layoutDirty = true;
  let pinnedTop = 0;
  let viewportHeight = 0;

  const bootSkip = boot.querySelector('[data-boot-skip]');
  const bootReplay = root.querySelector('[data-boot-replay]');
  const bootCommand = boot.querySelector('[data-boot-command]');
  const bootLines = [...boot.querySelectorAll('.boot-output li')];
  const bootDone = boot.querySelector('[data-boot-done]');
  const pageContent = [header, ...[...boot.parentElement.children].filter(element => element !== boot)];
  const command = 'python autohealer.py';
  const shellKey = 'portfolio-project-tours-boot';

  function closeBoot(immediate = false) {
    if (!booting) return;
    booting = false;
    cancelAnimationFrame(bootFrame);
    boot.dataset.leaving = '';
    delete documentRoot.dataset.boot;
    for (const node of pageContent) node.removeAttribute('inert');
    try { sessionStorage.setItem(shellKey, 'seen'); } catch { /* session privacy settings */ }
    clearTimeout(bootExit);
    const hide = () => {
      boot.hidden = true;
      delete boot.dataset.leaving;
    };
    if (immediate) hide();
    else bootExit = window.setTimeout(hide, 500);
    if (document.activeElement === bootSkip) {
      const headline = root.querySelector('h1');
      if (headline) {
        headline.tabIndex = -1;
        headline.focus({preventScroll:true});
      }
    }
    schedule();
  }

  function drawBoot(now) {
    if (!booting) return;
    const elapsed = now - bootStart;
    const chars = Math.max(0, Math.floor((elapsed - 270) / 46));
    bootCommand.textContent = command.slice(0, chars);
    bootLines.forEach((line,index) => { line.hidden = elapsed < 1410 + index * 455; });
    bootDone.hidden = elapsed < 3300;
    if (elapsed > 4100) closeBoot();
    else bootFrame = requestAnimationFrame(drawBoot);
  }

  function openBoot(moveToTop = false) {
    if (paused || booting) return;
    clearTimeout(bootExit);
    if (moveToTop) scrollTop(0,false);
    booting = true;
    setActive(null);
    boot.hidden = false;
    delete boot.dataset.leaving;
    documentRoot.dataset.boot = 'running';
    bootCommand.textContent = '';
    bootDone.hidden = true;
    bootLines.forEach(line => { line.hidden = true; });
    for (const node of pageContent) node.setAttribute('inert', '');
    bootSkip.focus({preventScroll:true});
    bootStart = performance.now();
    bootFrame = requestAnimationFrame(drawBoot);
    schedule();
  }

  bootSkip.addEventListener('click', () => closeBoot());
  bootReplay?.addEventListener('click', () => openBoot(true));
  window.addEventListener('keydown', event => {
    if (!booting || event.key !== 'Escape') return;
    event.preventDefault();
    closeBoot();
  });

  function scrollTop(top, animate) {
    const detail = {top:Math.max(0, top), handled:false};
    if (animate) window.dispatchEvent(new CustomEvent('portfolio:scroll-to',{detail}));
    if (!detail.handled) window.scrollTo({top:detail.top, behavior:animate ? 'smooth' : 'instant'});
  }

  const pageTop = element => element.getBoundingClientRect().top + window.scrollY;

  function measureLayout(y) {
    if (!layoutDirty) return;
    pinnedTop = header.offsetHeight;
    viewportHeight = window.innerHeight;
    for (const tour of tours) {
      const bounds = tour.section.getBoundingClientRect();
      tour.top = bounds.top + y;
      tour.bottom = bounds.bottom + y;
      tour.travel = Math.max(1, tour.section.offsetHeight - tour.stage.offsetHeight);
      if (!immersive || tour.failed) tour.stepTops = tour.steps.map(step => step.getBoundingClientRect().top + y);
    }
    layoutDirty = false;
  }

  function scrollAtProgress(tour,progress) {
    measureLayout(window.scrollY);
    return tour.top - pinnedTop + progress * tour.travel;
  }

  function scrollTarget(tour,index) {
    if (!immersive || tour.failed) return pageTop(tour.steps[index]) - header.offsetHeight - 12;
    const part = index === 0 ? 0 : (index + .32) / tour.steps.length;
    return scrollAtProgress(tour,part);
  }

  function followProjectHash() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return false;
    const tour = tours.find(entry => entry.section === target || entry.steps.includes(target));
    if (!tour) return false;
    scrollTop(scrollTarget(tour,Math.max(0,tour.steps.indexOf(target))),false);
    return true;
  }

  function alignInitialHash() {
    const fragment = location.hash;
    if (!fragment || !followProjectHash()) return;
    const interaction = new AbortController();
    const cancel = () => interaction.abort();
    for (const type of ['pointerdown','touchstart','wheel','keydown']) {
      window.addEventListener(type,cancel,{once:true,passive:true,signal:interaction.signal});
    }
    const align = () => {
      if (!interaction.signal.aborted && location.hash === fragment) followProjectHash();
    };
    const finish = () => requestAnimationFrame(() => { align(); cancel(); });
    if (document.readyState === 'complete') finish();
    else {
      requestAnimationFrame(align);
      window.addEventListener('load',finish,{once:true,signal:interaction.signal});
    }
  }

  function canRender() {
    if (capabilities !== undefined) return capabilities;
    try {
      const probe = document.createElement('canvas');
      const context = probe.getContext('webgl2',{powerPreference:'low-power'});
      capabilities = Boolean(context);
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { capabilities = false; }
    return capabilities;
  }

  function retireCanvas(tour, replace = true) {
    const oldCanvas = tour.canvas;
    const scene = tour.scene;
    tour.scene = null;
    delete oldCanvas.dataset.ready;
    if (replace) {
      const canvas = oldCanvas.cloneNode(false);
      canvas.removeAttribute('width');
      canvas.removeAttribute('height');
      tour.canvas = canvas;
      watchCanvas(tour);
      oldCanvas.replaceWith(canvas);
    }
    try { scene?.destroy?.(); } catch { /* release the context even if scene teardown fails */ }
    try {
      const context = oldCanvas.getContext('webgl2');
      if (context && !context.isContextLost()) context.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { /* detached canvases can release their contexts independently */ }
  }

  function clearScene(tour, replace = true) {
    if (tour?.scene) retireCanvas(tour,replace);
  }

  function showFallback(tour) {
    const index = Math.max(0,tour.index);
    tour.failed = true;
    tour.section.dataset.tourMode = 'static';
    layoutDirty = true;
    showChapter(tour,index,true);
    if (active === tour) scrollTop(scrollTarget(tour,index),false);
  }

  function watchCanvas(tour) {
    const canvas = tour.canvas;
    canvas.addEventListener('webglcontextlost', event => {
      if (canvas !== tour.canvas || !tour.scene) return;
      event.preventDefault();
      retireCanvas(tour);
      if (tour.contextRetries >= 1) showFallback(tour);
      else tour.contextRetries += 1;
      schedule();
    });
  }

  function setActive(next) {
    if (next === active) return;
    const previous = active;
    active = next;
    clearScene(previous);
    if (previous?.currentLayer) {
      previous.currentLayer = '';
      for (const layer of previous.layers) layer.removeAttribute('data-visible');
    }
    if (next) next.contextRetries = 0;
  }

  async function loadScene(tour) {
    if (!tour || tour.scene || tour.loading || tour.failed || !immersive) return;
    const entry = shaderModules[tour.model];
    if (!entry) return;
    tour.loading = true;
    const canvas = tour.canvas;
    let attempted = false;
    try {
      const [file,create] = entry;
      if (!imports.has(file)) {
        const sceneUrl = new URL(file,base);
        sceneUrl.search = script.search;
        imports.set(file, import(sceneUrl).catch(() => null));
      }
      const module = await imports.get(file);
      if (tour !== active || !immersive || canvas !== tour.canvas) return;
      if (typeof module?.[create] !== 'function') throw Error('Scene module is unavailable');
      attempted = true;
      tour.scene = module[create](canvas, {
        project:tour.model,
        mobile:compact.matches,
        qrUrl:canvas.dataset.qrUrl,
        dashboardUrl:canvas.dataset.dashboardUrl,
      });
      if (!tour.scene) throw Error('Scene initialization returned no renderer');
      if (tour.sceneState) tour.scene.update(tour.sceneState);
    } catch {
      if (canvas !== tour.canvas) return;
      if (attempted) retireCanvas(tour);
      showFallback(tour);
    } finally {
      tour.loading = false;
      schedule();
    }
  }

  function setMode() {
    const before = active && {tour:active, index:Math.max(0,active.index)};
    const work = document.getElementById('work');
    const beyond = work && work.getBoundingClientRect().top < header.offsetHeight;
    const workBefore = beyond ? work.getBoundingClientRect().top : 0;
    const nextMode = !paused && canRender();
    const changesLayout = immersive !== nextMode;
    const scrollBefore = window.scrollY;
    const saveProgress = changesLayout && immersive && before && !before.tour.failed;
    const preservedProgress = saveProgress ? before.tour.scrollProgress ?? clamp((scrollBefore - scrollAtProgress(before.tour,0)) / before.tour.travel) : 0;
    immersive = nextMode;
    if (!immersive) clearScene(active);
    for (const tour of tours) {
      tour.section.dataset.tourMode = immersive && !tour.failed ? 'immersive' : 'static';
      showChapter(tour,Math.max(0,tour.index),true);
    }
    layoutDirty = true;
    if (bootReplay) bootReplay.hidden = paused;
    if (before && changesLayout) {
      const resumeBookmark = immersive && motionBookmark?.tour === before.tour && Math.abs(scrollBefore - motionBookmark.staticTop) < 10;
      const target = resumeBookmark ? scrollAtProgress(before.tour,motionBookmark.progress) : scrollTarget(before.tour,before.index);
      scrollTop(target,false);
      motionBookmark = saveProgress ? {tour:before.tour, progress:preservedProgress, staticTop:window.scrollY} : null;
    } else if (beyond && changesLayout) scrollTop(window.scrollY + work.getBoundingClientRect().top - workBefore,false);
    schedule();
  }

  function showChapter(tour,index,force = false) {
    if (index === tour.index && !force) return;
    const previous = tour.index;
    const enabled = immersive && !tour.failed;
    tour.index = index;
    tour.section.dataset.tourCurrent = String(index);
    const focused = document.activeElement;
    const oldPanelHadFocus = enabled && Number.isInteger(previous) && previous !== index && tour.steps[previous]?.contains(focused);
    tour.steps.forEach((step,stepIndex) => {
      step.toggleAttribute('data-active',stepIndex === index);
      step.toggleAttribute('inert',enabled && stepIndex !== index);
    });
    tour.links.forEach((link,stepIndex) => activeLink(link,stepIndex === index));
    if (oldPanelHadFocus) tour.links[index]?.focus({preventScroll:true});
    if (tour.focusIndex === index) {
      const heading = tour.steps[index].querySelector('h1,h2');
      if (heading) {heading.tabIndex = -1; heading.focus({preventScroll:true});}
      tour.focusIndex = -1;
    }
    if (tour.label) tour.label.textContent = tour.steps[index].dataset.stepLabel;
    if (enabled && !compact.matches && gsap && previous >= 0 && previous !== index && active === tour) {
      gsap.fromTo(tour.steps[index].querySelector('.tour-step-inner'), {
        opacity:.28, y:index > previous ? 17 : -12,
      }, {opacity:1,y:0,duration:.49,ease:'power2.out',clearProps:'opacity,transform',overwrite:true});
    }
  }

  const priceReplay = window.portfolioPriceReplay;
  const ledger = root.querySelector('[data-crm-balance]');

  function paint(tour,y) {
    const enabled = immersive && !tour.failed;
    const motionProgress = enabled ? clamp((y + pinnedTop - tour.top) / tour.travel) : 0;
    if (enabled) tour.scrollProgress = motionProgress;
    let position = motionProgress * tour.steps.length;
    if (!enabled) {
      const guide = y + pinnedTop + viewportHeight * .22;
      tour.stepTops.forEach((top,i) => { if (top < guide) position = i; });
    }
    const index = Math.min(tour.steps.length - 1,Math.floor(position));
    const local = clamp(position - index);
    showChapter(tour,index);
    const activeStep = tour.steps[index];
    const layer = enabled && tour === active ? activeStep.dataset.layer : '';
    if (layer !== tour.currentLayer) {
      tour.currentLayer = layer;
      for (const element of tour.layers) element.toggleAttribute('data-visible',layer === element.dataset.tourLayer);
    }
    if (tour === active) {
      if (layer === 'qr' || layer === 'sweep' || layer === 'news' || layer === 'access') tour.stage.style.setProperty('--tour-local',local.toFixed(3));
      if (layer === 'price') priceReplay?.update(local);
      if (layer === 'invoice' && ledger) {
        const balance = local > .69 ? '₹0' : local > .31 ? '₹28,000' : '₹48,000';
        if (ledger.textContent !== balance) ledger.textContent = balance;
      }
    }
    if (tour.meter) tour.meter.style.transform = `scaleX(${enabled ? motionProgress : index / Math.max(1,tour.steps.length - 1)})`;
    if (!enabled || tour !== active) return;
    const last = tour.steps.length - 1;
    const next = Math.min(last,index+1);
    const firstShot = activeStep.dataset.shot === undefined ? index / last : Number(activeStep.dataset.shot);
    const secondShot = tour.steps[next].dataset.shot === undefined ? next / last : Number(tour.steps[next].dataset.shot);
    const progress = mix(firstShot,secondShot,ease(clamp((local - .40) / .60)));
    tour.sceneState = {
      progress, chapter:index, local,
      paused:booting, mobile:compact.matches, active:!booting,
      failover:tour.model === 'algo' ? activeStep.dataset.stepLabel === 'Recover' : undefined,
    };
    if (tour.scene) tour.scene.update(tour.sceneState);
    else loadScene(tour);
  }

  function update() {
    frame = 0;
    if (booting) return;
    const y = window.scrollY;
    measureLayout(y);
    const midpoint = y + viewportHeight * .48;
    setActive(tours.find(tour => tour.top <= midpoint && tour.bottom > midpoint) || null);
    for (const tour of tours) {
      if (tour === active || (tour.top < y + viewportHeight && tour.bottom > y)) paint(tour,y);
    }
  }

  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  function refreshLayout() {
    layoutDirty = true;
    schedule();
  }

  if (typeof ResizeObserver === 'function') {
    const layout = new ResizeObserver(refreshLayout);
    layout.observe(root);
    layout.observe(header);
    for (const tour of tours) layout.observe(tour.stage);
  }

  for (const tour of tours) {
    tour.section.addEventListener('click',event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const jump = event.target.closest('[data-tour-jump]');
      if (!jump) return;
      const index = Number(jump.dataset.tourJump);
      if (!tour.steps[index]) return;
      event.preventDefault();
      if (!event.detail) tour.focusIndex = index;
      scrollTop(scrollTarget(tour,index),!paused);
      schedule();
    });
    watchCanvas(tour);
  }

  window.addEventListener('portfolio:motion',event => {
    paused = Boolean(event.detail?.paused);
    if (paused) closeBoot(true);
    setMode();
  });
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',refreshLayout,{passive:true});
  window.addEventListener('hashchange',followProjectHash);
  window.addEventListener('pagehide',event => {
    if (event.persisted) return;
    clearScene(active,false);
    active = null;
  });

  if (documentRoot.dataset.boot === 'pending' && !paused) openBoot();
  else delete documentRoot.dataset.boot;
  setMode();
  alignInitialHash();
})();
