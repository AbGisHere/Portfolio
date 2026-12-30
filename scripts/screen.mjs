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
 * And (0.6.81) what a visitor gets without the 3D scene: the stills
 * (`?renderer=stills`), their pictures loaded and lying under the OS, an app
 * opened on them; and a lost WebGL context, covered by them until the 3D
 * scene is back.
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

/** One page of its own, its problems collected into a row. */
async function alone(name, dv, theme, url, run) {
  const fails = [];
  const context = await browser.newContext({ viewport: { width: dv.width, height: dv.height }, deviceScaleFactor: dv.dpr });
  await seedTheme(context, theme);
  const page = await context.newPage();
  const problems = watchConsole(page);
  try {
    await page.goto(`${BASE}/${url}`, { waitUntil: 'load' });
    await run(page, fails, problems);
  } catch (e) {
    fails.push(String(e.message ?? e).split('\n')[0]);
  }
  fails.push(...problems);
  await context.close();
  if (!QUIET || fails.length) console.log(`${fails.length ? 'FAIL' : 'ok  '} ${name}${fails.length ? ` — ${fails.join('; ')}` : ''}`);
  return { name, fails };
}

const picture = () => {
  const img = document.querySelector('[data-still="screen"] img[data-on]');
  const r = img?.getBoundingClientRect();
  return img?.naturalWidth > 0 && r.width >= innerWidth - 1 && r.height >= innerHeight - 1;
};

const stills = (dv, theme) =>
  alone(`stills-${dv.name}-${theme}`, dv, theme, '?renderer=stills&desk=1&contact=0.02', async (page, fails) => {
    if (!(await page.waitForFunction(picture, null, { timeout: 20000 }).then(() => true, () => false))) return void fails.push('no picture filling the frame');
    const dock = page.locator('[data-dock="mail"]');
    await dock.waitFor({ state: 'attached', timeout: 15000 });
    await sleep(1500);
    const out = await page.evaluate(() => {
      const r = document.querySelector('[data-embed-screen]').getBoundingClientRect();
      return r.width < innerWidth * 0.4 || r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1;
    });
    if (out) fails.push("the OS isn't on the pictured screen");
    await dock.evaluate(el => el.click());
    if (!(await page.locator('textarea[name="message"]').waitFor({ timeout: 8000 }).then(() => true, () => false))) fails.push("Mail didn't open");
  });

const recovery = (dv, theme) =>
  alone(`context-lost-${dv.name}-${theme}`, dv, theme, '?adapt=0&intro=0&desk=1&contact=0.02', async (page, fails, problems) => {
    await page.waitForFunction(() => window.__debugScreen?.().ready, null, { timeout: 60000 });
    const before = problems.length;
    await page.evaluate(() => document.querySelector('[data-renderer="gl"] canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    if (!(await page.waitForFunction(picture, null, { timeout: 10000 }).then(() => true, () => false))) fails.push('no stills over the lost scene');
    if (!(await page.waitForFunction(() => window.__debugScreen?.().ready, null, { timeout: 60000 }).then(() => true, () => false))) fails.push('the 3D scene never came back');
    problems.splice(before); // the browser's own words on the lost context
  });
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
  // Together: pictures and one context lost, nothing timed here.
  cases.push(...(await Promise.all([
    ...DEVICES.map((dv, i) => stills(dv, THEMES[i % THEMES.length])),
    recovery(DEVICES[0], THEMES[0]),
  ])));
} finally {
  await browser.close();
}

const failed = cases.filter(c => c.fails.length).length;
const rd = cases.filter(c => 'redrawsPerSec' in c).map(c => `${c.name} ${c.redrawsPerSec ?? '–'}/s`).join(', ');
console.log(`screen: ${cases.length - failed}/${cases.length} passed · redraws at rest ${rd}`);
process.exit(failed ? 1 : 0);
