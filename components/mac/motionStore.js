import { kickGlass } from './glassStore';

/**
 * (0.6.3) The OS's own Reduce Motion (the battery menu's energy mode), on
 * top of the visitor's `prefers-reduced-motion`. Read each frame by the
 * wallpaper's clocks (MacDesktop, MistCanvas), which ease to a stop rather
 * than freeze, and by the dock's magnification; CSS reads `data-reduce-motion`
 * on the screen.
 */
let on = false;

export function osReduceMotion() {
  return on;
}

export function setOsReduceMotion(v) {
  if (on === Boolean(v)) return;
  on = Boolean(v);
  kickGlass();
}

/** (2026-12-25) The wallpaper held still, by Reduce Motion or by Settings'
 * own Live Wallpaper switch (which leaves the rest of the OS moving). */
let still = false;
export function wallpaperCalm() {
  return on || still;
}
export function setWallpaperStill(v) {
  if (still === Boolean(v)) return;
  still = Boolean(v);
  kickGlass();
}
