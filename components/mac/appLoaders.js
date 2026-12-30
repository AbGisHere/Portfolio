'use client';

import { SITES } from './browserSites.mjs';

/**
 * Lazy loaders for the Window shell and each OS app so Window.jsx does not
 * bundle all seven apps into one chunk. Once the OS is up, `prefetchAppsIdle`
 * warms them one by one during idle slots (so phones never wait on the network
 * for a first tap, nor parse all seven apps in one burst), and `prefetchApp`
 * prioritises an app on hover, focus, pointerdown, or Spotlight command.
 */

// (2026-12-29) What has arrived, drawn straight away (`arrived`): React holds
// a lazy part back about 300 ms even when its code is in, so each app's first
// window stood empty that long.
const parts = new Map();
const keep = (name, load) => () =>
  load().then(m => {
    parts.set(name, m.default);
    return m;
  });
export const arrived = name => parts.get(name);

export const loadWindow = keep('window', () => import('./Window'));

export const APP_LOADERS = {
  // About comes first because Duo touch rehearsal (rehearsal.js) renders it.
  about: keep('about', () => import('./AboutApp')),
  browser: keep('browser', () => import('./BrowserApp')),
  finder: keep('finder', () => import('./FinderApp')),
  mail: keep('mail', () => import('./MailApp')),
  notes: keep('notes', () => import('./NotesApp')),
  terminal: keep('terminal', () => import('./TerminalApp')),
  settings: keep('settings', () => import('./SettingsApp')),
};

// (0.6.85) The bar's panels and Spotlight's sheet too: Notification Centre's
// first opening showed the app blurred with no cards on it for that long.
export const PANEL_LOADERS = {
  cc: keep('cc', () => import('./ControlCentre')),
  notices: keep('notices', () => import('./Notifications')),
  sheet: keep('sheet', () => import('./SpotlightSheet')),
};

const ORDER = Object.keys(APP_LOADERS);
const loaded = new Set();
const inFlight = new Map();

let windowLoaded = false;
let windowInFlight = null;

export function prefetchWindow() {
  if (windowLoaded) return Promise.resolve();
  if (windowInFlight) return windowInFlight;
  windowInFlight = loadWindow()
    .then(() => {
      windowLoaded = true;
    })
    .catch(() => {})
    .finally(() => {
      windowInFlight = null;
    });
  return windowInFlight;
}

let previewsWarmed = false;
export function warmBrowserPreviews() {
  if (previewsWarmed || typeof Image === 'undefined') return;
  previewsWarmed = true;
  for (const s of SITES.filter(x => !x.native).slice(0, 4)) {
    const img = new Image();
    img.src = `/browser/previews/${s.id}.jpg`;
    img.decode?.().catch(() => {});
  }
}

export function prefetchApp(app) {
  const load = APP_LOADERS[app];
  if (!load || loaded.has(app)) return Promise.resolve();
  const active = inFlight.get(app);
  if (active) return active;
  const p = load()
    .then(() => {
      loaded.add(app);
    })
    .catch(() => {})
    .finally(() => {
      inFlight.delete(app);
    });
  inFlight.set(app, p);
  return p;
}

export function prefetchAppsIdle() {
  if (typeof window === 'undefined') return () => {};
  const ric = typeof window.requestIdleCallback === 'function';
  let cancelled = false;
  let id = null;
  let i = 0;

  const next = () => {
    id = null;
    if (cancelled) return;
    while (i < ORDER.length && loaded.has(ORDER[i])) i++;
    if (i >= ORDER.length) return;
    const app = ORDER[i++];
    prefetchApp(app).then(() => {
      if (!cancelled && i < ORDER.length) schedule();
    });
  };

  const schedule = () => {
    if (cancelled || id !== null) return;
    id = ric ? window.requestIdleCallback(next, { timeout: 2500 }) : window.setTimeout(next, 150);
  };

  schedule();
  return () => {
    cancelled = true;
    if (id !== null) {
      if (ric) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      id = null;
    }
  };
}
