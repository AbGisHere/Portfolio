import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOUSE_RUN, houseRanges, houseRuns, packCurtainMesh, packHouseMesh } from '../components/gradient/gl/houseLights.js';

const rawHouse = (data, lawn = 0) => ({ data, count: data.length / 9, lawn, glass: [], mirrors: [] });
const assertRoundTrip = (source, packed, stride) => {
  const expected = new Uint32Array(source.buffer, source.byteOffset, source.length);
  const vertices = new Uint32Array(packed.vertices.buffer, packed.vertices.byteOffset, packed.vertices.length);
  assert.equal(packed.indices.length * stride, expected.length);
  for (let i = 0; i < packed.indices.length; i++) {
    for (let w = 0; w < stride; w++) {
      assert.equal(vertices[packed.indices[i] * stride + w], expected[i * stride + w], `vertex ${i}, attribute ${w}`);
    }
  }
};

for (const stride of [9, 15]) {
  const pack = data => stride === 9 ? packHouseMesh(rawHouse(data, 3)) : packCurtainMesh({ data, count: data.length / stride });
  test(`${stride}-attribute indexing preserves original order and every attribute bit from a subarray`, () => {
    const backing = new Float32Array(6 * stride + 16);
    new Uint32Array(backing.buffer).fill(0xdeadbeef);
    const data = backing.subarray(8, 8 + 6 * stride);
    const bits = new Uint32Array(data.buffer, data.byteOffset, data.length);
    for (let v = 0; v < 3; v++) for (let w = 0; w < stride; w++) data[v * stride + w] = v * 10 + w / 4;
    bits.set(bits.subarray(0, 3 * stride), 3 * stride);
    // Equal positions but different normal/UV/material/morph data must not merge.
    bits[3 * stride + 3] = 0x80000000;
    bits[4 * stride + 7] = 0x7fc00001;
    bits[5 * stride + 7] = 0x7fc00002;
    const before = new Uint32Array(bits);
    const packed = pack(data);
    assertRoundTrip(data, packed, stride);
    assert.equal(packed.vertexCount, 6);
    assert.deepEqual(bits, before, 'packing does not mutate source');
    assert.equal(new Uint32Array(backing.buffer)[0], 0xdeadbeef, 'source prefix is not read as mesh data');
  });

  test(`${stride}-attribute indexing shares identical tuples without merging signed zero or morph poses`, () => {
    const data = new Float32Array(6 * stride);
    for (let v = 0; v < 3; v++) for (let w = 0; w < stride; w++) data[v * stride + w] = v * 10 + w;
    data.set(data.subarray(0, 3 * stride), 3 * stride);
    const packed = pack(data);
    assert.equal(packed.vertexCount, 3);
    assert.deepEqual([...packed.indices], [0, 1, 2, 0, 1, 2]);
    assertRoundTrip(data, packed, stride);
    new Uint32Array(data.buffer)[3 * stride] = 0x80000000;
    if (stride === 15) data[4 * stride + 14] += 1;
    const distinct = pack(data);
    assert.equal(distinct.vertexCount, stride === 15 ? 5 : 4);
    assertRoundTrip(data, distinct, stride);
  });

  test(`${stride}-attribute indexing grows beyond its initial hash capacity without losing unique vertices`, () => {
    const count = 6000;
    const data = new Float32Array(count * stride);
    for (let v = 0; v < count; v++) {
      data[v * stride] = v;
      data[v * stride + 1] = v % 17;
      data[v * stride + stride - 1] = v / 8;
    }
    const packed = pack(data);
    assert.equal(packed.vertexCount, count);
    assert.equal(packed.indices[count - 1], count - 1);
    assertRoundTrip(data, packed, stride);
  });
}

