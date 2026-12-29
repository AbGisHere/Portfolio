// (0.4.57) The stored lightmap: halves back from floats bit for bit, and a
// key that moves with anything the bake reads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { f16ToF32, f32ToF16Exact, hashParts, validLightmap } from '../components/gradient/gl/lightmapCache.js';

test('f32ToF16Exact gives back every half float, bit for bit', () => {
  const floats = new Float32Array(65536);
  const want = new Uint16Array(65536);
  let n = 0;
  for (let h = 0; h < 65536; h++) {
    const e = (h >>> 10) & 31;
    if (e === 31 && h & 1023) continue; // NaNs aren't kept
    floats[n] = f16ToF32(h);
    want[n++] = h;
  }
  const got = new Uint16Array(n);
  assert.equal(f32ToF16Exact(floats.subarray(0, n), got), true);
  assert.deepEqual(got, want.subarray(0, n));
});

test('f32ToF16Exact refuses anything a half can\'t hold', () => {
  const out = new Uint16Array(1);
  for (const x of [1 + 2 ** -11, 0.1, 2 ** -25, 3 * 2 ** -26, 65520, 1e-40, NaN, 2 ** 16]) {
    assert.equal(f32ToF16Exact(new Float32Array([x]), out), false, String(x));
  }
  assert.equal(f32ToF16Exact(new Float32Array([65504, -0, 2 ** -24, 2 ** -14]), new Uint16Array(4)), true);
});

test('f32ToF16Exact converts a slice in place', () => {
  const src = new Float32Array([1, 2, 0.5, -1]);
  const out = new Uint16Array(4);
  assert.equal(f32ToF16Exact(src, out, 1, 3), true);
  assert.deepEqual([...out], [0, 0x4000, 0x3800, 0]);
});

test('validLightmap needs the whole atlas with alpha 1 everywhere', () => {
  const ok = new Uint16Array(2 * 2 * 4);
  for (let i = 3; i < ok.length; i += 4) ok[i] = 0x3c00;
  assert.equal(validLightmap(ok, 2, 2), true);
  assert.equal(validLightmap(new Uint16Array(16), 2, 2), false);
  assert.equal(validLightmap(ok.subarray(0, 12), 2, 2), false);
  assert.equal(validLightmap(new Float32Array(16).fill(1), 2, 2), false);
});

test('hashParts moves with every part and is stable', () => {
  const lights = new Float32Array([1, 2, 3, 4]);
  const base = hashParts(['shader', { size: [1024, 1024] }, lights]);
  assert.match(base, /^[0-9a-f]{16}$/);
  assert.equal(hashParts(['shader', { size: [1024, 1024] }, new Float32Array([1, 2, 3, 4])]), base);
  assert.notEqual(hashParts(['shader!', { size: [1024, 1024] }, lights]), base);
  assert.notEqual(hashParts(['shader', { size: [1024, 512] }, lights]), base);
  assert.notEqual(hashParts(['shader', { size: [1024, 1024] }, new Float32Array([1, 2, 3, 4.0001])]), base);
  // (Parts don't run into each other.)
  assert.notEqual(hashParts(['ab', 'c']), hashParts(['a', 'bc']));
});

// (0.5.16, H1) The shipped bake must be the bake of what the house is now.
test('the shipped lightmap matches its inputs (else: npm run lightmap-bake)', async () => {
  const { LIGHTMAP_BAKED, bakedLightmapHash } = await import('../components/gradient/gl/lightmapBaked.js');
  const { LIGHTMAP_BAKED_HASH } = await import('../components/gradient/gl/lightmapBakedMeta.js');
  const { existsSync } = await import('node:fs');
  assert.equal(LIGHTMAP_BAKED.hash, bakedLightmapHash());
  assert.equal(LIGHTMAP_BAKED_HASH, LIGHTMAP_BAKED.hash);
  assert.ok(existsSync('public/lightmap/lightmap.bin.gz'));
  assert.ok(existsSync('public/lightmap/lightmap.bin.br'));
});

// (0.6.7) The worker hashes the lights itself (`lightmapHashOf`, with what
// the page reads of its context): the same key as the page's `lightmapHash`.
import { houseLightData, setHouseLightData } from '../components/gradient/gl/houseShader.js';
import { lightmapHash, lightmapHashContext, lightmapHashOf } from '../components/gradient/gl/houseLightmap.js';

test('the lightmap key worked out in the worker is the page\'s', () => {
  const gl = { VERSION: 1, RENDERER: 2, getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 3 }), getParameter: p => ({ 1: 'WebGL 2.0', 3: 'Test GPU' })[p] };
  const lights = houseLightData().data;
  for (const extra of ['', 'expanded']) assert.equal(lightmapHashOf(lights, ...lightmapHashContext(gl, extra)), lightmapHash(gl, lights, extra));
});

