/**
 * (0.6.85) What lies under the scene. A phone's keyboard slides the scene up
 * as one picture (components/mac/keyboard.js), and the two never move quite
 * together: as the keyboard went away the page's near-black showed between
 * them, longer on a slow phone. So a soft copy of the scene's last strip,
 * turned over and stretched, rides under its foot: more of the desk, out of
 * focus. Taken once, as a field is tapped.
 */
const STRIP = 0.045; // of the scene's height: the desk below the device
let wanted = false;
let kick = null;

export const footWanted = () => wanted;
/** The WebGL renderer's: `fn` wakes its loop, which then calls `giveFoot`. */
export function setFootKick(fn) {
  kick = fn || null;
}

const paper = () => document.querySelector('[data-foot]');

/** `src`, its shown part `sw` × `sh` from `sx`, `sy`. */
export function giveFoot(src, sx = 0, sy = 0, sw = src.width, sh = src.height) {
  wanted = false;
  const to = paper();
  const ctx = to?.getContext('2d');
  if (!ctx || !(sw > 0) || !(sh > 0)) return;
  const tall = Math.max(1, sh * STRIP);
  ctx.setTransform(1, 0, 0, -1, 0, to.height);
  ctx.drawImage(src, sx, sy + sh - tall, sw, tall, 0, 0, to.width, to.height);
}

export function askFoot() {
  if (kick) {
    wanted = true;
    kick();
    return;
  }
  // The stills (StillScene.jsx): the one in view, as `object-fit: cover` cuts it.
  const img = [...document.querySelectorAll('[data-still] img[data-on]')].filter(i => getComputedStyle(i).visibility === 'visible').pop();
  if (!img?.naturalWidth || !img.offsetWidth) return;
  const k = Math.max(img.offsetWidth / img.naturalWidth, img.offsetHeight / img.naturalHeight);
  const sw = img.offsetWidth / k;
  const sh = img.offsetHeight / k;
  giveFoot(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh);
}

/** Moves it with the scene, shown only while there's something to cover. */
let hideId = 0;
export function slideFoot(px, ms) {
  const to = paper();
  if (!to) return;
  clearTimeout(hideId);
  to.style.transform = px ? `translateY(${-px}px)` : '';
  to.style.visibility = 'visible';
  if (!px) hideId = setTimeout(() => { to.style.visibility = ''; }, ms + 100);
}
