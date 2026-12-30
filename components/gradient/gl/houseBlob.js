/**
 * (0.4.56) The built house (houseWorker.js `build`) as one binary blob and
 * back, byte for byte: a JSON header of the object's shape, each typed
 * array replaced by its kind, offset and length, then the arrays' bytes,
 * each aligned to 8. Made at build time by scripts/house-prebuild.mjs
 * (public/house/house.bin.gz), read by the worker in place of building.
 *
 * (0.6.12) Large strided arrays carry an optional lossless wire filter
 * (`$f: [cols, delta]`): column-deinterleave + optional per-column zigzag
 * delta + byte-plane transpose before gzip, undone bit for bit on decode.
 * Cuts house.bin.gz ~64% and lightmap.bin.gz ~37% with zero pixel change.
 */
const KINDS = { Float32Array, Uint32Array, Uint16Array, Uint8Array, Int8Array, Int16Array, Int32Array, Float64Array };
const MAGIC = 0x48424c42; // 'HBLB'
const LM_MAGIC = 0x31424d4c; // 'LMB1'
const LM2_MAGIC = 0x32424d4c; // 'LMB2'
const LM3_MAGIC = 0x33424d4c; // 'LMB3'

// Filter rules by path in the built house object: [columns, zigzagDelta].
function filterFor(path, v) {
  let cols = 0;
  let delta = 0;
  if (path === 'house.vertices' && v instanceof Uint32Array) { cols = 5; delta = 1; }
  else if (path === 'house.indices' && v instanceof Uint32Array) { cols = 1; delta = 1; }
  else if (path === 'house.tables.normals' && v instanceof Int16Array) { cols = 2; delta = 1; }
  else if (path === 'house.tables.normals' && v instanceof Float32Array) { cols = 3; delta = 0; }
  else if (path === 'house.tables.scalars' && v instanceof Float32Array) { cols = 1; delta = 1; }
  else if (path.startsWith('house.leaves[') && path.endsWith('].data') && v instanceof Float32Array) { cols = 14; delta = 1; }
  return cols > 0 && v.length > 0 && v.length % cols === 0 ? [cols, delta] : null;
}

/** Lossless forward filter: column-deinterleave (+ optional zigzag delta) + byte-plane shuffle. */
function filterArray(view, cols, delta) {
  const n = view.length;
  const bpe = view.BYTES_PER_ELEMENT;
  const rows = n / cols;
  const out = new Uint8Array(n * bpe);
  if (bpe === 4) {
    const src = new Uint32Array(view.buffer, view.byteOffset, n);
    let idx = 0;
    for (let c = 0; c < cols; c++) {
      let prev = 0;
      for (let r = 0; r < rows; r++) {
        let w = src[r * cols + c];
        if (delta) {
          const diff = (w - prev) | 0;
          prev = w;
          w = ((diff << 1) ^ (diff >> 31)) >>> 0;
        }
        out[idx] = w & 0xff;
        out[n + idx] = (w >>> 8) & 0xff;
        out[2 * n + idx] = (w >>> 16) & 0xff;
        out[3 * n + idx] = (w >>> 24) & 0xff;
        idx++;
      }
    }
  } else if (bpe === 2) {
    const src = new Uint16Array(view.buffer, view.byteOffset, n);
    let idx = 0;
    for (let c = 0; c < cols; c++) {
      let prev = 0;
      for (let r = 0; r < rows; r++) {
        let w = src[r * cols + c];
        if (delta) {
          const diff = ((w - prev) << 16) >> 16;
          prev = w;
          w = ((diff << 1) ^ (diff >> 15)) & 0xffff;
        }
        out[idx] = w & 0xff;
        out[n + idx] = (w >>> 8) & 0xff;
        idx++;
      }
    }
  } else {
    out.set(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
  }
  return out;
}

/** Exact inverse of `filterArray`, writing directly into `dest` (typed array). */
function unfilterInto(raw, dest, cols, delta) {
  const n = dest.length;
  const bpe = dest.BYTES_PER_ELEMENT;
  const rows = n / cols;
  if (bpe === 4) {
    const dst = new Uint32Array(dest.buffer, dest.byteOffset, n);
    let idx = 0;
    for (let c = 0; c < cols; c++) {
      let prev = 0;
      for (let r = 0; r < rows; r++) {
        let w = (raw[idx] | (raw[n + idx] << 8) | (raw[2 * n + idx] << 16) | (raw[3 * n + idx] << 24)) >>> 0;
        if (delta) {
          const diff = (w >>> 1) ^ -(w & 1);
          prev = (prev + diff) >>> 0;
          w = prev;
        }
        dst[r * cols + c] = w;
        idx++;
      }
    }
  } else if (bpe === 2) {
    const dst = new Uint16Array(dest.buffer, dest.byteOffset, n);
    let idx = 0;
    for (let c = 0; c < cols; c++) {
      let prev = 0;
      for (let r = 0; r < rows; r++) {
        let w = raw[idx] | (raw[n + idx] << 8);
        if (delta) {
          const diff = (w >>> 1) ^ -(w & 1);
          prev = (prev + diff) & 0xffff;
          w = prev;
        }
        dst[r * cols + c] = w;
        idx++;
      }
    }
  } else {
    new Uint8Array(dest.buffer, dest.byteOffset, dest.byteLength).set(raw);
  }
}

export function encodeHouse(value) {
  const arrays = [];
  let at = 0;
  const shape = (v, path) => {
    if (ArrayBuffer.isView(v)) {
      const kind = v.constructor.name;
      if (!KINDS[kind]) throw new TypeError(`houseBlob: ${kind}`);
      at = Math.ceil(at / 8) * 8;
      const f = filterFor(path, v);
      const d = f ? { $a: kind, o: at, n: v.length, $f: f } : { $a: kind, o: at, n: v.length };
      arrays.push([at, f ? filterArray(v, f[0], f[1]) : new Uint8Array(v.buffer, v.byteOffset, v.byteLength)]);
      at += v.byteLength;
      return d;
    }
    if (Array.isArray(v)) return v.map((x, i) => shape(x, `${path}[${i}]`));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x, path ? `${path}.${k}` : k)]));
    return v;
  };
  const header = new TextEncoder().encode(JSON.stringify(shape(value, '')));
  const start = Math.ceil((8 + header.length) / 8) * 8;
  const out = new Uint8Array(start + at);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, MAGIC, true);
  dv.setUint32(4, header.length, true);
  out.set(header, 8);
  for (const [o, bytes] of arrays) out.set(bytes, start + o);
  return out;
}