test('house keeps a lawn prefix and one complete solid range with no reflection or detail exclusions', () => {
  const data = new Float32Array(9 * 9);
  for (let v = 0; v < 9; v++) {
    data[v * 9] = v;
    data[v * 9 + 1] = v % 3;
    data[v * 9 + 2] = -v;
  }
  const raw = rawHouse(data, 3);
  const packed = packHouseMesh(raw);
  assert.equal(packed.indexCount, raw.count);
  assert.equal(packed.lawnChunk.offset, 0);
  assert.equal(packed.lawnChunk.count, 3);
  assert.equal(packed.chunks.length, 1);
  assert.equal(packed.chunks[0].offset, 3 * 4);
  assert.equal(packed.chunks[0].count, 6);
  assert.equal(packed.chunks[0].mirrorSkip, false);
  assert.equal('coarseCount' in packed.chunks[0], false);
  assert.deepEqual(packed.chunks[0].lo, [3, 0, -8]);
  assert.deepEqual(packed.chunks[0].hi, [8, 2, -3]);
  assert.equal(packed.glass, raw.glass);
  assert.equal(packed.mirrors, raw.mirrors);
  assertRoundTrip(data, packed, 9);
});

test('empty meshes and all-lawn meshes have no fabricated solid range', () => {
  const empty = packHouseMesh(rawHouse(new Float32Array(0)));
  assert.equal(empty.vertexCount, 0);
  assert.equal(empty.lawnChunk, null);
  assert.deepEqual(empty.chunks, []);
  const lawn = packHouseMesh(rawHouse(new Float32Array(27), 3));
  assert.equal(lawn.lawnChunk.count, 3);
  assert.deepEqual(lawn.chunks, []);
  assert.equal(packCurtainMesh({ data: new Float32Array(0), count: 0 }).count, 0);
});

test('selected material IDs retain distinct vertices while other materials still share exact tuples', () => {
  const data = new Float32Array(12 * 9);
  for (let v = 0; v < 12; v++) {
    data[v * 9 + 4] = 1;
    data[v * 9 + 6] = v < 6 ? 4.25 : 12.5;
  }
  const raw = rawHouse(data, 3);
  const normal = packHouseMesh(raw);
  assert.equal(normal.vertexCount, 2);
  const packed = packHouseMesh(raw, { uniqueParts: [4] });
  assert.equal(packed.vertexCount, 7);
  assert.deepEqual([...packed.indices], [0, 1, 2, 3, 4, 5, 6, 6, 6, 6, 6, 6]);
  assert.equal(packed.indexCount, 12);
  assert.equal(packed.lawnChunk.count, 3);
  assert.equal(packed.chunks[0].count, 9);
  assertRoundTrip(data, packed, 9);
});

test('material exclusions remain unshared after the hash and source tables grow', () => {
  const count = 6000;
  const data = new Float32Array(count * 9);
  for (let v = 0; v < count; v++) {
    data[v * 9] = v < 3000 ? v : 0;
    data[v * 9 + 6] = v < 3000 ? 12 : 4;
  }
  const packed = packHouseMesh(rawHouse(data), { uniqueParts: [4] });
  assert.equal(packed.vertexCount, count);
  assert.equal(new Set(packed.indices.subarray(3000)).size, 3000);
  assertRoundTrip(data, packed, 9);
});

test('house runs split the solid part in order, each bounding its triangles', () => {
  const tris = HOUSE_RUN / 3 + 2;
  const lawn = 3;
  const data = new Float32Array((lawn + tris * 3) * 9);
  for (let v = 0; v < lawn + tris * 3; v++) {
    data[v * 9] = v;
    data[v * 9 + 1] = v % 5;
    data[v * 9 + 2] = -v;
  }
  const runs = houseRuns(data, lawn, lawn + tris * 3);
  assert.deepEqual([...runs.first], [lawn, lawn + HOUSE_RUN]);
  assert.deepEqual([...runs.count], [HOUSE_RUN, 6]);
  assert.deepEqual([...runs.box.subarray(0, 6)], [lawn, 0, -(lawn + HOUSE_RUN - 1), lawn + HOUSE_RUN - 1, 4, -lawn]);
  assert.deepEqual(packHouseMesh(rawHouse(data, lawn)).runs.first, runs.first);
});

