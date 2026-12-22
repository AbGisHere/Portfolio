/**
 * (0.3.2) The meadow's paint: one tileable RGBA texture the ground samples in
 * world space at several scales (mistShader.js meadowPaint), mipmapped so it
 * averages out with distance instead of shimmering. Built once, on the CPU,
 * from a fixed seed (the same meadow every load).
 *
 * - R: soft patches (value noise, a few octaves): fields of light and shade,
 *   and the cloud shadows.
 * - G: tufts: jittered cells, each a soft clump brighter at its heart.
 * - B: brush strokes: short dashes, mostly along the tile's y, light and
 *   dark on a mid-grey, like grass painted stroke by stroke.
 * - A: fine patches (higher octaves): where flowers gather, small variation.
 */

/** Texels a side. */
export const MEADOW_SIZE = 256;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// (0.6.61) The inner loops as small functions of their own: inside one long
// function, run once, the engine kept them in its slow tier (18 ms of the
// noise's 23 on an M4; 79 ms for the whole texture on an iPhone 16).

/** One lattice row smoothed across the tile's columns (float64: the sums
 * come out the same to the bit as worked out per texel). */
function across(rows, o, g, r0, cells, ix, sx) {
  for (let x = 0; x < MEADOW_SIZE; x++) {
    const a = g[r0 + (ix[x] % cells)];
    rows[o + x] = a + (g[r0 + ((ix[x] + 1) % cells)] - a) * sx[x];
  }
}

/** One texel row between two smoothed lattice rows, added on. */
function down(out, o, rows, r0, r1, t, w) {
  for (let x = 0; x < MEADOW_SIZE; x++) {
    const a = rows[r0 + x];
    out[o + x] += (a + (rows[r1 + x] - a) * t) * w;
  }
}

/** One tuft: the squared distance (over its radius) to the nearest heart. */
function stampTuft(near, cx, cy, R) {
  const N = MEADOW_SIZE;
  const x1 = Math.ceil(cx + R);
  const y1 = Math.ceil(cy + R);
  for (let y = Math.floor(cy - R); y <= y1; y++) {
    const row = (((y % N) + N) % N) * N;
    for (let x = Math.floor(cx - R); x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = (dx * dx + dy * dy) / (R * R);
      const i = row + (((x % N) + N) % N);
      if (d2 < near[i]) near[i] = d2;
    }
  }
}

/** One stroke, tapering toward its tip. */
function stampStroke(strokes, x0, y0, dx, dy, len, v) {
  const N = MEADOW_SIZE;
  for (let s = 0; s < len; s += 0.5) {
    const w = 1 - s / len;
    const x = Math.round(x0 + dx * s);
    const y = Math.round(y0 + dy * s);
    const i = (((y % N) + N) % N) * N + (((x % N) + N) % N);
    strokes[i] += (v - strokes[i]) * (0.4 + 0.5 * w);
  }
}

/** Tileable value noise, octaves summed and normalised, as a field of
 * MEADOW_SIZE² values: `list` is [cells a side over the tile, weight]. */
function octaves(list, rand) {
  const N = MEADOW_SIZE;
  const out = new Float32Array(N * N);
  const smooth = v => v * v * (3 - 2 * v);
  let sum = 0;
  for (const [cells, w] of list) {
    sum += w;
    const g = Float32Array.from({ length: cells * cells }, rand);
    const step = cells / N;
    // Per column: the lattice cell and its smoothed fraction.
    const ix = new Int32Array(N);
    const sx = new Float32Array(N);
    for (let x = 0; x < N; x++) {
      const fx = x * step;
      ix[x] = Math.floor(fx);
      sx[x] = smooth(fx - ix[x]);
    }
    const rows = new Float64Array(cells * N);
    for (let r = 0; r < cells; r++) across(rows, r * N, g, r * cells, cells, ix, sx);
    for (let y = 0; y < N; y++) {
      const fy = y * step;
      const iy = Math.floor(fy);
      down(out, y * N, rows, (iy % cells) * N, ((iy + 1) % cells) * N, smooth(fy - iy), w);
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

/** The texels, RGBA8, row-major. */
export function meadowTexels(seed = 7) {
  const N = MEADOW_SIZE;
  const rand = rng(seed);
  const out = new Uint8Array(N * N * 4);
  const coarse = octaves([[4, 1], [8, 0.5], [16, 0.25]], rand);
  const fine = octaves([[16, 1], [32, 0.5], [64, 0.25]], rand);

  // Tufts: 16 cells a side, one clump each at a jittered spot, stamped
  // over its own square (wrapping), the brightest clump kept.
  const C = 16;
  const cell = N / C;
  // (0.6.61) The nearest heart kept, its brightness worked out once a texel,
  // at the end, instead of a power every stamp.
  const near = new Float64Array(N * N).fill(1);
  for (let k = 0; k < C * C; k++) {
    const cx = ((k % C) + rand()) * cell;
    const cy = (Math.floor(k / C) + rand()) * cell;
    const R = cell * 0.85 * (0.55 + 0.45 * rand());
    stampTuft(near, cx, cy, R);
  }
  const tufts = new Float32Array(N * N);
  for (let i = 0; i < tufts.length; i++) if (near[i] < 1) tufts[i] = (1 - Math.sqrt(near[i])) ** 1.4;

  // Strokes: short dashes laid on a mid-grey, wrapping at the edges.
  const strokes = new Float32Array(N * N).fill(0.5);
  for (let k = 0; k < 5200; k++) {
    const x0 = rand() * N;
    const y0 = rand() * N;
    const ang = (rand() - 0.5) * 0.7;
    const len = 5 + rand() * 9;
    const v = rand() < 0.5 ? 0.15 + rand() * 0.2 : 0.7 + rand() * 0.3;
    stampStroke(strokes, x0, y0, Math.sin(ang), Math.cos(ang), len, v);
  }

  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      out[i] = Math.round(coarse[y * N + x] * 255);
      out[i + 1] = Math.round(tufts[y * N + x] * 255);
      out[i + 2] = Math.round(strokes[y * N + x] * 255);
      out[i + 3] = Math.round(fine[y * N + x] * 255);
    }
  return out;
}