export function decodeHouse(buffer) {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== MAGIC) throw new Error('houseBlob: not a house');
  const len = dv.getUint32(4, true);
  const shape = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, len)));
  const start = Math.ceil((8 + len) / 8) * 8;
  const back = v => {
    if (v && typeof v === 'object' && '$a' in v) {
      const K = KINDS[v.$a];
      const byteLen = v.n * K.BYTES_PER_ELEMENT;
      if (v.$f) {
        const arr = new K(v.n);
        unfilterInto(new Uint8Array(buffer, start + v.o, byteLen), arr, v.$f[0], v.$f[1]);
        return arr;
      }
      // Each array its own buffer (the worker transfers them one by one).
      return new K(buffer.slice(start + v.o, start + v.o + byteLen));
    }
    if (Array.isArray(v)) return v.map(back);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)]));
    return v;
  };
  return back(shape);
}

/**
 * (0.6.7) decodeHouse from a stream of the blob's bytes (the unzipped
 * response), each array's bytes copied straight into its own buffer as they
 * arrive: the whole blob is never held beside its arrays (the worker's peak
 * ~halved). Filtered arrays (`$f`) stream into a single per-array scratch
 * buffer and unfilter immediately on completion.
 */
export async function decodeHouseStream(stream) {
  const reader = stream.getReader();
  let pending = []; // chunks before the header is whole
  let pendingLen = 0;
  // Each target: [absStart, targetBytes, setterForFiltered, filter, byteLen, Kind, count]
  // Filtered (`$f`) destination typed arrays are allocated lazily inside
  // `finishTarget` right before `unfilterInto` instead of upfront on header
  // arrival, so peak RAM never holds unread destination buffers alongside
  // scratch bytes (~3–6 MB saved on house.bin decode, iPhone SE iOS 15 OOM).
  let targets = null;
  let value = null;
  let ti = 0;
  let pos = 0; // the absolute offset of the next chunk's first byte
  const finishTarget = t => {
    if (t[3]) {
      const dest = new t[5](t[6]);
      unfilterInto(t[1] ?? new Uint8Array(0), dest, t[3][0], t[3][1]);
      t[2](dest);
      t[1] = null; // release scratch bytes immediately
      t[2] = null;
    }
  };
  const take = chunk => {
    let at = 0; // into chunk
    while (at < chunk.length && ti < targets.length) {
      const t = targets[ti];
      const s = t[0];
      const byteLen = t[4];
      const abs = pos + at;
      const end = s + byteLen;
      if (abs >= end) {
        finishTarget(t);
        ti++;
        continue;
      }
      if (abs < s) {
        at += Math.min(chunk.length - at, s - abs);
        continue;
      }
      if (!t[1]) t[1] = new Uint8Array(byteLen);
      const n = Math.min(end - abs, chunk.length - at);
      t[1].set(chunk.subarray(at, at + n), abs - s);
      at += n;
      if (abs + n >= end) {
        finishTarget(t);
        ti++;
      }
    }
    pos += chunk.length;
  };
  const head = () => {
    const all = new Uint8Array(pendingLen);
    let o = 0;
    for (const c of pending) {
      all.set(c, o);
      o += c.length;
    }
    const dv = new DataView(all.buffer);
    if (dv.getUint32(0, true) !== MAGIC) throw new Error('houseBlob: not a house');
    const len = dv.getUint32(4, true);
    const start = Math.ceil((8 + len) / 8) * 8;
    if (all.length < start) return false;
    const shape = JSON.parse(new TextDecoder().decode(all.subarray(8, 8 + len)));
    targets = [];
    const back = (v, assign) => {
      if (v && typeof v === 'object' && '$a' in v) {
        const K = KINDS[v.$a];
        const byteLen = v.n * K.BYTES_PER_ELEMENT;
        if (v.$f && assign) {
          targets.push([start + v.o, null, assign, v.$f, byteLen, K, v.n]);
          return null;
        }
        const arr = new K(v.n);
        if (v.$f) {
          targets.push([start + v.o, null, d => { arr.set(d); }, v.$f, byteLen, K, v.n]);
        } else {
          targets.push([start + v.o, new Uint8Array(arr.buffer), null, null, byteLen, K, v.n]);
        }
        return arr;
      }
      if (Array.isArray(v)) {
        const out = new Array(v.length);
        for (let i = 0; i < v.length; i++) out[i] = back(v[i], val => { out[i] = val; });
        return out;
      }
      if (v && typeof v === 'object') {
        const out = {};
        for (const [k, x] of Object.entries(v)) out[k] = back(x, val => { out[k] = val; });
        return out;
      }
      return v;
    };
    value = back(shape, null);
    targets.sort((a, b) => a[0] - b[0]);
    pending = null;
    take(all);
    return true;
  };
  try {
    for (;;) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      if (targets) take(chunk);
      else {
        pending.push(chunk);
        pendingLen += chunk.length;
        if (pendingLen >= 8) head();
      }
    }
    if (!targets && !(pendingLen >= 8 && head())) throw new Error('houseBlob: cut short');
    const last = targets[targets.length - 1];
    if (last && pos < last[0] + last[4]) throw new Error('houseBlob: cut short');
    while (ti < targets.length) finishTarget(targets[ti++]);
    return value;
  } catch (err) {
    reader.cancel().catch(() => {});
    throw err;
  }
}

