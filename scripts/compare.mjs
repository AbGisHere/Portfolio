#!/usr/bin/env node
/**
 * (0.6.15, 0.6.21) Builds side by side: what each one downloads, how fast it
 * gets ready, how often it redraws at rest, how smoothly it moves along the
 * real journeys, and what a full redraw costs the GPU.
 * Point it at production servers, one per build (a worktree each, its own
 * `NEXT_DIST_DIR` and port), and it prints five tables, one column a build:
 *
 *  - Downloads: the prebuilt house, the shipped lightmap and the icon (as
 *    served), first-load JS (the home page's own scripts, gzipped), and all
 *    the JS a cold visit entered at the pool fetches by the time the house
 *    is ready (gzipped);
 *  - Loading (median of --runs): the house ready entered at the pool (0.96),
 *    at 1440×900@2 and phone size (393×852@3, touch); the intro done on a
 *    fresh visit; the JS heap once the house is ready;
 *  - At rest: frames drawn/s, draw calls/frame and main-thread CPU ms/frame
 *    over 5 s across all four viewpoints (Opening, Desk 0.5, Laptop 0.02,
 *    Laptop + open window, House 0.6, Pool 0.96 night/day, Duo), plus laptop
 *    screen redraws/s;
 *  - Moving: fps, p95 ms, late frames (>1.5× budget) and draw calls along
 *    Valley flight (A→B), Pool climb (C→D, night & day) and Phone climb;
 *  - GPU time per full redraw (`?bench=60&still=0`, net of the bench's own
 *    base, ms, median of --runs), desktop + Duo + phone Pool.
 *
 * Usage: node scripts/compare.mjs --bases 0.6.20=http://localhost:3198,0.6.21=http://localhost:3199
 *        [--runs 3] [--only downloads,loading,rest,move,gpu] [--json out.json]
 */
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { gpuArgs } from './lib/dropout.mjs';
import { parseArgs, sleep } from './lib/harness.mjs';

const args = parseArgs(process.argv.slice(2));
if (!args.bases) {
  console.log('Usage: node scripts/compare.mjs --bases label=url,label=url [--runs 3] [--only downloads,loading,rest,move,gpu] [--json out.json]');
  process.exit(1);
}
const BASES = String(args.bases).split(',').map(s => {
  const i = s.indexOf('=');
  return i > 0 ? [s.slice(0, i), s.slice(i + 1).replace(/\/$/, '')] : [s, s.replace(/\/$/, '')];
});
const RUNS = Math.max(1, Number(args.runs ?? 3));
const ONLY = new Set(String(args.only ?? 'downloads,loading,rest,move,gpu').split(','));
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const PHONE_GPU = { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3 };
const SEED = '42';

const med = a => {
  const v = a.filter(x => Number.isFinite(x)).sort((x, y) => x - y);
  return v.length ? v[v.length >> 1] : NaN;
};
const kb = n => (Number.isFinite(n) ? `${(n / 1024).toFixed(1)} KB` : '–');
const mb = n => (Number.isFinite(n) ? `${(n / 1048576).toFixed(2)} MB` : '–');
const sec = n => (Number.isFinite(n) ? `${(n / 1000).toFixed(2)} s` : '–');

/** Deterministic tree copse seed across all builds (works on old & new builds). */
async function seededContext(browser, opts) {
  const context = await browser.newContext(opts);
  await context.addInitScript(s => {
    try { localStorage.setItem('abg-trees', s); } catch {}
  }, SEED);
  return context;
}

/** Open Finder in the Laptop OS dock so solid-body glass-rim windows are exercised. */
async function openOsWindow(page) {
  await page.waitForSelector('[data-dock="finder"]', { timeout: 10000 }).catch(() => {});
  await page.evaluate(() => {
    document.querySelector('[data-dock="finder"]')?.click();
  }).catch(() => {});
  await sleep(700);
}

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

