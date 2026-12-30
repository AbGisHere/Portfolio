import { LAPTOP } from './gl/laptopShape';
import { duoPose, LIE_Z, TABLET } from './gl/tabletShape';

/**
 * (0.6.1) Where the desk laptop's screen is on the page: its four corners
 * in CSS px of the scene (top-left, top-right, bottom-right, bottom-left,
 * "top" the island's edge) and how awake it is (0 … 1, as the lid lifts),
 * or null when there's no laptop in the frame. Outside React, as
 * ./lampSpot.js is: GL's renderer writes it every rebuild, and the OS
 * (components/mac/LaptopScreen.jsx) pins itself onto those corners.
 */

let spot = null;
const listeners = new Set();
let embedScreenEl = null;
const screenPointer = [0, 0];

export const getScreenSpot = () => spot;
export const getEmbedScreenEl = () => embedScreenEl;
export const setEmbedScreenEl = el => {
  embedScreenEl = el || null;
};
export const getScreenPointer = () => screenPointer;
export const setScreenPointer = (x, y) => {
  screenPointer[0] = x;
  screenPointer[1] = y;
};

export function publishScreenSpot(next) {
  if (spot === next) return;
  if (
    spot &&
    next &&
    spot.wake === next.wake &&
    spot.ui === next.ui &&
    spot.q.every((v, i) => Math.abs(v - next.q[i]) < 0.01)
  ) {
    return;
  }
  spot = next;
  for (const fn of listeners) fn(spot);
}

export function subscribeScreenSpot(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * (0.6.57) A request to paint the OS once, unseen, where it will sit at the
 * screen viewpoint: `{ device: 'laptop' | 'duo', q }`. The browser's first
 * paint of the OS (its programs for the OS's gradients, corners, text and
 * icons) cost the first glide to the screen a 170–460 ms frame on phones;
 * painted once at rest, the glide finds it done, as the second glide did.
 */
const prepaintListeners = new Set();
export function requestOsPrepaint(req) {
  for (const fn of prepaintListeners) fn(req);
}
export function subscribeOsPrepaint(fn) {
  prepaintListeners.add(fn);
  return () => prepaintListeners.delete(fn);
}

const { w: W, d: D, base: BASE_H, gap: GAP, hingeIn: HINGE_IN, screen: S } = LAPTOP;
const HINGE_Z = D / 2 - HINGE_IN;
// The panel in the lid's own frame (laptopShader.js: its face at y = 0, the
// lid's free edge toward −z): x across, z from the top edge down.
const TOP_Z = -D / 2 + S.top;
const MID_Z = TOP_Z + S.h / 2 - HINGE_Z;
const CORNERS = [
  [-S.w / 2, TOP_Z],
  [S.w / 2, TOP_Z],
  [S.w / 2, TOP_Z + S.h],
  [-S.w / 2, TOP_Z + S.h],
];

/**
 * The corners on screen, as LAPTOP_VERTEX and PROJECT_GLSL place them:
 * `P` the pitch (deskCamera.js), `cm` the camera (metres), `deg` the lid's
 * angle, `w` × `h` the viewport (CSS px). Returns `{ q, facing }` or null
 * when behind the camera, viewed from behind the lid, or off-screen.
 */
export function laptopScreenQuad(P, cm, deg, w = Infinity, h = Infinity) {
  const lid = (deg * Math.PI) / 180;
  const lc = Math.cos(lid);
  const ls = Math.sin(lid);
  const [ax, ay, az] = LAPTOP.at;
  // Backface check: screen face normal in world space is (0, -cos(lid), -sin(lid)).
  const cx = ax;
  const cy = ay - MID_Z * ls + BASE_H + GAP;
  const cz = az + MID_Z * lc + HINGE_Z;
  const dx = cm.x - cx;
  const dy = cm.y - cy;
  const dz = cm.z - cz;
  const len = Math.hypot(dx, dy, dz) || 1;
  const facing = (-lc * dy - ls * dz) / len;
  if (facing <= 0.12) return null;

  const q = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, z0] of CORNERS) {
    const z = z0 - HINGE_Z;
    const wx = ax + x - cm.x;
    const wy = ay + (0 * lc - z * ls) + BASE_H + GAP - cm.y;
    const wz = az + (0 * ls + z * lc) + HINGE_Z - cm.z;
    // viewOf: turned back by the yaw.
    const vx = wx * P.yc - wz * P.ys;
    const vz = wx * P.ys + wz * P.yc;
    const zp = -wy * P.sin + vz * P.cos;
    const vp = -wy * P.cos - vz * P.sin;
    if (zp <= 1e-4) return null;
    const fz = P.zoom * P.f;
    const sx = P.sx + (fz * vx) / zp;
    const sy = P.sy + (fz * vp) / zp;
    q.push(sx, sy);
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }
  if (maxX < 0 || minX > w || maxY < 0 || minY > h) return null;
  return { q, facing };
}

/** The screen's size in mm, for the OS laid onto it. */
export const SCREEN_MM = { w: S.w * 1000, h: S.h * 1000 };

/**
 * (0.6.30) The same for the iPhone Duo on portrait frames: its inner
 * screen's corners on the page and how far it's woken, or null. Its own
 * store, so the laptop's OS and the Duo's never read each other's.
 * `{ q, wake, ui, n }`: `ui` the OS's opacity, `n` night (1) to day (0)
 * for the OS's colours (--os-n), as the laptop's gets from the renderer.
 */
