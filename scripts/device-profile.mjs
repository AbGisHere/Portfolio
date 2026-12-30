#!/usr/bin/env node
/**
 * Real-device profile (0.5.32, expanded 0.6.22): how the site actually runs on
 * real phones and tablets (BrowserStack Automate, keys in `.env.local`), at
 * rest and moving, beyond `devices`' pass/fail. Per device, one session:
 *
 *   - screen & GPU: refresh rate (rAF on a blank page), GPU/vendor/GL version,
 *     MAX_TEXTURE_SIZE, timer-query availability, DPR, viewport & canvas px;
 *   - intro: sky hold + tilt FPS / p95 / max / >20 ms (first-visit path);
 *   - load: page nav, renderer picked, house mesh-ready and ready (from its
 *     start and from page open), verticesReleased, JS heap at opening, house
 *     ready, and end of run (delta);
 *   - rest (4 s each, after settle, deterministic tree seed):
 *       opening (0,0,0), desk (1,0.5,0), screen (1,1,0.02),
 *       screenWin (Finder open on landscape/tablet), house (1,1,0.6),
 *       pool (1,1,0.96), and poolAlt (opposite theme at 1,1,0.96):
 *       drawn/s, GL draw+blit calls/draw, blits/draw, CPU ms/frame & /draw,
 *       FPS, vsync hit %, p50/p95/p99/max, late, jank (>50 ms), budget %,
 *       rest-nap state, screen redraws/s, desk chunk, lamp button;
 *   - stills (written beside the JSON, named by device and iOS or Android version):
 *       garden (0.35), house (0.6), pool (0.96), screen (0.02), poolAlt (0.96);
 *   - moving (camera pinned along real 0.6.19 paths):
 *       flight (A→B), deskToScreen (B→C), climb (C→D→C), climbHouse (.35→.8→.35),
 *       whole (0→D), wholeAgain (thermal repeat in SAME theme → thermalDropPct),
 *       switch (sun/moon click at opening), climbAlt (C→D→C in opposite theme):
 *       FPS, target Hz, hit %, p50/p95/p99/max, budget %, late, jank50,
 *       calls/draw, blits/draw, CPU ms/frame, GPU-vs-CPU bound hint, long tasks;
 *   - (0.6.49) the adaptive motion scale (0.6.43) on every move: its lowest
 *     step and the share of frames below 1.0 (needs the page's
 *     `__debugMotion`; n/a on older builds); the intro's GPU drain (0.6.44);
 *   - (0.6.49) the OS at the screen: Control Centre opening, a window
 *     dragged (where one isn't full-screen) and the Dynamic Island's card;
 *   - stability: WebGL context loss, renderer fallback, page errors.
 *
 *   node --import ./scripts/lib/resolve-js.mjs scripts/device-profile.mjs
 *        [--base URL] [--only <name,…>] [--theme night|day]
 *        [--seed 42] [--adapt 0|1] [--skip-shots] [--out file.json]
 *        [--query k=v&k=v] (extra URL flags, for an A/B)
 *        [--all] (every device in lib/deviceList.mjs, not the ten) [--landscape]
 *
 * Mobile browsers generally omit EXT_disjoint_timer_query_webgl2, so GPU
 * saturation is inferred from frame gaps (p50/p95/p99/budgetPct) vs main-thread
 * CPU ms/frame. Full detail goes to scripts/out/device-profile/.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Builder } from 'selenium-webdriver';
import { Local } from 'browserstack-local';
import { glideEase, glideSeconds } from '../components/scroll/viewpoints.js';
import { CONTACT_STOPS, DESK_STOPS } from '../components/scroll/stops.js';
import { DEVICES } from './lib/deviceList.mjs';


const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  args[a.slice(2)] = next && !next.startsWith('--') ? (i++, next) : true;
}
const BASE = String(args.base ?? 'http://localhost:3001').replace(/\/$/, '');
const ONLY = args.only ? String(args.only).toLowerCase().split(',') : null;
const THEME = args.theme === 'day' ? 'day' : 'night';
const ALT_THEME = THEME === 'day' ? 'night' : 'day';
const SEED = String(args.seed ?? '42');
const ADAPT = args.adapt === '1' ? '1' : '0';
// (0.6.55) Extra URL flags for an A/B on the phones (`--query variants=0`).
const EXTRA_QS = args.query ? `&${String(args.query).replace(/^[?&]/, '')}` : '';
const SKIP_SHOTS = Boolean(args['skip-shots']);
const OUT = join('scripts', 'out', 'device-profile');
const OUT_FILE = args.out ? String(args.out) : null;

const env = { ...process.env };
if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
    if (m && !env[m[1]]) env[m[1]] = m[2];
  }
}
const USER = env.BROWSERSTACK_USERNAME;
const KEY = env.BROWSERSTACK_ACCESS_KEY;
if (!USER || !KEY) { console.log('device-profile: no BrowserStack keys, skipped'); process.exit(0); }

// In the page, once: counts GL draw + blit calls, main-thread ms in rAF
// callbacks, and long tasks (>50 ms where PerformanceObserver supports them).
function install() {
  if (window.__prof) return true;
  const canvas = document.querySelector('[data-renderer="gl"] canvas');
  const gl = canvas && canvas.getContext('webgl2');
  const p = window.__prof = { calls: 0, blits: 0, cpu: 0, longTasks: 0, longTaskMs: 0 };
  if (canvas) canvas.addEventListener('webglcontextlost', () => { window.__ctxLost ??= Math.round(performance.now()); });
  if (gl) {
    for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
      if (!gl[f]) continue;
      const o = gl[f].bind(gl);
      gl[f] = (...a) => { p.calls++; return o(...a); };
    }
    if (gl.blitFramebuffer) {
      const ob = gl.blitFramebuffer.bind(gl);
      gl.blitFramebuffer = (...a) => { p.calls++; p.blits++; return ob(...a); };
    }
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => raf(t => {
    const s = performance.now();
    try { cb(t); } finally { p.cpu += performance.now() - s; }
  });
  try {
    if (typeof PerformanceObserver !== 'undefined') {
      const po = new PerformanceObserver(list => {
        for (const e of list.getEntries()) { p.longTasks++; p.longTaskMs += e.duration; }
      });
      po.observe({ type: 'longtask', buffered: false });
    }
  } catch { /* Safari / unsupported */ }
  return !!gl;
}

