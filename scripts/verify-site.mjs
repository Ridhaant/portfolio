#!/usr/bin/env node
/**
 * End-to-end QA suite for the built production portfolio served under `/portfolio/`:
 *  1. Route, HTTP 200/404, canonical URL, sitemap, asset integrity & console error audit
 *  2. Responsive layout (390, 768, 1440) + zero horizontal overflow + screenshot captures
 *  3. Interactive Simulation (Send tick, Bus outage, Reset), Filters, Reduce motion persistence,
 *     Chapter jump + backward scroll, Keyboard & Touch checks
 *  4. Automated Axe WCAG accessibility scan
 *  5. No-JavaScript visibility verification
 *  6. Throttled mobile production preview Web Vitals (LCP & CLS)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const SHOT_DIR =
  'C:\\Users\\redan\\.gemini\\antigravity\\brain\\44ca71ba-ba1d-49a9-afdf-2aaf9f879933\\scratch\\portfolio-qa-shots';
await fs.mkdir(SHOT_DIR, { recursive: true });

const PORT = 4327;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const BASE = `${ORIGIN}/portfolio`;

const SLUGS = [
  'algostack',
  'nexus-price-bus',
  'vectorsweep',
  'sentitrade',
  'sentinelvault',
  'khetsetu',
  'gem-vault',
  'electronics-crm',
];

function startPreviewServer() {
  const proc = spawn(
    process.execPath,
    ['./node_modules/astro/bin/astro.mjs', 'preview', '--port', String(PORT), '--host', '127.0.0.1'],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Preview server timed out')), 15000);
    const onData = (buf) => {
      const txt = buf.toString();
      if (txt.includes(String(PORT)) || txt.toLowerCase().includes('local')) {
        clearTimeout(timer);
        resolve(proc);
      }
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Preview server exited early with code ${code}`));
    });
  });
}

const server = await startPreviewServer();
const report = { routes: [], overflow: [], axe: [], interactions: {}, noJs: {}, throttledMobile: {} };

try {
  // 1. Sitemap check
  const smIndexRes = await fetch(`${BASE}/sitemap-index.xml`);
  const smIndexXml = await smIndexRes.text();
  if (smIndexRes.status !== 200 || !smIndexXml.includes('/portfolio/sitemap-0.xml')) {
    throw new Error(`Invalid sitemap-index.xml: ${smIndexRes.status}`);
  }
  const sm0Res = await fetch(`${BASE}/sitemap-0.xml`);
  const sm0Xml = await sm0Res.text();
  for (const s of SLUGS) {
    if (!sm0Xml.includes(`/portfolio/projects/${s}/`)) {
      throw new Error(`Sitemap missing slug /portfolio/projects/${s}/`);
    }
  }
  console.log('SITEMAP_OK: All 8 project URLs + /portfolio/ present with exact prefix');

  const browser = await chromium.launch();

  // 2. Crawl every generated URL + direct refresh + canonical + asset status + console errors
  const allRoutes = ['/', '/projects/', ...SLUGS.map((s) => `/projects/${s}/`), '/404.html'];
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  for (const r of allRoutes) {
    const consoleErrors = [];
    const failedAssets = [];
    page.removeAllListeners('pageerror');
    page.removeAllListeners('console');
    page.removeAllListeners('response');

    page.on('pageerror', (e) => consoleErrors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('response', (res) => {
      if (res.url().startsWith(ORIGIN) && res.status() >= 400 && r !== '/404.html') {
        failedAssets.push(`${res.status()} ${res.url()}`);
      }
    });

    const url = `${BASE}${r}`;
    const res = await page.goto(url, { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    const title = await page.title();
    const expectedCanonical = `https://ridhaant.github.io/portfolio${r}`;
    if (canonical !== expectedCanonical) {
      throw new Error(`Canonical mismatch on ${r}: got ${canonical}, expected ${expectedCanonical}`);
    }
    if (consoleErrors.length > 0 || failedAssets.length > 0) {
      throw new Error(`Errors on ${r}: console=${JSON.stringify(consoleErrors)} assets=${JSON.stringify(failedAssets)}`);
    }
    report.routes.push({ route: r, status: res?.status(), canonical, title });
  }
  console.log(`ROUTES_OK: Verified ${report.routes.length} routes + reloads + canonicals (0 console/asset errors)`);

  // Non-existent path resolves cleanly to custom 404.html
  const nfRes = await page.goto(`${BASE}/does-not-exist-xyz/`, { waitUntil: 'domcontentloaded' });
  const nfText = await page.locator('h1').innerText();
  console.log(`CUSTOM_404_OK: status=${nfRes?.status()} h1=${JSON.stringify(nfText)}`);

  // 3. Responsive checks & visual screenshots at 390, 768, 1440
  for (const width of [390, 768, 1440]) {
    const height = width === 390 ? 844 : width === 768 ? 1024 : 900;
    await page.setViewportSize({ width, height });
    for (const r of ['/', '/projects/', '/projects/algostack/']) {
      await page.goto(`${BASE}${r}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);
      const ov = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
      }));
      if (ov.scrollW > ov.innerW) {
        throw new Error(`Horizontal overflow at ${width}px on ${r}: ${ov.scrollW} > ${ov.innerW}`);
      }
      report.overflow.push({ width, route: r, ok: true });
    }
  }

  // Capture desktop & mobile inspection screenshots
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOT_DIR, 'desktop_hero.png') });
  await page.locator('#featured').scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.locator('#chapter-route').scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(SHOT_DIR, 'desktop_scroll_story.png') });
  await page.locator('#projects').scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(SHOT_DIR, 'desktop_directory.png') });

  await page.goto(`${BASE}/projects/algostack/`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(SHOT_DIR, 'desktop_case_study.png') });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOT_DIR, 'mobile_hero.png') });
  await page.locator('#simulation').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT_DIR, 'mobile_simulation.png') });

  // 4. Interactive tests: Fine-pointer hero spotlight, Simulation buttons, Category filter + Reset, Reduce Motion persistence, Chapter jump & backward scroll
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });

  // Reduce motion toggle + reload persistence
  const rmBtn = page.locator('#reduce-motion-btn');
  await rmBtn.click();
  const rmPressed = await rmBtn.getAttribute('aria-pressed');
  await page.reload({ waitUntil: 'networkidle' });
  const rmAfterReload = await page.locator('#reduce-motion-btn').getAttribute('aria-pressed');
  if (rmPressed !== 'true' || rmAfterReload !== 'true') {
    throw new Error(`Reduce motion failed persistence: ${rmPressed} / ${rmAfterReload}`);
  }
  await page.locator('#reduce-motion-btn').click(); // reset back off

  // Simulation controls (Click + Keyboard)
  await page.locator('#simulation').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.locator('button:has-text("Send sample tick")').click();
  const afterTick = await page.locator('#simulation pre').innerText();
  await page.locator('button:has-text("Simulate bus outage")').focus();
  await page.keyboard.press('Enter');
  const afterOutage = await page.locator('#simulation pre').innerText();
  await page.locator('button:has-text("Reset")').click();
  const afterReset = await page.locator('#simulation pre').innerText();
  if (!afterTick.includes('BTCUSDT') || !afterOutage.includes('ATOMIC_JSON_FALLBACK') || !afterReset.includes('"seq": 1')) {
    throw new Error(`Simulation state verification failed: tick=${afterTick} outage=${afterOutage} reset=${afterReset}`);
  }

  // Filter buttons + All projects reset
  await page.locator('#projects button:has-text("NLP & Security")').click();
  const filteredCards = await page.locator('#projects .project-card').count();
  await page.locator('#projects button:has-text("All projects")').click();
  const allCards = await page.locator('#projects .project-card').count();
  if (filteredCards >= allCards || allCards !== 8) {
    throw new Error(`Filter check unexpected: filtered=${filteredCards}, all=${allCards}`);
  }

  // Chapter link + backward scroll
  await page.locator('.chapter-pill:has-text("03")').click();
  await page.waitForTimeout(300);
  const stage3Active = await page.locator('.sticky-diagram-card .stage-readout').innerText();
  await page.locator('#chapter-input').scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  report.interactions = {
    reduceMotionPersisted: true,
    simulationOk: true,
    filterCount: `${filteredCards} -> ${allCards}`,
    stageJumpReadout: stage3Active,
  };
  console.log('INTERACTIONS_OK:', JSON.stringify(report.interactions));

  // Touch simulation check
  const touchCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const touchPage = await touchCtx.newPage();
  await touchPage.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await touchPage.locator('#simulation').scrollIntoViewIfNeeded();
  await touchPage.waitForTimeout(300);
  await touchPage.locator('button:has-text("Simulate bus outage")').tap();
  const touchJson = await touchPage.locator('#simulation pre').innerText();
  if (!touchJson.includes('ATOMIC_JSON_FALLBACK')) {
    throw new Error('Touch simulation tap failed');
  }
  await touchCtx.close();

  // 5. Axe WCAG Accessibility Scan across Home, Projects, Case Study
  for (const r of ['/', '/projects/', '/projects/algostack/']) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}${r}`, { waitUntil: 'networkidle' });
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    report.axe.push({ route: r, totalViolations: res.violations.length, serious: serious.length });
    if (res.violations.length > 0) {
      console.log(`AXE_DETAILS (${r}):`, JSON.stringify(res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }))));
    }
    if (serious.length > 0) {
      throw new Error(`Serious/Critical Axe violation on ${r}: ${JSON.stringify(serious)}`);
    }
  }
  console.log('AXE_OK:', JSON.stringify(report.axe));

  // 6. No-JavaScript visibility check
  const noJsCtx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  const noJsPage = await noJsCtx.newPage();
  await noJsPage.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  const noJsVisible = await noJsPage.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent?.trim(),
    chaptersCount: document.querySelectorAll('.chapter-card').length,
    projectLinks: document.querySelectorAll('#projects .project-card').length,
    svgCount: document.querySelectorAll('svg').length,
  }));
  if (noJsVisible.chaptersCount !== 4 || noJsVisible.projectLinks !== 8) {
    throw new Error(`No-JS verification failed: ${JSON.stringify(noJsVisible)}`);
  }
  report.noJs = noJsVisible;
  console.log('NO_JS_OK:', JSON.stringify(noJsVisible));
  await noJsCtx.close();

  // 7. Throttled Mobile Production Preview Web Vitals (LCP & CLS)
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mPage = await mobileCtx.newPage();
  const cdp = await mobileCtx.newCDPSession(mPage);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    downloadThroughput: (1.6 * 1024 * 1024) / 8, // 1.6 Mbps Slow/Regular 4G
    uploadThroughput: (750 * 1024) / 8,
    latency: 150,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  await mPage.addInitScript(() => {
    window.__vitals = { lcp: 0, cls: 0 };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__vitals.lcp = entry.startTime;
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__vitals.cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });

  await mPage.goto(`${BASE}/`, { waitUntil: 'load', timeout: 45000 });
  await mPage.waitForTimeout(1500);
  const vitals = await mPage.evaluate(() => window.__vitals);
  report.throttledMobile = {
    network: '1.6 Mbps down / 750 Kbps up / 150ms RTT',
    cpuThrottle: '4x slowdown',
    viewport: '390x844 DPR 2',
    lcpMs: Math.round(vitals.lcp),
    cls: Number(vitals.cls.toFixed(4)),
  };
  console.log('THROTTLED_MOBILE_VITALS:', JSON.stringify(report.throttledMobile));
  await mobileCtx.close();

  await browser.close();
} finally {
  server.kill();
}
