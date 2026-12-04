/**
 * (0.4.56) The built house (houseWorker.js `build`) as one binary blob and
 * back, byte for byte: a JSON header of the object's shape, each typed
 * array replaced by its kind, offset and length, then the arrays' bytes,
 * each aligned to 8. Made at build time by scripts/house-prebuild.mjs
 * (public/house/house.bin.gz), read by the worker in place of building.
 */
const KINDS = { Float32Array, Uint32Array, Uint16Array, Uint8Array, Int8Array, Int16Array, Int32Array, Float64Array };
const MAGIC = 0x48424c42; // 'HBLB'

export function encodeHouse(value) {
  const arrays = [];
  let at = 0;
  const shape = v => {
    if (ArrayBuffer.isView(v)) {
      const kind = v.constructor.name;
      if (!KINDS[kind]) throw new TypeError(`houseBlob: ${kind}`);
      at = Math.ceil(at / 8) * 8;
      const d = { $a: kind, o: at, n: v.length };
      arrays.push([at, v]);
      at += v.byteLength;
      return d;
    }
    if (Array.isArray(v)) return v.map(shape);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]));
    return v;
  };
  const header = new TextEncoder().encode(JSON.stringify(shape(value)));
  const start = Math.ceil((8 + header.length) / 8) * 8;
  const out = new Uint8Array(start + at);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, MAGIC, true);
  dv.setUint32(4, header.length, true);
  out.set(header, 8);
  for (const [o, v] of arrays) out.set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength), start + o);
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
      // Each array its own buffer (the worker transfers them one by one).
      return new K(buffer.slice(start + v.o, start + v.o + v.n * K.BYTES_PER_ELEMENT));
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
 * ~halved). The same object, array for array.
 */
export async function decodeHouseStream(stream) {
  const reader = stream.getReader();
  let pending = []; // chunks before the header is whole
  let pendingLen = 0;
  let targets = null; // [absolute start, bytes view], by start
  let value = null;
  let ti = 0;
  let pos = 0; // the absolute offset of the next chunk's first byte
  const take = chunk => {
    let at = 0; // into chunk
    while (at < chunk.length && ti < targets.length) {
      const [s, bytes] = targets[ti];
      const abs = pos + at;
      const end = s + bytes.length;
      if (abs >= end) {
        ti++;
        continue;
      }
      if (abs < s) {
        at += Math.min(chunk.length - at, s - abs);
        continue;
      }
      const n = Math.min(end - abs, chunk.length - at);
      bytes.set(chunk.subarray(at, at + n), abs - s);
      at += n;
      if (abs + n >= end) ti++;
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
        targets.push([start + v.o, new Uint8Array(arr.buffer)]);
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
  if (last && pos < last[0] + last[1].length) throw new Error('houseBlob: cut short');
  return value;
}
