'use client';

import { useSyncExternalStore } from 'react';

/**
 * (0.6.1) The window manager's state, outside React: one window per app,
 * stacked by `z`. Components read it with `useWindows()` and change it only
 * through the actions below.
 *
 * A window: { app, x, y, w, h, z, min, max, opened }
 *   min    minimised to the dock
 *   max    zoomed to fill the desktop between the menu bar and the dock
 *   opened a counter bumped on each launch, for the dock's bounce
 *   boxes  where it was on each device ('laptop', 'duo'), at full size (layOutAt)
 */

let state = { windows: [], focus: null };
let topZ = 1;
const subs = new Set();

const emit = next => {
  state = next;
  subs.forEach(fn => fn());
};

const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};

const getState = () => state;
/** The current state, outside React (splitStore.js). */
export const getWindows = getState;
const serverState = { windows: [], focus: null };

export function useWindows() {
  return useSyncExternalStore(subscribe, getState, () => serverState);
}


const patch = (app, fields) =>
  state.windows.map(w => (w.app === app ? { ...w, ...fields } : w));

/** The visible window on top, or null. */
const topVisible = windows =>
  windows.filter(w => !w.min).sort((a, b) => b.z - a.z)[0]?.app ?? null;

/** Opens an app's window, or brings it back and forward if it's open. */
export function openApp(app, size, area) {
  // Reopened while its close plays: drop the closing one at once.
  if (state.windows.some(w => w.app === app && w.closing)) {
    clearTimeout(closing.get(app));
    closing.delete(app);
    state = { ...state, windows: state.windows.filter(w => w.app !== app) };
  }
  const open = state.windows.find(w => w.app === app);
  topZ += 1;
  if (open) {
    emit({ windows: patch(app, { min: false, z: topZ }), focus: app });
    return false;
  }
  emit({
    // (0.6.27) An app can open zoomed (the Browser); its w/h stay the size
    // it un-zooms to.
    windows: [...state.windows, { app, ...placed(size, area, state.windows.length), z: topZ, min: false, max: !!size.max }],
    focus: app,
  });
  return true;
}

/** Where the n-th window opens: centred, each a step on from the last. */
function placed(size, area, n) {
  const s = area.scale ?? 1;
  const w = Math.min(size.w, area.w - 32 * s);
  const h = Math.min(size.h, area.h - 32 * s);
  // Inside the area: on the Duo the stagger alone put the window's buttons
  // off the left edge (2026-12-29).
  const gap = area.gap ?? 0;
  const x = Math.round(Math.max(area.x + gap, Math.min(area.x + area.w - gap - w, area.x + (area.w - w) / 2 + ((n % 6) - 2.5) * 28 * s)));
  const y = Math.round(area.y + Math.max(8 * s, (area.h - h) / 2 - 40 * s) + (n % 6) * 22 * s);
  return { x, y, w, h };
}

/**
 * (0.6.82) The OS laid out for `device` at `scale`: a phone turned on its side
 * goes from the Duo to the laptop, each laid out at the size it's shown at
 * (LaptopScreen.jsx, DuoScreen.jsx). Every open window goes back to where it
 * was on that device, or where it would have opened there (`sizeOf`).
 */
let lay = null;
export function layOutAt(device, scale, area, sizeOf) {
  const was = lay;
  if (was?.device === device && was.scale === scale) return;
  lay = { device, scale };
  if (!was || !state.windows.length) return;
  const times = (b, k) => ({ x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k });
  emit({
    ...state,
    windows: state.windows.map((w, n) => {
      const here = times(w, 1 / was.scale);
      const boxes = { ...w.boxes, [was.device]: here };
      // The Duo fits any box to its screen (boxIn), so it takes the laptop's.
      const box = boxes[device] ?? (device === 'duo' ? here : null);
      return { ...w, ...(box ? times(box, scale) : placed(sizeOf(w.app), area, n)), boxes };
    }),
  });
}

export function focusApp(app) {
  if (state.focus === app && state.windows.find(w => w.app === app)?.z === topZ) return;
  topZ += 1;
  emit({ windows: patch(app, { z: topZ, min: false }), focus: app });
}

// (0.6.28) Closing shrinks the window into its dock icon first: it stays
// in the list, marked closing, for the length of that animation.
const CLOSE_MS = 290;
const closing = new Map();

export function closeApp(app) {
  const w = state.windows.find(v => v.app === app);
  if (!w || w.closing) return;
  const windows = patch(app, { closing: true });
  emit({ windows, focus: topVisible(windows.filter(v => !v.closing)) });
  closing.set(
    app,
    setTimeout(() => {
      closing.delete(app);
      const rest = state.windows.filter(v => v.app !== app);
      emit({ windows: rest, focus: state.focus === app ? topVisible(rest) : state.focus });
    }, CLOSE_MS),
  );
}

export function minimiseApp(app) {
  const windows = patch(app, { min: true });
  emit({ windows, focus: topVisible(windows) });
}

export function toggleZoom(app) {
  topZ += 1;
  const w = state.windows.find(v => v.app === app);
  if (!w) return;
  emit({ windows: patch(app, { max: !w.max, z: topZ }), focus: app });
}

export function moveApp(app, x, y) {
  emit({ ...state, windows: patch(app, { x, y }) });
}

export function resizeApp(app, rect) {
  emit({ ...state, windows: patch(app, rect) });
}

/** Clicking the bare desktop: no app in front (Finder's menus, as on a Mac). */
export function blurAll() {
  if (state.focus !== null) emit({ ...state, focus: null });
}

/** (0.6.35) Where a window is drawn in `area`: zoomed, the desktop; else its
 * own box, kept inside the area. A window opened on the laptop's layout keeps
 * its size in the store, so on the Duo's narrower screen it's fitted here. */
export function boxIn(w, area) {
  if (w.max) return { x: area.x + area.gap, y: area.y, w: area.w - 2 * area.gap, h: area.fh };
  const s = area.scale ?? 1;
  const bw = Math.min(w.w, area.w - 2 * area.gap);
  const bh = Math.min(w.h, area.h);
  // Shrunk to fit: inside the area. Otherwise the drag's own limits (a
  // window may hang off the side, as on the laptop, but not out of reach).
  // `snug`: a keyboard is up over the rest (keyboard.js), so all of it is.
  const fit = area.snug || bw < w.w || bh < w.h;
  const x = fit
    ? Math.min(Math.max(w.x, area.x + area.gap), area.x + area.w - area.gap - bw)
    : Math.min(area.x + area.w - 80 * s, Math.max(area.x + 80 * s - bw, w.x));
  const y = fit ? Math.min(Math.max(w.y, area.y), area.y + area.h - bh) : Math.min(area.y + area.h - 40 * s, Math.max(area.y, w.y));
  return { x, y, w: bw, h: bh };
}

/** Whether a window lies under `el` (a panel's WebGL glass would show the
 * wallpaper through it, so it goes to CSS). In layout offsets, not projected
 * boxes: the OS may sit under the laptop's matrix3d. */
export function overWindow(el, windows) {
  const screen = el?.closest('[data-screen]');
  if (!screen) return false;
  let top = 0;
  let left = 0;
  for (let n = el; n && n !== screen; n = n.offsetParent) {
    top += n.offsetTop;
    left += n.offsetLeft;
  }
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  return windows.some(v => {
    if (v.min) return false;
    const r = v.max ? { x: 0, y: 0, w: screen.offsetWidth, h: screen.offsetHeight } : v;
    return r.x < left + w && r.x + r.w > left && r.y < top + h && r.y + r.h > top;
  });
}
