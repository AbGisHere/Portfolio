'use client';

import { useSyncExternalStore } from 'react';
import { getWindows } from './windowStore';
import { isOsLive } from './osLive';

/**
 * Each app's text size, as an OS's own Cmd+ / Cmd- does: while a device's
 * OS is up, Ctrl or Cmd with `+`, `-` or `0` zooms the focused app's window
 * body (CSS `zoom`, so its text grows and reflows inside the same window)
 * instead of the browser zooming the page. Kept for the visit, per app.
 */
const STEPS = [0.67, 0.75, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2];
const ONE = STEPS.indexOf(1);
let levels = {};
// Where every app starts from, and what Actual Size goes back to: the size
// picked in Settings (systemStore.js), or, until one is, the one that suits
// how large the screen is shown.
let base = ONE;
let chosen = null;
let auto = ONE;
const subs = new Set();

const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};

export function appZoom(app) {
  return STEPS[levels[app] ?? base];
}

export function stepAppZoom(app, dir) {
  const at = levels[app] ?? base;
  const next = dir === 0 ? base : Math.max(0, Math.min(STEPS.length - 1, at + dir));
  if (next === at) return;
  levels = { ...levels, [app]: next };
  subs.forEach(fn => fn());
}

/** Every app's text size, in steps from 100% (null: whatever suits the
 * screen); an app's own zoom is dropped. */
export function setBaseZoom(steps) {
  chosen = steps == null ? null : Math.max(0, Math.min(STEPS.length - 1, ONE + steps));
  const next = chosen ?? auto;
  if (next === base) return;
  base = next;
  levels = {};
  subs.forEach(fn => fn());
}

/**
 * (2026-12-29) The OS is drawn in the device's millimetres, so on a small
 * laptop its text was shown at 8.5–10 px, and on a phone at 6–9. From how many
 * px a millimetre is shown at: the size that brings an app's ordinary text
 * (2.6 mm) nearest 11 px, from 100% to Settings' largest, 150%.
 */
const TEXT_MM = 2.6;
const TEXT_PX = 11;
export function fitText(pxPerMm) {
  if (!(pxPerMm > 0)) return;
  const want = TEXT_PX / (TEXT_MM * pxPerMm);
  let next = ONE;
  for (let i = ONE; i <= ONE + 3; i++) if (Math.abs(STEPS[i] - want) < Math.abs(STEPS[next] - want)) next = i;
  if (next === auto) return;
  auto = next;
  if (chosen != null) return;
  base = next;
  subs.forEach(fn => fn());
}

/** The size every app is at, in steps from 100%, for Settings. */
export const useBaseSteps = () => useSyncExternalStore(subscribe, () => base - ONE, () => 0);

export function useAppZoom(app) {
  return useSyncExternalStore(subscribe, () => appZoom(app), () => 1);
}

const KEYS = { '=': 1, '+': 1, '-': -1, _: -1, '0': 0 };
let installs = 0;
let standalone = 0;

function onKey(e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const dir = KEYS[e.key];
  if (dir === undefined) return;
  if (!standalone && !isOsLive()) return;
  // The OS is up: the page itself never zooms.
  e.preventDefault();
  const { windows, focus } = getWindows();
  const win = focus && windows.find(w => w.app === focus && !w.min && !w.closing);
  if (win) stepAppZoom(win.app, dir);
}

/** Called by each MacDesktop; `alone` for /mac and /duo, where the OS is the page. */
export function installZoomKeys(alone) {
  if (alone) standalone++;
  if (installs++ === 0) window.addEventListener('keydown', onKey, true);
  return () => {
    if (alone) standalone--;
    if (--installs === 0) window.removeEventListener('keydown', onKey, true);
  };
}

/** The View menu's zoom items for an app (appMenus.js, MenuBar.jsx). */
export function zoomItems(app, disabled = false) {
  const at = levels[app] ?? base;
  return [
    { label: 'Zoom In', disabled: disabled || at === STEPS.length - 1, run: () => stepAppZoom(app, 1) },
    { label: 'Zoom Out', disabled: disabled || at === 0, run: () => stepAppZoom(app, -1) },
    { label: 'Actual Size', disabled: disabled || at === base, run: () => stepAppZoom(app, 0) },
  ];
}
