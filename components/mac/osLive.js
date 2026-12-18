'use client';

/**
 * (0.6.40) While a device's OS takes touches (the laptop's or the Duo's
 * screen, faded in), the page itself doesn't scroll natively on a touch
 * screen. A swipe inside a framed site never reaches the page's own touch
 * handler (SmoothScroll.jsx), so once the site was at its end, or had
 * nothing to scroll, the browser handed the swipe on to the page and it
 * slid off the desk toward the house. The glide still moves the page
 * (`window.scrollTo` works under `overflow: hidden`), so swipes off the
 * device glide as ever. Not on a mouse: there it would drop the scrollbar
 * and resize the canvas.
 */
const live = new Set();
let coarse = null;

/** Whether any device's OS is up (zoomStore.js: Ctrl/Cmd +/- zoom the app). */
export const isOsLive = () => live.size > 0;

/** Whether osLive currently holds the coarse-pointer page overflow lock. */
export function isOsScrollLocked() {
  if (typeof window === 'undefined') return false;
  coarse ??= matchMedia('(pointer: coarse)');
  return live.size > 0 && coarse.matches;
}

export function setOsLive(device, on) {
  if (typeof window === 'undefined') return;
  if (on) live.add(device);
  else live.delete(device);
  coarse ??= matchMedia('(pointer: coarse)');
  const lock = live.size > 0 && coarse.matches;
  const root = document.documentElement.style;
  const want = lock ? 'hidden' : '';
  if (root.overflow !== want) root.overflow = want;
}
