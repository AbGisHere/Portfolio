/**
 * (0.4.30, 0.4.40) Shader-free house light data tables, room bounds, lightmap
 * atlas bounds, and underwater pool-tile index filter. Kept separate from
 * houseShader.js so houseWorker.js never pulls GLSL shader strings,
 * laptopShader.js, deskShader.js, or mirrorProbe.js into the worker chunk.
 */

import { FLOOR, HOUSE_PART, PLAN, POOL, STOREY, TERRACE, WALL } from './houseShape';
import { LIGHTS, LIGHT_RANGE, lightCellGrid, lightCells, ROOM_CONSTANT_FILLS, ROOM_GLOW_DAY, ROOM_GLOW_TONE, STRIPS, STRIP_RANGE, ZONE_BOXES } from './houseLights';
import { PACKED_WORDS } from './houseVertices';

const G = PLAN.ground;
const U = PLAN.upper;
const top = FLOOR + STOREY - 0.35;
const utop = TERRACE + STOREY - 0.35;

// The rooms' insides (lo, hi), and their front openings (x0, x1, y0, y1, z).
export const ROOMS = [
  [[G.x[0] + WALL, FLOOR, G.z[0] + WALL], [G.x[1] - WALL, top, G.z[1] - WALL], [-7.4, 4.6, FLOOR, top, G.z[1]]],
  [[U.x[0] + WALL, TERRACE, U.z[0] + WALL], [U.x[1] - WALL, utop, U.z[1] - WALL], [-7.2, 2.6, TERRACE, utop, U.z[1]]],
];

// (0.4.28) The rooms that look out through the front glass (their lamps'
// light goes out there too).
const FRONT_ZONES = [...new Set(ZONE_BOXES.filter(z => z.light === 1).map(z => z.id))];

// (0.4.35) Only front-room lamps whose radius actually penetrates the glass plane.
export const FRONT_LAMPS = (() => {
  const list = [];
  for (const z of FRONT_ZONES) {
    const [start, end] = LIGHT_RANGE[z] || [0, 0];
    for (let i = start; i < end; i++) {
      const l = LIGHTS[i];
      const up = l.p[1] > TERRACE;
      const glassZ = up ? ROOMS[1][2][4] : ROOMS[0][2][4];
      if (l.p[2] + l.r > glassZ) list.push(i);
    }
  }
  return list;
})();

export const FRONT_LAMPS_MAX_Z = FRONT_LAMPS.length
  ? Math.max(...FRONT_LAMPS.map(i => LIGHTS[i].p[2] + LIGHTS[i].r))
  : -100;

export const OUTDOOR_STRIPS_MAX_Z = (() => {
  const [start, end] = STRIP_RANGE[0] || [0, 0];
  let maxZ = -100;
  for (let i = start; i < end; i++) {
    const s = STRIPS[i];
    maxZ = Math.max(maxZ, s.a[2] + s.r, s.b[2] + s.r);
  }
  return maxZ;
})();

/** (0.4.45) Bounds and atlas layout for the on-device baked lightmap (houseLightmap.js). */
export const LIGHTMAP_BOUNDS = {
  size: [1024, 1024],
  lawn: { x0: -29.0, x1: 25.5, z0: -79.5, z1: -40.5, h: 896 },
  roof: { x0: -9.0, x1: 9.0, z0: -80.0, z1: -68.5, y: TERRACE + STOREY + 0.06, px: [2, 898, 124, 124] },
};

// (0.4.40) The light cells' grid (houseLights.js lightCellGrid), and where
// their heads and lists start in the lights' data.
export const CELLS = lightCellGrid();
export const CELL_COUNT = CELLS.n[0] * CELLS.n[1] * CELLS.n[2];
export const LD_WIDTH = 1024;
export const CELL_ROW = 17;
export const LIST_ROW = CELL_ROW + Math.ceil(CELL_COUNT / LD_WIDTH);

