/**
 * (0.4.48) The house's leaves as instances, as the meadow's trees are
 * drawn: each leaf one shape's template (plantMesh.js `leaf`: its outline
 * and how finely it's cut) and a few numbers of its own, so the house's
 * mesh no longer holds ~15 MB of them vertex by vertex.
 *
 * A leaf from `p` along `dir`, its face toward `up`, is, in its own frame
 * (dir, side, face), at grid point (u, w), v = 2w − 1:
 *
 *   len·(u, 0, 0) + wid·(0, ½·shape(u)·v, 0) + wid·cup·(0, 0, ½·shape(u)·v²)
 *   − len·droop·(0, 0, u²)
 *
 * which is linear in (len, wid, wid·cup, len·droop). So each template
 * vertex holds the four basis vectors, and its neighbours' differences
 * along u and along w (from which meshKit.js `grid` takes the normal),
 * and the vertex shader (houseShader.js HOUSE_LEAF_VERTEX) sums them with
 * the instance's coefficients, turned into the world: the same leaf as
 * before, to float rounding.
 */

import { ball, grid, soft } from './meshKit';
import { HOUSE_VARIANTS } from './houseShape';

// Shared active instance sink (set by houseMesh.js via collectLeaves so
// plantMesh.js and furniture.js both collect repeated meshes into instances).
let activeSink = null;
export const setInstanceSink = s => { activeSink = s; };
export const getInstanceSink = () => activeSink;

/** Template vertex: u, v, h (½ the outline at u), then its grid
 * neighbours' along u (uA, uB, hA, hB) and across (vC, vD): meshKit.js
 * `grid` takes the normal from them. */
export const LEAF_TEMPLATE_STRIDE = 9;
/** Instance: p, dir, side (3 each), len, wid, cup, droop, part (with its variant). */
export const LEAF_INSTANCE_STRIDE = 3 * 3 + 5;

// The outlines (plantMesh.js), by name, so a template is keyed by it.
// (0.6.8) A width under 1e-9 is none: sin(π) is ~1e-16, so a tip meets at
// one point exactly (its triangles left out, meshed or instanced).
const tip = x => (x < 1e-9 ? 0 : x);
export const LEAF_SHAPES = {
  lance: u => tip(Math.pow(Math.sin(Math.PI * u), 0.9) * (1 - 0.25 * u)),
  fiddle: u => {
    const a = Math.sin(Math.PI * Math.pow(u, 0.75));
    return Math.max(0.05, a * (0.75 + 0.35 * u) * (1 - 0.18 * Math.exp(-((u - 0.35) ** 2) / 0.01)));
  },
  oval: u => tip(Math.sin(Math.PI * u)),
};

/**
 * One template: the grid `nu` × `nv` of shape `name`, as meshKit.js `grid`
 * cuts it (each quad's two triangles in its order), indexed. Returns
 * { data: Float32Array (LEAF_TEMPLATE_STRIDE a vertex), indices }.
 */
export function leafTemplate(name, nu, nv) {
  if (name === 'whorl') return rigidTemplate(out => ball(out, [0, 0, 0], 1, 0, nu, nv));
  if (name === 'stem') return stemTemplate(nu);
  if (name === 'lemon') return rigidTemplate(out => {
    soft(out, [0, 0, 0], [0.042, 0.027, 0.027], 0, { e1: 0.65, e2: 0.65, nu: 14, nv: 8 });
    ball(out, [-0.04, 0, 0], 0.004, 0, 6, 4);
    ball(out, [0.04, 0, 0], 0.004, 0, 6, 4);
  });
  if (name === 'pillow') return pillowTemplate(nu, nv);
  const shape = LEAF_SHAPES[name];
  const h = i => 0.5 * shape(i / nu);
  const verts = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const a = Math.min(nu, i + 1);
      const b = Math.max(0, i - 1);
      verts.push(i / nu, (j / nv) * 2 - 1, h(i), a / nu, b / nu, h(a), h(b), (Math.min(nv, j + 1) / nv) * 2 - 1, (Math.max(0, j - 1) / nv) * 2 - 1);
    }
  }
  const id = (i, j) => j * (nu + 1) + i;
  const indices = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      // (0.6.8) Not a triangle whose two corners meet at the tip or the
      // base (no width there): as meshKit.js `quad` leaves out.
      if (h(i + 1) !== 0) indices.push(id(i, j), id(i + 1, j), id(i + 1, j + 1));
      if (h(i) !== 0) indices.push(id(i, j), id(i + 1, j + 1), id(i, j + 1));
    }
  }
  return { data: new Float32Array(verts), indices: new Uint16Array(indices) };
}