let duoSpot = null;
const duoListeners = new Set();
export const getDuoSpot = () => duoSpot;
export function publishDuoSpot(next) {
  if (duoSpot === next) return;
  if (
    duoSpot &&
    next &&
    duoSpot.wake === next.wake &&
    duoSpot.ui === next.ui &&
    duoSpot.n === next.n &&
    duoSpot.q.every((v, i) => Math.abs(v - next.q[i]) < 0.01)
  ) {
    return;
  }
  duoSpot = next;
  for (const fn of duoListeners) fn(duoSpot);
}
export function subscribeDuoSpot(fn) {
  duoListeners.add(fn);
  return () => duoListeners.delete(fn);
}

const { d: TD, t: TT, screen: TS, lean: LEAN } = TABLET;

/**
 * The Duo's inner screen on screen, as TABLET_VERTEX and DUO_POSE_GLSL
 * place it once it's unfolded (`shut` 0, `turn` 0; while it folds the
 * screen is bent at the fold and no flat quad fits): `lidDeg` the lid's
 * angle it opens with. Returns `{ q, facing, shut }` or null.
 */
export function duoScreenQuad(P, cm, lidDeg, w = Infinity, h = Infinity) {
  const pose = duoPose(lidDeg);
  // Past this the fold is bent too far (11°) for a flat quad.
  if (pose.shut > 0.06) return null;
  const a = LEAN * (1 - pose.lie);
  const U = [0, Math.sin(a), Math.cos(a)];
  const N = [0, Math.cos(a), -Math.sin(a)];
  const [ax, ay, az] = TABLET.at;
  // duoPlace: turned about its middle (duoYaw), moved back while lying.
  const len = TD * (1 - 0.5 * pose.shut);
  const yaw = -pose.turn * (Math.PI / 2);
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const cl = [U[0] * len * 0.5, U[1] * len * 0.5, U[2] * len * 0.5];
  const dz = (LIE_Z - len * 0.5) * pose.lie;
  const at = (x, u) => {
    const px = x + U[0] * u + N[0] * TT - cl[0];
    const py = U[1] * u + N[1] * TT - cl[1];
    const pz = U[2] * u + N[2] * TT - cl[2];
    return [ax + px * c + pz * sn + cl[0], ay + py + cl[1], az - px * sn + pz * c + cl[2] + dz];
  };
  const n = [N[0] * c + N[2] * sn, N[1], -N[0] * sn + N[2] * c];
  const mid = at(0, TD / 2);
  const vx = cm.x - mid[0];
  const vy = cm.y - mid[1];
  const vz = cm.z - mid[2];
  const facing = (n[0] * vx + n[1] * vy + n[2] * vz) / (Math.hypot(vx, vy, vz) || 1);
  if (facing <= 0.12) return null;
  // Top-left, top-right, bottom-right, bottom-left; "top" the end away
  // from the foot (its island's edge).
  const top = TD / 2 + TS.h / 2;
  const foot = TD / 2 - TS.h / 2;
  const corners = [at(-TS.w / 2, top), at(TS.w / 2, top), at(TS.w / 2, foot), at(-TS.w / 2, foot)];
  const q = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y, z] of corners) {
    const wx = x - cm.x;
    const wy = y - cm.y;
    const wz = z - cm.z;
    const ex = wx * P.yc - wz * P.ys;
    const ez = wx * P.ys + wz * P.yc;
    const zp = -wy * P.sin + ez * P.cos;
    const vp = -wy * P.cos - ez * P.sin;
    if (zp <= 1e-4) return null;
    const fz = P.zoom * P.f;
    const sx = P.sx + (fz * ex) / zp;
    const sy = P.sy + (fz * vp) / zp;
    q.push(sx, sy);
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }
  if (maxX < 0 || minX > w || maxY < 0 || minY > h) return null;
  return { q, facing, shut: pose.shut };
}

/** The Duo's inner screen in mm, for the phone's OS laid onto it. */
export const DUO_MM = { w: TS.w * 1000, h: TS.h * 1000 };

/**
 * (2026-12-26) Where the Duo's screen rests at the screen viewpoint, for this
 * frame size (null with a laptop on the desk), and the width its OS is laid
 * out at for that (DuoScreen.jsx), which the glass's boxes are read in.
 */
let duoRest = null;
let duoLayWidth = 626;
const duoRestListeners = new Set();
/** (2026-12-30) Until when the whole scene is sliding (mac/keyboard.js): the
    view on it holds still meanwhile, so the slide has the GPU to itself. */
let slidesTill = 0;
export const sceneSlidesTill = () => slidesTill;
export const slideScene = ms => {
  slidesTill = performance.now() + ms;
};

export const getDuoRest = () => duoRest;
export function publishDuoRest(q) {
  duoRest = q;
  for (const fn of duoRestListeners) fn();
}
export function subscribeDuoRest(fn) {
  duoRestListeners.add(fn);
  return () => duoRestListeners.delete(fn);
}
export const getDuoLayWidth = () => duoLayWidth;
export const setDuoLayWidth = w => {
  duoLayWidth = w;
};

/**
 * Where the laptop's screen rests at the screen viewpoint, for this frame size
 * (null with the Duo on the desk), and the width its OS is laid out at on
 * touch devices (LaptopScreen.jsx), which the glass's boxes are read in.
 */
let laptopRest = null;
let laptopLayWidth = 1512;
const laptopRestListeners = new Set();
export const getLaptopRest = () => laptopRest;
export function publishLaptopRest(q) {
  laptopRest = q;
  for (const fn of laptopRestListeners) fn();
}
export function subscribeLaptopRest(fn) {
  laptopRestListeners.add(fn);
  return () => laptopRestListeners.delete(fn);
}
export const getLaptopLayWidth = () => laptopLayWidth;
export const setLaptopLayWidth = w => {
  laptopLayWidth = w;
};
