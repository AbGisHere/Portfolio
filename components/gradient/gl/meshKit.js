/**
 * (0.3.12) The primitives the desk's things are built from in code: turned
 * (lathed) profiles, rods, tubes swept along a path, boxes and surfaces
 * from a function. Shared by the lamp (lampShader.js) and the things on
 * the desk (propsShader.js).
 *
 * Every vertex is `KIT_STRIDE` floats: position (3), normal (3), the part
 * (which material), and two coordinates on the part (`s`, `t`: what each
 * primitive says), all pushed flat onto `out`, three vertices a triangle.
 */
export const KIT_STRIDE = 9;

export const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k);
export const scale = (a, k) => a.map(x => x * k);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = v => {
  const l = Math.hypot(...v);
  return v.map(x => x / l);
};
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** (0.6.8) Two triangles of a quad, a–b–c and a–c–d (`flip`: a–b–c and
 * a–d–b, `soft`'s inside), leaving out any with two corners at one point
 * (a lathe's or a surface's pole): it draws nothing. */
const samePos = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
const tri = (out, a, b, c) => {
  if (samePos(a, b) || samePos(b, c) || samePos(a, c)) return;
  // (0.6.10) Pushed one by one: a spread of 27 numbers was the build's cost.
  for (let i = 0; i < a.length; i++) out.push(a[i]);
  for (let i = 0; i < b.length; i++) out.push(b[i]);
  for (let i = 0; i < c.length; i++) out.push(c[i]);
};
/** (0.6.10) `vert(i, j)` worked out once per (i, j), `cols` j's a row. */
const once = (vert, cols) => {
  const seen = new Map();
  return (i, j) => {
    const key = i * cols + j;
    let v = seen.get(key);
    if (v === undefined) seen.set(key, (v = vert(i, j)));
    return v;
  };
};
function quad(out, a, b, c, d, flip = false) {
  if (flip) {
    tri(out, a, b, c);
    tri(out, a, d, b);
  } else {
    tri(out, a, b, c);
    tri(out, a, c, d);
  }
}

/**
 * (0.6.11) `out` as float32, as the GPU gets it, without the triangles whose
 * corners meet there (apart in float64, a hair's width: they draw nothing).
 */
export function float32Mesh(out, stride = KIT_STRIDE) {
  const f = new Float32Array(out);
  const T = 3 * stride;
  const at = (o, p) => f[o] === f[p] && f[o + 1] === f[p + 1] && f[o + 2] === f[p + 2];
  const kept = new Float32Array(f.length);
  let n = 0;
  for (let o = 0; o < f.length; o += T) {
    if (at(o, o + stride) || at(o + stride, o + 2 * stride) || at(o, o + 2 * stride)) continue;
    kept.set(f.subarray(o, o + T), n);
    n += T;
  }
  return n === f.length ? f : kept.slice(0, n);
}

/** Two unit vectors square to `a` and to each other. */
export function basis(a) {
  const t = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const e1 = unit(cross(a, t));
  return [e1, cross(a, e1)];
}

/**
 * A profile turned about an axis from `o` along `a`: `prof` is [r, y] pairs
 * (y along the axis), its outside to the left as it runs (so outward when it
 * climbs, up when it runs in). Smooth normals, `seg` round. `s`: y; `t`:
 * the turn (0 … 1).
 */
export function lathe(out, o, a, prof, part, seg = 28) {
  const [e1, e2] = basis(a);
  const n = prof.map((p, i) => {
    const q = prof[Math.max(0, i - 1)];
    const r = prof[Math.min(prof.length - 1, i + 1)];
    const t = [r[0] - q[0], r[1] - q[1]];
    const l = Math.hypot(...t) || 1;
    return [t[1] / l, -t[0] / l];
  });
  // (0.6.11) The ring's directions once (each k), and no small arrays a
  // vertex: the same sums in the same order (add, scale), so the same bits.
  const ring = Array.from({ length: seg + 1 }, (_, k) => {
    const phi = (k / seg) * Math.PI * 2;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    return [e1[0] * c + e2[0] * s, e1[1] * c + e2[1] * s, e1[2] * c + e2[2] * s];
  });
  const vert = (i, k) => {
    const e = ring[k];
    const [r, y] = prof[i];
    const [n0, n1] = n[i];
    return [
      o[0] + e[0] * r + a[0] * y, o[1] + e[1] * r + a[1] * y, o[2] + e[2] * r + a[2] * y,
      e[0] * n0 + a[0] * n1, e[1] * n0 + a[1] * n1, e[2] * n0 + a[2] * n1,
      part, y, k / seg,
    ];
  };
  // (0.6.10) Each vertex worked out once, not once per quad round it.
  const V = prof.map((_, i) => Array.from({ length: seg + 1 }, (__, k) => vert(i, k)));
  for (let i = 0; i + 1 < prof.length; i++) {
    for (let k = 0; k < seg; k++) quad(out, V[i][k], V[i + 1][k], V[i + 1][k + 1], V[i][k + 1]);
  }
}

/** A rod from p to q, capped round. `s`: along it, from p. */
export function tube(out, p, q, r, part, seg = 12) {
  const d = add(q, p, -1);
  const len = Math.hypot(...d);
  const prof = [[0, -r]];
  for (let i = 1; i < 4; i++) prof.push([r * Math.sin((i / 4) * (Math.PI / 2)), -r * Math.cos((i / 4) * (Math.PI / 2))]);
  prof.push([r, 0], [r, len]);
  for (let i = 1; i < 4; i++) prof.push([r * Math.cos((i / 4) * (Math.PI / 2)), len + r * Math.sin((i / 4) * (Math.PI / 2))]);
  prof.push([0, len + r]);
  lathe(out, p, unit(d), prof, part, seg);
}

/**
 * A round tube of radius `r` swept along `path` (points), open (its ends
 * capped by a ball) or `closed` (a loop). `s`: the distance along it.
 * The cross-section's frame is carried along (parallel transport), so it
 * never twists.
 */
export function sweep(out, path, r, part, { closed = false, seg = 10 } = {}) {
  const n = path.length;
  const at = i => path[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  const tan = path.map((_, i) => unit(add(at(i + 1), at(i - 1), -1)));
  let [e1] = basis(tan[0]);
  const frames = tan.map(t => {
    e1 = unit(add(e1, t, -dot(e1, t)));
    return [e1, cross(t, e1)];
  });
  let s = 0;
  const along = path.map((p, i) => (i ? (s += Math.hypot(...add(p, path[i - 1], -1))) : 0));
  const vert = (i, k) => {
    const phi = (k / seg) * Math.PI * 2;
    const [a, b] = frames[i % n];
    const e = add(scale(a, Math.cos(phi)), b, Math.sin(phi));
    return [...add(path[i % n], e, r), ...e, part, along[i % n], k / seg];
  };
  const last = closed ? n : n - 1;
  const V = once(vert, seg + 1);
  for (let i = 0; i < last; i++) {
    for (let k = 0; k < seg; k++) {
      const v00 = V(i, k);
      const v01 = V(i, k + 1);
      const v10 = V(i + 1, k);
      const v11 = V(i + 1, k + 1);
      quad(out, v00, v10, v11, v01);
    }
  }
  if (!closed) {
    for (const i of [0, n - 1]) ball(out, path[i], r, part, Math.max(6, seg));
  }
}

/** A small ball (a rod's or a tube's end), `seg` round and `rings` from pole to pole. */
export function ball(out, c, r, part, seg = 10, rings = 6) {
  const prof = [];
  for (let i = 0; i <= rings; i++) {
    const t = (i / rings) * Math.PI;
    prof.push([r * Math.sin(t), -r * Math.cos(t)]);
  }
  lathe(out, c, [0, 1, 0], prof, part, seg);
}

/**
 * A surface from `f(u, v)` (each 0 … 1) → `{ p, part, s, t }`, `nu` × `nv`
 * quads, its normals from its own slopes, turned toward `up` (a hint: which
 * side is its face).
 */
export function grid(out, nu, nv, f, up = [0, 1, 0]) {
  const at = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) at.push(f(i / nu, j / nv));
  const P = (i, j) => at[j * (nu + 1) + i];
  const vert = (i, j) => {
    const a = P(Math.min(nu, i + 1), j).p;
    const b = P(Math.max(0, i - 1), j).p;
    const c = P(i, Math.min(nv, j + 1)).p;
    const d = P(i, Math.max(0, j - 1)).p;
    // (Where a side shrinks to a point, as a disc's middle, its hint.)
    const raw = cross(add(c, d, -1), add(a, b, -1));
    let N = Math.hypot(...raw) > 1e-14 ? unit(raw) : unit(up);
    if (dot(N, up) < 0) N = scale(N, -1);
    const q = P(i, j);
    return [...q.p, ...N, q.part, q.s, q.t];
  };
  const V = once((j, i) => vert(i, j), nu + 1);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const v00 = V(j, i);
      const v10 = V(j, i + 1);
      const v01 = V(j + 1, i);
      const v11 = V(j + 1, i + 1);
      quad(out, v00, v10, v11, v01);
    }
  }
}