/**
 * (0.6.10) A rigid template: meshKit.js triangles made at the origin with
 * radius 1 (x, y, z, normal, part, s, t a vertex), held in the instance's
 * frame (dir = +y, side = +x, face = +z): aLeafAt its point (along dir,
 * side, face), aLeafU.xyz its normal, aLeafV (9, 0) the mark LEAF_GLSL
 * tells it by.
 */
function rigidTemplate(make) {
  const raw = [];
  make(raw);
  // (A pole at sin(π), ~1e-16 off the axis, is a point: as it is once moved
  // to a real centre, where meshKit.js leaves its triangles out.)
  const near = (a, b) => Math.hypot(raw[a] - raw[b], raw[a + 1] - raw[b + 1], raw[a + 2] - raw[b + 2]) < 1e-9;
  const tris = [];
  for (let t = 0; t < raw.length; t += 27) {
    if (near(t, t + 9) || near(t + 9, t + 18) || near(t, t + 18)) continue;
    for (let k = 0; k < 27; k++) tris.push(raw[t + k]);
  }
  // Indexed: each corner shared by the triangles round it (its point and
  // normal the same), so the vertex shader runs once for it.
  const verts = [];
  const seen = new Map();
  const indices = [];
  for (let i = 0; i < tris.length / 9; i++) {
    const v = tris.slice(i * 9, i * 9 + 6);
    const key = v.join(',');
    let k = seen.get(key);
    if (k === undefined) {
      k = verts.length;
      seen.set(key, k);
      verts.push([v[1], v[0], v[2], v[4], v[3], v[5], 0, 9, 0]);
    }
    indices.push(k);
  }
  const data = new Float32Array(verts.length * LEAF_TEMPLATE_STRIDE);
  verts.forEach((v, i) => data.set(v, i * LEAF_TEMPLATE_STRIDE));
  return { data, indices: Uint16Array.from(indices) };
}

/**
 * Scaled-rigid pillow-face template: two sewn faces (sgn = +1 / -1) built at
 * unit half-sizes (hw=hd=hh=1) with aLeafV = (29, sgn) so LEAF_GLSL scales by
 * (hw, hd, hh) + sgn * 0.0015 along face (ax[1]) and inverse-transpose scales
 * the unit normal identically to furniture.js `pillow`.
 */