// In the page (async): `ms` of frames; `path` gives the descent at t∈[0,1]
// (null holds still). Returns every gap, frames drawn, calls, blits, cpu, longTasks.
function measure(ms, path, done) {
  const p = window.__prof;
  const at = path ? new Function('t', `return (${path})(t);`) : null;
  const gaps = []; let last, drawn = 0, calls = 0, blits = 0, seen = p.calls, seenBlits = p.blits;
  const cpu0 = p.cpu, lt0 = p.longTasks, ltm0 = p.longTaskMs, t0 = performance.now();
  // (0.6.49) The adaptive motion scale (0.6.43) per frame, where the page has the hook.
  const dm = window.__debugMotion; const scales = [];
  (function step(now) {
    // Its step, not `frameScale`: a frame puts that back to 1 before it ends (0.6.83).
    if (dm) scales.push([1, 0.84, 0.72, 0.55][dm().motionTier] ?? 1);
    if (last !== undefined) gaps.push(now - last);
    last = now;
    if (p.calls > seen) { drawn++; calls += p.calls - seen; blits += p.blits - seenBlits; seen = p.calls; seenBlits = p.blits; }
    const t = Math.min(1, (now - t0) / ms);
    if (at) window.__pinDescent(at(t));
    if (t < 1) requestAnimationFrame(step);
    else done({
      gaps, drawn, calls, blits,
      cpu: p.cpu - cpu0,
      longTasks: p.longTasks - lt0,
      longTaskMs: p.longTaskMs - ltm0,
      secs: (now - t0) / 1000,
      errors: (window.__errors || []).slice(0, 5),
      scale: scales.length ? { min: Math.min(...scales), below: Math.round((scales.filter(x => x < 1).length / scales.length) * 100) } : null,
    });
  })(performance.now());
}

// (0.6.49) The OS, in the page (async): each of Control Centre opening, a
// window dragged across the screen and the Dynamic Island opening on hover,
// measured for `ms` while it happens. Synthetic pointer events (capture
// patched for them), so the same path runs on phones and the laptop.
function osProbe(kind, ms, done) {
  const p = window.__prof;
  const gaps = []; let last; const t0 = performance.now(); const cpu0 = p.cpu, lt0 = p.longTasks;
  const fire = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
  let tick = null; let end = () => {};
  if (kind === 'cc') {
    const b = document.querySelector('[aria-label^="Control Centre"]');
    if (!b) return done({ skip: 'no Control Centre button' });
    b.click();
    end = () => b.click();
  } else if (kind === 'island') {
    const isl = document.querySelector('[data-mode]');
    if (!isl) return done({ skip: 'no island' });
    const r = isl.getBoundingClientRect();
    fire(isl, 'pointerover', r.x + r.width / 2, r.y + r.height / 2);
    end = () => fire(isl, 'pointerout', 0, 0);
  } else if (kind === 'drag') {
    const h = document.querySelector('[data-owns-scroll][data-focused]:not([data-max]) h2');
    if (!h) return done({ skip: 'no movable window' });
    const orig = Element.prototype.setPointerCapture;
    Element.prototype.setPointerCapture = function (id) { try { orig.call(this, id); } catch { /* synthetic pointer */ } };
    const r = h.getBoundingClientRect();
    const x0 = r.x + r.width / 2, y0 = r.y + r.height / 2;
    fire(h, 'pointerdown', x0, y0);
    tick = t => fire(h, 'pointermove', x0 + Math.sin(t * Math.PI * 2) * 120, y0 + Math.sin(t * Math.PI * 4) * 40);
    end = () => { fire(h, 'pointerup', x0, y0); Element.prototype.setPointerCapture = orig; };
  }
  (function step(now) {
    if (last !== undefined) gaps.push(now - last);
    last = now;
    const t = Math.min(1, (now - t0) / ms);
    if (tick) tick(t);
    if (t < 1) requestAnimationFrame(step);
    else {
      end();
      done({ gaps, drawn: gaps.length, calls: 0, blits: 0, cpu: p.cpu - cpu0, longTasks: p.longTasks - lt0, longTaskMs: 0, secs: (now - t0) / 1000, errors: [] });
    }
  })(performance.now());
}