/**
 * (0.6.12, v2) Lossless wire encoding for the RGBA16F baked lightmap.
 *
 * `LMB2` (when `src.length === width * height * 4` and alpha is uniformly
 * 1.0 = 0x3c00): automatically discovers disjoint non-zero atlas bands
 * (lawn, roof), drops constant alpha and empty margins, applies reversible
 * int16 RGB decorrelation `(G, R - G, B - G)` + 2D clamped planar predictor
 * `clamp(left + up - ul, lo, hi)` + zigzag + per-channel 2-byte plane
 * shuffle. Bit-for-bit identical on decode, ~3x smaller than LMB1.
 *
 * Small/non-uniform samples fall back to `LMB1` (4-channel zigzag delta +
 * byte-plane shuffle).
 */
export function encodeLightmap(u16, width = 1024, height = 1024) {
  const src = u16 instanceof Uint16Array ? u16 : new Uint16Array(u16.buffer, u16.byteOffset, u16.byteLength / 2);
  if (width > 0 && height > 0 && src.length === width * height * 4) {
    let alphaOne = true;
    for (let i = 3; i < src.length; i += 4) {
      if (src[i] !== 0x3c00) { alphaOne = false; break; }
    }
    if (alphaOne) {
      // Find row-wise non-zero horizontal extents, splitting into separate
      // boxes whenever >= 8 consecutive empty rows separate atlas bands.
      const rowLo = new Int16Array(height).fill(-1);
      const rowHi = new Int16Array(height);
      for (let y = 0; y < height; y++) {
        let lo = -1;
        let hi = -1;
        const base = y * width * 4;
        for (let x = 0; x < width; x++) {
          const o = base + x * 4;
          if (src[o] | src[o + 1] | src[o + 2]) {
            if (lo < 0) lo = x;
            hi = x;
          }
        }
        if (lo >= 0) {
          rowLo[y] = lo;
          rowHi[y] = hi;
        }
      }
      const boxes = [];
      let y = 0;
      while (y < height) {
        while (y < height && rowLo[y] < 0) y++;
        if (y >= height) break;
        const y0 = y;
        let y1 = y;
        let x0 = rowLo[y];
        let x1 = rowHi[y];
        let emptyRun = 0;
        y++;
        while (y < height) {
          if (rowLo[y] >= 0) {
            if (rowLo[y] < x0) x0 = rowLo[y];
            if (rowHi[y] > x1) x1 = rowHi[y];
            y1 = y;
            emptyRun = 0;
          } else if (++emptyRun >= 8) {
            break;
          }
          y++;
        }
        boxes.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
      }
      let totalPixels = 0;
      for (const [, , bw, bh] of boxes) totalPixels += bw * bh;
      const headLen = 12 + boxes.length * 8;
      const out = new Uint8Array(headLen + totalPixels * 6);
      const dv = new DataView(out.buffer);
      dv.setUint32(0, LM2_MAGIC, true);
      dv.setUint16(4, width, true);
      dv.setUint16(6, height, true);
      dv.setUint16(8, boxes.length, true);
      dv.setUint16(10, 0, true);
      let ho = 12;
      let bo = headLen;
      for (const [x0, y0, bw, bh] of boxes) {
        dv.setUint16(ho, x0, true);
        dv.setUint16(ho + 2, y0, true);
        dv.setUint16(ho + 4, bw, true);
        dv.setUint16(ho + 6, bh, true);
        ho += 8;
        const m = bw * bh;
        // Per-channel storage: [lo[m], hi[m]] for G (unsigned 16), dR (signed 16), dB (signed 16).
        const gPrev = new Uint16Array(bw);
        const rPrev = new Int16Array(bw);
        const bPrev = new Int16Array(bw);
        const gLo = bo;
        const gHi = bo + m;
        const rLo = bo + 2 * m;
        const rHi = bo + 3 * m;
        const bLo = bo + 4 * m;
        const bHi = bo + 5 * m;
        let p = 0;
        for (let row = 0; row < bh; row++) {
          const rowOff = ((y0 + row) * width + x0) * 4;
          let gL = 0;
          let gUL = 0;
          let rL = 0;
          let rUL = 0;
          let bL = 0;
          let bUL = 0;
          for (let col = 0; col < bw; col++) {
            const o = rowOff + col * 4;
            const r = src[o];
            const g = src[o + 1];
            const b = src[o + 2];
            const dR = ((r - g) << 16) >> 16;
            const dB = ((b - g) << 16) >> 16;

            const gU = gPrev[col];
            let gP = gL + gU - gUL;
            if (gP < 0) gP = 0;
            else if (gP > 65535) gP = 65535;
            const gDiff = ((g - gP) << 16) >> 16;
            const gZ = ((gDiff << 1) ^ (gDiff >> 15)) & 0xffff;
            out[gLo + p] = gZ & 0xff;
            out[gHi + p] = (gZ >>> 8) & 0xff;
            gUL = gU;
            gL = g;
            gPrev[col] = g;

            const rU = rPrev[col];
            let rP = rL + rU - rUL;
            if (rP < -32768) rP = -32768;
            else if (rP > 32767) rP = 32767;
            const rDiff = ((dR - rP) << 16) >> 16;
            const rZ = ((rDiff << 1) ^ (rDiff >> 15)) & 0xffff;
            out[rLo + p] = rZ & 0xff;
            out[rHi + p] = (rZ >>> 8) & 0xff;
            rUL = rU;
            rL = dR;
            rPrev[col] = dR;

            const bU = bPrev[col];
            let bP = bL + bU - bUL;
            if (bP < -32768) bP = -32768;
            else if (bP > 32767) bP = 32767;
            const bDiff = ((dB - bP) << 16) >> 16;
            const bZ = ((bDiff << 1) ^ (bDiff >> 15)) & 0xffff;
            out[bLo + p] = bZ & 0xff;
            out[bHi + p] = (bZ >>> 8) & 0xff;
            bUL = bU;
            bL = dB;
            bPrev[col] = dB;

            p++;
          }
        }
        bo += m * 6;
      }
      return out;
    }
  }
  const body = filterArray(src, 4, 1);
  const out = new Uint8Array(8 + body.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, LM_MAGIC, true);
  dv.setUint32(4, src.length, true);
  out.set(body, 8);
  return out;
}