function pillowTemplate(nu, nv) {
  const smooth01 = x => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };
  const at = (u, w, sgn) => {
    const x = u * (1 - 0.07 * (1 - w * w));
    const z = w * (1 - 0.07 * (1 - u * u));
    const fill = Math.pow(Math.max(0, 1 - u * u), 0.42) * Math.pow(Math.max(0, 1 - w * w), 0.42);
    const edge = Math.max(Math.abs(u), Math.abs(w));
    const crease = 0.12 * Math.sin(Math.atan2(w, u) * 11 + u * 3) * smooth01((edge - 0.45) / 0.5) * (1 - smooth01((edge - 0.97) / 0.03));
    const y = sgn * (fill * (1 + 0.08 * Math.sin(u * 4.1 + w * 2.3)) + crease * fill * 0.6);
    return [x, y, z];
  };
  const verts = [];
  const seen = new Map();
  const indices = [];
  for (const sgn of [1, -1]) {
    const raw = [];
    grid(raw, nu, nv, (a, b) => ({ p: at(a * 2 - 1, b * 2 - 1, sgn), part: 0, s: a, t: b }), [0, sgn, 0]);
    for (let i = 0; i < raw.length / 9; i++) {
      const o = i * 9;
      // Map local (x along dir=ax[0], z along side=ax[2], y along face=ax[1]).
      const v = [raw[o], raw[o + 2], raw[o + 1], raw[o + 3], raw[o + 5], raw[o + 4], 0, 29, sgn];
      const key = `${sgn}|${v[0]},${v[1]},${v[2]},${v[3]},${v[4]},${v[5]}`;
      let k = seen.get(key);
      if (k === undefined) {
        k = verts.length;
        seen.set(key, k);
        verts.push(v);
      }
      indices.push(k);
    }
  }
  const data = new Float32Array(verts.length * LEAF_TEMPLATE_STRIDE);
  verts.forEach((v, i) => data.set(v, i * LEAF_TEMPLATE_STRIDE));
  return { data, indices: Uint16Array.from(indices) };
}

/**
 * The templates every leaf/instanced prop uses: [name, nu, nv] each, in a fixed
 * order (an instance names its template by index).
 */
export const LEAF_TEMPLATES = [
  ...['lance', 'fiddle', 'oval'].flatMap(name => [[name, 6, 4], [name, 3, 2]]),
  ['whorl', 5, 3],
  ['stem', 4, 0],
  ['whorl', 8, 5],
  ['stem', 4, 0],
  ['lemon', 0, 0],
  ['pillow', 26, 26],
];
export const WHORL = 6;
export const STEM = 7;
export const CONE = 8;
export const RUG_STEM = 9;
export const LEMON = 10;
export const PILLOW = 11;

/** meshKit.js `tube`'s profile as [radius·r, y·len, y·r] (r = 1, len = 1). */
function tubeProfile() {
  const prof = [[0, 0, -1]];
  for (let i = 1; i < 4; i++) prof.push([Math.sin((i / 4) * (Math.PI / 2)), 0, -Math.cos((i / 4) * (Math.PI / 2))]);
  prof.push([1, 0, 0], [1, 1, 0]);
  for (let i = 1; i < 4; i++) prof.push([Math.cos((i / 4) * (Math.PI / 2)), 1, Math.sin((i / 4) * (Math.PI / 2))]);
  prof.push([0, 1, 1]);
  return prof;
}

/**
 * (0.6.11) The stretching template: meshKit.js `lathe` of `tubeProfile`,
 * `seg` round. Each vertex: aLeafAt (radius, y by len, y by r), aLeafU
 * (cos φ, −sin φ: in the frame's side and face; the profile's neighbours'
 * difference in radius and y by len), aLeafV (19, that in y by r), so the
 * shader takes lathe's normal from them at the instance's own len and r.
 * Its poles' triangles are left out, as meshKit.js `quad` does.
 */
function stemTemplate(seg) {
  const prof = tubeProfile();
  const last = prof.length - 1;
  const verts = [];
  prof.forEach((p, i) => {
    const q = prof[Math.max(0, i - 1)];
    const r = prof[Math.min(last, i + 1)];
    for (let k = 0; k <= seg; k++) {
      const phi = (k / seg) * Math.PI * 2;
      verts.push([p[0], p[1], p[2], Math.cos(phi), -Math.sin(phi), r[0] - q[0], r[1] - q[1], 19, r[2] - q[2]]);
    }
  });
  const id = (i, k) => i * (seg + 1) + k;
  const indices = [];
  for (let i = 0; i < last; i++) {
    for (let k = 0; k < seg; k++) {
      if (prof[i + 1][0] !== 0) indices.push(id(i, k), id(i + 1, k), id(i + 1, k + 1));
      if (prof[i][0] !== 0) indices.push(id(i, k), id(i + 1, k + 1), id(i, k + 1));
    }
  }
  const data = new Float32Array(verts.length * LEAF_TEMPLATE_STRIDE);
  verts.forEach((v, i) => data.set(v, i * LEAF_TEMPLATE_STRIDE));
  return { data, indices: Uint16Array.from(indices) };
}
export const templateOf = (name, small) => LEAF_TEMPLATES.findIndex(([n, nu]) => n === name && nu === (small ? 3 : 6));