/** A box from `lo` to `hi` (axis-aligned in its own frame), flat faces.
 * `s`, `t`: the face's own coordinates (metres: x, z on the top and
 * bottom; along it and up on the sides). */
export function box(out, lo, hi, part, { top = part, bottom = true } = {}) {
  const [x0, y0, z0] = lo;
  const [x1, y1, z1] = hi;
  const quad = (a, b, c, d, N, pt, st) => {
    const v = (p, k) => [...p, ...N, pt, ...st[k]];
    out.push(...v(a, 0), ...v(b, 1), ...v(c, 2), ...v(a, 0), ...v(c, 2), ...v(d, 3));
  };
  quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], top, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  if (bottom) quad([x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [0, -1, 0], part, [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]);
  quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], part, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [0, 0, 1], part, [[x1, y0], [x0, y0], [x0, y1], [x1, y1]]);
  quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [-1, 0, 0], part, [[z1, y0], [z0, y0], [z0, y1], [z1, y1]]);
  quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], part, [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]);
}

/**
 * Places what was pushed from float `from` on: turned `yaw` about the
 * vertical (radians, x toward −z) and moved to `at`.
 */
export function place(out, from, at, yaw = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (let i = from; i < out.length; i += KIT_STRIDE) {
    const x = out[i], y = out[i + 1], z = out[i + 2];
    const nx = out[i + 3], ny = out[i + 4], nz = out[i + 5];
    out[i] = at[0] + c * x + s * z;
    out[i + 1] = at[1] + y;
    out[i + 2] = at[2] - s * x + c * z;
    out[i + 3] = c * nx + s * nz;
    out[i + 4] = ny;
    out[i + 5] = -s * nx + c * nz;
  }
}