test('house ranges merge neighbouring runs in view and skip the rest', () => {
  const runs = {
    first: Uint32Array.of(3, 13, 23, 33),
    count: Uint32Array.of(10, 10, 10, 4),
    box: Float32Array.of(0, 0, 0, 1, 1, 1, 10, 0, 0, 11, 1, 1, 20, 0, 0, 21, 1, 1, 30, -3, 0, 31, -2, 1),
  };
  assert.deepEqual(houseRanges(runs, () => true), [[3, 34]]);
  assert.deepEqual(houseRanges(runs, () => false), []);
  assert.deepEqual(houseRanges(runs, lo => lo[0] < 5 || lo[0] > 15), [[3, 10], [23, 14]]);
  // Mirrored about y = -1: the last run lies wholly below it and never shows;
  // the rest are tested flipped.
  const flipped = [];
  assert.deepEqual(houseRanges(runs, (lo, hi) => (flipped.push([lo[1], hi[1]]), true), { mirror: -1, pad: 0, rooms: [] }), [[3, 30]]);
  assert.deepEqual(flipped[0], [-3, -2]);
});

test('the reflection skips runs wholly inside a room, as the shader discards them', () => {
  const runs = { first: Uint32Array.of(0, 3), count: Uint32Array.of(3, 3), box: Float32Array.of(1, 1, 1, 2, 2, 2, 1, 1, 1, 5, 2, 2) };
  const rooms = [{ lo: [0, 0, 0], hi: [3, 3, 3], id: 1 }];
  assert.deepEqual(houseRanges(runs, () => true, { mirror: 0, rooms }), [[3, 3]]);
  assert.deepEqual(houseRanges(runs, () => true, { rooms }), [[0, 6]]);
});

test('(0.4.47) shader variants drop only the other materials\' branches', async () => {
  const { HOUSE_FRAGMENT, houseVariant } = await import('../components/gradient/gl/houseShader.js');
  const { HOUSE_VARIANTS } = await import('../components/gradient/gl/houseShape.js');
  // Every material test is written `vPart == <id>`, so the variant sees them all.
  assert.equal(HOUSE_FRAGMENT.match(/vPart\s*[!<>]=?|vPart\s*==(?! \d)/g), null);
  for (const parts of HOUSE_VARIANTS) {
    const left = [...houseVariant(HOUSE_FRAGMENT, parts).matchAll(/vPart == (\d+)/g)].map(m => +m[1]);
    assert.ok(left.length > 0 && left.every(id => parts.includes(id)));
  }
});

test('(0.4.47) runs pick the first variant holding all their materials, and merge only within one', async () => {
  const { runVariant } = await import('../components/gradient/gl/houseLights.js');
  const { HOUSE_PART: P } = await import('../components/gradient/gl/houseShape.js');
  assert.equal(runVariant(new Set([P.leaf])), 1);
  assert.equal(runVariant(new Set([P.leaf, P.bark])), 1);
  // (0.4.51) The fittings' variant holds brass; a mirror is in none.
  assert.equal(runVariant(new Set([P.brass])), 4);
  assert.equal(runVariant(new Set([P.mirror])), -1);
  assert.equal(runVariant(new Set([P.leaf, P.clothes])), -1);
  assert.equal(runVariant(new Set([P.lawn])), -1);
  const runs = { first: Uint32Array.of(0, 3, 6, 9), count: Uint32Array.of(3, 3, 3, 3), box: new Float32Array(24), variant: Int8Array.of(1, 1, -1, 1) };
  assert.deepEqual(houseRanges(runs, () => true, { rooms: [] }), [[0, 6, 1], [6, 3, -1], [9, 3, 1]]);
});