/**
 * Packs RGBA16F lightmap directly into lossless `R11F_G11F_B10F` wire format
 * (`LMB3`): quantizes to the exact 11/11/10-bit GPU upload values
 * (`decodeLightmapR11`), discovers non-zero atlas bands, decorrelates
 * `(G11, R11 - G11, B10 - (G11 >> 1))`, applies a 2D clamped planar predictor
 * + zigzag, and stores 1-byte residuals with a `0xff` escape for values >= 255.
 * Bit-for-bit identical to `decodeLightmapR11(encodeLightmap(u16))` (~48.5%
 * smaller gzipped and half the uncompressed size).
 */
export function encodeLightmapR11(u16, width = 1024, height = 1024) {
  const src = u16 instanceof Uint16Array ? u16 : new Uint16Array(u16.buffer, u16.byteOffset, u16.byteLength / 2);
  if (!(width > 0 && height > 0 && src.length === width * height * 4)) return encodeLightmap(u16, width, height);
  for (let i = 3; i < src.length; i += 4) {
    if (src[i] !== 0x3c00) return encodeLightmap(u16, width, height);
  }
  const r11Of = h => (h & 0x8000 ? 0 : Math.min(0x7bf, (h + 8) >>> 4));
  const b10Of = h => (h & 0x8000 ? 0 : Math.min(0x3df, (h + 16) >>> 5));

  const rowLo = new Int16Array(height).fill(-1);
  const rowHi = new Int16Array(height);
  for (let y = 0; y < height; y++) {
    let lo = -1;
    let hi = -1;
    const base = y * width * 4;
    for (let x = 0; x < width; x++) {
      const o = base + x * 4;
      if (r11Of(src[o]) | r11Of(src[o + 1]) | b10Of(src[o + 2])) {
        if (lo < 0) lo = x;
        hi = x;
      }
    }
    if (lo >= 0) {
      rowLo[y] = lo;
      rowHi[y] = hi;
    }
  }
  const boxes = [];
  let y = 0;
  while (y < height) {
    while (y < height && rowLo[y] < 0) y++;
    if (y >= height) break;
    const y0 = y;
    let y1 = y;
    let x0 = rowLo[y];
    let x1 = rowHi[y];
    let emptyRun = 0;
    y++;
    while (y < height) {
      if (rowLo[y] >= 0) {
        if (rowLo[y] < x0) x0 = rowLo[y];
        if (rowHi[y] > x1) x1 = rowHi[y];
        y1 = y;
        emptyRun = 0;
      } else if (++emptyRun >= 8) {
        break;
      }
      y++;
    }
    boxes.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
  }

  const headLen = 12 + boxes.length * 8;
  let totalPixels = 0;
  for (const [, , bw, bh] of boxes) totalPixels += bw * bh;
  // Worst case is 3 bytes/sample (escape + uint16); usually ~1.0001 bytes/sample.
  let out = new Uint8Array(headLen + totalPixels * 3 + 65536);
  let bo = headLen;
  const ensure = need => {
    if (bo + need <= out.length) return;
    const next = new Uint8Array(Math.max(out.length * 2, bo + need));
    next.set(out.subarray(0, bo));
    out = next;
  };
  const dv = new DataView(out.buffer);
  dv.setUint32(0, LM3_MAGIC, true);
  dv.setUint16(4, width, true);
  dv.setUint16(6, height, true);
  dv.setUint16(8, boxes.length, true);
  dv.setUint16(10, 0, true);
  let ho = 12;
  for (const [x0, y0, bw, bh] of boxes) {
    dv.setUint16(ho, x0, true);
    dv.setUint16(ho + 2, y0, true);
    dv.setUint16(ho + 4, bw, true);
    dv.setUint16(ho + 6, bh, true);
    ho += 8;
    const prev = new Int16Array(bw);
    const encodePlane = (lo, hi, read) => {
      prev.fill(0);
      for (let row = 0; row < bh; row++) {
        const rowOff = ((y0 + row) * width + x0) * 4;
        let L = 0;
        let UL = 0;
        ensure(bw * 3);
        for (let col = 0; col < bw; col++) {
          const v = read(rowOff + col * 4);
          const U = prev[col];
          let P = L + U - UL;
          if (P < lo) P = lo;
          else if (P > hi) P = hi;
          const d = v - P;
          const z = ((d << 1) ^ (d >> 31)) >>> 0;
          if (z < 255) {
            out[bo++] = z;
          } else {
            out[bo++] = 255;
            out[bo++] = z & 0xff;
            out[bo++] = (z >>> 8) & 0xff;
          }
          UL = U;
          L = v;
          prev[col] = v;
        }
      }
    };
    encodePlane(0, 2047, o => r11Of(src[o + 1]));
    encodePlane(-2047, 2047, o => r11Of(src[o]) - r11Of(src[o + 1]));
    encodePlane(-1024, 1023, o => b10Of(src[o + 2]) - (r11Of(src[o + 1]) >>> 1));
  }
  return out.subarray(0, bo);
}

