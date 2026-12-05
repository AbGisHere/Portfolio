/**
 * (0.6.19) The four viewpoints the scroll travels between, one gesture at a
 * time: A the mountain tops (the opening), B over the desk, C the laptop's
 * screen, D straight down over the pool. A scroll, swipe or key starts a
 * glide to the next one in its direction; the page never rests between
 * them. Pure: the scroll layer (../SmoothScroll.jsx) does the moving.
 */
import { CONTACT_STOPS, DESK_STOPS } from './stops';

/** Each viewpoint as [track, progress along it]. */
export const VIEWPOINTS = [
  ['about', 0],
  ['desk', DESK_STOPS[DESK_STOPS.length - 1]],
  ['contact', CONTACT_STOPS[0]],
  ['contact', CONTACT_STOPS[CONTACT_STOPS.length - 1]],
];

/** The viewpoints' scroll positions, for the measured tracks. */
export function viewpointYs(tracks) {
  const ys = [];
  for (const [name, at] of VIEWPOINTS) {
    const t = tracks.find(k => k.name === name);
    if (t) ys.push(Math.max(0, t.start + at * t.span));
  }
  return ys;
}

/** The next viewpoint from `y` in direction `dir` (±1), or null. */
export function nextViewpoint(ys, y, dir) {
  if (dir > 0) return ys.find(v => v > y + 2) ?? null;
  for (let i = ys.length - 1; i >= 0; i--) if (ys[i] < y - 2) return ys[i];
  return null;
}

/** The nearest viewpoint to `y`, or null. */
export function nearestViewpoint(ys, y) {
  let best = null;
  for (const v of ys) if (best == null || Math.abs(v - y) < Math.abs(best - y)) best = v;
  return best;
}

/** The glide's cruising speed, in viewport heights a second: the same on
 * every journey, so the whole site moves at one steady pace. */
export const GLIDE_SPEED = 1.35;
/** Share of a glide spent getting up to speed, and the same slowing down. */
const RAMP = 0.15;

/** A glide's length in seconds at the cruising speed, allowing for the
 * ramps (which average half speed). */
export const glideSeconds = (distance, vh) =>
  Math.max(0.6, distance / vh / GLIDE_SPEED / (1 - RAMP));

/** Constant speed between short smooth ramps (a trapezoid in speed). */
export const glideEase = t => {
  const v = 1 / (1 - RAMP);
  if (t < RAMP) return (v * t * t) / (2 * RAMP);
  if (t > 1 - RAMP) return 1 - (v * (1 - t) ** 2) / (2 * RAMP);
  return v * (t - RAMP / 2);
};
