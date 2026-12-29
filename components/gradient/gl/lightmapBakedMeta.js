/**
 * Zero-dependency shipped lightmap URL metadata for houseWorker.js so the
 * worker can kick off `/lightmap/lightmap.bin.gz` in parallel with
 * `/house/house.bin.gz` without importing houseShader.js or houseLightmap.js.
 * Keep in sync with `LIGHTMAP_BAKED.hash` in `lightmapBaked.js`.
 */
export const LIGHTMAP_BAKED_HASH = '4b662b0899a9aa87';
export const LIGHTMAP_BAKED_URL = `/lightmap/lightmap.bin.gz?h=${LIGHTMAP_BAKED_HASH}`;
