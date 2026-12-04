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
