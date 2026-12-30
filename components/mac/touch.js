/**
 * (0.6.82) Whether this is a phone or a tablet: many touch points (a desktop
 * browser's phone emulation reports 1) and a finger as the main pointer, which
 * leaves out Windows laptops with a touchscreen. Read once, so that every part
 * of the OS gives the same answer.
 */
let touch = null;
export function isTouchScreen() {
  if (typeof navigator === 'undefined') return false;
  touch ??= navigator.maxTouchPoints > 1 && window.matchMedia('(pointer: coarse)').matches;
  return touch;
}
