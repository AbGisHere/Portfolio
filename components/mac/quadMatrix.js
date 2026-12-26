/**
 * The CSS matrix3d taking the box (0,0)–(w,h) onto the quad `q`
 * ([x0,y0, x1,y1, x2,y2, x3,y3]: top-left, top-right, bottom-right,
 * bottom-left): the projective map of the unit square onto the quad,
 * after a scale from the box to the unit square.
 */
export function quadMatrix(w, h, q) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const hh = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + hh * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + hh * y3;
  // Columns of the 4×4, the unit square's u, v scaled by the box's size.
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
}

/**
 * (2026-12-26) Puts the matrix on an element, keeping it as written: read
 * back from its style, the browser rounds the small perspective terms to
 * six places, over a pixel out across the screen.
 */
export function setQuad(el, css) {
  el.style.transform = css;
  el.__quad = css;
}

/**
 * (2026-12-26) The plane map of a `matrix3d(…)` string about its box's own
 * corner, [a, c, e, b, d, f, g, h]: x' = (a·x + c·y + e) / (g·x + h·y + 1),
 * y' likewise. Null when it isn't one quadMatrix could have written.
 */
export function homographyOf(css) {
  const m = /^matrix3d\(([^)]+)\)$/.exec(css || '');
  const v = m && m[1].split(',').map(Number);
  if (!v || v.length !== 16 || v.some(n => !Number.isFinite(n)) || v[15] !== 1) return null;
  return [v[0], v[4], v[12], v[1], v[5], v[13], v[3], v[7]];
}

/**
 * (2026-12-26) The upright box whose image under the map `H` has the bounds
 * `r` (a getBoundingClientRect, the map's origin at ox, oy). Each bound comes
 * from one known corner of the box, and is linear in that corner's place, so
 * the four of them give the box's four sides exactly. Null when the map turns
 * the box too far for that (the caller falls back).
 */
export function unprojectBox(r, H, ox = 0, oy = 0) {
  const [a, c, e, b, d, f, g, h] = H;
  const x0 = r.left - ox, y0 = r.top - oy;
  const x1 = x0 + r.width, y1 = y0 + r.height;
  const back = (X, Y) => {
    const p = a - X * g, q = c - X * h, s = b - Y * g, t = d - Y * h;
    const det = p * t - q * s;
    return [((X - e) * t - q * (Y - f)) / det, (p * (Y - f) - s * (X - e)) / det];
  };
  const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
  // [left, top, right, bottom], from the middles of the bounds' sides.
  let box = [back(x0, ym)[0], back(xm, y0)[1], back(x1, ym)[0], back(xm, y1)[1]];
  let was = '';
  for (let turn = 0; turn < 4; turn++) {
    // Which corner reaches each bound: a side of its own, and the end of it.
    const at = (i, j) => {
      const x = box[i], y = box[j], w = g * x + h * y + 1;
      return [(a * x + c * y + e) / w, (b * x + d * y + f) / w];
    };
    const lv = at(0, 1)[0] <= at(0, 3)[0] ? 1 : 3;
    const rv = at(2, 1)[0] >= at(2, 3)[0] ? 1 : 3;
    const tu = at(0, 1)[1] <= at(2, 1)[1] ? 0 : 2;
    const bu = at(0, 3)[1] >= at(2, 3)[1] ? 0 : 2;
    const key = `${lv}${rv}${tu}${bu}`;
    if (key === was) break;
    was = key;
    // (a − X·g)·x + (c − X·h)·y = X − e, and the same down the page; solved
    // side by side: each bound leans on its own side, the other a small part.
    const n = [...box];
    for (let i = 0; i < 40; i++) {
      const l = (x0 - e - (c - x0 * h) * n[lv]) / (a - x0 * g);
      const rr = (x1 - e - (c - x1 * h) * n[rv]) / (a - x1 * g);
      const t = (y0 - f - (b - y0 * g) * (tu ? rr : l)) / (d - y0 * h);
      const bb = (y1 - f - (b - y1 * g) * (bu ? rr : l)) / (d - y1 * h);
      const far = Math.abs(l - n[0]) + Math.abs(t - n[1]) + Math.abs(rr - n[2]) + Math.abs(bb - n[3]);
      n[0] = l; n[1] = t; n[2] = rr; n[3] = bb;
      if (!Number.isFinite(far)) return null;
      if (far < 1e-7) break;
      if (i === 39) return null;
    }
    box = n;
  }
  return { left: box[0], top: box[1], width: box[2] - box[0], height: box[3] - box[1] };
}