// Waits until two 1 s windows in a row draw at the same rate (≤15 s), so
// the load's tail or theme-switch crossfade doesn't read as rest.
function settle(done) {
  const p = window.__prof;
  let seen = p.calls, drawn = 0, prev = -99; const t0 = performance.now(); let w0 = t0;
  (function tick(now) {
    if (p.calls > seen) { drawn++; seen = p.calls; }
    if (now - w0 >= 1000) {
      if (Math.abs(drawn - prev) <= 1 || now - t0 > 15000) return done(true);
      prev = drawn; drawn = 0; w0 = now;
    }
    requestAnimationFrame(tick);
  })(performance.now());
}

// (0.6.49) The moves are the site's own glides, not straight lines at a set
// length: the four 0.6.19 viewpoints, each journey as long as the scroll
// layer makes it (`glideSeconds`, its trapezoid `glideEase`), from the real
// stops and track lengths, so the profile follows any change to the glide.
//   A = (0, 0, 0)            Opening
//   B = (1, desk end, 0)     Desk
//   C = (1, 1, contact 1st)  Laptop / Duo screen
//   D = (1, 1, contact end)  Pool overlook
const LVH = Object.fromEntries(
  [...readFileSync(new URL('../components/scroll/DescentTrack.jsx', import.meta.url), 'utf8').matchAll(/^\s{2}(about|desk|contact):\s*(\d+)/gm)].map(m => [m[1], +m[2]]),
);
// The glide's ramp share isn't exported; `glideEase` reads it, so the page-side copy needs it too.
const RAMP = +readFileSync(new URL('../components/scroll/viewpoints.js', import.meta.url), 'utf8').match(/const RAMP = ([\d.]+)/)[1];
// Spans in vh: the first track scrolls its length less a viewport; later ones their whole length.
const SPAN = { about: LVH.about - 100, desk: LVH.desk, contact: LVH.contact };
const Y = { A: 0, B: SPAN.about + DESK_STOPS.at(-1) * SPAN.desk, C: SPAN.about + SPAN.desk + CONTACT_STOPS[0] * SPAN.contact, D: SPAN.about + SPAN.desk + CONTACT_STOPS.at(-1) * SPAN.contact };
// A path through viewpoints, as [the page-side `t => descent` source, ms].
function glidePath(...stops) {
  const segs = [];
  for (let i = 1; i < stops.length; i++) segs.push({ a: Y[stops[i - 1]], b: Y[stops[i]], s: glideSeconds(Math.abs(Y[stops[i]] - Y[stops[i - 1]]), 100) });
  const total = segs.reduce((n, x) => n + x.s, 0);
  const ease = glideEase.toString();
  const src = `t => {
    const segs = ${JSON.stringify(segs)}, total = ${total}, span = ${JSON.stringify(SPAN)};
    const RAMP = ${RAMP}, ease = ${ease};
    let at = t * total, y = segs.at(-1).b;
    for (const g of segs) { if (at <= g.s) { y = g.a + (g.b - g.a) * ease(at / g.s); break; } at -= g.s; }
    const about = Math.min(1, y / span.about), d = y - span.about, desk = Math.min(1, Math.max(0, d / span.desk)), contact = Math.max(0, (d - span.desk) / span.contact);
    return { about, desk, contact };
  }`;
  return [src, Math.round(total * 1000)];
}
const GLIDES = {
  flight: glidePath('A', 'B'),
  deskToScreen: glidePath('B', 'C'),
  climb: glidePath('C', 'D', 'C'),
  whole: glidePath('A', 'B', 'C', 'D'),
};
// Not a real journey: the house's busiest stretch at a steady pace, kept as a stress test.
const PATHS = {
  ...Object.fromEntries(Object.entries(GLIDES).map(([k, [src]]) => [k, src])),
  climbHouse: 't => ({ about: 1, desk: 1, contact: t < 0.5 ? 0.35 + 0.9 * t : 0.8 - 0.9 * (t - 0.5) })',
};
const MS = { ...Object.fromEntries(Object.entries(GLIDES).map(([k, [, ms]]) => [k, ms])), climbHouse: 6000 };

const REST = [
  ['opening', { about: 0, desk: 0, contact: 0 }],
  ['desk', { about: 1, desk: DESK_STOPS.at(-1), contact: 0 }],
  ['screen', { about: 1, desk: 1, contact: CONTACT_STOPS[0] }],
  ['house', { about: 1, desk: 1, contact: 0.6 }],
  ['pool', { about: 1, desk: 1, contact: 0.96 }],
];

const SHOTS = [
  ['garden', { about: 1, desk: 1, contact: 0.35 }],
  ['house', { about: 1, desk: 1, contact: 0.6 }],
  ['pool', { about: 1, desk: 1, contact: 0.96 }],
  ['screen', { about: 1, desk: 1, contact: 0.02 }],
];

const r1 = x => Math.round(x * 10) / 10;
const pct = (n, d) => d ? Math.round((n / d) * 100) : 0;

