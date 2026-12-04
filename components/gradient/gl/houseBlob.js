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

// Filter rules by path in the built house object: [columns, zigzagDelta].
function filterFor(path, v) {
  let cols = 0;
  let delta = 0;
  if (path === 'house.vertices' && v instanceof Uint32Array) { cols = 5; delta = 1; }
  else if (path === 'house.indices' && v instanceof Uint32Array) { cols = 1; delta = 1; }
  else if (path === 'house.tables.normals' && v instanceof Float32Array) { cols = 3; delta = 0; }
  else if (path.startsWith('house.leaves[') && path.endsWith('].data') && v instanceof Float32Array) { cols = 14; delta = 0; }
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
  let targets = null; // [absolute start, target bytes, dest typed array, filter]
  let value = null;
  let ti = 0;
  let pos = 0; // the absolute offset of the next chunk's first byte
  const finishTarget = t => {
    if (t[3]) {
      unfilterInto(t[1] ?? new Uint8Array(0), t[2], t[3][0], t[3][1]);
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
    const back = v => {
      if (v && typeof v === 'object' && '$a' in v) {
        const K = KINDS[v.$a];
        const arr = new K(v.n);
        if (v.$f) {
          targets.push([start + v.o, null, arr, v.$f, arr.byteLength]);
        } else {
          targets.push([start + v.o, new Uint8Array(arr.buffer), null, null, arr.byteLength]);
        }
        return arr;
      }
      if (Array.isArray(v)) return v.map(back);
      if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)]));
      return v;
    };
    value = back(shape);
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
 * (0.6.12) Lossless wire encoding for the RGBA16F baked lightmap: 8-byte
 * header (`LMB1` + u16 length) + 4-channel deinterleave + u16 zigzag delta
 * + 2-byte plane shuffle (~37% smaller gzipped, bit-for-bit identical).
 */
export function encodeLightmap(u16) {
  const src = u16 instanceof Uint16Array ? u16 : new Uint16Array(u16.buffer, u16.byteOffset, u16.byteLength / 2);
  const body = filterArray(src, 4, 1);
  const out = new Uint8Array(8 + body.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, LM_MAGIC, true);
  dv.setUint32(4, src.length, true);
  out.set(body, 8);
  return out;
}

/** Decodes `encodeLightmap` (or legacy raw Uint16Array bytes) back to Uint16Array. */
export function decodeLightmap(buffer) {
  if (buffer.byteLength >= 8) {
    const dv = new DataView(buffer);
    if (dv.getUint32(0, true) === LM_MAGIC) {
      const n = dv.getUint32(4, true);
      if (buffer.byteLength !== 8 + n * 2) throw new Error('lightmap: cut short');
      const out = new Uint16Array(n);
      unfilterInto(new Uint8Array(buffer, 8, n * 2), out, 4, 1);
      return out;
    }
  }
  return new Uint16Array(buffer);
}
