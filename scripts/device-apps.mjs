#!/usr/bin/env node
/**
 * Every app of the device's OS, opened and used on real phones and tablets
 * (0.6.80, BrowserStack Automate; keys in `.env.local`). `device-profile`
 * measures the scene; this checks what a visitor does on the screen. Per
 * device, one session, two passes:
 *
 *   1. as it comes (night, the text size the screen gives): each app opened
 *      from the dock, a real swipe through it, the Browser's first project
 *      loaded, a mail typed (never sent), a note read, the Terminal used,
 *      every Settings pane; then the menus, Control Centre, the Notification
 *      Centre, Spotlight, and four windows at once;
 *   2. by day with the largest text: each app again.
 *
 * Each step records how long the app took to open, its frames, page errors, a
 * lost WebGL context, and what looks wrong in the window: words cut or outside
 * it, broken pictures, "undefined" or a broken character, targets under
 * 24 px. A still of each goes beside the results: look at them.
 *
 *   node scripts/device-apps.mjs [--base URL] [--only <name[:os],…>]
 *        [--landscape] (on its side: the laptop's layout; the `side` devices)
 *        [--emulate] (Playwright's Chromium instead, to test this script)
 *        [--out DIR] (default scripts/out/device-apps)
 *
 * A localhost base goes through a BrowserStack Local tunnel.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEVICES } from './lib/deviceList.mjs';

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  if (!process.argv[i].startsWith('--')) continue;
  const next = process.argv[i + 1];
  args[process.argv[i].slice(2)] = next && !next.startsWith('--') ? (i++, next) : true;
}
const BASE = String(args.base ?? 'http://localhost:3001').replace(/\/$/, '');
const OUT = String(args.out ?? join('scripts', 'out', 'device-apps'));
const LAND = Boolean(args.landscape);
const EMULATE = Boolean(args.emulate);
const ONLY = args.only ? String(args.only).toLowerCase().split(',') : null;
mkdirSync(OUT, { recursive: true });
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const env = { ...process.env };
if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
    if (m && !env[m[1]]) env[m[1]] = m[2];
  }
}
if (!EMULATE && !(env.BROWSERSTACK_USERNAME && env.BROWSERSTACK_ACCESS_KEY)) {
  console.log('device-apps: no BrowserStack keys, skipped');
  process.exit(0);
}
const devices = EMULATE
  ? [{ chip: 'emulated', deviceName: 'Emulated', osVersion: '0' }]
  : DEVICES.filter(d => !LAND || (ONLY ? true : d.side)).filter(d => !ONLY || ONLY.some(o => `${d.deviceName}:${d.osVersion}`.toLowerCase().includes(o)));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- in the page ----
function hooks() {
  // Where the page feels a touch (`aim`, below).
  if (!window.__box) addEventListener('touchstart', e => { window.__felt = [e.touches[0].clientX, e.touches[0].clientY]; }, { capture: true, passive: true });
  // An element's box on the screen. Older browsers give it in the element's own
  // zoomed units, inside an app at a larger text size (`zoomOver`, glassStore.js).
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;top:0;left:0;width:10px;height:10px;visibility:hidden;zoom:2';
  document.body.append(probe);
  const old = probe.getBoundingClientRect().width < 15;
  probe.remove();
  window.__box = el => {
    const b = el.getBoundingClientRect(); let by = 1;
    if (old) for (let n = el; n; n = n.parentElement) by *= parseFloat(n.style?.zoom) || 1;
    return by === 1 ? b : new DOMRect(b.left * by, b.top * by, b.width * by, b.height * by);
  };
  window.__errs ??= (() => {
    const e = [];
    addEventListener('error', x => e.push(`error: ${x.message || x.target?.src || x.target?.href || x.type}`.slice(0, 160)), true);
    addEventListener('unhandledrejection', x => e.push(`rejection: ${String(x.reason?.message ?? x.reason).slice(0, 140)}`));
    const o = console.error; console.error = (...a) => { e.push(`console: ${a.map(String).join(' ').slice(0, 160)}`); o(...a); };
    document.querySelector('[data-renderer="gl"] canvas')?.addEventListener('webglcontextlost', () => { window.__ctxLost = true; });
    return e;
  })();
}
// Clicks what `sel` finds (the n-th), then measures frames for `ms`.
function act(sel, n, ms, readySel, done) {
  const el = [...document.querySelectorAll(sel)][n];
  if (!el) return done({ missing: sel });
  const gaps = []; let last, ready = null; const t0 = performance.now();
  el.click();
  (function f(now) {
    if (last !== undefined) gaps.push(now - last);
    last = now;
    if (ready == null && readySel && document.querySelector(readySel)) ready = Math.round(performance.now() - t0);
    if (now - t0 < ms) return requestAnimationFrame(f);
    const s = [...gaps].sort((a, b) => a - b);
    done({ ready, fps: Math.round(1000 * gaps.length / gaps.reduce((a, b) => a + b, 0)), p50: Math.round(s[s.length >> 1]), max: Math.round(s.at(-1)), over50: s.filter(g => g > 50).length });
  })(t0);
}
// What looks wrong inside `sel`: words cut or outside, broken pictures, odd characters, small targets.
function audit(sel) {
  const root = document.querySelector(sel);
  if (!root) return { missing: sel };
  const R = window.__box(root);
  const out = { size: [Math.round(R.width), Math.round(R.height)], cut: [], outside: [], broken: [], odd: [], small: [], chars: root.innerText.trim().length };
  const say = el => (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50);
  const scrolls = el => { for (let p = el.parentElement; p && p !== root.parentElement; p = p.parentElement) { const c = getComputedStyle(p); if (/auto|scroll/.test(c.overflowX + c.overflowY)) return true; } return false; };
  for (const el of root.querySelectorAll('*')) {
    const r = window.__box(el);
    if (!r.width || !r.height) continue;
    const c = getComputedStyle(el);
    if (c.visibility === 'hidden' || c.opacity === '0' || el.closest('[aria-hidden="true"], .visually-hidden')) continue;
    const words = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (words) {
      if (/hidden|clip/.test(c.overflowX) && el.scrollWidth > el.clientWidth + 2 && c.textOverflow !== 'ellipsis') out.cut.push(`→ ${say(el)}`);
      if (/hidden|clip/.test(c.overflowY) && el.scrollHeight > el.clientHeight + 3 && !(c.webkitLineClamp > 0)) out.cut.push(`↓ ${say(el)}`);
      if (!scrolls(el) && (r.right > R.right + 2 || r.left < R.left - 2 || r.bottom > R.bottom + 2)) out.outside.push(say(el));
      if (/\uFFFD|undefined|\bNaN\b|\[object/.test(el.textContent)) out.odd.push(say(el));
    }
    if (el.tagName === 'IMG' && el.complete && !el.naturalWidth) out.broken.push(el.currentSrc || el.src);
    if (/^(BUTTON|A|INPUT|SELECT)$/.test(el.tagName) && Math.min(r.width, r.height) < 24) out.small.push(`${say(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  for (const k of ['cut', 'outside', 'broken', 'odd', 'small']) out[k] = [...new Set(out[k])].slice(0, 12);
  return out;
}
// The tallest thing in `sel` that scrolls: marked, so that it can be found again.
function scroller(sel) {
  const root = document.querySelector(sel);
  if (!root) return null;
  document.querySelectorAll('[data-t-scroll]').forEach(e => e.removeAttribute('data-t-scroll'));
  const all = [...root.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 24 && /auto|scroll/.test(getComputedStyle(e).overflowY) && window.__box(e).height > 60);
  const el = all.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0];
  if (!el) return null;
  el.setAttribute('data-t-scroll', '');
  if (el.scrollTop > el.scrollHeight - el.clientHeight - 4) el.scrollTop = 0; // the Terminal sits at its end
  const r = window.__box(el);
  return { x: Math.round(r.left + r.width / 2), y0: Math.round(r.top + r.height * 0.75), y1: Math.round(r.top + r.height * 0.25), top: Math.round(el.scrollTop), room: el.scrollHeight - el.clientHeight };
}

// ---- the two ways of driving it ----
async function phone(d) {
  const { Builder } = await import('selenium-webdriver');
  const driver = await new Builder().usingServer('https://hub.browserstack.com/wd/hub').withCapabilities({
    browserName: d.browserName,
    'bstack:options': { deviceName: d.deviceName, osVersion: d.osVersion, realMobile: 'true', userName: env.BROWSERSTACK_USERNAME, accessKey: env.BROWSERSTACK_ACCESS_KEY, projectName: 'portfolio', buildName: `device-apps v${version}`, sessionName: `${d.deviceName}${LAND ? ' on its side' : ''}`, idleTimeout: 120, ...(tunnel ? { local: 'true', localIdentifier } : {}), ...(LAND ? { deviceOrientation: 'landscape' } : {}) },
  }).build();
  await driver.manage().setTimeouts({ script: 60000, pageLoad: 120000 });
  return {
    goto: u => driver.get(u),
    // A page that has died answers with the driver's own error, as a value.
    js: async (f, ...a) => {
      const v = await driver.executeScript(`return (${f}).apply(null, arguments);`, ...a);
      if (v && typeof v === 'object' && typeof v.error === 'string') throw new Error(`the page didn't answer: ${String(v.message || v.error).slice(0, 120)}`);
      return v;
    },
    wait: (f, ...a) => driver.executeAsyncScript(`(${f}).apply(null, arguments);`, ...a),
    swipe: s => driver.execute(new Command('actions').setParameter('actions', [{ type: 'pointer', id: 'finger', parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', duration: 0, x: s.x, y: s.y0 }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 60 }, { type: 'pointerMove', duration: 350, x: s.x, y: s.y1 }, { type: 'pointerUp', button: 0 }] }])),
    type: async (sel, text) => { const { By } = await import('selenium-webdriver'); const el = await driver.findElement(By.css(sel)); await el.click(); await sleep(1500); await el.sendKeys(text); },
    shot: async f => writeFileSync(f, Buffer.from(await driver.takeScreenshot(), 'base64')),
    end: () => driver.quit(),
  };
}
let Command;
let tunnel = null;
const localIdentifier = `portfolio-${randomUUID().slice(0, 8)}`;
if (!EMULATE && /^https?:\/\/(localhost|127\.0\.0\.1)/.test(BASE)) {
  const { Local } = await import('browserstack-local');
  tunnel = new Local();
  await new Promise((resolve, reject) => tunnel.start({ key: env.BROWSERSTACK_ACCESS_KEY, localIdentifier, forceLocal: 'true', logFile: join(OUT, 'local.log') }, err => (err ? reject(err) : resolve())));
}
if (!EMULATE) ({ Command } = await import('selenium-webdriver/lib/command.js').then(m => ({ Command: m.Command ?? m.default.Command })));

async function emulated() {
  const { chromium } = await import('playwright');
  const b = await chromium.launch({ channel: undefined, args: ['--use-angle=metal', '--enable-gpu'] });
  const p = await (await b.newContext({ viewport: LAND ? { width: 844, height: 390 } : { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  return {
    goto: u => p.goto(u),
    js: (f, ...a) => p.evaluate(`(${f}).apply(null, ${JSON.stringify(a)})`),
    wait: (f, ...a) => p.evaluate(`new Promise(r => (${f}).apply(null, [...${JSON.stringify(a)}, r]))`),
    swipe: async s => { const c = await p.context().newCDPSession(p); await c.send('Input.synthesizeScrollGesture', { x: s.x, y: s.y0, yDistance: s.y1 - s.y0, gestureSourceType: 'touch' }); },
    type: async (sel, text) => { await p.click(sel, { force: true }); await p.keyboard.type(text); },
    shot: f => p.screenshot({ path: f }),
    end: () => b.close(),
  };
}

const W = 'section[data-owns-scroll][data-focused]:not([data-closing])';
// The clock: the laptop's is the one dialog button with no label.
const NOTES = '[aria-label="Notification Centre"][aria-haspopup="dialog"], [aria-haspopup="dialog"]:not([aria-label])';
const APPS = ['about', 'browser', 'finder', 'mail', 'notes', 'terminal', 'settings', 'photos'];
const results = [];
for (const d of devices) {
  const name = `${d.deviceName} · ${d.osVersion}${LAND ? ' (side)' : ''}`;
  const slug = name.replace(/[^\w]+/g, '-').replace(/-$/, '');
  const row = { device: name, os: d.osVersion, chip: d.chip, steps: {}, notes: [] };
  results.push(row);
  let t; let n = 0; const began = Date.now();
  try { t = EMULATE ? await emulated() : await phone(d); } catch (e) { row.notes.push(`no session: ${String(e.message).split('\n')[0].slice(0, 160)}`); console.log(`${name}: ${row.notes[0]}`); continue; }
  const shot = async k => t.shot(join(OUT, `${slug}-${String(n++).padStart(2, '0')}-${k}.png`)).catch(e => row.notes.push(`${k}: no still (${String(e.message).slice(0, 60)})`));
  const look = async (k, sel) => { const a = await t.js(audit, sel); row.steps[k] = { ...row.steps[k], ...a }; await shot(k); };
  const step = async (k, f) => {
    try { await f(); } catch (e) {
      const m = String(e.message).split('\n')[0].replace(/(<[^>]{0,60})[^>]*>/g, '$1>').slice(0, 320); row.notes.push(`${k}: ${m}`);
      if (/session|terminated|not reachable|disconnected/i.test(m)) throw e;
    }
    const rawErrs = await t.js(() => { const e = window.__errs?.splice(0) ?? ['page reloaded']; if (window.__ctxLost) e.push('CONTEXT LOST'); return e; }).catch(() => ['no answer']);
    const errs = Array.isArray(rawErrs) ? rawErrs : [String(rawErrs)];
    if (errs.length) row.steps[k] = { ...row.steps[k], errs: errs.slice(0, 6) };
    if (errs.includes('page reloaded')) throw new Error(`${k}: the page reloaded itself`);
  };
  const tap = async (k, sel, i = 0, ms = 1500, ready = null) => { const r = await t.wait(act, sel, i, ms, ready); row.steps[k] = { ...row.steps[k], open: r }; if (r.missing) throw new Error(`nothing to tap: ${sel}`); return r; };
  // Safari up to iOS 18 feels a scripted touch higher than asked, by the height of
  // what's over the page (47–70 px): one tap on the wallpaper measures it.
  let off = 0;
  const aim = async () => {
    const a = await t.js(() => { window.__felt = null; return { x: Math.round(innerWidth / 2), y0: Math.round(innerHeight / 2), y1: Math.round(innerHeight / 2) }; });
    await t.swipe(a); await sleep(400);
    const felt = await t.js(() => window.__felt);
    off = felt ? Math.round(felt[1] - a.y0) : 0;
    row.touchOff = felt ? off : null;
  };
  const swipe = async k => {
    const a = await t.js(scroller, W);
    if (!a) { row.steps[k] = { ...row.steps[k], swipe: 'nothing to scroll' }; return; }
    await t.swipe({ ...a, y0: a.y0 - off, y1: a.y1 - off }); await sleep(900);
    const at = await t.js(() => Math.round(document.querySelector('[data-t-scroll]')?.scrollTop ?? -1));
    row.steps[k] = { ...row.steps[k], swipe: `${a.top}→${at} of ${a.room}` };
    await t.js(() => { const e = document.querySelector('[data-t-scroll]'); if (e) e.scrollTop = e.scrollHeight; });
    await sleep(400); await shot(`${k}-end`);
  };
  const shut = async () => { await t.js(() => { for (const b of document.querySelectorAll('section[data-owns-scroll] button[data-kind="close"]')) b.click(); }); await sleep(900); };

  try {
    // Loads the page, pinned at the device's screen, and waits for its OS.
    const up = async theme => {
      const t0 = Date.now();
      await t.goto(`${BASE}/?theme=${theme}&intro=0&seed=42`);
      await t.js(hooks);
      for (let i = 0; i < 40 && !(await t.js(() => !!window.__pinDescent && !!document.querySelector('[data-renderer]'))); i++) await sleep(1000);
      row.gpu ??= await t.js(() => { const g = document.createElement('canvas').getContext('webgl2'); const x = g?.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) : 'no WebGL2'; });
      const kind = await t.js(() => document.querySelector('[data-renderer]')?.dataset.renderer ?? null);
      // (0.6.81) Without WebGL2 the site shows stills of the scene, the OS working on them.
      if (kind !== 'gl' && kind !== d.expect) row.notes.push(`${theme}: the site runs on ${kind}, not expected`);
      if (kind === 'stills' && theme === 'night') { await sleep(4000); await step('opening', () => look('opening', 'body')); }
      await t.js(() => window.__pinDescent({ about: 1, desk: 1, contact: 0.02 }));
      for (let i = 0; i < 60; i++) {
        await sleep(1000);
        if (await t.js(() => !!document.querySelector('[data-dock="finder"]') && (!!window.__debugScreen?.().ready || document.querySelector('[data-still="screen"] [data-on]')?.naturalWidth > 0))) { await sleep(2500); return Math.round((Date.now() - t0) / 1000); }
      }
      await shot(`not-ready-${theme}`);
      throw new Error('the OS never came up');
    };
    row.ready = await up('night');
    row.view = await t.js(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, duo: !!document.querySelector('[data-screen][data-duo]'), renderer: document.querySelector('[data-renderer]')?.dataset.renderer }));
    await step('os', () => look('os', '[data-screen]'));
    await sleep(3000); await shot('os-later');
    await step('aim', aim);

    for (const app of APPS) await step(app, async () => {
      await tap(app, `[data-dock="${app}"]`, 0, 2000, W);
      await sleep(app === 'browser' ? 2500 : 900);
      await look(app, W);
      if (app !== 'terminal') await swipe(app);
      if (app === 'browser') {
        await step('browser-project', async () => {
          await tap('browser-project', `${W} [data-shot]`, 0, 1500);
          for (let i = 0; i < 15 && await t.js(() => !!document.querySelector('section[data-focused] [role="status"]')); i++) await sleep(1000);
          row.steps['browser-project'].loaded = await t.js(() => ({ frame: document.querySelector('section[data-focused] iframe')?.src ?? null, veil: !!document.querySelector('section[data-focused] [role="status"]') }));
          await sleep(1500); await look('browser-project', W);
        });
      }
      if (app === 'finder') await step('finder-open', async () => {
        const i = await t.js(w => [...document.querySelectorAll(`${w} [role="option"]`)].length, W);
        row.steps.finder.items = i;
      });
      if (app === 'mail') await step('mail-typed', async () => {
        await t.type(`${W} textarea`, 'Hello from a phone test, not sent.'); await sleep(1500);
        await look('mail-typed', W);
        row.steps['mail-typed'].value = await t.js(w => document.querySelector(`${w} textarea`)?.value, W);
        await t.js(() => document.activeElement?.blur()); await sleep(1200);
      });
      if (app === 'notes') await step('notes-open', async () => {
        const narrow = await t.js(w => !!document.querySelector(`${w} [data-narrow]`), W);
        const back = await t.js(w => { const b = [...document.querySelectorAll(`${w} button`)].find(x => x.innerText.trim() === 'Notes'); b?.click(); return !!b; }, W);
        await sleep(700);
        const count = await t.js(w => document.querySelectorAll(`${w} nav[aria-label="Notes"] button`).length, W);
        row.steps.notes.count = `${count} notes, narrow ${narrow}, back ${back}`;
        await tap('notes-open', `${W} nav[aria-label="Notes"] button`, 0, 1200); await look('notes-open', W); await swipe('notes-open');
      });
      if (app === 'terminal') await step('terminal-used', async () => {
        await t.type(`${W} input`, 'help\n'); await sleep(1500);
        await look('terminal-used', W);
        await t.type(`${W} input`, 'ls\n'); await sleep(900);
        row.steps['terminal-used'].lines = await t.js(w => document.querySelector(`${w} [role="log"]`)?.innerText.split('\n').length, W);
        await t.js(() => document.activeElement?.blur()); await sleep(1200); await swipe('terminal-used');
      });
      if (app === 'settings') {
        const list = async () => t.js(w => { if (!document.querySelector(`${w} nav[aria-label="Settings"]`)) [...document.querySelectorAll(`${w} button`)].find(x => x.innerText.trim() === 'Settings')?.click(); }, W);
        await list(); await sleep(600);
        const panes = await t.js(w => [...document.querySelectorAll(`${w} nav[aria-label="Settings"] button`)].map(b => b.innerText.trim()), W);
        for (let i = 0; i < panes.length; i++) await step(`settings-${panes[i]}`, async () => {
          await list(); await sleep(500);
          await tap(`settings-${panes[i]}`, `${W} nav[aria-label="Settings"] button`, i, 700); await look(`settings-${panes[i]}`, W);
        });
      }
      await shut();
      const left = await t.js(() => document.querySelectorAll('section[data-owns-scroll][data-glass]').length).catch(e => String(e.message).slice(0, 120));
      if (left) row.notes.push(typeof left === 'number' ? `${app}: ${left} window(s) still open after closing` : `${app}: couldn't count the windows left (${left})`);
    });

    // What isn't an app but sits over them all.
    await step('menu', async () => { await tap('menu', '[data-dock="notes"]', 0, 1200); await tap('menu', '[aria-label="Menu bar"] button[aria-haspopup="menu"]', 0, 900); await look('menu', '[role="menu"]'); await t.js(() => document.querySelector('[aria-label="Menu bar"] button[aria-haspopup="menu"]').click()); await sleep(700); });
    await step('control-centre', async () => { await tap('control-centre', '[aria-label^="Control Centre"][aria-haspopup]', 0, 1500); await look('control-centre', 'section[aria-label^="Control Cent"]'); await t.js(() => document.querySelector('[aria-label^="Control Centre"][aria-haspopup]')?.click()); await sleep(900); });
    await step('every-app', async () => { for (const a of ['finder', 'notes', 'settings', 'mail']) await tap('every-app', `[data-dock="${a}"]`, 0, 1200); await shot('every-app'); });
    await shut();
    await step('notifications', async () => { await tap('notifications', NOTES, 0, 1300); await look('notifications', 'section[aria-label="Notification Centre"]'); await t.js(s => [...document.querySelectorAll(s)][0]?.click(), NOTES); await sleep(900); });
    await step('spotlight', async () => {
      await t.js(() => document.querySelector('[data-mode]')?.click()); // the island
      await sleep(1200);
      if (!(await t.js(() => !!document.querySelector('[aria-label="Search or ask"]')))) { row.steps.spotlight = { errs: ['did not open from the island'] }; return; }
      await t.type('[aria-label="Search or ask"]', 'projects'); await sleep(1500); await look('spotlight', '[data-spotlight][data-view]');
      await t.js(() => { document.activeElement?.blur(); document.querySelector('[data-spotlight] [aria-label="Close"]')?.click(); }); await sleep(900);
    });

    // By day, with the largest text.
    await t.js(() => { try { localStorage.setItem('abg-os', JSON.stringify({ ...JSON.parse(localStorage.getItem('abg-os') ?? '{}'), textSize: 3 })); } catch { /* private window */ } });
    await up('day');
    row.big = await t.js(() => ({ theme: document.documentElement.dataset.theme, os: localStorage.getItem('abg-os') }));
    for (const app of APPS) await step(`${app}-big`, async () => {
      await tap(`${app}-big`, `[data-dock="${app}"]`, 0, 1500, W); await sleep(app === 'browser' ? 2200 : 900);
      await look(`${app}-big`, W); await shut();
    });
    row.end = await t.js(() => ({ renderer: document.querySelector('[data-renderer]')?.dataset.renderer, lost: !!window.__ctxLost }));
  } catch (e) { row.notes.push(`stopped: ${String(e.message).split('\n')[0].slice(0, 160)}`); }
  await t.end().catch(() => {});
  row.took = Math.round((Date.now() - began) / 1000);
  writeFileSync(join(OUT, `result${LAND ? '-side' : ''}.json`), JSON.stringify(results, null, 1));

  console.log(`\n${name} · ${row.gpu ?? '?'} · ${row.view ? `${row.view.w}×${row.view.h}@${row.view.dpr} ${row.view.duo ? 'Duo' : 'laptop'} ${row.view.renderer}` : '?'} · OS up ${row.ready}s · took ${row.took}s · end ${JSON.stringify(row.end ?? null)}`);
  for (const [k, s] of Object.entries(row.steps)) {
    const bad = ['errs', 'cut', 'outside', 'broken', 'odd'].filter(b => s[b]?.length).map(b => `${b}: ${s[b].join(' | ')}`);
    const o = s.open && !s.open.missing ? `opens ${s.open.ready ?? '–'} ms, ${s.open.fps} fps, max ${s.open.max} ms` : '';
    if (!k.startsWith('settings-') || k === 'settings-big' || bad.length) console.log(`  ${k.padEnd(18)} ${o}${s.swipe ? ` · swipe ${s.swipe}` : ''}${s.loaded ? ` · ${s.loaded.veil ? 'STILL LOADING' : 'loaded'}` : ''}${s.lines ? ` · ${s.lines} lines` : ''}${s.value != null ? ` · typed ok ${s.value === 'Hello from a phone test, not sent.'}` : ''}${s.small?.length ? ` · ${s.small.length} small` : ''}${bad.length ? `\n      ${bad.join('\n      ')}` : ''}`);
  }
  for (const x of row.notes) console.log(`  ! ${x}`);
}
if (tunnel) await new Promise(r => tunnel.stop(r));
console.log(`\ndevice-apps: ${results.length} device${results.length === 1 ? '' : 's'} · ${OUT}`);
