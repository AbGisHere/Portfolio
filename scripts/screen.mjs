#!/usr/bin/env node
/**
 * (0.6.11) The device screen (0.6.x), checked on the open laptop
 * (1440×900@2) and the iPhone Duo (393×852@3), by day and by night:
 *  - the renderer draws the screen (`__debugScreen().ready`, no `failed`),
 *    on the right device;
 *  - the screen isn't blank: the frame's middle (where the screen sits at
 *    desk=1) has the wallpaper's spread of tones;
 *  - the OS laid over it, on the laptop and (0.6.30) the Duo: the menu bar
 *    and the dock, and Control Centre opening from its icon with its
 *    switches; Spotlight opening on ⌘K, finding Settings and opening it;
 *  - at rest, its texture redrawn only on a change (info: redraws a second
 *    over 3 s; 0.6.6);
 *  - no console errors or warnings.
 *
 * Usage: node scripts/screen.mjs [--base http://localhost:3001]
 *        [--themes day,night] [--quiet]
 */
import { chromium } from '@playwright/test';
import { watchConsole } from './lib/console.mjs';
import { gpuArgs } from './lib/dropout.mjs';
import { parseArgs, seedTheme, sleep } from './lib/harness.mjs';

const args = parseArgs(process.argv.slice(2));
const BASE = String(args.base ?? 'http://localhost:3001').replace(/\/$/, '');
const QUIET = !!args.quiet;
const THEMES = String(args.themes ?? 'day,night').split(',');
const DEVICES = [
  { name: 'laptop', device: 'laptop', width: 1440, height: 900, dpr: 2, shell: true },
  { name: 'duo', device: 'tablet', width: 393, height: 852, dpr: 3, shell: true },
];

/** The luminance spread (std, 0–255) of the frame's middle third. */
async function spread(page) {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async src => {
    const img = new Image();
    img.src = `data:image/png;base64,${src}`;
    await img.decode();
    const w = Math.floor(img.width / 3);
    const h = Math.floor(img.height / 3);
    const c = new OffscreenCanvas(w, h);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, w, h, w, h, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    let s = 0;
    let s2 = 0;
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      s += l;
      s2 += l * l;
    }
    return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2));
  }, png);
}

const browser = await chromium.launch({ args: gpuArgs({}) });
const cases = [];
try {
  for (const theme of THEMES) {
    for (const dv of DEVICES) {
      const name = `${dv.name}-${theme}`;
      const fails = [];
      const row = { name };
      const context = await browser.newContext({ viewport: { width: dv.width, height: dv.height }, deviceScaleFactor: dv.dpr });
      await seedTheme(context, theme);
      const page = await context.newPage();
      const problems = watchConsole(page);
      try {
        await page.goto(`${BASE}/?adapt=0&intro=0&desk=1`, { waitUntil: 'load' });
        const ok = await page.waitForFunction(() => window.__debugScreen?.().ready, null, { timeout: 45000 }).then(() => true, () => false);
        const st = await page.evaluate(() => window.__debugScreen?.() ?? null);
        if (!ok) fails.push(`screen never ready (${JSON.stringify(st)})`);
        if (st?.failed) fails.push('screen failed');
        if (st && st.device !== dv.device) fails.push(`device ${st.device}, not ${dv.device}`);
        await sleep(1500);
        row.spread = Math.round(await spread(page));
        if (row.spread < 6) fails.push(`the screen's middle is flat (std ${row.spread})`);
        const r0 = (await page.evaluate(() => window.__debugScreen?.().redraws)) ?? 0;
        await sleep(3000);
        const r1 = (await page.evaluate(() => window.__debugScreen?.().redraws)) ?? 0;
        row.redrawsPerSec = Math.round(((r1 - r0) / 3) * 10) / 10;
        if (dv.shell) {
          for (const sel of ['nav[aria-label="Menu bar"]', 'nav[aria-label="Dock"]']) {
            if (!(await page.locator(sel).count())) fails.push(`no ${sel}`);
          }
          // The Duo's names its battery too ("Control Centre. Battery 80%").
          const cc = page.locator('button[aria-label^="Control Centre"]');
          if (!(await cc.count())) fails.push('no Control Centre icon');
          else {
            await cc.first().evaluate(el => el.click());
            const sw = await page.waitForSelector('[role="switch"]', { state: 'attached', timeout: 5000 }).then(() => true, () => false);
            if (!sw) fails.push('Control Centre opened no switches');
          }
          // Spotlight (2026-12-25): its key, a search, and Return opening it.
          await page.keyboard.press('Meta+k');
          const field = page.locator('input[role="combobox"]');
          if (!(await field.waitFor({ timeout: 5000 }).then(() => true, () => false))) fails.push('⌘K opened no Spotlight');
          else {
            await page.keyboard.type('settings', { delay: 20 });
            const hit = await page.locator('#spotlight-on', { hasText: 'Settings' }).waitFor({ timeout: 5000 }).then(() => true, () => false);
            if (!hit) fails.push('Spotlight found no Settings');
            await page.keyboard.press('Enter');
            const win = await page.locator('#spotlight-list').waitFor({ state: 'detached', timeout: 5000 }).then(() => page.getByRole('dialog', { name: 'Settings' }).or(page.locator('section[aria-label="Settings"]')).first().waitFor({ timeout: 5000 })).then(() => true, () => false);
            if (!win) fails.push('Spotlight opened no Settings');
          }
        }
      } catch (e) {
        fails.push(String(e.message ?? e).split('\n')[0]);
      }
      for (const p of problems) fails.push(p);
      row.fails = fails;
      cases.push(row);
      if (!QUIET || fails.length) {
        console.log(`${fails.length ? 'FAIL' : 'ok  '} ${name}: spread ${row.spread ?? '–'} · redraws ${row.redrawsPerSec ?? '–'}/s at rest${fails.length ? ` — ${fails.join('; ')}` : ''}`);
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}

const failed = cases.filter(c => c.fails.length).length;
const rd = cases.map(c => `${c.name} ${c.redrawsPerSec ?? '–'}/s`).join(', ');
console.log(`screen: ${cases.length - failed}/${cases.length} passed · redraws at rest ${rd}`);
process.exit(failed ? 1 : 0);
