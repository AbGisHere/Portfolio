/**
 * Zero-dependency shipped lightmap URL metadata for houseWorker.js so the
 * worker can kick off `/lightmap/lightmap.bin.gz` in parallel with
 * `/house/house.bin.gz` without importing houseShader.js or houseLightmap.js.
 * Keep in sync with `LIGHTMAP_BAKED.hash` in `lightmapBaked.js`.
 */
export const LIGHTMAP_BAKED_HASH = 'a7b7ff097211b0a5';
export const LIGHTMAP_BAKED_URL = `/lightmap/lightmap.bin.gz?h=${LIGHTMAP_BAKED_HASH}`;
