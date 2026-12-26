#!/usr/bin/env node
/**
 * Renderer performance: per renderer × viewport, times every frame of four
 * day/night switches, a stretch of idle and a scroll through the descent
 * (wheel down the page's track and back up, `about` 0 → 1 → 0), plus
 * main-thread cost from CDP.
 *
 *   node scripts/perf.mjs [--base URL] [--renderers layers,gl]
 *        [--viewports 1440x900@2,393x852@2] [--switches 4] [--window ms]
 *        [--idle 3000] [--scroll 1] [--house] [--headed] [--query k=v&k=v]
 *        [--gate [--min-fps 118] [--max-long 3] [--retries 1] [--dropout 0]]
 *        [--rest 0] [--rest-ms 4000]
 *        [--quiet]
 *
 * Prints a table and writes scripts/out/perf/perf-<timestamp>.json.
 *
 * `--gate` (run by `npm run qa`) makes it pass/fail: every scroll sweep must
 * hold `--min-fps` with at most `--max-long` frames over 20 ms, and no page
 * may log a console error or warning. By default it gates GL at 1440x900@2,
 * 1728x1117@2 and 393x852@2, and layers at 1440x900@2, 1792x1120@2 and
 * 393x852@2 (`--renderers`/`--viewports` replace that with their product),
 * with one switch and 1 s of idle per case. A failing case is measured again
 * up to `--retries` times, since a headless sweep on a busy machine drops
 * frames of its own. It also prints GL's drawing buffer against native at
 * 5K@2 and 6K@2, for information. Last, the dropout pass (`--dropout 0`
 * skips it): the layered renderer is scrolled under a capped GPU memory
 * budget per viewport (lib/dropout.mjs, DROPOUT_CASES), day and night, and
 * any frame with a dropped raster tile fails. Exits 1 if the gate fails.
 *
 * `--quiet` (as `npm run qa` runs it) prints only failing cases, then one
 * summary line.
 *
 * (0.4.15) `--house` also sweeps the contact stretch alone (the turn, the
 * house, the pool), GL only, and reports it apart: the whole-page sweep
 * averages the house's frames in with the sky's and the desk's. For
 * information, never gated, and not run by `npm run qa` for now (the
 * owner, 2026-10-25: the house is still over budget).
 * Absolute numbers depend on the machine and on headless GPU support; compare
 * renderers within one run, not across machines. See scripts/README.md.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { chromium } from '@playwright/test';
import {
  OUT_DIR,
  ensureDir,
  parseArgs,
  readRenderer,
  sceneUrl,
  sleep,
  viewportsFrom,
} from './lib/harness.mjs';
import { watchConsole } from './lib/console.mjs';
import { DROPOUT_CASES, describeBad, findDropout, gpuArgs, recordScroll, saveBadFrames } from './lib/dropout.mjs';

const args = parseArgs();
const BASE = args.base ?? 'http://localhost:3001';
const GATE = Boolean(args.gate);
const MIN_FPS = Number(args['min-fps'] ?? 118);
const MAX_LONG = Number(args['max-long'] ?? 3);
const RETRIES = Number(args.retries ?? 1);
const DROPOUT_ON = GATE && args.dropout !== '0';
const QUIET = Boolean(args.quiet);
const RENDERERS = String(args.renderers ?? 'layers,gl').split(',');
const SWITCHES = Number(args.switches ?? (GATE ? 1 : 4));
// ms recorded after each click; by default each switch is recorded for as
// long as it runs (until the sun button stops ignoring clicks).
const WINDOW = Number(args.window ?? 0);
const IDLE = Number(args.idle ?? (GATE ? 1000 : 3000));
// Scroll sweeps (down the descent track and back up); 0 skips them.
const SCROLLS = Number(args.scroll ?? 1);
const HOUSE = Boolean(args.house);
// Extra query params for every page, e.g. `--query crest=cpu`.
const QUERY = Object.fromEntries(new URLSearchParams(typeof args.query === 'string' ? args.query : ''));
const VIEWPORTS = viewportsFrom(args.viewports, [
  '1440x900@2',
  '1728x1117@2',
  '393x852@2',
  '3440x1440@1',
]);

// What the gate holds each renderer to: the laptop panels each one ships on
// (GL at the MacBook Pro 16's default 1728x1117, layers at 1792x1120) and a
// phone. `--renderers`/`--viewports` replace it with their product.
const GATE_CASES = [
  ['gl', '1440x900@2'],
  ['gl', '1728x1117@2'],
  ['gl', '393x852@2'],
  ['layers', '1440x900@2'],
  ['layers', '1792x1120@2'],
  ['layers', '393x852@2'],
];
const CASES =
  GATE && !args.renderers && !args.viewports
    ? GATE_CASES.map(([renderer, vp]) => ({ renderer, vp: viewportsFrom(vp, [])[0] }))
    : VIEWPORTS.flatMap(vp => RENDERERS.map(renderer => ({ renderer, vp })));

// Sharpness (info until 0.2.11 sets a rule): GL's drawing buffer against the
// native pixel count on large panels, where MAX_PIXELS caps it.
const SHARP_VIEWPORTS = viewportsFrom(null, ['2560x1440@2', '3008x1692@2']);

const OUT = ensureDir(join(OUT_DIR, 'perf'));

// (0.5.17) At rest (info, not gated): GL holding still at views a visitor
// stops on, with every clock running. A frame that only animates (the wind,
// the water, the fireflies, the sky's drift) still redraws the whole scene,
// so per view: frames a second that drew anything, draw calls a drawn frame,
// and the frame gaps. `freeze=1` stops the clocks: there it should draw
// nothing. `--rest 0` skips it; `--rest-ms` sets each view's window.
const REST_ON = args.rest !== '0';
const REST_MS = Number(args['rest-ms'] ?? 4000);
// `--rest-only`: only the views at rest, no sweeps (and no gate).
const REST_ONLY = Boolean(args['rest-only']);
const REST_VIEWS = [
  ['opening', 'scroll=0&theme=night'],
  ['desk', 'desk=0.6&theme=night'],
  // (0.6.11) The open laptop, its OS on the screen (0.6.1): redrawn only on
  // a change (0.6.6), so its texture's redraws a second are counted too.
  ['laptop', 'desk=1&theme=night'],
  ['pool-night', 'contact=0.6&theme=night'],
  ['pool-day', 'contact=0.6&theme=day'],
  ['pool-frozen', 'contact=0.6&theme=night&freeze=1'],
];

// CDP Performance metrics (seconds, cumulative); deltas give main-thread time
// spent per phase. Paint/raster isn't split out, but lands in TaskDuration.
const METRICS = ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration'];

async function metrics(cdp) {
  const { metrics: list } = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(list.filter(m => METRICS.includes(m.name)).map(m => [m.name, m.value]));
}

const delta = (a, b) => Object.fromEntries(METRICS.map(k => [k, (b[k] - a[k]) * 1000]));

/** rAF intervals (and long tasks) for `ms`, optionally starting with a click. */
function recordFrames(page, ms, click) {
  return page.evaluate(
    async ({ ms, click }) => {
      const long = [];
      let po;
      try {
        po = new PerformanceObserver(l => l.getEntries().forEach(e => long.push(e.duration)));
        po.observe({ type: 'longtask' });
      } catch {}
      const ts = [];
      const t0 = performance.now();
      if (click) document.querySelector('button[data-sun-toggle]')?.click();
      await new Promise(resolve => {
        const tick = t => {
          ts.push(t);
          const busy = document.querySelector('button[data-sun-toggle][data-busy]');
          const more = ms ? t - t0 < ms : t - t0 < 150 || (busy && t - t0 < 10000);
          if (more) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });
      await new Promise(r => setTimeout(r, 0)); // let the observer flush
      po?.disconnect();
      return { intervals: ts.slice(1).map((t, i) => t - ts[i]), long, ms: ts[ts.length - 1] - t0 };
    },
    { ms, click },
  );
}

function summarise(intervals, long, ms) {
  const d = [...intervals].sort((a, b) => a - b);
  const q = p => d[Math.min(d.length - 1, Math.floor(d.length * p))] ?? 0;
  return {
    frames: d.length,
    fps: d.length ? (d.length / (d.reduce((s, x) => s + x, 0) / 1000)) : 0,
    p50: q(0.5),
    p95: q(0.95),
    max: d.at(-1) ?? 0,
    over20: d.filter(x => x > 20).length,
    longTasks: long.length,
    longTaskMs: long.reduce((s, x) => s + x, 0),
    windowMs: ms,
  };
}

async function measure(browser, vp, renderer) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.dpr,
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('abg-theme', 'day');
    } catch {}
  });
  const page = await context.newPage();
  const errors = watchConsole(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');

  await page.goto(sceneUrl(BASE, renderer, QUERY), { waitUntil: 'load' });
  await page
    .waitForSelector('[data-renderer]', { timeout: 15000 })
    .catch(() => {});
  await sleep(2500);
  const painted = await readRenderer(page);

  // Switches: day→night→day…, each recorded for its whole run (or WINDOW ms),
  // with a pause so the next one starts from rest.
  const m0 = await metrics(cdp);
  const all = [];
  const long = [];
  let recorded = 0;
  for (let i = 0; i < SWITCHES; i++) {
    const r = await recordFrames(page, WINDOW, true);
    all.push(...r.intervals);
    long.push(...r.long);
    recorded += r.ms;
    await sleep(400);
  }
  const m1 = await metrics(cdp);
  const switching = {
    ...summarise(all, long, recorded),
    mainThreadMs: delta(m0, m1),
  };

  // Idle: nothing clicked. Main-thread time here is the steady cost of the
  // veil drift (e.g. SVG repaint every frame), which runs the whole visit.
  await sleep(800);
  const m2 = await metrics(cdp);
  const idleRun = await recordFrames(page, IDLE, false);
  const m3 = await metrics(cdp);
  const idleDelta = delta(m2, m3);
  const idle = {
    ...summarise(idleRun.intervals, idleRun.long, IDLE),
    mainThreadMs: idleDelta,
    taskMsPerSec: (idleDelta.TaskDuration / IDLE) * 1000,
  };

  // Scroll: wheel down the whole descent track and back up, recording every
  // frame. The painted sun's centre (data-sun-cy) confirms the camera moved.
  let scroll = null;
  if (SCROLLS > 0) {
    await page.mouse.move(vp.width / 2, vp.height / 2);
    const cy = () => page.evaluate(() => Number(document.querySelector('[data-renderer]')?.dataset.sunCy ?? NaN));
    const track = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const cy0 = await cy();
    const m4 = await metrics(cdp);
    await page.evaluate(() => {
      const rec = (window.__scrollRec = { ts: [], long: [], on: true });
      try {
        rec.po = new PerformanceObserver(l => l.getEntries().forEach(e => rec.long.push(e.duration)));
        rec.po.observe({ type: 'longtask' });
      } catch {}
      const tick = t => {
        rec.ts.push(t);
        if (rec.on) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    let cyMid = cy0;
    const steps = Math.max(20, Math.ceil(track / 60));
    for (let k = 0; k < SCROLLS; k++) {
      for (const dir of [1, -1]) {
        for (let i = 0; i < steps; i++) {
          await page.mouse.wheel(0, dir * 60);
          await sleep(16);
        }
        await sleep(900); // let the smoothing land
        if (dir === 1) cyMid = await cy();
      }
    }
    const rec = await page.evaluate(() => {
      const r = window.__scrollRec;
      r.on = false;
      r.po?.disconnect();
      return { intervals: r.ts.slice(1).map((t, i) => t - r.ts[i]), long: r.long, ms: r.ts.at(-1) - r.ts[0] };
    });
    const m5 = await metrics(cdp);
    scroll = {
      ...summarise(rec.intervals, rec.long, rec.ms),
      mainThreadMs: delta(m4, m5),
      sunCy: [cy0, cyMid, await cy()],
    };
  }

  // (0.4.15) The contact stretch alone: from its top, wheeled down to its
  // end and back.
  let house = null;
  if (HOUSE && renderer === 'gl') {
    const span = await page.evaluate(() => {
      const el = document.querySelector('[data-descent=contact]');
      if (!el) return null;
      const top = el.getBoundingClientRect().top + scrollY;
      window.scrollTo(0, top);
      return el.offsetHeight;
    });
    if (span) {
      await sleep(2500);
      await page.evaluate(() => {
        const rec = (window.__houseRec = { ts: [], long: [], on: true });
        try {
          rec.po = new PerformanceObserver(l => l.getEntries().forEach(e => rec.long.push(e.duration)));
          rec.po.observe({ type: 'longtask' });
        } catch {}
        const tick = t => {
          rec.ts.push(t);
          if (rec.on) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const steps = Math.max(20, Math.ceil(span / 60));
      for (const dir of [1, -1]) {
        for (let i = 0; i < steps; i++) {
          await page.mouse.wheel(0, dir * 60);
          await sleep(16);
        }
        await sleep(900);
      }
      const rec = await page.evaluate(() => {
        const r = window.__houseRec;
        r.on = false;
        r.po?.disconnect();
        return { intervals: r.ts.slice(1).map((t, i) => t - r.ts[i]), long: r.long, ms: r.ts.at(-1) - r.ts[0] };
      });
      house = summarise(rec.intervals, rec.long, rec.ms);
    }
  }

  await context.close();
  return { renderer, painted, viewport: vp.name, switching, idle, scroll, house, errors };
}

/** The gate's verdict on one measured case: a list of problems. */
function gateProblems(r) {
  const out = [];
  if (r.painted !== r.renderer) out.push(`painted ${r.painted}`);
  if (!r.scroll) out.push('no scroll sweep');
  else {
    if (r.scroll.fps < MIN_FPS) out.push(`scroll ${n1(r.scroll.fps)} fps < ${MIN_FPS}`);
    if (r.scroll.over20 > MAX_LONG) out.push(`${r.scroll.over20} frames > 20 ms (max ${MAX_LONG})`);
  }
  if (r.errors.length) out.push(`console: ${r.errors.join(' | ')}`);
  return out;
}

/** GL's drawing buffer against native (CSS px × DPR), per large viewport. */
async function sharpness(browser) {
  const rows = [];
  for (const vp of SHARP_VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: vp.dpr,
    });
    const page = await context.newPage();
    await page.goto(sceneUrl(BASE, 'gl', { freeze: '1', adapt: '0' }), { waitUntil: 'load' });
    await page.waitForSelector('[data-renderer="gl"] canvas', { timeout: 15000 }).catch(() => {});
    await sleep(1500);
    const m = await page.evaluate(() => {
      const c = document.querySelector('[data-renderer="gl"] canvas');
      return c && { w: c.width, h: c.height, nw: Math.round(innerWidth * devicePixelRatio), nh: Math.round(innerHeight * devicePixelRatio) };
    });
    await context.close();
    rows.push({ viewport: vp.name, ...(m ?? {}) });
  }
  return rows;
}

const n1 = x => x.toFixed(1);

/**
 * The dropout pass: the layered renderer, wheel-scrolled down the track and
 * back under each case's GPU memory cap (one browser per cap: the flag is
 * browser-wide), screencast and searched for dropped tiles. Bad frames go
 * to scripts/out/perf/dropout/<case>/ (NNN-marked.png outlines the blocks).
 */
async function dropoutPass() {
  const rows = [];
  for (const mem of [...new Set(DROPOUT_CASES.map(c => c.mem))]) {
    const browser = await chromium.launch({ headless: !args.headed, args: gpuArgs({ mem }) });
    const decoders = await Promise.all(Array.from({ length: 4 }, async () => (await browser.newContext()).newPage()));
    for (const c of DROPOUT_CASES.filter(c => c.mem === mem)) {
      const vp = viewportsFrom(c.viewport, [])[0];
      for (const theme of ['day', 'night']) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: vp.dpr,
        });
        await context.addInitScript(t => {
          try {
            localStorage.setItem('abg-theme', t);
          } catch {}
        }, theme);
        const page = await context.newPage();
        const errors = watchConsole(page);
        await page.goto(sceneUrl(BASE, 'layers', { grain: '0', adapt: '0' }), { waitUntil: 'load' });
        await page
          .waitForFunction(() => document.querySelector('[data-renderer="layers"] [data-ready], [data-renderer="layers"][data-ready]'), null, {
            timeout: 20000,
          })
          .catch(() => errors.push('layers never ready'));
        await sleep(1500); // the masks decode
        const cdp = await context.newCDPSession(page);
        const rec = await recordScroll(page, cdp);
        await context.close();
        const found = await findDropout(decoders, rec.frames, { phases: rec.phases });
        const dir = join(OUT, 'dropout', `${vp.name}-${theme}`);
        await saveBadFrames(decoders[0], rec.frames, found.bad, dir);
        rec.dispose();
        if (rec.reached < 0.95) errors.push(`the sweep reached only ${Math.round(rec.reached * 100)}% of the track`);
        rows.push({ viewport: vp.name, theme, mem, frames: rec.frames.length, bad: found.bad, errors, dir });
      }
    }
    await browser.close();
  }
  return rows;
}

async function restPass(browser) {
  const vp = viewportsFrom('1440x900@2', [])[0];
  const out = [];
  for (const [name, q] of REST_VIEWS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr });
    const page = await context.newPage();
    try {
      await page.goto(`${BASE}/?renderer=gl&adapt=0&${q}`, { waitUntil: 'load' });
      await page.waitForSelector('[data-renderer="gl"] canvas', { timeout: 60000 });
      // Ready: the house where it's in view, then the scene settled.
      await page.waitForFunction(() => { const h = window.__debugHouse?.(); return !h || !h.houseBuilt || h.ready; }, null, { timeout: 90000 }).catch(() => {});
      await sleep(1000);
      // (0.5.25) Settled: the load's tail (the mirrors' last faces, the
      // opening's build) drew into a 2 s window and read as redraws. Wait
      // until two 1 s windows in a row draw at the same rate (within 1), up
      // to 15 s, then count.
      await page.evaluate(() => new Promise(res => {
        const gl = document.querySelector('[data-renderer="gl"] canvas').getContext('webgl2');
        let calls = 0;
        const orig = {};
        for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
          const o = orig[f] = gl[f];
          gl[f] = (...a) => { calls++; return o.apply(gl, a); };
        }
        let seen = 0, drawn = 0, prev = -99, t0 = performance.now(), w0 = t0;
        const tick = now => {
          if (calls > seen) { drawn++; seen = calls; }
          if (now - w0 >= 1000) {
            if (Math.abs(drawn - prev) <= 1 || now - t0 > 15000) { Object.assign(gl, orig); return res(); }
            prev = drawn; drawn = 0; w0 = now;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }));
      const sr0 = await page.evaluate(() => window.__debugScreen?.().redraws ?? null);
      const r = await page.evaluate(ms => new Promise(res => {
        const gl = document.querySelector('[data-renderer="gl"] canvas').getContext('webgl2');
        let calls = 0;
        for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
          const o = gl[f].bind(gl);
          gl[f] = (...a) => { calls++; return o(...a); };
        }
        const gaps = [];
        let drawn = 0, total = 0, seen = 0, last = performance.now();
        const t0 = last;
        const tick = now => {
          gaps.push(now - last);
          last = now;
          if (calls > seen) { drawn++; total += calls - seen; seen = calls; }
          if (now - t0 < ms) requestAnimationFrame(tick);
          else {
            gaps.sort((a, b) => a - b);
            const s = (now - t0) / 1000;
            res({ drawnPerSec: drawn / s, callsPerFrame: drawn ? total / drawn : 0, p50: gaps[gaps.length >> 1], p95: gaps[Math.floor(gaps.length * 0.95)] });
          }
        };
        requestAnimationFrame(tick);
      }), REST_MS);
      const sr1 = await page.evaluate(() => window.__debugScreen?.().redraws ?? null);
      if (sr0 != null && sr1 != null) r.screenPerSec = (sr1 - sr0) / (REST_MS / 1000);
      out.push({ name, query: q, ...r });
    } catch (e) {
      out.push({ name, query: q, error: String(e).slice(0, 200) });
    } finally {
      await context.close();
    }
  }
  return out;
}