/** Decodes `encodeLightmap` (`LMB3`, `LMB2`, `LMB1`, or legacy raw Uint16Array) directly
 * into packed core-WebGL2 `R11F_G11F_B10F` `Uint32Array` (4 MB vs 8 MB, halving
 * worker & main-thread ArrayBuffer peak memory with identical GPU upload bits). */
export function decodeLightmapR11(buffer) {
  if (buffer.byteLength >= 12) {
    const dv = new DataView(buffer);
    const magic = dv.getUint32(0, true);
    if (magic === LM3_MAGIC) {
      const width = dv.getUint16(4, true);
      const height = dv.getUint16(6, true);
      const boxCount = dv.getUint16(8, true);
      const headLen = 12 + boxCount * 8;
      if (buffer.byteLength < headLen) throw new Error('lightmap: cut short');
      const raw = new Uint8Array(buffer);
      const len = raw.length;
      const out = new Uint32Array(width * height);
      let ho = 12;
      let bo = headLen;
      for (let bi = 0; bi < boxCount; bi++) {
        const x0 = dv.getUint16(ho, true);
        const y0 = dv.getUint16(ho + 2, true);
        const bw = dv.getUint16(ho + 4, true);
        const bh = dv.getUint16(ho + 6, true);
        ho += 8;
        const prev = new Int16Array(bw);
        // Pass 1: G11
        for (let row = 0; row < bh; row++) {
          const rowOff = (y0 + row) * width + x0;
          let L = 0;
          let UL = 0;
          for (let col = 0; col < bw; col++) {
            if (bo >= len) throw new Error('lightmap: cut short');
            let z = raw[bo++];
            if (z === 255) {
              if (bo + 2 > len) throw new Error('lightmap: cut short');
              z = raw[bo] | (raw[bo + 1] << 8);
              bo += 2;
            }
            const U = prev[col];
            let P = L + U - UL;
            if (P < 0) P = 0;
            else if (P > 2047) P = 2047;
            const g = P + ((z >>> 1) ^ -(z & 1));
            UL = U;
            L = g;
            prev[col] = g;
            out[rowOff + col] = (g << 11) >>> 0;
          }
        }
        // Pass 2: dR = R11 - G11
        prev.fill(0);
        for (let row = 0; row < bh; row++) {
          const rowOff = (y0 + row) * width + x0;
          let L = 0;
          let UL = 0;
          for (let col = 0; col < bw; col++) {
            if (bo >= len) throw new Error('lightmap: cut short');
            let z = raw[bo++];
            if (z === 255) {
              if (bo + 2 > len) throw new Error('lightmap: cut short');
              z = raw[bo] | (raw[bo + 1] << 8);
              bo += 2;
            }
            const U = prev[col];
            let P = L + U - UL;
            if (P < -2047) P = -2047;
            else if (P > 2047) P = 2047;
            const dR = P + ((z >>> 1) ^ -(z & 1));
            UL = U;
            L = dR;
            prev[col] = dR;
            const cur = out[rowOff + col];
            const g = (cur >>> 11) & 0x7ff;
            out[rowOff + col] = (cur | ((g + dR) & 0x7ff)) >>> 0;
          }
        }
        // Pass 3: dB = B10 - (G11 >> 1)
        prev.fill(0);
        for (let row = 0; row < bh; row++) {
          const rowOff = (y0 + row) * width + x0;
          let L = 0;
          let UL = 0;
          for (let col = 0; col < bw; col++) {
            if (bo >= len) throw new Error('lightmap: cut short');
            let z = raw[bo++];
            if (z === 255) {
              if (bo + 2 > len) throw new Error('lightmap: cut short');
              z = raw[bo] | (raw[bo + 1] << 8);
              bo += 2;
            }
            const U = prev[col];
            let P = L + U - UL;
            if (P < -1024) P = -1024;
            else if (P > 1023) P = 1023;
            const dB = P + ((z >>> 1) ^ -(z & 1));
            UL = U;
            L = dB;
            prev[col] = dB;
            const cur = out[rowOff + col];
            const g = (cur >>> 11) & 0x7ff;
            out[rowOff + col] = (cur | ((((g >>> 1) + dB) & 0x3ff) << 22)) >>> 0;
          }
        }
      }
      return out;
    }
    if (magic === LM2_MAGIC) {
      const width = dv.getUint16(4, true);
      const height = dv.getUint16(6, true);
      const boxCount = dv.getUint16(8, true);
      const headLen = 12 + boxCount * 8;
      if (buffer.byteLength < headLen) throw new Error('lightmap: cut short');
      const raw = new Uint8Array(buffer);
      const out = new Uint32Array(width * height);
      let ho = 12;
      let bo = headLen;
      for (let bi = 0; bi < boxCount; bi++) {
        const x0 = dv.getUint16(ho, true);
        const y0 = dv.getUint16(ho + 2, true);
        const bw = dv.getUint16(ho + 4, true);
        const bh = dv.getUint16(ho + 6, true);
        ho += 8;
        const m = bw * bh;
        if (bo + m * 6 > buffer.byteLength) throw new Error('lightmap: cut short');
        const gPrev = new Uint16Array(bw);
        const rPrev = new Int16Array(bw);
        const bPrev = new Int16Array(bw);
        const gLo = bo;
        const gHi = bo + m;
        const rLo = bo + 2 * m;
        const rHi = bo + 3 * m;
        const bLo = bo + 4 * m;
        const bHi = bo + 5 * m;
        let p = 0;
        for (let row = 0; row < bh; row++) {
          const rowOff = (y0 + row) * width + x0;
          let gL = 0, gUL = 0, rL = 0, rUL = 0, bL = 0, bUL = 0;
          for (let col = 0; col < bw; col++) {
            const gU = gPrev[col];
            let gP = gL + gU - gUL;
            if (gP < 0) gP = 0; else if (gP > 65535) gP = 65535;
            const gZ = raw[gLo + p] | (raw[gHi + p] << 8);
            const g = (gP + ((gZ >>> 1) ^ -(gZ & 1))) & 0xffff;
            gUL = gU; gL = g; gPrev[col] = g;

            const rU = rPrev[col];
            let rP = rL + rU - rUL;
            if (rP < -32768) rP = -32768; else if (rP > 32767) rP = 32767;
            const rZ = raw[rLo + p] | (raw[rHi + p] << 8);
            const dR = ((rP + ((rZ >>> 1) ^ -(rZ & 1))) << 16) >> 16;
            rUL = rU; rL = dR; rPrev[col] = dR;

            const bU = bPrev[col];
            let bP = bL + bU - bUL;
            if (bP < -32768) bP = -32768; else if (bP > 32767) bP = 32767;
            const bZ = raw[bLo + p] | (raw[bHi + p] << 8);
            const dB = ((bP + ((bZ >>> 1) ^ -(bZ & 1))) << 16) >> 16;
            bUL = bU; bL = dB; bPrev[col] = dB;

            const hr = (g + dR) & 0xffff;
            const hb = (g + dB) & 0xffff;
            const r11 = hr & 0x8000 ? 0 : Math.min(0x7bf, (hr + 8) >>> 4);
            const g11 = g & 0x8000 ? 0 : Math.min(0x7bf, (g + 8) >>> 4);
            const b10 = hb & 0x8000 ? 0 : Math.min(0x3df, (hb + 16) >>> 5);
            out[rowOff + col] = (r11 | (g11 << 11) | (b10 << 22)) >>> 0;
            p++;
          }
        }
        bo += m * 6;
      }
      return out;
    }
  }
  const u16 = decodeLightmap(buffer);
  const n = u16.length >>> 2;
  const out = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i << 2;
    const hr = u16[o], hg = u16[o + 1], hb = u16[o + 2];
    const r11 = hr & 0x8000 ? 0 : Math.min(0x7bf, (hr + 8) >>> 4);
    const g11 = hg & 0x8000 ? 0 : Math.min(0x7bf, (hg + 8) >>> 4);
    const b10 = hb & 0x8000 ? 0 : Math.min(0x3df, (hb + 16) >>> 5);
    out[i] = (r11 | (g11 << 11) | (b10 << 22)) >>> 0;
  }
  return out;
}