/** Leaves per culling run (by template, in the order they were made). */
export const LEAF_RUN = 256;

/**
 * Collects leaves as instances: `add(template, p, dir, side, len, wid,
 * cup, droop, part)`; `pack()` gives, per template, its instances and
 * runs ({ first, count, box }: instances, not indices) for culling with
 * houseLights.js `houseRanges`.
 */
export function leafSink() {
  const lists = LEAF_TEMPLATES.map(() => []);
  return {
    add(t, p, dir, side, len, wid, cup, droop, part) {
      // Its bounds: all of it within this of `p`.
      const r = t === PILLOW
        ? Math.hypot(len, wid, cup) + Math.abs(droop) + 0.02
        : len * (1 + Math.abs(droop)) + 0.6 * wid * (1 + Math.abs(cup));
      lists[t].push({ v: [...p, ...dir, ...side, len, wid, cup, droop, part], lo: p.map(x => x - r), hi: p.map(x => x + r) });
    },
    pack() {
      const variantFor = list => {
        const parts = new Set();
        for (const l of list) parts.add(Math.floor(l.v[13] + 0.001));
        for (let vi = 1; vi < HOUSE_VARIANTS.length; vi++) {
          const allow = HOUSE_VARIANTS[vi];
          let ok = true;
          for (const id of parts) if (!allow.includes(id)) { ok = false; break; }
          if (ok) return vi;
        }
        return -1;
      };
      return lists.map((list, t) => {
        const data = new Float32Array(list.length * LEAF_INSTANCE_STRIDE);
        list.forEach((l, i) => data.set(l.v, i * LEAF_INSTANCE_STRIDE));
        const n = Math.ceil(list.length / LEAF_RUN);
        const first = new Uint32Array(n);
        const count = new Uint32Array(n);
        const box = new Float32Array(n * 6);
        for (let r = 0; r < n; r++) {
          const a = r * LEAF_RUN;
          const b = Math.min(list.length, a + LEAF_RUN);
          first[r] = a;
          count[r] = b - a;
          const o = r * 6;
          box.set([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], o);
          for (let i = a; i < b; i++) {
            for (let k = 0; k < 3; k++) {
              box[o + k] = Math.min(box[o + k], list[i].lo[k]);
              box[o + 3 + k] = Math.max(box[o + 3 + k], list[i].hi[k]);
            }
          }
        }
        return { template: t, variant: list.length ? variantFor(list) : -1, count: list.length, data, runs: { first, count, box } };
      }).filter(l => l.count > 0);
    },
  };
}

/**
 * The leaf path of houseShader.js HOUSE_VERTEX and houseShadow.js
 * SHADOW_VERTEX (uLeaf on, a template and an instance bound): the vertex
 * plantMesh.js `leaf` made, and meshKit.js `grid`'s normal for it.
 */
