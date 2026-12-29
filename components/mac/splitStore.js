'use client';

import { useSyncExternalStore } from 'react';
import { closeApp, focusApp, getWindows, minimiseApp, toggleZoom } from './windowStore';

/**
 * (0.6.40) The Duo's split view: two apps, one each side of the fold.
 *
 * `split` ({ top, bottom }) is which app sits on which side; it only shows
 * while both windows are open, not minimised and not closing (`shownSplit`),
 * so closing or minimising either side leaves the other full screen without
 * this store having to follow the window manager. `pair` is the two apps
 * tapped together on the divider: opening either opens both. `at` is where
 * the divider stands, as a fraction of the screen's height (0.5 the fold).
 */

let state = { split: null, pair: null, at: 0.5 };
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
const serverState = { split: null, pair: null, at: 0.5 };

export function useSplit() {
  return useSyncExternalStore(subscribe, getState, () => serverState);
}

const live = (windows, app) => windows.some(w => w.app === app && !w.min && !w.closing);

/** The split as drawn: null unless both its apps are on screen. */
export function shownSplit(windows, split) {
  return split && live(windows, split.top) && live(windows, split.bottom) ? split : null;
}

const samePair = (pair, split) =>
  Boolean(pair && split && ((pair[0] === split.top && pair[1] === split.bottom) || (pair[0] === split.bottom && pair[1] === split.top)));

export const isPaired = (pair, split) => samePair(pair, split);

/** Puts away every visible window but `keep`, so none shows in the fold's gap. */
function putAwayBut(keep) {
  for (const w of getWindows().windows) {
    if (!w.min && !w.closing && !keep.includes(w.app)) minimiseApp(w.app);
  }
}

/**
 * Opening an app on the Duo (`open(app)` opens it full size). An app paired
 * with another opens both, split. With another app on screen, the new one
 * takes the other side of the fold; with two split, it replaces the side
 * not in use. Otherwise it opens full screen.
 */
export function duoLaunch(app, open) {
  const { windows, focus } = getWindows();
  const { pair } = state;
  if (pair && pair.includes(app)) {
    const other = pair[0] === app ? pair[1] : pair[0];
    putAwayBut(pair);
    open(other);
    open(app);
    // Paired, they come back where the divider was left.
    emit({ ...state, split: { top: pair[0], bottom: pair[1] } });
    return;
  }
  const split = shownSplit(windows, state.split);
  if (split) {
    if (split.top === app || split.bottom === app) {
      open(app);
      return;
    }
    // The side not in use gives way.
    const side = focus === split.top ? 'bottom' : 'top';
    minimiseApp(split[side]);
    open(app);
    emit({ ...state, split: { ...split, [side]: app } });
    return;
  }
  const front = windows
    .filter(w => !w.min && !w.closing)
    .sort((a, b) => b.z - a.z)[0]?.app;
  if (front && front !== app) {
    putAwayBut([front]);
    open(app);
    emit({ ...state, split: { top: front, bottom: app }, at: 0.5 });
    return;
  }
  open(app);
  emit({ ...state, split: null });
}

/** The divider dragged: where it stands, as a fraction of the screen's height. */
export function setSplitAt(at) {
  if (at !== state.at) emit({ ...state, at });
}

/** Tapping the divider: pairs the two apps on screen, or unpairs them. */
export function togglePair() {
  const split = shownSplit(getWindows().windows, state.split);
  if (!split) return;
  emit({ ...state, pair: samePair(state.pair, split) ? null : [split.top, split.bottom] });
}

/** The divider dragged to an edge: that side's app closes, the other fills the screen. */
export function closeSide(side) {
  const split = shownSplit(getWindows().windows, state.split);
  if (!split) return;
  emit({ ...state, split: null, at: 0.5 });
  closeApp(split[side]);
}

/** (2026-12-29) Zoom in the split: this app fills the screen, the other goes
 * into the dock. */
export function fillScreen(app) {
  const { windows } = getWindows();
  const split = shownSplit(windows, state.split);
  if (!split) return;
  minimiseApp(split.top === app ? split.bottom : split.top);
  if (windows.find(w => w.app === app).max) focusApp(app);
  else toggleZoom(app);
}

/** A swipe up on the home bar: every app put away, the home screen shown. */
export function goHome() {
  putAwayBut([]);
}