/** Decodes `encodeLightmap` (`LMB2`, `LMB1`, or legacy raw Uint16Array) back to Uint16Array. */
export function decodeLightmap(buffer) {
  if (buffer.byteLength >= 8) {
    const dv = new DataView(buffer);
    const magic = dv.getUint32(0, true);
    if (magic === LM3_MAGIC) {
      const r11 = decodeLightmapR11(buffer);
      const out = new Uint16Array(r11.length * 4);
      for (let i = 0; i < r11.length; i++) {
        const w = r11[i];
        const o = i << 2;
        out[o] = (w & 0x7ff) << 4;
        out[o + 1] = ((w >>> 11) & 0x7ff) << 4;
        out[o + 2] = ((w >>> 22) & 0x3ff) << 5;
        out[o + 3] = 0x3c00;
      }
      return out;
    }
    if (magic === LM2_MAGIC) {
      if (buffer.byteLength < 12) throw new Error('lightmap: cut short');
      const width = dv.getUint16(4, true);
      const height = dv.getUint16(6, true);
      const boxCount = dv.getUint16(8, true);
      const headLen = 12 + boxCount * 8;
      if (buffer.byteLength < headLen) throw new Error('lightmap: cut short');
      const raw = new Uint8Array(buffer);
      const out = new Uint16Array(width * height * 4);
      for (let i = 3; i < out.length; i += 4) out[i] = 0x3c00;
      let ho = 12;
      let bo = headLen;
      for (let bi = 0; bi < boxCount; bi++) {
        const x0 = dv.getUint16(ho, true);
        const y0 = dv.getUint16(ho + 2, true);
        const bw = dv.getUint16(ho + 4, true);
        const bh = dv.getUint16(ho + 6, true);
        ho += 8;
        const m = bw * bh;
        if (bo + m * 6 > buffer.byteLength) throw new Error('lightmap: cut short');
        const gPrev = new Uint16Array(bw);
        const rPrev = new Int16Array(bw);
        const bPrev = new Int16Array(bw);
        const gLo = bo;
        const gHi = bo + m;
        const rLo = bo + 2 * m;
        const rHi = bo + 3 * m;
        const bLo = bo + 4 * m;
        const bHi = bo + 5 * m;
        let p = 0;
        for (let row = 0; row < bh; row++) {
          const rowOff = ((y0 + row) * width + x0) * 4;
          let gL = 0;
          let gUL = 0;
          let rL = 0;
          let rUL = 0;
          let bL = 0;
          let bUL = 0;
          for (let col = 0; col < bw; col++) {
            const gU = gPrev[col];
            let gP = gL + gU - gUL;
            if (gP < 0) gP = 0;
            else if (gP > 65535) gP = 65535;
            const gZ = raw[gLo + p] | (raw[gHi + p] << 8);
            const g = (gP + ((gZ >>> 1) ^ -(gZ & 1))) & 0xffff;
            gUL = gU;
            gL = g;
            gPrev[col] = g;

            const rU = rPrev[col];
            let rP = rL + rU - rUL;
            if (rP < -32768) rP = -32768;
            else if (rP > 32767) rP = 32767;
            const rZ = raw[rLo + p] | (raw[rHi + p] << 8);
            const dR = ((rP + ((rZ >>> 1) ^ -(rZ & 1))) << 16) >> 16;
            rUL = rU;
            rL = dR;
            rPrev[col] = dR;

            const bU = bPrev[col];
            let bP = bL + bU - bUL;
            if (bP < -32768) bP = -32768;
            else if (bP > 32767) bP = 32767;
            const bZ = raw[bLo + p] | (raw[bHi + p] << 8);
            const dB = ((bP + ((bZ >>> 1) ^ -(bZ & 1))) << 16) >> 16;
            bUL = bU;
            bL = dB;
            bPrev[col] = dB;

            const o = rowOff + col * 4;
            out[o] = (g + dR) & 0xffff;
            out[o + 1] = g;
            out[o + 2] = (g + dB) & 0xffff;
            p++;
          }
        }
        bo += m * 6;
      }
      return out;
    }
    if (magic === LM_MAGIC) {
      const n = dv.getUint32(4, true);
      if (buffer.byteLength !== 8 + n * 2) throw new Error('lightmap: cut short');
      const out = new Uint16Array(n);
      unfilterInto(new Uint8Array(buffer, 8, n * 2), out, 4, 1);
      return out;
    }
  }
  return new Uint16Array(buffer);
}
