'use client';

import { useSyncExternalStore } from 'react';
import { islandLive, setIslandQuiet } from './islandStore';
import { setOsReduceMotion, setWallpaperStill } from './motionStore';
import { setBaseZoom } from './zoomStore';

/**
 * (2026-12-25) The OS's own settings, one copy for everything that shows or
 * changes them: Control Centre, the menu bar, the dock and Settings
 * (SettingsApp.jsx). Before, Control Centre held its own, so closing it put
 * Wi-Fi back on.
 *
 * What a visitor would expect to find as they left it is kept in this
 * browser (`KEPT`, localStorage `abg-os`); the rest lasts the visit. Day or
 * night isn't here: it's the site's own (ThemeProvider.jsx).
 */
export const OS_STORE = 'abg-os';

const DEFAULTS = {
  wifi: true,
  network: 'Meadow',
  bluetooth: true,
  paired: ['Desk Lamp'],
  focus: false,
  brightness: 1,
  volume: 0.6,
  // Sound to 11, and the battery to 101% (EasterEggs.md).
  eleven: false,
  overclock: false,
  reduceMotion: false,
  liveWallpaper: true,
  textSize: null, // steps from 100%; null suits the screen (zoomStore.js)
  magnify: 'large', // 'off' | 'small' | 'large'
  hideDock: false,
  clock: 'auto', // 'auto' | '12' | '24'
  showDate: true,
  // The pane Settings shows; null is its list, on the Duo.
  pane: null,
};

const KEPT = {
  reduceMotion: v => typeof v === 'boolean',
  liveWallpaper: v => typeof v === 'boolean',
  hideDock: v => typeof v === 'boolean',
  showDate: v => typeof v === 'boolean',
  textSize: v => Number.isInteger(v) && v >= -1 && v <= 3,
  magnify: v => ['off', 'small', 'large'].includes(v),
  clock: v => ['auto', '12', '24'].includes(v),
};

let state = DEFAULTS;
let loaded = false;
const subs = new Set();

/** The parts read every frame, or by code that isn't React. */
function apply() {
  setOsReduceMotion(state.reduceMotion);
  setWallpaperStill(!state.liveWallpaper);
  setIslandQuiet(state.focus);
  setBaseZoom(state.textSize);
}

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(OS_STORE)) || {};
    const kept = Object.fromEntries(Object.entries(KEPT).filter(([k, ok]) => ok(saved[k])).map(([k]) => [k, saved[k]]));
    state = { ...DEFAULTS, ...kept };
  } catch {
    // A private window or a cleared store: the defaults.
  }
  apply();
}

function save() {
  try {
    const kept = Object.keys(KEPT).filter(k => state[k] !== DEFAULTS[k]);
    if (kept.length) localStorage.setItem(OS_STORE, JSON.stringify(Object.fromEntries(kept.map(k => [k, state[k]]))));
    else localStorage.removeItem(OS_STORE);
  } catch {
    // Storage full or blocked: they last this visit.
  }
}

const subscribe = fn => {
  load();
  subs.add(fn);
  return () => subs.delete(fn);
};

export function getSystem() {
  load();
  return state;
}

/** Everything, or one setting by name (a component redraws only for its own). */
export function useSystem(key) {
  return useSyncExternalStore(
    subscribe,
    () => (key ? getSystem()[key] : getSystem()),
    () => (key ? DEFAULTS[key] : DEFAULTS),
  );
}

export function setSystem(next) {
  load();
  if (Object.keys(next).every(k => Object.is(state[k], next[k]))) return;
  state = { ...state, ...next };
  apply();
  if (Object.keys(next).some(k => k in KEPT)) save();
  subs.forEach(fn => fn());
}

/** Back to how it came: everything but where the visitor is. */
export function resetSystem() {
  setSystem({ ...DEFAULTS, pane: state.pane });
}

export const systemChanged = s => Object.keys(DEFAULTS).some(k => k !== 'pane' && s[k] !== DEFAULTS[k]);

// (0.6.49) Each switch shows in the Dynamic Island as it flips.
export function flipWifi() {
  const { wifi, network } = getSystem();
  setSystem({ wifi: !wifi });
  islandLive('wifi', { text: wifi ? 'Off' : network, on: !wifi });
}
export function flipBluetooth() {
  const { bluetooth } = getSystem();
  setSystem({ bluetooth: !bluetooth });
  islandLive('bluetooth', { text: bluetooth ? 'Off' : 'Connected', on: !bluetooth });
}
export function flipFocus() {
  const { focus } = getSystem();
  setSystem({ focus: !focus });
  islandLive('focus', { text: focus ? 'Off' : 'Do Not Disturb', on: !focus });
}
export function flipReduceMotion() {
  const { reduceMotion } = getSystem();
  setSystem({ reduceMotion: !reduceMotion });
  islandLive('motion', { text: reduceMotion ? 'Off' : 'On', on: !reduceMotion });
}

/**
 * (0.6.4) The Display slider dims the whole screen through one veil over it
 * (MacDesktop.jsx), its opacity set directly, so a drag never redraws the OS;
 * the value goes in the store once the drag ends.
 */
const veils = new Set();
const dim = v => String((1 - v) * 0.85);
export function addVeil(el) {
  if (!el) return undefined;
  veils.add(el);
  el.style.opacity = dim(getSystem().brightness);
  return () => {
    veils.delete(el);
    el.style.opacity = '0';
  };
}
export function previewBrightness(v) {
  for (const el of veils) el.style.opacity = dim(v);
  islandLive('brightness', { value: v });
}
export function setBrightness(v) {
  setSystem({ brightness: v });
  previewBrightness(v);
}
