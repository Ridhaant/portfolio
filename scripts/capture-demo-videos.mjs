#!/usr/bin/env node
/**
 * Captures real muted MP4 & WebM walkthrough recordings of deployed interactive web apps
 * using headless Chromium + ffmpeg, automatically trimming the blank initial navigation frame
 * so frame 0 opens directly on the rendered application.
 *
 * Outputs into public/videos/:
 *   - khetsetu-walkthrough.{mp4,webm,vtt}
 *   - electronics-crm-walkthrough.{mp4,webm,vtt}
 *   - gem-vault-walkthrough.{mp4,webm,vtt}
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const VID_DIR = path.resolve('public/videos');
const TMP_DIR = path.resolve('tmp-video-raw');
await fs.mkdir(VID_DIR, { recursive: true });
await fs.mkdir(TMP_DIR, { recursive: true });

function transcode(rawWebm, baseName, trimSeconds) {
  const ss = Math.max(0.2, Number(trimSeconds.toFixed(2)));
  const mp4Out = path.join(VID_DIR, `${baseName}.mp4`);
  const webmOut = path.join(VID_DIR, `${baseName}.webm`);
  const frameCheckOut = path.join(TMP_DIR, `${baseName}-frame0.png`);

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-ss',
      String(ss),
      '-i',
      rawWebm,
      '-an',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '25',
      '-preset',
      'veryfast',
      '-movflags',
      '+faststart',
      '-vf',
      'scale=960:540',
      mp4Out,
    ],
    { stdio: 'ignore' },
  );
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-ss',
      String(ss),
      '-i',
      rawWebm,
      '-an',
      '-c:v',
      'libvpx-vp9',
      '-crf',
      '33',
      '-b:v',
      '0',
      '-vf',
      'scale=960:540',
      webmOut,
    ],
    { stdio: 'ignore' },
  );
  execFileSync('ffmpeg', ['-y', '-ss', '0.4', '-i', mp4Out, '-vframes', '1', frameCheckOut], {
    stdio: 'ignore',
  });
}

const browser = await chromium.launch();

try {
  // 1. KhetSetu Live Walkthrough
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: TMP_DIR, size: { width: 960, height: 540 } },
    });
    const recStart = Date.now();
    const page = await ctx.newPage();
    await page.goto('https://ridhaant.github.io/khetsetu/', { waitUntil: 'networkidle', timeout: 35000 });
    await page.waitForTimeout(500);
    const trimSec = (Date.now() - recStart) / 1000;
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.scrollBy({ top: 700, behavior: 'smooth' }));
    await page.waitForTimeout(1600);
    const hiBtn = page.locator('button:has-text("हिन्दी")').first();
    if (await hiBtn.isVisible().catch(() => false)) {
      await hiBtn.click();
      await page.waitForTimeout(1400);
    }
    const enBtn = page.locator('button:has-text("English")').first();
    if (await enBtn.isVisible().catch(() => false)) {
      await enBtn.click();
      await page.waitForTimeout(1100);
    }
    const raw = await page.video().path();
    await ctx.close();
    transcode(raw, 'khetsetu-walkthrough', trimSec);
    await fs.writeFile(
      path.join(VID_DIR, 'khetsetu-walkthrough.vtt'),
      `WEBVTT\n\n00:00.000 --> 00:02.000\nKhetSetu 89-crop bilingual Indian produce marketplace directory.\n\n00:02.000 --> 00:04.000\nLive Hindi Devanagari and English interface translation.\n`,
    );
    console.log(`CAPTURED: khetsetu-walkthrough (trimmed ${trimSec.toFixed(2)}s lead-in)`);
  }

  // 2. Electronics CRM Live Walkthrough (trim BEFORE dashboard screenshot)
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: TMP_DIR, size: { width: 960, height: 540 } },
    });
    const recStart = Date.now();
    const page = await ctx.newPage();
    await page.goto('https://ridhaant.github.io/Electronics-Crm-/', { waitUntil: 'networkidle', timeout: 35000 });
    await page.waitForTimeout(300);
    const emailInput = page.locator('input[type="email"]');
    if (await emailInput.isVisible().catch(() => false)) {
      await emailInput.fill('owner@soneja.com');
      await page.locator('input[type="password"]').fill('Soneja@123');
      await page.locator('button[type="submit"]').click();
      await page.waitForTimeout(1200);
    }
    const trimSec = (Date.now() - recStart) / 1000;
    await page.waitForTimeout(1300);
    for (const tabText of ['Sales', 'Inventory', 'Analytics & Reports']) {
      const navBtn = page.locator(`nav button:has-text("${tabText}"), a:has-text("${tabText}")`).first();
      if (await navBtn.isVisible().catch(() => false)) {
        await navBtn.click();
        await page.waitForTimeout(1250);
      }
    }
    const raw = await page.video().path();
    await ctx.close();
    transcode(raw, 'electronics-crm-walkthrough', trimSec);
    await fs.writeFile(
      path.join(VID_DIR, 'electronics-crm-walkthrough.vtt'),
      `WEBVTT\n\n00:00.000 --> 00:02.000\nElectronics CRM authenticated executive overview dashboard.\n\n00:02.000 --> 00:04.500\nDealer sales credit tracking, inventory stock deficits, and 18% GST P&L report.\n`,
    );
    console.log(`CAPTURED: electronics-crm-walkthrough (trimmed ${trimSec.toFixed(2)}s lead-in)`);
  }

  // 3. Gem-Vault Live Walkthrough
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: TMP_DIR, size: { width: 960, height: 540 } },
    });
    const recStart = Date.now();
    const page = await ctx.newPage();
    await page.goto('https://ridhaant.github.io/Gem-Vault/', { waitUntil: 'networkidle', timeout: 35000 });
    await page.waitForTimeout(500);
    const trimSec = (Date.now() - recStart) / 1000;
    await page.waitForTimeout(1300);
    const unlockInput = page.locator('input[type="password"]').first();
    if (await unlockInput.isVisible().catch(() => false)) {
      await unlockInput.fill('2014');
      await page.locator('button:has-text("Unlock")').first().click();
      await page.waitForTimeout(3200);
    }
    for (const label of ['Sales & Approvals', 'Profit & Analytics']) {
      const btn = page.locator(`button:has-text("${label}"), a:has-text("${label}")`).first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click();
        await page.waitForTimeout(1300);
      }
    }
    const raw = await page.video().path();
    await ctx.close();
    transcode(raw, 'gem-vault-walkthrough', trimSec);
    await fs.writeFile(
      path.join(VID_DIR, 'gem-vault-walkthrough.vtt'),
      `WEBVTT\n\n00:00.000 --> 00:02.400\nGem-Vault 3D WebGL emerald gate and air-gapped vault unlock (PIN 2014).\n\n00:02.400 --> 00:05.500\nBox & Packet Master, multi-currency sales, and consolidated profit waterfall.\n`,
    );
    console.log(`CAPTURED: gem-vault-walkthrough (trimmed ${trimSec.toFixed(2)}s lead-in)`);
  }
} finally {
  await browser.close();
}
