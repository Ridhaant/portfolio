(() => {
  'use strict';

  const base = new URL('./', document.currentScript.src);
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
  const small = matchMedia('(max-width: 650px)');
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
    loading: false,
    failed: false,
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
    if (!detail.handled) window.scrollTo({top:detail.top, behavior:'instant'});
  }

  const pageTop = element => element.getBoundingClientRect().top + window.scrollY;
  const travel = tour => Math.max(1, tour.section.offsetHeight - tour.stage.offsetHeight);
  function scrollTarget(tour,index) {
    if (!immersive || tour.failed) return pageTop(tour.steps[index]) - header.offsetHeight - 12;
    const part = index === 0 ? 0 : (index + .32) / tour.steps.length;
    return pageTop(tour.section) - header.offsetHeight + part * travel(tour);
  }

  function followProjectHash() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const tour = tours.find(entry => entry.section === target || entry.steps.includes(target));
    if (!tour) return;
    scrollTop(scrollTarget(tour,Math.max(0,tour.steps.indexOf(target))),false);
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

  function clearScene(tour) {
    if (!tour?.scene) return;
    tour.scene.destroy?.();
    tour.scene = null;
    delete tour.canvas.dataset.ready;
  }

  function setActive(next) {
    if (next === active) return;
    clearScene(active);
    active = next;
  }

  async function loadScene(tour) {
    if (!tour || tour.scene || tour.loading || tour.failed || !immersive) return;
    const entry = shaderModules[tour.model];
    if (!entry) return;
    tour.loading = true;
    try {
      const [file,create] = entry;
      if (!imports.has(file)) imports.set(file, import(new URL(file,base)).catch(() => null));
      const module = await imports.get(file);
      if (tour !== active || !immersive) return;
      tour.scene = module?.[create]?.(tour.canvas, {
        project:tour.model,
        qrUrl:tour.canvas.dataset.qrUrl,
        dashboardUrl:tour.canvas.dataset.dashboardUrl,
      });
      if (!tour.scene) throw Error('Scene initialization returned no renderer');
    } catch {
      tour.failed = true;
      const step = Math.max(0,tour.index);
      tour.section.dataset.tourMode = 'static';
      showChapter(tour,step,true);
      if (active === tour) scrollTop(scrollTarget(tour,step),false);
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
    immersive = !paused && canRender();
    if (!immersive) clearScene(active);
    for (const tour of tours) {
      tour.section.dataset.tourMode = immersive && !tour.failed ? 'immersive' : 'static';
      showChapter(tour,Math.max(0,tour.index),true);
    }
    if (bootReplay) bootReplay.hidden = paused;
    if (before) scrollTop(scrollTarget(before.tour,before.index),false);
    else if (beyond) scrollTop(window.scrollY + work.getBoundingClientRect().top - workBefore,false);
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
    if (enabled && gsap && previous >= 0 && previous !== index && active === tour) {
      gsap.fromTo(tour.steps[index].querySelector('.tour-step-inner'), {
        opacity:.28, y:index > previous ? 17 : -12,
      }, {opacity:1,y:0,duration:.49,ease:'power2.out',clearProps:'opacity,transform',overwrite:true});
    }
  }

  const prices = [124.80,124.82,124.79,124.76,124.77,124.76,124.81,124.91,124.88,124.93,124.96,124.91,125.02,125.07,125.05,124.97,124.98,125.04,125.08,125.03,125.12,125.21,125.16,125.23,125.28,125.24,125.30];
  const chart = root.querySelector('[data-price-trace]');
  const graph = chart?.getContext('2d');
  const quote = root.querySelector('[data-price-value]');
  const sequence = root.querySelector('[data-price-sequence]');
  const ledger = root.querySelector('[data-crm-balance]');
  let lastPriceIndex = -1;

  function drawPrice(progress) {
    if (!graph) return;
    const index = Math.min(prices.length - 1, Math.round(clamp(progress) * (prices.length - 1)));
    if (index === lastPriceIndex) return;
    lastPriceIndex = index;
    const current = prices[index];
    quote.textContent = `₹${current.toFixed(2)}`;
    sequence.textContent = String(8340 + index).padStart(5,'0');
    const w = chart.width, h = chart.height, pad = 22;
    const toX = i => pad + (w - pad * 2) * i / (prices.length - 1);
    const toY = value => h - pad - (h - pad * 2) * ((value - 124.68) / .72);
    graph.clearRect(0,0,w,h);
    graph.strokeStyle = '#6c5e794f';
    graph.lineWidth = 1;
    graph.beginPath();
    for (let i=1; i<5; i++) {
      const y = Math.round(i * h / 5);
      graph.moveTo(pad,y);
      graph.lineTo(w-pad,y);
    }
    graph.stroke();
    graph.beginPath();
    graph.moveTo(toX(0),toY(prices[0]));
    for (let i=1; i<=index; i++) graph.lineTo(toX(i),toY(prices[i]));
    graph.strokeStyle = '#e1bdff';
    graph.lineWidth = 3;
    graph.shadowBlur = 11;
    graph.shadowColor = '#bd7dfa';
    graph.stroke();
    graph.shadowBlur = 0;
    graph.fillStyle = '#ffd0ae';
    graph.beginPath();
    graph.arc(toX(index),toY(current),5,0,Math.PI*2);
    graph.fill();
  }

  function paint(tour,bounds) {
    const enabled = immersive && !tour.failed;
    const motionProgress = enabled ? clamp((header.offsetHeight - bounds.top) / travel(tour)) : 0;
    let position = motionProgress * tour.steps.length;
    if (!enabled) {
      const guide = header.offsetHeight + window.innerHeight * .22;
      tour.steps.forEach((step,i) => { if (step.getBoundingClientRect().top < guide) position = i; });
    }
    const index = Math.min(tour.steps.length - 1,Math.floor(position));
    const local = clamp(position - index);
    showChapter(tour,index);
    const activeStep = tour.steps[index];
    const layer = enabled && tour === active ? activeStep.dataset.layer : '';
    for (const element of tour.layers) element.toggleAttribute('data-visible',layer === element.dataset.tourLayer);
    if (tour === active) {
      tour.stage.style.setProperty('--tour-local',local.toFixed(3));
      if (layer === 'price') drawPrice(local);
      if (layer === 'invoice' && ledger) ledger.textContent = local > .69 ? '₹0' : local > .31 ? '₹28,000' : '₹48,000';
    }
    if (tour.meter) tour.meter.style.transform = `scaleX(${enabled ? motionProgress : index / Math.max(1,tour.steps.length - 1)})`;
    if (!enabled || tour !== active) return;
    if (!tour.scene) loadScene(tour);
    const last = tour.steps.length - 1;
    const next = Math.min(last,index+1);
    const firstShot = activeStep.dataset.shot === undefined ? index / last : Number(activeStep.dataset.shot);
    const secondShot = tour.steps[next].dataset.shot === undefined ? next / last : Number(tour.steps[next].dataset.shot);
    const progress = mix(firstShot,secondShot,ease(clamp((local - .40) / .60)));
    tour.scene?.update({
      progress, chapter:index, local,
      paused:booting, mobile:small.matches, active:!booting,
      failover:tour.model === 'algo' ? activeStep.dataset.stepLabel === 'Recover' : undefined,
    });
  }

  function update() {
    frame = 0;
    const midpoint = window.innerHeight * .48;
    const measurements = tours.map(tour => [tour,tour.section.getBoundingClientRect()]);
    const match = measurements.find(([,bounds]) => bounds.top <= midpoint && bounds.bottom > midpoint);
    setActive(match?.[0] || null);
    for (const [tour,bounds] of measurements) {
      if (tour === active || (bounds.top < window.innerHeight && bounds.bottom > 0)) paint(tour,bounds);
    }
  }

  function schedule() { if (!frame) frame = requestAnimationFrame(update); }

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
    tour.canvas.addEventListener('webglcontextlost',() => {
      if (!tour.scene) return;
      const index = Math.max(0,tour.index);
      clearScene(tour);
      tour.failed = true;
      tour.section.dataset.tourMode = 'static';
      showChapter(tour,index,true);
      if (active === tour) scrollTop(scrollTarget(tour,index),false);
    });
  }

  window.addEventListener('portfolio:motion',event => {
    paused = Boolean(event.detail?.paused);
    if (paused) closeBoot(true);
    setMode();
  });
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('hashchange',followProjectHash);
  window.addEventListener('pagehide',event => {if (!event.persisted) clearScene(active);});

  if (documentRoot.dataset.boot === 'pending' && !paused) openBoot();
  else delete documentRoot.dataset.boot;
  setMode();
  if (location.hash) requestAnimationFrame(followProjectHash);
})();
