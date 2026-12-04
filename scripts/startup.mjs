#!/usr/bin/env node
/**
 * (0.6.11) What loads when (0.6.7–0.6.9), checked against a production
 * server:
 *  - first-load JS: the home page's own scripts (not the `noModule`
 *    polyfills), gzipped, within the budget (`--budget`, KB);
 *  - at the top, a fresh visit with the intro: no lamp button at the
 *    opening (LampToggle loads with the desk's lamp); the desk's chunk
 *    (deskSubsystem.js) in within 6 s of the intro's end; the house (its
 *    worker, the prebuilt mesh, the baked lightmap) not fetched while the
 *    visitor stays at the top (`houseMayLoad`: 8 s), then fetched within
 *    6 s of a first scroll;
 *  - entered lower (`?desk=0.6`): the desk's chunk in, the lamp button up
 *    and the house on its way, each within 15 s;
 *  - no console errors or warnings throughout.
 *
 * Usage: node scripts/startup.mjs [--base http://localhost:3001]
 *        [--budget 160] [--quiet]
 */
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { watchConsole } from './lib/console.mjs';
import { gpuArgs } from './lib/dropout.mjs';
import { parseArgs, sleep } from './lib/harness.mjs';

const args = parseArgs(process.argv.slice(2));
const BASE = String(args.base ?? 'http://localhost:3001').replace(/\/$/, '');
const QUIET = !!args.quiet;
const BUDGET_KB = Number(args.budget ?? 160);
const HOUSE = /houseWorker|\/house\/house\.bin|\/lightmap\/lightmap\.bin/;

const fails = [];
const info = [];
const fail = msg => fails.push(msg);

// First-load JS: what the home page's HTML asks for up front.
const html = await (await fetch(`${BASE}/`)).text();
const srcs = [...html.matchAll(/<script\b([^>]*)\bsrc="([^"]+\.js)"([^>]*)>/g)]
  .filter(m => !/noModule|nomodule/.test(m[1] + m[3]))
  .map(m => m[2]);
let gz = 0;
for (const src of new Set(srcs)) {
  const buf = Buffer.from(await (await fetch(new URL(src, BASE))).arrayBuffer());
  gz += gzipSync(buf).length;
}
const firstKB = gz / 1024;
info.push(`first-load ${firstKB.toFixed(1)} KB gz (${new Set(srcs).size} scripts)`);
if (firstKB > BUDGET_KB) fail(`first-load JS ${firstKB.toFixed(1)} KB gz over the ${BUDGET_KB} KB budget`);

const browser = await chromium.launch({ args: gpuArgs({}) });
try {
  // A fresh visit at the top, with the intro.
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const problems = watchConsole(page);
    const t0 = Date.now();
    let houseAt = null;
    page.on('request', r => {
      if (houseAt === null && HOUSE.test(r.url())) houseAt = Date.now() - t0;
    });
    await page.goto(`${BASE}/?adapt=0`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.intro === 'done', null, { timeout: 40000 }).catch(() => fail('top: the intro never finished'));
    const doneAt = Date.now() - t0;
    if (await page.locator('button[aria-label^="Lamp"]').count()) fail('top: the lamp button is up at the opening');
    const desk = await page.waitForFunction(() => window.__debugDesk?.().loaded, null, { timeout: 6000 }).then(() => Date.now() - t0, () => null);
    if (desk === null) fail('top: the desk chunk not in 6 s after the intro');
    else info.push(`desk chunk ${((desk - doneAt) / 1000).toFixed(1)} s after the intro`);
    // Idle at the top, well short of houseMayLoad's 8 s timer so the scroll
    // trigger below is distinguished from the idle fallback.
    await sleep(Math.max(0, doneAt + 3500 - (Date.now() - t0)));
    if (houseAt !== null) fail(`top: the house fetched at ${(houseAt / 1000).toFixed(1)} s, idle at the top`);
    const scrolledAt = Date.now() - t0;
    await page.mouse.move(720, 450);
    await page.mouse.wheel(0, 240);
    for (let i = 0; i < 35 && houseAt === null; i++) await sleep(100);
    if (houseAt === null) fail('top: the house not fetched within 3.5 s of the first scroll');
    else if (houseAt >= doneAt + 7800) fail(`top: house fetched at ${(houseAt / 1000).toFixed(1)} s (indistinguishable from 8 s idle timer)`);
    else info.push(`house fetched ${((houseAt - scrolledAt) / 1000).toFixed(1)} s after the first scroll`);
    for (const p of problems) fail(`top: ${p}`);
    await context.close();
  }
  // Entered lower.
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const problems = watchConsole(page);
    let house = false;
    page.on('request', r => {
      if (HOUSE.test(r.url())) house = true;
    });
    await page.goto(`${BASE}/?adapt=0&intro=0&desk=0.6`, { waitUntil: 'load' });
    if (!(await page.waitForFunction(() => window.__debugDesk?.().loaded, null, { timeout: 15000 }).then(() => true, () => false))) fail('desk: the desk chunk not in within 15 s');
    if (!(await page.waitForSelector('button[aria-label^="Lamp"]', { state: 'attached', timeout: 15000 }).then(() => true, () => false))) fail('desk: no lamp button within 15 s');
    for (let i = 0; i < 150 && !house; i++) await sleep(100);
    if (!house) fail('desk: the house not fetched within 15 s');
    for (const p of problems) fail(`desk: ${p}`);
    await context.close();
  }
} finally {
  await browser.close();
}

if (!QUIET || fails.length) for (const f of fails) console.log(`FAIL ${f}`);
console.log(`startup: ${fails.length ? `${fails.length} failed` : 'passed'} · ${info.join(' · ')}`);
process.exit(fails.length ? 1 : 0);