function stats(m, hz, moving = false) {
  if (m.skip) return { skip: m.skip };
  const targetHz = hz || 60;
  const budgetMs = 1000 / targetHz;
  const s = [...m.gaps].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0) || 1;
  const p50 = r1(s[s.length >> 1] ?? 0);
  const p95 = r1(s[Math.floor(s.length * 0.95)] ?? 0);
  const p99 = r1(s[Math.floor(s.length * 0.99)] ?? 0);
  const max = r1(s.at(-1) ?? 0);
  const cpuPerFrame = r1(m.cpu / Math.max(1, s.length));
  const cpuPerDraw = m.drawn ? r1(m.cpu / m.drawn) : 0;
  let bound = 'ok';
  if (moving && p50 > budgetMs * 1.15) {
    if (cpuPerFrame >= p50 * 0.55) bound = 'cpu';
    else if (cpuPerFrame < p50 * 0.4) bound = 'gpu';
    else bound = 'mixed';
  }
  return {
    fps: r1(s.length * 1000 / sum),
    targetHz,
    hitPct: pct(s.filter(g => g <= budgetMs * 1.25).length, s.length),
    p50, p95, p99, max,
    budgetPct: Math.round((p50 / budgetMs) * 100),
    late: s.filter(g => g > budgetMs * 1.5).length,
    jank50: s.filter(g => g > 50).length,
    frames: s.length,
    drawnPerSec: r1(m.drawn / Math.max(0.001, m.secs)),
    callsPerDraw: m.drawn ? Math.round(m.calls / m.drawn) : 0,
    blitsPerDraw: m.drawn ? r1(m.blits / m.drawn) : 0,
    cpuPerFrame,
    cpuPerDraw,
    ...(moving ? { bound } : {}),
    longTasks: m.longTasks || 0,
    longTaskMs: Math.round(m.longTaskMs || 0),
    ...(m.scale ? { scaleMin: m.scale.min, scaleBelowPct: m.scale.below } : {}),
  };
}

// The default ten, `--all` for every device with WebGL2, `--only` for any of them;
// `--landscape` holds the device on its side (the laptop, not the Duo).
const LAND = Boolean(args.landscape);
const devices = DEVICES.filter(d => d.expect !== 'stills' && (ONLY || args.all || (LAND ? d.side : d.profile))).filter(d => !ONLY || ONLY.some(o => d.deviceName.toLowerCase().includes(o) || d.chip.toLowerCase().includes(o)));
const local = /^https?:\/\/(localhost|127\.0\.0\.1)/.test(BASE);
const localIdentifier = local ? `portfolio-${randomUUID().slice(0, 8)}` : undefined;
mkdirSync(OUT, { recursive: true });
let tunnel = null;
if (local) {
  tunnel = new Local();
  await new Promise((resolve, reject) =>
    tunnel.start({ key: KEY, localIdentifier, forceLocal: 'true', logFile: join(OUT, 'local.log') }, err => (err ? reject(err) : resolve())));
}
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const build = `device-profile v${version} ${new Date().toISOString().slice(0, 16)}`;
const outPath = OUT_FILE ? (OUT_FILE.includes('/') ? OUT_FILE : join(OUT, OUT_FILE)) : join(OUT, `profile-${version}-${THEME}${LAND ? '-side' : ''}.json`);

mkdirSync(dirname(outPath), { recursive: true });
const shotFile = (d, name) => join(dirname(outPath), `shot-${d.deviceName}-${d.osVersion}${LAND ? '-side' : ''}-${name}.png`.replace(/[^\w./-]+/g, '_'));