export const LEAF_GLSL = `
layout(location = 6) in vec3 aLeafP;
layout(location = 7) in vec3 aLeafDir;
layout(location = 8) in vec3 aLeafSide;
layout(location = 9) in vec4 aLeafShape;   // len, wid, cup, droop
layout(location = 10) in float aLeafPart;
layout(location = 11) in vec3 aLeafAt;     // u, v, h
layout(location = 12) in vec4 aLeafU;      // uA, uB, hA, hB
layout(location = 13) in vec2 aLeafV;      // vC, vD
uniform float uLeaf;
vec3 leafFace() { return normalize(cross(aLeafSide, aLeafDir)); }
// (0.6.10) A rigid template (leafInstances.js rigidTemplate): scaled by len.
bool leafRigid() { return aLeafV.x > 4.0 && aLeafV.x < 14.0; }
// (0.6.11) A stretching one (stemTemplate): a tube, len long and wid round.
bool leafStem() { return aLeafV.x > 14.0 && aLeafV.x < 24.0; }
// Scaled-rigid template (pillow faces): 3-axis scale (len, wid, cup) + face seam offset droop * aLeafV.y.
bool leafScaled() { return aLeafV.x > 24.0; }
vec3 stemRad(vec3 face) { return aLeafSide * aLeafU.x + face * aLeafU.y; }
vec3 leafPos(vec3 face) {
  if (leafScaled()) return aLeafP + aLeafDir * (aLeafShape.x * aLeafAt.x) + aLeafSide * (aLeafShape.y * aLeafAt.y) + face * (aLeafShape.z * aLeafAt.z + aLeafV.y * aLeafShape.w);
  if (leafStem()) return aLeafP + stemRad(face) * (aLeafShape.y * aLeafAt.x) + aLeafDir * (aLeafShape.x * aLeafAt.y + aLeafShape.y * aLeafAt.z);
  if (leafRigid()) return aLeafP + aLeafDir * (aLeafShape.x * aLeafAt.x) + aLeafSide * (aLeafShape.x * aLeafAt.y) + face * (aLeafShape.x * aLeafAt.z);
  float u = aLeafAt.x, v = aLeafAt.y;
  float len = aLeafShape.x, half_ = aLeafShape.y * aLeafAt.z;
  vec3 q = aLeafP + aLeafDir * (len * u);
  q += aLeafSide * (half_ * v);
  return q + face * (aLeafShape.z * half_ * v * v - aLeafShape.w * len * u * u);
}
vec3 leafNorm(vec3 face) {
  if (leafScaled()) return normalize(aLeafDir * (aLeafU.x / aLeafShape.x) + aLeafSide * (aLeafU.y / aLeafShape.y) + face * (aLeafU.z / aLeafShape.z));
  if (leafRigid()) return normalize(mat3(aLeafDir, aLeafSide, face) * aLeafU.xyz);
  if (leafStem()) {
    // meshKit.js lathe: the profile's tangent t, the normal (t.y, −t.x).
    vec2 t = vec2(aLeafShape.y * aLeafU.z, aLeafShape.x * aLeafU.w + aLeafShape.y * aLeafV.y);
    float l = length(t);
    if (l == 0.0) l = 1.0;
    return normalize(stemRad(face) * (t.y / l) - aLeafDir * (t.x / l));
  }
  float u = aLeafAt.x, v = aLeafAt.y, h = aLeafAt.z;
  float len = aLeafShape.x, wid = aLeafShape.y, cup = aLeafShape.z, droop = aLeafShape.w;
  // Its neighbours' differences, in its own frame (dir, side, face).
  float dh = aLeafU.z - aLeafU.w;
  vec3 du = vec3(len * (aLeafU.x - aLeafU.y), wid * dh * v, cup * wid * dh * v * v - droop * len * (aLeafU.x * aLeafU.x - aLeafU.y * aLeafU.y));
  float hw = wid * h;
  vec3 dw = vec3(0.0, hw * (aLeafV.x - aLeafV.y), cup * hw * (aLeafV.x * aLeafV.x - aLeafV.y * aLeafV.y));
  mat3 frame = mat3(aLeafDir, aLeafSide, face);
  vec3 raw = cross(frame * dw, frame * du);
  vec3 N = length(raw) > 1e-14 ? normalize(raw) : face;
  return dot(N, face) < 0.0 ? -N : N;
}
`;
