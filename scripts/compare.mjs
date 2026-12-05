#!/usr/bin/env node
/**
 * (0.6.15) Builds side by side: what each one downloads, how fast it gets
 * ready, how often it redraws at rest and what a full redraw costs the GPU.
 * Point it at production servers, one per build (a worktree each, its own
 * `NEXT_DIST_DIR` and port), and it prints four tables, one column a build:
 *
 *  - Downloads: the prebuilt house, the shipped lightmap and the icon (as
 *    served), first-load JS (the home page's own scripts, gzipped), and all
 *    the JS a cold visit entered at the pool fetches by the time the house
 *    is ready (gzipped);
 *  - Loading (median of --runs): the house ready entered at the pool, at
 *    1440×900@2 and phone size (393×852@3, touch); the intro done on a fresh
 *    visit; the JS heap once the house is ready;
 *  - At rest: frames that draw per second and draw calls a frame, over 5 s,
 *    8 s after loading (no `?adapt=0`: each build naps as a visitor's
 *    would); the laptop screen's redraws over that window;
 *  - GPU time per full redraw (`?bench=60&still=0`, net of the bench's own
 *    base, ms, median of --runs).
 *
 * Usage: node scripts/compare.mjs --bases 0.6.14=http://localhost:3192,now=http://localhost:3191
 *        [--runs 3] [--only downloads,loading,rest,gpu] [--json out.json]
 */
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { gpuArgs } from './lib/dropout.mjs';
import { parseArgs, sleep } from './lib/harness.mjs';

const args = parseArgs(process.argv.slice(2));
if (!args.bases) {
  console.log('Usage: node scripts/compare.mjs --bases label=url,label=url [--runs 3] [--only downloads,loading,rest,gpu] [--json out.json]');
  process.exit(1);
}
const BASES = String(args.bases).split(',').map(s => {
  const i = s.indexOf('=');
  return i > 0 ? [s.slice(0, i), s.slice(i + 1).replace(/\/$/, '')] : [s, s.replace(/\/$/, '')];
});
const RUNS = Math.max(1, Number(args.runs ?? 3));
const ONLY = new Set(String(args.only ?? 'downloads,loading,rest,gpu').split(','));
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

const med = a => {
  const v = a.filter(x => Number.isFinite(x)).sort((x, y) => x - y);
  return v.length ? v[v.length >> 1] : NaN;
};
const kb = n => (Number.isFinite(n) ? `${(n / 1024).toFixed(1)} KB` : '–');
const mb = n => (Number.isFinite(n) ? `${(n / 1048576).toFixed(2)} MB` : '–');
const sec = n => (Number.isFinite(n) ? `${(n / 1000).toFixed(2)} s` : '–');

async function bytesOf(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return NaN;
    return (await res.arrayBuffer()).byteLength;
  } catch {
    return NaN;
  }
}
const gzCache = new Map();
async function gzOf(url) {
  if (gzCache.has(url)) return gzCache.get(url);
  let n = NaN;
  try {
    const res = await fetch(url);
    if (res.ok) n = gzipSync(Buffer.from(await res.arrayBuffer())).length;
  } catch {
    // left NaN
  }
  gzCache.set(url, n);
  return n;
}

/** A cold visit entered at the pool: time to the house ready, the JS it fetched, the heap. */
async function coldPool(browser, base, opts) {
  const context = await browser.newContext(opts);
  const page = await context.newPage();
  const js = new Set();
  page.on('response', r => { if (/\/_next\/static\/.*\.js(\?|$)/.test(r.url())) js.add(r.url()); });
  const t0 = Date.now();
  let ready = NaN;
  try {
    await page.goto(`${base}/?intro=0&contact=0.6&theme=night`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__debugHouse?.().ready, null, { timeout: 120000, polling: 50 });
    ready = Date.now() - t0;
  } catch {
    // ready stays NaN
  }
  await sleep(1500);
  const heap = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? NaN).catch(() => NaN);
  await context.close();
  return { ready, heap, js: [...js] };
}

