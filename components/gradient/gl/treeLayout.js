/**
 * (0.3.5, 0.6.7) Pure JS procedural tree geometry layout for the meadow and
 * house grounds, split out of treeShader.js so treeWorker.js never bundles
 * GLSL shader strings or deskCamera.js.
 */

import { seeded } from './bootPrint';
import { MOUND, moundY } from './houseShape';

export const TREE_STRIDE = 12;

const LONE = { x: -6.4, z: 9.5, h: 8, spread: 4.4, depth: 4, leaves: 30, leafSize: 0.58 };

/** The lone tree's shadow on the grass and flowers (the copses' are past
 * where blades grow): its foot x, z, length, half-width (metres). */
export const LONE_SHADOW = [LONE.x, LONE.z, LONE.h * 1.4, LONE.spread];

// The copses: where each stands (metres from the desk), and how many trees.
// All within the closing shot's view and short of where the mountains'
// foot lies from it (~85 m), so the trees seen coming down are the ones
// standing round the desk at the end.
const COPSES = [
  [-26, 40, 4],
  [-40, 60, 5],
  [-20, 68, 3],
  [26, 46, 3],
  [40, 62, 5],
];

// Growable flat Float64 buffer for 12-double instances (preserves exact double
// precision for sortNear distances and AABB bounds before Float32 packing).
function makeBag(initCap = 256) {
  return { buf: new Float64Array(initCap * TREE_STRIDE), count: 0 };
}

function push12(bag, v0, v1, v2, v3, v4, v5, v6, v7, v8, v9, v10, v11) {
  let buf = bag.buf;
  const o = bag.count * TREE_STRIDE;
  if (o + TREE_STRIDE > buf.length) {
    const next = new Float64Array(buf.length * 2);
    next.set(buf);
    buf = bag.buf = next;
  }
  buf[o] = v0;
  buf[o + 1] = v1;
  buf[o + 2] = v2;
  buf[o + 3] = v3;
  buf[o + 4] = v4;
  buf[o + 5] = v5;
  buf[o + 6] = v6;
  buf[o + 7] = v7;
  buf[o + 8] = v8;
  buf[o + 9] = v9;
  buf[o + 10] = v10;
  buf[o + 11] = v11;
  bag.count++;
}

// A direction `ang` radians off (dx, dy, dz), turned `az` round it; writes
// normalised result into `out` at offset 0..2 with zero array allocations.
function turnInto(dx, dy, dz, ang, az, out) {
  let t1x, t1y, t1z;
  if (Math.abs(dy) < 0.95) {
    // cross(dir, [0, 1, 0])
    t1x = -dz;
    t1y = 0;
    t1z = dx;
  } else {
    // cross(dir, [1, 0, 0])
    t1x = 0;
    t1y = dz;
    t1z = -dy;
  }
  const l1 = Math.hypot(t1x, t1y, t1z) || 1;
  t1x /= l1;
  t1y /= l1;
  t1z /= l1;
  // cross(dir, t1)
  const t2x = dy * t1z - dz * t1y;
  const t2y = dz * t1x - dx * t1z;
  const t2z = dx * t1y - dy * t1x;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const caz = Math.cos(az);
  const saz = Math.sin(az);
  const rx = dx * c + (t1x * caz + t2x * saz) * s;
  const ry = dy * c + (t1y * caz + t2y * saz) * s;
  const rz = dz * c + (t1z * caz + t2z * saz) * s;
  const lr = Math.hypot(rx, ry, rz) || 1;
  out[0] = rx / lr;
  out[1] = ry / lr;
  out[2] = rz / lr;
}

/**
 * Every trunk and branch, every leaf cluster, then every tree's shadow, as
 * instance data: 12 floats each. Returns { data, wood, parts } (how many
 * are wood; how many come before the shadows).
 * - wood (kind 0): a its foot x, y, z, half-width; b its end x, y, z,
 *   half-width
 * - shadow (kind 2): a the foot x, 0, z, the crown's spread; b its height
 * - leaf cluster (kind 3): a its centre x, y, z, size; b its facing x, y,
 *   z, spin
 * - c, for all: kind, seed, the tree's foot x, z
 */
export function treeRanges(runs, seen) {
  const out = [];
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    if (!seen(r.lo, r.hi)) continue;
    const prev = out[out.length - 1];
    if (prev && prev[0] + prev[1] === r.first) prev[1] += r.count;
    else out.push([r.first, r.count]);
  }
  return out;
}