const results = [];
try {
  for (const d of devices) {
    const row = { device: d.deviceName, chip: d.chip, os: `${d.browserName} ${d.osVersion}`, theme: THEME, altTheme: ALT_THEME, seed: SEED, adapt: ADAPT, errors: [] };
    let driver;
    try {
      driver = await new Builder().usingServer('https://hub.browserstack.com/wd/hub').withCapabilities({
        browserName: d.browserName,
        'bstack:options': {
          deviceName: d.deviceName, osVersion: d.osVersion, realMobile: 'true', userName: USER, accessKey: KEY,
          projectName: 'portfolio', buildName: build, sessionName: d.chip, ...(LAND ? { deviceOrientation: 'landscape' } : {}), ...(local ? { local: 'true', localIdentifier } : {}),
        },
      }).build();
    } catch (err) {
      row.note = `unavailable: ${String(err.message ?? err).split('\n')[0].slice(0, 140)}`;
      results.push(row); console.log(`n/a  ${d.deviceName}: ${row.note}`); continue;
    }

    // (0.6.83) A page that stops answering held the whole run up for 15 minutes:
    // every call has a limit of its own, over the browser's.
    for (const [m, secs] of [['executeScript', 45], ['executeAsyncScript', 135], ['get', 150], ['takeScreenshot', 60], ['quit', 30]]) {
      const f = driver[m].bind(driver);
      driver[m] = (...a) => {
        let id;
        const limit = new Promise((_, no) => { id = setTimeout(() => no(new Error(`timed out: no answer to ${m} in ${secs} s`)), secs * 1000); });
        return Promise.race([f(...a), limit]).finally(() => clearTimeout(id));
      };
    }

    const run = (fn, ...a) => driver.executeAsyncScript(`(${fn.toString()})(${a.map(x => JSON.stringify(x)).join(',')}${a.length ? ',' : ''}arguments[arguments.length - 1]);`);
    const pin = v => driver.executeScript(`window.__pinDescent(${JSON.stringify(v)});`);
    const getHeap = () => driver.executeScript('return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;').catch(() => null);
    const step = async (name, f) => {
      try { await f(); } catch (e) {
        const m = String(e.message ?? e).split('\n')[0].slice(0, 140);
        if (/atom execution|timed? ?out|Timeout/i.test(m)) { row.hung = name; throw new Error(`hung at ${name}`); }
        row.errors.push(`${name}: ${m}`);
      }
    };

    try {
      await driver.manage().setTimeouts({ script: 120000 });
      await driver.get('about:blank');
      row.hz = await driver.executeAsyncScript(`const done = arguments[arguments.length - 1];
        const gaps = []; let last; const t0 = performance.now();
        (function s(now) { if (last !== undefined) gaps.push(now - last); last = now;
          if (now - t0 < 1500) requestAnimationFrame(s); else { gaps.sort((a, b) => a - b); done(Math.round(1000 / gaps[Math.floor(gaps.length / 2)])); } })(performance.now());`);

      // First-visit intro: sky hold + tilt frames to landing.
      await driver.get(`${BASE}/?theme=${THEME}&adapt=${ADAPT}&seed=${SEED}${EXTRA_QS}`);
      row.intro = await driver.executeAsyncScript(`const done = arguments[arguments.length - 1];
        const t0 = 0; const gaps = []; let last; let hold = null;
        const end = r => done(r);
        setTimeout(() => end({ hold, timeout: true, state: document.documentElement.dataset.intro ?? null }), 30000);
        (function s(now) {
          const st = document.documentElement.dataset.intro;
          if (st === 'off') return end({ off: true });
          if (st === 'tilt') { if (hold == null) hold = Math.round(now - t0); if (last !== undefined) gaps.push(now - last); last = now; }
          if (st === 'done' && hold != null) {
            gaps.sort((a, b) => a - b);
            const span = gaps.reduce((a, b) => a + b, 0);
            return end({
              hold,
              fps: +(1000 * gaps.length / Math.max(1, span)).toFixed(1),
              p50: +(gaps[gaps.length >> 1] ?? 0).toFixed(1),
              p95: +(gaps[Math.floor(gaps.length * 0.95)] ?? 0).toFixed(1),
              max: +(gaps.at(-1) ?? 0).toFixed(1),
              over20: gaps.filter(g => g > 20).length,
              frames: gaps.length,
            });
          }
          requestAnimationFrame(s);
        })(performance.now());`).catch(e => ({ error: String(e.message ?? e).split('\n')[0].slice(0, 120) }));

      // Pin deterministic tree seed in localStorage too so live deployments
      // without ?seed= still render the exact same forest on every device.
      await driver.executeScript(`try { localStorage.setItem('abg-trees', ${JSON.stringify(SEED)}); } catch {}`).catch(() => {});

      // Main session load (intro skipped, deterministic trees).
      const t0 = Date.now();
      await driver.get(`${BASE}/?theme=${THEME}&adapt=${ADAPT}&intro=0&seed=${SEED}${EXTRA_QS}`);
      const nav = Date.now() - t0;
      await driver.wait(async () => driver.executeScript("const h = document.querySelector('[data-renderer]'); if (!h) return false; const r = h.getAttribute('data-renderer'); return !!r && (r !== 'gl' || !!h.querySelector('canvas'));").catch(() => false), 120000).catch(() => false);
      row.renderer = await driver.executeScript("return document.querySelector('[data-renderer]')?.getAttribute('data-renderer') ?? null;");
      row.load = { pageLoad: nav, rendererPicked: Date.now() - t0 };

      const hw = await driver.executeScript(`
        const c = document.querySelector('[data-renderer="gl"] canvas');
        const probe = c || document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
        const tq = gl && gl.getExtension('EXT_disjoint_timer_query_webgl2');
        return {
          gpu: gl ? gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : null,
          vendor: gl ? gl.getParameter(dbg ? dbg.UNMASKED_VENDOR_WEBGL : gl.VENDOR) : null,
          glVersion: gl ? gl.getParameter(gl.VERSION) : null,
          maxTex: gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : null,
          hasTimerQuery: !!tq,
          dpr: devicePixelRatio,
          viewport: { w: innerWidth, h: innerHeight },
          canvas: c ? { w: c.width, h: c.height } : null,
          introDebug: window.__debugIntro ? window.__debugIntro() : null,
          motion: window.__debugMotion ? window.__debugMotion() : null,
        };
      `).catch(() => ({}));
      row.gpu = hw.gpu ?? null;
      row.vendor = hw.vendor ?? null;
      row.glVersion = hw.glVersion ?? null;
      row.maxTex = hw.maxTex ?? null;
      row.hasTimerQuery = !!hw.hasTimerQuery;
      row.dpr = hw.dpr ?? null;
      row.viewport = hw.viewport ?? null;
      row.canvas = hw.canvas ?? null;
      if (hw.introDebug) row.introDebug = hw.introDebug;
      // (0.6.49) The intro's GPU drain (0.6.44) and its tilt scale; null on a build without the hook.
      row.introDrain = hw.motion ? { bakeMs: hw.motion.introBakeMs, tiltScale: hw.motion.introTiltScale } : null;

      if (row.renderer !== 'gl') throw new Error(`renderer ${row.renderer}`);
      await driver.executeScript(`return (${install.toString()})();`);
      row.load.heapOpeningMB = await getHeap();

      // Rest at the opening first (before the house is built).
      row.rest = {};
      row.restState = {};
      await step('rest opening', async () => {
        await pin(REST[0][1]); await run(settle);
        row.rest.opening = stats(await run(measure, 4000, null), row.hz, false);
        row.restState.opening = await driver.executeScript(`return {
          rest: window.__debugRest ? window.__debugRest() : null,
          desk: window.__debugDesk ? window.__debugDesk() : null,
          lamp: !!document.querySelector('button[aria-label^="Lamp"]'),
        };`).catch(() => null);
      });

      // Trigger house build and wait until fully ready.
      await pin({ about: 1, desk: 1, contact: 0.96 });
      const ready = await driver.wait(async () => driver.executeScript('return !!(window.__debugHouse && window.__debugHouse().ready);').catch(() => false), 180000).catch(() => false);
      const houseInfo = await driver.executeScript('return window.__debugHouse ? window.__debugHouse() : null;').catch(() => null);
      const ht = houseInfo?.times ?? null;
      const from = ht?.loading ?? 0;
      row.load.house = ready && ht
        ? {
            startedAt: from,
            meshReady: ht['mesh-ready'] - from,
            ready: ht.ready - from,
            meshReadyPage: ht['mesh-ready'],
            readyPage: ht.ready,
            verticesReleased: houseInfo.verticesReleased ?? null,
          }
        : 'never ready';
      row.ctxLostAt = await driver.executeScript('return window.__ctxLost ?? null;').catch(() => null);
      row.load.heapMB = await getHeap();

      // Rest at all remaining real viewpoints (desk 0.5, screen 0.02, house 0.6, pool 0.96).
      for (const [name, v] of REST.slice(1)) {
        await step(`rest ${name}`, async () => {
          await pin(v); await run(settle);
          const s0 = await driver.executeScript('return window.__debugScreen ? window.__debugScreen().redraws : null;').catch(() => null);
          row.rest[name] = stats(await run(measure, 4000, null), row.hz, false);
          row.restState[name] = await driver.executeScript(`return {
            rest: window.__debugRest ? window.__debugRest() : null,
            screen: window.__debugScreen ? window.__debugScreen() : null,
            desk: window.__debugDesk ? window.__debugDesk() : null,
            lamp: !!document.querySelector('button[aria-label^="Lamp"]'),
          };`).catch(() => null);
          if (s0 != null && row.restState[name]?.screen) {
            row.restState[name].screenPerSec = r1((row.restState[name].screen.redraws - s0) / 4);
          }
        });
        // On laptop / landscape tablet where the macOS dock is rendered, also
        // measure screen with an open Finder window, then close it cleanly.
        if (name === 'screen') {
          const hasDock = await driver.executeScript("return !!document.querySelector('[data-dock=\"finder\"]');").catch(() => false);
          if (hasDock) {
            await step('rest screenWin', async () => {
              await driver.executeScript("document.querySelector('[data-dock=\"finder\"]')?.click();");
              await new Promise(r => setTimeout(r, 800));
              await run(settle);
              row.rest.screenWin = stats(await run(measure, 4000, null), row.hz, false);
              // (0.6.49) A window dragged across the screen, Finder still open.
              row.osUi = row.osUi || {};
              row.osUi.drag = stats(await run(osProbe, 'drag', 2500), row.hz, true);
              await new Promise(r => setTimeout(r, 400));
              await driver.executeScript("document.querySelector('button[data-kind=\"close\"]')?.click();");
              await new Promise(r => setTimeout(r, 400));
            });
          }
          // (0.6.49) Control Centre opening and the Dynamic Island's card, on
          // every device (the Duo runs the OS too).
          row.osUi = row.osUi || {};
          for (const [k, ms] of [['cc', 1500], ['island', 1500]]) {
            await step(`os ${k}`, async () => {
              await run(settle);
              row.osUi[k] = stats(await run(osProbe, k, ms), row.hz, true);
              await new Promise(r => setTimeout(r, 900));
            });
          }
        }
      }
      if (row.restState.screen && !row.restState.screen.screen?.ready) {
        row.errors.push(`screen: not drawn (${JSON.stringify(row.restState.screen.screen)})`);
      }

      // Stills of primary theme (garden, house, pool, screen).
      row.shots = [];
      if (!SKIP_SHOTS) {
        for (const [name, v] of SHOTS) {
          await step(`shot ${name}`, async () => {
            await pin(v); await run(settle);
            const file = shotFile(d, `${THEME}-${name}`);
            writeFileSync(file, Buffer.from(await driver.takeScreenshot(), 'base64'));
            row.shots.push(file);
          });
        }
      }

      // Moving journeys in primary theme (real 0.6.19 viewpoints + historical climbHouse).
      row.move = {};
      await pin({ about: 0, desk: 0, contact: 0 });
      await run(settle);
      for (const [name, ms] of [
        ['flight', MS.flight],
        ['deskToScreen', MS.deskToScreen],
        ['climb', MS.climb],
        ['climbHouse', MS.climbHouse],
        ['whole', MS.whole],
      ]) {
        await step(`move ${name}`, async () => {
          const m = await run(measure, ms, PATHS[name]);
          row.move[name] = stats(m, row.hz, true);
          for (const e of m.errors) if (!row.errors.includes(e)) row.errors.push(e);
        });
      }

      // Thermal repeat of `whole` in the SAME theme (true apples-to-apples heat test).
      await step('move wholeAgain', async () => {
        const m = await run(measure, MS.whole, PATHS.whole);
        row.move.wholeAgain = stats(m, row.hz, true);
        if (row.move.whole?.fps) {
          row.thermalDropPct = r1((1 - row.move.wholeAgain.fps / row.move.whole.fps) * 100);
        }
      });

      // Theme switch at the opening (clicks sun/moon button → flips to ALT_THEME).
      await step('switch', async () => {
        await pin({ about: 0, desk: 0, contact: 0 }); await run(settle);
        const clicked = await driver.executeScript("const b = document.querySelector('button[data-sun-toggle]'); if (!b) return false; b.click(); return true;");
        if (!clicked) throw new Error('no sun button');
        row.switch = stats(await run(measure, 5000, null), row.hz, true);
      });

      // Opposite theme benchmarks (Pool rest + Pool still + Pool climb in ALT_THEME).
      await step(`rest pool (${ALT_THEME})`, async () => {
        await pin({ about: 1, desk: 1, contact: 0.96 });
        await driver.wait(async () => driver.executeScript('return !(window.__debugHouse && window.__debugHouse().probesStale);').catch(() => true), 15000).catch(() => false);
        await run(settle);
        row.rest.poolAlt = stats(await run(measure, 4000, null), row.hz, false);
        if (!SKIP_SHOTS) {
          const file = shotFile(d, `${ALT_THEME}-pool`);
          writeFileSync(file, Buffer.from(await driver.takeScreenshot(), 'base64'));
          row.shots.push(file);
        }
      });

      await step(`move climb (${ALT_THEME})`, async () => {
        const m = await run(measure, MS.climb, PATHS.climb);
        row.move.climbAlt = stats(m, row.hz, true);
      });

      // End-of-session health & memory delta.
      row.load.heapEndMB = await getHeap();
      if (row.load.heapEndMB != null && row.load.heapMB != null) {
        row.load.heapDeltaMB = row.load.heapEndMB - row.load.heapMB;
      }
      row.canvasEnd = await driver.executeScript("const c = document.querySelector('[data-renderer=\"gl\"] canvas'); return c ? { w: c.width, h: c.height } : null;").catch(() => null);
      const lateLost = await driver.executeScript('return window.__ctxLost ?? null;').catch(() => null);
      if (lateLost != null) row.ctxLostAt ??= lateLost;
      const pageErrors = await driver.executeScript('return (window.__errors || []).slice(0, 10);').catch(() => []);
      for (const e of pageErrors) if (!row.errors.includes(e)) row.errors.push(e);
      row.finalRenderer = await driver.executeScript("return document.querySelector('[data-renderer]')?.getAttribute('data-renderer') ?? null;").catch(() => null);
    } catch (err) {
      row.errors.push(`run: ${String(err.message ?? err).split('\n')[0].slice(0, 140)}`);
    } finally {
      await driver.quit().catch(() => {});
      results.push(row);
      const fm = s => s?.skip ? `skipped (${s.skip})` : s
        ? `${String(s.fps).padStart(5)}fps (${String(s.hitPct).padStart(3)}%@${s.targetHz}Hz) p50 ${s.p50} p95 ${s.p95} p99 ${s.p99} max ${s.max} · bud ${s.budgetPct}% · late ${s.late} j50 ${s.jank50} · ${s.callsPerDraw}c(${s.blitsPerDraw}b) cpu ${s.cpuPerFrame}ms [${s.bound ?? ''}]${s.scaleMin != null ? ` · scale ≥${s.scaleMin} (${s.scaleBelowPct}% <1)` : ''}`
        : '—';
      const fr = s => s ? `${s.drawnPerSec}/s×${s.callsPerDraw}c(${s.blitsPerDraw}b) cpu ${s.cpuPerFrame}` : '—';
      const vp = row.viewport ? `${row.viewport.w}×${row.viewport.h}` : '?';
      const cv = row.canvas ? `${row.canvas.w}×${row.canvas.h}` : '?';
      console.log(`\n${d.deviceName} · ${row.gpu ?? '?'} · ${row.hz ?? '?'} Hz · dpr ${row.dpr ?? '?'} · vp ${vp} · canvas ${cv} · maxTex ${row.maxTex ?? '?'}`);
      if (row.load) {
        const hs = typeof row.load.house === 'object'
          ? `start ${(row.load.house.startedAt / 1000).toFixed(1)}s → mesh ${(row.load.house.meshReady / 1000).toFixed(1)}s, ready ${(row.load.house.ready / 1000).toFixed(1)}s`
          : row.load.house;
        const hp = row.load.heapMB != null
          ? `heap ${row.load.heapOpeningMB ?? '?'}→${row.load.heapMB}→${row.load.heapEndMB ?? '?'} MB (Δ${row.load.heapDeltaMB ?? '?'})`
          : 'heap —';
        console.log(`  load    page ${row.load.pageLoad} ms · renderer ${row.load.rendererPicked} ms · house ${hs} · ${hp}`);
      }
      if (row.intro) {
        console.log(`  intro   ${row.intro.off ? 'off' : row.intro.error ? row.intro.error : row.intro.timeout ? `timed out (${row.intro.state}, hold ${row.intro.hold ?? '—'} ms)` : `hold ${row.intro.hold} ms · tilt ${row.intro.fps} fps, p50 ${row.intro.p50} p95 ${row.intro.p95} max ${row.intro.max} ms, >20 ms ${row.intro.over20}`}`);
      }
      if (row.introDrain) console.log(`  drain   intro GPU drain ${row.introDrain.bakeMs} ms · tilt scale ${row.introDrain.tiltScale}`);
      if (row.osUi) for (const [k, s] of Object.entries(row.osUi)) console.log(`  ${('os ' + k).padEnd(13)} ${fm(s)}`);
      if (row.rest) console.log(`  rest    ${Object.entries(row.rest).map(([k, s]) => `${k} ${fr(s)}`).join(' · ')}`);
      const sc = row.restState?.screen;
      if (sc) console.log(`  screen  ${sc.screen?.device ?? '?'} ${sc.screen?.ready ? 'drawn' : 'NOT drawn'} · ${sc.screenPerSec ?? '—'} redraws/s · desk ${sc.desk?.loaded ? 'in' : 'out'} · lamp ${sc.lamp ? 'up' : 'none'}`);
      if (row.shots?.length) console.log(`  shots   ${row.shots.length} in ${dirname(outPath)}`);
      if (row.move) for (const [k, s] of Object.entries(row.move)) console.log(`  ${k.padEnd(13)} ${fm(s)}`);
      if (row.thermalDropPct != null) console.log(`  thermal       whole→wholeAgain FPS drop: ${row.thermalDropPct}%`);
      if (row.switch) console.log(`  ${'switch'.padEnd(13)} ${fm(row.switch)}`);
      if (row.ctxLostAt != null) console.log(`  context LOST at ${row.ctxLostAt} ms`);
      if (row.finalRenderer && row.finalRenderer !== row.renderer) console.log(`  renderer fell back: ${row.renderer} -> ${row.finalRenderer}`);
      if (row.errors.length) console.log(`  errors  ${row.errors.join(' | ')}`);
      writeFileSync(outPath, JSON.stringify({ base: BASE, build, theme: THEME, altTheme: ALT_THEME, seed: SEED, adapt: ADAPT, results }, null, 2));
    }
  }
} finally {
  if (tunnel) await new Promise(r => tunnel.stop(r));
}

