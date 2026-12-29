import { prefetchApp, prefetchWindow } from './appLoaders';
import { getWindows } from './windowStore';

/**
 * (0.6.28) Each app's state and commands, for the menu bar. An open app
 * publishes its controller on every render (null once it closes); the menu
 * bar reads it when a menu opens, so it never needs a subscription.
 */
const controls = new Map();
const waiters = new Map();

export const setControls = (app, next) => {
  if (next) {
    controls.set(app, next);
    const list = waiters.get(app);
    if (list) {
      waiters.delete(app);
      for (const wake of list) wake(next);
    }
  } else {
    controls.delete(app);
  }
};

export const getControls = app => controls.get(app) || null;

/**
 * (0.6.40) Opening an app from inside another (the Terminal's `open`): the
 * desktop registers its launcher, which knows the layout (the laptop's
 * windows, the Duo's full-screen apps and split view).
 */
let launcher = null;
export const setLauncher = fn => {
  launcher = fn;
};
export const launchApp = app => launcher?.(app);

const isStillOpen = app => {
  const { windows } = getWindows();
  // In tests without a mounted window manager, allow the command through.
  if (!windows.length) return true;
  return windows.some(w => w.app === app && !w.closing);
};

/**
 * Opens an app and, once its chunk has loaded and it has published its
 * commands, calls `fn` with them. Waits for the lazy Window and app chunks
 * first so slow connections never time out before the app even mounts.
 */
export function whenOpen(app, fn) {
  launchApp(app);
  const ready = getControls(app);
  if (ready) return void fn(ready);

  let settled = false;
  let rafId = 0;
  const finish = c => {
    if (settled) return;
    settled = true;
    if (rafId) cancelAnimationFrame(rafId);
    const list = waiters.get(app);
    if (list) {
      list.delete(onControls);
      if (!list.size) waiters.delete(app);
    }
    if (c && isStillOpen(app)) fn(c);
  };
  const onControls = c => {
    if (typeof requestAnimationFrame === 'function') {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => finish(getControls(app) || c));
    } else {
      finish(c);
    }
  };
  let list = waiters.get(app);
  if (!list) waiters.set(app, (list = new Set()));
  list.add(onControls);

  Promise.all([prefetchWindow(), prefetchApp(app)]).then(() => {
    if (settled) return;
    if (!isStillOpen(app)) return void finish(null);
    const c = getControls(app);
    if (c) return void finish(c);
    if (typeof requestAnimationFrame !== 'function') return;
    // After the chunks have arrived, bound waiting for mount to 120 frames so
    // a failed mount or placeholder app never leaks a waiter.
    let tries = 0;
    const poll = () => {
      if (settled) return;
      const cur = getControls(app);
      if (cur) return void finish(cur);
      if (!isStillOpen(app) || (tries += 1) >= 120) return void finish(null);
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
  });
}
