'use client';

import { useSyncExternalStore } from 'react';

/**
 * (0.6.1) The Dynamic Island's activity: one short-lived message at a time
 * ({ icon, title, sub }), shown expanded, then the island shrinks back.
 */

let current = null;
let timer = 0;
let seq = 0;
const subs = new Set();
const emit = () => subs.forEach(fn => fn());

const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};

export function useIsland() {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

export function islandShow(activity, ms = 2600) {
  seq += 1;
  current = { ...activity, id: seq };
  clearTimeout(timer);
  timer = setTimeout(() => {
    current = null;
    emit();
  }, ms);
  emit();
}

/**
 * (0.6.49) Live activities, after Droppy's HUDs: a black capsule grown
 * sideways out of the hardware pill, a glyph left of the camera and a
 * value right of it (a bar for `value` 0–1, else `text`). One at a time;
 * a new one of the same kind updates in place (a slider dragging) rather
 * than replaying the morph.
 */
let live = null;
let liveTimer = 0;
const liveSubs = new Set();
const liveEmit = () => liveSubs.forEach(fn => fn());
const liveSubscribe = fn => {
  liveSubs.add(fn);
  return () => liveSubs.delete(fn);
};

export function useIslandLive() {
  return useSyncExternalStore(liveSubscribe, () => live, () => null);
}

/** (2026-12-25) Focus, on: nothing pops out of the island but Focus itself
 * (and music, which isn't an announcement). */
let quiet = false;
export function setIslandQuiet(v) {
  quiet = Boolean(v);
}

export function islandLive(kind, { value, full, text, on = true } = {}, ms = 1600) {
  if (quiet && kind !== 'focus') return;
  live = { kind, value, full, text, on, id: live?.kind === kind ? live.id : ++seq };
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => {
    live = null;
    liveEmit();
  }, ms);
  liveEmit();
}

/**
 * (0.6.51) While the island is out of its rest (grown, or folding back to
 * the hardware pill's size), the lid's own pill in laptopShader.js is not
 * drawn: the DOM island covers it, and the two never sit to the sub-pixel,
 * so its top peeked over the grown card's edge.
 */
let pillHidden = false;
export const islandPillHidden = () => pillHidden;
export function setIslandPillHidden(on, kick) {
  if (on === pillHidden) return;
  pillHidden = on;
  kick?.();
}