/** (0.4.30) The lights' data as the house shader reads it (uLightData): an
 * RGBA32F texture, a row per array, a texel per light, strip or room.
 * (0.4.40) Then the light cells' heads and lists, LD_WIDTH to a row; built
 * when first asked for, with the house. */
let lightData = null;
export function houseLightData() {
  if (lightData) return lightData;
  const zones = LIGHT_RANGE.length;
  const width = LD_WIDTH;
  if (Math.max(LIGHTS.length, STRIPS.length, zones, ROOM_GLOW_TONE.length) > width) throw new RangeError('More lights than a row');
  const front = new Set(FRONT_LAMPS);
  const rows = [
    LIGHTS.map(l => [...l.p, l.r]),
    LIGHTS.map(l => [l.k, l.kind, l.zone, l.day]),
    LIGHTS.map(l => [l.night, l.cat, l.cone ?? 0, l.glow]),
    LIGHTS.map((l, i) => [...(l.dir ?? [0, -1, 0]), front.has(i) ? 1 : 0]),
    LIGHTS.map(l => [...l.tone, 0]),
    STRIPS.map(s => [...s.a, s.fill]),
    STRIPS.map(s => [...s.b, 0]),
    STRIPS.map(s => { const l = Math.hypot(...s.d); return [...s.d.map(x => x / l), s.spread]; }),
    STRIPS.map(s => [s.r, s.k, s.zone, s.fall]),
    STRIPS.map(s => [s.day, s.night, s.cat, s.glow]),
    STRIPS.map(s => [...s.tone, 0]),
    LIGHT_RANGE.map((r, z) => [...r, ...STRIP_RANGE[z]]),
    ROOM_GLOW_TONE.map((t, z) => [...t, ROOM_GLOW_DAY[z]]),
    ROOM_CONSTANT_FILLS.map(f => [...f.day, 0]),
    ROOM_CONSTANT_FILLS.map(f => [...f.cats[0], 0]),
    ROOM_CONSTANT_FILLS.map(f => [...f.cats[1], 0]),
    ROOM_CONSTANT_FILLS.map(f => [...f.cats[2], 0]),
  ];
  if (rows.length !== CELL_ROW) throw new RangeError('The cells start after the rows');
  const { heads, list } = lightCells();
  const height = LIST_ROW + Math.ceil(list.length / 4 / width);
  const data = new Float32Array(width * height * 4);
  rows.forEach((row, y) => row.forEach((t, x) => data.set(t.map(Number), (y * width + x) * 4)));
  data.set(heads, CELL_ROW * width * 4);
  data.set(list, LIST_ROW * width * 4);
  lightData = { width, height, data };
  return lightData;
}

/** (0.6.7) The lights' data as the house worker worked it out (the same
 * texture, ~50 ms of the main thread spared); null clears it. */
export function setHouseLightData(d) {
  lightData = d && d.data instanceof Float32Array && d.width > 0 && d.height > 0 ? d : null;
}

/** Filter the ~92 underwater pool-tile triangles so houseProgram() never
 * scans 1.55M indices synchronously on the main thread (and house-prebuild
 * packs them directly into house.bin.gz so the worker skips scanning too). */
export function buildUnderIndices(hm) {
  if (!hm?.vertices || !hm?.indices || !hm?.tables?.scalars) return null;
  const vf = new Float32Array(hm.vertices.buffer, hm.vertices.byteOffset, hm.vertices.length);
  const scalars = hm.tables.scalars;
  const idx = hm.indices;
  const pyMax = POOL.at[1] + 0.02;
  const tileId = HOUSE_PART.tile;
  const out = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const pIdx = hm.vertices[a * PACKED_WORDS + 3] >>> 20;
    if (Math.floor(scalars[pIdx] + 0.001) !== tileId) continue;
    const ya = vf[a * PACKED_WORDS + 1], yb = vf[b * PACKED_WORDS + 1], yc = vf[c * PACKED_WORDS + 1];
    if (ya < pyMax || yb < pyMax || yc < pyMax) out.push(a, b, c);
  }
  return out.length ? new Uint32Array(out) : null;
}