// Final compact cross-device summary table.
console.log(`\n=== Summary (${BASE} · v${version} · ${THEME}/${ALT_THEME} · seed=${SEED} · adapt=${ADAPT}) ===`);
const pad = (s, n) => String(s ?? '—').slice(0, n).padEnd(n);
console.log(`${pad('Device', 26)} ${pad('Hz', 4)} ${pad('Canvas', 10)} ${pad('House', 6)} ${pad('Flight', 11)} ${pad(`Climb(${THEME[0]})`, 11)} ${pad(`Climb(${ALT_THEME[0]})`, 11)} ${pad('Whole', 11)} ${pad('Heat', 6)} ${pad('PoolR', 9)} ${pad('PoolAlt', 9)} ${pad('Scale', 9)} ${pad('Drag', 9)} ${pad('CC', 9)} ${pad('Island', 9)}`);
for (const r of results) {
  const cv = r.canvas ? `${r.canvas.w}×${r.canvas.h}` : '—';
  const hs = typeof r.load?.house === 'object' ? `${(r.load.house.ready / 1000).toFixed(1)}s` : (r.note ? 'n/a' : '—');
  const mf = s => s ? `${s.fps}/${s.p95}` : '—';
  const rf = s => s ? `${s.drawnPerSec}×${s.callsPerDraw}` : '—';
  const of = s => s?.skip ? 'skip' : s ? `${s.fps}/${s.p95}` : '—';
  const heat = r.thermalDropPct != null ? `${r.thermalDropPct}%` : '—';
  console.log(`${pad(r.device, 26)} ${pad(r.hz, 4)} ${pad(cv, 10)} ${pad(hs, 6)} ${pad(mf(r.move?.flight), 11)} ${pad(mf(r.move?.climb), 11)} ${pad(mf(r.move?.climbAlt), 11)} ${pad(mf(r.move?.whole), 11)} ${pad(heat, 6)} ${pad(rf(r.rest?.pool), 9)} ${pad(rf(r.rest?.poolAlt), 9)} ${pad(r.move?.climb?.scaleMin != null ? `${r.move.climb.scaleMin}/${r.move.climb.scaleBelowPct}%` : 'n/a', 9)} ${pad(of(r.osUi?.drag), 9)} ${pad(of(r.osUi?.cc), 9)} ${pad(of(r.osUi?.island), 9)}`);
}
console.log(`\n${results.length} devices · ${outPath}`);