async function main() {
  const browser = await chromium.launch({
    headless: !args.headed,
    args: ['--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--enable-gpu'],
  });
  const results = [];
  for (const { vp, renderer } of REST_ONLY ? [] : CASES) {
    let r = await measure(browser, vp, renderer);
    // Gate: a failing case gets another go (headless sweeps on a busy machine
    // drop frames of their own); the last try counts.
    for (let t = 0; GATE && t < RETRIES && gateProblems(r).length; t++) {
      if (!QUIET) console.log(`retry  ${vp.name} ${renderer}: ${gateProblems(r).join('; ')}`);
      r = { ...(await measure(browser, vp, renderer)), retried: t + 1 };
    }
    results.push(r);
  }
  const sharp = GATE && !REST_ONLY ? await sharpness(browser) : null;
  const rest = REST_ON && RENDERERS.includes('gl') ? await restPass(browser) : null;
  const gpu = await (async () => {
    const p = await browser.newPage();
    const info = await p.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
      if (!gl) return 'no WebGL';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    await p.close();
    return info;
  })();
  await browser.close();
  // (0.5.13) The last full run before this one, to show the change beside
  // the gate (the gate's 118 fps is a goal the opening doesn't reach yet).
  let prev = null;
  try {
    const last = readdirSync(OUT).filter(f => /^perf-.*\.json$/.test(f)).sort().at(-1);
    if (last) prev = JSON.parse(readFileSync(join(OUT, last), 'utf8'));
  } catch {
    prev = null;
  }
  const file = join(OUT, `perf-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  const write = slim => writeFileSync(file, JSON.stringify({ base: BASE, gpu, switches: SWITCHES, results, sharpness: sharp, dropout: slim, rest }, null, 2));
  // (2026-12-26) The frame rates first: a dropout pass that failed took the
  // whole run's numbers with it.
  write();
  const dropout = DROPOUT_ON ? await dropoutPass() : null;
  if (dropout) write(dropout.map(({ bad, ...d }) => ({ ...d, bad: describeBad(bad) })));
  const say = QUIET ? () => {} : console.log;

  const head =
    'viewport       req  painted  │ switch: fps   p50   p95    max  >20ms  long(ms)  task(ms) │ idle: fps  >20ms  task ms/s │ scroll: fps   p95    max  >20ms  sun y top→bottom→top';
  say(`GPU: ${gpu}\n${head}\n${'─'.repeat(head.length)}`);
  for (const r of results) {
    const s = r.switching;
    const i = r.idle;
    say(
      `${r.viewport.padEnd(14)} ${r.renderer.padEnd(4)} ${String(r.painted).slice(0, 7).padEnd(8)} │ ` +
        `${n1(s.fps).padStart(10)} ${n1(s.p50).padStart(5)} ${n1(s.p95).padStart(5)} ${n1(s.max).padStart(6)} ` +
        `${String(s.over20).padStart(6)} ${n1(s.longTaskMs).padStart(9)} ${n1(s.mainThreadMs.TaskDuration).padStart(9)} │ ` +
        `${n1(i.fps).padStart(9)} ${String(i.over20).padStart(6)} ${n1(i.taskMsPerSec).padStart(10)}` +
        (r.scroll
          ? ` │ ${n1(r.scroll.fps).padStart(11)} ${n1(r.scroll.p95).padStart(5)} ${n1(r.scroll.max).padStart(6)} ` +
            `${String(r.scroll.over20).padStart(6)}  ${r.scroll.sunCy.map(n1).join('→')}`
          : ''),
    );
  }

  if (rest) {
    const line = v => v.error ? `${v.name} error` : `${v.name} ${n1(v.drawnPerSec)}/s×${Math.round(v.callsPerFrame)}`;
    say('\nat rest (info, not gated): GL 1440x900@2 holding still; frames a second that drew, draw calls each, frame gaps');
    for (const v of rest) {
      say(v.error
        ? `info ${v.name.padEnd(12)} ${v.error}`
        : `info ${v.name.padEnd(12)} ${n1(v.drawnPerSec).padStart(6)} drawn/s  ${String(Math.round(v.callsPerFrame)).padStart(5)} calls  p50 ${n1(v.p50)}  p95 ${n1(v.p95)} ms${v.screenPerSec ? `  screen ${n1(v.screenPerSec)}/s` : ''}`);
    }
    if (QUIET) console.log(`perf at rest (info): ${rest.map(line).join(', ')}`);
  }
  for (const r of results) {
    if (r.errors.length && !GATE) console.log(`console ${r.viewport} ${r.renderer}: ${r.errors.join(' | ')}`);
  }
  // (0.4.15) The house's stretch, for information.
  const houses = results.filter(r => r.house);
  if (houses.length) {
    console.log('\nhouse (info, not gated): the contact stretch alone, GL');
    for (const r of houses) {
      const s = r.house;
      console.log(`${r.viewport.padEnd(12)} ${n1(s.fps).padStart(6)} fps  p50 ${n1(s.p50)}  p95 ${n1(s.p95)}  max ${n1(s.max)} ms  ${s.over20} > 20 ms`);
    }
  }

  let failed = 0;
  if (GATE) {
    say(`\ngate: scroll ≥ ${MIN_FPS} fps, ≤ ${MAX_LONG} frames > 20 ms, no console errors`);
    for (const r of results) {
      const problems = gateProblems(r);
      if (problems.length) failed++;
      (problems.length ? console.log : say)(
        `${problems.length ? 'FAIL' : 'ok  '} ${r.viewport.padEnd(12)} ${r.renderer.padEnd(6)} ` +
          `scroll ${n1(r.scroll?.fps ?? 0)} fps, ${r.scroll?.over20 ?? '—'} > 20 ms` +
          (r.retried ? ` (retry ${r.retried})` : '') +
          (problems.length ? `  → ${problems.join('; ')}` : ''),
      );
    }
    say('\nsharpness (info): GL drawing buffer against native');
    const pct = s => (s.w ? `${((100 * s.w) / s.nw).toFixed(0)}%` : 'no GL canvas');
    for (const s of sharp) {
      say(`info ${s.viewport.padEnd(12)} ${s.w ? `${s.w}x${s.h} of ${s.nw}x${s.nh} (${pct(s)} per axis)` : pct(s)}`);
    }
    let dropped = 0;
    if (dropout) {
      say('\ndropout: layers under a capped GPU memory budget, no dropped tiles');
      for (const d of dropout) {
        const bad = d.bad.length || d.errors.length;
        if (bad) dropped++;
        (bad ? console.log : say)(
          `${bad ? 'FAIL' : 'ok  '} ${d.viewport.padEnd(12)} ${d.theme.padEnd(6)}cap ${d.mem} MB  ` +
            `${d.bad.length} of ${d.frames} frames dropped tiles` +
            (d.errors.length ? `  console: ${d.errors.join(' | ')}` : '') +
            (d.bad.length ? `  → ${relative(process.cwd(), d.dir)}` : ''),
        );
      }
    }
    const fps = results.map(r => r.scroll?.fps ?? 0);
    const prevFps = prev?.results?.length === results.length ? prev.results.map(r => r.scroll?.fps ?? 0) : null;
    const summary =
      `gate ${results.length - failed}/${results.length} passed, min scroll ${n1(Math.min(...fps))} fps` +
      (prevFps ? ` (last run ${n1(Math.min(...prevFps))}; per size ${results.map((r, i) => `${r.viewport ?? i} ${n1(fps[i] - prevFps[i]) >= 0 ? '+' : ''}${n1(fps[i] - prevFps[i])}`).join(', ')})` : '') +
      (dropout ? ` · dropout ${dropout.length - dropped}/${dropout.length} clean` : '') +
      ` · sharpness (info) ${sharp.map(s => `${s.viewport} ${pct(s)}`).join(', ')}`;
    failed += dropped;
    console.log(QUIET ? `perf: ${summary} · ${relative(process.cwd(), file)}` : `\n${summary}`);
  } else if (QUIET) console.log(`perf: ${results.length} cases · ${relative(process.cwd(), file)}`);

  say(`\nwritten: ${file}`);
  if (failed) process.exit(1);
}

main().catch(e => {
  console.error(e);
  process.exit(2);
});