/**
 * (0.4.2) A soft solid: a superellipsoid round `c` with half-sizes `half`
 * along the axes `ax` (three unit vectors), `e1` how square it is up its
 * own y (0.1 nearly a box, 1 round), `e2` round it (in x and z). `pinch`
 * thins it toward its corners, as a stuffed cushion or a pillow sits.
 * Outward smooth normals (inward, `inside`: its hollow seen from within);
 * `lower`: only its lower half, open at the top (a bowl);
 * `s`, `t` round and up it (0 … 1).
 */
export function soft(out, c, half, part, { e1 = 0.3, e2 = 0.2, pinch = 0, ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], nu = 28, nv = 14, inside = false, lower = false } = {}) {
  const sp = (x, e) => Math.sign(x) * Math.abs(x) ** e;
  const pts = [];
  for (let j = 0; j <= nv; j++) {
    const phi = -Math.PI / 2 + ((lower ? Math.PI / 2 : Math.PI) * j) / nv;
    for (let i = 0; i <= nu; i++) {
      const th = -Math.PI + (2 * Math.PI * i) / nu;
      const cp = sp(Math.cos(phi), e1);
      let x = half[0] * cp * sp(Math.cos(th), e2);
      let z = half[2] * cp * sp(Math.sin(th), e2);
      let y = half[1] * sp(Math.sin(phi), e1);
      if (pinch) y *= 1 - pinch * Math.abs(Math.cos(th) * Math.sin(th)) * 2 * cp ** 4;
      pts.push(add(add(add(c, ax[0], x), ax[1], y), ax[2], z));
    }
  }
  const P = (i, j) => pts[Math.max(0, Math.min(nv, j)) * (nu + 1) + ((i + nu) % nu)];
  const vert = (i, j) => {
    const q = P(i, j);
    let N = cross(add(P(i, j + 1), P(i, j - 1), -1), add(P(i + 1, j), P(i - 1, j), -1));
    if (Math.hypot(...N) < 1e-12) N = add(q, c, -1);
    N = unit(N);
    if ((dot(N, add(q, c, -1)) < 0) !== inside) N = scale(N, -1);
    return [...q, ...N, part, i / nu, j / nv];
  };
  const V = once((j, i) => vert(i, j), nu + 1);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = V(j, i);
      const b = V(j, i + 1);
      const d = V(j + 1, i);
      const e = V(j + 1, i + 1);
      if (inside) quad(out, a, e, b, d, true);
      else quad(out, a, b, e, d);
    }
  }
}

