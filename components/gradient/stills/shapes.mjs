/**
 * (0.6.81) The stills shown where the 3D scene can't run: one per viewpoint
 * (../../scroll/viewpoints.js), theme and frame shape, taken from the 3D
 * scene itself by scripts/stills.mjs, which reads this file too. The scene's
 * camera reframes for each shape, so there's one still per kind of frame, and
 * the nearest is cropped to fit.
 */
export const SHAPES = [
  { id: 'phone', w: 412, h: 892, dpr: 2.6 },
  { id: 'tablet', w: 834, h: 1112, dpr: 2 },
  { id: 'square', w: 1112, h: 834, dpr: 2 },
  { id: 'laptop', w: 1440, h: 900, dpr: 1.6 },
  { id: 'wide', w: 1560, h: 720, dpr: 1.5 },
  { id: 'strip', w: 1664, h: 650, dpr: 1.4 },
];
export const VIEWS = [
  { id: 'opening', at: { about: 0, desk: 0, contact: 0 } },
  { id: 'desk', at: { about: 1, desk: 0.5, contact: 0 } },
  { id: 'screen', at: { about: 1, desk: 1, contact: 0.02 } },
  { id: 'pool', at: { about: 1, desk: 1, contact: 0.96 } },
];
export const stillUrl = (shape, view, theme) => `/stills/${shape}-${view}-${theme}.jpg`;

/** The shape nearest a frame's, of the same orientation (portrait has the Duo). */
export function shapeFor(w, h) {
  const tall = h > w;
  const near = s => Math.abs(Math.log(s.w / s.h / (w / h)));
  return SHAPES.filter(s => s.h > s.w === tall).sort((a, b) => near(a) - near(b))[0];
}

/** A point of a still (its own CSS px) in a frame it covers, centred. */
export function cover(shape, w, h) {
  const k = Math.max(w / shape.w, h / shape.h);
  const ox = (w - shape.w * k) / 2;
  const oy = (h - shape.h * k) / 2;
  return (x, y) => [ox + x * k, oy + y * k];
}
