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
import { buildHouse } from './houseBuild';
import { decodeHouseStream, decodeLightmap } from './houseBlob';
import { loadStoredLightmap } from './lightmapCache';
import { houseLightData } from './houseShader';
import { lightmapHashOf } from './houseLightmap';
import { bakedLightmapUrl } from './lightmapBaked';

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
const prebuilt = async () => {
  if (process.env.NODE_ENV !== 'production' || typeof DecompressionStream === 'undefined') return null;
  const c = self.navigator?.connection;
  if (c && (c.saveData || (c.effectiveType && c.effectiveType !== '4g'))) return null;
  const res = await fetch(`/house/house.bin.gz?w=${encodeURIComponent(self.location.pathname)}`);
  if (!res.ok || !res.body) return null;
  // (0.6.7) Decoded as it unzips, into each array's own buffer.
  const meshes = await decodeHouseStream(res.body.pipeThrough(new DecompressionStream('gzip')));
  return meshes?.house?.vertices && meshes.house.tables && meshes.house.leaves && meshes.curtains?.vertices ? meshes : null;
};

const build = async () => {
  if (self.__noPrebuilt !== true) {
    try {
      const m = await prebuilt();
      if (m) return m;
    } catch {
      // built below
    }
  }
  return buildHouse();
};

const send = ({ house, curtains }, cached, key, lightmapData, lights) => self.postMessage(
  { house, curtains, cached, key, lightmapData, lightData: lights?.data ?? null, lmKey: lights?.key ?? null },
  [...(lightmapData ? [lightmapData.buffer] : []), ...(lights?.data ? [lights.data.data.buffer] : []), house.vertices.buffer, house.tables.normals.buffer, house.tables.scalars.buffer, house.indices.buffer, house.runs.first.buffer, house.runs.count.buffer, house.runs.box.buffer, house.runs.variant.buffer, ...house.leaves.flatMap(l => [l.data.buffer, l.runs.first.buffer, l.runs.count.buffer, l.runs.box.buffer]), curtains.vertices.buffer, curtains.indices.buffer],
);

const shippedLightmap = async url => {
  if (!url || typeof DecompressionStream === 'undefined') return null;
  try {
    const res = await fetch(url);
    if (!res.ok || !res.body) return null;
    const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return decodeLightmap(buf);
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
    // (0.6.7) The lights' data, the stored bake's key and the shipped bake's
    // URL worked out here, not on the page (`lights`; ~80 ms of its main
    // thread as the house started loading): the data goes back with the mesh.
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
    // (Read beside the mesh; null on any failure.)
    const kept = lmKey ? loadStoredLightmap(`${key}#${lmKey}`).catch(() => null) : Promise.resolve(null);
    const lightmap = kept.then(d => d ?? shippedLightmap(baked));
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
    self.__noPrebuilt = e.data?.prebuilt === false;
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
