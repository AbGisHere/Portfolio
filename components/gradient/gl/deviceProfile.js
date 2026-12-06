/**
 * (0.5.16, 0.6.22) Where the site chooses how a device gets to the picture
 * (download or compute, and motion/pixel budgets), never degrading settled
 * desktop or flagship stills. One profile, read once; one function per choice.
 */
let profile = null;

// Known budget mobile GPUs observed via BrowserStack real-device profiling:
// Adreno 3xx/4xx/5xx/61x/62x/63x (e.g. Moto G71 & Tab A9+ Adreno 619),
// Mali-G3x/G5x/G68 & Mali-T6xx/T7xx/T8xx (e.g. Galaxy M32 Mali-G57),
// PowerVR GE8xxx. Never matches desktop GPUs, Apple Silicon, or flagship
// Adreno 7xx/8xx / Mali-G7x/G7xx / PowerVR D-Series.
const BUDGET_GPU_RE = /Adreno\s*\(TM\)\s*(?:[345]\d\d|6[0123]\d)\b|Mali-(?:G(?:3[12]|5[127]|68)|T[678]\d\d)\b|PowerVR.*GE8\d{3}/i;

export function deviceProfile() {
  if (profile) return profile;
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const c = nav.connection;
  profile = {
    // A metered or slow link: downloads cost more than computing.
    slowLink: !!(c && (c.saveData || (c.effectiveType && c.effectiveType !== '4g'))),
    touch: typeof matchMedia !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches,
    memory: nav.deviceMemory ?? null,
    cores: nav.hardwareConcurrency ?? null,
    gpu: null,
    tier: 'standard',
  };
  return profile;
}

/** Classify the active WebGL2 GPU once after context creation. */
export function initDeviceGpu(gl) {
  const p = deviceProfile();
  if (!gl || p.gpu !== null) return p;
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    p.gpu = renderer;
    p.tier = p.touch && BUDGET_GPU_RE.test(renderer) ? 'budget' : 'standard';
  } catch {
    p.gpu = '';
  }
  return p;
}

/** True on touch devices with budget-tier mobile GPUs (Adreno 61x, Mali-G5x, etc.). */
export function isBudgetGpu() {
  return deviceProfile().tier === 'budget';
}

/** (0.5.16, H1) The house's lightmap: the shipped bake, or baked here. */
export function wantsShippedLightmap() {
  return !deviceProfile().slowLink;
}
