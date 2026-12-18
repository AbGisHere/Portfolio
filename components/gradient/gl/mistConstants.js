/**
 * Constants shared between MistCanvas.jsx and the lazy-loaded 2D mist fallback
 * shaders (mistShader.js, crestShader.js, hashTable.js).
 */

/** Shader features `?off=` can compile out, to profile what a frame costs
 * (harness only: without the flag, no define and no cost). */
export const OFF_FLAGS = ['skip', 'wash', 'bodies', 'ridges', 'slope', 'light', 'rim', 'meadow', 'veil', 'air', 'grain'];

export const MAX_RIDGES = 9; // "Ranges" tops out at 9
