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
// or download the procedural house builder or GLSL shader graph in the worker.
import { decodeHouseStream, decodeLightmapR11 } from './houseBlob';
import { loadStoredLightmap } from './lightmapCache';
import { buildUnderIndices, houseLightData } from './houseLightData';
import { LIGHTMAP_BAKED_URL } from './lightmapBakedMeta';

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
  if (process.env.NODE_ENV !== 'production') return false;
  const c = self.navigator?.connection;
  if (c && (c.saveData || (c.effectiveType && c.effectiveType !== '4g'))) return false;
  return true;
};

const validHouseMeshes = meshes =>
  meshes?.house?.vertices && meshes.house.tables && meshes.house.leaves && meshes.curtains?.vertices ? meshes : null;

const prebuilt = async () => {
  if (!canPrebuilt()) return null;
  const q = `w=${encodeURIComponent(self.location.pathname)}`;
  // Prefer max-level precompressed Brotli (decompressed natively in the
  // browser's network stack via Content-Encoding: br, no DecompressionStream).
  // Abort immediately if the host dropped Content-Encoding: br or the first
  // chunk's magic bytes fail, so we never finish downloading an unusable blob
  // before falling back to house.bin.gz.
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  try {
    const res = await fetch(`/house/house.bin.br?${q}`, ac ? { signal: ac.signal } : undefined);
    const ce = res.headers.get('content-encoding');
    if (res.ok && res.body && (!ce || /\bbr\b/i.test(ce))) {
      const meshes = validHouseMeshes(await decodeHouseStream(res.body));
      if (meshes) return meshes;
    }
    ac?.abort();
  } catch {
    ac?.abort();
  }
  if (typeof DecompressionStream === 'undefined') return null;
  const res = await fetch(`/house/house.bin.gz?${q}`);
  if (!res.ok || !res.body) return null;
  // (0.6.7) Decoded as it unzips, into each array's own buffer.
  return validHouseMeshes(await decodeHouseStream(res.body.pipeThrough(new DecompressionStream('gzip'))));
};

const build = async () => {
  const { buildHouse } = await import('./houseBuild');
  return buildHouse();
};

const send = ({ house, curtains }, cached, key, lightmapData, lights) => {
  const underIndices = house.underIndices instanceof Uint32Array ? house.underIndices : buildUnderIndices(house);
  if (underIndices) house.underIndices = underIndices;
  return self.postMessage(
    { house, curtains, cached, key, lightmapData, lightData: lights?.data ?? null, lmKey: lights?.key ?? null },
    [...(underIndices ? [underIndices.buffer] : []), ...(lightmapData ? [lightmapData.buffer] : []), ...(lights?.data ? [lights.data.data.buffer] : []), house.vertices.buffer, house.tables.normals.buffer, house.tables.scalars.buffer, house.indices.buffer, house.runs.first.buffer, house.runs.count.buffer, house.runs.box.buffer, house.runs.variant.buffer, ...house.leaves.flatMap(l => [l.data.buffer, l.runs.first.buffer, l.runs.count.buffer, l.runs.box.buffer]), curtains.vertices.buffer, curtains.indices.buffer],
  );
};

const LM_MAGICS = new Set([0x31424d4c, 0x32424d4c, 0x33424d4c]);
const hasLightmapMagic = buf => buf && buf.byteLength >= 8 && LM_MAGICS.has(new DataView(buf).getUint32(0, true));

const shippedLightmap = async (url, signal) => {
  if (!url) return null;
  const opts = signal ? { signal } : undefined;
  const brUrl = url.replace(/\.bin\.gz(?=\?|$)/, '.bin.br');
  if (brUrl !== url) {
    try {
      const res = await fetch(brUrl, opts);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        if (signal?.aborted) return null;
        if (hasLightmapMagic(buf)) return decodeLightmapR11(buf);
      }
    } catch {
      if (signal?.aborted) return null;
    }
  }
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const res = await fetch(url, opts);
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
    // Kick off immutable prebuilt house & shipped lightmap fetches immediately
    // BEFORE CPU light generation or IDB open so network & decode overlap with
    // houseLightData(). On low-memory touch devices (`lowMem`), defer decoding
    // the shipped lightmap until `prebuiltPromise` finishes so peak RAM never
    // overlaps house.bin scratch buffers with the 4–6 MB lightmap decode.
    const lowMem = Boolean(e.data?.lowMem);
    const prebuiltPromise = tryPrebuilt ? prebuilt().catch(() => null) : null;
    let baked = e.data?.baked ?? null;
    const prodBaked = process.env.NODE_ENV === 'production' && e.data?.wantBaked && !baked && LIGHTMAP_BAKED_URL;
    if (prodBaked) baked = LIGHTMAP_BAKED_URL;
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let shippedPromise = baked && !lowMem ? shippedLightmap(baked, ac?.signal) : null;
    const startShipped = () => {
      if (!shippedPromise && baked) shippedPromise = shippedLightmap(baked, ac?.signal);
      return shippedPromise;
    };

    let lights = null;
    let lmKey = e.data?.lightmap ?? null;
    if (e.data?.lights) {
      try {
        const data = houseLightData();
        lights = { data: { width: data.width, height: data.height, data: data.data }, key: null };
      } catch {
        lights = null;
      }
    }
    // Resolve lightmap: in production with shipped lightmap, avoid importing
    // houseLightmap.js / houseShader.js unless the shipped fetch fails or was
    // disabled (`?lmbaked=0` / slow link / dev shader hash check).
    const lightmap = (async () => {
      if (lowMem && prebuiltPromise) await prebuiltPromise;
      if (!shippedPromise && e.data?.wantBaked && !baked) {
        try {
          const { bakedLightmapUrl } = await import('./lightmapBaked');
          baked = bakedLightmapUrl();
          if (baked) shippedPromise = shippedLightmap(baked, ac?.signal);
        } catch {
          baked = null;
        }
      }
      if (lmKey) {
        const kept = await loadStoredLightmap(`${key}#${lmKey}`).catch(() => null);
        if (kept) {
          ac?.abort();
          return kept;
        }
        const sp = startShipped();
        return sp ? await sp : null;
      }
      const sp = startShipped();
      if (sp) {
        const shipped = await sp;
        if (shipped) return shipped;
      }
      if (lights && e.data?.lmContext) {
        try {
          const { lightmapHashOf } = await import('./houseLightmap');
          lmKey = lights.key = lightmapHashOf(lights.data.data, ...e.data.lmContext);
          return await loadStoredLightmap(`${key}#${lmKey}`).catch(() => null);
        } catch {
          return null;
        }
      }
      return null;
    })();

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