async function introDone(browser, base) {
  const context = await browser.newContext(DESKTOP);
  const page = await context.newPage();
  const t0 = Date.now();
  let t = NaN;
  try {
    await page.goto(`${base}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.intro === 'done', null, { timeout: 60000, polling: 50 });
    t = Date.now() - t0;
  } catch {
    // t stays NaN
  }
  await context.close();
  return t;
}

const REST = [
  ['Opening', 'scroll=0&theme=night'],
  ['Desk', 'desk=0.6&theme=night'],
  ['Laptop', 'desk=1&theme=night'],
  ['Pool, night', 'contact=0.6&theme=night'],
  ['Pool, day', 'contact=0.6&theme=day'],
];

async function restRate(browser, base, q) {
  const context = await browser.newContext(DESKTOP);
  const page = await context.newPage();
  try {
    await page.goto(`${base}/?intro=0&${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => { const h = window.__debugHouse?.(); return !h || !h.houseBuilt || h.ready; }, null, { timeout: 120000 }).catch(() => {});
    await sleep(8000);
    // (0.6.20) Past 8 s at the top the house starts loading and warming in
    // the background (houseMayLoad); counting then measured that warm-up,
    // not the view at rest (0.6.15's "8 calls at the opening"). Wait it out.
    await page.waitForSelector('[data-house-ready="true"]', { timeout: 60000 }).catch(() => {});
    await sleep(2000);
    return await page.evaluate(() => new Promise(res => {
      const gl = document.querySelector('[data-renderer="gl"] canvas')?.getContext('webgl2');
      if (!gl) return res(null);
      const fns = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'blitFramebuffer'];
      const orig = {};
      let calls = 0;
      for (const f of fns) { const o = gl[f].bind(gl); orig[f] = gl[f]; gl[f] = (...a) => { calls++; return o(...a); }; }
      let drawn = 0, total = 0, seen = 0;
      const s0 = window.__debugScreen?.().redraws ?? null;
      const t0 = performance.now();
      const tick = () => {
        if (calls > seen) { drawn++; total += calls - seen; seen = calls; }
        if (performance.now() - t0 < 5000) requestAnimationFrame(tick);
        else {
          Object.assign(gl, orig);
          const s = (performance.now() - t0) / 1000;
          const s1 = window.__debugScreen?.().redraws ?? null;
          res({ perSec: drawn / s, calls: drawn ? total / drawn : 0, screenPerSec: s0 != null && s1 != null ? (s1 - s0) / s : null });
        }
      };
      requestAnimationFrame(tick);
    }));
  } catch {
    return null;
  } finally {
    await context.close();
  }
}

const GPU = [
  ['Opening, day', 'scroll=0&theme=day', DESKTOP],
  ['Opening, night', 'scroll=0&theme=night', DESKTOP],
  ['Laptop, night', 'desk=1&theme=night', DESKTOP],
  ['Desk, day', 'desk=0.6&theme=day', DESKTOP],
  ['Pool, night', 'contact=0.6&theme=night', DESKTOP],
  ['Pool, day', 'contact=0.6&theme=day', DESKTOP],
  ['Duo (393×852@3)', 'desk=1&theme=night', { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3 }],
];

async function gpuMs(browser, base, q, opts) {
  const context = await browser.newContext(opts);
  const page = await context.newPage();
  try {
    await page.goto(`${base}/?intro=0&adapt=0&still=0&bench=60&${q}`, { waitUntil: 'load' });
    const r = await page.waitForFunction(() => {
      const h = document.querySelector('[data-bench]');
      return h && h.dataset.bench && [h.dataset.bench, h.dataset.benchBase];
    }, null, { timeout: 120000, polling: 250 }).then(h => h.jsonValue());
    return parseFloat(r[0]) - parseFloat(r[1]);
  } catch {
    return NaN;
  } finally {
    await context.close();
  }
}

/** One table: rows of [label, ...a value per build]. */
function table(title, rows) {
  const head = ['', ...BASES.map(([l]) => l)];
  const all = [head, ...rows.map(r => r.map(String))];
  const w = head.map((_, c) => Math.max(...all.map(r => r[c].length)));
  const line = r => `  ${r.map((v, c) => (c ? v.padStart(w[c]) : v.padEnd(w[c]))).join('  │  ')}`;
  console.log(`\n${title}\n`);
  console.log(line(head));
  console.log(`  ${w.map(n => '─'.repeat(n)).join('──┼──')}`);
  for (const r of rows) console.log(line(r.map(String)));
}

