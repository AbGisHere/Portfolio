/**
 * (0.4.13) The house's mesh and its curtains' (houseMesh.js, houseRooms.js),
 * built off the main thread when the visitor approaches the desk or enters
 * the house directly. Readiness holds cover unfinished preparation. Answers
 * one message with both meshes, transferring their buffers without copying.
 *
 * (0.4.44) Kept in the browser (IndexedDB) after the first build, so a
 * return visit skips it. The key is this worker's own script URL: the
 * bundler names it by a hash of its content, which holds all the mesh's
 * code, so any change to the house builds afresh. Older entries are
 * dropped. Any failure (private mode, quota, no IndexedDB) just builds.
 * The message `{ cache: false }` (`?housecache=0`) skips it both ways.
 *
 * (0.4.57) It also reads the baked lightmap kept beside it (lightmapCache.js)
 * under its own URL and the message's `lightmap` (the bake's hash; null:
 * `?lmcache=0`), sent with the mesh as `lightmapData`, with `key` (that URL)
 * for the page to store a fresh bake under.
 *
 * (0.5.16) Without a stored bake, the one shipped with the site
 * (lightmapBaked.js; the message's `baked`, its URL, or null), fetched and
 * unzipped here; any failure leaves the page to bake.
 */
// Lazy-imported on fallback only so prebuilt production visits never parse
// or download the 193 KB procedural house builder graph inside the worker.
import { decodeHouseStream, decodeLightmapR11 } from './houseBlob';
import { loadStoredLightmap } from './lightmapCache';
import { houseLightData } from './houseShader';
import { HOUSE_PART, POOL } from './houseShape';
import { PACKED_WORDS } from './houseVertices';
import { lightmapHashOf } from './houseLightmap';
import { bakedLightmapUrl } from './lightmapBaked';

// Filter the ~92 underwater pool-tile triangles off the main thread so
// houseProgram() never scans 1.55M indices synchronously on mobile.
const buildUnderIndices = hm => {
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
};

const DB = 'portfolio-house';
const STORE = 'mesh';
// (Bump when the stored record's shape changes: older records are ignored.)
const MESH_CACHE_V = 1;

