/**
 * Lazy-loaded barrel for the 2D mist fallback shaders and crest hash table,
 * imported dynamically by MistCanvas.jsx only when 3D peaks are unavailable
 * (`!extFloat`) or explicitly disabled (`?peaks=0`).
 */
export { FRAGMENT, VERTEX } from './mistShader';
export { CREST_FRAGMENT, CREST_VERTEX } from './crestShader';
export { buildHashTable } from './hashTable';