/** The axes of a frame turned `pitch` back about x (radians), then `yaw`
 * about the vertical: for `soft`'s `ax`. */
export function axes(pitch = 0, yaw = 0) {
  const [cp, spt] = [Math.cos(pitch), Math.sin(pitch)];
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const turn = v => [cy * v[0] + sy * v[2], v[1], -sy * v[0] + cy * v[2]];
  return [turn([1, 0, 0]), turn([0, cp, -spt]), turn([0, spt, cp])];
}

/**
 * (0.4.2) A box round `c`, half-sizes `half` along the axes `ax` (as
 * `soft`'s), flat faces. `s`, `t`: the face's own coordinates (metres).
 */
export function obox(out, c, half, part, ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
  const at = (i, j, k) => add(add(add(c, ax[0], half[0] * i), ax[1], half[1] * j), ax[2], half[2] * k);
  const faces = [
    [0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1],
  ];
  for (const [a, sg] of faces) {
    const [b, d] = [(a + 1) % 3, (a + 2) % 3];
    const corner = (u, w) => {
      const idx = [0, 0, 0];
      idx[a] = sg;
      idx[b] = u;
      idx[d] = w;
      return at(...idx);
    };
    const N = scale(ax[a], sg);
    const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const st = [[-half[b], -half[d]], [half[b], -half[d]], [half[b], half[d]], [-half[b], half[d]]];
    const order = sg > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const i of order) out.push(...q[i], ...N, part, ...st[i]);
  }
}

/**
 * (0.4.18) A bar pull from `a` to `b` (on a front, world metres), standing
 * `off` out along `n` (the front's normal): a round bar with rounded ends
 * on two posts, each post seated on a small foot on the front.
 */
export function barPull(out, a, b, n, part, { r = 0.0065, off = 0.032 } = {}) {
  const along = add(b, a, -1);
  const len = Math.hypot(...along);
  const d = scale(along, 1 / len);
  const inset = Math.min(0.025, len * 0.12);
  const [p, q] = [add(a, d, inset), add(b, d, -inset)];
  const A = add(a, n, off);
  const Bq = add(b, n, off);
  tube(out, A, Bq, r, part, 12);
  ball(out, A, r, part, 10, 5);
  ball(out, Bq, r, part, 10, 5);
  for (const c of [p, q]) {
    lathe(out, c, n, [[0, 0.004], [r * 1.5, 0.004], [r * 1.6, 0.002], [r * 1.5, 0], [r * 0.8, 0], [r * 0.75, off]], part, 12);
  }
}

/**
 * (0.4.18) A lever handle on a rose at `c` (on the leaf's face), standing
 * out along `n`, its lever reaching `len` along `dir` (toward the hinge):
 * a round rose, a neck out from it, the lever turning off the neck in a
 * soft bend and narrowing a little to a rounded end.
 */
export function lever(out, c, n, dir, part, { len = 0.13 } = {}) {
  lathe(out, c, n, [[0, 0.009], [0.022, 0.009], [0.026, 0.006], [0.027, 0.002], [0.026, 0]], part, 20);
  const neck = add(c, n, 0.055);
  tube(out, add(c, n, 0.008), neck, 0.009, part, 12);
  const path = [];
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    const bend = Math.min(1, t * 3);
    path.push(add(add(c, n, 0.055 - 0.006 * t * t), dir, len * t * (0.25 + 0.75 * bend) + 0.006 * (1 - bend)));
  }
  sweep(out, path, 0.0095, part, { seg: 12 });
  ball(out, neck, 0.0095, part, 12, 6);
  ball(out, path[6], 0.0095, part, 12, 6);
}