test('the lights\' data from the worker stands in for the page\'s', () => {
  const own = houseLightData();
  const sent = { width: own.width, height: own.height, data: own.data.slice() };
  setHouseLightData(sent);
  assert.equal(houseLightData(), sent);
  setHouseLightData({ width: 0, height: 1, data: new Float32Array(4) });
  assert.notEqual(houseLightData(), sent);
  assert.deepEqual(Array.from(houseLightData().data.subarray(0, 64)), Array.from(own.data.subarray(0, 64)));
});

// (0.6.12) Lossless lightmap wire filter round-trips bit for bit and keeps
// the shipped public/lightmap/lightmap.bin.gz valid.
test('encodeLightmap/decodeLightmap round-trips bit for bit and shipped lightmap decodes', async () => {
  const { readFileSync } = await import('node:fs');
  const { brotliDecompressSync, gunzipSync } = await import('node:zlib');
  const { encodeLightmap, encodeLightmapR11, decodeLightmap, decodeLightmapR11 } = await import('../components/gradient/gl/houseBlob.js');
  const { LIGHTMAP_BOUNDS } = await import('../components/gradient/gl/houseShader.js');
  const sample = new Uint16Array([0, 0x3c00, 0x3800, 0x3c00, 0x1234, 0x5678, 0x9abc, 0x3c00, 0xffff, 0x0001, 0x4000, 0x3c00]);
  const enc = encodeLightmap(sample);
  const dec = decodeLightmap(enc.buffer.slice(enc.byteOffset, enc.byteOffset + enc.byteLength));
  assert.deepEqual(dec, sample);
  // Explicit LMB2 round-trip on multi-band 16x32 atlas with R<G, R>G, and empty gap.
  const lmb2Sample = new Uint16Array(16 * 32 * 4);
  for (let i = 3; i < lmb2Sample.length; i += 4) lmb2Sample[i] = 0x3c00;
  for (let y = 2; y < 8; y++) {
    for (let x = 3; x < 12; x++) {
      const o = (y * 16 + x) * 4;
      lmb2Sample[o] = 0x3400 + x * 17 + y * 5;
      lmb2Sample[o + 1] = 0x3500 + x * 9 - y * 3;
      lmb2Sample[o + 2] = 0x3100 + x * 13 + y * 11;
    }
  }
  for (let y = 22; y < 29; y++) {
    for (let x = 1; x < 15; x++) {
      const o = (y * 16 + x) * 4;
      lmb2Sample[o] = 0x7bff - x * 31;
      lmb2Sample[o + 1] = 0x0001 + y * 7;
      lmb2Sample[o + 2] = 0x3c00 + x * 19;
    }
  }
  const enc2 = encodeLightmap(lmb2Sample, 16, 32);
  assert.equal(new DataView(enc2.buffer, enc2.byteOffset, enc2.byteLength).getUint32(0, true), 0x32424d4c);
  const dec2 = decodeLightmap(enc2.buffer.slice(enc2.byteOffset, enc2.byteOffset + enc2.byteLength));
  assert.deepEqual(dec2, lmb2Sample);
  const r11 = decodeLightmapR11(enc2.buffer.slice(enc2.byteOffset, enc2.byteOffset + enc2.byteLength));
  assert.equal(r11.length, 16 * 32);
  for (let i = 0; i < r11.length; i++) {
    const o = i << 2;
    const hr = dec2[o], hg = dec2[o + 1], hb = dec2[o + 2];
    const want = ((hr & 0x8000 ? 0 : Math.min(0x7bf, (hr + 8) >>> 4))
      | ((hg & 0x8000 ? 0 : Math.min(0x7bf, (hg + 8) >>> 4)) << 11)
      | ((hb & 0x8000 ? 0 : Math.min(0x3df, (hb + 16) >>> 5)) << 22)) >>> 0;
    assert.equal(r11[i], want);
  }
  // LMB3 round-trip: bit-identical R11F_G11F_B10F upload bits vs LMB2, and valid Uint16 expansion.
  const enc3 = encodeLightmapR11(lmb2Sample, 16, 32);
  assert.equal(new DataView(enc3.buffer, enc3.byteOffset, enc3.byteLength).getUint32(0, true), 0x33424d4c);
  const r11From3 = decodeLightmapR11(enc3.buffer.slice(enc3.byteOffset, enc3.byteOffset + enc3.byteLength));
  assert.deepEqual(r11From3, r11);
  assert.equal(validLightmap(decodeLightmap(enc3.buffer.slice(enc3.byteOffset, enc3.byteOffset + enc3.byteLength)), 16, 32), true);
  const raw = gunzipSync(readFileSync('public/lightmap/lightmap.bin.gz'));
  const rawBr = brotliDecompressSync(readFileSync('public/lightmap/lightmap.bin.br'));
  assert.equal(Buffer.compare(raw, rawBr), 0);
  const shipped = decodeLightmap(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const [W, H] = LIGHTMAP_BOUNDS.size;
  assert.equal(validLightmap(shipped, W, H), true);
  const shippedR11 = decodeLightmapR11(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  assert.equal(shippedR11.length, W * H);
});
