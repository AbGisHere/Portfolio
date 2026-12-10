import { useSyncExternalStore } from 'react';

/**
 * (0.6.30) Which of the menu bar's panels is open ('@cc', '@notes', …, or
 * null), outside React: on the Duo the upright dock steps aside for
 * Control Centre and Notification Centre, which would otherwise overlap it.
 */
let panel = null;
const listeners = new Set();
export function setPanel(next) {
  if (panel === next) return;
  panel = next;
  for (const fn of listeners) fn();
}
const subscribe = fn => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const usePanel = () => useSyncExternalStore(subscribe, () => panel, () => null);
