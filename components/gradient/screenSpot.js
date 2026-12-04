import { LAPTOP } from './gl/laptopShape';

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