test('(0.6.65) the split: every material in one group, each group its own branches, the same triangles in order', async () => {
  const { HOUSE_PART: P, HOUSE_SPLIT, SPLIT_OF } = await import('../components/gradient/gl/houseShape.js');
  const { groupStretches, materialStretches, splitRanges } = await import('../components/gradient/gl/houseLights.js');
  const { HOUSE_FRAGMENT, houseVariant } = await import('../components/gradient/gl/houseShader.js');
  assert.deepEqual(HOUSE_SPLIT.flat().sort((a, b) => a - b), Object.values(P).sort((a, b) => a - b));
  for (const id of Object.values(P)) assert.ok(HOUSE_SPLIT[SPLIT_OF[id]].includes(id));
  for (const parts of HOUSE_SPLIT) {
    const left = [...houseVariant(HOUSE_FRAGMENT, parts).matchAll(/vPart == (\d+)/g)].map(m => +m[1]);
    assert.ok(left.length > 0 && left.every(id => parts.includes(id)));
  }
  // Triangles by material: lawn (not in the solid part), then these.
  const tris = [P.lawn, P.stone, P.oak, P.art, P.stone, P.leaf, P.bark, P.leaf];
  const data = new Float32Array(tris.length * 3 * 9);
  tris.forEach((id, t) => [0, 1, 2].forEach(v => (data[(t * 3 + v) * 9 + 6] = id + 0.5)));
  const mats = materialStretches(data, 3, tris.length * 3);
  assert.deepEqual([...mats.first], [3, 6, 9, 12, 15, 18, 21]);
  const split = groupStretches(mats);
  assert.deepEqual([...split.first], [3, 9, 12, 15, 24]);
  const g = id => SPLIT_OF[id];
  assert.deepEqual(splitRanges([[3, 21]], split), [3, 6, g(P.stone), 9, 3, g(P.art), 12, 3, g(P.stone), 15, 9, g(P.leaf)]);
  // Cut ranges, one with a gap after it; neighbours of one group join.
  assert.deepEqual(splitRanges([[6, 3], [15, 3, 1], [18, 6, -1]], split), [6, 3, g(P.stone), 15, 9, g(P.leaf)]);
});

test('(0.4.57) packed vertices keep pos/part/st bit-exact, oct16 normals within 1.5e-4, and refuse overflow', async () => {
  const { PACKED_WORDS, PART_SLOTS, packVertices, tableData, unpackVertices, vertexTables } = await import('../components/gradient/gl/houseVertices.js');
  const tables = vertexTables();
  const house = new Float32Array(4 * 9);
  for (let v = 0; v < 4; v++) {
    house[v * 9] = v * 0.37;
    house[v * 9 + 1] = v * 0.37 + 1.1;
    house[v * 9 + 2] = v * 0.37 + 2.2;
    const nx = v - 1.5, ny = 0.7 + v * 0.2, nz = -0.5 + v * 0.3;
    const inv = 1 / Math.hypot(nx, ny, nz);
    house[v * 9 + 3] = nx * inv;
    house[v * 9 + 4] = ny * inv;
    house[v * 9 + 5] = nz * inv;
    house[v * 9 + 6] = v + 0.25;
    house[v * 9 + 7] = v * 0.5 + 7.7;
    house[v * 9 + 8] = v * 0.5 + 8.8;
  }
  new Uint32Array(house.buffer)[9 + 7] = 0x7fc00001;
  house[2 * 9 + 6] = 12.85;
  const curtains = new Float32Array(2 * 15).map((_, i) => i * 0.5 - 3);
  for (let v = 0; v < 2; v++) {
    const inv = 1 / Math.hypot(1, v + 0.5, -0.3);
    curtains[v * 15 + 3] = inv;
    curtains[v * 15 + 4] = (v + 0.5) * inv;
    curtains[v * 15 + 5] = -0.3 * inv;
  }
  const hw = packVertices(house, 9, tables);
  const cw = packVertices(curtains, 15, tables);
  assert.equal(hw.length, 4 * PACKED_WORDS);
  assert.equal(cw.length, 2 * (PACKED_WORDS + 6));
  const data = tableData(tables);
  assert.equal(data.scalars.length, PART_SLOTS + tables.st.size);
  assert.ok(data.normals instanceof Int16Array);
  const check = (got, want, stride) => {
    const gb = new Uint32Array(got.buffer);
    const wb = new Uint32Array(want.buffer);
    for (let i = 0; i < want.length; i += stride) {
      for (const w of [0, 1, 2, 6, 7, 8]) assert.equal(gb[i + w], wb[i + w]);
      for (let w = 9; w < stride; w++) assert.equal(gb[i + w], wb[i + w]);
      for (let w = 3; w < 6; w++) assert.ok(Math.abs(got[i + w] - want[i + w]) < 1.5e-4, `normal diff ${got[i + w]} vs ${want[i + w]}`);
    }
  };
  check(unpackVertices(hw, 9, data), house, 9);
  check(unpackVertices(cw, 15, data), curtains, 15);
  const many = new Float32Array((PART_SLOTS + 1) * 9);
  for (let v = 0; v <= PART_SLOTS; v++) many[v * 9 + 6] = v + 0.5;
  assert.throws(() => packVertices(many, 9, vertexTables()), RangeError);
});
