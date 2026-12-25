'use client';

import { useSyncExternalStore } from 'react';
import { isOsLive } from './osLive';

/**
 * (2026-12-25) Spotlight's state, outside React: the field is in the Dynamic
 * Island (SpotlightBar.jsx), its results in a sheet under it
 * (SpotlightSheet.jsx), and the menu bar and dock step aside for it.
 *
 *   view   null (shut), 'search', or 'ask' (an answer's sheet)
 *   mode   one of the four categories, or null for everything
 *   scope  an app being searched within (Tab), or null
 *   hit    what Return would open: { title, icon, tail }, set by the sheet
 *   thread what's been asked and answered
 */
const SHUT = { view: null, q: '', mode: null, scope: null, hit: null, thread: [] };
let state = SHUT;
const subs = new Set();

/** Searches gone back to with the Up arrow, this visit only. */
const past = [];

export const getSpotlight = () => state;
export function setSpotlight(next) {
  if (Object.keys(next).every(k => Object.is(state[k], next[k]))) return;
  state = { ...state, ...next };
  subs.forEach(fn => fn());
}
const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export function useSpotlight(key) {
  return useSyncExternalStore(
    subscribe,
    () => (key ? state[key] : state),
    () => (key ? SHUT[key] : SHUT),
  );
}

export const openSpotlight = () => state.view !== 'search' && setSpotlight({ ...SHUT, view: 'search' });
export const closeSpotlight = () => state.view && setSpotlight(SHUT);

export function remember(q) {
  const t = q.trim();
  if (!t) return;
  const at = past.indexOf(t);
  if (at >= 0) past.splice(at, 1);
  past.unshift(t);
  past.length = Math.min(past.length, 20);
}
/** The search before `q` in the history (the latest, from an empty field). */
export const earlier = q => past[past.indexOf(q.trim()) + 1] ?? null;

/**
 * The sheet takes the field's keys (arrows, Return, Tab): it knows what's
 * listed. It returns true for one it used.
 */
let keys = null;
export const setSpotlightKeys = fn => {
  keys = fn;
};
export const spotlightKey = e => keys?.(e) ?? false;

/**
 * The field. Opened by a finger still dragging, it has the focus but no
 * keyboard: phones raise one only for a focus made as the finger lifts.
 */
let field = null;
export const setSpotlightField = el => {
  field = el;
};
export function refocusSpotlight(e) {
  if (e?.pointerType !== 'touch') return;
  const again = () => {
    field?.blur();
    field?.focus({ preventScroll: true });
  };
  window.addEventListener('touchend', again, { once: true });
}

/**
 * ⌘K or Ctrl K, while the OS is up (⌘Space is the visitor's own Mac's, and
 * never reaches a page). The Terminal keeps its ⌘K, which clears it.
 */
let installs = 0;
let alone = 0;
function onKey(e) {
  if (e.defaultPrevented || e.altKey || e.shiftKey || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return;
  if (!alone && !isOsLive()) return;
  e.preventDefault();
  if (state.view === 'search') closeSpotlight();
  else openSpotlight();
}
export function installSpotlightKey(standalone) {
  if (standalone) alone += 1;
  if (installs++ === 0) window.addEventListener('keydown', onKey);
  return () => {
    if (standalone) alone -= 1;
    if (--installs === 0) window.removeEventListener('keydown', onKey);
  };
}