const open = () => new Promise((resolve, reject) => {
  const req = indexedDB.open(DB, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE);
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

const done = tx => new Promise((resolve, reject) => {
  tx.oncomplete = resolve;
  tx.onerror = tx.onabort = () => reject(tx.error);
});

const read = async (db, key) => new Promise((resolve, reject) => {
  const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
  req.onsuccess = () => resolve(req.result ?? null);
  req.onerror = () => reject(req.error);
});

// (Stored before the buffers are transferred: `put` clones them at once.)
const write = (db, key, value) => {
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  store.clear();
  store.put(value, key);
  return done(tx);
};

// (0.4.56) The house built at build time (scripts/house-prebuild.mjs),
// fetched and unzipped in place of building, where it's quicker: not in
// dev (its file may be stale), not on Save-Data or a slow link, and only
// where the browser can unzip a stream. Any failure builds. The query is
// this worker's own URL (its content hash), so a new house is fetched
// fresh past any HTTP cache.
const canPrebuilt = () => {
  if (process.env.NODE_ENV !== 'production' || typeof DecompressionStream === 'undefined') return false;
  const c = self.navigator?.connection;
  if (c && (c.saveData || (c.effectiveType && c.effectiveType !== '4g'))) return false;
  return true;
};

const prebuilt = async () => {
  if (!canPrebuilt()) return null;
  const res = await fetch(`/house/house.bin.gz?w=${encodeURIComponent(self.location.pathname)}`);
  if (!res.ok || !res.body) return null;
  // (0.6.7) Decoded as it unzips, into each array's own buffer.
  const meshes = await decodeHouseStream(res.body.pipeThrough(new DecompressionStream('gzip')));
  return meshes?.house?.vertices && meshes.house.tables && meshes.house.leaves && meshes.curtains?.vertices ? meshes : null;
};

const build = async () => {
  const { buildHouse } = await import('./houseBuild');
  return buildHouse();
};

const send = ({ house, curtains }, cached, key, lightmapData, lights) => {
  const underIndices = buildUnderIndices(house);
  if (underIndices) house.underIndices = underIndices;
  return self.postMessage(
    { house, curtains, cached, key, lightmapData, lightData: lights?.data ?? null, lmKey: lights?.key ?? null },
    [...(underIndices ? [underIndices.buffer] : []), ...(lightmapData ? [lightmapData.buffer] : []), ...(lights?.data ? [lights.data.data.buffer] : []), house.vertices.buffer, house.tables.normals.buffer, house.tables.scalars.buffer, house.indices.buffer, house.runs.first.buffer, house.runs.count.buffer, house.runs.box.buffer, house.runs.variant.buffer, ...house.leaves.flatMap(l => [l.data.buffer, l.runs.first.buffer, l.runs.count.buffer, l.runs.box.buffer]), curtains.vertices.buffer, curtains.indices.buffer],
  );
};

const shippedLightmap = async (url, signal) => {
  if (!url || typeof DecompressionStream === 'undefined') return null;
  try {
    const res = await fetch(url, signal ? { signal } : undefined);
    if (!res.ok || !res.body) return null;
    const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if (signal?.aborted) return null;
    return decodeLightmapR11(buf);
  } catch {
    return null;
  }
};

// (Only inside a worker: the unit tests import every module here.)
if (typeof self !== 'undefined') {
  // (Any throw reaches the page as { error }; it builds the house itself.)
  self.onerror = ev => {
    self.postMessage({ error: String(ev?.message || ev) });
  };
  self.onmessage = e => run(e).catch(err => {
    self.postMessage({ error: String(err?.message || err) });
  });
  const run = async e => {
    // (Not in dev: the stored house could be stale against edited code.)
    const useCache = e.data?.cache !== false && typeof indexedDB !== 'undefined' && process.env.NODE_ENV === 'production';
    const key = self.location.href;
    const tryPrebuilt = e.data?.prebuilt !== false && canPrebuilt();
    // Kick off immutable prebuilt house fetch immediately BEFORE CPU light
    // generation or IDB open so network & decode overlap with houseLightData().
    const prebuiltPromise = tryPrebuilt ? prebuilt().catch(() => null) : null;

    let lights = null;
    let lmKey = e.data?.lightmap ?? null;
    let baked = e.data?.baked ?? null;
    if (e.data?.lights) {
      try {
        const data = houseLightData();
        lights = { data: { width: data.width, height: data.height, data: data.data }, key: null };
        if (e.data.lmContext) lmKey = lights.key = lightmapHashOf(data.data, ...e.data.lmContext);
        if (e.data.wantBaked) baked = bakedLightmapUrl();
      } catch {
        lights = null;
      }
    }
    // Start shipped lightmap fetch in parallel with IDB lookup, aborting the
    // shipped fetch/decode immediately if IDB already holds a stored bake.
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const keptPromise = lmKey ? loadStoredLightmap(`${key}#${lmKey}`).catch(() => null) : Promise.resolve(null);
    const shippedPromise = baked ? shippedLightmap(baked, ac?.signal) : Promise.resolve(null);
    const lightmap = keptPromise.then(d => {
      if (d) {
        ac?.abort();
        return d;
      }
      return shippedPromise;
    });

    // Fast path: prebuilt immutable HTTP-cached binary decodes in ~25 ms
    // without cold IDB open or 14.6 MB structured-clone write stalls.
    if (prebuiltPromise) {
      const pre = await prebuiltPromise;
      if (pre) {
        send(pre, false, key, await lightmap, lights);
        self.postMessage({ stored: true });
        return;
      }
    }

    let db = null;
    if (useCache) {
      try {
        db = await open();
        const rec = await read(db, key);
        const hit = rec?.v === MESH_CACHE_V ? rec.meshes : null;
        if (hit?.house?.vertices && hit.house.tables && hit.house.leaves && hit?.curtains?.vertices) {
          db.close();
          db = null;
          send(hit, true, key, await lightmap, lights);
          self.postMessage({ stored: true });
          return;
        }
      } catch {
        try {
          db?.close();
        } catch {
          // already closed
        }
        db = null;
      }
    }
    let meshes;
    try {
      meshes = await build();
    } catch (err) {
      db?.close();
      throw err;
    }
    let stored = null;
    if (db) {
      try {
        stored = write(db, key, { v: MESH_CACHE_V, meshes }).finally(() => db.close());
      } catch {
        db.close();
        stored = null;
      }
    }
    send(meshes, false, key, await lightmap, lights);
    // (The page ends this worker only once the store is written.)
    await stored?.catch(() => {});
    self.postMessage({ stored: true });
  };
}
