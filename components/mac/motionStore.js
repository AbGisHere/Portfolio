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
  on = Boolean(v);
  kickGlass();
}