export function treeLayout(seed = null) {
  let rnd = seeded(0x7ee5);
  const woodSec = [];
  const leafSec = [];
  const shadowSec = [];
  let sec = 0;
  const ensureSec = s => {
    while (woodSec.length <= s) {
      woodSec.push(makeBag(256));
      leafSec.push(makeBag(512));
      shadowSec.push(makeBag(8));
    }
  };
  // Pre-allocated recursion stack (max depth is 4, max segs is 3 -> 4 points * 3 = 12 doubles).
  const ptsStack = [
    new Float64Array(12),
    new Float64Array(12),
    new Float64Array(12),
    new Float64Array(12),
    new Float64Array(12),
  ];
  const turnScratch = new Float64Array(3);
  const trunkPts = new Float64Array(21); // 7 points * 3
  const ys = new Float64Array(7);

  const tree = ({ x, z, h, spread, depth, leaves, leafSize, y: footY = 0, shadow = true }) => {
    ensureSec(sec);
    const woods = woodSec[sec];
    const leafs = leafSec[sec];
    const shadows = shadowSec[sec];
    const bark = rnd();
    const wood = (ax, ay, az, bx, by, bz, wa, wb) => push12(woods, ax, ay, az, wa, bx, by, bz, wb, 0, bark, x, z);
    const leaf = (px, py, pz, nx, ny, nz) => push12(leafs, px, py, pz, leafSize * (0.8 + 0.4 * rnd()), nx, ny, nz, rnd() * Math.PI * 2, 3, rnd(), x, z);
    // One branch from (px, py, pz) along (dx, dy, dz), in a few bending
    // segments; then its own branches, or, at the twigs, its leaves.
    const grow = (px, py, pz, dx, dy, dz, len, rad, d) => {
      const segs = d < 2 ? 3 : d >= depth ? 3 : 2;
      const pts = ptsStack[d];
      pts[0] = px;
      pts[1] = py;
      pts[2] = pz;
      let atx = px, aty = py, atz = pz;
      let drx = dx, dry = dy, drz = dz;
      // (0.4.16) A twig tapers to a point (it ended blunt, cut flat at 70 %
      // of its width, poking out through the leaves); a branch narrows by
      // 30 % to where its leader carries on at that width.
      const end = d >= depth ? 0.94 : 0.3;
      const exp = d >= depth ? 0.8 : 1;
      const wAt = t => rad * (1 - end * Math.pow(t, exp));
      const step = len / segs;
      for (let i = 1; i <= segs; i++) {
        const vx = drx + (rnd() - 0.5) * 0.35;
        const vy = dry + (rnd() - 0.5) * 0.35 + 0.1;
        const vz = drz + (rnd() - 0.5) * 0.35;
        const vl = Math.hypot(vx, vy, vz) || 1;
        drx = vx / vl;
        dry = vy / vl;
        drz = vz / vl;
        const nx = atx + drx * step;
        const ny = aty + dry * step;
        const nz = atz + drz * step;
        wood(atx, aty, atz, nx, ny, nz, wAt((i - 1) / segs), wAt(i / segs));
        const po = i * 3;
        pts[po] = nx;
        pts[po + 1] = ny;
        pts[po + 2] = nz;
        atx = nx;
        aty = ny;
        atz = nz;
      }
      // Leaves round the twig's end and along it, facing out and up; the
      // branch below the twigs carries some too, so the crown fills in.
      const fill = (n, from, reach) => {
        const span = len * reach;
        const spanEps = span + 1e-6;
        const p0x = pts[0], p0y = pts[1], p0z = pts[2];
        const adx = atx - p0x, ady = aty - p0y, adz = atz - p0z;
        for (let i = 0; i < n; i++) {
          const t = from + (1 - from) * Math.sqrt(rnd());
          const bx = p0x + adx * t;
          const by = p0y + ady * t;
          const bz = p0z + adz * t;
          const ox0 = rnd() - 0.5;
          const oy0 = rnd() - 0.5;
          const oz0 = rnd() - 0.5;
          const ol = Math.hypot(ox0, oy0, oz0) || 1;
          const ox = (ox0 / ol) * len * reach * (0.3 + 0.7 * rnd());
          const oy = (oy0 / ol) * len * reach * (0.3 + 0.7 * rnd());
          const oz = (oz0 / ol) * len * reach * (0.3 + 0.7 * rnd());
          const lnx = drx * 0.5 + (ox / spanEps) * 0.6;
          const lny = dry * 0.5 + (oy / spanEps) * 0.6 + 0.5;
          const lnz = drz * 0.5 + (oz / spanEps) * 0.6;
          const lnl = Math.hypot(lnx, lny, lnz) || 1;
          leaf(bx + ox, by + oy, bz + oz, lnx / lnl, lny / lnl, lnz / lnl);
        }
      };
      if (d >= depth) {
        // Fine twiglets forking off along the twig's outer half, each its
        // own length and way, tapering to nothing: what the leaves hang on.
        const n = 2 + Math.floor(rnd() * 3);
        for (let k = 0; k < n; k++) {
          const t = 0.45 + 0.5 * rnd();
          const i = Math.min(segs - 1, Math.floor(t * segs));
          const f = t * segs - i;
          const o0 = i * 3;
          const o1 = o0 + 3;
          const fx = pts[o0] + (pts[o1] - pts[o0]) * f;
          const fy = pts[o0 + 1] + (pts[o1 + 1] - pts[o0 + 1]) * f;
          const fz = pts[o0 + 2] + (pts[o1 + 2] - pts[o0 + 2]) * f;
          turnInto(drx, dry, drz, 0.5 + 0.5 * rnd(), rnd() * Math.PI * 2, turnScratch);
          const tdx = turnScratch[0], tdy = turnScratch[1], tdz = turnScratch[2];
          const tl = len * (0.22 + 0.2 * rnd());
          const mx = fx + tdx * tl * 0.5;
          const my = fy + tdy * tl * 0.5;
          const mz = fz + tdz * tl * 0.5;
          const bx0 = tdx + (rnd() - 0.5) * 0.4;
          const by0 = tdy + (rnd() - 0.5) * 0.4 + 0.15;
          const bz0 = tdz + (rnd() - 0.5) * 0.4;
          const bl = Math.hypot(bx0, by0, bz0) || 1;
          const tx = mx + (bx0 / bl) * tl * 0.5;
          const ty = my + (by0 / bl) * tl * 0.5;
          const tz = mz + (bz0 / bl) * tl * 0.5;
          const w0 = wAt(t) * 0.55;
          wood(fx, fy, fz, mx, my, mz, w0, w0 * 0.45);
          wood(mx, my, mz, tx, ty, tz, w0 * 0.45, w0 * 0.04);
        }
        fill(leaves, 0.1, 0.75);
        return;
      }
      if (d === depth - 1) fill(Math.round(leaves * 0.8), 0.2, 0.75);
      // A leader carrying on, and one or two branching off, each its own
      // angle round it.
      const kids = 2 + (rnd() < 0.55 ? 1 : 0);
      const az0 = rnd() * Math.PI * 2;
      for (let c = 0; c < kids; c++) {
        const lead = c === 0;
        const fi = (lead ? segs : Math.max(1, Math.round(segs * (0.45 + 0.55 * rnd())))) * 3;
        turnInto(drx, dry, drz, lead ? 0.15 + 0.2 * rnd() : 0.5 + 0.45 * rnd(), az0 + c * 2.4 + rnd() * 0.6, turnScratch);
        const ndx = turnScratch[0], ndy = turnScratch[1], ndz = turnScratch[2];
        const kLen = len * (lead ? 0.72 : 0.6 + 0.15 * rnd());
        const kRad = rad * (lead ? 0.7 : 0.55);
        grow(pts[fi], pts[fi + 1], pts[fi + 2], ndx, ndy, ndz, kLen, kRad, d + 1);
      }
    };
    // The trunk: one smooth curve from the roots up to where the limbs
    // part, flared at its foot, its radius matching at every joint.
    const trunkH = h * (0.32 + 0.1 * rnd());
    const base = Math.max(0.14, h * 0.032);
    const lean0 = (rnd() - 0.5) * 0.12;
    const lean1 = (rnd() - 0.5) * 0.12;
    const ph = rnd() * Math.PI * 2;
    const radius = y => base * (1.15 - 0.4 * Math.max(0, y) / trunkH + 0.95 * Math.exp(-Math.max(0, y) / 0.35));
    ys[0] = -0.2;
    ys[1] = 0.15;
    ys[2] = 0.5;
    ys[3] = trunkH * 0.3;
    ys[4] = trunkH * 0.55;
    ys[5] = trunkH * 0.8;
    ys[6] = trunkH;
    for (let k = 0; k < 7; k++) {
      const y = ys[k];
      const t = Math.max(0, y) / trunkH;
      const sway = Math.sin(t * 2.6 + ph) * 0.06 * h * 0.05 * 2;
      const o = k * 3;
      trunkPts[o] = x + lean0 * y + sway;
      trunkPts[o + 1] = footY + y;
      trunkPts[o + 2] = z + lean1 * y + Math.cos(t * 2.1 + ph) * 0.04 * h * 0.05 * 2;
    }
    for (let k = 0; k < 6; k++) {
      const o0 = k * 3, o1 = o0 + 3;
      wood(trunkPts[o0], trunkPts[o0 + 1], trunkPts[o0 + 2], trunkPts[o1], trunkPts[o1 + 1], trunkPts[o1 + 2], radius(ys[k]), radius(ys[k + 1]));
    }
    const topX = trunkPts[18], topY = trunkPts[19], topZ = trunkPts[20];
    // The limbs: three to five, spread round the trunk's top.
    const limbs = 3 + Math.floor(rnd() * 3);
    const az0 = rnd() * Math.PI * 2;
    const topRad = radius(trunkH) * 0.85;
    for (let l = 0; l < limbs; l++) {
      turnInto(0, 1, 0, 0.35 + 0.55 * rnd(), az0 + l * 2.39996 + rnd() * 0.5, turnScratch);
      const ldx = turnScratch[0], ldy = turnScratch[1], ldz = turnScratch[2];
      const lLen = (h - trunkH) * (0.55 + 0.2 * rnd());
      grow(topX, topY, topZ, ldx, ldy, ldz, lLen, topRad, 1);
    }
    // (A plant off the meadow is shaded by the house's own shadow map.)
    if (shadow) push12(shadows, x, 0, z, spread, h, 0, 0, 0, 2, rnd(), x, z);
  };
  tree(LONE);
  // The copses: as placed, or jittered by the visitor's seed: up to 5 m
  // each way (kept 18 m off the line over the desk, its trees 12, and 34 to
  // 72 m out), a tree more or less.
  const jit = seed == null ? null : seeded(seed);
  if (jit) rnd = jit;
  const copses = COPSES.map(([cx, cz, n]) => {
    if (!jit) return [cx, cz, n];
    const x = cx + (jit() - 0.5) * 10;
    return [Math.sign(cx) * Math.max(18, Math.abs(x)), Math.min(72, Math.max(34, cz + (jit() - 0.5) * 10)), Math.min(6, Math.max(2, n + Math.floor(jit() * 3) - 1))];
  });
  for (const [cx, cz, n] of copses) {
    sec++;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 6 * Math.sqrt(rnd());
      const h = 6 + 5 * rnd();
      tree({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, h, spread: h * 0.42, depth: 3, leaves: 18, leafSize: 1.0 });
    }
  }
  // (0.4.2) A few trees round the house on its mound, from a fixed seed
  // (its own plants are houseMesh.js's).
  rnd = seeded(0x40a5e);
  const houseSecBase = sec + 1;
  for (const [x, z, h] of [[-17, -63, 7], [15, -66, 6], [-14, -86, 8], [18, -82, 7.5], [-24, -74, 6.5]]) {
    sec = houseSecBase + (x < 0 ? 0 : 1);
    tree({ x, z, y: moundY(x, z) - 0.1, h, spread: h * 0.42, depth: 3, leaves: 18, leafSize: 0.9, shadow: false });
  }
  sec = houseSecBase + 1;
  // (0.4.16) The land behind the house, so it doesn't stand on a bare
  // horizon: an irregular grove past its hill, in clumps of varied height
  // with gaps between (the house framed between them, their crowns well
  // under its roof from the approach), and a belt of woodland farther off
  // that the haze softens, clumps and gaps of its own.
  rnd = seeded(0xb4c6d);
  const groves = [
    [-34, -100, 5, 9], [-19, -112, 3, 7], [22, -104, 4, 8], [40, -118, 5, 10],
    [6, -128, 3, 6],
  ];
  // (0.5.6) No belt behind the house any more (the plateau ends ~160 m
  // back): its trees are scattered over the plateau instead, in clumps,
  // each well inside the rim (peaks.js SHELF: ~90 m in front, 115 to the
  // sides, 162 behind), off the desk's line, the house's hill and the
  // path between them.
  const belt = [];
  for (let tries = 0; belt.length < 11 && tries < 400; tries++) {
    const x = (rnd() * 2 - 1) * 100;
    const z = -150 + rnd() * 230;
    const e = Math.hypot(x / 115, z / (z > 0 ? 90 : 162));
    if (e > 0.7) continue;
    if (Math.abs(x) < 22 && z > -110 && z < 90) continue;
    if (Math.hypot((x - MOUND.at[0]) / (MOUND.r[0] + 14), (z - MOUND.at[1]) / (MOUND.r[1] + 14)) < 1) continue;
    if (belt.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 26)) continue;
    if (COPSES.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 20)) continue;
    belt.push([x, z, 2 + Math.floor(rnd() * 3), 6, 1]);
  }
  const beltSecBase = sec + groves.length + 1;
  let gi = 0;
  for (const [cx, cz, n, r, tall = 1] of [...groves, ...belt]) {
    if (gi < groves.length) sec = houseSecBase + 2 + gi;
    else sec = beltSecBase + Math.min(3, Math.max(0, Math.floor((cx + 200) / 100)));
    gi++;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = r * Math.sqrt(rnd());
      const h = (7 + 6 * rnd()) * tall;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      tree({ x, z, y: moundY(x, z) - 0.1, h, spread: h * 0.42, depth: 3, leaves: 18, leafSize: 1.0 });
    }
  }

  let totalWoods = 0;
  let totalLeafs = 0;
  let totalShadows = 0;
  let maxBag = 0;
  for (let s = 0; s < woodSec.length; s++) {
    const wc = woodSec[s].count;
    const lc = leafSec[s].count;
    totalWoods += wc;
    totalLeafs += lc;
    totalShadows += shadowSec[s].count;
    if (wc > maxBag) maxBag = wc;
    if (lc > maxBag) maxBag = lc;
  }

  // Nearest first from the closing shot's camera within each spatial sector,
  // using reusable typed distance & index arrays instead of per-instance tuples.
  const dists = new Float64Array(maxBag);
  const order = new Int32Array(maxBag);
  const sortBagIndices = (buf, n) => {
    for (let i = 0; i < n; i++) {
      const o = i * TREE_STRIDE;
      dists[i] = Math.hypot(buf[o], buf[o + 1] - 1, buf[o + 2] + 0.7);
      order[i] = i;
    }
    const sub = order.subarray(0, n);
    sub.sort((a, b) => dists[a] - dists[b] || a - b);
    return sub;
  };

  const data = new Float32Array((totalWoods + totalLeafs + totalShadows) * TREE_STRIDE);
  const woodRuns = [];
  const leafRuns = [];
  const shadowRuns = [];
  let woodAt = 0;
  let leafAt = 0;
  let shadowAt = 0;
  const leafBase = totalWoods * TREE_STRIDE;
  const shadowBase = (totalWoods + totalLeafs) * TREE_STRIDE;

  for (let s = 0; s < woodSec.length; s++) {
    const wb = woodSec[s];
    if (wb.count) {
      const buf = wb.buf;
      const n = wb.count;
      const sub = sortBagIndices(buf, n);
      let lo0 = Infinity, lo1 = Infinity, lo2 = Infinity;
      let hi0 = -Infinity, hi1 = -Infinity, hi2 = -Infinity;
      let dst = woodAt * TREE_STRIDE;
      for (let i = 0; i < n; i++) {
        const o = sub[i] * TREE_STRIDE;
        const pad = Math.max(buf[o + 3], buf[o + 7]) + 0.5;
        const x0 = buf[o], y0 = buf[o + 1], z0 = buf[o + 2];
        const x1 = buf[o + 4], y1 = buf[o + 5], z1 = buf[o + 6];
        lo0 = Math.min(lo0, x0 - pad, x1 - pad);
        lo1 = Math.min(lo1, y0 - pad, y1 - pad);
        lo2 = Math.min(lo2, z0 - pad, z1 - pad);
        hi0 = Math.max(hi0, x0 + pad, x1 + pad);
        hi1 = Math.max(hi1, y0 + pad, y1 + pad);
        hi2 = Math.max(hi2, z0 + pad, z1 + pad);
        data[dst] = x0;
        data[dst + 1] = y0;
        data[dst + 2] = z0;
        data[dst + 3] = buf[o + 3];
        data[dst + 4] = x1;
        data[dst + 5] = y1;
        data[dst + 6] = z1;
        data[dst + 7] = buf[o + 7];
        data[dst + 8] = buf[o + 8];
        data[dst + 9] = buf[o + 9];
        data[dst + 10] = buf[o + 10];
        data[dst + 11] = buf[o + 11];
        dst += TREE_STRIDE;
      }
      woodRuns.push({ first: woodAt, count: n, lo: [lo0, lo1, lo2], hi: [hi0, hi1, hi2] });
      woodAt += n;
    }

    const lb = leafSec[s];
    if (lb.count) {
      const buf = lb.buf;
      const n = lb.count;
      const sub = sortBagIndices(buf, n);
      let lo0 = Infinity, lo1 = Infinity, lo2 = Infinity;
      let hi0 = -Infinity, hi1 = -Infinity, hi2 = -Infinity;
      let dst = leafBase + leafAt * TREE_STRIDE;
      for (let i = 0; i < n; i++) {
        const o = sub[i] * TREE_STRIDE;
        const x0 = buf[o], y0 = buf[o + 1], z0 = buf[o + 2];
        const pad = buf[o + 3] * 2.2 + 0.3;
        lo0 = Math.min(lo0, x0 - pad);
        lo1 = Math.min(lo1, y0 - pad);
        lo2 = Math.min(lo2, z0 - pad);
        hi0 = Math.max(hi0, x0 + pad);
        hi1 = Math.max(hi1, y0 + pad);
        hi2 = Math.max(hi2, z0 + pad);
        data[dst] = x0;
        data[dst + 1] = y0;
        data[dst + 2] = z0;
        data[dst + 3] = buf[o + 3];
        data[dst + 4] = buf[o + 4];
        data[dst + 5] = buf[o + 5];
        data[dst + 6] = buf[o + 6];
        data[dst + 7] = buf[o + 7];
        data[dst + 8] = buf[o + 8];
        data[dst + 9] = buf[o + 9];
        data[dst + 10] = buf[o + 10];
        data[dst + 11] = buf[o + 11];
        dst += TREE_STRIDE;
      }
      leafRuns.push({ first: leafAt, count: n, lo: [lo0, lo1, lo2], hi: [hi0, hi1, hi2] });
      leafAt += n;
    }

    const sb = shadowSec[s];
    if (sb.count) {
      const buf = sb.buf;
      const n = sb.count;
      let lo0 = Infinity, lo2 = Infinity;
      let hi0 = -Infinity, hi2 = -Infinity;
      let dst = shadowBase + shadowAt * TREE_STRIDE;
      for (let i = 0; i < n; i++) {
        const o = i * TREE_STRIDE;
        const x0 = buf[o], z0 = buf[o + 2];
        const pad = buf[o + 4] * 1.4 + buf[o + 3] + 0.5;
        lo0 = Math.min(lo0, x0 - pad);
        hi0 = Math.max(hi0, x0 + pad);
        lo2 = Math.min(lo2, z0 - pad);
        hi2 = Math.max(hi2, z0 + pad);
        data[dst] = x0;
        data[dst + 1] = buf[o + 1];
        data[dst + 2] = z0;
        data[dst + 3] = buf[o + 3];
        data[dst + 4] = buf[o + 4];
        data[dst + 5] = buf[o + 5];
        data[dst + 6] = buf[o + 6];
        data[dst + 7] = buf[o + 7];
        data[dst + 8] = buf[o + 8];
        data[dst + 9] = buf[o + 9];
        data[dst + 10] = buf[o + 10];
        data[dst + 11] = buf[o + 11];
        dst += TREE_STRIDE;
      }
      shadowRuns.push({ first: shadowAt, count: n, lo: [lo0, -0.2, lo2], hi: [hi0, 0.2, hi2] });
      shadowAt += n;
    }
  }

  return {
    data,
    wood: totalWoods,
    parts: totalWoods + totalLeafs,
    woodRuns,
    leafRuns,
    shadowRuns,
  };
}