const result = { bases: Object.fromEntries(BASES), runs: RUNS };
const browser = await chromium.launch({ args: gpuArgs({}) });
try {
  const per = Object.fromEntries(BASES.map(([l]) => [l, {}]));

  if (ONLY.has('downloads') || ONLY.has('loading')) {
    for (const [label, base] of BASES) {
      const p = per[label];
      const desk = [];
      const phone = [];
      for (let i = 0; i < RUNS; i++) desk.push(await coldPool(browser, base, DESKTOP));
      if (ONLY.has('loading')) for (let i = 0; i < RUNS; i++) phone.push(await coldPool(browser, base, PHONE));
      p.readyDesk = med(desk.map(r => r.ready));
      p.readyPhone = med(phone.map(r => r.ready));
      p.heap = med(desk.map(r => r.heap));
      p.js = [...new Set(desk.flatMap(r => r.js))];
      if (ONLY.has('loading')) {
        const intro = [];
        for (let i = 0; i < RUNS; i++) intro.push(await introDone(browser, base));
        p.intro = med(intro);
      }
    }
  }

  if (ONLY.has('downloads')) {
    for (const [label, base] of BASES) {
      const p = per[label];
      p.house = await bytesOf(`${base}/house/house.bin.gz`);
      p.lightmap = await bytesOf(`${base}/lightmap/lightmap.bin.gz`);
      p.icon = await bytesOf(`${base}/icon.svg`);
      const html = await (await fetch(`${base}/`)).text();
      const first = [...new Set([...html.matchAll(/<script\b([^>]*)\bsrc="([^"]+\.js)"([^>]*)>/g)]
        .filter(m => !/nomodule/i.test(m[1] + m[3])).map(m => new URL(m[2], base).href))];
      p.firstJs = 0;
      for (const u of first) p.firstJs += await gzOf(u);
      p.poolJs = 0;
      for (const u of p.js) p.poolJs += await gzOf(u);
      p.poolJsFiles = p.js.length;
    }
    table('Downloads', [
      ['house.bin.gz', ...BASES.map(([l]) => mb(per[l].house))],
      ['lightmap.bin.gz', ...BASES.map(([l]) => mb(per[l].lightmap))],
      ['House + lightmap', ...BASES.map(([l]) => mb(per[l].house + per[l].lightmap))],
      ['icon.svg', ...BASES.map(([l]) => kb(per[l].icon))],
      ['First-load JS (gz)', ...BASES.map(([l]) => kb(per[l].firstJs))],
      ['JS by house ready, at the pool (gz)', ...BASES.map(([l]) => `${kb(per[l].poolJs)} (${per[l].poolJsFiles} files)`)],
    ]);
  }

  if (ONLY.has('loading')) {
    table(`Loading (median of ${RUNS})`, [
      ['House ready, entered at the pool', ...BASES.map(([l]) => sec(per[l].readyDesk))],
      ['Same, phone size (393×852@3, touch)', ...BASES.map(([l]) => sec(per[l].readyPhone))],
      ['Intro done, fresh visit', ...BASES.map(([l]) => sec(per[l].intro))],
      ['JS heap, house ready', ...BASES.map(([l]) => mb(per[l].heap))],
    ]);
  }

  if (ONLY.has('rest')) {
    for (const [label, base] of BASES) {
      per[label].rest = {};
      for (const [name, q] of REST) per[label].rest[name] = await restRate(browser, base, q);
    }
    const fmt = r => (r ? `${r.perSec.toFixed(1)} (${Math.round(r.calls)})` : '–');
    table('At rest: frames drawn per second (draw calls a frame)', [
      ...REST.map(([name]) => [name, ...BASES.map(([l]) => fmt(per[l].rest[name]))]),
      ['Laptop screen redraws/s', ...BASES.map(([l]) => {
        const s = per[l].rest.Laptop?.screenPerSec;
        return s == null ? '–' : s.toFixed(1);
      })],
    ]);
  }

  if (ONLY.has('gpu')) {
    const runs = Object.fromEntries(BASES.map(([l]) => [l, Object.fromEntries(GPU.map(([n]) => [n, []]))]));
    // Rounds interleave the builds, so a warm or throttled GPU hits each alike.
    for (let r = 0; r < RUNS; r++) {
      for (const [label, base] of BASES) {
        for (const [name, q, opts] of GPU) runs[label][name].push(await gpuMs(browser, base, q, opts));
      }
    }
    for (const [label] of BASES) per[label].gpu = Object.fromEntries(GPU.map(([n]) => [n, med(runs[label][n])]));
    table(`GPU time per full redraw (?bench=60, still frame off, ms, median of ${RUNS})`,
      GPU.map(([name]) => [name, ...BASES.map(([l]) => (Number.isFinite(per[l].gpu[name]) ? per[l].gpu[name].toFixed(2) : '–'))]));
  }

  for (const [label] of BASES) delete per[label].js;
  result.builds = per;
} finally {
  await browser.close();
}

if (args.json) writeFileSync(String(args.json), JSON.stringify(result, null, 2));