/** A cold visit entered at the pool (0.96): time to house ready, JS fetched, heap. */
async function coldPool(browser, base, opts) {
  const context = await seededContext(browser, opts);
  const page = await context.newPage();
  const js = new Set();
  page.on('response', r => { if (/\/_next\/static\/.*\.js(\?|$)/.test(r.url())) js.add(r.url()); });
  const t0 = Date.now();
  let ready = NaN;
  try {
    await page.goto(`${base}/?intro=0&contact=0.96&theme=night&seed=${SEED}`, { waitUntil: 'load' });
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
  const context = await seededContext(browser, DESKTOP);
  const page = await context.newPage();
  const t0 = Date.now();
  let t = NaN;
  try {
    await page.goto(`${base}/?seed=${SEED}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.intro === 'done', null, { timeout: 60000, polling: 50 });
    t = Date.now() - t0;
  } catch {
    // t stays NaN
  }
  await context.close();
  return t;
}

const REST = [
  ['Opening', 'scroll=0&theme=night', DESKTOP, false],
  ['Desk (0.5)', 'desk=0.5&theme=night', DESKTOP, false],
  ['Laptop (0.02)', 'contact=0.02&theme=night', DESKTOP, false],
  ['Laptop + win', 'contact=0.02&theme=night', DESKTOP, true],
  ['House (0.6), night', 'contact=0.6&theme=night', DESKTOP, false],
  ['Pool (0.96), night', 'contact=0.96&theme=night', DESKTOP, false],
  ['Pool (0.96), day', 'contact=0.96&theme=day', DESKTOP, false],
  ['Duo (0.02)', 'contact=0.02&theme=night', PHONE, false],
];

async function restRate(browser, base, q, opts, withWin) {
  const context = await seededContext(browser, opts);
  const page = await context.newPage();
  try {
    await page.goto(`${base}/?intro=0&seed=${SEED}&${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => { const h = window.__debugHouse?.(); return !h || !h.houseBuilt || h.ready; }, null, { timeout: 120000 }).catch(() => {});
    if (withWin) await openOsWindow(page);
    await sleep(8000);
    // At the opening, background house warm-up starts at 8 s; wait for it to finish
    // so steady-state rest is measured rather than one-off warm-up calls.
    await page.waitForFunction(() => {
      const h = window.__debugHouse?.();
      return !h || h.status === 'idle' || h.ready;
    }, null, { timeout: 60000 }).catch(() => {});
    await sleep(1000);
    return await page.evaluate(() => new Promise(res => {
      const gl = document.querySelector('[data-renderer="gl"] canvas')?.getContext('webgl2');
      if (!gl) return res(null);
      const fns = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'blitFramebuffer'];
      const orig = {};
      let calls = 0;
      for (const f of fns) { const o = gl[f].bind(gl); orig[f] = gl[f]; gl[f] = (...a) => { calls++; return o(...a); }; }
      const origRaf = window.requestAnimationFrame.bind(window);
      let cpu = 0;
      window.requestAnimationFrame = cb => origRaf(t => {
        const s = performance.now();
        try { cb(t); } finally { cpu += performance.now() - s; }
      });
      let drawn = 0, total = 0, seen = 0, frames = 0;
      const s0 = window.__debugScreen?.().redraws ?? null;
      const t0 = performance.now();
      const tick = () => {
        frames++;
        if (calls > seen) { drawn++; total += calls - seen; seen = calls; }
        if (performance.now() - t0 < 5000) origRaf(tick);
        else {
          Object.assign(gl, orig);
          window.requestAnimationFrame = origRaf;
          const s = (performance.now() - t0) / 1000;
          const s1 = window.__debugScreen?.().redraws ?? null;
          res({
            perSec: drawn / s,
            calls: drawn ? total / drawn : 0,
            cpuPerDraw: drawn ? cpu / drawn : 0,
            screenPerSec: s0 != null && s1 != null ? (s1 - s0) / s : null,
          });
        }
      };
      origRaf(tick);
    }));
  } catch {
    return null;
  } finally {
    await context.close();
  }
}

const MOVES = [
  ['Valley flight (A→B)', 'scroll=0&theme=day', DESKTOP, 5000, 't => t < 0.65 ? { about: t / 0.65, desk: 0, contact: 0 } : { about: 1, desk: ((t - 0.65) / 0.35) * 0.5, contact: 0 }'],
  ['Pool climb (C→D), night', 'contact=0.02&theme=night', DESKTOP, 6000, 't => ({ about: 1, desk: 1, contact: 0.02 + 0.94 * t })'],
  ['Pool climb (C→D), day', 'contact=0.02&theme=day', DESKTOP, 6000, 't => ({ about: 1, desk: 1, contact: 0.02 + 0.94 * t })'],
  ['Phone climb (C→D), night', 'contact=0.02&theme=night', PHONE, 6000, 't => ({ about: 1, desk: 1, contact: 0.02 + 0.94 * t })'],
];

async function moveStats(browser, base, q, opts, ms, pathSrc) {
  const context = await seededContext(browser, opts);
  const page = await context.newPage();
  try {
    await page.goto(`${base}/?intro=0&adapt=0&seed=${SEED}&${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => { const h = window.__debugHouse?.(); return !h || !h.houseBuilt || h.ready; }, null, { timeout: 120000 }).catch(() => {});
    await sleep(1000);
    return await page.evaluate(({ ms, pathSrc }) => new Promise(res => {
      const gl = document.querySelector('[data-renderer="gl"] canvas')?.getContext('webgl2');
      if (!gl || !window.__pinDescent) return res(null);
      const fns = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'blitFramebuffer'];
      const orig = {};
      let calls = 0;
      for (const f of fns) { const o = gl[f].bind(gl); orig[f] = gl[f]; gl[f] = (...a) => { calls++; return o(...a); }; }
      const at = new Function('t', `return (${pathSrc})(t);`);
      const gaps = [];
      let last, drawn = 0, total = 0, seen = 0;
      const t0 = performance.now();
      const step = now => {
        if (last !== undefined) gaps.push(now - last);
        last = now;
        if (calls > seen) { drawn++; total += calls - seen; seen = calls; }
        const k = Math.min(1, (now - t0) / ms);
        window.__pinDescent(at(k));
        if (k < 1) requestAnimationFrame(step);
        else {
          Object.assign(gl, orig);
          gaps.sort((a, b) => a - b);
          const sum = gaps.reduce((a, b) => a + b, 0) || 1;
          const p50 = gaps[gaps.length >> 1] ?? 0;
          const p95 = gaps[Math.floor(gaps.length * 0.95)] ?? 0;
          const hz = Math.round(1000 / Math.max(4, p50));
          const late = gaps.filter(g => g > 1.5 * (1000 / Math.max(30, hz))).length;
          res({ fps: (gaps.length * 1000) / sum, p95, max: gaps.at(-1) ?? 0, late, calls: drawn ? total / drawn : 0 });
        }
      };
      requestAnimationFrame(step);
    }), { ms, pathSrc });
  } catch {
    return null;
  } finally {
    await context.close();
  }
}

const GPU = [
  ['Opening, day', 'scroll=0&theme=day', DESKTOP, false],
  ['Opening, night', 'scroll=0&theme=night', DESKTOP, false],
  ['Desk (0.5), day', 'desk=0.5&theme=day', DESKTOP, false],
  ['Laptop (0.02), night', 'contact=0.02&theme=night', DESKTOP, false],
  ['Laptop + win, night', 'contact=0.02&theme=night', DESKTOP, true],
  ['House (0.6), night', 'contact=0.6&theme=night', DESKTOP, false],
  ['Pool (0.96), night', 'contact=0.96&theme=night', DESKTOP, false],
  ['Pool (0.96), day', 'contact=0.96&theme=day', DESKTOP, false],
  ['Duo (393×852@3)', 'contact=0.02&theme=night', PHONE_GPU, false],
  ['Phone Pool (0.96)', 'contact=0.96&theme=night', PHONE_GPU, false],
];

async function gpuMs(browser, base, q, opts, withWin) {
  const context = await seededContext(browser, opts);
  const page = await context.newPage();
  try {
    await page.goto(`${base}/?intro=0&adapt=0&still=0&seed=${SEED}&bench=60&${q}`, { waitUntil: 'load' });
    if (withWin) await openOsWindow(page);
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

const result = { bases: Object.fromEntries(BASES), runs: RUNS, seed: SEED };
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
      ['House ready, entered at pool (0.96)', ...BASES.map(([l]) => sec(per[l].readyDesk))],
      ['Same, phone size (393×852@3, touch)', ...BASES.map(([l]) => sec(per[l].readyPhone))],
      ['Intro done, fresh visit', ...BASES.map(([l]) => sec(per[l].intro))],
      ['JS heap, house ready', ...BASES.map(([l]) => mb(per[l].heap))],
    ]);
  }

  if (ONLY.has('rest')) {
    for (const [label, base] of BASES) {
      per[label].rest = {};
      for (const [name, q, opts, withWin] of REST) per[label].rest[name] = await restRate(browser, base, q, opts, withWin);
    }
    const fmt = r => (r ? `${r.perSec.toFixed(1)} (${Math.round(r.calls)}c · ${r.cpuPerDraw.toFixed(1)}ms)` : '–');
    table('At rest: frames drawn/s (draw calls · CPU ms/draw)', [
      ...REST.map(([name]) => [name, ...BASES.map(([l]) => fmt(per[l].rest[name]))]),
      ['Laptop screen redraws/s', ...BASES.map(([l]) => {
        const s = per[l].rest['Laptop (0.02)']?.screenPerSec;
        return s == null ? '–' : s.toFixed(1);
      })],
    ]);
  }

  if (ONLY.has('move')) {
    for (const [label, base] of BASES) {
      per[label].move = {};
      for (const [name, q, opts, ms, pathSrc] of MOVES) {
        per[label].move[name] = await moveStats(browser, base, q, opts, ms, pathSrc);
      }
    }
    const fmt = m => (m ? `${m.fps.toFixed(1)}fps · p95 ${m.p95.toFixed(1)}ms · late ${m.late} · ${Math.round(m.calls)}c` : '–');
    table('Moving journeys (live, letterbox active)', MOVES.map(([name]) => [name, ...BASES.map(([l]) => fmt(per[l].move[name]))]));
  }

  if (ONLY.has('gpu')) {
    const runs = Object.fromEntries(BASES.map(([l]) => [l, Object.fromEntries(GPU.map(([n]) => [n, []]))]));
    // Rounds interleave the builds, so a warm or throttled GPU hits each alike.
    for (let r = 0; r < RUNS; r++) {
      for (const [label, base] of BASES) {
        for (const [name, q, opts, withWin] of GPU) runs[label][name].push(await gpuMs(browser, base, q, opts, withWin));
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
