// (0.4.56) The prebuilt house decodes to the same meshes, byte for byte.
// (0.4.57) And its packed vertices unpack to the float ones, bit for bit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { houseLayout } from '../components/gradient/gl/houseMesh.js';
import { curtainMesh } from '../components/gradient/gl/houseRooms.js';
import { CURTAIN_STRIDE, HOUSE_STRIDE, packCurtainMesh, packHouseMesh, tagLampFittings } from '../components/gradient/gl/houseLights.js';
import { packMeshes } from '../components/gradient/gl/houseBuild.js';
import { PACKED_WORDS, unpackVertices } from '../components/gradient/gl/houseVertices.js';
import { encodeHouse, decodeHouse, decodeHouseStream } from '../components/gradient/gl/houseBlob.js';

// buildHouse(), with the float vertices kept to compare.
const raw = houseLayout();
tagLampFittings(raw.data);
const floats = { house: packHouseMesh(raw), curtains: packCurtainMesh(curtainMesh()) };
const before = { house: floats.house.vertices, curtains: floats.curtains.vertices };
const a = packMeshes({ house: { ...floats.house }, curtains: { ...floats.curtains } });

const bytes = v => Buffer.from(v.buffer, v.byteOffset, v.byteLength);

test('the house packs to 20 bytes a vertex with bit-exact pos/part/st and oct16 normals', () => {
  assert.equal(a.house.vertices.length, (before.house.length / HOUSE_STRIDE) * PACKED_WORDS);
  const check = (got, want, stride) => {
    const gb = new Uint32Array(got.buffer, got.byteOffset, got.length);
    const wb = new Uint32Array(want.buffer, want.byteOffset, want.length);
    let maxErr = 0;
    for (let i = 0; i < want.length; i += stride) {
      for (const w of [0, 1, 2, 6, 7, 8]) assert.equal(gb[i + w], wb[i + w]);
      for (let w = 9; w < stride; w++) assert.equal(gb[i + w], wb[i + w]);
      const len = Math.hypot(want[i + 3], want[i + 4], want[i + 5]);
      if (len > 1e-6) {
        for (let w = 0; w < 3; w++) maxErr = Math.max(maxErr, Math.abs(got[i + 3 + w] - want[i + 3 + w] / len));
      }
    }
    assert.ok(maxErr < 1.5e-4, `max oct16 normal error ${maxErr}`);
  };
  check(unpackVertices(a.house.vertices, HOUSE_STRIDE, a.house.tables), before.house, HOUSE_STRIDE);
  check(unpackVertices(a.curtains.vertices, CURTAIN_STRIDE, a.house.tables), before.curtains, CURTAIN_STRIDE);
});

test('houseBlob round-trips the built house exactly', () => {
  const blob = encodeHouse(a);
  const b = decodeHouse(blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength));
  const same = (x, y, path) => {
    if (ArrayBuffer.isView(x)) {
      assert.equal(y.constructor, x.constructor, path);
      assert.ok(bytes(x).equals(bytes(y)), path);
    } else if (x && typeof x === 'object') {
      assert.deepEqual(Object.keys(y).sort(), Object.keys(x).sort(), path);
      for (const k of Object.keys(x)) same(x[k], y[k], `${path}.${k}`);
    } else assert.equal(y, x, path);
  };
  same(a, b, 'meshes');
});

// (0.6.7) Decoded as it streams (the worker, as the prebuilt house unzips):
// the same object, whatever the chunks, each array in its own buffer; a
// blob cut short is refused.
test('houseBlob decodes from a stream exactly, in any chunks', async () => {
  const blob = encodeHouse(a);
  const whole = decodeHouse(blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength));
  const streamOf = (bytes, size) => new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size));
      c.close();
    },
  });
  const same = (x, y, path) => {
    if (ArrayBuffer.isView(x)) {
      assert.equal(y.constructor, x.constructor, path);
      assert.equal(y.byteOffset, 0, path);
      assert.equal(y.buffer.byteLength, y.byteLength, path);
      assert.ok(bytes(x).equals(bytes(y)), path);
    } else if (x && typeof x === 'object') {
      assert.deepEqual(Object.keys(y).sort(), Object.keys(x).sort(), path);
      for (const k of Object.keys(x)) same(x[k], y[k], `${path}.${k}`);
    } else assert.equal(y, x, path);
  };
  for (const size of [4093, 65537, 1 << 20]) same(whole, await decodeHouseStream(streamOf(blob, size)), `chunks of ${size}`);
  await assert.rejects(decodeHouseStream(streamOf(blob.slice(0, 1000), 64)), /cut short/);
  await assert.rejects(decodeHouseStream(streamOf(blob.slice(0, 4), 4)), /cut short/);
});
