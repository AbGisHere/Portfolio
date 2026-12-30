'use client';

import { wallpaperCalm } from '../../mac/motionStore';
import { islandPillHidden } from '../../mac/islandStore';
import { PEAKS_ALL_FS, PEAKS_BAKE_FS, PEAKS_COARSE_FS, PEAKS_CONSTS_FS, PEAKS_GEO_FS, PEAKS_GEO_LEAN_FS, PEAKS_HOR_FS, PEAKS_LIT_FS, PEAKS_MIX_FS, PEAKS_VS, flowNoise } from './peaksShader';
import { BAKE as PEAKS_BAKE, BEARINGS as PEAKS_BEARINGS, SHELF as PEAKS_SHELF, peaksCameraAt } from '../peaks';
const PEAKS_BEARINGS_F32 = new Float32Array(PEAKS_BEARINGS);
import { useEffect, useRef } from 'react';
import { createPassProfiler } from './passProfiler';
import { createGpuCompletion } from './gpuCompletion';
import { MAX_RIDGES, OFF_FLAGS } from './mistConstants';
const VEC3_NEG_X = new Float32Array([-1, 0, 0]);
const VEC2_ZERO = new Float32Array([0, 0]);
const VEC2_NO_FLOWER = new Float32Array([-2, -1]);
import { QUALITY, adaptiveQuality } from './adaptiveQuality';
import { countInFlight, createCompilePacer, createPreparationQueue, disposePassProgram, pollPassProgram, startPassProgram } from './passPreparation';
import {
  FAR_VEIL,
  GRAIN_SIZE,
  MAX_DPR,
  alternate,
  bakeSky,
  crestExtension,
  grainOpacity,
  grainTexels,
  layout,
  mistOf,
  rimWidth,
  sampleCrest,
  sunColour,
  veilAlpha,
  veilSpeedScale,
  veilTiming,
} from './mistGeometry';
import { hexToRgb, mix, rgb01, rgbToHex } from '../colour';
import { MOON_SIZE, moonFace } from '../moonFace';
import { GEO, beginOrbit, ease, orbitScene } from '../orbit';
import { sceneAt } from '../scene';
import { DEPTH, DESK_BOX as DESK_TOP, boxSeen, cameraMetres, deskWidest, groundAt, pitchSpan, planeAt, toVirtual } from '../deskCamera';
import { FLOWERS, FOOT_MIST, GRASS, GRASS_HAZE } from './deskConstants';
import { MAX_PRINTS, REACH, createWalker } from './footsteps';
import { bootOf, seeded } from './bootPrint';
import { LAPTOP } from './laptopShape';
import { TABLET, duoPose } from './tabletShape';
import { LAMP, LAMP_POSE, lampAt, lampClear, lampHitOn, lampSegments, makeFlicker } from './lampShape';
import { cacheUniforms } from './uniformCache';
import { HOUSE_BOUNDS, HOUSE_PART, HOUSE_SPLIT, HOUSE_VARIANTS, MOUND, POOL, SPLIT_MAIN, SPLIT_OF, moundY } from './houseShape';

// (0.4.13) The pool's and the hill's boxes (metres), for whether they're in
// the frame.
const POOL_BOX = [[POOL.at[0] - POOL.w / 2 - 0.5, POOL.at[1] - POOL.deep - 0.2, POOL.at[2] - POOL.d / 2 - 0.5], [POOL.at[0] + POOL.w / 2 + 0.5, POOL.at[1] + 0.3, POOL.at[2] + POOL.d / 2 + 0.5]];
const MOUND_BOX = [[MOUND.at[0] - MOUND.r[0] * 1.12, 0, MOUND.at[1] - MOUND.r[1] * 1.12], [MOUND.at[0] + MOUND.r[0] * 1.12, MOUND.h, MOUND.at[1] + MOUND.r[1] * 1.12]];
// Generous box covering desk, device, dragged lamp poses, props, shadow & steam.
const DESK_BOX = [[-1.4, -0.1, -1.2], [1.4, 1.8, 1.2]];
const STEAM_BOX = [[0.18, 0.72, -0.32], [0.48, 1.25, -0.02]];
import { initDeviceGpu, isBudgetGpu, wantsShippedLightmap } from './deviceProfile';
import {
  DESCENT_VEIL,
  DRIFT_GAIN_MAX,
  WIND,
  descentWidest,
  driftGains,
  veilAt,
} from '../camera';
import { getDescent, isGliding, isPinned, pinDescent, subscribeDescent } from '../../scroll/descent';
import { sceneBarShare } from '../../scroll/letterbox';
import { getHouseTimes, setHouseReadiness } from '../../scroll/houseReadiness';
import { setIntroLock } from '../../scroll/intro';
import { CONTACT_STOPS } from '../../scroll/stops';
import { getFreeCam, setFreeCam, subscribeFreeCam } from '../freeCam';
import { publishSunSpot } from '../sunSpot';
import { publishLampSpot } from '../lampSpot';
import { footWanted, giveFoot, setFootKick } from '../sceneFoot';
import { duoScreenQuad, getDuoLayWidth, getEmbedScreenEl, getLaptopLayWidth, getScreenPointer, laptopScreenQuad, publishDuoRest, publishDuoSpot, publishLaptopRest, publishScreenSpot, requestOsPrepaint, sceneSlidesTill } from '../screenSpot';
import { glassPanes, subscribeGlassKick, easeTint, paneRadius, glassLive, beginLayoutReads, layoutBoxIn, endLayoutReads, isOsDragging } from '../../mac/glassStore';
import { getLampPose, subscribeLampPose } from '../lampPose';
import { treeSeed } from '../treeSeed';
import { grainTile, layGrain } from '../grainLayer';
import styles from './MistCanvas.module.css';

const SKY_TEXELS = 1024;
// (0.2.4) The shader's cost grows with device pixels, so past a 4K frame
// the resolution scales down instead (a 5K display at 2× would be 14.7 M; a
// 16" laptop at 2× is 7.7 M, under it): the scene is haze, blur and soft
// edges, which hide the difference.
const MAX_PIXELS = 3840 * 2160;
// At rest (no scroll, switch or spring), the idle drift, the wind and the
// veils redraw together at most this often (0.2.4: was 60 for the crests,
// and every frame a veil moved). At the drift's fastest a ridge moves about
// .09 px per update, so it looks the same, and the GPU gets to rest between.
const IDLE_HZ = 30;
// (0.6.22) Pool water & caustics at rest on touch devices: 30 Hz matches IDLE_HZ
// (ripples shift <0.3 px/step) while halving idle GPU draw rate and letting
// 90/120 Hz phones nap between pool draws. Desktop stays 60 Hz.
const POOL_REST_TOUCH_HZ = 30;
// (0.5.19) The 3D opening alone at rest: its mist doesn't slide, it
// thickens and thins in place, at most ~3 levels in 255 a second at its
// fastest pixel (61 in 20 s), so at 120 Hz nearly every frame wrote the
// same pixels. It redraws this often, each step at most a level.
const PEAKS_REST_HZ = 4;
// (0.5.38) The intro (../../scroll/intro.js): the opening's view starts
// INTRO_LIFT degrees up, in the sky, holds until the mountains are shown
// (at most INTRO_HOLD_MS), then eases down over INTRO_TILT_MS (shorter
// on a return visit in the same tab session). Scroll is held meanwhile.
const INTRO_LIFT = 52;
// (0.5.40, 0.5.43) The hold waits for the mountains as long as they need, to a
// hard cap: slow mobile GPUs (Adreno 619) need ~7–9 s to compile and bake
// near/far/outer heightmaps, so capping at 4 s caused them to tilt mid-bake
// onto unready mountains. Fast devices exit hold in ~1–3 s as soon as ready.
const INTRO_HOLD_MS = 12000;
const INTRO_TILT_MS = 2200;
const INTRO_TILT_AGAIN_MS = 900;
const INTRO_SEEN = 'abg-intro-seen';
// Measured-rate refresh for slow-moving world layers (trees sway, meadow wind
// sheen) baked into `stillWorld` at rest: at 15 Hz (~67 ms) tree leaf flutter
// moves < 0.5 px and meadow sheen shifts < 0.5/255 per update, skipping 7/8
// frames at 120 Hz while grass/flowers/water/glass/steam run at full rate.
const STILL_WORLD_HZ = 12;
const SCREEN_REST_HZ = 10;
// (2026-12-25) The least the wallpaper's pointer (−1 … 1) moves for a redraw:
// under a tenth of a px and half a level on the ribbons.
const SCREEN_PTR_STEP = 0.003;
// (0.6.22) Portrait Duo wallpaper at rest drifts <0.3 px/step at 4 Hz (same
// rate as PEAKS_REST_HZ), cutting idle 4× MSAA + mipmap redraws by 60%.
const TABLET_SCREEN_REST_HZ = 4;

// Everything the transition springs, in the SVG engine's order (its `Wl`
// call): geometry dials, then the sun colour, then each colour stop, colours
// as three 0–255 channels.
//
// The sun colour is springed rather than derived per frame: `sunColour` picks
// the brightest stop and branches on a luminance threshold, so computing it
// from in-between stops made the sun jump colour mid-switch. Springing the
// target scene's sun colour blends it on the same clock and is identical at
// rest.
const STOPS_AT = 10;
function targetVector(recipe) {
  const m = mistOf(recipe.mist);
  return [
    recipe.size ?? 50,
    recipe.glintHorizon ?? 0.42,
    m.haze,
    m.height,
    m.sharp,
    m.sun,
    m.seed,
    ...hexToRgb(sunColour(recipe.stops)),
    ...recipe.stops.flatMap(hexToRgb),
  ];
}

const toHexStops = v => {
  const out = [];
  for (let i = STOPS_AT; i < v.length; i += 3) out.push(rgbToHex(v.slice(i, i + 3)));
  return out;
};

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
  return s;
}

// Both programs draw the same fullscreen triangle, so `aPos` is pinned to
// attribute 0 in each and one vertex setup serves them both.
function createProgram(gl, vs, fs) {
  const v = compile(gl, gl.VERTEX_SHADER, vs);
  const f = compile(gl, gl.FRAGMENT_SHADER, fs);
  const p = gl.createProgram();
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  gl.detachShader(p, v);
  gl.detachShader(p, f);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  return p;
}

// A pass's own program, or null if this GPU can't build it: the pass is
// then left out, never the frame (a driver can reject valid GLSL, e.g.
// Adreno's linker on the grass's footprint loop before 0.3.4).
function passProgram(gl, name, vs, fs) {
  try {
    return createProgram(gl, vs, fs);
  } catch (err) {
    console.warn(`[atmosphere] the ${name} pass is off on this GPU:`, err.message || 'no log');
    return null;
  }
}

function texture(gl, filter) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/**
 * The MIST atmosphere drawn on the GPU (maths in mistGeometry.js): a frame is
 * one draw call, the CPU recomputes geometry only while the transition is
 * moving, and at rest only the veils' drift uniforms change. `onFail` hands
 * over to the layered fallback if WebGL2 is missing or the shader won't
 * build, or (with `err.lost`) if the context is lost.
 */
export default function MistCanvas({ recipe, onFail }) {
  const canvasRef = useRef(null);
  const grainRef = useRef(null);
  const loadingRef = useRef(null);
  const recipeRef = useRef(recipe);
  const kickRef = useRef(() => {});

  // New recipe → new spring target; the running loop picks it up.
  useEffect(() => {
    recipeRef.current = recipe;
    kickRef.current();
  }, [recipe]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const grainEl = grainRef.current;
    const params = new URLSearchParams(window.location.search);
    const noGrain = params.get('grain') === '0';
    const noGrass = params.get('grass') === '0';
    // (0.5.26) `?grasslist=0`: every blade through the shader every frame,
    // not only those that grow (the list made once the camera holds).
    const noGrassList = params.get('grasslist') === '0';
    const noTrees = params.get('trees') === '0';
    const noDesk = params.get('table') === '0';
    const noLaptop = params.get('laptop') === '0';
    const noLamp = params.get('lamp') === '0';
    const noProps = params.get('props') === '0';
    const noHouse = params.get('house') === '0';
    // (0.5.0) `?peaks=0`: the 2D opening, not the 3D one (../peaks.js).
    const noPeaks = params.get('peaks') === '0';
    const noAO = params.get('hao') === '0';
    const noGlass = params.get('glass') === '0';
    const noMirror = params.get('mirror') === '0';
    const noCaustics = params.get('caustics') === '0';
    const noBloom = params.get('bloom') === '0';
    // (0.4.40) `?housecull=0` draws all of the house in every view, and
    // `?earlyz=0` keeps the colour pass writing depth: the 0.4.39 way, to
    // compare against.
    const noHouseCull = params.get('housecull') === '0';
    const noDeskCull = params.get('deskcull') === '0';
    const noEarlyZ = params.get('earlyz') === '0';
    // (0.4.57) `?bloommerge=0`: the frame copied over before the glow.
    const noBloomMerge = params.get('bloommerge') === '0';
    // (0.5.19) `?still=0`: no kept still frame at rest.
    const noStill = params.get('still') === '0';
    const noStillWorld = params.get('stillworld') === '0';
    // (2026-12-25) `?screenonly=0`: the whole view drawn for a change on the device's screen.
    const noScreenOnly = params.get('screenonly') === '0';
    // (2026-12-26) `?oshold=`: 1 always holds the view while the OS moves on a phone, 0 never.
    const osHoldParam = params.get('oshold');
    const noBloomCache = params.get('bloomcache') === '0';
    const noPoolCopy = params.get('poolcopy') === '0';
    const noPoolRuns = params.get('poolruns') === '0';
    const noFlowerList = params.get('flowerlist') === '0';
    const noCausticsSync = params.get('causticssync') === '0';
    const noMeadowMesh = params.get('meadowmesh') === '0';
    const invalidateParam = params.get('invalidate');
    let noInvalidate = invalidateParam === '0';
    // (0.5.13) The climb's peaks shape before the frame (`?peaksprep=0` off)
    // and only where the house leaves the far plane (`?peakscull=0` off).
    const noPeaksPrep = params.get('peaksprep') === '0';
    const noPeaksCull = params.get('peakscull') === '0';
    const noPeaksConsts = params.get('pconsts') === '0';
    const noBearUse = params.get('bearuse') === '0';
    // (0.5.13) The flight's shape at half size while it moves (`?motionres=0` off).
    const noMotionRes = params.get('motionres') === '0';
    // (0.5.30) Temporal mountain reprojection while scrolling (`?reproj=0` off)
    // and measured at-rest redraw throttling (`?restthrottle=0` off).
    const noReproj = params.get('reproj') === '0';
    const noRestThrottle = params.get('restthrottle') === '0';
    // Cache dataset attribute strings so unchanged values never dirty DOM/style.
    const dsCache = new WeakMap();
    const setDs = (el, k, v) => {
      if (!el) return;
      let m = dsCache.get(el);
      if (!m) dsCache.set(el, (m = {}));
      if (m[k] !== v) {
        m[k] = v;
        el.dataset[k] = v;
      }
    };
    // (0.5.20) The pool climb's frame at half size while it moves (0.5.17)
    // is off, the owner's call (too soft on the desk-to-pool scroll):
    // `?climbres=1` on, for measuring only.
    const climbRes = params.get('climbres') === '1';
    const noPvs = params.get('pvs') === '0';
    // Profiling (harness only): `?dpr=1` caps the pixel ratio, to tell pixel
    // cost from geometry on a device (0.4.39).
    const dprCap = Number(params.get('dpr')) || Infinity;
    // (0.5.17) The frame's size: the canvas's, or (while the climb moves, the
    // owner's motion rule) a part of it, drawn into the corner of the
    // full-size targets and scaled up onto the canvas (showFrame). Passes
    // size their viewports, scissors and screen uniforms by it, never by
    // the canvas; targets are still allocated at the canvas's size.
    let frameScale = 1;
    const fw = () => (frameScale < 1 ? Math.max(1, Math.ceil(canvas.width * frameScale)) : canvas.width);
    const fh = () => (frameScale < 1 ? Math.max(1, Math.ceil(canvas.height * frameScale)) : canvas.height);

    const indexedHouse = params.get('houseindexed') !== '0';
    let gl;
    let prog = null;
    let uniform = null;
    let extParallel = null;
    let extFloat = null;
    let extAniso = null;
    let maxAniso = 0;
    const off = (params.get('off') ?? '').split(',').filter(k => OFF_FLAGS.includes(k));
    let mistMod = null;
    let mistModPromise = null;
    const loadMistMod = () => {
      if (mistMod || mistModPromise) return;
      mistModPromise = import('./mistFallback').then(m => {
        if (stopped) return;
        mistMod = m;
        dirty = true;
        crestsStale = true;
        kickRef.current();
      }).catch(err => {
        if (!stopped) onFail?.(err);
      });
    };
    const ensureMistProg = () => {
      if (prog) return prog;
      // (0.6.50) The 2D scene is only the fallback: while the canvas waits,
      // hidden, for its first 3D frame, don't fetch or build it.
      if (!noPeaks && !allow2D()) return null;
      if (!mistMod) {
        loadMistMod();
        return null;
      }
      const mistFragmentSrc = mistMod.FRAGMENT.replace('// @defines', off.map(k => `#define OFF_${k.toUpperCase()}\n`).join(''));
      prog = createProgram(gl, mistMod.VERTEX, mistFragmentSrc);
      uniform = uniformLookup(prog);
      gl.useProgram(prog);
      gl.uniform1i(uniform('uMoon'), 4);
      gl.uniform1i(uniform('uSky'), 0);
      gl.uniform1i(uniform('uCrest'), 1);
      gl.uniform1i(uniform('uGrain'), 2);
      crestsStale = true;
      return prog;
    };
    try {
      // (0.3.1) A depth buffer, for the grass and the desk (the scene's
      // fullscreen pass only writes it under the desk camera).
      gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: false });
      if (!gl) throw new Error('webgl2 unavailable');
      // (0.4.50) Uniforms sent only when they change (uniformCache.js).
      if (params.get('ucache') !== '0') cacheUniforms(gl);
      extParallel = gl.getExtension('KHR_parallel_shader_compile');
      extFloat = gl.getExtension('EXT_color_buffer_float');
      extAniso = gl.getExtension('EXT_texture_filter_anisotropic');
      if (extAniso) maxAniso = gl.getParameter(extAniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      initDeviceGpu(gl);
      // Apple Metal / ANGLE tracks TBDR load/store actions natively; explicit
      // gl.invalidateFramebuffer() splits Metal render passes and causes big
      // stalls on iOS (`?invalidate=1` forces it back on for profiling).
      if (invalidateParam !== '0' && invalidateParam !== '1') {
        const dbgGpu = gl.getExtension('WEBGL_debug_renderer_info');
        const gpuName = String(dbgGpu ? gl.getParameter(dbgGpu.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
        if (/Apple/i.test(gpuName)) noInvalidate = true;
      }
      // Only compile the 2D mist shader up front when 3D peaks are turned off;
      // otherwise it stays lazy so mount never blocks on a shader 3D covers.
      if (noPeaks) ensureMistProg();
    } catch (err) {
      onFail?.(err);
      return undefined;
    }

    const profiler = params.get('profile') === '1'
      ? createPassProfiler(gl, { gpu: params.get('profilegpu') !== '0', sampleEvery: Number(params.get('profileevery')) || 17 })
      : null;
    // (0.4.39) A pass, timed when profiling (every pass of the frame, for
    // phones: `?profile=1&profileevery=1`).
    // (0.4.42) `?skip=scene,meadow` leaves those passes out, to cost them on
    // phones, where GPU timers aren't available (profiling only).
    const skipped = new Set((params.get('skip') ?? '').split(',').filter(Boolean));
    const timed = (name, fn) => (skipped.has(name) ? undefined : profiler ? profiler.measure(name, fn) : fn());
    const houseCompletion = createGpuCompletion(gl);

    const uniformLookup = program => {
      const locations = new Map();
      return name => {
        if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
        return locations.get(name);
      };
    };

    // ---- GPU resources
    // Attribute 0 is pinned to `aPos` in every fullscreen program.
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    let stopped = false;
    let houseComplete = false;
    let houseFailed = false;
    setHouseReadiness('idle');
    let requiredPass = false;
    const asyncPrograms = new Set();
    const startProgram = (name, vs, fs, varyings) => {
      const handle = startPassProgram(gl, name, vs, fs, varyings);
      asyncPrograms.add(handle);
      return handle;
    };
    const touchDevice = !!window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
    const budgetGpu = isBudgetGpu();
    // Adaptive non-parallel shader compile pacer: starts at 3 slots + 600 ms
    // grace and automatically raises grace / drops concurrency whenever a real
    // LINK_STATUS query blocks, covering any phone, tablet, or laptop GPU.
    const compilePacer = createCompilePacer({ extParallel, touchDevice });
    const readyProgram = (handle, wait = requiredPass) => compilePacer.poll(gl, handle, wait);
    const compilesInFlight = () => countInFlight(gl, extParallel, asyncPrograms, (_gl, _ext, h, w) => readyProgram(h, w));
    // (0.6.62) Safari on iOS 16 has the extension, but asking whether a
    // program has linked waits for it (30–87 ms each): every answer freed a
    // slot, and 18 programs ran in one frame of the tilt (the iPhone 13,
    // 950 ms). One slow answer there and the tilt starts no more; the rest
    // start after the landing, one a turn. (40 ms: the iPhone 13's first
    // answer took 53–61 ms; the iPhone 14 on iOS 18, which does link in the
    // background, had odd ones up to 28.)
    let tiltBlocked = false;
    let compileNotBefore = 0;
    const canStartCompile = () => {
      const t0 = performance.now();
      if (t0 < compileNotBefore) return false;
      // (2026-12-26) One at a time while a phone's OS is up: a tap then waits
      // for one program's build at most.
      const slots = touchDevice && osHoldParam !== '0' && params.get('osslots') !== '2' && screenUi > 0.99 ? 1 : compilePacer.maxSlots;
      const free = compilesInFlight() < slots;
      const t1 = performance.now();
      if (extParallel && t1 - t0 > (tiltBlocked ? 12 : 40)) {
        if (intro?.phase === 'tilt') tiltBlocked = true;
        if (tiltBlocked) {
          compileNotBefore = t1 + 10;
          return false;
        }
      }
      return free;
    };

    // (0.4.33) Staggered non-blocking parallel compiles: secondary pass shaders
    // are started lazily 1–2 per idle slot in scroll approach order (or on demand
    // if scrolled early), preventing GPU process compiler contention.
    let grassAsync = null;
    let flowerAsync = null;
    let treeAsync = null;
    const deskAsyncBy = {}; // (0.6.58) by device: deskDev()
    let laptopAsync = null;
    let tabletAsync = null;
    let lampAsync = null;
    const propsAsyncBy = {};
    let steamAsync = null;
    let birdAsync = null;
    let treeOpaqueAsync = null;
    let meadowPaintAsync = null;
    let meadowPaintFlatAsync = null;
    let meadowFlowersAsync = null;
    let meadowFlowersFlatAsync = null;
    let meadowLawnAsync = null;
    let meadowLawnFlowersAsync = null;
    let meadowFootAsync = null;
    let probeBackdropAsync = null;

    // (0.6.9) The desk's shaders and meshes (deskSubsystem.js, `D`): their
    // own chunk, out of the opening's; loaded after the intro (or at once
    // when the page opens lower). A pass waits (null) until it's in.
    let D = null;
    let deskSubPromise = null;
    const loadDeskSub = () => {
      if (D || deskSubPromise || stopped) return D;
      deskSubPromise = import('./deskSubsystem').then(mod => {
        if (stopped) return;
        D = mod;
        preparation?.resume();
        dirty = true;
        kickRef.current();
      }, () => {
        deskSubPromise = null;
      });
      return null;
    };
    const deskSubProgram = (name, vs, fs, tf) => (D ? startProgram(name, D[vs], D[fs], tf) : loadDeskSub());
    const startGrassAsync = () => (grassAsync ??= !noGrass ? deskSubProgram('grass', 'GRASS_VERTEX', 'GRASS_FRAGMENT') : null);
    const startFlowerAsync = () => (flowerAsync ??= !noGrass ? deskSubProgram('flowers', 'FLOWER_VERTEX', 'FLOWER_FRAGMENT') : null);
    // (0.6.63) Which blades and flowers grow, for the lists drawn at rest on
    // the desk: programs of their own, the last of the desk's to start. Until
    // one is in, every blade is drawn (the same picture).
    const liveAsync = {};
    const startLiveAsync = kind => (liveAsync[kind] ??= !noGrass ? deskSubProgram(`${kind} live`, `${kind === 'grass' ? 'GRASS' : 'FLOWER'}_LIVE_VERTEX`, 'LIVE_FRAGMENT', ['vLive']) : null);
    const liveBy = {};
    const liveProgram = kind => {
      if (liveBy[kind] !== undefined) return liveBy[kind];
      if (noGrass) return (liveBy[kind] = false);
      const h = startLiveAsync(kind);
      const p = readyProgram(h, false);
      if (!p) return h?.failed ? (liveBy[kind] = false) : null;
      return (liveBy[kind] = { prog: p, u: uniformLookup(p) });
    };
    const startTreeAsync = () => {
      if (!noTrees) treeOpaqueAsync ??= deskSubProgram('trees-opaque', 'TREE_VERTEX', 'TREE_OPAQUE_FRAGMENT');
      return (treeAsync ??= !noTrees ? deskSubProgram('trees', 'TREE_VERTEX', 'TREE_FRAGMENT') : null);
    };
    // (0.6.58) The desk and the props built for the device on the desk (the
    // laptop or the Duo): `uTablet` a constant, so the other's shadows fold
    // away (less to compile on phones); the other device's after the house,
    // at rest, for a phone turned round.
    const deskDev = () => ((meadowAt ? meadowAt.device === 'tablet' : portraitFirst) && !noLaptop ? 'tablet' : 'laptop');
    const forDev = (src, dev) => src.replace('uniform float uTablet;', `const float uTablet = ${dev === 'tablet' ? '1.0' : '0.0'};`);
    const devSubProgram = (name, vs, fs, dev) => (D ? startProgram(`${name}-${dev}`, D[vs], forDev(D[fs], dev)) : loadDeskSub());
    const startDeskAsync = (dev = deskDev()) => (deskAsyncBy[dev] ??= !noDesk ? devSubProgram('desk', 'DESK_VERTEX', 'DESK_FRAGMENT', dev) : null);
    const startLaptopAsync = () => (laptopAsync ??= !noLaptop ? deskSubProgram('laptop', 'LAPTOP_VERTEX', 'LAPTOP_FRAGMENT') : null);
    const startTabletAsync = () => (tabletAsync ??= !noLaptop ? deskSubProgram('tablet', 'TABLET_VERTEX', 'TABLET_FRAGMENT') : null);
    const startLampAsync = () => (lampAsync ??= !noLamp ? deskSubProgram('lamp', 'LAMP_VERTEX', 'LAMP_FRAGMENT') : null);
    const startPropsAsync = (dev = deskDev()) => (propsAsyncBy[dev] ??= !noProps ? devSubProgram('props', 'PROPS_VERTEX', 'PROPS_FRAGMENT', dev) : null);
    const startSteamAsync = () => (steamAsync ??= !noProps ? deskSubProgram('steam', 'STEAM_VERTEX', 'STEAM_FRAGMENT') : null);
    const startBirdAsync = () => (birdAsync ??= deskSubProgram('birds', 'BIRD_VERTEX', 'BIRD_FRAGMENT'));
    const startMeadowPaintAsync = () => {
      meadowPaintFlatAsync ??= deskSubProgram('meadow paint flat', 'MEADOW_VERTEX', 'MEADOW_PAINT_FLAT');
      return (meadowPaintAsync ??= deskSubProgram('meadow paint', 'MEADOW_VERTEX', 'MEADOW_PAINT'));
    };
    const startMeadowPaintFlatAsync = () => (meadowPaintFlatAsync ??= deskSubProgram('meadow paint flat', 'MEADOW_VERTEX', 'MEADOW_PAINT_FLAT'));
    const startMeadowFlowersAsync = () => {
      meadowFlowersFlatAsync ??= deskSubProgram('painted flowers flat', 'MEADOW_VERTEX', 'MEADOW_FLOWERS_FLAT');
      return (meadowFlowersAsync ??= deskSubProgram('painted flowers', 'MEADOW_VERTEX', 'MEADOW_FLOWERS'));
    };
    const startMeadowFlowersFlatAsync = () => (meadowFlowersFlatAsync ??= deskSubProgram('painted flowers flat', 'MEADOW_VERTEX', 'MEADOW_FLOWERS_FLAT'));
    const startMeadowLawnAsync = () => (meadowLawnAsync ??= deskSubProgram('meadow lawn', 'MEADOW_LAWN_VERTEX', 'MEADOW_LAWN_FRAGMENT'));
    const startMeadowLawnFlowersAsync = () => (meadowLawnFlowersAsync ??= deskSubProgram('meadow lawn flowers', 'MEADOW_LAWN_VERTEX', 'MEADOW_LAWN_FLOWERS'));
    const startMeadowFootAsync = () => (meadowFootAsync ??= deskSubProgram('foot mist', 'MEADOW_VERTEX', 'MEADOW_FOOT'));
    // (L2) Lazy-loaded house/pool/probe/bloom/lightmap subsystem: stays out
    // of the opening hero bundle until approaching the desk or direct entry.
    let H = null;
    let houseSubPromise = null;
    let houseFragmentCache = null;
    const loadHouseSub = (startWorker = false) => {
      if (H) {
        if (startWorker && buildHouse) buildHouse();
        return H;
      }
      if (startWorker && buildHouse) buildHouse();
      if (!houseSubPromise) {
        // (0.6.58) Its arrival handled at rest where compiles block the frame:
        // arriving mid-glide, its setup (the house's buffers, its compiles)
        // cost the Pixel 10 a 988 ms frame. Until then the house isn't drawn,
        // as before its code had loaded.
        const atRest = mod => new Promise(res => {
          const go = () => (!stopped && !isDirectHouse && !extParallel && camMoving() ? setTimeout(go, 100) : res(mod));
          go();
        });
        houseSubPromise = import('./houseSubsystem').then(atRest).then(mod => {
          if (stopped) return mod;
          H = mod;
          if (houseBuilt) {
            if (houseBuilt.lightData) H.setHouseLightData(houseBuilt.lightData);
            houseBuilt.lightData = null;
            const lmOk = d => (d instanceof Uint32Array && d.length === H.LIGHTMAP_BOUNDS.size[0] * H.LIGHTMAP_BOUNDS.size[1]) || H.validLightmap(d, ...H.LIGHTMAP_BOUNDS.size);
            if (houseBuilt.lightmapData && !lmOk(houseBuilt.lightmapData)) houseBuilt.lightmapData = null;
            updateHouseBuffer();
          }
          if (houseWarmed) {
            startHouseFirst();
            if (warmHouse) warmHouse(isDirectHouse || houseSeen);
          }
          preparation?.resume();
          dirty = true;
          kickRef.current();
          return mod;
        });
      }
      return null;
    };
    const startProbeBackdropAsync = () => (probeBackdropAsync ??= H ? startProgram('probe backdrop', H.PROBE_BACKDROP_VERTEX, H.PROBE_BACKDROP_FRAGMENT) : null);

    // The house's fragment shader is too heavy to compile at scroll 0 on lower-end
    // mobile GPUs (e.g. PowerVR GE8320 on Vivo Y21 loses context). Start house
    // compiles only when approaching the house, on direct navigation, or when
    // house preparation is scheduled.
    let houseAsync = null;
    let houseMirrorAsync = null;
    let lightmapAtlasAsync = null;
    let lightmapLawnAsync = null;
    let shadowAsync = null;
    let glassAsync = null;
    let glassWaterAsync = null;
    let depthAsync = null;
    let depthSolidAsync = null;

    let houseBuilt = null;
    let houseWarmed = false;
    let warmHouse = null;
    let buildHouse = null;

    // (0.4.44, profiling) `?hskip=lamps,shadow,ao,env,mat,lspec` compiles the house's
    // shader without that part of its shading, to cost it on phones.
    const hskip = (params.get('hskip') ?? '').split(',').filter(w => /^[a-z]+$/.test(w));
    const applyHskip = src => (hskip.length ? src.replace('precision highp int;\n', `precision highp int;\n${hskip.map(w => `#define HS_${w.toUpperCase()}\n`).join('')}`) : src);
    const houseFragment = () => (houseFragmentCache ??= H ? applyHskip(H.HOUSE_FRAGMENT) : null);
    const houseMirrorFragment = () => (H ? applyHskip(H.HOUSE_MIRROR_FRAGMENT) : null);
    const useLightmap = params.get('lightmap') !== '0';
    // (0.4.57) The baked lightmap kept in the browser (lightmapCache.js):
    // a return visit uploads it in place of baking; `?lmcache=0` bakes.
    const useLmCache = useLightmap && params.get('lmcache') !== '0';
    let lmHash = null;
    const lightmapKeyHash = () => (lmHash ??= H ? H.lightmapHash(gl, H.houseLightData().data, indexedHouse ? '' : 'expanded') : null);
    let lmReadback = null;
    let lmTimes = null;
    // Whether the mesh came with a stored bake (then its programs aren't needed).
    const lmStored = () => !!houseBuilt?.lightmapData;
    // (0.4.47) The house's shader variants (houseShape.js HOUSE_VARIANTS),
    // off by default since 0.6.55: six more compiles of the house (Moto G71
    // 2.1 s, Pixel 10 1.2 s) for no faster frame on any phone measured (Moto
    // G71, Galaxy S21, Pixel 10, iPhone 13: the same or better without);
    // `?variants=1` turns them back on. The same pixels either way.
    const useVariants = params.get('variants') === '1';
    let houseVariantsAsync = null;
    const startLightmapAtlasAsync = () => (lightmapAtlasAsync ??= H && !noHouse && useLightmap ? startProgram('house-lightmap-atlas', H.ATLAS_VERTEX, H.ATLAS_FRAGMENT) : null);
    const startLightmapLawnAsync = () => (lightmapLawnAsync ??= H && !noHouse && useLightmap ? startProgram('house-lightmap-lawn', H.LAWN_MESH_VERTEX, H.LAWN_MESH_FRAGMENT) : null);
    // The house's own program only: the lightmap's two start beside it as
    // the queue has room (or at once, when the frame needs the house), and
    // the variants after the house is ready (`warmVariants`).
    const startHouseAsync = () => (houseAsync ??= H && !noHouse ? startProgram('house', H.HOUSE_VERTEX, houseFragment()) : null);
    // (0.6.65) Where programs link one after another, holding every frame
    // (no parallel compiles), the house's and its reflection's as small ones
    // by material (houseShape.js HOUSE_SPLIT), started one at a time and
    // never while the camera moves. If one fails, the whole program instead.
    // `?split=0` off, `?split=1` on.
    const splitParam = params.get('split');
    const mayPart = splitParam === '1' || (splitParam !== '0' && touchDevice && !extParallel);
    const partSet = (name, fragment) => ({ name, fragment, off: !mayPart, handles: HOUSE_SPLIT.map(() => null), progs: null });
    const houseParts = partSet('house-part', () => houseFragment());
    const mirrorParts = partSet('house-mirror-part', () => houseMirrorFragment());
    const startPart = (set, k) => (set.handles[k] = startProgram(`${set.name}-${k}`, H.HOUSE_VERTEX, H.houseVariant(set.fragment(), HOUSE_SPLIT[k])));
    // (Its fence through and the camera still, the answer is there to read:
    // not the pacer's wait, up to 2.6 s after each on a GPU with slow frames.)
    const pollPart = (h, wait) => {
      if (!h || h.ready || h.failed) return;
      const linked = !wait && !extParallel && h.fence && !camJustMoved() && gl.getSyncParameter(h.fence, gl.SYNC_STATUS) === gl.SIGNALED;
      if (linked) pollPassProgram(gl, extParallel, h);
      else readyProgram(h, wait);
    };
    // The next one, if the last has linked and nothing is moving.
    const startNextPart = set => {
      if (set.off || !H || camJustMoved()) return;
      const k = set.handles.findIndex(h => !h);
      if (k > 0) pollPart(set.handles[k - 1], false);
      if (k >= 0 && (k === 0 || set.handles[k - 1].ready) && canStartCompile()) startPart(set, k);
    };
    // Every one of them ({ prog, u } by group), or null: not yet, or `off`.
    const partPrograms = (set, wait) => {
      if (set.off || set.progs) return set.progs;
      if (wait) set.handles.forEach((h, k) => h ?? startPart(set, k));
      let left = false;
      for (const h of set.handles) {
        pollPart(h, wait);
        if (h?.failed) {
          set.off = true;
          return null;
        }
        if (!h?.ready) left = true;
      }
      return left ? null : (set.progs = set.handles.map(h => ({ prog: h.prog, u: uniformLookup(h.prog) })));
    };
    // The house's first compiles, as its preparation begins.
    const startHouseFirst = () => {
      if (!houseParts.off) {
        startNextPart(houseParts);
        return;
      }
      startHouseAsync();
      startShadowAsync();
    };
    const startHouseMirrorAsync = () => (houseMirrorAsync ??= H && !noHouse && !noMirror && !noGlass ? startProgram('house-mirror', H.HOUSE_VERTEX, houseMirrorFragment()) : null);
    const startShadowAsync = () => (shadowAsync ??= H && !noHouse ? startProgram('house-shadow', H.SHADOW_VERTEX, H.SHADOW_FRAGMENT) : null);
    const startGlassAsync = () => (glassAsync ??= H && !noHouse && !noGlass ? startProgram('house-glass-pane', H.GLASS_PANE_VERTEX, H.GLASS_PANE_FRAGMENT) : null);
    const startGlassWaterAsync = () => (glassWaterAsync ??= H && !noHouse && !noGlass ? startProgram('house-glass-water', H.GLASS_WATER_VERTEX, H.GLASS_WATER_FRAGMENT) : null);
    const startDepthAsync = () => (depthAsync ??= H && !noHouse && !noAO && extFloat ? startProgram('house-depth', H.HOUSE_DEPTH_VERTEX, H.HOUSE_DEPTH_FRAGMENT) : null);
    const startDepthSolidAsync = () => (depthSolidAsync ??= H && !noHouse && !noAO && extFloat ? startProgram('house-depth-solid', H.HOUSE_DEPTH_VERTEX, H.HOUSE_DEPTH_SOLID_FRAGMENT) : null);

    const onHouseRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/house');
    const isDirectHouse = typeof window !== 'undefined' && (window.location.pathname.startsWith('/house') || params.has('contact'));
    // (0.6.7) The house (its subsystem, and the worker fetching and building
    // its 7.9 MB) waits for a first scroll, or 8 s at the top once the intro
    // is done; not at mount, for a visit that never leaves the opening.
    // Entering further down, or approaching it (ensureWarmHouse), starts it.
    let houseGateAt = 0;
    const houseMayLoad = () => {
      if (isDirectHouse) return true;
      const d = getDescent();
      if ((d.about ?? 0) > 0.001 || (d.desk ?? 0) > 0 || (d.contact ?? 0) > 0) return true;
      if (intro) return false;
      const now = performance.now();
      if (!houseGateAt) houseGateAt = now;
      return now - houseGateAt > 8000;
    };
    // True before approaching the house (opening hero and desk stops): keeps
    // background warm-up shaders & PSOs 100% warm using 1×1 scratch targets so
    // budget mobile GPUs (Adreno 619) never overlap full-res house/bloom/glass
    // FBOs with opening `peaksKept` or desk `deskFrame`/`still`/`stillWorld`
    // (~51–72 MB saved). Full-res `aoPass` upgrades once `desk >= 0.85 || contact > 0`.
    const beforeHouse = () => {
      if (isDirectHouse || houseSeen) return false;
      const d = getDescent();
      return (d.contact ?? 0) <= 0 && (touchDevice || d.desk < 0.85);
    };

    // (0.6.53) The first glide's programs (the desk, its things, the device
    // screen) before any of the house's: on a phone without parallel
    // compiles (every Android tested) the queue links about one a second,
    // and the house and pool, started as soon as the house could load,
    // took the slots, so the desk's and the screen's linked mid-glide (up
    // to 1.2 s frames; the second glide clean). Not once the house is in
    // view or the camera's on its way there.
    let deskStepsLeft = Infinity;
    const deskFirst = () => deskStepsLeft > 0 && !isDirectHouse && !houseSeen && (getDescent().contact ?? 0) <= 0;
    const ensureWarmHouse = (priority = false) => {
      if (stopped || noHouse) return;
      // (0.6.7) Not before a first scroll or 8 s at the top (houseMayLoad).
      if (!priority && !houseWarmed && !houseMayLoad()) return;
      loadHouseSub(true);
      if (houseWarmed) return;
      // (0.6.53) Its programs wait for the first glide's (deskFirst).
      if (!priority && deskFirst()) return;
      // (0.6.58) Nor started mid-glide where compiles block the frame: its
      // box comes into the frame (not the house itself) partway down the
      // first glide and on the way to the screen, and its 47 KB shader then
      // held those glides up (Pixel 10 1.3 s, Moto G71 2.3 s). It starts
      // once the camera is at rest.
      if (!priority && !isDirectHouse && !extParallel && camMoving()) return;
      houseWarmed = true;
      if (!houseComplete) setHouseReadiness(houseBuilt ? 'mesh-ready' : 'loading');
      if (canvas.parentElement) canvas.parentElement.dataset.houseReady = String(houseComplete);
      if (buildHouse) buildHouse();
      if (H) {
        startHouseFirst();
        if (warmHouse) warmHouse(priority || isDirectHouse);
      }
    };

    if (isDirectHouse) {
      if (loadingRef.current) loadingRef.current.dataset.active = 'true';
      ensureWarmHouse(true);
    }

    // (0.3.1) The grass pass (grassShader.js): its own program, and an empty
    // vertex array (every blade comes from its instance number). Compiled
    // non-blocking in parallel at load; prepared without blocking the hero.
    // Null until built; false if this GPU can't build it.
    // Shared 24-uint zero buffer for grass/flower VAOs (location 1 = aId) so
    // non-list draws never thrash generic uint/float attribute state on Metal.
    let zeroIdBuf = null;
    const ensureZeroIdBuf = () => {
      if (!zeroIdBuf) {
        zeroIdBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, zeroIdBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array(24), gl.STATIC_DRAW);
      }
      return zeroIdBuf;
    };
    const makeIndexedIdVao = (vbo, comps, ebo, idBuf, idDivisor) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, comps, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, idBuf);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_INT, 0, 0);
      gl.vertexAttribDivisor(1, idDivisor);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      return vao;
    };
    let grass = null;
    const grassProgram = (wait = requiredPass) => {
      if (grass !== null) return grass;
      if (noGrass) return (grass = false);
      const h = startGrassAsync();
      const gp = readyProgram(h, wait);
      if (!gp) return h?.failed ? (grass = false) : null;

      // (0.6.23) Static 9-vertex ribbon + 21-index TRIANGLES mesh (bit-exact
      // match to the 9-vertex TRIANGLE_STRIP) so grass uses indexed
      // drawElementsInstanced with a real divisor=0 VBO (avoids iOS 16 stall).
      const segs = GRASS.segments;
      const nVerts = segs * 2 + 1;
      const verts = new Float32Array(nVerts * 2);
      for (let v = 0; v < nVerts; v++) {
        verts[v * 2] = v >= segs * 2 ? 1 : Math.floor(v / 2) / segs;
        verts[v * 2 + 1] = v >= segs * 2 ? 0 : (v % 2 === 0 ? -0.5 : 0.5);
      }
      const nTris = nVerts - 2;
      const idx = new Uint16Array(nTris * 3);
      for (let i = 0; i < nTris; i++) {
        if ((i & 1) === 0) {
          idx[i * 3] = i; idx[i * 3 + 1] = i + 1; idx[i * 3 + 2] = i + 2;
        } else {
          idx[i * 3] = i + 1; idx[i * 3 + 1] = i; idx[i * 3 + 2] = i + 2;
        }
      }
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      const ebo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      const vao = makeIndexedIdVao(vbo, 2, ebo, ensureZeroIdBuf(), 0);
      grass = { prog: gp, vao, vbo, ebo, idxCount: idx.length, u: uniformLookup(gp) };
      return grass;
    };
    // (0.3.5) The flowers in the grass (flowerShader.js), built like it.
    let flowers = null;
    const flowerProgram = (wait = requiredPass) => {
      if (flowers !== null) return flowers;
      if (noGrass) return (flowers = false);
      const h = startFlowerAsync();
      const fp = readyProgram(h, wait);
      if (!fp) return h?.failed ? (flowers = false) : null;

      // (0.6.23) Static 12-vertex (8 stem + 4 head) + 24-index mesh (-50%
      // vertex shader invocations vs 24 unindexed verts) with divisor=0 VBO.
      const stemSegs = (D.FLOWER_VERTS - 6) / 6;
      const stemVerts = (stemSegs + 1) * 2;
      const verts = new Float32Array((stemVerts + 4) * 3);
      let vo = 0;
      for (let r = 0; r <= stemSegs; r++) {
        const t = r / stemSegs;
        verts[vo++] = t; verts[vo++] = -0.5; verts[vo++] = 0;
        verts[vo++] = t; verts[vo++] = 0.5; verts[vo++] = 0;
      }
      for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        verts[vo++] = cx; verts[vo++] = cy; verts[vo++] = 1;
      }
      const stemIdx = stemSegs * 6;
      const idx = new Uint16Array(stemIdx + 6);
      let io = 0;
      for (let s = 0; s < stemSegs; s++) {
        const a = s * 2, b = s * 2 + 1, c = (s + 1) * 2, d = (s + 1) * 2 + 1;
        idx[io++] = a; idx[io++] = b; idx[io++] = c;
        idx[io++] = b; idx[io++] = d; idx[io++] = c;
      }
      idx[io++] = stemVerts; idx[io++] = stemVerts + 1; idx[io++] = stemVerts + 2;
      idx[io++] = stemVerts + 1; idx[io++] = stemVerts + 3; idx[io++] = stemVerts + 2;
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      const ebo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      const vao = makeIndexedIdVao(vbo, 3, ebo, ensureZeroIdBuf(), 0);
      flowers = { prog: fp, vao, vbo, ebo, idxCount: idx.length, farOff: stemIdx * 2, u: uniformLookup(fp) };
      return flowers;
    };
    // (0.3.5) The trees (treeShader.js): their layout is fixed, so it goes
    // up once, as per-instance data: the wood, the leaves, then the shadows
    // (each its own vertex array over the one buffer: their own vertex counts and blend).
    let trees = null;
    // (0.6.7) The layout from a worker (treeWorker.js), asked for on the
    // first scroll or (0.6.61) as the desk's programs start; laid out here
    // only if it hasn't answered in time.
    let treeJob = null;
    const startTreeLayout = () => {
      if (treeJob || noTrees) return;
      const seed = treeSeed();
      treeJob = { seed, layout: null, worker: null };
      try {
        const worker = new Worker(new URL('./treeWorker.js', import.meta.url));
        treeJob.worker = worker;
        worker.onmessage = e => {
          worker.terminate();
          if (treeJob?.worker !== worker) return;
          treeJob.worker = null;
          if (e.data?.layout) {
            treeJob.layout = e.data.layout;
            if (trees === null) {
              preparation.resume();
              kickRef.current();
            }
          }
        };
        worker.onerror = () => {
          worker.terminate();
          if (treeJob?.worker === worker) {
            treeJob.worker = null;
            if (trees === null) preparation.resume();
          }
        };
        worker.postMessage({ seed });
      } catch {
        treeJob.worker = null;
      }
    };
    const treeProgram = (wait = requiredPass) => {
      if (trees !== null) return trees;
      if (noTrees) return (trees = false);
      const h = startTreeAsync();
      const tp = readyProgram(h, wait);
      if (!tp) return h?.failed ? (trees = false) : null;
      // (0.3.11) The copses jittered by the visitor's seed (new on a hard refresh).
      startTreeLayout();
      if (!wait && !treeJob.layout && treeJob.worker) return null;
      const layout = treeJob.layout ?? D.treeLayout(treeJob.seed);
      treeJob.worker?.terminate();
      treeJob.worker = null;
      treeJob.layout = null;
      const { data, wood, parts, woodRuns, leafRuns, shadowRuns } = layout;
      const tb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, tb);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      // (0.6.23) Static per-vertex geometry (divisor=0, location 3) + index buffer
      // for indexed drawElementsInstanced: 14 wood tube verts / 36 indices (-61%
      // wood vertex invocations) + 4 leaf/shadow quad verts / 6 indices (-33%).
      const tvData = new Float32Array((14 + 4) * 2);
      let tvo = 0;
      for (let s = 0; s <= 6; s++) {
        tvData[tvo++] = s; tvData[tvo++] = 0;
        tvData[tvo++] = s; tvData[tvo++] = 1;
      }
      for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        tvData[tvo++] = cx; tvData[tvo++] = cy;
      }
      const tiData = new Uint16Array(36 + 6);
      let tio = 0;
      for (let s = 0; s < 6; s++) {
        const a = s * 2, b = (s + 1) * 2, c = s * 2 + 1, d = (s + 1) * 2 + 1;
        tiData[tio++] = a; tiData[tio++] = b; tiData[tio++] = c;
        tiData[tio++] = b; tiData[tio++] = d; tiData[tio++] = c;
      }
      tiData[tio++] = 14; tiData[tio++] = 15; tiData[tio++] = 16;
      tiData[tio++] = 15; tiData[tio++] = 17; tiData[tio++] = 16;
      const tvbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, tvbo);
      gl.bufferData(gl.ARRAY_BUFFER, tvData, gl.STATIC_DRAW);
      const tebo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tiData, gl.STATIC_DRAW);
      const arrayFrom = first => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, tb);
        for (let i = 0; i < 3; i++) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, 4, gl.FLOAT, false, D.TREE_STRIDE * 4, first * D.TREE_STRIDE * 4 + i * 16);
          gl.vertexAttribDivisor(i, 1);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, tvbo);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(3, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tebo);
        gl.bindVertexArray(null);
        return vao;
      };
      const vao = arrayFrom(0);
      const leafVao = arrayFrom(wood);
      const shadowVao = arrayFrom(parts);
      const vaos = new Map([[0, vao], [wood, leafVao], [parts, shadowVao]]);
      const vaoAt = first => {
        let v = vaos.get(first);
        if (!v) {
          v = arrayFrom(first);
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          vaos.set(first, v);
        }
        return v;
      };
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);

      trees = {
        prog: tp, vao, leafVao, shadowVao, vaos, vaoAt, buf: tb, vbo: tvbo, ebo: tebo, wood, parts, leaves: parts - wood, shadows: data.length / D.TREE_STRIDE - parts,
        woodRuns, leafRuns, shadowRuns,
        u: uniformLookup(tp),
      };
      return trees;
    };
    // (0.3.6) The desk (deskShader.js): fixed too, up once, the planks then
    // its shadow, as the trees are.
    // (0.6.58) Each desk thing's buffers (and textures) made apart from its
    // program, at rest before it's ready (deskSteps): they had been made in
    // the frame that first drew the desk, mid-glide on a phone.
    let deskGeo = null;
    const deskGeometry = () => {
      if (deskGeo || !D) return deskGeo;
      const { data, wood } = D.deskLayout();
      const db = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, db);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const arrayFrom = first => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        for (let i = 0; i < 3; i++) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, 4, gl.FLOAT, false, D.DESK_STRIDE * 4, first * D.DESK_STRIDE * 4 + i * 16);
          gl.vertexAttribDivisor(i, 1);
        }
        gl.bindVertexArray(null);
        return vao;
      };
      const vao = arrayFrom(0);
      const shadowVao = arrayFrom(wood);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);

      deskGeo = { vao, shadowVao, buf: db, wood };
      return deskGeo;
    };
    const deskBy = {};
    const deskProgram = (wait = requiredPass, dev = deskDev()) => {
      if (deskBy[dev] != null) return deskBy[dev];
      if (noDesk) return (deskBy[dev] = false);
      const h = startDeskAsync(dev);
      const dp = readyProgram(h, wait);
      if (!dp) return h?.failed ? (deskBy[dev] = false) : null;
      return (deskBy[dev] = { prog: dp, ...deskGeometry(), u: uniformLookup(dp) });
    };
    // (0.3.8) The laptop (laptopShader.js): its mesh up once, and its
    // texture (the keys, the trackpad, the logo) drawn once, on unit 6.
    let laptopGeo = null;
    const laptopGeometry = () => {
      if (laptopGeo || !D) return laptopGeo;
      const { data, count, screenFirst, screenCount } = D.laptopMesh();
      const lb = gl.createBuffer();
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, lb);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [i, n, at] of [[0, 3, 0], [1, 3, 3], [2, 1, 6]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, D.LAPTOP_STRIDE * 4, at * 4);
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.activeTexture(gl.TEXTURE6);
      const tex = texture(gl, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, D.LAPTOP_TEX.w, D.LAPTOP_TEX.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, D.laptopTexels());
      gl.generateMipmap(gl.TEXTURE_2D);
      if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxAniso));
      gl.activeTexture(gl.TEXTURE0);

      laptopGeo = { vao, buf: lb, tex, count, screenFirst, screenCount };
      return laptopGeo;
    };
    let laptop = null;
    const laptopProgram = (wait = requiredPass) => {
      if (laptop !== null) return laptop;
      if (noLaptop) return (laptop = false);
      const h = startLaptopAsync();
      const lp = readyProgram(h, wait);
      if (!lp) return h?.failed ? (laptop = false) : null;
      laptop = { prog: lp, ...laptopGeometry(), u: uniformLookup(lp) };
      return laptop;
    };
    // (0.3.10) The tablet and its books (tabletShader.js), on portrait
    // frames: placed once, the back's texture on unit 7.
    let tabletGeo = null;
    const tabletGeometry = () => {
      if (tabletGeo || !D) return tabletGeo;
      const { data, count, duoCount } = D.tabletMesh();
      const tb = gl.createBuffer();
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, tb);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [i, n, at] of [[0, 3, 0], [1, 3, 3], [2, 1, 6], [3, 3, 7], [4, 3, 10]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, D.TABLET_STRIDE * 4, at * 4);
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.activeTexture(gl.TEXTURE7);
      const tex = texture(gl, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, D.TABLET_TEX.w, D.TABLET_TEX.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, D.tabletTexels());
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE0);

      tabletGeo = { vao, buf: tb, tex, count, duoCount };
      return tabletGeo;
    };
    let tablet = null;
    const tabletProgram = (wait = requiredPass) => {
      if (tablet !== null) return tablet;
      if (noLaptop) return (tablet = false);
      const h = startTabletAsync();
      const tp = readyProgram(h, wait);
      if (!tp) return h?.failed ? (tablet = false) : null;
      tablet = { prog: tp, ...tabletGeometry(), u: uniformLookup(tp) };
      return tablet;
    };
    // (0.3.11) The desk lamp (lampShader.js): no texture; its mesh rebuilt
    // whenever its top half is dragged to a new pose (../lampPose.js).
    let lampGeo = null;
    const lampGeometry = () => {
      if (lampGeo || !D) return lampGeo;
      const pose = getLampPose();
      const { data, count } = D.lampMesh(pose);
      const mb = gl.createBuffer();
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, mb);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      for (const [i, n, at] of [[0, 3, 0], [1, 3, 3], [2, 1, 6], [3, 1, 7]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, D.LAMP_STRIDE * 4, at * 4);
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);

      lampGeo = { vao, buf: mb, count, pose };
      return lampGeo;
    };
    let lamp = null;
    const lampProgram = (wait = requiredPass) => {
      if (lamp !== null) return lamp;
      if (noLamp) return (lamp = false);
      const h = startLampAsync();
      const mp = readyProgram(h, wait);
      if (!mp) return h?.failed ? (lamp = false) : null;
      lamp = { prog: mp, ...lampGeometry(), u: uniformLookup(mp) };
      dirty = true;
      kickRef.current();
      return lamp;
    };
    // (0.3.12) The things on the desk (propsShader.js): one mesh, built once;
    // and the steam off the mug, a small pass of its own (no buffer).
    let propsGeo = null;
    const propsGeometry = () => {
      if (propsGeo || !D) return propsGeo;
      const { data, count } = D.propsMesh();
      const pb = gl.createBuffer();
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, pb);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [i, n, at] of [[0, 3, 0], [1, 3, 3], [2, 1, 6], [3, 2, 7]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, D.PROPS_STRIDE * 4, at * 4);
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);

      propsGeo = { vao, buf: pb, count };
      return propsGeo;
    };
    const propsBy = {};
    const propsProgram = (wait = requiredPass, dev = deskDev()) => {
      if (propsBy[dev] != null) return propsBy[dev];
      if (noProps) return (propsBy[dev] = false);
      const h = startPropsAsync(dev);
      const pp = readyProgram(h, wait);
      if (!pp) return h?.failed ? (propsBy[dev] = false) : null;
      return (propsBy[dev] = { prog: pp, ...propsGeometry(), u: uniformLookup(pp) });
    };
    // (0.4.0) The house on the hill and its pool (houseShader.js; in 3D
    // from 0.4.1): one mesh, built once. Built in a worker
    // (houseWorker.js) on approach or direct entry; null
    // until it's back, then the program and buffers on first use.
    let house = null;
    let houseWorker = null;
    // Diagnostic full-detail reference path for distinguishing indexing from
    // geometry/shader changes; normal visitors always use indexed storage.
    const uploadVertices = (mesh, stride) => {
      if (indexedHouse) return mesh.vertices;
      const count = mesh.indexCount ?? mesh.count;
      const expanded = new mesh.vertices.constructor(count * stride);
      for (let i = 0; i < count; i++) {
        const from = mesh.indices[i] * stride;
        expanded.set(mesh.vertices.subarray(from, from + stride), i * stride);
      }
      return expanded;
    };
    // (0.4.48, 0.5.33) Leaf instance VAOs cached per offset `first` (like
    // `trees.vaoAt`) so drawLeaves never mutates active VAO attrib pointers mid-frame.
    const LEAF_ATTRIBS = [[6, 3, 0], [7, 3, 3], [8, 3, 6], [9, 4, 9], [10, 1, 13]];
    const makeLeafVao = (L, first) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, L.tbuf);
      for (const [i, n, at] of [[11, 3, 0], [12, 4, 3], [13, 2, 7]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, H.LEAF_TEMPLATE_STRIDE * 4, at * 4);
      }
      const s = H.LEAF_INSTANCE_STRIDE;
      gl.bindBuffer(gl.ARRAY_BUFFER, L.ibuf);
      for (const [i, n, at] of LEAF_ATTRIBS) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, s * 4, (first * s + at) * 4);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.ebo);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      return vao;
    };
    const leafVaoAt = (L, first) => {
      let v = L.vaos.get(first);
      if (!v) {
        v = makeLeafVao(L, first);
        L.vaos.set(first, v);
      }
      return v;
    };
    const updateHouseBuffer = () => {
      if (!house || !houseBuilt || !H) return;
      const hm = houseBuilt.house;
      if (hm.vertices && hm.indices) {
        gl.bindBuffer(gl.ARRAY_BUFFER, house.buf);
        gl.bufferData(gl.ARRAY_BUFFER, uploadVertices(hm, H.PACKED_WORDS), gl.STATIC_DRAW);
        H.uploadTables(gl, hm.tables, house.vtables);
        hm.tables = null;
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, house.ibo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, hm.indices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
        hm.vertices = null;
        hm.indices = null;
      }
      house.indexCount = hm.indexCount;
      house.lawnChunk = hm.lawnChunk;
      house.chunks = hm.chunks;
      house.runs = hm.runs;
      house.panes = hm.glass;
      // (0.4.48) Its leaves, into the templates' instance buffers.
      for (const l of hm.leaves ?? []) {
        const L = house.leaves.find(k => k.template === l.template);
        if (!L) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, L.ibuf);
        gl.bufferData(gl.ARRAY_BUFFER, l.data, gl.STATIC_DRAW);
        Object.assign(L, { count: l.count, runs: l.runs });
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      dirty = true;
      kickRef.current();
    };
    // Inline 4-line context query (matches houseLightmap.js lightmapHashContext)
    // so houseWorker spawns immediately without waiting for houseSubsystem chunk.
    const lmContextNow = extra => {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      return [String(gpu), String(gl.getParameter(gl.VERSION)), typeof navigator !== 'undefined' ? navigator.userAgent : '', extra];
    };
    buildHouse = () => {
      if (stopped || houseWorker || houseBuilt) return;
      // (0.5.13) The house's builder only where there's no worker: its own
      // chunk, never in the opening's.
      const here = () => {
        import('./houseBuild').then(({ buildHouse: buildHouseMeshes }) => {
          if (stopped || houseBuilt) return;
          houseBuilt = buildHouseMeshes();
          if (!houseComplete) setHouseReadiness('mesh-ready');
          if (H) updateHouseBuffer();
          if (houseWarmed && H && warmHouse) warmHouse(isDirectHouse);
          preparation.resume();
          dirty = true;
          kickRef.current();
        });
      };
      try {
        houseWorker = new Worker(new URL('./houseWorker.js', import.meta.url));
        const worker = houseWorker;
        worker.onmessage = e => {
          // (0.4.44) Its second message: the browser's copy is written.
          if (e.data?.stored) return worker.terminate();
          if (stopped) return worker.terminate();
          if (e.data?.error) return workerFailed(e.data.error);
          houseBuilt = e.data;
          if (houseBuilt.lmKey) lmHash = houseBuilt.lmKey;
          if (H) {
            // (0.6.7) The lights' data and the bake's key, from the worker.
            if (houseBuilt.lightData) H.setHouseLightData(houseBuilt.lightData);
            houseBuilt.lightData = null;
            // (0.4.57) A stored bake that isn't whole is dropped: baked instead.
            const lmOk = d => (d instanceof Uint32Array && d.length === H.LIGHTMAP_BOUNDS.size[0] * H.LIGHTMAP_BOUNDS.size[1]) || H.validLightmap(d, ...H.LIGHTMAP_BOUNDS.size);
            if (houseBuilt.lightmapData && !lmOk(houseBuilt.lightmapData)) houseBuilt.lightmapData = null;
          }
          if (!houseComplete) setHouseReadiness('mesh-ready');
          houseWorker = null;
          if (H) updateHouseBuffer();
          if (houseWarmed && H && warmHouse) warmHouse(isDirectHouse);
          preparation.resume();
          // (Redrawn with it, even at rest.)
          dirty = true;
          kickRef.current();
        };
        const workerFailed = msg => {
          if (stopped) return;
          worker.terminate();
          if (houseWorker === worker) houseWorker = null;
          if (Array.isArray(window.__errors)) window.__errors.push(`house worker: ${msg}`);
          here();
        };
        worker.onerror = () => workerFailed('error');
        worker.onmessageerror = () => workerFailed('messageerror');
        const pb = params.get('prebuilt');
        let lmContext = null;
        try {
          lmContext = useLmCache && !noHouse ? lmContextNow(indexedHouse ? '' : 'expanded') : null;
        } catch {
          lmContext = null;
        }
        const lmb = params.get('lmbaked');
        const wantBaked = useLightmap && !noHouse && indexedHouse && lmb !== '0' && (lmb === '1' || wantsShippedLightmap());
        houseWorker.postMessage({ cache: params.get('housecache') !== '0', prebuilt: pb !== '0', lights: true, lmContext, wantBaked, lowMem: touchDevice });
      } catch {
        here();
      }
    };
    if (isDirectHouse || houseWarmed) buildHouse();
    const houseProgram = (wait = requiredPass) => {
      if (house !== null) return house;
      if (noHouse) return (house = false);
      ensureWarmHouse();
      if (!H) return null;
      buildHouse();
      if (!houseBuilt) return null;
      if (!houseBuilt.house.runs?.mats) houseParts.off = mirrorParts.off = true;
      const parts = partPrograms(houseParts, wait);
      if (!parts && !houseParts.off) return null;
      const h = parts ? null : startHouseAsync();
      const hp = parts ? parts[SPLIT_MAIN].prog : readyProgram(h, wait);
      if (!hp) return h?.failed ? (house = false) : null;
      let lmProgs = null;
      if (useLightmap && !lmStored()) {
        const la = lightmapAtlasAsync ?? (wait || canStartCompile() ? startLightmapAtlasAsync() : null);
        const ll = lightmapLawnAsync ?? (wait || canStartCompile() ? startLightmapLawnAsync() : null);
        if (!la || !ll) return null;
        const lap = readyProgram(la, wait);
        const llp = readyProgram(ll, wait);
        if ((!lap && !la?.failed) || (!llp && !ll?.failed)) return null;
        if (lap && llp) lmProgs = { atlas: lap, lawn: llp };
      }
      // (0.4.47) Its variants: slotted in as each links, after what the house
      // needs is linked (`warmVariants`); until then, and for one that fails, the full
      // shader draws their runs, to the same pixels.
      const variants = useVariants ? HOUSE_VARIANTS.map(() => null) : null;
      const CURTAIN_WORDS = H.PACKED_WORDS + H.CURTAIN_STRIDE - H.HOUSE_STRIDE;
      const hm = houseBuilt.house;
      const hb = gl.createBuffer();
      const hib = gl.createBuffer();
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, hb);
      gl.bufferData(gl.ARRAY_BUFFER, uploadVertices(hm, H.PACKED_WORDS), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, hib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, hm.indices, gl.STATIC_DRAW);
      H.pointPacked(gl);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      // Exact underwater-tile IBO (~92 tris) so 60 Hz `house-under` caustics
      // only shades actual underwater pool tiles instead of 12k terrace tris.
      // Prefer worker-filtered indices to avoid scanning 1.55M indices on main thread.
      let underIbo = null;
      let underVao = null;
      let underCount = 0;
      let underIdx = hm.underIndices || null;
      hm.underIndices = null;
      if (!underIdx && hm.vertices && hm.indices && hm.tables?.scalars) {
        const vf = new Float32Array(hm.vertices.buffer, hm.vertices.byteOffset, hm.vertices.length);
        const scalars = hm.tables.scalars;
        const idx = hm.indices;
        const pw = H.PACKED_WORDS;
        const pyMax = POOL.at[1] + 0.02;
        const tileId = HOUSE_PART.tile;
        const uIdx = [];
        for (let i = 0; i < idx.length; i += 3) {
          const a = idx[i], b = idx[i + 1], c = idx[i + 2];
          const pIdx = hm.vertices[a * pw + 3] >>> 20;
          if (Math.floor(scalars[pIdx] + 0.001) !== tileId) continue;
          const ya = vf[a * pw + 1], yb = vf[b * pw + 1], yc = vf[c * pw + 1];
          if (ya < pyMax || yb < pyMax || yc < pyMax) uIdx.push(a, b, c);
        }
        if (uIdx.length) underIdx = new Uint32Array(uIdx);
      }
      if (underIdx && underIdx.length) {
        underCount = underIdx.length;
        underIbo = gl.createBuffer();
        underVao = gl.createVertexArray();
        gl.bindVertexArray(underVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, hb);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, underIbo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, underIdx, gl.STATIC_DRAW);
        H.pointPacked(gl);
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      }
      hm.vertices = null;
      hm.indices = null;

      // (0.4.4) The curtains: their own buffer, both their shapes.
      const cm = houseBuilt.curtains;
      const cb = gl.createBuffer();
      const cib = gl.createBuffer();
      const cvao = gl.createVertexArray();
      gl.bindVertexArray(cvao);
      gl.bindBuffer(gl.ARRAY_BUFFER, cb);
      gl.bufferData(gl.ARRAY_BUFFER, uploadVertices(cm, CURTAIN_WORDS), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cm.indices, gl.STATIC_DRAW);
      H.pointPacked(gl, CURTAIN_WORDS - H.PACKED_WORDS);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      cm.vertices = null;
      cm.indices = null;
      // (0.4.48) The plants' leaves: each template's grid, and its leaves
      // as instances (leafInstances.js), drawn by the same programs.
      const leaves = (hm.leaves ?? []).map(l => {
        const tpl = H.leafTemplate(...H.LEAF_TEMPLATES[l.template]);
        const tb = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, tb);
        gl.bufferData(gl.ARRAY_BUFFER, tpl.data, gl.STATIC_DRAW);
        const ib = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, ib);
        gl.bufferData(gl.ARRAY_BUFFER, l.data, gl.STATIC_DRAW);
        // (0.6.65) A template's instances are all of one material.
        const group = SPLIT_OF[Math.floor((l.data[13] ?? HOUSE_PART.leaf) + 0.001)];
        l.data = null;
        const ebo = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tpl.indices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
        const L = { template: l.template, group, variant: l.variant ?? H.LEAF_VARIANT, vao: null, vaos: new Map(), tbuf: tb, ibuf: ib, ebo, n: tpl.indices.length, count: l.count, runs: l.runs };
        L.vao = makeLeafVao(L, 0);
        L.vaos.set(0, L.vao);
        return L;
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      // (0.4.30) The lights' data, a texel each, on unit 16 for good (0–15
      // are taken; WebGL2 gives at least 32).
      const lt = gl.createTexture();
      gl.activeTexture(gl.TEXTURE16);
      gl.bindTexture(gl.TEXTURE_2D, lt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const ld = H.houseLightData();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, ld.width, ld.height, 0, gl.RGBA, gl.FLOAT, ld.data);
      gl.activeTexture(gl.TEXTURE0);
      // (0.4.57) The vertices' tables, on units 18 and 19 for good; every
      // program reading the house's VAO samples them.
      const vtables = H.uploadTables(gl, hm.tables);
      hm.tables = null;
      // (M7) Shared HouseFrame UBO (std140, 76 floats) + separate mirror UBO
      // so pool reflection and main house never orphan the same buffer twice/frame.
      const houseUbo = gl.createBuffer();
      const mirrorUbo = gl.createBuffer();
      const houseUboData = new Float32Array(H.HOUSE_FRAME_FLOATS);
      houseUboData[0] = 1; houseUboData[2] = 1; houseUboData[3] = 1;
      houseUboData[4] = (w || 1) * 0.5; houseUboData[5] = (h || 1) * 0.5; houseUboData[6] = w || 1; houseUboData[7] = h || 1;
      houseUboData[8] = 1; houseUboData[10] = DEPTH_AB[0]; houseUboData[11] = DEPTH_AB[1];
      houseUboData[43] = 1; houseUboData[47] = h || 1;
      houseUboData[58] = canvas.width || 1; houseUboData[59] = canvas.height || 1;
      houseUboData.set(IDENTITY, 60);
      gl.bindBuffer(gl.UNIFORM_BUFFER, mirrorUbo);
      gl.bufferData(gl.UNIFORM_BUFFER, houseUboData, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.UNIFORM_BUFFER, houseUbo);
      gl.bufferData(gl.UNIFORM_BUFFER, houseUboData, gl.DYNAMIC_DRAW);
      gl.bindBufferBase(gl.UNIFORM_BUFFER, H.HOUSE_FRAME_BINDING, houseUbo);
      const bindHouseProg = p => {
        if (!p) return;
        H.tableSamplers(gl, p);
        const bi = gl.getUniformBlockIndex(p, 'HouseFrame');
        if (bi !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, bi, H.HOUSE_FRAME_BINDING);
        gl.useProgram(p);
        for (const [name, unit] of [['uShadow', 9], ['uCaustics', 10], ['uAO', 13], ['uProbe', 15], ['uLightData', 16], ['uLightmap', 17], ['uGrain', 2]]) {
          const loc = gl.getUniformLocation(p, name);
          if (loc !== null) gl.uniform1i(loc, unit);
        }
        gl.useProgram(prog);
      };
      for (const p of parts ? parts.map(v => v.prog) : [hp, ...(variants ?? []).map(v => v?.prog)]) bindHouseProg(p);
      // (0.4.57) The stored bake, uploaded; else baked, and read back once
      // to store (lightmapCache.js), never waiting on the GPU.
      const lmT0 = performance.now();
      const stored = houseBuilt.lightmapData;
      houseBuilt.lightmapData = null;
      const lm = !useLightmap ? null : stored ? H.uploadLightmap(gl, 17, stored) : H.makeLightmap(gl, 17, lt, vao, hm.lawnChunk?.count ?? 0, lmProgs);
      lmTimes = { ms: performance.now() - lmT0, cached: !!lm?.cached, stored: null };
      if (lm && !lm.cached && useLmCache && houseBuilt.key) {
        let key = null;
        try {
          key = `${houseBuilt.key}#${lightmapKeyHash()}`;
        } catch {
          key = null;
        }
        if (key) {
          const times = lmTimes;
          const t0 = performance.now();
          lmReadback = H.startLightmapReadback(gl, lm.tex, data => {
            lmReadback = null;
            if (!data || stopped) return (times.stored = false);
            H.storeLightmap(key, data).then(ok => {
              times.stored = ok;
              times.storeMs = performance.now() - t0;
            });
          });
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      // (0.5.28) Precompute runs overlapping the pool basin (y < POOL.at[1])
      // so 120 Hz at-rest `house-under` caustics only draws ~2-4 pool runs
      // instead of the entire solid house + 15k leaves.
      let poolRuns = null;
      if (hm.runs) {
        const { first, count, box, variant } = hm.runs;
        const px0 = POOL.at[0] - POOL.w / 2 - 0.15;
        const px1 = POOL.at[0] + POOL.w / 2 + 0.15;
        const py1 = POOL.at[1] + 0.05;
        const pz0 = POOL.at[2] - POOL.d / 2 - 0.15;
        const pz1 = POOL.at[2] + POOL.d / 2 + 0.15;
        poolRuns = [];
        for (let r = 0; r < first.length; r++) {
          const o = r * 6;
          if (box[o + 3] < px0 || box[o] > px1 || box[o + 1] > py1 || box[o + 5] < pz0 || box[o + 2] > pz1) continue;
          const v = variant ? variant[r] : undefined;
          const last = poolRuns[poolRuns.length - 1];
          if (last && last[0] + last[1] === first[r] && last[2] === v) last[1] += count[r];
          else poolRuns.push(v === undefined ? [first[r], count[r]] : [first[r], count[r], v]);
        }
      }
      house = {
        prog: hp,
        mirrorProg: null,
        mirrorU: null,
        vao,
        buf: hb,
        ibo: hib,
        lightTex: lt,
        vtables,
        ubo: houseUbo,
        mirrorUbo,
        uboData: houseUboData,
        uboUploaded: new Float32Array(H.HOUSE_FRAME_FLOATS),
        uboHasData: false,
        mirrorUboUploaded: new Float32Array(H.HOUSE_FRAME_FLOATS),
        mirrorUboHasData: false,
        bindProg: bindHouseProg,
        lightmap: lm,
        indexed: indexedHouse,
        indexCount: hm.indexCount,
        lawnChunk: hm.lawnChunk,
        chunks: hm.chunks,
        runs: hm.runs,
        poolRuns,
        underVao,
        underIbo,
        underCount,
        tileProg: null,
        tileAsync: null,
        panes: hm.glass,
        curtains: { vao: cvao, buf: cb, ibo: cib, count: cm.count },
        leaves,
        u: parts ? parts[SPLIT_MAIN].u : uniformLookup(hp),
        variants: parts ? null : variants,
        parts,
        mirrorParts: null,
        split: parts ? H.groupStretches(hm.runs.mats) : null,
      };
      return house;
    };
    // The reflection's program (0.6.65: or its small ones), once linked.
    const houseMirrorReady = (g, wait = false) => {
      if (g.mirrorProg) return true;
      const parts = g.parts && partPrograms(mirrorParts, wait);
      if (parts) {
        for (const { prog: p } of parts) g.bindProg(p);
        g.mirrorParts = parts;
        g.mirrorU = parts[SPLIT_MAIN].u;
        g.mirrorProg = parts[SPLIT_MAIN].prog;
        return true;
      }
      if (g.parts && !mirrorParts.off) return false;
      const mh = startHouseMirrorAsync();
      const mp = mh ? readyProgram(mh, wait) : null;
      if (!mp) return false;
      g.bindProg(mp);
      g.mirrorProg = mp;
      g.mirrorU = uniformLookup(mp);
      return true;
    };
    // (0.4.2) The pool's water (poolWater.js), on texture unit 8: made the
    // first time the pool's in view (null: it can't run here).
    let water;
    // (0.4.65) The water's and bloom's programs, once linked in parallel.
    let fxAsync = null;
    const fxProgram = name => fxAsync?.find(([n]) => n === name)?.[1]?.ready ? fxAsync.find(([n]) => n === name)[1].prog : null;
    const waterSim = () => {
      if (water !== undefined) return water;
      if (!H) { loadHouseSub(); return null; }
      return (water = H.makeWater(gl, 8, fxProgram, !noInvalidate));
    };
    // Whether the pool can be seen: the camera turned to the house.
    let poolSeen = false;
    // Whether the caustics' map has been drawn (texture unit 10).
    let causticsReady = false;
    // And whether the house can (turned at least 50° toward it).
    let houseSeen = false;
    // (0.4.13) And the hill's lawn (wider than the house).
    let lawnSeen = false;
    // Frustum culling for the desk and everything on it during the pool climb.
    let deskSeen = false;
    let steamSeen = false;
    // (0.4.2) The sun's shadow over the house (houseShadow.js): its depth
    // map on texture unit 9 and the program that draws it (null: none here).
    let shadow = null;
    const houseShadow = (wait = requiredPass) => {
      if (shadow !== null) return shadow;
      if (noHouse) return (shadow = false);
      ensureWarmHouse();
      const h = startShadowAsync();
      const sp = readyProgram(h, wait);
      if (!sp) return h?.failed ? (shadow = false) : null;
      if (!H) { loadHouseSub(); return null; }
      const map = H.makeShadow(gl, 9);
      if (!map) return (shadow = false);
      shadow = { prog: sp, map, u: gl.getUniformLocation(sp, 'uLightVP'), leaf: gl.getUniformLocation(sp, 'uLeaf') };
      return shadow;
    };
    // (0.4.2) The glass and the water (houseGlass.js): their mesh and the
    // copy of the frame they bend (texture unit 11, the canvas's size).
    let glass = null;
    const glassProgram = (wait = requiredPass) => {
      if (glass !== null) return glass;
      if (noHouse || noGlass) return (glass = false);
      const hp = houseProgram(wait);
      if (hp === null) return null;
      if (!hp) return (glass = false);
      ensureWarmHouse();
      const h = startGlassAsync();
      const wh = startGlassWaterAsync();
      const gp = readyProgram(h, wait);
      const wp = readyProgram(wh, wait);
      if (h?.failed || wh?.failed) return (glass = false);
      if (!gp || !wp) return null;
      const mesh = H.glassMesh(hp.panes);
      const gb = gl.createBuffer();
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gb);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
      for (const [i, n, at] of [[0, 3, 0], [1, 3, 3], [2, 1, 6], [3, 2, 7]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 9 * 4, at * 4);
      }
      const wvb = gl.createBuffer();
      const wib = gl.createBuffer();
      const waterVao = gl.createVertexArray();
      gl.bindVertexArray(waterVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, wvb);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.waterVerts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 5 * 4, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 5 * 4, 3 * 4);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.waterIndices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);

      const gu = uniformLookup(gp);
      const gwu = uniformLookup(wp);
      const initGlassProg = (p, u, isWater) => {
        gl.useProgram(p);
        gl.uniform4f(u('uPitch'), 1, 0, 1, 1);
        gl.uniform2f(u('uYaw'), 1, 0);
        gl.uniform4f(u('uScreen'), (w || 1) * 0.5, (h || 1) * 0.5, w || 1, h || 1);
        gl.uniform2f(u('uDepthAB'), ...DEPTH_AB);
        gl.uniform1i(u('uScene'), 11);
        gl.uniform2f(u('uFrameUV'), 1, 1);
        if (isWater) {
          gl.uniform1i(u('uWater'), 8);
          gl.uniform1i(u('uReflect'), 12);
          gl.uniform2f(u('uReflectUV'), 1, 1);
        }
      };
      initGlassProg(gp, gu, false);
      initGlassProg(wp, gwu, true);
      gl.useProgram(prog);
      glass = {
        prog: gp, waterProg: wp,
        vao, buf: gb,
        waterVao, waterBuf: wvb, waterIbo: wib,
        mesh: { windows: mesh.windows, rails: mesh.rails, windowsBox: mesh.windowsBox, railsBox: mesh.railsBox, waterCount: mesh.waterCount },
        tex: gl.createTexture(), size: [0, 0],
        u: gu, wu: gwu,
      };
      return glass;
    };
    // (0.4.2) The house's depth along the view, at the canvas's size, for its
    // ambient occlusion (texture unit 13): its program and target (null:
    // none here).
    let aoPass = null;
    const aoTarget = (wait = requiredPass, tiny = false) => {
      if (aoPass === false) return false;
      if (noHouse || noAO || !extFloat) return (aoPass = false);
      if (aoPass === null) {
        ensureWarmHouse();
        const h = startDepthAsync();
        const sh = startDepthSolidAsync();
        const dp = readyProgram(h, wait);
        if (!dp) return h?.failed ? (aoPass = false) : null;
        const sp = sh ? readyProgram(sh, wait) : null;
        if (sh && !sp && !sh.failed) return null;

        H.tableSamplers(gl, dp);
        if (sp) H.tableSamplers(gl, sp);
        const du = uniformLookup(dp);
        const su = sp ? uniformLookup(sp) : null;
        for (const [p, u] of [[dp, du], ...(sp ? [[sp, su]] : [])]) {
          gl.useProgram(p);
          gl.uniform4f(u('uPitch'), 1, 0, 1, 1);
          gl.uniform2f(u('uYaw'), 1, 0);
          gl.uniform4f(u('uScreen'), (w || 1) * 0.5, (h || 1) * 0.5, w || 1, h || 1);
          gl.uniform2f(u('uDepthAB'), ...DEPTH_AB);
          gl.uniformMatrix4fv(u('uLightVP'), false, IDENTITY);
        }
        gl.useProgram(prog);
        aoPass = { prog: dp, u: du, solidProg: sp || null, su, tex: gl.createTexture(), depth: gl.createRenderbuffer(), fbo: gl.createFramebuffer(), size: [0, 0] };
      }
      if (!aoPass) return null;
      const size = tiny && aoPass.size[0] === 0 ? [1, 1] : [canvas.width, canvas.height];
      if (aoPass.size[0] !== size[0] || aoPass.size[1] !== size[1]) {
        if (!aoPass.tex) aoPass.tex = gl.createTexture();
        if (!aoPass.depth) aoPass.depth = gl.createRenderbuffer();
        if (!aoPass.fbo) aoPass.fbo = gl.createFramebuffer();
        aoPass.size = size;
        stillFrameKey = null;
        stillFrameRect = null;
        gl.activeTexture(gl.TEXTURE13);
        gl.bindTexture(gl.TEXTURE_2D, aoPass.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, size[0], size[1], 0, gl.RED, gl.HALF_FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindRenderbuffer(gl.RENDERBUFFER, aoPass.depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size[0], size[1]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, aoPass.fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, aoPass.tex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, aoPass.depth);
        const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        // (0.4.49) The frame's own target, sharing that depth: the AO pass
        // leaves the house's solid depth in it (drawHouseDepth), so the
        // colour pass needn't draw it again (frameTarget); copied onto the
        // canvas at the frame's end. The lawn goes into the AO without
        // writing it (drawHouseDepth), as the frame's lawn comes after the
        // grass.
        if (ok && !noEarlyZ) {
          // (0.5.33) Release deskFrame and opening-only peaksKept before allocating
          // aoPass.frame so budget mobile GPUs (Adreno 619) never hold both at once.
          if (deskFrame) {
            if (keptFrame === deskFrame) keptFrame = null;
            deleteStillBuf(deskFrame);
            deskFrame = null;
          }
          if (!peaksNow || peaksNow.behind || peaksNow.a < 1) freePeaksKept();
          // (0.4.50) Its colour a texture, so the bloom reads it in place
          // of a copy of the canvas.
          aoPass.frame ??= { fbo: gl.createFramebuffer(), tex: gl.createTexture() };
          const f = aoPass.frame;
          gl.activeTexture(gl.TEXTURE0);
          const was = gl.getParameter(gl.TEXTURE_BINDING_2D);
          gl.bindTexture(gl.TEXTURE_2D, f.tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.bindTexture(gl.TEXTURE_2D, was);
          gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.tex, 0);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, aoPass.depth);
          aoPass.frameOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.activeTexture(gl.TEXTURE0);
        if (!ok) {
          gl.deleteTexture(aoPass.tex);
          gl.deleteRenderbuffer(aoPass.depth);
          gl.deleteFramebuffer(aoPass.fbo);
          return (aoPass = false);
        }
      }
      return aoPass;
    };
    // The house's depth into it, before the frame.
    function drawHouseDepth() {
      const g = houseProgram();
      const a = g && aoTarget();
      if (!a) return false;
      const { pitch: P, cm: c } = meadowAt;
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fbo);
      const aw = frameScale < 1 ? fw() : a.size[0];
      const ah = frameScale < 1 ? fh() : a.size[1];
      gl.viewport(0, 0, aw, ah);
      gl.clearColor(1e4, 0, 0, 1);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const lbAoY = lbInset(ah, Math.max(lbPadPx, Math.ceil(20 * (aw / Math.max(w, 1)))));
      if (lbAoY > 0) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, lbAoY, aw, ah - 2 * lbAoY);
      }
      const bindDepthU = u => {
        gl.uniform4f(u('uPitch'), P.cos, P.sin, P.f, P.zoom);
        gl.uniform2f(u('uYaw'), P.yc, P.ys);
        gl.uniform4f(u('uScreen'), P.sx, P.sy, w, h);
        gl.uniform3f(u('uCam'), c.x, c.y, c.z);
        gl.uniform2f(u('uDepthAB'), ...DEPTH_AB);
        gl.uniformMatrix4fv(u('uLightVP'), false, IDENTITY);
        gl.uniform2f(u('uMirror'), 0, 0);
      };
      const ctx = { P, c, fw: w, fh: h, keep: pathKeep(g), yPad: lbCssPad(24) };
      if (a.frameOk) {
        // (0.4.49, 0.5.28) The solid part uses discard-free `solidProg` so
        // hardware Early-Z / Hi-Z stays 100% active across all 518k triangles.
        // The lawn is tested against it with fray discard and MIN blending.
        const sp = a.solidProg || a.prog;
        const su = a.solidProg ? a.su : a.u;
        gl.useProgram(sp);
        bindDepthU(su);
        houseGeometry(g, su, 'solid', ctx);
        if (sp !== a.prog) {
          gl.useProgram(a.prog);
          bindDepthU(a.u);
        }
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.MIN);
        houseGeometry(g, a.u, 'lawn', ctx);
        gl.blendEquation(gl.FUNC_ADD);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      } else {
        gl.useProgram(a.prog);
        bindDepthU(a.u);
        houseGeometry(g, a.u, 'all', ctx);
      }
      if (lbAoY > 0) gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, fw(), fh());
      gl.activeTexture(gl.TEXTURE13);
      gl.bindTexture(gl.TEXTURE_2D, a.tex);
      gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(prog);
      return true;
    }
    let aoReady = false;
    // (0.4.49) Whether this frame is drawn into the AO pass's frame target
    // (aoTarget), over the house's depth already in it.
    let houseDepthIn = false;
    // Active offscreen frame target (aoPass.frame at the pool, or deskFrame at
    // the desk hold when keeping a still frame).
    let frameInTarget = null;
    const frameTarget = () => frameInTarget?.fbo ?? null;
    // The frame onto the canvas.
    // (0.4.57) The frame's texture, left for the bloom to write onto the
    // canvas with its glow (bloom.js `base`): no copy here.
    let mergedFrame = false;
    // (0.4.57) What a pass leaves behind that nothing reads again, dropped
    // so phones' tile GPUs neither load nor store it (`?invalidate=0` off).
    const drop = (...what) => {
      if (!noInvalidate) gl.invalidateFramebuffer(gl.FRAMEBUFFER, what);
    };
    function takeFrame() {
      if (!frameInTarget) return null;
      const ft = frameInTarget;
      // (Its colour is read by the bloom still; only its depth is done.)
      gl.bindFramebuffer(gl.FRAMEBUFFER, ft.fbo);
      drop(gl.DEPTH_ATTACHMENT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      houseDepthIn = false;
      frameInTarget = null;
      mergedFrame = true;
      return ft.tex;
    }
    // (0.4.50) Returns the frame's texture if it was drawn in it.
    function showFrame() {
      if (!frameInTarget) return null;
      const ft = frameInTarget;
      const [cw, ch] = ft.size;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ft.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      // (0.5.17) The frame's part, scaled up onto the whole canvas.
      const [sw, sh] = [fw(), fh()];
      gl.blitFramebuffer(0, 0, sw, sh, 0, 0, cw, ch, gl.COLOR_BUFFER_BIT, sw === cw && sh === ch ? gl.NEAREST : gl.LINEAR);
      if (keepFrame) keptFrame = ft;
      else if (keepStillColor) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, ft.fbo);
        drop(gl.DEPTH_ATTACHMENT);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, ft.fbo);
        drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      houseDepthIn = false;
      frameInTarget = null;
      return ft.tex;
    }
    // (2026-12-25) The finished frame, kept in its target (colour and depth)
    // while the device's OS is in use, so a change on its screen redraws the
    // screen alone (drawScreenOnly) and the valley behind keeps its rest rate.
    let keepFrame = false;
    let keptFrame = null;
    let keptScreenGen = -1;
    let screenOnlyDraws = 0;
    // (0.5.19) The kept still frame. At rest, static parts (house, desk,
    // device, lamp, props, peaks) are kept in `still` (0 Hz refresh); slow
    // world layers (trees, lawn, shadows, meadow) are kept in `stillWorld`
    // at STILL_WORLD_HZ (15 Hz: < 0.5 px / < 0.5 level per step), while
    // grass, flowers, water/caustics, birds/fireflies, steam and glass run
    // every frame. Also covers the desk hold via `deskFrame`.
    let restFrame = false;
    let still = null;
    let stillKey = null;
    let stillHit = false;
    let stillScreenGen = -1;
    let stillWorld = null;
    let stillWorldKey = null;
    let stillWorldHit = false;
    let stillWorldScreenGen = -1;
    let keepStillColor = false;
    let stillFrameKey = null;
    let stillFrameRect = null;
    let deskFrame = null;
    let bloomStillKey = null;
    let glassCopyKey = null;
    let causticsLightKey = '';
    let reflectKept = false;
    let waterRestDt = 0;
    let lastWaterAt = 0;
    let peaksSkipSince = 0;
    let peaksOffSince = 0;
    let houseOffSince = 0;
    const bloomScaleScratch = [1, 1];
    // (0.5.19) The mountains behind the house, in the kept frame too (they
    // fill every pixel nothing stands on, opaque): at rest from the pool
    // not one of their pixels changes in 20 s, day or night, so they're
    // drawn with it and kept as long as it is. `peaksIn`: they're there.
    let peaksIn = false;
    let stillHasPeaks = false;
    const allocStillBuf = (buf, cw, ch) => {
      if (buf && buf.size[0] === cw && buf.size[1] === ch) return buf;
      if (buf === false) return null;
      const b = buf || { fbo: gl.createFramebuffer(), tex: gl.createTexture(), depth: gl.createRenderbuffer(), size: [0, 0] };
      b.size = [cw, ch];
      gl.activeTexture(gl.TEXTURE0);
      const was = gl.getParameter(gl.TEXTURE_BINDING_2D);
      gl.bindTexture(gl.TEXTURE_2D, b.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, was);
      gl.bindRenderbuffer(gl.RENDERBUFFER, b.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, cw, ch);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, b.depth);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) {
        gl.deleteFramebuffer(b.fbo);
        gl.deleteTexture(b.tex);
        gl.deleteRenderbuffer(b.depth);
        return false;
      }
      return b;
    };
    const deleteStillBuf = b => {
      if (!b) return;
      gl.deleteFramebuffer(b.fbo);
      gl.deleteTexture(b.tex);
      gl.deleteRenderbuffer(b.depth);
    };
    const stillTarget = () => {
      const [cw, ch] = frameInTarget ? frameInTarget.size : [canvas.width, canvas.height];
      const prev = still;
      const next = allocStillBuf(still, cw, ch);
      if (frameInTarget) gl.bindFramebuffer(gl.FRAMEBUFFER, frameInTarget.fbo);
      still = next;
      if (next && next !== prev) stillKey = null;
      return next || null;
    };
    const stillWorldTarget = () => {
      const [cw, ch] = frameInTarget ? frameInTarget.size : [canvas.width, canvas.height];
      const prev = stillWorld;
      const next = allocStillBuf(stillWorld, cw, ch);
      if (frameInTarget) gl.bindFramebuffer(gl.FRAMEBUFFER, frameInTarget.fbo);
      stillWorld = next;
      if (next && next !== prev) stillWorldKey = null;
      return next || null;
    };
    const deskFrameTarget = () => {
      if (aoPass?.frameOk && aoPass.size[0] === canvas.width && aoPass.size[1] === canvas.height) {
        if (deskFrame) {
          if (keptFrame === deskFrame) keptFrame = null;
          deleteStillBuf(deskFrame);
          deskFrame = null;
        }
        return { fbo: aoPass.frame.fbo, tex: aoPass.frame.tex, size: aoPass.size };
      }
      const next = allocStillBuf(deskFrame, canvas.width, canvas.height);
      deskFrame = next;
      return next || null;
    };
    const stillKeyNow = (withStaticWorld = false) => {
      const g = house || null;
      // (0.5.21) The lamp's light and pose only while what it lights (the
      // desk and what's on it) can be in the frame: a flicker at the pool,
      // the desk out of sight, doesn't redraw the house.
      const deskLit = deskSeen && !!meadowAt;
      const lp = deskLit ? lampPoseNow() : null;
      const lpKey = lp ? `${lp.yaw},${lp.s},${lp.y}` : false; // (0.6.6) the pose's own fields (was base/a/b/c: always undefined)
      return [canvas.width, canvas.height, houseSeen, deskSeen, withStaticWorld, houseNight(), deskLit && lampLight().join(','), lpKey, deskLit && meadowAt?.lid, houseComplete, !!g?.lightmap, g?.variants ? g.variants.filter(Boolean).length : -1, meadowAt?.device, grainOut, noGrain, peaksNow?.skipGeo ? true : peaksGeo?.ready, peaksLastKey, peaksMoon?.ready, withStaticWorld && meadowAt?.a?.toFixed(3), withStaticWorld && !!trees?.opaque].join('|');
    };
    const stillWorldKeyNow = baseKey => {
      const bucket = motion.matches || frozen ? 0 : Math.floor((windPhase / WIND.speed) * STILL_WORLD_HZ);
      return `${baseKey}|w:${bucket}|m:${meadowAt?.paintA?.toFixed(3) ?? 0}`;
    };
    // Freed when neither the house nor the desk is in view (and on unmount).
    const freeStill = () => {
      if (keptFrame === deskFrame) keptFrame = null;
      deleteStillBuf(still);
      deleteStillBuf(stillWorld);
      deleteStillBuf(deskFrame);
      still = null;
      stillWorld = null;
      deskFrame = null;
      stillKey = null;
      stillWorldKey = null;
      stillFrameKey = null;
      stillFrameRect = null;
      stillScreenGen = -1;
      stillWorldScreenGen = -1;
      bloomStillKey = null;
      glassCopyKey = null;
    };
    // Release heavy house offscreen targets (keeping compiled shaders) after
    // resting back on the Opening or Desk/OS; recreated lazily when needed.
    const freeHouseTargets = () => {
      stillFrameKey = null;
      stillFrameRect = null;
      if (aoPass && aoPass.size[0] > 0) {
        if (keptFrame && aoPass.frame && keptFrame.fbo === aoPass.frame.fbo) keptFrame = null;
        if (aoPass.tex) gl.deleteTexture(aoPass.tex);
        if (aoPass.depth) gl.deleteRenderbuffer(aoPass.depth);
        if (aoPass.fbo) gl.deleteFramebuffer(aoPass.fbo);
        aoPass.tex = null;
        aoPass.depth = null;
        aoPass.fbo = null;
        if (aoPass.frame) {
          gl.deleteTexture(aoPass.frame.tex);
          gl.deleteFramebuffer(aoPass.frame.fbo);
          aoPass.frame = null;
        }
        aoPass.frameOk = false;
        aoPass.size = [0, 0];
      }
      if (glass && glass.size[0] > 0) {
        if (glass.tex) gl.deleteTexture(glass.tex);
        glass.tex = null;
        glass.size = [0, 0];
        glassCopyKey = null;
      }
      if (reflect && reflect.size[0] > 0) {
        gl.deleteTexture(reflect.tex);
        gl.deleteRenderbuffer(reflect.depth);
        gl.deleteFramebuffer(reflect.fbo);
        reflect = null;
        reflectKept = false;
      }
      if (bloom) {
        bloom.release?.();
        bloomStillKey = null;
      }
    };
    const freePeaksGeo = () => {
      if (!peaksGeo) return;
      for (const unit of [PEAKS_G0, PEAKS_G1, PEAKS_G2]) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
      gl.activeTexture(gl.TEXTURE0);
      for (const t of [peaksGeo, peaksGeo.prev, peaksGeo.prevHor, peaksGeo.coarse, peaksGeo.hor]) dropTarget(t);
      peaksGeo = null;
    };
    // From a kept buffer into the active frame target (or the reverse), colour and depth.
    // When restoring at Pool rest and nothing outside the pool basin tests depth,
    // `depthRect` blits DEPTH_BUFFER_BIT only over the pool box (nearly halving bandwidth);
    // when `colorRect` is also provided (outer colour pixels preserved from the previous
    // `stillWorldHit` tick), COLOR_BUFFER_BIT blits only the dirty rect as well.
    const copyBuf = (buf, toBuf, depthRect = null, colorRect = null) => {
      const ft = frameInTarget;
      const [cw, ch] = ft.size;
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, toBuf ? ft.fbo : buf.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, toBuf ? buf.fbo : ft.fbo);
      if (!toBuf && depthRect) {
        if (colorRect) {
          const [cx, cy, rw, rh] = colorRect;
          gl.blitFramebuffer(cx, cy, cx + rw, cy + rh, cx, cy, cx + rw, cy + rh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        } else {
          gl.blitFramebuffer(0, 0, cw, ch, 0, 0, cw, ch, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        }
        const [rx, ry, rw, rh] = depthRect;
        gl.blitFramebuffer(rx, ry, rx + rw, ry + rh, rx, ry, rx + rw, ry + rh, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      } else {
        gl.blitFramebuffer(0, 0, cw, ch, 0, 0, cw, ch, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, ft.fbo);
    };
    const copyStill = toStill => copyBuf(still, toStill);
    const copyStillWorld = (toWorld, depthRect = null, colorRect = null) => copyBuf(stillWorld, toWorld, depthRect, colorRect);
    // (0.4.2) The pool's mirror image's target: a quarter of the canvas (the
    // water's ripples blur it anyway), its depth.
    let reflect = null;
    let reflectUV = [1, 1];
    let reflectScrollTick = 0;
    let lastReflectAt = 0;
    const reflectTarget = () => {
      const size = [Math.max(1, canvas.width >> 2), Math.max(1, canvas.height >> 2)];
      if (reflect && reflect.size[0] === size[0] && reflect.size[1] === size[1]) return reflect;
      if (reflect === false) return null;
      if (!reflect) reflect = { tex: gl.createTexture(), depth: gl.createRenderbuffer(), fbo: gl.createFramebuffer(), size: [0, 0] };
      reflect.size = size;
      gl.activeTexture(gl.TEXTURE12);
      gl.bindTexture(gl.TEXTURE_2D, reflect.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER, reflect.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size[0], size[1]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, reflect.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, reflect.tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, reflect.depth);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
      if (!ok) {
        reflect = false;
        return null;
      }
      return reflect;
    };
    // Tight screen-pixel union of one or more 3D AABBs (padded in CSS px for
    // glass/water refraction), falling back to full frame if any corner is behind camera.
    const boxesRectPx = (boxes, padCss = 0) => {
      const { pitch: P, cm: c } = meadowAt;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (let bi = 0; bi < boxes.length; bi++) {
        const [lo, hi] = boxes[bi];
        for (let i = 0; i < 8; i++) {
          const p = [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]];
          const dx = p[0] - c.x;
          const dz = p[2] - c.z;
          const q = [dx * P.yc - dz * P.ys, p[1] - c.y, dx * P.ys + dz * P.yc];
          const zp = -q[1] * P.sin + q[2] * P.cos;
          if (zp <= 0.05) return [0, 0, fw(), fh()];
          const vp = -q[1] * P.cos - q[2] * P.sin;
          const sx = P.sx + (P.zoom * P.f * q[0]) / zp;
          const sy = P.sy + (P.zoom * P.f * vp) / zp;
          x0 = Math.min(x0, sx);
          x1 = Math.max(x1, sx);
          y0 = Math.min(y0, sy);
          y1 = Math.max(y1, sy);
        }
      }
      const k = fw() / w;
      const pad = Math.ceil(padCss * k) + 4;
      const X0 = Math.max(0, Math.floor(x0 * k) - pad);
      const X1 = Math.min(fw(), Math.ceil(x1 * k) + pad);
      const Y0 = Math.max(0, fh() - Math.ceil(y1 * k) - pad);
      const Y1 = Math.min(fh(), fh() - Math.floor(y0 * k) + pad);
      return X1 > X0 && Y1 > Y0 ? [X0, Y0, X1 - X0, Y1 - Y0] : null;
    };
    const houseRect = () => boxesRectPx([[HOUSE_BOUNDS.lo, HOUSE_BOUNDS.hi]], 0);
    const prepareFrameCopy = (g, tiny = false) => {
      const tw = tiny && g.size[0] === 0 ? 1 : canvas.width;
      const th = tiny && g.size[0] === 0 ? 1 : canvas.height;
      if (!g.tex) g.tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE11);
      gl.bindTexture(gl.TEXTURE_2D, g.tex);
      if (g.size[0] !== tw || g.size[1] !== th) {
        g.size = [tw, th];
        glassCopyKey = null;
        // (0.5.28) RGBA8 matches aoPass.frame natively, avoiding RGBA→RGB
        // format conversion during copyTexSubImage2D.
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      gl.activeTexture(gl.TEXTURE0);
    };
    // (0.4.50) Where the water is on screen (CSS px, [x0, y0, x1, y1]),
    // padded a tenth of the frame each way for its ripples' nudge (the
    // reflection is read only there), or null for the whole frame.
    const poolRect = (padFrac = 0.1, padPx = 0) => {
      const { pitch: P, cm: c } = meadowAt;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        const p = [POOL.at[0] + (i & 1 ? 0.5 : -0.5) * POOL.w, POOL.at[1] + (i & 2 ? 0.1 : -0.1), POOL.at[2] + (i & 4 ? 0.5 : -0.5) * POOL.d];
        const dx = p[0] - c.x;
        const dz = p[2] - c.z;
        const q = [dx * P.yc - dz * P.ys, p[1] - c.y, dx * P.ys + dz * P.yc];
        const zp = -q[1] * P.sin + q[2] * P.cos;
        if (zp <= 0.05) return null;
        const vp = -q[1] * P.cos - q[2] * P.sin;
        const sx = P.sx + (P.zoom * P.f * q[0]) / zp;
        const sy = P.sy + (P.zoom * P.f * vp) / zp;
        x0 = Math.min(x0, sx);
        x1 = Math.max(x1, sx);
        y0 = Math.min(y0, sy);
        y1 = Math.max(y1, sy);
      }
      const px = padFrac * w + padPx;
      const py = padFrac * h + padPx;
      const r = [Math.max(0, x0 - px), Math.max(0, y0 - py), Math.min(w, x1 + px), Math.min(h, y1 + py)];
      return r[2] > r[0] && r[3] > r[1] ? r : null;
    };
    let mirrorRect = null;
    // A box in a view, or (the pool's reflection) in the water's part of it.
    const seenFor = ctx => {
      const { P, c, fw, fh } = ctx;
      const R = ctx.mirror && mirrorRect;
      if (!R) return (lo, hi) => boxSeen(P, c, fw, fh, lo, hi, ctx.yPad || 0);
      const Q = { ...P, sx: P.sx - R[0], sy: P.sy - R[1] };
      return (lo, hi) => boxSeen(Q, c, R[2] - R[0], R[3] - R[1], lo, hi);
    };
    const poolRectPx = (padFrac = 0, padPx = 28) => {
      const pr = poolRect(padFrac, padPx);
      if (!pr) return null;
      const k = fw() / w;
      const X0 = Math.max(0, Math.floor(pr[0] * k) - 4);
      const X1 = Math.min(fw(), Math.ceil(pr[2] * k) + 4);
      const Y0 = Math.max(0, fh() - Math.ceil(pr[3] * k) - 4);
      const Y1 = Math.min(fh(), fh() - Math.floor(pr[1] * k) + 4);
      return X1 > X0 && Y1 > Y0 ? [X0, Y0, X1 - X0, Y1 - Y0] : null;
    };
    const copyFrame = (g, full = false, customRect = null) => {
      prepareFrameCopy(g);
      // At rest off the pool when nothing behind windows/rails moved, reuse glass.tex.
      if (!full && !poolSeen && stillWorldHit && !birdWeight && stillWorldKey && glassCopyKey === stillWorldKey) return;
      gl.activeTexture(gl.TEXTURE11);
      gl.bindTexture(gl.TEXTURE_2D, g.tex);
      const baseKey = poolSeen && stillHit ? stillKey : (stillWorldHit ? stillWorldKey : stillHit ? stillKey : null);
      const poolOnly = !full && !noPoolCopy && !!baseKey && glassCopyKey === baseKey && poolSeen;
      const r = full ? [0, 0, fw(), fh()] : (poolOnly ? poolRectPx() : null) ?? customRect ?? houseRect();
      if (r) gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, r[0], r[1], r[0], r[1], r[2], r[3]);
      if (!full && !poolOnly) glassCopyKey = poolSeen && stillKey ? stillKey : (stillWorldKey ?? stillKey ?? null);
      gl.activeTexture(gl.TEXTURE0);
    };
    // (0.4.4) The birds (birdShader.js): a program, and per species its mesh
    // and a buffer of its flock's instances, filled every frame.
    let birdPass = null;
    const birdProgram = (wait = requiredPass) => {
      if (birdPass !== null) return birdPass;
      const h = startBirdAsync();
      const bp = readyProgram(h, wait);
      if (!bp) return h?.failed ? (birdPass = false) : null;
      // (0.4.24) And the butterflies, a fourth kind; (0.4.26) the
      // fireflies a fifth, last (their light is added on).
      const kinds = ['swallow', 'kite', 'goose', 'butterfly', 'firefly'].map((name, kind) => {
        const { data, count } = name === 'butterfly' ? D.butterflyMesh() : name === 'firefly' ? D.fireflyMesh() : D.birdMesh(name);
        const mb = gl.createBuffer();
        const ib = gl.createBuffer();
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, mb);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        for (const [i, n, at] of [[0, 3, 0], [1, 3, 3], [2, 1, 6], [3, 2, 7]]) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, n, gl.FLOAT, false, D.BIRD_STRIDE * 4, at * 4);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, ib);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D.BIRD_INSTANCE), gl.DYNAMIC_DRAW);
        for (const [i, at] of [[4, 0], [5, 4], [6, 8]]) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, 4, gl.FLOAT, false, D.BIRD_INSTANCE * 4, at * 4);
          gl.vertexAttribDivisor(i, 1);
        }
        gl.bindVertexArray(null);
        return { name, kind, vao, mb, ib, cap: D.BIRD_INSTANCE, count, joints: name === 'firefly' ? { shoulder: [0, 0, 0], wrist: 0 } : D.jointsOf(name) };
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);

      birdPass = { prog: bp, kinds, u: uniformLookup(bp) };
      return birdPass;
    };
    const birdWant = { swallow: false, kite: false, goose: false };
    const birdFlocks = { swallow: null, kite: null, goose: null, butterfly: null, firefly: null };
    // (0.4.26) `glow`: the fireflies alone, added on after the sky's pass
    // (which would paint over them where they're before it), by night.
    function drawBirds(glow = false) {
      const g = birdProgram();
      if (!g) return;
      const { pitch: P, cm: c, colours } = meadowAt;
      if (glow) {
        birdFlocks.swallow = birdFlocks.kite = birdFlocks.goose = birdFlocks.butterfly = null;
        birdFlocks.firefly = D.firefliesAt(skyT, houseNight());
      } else {
        birdWant.swallow = boxSeen(P, c, w, h, D.BIRD_BOUNDS.swallow[0], D.BIRD_BOUNDS.swallow[1]);
        birdWant.kite = boxSeen(P, c, w, h, D.BIRD_BOUNDS.kite[0], D.BIRD_BOUNDS.kite[1]);
        birdWant.goose = boxSeen(P, c, w, h, D.BIRD_BOUNDS.goose[0], D.BIRD_BOUNDS.goose[1]);
        const b = D.birdsAt(skyT, birdWeight, birdWant);
        birdFlocks.swallow = b.swallow;
        birdFlocks.kite = b.kite;
        birdFlocks.goose = b.goose;
        birdFlocks.butterfly = D.butterfliesAt(skyT, birdWeight);
        birdFlocks.firefly = null;
      }
      const flocks = birdFlocks;
      if (!flocks.swallow && !flocks.kite && !flocks.goose && !flocks.butterfly && !flocks.firefly) return;
      gl.useProgram(g.prog);
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      // (0.5.6) On the plateau under the 3D mountains: no blade past its rim.
      gl.uniform1f(g.u('uRim'), peaksNow?.behind ? 1 : 0);
      gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
      gl.uniform2fv(g.u('uSunDir'), colours.dir);
      gl.uniform3fv(g.u('uSun'), rgb01(colours.sun));
      gl.uniform3fv(g.u('uEnvTop'), rgb01(colours.env[0]));
      gl.uniform3fv(g.u('uEnvLow'), rgb01(colours.env[1]));
      gl.uniform3fv(g.u('uHaze'), rgb01(meadowAt.mist ?? colours.env[1]));
      gl.uniform1f(g.u('uNight'), houseNight());
      gl.uniform1i(g.u('uGrain'), 2);
      gl.uniform1f(g.u('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(recipeRef.current));
      gl.uniform1f(g.u('uCssPerPx'), w / fw());
      gl.uniform1f(g.u('uResY'), fh());
      if (glow) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
      }
      for (const k of g.kinds) {
        const data = flocks[k.name];
        if (!data || !data.length) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, k.ib);
        if (data.length > k.cap) {
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
          k.cap = data.length;
        } else {
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
        }
        gl.uniform1i(g.u('uKind'), k.kind);
        gl.uniform3fv(g.u('uShoulder'), k.joints.shoulder);
        gl.uniform1f(g.u('uWrist'), k.joints.wrist);
        gl.bindVertexArray(k.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, k.count, data.length / D.BIRD_INSTANCE);
      }
      if (glow) {
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.useProgram(prog);
    }
    const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    let steam = null;
    const steamProgram = (wait = requiredPass) => {
      if (steam !== null) return steam;
      if (noProps) return (steam = false);
      const h = startSteamAsync();
      const sp = readyProgram(h, wait);
      if (!sp) return h?.failed ? (steam = false) : null;

      steam = { prog: sp, vao: gl.createVertexArray(), u: uniformLookup(sp) };
      return steam;
    };
    const DEPTH_AB = (() => {
      const n = DEPTH.near * 40;
      const f = DEPTH.far * 40;
      return [(f + n) / (f - n), (-2 * f * n) / (f - n)];
    })();
    // What the grass draws with, from the last rebuild (null: no grass).
    let grassAt = null;
    // The footsteps: the walker, and the camera they're cast through.
    const walker = createWalker();
    // (0.3.2) This load's boot; `?boot=<n>` draws boot n (stills).
    const bootN = new URLSearchParams(window.location.search).get('boot');
    const boot = bootOf(bootN ? seeded(Number(bootN)) : Math.random);
    const printPos = new Float32Array(MAX_PRINTS * 4);
    const printFoot = new Float32Array(MAX_PRINTS);
    const printOut = { pos: printPos, foot: printFoot, n: 0 };
    // (0.6.56) The grass and the flowers read the prints from a texture
    // (grassShader.js PUSH_SUM, a loop: one copy of printPush, not 24), on
    // a unit nothing else uses, bound for good once made.
    const PRINT_UNIT = 30;
    const printTexBuf = new Float32Array(MAX_PRINTS * 8);
    let printTex = null;
    const uploadPrints = n => {
      printTexBuf.set(printPos.subarray(0, n * 4));
      for (let i = 0; i < n; i++) printTexBuf[MAX_PRINTS * 4 + i * 4] = printFoot[i];
      gl.activeTexture(gl.TEXTURE0 + PRINT_UNIT);
      if (!printTex) {
        printTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, printTex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, MAX_PRINTS, 2, 0, gl.RGBA, gl.FLOAT, printTexBuf);
      } else {
        gl.bindTexture(gl.TEXTURE_2D, printTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAX_PRINTS, 2, gl.RGBA, gl.FLOAT, printTexBuf);
      }
      gl.activeTexture(gl.TEXTURE0);
    };
    // The live prints as uniforms, for the ground and the grass alike.
    const printsNow = () => {
      const now = performance.now() / 1000;
      const live = grassAt ? walker.live(now) : null;
      const n = live ? live.length : 0;
      if (n > 0) {
        for (let i = 0; i < n; i++) {
          const q = live[i];
          const o = i * 4;
          printPos[o] = q.x;
          printPos[o + 1] = q.z;
          printPos[o + 2] = q.angle;
          printPos[o + 3] = now - q.t;
          printFoot[i] = q.foot;
        }
        uploadPrints(n);
      }
      printOut.n = n;
      return printOut;
    };
    const setPrints = (u, p) => {
      if (p.n > 0) {
        gl.uniform4fv(u('uPrints'), p.pos);
        gl.uniform1fv(u('uFoot'), p.foot);
      }
      gl.uniform1i(u('uPrintN'), p.n);
      gl.uniform1i(u('uPrintTex'), PRINT_UNIT);
      gl.uniform4fv(u('uBoot'), boot);
    };
    let footCam = null;

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE0);
    const skyTex = texture(gl, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SKY_TEXELS, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.activeTexture(gl.TEXTURE1);
    const crestTex = texture(gl, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE2);
    const grainTex = texture(gl, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, GRAIN_SIZE, GRAIN_SIZE, 0, gl.RED, gl.UNSIGNED_BYTE, grainTexels());
    // Lazily populate moonTex (~72 ms on M4, ~250 ms on phone) only if the 2D
    // fallback `prog` actually renders — 3D peaks reads /moon.jpg, never unit 4.
    gl.activeTexture(gl.TEXTURE4);
    const moonTex = texture(gl, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
    let moonTexLoaded = false;
    const ensureMoonTex = () => {
      if (moonTexLoaded) return;
      moonTexLoaded = true;
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, moonTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, MOON_SIZE, MOON_SIZE, 0, gl.RED, gl.UNSIGNED_BYTE, moonFace());
      gl.activeTexture(gl.TEXTURE0);
    };
    // (0.3.2) The meadow's paint: tiled in world space, so it repeats and
    // mipmaps (anisotropic where the browser has it: the ground is seen
    // at a grazing angle). Building it takes ~20–30 ms, so it waits for the
    // browser to be idle after load, or for the meadow pass if that comes
    // first; never on the load path.
    let meadowTex = null;
    const meadowTexture = () => {
      if (meadowTex) return meadowTex;
      if (!D) {
        loadDeskSub();
        return null;
      }
      const texels = D.meadowTexels();
      gl.activeTexture(gl.TEXTURE5);
      const tex = texture(gl, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, D.MEADOW_SIZE, D.MEADOW_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, texels);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, maxAniso));
      meadowTex = tex;
      return meadowTex;
    };
    const idle = window.requestIdleCallback ?? (cb => setTimeout(cb, 1500));
    const warmIdles = [];

    const cleanGL = () => {
      // (Leaving the state as the frame loop expects it.)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, fw(), fh());
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(prog);
    };

    // (0.5.10) Loading in the order the visitor meets things: the mountains
    // first (nothing else is prepared until the opening is up, or after 5 s
    // whatever happens), then everything down to the desk, then the house,
    // all in the background so nobody waits at any of them.
    const mountedAt = performance.now();
    const openingFirst = () => peaksShown || !peaksNow || peaksNow.skipGeo || peaksMode === false || deskSeen || performance.now() - mountedAt > 5000;
    // (2026-12-26) The device's OS touched, moving or scrolled lately, on a
    // phone: what's prepared in the background waits, since a program built
    // between two taps held the next one's frames up for 200-560 ms. Lately is
    // 2.5 s, the pause between taps; after 15 s of that on end half a second,
    // and after 25 s nothing waits, or what comes next would never load.
    let osUsedAt = -1e9; // a touch, or a scroll in an app (onOsUse)
    let osUsedFrom = 0;
    let preparedAt = 0;
    const OS_QUIET_MS = Number(params.get('osquiet') ?? 2500);
    const osUsed = now => {
      const quiet = now - Math.max(osUsedAt, screenBusyAt);
      if (!touchDevice || osHoldParam === '0' || screenUi < 0.99 || quiet > OS_QUIET_MS) {
        osUsedFrom = now;
        return false;
      }
      const on = now - osUsedFrom;
      return on < 15000 || (on < 25000 && quiet < 500);
    };
    const preparation = createPreparationQueue({
      backoffDelay: touchDevice ? 16 : 6,
      schedule: next => {
        if (isDirectHouse || loadingRef.current?.dataset.active === 'true') {
          return setTimeout(next, 4);
        }
        return typeof window.requestIdleCallback === 'function'
          ? window.requestIdleCallback(deadline => next(deadline), { timeout: touchDevice ? 50 : 16 }) // (0.6.7, 0.6.22) longer idle timeout on mobile so background PSO prep never preempts rAF frames
          : setTimeout(next, touchDevice ? 16 : 8);
      },
      cancel: id => {
        clearTimeout(id);
        window.cancelIdleCallback?.(id);
      },
      restore: cleanGL,
      canRun: () => {
        if (stopped || document.hidden) return false;
        // (0.6.53) Nor mid-glide: a compile started there, on a GPU without
        // parallel compiles, holds up the glide's own frames.
        // (0.6.53) A GPU that compiles in the background starts the desk's
        // programs during the intro's tilt (a cheap homography, 2.2 s):
        // compiles only, the steps that draw wait for the landing (`intro`).
        const tiltPrep = !!extParallel && !tiltBlocked && intro?.phase === 'tilt' && params.get('tiltprep') !== '0';
        // (0.6.58) No calm after the landing any more (it held the queue
        // 0.9 s): a visitor who glided on at once then met the desk's
        // programs compiled mid-glide (Pixel 10 814 → 117 ms worst frame) and
        // the laptop's screen black for the whole glide (Mac, iPhone). The
        // work lands on the rest at the landing instead, where it fell 0.9 s
        // later anyway for a visitor who waited.
        if (orbit || !settled() || (intro && !tiltPrep) || (camMoving() && !isDirectHouse)) {
          setTimeout(() => preparation.resume(), 100);
          return false;
        }
        // (2026-12-26) Nor while a phone's OS is in use (`osUsed`).
        if (osUsed(performance.now())) {
          setTimeout(() => preparation.resume(), 150);
          return false;
        }
        if (openingFirst()) {
          preparedAt = performance.now();
          return true;
        }
        // (Asked again shortly: the queue waits on a no.)
        setTimeout(() => preparation.resume(), 100);
        return false;
      },
      onReady: () => {
        dirty = true;
        kickRef.current();
      },
    });
    const scheduleQueue = (steps, first = false) => (first ? preparation.addFirst(steps) : preparation.add(steps));

    // (0.4.33) Progressive preparation: secondary passes are compiled in idle slots
    // throttled to at most 2 concurrent compiles in flight, ordered by scroll approach.
    const portraitFirst = window.innerHeight > window.innerWidth;
    let deskPipelinesWarmed = false;
    const initCameraU = (p, u) => {
      gl.useProgram(p);
      gl.uniform4f(u('uPitch'), 1, 0, 1, 1);
      gl.uniform2f(u('uYaw'), 1, 0);
      gl.uniform4f(u('uScreen'), (w || 1) * 0.5, (h || 1) * 0.5, w || 1, h || 1);
      gl.uniform4f(u('uPrin'), (w || 1) * 0.5, (h || 1) * 0.5, w || 1, h || 1);
      gl.uniform2f(u('uSize'), w || 1, h || 1);
      gl.uniform2f(u('uRes'), fw() || 1, fh() || 1);
      gl.uniform2f(u('uDepthAB'), ...DEPTH_AB);
      gl.uniform1i(u('uGrain'), 2);
      gl.uniform1i(u('uMeadow'), 5);
      gl.uniform1i(u('uDeck'), 6);
      gl.uniform1i(u('uBack'), 7);
    };
    // (0.4.33, 0.6.22) Split desk PSO warm-up into 1-shader micro-steps so
    // Android ANGLE/Vulkan never blocks the main thread compiling 5–6 shader
    // pipelines in a single idle callback at opening rest.
    let deskWarmTasks = null;
    let rehearsalFrom = 0;
    // (0.6.62) Whether the desk may be drawn in the frame target (a glide at
    // a lower scale, the still at rest): where programs link in parallel
    // (iPhones), only once its pipelines are warmed for it. Metal builds one
    // per target format, all of them in the first frame that switches.
    const deskTargetOk = () => deskPipelinesWarmed || !extParallel;
    let deskWarmIdx = 0;
    let deskWarmTgt = null;
    // (0.6.53) The grass's and flowers' live pass (transform feedback) once
    // too, at rest: its first run builds its pipeline (Metal). It first runs
    // as the glide lands on the desk, so (0.6.63) after all the glide shows.
    const warmLivePass = p => {
      const tf = gl.createTransformFeedback();
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, buf);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, 16, gl.STREAM_READ);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      gl.uniform1i(p.u('uFirst'), 0);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buf);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArraysInstanced(gl.POINTS, 0, 1, 1);
      gl.endTransformFeedback();
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.deleteTransformFeedback(tf);
      gl.deleteBuffer(buf);
    };
    // Every desk program linked, its mesh and textures made.
    const deskReady = () => {
      const activeDev = portraitFirst ? tablet : laptop;
      return !((!noGrass && (grass === null || flowers === null)) ||
          (!noTrees && (trees === null || trees?.opaque === undefined)) ||
          (!noDesk && deskBy[deskDev()] == null) ||
          (!noLaptop && activeDev === null) ||
          (!noLamp && lamp === null) ||
          (!noProps && (propsBy[deskDev()] == null || steam === null)) ||
          meadowPaint === null || meadowPaintFlat === null || meadowFlowers === null || meadowFlowersFlat === null || meadowFoot === null ||
          birdPass === null);
    };
    // The desk's warm-up draws, a triangle each, in the order the glide
    // first shows them (by rank).
    const deskWarmList = () => {
      const list = [];
      const add = (rank, run) => list.push({ rank, run });
      const P = peaksPrograms();
      if (P?.direct && peaksNow) {
        add(9, () => {
          gl.disable(gl.DEPTH_TEST);
          gl.useProgram(P.direct);
          peaksLight(P.direct, peaksNow);
          peaksFlow(P.direct);
          gl.bindVertexArray(null);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        });
      }
      if (P?.behind && peaksNow) {
        add(1, () => {
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LEQUAL);
          gl.depthMask(false);
          gl.useProgram(P.behind);
          peaksLight(P.behind, peaksNow, 0, true);
          peaksFlow(P.behind);
          gl.bindVertexArray(null);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        });
      }
      if (grass?.prog) {
        add(5, () => {
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LESS);
          gl.depthMask(true);
          initCameraU(grass.prog, grass.u);
          gl.bindVertexArray(grass.vao);
          gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1);
        });
      }
      if (flowers?.prog) {
        add(5, () => {
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LESS);
          gl.depthMask(true);
          meadowTexture();
          initCameraU(flowers.prog, flowers.u);
          gl.bindVertexArray(flowers.vao);
          gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1);
        });
      }
      if (trees?.prog) {
        add(4, () => {
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LESS);
          gl.depthMask(true);
          initCameraU(trees.prog, trees.u);
          gl.bindVertexArray(trees.vao);
          gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1);
        });
        if (trees.opaque?.prog) {
          add(4, () => {
            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LESS);
            gl.depthMask(true);
            initCameraU(trees.opaque.prog, trees.opaque.u);
            gl.bindVertexArray(trees.vao);
            gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1);
          });
          add(4, () => {
            gl.enable(gl.DEPTH_TEST);
            initCameraU(trees.opaque.prog, trees.opaque.u);
            gl.bindVertexArray(trees.vao);
            shadeInto(() => gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1));
          });
        }
      }
      const desk = deskBy[deskDev()];
      const props = propsBy[deskDev()];
      if (desk?.prog) {
        add(7, () => {
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LESS);
          gl.depthMask(true);
          initCameraU(desk.prog, desk.u);
          gl.bindVertexArray(desk.vao);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, 1);
        });
        add(7, () => {
          gl.enable(gl.DEPTH_TEST);
          initCameraU(desk.prog, desk.u);
          gl.bindVertexArray(desk.shadowVao);
          shadeInto(() => gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, 1));
        });
      }
      for (const dev of [laptop, tablet, lamp, props]) {
        if (dev?.prog && dev.vao) {
          const screened = dev === laptop || dev === tablet;
          add(2, () => {
            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LESS);
            gl.depthMask(true);
            initCameraU(dev.prog, dev.u);
            gl.bindVertexArray(dev.vao);
            if (screened) bindScreenUnit();
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (screened) restoreShadowUnit();
          });
        }
      }
      if (birdPass?.prog && birdPass.kinds?.[0]?.vao) {
        add(9, () => {
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LESS);
          gl.depthMask(true);
          initCameraU(birdPass.prog, birdPass.u);
          gl.bindVertexArray(birdPass.kinds[0].vao);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, 1);
        });
      }
      if (meadowVao) {
        for (const [rank, mp, src, dst] of [
          [3, meadowPaint, gl.DST_COLOR, gl.SRC_COLOR],
          [3, meadowPaintFlat, gl.DST_COLOR, gl.SRC_COLOR],
          [8, meadowFlowers, gl.ONE, gl.ONE],
          [8, meadowFlowersFlat, gl.ONE, gl.ONE],
          [8, meadowFoot, gl.ONE, gl.ONE_MINUS_SRC_ALPHA],
        ]) {
          if (mp?.prog) {
            add(rank, () => {
              meadowTexture();
              gl.enable(gl.DEPTH_TEST);
              gl.depthFunc(gl.LESS);
              gl.depthMask(false);
              gl.enable(gl.BLEND);
              gl.blendFunc(src, dst);
              gl.bindVertexArray(meadowVao);
              initCameraU(mp.prog, mp.u);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
            });
          }
        }
      }
      if (steam?.prog) {
        add(8, () => {
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LESS);
          gl.depthMask(false);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          initCameraU(steam.prog, steam.u);
          gl.bindVertexArray(steam.vao);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        });
      }
      return list.sort((a, b) => a.rank - b.rank).map(t => t.run);
    };
    const endWarmDraw = () => {
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
      cleanGL();
    };
    // (0.6.62) The same draws on the canvas, before the rehearsal's views: as
    // many as fit in 10 ms a frame, so a cold iPhone builds one program a
    // frame where the third view built them all at once (370–440 ms). The
    // caller draws the real view over them in the same task.
    let canvasWarm = null;
    const warmCanvas = () => {
      canvasWarm ??= deskWarmList();
      if (!canvasWarm.length) return false;
      const t0 = performance.now();
      do {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, 1, 1);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, 1, 1);
        gl.disable(gl.BLEND);
        canvasWarm.shift()();
        endWarmDraw();
      } while (canvasWarm.length && performance.now() - t0 < 10);
      return true;
    };
    const warmDeskPipelines = () => {
      if (deskPipelinesWarmed) return 'done';
      if (intro) return 'pending'; // (0.6.53) draws: not during the tilt
      if (!deskReady()) return 'pending';
      // (0.6.62) After the rehearsal: this warms the frame target's pipelines
      // (a rest on the desk, a glide at a lower scale), the rehearsal the
      // canvas's, which the glide draws first. Metal builds one for each.
      // At most 1.5 s, where no frame rehearses it (the 2D scene).
      if (rehearsalNow()) {
        rehearsalFrom ||= performance.now();
        if (performance.now() - rehearsalFrom < 1500) {
          kickRef.current();
          return 'pending';
        }
      }
      if (!deskWarmTgt) {
        peaksMoonFace();
        // Use a 1×1 RGBA8+DEPTH24 scratch target for 1×1 PSO warm-up instead of
        // allocating full-res `deskFrame` (~21 MB on mobile) while at scroll = 0.
        deskWarmTgt = allocStillBuf(null, 1, 1);
        if (!deskWarmTgt) {
          deskPipelinesWarmed = true;
          return 'done';
        }
      }
      deskWarmTasks ??= deskWarmList();
      gl.bindFramebuffer(gl.FRAMEBUFFER, deskWarmTgt.fbo);
      gl.viewport(0, 0, 1, 1);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, 1, 1);
      gl.disable(gl.BLEND);
      if (deskWarmIdx < deskWarmTasks.length) {
        deskWarmTasks[deskWarmIdx++]();
      }
      drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
      endWarmDraw();
      if (deskWarmIdx < deskWarmTasks.length) {
        gl.flush();
        // (0.6.61) One a turn, the next at the next idle slot: sent to the
        // back of the queue each time (0.6.22), twenty draws took the iPhone
        // 16 2.6 s, and a visitor who glided sooner met the rest cold.
        return 'again';
      }
      deleteStillBuf(deskWarmTgt);
      deskWarmTgt = null;
      deskWarmTasks = null;
      deskPipelinesWarmed = true;
      return 'done';
    };
    const warmLivePasses = () => {
      // (0.6.65) Not on phones without parallel compiles: drawn here, over the
      // opening, it lost the WebGL context on an Adreno 619 every time (7 of
      // 7 visits), and the site stayed in 2D. Its first run on the desk is
      // safe there (?grasslist, ?flowerlist).
      if (noGrass || (touchDevice && !extParallel)) return 'disabled';
      if (intro) return 'pending';
      for (const kind of ['grass', 'flowers']) {
        const p = liveProgram(kind);
        if (p === null) return 'pending';
        if (!p || p.warmed) continue;
        p.warmed = true;
        meadowTexture();
        initCameraU(p.prog, p.u);
        gl.bindVertexArray((kind === 'grass' ? grass : flowers)?.vao ?? null);
        warmLivePass(p);
        cleanGL();
        return 'again';
      }
      return 'done';
    };
    // Fill available parallel shader compile slots (2 mobile / 3 desktop) ahead
    // in scroll approach order so idle steps don't serialize 1-at-a-time.
    const kickDeskCompiles = () => {
      if (!D) return;
      const allowDesk = !isDirectHouse || houseComplete || deskSeen;
      if (!meadowPaintAsync && canStartCompile()) startMeadowPaintAsync();
      if (!noGrass && !grassAsync && canStartCompile()) startGrassAsync();
      if (!noGrass && !flowerAsync && canStartCompile()) startFlowerAsync();
      if (!noTrees && !treeAsync && canStartCompile()) startTreeAsync();
      startTreeLayout(); // (0.6.61) in its worker while their program compiles
      if (allowDesk && !noDesk && !deskAsyncBy[deskDev()] && canStartCompile()) startDeskAsync();
      if (allowDesk && !noLaptop && !(portraitFirst ? tabletAsync : laptopAsync) && canStartCompile()) {
        if (portraitFirst) startTabletAsync();
        else startLaptopAsync();
      }
      if (allowDesk && !noLamp && !lampAsync && canStartCompile()) startLampAsync();
      if (allowDesk && !noProps && !propsAsyncBy[deskDev()] && canStartCompile()) startPropsAsync();
      if (!meadowFlowersAsync && canStartCompile()) startMeadowFlowersAsync();
      if (!meadowFootAsync && canStartCompile()) startMeadowFootAsync();
      // (0.6.61) The device's screen after the desk's things: it may wake
      // late, they may not.
      if (allowDesk && (portraitFirst ? tabletAsync : laptopAsync)) startScreenCompiles();
      if (!noProps && !steamAsync && canStartCompile()) startSteamAsync();
      if (!birdAsync && canStartCompile()) startBirdAsync();
      for (const kind of ['grass', 'flowers']) if (!noGrass && !liveAsync[kind] && canStartCompile()) startLiveAsync(kind);
    };
    const deskSteps = [
      // (0.6.7) The far-plane peaks programs first: the desk is next.
      () => {
        if (peaksMode === undefined && !noPeaks) return 'pending';
        if (!peaksMode?.hor) return 'done';
        if (!peaksFarHandles && !canStartCompile()) return 'pending';
        peaksFar(false);
        const f = peaksFarHandles;
        return (peaksMode.behind && peaksMode.geoFar) || f?.behind?.failed || f?.geoFar?.failed ? 'done' : 'pending';
      },
      () => {
        if (!noHouse && houseMayLoad()) loadHouseSub(true);
        if (!loadDeskSub()) return 'pending';
        if (intro) {
          kickDeskCompiles();
          return 'pending'; // its texture after the landing
        }
        meadowTexture();
        kickDeskCompiles();
        return 'done';
      },
      // (0.6.58) The desk's things' buffers and textures, one a turn, at
      // rest, before their programs (deskGeometry): the Duo's and the
      // props' meshes alone took 12–13 ms each on an M4.
      () => {
        if (!loadDeskSub()) return 'pending';
        if (isDirectHouse && !houseComplete && !deskSeen) return 'pending';
        for (const [made, make] of [
          [noDesk || deskGeo, deskGeometry],
          [noLaptop || (portraitFirst ? tabletGeo : laptopGeo), portraitFirst ? tabletGeometry : laptopGeometry],
          [noLamp || lampGeo, lampGeometry],
          [noProps || propsGeo, propsGeometry],
        ]) {
          if (made) continue;
          make();
          return 'again';
        }
        return 'done';
      },
      () => {
        if (noGrass) return 'disabled';
        kickDeskCompiles();
        if (!grassAsync || !flowerAsync) return 'pending';
        const g = grassProgram(false);
        const f = flowerProgram(false);
        if (g === null || f === null) return 'pending';
        return 'done';
      },
      () => {
        if (noTrees) return 'disabled';
        kickDeskCompiles();
        if (!treeAsync) return 'pending';
        const t = treeProgram(false);
        if (t === null) return 'pending';
        if (t && t.opaque === undefined && treeOpaqueAsync) {
          const op = readyProgram(treeOpaqueAsync, false);
          if (op) t.opaque = { prog: op, u: uniformLookup(op) };
          else if (!treeOpaqueAsync.failed) return 'pending';
          else t.opaque = false;
        }
        return 'done';
      },
      () => {
        if (noDesk) return 'disabled';
        if (isDirectHouse && !houseComplete && !deskSeen) return 'pending';
        kickDeskCompiles();
        if (!deskAsyncBy[deskDev()]) return 'pending';
        const d = deskProgram(false);
        return d === null ? 'pending' : 'done';
      },
      () => {
        if (noLaptop) return 'disabled';
        if (isDirectHouse && !houseComplete && !deskSeen) return 'pending';
        kickDeskCompiles();
        if (!(portraitFirst ? tabletAsync : laptopAsync)) return 'pending';
        const devProg = portraitFirst ? tabletProgram : laptopProgram;
        const dev = devProg(false);
        return dev === null ? 'pending' : 'done';
      },
      // (0.6.53) The device screen's programs, before the house: built
      // synchronously on its first wake, they stalled the first glide down
      // to the desk (up to 460 ms, every phone; the second glide was clean).
      // (0.6.58) Right after the device's own: the Duo's outer screen shows
      // from the desk's first stop.
      () => prepareDeviceScreen(),
      () => {
        if (noLamp) return 'disabled';
        if (isDirectHouse && !houseComplete && !deskSeen) return 'pending';
        kickDeskCompiles();
        if (!lampAsync) return 'pending';
        const l = lampProgram(false);
        return l === null ? 'pending' : 'done';
      },
      () => {
        if (noProps) return 'disabled';
        if (isDirectHouse && !houseComplete && !deskSeen) return 'pending';
        kickDeskCompiles();
        if (!propsAsyncBy[deskDev()]) return 'pending';
        const p = propsProgram(false);
        return p === null ? 'pending' : 'done';
      },
      () => {
        kickDeskCompiles();
        if (!meadowPaintAsync || !meadowFlowersAsync || !meadowFootAsync) return 'pending';
        meadowPrograms(false);
        return meadowPaint === null || meadowPaintFlat === null || meadowFlowers === null || meadowFlowersFlat === null || meadowFoot === null ? 'pending' : 'done';
      },
      () => {
        if (noProps) return 'disabled';
        kickDeskCompiles();
        if (!steamAsync) return 'pending';
        return steamProgram(false) === null ? 'pending' : 'done';
      },
      () => {
        kickDeskCompiles();
        if (!birdAsync) return 'pending';
        return birdProgram(false) === null ? 'pending' : 'done';
      },
      warmDeskPipelines,
      warmLivePasses,
      prepaintDeviceOs,
    ];
    deskStepsLeft = deskSteps.length;
    const settledStep = r => r === 'done' || r === 'disabled' || r === 'failed' || r === true;
    scheduleQueue([
      ...deskSteps.map((step, si) => () => {
        let r = 'failed';
        try {
          // (0.6.61) During the intro's tilt only compiles are started (and
          // the desk's code fetched): a step that finds its program linked
          // builds its mesh and texture too, and the Duo's cost the iPhone
          // 16 a 40–155 ms freeze mid-tilt. After the landing, one a turn.
          if (intro && si > 1) {
            kickDeskCompiles();
            r = 'pending';
          } else r = step();
        } finally {
          if (settledStep(r)) deskStepsLeft--;
        }
        return r;
      }),
      // (0.5.10) Then the house, in the background, with the desk's passes
      // all ready: its build in the worker, its programs in idle slots.
      () => {
        if (!houseMayLoad() || deskFirst()) return 'pending';
        ensureWarmHouse();
        return 'done';
      },
      // (0.6.58) The desk's and the props' programs for the other device (a
      // phone turned round), last: after the house, at rest.
      () => {
        if (noLaptop) return 'done';
        if (!noHouse && !houseComplete) return 'pending';
        const other = deskDev() === 'tablet' ? 'laptop' : 'tablet';
        for (const [off, by, start] of [[noDesk, deskAsyncBy, startDeskAsync], [noProps, propsAsyncBy, startPropsAsync]]) {
          if (off || by[other]) continue;
          if (!canStartCompile()) return 'pending';
          start(other);
        }
        const d = noDesk || deskProgram(false, other);
        const p = noProps || propsProgram(false, other);
        return d === null || p === null ? 'pending' : 'done';
      },
    ]);

    // (0.4.32) The house: geometry generated by worker, but shader compilation
    // and idle queue preparation are deferred until reaching the desk stretch
    // or direct navigation, preventing GPU context loss on mobile hero views.
    let housePipelinesWarmed = false;
    let houseQueueScheduled = false;
    let warmStage = 'none';
    let probeFence = null;
    const clearProbeFence = () => {
      if (!probeFence) return;
      gl.deleteSync(probeFence);
      probeFence = null;
    };
    let cachedHouseLight = null;
    // The device's screen on the page with the camera at `desk`, `contact`:
    // `{ device, hit }` (../screenSpot.js), or null where there's none.
    function osQuadAt(desk, contact) {
      const r = recipeRef.current;
      const mist = { ...mistOf(r.mist), haze: value[2], height: value[3], sharp: value[4], sun: value[5], seed: value[6] };
      const f = sceneAt({
        recipe: r,
        orbit: null,
        e: 1,
        turning: false,
        base: toHexStops(value),
        haze: value[2],
        about: 1,
        desk,
        contact,
        free: null,
        reduced: motion.matches,
        w,
        h,
        layoutAt: ranges => layout(w, h, { size: value[0], horizon: value[1], mist, aspect: r.aspect, crests: false, ranges }),
        restCol: rgbToHex(value.slice(7, 10)),
        maxRidges: MAX_RIDGES,
        peaksOff: noPeaks,
      });
      if (!f.pitch) return null;
      const cm = cameraMetres(f.cam);
      const duo = f.device === 'tablet';
      const hit = duo ? duoScreenQuad(f.pitch, cm, f.lid || 0, w, h) : laptopScreenQuad(f.pitch, cm, f.lid || 0, w, h);
      return { device: duo ? 'duo' : 'laptop', hit };
    }
    // (2026-12-26) How large the Duo's screen rests on the page, worked out
    // once per frame size: its OS is laid out at that size (DuoScreen.jsx).
    let duoRestFor = '';
    function publishDuoRestQuad() {
      const key = `${w}x${h}`;
      if (noLaptop || !w || !h || duoRestFor === key) return;
      duoRestFor = key;
      const at = osQuadAt(1, CONTACT_STOPS[0]);
      publishDuoRest(at?.device === 'duo' && at.hit ? at.hit.q : null);
      publishLaptopRest(at?.device === 'laptop' && at.hit ? at.hit.q : null);
    }
    // (0.6.57) The OS painted once at rest, unseen, where the screen
    // viewpoint will put it (../screenSpot.js requestOsPrepaint): the
    // browser's first paint of it cost the first glide to the screen a
    // 170–460 ms frame on phones as it faded in; the second glide had none.
    let osPrepainted = false;
    function prepaintDeviceOs() {
      if (osPrepainted || noLaptop) return 'done';
      if (screenUi > 0) {
        osPrepainted = true; // already up: painted by now
        return 'done';
      }
      // The OS mounted (paused and hidden: MacDesktop registers its screen
      // element only while live, so ask the page).
      if (intro || !w || !h || !document.querySelector('[data-embed-screen]')) return 'pending';
      // Last of the desk's steps (the queue moves a waiting step to the
      // back): its paint is heavy on a slow GPU, and ahead of the screen's
      // own programs it held them back past the glide (Galaxy Tab A9+).
      if (deskStepsLeft > 1) return 'pending';
      // The quads along the glide from the desk (desk .5 → 1, contact 0 →
      // the screen's stop) wherever the screen's face is in view: the
      // browser paints text and shadows per size, so each size the glide
      // shows it at is painted once.
      const qs = [];
      let device = null;
      for (let k = 0; k <= 32; k++) {
        const t = k / 32;
        const at = osQuadAt(t < 0.5 ? 0.5 + t : 1, t < 0.5 ? 0 : (t - 0.5) * 2 * CONTACT_STOPS[0]);
        if (!at) continue;
        device = at.device;
        const { hit } = at;
        const duo = device === 'duo';
        if (hit && (duo || hit.facing > 0.12)) qs.push(hit.q);
      }
      osPrepainted = true;
      // The glass's full-size target too (glassShader.js prime): the
      // laptop's screen is off at the desk, so its first frame would make it.
      if (device && screenGlass) screenGlass.prime(...deviceScreenSize(device === 'duo'));
      if (device && qs.length) requestOsPrepaint({ device, qs: qs.length > 5 ? [0, 0.25, 0.5, 0.75, 1].map(a => qs[Math.round(a * (qs.length - 1))]) : qs });
      return 'done';
    }
    let cachedHouseLightKey = '';
    const houseLighting = () => {
      if (meadowAt?.colours) return { colours: meadowAt.colours, mist: meadowAt.mist };
      if (!w || !h) return null;
      const r = recipeRef.current;
      const base = orbit?.scene ? orbit.scene.stops : toHexStops(value);
      const key = `${w}x${h}|${base.join(',')}|${orbit ? orbit.e.toFixed(3) : '1'}`;
      if (cachedHouseLight && cachedHouseLightKey === key) return cachedHouseLight;
      const mist = { ...mistOf(r.mist), haze: value[2], height: value[3], sharp: value[4], sun: value[5], seed: value[6] };
      const f1 = sceneAt({
        recipe: r,
        orbit,
        e: orbit ? orbit.e : 1,
        turning: !!orbit?.scene,
        base,
        haze: value[2],
        about: 1,
        desk: 1,
        contact: 0,
        free: null,
        reduced: motion.matches,
        w,
        h,
        layoutAt: ranges => layout(w, h, { size: value[0], horizon: value[1], mist, aspect: r.aspect, crests: false, ranges }),
        restCol: rgbToHex(value.slice(7, 10)),
        maxRidges: MAX_RIDGES,
        peaksOff: noPeaks,
      });
      const mCol = f1.ground ? mix(f1.ground.stops[0][1], f1.light.mist, 0.15) : null;
      cachedHouseLightKey = key;
      return (cachedHouseLight = f1.grass ? { colours: f1.grass, mist: mCol } : null);
    };
    warmHouse = (first = isDirectHouse) => {
      if (noHouse) return;
      if (!H) { loadHouseSub(); return; }
      if (houseQueueScheduled) {
        if (first) preparation.resume();
        return;
      }
      houseQueueScheduled = true;
      // (Last, the shadow map under the light as it is: unless the light
      // moves first, the house's first frame finds it drawn.)
      const shadowNow = () => {
        warmStage = 'shadowNow';
        const g = houseProgram(false);
        const sh = houseShadow(false);
        if (g === null || sh === null) return 'pending';
        const hl = houseLighting();
        if (g && sh && hl?.colours) houseShadowMap(g, sh, hl.colours);
        return 'done';
      };
      const warmProbes = () => {
        warmStage = 'probes';
        if (noMirror) return 'disabled';
        if (!houseBuilt) return 'pending';
        if (!houseBuilt.house.mirrors?.length) return 'disabled';
        if (probeFence) {
          const s = gl.clientWaitSync(probeFence, 0, 0);
          if (s === gl.TIMEOUT_EXPIRED) return 'pending';
          clearProbeFence();
        }
        // (0.6.65) Not on the way down to the desk: 46–56 ms a frame of that
        // glide on an Adreno 619, for mirrors only the house shows. Moving,
        // not gliding: a glide held for the house's readiness needs them.
        if (camJustMoved() && !(getDescent().contact > 0)) return 'pending';
        const hl = houseLighting();
        if (!hl?.colours || !mirrorProbes() || !houseProgram(false) || !probeBackdrop(false)) return 'pending';
        // On desktop batch 2 probe faces per idle slot (keeps Opening draw calls
        // low while halving probe idle latency); on mobile keep 1-face fence pacing.
        const maxFaces = touchDevice ? 1 : 2;
        let ran = 0;
        while (ran < maxFaces && probeStep(false)) {
          ran++;
          if (!probesStale()) return 'done';
        }
        if (ran > 0 && probesStale()) {
          if (touchDevice) {
            probeFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
          }
          return 'again';
        }
        return 'done';
      };
      // Its shader variants, once every program the house's first frame
      // needs is linked (they compile while the probes are drawn, which use
      // them as they come), paced like the rest, each slotted in as it links:
      // they draw the same pixels as the house's own program, which draws
      // their runs until then.
      const warmVariants = () => {
        warmStage = 'variants';
        if (!useVariants) return 'disabled';
        if (house === false || houseFailed) return 'done';
        if (!house?.variants || shadow === null || (!noGlass && glass === null) || (!noAO && aoPass === null) || (!noMirror && backdrop === null)) return 'pending';
        houseVariantsAsync ??= HOUSE_VARIANTS.map(() => null);
        let left = false;
        HOUSE_VARIANTS.forEach((parts, v) => {
          if (house.variants[v] || house.variantsCold?.[v]) return;
          let h = houseVariantsAsync[v];
          if (!h) {
            if (!canStartCompile()) {
              left = true;
              return;
            }
            h = houseVariantsAsync[v] = startProgram(`house-variant-${v}`, H.HOUSE_VERTEX, H.houseVariant(houseFragment(), parts));
          }
          const vp = readyProgram(h, false);
          // (0.4.61) Its vertex tables' samplers set as it's slotted in
          // (0.4.60 set them only on the variants made with the house).
          // (0.6.53) Linked isn't built: some drivers (the Pixel 10's) build
          // a program on its first draw, which for five variants fell in
          // the first glide (300–365 ms frames). Held cold until a still
          // frame with the house in view draws it first (promoteVariants);
          // the full shader draws their runs meanwhile, to the same pixels.
          if (vp) {
            house.bindProg(vp);
            (house.variantsCold ??= [])[v] = { prog: vp, u: uniformLookup(vp) };
          }
          else if (!h.failed) left = true;
        });
        return left ? 'pending' : 'done';
      };
      // Pre-compile backend Metal/ANGLE render pipeline states (PSOs) for every
      // house/AO/reflection/glass/cull target combination via 1×1 scissored
      // offscreen draws, split into 1-shader/VAO micro-steps so mobile ANGLE
      // never stalls on a multi-PSO compile batch while sitting at the opening.
      let houseWarmTasks = null;
      let houseWarmIdx = 0;
      const warmHousePipelines = () => {
        if (housePipelinesWarmed || house === false || houseFailed) return 'done';
        if (!house || shadow === null || (!noGlass && glass === null) || (!noAO && aoPass === null) ||
            (!noMirror && !noGlass && (!reflect || (!house.mirrorProg && !houseMirrorAsync?.failed))) ||
            (!noMeadowMesh && meadowLawn === null)) {
          return 'pending';
        }
        if (!noMirror && houseBuilt?.house.mirrors?.length && !mirrorProbes()) return 'pending';
        const L0 = house.leaves?.[0];
        const drawVao = kind => {
          if (kind === 'solid') {
            gl.bindVertexArray(house.vao);
            drawRange(house, 0, 3);
          } else if (kind === 'leaf' && L0?.vao && L0.count > 0) {
            gl.bindVertexArray(L0.vao);
            gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1);
          } else if (kind === 'curtain' && house.curtains?.vao && house.curtains.count > 0) {
            gl.bindVertexArray(house.curtains.vao);
            if (house.indexed) gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_INT, 0);
            else gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
        };
        const vaoKinds = ['solid'];
        if (L0?.vao && L0.count > 0) vaoKinds.push('leaf');
        if (house.curtains?.vao && house.curtains.count > 0) vaoKinds.push('curtain');
        if (!houseWarmTasks) {
          houseWarmTasks = [];
          if (aoPass && aoPass.fbo) {
            if (aoPass.solidProg) {
              houseWarmTasks.push(['pipe-ao-solid', () => {
                gl.activeTexture(gl.TEXTURE13);
                gl.bindTexture(gl.TEXTURE_2D, null);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindFramebuffer(gl.FRAMEBUFFER, aoPass.fbo);
                gl.enable(gl.DEPTH_TEST);
                gl.depthFunc(gl.LESS);
                gl.depthMask(true);
                gl.disable(gl.BLEND);
                gl.useProgram(aoPass.solidProg);
                for (const k of vaoKinds) drawVao(k);
                drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
                gl.activeTexture(gl.TEXTURE13);
                gl.bindTexture(gl.TEXTURE_2D, aoPass.tex);
                gl.activeTexture(gl.TEXTURE0);
              }]);
            }
            if (aoPass.prog) {
              houseWarmTasks.push(['pipe-ao-lawn', () => {
                gl.activeTexture(gl.TEXTURE13);
                gl.bindTexture(gl.TEXTURE_2D, null);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindFramebuffer(gl.FRAMEBUFFER, aoPass.fbo);
                gl.enable(gl.DEPTH_TEST);
                gl.depthFunc(gl.LESS);
                gl.depthMask(false);
                gl.enable(gl.BLEND);
                gl.blendEquation(gl.MIN);
                gl.useProgram(aoPass.prog);
                drawVao('solid');
                gl.blendEquation(gl.FUNC_ADD);
                gl.disable(gl.BLEND);
                gl.depthMask(true);
                drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
                gl.activeTexture(gl.TEXTURE13);
                gl.bindTexture(gl.TEXTURE_2D, aoPass.tex);
                gl.activeTexture(gl.TEXTURE0);
              }]);
            }
          }
          const P = peaksPrograms();
          if (P?.geoFar && aoPass?.depth) {
            houseWarmTasks.push(['pipe-geoFar', () => {
              const usePrev = !!(peaksGeo?.prev?.fbo && peaksGeo.w === aoPass.size[0] && peaksGeo.h === aoPass.size[1]);
              const scratch = usePrev ? null : floatTarget(1, 1, 2, ['rgba16f', 'rgba8']);
              const sDepth = scratch ? gl.createRenderbuffer() : null;
              if (sDepth) {
                gl.bindRenderbuffer(gl.RENDERBUFFER, sDepth);
                gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 1, 1);
                gl.bindRenderbuffer(gl.RENDERBUFFER, null);
              }
              const pgTgt = usePrev ? peaksGeo.prev : scratch;
              if (pgTgt?.fbo) {
                for (const unit of [PEAKS_G0, PEAKS_G1, PEAKS_G2]) {
                  gl.activeTexture(gl.TEXTURE0 + unit);
                  gl.bindTexture(gl.TEXTURE_2D, null);
                }
                gl.activeTexture(gl.TEXTURE0);
                gl.bindFramebuffer(gl.FRAMEBUFFER, pgTgt.fbo);
                gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
                gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, usePrev ? aoPass.depth : sDepth);
                gl.enable(gl.DEPTH_TEST);
                gl.depthFunc(gl.LEQUAL);
                gl.depthMask(false);
                gl.disable(gl.BLEND);
                gl.bindVertexArray(null);
                gl.useProgram(P.geoFar);
                if (peaksNow) peaksView(P.geoFar, peaksNow, true);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
                gl.depthMask(true);
                gl.depthFunc(gl.LESS);
                gl.disable(gl.DEPTH_TEST);
                gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
                drop(gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1);
                if (sDepth) gl.deleteRenderbuffer(sDepth);
                if (scratch) dropTarget(scratch);
                if (peaksGeo?.ready) {
                  gl.activeTexture(gl.TEXTURE0 + PEAKS_G0);
                  gl.bindTexture(gl.TEXTURE_2D, peaksGeo.texs[0]);
                  gl.activeTexture(gl.TEXTURE0 + PEAKS_G1);
                  gl.bindTexture(gl.TEXTURE_2D, peaksGeo.texs[1]);
                  gl.activeTexture(gl.TEXTURE0 + PEAKS_G2);
                  gl.bindTexture(gl.TEXTURE_2D, peaksGeo.hor.texs[0]);
                  gl.activeTexture(gl.TEXTURE0);
                }
              }
            }]);
          }
          // (0.6.65) In small programs, each with what it draws.
          const warmWith = (parts, main) => (parts
            ? parts.flatMap((v, k) => vaoKinds.filter(kind => kind === 'solid' || (kind === 'leaf' && house.leaves.some(L => L.group === k)) || (kind === 'curtain' && k === SPLIT_OF[HOUSE_PART.curtain])).map(kind => [v.prog, kind]))
            : vaoKinds.map(kind => [main, kind]));
          if (reflect && reflect.fbo && house.mirrorProg) {
            for (const [mp, kind] of warmWith(house.mirrorParts, house.mirrorProg)) {
              houseWarmTasks.push([`pipe-mirror-${kind}`, () => {
                gl.activeTexture(gl.TEXTURE12);
                gl.bindTexture(gl.TEXTURE_2D, null);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindFramebuffer(gl.FRAMEBUFFER, reflect.fbo);
                gl.enable(gl.DEPTH_TEST);
                gl.depthFunc(gl.LESS);
                gl.depthMask(true);
                gl.disable(gl.BLEND);
                gl.useProgram(mp);
                drawVao(kind);
                drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
                gl.activeTexture(gl.TEXTURE12);
                gl.bindTexture(gl.TEXTURE_2D, reflect.tex);
                gl.activeTexture(gl.TEXTURE0);
              }]);
            }
          }
          if (aoPass?.frame?.fbo && aoPass.frameOk) {
            for (const [mode, func, mask] of [['lequal', gl.LEQUAL, false], ['less', gl.LESS, true]]) {
              for (const [hp, kind] of warmWith(house.parts, house.prog)) {
                houseWarmTasks.push([`pipe-house-${mode}-${kind}`, () => {
                  gl.bindFramebuffer(gl.FRAMEBUFFER, aoPass.frame.fbo);
                  gl.enable(gl.DEPTH_TEST);
                  gl.disable(gl.BLEND);
                  gl.useProgram(hp);
                  gl.depthFunc(func);
                  gl.depthMask(mask);
                  drawVao(kind);
                  gl.depthMask(true);
                  gl.depthFunc(gl.LESS);
                  drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
                }]);
              }
            }
            if (meadowLawn?.prog) {
              houseWarmTasks.push(['pipe-lawn', () => {
                gl.bindFramebuffer(gl.FRAMEBUFFER, aoPass.frame.fbo);
                meadowTexture();
                gl.bindVertexArray(house.vao);
                gl.enable(gl.DEPTH_TEST);
                gl.enable(gl.BLEND);
                gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR);
                gl.depthFunc(gl.LEQUAL);
                gl.depthMask(false);
                initCameraU(meadowLawn.prog, meadowLawn.u);
                drawRange(house, 0, 3);
                gl.disable(gl.BLEND);
                gl.depthFunc(gl.LESS);
                gl.depthMask(true);
                drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
              }]);
            }
            if (glass?.prog && glass.vao) {
              houseWarmTasks.push(['pipe-glass', () => {
                gl.bindFramebuffer(gl.FRAMEBUFFER, aoPass.frame.fbo);
                prepareFrameCopy(glass, beforeHouse());
                gl.enable(gl.DEPTH_TEST);
                gl.disable(gl.BLEND);
                gl.depthFunc(gl.LEQUAL);
                gl.depthMask(false);
                gl.useProgram(glass.prog);
                gl.bindVertexArray(glass.vao);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
                gl.depthMask(true);
                gl.depthFunc(gl.LESS);
                drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
              }]);
            }
            if (glass?.waterProg && glass.waterVao) {
              houseWarmTasks.push(['pipe-water', () => {
                gl.bindFramebuffer(gl.FRAMEBUFFER, aoPass.frame.fbo);
                waterSim()?.bind();
                gl.enable(gl.DEPTH_TEST);
                gl.disable(gl.BLEND);
                gl.depthFunc(gl.LEQUAL);
                gl.depthMask(false);
                gl.useProgram(glass.waterProg);
                gl.bindVertexArray(glass.waterVao);
                gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0);
                gl.depthMask(true);
                gl.depthFunc(gl.LESS);
                drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
              }]);
            }
            if (P?.behind) {
              houseWarmTasks.push(['pipe-peaks-behind', () => {
                gl.bindFramebuffer(gl.FRAMEBUFFER, aoPass.frame.fbo);
                gl.enable(gl.DEPTH_TEST);
                gl.disable(gl.BLEND);
                gl.depthFunc(gl.LEQUAL);
                gl.depthMask(false);
                gl.bindVertexArray(null);
                gl.useProgram(P.behind);
                if (peaksNow) peaksLight(P.behind, peaksNow, 0, true);
                peaksFlow(P.behind);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
                gl.depthMask(true);
                gl.depthFunc(gl.LESS);
                drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
              }]);
            }
          }
        }
        if (shadow?.map) shadow.map.bind();
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, 1, 1);
        gl.viewport(0, 0, 1, 1);
        gl.bindBufferBase(gl.UNIFORM_BUFFER, H.HOUSE_FRAME_BINDING, house.ubo);
        gl.activeTexture(gl.TEXTURE16);
        gl.bindTexture(gl.TEXTURE_2D, house.lightTex);
        if (house.lightmap) {
          gl.activeTexture(gl.TEXTURE17);
          gl.bindTexture(gl.TEXTURE_2D, house.lightmap.tex);
        }
        H.bindTables(gl, house.vtables);
        gl.activeTexture(gl.TEXTURE0);
        if (houseWarmIdx < houseWarmTasks.length) {
          const [stageName, fn] = houseWarmTasks[houseWarmIdx++];
          warmStage = stageName;
          fn();
          stillFrameKey = null;
          stillFrameRect = null;
          if (keptFrame && aoPass?.frame && keptFrame.fbo === aoPass.frame.fbo) keptFrame = null;
        }
        gl.disable(gl.SCISSOR_TEST);
        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.depthFunc(gl.LESS);
        cleanGL();
        if (houseWarmIdx < houseWarmTasks.length) {
          gl.flush();
          return touchDevice && beforeHouse() ? 'pending' : 'again';
        }
        houseWarmTasks = null;
        housePipelinesWarmed = true;
        return 'done';
      };
      // Fill available parallel compile slots (2 mobile / 3 desktop) across the
      // house shaders in priority order so background house prep never stalls
      // waiting for one shader to finish before starting the next.
      const kickHouseCompiles = () => {
        if (!H || noHouse) return;
        if (!houseParts.off) {
          startNextPart(houseParts);
          if (houseParts.handles.some(h => !h?.ready)) return;
        } else if (!houseAsync && canStartCompile()) startHouseAsync();
        if (!noMeadowMesh && !meadowLawnAsync && canStartCompile()) startMeadowLawnAsync();
        if (useLightmap && house === null && !lmStored() && !lightmapAtlasAsync && canStartCompile()) startLightmapAtlasAsync();
        if (useLightmap && house === null && !lmStored() && !lightmapLawnAsync && canStartCompile()) startLightmapLawnAsync();
        if (!shadowAsync && canStartCompile()) startShadowAsync();
        if (!noGlass && !glassAsync && canStartCompile()) startGlassAsync();
        if (!noGlass && !glassWaterAsync && canStartCompile()) startGlassWaterAsync();
        if (!noMirror && !noGlass) {
          if (!mirrorParts.off) startNextPart(mirrorParts);
          else if (!houseMirrorAsync && canStartCompile()) startHouseMirrorAsync();
        }
        if (!noAO && extFloat && !depthAsync && canStartCompile()) startDepthAsync();
        if (!noAO && extFloat && !depthSolidAsync && canStartCompile()) startDepthSolidAsync();
        if (!noMirror && !probeBackdropAsync && canStartCompile()) startProbeBackdropAsync();
        const wantFx = [...H.WATER_PROGRAMS, ...(noBloom ? [] : H.BLOOM_PROGRAMS)];
        fxAsync ??= [];
        for (const [n, vs, fs] of wantFx) {
          if (fxAsync.some(([k]) => k === n)) continue;
          if (!canStartCompile()) break;
          fxAsync.push([n, startProgram(n, vs, fs)]);
        }
      };
      scheduleQueue([
        () => {
          warmStage = 'prog';
          kickHouseCompiles();
          if ((houseParts.off && !houseAsync) || (!noMeadowMesh && !meadowLawnAsync)) return 'pending';
          meadowPrograms(false);
          return houseProgram(false) === null || (!noMeadowMesh && meadowLawn === null) ? 'pending' : 'done';
        },
        () => {
          warmStage = 'shadow';
          kickHouseCompiles();
          if (!shadowAsync) return 'pending';
          return houseShadow(false) === null ? 'pending' : 'done';
        },
        () => {
          warmStage = 'glass';
          if (noGlass) return 'disabled';
          kickHouseCompiles();
          if (!glassAsync || !glassWaterAsync) return 'pending';
          const gp = glassProgram(false);
          if (gp) prepareFrameCopy(gp, beforeHouse());
          return gp === null ? 'pending' : 'done';
        },
        () => {
          warmStage = 'mirror';
          if (noMirror || noGlass) return 'disabled';
          kickHouseCompiles();
          if (!house || (mirrorParts.off && !houseMirrorAsync)) return 'pending';
          return houseMirrorReady(house) || houseMirrorAsync?.failed ? 'done' : 'pending';
        },
        () => {
          warmStage = 'ao';
          if (noAO || !extFloat) return 'disabled';
          kickHouseCompiles();
          if (!depthAsync || !depthSolidAsync) return 'pending';
          const ao = aoTarget(false, beforeHouse());
          return ao === null ? 'pending' : 'done';
        },
        () => {
          warmStage = 'backdrop';
          if (noMirror) return 'disabled';
          kickHouseCompiles();
          if (!probeBackdropAsync) return 'pending';
          return probeBackdrop(false) === null ? 'pending' : 'done';
        },
        () => {
          warmStage = 'fx';
          kickHouseCompiles();
          const want = [...H.WATER_PROGRAMS, ...(noBloom ? [] : H.BLOOM_PROGRAMS)];
          if ((fxAsync?.length ?? 0) < want.length) return 'pending';
          for (const [, h] of fxAsync) if (readyProgram(h, false) === null && !h.failed) return 'pending';
          return 'done';
        },
        () => {
          warmStage = 'reflect';
          if (!noMirror) reflectTarget();
          waterSim()?.prepare();
          return 'done';
        },
        () => {
          warmStage = 'bloom';
          if (!noBloom) {
            bloom ??= H.makeBloom(gl, 14, fxProgram, !noInvalidate) || false;
            if (bloom) {
              const tiny = beforeHouse();
              bloom.prepare(tiny ? 4 : canvas.width, tiny ? 4 : canvas.height);
            }
          }
          return 'done';
        },
        shadowNow,
        warmProbes,
        warmHousePipelines,
        warmVariants,
      ], first);
    };

    const veilPos = new Float32Array(MAX_RIDGES * 4);
    const veilAlphaBuf = new Float32Array(MAX_RIDGES);

    const skyPixels = new Uint8Array(SKY_TEXELS * 4);
    let crest = new Float32Array(0);
    let crestDims = '';

    // ---- state
    let value = targetVector(recipeRef.current); // mounts at rest, like Wl
    // Switches only move the seed forward (orbit.js SEED_RATE); this is how
    // far the resting seed has got past the recipe's. 0 on every load.
    let seedShift = 0;
    let targetCacheRec = null;
    let targetCacheShift = NaN;
    let targetCacheVec = null;
    const targetNow = () => {
      const r = recipeRef.current;
      if (r !== targetCacheRec || seedShift !== targetCacheShift) {
        targetCacheRec = r;
        targetCacheShift = seedShift;
        targetCacheVec = targetVector(r);
        targetCacheVec[6] += seedShift;
      }
      return targetCacheVec;
    };
    let w = 0;
    let h = 0;
    let dirty = true; // geometry / colours need recomputing
    // (0.5.0) The 3D opening's state (drawPeaks, below).
    let peaksNow = null;
    // (0.5.3) The ground baked into textures (peaksShader.js PEAKS_BAKE_FS).
    let peaksBake = null;
    let peaksMode;
    let peaksGeo = null;
    let peaksKept = null;
    const freePeaksKept = () => {
      if (!peaksKept) return;
      for (const t of peaksKept.texs) gl.deleteTexture(t);
      gl.deleteFramebuffer(peaksKept.fbo);
      peaksKept = null;
    };
    let peaksMoon = null;
    let peaksLapse = 0;
    let peaksLastSweep = 0;
    let peaksLastKey = null;
    let peaksShown = false;
    let peaksDirectWarmed = false;
    let peaksReadyAt = 0;
    let peaksReveal = 0;
    let peaksLastNight = 0;
    let scene = null; // last layout
    let veilPhase = []; // [drift, breathe] per veil, in cycles
    let lastDrawn = null;
    // The descent camera (../camera.js) for the last rebuild: per-ridge
    // scale and foot, the sky's shift, the meadow's top. Read straight from
    // the descent store each rebuild, never sprung.
    let view = null;
    let groundShown = false;
    let windPhase = 0;
    // (0.3) The closing shot's sky (clouds, birds, stars): shown, and its
    // clock, seconds on this loop's clock while it shows.
    let lifeShown = false;
    let birdWeight = 0;
    // (0.4.26) Whether the fireflies were drawn (they keep the frames coming).
    let fliesOn = false;
    // (0.3.2) The meadow's paint is in the frame (its wind and clouds move).
    let meadowShown = false;
    // What the meadow pass draws with, from the last rebuild (null: none).
    let meadowAt = null;
    // Past this the flowers are under a pixel and in the haze (metres).
    const FLOWER_M = 45;
    // (0.3.2) The meadow pass (meadowShader.js): its paint and its flowers,
    // each its own small program, compiled in parallel at load and polled non-blocking.
    // Subpasses (paint, flowers, foot mist) are tracked and initialized independently
    // so pending effects are never permanently cached as null.
    let meadowVao = null;
    let meadowPaint = null;
    let meadowPaintFlat = null;
    let meadowFlowers = null;
    let meadowFlowersFlat = null;
    let meadowLawn = null;
    let meadowLawnFlowers = null;
    let meadowFoot = null;
    const meadowPrograms = (wait = requiredPass) => {
      const make = (starter, waitThis = wait) => {
        const h = starter();
        const prog = readyProgram(h, waitThis);
        if (!prog) return h?.failed ? false : null;

        return { prog, u: uniformLookup(prog) };
      };
      const optWait = wait && frozen;
      if (meadowPaint === null) {
        const res = make(startMeadowPaintAsync, wait);
        if (res === null) return null;
        meadowPaint = res;
      }
      if (meadowPaintFlat === null) {
        const res = make(startMeadowPaintFlatAsync, optWait);
        if (res) {
          meadowPaintFlat = res;
          dirty = true;
          kickRef.current();
        } else if (res === false) meadowPaintFlat = false;
      }
      if (meadowFlowers === null) {
        const res = make(startMeadowFlowersAsync, optWait);
        if (res) {
          meadowFlowers = res;
          dirty = true;
          kickRef.current();
        } else if (res === false) {
          meadowFlowers = false;
        }
      }
      if (meadowFlowersFlat === null) {
        const res = make(startMeadowFlowersFlatAsync, optWait);
        if (res) {
          meadowFlowersFlat = res;
          dirty = true;
          kickRef.current();
        } else if (res === false) meadowFlowersFlat = false;
      }
      // (0.6.62) Never started or asked after mid-glide: they only paint the
      // lawn faster than `paint` does (the same picture), and the first glide
      // to the desk, the hill in view, waited 60–130 ms on them.
      const lawnDue = !noMeadowMesh && (lawnSeen || houseBuilt) && !camMoving();
      if (meadowLawn === null && lawnDue) {
        const res = make(startMeadowLawnAsync, optWait && lawnSeen);
        if (res) {
          meadowLawn = res;
          dirty = true;
          kickRef.current();
        } else if (res === false) meadowLawn = false;
      }
      if (meadowLawnFlowers === null && lawnDue) {
        const res = make(startMeadowLawnFlowersAsync, optWait && lawnSeen);
        if (res) {
          meadowLawnFlowers = res;
          dirty = true;
          kickRef.current();
        } else if (res === false) meadowLawnFlowers = false;
      }
      if (meadowFoot === null) {
        const res = make(startMeadowFootAsync, optWait);
        if (res) {
          meadowFoot = res;
          dirty = true;
          kickRef.current();
        } else if (res === false) {
          meadowFoot = false;
        }
      }
      if (!meadowVao) meadowVao = gl.createVertexArray();
      return {
        paint: meadowPaint || null,
        paintFlat: meadowPaintFlat || null,
        flowers: meadowFlowers || null,
        flowersFlat: meadowFlowersFlat || null,
        lawn: meadowLawn || null,
        lawnFlowers: meadowLawnFlowers || null,
        foot: meadowFoot || null,
        vao: meadowVao,
      };
    };
    let skyT = 0;
    let raf = 0;
    let last = 0;
    let lastGap = 16;
    let emaGap = 16;
    let lastWheelAt = -Infinity;
    let woke = true;
    let fromRestNap = false;
    let napT = 0; // (0.6.6) the rest nap's timer
    let restTol = 0; // (0.6.6) half the refresh, once known
    const restDebug = { can: false, moving: false, preparingHouse: false, tol: 0, nap: 0, birds: false, pool: false, alone: false };
    let visible = !document.hidden;
    let onScreen = true;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let bloom;
    // (0.4.13) Start the house's build (above) once the page is idle.
    // Build only once the visitor approaches the desk; never queue the worker
    // behind idle time while scrolling, nor allocate its mesh on the hero.
    const frozen = params.get('freeze') === '1';
    // (0.5.38) The intro: only on a fresh load at the top of the opening, in
    // 3D, with motion allowed; `?intro=0` skips it (the harnesses pin a
    // scroll or freeze, which skip it too).
    let intro = null;
    let introLift = 0;
    let introUsed = false;
    let introLand = false;
    let introFull = null;
    let introHoldEma = null;
    // `?introhold=1` holds in the sky for good (scripts/intro-backdrop.mjs
    // renders the backdrop's stills from it).
    const introHoldOnly = params.get('introhold') === '1';
    // The loading line's progress (AtmosphereField's indicator), 0–1.
    // Written straight to the fill element rather than :root so intro updates
    // never invalidate styles across the whole document.
    const introFillEl = canvas.closest('aside')?.querySelector('[data-intro-fill]') ?? document.documentElement;
    let introP = -1;
    const setIntroP = p => {
      if (Math.abs(p - introP) < 0.01) return;
      introP = p;
      introFillEl.style.setProperty('--intro-p', p.toFixed(3));
    };
    // The canvas stays hidden until its first 3D frame: until the peaks'
    // programs link, the frame falls back to the 2D scene, whose sky would
    // flash over the backdrop (which matches the 3D sky looking up).
    let introHidden = false;
    const allow2D = () => !introHidden || noPeaks || peaksMode === false;
    const showCanvas = () => {
      if (!introHidden) return;
      introHidden = false;
      // Faded in, so the clouds don't pop over the plain backdrop.
      canvas.style.transition = 'opacity 0.4s ease-out';
      canvas.style.opacity = '';
    };
    {
      const d = getDescent();
      const atTop = !isPinned() && !d.about && !d.desk && !d.contact && window.scrollY === 0;
      if (atTop && !frozen && !noPeaks && params.get('intro') !== '0' && !motion.matches) {
        let again = false;
        try {
          again = sessionStorage.getItem(INTRO_SEEN) === '1';
        } catch {}
        intro = { phase: 'hold', at: performance.now(), tilt: again ? INTRO_TILT_AGAIN_MS : INTRO_TILT_MS, full: !touchDevice };
        introFull = intro.full;
        introLift = INTRO_LIFT;
        introUsed = true;
        setIntroLock(true);
        document.documentElement.dataset.intro = 'hold';
        introHidden = true;
        canvas.style.opacity = '0';
      } else if (atTop && !frozen && !noPeaks) {
        // (0.6.50) No intro, still at the opening: hidden too until the
        // first 3D frame, over the backdrop, instead of building the 2D
        // fallback for the frames before the peaks link. Shown after 5 s
        // regardless, with the 2D scene, if they never do.
        introHidden = true;
        canvas.style.opacity = '0';
        setTimeout(() => {
          if (stopped || !introHidden || intro) return;
          showCanvas();
          dirty = true;
          kickRef.current();
        }, 5000);
      }
    }
    if (!intro) document.documentElement.dataset.intro = 'off';
    let introBakeStart = 0;
    let introBakeMs = 0;
    let introTiltScale = 1;
    let moveRun = 0; // (0.6.65) frames in a row the descent has moved (climbScale)
    let peaksMoveScale = 1; // (0.6.65) the opening's light while the flight moves (climbScale)
    let tiltFrames = 0; // (0.6.65) the tilt's frames and their time: how fast this GPU draws
    let tiltMs = 0;
    let tiltAvg = 0;
    let introFence = null;
    const clearIntroFence = () => {
      if (introFence) {
        gl.deleteSync(introFence);
        introFence = null;
      }
    };
    const endIntro = () => {
      showCanvas();
      introTiltScale = 1;
      clearIntroFence();
      if (!intro && !introLift) return;
      intro = null;
      introLift = 0;
      setIntroLock(false);
      document.documentElement.dataset.intro = 'done';
      preparation.resume();
    };
    // One step of the intro on GL's frame loop (no loop of its own): true
    // when the view moved. The hold ends once the mountains (and outer bake)
    // are ready, or the 3D opening can't run (no peaks, a fallback), or at the cap.
    const stepIntro = now => {
      if (!intro) return false;
      if (intro.phase === 'hold') {
        const gone = peaksMode === false || (peaksMode && !peaksNow);
        const outerDone = !!peaksBake && (!peaksBake.outer || peaksBake.outerReady);
        // Loading progress: the programs, the ground's bake (18 steps with
        // the far ranges), the first shape.
        const pBase = !peaksMode ? (0.04 + 0.11 * (peaksReadyCount / PEAKS_KEYS.length)) : 0.15;
        const bakeFrac = peaksBake ? peaksBake.step / (peaksBake.outer ? 18 : 10) : 0;
        setIntroP(Math.min(0.9, pBase + 0.75 * bakeFrac) + (peaksShown && outerDone ? 0.1 : 0));
        if (introHoldOnly || ((!peaksShown || !outerDone) && !gone && now - intro.at < INTRO_HOLD_MS)) return false;
        // Wait asynchronously on a GPU fence (`gl.fenceSync` + non-blocking
        // `clientWaitSync(0)`) so slow mobile GPUs (Adreno 619) finish executing
        // all queued offscreen `peaksBake` + `peaksGeo` passes behind the CSS sky
        // backdrop before `intro.tilt` starts its clock.
        if (!gone && now - intro.at < INTRO_HOLD_MS) {
          if (!introFence) return false;
          const st = gl.clientWaitSync(introFence, 0, 0);
          if (st === gl.TIMEOUT_EXPIRED) return false;
          clearIntroFence();
          if (introBakeStart) introBakeMs = performance.now() - introBakeStart;
        } else {
          clearIntroFence();
        }
        setIntroP(1);
        intro.phase = 'tilt';
        intro.at = now;
        intro.k = 0;
        // (0.5.43) Keep full 1.0× through the tilt and landing on desktops only
        // (`!touchDevice`). Real-device measurements showed `hold`'s sky-only
        // `emaGap` reads low even on flagship phones (OnePlus 11R Adreno 730:
        // 13 ms in sky → 77–155 ms frames once mountains rise at 1.0×), while
        // `moveScale` (0.5×) + banded settle holds locked 60 fps on phones.
        introFull = intro.full;
        introHoldEma = Math.round(emaGap * 10) / 10;
        // (0.6.60) Overlapped, the time counts the compiles too: 1.6 s on the
        // Pixel 10 (full size), 2 s on the Moto G71 (which fell to half a few
        // frames in, after a 0.2–0.3 s one; starting there it has none).
        introTiltScale = !intro.full && !noMotionRes && !frozen && (introBakeMs > (peaksStaged ? 1900 : 2500) || emaGap > 45) ? 0.5 : 1;
        document.documentElement.dataset.intro = 'tilt';
        // Mark seen once the tilt actually starts (not during mount setup) so
        // React StrictMode's dev double-mount doesn't shorten fresh loads to 900 ms.
        try { sessionStorage.setItem(INTRO_SEEN, '1'); } catch {}
      }
      const k = Math.min(1, (now - intro.at) / intro.tilt);
      intro.k = k;
      // Ease in and out (smootherstep): no jolt leaving the sky or landing.
      // (0.5.40: a longer tail was tried and dropped: it held the costly
      // full-size rungs longer, 1440×900@2 tilt 81 → 41 fps.)
      const e = k * k * k * (k * (k * 6 - 15) + 10);
      if (k >= 1) {
        introLand = !!intro.full;
        endIntro();
      } else introLift = INTRO_LIFT * (1 - e);
      return true;
    };
    // `?skyt=12` starts the closing sky's clock there (stills of the birds
    // and clouds at a given moment, with `?freeze=1`).
    skyT = Number(params.get('skyt')) || 0;

    // Idle drift: at rest the seed breathes ±`idle.seedDrift` around its
    // target on a `idle.period`-second sine, so the ridges slowly shift. Only
    // the crest outlines depend on the seed, so a drift step reruns the crest
    // pass (on the CPU path, re-samples and re-uploads the crest texture) and
    // nothing else, at most IDLE_HZ times a second. Off under reduced motion and `?freeze=1`; its clock, like the
    // veils', only runs while the scene is on screen.
    let idleT = 0;
    let builtOffset = 0;
    let lastIdleAt = -Infinity;
    let lastPeaksAt = -Infinity;
    let lastRestDrawAt = -Infinity;
    // `?driftAt=0.25` pins the drift offset (harness: compare crest paths
    // mid-drift); it applies even with `?freeze=1`.
    const driftAt = params.has('driftAt') ? Number(params.get('driftAt')) : null;
    const seedOffset = () => {
      if (driftAt != null) return driftAt;
      const idle = recipeRef.current.idle;
      // Mid-switch the drift the switch started from fades out on its clock
      // (see startOrbit).
      if (orbit) return (orbit.drift ?? 0) * (1 - orbit.e);
      if (!idle?.seedDrift || motion.matches || frozen) return 0;
      return idle.seedDrift * Math.sin((2 * Math.PI * idleT) / (idle.period ?? 60));
    };

    // A switch: the sky turns between the scenes (../orbit.js, shared with
    // the layered renderer) — bodies, palette keyframes and geometry dials all on
    // one ease-in-out. Here it runs on this loop's clock, so like the veils
    // it pauses while the scene is hidden.
    let sunRecipe = recipeRef.current;
    let orbit = null; // beginOrbit(…) + { t, e, scene }
    let shownStops = null; // the palette last drawn mid-switch
    let probeRefreshQueued = false;
    const queueStaleProbes = () => {
      if (probeRefreshQueued || !houseComplete || noHouse || noMirror || !probesStale()) return;
      probeRefreshQueued = true;
      scheduleQueue([
        () => {
          if (orbit || !settled() || camJustMoved()) return 'pending';
          if (probeStep(false) && probesStale()) return 'again';
          probeRefreshQueued = false;
          return 'done';
        },
      ]);
    };
    // Called before the spring steps, so the switch starts from exactly what
    // was last painted — the idle drift's seed included — not from a frame
    // the spring has already moved.
    function startOrbit() {
      const r = recipeRef.current;
      if (r === sunRecipe) return;
      const geo = value.slice(0, GEO);
      geo[6] += builtOffset;
      orbit = motion.matches
        ? null
        : { ...beginOrbit(sunRecipe, r, geo, shownStops ?? toHexStops(value), { forward: true }), t: 0, e: 0, scene: null };
      // The idle drift stays per ridge, with its gain (camera.js driftGains),
      // and fades out over the switch: folded into the start seed, it moved
      // every ridge by the bare offset, so under the camera (gains up to
      // DRIFT_GAIN_MAX) the ridges jumped on the switch's first frame. Where
      // it lands is unchanged, and at the top (gain 1) so is every frame.
      // (A pinned `?driftAt` stays pinned.)
      if (orbit && driftAt == null) {
        orbit.drift = builtOffset;
        orbit.geo[6] -= builtOffset;
      }
      sunRecipe = r;
      dirty = true;
    }

    function stepOrbit(dt) {
      if (!orbit) return;
      orbit.t = Math.min(orbit.dur, orbit.t + dt);
      orbit.e = ease(orbit.t / orbit.dur);
      orbit.scene = orbitScene(orbit, orbit.e);
      // The geometry dials leave the spring for the switch's clock.
      for (let i = 0; i < GEO; i++) value[i] = orbit.scene.geo[i];
      if (orbit.t >= orbit.dur) {
        // The scene now rests on the switch's seed, not the recipe's.
        seedShift = orbit.seedTo - mistOf(orbit.next.mist).seed;
        // The switch drew the target's palette exactly on its last frame;
        // the spring's colours ran alongside and may still be a step short
        // of it, so land them too, or the sky shifts a level on handover.
        value = targetNow();
        orbit = null;
        shownStops = null;
        // Landed on the target seed exactly: breathe from here (sin 0 = 0).
        idleT = 0;
        if (meadowAt || houseSeen || lawnSeen) queueStaleProbes();
      }
      dirty = true;
    }

    const settled = () => {
      if (orbit || recipeRef.current !== sunRecipe) return false;
      const target = targetNow();
      return target.every((t, i) => t === value[i]);
    };

    // Adaptive quality (0.2.4, ./adaptiveQuality.js): the resolution step,
    // from frame intervals. `?adapt=0` holds the full level (harness);
    // `data-quality` on the scene wrapper says which is set.
    // (0.4.36) Defer resize until camera is at rest to avoid target reallocation mid-turn.
    const noAdapt = params.get('adapt') === '0';
    let pendingResize = false;
    const quality = adaptiveQuality(noAdapt ? () => {} : () => {
      if (!dirty && settled()) resize();
      else pendingResize = true;
    });
    const level = () => (noAdapt ? 0 : quality.level);
    // `?cap=0` (harness, 0.2.11: `npm run sharp`) lifts the MAX_PIXELS cap,
    // so large high-DPI frames draw at native (still at most MAX_DPR).
    const pixelCap = params.get('cap') === '0' ? Infinity : MAX_PIXELS;
    // (0.2.11) Grain is one-CSS-px noise: drawn under the pixel cap or a
    // quality step, it gets resampled up to the screen and goes soft (`npm
    // run sharp`: the only thing the cap visibly softens). So whenever the
    // canvas is below the device's pixels, the grain leaves the shader for
    // the layered renderer's overlay at device pixels (../grainLayer.js):
    // the same blend, composited sharp.
    let grainOut = false;
    let grainA = -1;
    let tile = null;

    let canvasRect = { left: 0, top: 0 };
    function resize() {
      const rect = canvas.getBoundingClientRect();
      canvasRect = { left: rect.left, top: rect.top };
      const nw = Math.round(rect.width);
      const nh = Math.round(rect.height);
      if (!nw || !nh) return;
      const cap = Math.sqrt(pixelCap / (nw * nh));
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR, cap, dprCap) * QUALITY[level()];
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      grainOut = !noGrain && dpr < (window.devicePixelRatio || 1) - 1e-3;
      grainEl.style.display = grainOut ? '' : 'none';
      if (grainOut) layGrain(grainEl, (tile ??= grainTile()), nw, nh);
      w = nw;
      h = nh;
      dirty = true;
      lastDrawn = null;
      stillFrameKey = null;
      stillFrameRect = null;
      if (canvas.parentElement) canvas.parentElement.dataset.quality = String(QUALITY[level()]);
    }

    // ---- GPU crest pass (crestShader.js)
    // Needs float render targets (EXT_color_buffer_float). Without them, or
    // with `?crest=cpu`, or if the target/table can't be built, the crests
    // are computed on the CPU (layout's control points + sampleCrest) and
    // uploaded, as before. `data-crest` on the host says which path ran.
    // Lazily compiled only when 2D ridges are actually rendered (skipped while
    // the 3D opening covers the sky/ridges).
    let crestGpu = null;
    let crestGpuTried = false;
    const crestPath = () => {
      if (canvas.parentElement) canvas.parentElement.dataset.crest = crestGpu ? 'gpu' : 'cpu';
    };
    const ensureCrestGpu = () => {
      if (crestGpuTried) return crestGpu;
      if (params.get('crest') !== 'cpu' && extFloat) {
        if (!mistMod) {
          loadMistMod();
          return null;
        }
        crestGpuTried = true;
        try {
          const cprog = createProgram(gl, mistMod.CREST_VERTEX, mistMod.CREST_FRAGMENT);

          gl.useProgram(cprog);
          gl.activeTexture(gl.TEXTURE3);
          const hashTex = texture(gl, gl.NEAREST);
          gl.uniform1i(gl.getUniformLocation(cprog, 'uHash'), 3);
          crestGpu = {
            prog: cprog,
            u: uniformLookup(cprog),
            hashTex,
            fbo: gl.createFramebuffer(),
            table: null,
            tableKey: '',
            targetCols: 0,
          };
        } catch {
          crestGpu = null;
        }
        gl.useProgram(prog);
      } else {
        crestGpuTried = true;
      }
      crestPath();
      return crestGpu;
    };
    if (noPeaks || params.get('crest') === 'cpu') ensureCrestGpu();
    let crestsStale = true;
    const peaksCovers2D = () => !!peaksNow && (peaksNow.a >= 1 || peaksNow.behind) && peaksMode !== false;

    const dropGpuCrests = () => {
      if (!crestGpu) return;
      gl.deleteProgram(crestGpu.prog);
      gl.deleteTexture(crestGpu.hashTex);
      gl.deleteFramebuffer(crestGpu.fbo);
      crestGpu = null;
      crestDims = '';
      crestPath();
    };

    // The hash table covers this frame's x range for noise offsets from the
    // current spring value to the target seed, ± the idle drift (at its
    // largest gain, camera.js DRIFT_GAIN_MAX). It's rebuilt only when the
    // frame changes or an offset leaves that range.
    // It also covers the widest noise range the descent can need (every
    // ridge at its smallest, about = 1), so scrolling never rebuilds it.
    function ensureHashTable(ridge, nMin, nMax, ext) {
      const g = crestGpu;
      const key = `${w}|${ridge.U}|${ridge.Q}|${ridge.x0}|${ridge.dx}|${ext}`;
      if (g.table && g.tableKey === key && nMin >= g.table.nLo && nMax <= g.table.nHi) return true;
      const r = recipeRef.current;
      const slack = ((r.idle?.seedDrift ?? 0) * DRIFT_GAIN_MAX + 1) * 0.73;
      const seeds = [value[6] * 0.73, (mistOf(r.mist).seed + seedShift) * 0.73, nMin, nMax];
      const nLo = Math.min(...seeds) - slack;
      const nHi = Math.max(...seeds) + slack;
      const eAt = x => (x - w / 2) / ridge.U + 0.5;
      const table = mistMod.buildHashTable(eAt(ridge.x0 - ext * ridge.dx), eAt(ridge.x0 + (ridge.Q + ext) * ridge.dx), nLo, nHi);
      if (table.width > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return false;
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, g.hashTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, table.width, table.rows, 0, gl.RED, gl.FLOAT, table.data);
      g.table = table;
      g.tableKey = key;
      return true;
    }

    // Render the crests for `ridges` at noise seed `seed` plus the idle
    // drift `offset` (times each ridge's gain under the camera) into the
    // crest texture. Returns false (after switching to the CPU path) if the
    // float target or the hash table can't be set up.
    function gpuCrests(ridges, n, seed, offset, sharp) {
      const rc = view.ridges;
      const g = ensureCrestGpu();
      if (!g || !n) return false;
      const cols = canvas.width;
      if (g.targetCols !== cols) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, crestTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, cols, MAX_RIDGES, 0, gl.RED, gl.FLOAT, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, crestTex, 0);
        const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (!ok) {
          dropGpuCrests();
          return false;
        }
        g.targetCols = cols;
        crestDims = '';
      }
      // Each ridge's noise offset, as `layout` computes it with `drift`.
      const gains = view.gains;
      const Ns = Array.from({ length: n }, (_, i) => (seed + offset * (gains?.[i] ?? 1)) * 0.73);
      const ridge = ridges[0];
      if (!ensureHashTable(ridge, Math.min(...Ns), Math.max(...Ns), view.ext)) {
        dropGpuCrests();
        return false;
      }
      const noise = new Float32Array(MAX_RIDGES);
      const base = new Float32Array(MAX_RIDGES);
      const lift = new Float32Array(MAX_RIDGES);
      const scale = new Float32Array(MAX_RIDGES).fill(1);
      const foot = new Float32Array(MAX_RIDGES);
      const ext = new Int32Array(MAX_RIDGES);
      // One row per ridge, by its noise index (crestShader.js).
      for (let i = 0; i < n; i++) {
        const k = ridges[i].noise ?? i;
        noise[k] = Ns[i];
        base[k] = ridges[i].base;
        lift[k] = ridges[i].L;
        scale[k] = rc[i].s;
        foot[k] = rc[i].foot;
        ext[k] = crestExtension(rc[i].s / (view.m ?? 1), w, h, ridge.dx);
      }
      gl.useProgram(g.prog);
      gl.uniform1i(g.u('uLoop4'), 4);
      gl.uniform1i(g.u('uOrigin'), g.table.origin);
      gl.uniform1f(g.u('uW'), w);
      gl.uniform1f(g.u('uU'), ridge.U);
      gl.uniform1f(g.u('uX0'), ridge.x0);
      gl.uniform1f(g.u('uDx'), ridge.dx);
      gl.uniform1i(g.u('uLast'), ridge.Q);
      gl.uniform1f(g.u('uDpr'), cols / w);
      gl.uniform1fv(g.u('uN'), noise);
      gl.uniform1f(g.u('uSharp'), sharp / 100);
      gl.uniform1fv(g.u('uBase'), base);
      gl.uniform1fv(g.u('uL'), lift);
      gl.uniform1fv(g.u('uS'), scale);
      gl.uniform1f(g.u('uM'), view.m ?? 1);

      gl.uniform1fv(g.u('uFoot'), foot);
      gl.uniform1iv(g.u('uExt'), ext);
      gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo);
      gl.viewport(0, 0, cols, n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(prog);
      return true;
    }

    // Sample each ridge's crest per device column into the crest texture.
    function uploadCrest(ridges, n) {
      const cols = canvas.width;
      if (crest.length !== cols * n) crest = new Float32Array(cols * n);
      const scale = cols / w;
      // Rows by noise index, as the GPU pass writes them.
      for (let i = 0; i < n; i++) {
        const cam = view.m > 1 ? { ...view.ridges[i], m: view.m } : view.ridges[i];
        sampleCrest(ridges[i], cols, scale, crest, (ridges[i].noise ?? i) * cols, cam);
      }
      gl.activeTexture(gl.TEXTURE1);
      if (crestDims !== `${cols}x${n}`) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, cols, n, 0, gl.RED, gl.FLOAT, crest);
        crestDims = `${cols}x${n}`;
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, n, gl.RED, gl.FLOAT, crest);
      }
    }

    // An idle drift step: new seed offset, same everything else, so only the
    // crests are recomputed. Ridge count, tops and bases don't depend on seed.
    function driftCrests() {
      const r = recipeRef.current;
      builtOffset = seedOffset();
      const host = canvas.parentElement;
      if (host) host.dataset.seed = (value[6] + builtOffset).toFixed(4);
      // GPU path: only the seed changed, so the last layout's ridges serve as is.
      const count = Math.min(scene.ridges.length, MAX_RIDGES);
      if (gpuCrests(scene.ridges, count, value[6], builtOffset, value[4])) return;
      const mist = { ...mistOf(r.mist), haze: value[2], height: value[3], sharp: value[4], sun: value[5], seed: value[6] };
      const scales = view.rest ? null : view.ridges.map(rc => rc.s / (view.m ?? 1));
      const drift = { offset: builtOffset, gains: view.gains };
      const { ridges } = layout(w, h, { size: value[0], horizon: value[1], mist, aspect: r.aspect, scales, ranges: view.ranges, drift });
      uploadCrest(ridges, Math.min(ridges.length, MAX_RIDGES));
    }

    // Recompute layout, colours and textures from the current spring value
    // and the descent's progress.
    // Preallocated scratch buffers for peaks uniforms (0 allocations per scroll frame).
    const peaksStopsBuf = new Float32Array(18);
    const peaksBodyBuf = new Float32Array(3);
    const peaksMeadowGroundBuf = new Float32Array(3);
    const peaksMeadowFarBuf = new Float32Array(3);
    const peaksMeadowSkyBuf = new Float32Array(3);
    const peaksMeadowObj = { ground: peaksMeadowGroundBuf, far: peaksMeadowFarBuf, sky: peaksMeadowSkyBuf };
    const fScratch = [];
    let fAt = 0;
    let skySent = null;
    let lampHitCache = null;
    // Dynamic browser chrome tint (`<meta name="theme-color">` + root backdrop):
    // tracks what actually sits at the top edge of the viewport across scroll
    // beats (sky → meadow → sky → pool timber deck) and day/night switches.
    let themeMeta = null;
    let themeLastR = -1, themeLastG = -1, themeLastB = -1;
    let themeLastAt = -Infinity;
    let themeTimer = 0;
    const applyThemeColor = (hex, ri, gi, bi, now) => {
      themeLastR = ri; themeLastG = gi; themeLastB = bi; themeLastAt = now;
      if (!themeMeta) {
        themeMeta = document.querySelector('meta[name="theme-color"]');
        if (!themeMeta) {
          themeMeta = document.createElement('meta');
          themeMeta.name = 'theme-color';
          document.head.appendChild(themeMeta);
        }
      }
      if (themeMeta.content !== hex) themeMeta.content = hex;
      document.documentElement.style.backgroundColor = hex;
    };
    const syncThemeColor = (cam, contact, pk) => {
      const clamp01 = x => (x <= 0 ? 0 : x >= 1 ? 1 : x);
      const ss = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
      const night = pk ? pk.light.night : houseNight();
      const glow = pk ? pk.light.glow : 0;
      const liftT = clamp01(introLift / INTRO_LIFT);
      // Day & night sky at the top edge: deeper blue looking up during intro,
      // brighter alpine sky over the peaks/laptop/house, warming through dusk glow.
      let sr = (95 + (63 - 95) * liftT) * (1 - night) + (27 + (22 - 27) * liftT) * night;
      let sg = (136 + (104 - 136) * liftT) * (1 - night) + (34 + (27 - 34) * liftT) * night;
      let sb = (184 + (166 - 184) * liftT) * (1 - night) + (52 + (42 - 52) * liftT) * night;
      if (glow > 0.01) {
        const g = glow * 0.55;
        sr += (122 - sr) * g;
        sg += (90 - sg) * g;
        sb += (104 - sb) * g;
      }
      // Ground at top edge when camera pitches down (> ~32°): meadow grass on
      // the desk path, warm timber terrace deck over the pool (`contact >= 0.72`).
      const pitchDeg = ((cam?.pitch ?? 0) * 180) / Math.PI;
      const gMix = ss(32, 62, pitchDeg);
      let r = sr, g = sg, b = sb;
      if (gMix > 0.001) {
        const deckMix = ss(0.72, 0.88, contact);
        const mr = 74 * (1 - night) + 21 * night;
        const mg = 111 * (1 - night) + 34 * night;
        const mb = 40 * (1 - night) + 24 * night;
        const dr = 71 * (1 - night) + 29 * night;
        const dg = 49 * (1 - night) + 21 * night;
        const db = 36 * (1 - night) + 17 * night;
        const gr = mr + (dr - mr) * deckMix;
        const gg = mg + (dg - mg) * deckMix;
        const gb = mb + (db - mb) * deckMix;
        r += (gr - r) * gMix;
        g += (gg - g) * gMix;
        b += (gb - b) * gMix;
      }
      const ri = Math.round(r), gi = Math.round(g), bi = Math.round(b);
      const diff = Math.max(Math.abs(ri - themeLastR), Math.abs(gi - themeLastG), Math.abs(bi - themeLastB));
      if (themeLastR >= 0 && diff < 5) return;
      const hex = `#${((1 << 24) | (ri << 16) | (gi << 8) | bi).toString(16).slice(1)}`;
      const now = performance.now();
      const wait = 180 - (now - themeLastAt);
      if (themeLastR >= 0 && wait > 0) {
        window.clearTimeout(themeTimer);
        themeTimer = window.setTimeout(() => {
          themeTimer = 0;
          if (!stopped) applyThemeColor(hex, ri, gi, bi, performance.now());
        }, wait);
        return;
      }
      if (themeTimer) { window.clearTimeout(themeTimer); themeTimer = 0; }
      applyThemeColor(hex, ri, gi, bi, now);
    };
    let screenUi = 0;
    let screenQuad = null;
    let duoQuad = null; // (2026-12-26) the Duo's screen on the page, its OS up (overScreen)
    // (0.6.53) The first glide rehearsed at rest on the opening: a few of
    // its views drawn and then drawn over (the real view, in the same task,
    // is the one shown), so what any first draw costs (a pipeline built on
    // first use, a texture's first upload, a target's first clear) is paid
    // here rather than mid-glide, where it cost the iPhone 16 a 310 ms frame
    // the second glide never had. `?rehearse=0` off.
    let descentOverride = null;
    // (0.6.53) When the scroll last moved the camera: the glide's "moving",
    // which settled() (the day/night spring's) never meant.
    let descentAt = 0;
    const camJustMoved = () => !frozen && performance.now() - descentAt < 160;
    const camMoving = () => !frozen && (isGliding() || performance.now() - descentAt < 160);
    const noRehearse = params.get('rehearse') === '0';
    const REHEARSE = [[0.5, 0], [1, 0], [1, 0.15], [1, 0.3], [1, 0.42], [1, 0.5]].map(([about, desk]) => ({ about, desk, contact: 0 }));
    let rehearsed = 0;
    let rehearsedAt = 0;
    // A second round once the house is ready: it's in view on the way down
    // (on the hill), and a first round before it was built drew none of it
    // (the Pixel 10's house variants built mid-glide, 300–365 ms frames).
    let rehearsedHouse = false;
    const rehearsalDue = () => !noRehearse && rehearsed < REHEARSE.length && !intro && !frozen && !orbit && settled() && !getDescent().about && !isDirectHouse;
    const rehearsalNow = () => rehearsalDue() && !rehearsedHouse && deskReady();
    // (0.6.53) The house's linked variants into use, on a still frame (at
    // rest, or a rehearsal's) with the house in view, so their first draw
    // never falls in a glide (warmVariants).
    const promoteVariants = () => {
      const cold = houseSeen && house?.variantsCold;
      if (!cold) return;
      for (let v = 0; v < cold.length; v++) {
        if (!cold[v] || house.variants[v]) continue;
        house.variants[v] = cold[v];
        cold[v] = null;
      }
    };
    function rebuild() {
      publishDuoRestQuad();
      const r = recipeRef.current;
      const { about, desk, contact = 0 } = descentOverride ?? getDescent();
      // A scroll that got through anyway (a scrollbar drag) ends the intro.
      if (introLift && (about > 0 || desk > 0 || contact > 0)) endIntro();
      if (about > 0.35 || desk > 0 || contact > 0) ensureWarmHouse();
      if (((!touchDevice && desk >= 0.85) || contact > 0) && aoPass && aoPass.size[0] < canvas.width) aoTarget(false);
      const free = getFreeCam();
      // Mid-switch the palette runs through the target's keyframes (dawn,
      // day…) on the switch's clock, and the ridges are relit from it; at
      // rest it's the spring's, as ever. The descent's time of day goes on
      // top (camera.js): both scenes' overlays, blended on the switch.
      const base = orbit?.scene ? orbit.scene.stops : toHexStops(value);
      if (orbit?.scene) shownStops = base;
      builtOffset = seedOffset();
      // The seed without the idle drift: that goes on per ridge (`drift`).
      const mist = { ...mistOf(r.mist), haze: value[2], height: value[3], sharp: value[4], sun: value[5], seed: value[6] };
      // The frame (../scene.js): the camera, a pure function of `about`,
      // mid-switch blended between the scenes' amounts; the ridges laid out
      // from the spring's dials; the bodies; the paint, light and meadow. The
      // hash table is sized for the widest reach, so scrolling never
      // rebuilds it.
      const frame = sceneAt({
        recipe: r,
        orbit,
        e: orbit ? orbit.e : 1,
        turning: !!orbit?.scene,
        base,
        haze: value[2],
        about,
        desk,
        contact,
        free,
        reduced: motion.matches,
        w,
        h,
        layoutAt: ranges => layout(w, h, { size: value[0], horizon: value[1], mist, aspect: r.aspect, crests: false, ranges }),
        restCol: rgbToHex(value.slice(7, 10)),
        maxRidges: MAX_RIDGES,
        peaksOff: noPeaks,
        lift: introLift,
      });
      const { cam, stops, lit } = frame;
      syncThemeColor(cam, contact, frame.peaks);
      // (0.5.0) The 3D opening takes the scene's palette (peaksShader.js).
      // The timelapse's own clock: it runs on through every switch, either
      // way, so the mist and the high cloud only ever drift forward.
      if (frame.peaks) {
        // (0.5.7) The clouds sweep with the switch's progress, from its
        // first moment (not only once the night changes, at its end).
        const sw = frame.peaks.light.sweep ?? 0;
        if (sw > peaksLastSweep) peaksLapse += sw - peaksLastSweep;
        else if (sw === 0 && peaksLastSweep > 0) peaksLapse = Math.round(peaksLapse);
        peaksLastSweep = sw;
        peaksLastNight = frame.peaks.light.night;
        for (let i = 0; i < 6; i++) {
          const c = rgb01(stops[i]);
          peaksStopsBuf[i * 3] = c[0];
          peaksStopsBuf[i * 3 + 1] = c[1];
          peaksStopsBuf[i * 3 + 2] = c[2];
        }
        peaksBodyBuf[0] = value[7] / 255;
        peaksBodyBuf[1] = value[8] / 255;
        peaksBodyBuf[2] = value[9] / 255;
        let meadow = null;
        if (frame.peaks.meadow) {
          const mg = rgb01(frame.peaks.meadow.ground);
          const mf = rgb01(frame.peaks.meadow.far);
          const ms = frame.peaks.meadow.sky;
          peaksMeadowGroundBuf[0] = mg[0]; peaksMeadowGroundBuf[1] = mg[1]; peaksMeadowGroundBuf[2] = mg[2];
          peaksMeadowFarBuf[0] = mf[0]; peaksMeadowFarBuf[1] = mf[1]; peaksMeadowFarBuf[2] = mf[2];
          peaksMeadowSkyBuf[0] = ms[0]; peaksMeadowSkyBuf[1] = ms[1]; peaksMeadowSkyBuf[2] = ms[2];
          meadow = peaksMeadowObj;
        }
        peaksNow = { ...frame.peaks, stops: peaksStopsBuf, body: peaksBodyBuf, meadow };
      } else peaksNow = null;
      scene = frame.layout;
      view = frame.view;
      view.ranges = cam.ranges;
      view.haze = frame.haze;
      const { pitch } = frame;
      view.pitch = pitch;
      const need2D = !peaksCovers2D();
      if (need2D) {
        // Each ridge's idle-drift gain (camera.js DRIFT_GAIN_MAX): null at rest.
        view.gains = driftGains(view);
        // Under the 0.3 camera's pitch the crest texture spans the virtual
        // plane's wider reach (`m`, deskCamera.js pitchSpan), and the hash
        // table the 0.3 camera's (rebuilt once on the way in).
        view.m = pitch ? pitchSpan(pitch, w, h, frame.ground ? frame.ground.top : h) : 1;
        const widest = pitch ? deskWidest(scene, h, r) : descentWidest(scene, h, orbit ? [r, orbit.prev] : [r]);
        view.ext = crestExtension(widest, w, h, scene.ridges[0]?.dx ?? 1);
      }
      // The painted sun's centre, for the hit target (SunToggle, through
      // ../sunSpot.js) and the harness.
      const host = canvas.parentElement;
      const { spot } = frame;
      publishSunSpot(spot.x, spot.y);
      if (host) {
        setDs(host, 'sunCx', spot.x.toFixed(2));
        setDs(host, 'sunCy', spot.y.toFixed(2));
        setDs(host, 'seed', (value[6] + builtOffset).toFixed(4));
      }
      const { light } = frame;
      const has2D = !!(need2D && ensureMistProg());
      if (has2D) {
        gl.useProgram(prog);
        crestsStale = false;
        let { ridges } = scene;
        const n = Math.min(ridges.length, MAX_RIDGES);
        if (!gpuCrests(ridges, n, value[6], builtOffset, mist.sharp)) {
          if (!ridges[0]?.ys || !view.rest) {
            const scales = view.rest ? null : view.ridges.map(rc => rc.s / (view.m ?? 1));
            const drift = { offset: builtOffset, gains: view.gains };
            ({ ridges } = layout(w, h, { size: value[0], horizon: value[1], mist, aspect: r.aspect, scales, ranges: cam.ranges, drift }));
          }
          uploadCrest(ridges, n);
        }

        bakeSky(stops, r.divs, SKY_TEXELS, skyPixels);
        // (0.4.65) Sent only when a texel changed.
        let skyChanged = !skySent;
        for (let i = 0; !skyChanged && i < skyPixels.length; i++) skyChanged = skyPixels[i] !== skySent[i];
        gl.activeTexture(gl.TEXTURE0);
        if (skyChanged) {
          (skySent ??= new Uint8Array(skyPixels.length)).set(skyPixels);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SKY_TEXELS, 1, gl.RGBA, gl.UNSIGNED_BYTE, skyPixels);
        }

        const paint = frame.paints;
        // (0.4.65) Into arrays kept across frames (the uniform cache keeps
        // its own copy of what was sent), not a new one a uniform.
        fAt = 0;
        const f = (k, fn) => {
          // (0.5.10) Reused only at the length this call needs.
          let a = fScratch[fAt];
          if (a?.length !== MAX_RIDGES * k) a = fScratch[fAt] = new Float32Array(MAX_RIDGES * k);
          fAt++;
          a.fill(0);
          for (let i = 0; i < n; i++) {
            const x = fn(ridges[i], i);
            if (k === 1) a[i] = x;
            else for (let c = 0; c < k; c++) a[i * k + c] = x[c];
          }
          return a;
        };
        const rc = view.ridges;
        gl.uniform2f(uniform('uSize'), w, h);
        gl.uniform2f(uniform('uRes'), fw(), fh());
        gl.uniform1f(uniform('uDpr'), fw() / w);
        gl.uniform1i(uniform('uBodies'), lit.length);
        gl.uniform3fv(uniform('uBody'), lit.flatMap(b => [b.x, b.y, b.r]).concat([0, 0, 0]).slice(0, 6));
        gl.uniform3fv(uniform('uBodyCol'), lit.flatMap(b => rgb01(b.col)).concat([0, 0, 0]).slice(0, 6));
        gl.uniform1fv(uniform('uBodyGlow'), lit.map(b => b.glow * b.alpha).concat([0]).slice(0, 2));
        gl.uniform1fv(uniform('uBodyA'), lit.map(b => b.alpha).concat([0]).slice(0, 2));
        gl.uniform1fv(uniform('uBodyWash'), lit.map(b => b.wash).concat([0]).slice(0, 2));
        gl.uniform1fv(uniform('uBodyFace'), lit.map(b => b.face).concat([0]).slice(0, 2));
        gl.uniform1fv(uniform('uBodySquash'), lit.map(b => b.squash).concat([0]).slice(0, 2));
        // A setting body's halo and how far it has set (camera.js bodyAt).
        gl.uniform2fv(uniform('uBodyHalo'), lit.flatMap(b => b.halo ?? [1, 1]).concat([1, 1]).slice(0, 4));
        gl.uniform1fv(uniform('uBodySet'), lit.map(b => b.set ?? 0).concat([0]).slice(0, 2));
        gl.uniform1i(uniform('uCount'), n);
        gl.uniform1iv(uniform('uCrestRow'), Int32Array.from({ length: MAX_RIDGES }, (_, i) => (i < n ? (ridges[i].noise ?? i) : 0)));
        // A ridge's fill gradient runs from its top to its base: both moved
        // with it (identities at rest).
        gl.uniform1fv(uniform('uTop'), f(1, (rd, i) => (view.rest ? rd.top : rc[i].foot - rd.L * rc[i].s)));
        gl.uniform1fv(uniform('uBase'), f(1, (rd, i) => (view.rest ? rd.base : rc[i].foot)));
        gl.uniform1fv(uniform('uScale'), f(1, (_, i) => rc[i].s));
        gl.uniform3fv(uniform('uFillA'), f(3, (_, i) => rgb01(paint[i].fill[0])));
        gl.uniform3fv(uniform('uFillB'), f(3, (_, i) => rgb01(paint[i].fill[1])));
        gl.uniform3fv(uniform('uFillC'), f(3, (_, i) => rgb01(paint[i].fill[2])));
        gl.uniform3fv(uniform('uRimCol'), f(3, (_, i) => rgb01(paint[i].rim)));
        gl.uniform1fv(uniform('uRimA'), f(1, (_, i) => paint[i].rimA));
        // The shader scales blur by the ridge's scale; the descent's blur is
        // already its slot's, so hand it over unscaled.
        gl.uniform1fv(uniform('uBlur'), f(1, (_, i) => (view.rest ? paint[i].blur : paint[i].blur / view.ridges[i].s)));
        gl.uniform1fv(uniform('uFade'), f(1, (_, i) => paint[i].fade));
        gl.uniform1f(uniform('uRimW'), rimWidth(h));
        // (0.2.2) The body's light on the ridges: camera.js ridgeLightAt.
        const { st } = light;
        gl.uniform1fv(uniform('uLitA'), f(1, (_, i) => (st > 0 ? light.la[i] : 0)));
        gl.uniform1fv(uniform('uShadeA'), f(1, () => (st > 0 ? light.sh : 0)));
        if (st > 0) {
          gl.uniform3fv(uniform('uLitCol'), rgb01(light.col));
          gl.uniform3fv(uniform('uShadeCol'), light.shade);
          gl.uniform3f(uniform('uLitAt'), light.x, light.spread, light.depth);
          gl.uniform1f(uniform('uLitBase'), light.base);
        }
        // The veils and air: the haze, glowing with the body's light.
        gl.uniform3fv(uniform('uMist'), rgb01(light.mist));
        gl.uniform1f(uniform('uAirA'), frame.air);
        gl.uniform1f(uniform('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(r));
      } else {
        crestsStale = true;
      }
      if (grainOut && grainA !== grainOpacity(r)) {
        grainA = grainOpacity(r);
        grainEl.style.opacity = String(grainA);
      }
      // The sky and the meadow.
      // (0.2.2) The sky under the camera: camera.js skyUnder.
      const { sky } = frame;
      const { ground } = frame;
      groundShown = !!ground;
      if (has2D) {
        gl.uniform1f(uniform('uSkyShift'), sky.shift);
        gl.uniform1f(uniform('uSkyScale'), sky.scale);
        gl.uniform1f(uniform('uHorizon'), view.horizon);
        gl.uniform1f(uniform('uFront'), ground ? ground.top : h);
        if (ground) {
          gl.uniform4f(uniform('uGroundY'), ...ground.stops.map(([y]) => y));
          gl.uniform3fv(uniform('uGroundCol'), ground.stops.flatMap(([, c]) => rgb01(c)));
        }
        // (0.3) The camera's pitch, the ground under it and the desk.
        gl.uniform1i(uniform('uPitched'), pitch ? 1 : 0);
      }
      if (!pitch) {
        meadowShown = false;
        meadowAt = null;
        poolSeen = false;
        houseSeen = false;
        lawnSeen = false;
        deskSeen = false;
        steamSeen = false;
      }
      if (pitch) {
        const cm = cameraMetres(cam);
        if (has2D) {
          gl.uniform4f(uniform('uPitch'), pitch.cos, pitch.sin, pitch.f, pitch.zoom);
          gl.uniform2f(uniform('uYaw'), pitch.yc, pitch.ys);
          gl.uniform4f(uniform('uPrin'), pitch.sx, pitch.sy, pitch.vx, pitch.vy);
          gl.uniform1f(uniform('uCm'), view.m);
          gl.uniform2f(uniform('uEye'), cam.eye, cam.back);
          gl.uniform3f(uniform('uCamM'), cm.x, cm.y, cm.z);
          gl.uniform2f(uniform('uHazeAt'), ...GRASS_HAZE);
          if (frame.grass) {
            gl.uniform3fv(uniform('uGrassGround'), rgb01(frame.grass.ground));
            gl.uniform3fv(uniform('uGrassFar'), rgb01(frame.grass.far));
            gl.uniform3fv(uniform('uGrassSky'), frame.grass.sky);
          }
        }
        // (0.3.2) The meadow's paint comes in as the camera comes down from
        // where the descent starts (~64 m), so that frame is the 0.2 meadow.
        // (0.5.3) Under the 3D opening, all 3D trees and the desk start behind
        // the camera at desk=0 (d=85 m), so trees stay 100% solid (`a: 1`) with
        // zero ghosting, while fine meadow paint eases in smoothly over desk 0..0.14.
        const sm = peaksNow?.behind ? 1 : Math.min(1, Math.max(0, (64 - cm.y) / 22));
        const paintSm = peaksNow?.behind && !free && contact <= 0 ? Math.min(1, Math.max(0, desk / 0.14)) : sm;
        meadowShown = !!frame.grass && sm > 0;
        // The rows the pass can touch (CSS px from the top): the ground's
        // first, and the first within FLOWER_M (the flowers'). Down the
        // optical centre's column, the nearest ground on each row.
        const rowWhere = test => {
          if (test(0)) return 0;
          let lo = 0;
          let hi = h;
          if (!test(hi)) return h;
          for (let i = 0; i < 20; i++) {
            const mid = (lo + hi) / 2;
            if (test(mid)) hi = mid;
            else lo = mid;
          }
          return lo;
        };
        // (0.4.2) The house and the pool, where they're seen (the water from
        // above it only). (0.4.13) Seen means in the frame, not only turned
        // toward: looking straight down at the desk as the camera turns,
        // none of their passes run.
        const seen = (lo, hi) => boxSeen(pitch, cm, w, h, lo, hi);
        poolSeen = !!frame.grass && cm.y > POOL.at[1] + 0.05 && seen(POOL_BOX[0], POOL_BOX[1]);
        // (0.4.44) By the built solid's own bounds once there: HOUSE_BOUNDS
        // stops short of the stepping stones nearest the desk, which popped
        // in all at once as the house's box came into the frame.
        const solidBox = houseBuilt?.house?.chunks?.[0];
        houseSeen = !!frame.grass && (seen(HOUSE_BOUNDS.lo, HOUSE_BOUNDS.hi) || (!!solidBox && seen(solidBox.lo, solidBox.hi)));
        lawnSeen = !!frame.grass && seen(MOUND_BOX[0], MOUND_BOX[1]);
        deskSeen = !!frame.grass && (noDeskCull || seen(DESK_BOX[0], DESK_BOX[1]));
        steamSeen = deskSeen && (noDeskCull || seen(STEAM_BOX[0], STEAM_BOX[1]));
        if (about > 0.35 || desk > 0 || contact > 0 || houseSeen || lawnSeen) {
          ensureWarmHouse();
          if (settled() && !orbit) queueStaleProbes();
        }
        meadowAt = frame.grass
          ? {
              pitch, cam, cm, front: ground ? ground.top : h, colours: frame.grass, a: sm * sm * (3 - 2 * sm), paintA: paintSm * paintSm * (3 - 2 * paintSm), lid: frame.lid, device: frame.device,
              contact: free ? 0 : contact,
              top: rowWhere(y => {
                if (!peaksNow?.behind) return groundAt(pitch, cam, pitch.sx, y) !== null;
                const d0 = groundAt(pitch, cam, 0, y)?.d ?? Infinity;
                const d1 = groundAt(pitch, cam, pitch.sx, y)?.d ?? Infinity;
                const d2 = groundAt(pitch, cam, w, y)?.d ?? Infinity;
                return Math.min(d0, d1, d2) < 242;
              }),
              near: rowWhere(y => (groundAt(pitch, cam, pitch.sx, y)?.d ?? Infinity) < FLOWER_M),
              nearBot: rowWhere(y => Math.max(groundAt(pitch, cam, 0, y)?.d ?? Infinity, groundAt(pitch, cam, w, y)?.d ?? Infinity) < FLOWERS.fade[0]),
              // (0.3.5) How far the meadow runs to the mountains' foot down
              // the centre (metres): a tree past it would stand on the
              // ridges. Unbounded while the foot is above the frame, or under
              // the 3D opening where the plateau extends to the valley rim.
              farM: (() => {
                if (peaksNow?.behind) return 1e5;
                if (!ground) return 0;
                const row = rowWhere(y => (toVirtual(pitch, pitch.sx, y)?.y ?? Infinity) > ground.top);
                return row <= 0 ? 1e5 : groundAt(pitch, cam, pitch.sx, row + 1)?.d ?? 1e5;
              })(),
              // The foot's mist (MEADOW_FOOT): its colour, the plain's at the
              // foot leaned to the haze, and its rows, from its highest top
              // over the foot down to where it's thinned out on the plain.
              mist: ground ? mix(ground.stops[0][1], light.mist, 0.15) : null,
              mistRows: ground
                ? [
                    rowWhere(y => (toVirtual(pitch, pitch.sx, y)?.y ?? Infinity) > ground.top - (FOOT_MIST.up[0] + FOOT_MIST.up[1]) * h),
                    rowWhere(y => (toVirtual(pitch, pitch.sx, y)?.y ?? Infinity) > view.horizon + (ground.top - view.horizon) / FOOT_MIST.plain),
                  ]
                : null,
            }
          : null;
      }
      // (0.3.11) Where the lamp's shade is on screen, for its hit target
      // (LampToggle, through ../lampSpot.js): live wherever the lamp is in
      // the frame and big enough to see (the owner, 2026-10-06: clickable
      // from anywhere, not only at the holds); null elsewhere.
      // Its outline (every part) goes with the camera, for a drag.
      const lampPose = meadowAt && deskSeen ? lampPoseNow() : null;
      let hit = null;
      if (lampPose && !noLamp && lampProgram(false)) {
        const P = meadowAt.pitch, c = meadowAt.cm;
        const lKey = `${P.cos},${P.sin},${P.yc},${P.ys},${P.f},${P.zoom},${P.sx},${P.sy},${c.x},${c.y},${c.z},${lampPose.yaw},${lampPose.s},${lampPose.y}`;
        if (lampHitCache?.key === lKey) hit = lampHitCache.hit;
        else {
          hit = lampHitOn(P, c, lampPose);
          lampHitCache = { key: lKey, hit };
        }
      }
      const shown = hit && hit.r >= 4 && hit.x + hit.w > 0 && hit.x < w && hit.y + hit.h > 0 && hit.y < h;
      publishLampSpot(shown ? { ...hit, cam: { P: meadowAt.pitch, cm: meadowAt.cm }, pose: lampPose, device: meadowAt.device } : null);
      // (0.6.1) Where the laptop's screen is, for the OS laid onto it
      // (components/mac/LaptopScreen.jsx, through ../screenSpot.js).
      {
        // (0.6.53) Its OS hidden with it while the screen stays off for
        // want of its programs mid-glide (drawDeviceScreen).
        const screenCan = !!screenWp || screenFailed || !camMoving();
        const onLaptop = meadowAt && deskSeen && !noLaptop && meadowAt.device !== 'tablet' && screenCan;
        const wake = onLaptop ? laptopLight().wake : 0;
        const hit = onLaptop && wake > 0 ? laptopScreenQuad(meadowAt.pitch, meadowAt.cm, meadowAt.lid || 0, w, h) : null;
        const sm = (a, b, x) => {
          const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
          return t * t * (3 - 2 * t);
        };
        // (0.6.29) The OS's DOM follows the wallpaper's own curve (wake), so
        // at every partial angle the dock and menu bar show with it; only a
        // short ramp at the edge, where the quad is about to be culled
        // (facing ≤ 0.12, screenSpot.js), keeps it from popping.
        const ui = hit ? wake * sm(0.12, 0.2, hit.facing) : 0;
        screenUi = ui;
        screenQuad = hit && ui > 0.9 ? hit.q : null;
        publishScreenSpot(hit ? { q: hit.q, wake, ui } : null);
        // (0.6.30) The Duo's, on portrait frames: its OS fades with the same
        // wake, in over the last of the unfolding (shut 0.06 → 0, the fold
        // under 11°), and follows it as it turns and stands up.
        const onDuo = meadowAt && deskSeen && !noLaptop && meadowAt.device === 'tablet' && screenCan;
        const dWake = onDuo ? 1 : 0; // (0.6.58) lit through the unfold; its OS still waits for the fold (dUi)
        const dHit = onDuo && dWake > 0 ? duoScreenQuad(meadowAt.pitch, meadowAt.cm, meadowAt.lid || 0, w, h) : null;
        const dUi = dHit ? dWake * (1 - sm(0, 0.06, dHit.shut)) * sm(0.12, 0.2, dHit.facing) : 0;
        if (onDuo) screenUi = dUi;
        duoQuad = dHit && dUi > 0.9 ? dHit.q : null;
        publishDuoSpot(dHit && dUi > 0 ? { q: dHit.q, wake: dWake, ui: dUi, n: Math.round(houseNight() * 1000) / 1000 } : null);
      }
      // The grass, once the camera is low enough to see blades.
      const cmY = pitch ? cam.eye * 40 : Infinity;
      grassAt = pitch && frame.grass && cmY < GRASS.over && !noGrass
        ? { pitch, cam: cameraMetres(cam), colours: frame.grass, haze: frame.ground ? frame.ground.stops[1][1] : frame.grass.ground }
        : null;
      footCam = grassAt ? { pitch, cam } : null;
      if (!footCam) walker.lift();
      const { life } = frame;
      lifeShown = !!life;
      // (0.4.4) The birds by day, as many as the sky's life has (none under
      // reduced motion: they'd hang in the air).
      birdWeight = life && !motion.matches ? life.amount * life.birds : 0;
      if (has2D) {
        gl.uniform1f(uniform('uLifeA'), life ? life.amount : 0);
        if (life) {
          // Under reduced motion the sky holds still and the birds stay away.
          gl.uniform2f(uniform('uLifeMix'), motion.matches ? 0 : life.birds, life.stars);
          gl.uniform3fv(uniform('uCloudLit'), rgb01(life.cloud[0]));
          gl.uniform3fv(uniform('uCloudShade'), rgb01(life.cloud[1]));
          gl.uniform3fv(uniform('uBirdCol'), rgb01(life.bird));
          gl.uniform1f(uniform('uSkyT'), skyT);
        }
        setWind();
      }
      dirty = false;
      lastDrawn = null;
    }

    // The wind over the meadow: its phase runs on this loop's clock while
    // the meadow shows (still under reduced motion; none under `?freeze=1`,
    // so the harness compares a still meadow).
    function setWind() {
      if (!prog) return;
      gl.uniform3f(uniform('uWind'), groundShown && !frozen ? WIND.amp : 0, WIND.bands, windPhase % 1);
    }

    // The veils' CSS drift/breathe animations, reproduced on a clock that
    // only runs while the scene is visible (the engine pauses them likewise).
    function veils(dt) {
      const r = recipeRef.current;
      const still = motion.matches || frozen;
      const speedScale = veilSpeedScale(r.speed);
      // Mid-switch the drift eases between the scenes' on the switch's
      // clock, so the veils' swing never jumps when the theme changes.
      const to = mistOf(r.mist).drift;
      const from = orbit ? mistOf(orbit.prev.mist).drift : to;
      const drift = from + (to - from) * (orbit ? orbit.e : 1);
      return scene.veils.slice(0, MAX_RIDGES).map((v0, i) => {
        // Each veil moves and scales with its ridge (camera.js), drift and all.
        const rc = view.ridges[i];
        let v = rc ? veilAt(v0, scene.ridges[i], rc, w) : v0;
        // Its opacity follows the ridge's slot as it slides back.
        // The far ridge and the distant ranges thin theirs (FAR_VEIL).
        // (Past the top every veil thins a little, DESCENT_VEIL, and the
        // far ridge's and the distant ranges' more, FAR_VEIL.)
        if (rc && !view.rest) v = { ...v, a: veilAlpha(rc.t, view.haze, scene.ridges[i].fade) * (1 - FAR_VEIL * (rc.flat ?? 0)) * (1 - DESCENT_VEIL * view.k) };
        // Timed by the ridge's own index, so its drift carries on as ranges join.
        const k = scene.ridges[i].noise ?? i;
        const { duration, amp: amp0 } = veilTiming(k, drift, w);
        const amp = rc && rc.s !== 1 ? amp0 * rc.s : amp0;
        const ph = (veilPhase[k] ??= [0, 0]);
        if (!still && dt > 0) {
          ph[0] += dt / (duration * speedScale);
          ph[1] += dt / (duration * 0.55 * speedScale);
        }
        return still
          ? [v.cx, v.cy, v.rx, v.ry, v.a]
          : [v.cx - amp + 2 * amp * alternate(ph[0]), v.cy, v.rx, v.ry, v.a * (0.6 + 0.4 * alternate(ph[1]))];
      });
    }

    function drawGrass(prints) {
      const g = grassProgram();
      if (!g) return;
      const { pitch: P, cam: c, colours, haze } = grassAt;
      // (0.5.26) Check cached live list / visible runs BEFORE binding program
      // and uploading 25 uniforms so empty views (Pool/House) exit in 0 GL calls.
      const key = noGrassList ? null : `${c.x},${c.y},${c.z},${P.cos},${P.sin},${P.f},${P.zoom},${P.yc},${P.ys},${P.sx},${P.sy},${w},${h},${fw()},${!!peaksNow?.behind}`;
      if (key) grassListPoll(g, key);
      const list = key && grassList?.key === key ? grassList : null;
      if (list && !list.n) return;
      let runs = null;
      if (!list) {
        const lbCss = lbCssPad(8);
        const gKey = `${c.x},${c.y},${c.z},${P.cos},${P.sin},${P.f},${P.zoom},${P.yc},${P.ys},${P.sx},${P.sy},${w},${h},${!!peaksNow?.behind},${lbCss}`;
        if (grassRangeCache?.key === gKey) runs = grassRangeCache.runs;
        else {
          runs = D.grassRanges(c, (lo, hi) => boxSeen(P, c, w, h, lo, hi, lbCss), true, !!peaksNow?.behind);
          grassRangeCache = { key: gKey, runs };
        }
        if (!runs.length) return;
      }
      gl.useProgram(g.prog);
      gl.bindVertexArray(g.vao);
      gl.depthFunc(gl.LESS);
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
      gl.uniform1f(g.u('uT'), windPhase / WIND.speed);
      gl.uniform1f(g.u('uWindA'), motion.matches || frozen ? 0 : 1);
      gl.uniform1f(g.u('uRebound'), motion.matches ? 0 : 1);
      setPrints(g.u, prints);
      gl.uniform3fv(g.u('uRoot'), rgb01(colours.root));
      gl.uniform3fv(g.u('uMid'), rgb01(colours.mid));
      gl.uniform3fv(g.u('uTip'), rgb01(colours.tip));
      gl.uniform3fv(g.u('uSun'), rgb01(colours.sun));
      gl.uniform3fv(g.u('uSky'), colours.sky);
      gl.uniform2fv(g.u('uSunDir'), colours.dir);
      gl.uniform1f(g.u('uPxCss'), w / fw());
      gl.uniform4fv(g.u('uTreeShadow'), noTrees ? [0, 0, 0, 1e-3] : D.LONE_SHADOW);
      gl.uniform3fv(g.u('uShade'), rgb01(colours.shade));
      gl.uniform3fv(g.u('uHaze'), rgb01(haze));
      gl.uniform2f(g.u('uHazeAt'), ...GRASS_HAZE);
      gl.uniform1i(g.u('uGrain'), 2);
      gl.uniform1f(g.u('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(recipeRef.current));
      gl.uniform1f(g.u('uCssPerPx'), w / fw());
      gl.uniform1f(g.u('uResY'), fh());
      if (list) {
        gl.uniform1i(g.u('uList'), 1);
        gl.bindVertexArray(list.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, g.idxCount, gl.UNSIGNED_SHORT, 0, list.n);
      } else {
        gl.uniform1i(g.u('uList'), 0);
        for (const [first, count] of runs) {
          gl.uniform1i(g.u('uFirst'), first);
          gl.drawElementsInstanced(gl.TRIANGLES, g.idxCount, gl.UNSIGNED_SHORT, 0, count);
        }
        if (key && restFrame && grassListPending?.key !== key) grassLivePass(key, runs);
      }
      gl.bindVertexArray(null);
      gl.useProgram(prog);
    }

    // The view, for the live passes' programs: what their culls read.
    function liveCamera(g) {
      const { pitch: P, cam: c } = grassAt;
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      gl.uniform1f(g.u('uPxCss'), w / fw());
    }
    // (0.5.26) The blades that grow, while the camera holds: one pass of the
    // grass's culls (GRASS_LIVE_VERTEX) writes vLive per
    // blade by transform feedback, read back once a fence says the GPU is
    // done (no stall); drawGrass then draws just those, by number (aId), in
    // the runs' order. A new view (key) makes a new list.
    let grassList = null;
    let grassListPending = null;
    let grassTf = null;
    let grassRangeCache = null;
    function grassLivePass(key, runs) {
      const g = liveProgram('grass');
      if (!g) return;
      let total = 0;
      for (const [, count] of runs) total += count;
      if (!total) return;
      grassTf ??= { tf: gl.createTransformFeedback(), buf: gl.createBuffer(), size: 0 };
      if (grassListPending) {
        gl.deleteSync(grassListPending.fence);
        grassListPending = null;
        grassTf.unread = true;
      }
      // (0.6.6) Fresh storage over a list dropped unread (the camera moved
      // on): writing it again unread had Chrome warn ("READ-usage buffer was
      // written, then fenced, but written again before being read back").
      if (grassTf.size < total || grassTf.unread) {
        grassTf.size = Math.max(grassTf.size, total);
        grassTf.unread = false;
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, grassTf.buf);
        gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, grassTf.size * 4, gl.STREAM_READ);
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      }
      gl.useProgram(g.prog);
      liveCamera(g);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, grassTf.tf);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, grassTf.buf);
      gl.beginTransformFeedback(gl.POINTS);
      for (const [first, count] of runs) {
        gl.uniform1i(g.u('uFirst'), first);
        gl.drawArraysInstanced(gl.POINTS, 0, 1, count);
      }
      gl.endTransformFeedback();
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.disable(gl.RASTERIZER_DISCARD);
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      grassListPending = { key, runs: runs.map(r => [r[0], r[1]]), total, fence };
    }
    function grassListPoll(g, currentKey) {
      const p = grassListPending;
      if (!p) return;
      if (p.key !== currentKey) {
        gl.deleteSync(p.fence);
        grassListPending = null;
        grassTf.unread = true;
        return;
      }
      const st = gl.clientWaitSync(p.fence, 0, 0);
      if (st === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(p.fence);
      grassListPending = null;
      if (st === gl.WAIT_FAILED) return void (grassTf.unread = true);
      const flags = new Uint32Array(p.total);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, grassTf.buf);
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, flags);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      const ids = new Uint32Array(p.total);
      let n = 0;
      let at = 0;
      for (const [first, count] of p.runs) {
        for (let k = 0; k < count; k++) if (flags[at + k]) ids[n++] = first + k;
        at += count;
      }
      if (!grassList) {
        const listBuf = gl.createBuffer();
        const vao = makeIndexedIdVao(g.vbo, 2, g.ebo, listBuf, 1);
        grassList = { vao, buf: listBuf, key: null, n: 0 };
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, grassList.buf);
      gl.bufferData(gl.ARRAY_BUFFER, ids.subarray(0, Math.max(1, n)), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      grassList.key = p.key;
      grassList.n = n;
      // (Harness: devices checks phones build it.)
      if (canvas.parentElement) canvas.parentElement.dataset.grassList = String(n);
    }

    // (0.3.5) The flowers, among the blades and against their depth. They
    // grow in the meadow texture's drifts, so it's built first.
    // (0.5.28) At rest, a transform-feedback live list skips ~85-90% dead
    // flower slots and splits near stem+head (24 verts) from far head-only
    // (6 verts); `?flowerlist=0` off. Also caches flowerRanges by camera key.
    let flowerList = null;
    let flowerListPending = null;
    let flowerTf = null;
    let flowerRangeCache = null;
    function flowerLivePass(key, runs) {
      const g = liveProgram('flowers');
      if (!g) return;
      let total = 0;
      for (const [, count] of runs) total += count;
      if (!total) return;
      flowerTf ??= { tf: gl.createTransformFeedback(), buf: gl.createBuffer(), size: 0 };
      if (flowerListPending) {
        gl.deleteSync(flowerListPending.fence);
        flowerListPending = null;
        flowerTf.unread = true;
      }
      // (0.6.6) Fresh storage over a list dropped unread (the camera moved
      // on): writing it again unread had Chrome warn ("READ-usage buffer was
      // written, then fenced, but written again before being read back").
      if (flowerTf.size < total || flowerTf.unread) {
        flowerTf.size = Math.max(flowerTf.size, total);
        flowerTf.unread = false;
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, flowerTf.buf);
        gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, flowerTf.size * 4, gl.STREAM_READ);
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      }
      gl.useProgram(g.prog);
      liveCamera(g);
      gl.uniform1i(g.u('uMeadow'), 5);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, flowerTf.tf);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, flowerTf.buf);
      gl.beginTransformFeedback(gl.POINTS);
      for (const [first, count] of runs) {
        gl.uniform1i(g.u('uFirst'), first);
        gl.drawArraysInstanced(gl.POINTS, 0, 1, count);
      }
      gl.endTransformFeedback();
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.disable(gl.RASTERIZER_DISCARD);
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      flowerListPending = { key, runs: runs.map(r => [r[0], r[1]]), total, fence };
    }
    function flowerListPoll(g, currentKey) {
      const p = flowerListPending;
      if (!p) return;
      if (p.key !== currentKey) {
        gl.deleteSync(p.fence);
        flowerListPending = null;
        flowerTf.unread = true;
        return;
      }
      const st = gl.clientWaitSync(p.fence, 0, 0);
      if (st === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(p.fence);
      flowerListPending = null;
      if (st === gl.WAIT_FAILED) return void (flowerTf.unread = true);
      const flags = new Uint32Array(p.total);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, flowerTf.buf);
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, flags);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      const nearIds = new Uint32Array(p.total);
      const farIds = new Uint32Array(p.total);
      let nearN = 0;
      let farN = 0;
      let at = 0;
      for (const [first, count] of p.runs) {
        for (let k = 0; k < count; k++) {
          const fl = flags[at + k];
          if (fl === 2) nearIds[nearN++] = first + k;
          else if (fl === 1) farIds[farN++] = first + k;
        }
        at += count;
      }
      if (!flowerList) {
        const nearBuf = gl.createBuffer();
        const farBuf = gl.createBuffer();
        const nearVao = makeIndexedIdVao(g.vbo, 3, g.ebo, nearBuf, 1);
        const farVao = makeIndexedIdVao(g.vbo, 3, g.ebo, farBuf, 1);
        flowerList = { nearVao, nearBuf, farVao, farBuf, key: null, nearN: 0, farN: 0 };
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, flowerList.nearBuf);
      gl.bufferData(gl.ARRAY_BUFFER, nearIds.subarray(0, Math.max(1, nearN)), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, flowerList.farBuf);
      gl.bufferData(gl.ARRAY_BUFFER, farIds.subarray(0, Math.max(1, farN)), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      flowerList.key = p.key;
      flowerList.nearN = nearN;
      flowerList.farN = farN;
      if (canvas.parentElement) canvas.parentElement.dataset.flowerList = String(nearN + farN);
    }
    function drawFlowers(prints) {
      const g = flowerProgram();
      if (!g) return;
      const { pitch: P, cam: c, colours, haze } = grassAt;
      const camKey = `${c.x},${c.y},${c.z},${P.cos},${P.sin},${P.f},${P.zoom},${P.yc},${P.ys},${P.sx},${P.sy},${w},${h},${fw()}`;
      const listKey = noFlowerList ? null : camKey;
      if (listKey) flowerListPoll(g, listKey);
      const list = listKey && flowerList?.key === listKey ? flowerList : null;
      if (list && !list.nearN && !list.farN) return;
      let runs = null;
      if (!list) {
        const lbCss = lbCssPad(8);
        const fKey = lbCss > 0 ? `${camKey},${lbCss}` : camKey;
        if (flowerRangeCache?.key === fKey) runs = flowerRangeCache.runs;
        else {
          runs = D.flowerRanges(c, (lo, hi) => boxSeen(P, c, w, h, lo, hi, lbCss), true);
          flowerRangeCache = { key: fKey, runs };
        }
        if (!runs.length) return;
      }
      meadowTexture();
      gl.useProgram(g.prog);
      gl.bindVertexArray(g.vao);
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
      gl.uniform1f(g.u('uT'), windPhase / WIND.speed);
      gl.uniform1f(g.u('uWindA'), motion.matches || frozen ? 0 : 1);
      gl.uniform1f(g.u('uRebound'), motion.matches ? 0 : 1);
      gl.uniform2fv(g.u('uSunDir'), colours.dir);
      gl.uniform1f(g.u('uPxCss'), w / fw());
      gl.uniform4fv(g.u('uTreeShadow'), noTrees ? [0, 0, 0, 1e-3] : D.LONE_SHADOW);
      gl.uniform3fv(g.u('uShade'), rgb01(colours.shade));
      gl.uniform1i(g.u('uMeadow'), 5);
      setPrints(g.u, prints);
      gl.uniform3fv(g.u('uMid'), rgb01(colours.mid));
      gl.uniform3fv(g.u('uTip'), rgb01(colours.tip));
      gl.uniform3fv(g.u('uFlower'), rgb01(colours.flower));
      gl.uniform3fv(g.u('uBloom'), rgb01(colours.bloom));
      gl.uniform3fv(g.u('uPetal'), rgb01(colours.petal));
      gl.uniform3fv(g.u('uSun'), rgb01(colours.sun));
      gl.uniform3fv(g.u('uSky'), colours.sky);
      gl.uniform3fv(g.u('uHaze'), rgb01(haze));
      gl.uniform2f(g.u('uHazeAt'), ...GRASS_HAZE);
      gl.uniform1i(g.u('uGrain'), 2);
      gl.uniform1f(g.u('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(recipeRef.current));
      gl.uniform1f(g.u('uCssPerPx'), w / fw());
      gl.uniform1f(g.u('uResY'), fh());
      if (list) {
        gl.uniform1i(g.u('uList'), 1);
        if (list.nearN) {
          gl.bindVertexArray(list.nearVao);
          gl.drawElementsInstanced(gl.TRIANGLES, g.idxCount, gl.UNSIGNED_SHORT, 0, list.nearN);
        }
        if (list.farN) {
          gl.bindVertexArray(list.farVao);
          gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, g.farOff, list.farN);
        }
      } else {
        gl.uniform1i(g.u('uList'), 0);
        for (const [first, count] of runs) {
          gl.uniform1i(g.u('uFirst'), first);
          gl.drawElementsInstanced(gl.TRIANGLES, g.idxCount, gl.UNSIGNED_SHORT, 0, count);
        }
        if (listKey && restFrame && flowerListPending?.key !== listKey) flowerLivePass(listKey, runs);
      }
      gl.bindVertexArray(null);
      gl.useProgram(prog);
    }

    // (0.3.5) The trees, against the same depth.
    // A shadow multiplied into the scene's ground and nothing else: pinned
    // to the far plane, it passes only where no solid thing stands (the
    // blades and the desk shade themselves: grassShader.js, deskShader.js),
    // writing no depth.
    function shadeInto(drawShadow) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.DST_COLOR, gl.ZERO);
      gl.depthMask(false);
      gl.depthRange(1, 1);
      gl.depthFunc(gl.LEQUAL);
      drawShadow();
      gl.depthFunc(gl.LESS);
      gl.depthRange(0, 1);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    function drawTrees(shade, part = 'all') {
      const g = treeProgram();
      if (!g) return;
      if (g.opaque === undefined && treeOpaqueAsync) {
        const op = readyProgram(treeOpaqueAsync, false);
        if (op) g.opaque = { prog: op, u: uniformLookup(op) };
        else if (treeOpaqueAsync.failed) g.opaque = false;
      }
      const { pitch: P, cm: c, colours, a, mist, farM } = meadowAt;
      // When the opaque laptop screen fills most of the frame, cull tree copses
      // whose projected 2D AABB sits completely behind the screen's inner box.
      let occ = null;
      if (!shade && screenQuad && meadowAt.device !== 'tablet' && !noLaptop) {
        const q = screenQuad;
        const x0 = Math.max(q[0], q[6]) + 4;
        const x1 = Math.min(q[2], q[4]) - 4;
        const y0 = Math.max(q[1], q[3]) + 4;
        const y1 = Math.min(q[5], q[7]) - 4;
        if (x1 > x0 && y1 > y0) occ = [x0, y0, x1, y1];
      }
      const lbCss = lbCssPad(8);
      const seen = (lo, hi) => {
        if (!boxSeen(P, c, w, h, lo, hi, lbCss)) return false;
        if (!occ) return true;
        let sx0 = Infinity, sy0 = Infinity, sx1 = -Infinity, sy1 = -Infinity;
        for (let i = 0; i < 8; i++) {
          const px = (i & 1 ? hi[0] : lo[0]) - c.x;
          const py = (i & 2 ? hi[1] : lo[1]) - c.y;
          const pz = (i & 4 ? hi[2] : lo[2]) - c.z;
          const qx = px * P.yc - pz * P.ys;
          const qz = px * P.ys + pz * P.yc;
          const zp = -py * P.sin + qz * P.cos;
          if (zp <= 1.5) return true;
          const vp = -py * P.cos - qz * P.sin;
          const sx = P.sx + (P.zoom * P.f * qx) / zp;
          const sy = P.sy + (P.zoom * P.f * vp) / zp;
          if (sx < sx0) sx0 = sx;
          if (sx > sx1) sx1 = sx;
          if (sy < sy0) sy0 = sy;
          if (sy > sy1) sy1 = sy;
        }
        return !(sx0 >= occ[0] && sx1 <= occ[2] && sy0 >= occ[1] && sy1 <= occ[3]);
      };
      const sRuns = shade ? D.treeRanges(g.shadowRuns, seen) : null;
      const wRuns = !shade && part !== 'leaves' ? D.treeRanges(g.woodRuns, seen) : null;
      const lRuns = !shade && part !== 'wood' ? D.treeRanges(g.leafRuns, seen) : null;
      if (shade ? !sRuns.length : (!wRuns?.length && !lRuns?.length)) return;
      const useOpaque = !!g.opaque && a >= 1 && (houseSeen || farM >= 1e4);
      const bindTreeUniforms = (progUse, u) => {
        gl.useProgram(progUse);
        gl.uniform4f(u('uPitch'), P.cos, P.sin, P.f, P.zoom);
        gl.uniform2f(u('uYaw'), P.yc, P.ys);
        gl.uniform4f(u('uScreen'), P.sx, P.sy, w, h);
        gl.uniform3f(u('uCam'), c.x, c.y, c.z);
        gl.uniform2f(u('uDepthAB'), ...DEPTH_AB);
        gl.uniform1f(u('uT'), windPhase / WIND.speed);
        gl.uniform1f(u('uWindA'), motion.matches || frozen ? 0 : 1);
        gl.uniform2fv(u('uSunDir'), colours.dir);
        gl.uniform1f(u('uFarM'), houseSeen ? 1e5 : farM);
        gl.uniform1f(u('uA'), a);
        gl.uniform3fv(u('uShadeC'), rgb01(colours.leafShade));
        gl.uniform3fv(u('uBark'), rgb01(colours.bark));
        gl.uniform3fv(u('uSky'), colours.sky);
        gl.uniform3fv(u('uHaze'), rgb01(mist));
        gl.uniform1i(u('uGrain'), 2);
        gl.uniform1f(u('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(recipeRef.current));
        gl.uniform1f(u('uCssPerPx'), w / fw());
        gl.uniform1f(u('uResY'), fh());
        gl.uniform3fv(u('uShadow'), rgb01(colours.shade));
        if (progUse === g.prog) {
          gl.uniform3fv(u('uLeaf'), rgb01(colours.leaf));
          gl.uniform3fv(u('uLit'), rgb01(colours.leafLit));
          gl.uniform3fv(u('uSun'), rgb01(colours.sun));
        }
      };
      if (shade) {
        bindTreeUniforms(useOpaque ? g.opaque.prog : g.prog, useOpaque ? g.opaque.u : g.u);
        // The shadows, multiplied into the ground (the blades in front of
        // it keep theirs: grassShader.js), writing no depth.
        shadeInto(() => {
          for (const [first, count] of sRuns) {
            gl.bindVertexArray(g.vaoAt(g.parts + first));
            gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 36 * 2, count);
          }
        });
      } else {
        // The wood (six-sided tubes, 14 shared vertices / 36 indices each) with
        // Early-Z opaque shader when fully faded in, then the leaves (4 verts / 6 indices).
        if (wRuns?.length) {
          bindTreeUniforms(useOpaque ? g.opaque.prog : g.prog, useOpaque ? g.opaque.u : g.u);
          for (const [first, count] of wRuns) {
            gl.bindVertexArray(g.vaoAt(first));
            gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, count);
          }
        }
        if (lRuns?.length) {
          if (useOpaque || !wRuns?.length) bindTreeUniforms(g.prog, g.u);
          for (const [first, count] of lRuns) {
            gl.bindVertexArray(g.vaoAt(g.wood + first));
            gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 36 * 2, count);
          }
        }
      }
      gl.bindVertexArray(null);
      gl.useProgram(prog);
    }

    // (0.3.6) The desk: its planks, writing their depth, or (`shade`) its
    // shadow multiplied into the ground, writing none.
    function drawDesk(shade) {
      const g = deskProgram();
      if (!g) return;
      const { pitch: P, cm: c, colours } = meadowAt;
      gl.useProgram(g.prog);
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
      gl.uniform2fv(g.u('uSunDir'), colours.dir);
      gl.uniform3fv(g.u('uWood'), rgb01(colours.wood));
      gl.uniform3fv(g.u('uSky'), colours.sky);
      gl.uniform3fv(g.u('uShadow'), rgb01(colours.shade));
      gl.uniform1i(g.u('uGrain'), 2);
      gl.uniform1f(g.u('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(recipeRef.current));
      gl.uniform1f(g.u('uCssPerPx'), w / fw());
      gl.uniform1f(g.u('uResY'), fh());
      const lid = ((meadowAt.lid ?? 0) * Math.PI) / 180;
      gl.uniform2f(g.u('uLid'), Math.cos(lid), Math.sin(lid));
      gl.uniform3fv(g.u('uGlow'), laptopLight().glow);
      gl.uniform1f(g.u('uTablet'), meadowAt.device === 'tablet' && !noLaptop ? 1 : 0);
      gl.uniform1f(g.u('uProps'), noProps ? 0 : 1);
      lampUniforms(g, true);
      if (shade) {
        gl.bindVertexArray(g.shadowVao);
        shadeInto(() => gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1));
      } else {
        gl.bindVertexArray(g.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, g.wood);
      }
      gl.bindVertexArray(null);
      gl.useProgram(prog);
    }

    // (0.3.9) The laptop's screen as a light: its mean colour as it wakes,
    // stronger by night (how dark the sky overhead is), for the laptop's
    // deck and the desk's top; and the keyboard's backlight, by night only.
    function laptopLight() {
      const { colours, lid: deg = 0 } = meadowAt;
      const t = Math.min(1, Math.max(0, (deg - 20) / 60));
      const wake = t * t * (3 - 2 * t);
      const [r, g, b] = rgb01(colours.env[0]);
      const sky = 0.299 * r + 0.587 * g + 0.114 * b;
      const night = 1 - Math.min(1, Math.max(0, (sky - 0.12) / 0.43));
      const hn = houseNight();
      const emit = [0.62 + (0.34 - 0.62) * hn, 0.49 + (0.24 - 0.49) * hn, 0.31 + (0.12 - 0.31) * hn];
      const k = wake * (0.06 + 7 * night * night);
      const lit = night * night * wake;
      return { wake, night, glow: emit.map(v => v * k), backlight: [0.85 * lit, 0.88 * lit, 0.95 * lit] };
    }

    // (0.3.11) The lamp's light: on by night (the recipe's `lamp`), its
    // bulb's colour; by night, at rest, an occasional stutter (lampShape.js
    // makeFlicker) on the frame loop's clock. Never under reduced motion,
    // `?freeze=1` or mid-switch.
    // Mid-switch it follows the sky's turn: switching to night it comes up
    // as the sky darkens, to day it fades as the light comes back.
    const flicker = makeFlicker();
    // The pose as drawn: the dragged one, unless it would stand in this
    // frame's device (a rotation can swap the laptop for the tablet). Memoized
    // per (pose, device) so 5-6 per-frame callers don't re-run 162 AABB checks.
    let lampPoseCache = { raw: null, yaw: NaN, s: NaN, y: NaN, dev: null, out: LAMP_POSE };
    function lampPoseNow() {
      const p = getLampPose();
      const dev = meadowAt?.device ?? 'laptop';
      if (lampPoseCache.dev === dev && (lampPoseCache.raw === p || (lampPoseCache.yaw === p.yaw && lampPoseCache.s === p.s && lampPoseCache.y === p.y))) {
        return lampPoseCache.out;
      }
      const out = lampClear(p, dev) ? p : LAMP_POSE;
      lampPoseCache.raw = p;
      lampPoseCache.yaw = p.yaw;
      lampPoseCache.s = p.s;
      lampPoseCache.y = p.y;
      lampPoseCache.dev = dev;
      lampPoseCache.out = out;
      return out;
    }
    // (0.4.8) The house's night: the scene's own day or night (its recipe's
    // lamp), turned with the switch, not the sky's brightness (a dusk sky
    // is half dark by day).
    function houseNight() {
      if (!orbit) return recipeRef.current.lamp ? 1 : 0;
      const t = Math.min(1, Math.max(0, orbit.e));
      const e = t * t * (3 - 2 * t);
      return orbit.next.lamp ? (orbit.prev.lamp ? 1 : e) : orbit.prev.lamp ? 1 - e : 0;
    }
    function lampLight() {
      if (noLamp) return [0, 0, 0];
      let k = recipeRef.current.lamp ? 1 : 0;
      if (orbit) {
        const smooth = (a, b, x) => {
          const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
          return t * t * (3 - 2 * t);
        };
        k = orbit.next.lamp ? (orbit.prev.lamp ? 1 : smooth(0.05, 1, orbit.e)) : orbit.prev.lamp ? 1 - smooth(0, 0.8, orbit.e) : 0;
      } else if (k && !motion.matches && !frozen) k *= flicker(skyT);
      return rgb01(LAMP.bulb).map(v => v * k * LAMP.power);
    }
    // Where the lamp's bulb is and where its shade points, for every pass
    // its light falls on; with `segs`, the arms and shade its shadow is
    // cast from (the desk).
    function lampUniforms(g, segs) {
      const pose = lampPoseNow();
      const at = lampAt(pose);
      gl.uniform3fv(g.u('uLamp'), lampLight());
      gl.uniform3fv(g.u('uLampBulb'), at.bulb);
      gl.uniform3fv(g.u('uLampAxis'), at.axis);
      if (segs) gl.uniform3fv(g.u('uLampSeg'), lampSegments(at));
    }

    // (0.3.11) The lamp on the desk, writing its depth.
    function drawLamp() {
      const g = lampProgram();
      if (!g) return;
      const pose = lampPoseNow();
      if (g.pose !== pose) {
        const { data, count } = D.lampMesh(pose);
        gl.bindBuffer(gl.ARRAY_BUFFER, g.buf);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        g.count = count;
        g.pose = pose;
      }
      const { pitch: P, cm: c, colours } = meadowAt;
      gl.useProgram(g.prog);
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
      gl.uniform2fv(g.u('uSunDir'), colours.dir);
      gl.uniform3fv(g.u('uPaint'), rgb01(LAMP.paint));
      gl.uniform3fv(g.u('uSun'), rgb01(colours.sun));
      gl.uniform3fv(g.u('uSky'), colours.sky);
      gl.uniform3fv(g.u('uEnvTop'), rgb01(colours.env[0]));
      gl.uniform3fv(g.u('uEnvLow'), rgb01(colours.env[1]));
      gl.uniform3fv(g.u('uWood'), rgb01(colours.wood));
      lampUniforms(g);
      gl.uniform1f(g.u('uNight'), laptopLight().night);
      gl.uniform1i(g.u('uGrain'), 2);
      gl.uniform1f(g.u('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(recipeRef.current));
      gl.uniform1f(g.u('uCssPerPx'), w / fw());
      gl.uniform1f(g.u('uResY'), fh());
      gl.bindVertexArray(g.vao);
      gl.drawArrays(gl.TRIANGLES, 0, g.count);
      gl.bindVertexArray(null);
      gl.useProgram(prog);
    }

    // (0.3.12) What's in the mug: 0 coffee (night), 1 tea (day, the recipe's
    // `tea`). Mid-switch it turns with the sky, as the lamp does.
    function teaNow() {
      let k = recipeRef.current.tea ? 1 : 0;
      if (orbit) {
        const t = Math.min(1, Math.max(0, (orbit.e - 0.15) / 0.7));
        const e = t * t * (3 - 2 * t);
        k = orbit.next.tea ? (orbit.prev.tea ? 1 : e) : orbit.prev.tea ? 1 - e : 0;
      }
      return k;
    }

    // (0.3.12) The things on the desk, writing their depth.
    function drawProps() {
      const g = propsProgram();
      if (!g) return;
      const { pitch: P, cm: c, colours } = meadowAt;
      gl.useProgram(g.prog);
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
      gl.uniform2fv(g.u('uSunDir'), colours.dir);
      gl.uniform3fv(g.u('uSun'), rgb01(colours.sun));
      gl.uniform3fv(g.u('uSky'), colours.sky);
      gl.uniform3fv(g.u('uEnvTop'), rgb01(colours.env[0]));
      gl.uniform3fv(g.u('uEnvLow'), rgb01(colours.env[1]));
      gl.uniform3fv(g.u('uWood'), rgb01(colours.wood));
      gl.uniform1f(g.u('uNight'), laptopLight().night);
      gl.uniform1f(g.u('uTea'), teaNow());
      const lid = ((meadowAt.lid ?? 0) * Math.PI) / 180;
      gl.uniform2f(g.u('uLid'), Math.cos(lid), Math.sin(lid));
      gl.uniform1f(g.u('uTablet'), meadowAt.device === 'tablet' && !noLaptop ? 1 : 0);
      lampUniforms(g);
      gl.uniform1i(g.u('uGrain'), 2);
      gl.uniform1f(g.u('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(recipeRef.current));
      gl.uniform1f(g.u('uCssPerPx'), w / fw());
      gl.uniform1f(g.u('uResY'), fh());
      gl.bindVertexArray(g.vao);
      gl.drawArrays(gl.TRIANGLES, 0, g.count);
      gl.bindVertexArray(null);
      gl.useProgram(prog);
    }

    // Indexed storage preserves the original drawing order and full geometry in
    // every pass, including hidden garments, reflections and shadow casters.
    // (0.4.40) With `ctx` (a camera: { P, c, fw, fh, mirror, view }), the
    // solid part only in runs that can be in its view (houseRanges), in
    // their order; a mirror's probe draws it all.
    const drawRange = (g, first, count) => {
      if (g.indexed) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
      else gl.drawArrays(gl.TRIANGLES, first, count);
    };
    let rangeKey = null;
    let rangeList = null;
    // (0.4.44) The path's visible set (housePvs.js): on the contact path, the
    // runs that can be seen from where the camera is, looking any way; null
    // off it (the desk, the /house route), with `?pvs=0`, or for another mesh.
    let pvsOk = null;
    let keepKey = null;
    let keepList = null;
    const pathKeep = g => {
      const s = meadowAt?.contact ?? 0;
      if (noPvs || !g.runs || s <= 0) return null;
      if (pvsOk === null || pvsOk.runs !== g.runs) {
        pvsOk = { runs: g.runs, ok: H.HOUSE_PVS.runs === g.runs.first.length && H.HOUSE_PVS.checksum === H.runsChecksum(g.runs) };
      }
      const ranges = pvsOk.ok && H.HOUSE_PVS[meadowAt.device];
      if (!ranges) return null;
      const i = s * H.HOUSE_PVS.steps;
      const a = Math.floor(i), b = Math.ceil(i);
      const key = `${meadowAt.device} ${a} ${b}`;
      if (key === keepKey) return keepList;
      const keep = new Uint8Array(ranges.length);
      ranges.forEach((list, r) => {
        for (let k = 0; k < list.length; k += 2) if (list[k] <= b && a <= list[k + 1]) { keep[r] = 1; break; }
      });
      keepKey = key;
      keepList = keep;
      return keep;
    };
    // (0.4.50) The same for the leaves' runs, all templates in a row (null
    // where the solid part's set isn't used).
    let leafKeepKey = null;
    let leafKeepList = null;
    let leafPvsOk = null;
    const leafKeep = g => {
      const L = H.HOUSE_PVS.leaf;
      if (!L || !g.leaves?.length || !keepKey) return null;
      if (leafPvsOk === null || leafPvsOk.leaves !== g.leaves) {
        leafPvsOk = { leaves: g.leaves, ok: L.runs === g.leaves.reduce((n, l) => n + l.runs.first.length, 0) && L.checksum === H.leafChecksum(g.leaves) };
      }
      const ranges = leafPvsOk.ok && L[meadowAt.device];
      if (!ranges) return null;
      if (leafKeepKey === keepKey) return leafKeepList;
      const [, a, b] = keepKey.split(' ').map(Number);
      const keep = new Uint8Array(ranges.length);
      ranges.forEach((list, r) => {
        for (let k = 0; k < list.length; k += 2) if (list[k] <= b && a <= list[k + 1]) { keep[r] = 1; break; }
      });
      leafKeepKey = keepKey;
      leafKeepList = keep;
      return keep;
    };
    const solidRanges = (g, ctx) => {
      if (!ctx || noHouseCull || !g.runs) return g.chunks.map(ch => [ch.offset / 4, ch.count]);
      const { P, c, fw, fh, mirror } = ctx;
      // (The same view's three passes share one list: compared by value, as
      // the camera's objects may be reused.)
      const keep = ctx.keep ?? null;
      const yPad = ctx.yPad || 0;
      const farFromHouse = Math.hypot(c.x, c.y - 4, c.z + 72) > 40;
      const skipDetail = !mirror && !ctx.view && !restFrame && !frozen && !noMotionRes && farFromHouse && motionTier >= 1 ? (motionTier >= 2 ? 2 : 1) : 0;
      const R = (mirror && mirrorRect) || [];
      const key = [P.cos, P.sin, P.yc, P.ys, P.f, P.zoom, P.sx, P.sy, c.x, c.y, c.z, fw, fh, !!mirror, keep, yPad, skipDetail, R[0], R[1], R[2], R[3]];
      if (rangeKey && rangeList.runs === g.runs && key.every((v, i) => v === rangeKey[i])) return rangeList;
      rangeKey = key;
      rangeList = H.houseRanges(g.runs, seenFor(ctx), { mirror: mirror ? POOL.at[1] : null, keep, skipDetail });
      rangeList.runs = g.runs;
      return rangeList;
    };
    // (0.4.47, 0.5.33) The solid part's ranges: single-shader passes (aoPass
    // depth, pool reflection) coalesce adjacent variant-split runs into one
    // draw call; shaded house passes switch shader variants and lazily update
    // mirror probe uniforms only for variants that actually draw.
    // (0.6.65) The small programs behind a pass's uniforms: the house's own,
    // the reflection's, or null (the whole program, the depth's, the shadow's).
    const partsFor = (g, u) => (u === g.u ? g.parts : u && u === g.mirrorU ? g.mirrorParts : null);
    const drawParts = (g, parts, ranges, back) => {
      ranges.split ??= H.splitRanges(ranges, g.split);
      const list = ranges.split;
      let cur = -1;
      for (let i = 0; i < list.length; i += 3) {
        if (list[i + 2] !== cur) {
          cur = list[i + 2];
          gl.useProgram(parts[cur].prog);
        }
        drawRange(g, list[i], list[i + 1]);
      }
      gl.useProgram(back);
    };
    const drawSolid = (g, u, ctx) => {
      const ranges = solidRanges(g, ctx);
      const parts = partsFor(g, u);
      if (parts) {
        drawParts(g, parts, ranges, parts[SPLIT_MAIN].prog);
        return;
      }
      if (u !== g.u || !g.variants) {
        let i = 0;
        while (i < ranges.length) {
          const first = ranges[i][0];
          let count = ranges[i][1];
          while (i + 1 < ranges.length && first + count === ranges[i + 1][0]) {
            count += ranges[++i][1];
          }
          drawRange(g, first, count);
          i++;
        }
        return;
      }
      const vs = g.variants;
      const probeOn = !ctx?.view && !ctx?.mirror;
      let cur = g;
      let i = 0;
      while (i < ranges.length) {
        const [first, , v = -1] = ranges[i];
        const p = (v >= 0 && vs[v]) || g;
        let count = ranges[i][1];
        while (i + 1 < ranges.length) {
          const [nf, nc, nv = -1] = ranges[i + 1];
          const np = (nv >= 0 && vs[nv]) || g;
          if (np !== p || first + count !== nf) break;
          count += nc;
          i++;
        }
        if (p !== cur) {
          gl.useProgram(p.prog);
          if (p !== g) mirrorUniforms(p, probeOn);
          cur = p;
        }
        drawRange(g, first, count);
        i++;
      }
      if (cur !== g) gl.useProgram(g.prog);
    };
    // (0.4.48, 0.5.33) The leaves: cached ranges across depth + colour passes
    // and cached per-offset VAOs so drawLeaves never rewrites VAO pointers.
    let leafRangeKey = null;
    let leafRangeList = null;
    const leafRangesFor = (g, ctx) => {
      const { P, c, fw, fh, mirror } = ctx;
      const keep = ctx.keep ?? null;
      const yPad = ctx.yPad || 0;
      const R = (mirror && mirrorRect) || [];
      const key = [P.cos, P.sin, P.yc, P.ys, P.f, P.zoom, P.sx, P.sy, c.x, c.y, c.z, fw, fh, !!mirror, keep, yPad, R[0], R[1], R[2], R[3]];
      if (leafRangeKey && leafRangeList.leaves === g.leaves && key.every((v, i) => v === leafRangeKey[i])) return leafRangeList;
      const keepAll = keep ? leafKeep(g) : null;
      const seen = seenFor(ctx);
      const mir = mirror ? POOL.at[1] : null;
      const lists = [];
      let at0 = 0;
      for (const L of g.leaves) {
        const k = keepAll && keepAll.subarray(at0, at0 + L.runs.first.length);
        at0 += L.runs.first.length;
        lists.push(H.houseRanges(L.runs, seen, { mirror: mir, keep: k }));
      }
      lists.leaves = g.leaves;
      leafRangeKey = key;
      leafRangeList = lists;
      return lists;
    };
    const drawLeaves = (g, u, ctx, leafU = null) => {
      if (!g.leaves?.length || (!u && !leafU)) return;
      const cull = ctx && !noHouseCull;
      const cached = cull ? leafRangesFor(g, ctx) : null;
      const parts = leafU ? null : partsFor(g, u);
      const main = parts ? parts[SPLIT_MAIN] : g;
      const canVar = !!parts || (!leafU && u === g.u && !!g.variants);
      let cur = null;
      let curU = leafU ?? u('uLeaf');
      if (!canVar) gl.uniform1f(curU, 1);
      for (let li = 0; li < g.leaves.length; li++) {
        const L = g.leaves[li];
        const list = cached ? cached[li] : [[0, L.count]];
        if (!list.length) continue;
        if (canVar) {
          const want = parts ? parts[L.group] : (L.variant >= 0 && g.variants[L.variant]) || g;
          if (want !== cur) {
            if (cur) gl.uniform1f(curU, 0);
            gl.useProgram(want.prog);
            cur = want;
            curU = want.u('uLeaf');
            gl.uniform1f(curU, 1);
          }
        }
        for (const [first, count] of list) {
          gl.bindVertexArray(leafVaoAt(L, first));
          gl.drawElementsInstanced(gl.TRIANGLES, L.n, gl.UNSIGNED_SHORT, 0, count);
        }
      }
      if (canVar) {
        if (cur) gl.uniform1f(curU, 0);
        if (cur && cur !== main) gl.useProgram(main.prog);
      } else {
        gl.uniform1f(curU, 0);
      }
      gl.bindVertexArray(g.vao);
    };
    function houseGeometry(g, u, part = 'solid', ctx = null) {
      gl.uniform1f(u('uMorph'), 0);
      gl.bindVertexArray(g.vao);
      const lawn = g.lawnChunk;
      const skipMovingLeaves = !restFrame && !frozen && !orbit && (!!ctx?.mirror || motionTier >= 2);
      if (part === 'all') {
        // The lawn, then the solid part: every triangle in view, in order.
        if (lawn) drawRange(g, lawn.offset / 4, lawn.count);
        drawSolid(g, u, ctx);
        if (!skipMovingLeaves) drawLeaves(g, u, ctx);
      }
      if (part === 'lawn' && lawn) {
        const lv = u === g.u && (g.parts ?? g.variants)?.[0]; // (the lawn's is the first of both)
        if (lv) gl.useProgram(lv.prog);
        drawRange(g, lawn.offset / 4, lawn.count);
        if (lv) gl.useProgram(g.prog);
      }
      if (part !== 'lawn') {
        if (part !== 'all') {
          drawSolid(g, u, ctx);
          if (!skipMovingLeaves) drawLeaves(g, u, ctx);
        }
        if (g.curtains?.count > 0) {
          gl.uniform1f(u('uMorph'), houseNight());
          gl.bindVertexArray(g.curtains.vao);
          if (g.indexed) gl.drawElements(gl.TRIANGLES, g.curtains.count, gl.UNSIGNED_INT, 0);
          else gl.drawArrays(gl.TRIANGLES, 0, g.curtains.count);
        }
      }
      gl.bindVertexArray(null);
    }

    // (0.4.18) The mirrors' probes (mirrorProbe.js, texture unit 15): made
    // when the house is first in view; each mirror's six faces drawn a face
    // a frame while it's within reach, and again as the switch relights
    // the house.
    let probes;
    let probeSet = null;
    let probeUniformData = null;
    let probing = false;
    const mirrorProbes = () => {
      if (!houseBuilt || !H) return false;
      if (probes === undefined) probes = (!noMirror && houseBuilt.house.mirrors?.length && H.makeProbes(gl, 15)) || false;
      if (probes && !probeSet) {
        probeSet = H.probeLayout(houseBuilt.house.mirrors).map(m => ({ ...m, faces: 0, night: -1 }));
        // Positions and bounds never change; only readiness changes on relighting.
        probeUniformData = Object.fromEntries(['at', 'lo', 'hi', 'c'].map(key =>
          [key, new Float32Array(probeSet.flatMap(m => m[key]))]));
        probeUniformData.ready = new Float32Array(probeSet.length);
      }
      return probes;
    };
    // (0.4.24) The person, for checking its design in place (the walk isn't
    // built): `?person=x,z,yaw[,pose]` stands it there (metres, degrees;
    // `stand`, `stride` or `pass`), lit by the house's pass. Off without it.
    const personAt = (() => {
      const q = params.get('person');
      if (!q) return null;
      const [x, z, yaw = 180, name = 'stride'] = q.split(',');
      return { x: +x || 0, z: +z || 0, yaw: ((+yaw || 0) * Math.PI) / 180, name };
    })();
    let person = null;
    const personBuffer = () => {
      if (person !== null || !personAt || !H) return person;
      const { data, count } = H.personMesh(personAt.name);
      const c = Math.cos(personAt.yaw);
      const sn = Math.sin(personAt.yaw);
      const y = moundY(personAt.x, personAt.z);
      for (let i = 0; i < data.length; i += H.HOUSE_STRIDE) {
        const [x, py, z, nx, ny, nz] = data.slice(i, i + 6);
        data.set([personAt.x + c * x + sn * z, y + py, personAt.z - sn * x + c * z, c * nx + sn * nz, ny, -sn * nx + c * nz], i);
      }
      // (0.4.57) Packed as the house is, against its own tables.
      const tables = H.vertexTables();
      const words = H.packVertices(data, H.HOUSE_STRIDE, tables);
      const b = gl.createBuffer();
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, words, gl.STATIC_DRAW);
      H.pointPacked(gl);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const vtables = H.uploadTables(gl, H.tableData(tables));
      if (house) H.bindTables(gl, house.vtables);
      return (person = { vao, buf: b, count, vtables });
    };
    // (0.5.28) Upload static probe bounds (18 floats > uniformCache MAX=16)
    // once per program and uProbeReady only when probeRev increments.
    let probeRev = 0;
    const probeBound = new WeakMap();
    function mirrorUniforms(g, on) {
      const onLoc = g.u('uProbeOn');
      if (onLoc === null) return;
      const set = probes ? probeSet : null;
      gl.uniform1f(onLoc, on && set ? 1 : 0);
      if (!set || !on) return;
      probes.bind();
      let st = probeBound.get(g.prog);
      if (!st || st.set !== set) {
        gl.uniform1i(g.u('uProbe'), 15);
        gl.uniform1i(g.u('uProbeN'), set.length);
        gl.uniform3fv(g.u('uProbeAt'), probeUniformData.at);
        gl.uniform3fv(g.u('uProbeLo'), probeUniformData.lo);
        gl.uniform3fv(g.u('uProbeHi'), probeUniformData.hi);
        gl.uniform3fv(g.u('uMirrorAt'), probeUniformData.c);
        st = { set, rev: -1 };
        probeBound.set(g.prog, st);
      }
      if (st.rev !== probeRev) {
        for (let i = 0; i < set.length; i++) probeUniformData.ready[i] = set[i].faces >= 6 || set[i].night >= 0 ? 1 : 0;
        gl.uniform1fv(g.u('uProbeReady'), probeUniformData.ready);
        st.rev = probeRev;
      }
    }
    // One face of the probe most in need of it, if any is (true: drawn).
    let backdrop = null;
    const probeBackdrop = (wait = requiredPass) => {
      if (backdrop !== null) return backdrop;
      if (noHouse || noMirror) return (backdrop = false);
      const h = startProbeBackdropAsync();
      const bp = readyProgram(h, wait);
      if (!bp) return h?.failed ? (backdrop = false) : null;

      backdrop = { prog: bp, vao: gl.createVertexArray(), u: uniformLookup(bp) };
      return backdrop;
    };
    const probeStale = m => m.faces < 6 || Math.abs(m.night - houseNight()) > 0.03;
    const probesStale = (need = null) => probeSet?.some((m, i) => (!need || need[i]) && probeStale(m));
    // The probes the house's readiness waits for (mirrorProbe.js
    // mirrorsOnPath): those of mirrors that can be seen from the contact
    // path, on either device's; the rest are drawn after, by the queue and
    // at rest. Every one on the /house route (its free camera goes anywhere),
    // with `?pvs=0`, or when the visible set doesn't match the mesh.
    let probeNeed = null;
    const probesNeeded = () => {
      if (probeNeed || !probeSet) return probeNeed;
      const runs = houseBuilt?.house.runs;
      const all = probeSet.map(() => true);
      const pvsFits = !!runs && H.HOUSE_PVS.runs === runs.first.length && H.HOUSE_PVS.checksum === H.runsChecksum(runs);
      probeNeed = onHouseRoute || noPvs || !pvsFits ? all : H.mirrorsOnPath(probeSet, runs.box, [H.HOUSE_PVS.laptop, H.HOUSE_PVS.tablet]);
      return probeNeed;
    };
    function probeStep(wait = false) {
      const pr = mirrorProbes();
      const hg = pr && houseProgram(wait);
      if (!hg) return false;
      const b = probeBackdrop(wait);
      if (b === null) return false;
      // The light's shadow map, drawn for the light as it is before any
      // face: a face drawn before it (faces come back to back, ahead of the
      // queue's `shadowNow`) showed the house unshadowed, and nothing draws
      // that face again. A no-op while the light hasn't moved.
      const sh = houseShadow(wait);
      if (sh === null) return false;
      const hl = houseLighting();
      if (sh && hl?.colours) houseShadowMap(hg, sh, hl.colours);
      const night = houseNight();
      const cm = meadowAt ? meadowAt.cm : { x: 0, y: 0, z: 0 };
      let k = -1;
      let best = Infinity;
      // (Until the house is ready, the probes its readiness waits for first.)
      const need = !houseComplete && probesStale(probesNeeded()) ? probesNeeded() : null;
      probeSet.forEach((m, i) => {
        const d = Math.hypot(m.c[0] - cm.x, m.c[1] - cm.y, m.c[2] - cm.z);
        const stale = (!need || need[i]) && (m.faces < 6 || Math.abs(m.night - night) > 0.03);
        if (stale && d < best) {
          best = d;
          k = i;
        }
      });
      if (k < 0) return false;
      const m = probeSet[k];
      if (m.faces >= 6) {
        m.faces = 0;
        m.night = -1;
        probeRev++;
      }
      const f = m.faces;
      const [yaw, pitch] = H.PROBE_FACES[f];
      const S = pr.size;
      const view = { P: { cos: Math.cos(pitch), sin: Math.sin(pitch), f: S / 2, zoom: 1, yc: Math.cos(yaw), ys: Math.sin(yaw), sx: S / 2, sy: S / 2 }, c: { x: m.at[0], y: m.at[1], z: m.at[2] }, size: S };
      const sky = hl?.colours?.env ?? [value.slice(7, 10), value.slice(10, 13)];
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.disable(gl.BLEND);
      // (0.4.26) The house, its lawn, then the outdoors where they left the
      // face empty.
      pr.face(k, f, rgb01(sky[1]), () => {
        drawHouse(false, false, view);
        drawHouse(false, true, view);
        if (!b) return;
        gl.useProgram(b.prog);
        gl.uniform2f(b.u('uYP'), yaw, pitch);
        gl.uniform3fv(b.u('uTop'), rgb01(sky[0]));
        gl.uniform3fv(b.u('uLow'), rgb01(sky[1]));
        gl.uniform3fv(b.u('uHaze'), rgb01(hl?.mist ?? sky[1]));
        gl.uniform1f(b.u('uNight'), night);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(false);
        gl.bindVertexArray(b.vao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
        gl.depthMask(true);
        gl.depthFunc(gl.LESS);
        gl.useProgram(prog);
      });
      gl.viewport(0, 0, fw(), fh());
      m.faces = f + 1;
      if (m.faces === 6) {
        m.night = night;
        probeRev++;
      }
      return true;
    }

    function syncHouseReadiness() {
      if (stopped || noHouse || !houseWarmed || houseComplete || houseFailed || !H) return;
      if (house === false) {
        houseFailed = true;
        setHouseReadiness('failed');
        if (loadingRef.current) loadingRef.current.dataset.active = 'false';
        onFail?.(new Error('house shader unavailable'));
        return;
      }
      if (!house || !houseBuilt || shadow === null || (!noGlass && glass === null) ||
          (!noMirror && !noGlass && !house.mirrorProg && !houseMirrorAsync?.failed) ||
          (!noAO && aoPass === null) || water === undefined || (!noBloom && bloom === undefined)) return;
      if (!noMirror && houseBuilt.house.mirrors?.length && (!probeSet || probesStale(probesNeeded()))) return;
      if (!housePipelinesWarmed) return;
      // Cover all submitted uploads/probe/warm-up work without gl.finish or a
      // blocking wait. A resize before initial readiness needs a fresh fence.
      const tiny = beforeHouse();
      if (!tiny && glass && (glass.size[0] !== canvas.width || glass.size[1] !== canvas.height)) {
        prepareFrameCopy(glass);
        gl.activeTexture(gl.TEXTURE0);
      }
      if (bloom) bloom.prepare(tiny ? 4 : canvas.width, tiny ? 4 : canvas.height);
      const completion = houseCompletion.poll(`${canvas.width}x${canvas.height}`);
      if (completion === 'pending') return;
      if (completion === 'failed') {
        houseFailed = true;
        setHouseReadiness('failed');
        if (loadingRef.current) loadingRef.current.dataset.active = 'false';
        onFail?.(new Error('house GPU preparation unavailable'));
        return;
      }
      houseComplete = true;
      setHouseReadiness('ready');
      if (canvas.parentElement) canvas.parentElement.dataset.houseReady = 'true';
      if (loadingRef.current) loadingRef.current.dataset.active = 'false';
    }

    // (0.4.2, 0.4.37) The sun's shadow map of the house, redrawn when the light
    // moves (houseShadow.js), retaining every solid shadow caster at full detail.
    function houseShadowMap(g, sh, colours) {
      if (!g || !sh || !colours) return;
      sh.map.render(m => {
        gl.useProgram(sh.prog);
        gl.uniformMatrix4fv(sh.u, false, m);
        gl.bindVertexArray(g.vao);
        for (let i = 0; i < g.chunks.length; i++) {
          const ch = g.chunks[i];
          if (ch.count > 0) {
            if (g.indexed) gl.drawElements(gl.TRIANGLES, ch.count, gl.UNSIGNED_INT, ch.offset);
            else gl.drawArrays(gl.TRIANGLES, ch.offset / 4, ch.count);
          }
        }
        drawLeaves(g, null, null, sh.leaf);
      }, H.lightDir(colours.dir));
      gl.viewport(0, 0, fw(), fh());
      sh.map.bind();
    }

    // (0.4.0) The house and its pool, writing their depth. (0.4.12) Or,
    // `lawn`, only the hill's lawn: after the grass and the ground (the
    // blades stand over it), and the meadow's paint goes on over it as over
    // the ground (meadowShader.js writes the hill's depth).
    // (0.4.18) `view`: drawn for a mirror's probe instead, from its camera
    // ({ P, c, size }: no shadow map redrawn, no occlusion, no grain).
    function drawHouse(mirror = false, lawn = false, view = null, who = false, under = false) {
      const g = houseProgram();
      if (!g) return;
      const hl = meadowAt?.colours ? meadowAt : houseLighting();
      const sky = hl?.colours?.env ?? [value.slice(7, 10), value.slice(10, 13)];
      const colours = hl?.colours ?? {
        dir: [0.35, 0.9],
        sky: rgb01(sky[0]),
        sun: [255, 255, 255],
        env: [sky[0], sky[1]],
        far: sky[1],
        ground: sky[1],
      };
      const P = view ? view.P : meadowAt?.pitch;
      const c = view ? view.c : meadowAt?.cm;
      if (!P || !c) return;
      const [vw, vh] = view ? [view.size, view.size] : [w, h];
      // (0.4.2) The sun's shadow map, redrawn when the light moves.
      const sh = houseShadow();
      if (sh && !mirror && !lawn && !view && !under) {
        houseShadowMap(g, sh, colours);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frameTarget());
      }
      // (0.5.28) Dedicated HS_MIRROR program for pool reflection keeps main
      // solid house shaders & variants free of the mirror clip discard.
      if (mirror && !houseMirrorReady(g, requiredPass)) return;
      // (M7) Pack HouseFrame UBO once for the house + all 5 shader variants.
      // On stationary `stillWorldHit` underwater caustics ticks, skip re-packing
      // and all 5 `rgb01()` allocations when camera/lighting inputs are unchanged.
      const ubo = g.uboData;
      const uboBuf = mirror && g.mirrorUbo ? g.mirrorUbo : g.ubo;
      const causticsFlag = causticsReady && poolSeen && !mirror ? 1 : 0;
      const aoFlag = aoReady && !mirror && !view ? 1 : 0;
      const uboFastHit = under && stillWorldHit && !mirror && !view && !who && g.uboHasData
        && g.uboStillKey === stillWorldKey && g.uboStillCaustics === causticsFlag && g.uboStillAo === aoFlag;
      gl.bindBufferBase(gl.UNIFORM_BUFFER, H.HOUSE_FRAME_BINDING, uboBuf);
      if (!uboFastHit) {
        const night = houseNight();
        const ss = (a, b, x) => {
          const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
          return t * t * (3 - 2 * t);
        };
        const uSun = rgb01(colours.sun);
        const uEnvTop = rgb01(colours.env[0]);
        const uEnvLow = rgb01(colours.env[1]);
        const uFar = rgb01(colours.far);
        const uGround = rgb01(colours.ground);
        ubo[0] = P.cos; ubo[1] = P.sin; ubo[2] = P.f; ubo[3] = P.zoom;
        ubo[4] = P.sx; ubo[5] = P.sy; ubo[6] = vw; ubo[7] = vh;
        ubo[8] = P.yc; ubo[9] = P.ys; ubo[10] = DEPTH_AB[0]; ubo[11] = DEPTH_AB[1];
        ubo[12] = c.x; ubo[13] = c.y; ubo[14] = c.z; ubo[15] = night;
        ubo[16] = ss(0, 0.55, night); ubo[17] = ss(0.2, 0.8, night); ubo[18] = ss(0.45, 1.0, night); ubo[19] = 0;
        ubo[20] = uSun[0]; ubo[21] = uSun[1]; ubo[22] = uSun[2]; ubo[23] = g.lightmap ? 1 : 0;
        ubo[24] = colours.sky[0]; ubo[25] = colours.sky[1]; ubo[26] = colours.sky[2]; ubo[27] = sh ? 1 : 0;
        ubo[28] = uEnvTop[0]; ubo[29] = uEnvTop[1]; ubo[30] = uEnvTop[2]; ubo[31] = causticsFlag;
        ubo[32] = uEnvLow[0]; ubo[33] = uEnvLow[1]; ubo[34] = uEnvLow[2]; ubo[35] = aoFlag;
        ubo[36] = uFar[0]; ubo[37] = uFar[1]; ubo[38] = uFar[2]; ubo[39] = noGrain || grainOut || view ? 0 : grainOpacity(recipeRef.current);
        ubo[40] = uFar[0]; ubo[41] = uFar[1]; ubo[42] = uFar[2]; ubo[43] = w / fw();
        ubo[44] = uGround[0]; ubo[45] = uGround[1]; ubo[46] = uGround[2]; ubo[47] = fh();
        ubo[48] = uEnvLow[0]; ubo[49] = uEnvLow[1]; ubo[50] = uEnvLow[2]; ubo[51] = 0;
        ubo[52] = colours.dir[0]; ubo[53] = colours.dir[1]; ubo[54] = GRASS_HAZE[0]; ubo[55] = GRASS_HAZE[1];
        ubo[56] = mirror ? 1 : 0; ubo[57] = POOL.at[1]; ubo[58] = aoPass?.size?.[0] ?? fw(); ubo[59] = aoPass?.size?.[1] ?? fh();
        ubo.set(sh ? sh.map.matrix : IDENTITY, 60);
        // Orphan the UBO only when its bytes changed; mirror uses its own buffer
        // so pool reflection and main house don't stall the same UBO twice/frame.
        const prevUbo = mirror && g.mirrorUbo ? g.mirrorUboUploaded : g.uboUploaded;
        let uboChanged = mirror && g.mirrorUbo ? !g.mirrorUboHasData : !g.uboHasData;
        if (!uboChanged) {
          for (let i = 0; i < ubo.length; i++) {
            if (ubo[i] !== prevUbo[i]) { uboChanged = true; break; }
          }
        }
        if (uboChanged) {
          gl.bufferData(gl.UNIFORM_BUFFER, ubo, gl.STREAM_DRAW);
          prevUbo.set(ubo);
          if (mirror && g.mirrorUbo) g.mirrorUboHasData = true;
          else g.uboHasData = true;
        }
        if (!(mirror && g.mirrorUbo)) {
          g.uboStillKey = !mirror && !view && !who && stillWorldKey ? stillWorldKey : null;
          g.uboStillCaustics = causticsFlag;
          g.uboStillAo = aoFlag;
        }
      }
      // TEXTURE16 (lightTex) & TEXTURE17 (lightmap) are bound permanently on
      // houseProgram() init and never reassigned by any other pass.
      const activeProg = mirror ? g.mirrorProg : g.prog;
      const activeU = mirror ? g.mirrorU : g.u;
      gl.useProgram(activeProg);
      if (!lawn && !under) {
        const parts = partsFor(g, activeU);
        if (parts) {
          for (const v of parts) {
            if (v.u('uProbeOn') === null) continue;
            gl.useProgram(v.prog);
            mirrorUniforms(v, !view && !mirror);
          }
          gl.useProgram(activeProg);
        } else mirrorUniforms({ prog: activeProg, u: activeU }, !view && !mirror);
      }
      const ctx = { mirror, view, P, c, fw: vw, fh: vh, keep: mirror || view ? null : pathKeep(g), yPad: mirror || view ? 0 : lbCssPad(24) };
      if (under) {
        // Draw ONLY the ~92 underwater pool-tile triangles with a dedicated
        // single-material tile variant inside a tight pool-basin scissor.
        const r = poolRect(0, 2);
        if (r) {
          const kx = fw() / w;
          const ky = fh() / h;
          const x0 = Math.floor(r[0] * kx);
          const y0 = Math.floor((h - r[3]) * ky);
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(x0, y0, Math.ceil(r[2] * kx) - x0, Math.ceil((h - r[1]) * ky) - y0);
          gl.depthFunc(gl.LEQUAL);
          if (!noEarlyZ) gl.depthMask(false);
          if (!noPoolRuns && g.underVao && g.underCount > 0) {
            if (useVariants && g.tileProg === null && H) {
              if (!g.tileAsync) g.tileAsync = startProgram('house-tile', H.HOUSE_VERTEX, H.houseVariant(houseFragment(), [HOUSE_PART.tile]));
              const tp = readyProgram(g.tileAsync, false);
              if (tp) {
                g.bindProg(tp);
                g.tileProg = { prog: tp, u: uniformLookup(tp) };
              } else if (g.tileAsync?.failed) {
                g.tileProg = false;
              }
            }
            const tp = g.tileProg || g.parts?.[SPLIT_OF[HOUSE_PART.tile]] || g;
            if (tp !== g) gl.useProgram(tp.prog);
            gl.uniform1f(tp.u('uMorph'), 0);
            gl.bindVertexArray(g.underVao);
            gl.drawElements(gl.TRIANGLES, g.underCount, gl.UNSIGNED_INT, 0);
            if (tp !== g) gl.useProgram(g.prog);
            gl.bindVertexArray(null);
          } else if (!noPoolRuns && g.poolRuns) {
            gl.uniform1f(g.u('uMorph'), 0);
            gl.bindVertexArray(g.vao);
            const vs = g.variants;
            let cur = g;
            if (g.parts) drawParts(g, g.parts, g.poolRuns, g.prog);
            else for (const [first, count, v = -1] of g.poolRuns) {
              const p = (vs && v >= 0 && vs[v]) || g;
              if (p !== cur) {
                gl.useProgram(p.prog);
                cur = p;
              }
              drawRange(g, first, count);
            }
            if (cur !== g) gl.useProgram(g.prog);
            gl.bindVertexArray(null);
          } else {
            houseGeometry(g, g.u, 'solid', ctx);
          }
          gl.depthMask(true);
          gl.depthFunc(gl.LESS);
          gl.disable(gl.SCISSOR_TEST);
        }
      } else if (who) {
        const pb = personBuffer();
        ubo[35] = 0;
        gl.bindBufferBase(gl.UNIFORM_BUFFER, H.HOUSE_FRAME_BINDING, g.ubo);
        gl.bufferData(gl.UNIFORM_BUFFER, ubo, gl.STREAM_DRAW);
        g.uboHasData = false;
        g.uboStillKey = null;
        gl.uniform1f(g.u('uMorph'), 0);
        H.bindTables(gl, pb.vtables);
        gl.bindVertexArray(pb.vao);
        gl.drawArrays(gl.TRIANGLES, 0, pb.count);
        gl.bindVertexArray(null);
        H.bindTables(gl, g.vtables);
      } else if (lawn) {
        houseGeometry(g, g.u, 'lawn', ctx);
      } else if (!mirror && !view && aoReady) {
        // (0.4.2) Its depth first, colour off (the depth pass's program,
        // which shades nothing), then each pixel shaded once.
        const a = aoPass;
        if (!houseDepthIn) {
          const sp = a.solidProg || a.prog;
          const su = a.solidProg ? a.su : a.u;
          gl.useProgram(sp);
          gl.uniform4f(su('uPitch'), P.cos, P.sin, P.f, P.zoom);
          gl.uniform2f(su('uYaw'), P.yc, P.ys);
          gl.uniform4f(su('uScreen'), P.sx, P.sy, vw, vh);
          gl.uniform3f(su('uCam'), c.x, c.y, c.z);
          gl.uniform2f(su('uDepthAB'), ...DEPTH_AB);
          gl.uniformMatrix4fv(su('uLightVP'), false, IDENTITY);
          gl.uniform2f(su('uMirror'), 0, 0);
          gl.colorMask(false, false, false, false);
          houseGeometry(g, su, 'solid', ctx);
          gl.colorMask(true, true, true, true);
        }
        gl.useProgram(g.prog);
        gl.depthFunc(gl.LEQUAL);
        // (0.4.40) The depth is already there, exactly: written again, the
        // shader's discard costs phone GPUs their early test, so hidden
        // pixels were shaded in full and then covered.
        if (!noEarlyZ) gl.depthMask(false);
        houseGeometry(g, g.u, 'solid', ctx);
        gl.depthMask(true);
        gl.depthFunc(gl.LESS);
      } else houseGeometry(g, activeU, 'solid', ctx);
      gl.useProgram(prog);
    }

    // (0.4.2) The glass and the water, last, over copies of the frame: the
    // windows and the water, then the terrace's glass in front of them.
    function drawPoolReflection() {
      if (!poolSeen || noMirror || !glassProgram()) return false;
      mirrorRect = noHouseCull ? null : poolRect();
      if (!noHouseCull && !mirrorRect) return false;
      // (0.6.22) Skip pool reflection if the entire pool rect sits behind active
      // letterbox bars while scrolling, and clamp the rect to the visible band.
      if (mirrorRect && lbShare > 0) {
        const lbCss = lbInset(h, Math.ceil((lbPadPx * h) / Math.max(fh(), 1)));
        if (mirrorRect[3] <= lbCss || mirrorRect[1] >= h - lbCss) {
          mirrorRect = null;
          return false;
        }
        if (lbCss > 0) {
          mirrorRect = [mirrorRect[0], Math.max(mirrorRect[1], lbCss), mirrorRect[2], Math.min(mirrorRect[3], h - lbCss)];
        }
      }
      const hg = houseProgram(false);
      if (hg && !noHouseCull && hg.runs) {
        const mCtx = { mirror: true, P: meadowAt.pitch, c: meadowAt.cm, fw: w, fh: h, keep: null };
        const sEmpty = solidRanges(hg, mCtx).length === 0;
        const lEmpty = !hg.leaves?.length || leafRangesFor(hg, mCtx).every(l => l.length === 0);
        if (sEmpty && lEmpty && !(hg.curtains?.count > 0)) {
          mirrorRect = null;
          return false;
        }
      }
      const rt = reflectTarget();
      if (!rt) {
        mirrorRect = null;
        return false;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo);
      // (0.5.17) At the frame's scale, in the target's corner.
      const rw = frameScale < 1 ? Math.max(1, Math.ceil(rt.size[0] * frameScale)) : rt.size[0];
      const rh = frameScale < 1 ? Math.max(1, Math.ceil(rt.size[1] * frameScale)) : rt.size[1];
      reflectUV = [rw / rt.size[0], rh / rt.size[1]];
      gl.viewport(0, 0, rw, rh);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.depthFunc(gl.LESS);
      if (mirrorRect) {
        const sx0 = Math.max(0, Math.floor((mirrorRect[0] / w) * rw));
        const sy0 = Math.max(0, Math.floor(((h - mirrorRect[3]) / h) * rh));
        const sx1 = Math.min(rw, Math.ceil((mirrorRect[2] / w) * rw));
        const sy1 = Math.min(rh, Math.ceil(((h - mirrorRect[1]) / h) * rh));
        if (sx1 > sx0 && sy1 > sy0) {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(sx0, sy0, sx1 - sx0, sy1 - sy0);
        }
      }
      timed('pool-reflection', () => drawHouse(true));
      gl.disable(gl.SCISSOR_TEST);
      mirrorRect = null;
      drop(gl.DEPTH_ATTACHMENT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, fw(), fh());
      gl.activeTexture(gl.TEXTURE12);
      gl.bindTexture(gl.TEXTURE_2D, rt.tex);
      gl.activeTexture(gl.TEXTURE0);
      return true;
    }

    function drawGlass(mirrored = false) {
      const g = glassProgram();
      if (!g) return;
      const { pitch: P, cm: c, colours } = meadowAt;
      const { windows, rails, windowsBox, railsBox, waterCount } = g.mesh;
      const lbCss = lbCssPad(8);
      const winSeen = boxSeen(P, c, w, h, windowsBox[0], windowsBox[1], lbCss);
      const railSeen = boxSeen(P, c, w, h, railsBox[0], railsBox[1], lbCss);
      const waterVis = poolSeen && (lbCss <= 0 || boxSeen(P, c, w, h, POOL_BOX[0], POOL_BOX[1], lbCss));
      if (!winSeen && !waterVis && !railSeen) return;
      const copyBoxes = [];
      if (winSeen) copyBoxes.push(windowsBox);
      if (waterVis) copyBoxes.push(POOL_BOX);
      if (railSeen) copyBoxes.push(railsBox);
      let copyRect = boxesRectPx(copyBoxes, 28);
      if (copyRect && lbShare > 0) {
        const lbY = lbInset(fh(), lbPadPx + Math.ceil((28 * fh()) / Math.max(h, 1)));
        if (lbY > 0) {
          const y0 = Math.max(copyRect[1], lbY);
          const y1 = Math.min(copyRect[1] + copyRect[3], fh() - lbY);
          copyRect = y1 > y0 ? [copyRect[0], y0, copyRect[2], y1 - y0] : null;
        }
      }
      if (!copyRect) return;
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      copyFrame(g, false, copyRect);
      const night = houseNight();
      const fuvX = fw() / (glass?.size?.[0] || fw());
      const fuvY = fh() / (glass?.size?.[1] || fh());
      const bindShared = u => {
        gl.uniform4f(u('uPitch'), P.cos, P.sin, P.f, P.zoom);
        gl.uniform2f(u('uYaw'), P.yc, P.ys);
        gl.uniform4f(u('uScreen'), P.sx, P.sy, w, h);
        gl.uniform3f(u('uCam'), c.x, c.y, c.z);
        gl.uniform2f(u('uDepthAB'), ...DEPTH_AB);
        gl.uniform2fv(u('uSunDir'), colours.dir);
        gl.uniform3fv(u('uSun'), rgb01(colours.sun));
        gl.uniform3fv(u('uEnvTop'), rgb01(colours.env[0]));
        gl.uniform3fv(u('uEnvLow'), rgb01(colours.env[1]));
        gl.uniform3fv(u('uWood'), rgb01(colours.far));
        gl.uniform1f(u('uNight'), night);
        gl.uniform1i(u('uScene'), 11);
        gl.uniform2f(u('uFrameUV'), fuvX, fuvY);
        gl.uniform3fv(u('uSky'), colours.sky);
      };
      // (0.5.28) Dedicated pane shader (windows first, then water, then terrace rails).
      if (winSeen) {
        gl.useProgram(g.prog);
        bindShared(g.u);
        gl.bindVertexArray(g.vao);
        gl.drawArrays(gl.TRIANGLES, windows[0], windows[1]);
      }
      if (waterVis) {
        const sim = waterSim();
        const useSlope = causticsReady && !!sim?.bindSlope?.();
        if (!useSlope) sim?.bind();
        gl.useProgram(g.waterProg);
        bindShared(g.wu);
        gl.uniform1i(g.wu('uWater'), 8);
        gl.uniform1f(g.wu('uWaterOn'), sim ? 1 : 0);
        gl.uniform1f(g.wu('uSlopeOn'), useSlope ? 1 : 0);
        gl.uniform1f(g.wu('uWaterT'), skyT);
        gl.uniform1i(g.wu('uReflect'), 12);
        gl.uniform2f(g.wu('uReflectUV'), reflectUV[0], reflectUV[1]);
        gl.uniform1f(g.wu('uReflectOn'), mirrored ? 1 : 0);
        gl.bindVertexArray(g.waterVao);
        gl.drawElements(gl.TRIANGLES, waterCount, gl.UNSIGNED_SHORT, 0);
      }
      if (railSeen) {
        gl.useProgram(g.prog);
        if (!winSeen) bindShared(g.u);
        gl.bindVertexArray(g.vao);
        gl.drawArrays(gl.TRIANGLES, rails[0], rails[1]);
      }
      gl.bindVertexArray(null);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
      gl.useProgram(prog);
    }

    // (0.3.12) The steam off the mug, over everything drawn, behind what
    // stands in front of it (depth tested, writing none). Its clock is the
    // closing sky's (still under reduced motion and `?freeze=1`).
    function drawSteam() {
      const g = steamProgram();
      if (!g) return;
      const { pitch: P, cm: c, colours } = meadowAt;
      gl.useProgram(g.prog);
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
      gl.uniform1f(g.u('uT'), skyT);
      gl.uniform1f(g.u('uSteam'), 1);
      gl.uniform3fv(g.u('uSun'), rgb01(colours.sun));
      gl.uniform3fv(g.u('uEnvTop'), rgb01(colours.env[0]));
      gl.uniform3fv(g.u('uEnvLow'), rgb01(colours.env[1]));
      gl.uniform3fv(g.u('uLamp'), lampLight());
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(g.vao);
      gl.drawArrays(gl.TRIANGLES, 0, D.STEAM_WISPS * 6);
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
      gl.useProgram(prog);
    }

    // (0.6.1) The live OS wallpaper & glass rendered directly inside the
    // scene's single WebGL2 context onto TEXTURE9, so laptopShader.js and
    // tabletShader.js sample it behind real 3D cover glass, depth & grain.
    let screenWp = null;
    let screenGlass = null;
    let screenOut = null;
    let screenElapsed = 0;
    let screenRate = 1; // eases to 0 under the OS's Reduce Motion (0.6.3)
    let screenLastAt = 0;
    const screenPtr = [0, 0];
    const screenPaneList = [];
    // What the pane list was read for (0.6.20).
    const screenPaneKey = { el: null, ui: -1, dpr: 0 };
    const screenPanePool = Array.from({ length: 24 }, () => ({ x: 0, y: 0, w: 0, h: 0, radius: 0, amt: 0, shadow: 0, refract: 1, frost: 0, tint: 0, body: 0 }));
    let screenPendingDt = 0;
    let screenReady = false;
    // (0.6.3) Unit 9 must always hold a float texture for the laptop's and
    // tablet's `uScreenTex`: with the screen not drawn (the lid shut, the
    // OS not yet up) another pass's integer texture could sit there, and
    // the draw failed whole ("Mismatch between texture format and sampler
    // type"): the closed laptop vanished from the top view.
    let screenBlank = null;
    const bindScreenUnit = () => {
      gl.activeTexture(gl.TEXTURE9);
      if (screenReady && screenOut) {
        gl.bindTexture(gl.TEXTURE_2D, screenOut.tex);
        return;
      }
      if (!screenBlank) {
        screenBlank = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, screenBlank);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      } else gl.bindTexture(gl.TEXTURE_2D, screenBlank);
    };
    // (0.6.6) Unit 9 is also the house's sun shadow (`uShadow`, makeShadow(gl,
    // 9)), bound only when the map is drawn: with the screen left there, a
    // frame with the desk and the house both in it failed the house's draws
    // ("Mismatch between texture format and sampler type"), from 0.6.1 on.
    // Each use of unit 9 for the screen puts the shadow back after it.
    const restoreShadowUnit = () => {
      if (shadow?.map) shadow.map.bind();
      else gl.activeTexture(gl.TEXTURE0);
    };
    let screenFading = false;
    let screenBusyAt = -Infinity;
    // The wallpaper's light still easing after the pointer (drawDeviceScreen).
    const screenPtrMoving = () => {
      if (!screenReady || screenUi < 0.001 || motion.matches || frozen || meadowAt?.device === 'tablet' || wallpaperCalm() || isOsDragging()) return false;
      const p = getScreenPointer();
      return p[0] !== screenPtr[0] || p[1] !== screenPtr[1];
    };
    let screenGlassDirty = false;
    let screenGlassLiveDirty = false;
    // (0.6.85) The panes' boxes to be read again: 1 once the camera rests
    // (read while it moved), 2 on the next draw (one couldn't be read).
    // Coming back from the house the first read fell on the glide's first
    // frame, the device far off and steep, and failed for every window; with
    // nothing changing after it, they stood with no body, the wallpaper
    // showing through, until something else moved.
    let screenPaneLate = 0;
    let screenLayoutReads = 0;
    let screenWpDraws = 0;
    let screenFailed = false;
    // (0.6.6) What the screen's texture was last drawn from: an unchanged
    // frame (Reduce Motion, ?freeze=1, the clock stopped, the panes still)
    // keeps it, with no wallpaper, glass or mipmaps.
    const screenLast = { t: NaN, night: NaN, px: NaN, py: NaN, w: 0, h: 0, glass: false, n: -1, panes: new Float64Array(24 * 11) };
    // Separate wallpaper state so glass-only updates (screenUi fade, hover,
    // Control Centre) reuse screenGlass.target without re-running 4× MSAA HDR
    // ribbons, bloom, tonemap, or glass mipmaps.
    const screenWpLast = { t: NaN, night: NaN, px: NaN, py: NaN, w: 0, h: 0, inGlass: false };
    let screenDrawnAt = 0;
    let screenWpDrawnAt = 0;
    // (0.6.53) The screen's seven programs linked in idle slots, paced like
    // every other pass, then its wallpaper and glass built from them, so its
    // first wake mid-glide compiles nothing.
    let screenPre = null;
    // (0.6.58) The screen's six small programs started with the device's own
    // (kickDeskCompiles): last in line, behind the steam's and the birds',
    // a visitor who glided on soon after the landing reached the screen
    // before they'd linked, and the Duo's unfold stayed black (Pixel 10).
    function startScreenCompiles() {
      if (screenWp || screenFailed || noLaptop || !D) return true;
      screenPre ||= {};
      for (const [name, vs, fs] of [...D.WALLPAPER_PROGRAMS, ...D.GLASS_PROGRAMS]) {
        if (screenPre[name]) continue;
        if (!canStartCompile()) return false;
        const h = startPassProgram(gl, name, vs, fs, null, name === 'wallpaper-ribbon' ? 'aUV' : 'aPos');
        asyncPrograms.add(h);
        screenPre[name] = h;
      }
      return true;
    }
    function prepareDeviceScreen() {
      if (screenWp || screenFailed || noLaptop) return 'done';
      if (!loadDeskSub()) return 'pending';
      if (!startScreenCompiles()) return 'pending';
      for (const h of Object.values(screenPre)) {
        if (h.failed) return 'done'; // the first wake compiles it and reports the error
        if (!h.ready && readyProgram(h, false) === null) return 'pending';
      }
      if (intro) return 'pending'; // its warm draw: not during the tilt
      try {
        screenWp = D.createWallpaper(gl, !noInvalidate, screenPre);
        screenGlass = D.createGlass(gl, !noInvalidate, screenPre['os-glass']);
        // One draw into a scrap target at rest: a linked program still
        // builds its pipeline on first use (Metal), 190 ms on the iPhone 16
        // as the screen woke mid-glide. Its targets freed after.
        const fb = gl.createFramebuffer();
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 64, 64);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        screenWp.resize(64, 64);
        screenWp.draw(0, 0, fb, 64, 64);
        // (0.6.57) The glass's too, as the screen draws it (the wallpaper
        // into its mipmapped target, a pane through it): first used as the
        // OS faded in on the first glide to the screen, it cost a frame of
        // up to 430 ms there on phones; the second glide had none.
        screenWp.draw(0, 0, screenGlass.target(64, 64), 64, 64);
        screenGlass.draw([{ x: 8, y: 8, w: 48, h: 48, radius: 12, amt: 1, shadow: 1, refract: 1, frost: 1, tint: 1, body: 1 }], 0, 1, fb, true);
        // And small panes (a menu bar, a dock): the wallpaper copied by a
        // blit, the glass drawn in scissored boxes, as at full size.
        screenGlass.draw([{ x: 4, y: 4, w: 8, h: 8, radius: 4, amt: 1, shadow: 0, refract: 1, frost: 1, tint: 1, body: 1 }], 0, 1, fb, false);
        screenGlass.release();
        screenWp.release();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(fb);
        gl.deleteTexture(tex);
      } catch {
        screenWp?.dispose();
        screenWp = null;
        screenGlass = null;
      }
      return 'done';
    }
    // The screen's texture size, from the canvas's.
    function deviceScreenSize(isTablet) {
      const sw = isTablet
        ? Math.max(1, Math.round((Math.min(1280, Math.max(640, Math.round(canvas.height * 0.65))) * TABLET.screen.w) / TABLET.screen.h))
        : Math.min(1512, Math.max(768, Math.round(canvas.width * 0.65)));
      const sh = isTablet
        ? Math.min(1280, Math.max(640, Math.round(canvas.height * 0.65)))
        : Math.max(1, Math.round((sw * LAPTOP.screen.h) / LAPTOP.screen.w));
      return [sw, sh];
    }
    // (0.6.11) Redraws of its texture (not the unchanged frames), for the harnesses.
    let screenRedraws = 0;
    // (0.6.6) The screen's targets (~60–75 MB with the wallpaper's 4× MSAA)
    // freed once the desk has been out of view a moment (the house, the pool
    // and the opening never show them); remade when it's back.
    function releaseDeviceScreen() {
      if (screenOut) {
        gl.deleteFramebuffer(screenOut.fb);
        gl.deleteTexture(screenOut.tex);
        screenOut = null;
      }
      screenWp?.release();
      screenGlass?.release();
      screenReady = false;
      screenFading = false;
      screenLast.w = 0;
      screenWpLast.w = 0;
      screenWpLast.inGlass = false;
      screenWpDrawnAt = 0;
    }
    function disposeDeviceScreen() {
      if (screenOut) {
        gl.deleteFramebuffer(screenOut.fb);
        gl.deleteTexture(screenOut.tex);
        screenOut = null;
      }
      if (screenBlank) gl.deleteTexture(screenBlank);
      screenBlank = null;
      screenGlass?.dispose();
      screenWp?.dispose();
      screenGlass = null;
      screenWp = null;
      screenReady = false;
      screenFading = false;
      screenWpLast.w = 0;
      screenWpLast.inGlass = false;
      screenWpDrawnAt = 0;
    }
    function drawDeviceScreen(nowMs) {
      if (screenFailed || !meadowAt) return false;
      // (0.6.30) The Duo's outer screen shows the wallpaper while it's shut,
      // so on portrait frames the picture is drawn from the top view on.
      const wake = meadowAt.device === 'tablet' ? 1 : laptopLight().wake;
      if (wake <= 0) {
        screenReady = false;
        screenFading = false;
        return false;
      }
      if (!screenWp) {
        if (!loadDeskSub()) return false;
        // (0.6.53) Not built mid-glide: its seven programs linked there cost
        // the first glide 100–700 ms on phones that hadn't prepared them
        // yet (prepareDeviceScreen). The screen stays off (black, as before
        // it's ready) and comes on once the camera settles; the owner's
        // call: the screen may wake late, never an object go missing.
        if (camMoving()) {
          dirty = true;
          return false;
        }
        try {
          screenWp = D.createWallpaper(gl, !noInvalidate);
          screenGlass = D.createGlass(gl, !noInvalidate);
        } catch (e) {
          screenFailed = true;
          if (Array.isArray(window.__errors)) window.__errors.push(`[screen] ${e.message}`);
          return false;
        }
      }
      const isTablet = meadowAt.device === 'tablet';
      const [sw, sh] = deviceScreenSize(isTablet);
      if (!screenOut || screenOut.w !== sw || screenOut.h !== sh) {
        if (screenOut) {
          gl.deleteFramebuffer(screenOut.fb);
          gl.deleteTexture(screenOut.tex);
        }
        const levels = Math.min(1 + Math.floor(Math.log2(Math.max(sw, sh))), 7);
        gl.activeTexture(gl.TEXTURE9);
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, sw, sh);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxAniso));
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.activeTexture(gl.TEXTURE0);
        screenOut = { fb, tex, w: sw, h: sh };
        screenWp.resize(sw, sh);
      }
      // (0.6.57) The glass's own target at this size, at rest (glassShader.js prime).
      if (!camMoving()) screenGlass?.prime(sw, sh);
      const dt = screenLastAt ? Math.min((nowMs - screenLastAt) / 1000, 0.1) : 0;
      screenLastAt = nowMs;
      const instant = motion.matches || frozen;
      const calm = wallpaperCalm();
      const wantRate = instant || calm ? 0 : 1;
      screenRate = instant ? wantRate : screenRate + (wantRate - screenRate) * (1 - Math.exp(-dt * 2.4));
      if (Math.abs(wantRate - screenRate) < 0.001) screenRate = wantRate;
      const pt = calm ? VEC2_ZERO : getScreenPointer();
      const draggingOs = isOsDragging();
      const ptrAlpha = instant ? 1 : 1 - Math.exp(-dt * 3.2);
      const tx = isTablet ? 0 : draggingOs ? screenPtr[0] : pt[0];
      const ty = isTablet ? 0 : draggingOs ? screenPtr[1] : pt[1];
      screenPtr[0] += (tx - screenPtr[0]) * ptrAlpha;
      screenPtr[1] += (ty - screenPtr[1]) * ptrAlpha;
      if (Math.abs(tx - screenPtr[0]) < SCREEN_PTR_STEP) screenPtr[0] = tx;
      if (Math.abs(ty - screenPtr[1]) < SCREEN_PTR_STEP) screenPtr[1] = ty;
      const ptrStill = screenPtr[0] === tx && screenPtr[1] === ty;

      const liveCss = glassLive(performance.now());
      let moving = liveCss;
      // (0.6.30) The Duo's OS has the laptop's glass too (DuoScreen.jsx).
      const embedEl = screenUi > 0.001 ? getEmbedScreenEl() : null;
      const screenDpr = sw / (isTablet ? getDuoLayWidth() : getLaptopLayWidth());
      // (0.6.20) Nothing changed since the last draw (no kick, no pane or
      // tint easing, the same screen at the same size): reuse the panes
      // as they were. Reading them forces a layout of the whole OS, which
      // at rest on the laptop ran every draw.
      const layoutKeyChanged = embedEl !== screenPaneKey.el || screenDpr !== screenPaneKey.dpr;
      const sameKey = !layoutKeyChanged && screenUi === screenPaneKey.ui;
      const readAgain = screenPaneLate === 2 || (screenPaneLate === 1 && !camMoving());
      const sameScreen = !readAgain && !screenGlassDirty && !screenGlassLiveDirty && !screenFading && !moving && sameKey;
      screenPaneKey.el = embedEl;
      screenPaneKey.ui = screenUi;
      screenPaneKey.dpr = screenDpr;
      if (!sameScreen) screenPaneList.length = 0;
      if (embedEl && !sameScreen) {
        const panes = glassPanes().values();
        // Ease opacity/tint purely in JS first so we never lift .screen's
        // matrix3d when zero panes are visible or when only opacity/tint/drag
        // changed and every visible pane already has a cached layout box.
        const needDomLayout = screenGlassDirty || liveCss || layoutKeyChanged || readAgain;
        let anyVisible = false;
        let allHaveBox = true;
        for (let i = 0; i < panes.length; i++) {
          const pane = panes[i];
          if (!pane.el?.isConnected) continue;
          const target = pane.on === false ? 0 : 1;
          const a = instant ? 1 : 1 - Math.exp(-dt * 18);
          pane.amt += (target - pane.amt) * a;
          if (Math.abs(target - pane.amt) < 0.002) pane.amt = target;
          else moving = true;
          if (easeTint(pane, dt, instant)) moving = true;
          const amt = pane.amt * screenUi;
          if (amt <= 0.001) continue;
          anyVisible = true;
          const base = pane.liveBox || pane.box;
          if (!base || base.width <= 0) allHaveBox = false;
        }
        if (anyVisible) {
          if (!needDomLayout && allHaveBox) {
            for (let i = 0; i < panes.length; i++) {
              const pane = panes[i];
              if (!pane.el?.isConnected) continue;
              const amt = pane.amt * screenUi;
              if (amt <= 0.001) continue;
              const base = pane.liveBox || pane.box;
              const lx = pane.liveBox ? base.left : base.left + (pane.dragDx || 0);
              const ly = pane.liveBox ? base.top : base.top + (pane.dragDy || 0);
              const radius = paneRadius(pane, base.width, base.height, nowMs);
              if (screenPaneList.length < 24) {
                const slot = screenPanePool[screenPaneList.length];
                slot.x = lx * screenDpr;
                slot.y = ly * screenDpr;
                slot.w = base.width * screenDpr;
                slot.h = base.height * screenDpr;
                slot.radius = radius * screenDpr;
                slot.amt = amt;
                slot.shadow = pane.shadow || 0;
                slot.refract = pane.refract ?? 1;
                slot.frost = pane.frost || 0;
                slot.tint = pane.tintNow || 0;
                slot.body = pane.body || 0;
                screenPaneList.push(slot);
              }
            }
          } else {
            screenLayoutReads++;
            const reads = beginLayoutReads(embedEl);
            const readMoving = camMoving();
            screenPaneLate = readMoving ? 1 : 0;
            for (let i = 0; i < panes.length; i++) {
              const pane = panes[i];
              if (!pane.el?.isConnected) continue;
              const amt = pane.amt * screenUi;
              if (amt <= 0.001) continue;
              let r = layoutBoxIn(pane.el, reads);
              if (!r || !(r.width > 0)) {
                if (readMoving) screenPaneLate = 2;
                // Where it last was, until it can be read.
                const b = pane.box;
                if (!b || !(b.width > 0)) continue;
                r = { left: b.left + (pane.dragDx || 0), top: b.top + (pane.dragDy || 0), width: b.width, height: b.height };
              }
              // Cache resting box (subtracting any live drag offset) for fast-path updates.
              pane.box = pane.liveBox
                ? pane.box || r
                : { left: r.left - (pane.dragDx || 0), top: r.top - (pane.dragDy || 0), width: r.width, height: r.height };
              const radius = paneRadius(pane, r.width, r.height, nowMs);
              if (screenPaneList.length < 24) {
                const slot = screenPanePool[screenPaneList.length];
                slot.x = r.left * screenDpr;
                slot.y = r.top * screenDpr;
                slot.w = r.width * screenDpr;
                slot.h = r.height * screenDpr;
                slot.radius = radius * screenDpr;
                slot.amt = amt;
                slot.shadow = pane.shadow || 0;
                slot.refract = pane.refract ?? 1;
                slot.frost = pane.frost || 0;
                slot.tint = pane.tintNow || 0;
                slot.body = pane.body || 0;
                screenPaneList.push(slot);
              }
            }
            endLayoutReads(reads);
          }
        }
      }
      screenFading = moving;
      screenGlassDirty = false;
      screenGlassLiveDirty = false;
      const sNight = houseNight();
      // (0.6.5) The OS's colours at the wallpaper's pace (--os-n).
      const osRoot = getEmbedScreenEl()?.parentElement; // [data-embed-screen], no DOM query
      const osN = Math.round(sNight * 1000) / 1000;
      if (osRoot && osRoot.__osN !== osN) {
        osRoot.__osN = osN;
        osRoot.style.setProperty('--os-n', osN);
      }
      // At rest with settled pointer & glass panes, throttle glacial wallpaper
      // drift to SCREEN_REST_HZ (10 Hz, <0.4 px/step) while preserving real-time speed.
      const L = screenLast;
      const nPanes = screenPaneList.length;
      const useGlass = nPanes > 0;
      let panesSame = L.glass === useGlass && L.n === nPanes;
      for (let i = 0; i < nPanes; i++) {
        const q = screenPaneList[i];
        const o = i * 11;
        if (
          L.panes[o] !== q.x || L.panes[o + 1] !== q.y || L.panes[o + 2] !== q.w || L.panes[o + 3] !== q.h ||
          L.panes[o + 4] !== q.radius || L.panes[o + 5] !== q.amt || L.panes[o + 6] !== q.shadow ||
          L.panes[o + 7] !== q.refract || L.panes[o + 8] !== q.frost || L.panes[o + 9] !== q.tint ||
          L.panes[o + 10] !== q.body
        ) {
          panesSame = false;
          L.panes[o] = q.x; L.panes[o + 1] = q.y; L.panes[o + 2] = q.w; L.panes[o + 3] = q.h;
          L.panes[o + 4] = q.radius; L.panes[o + 5] = q.amt; L.panes[o + 6] = q.shadow;
          L.panes[o + 7] = q.refract; L.panes[o + 8] = q.frost; L.panes[o + 9] = q.tint;
          L.panes[o + 10] = q.body;
        }
      }
      const Wp = screenWpLast;
      // (2026-12-25) The last of the pointer's easing moves the ribbons by a
      // hundredth of a px a frame, and drew the wallpaper at the full rate
      // for 3 s after the pointer stopped: drawn once it's moved a step, and
      // where it comes to rest.
      const ptrGap = Math.max(Math.abs(Wp.px - screenPtr[0]), Math.abs(Wp.py - screenPtr[1]));
      const ptrMoved = !(ptrGap < SCREEN_PTR_STEP) || (ptrStill && ptrGap > 0);
      const wpEnvChanged = !screenReady || Wp.night !== sNight || ptrMoved || Wp.w !== sw || Wp.h !== sh || Wp.inGlass !== useGlass;
      const restScreenHz = isTablet ? TABLET_SCREEN_REST_HZ : SCREEN_REST_HZ;
      // Glacial wallpaper drift (uTime * 0.13, < 0.3 px/step at 4–10 Hz) is paced
      // to restScreenHz both at rest and during scrolls/glass fades, accumulating
      // real-time dt so animation speed stays identical while eliminating 85–93%
      // of 4× MSAA wallpaper + bloom + mipmap passes on deskToScreen / climb.
      const paceWp = !noRestThrottle && !frozen && !orbit && screenRate === 1;
      const wpDue = wpEnvChanged || !paceWp || (nowMs - screenWpDrawnAt >= 1000 / restScreenHz);
      screenPendingDt += dt * screenRate;
      if (wpDue && screenPendingDt > 0) {
        screenElapsed += screenPendingDt;
        screenPendingDt = 0;
      }
      const wpNeedsDraw = wpEnvChanged || (wpDue && Wp.t !== screenElapsed);
      const glassNeedsDraw = !panesSame || !screenReady || L.night !== sNight || L.w !== sw || L.h !== sh;
      if (!wpNeedsDraw && !glassNeedsDraw) return true;
      screenDrawnAt = nowMs;
      screenRedraws++;
      L.t = screenElapsed;
      L.night = sNight;
      L.px = screenPtr[0];
      L.py = screenPtr[1];
      L.w = sw;
      L.h = sh;
      L.glass = useGlass;
      L.n = nPanes;
      if (wpNeedsDraw) {
        screenWpDraws++;
        screenWpDrawnAt = nowMs;
        Wp.t = screenElapsed;
        Wp.night = sNight;
        Wp.px = screenPtr[0];
        Wp.py = screenPtr[1];
        Wp.w = sw;
        Wp.h = sh;
        Wp.inGlass = useGlass;
      }
      if (useGlass) {
        if (wpNeedsDraw) {
          screenWp.draw(screenElapsed, sNight, screenGlass.target(sw, sh), sw, sh, screenPtr);
        }
        screenGlass.draw(screenPaneList, sNight, screenDpr, screenOut.fb, wpNeedsDraw);
      } else {
        // (0.6.6) No panes: the wallpaper composes straight
        // into the screen's texture; the glass pass would only copy it.
        screenWp.draw(screenElapsed, sNight, screenOut.fb, sw, sh, screenPtr);
      }
      // Generate mipmaps for alias-free angled sampling & deck reflections.
      gl.activeTexture(gl.TEXTURE9);
      gl.bindTexture(gl.TEXTURE_2D, screenOut.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      restoreShadowUnit();
      // Restore MistCanvas GL state cleanly.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, fw(), fh());
      gl.disable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.SCISSOR_TEST);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, skyTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, crestTex);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.useProgram(prog);
      screenReady = true;
      return true;
    }

    // (0.3.8) The laptop on the desk, writing its depth.
    function drawLaptop(screenOnly = false) {
      const g = laptopProgram();
      if (!g) return;
      const { pitch: P, cm: c, colours, lid: deg = 0 } = meadowAt;
      const lid = (deg * Math.PI) / 180;
      gl.useProgram(g.prog);
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
      gl.uniform2fv(g.u('uSunDir'), colours.dir);
      gl.uniform2f(g.u('uLid'), Math.cos(lid), Math.sin(lid));
      gl.uniform3f(g.u('uAt'), ...LAPTOP.at);
      gl.uniform3fv(g.u('uMetal'), rgb01(LAPTOP.metal));
      gl.uniform3fv(g.u('uSun'), rgb01(colours.sun));
      gl.uniform3fv(g.u('uSky'), colours.sky);
      gl.uniform3fv(g.u('uEnvTop'), rgb01(colours.env[0]));
      gl.uniform3fv(g.u('uEnvLow'), rgb01(colours.env[1]));
      gl.uniform3fv(g.u('uWood'), rgb01(colours.wood));
      gl.uniform3fv(g.u('uScreenTop'), rgb01(colours.screenTop));
      gl.uniform3fv(g.u('uScreenFoot'), rgb01(colours.screenFoot));
      // The screen wakes as the lid lifts past ~20°, fully lit by ~80°.
      const shine = laptopLight();
      gl.uniform1f(g.u('uWake'), shine.wake);
      gl.uniform3fv(g.u('uGlow'), shine.glow);
      gl.uniform3fv(g.u('uBacklight'), shine.backlight);
      gl.uniform1f(g.u('uNight'), shine.night);
      lampUniforms(g);
      gl.uniform1i(g.u('uDeck'), 6);
      bindScreenUnit();
      gl.uniform1i(g.u('uScreenTex'), 9);
      gl.uniform1f(g.u('uScreenReady'), screenReady ? 1 : 0);
      gl.uniform1f(g.u('uPillOff'), islandPillHidden() ? 1 : 0);
      gl.uniform1i(g.u('uGrain'), 2);
      gl.uniform1f(g.u('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(recipeRef.current));
      gl.uniform1f(g.u('uCssPerPx'), w / fw());
      gl.uniform1f(g.u('uResY'), fh());
      gl.bindVertexArray(g.vao);
      if (screenOnly && g.screenCount) gl.drawArrays(gl.TRIANGLES, g.screenFirst, g.screenCount);
      else gl.drawArrays(gl.TRIANGLES, 0, g.count);
      gl.bindVertexArray(null);
      restoreShadowUnit();
      gl.useProgram(prog);
    }

    // (0.3.10) The tablet and its books, where a portrait frame's path
    // ends, writing their depth; lit as the laptop is.
    function drawTablet(duoOnly = false) {
      const g = tabletProgram();
      if (!g) return;
      const { pitch: P, cm: c, colours } = meadowAt;
      gl.useProgram(g.prog);
      gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
      gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
      gl.uniform4f(g.u('uScreen'), P.sx, P.sy, w, h);
      gl.uniform3f(g.u('uCam'), c.x, c.y, c.z);
      gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
      gl.uniform2fv(g.u('uSunDir'), colours.dir);
      gl.uniform3f(g.u('uAt'), ...TABLET.at);
      gl.uniform3fv(g.u('uMetal'), rgb01(TABLET.metal));
      // (0.6.5) The Duo opens as the laptop's lid would.
      const lid = ((meadowAt.lid ?? 0) * Math.PI) / 180;
      gl.uniform2f(g.u('uLid'), Math.cos(lid), Math.sin(lid));
      const pose = duoPose(meadowAt.lid ?? 0);
      gl.uniform1f(g.u('uShut'), pose.shut);
      gl.uniform1f(g.u('uLie'), pose.lie);
      gl.uniform1f(g.u('uTurn'), pose.turn);
      gl.uniform3fv(g.u('uSun'), rgb01(colours.sun));
      gl.uniform3fv(g.u('uSky'), colours.sky);
      gl.uniform3fv(g.u('uEnvTop'), rgb01(colours.env[0]));
      gl.uniform3fv(g.u('uEnvLow'), rgb01(colours.env[1]));
      gl.uniform3fv(g.u('uWood'), rgb01(colours.wood));
      gl.uniform3fv(g.u('uScreenTop'), rgb01(colours.screenTop));
      gl.uniform3fv(g.u('uScreenFoot'), rgb01(colours.screenFoot));
      // (0.6.58) Its inner screen lit from the moment it starts to open (the
      // shader blurs and dims it by the fold): it had woken on the laptop's
      // lid curve (20° → 80°), black between the outer screen and itself.
      const shine = laptopLight();
      gl.uniform1f(g.u('uWake'), 1);
      gl.uniform1f(g.u('uOuter'), 1);
      gl.uniform1f(g.u('uNight'), shine.night);
      lampUniforms(g);
      gl.uniform1i(g.u('uBack'), 7);
      bindScreenUnit();
      gl.uniform1i(g.u('uScreenTex'), 9);
      gl.uniform1f(g.u('uScreenReady'), screenReady ? 1 : 0);
      gl.uniform1f(g.u('uPillOff'), islandPillHidden() ? 1 : 0);
      gl.uniform1i(g.u('uGrain'), 2);
      gl.uniform1f(g.u('uGrainA'), noGrain || grainOut ? 0 : grainOpacity(recipeRef.current));
      gl.uniform1f(g.u('uCssPerPx'), w / fw());
      gl.uniform1f(g.u('uResY'), fh());
      gl.bindVertexArray(g.vao);
      gl.drawArrays(gl.TRIANGLES, 0, duoOnly && g.duoCount ? g.duoCount : g.count);
      gl.bindVertexArray(null);
      restoreShadowUnit();
      gl.useProgram(prog);
    }

    // (0.3.2) The meadow pass over the scene's ground: the paint multiplied
    // in (×2·src, so it lightens and darkens), then the flowers added.
    function drawMeadow(prints) {
      if (!meadowAt || (!meadowShown && !prints.n)) return;
      const M = meadowPrograms();
      if (!M) return;
      meadowTexture();
      const { pitch: P, cam: c, cm, front, colours, a, paintA, top, near, nearBot, mist, mistRows } = meadowAt;
      if (top >= h) return;
      gl.bindVertexArray(M.vao);
      gl.enable(gl.BLEND);
      // Each pass only over the rows it can touch (scissor rows count up
      // from the canvas's foot, in device px).
      gl.enable(gl.SCISSOR_TEST);
      const rows = y => Math.min(fh(), Math.ceil(((h - y) / h) * fh()) + 2);
      // (M2) When the lawn mesh shader is ready, keep MEADOW_PAINT_FLAT on
      // the flat ground (zero gl_FragDepth → 100% Early-Z) and paint the
      // mound directly onto the lawn triangles with gl.EQUAL.
      const useMeshLawn = !noMeadowMesh && lawnSeen && !!M.lawn && !!M.paintFlat && !!house?.lawnChunk?.count;
      const useMeshFlowers = useMeshLawn && !!M.lawnFlowers && !!M.flowersFlat;
      const paintPass = (useMeshLawn || !lawnSeen) && M.paintFlat ? M.paintFlat : M.paint;
      const flowerPass = (useMeshFlowers || !lawnSeen) && M.flowersFlat ? M.flowersFlat : M.flowers;
      const passes = grassAt ? [paintPass, flowerPass] : [paintPass];
      // (0.5.3) Not before the 3D peaks: the real mist stands at their feet.
      if (mist && meadowShown && !peaksNow?.behind) passes.push(M.foot);
      for (const g of passes) {
        if (!g) continue;
        if (g === paintPass) {
          gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR);
          gl.scissor(0, 0, fw(), rows(top));
        } else if (g === M.foot) {
          const [y0, y1] = mistRows;
          if (y0 >= h || y1 <= y0) continue;
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.scissor(0, Math.max(0, rows(y1) - 4), fw(), rows(y0) - Math.max(0, rows(y1) - 4));
        } else {
          if (near >= h) continue;
          const yBot = flowers ? Math.max(0, rows(nearBot) - 4) : 0;
          const yTop = rows(near);
          if (yTop <= yBot) continue;
          gl.blendFunc(gl.ONE, gl.ONE);
          gl.scissor(0, yBot, fw(), yTop - yBot);
        }
        gl.useProgram(g.prog);
        if (g === M.foot) gl.uniform3fv(g.u('uFootMist'), rgb01(mist));
        gl.uniform2f(g.u('uRes'), fw(), fh());
        gl.uniform2f(g.u('uSize'), w, h);
        gl.uniform4f(g.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
        gl.uniform2f(g.u('uYaw'), P.yc, P.ys);
        gl.uniform4f(g.u('uPrin'), P.sx, P.sy, P.vx, P.vy);
        gl.uniform1f(g.u('uFront'), front);
        gl.uniform2f(g.u('uEye'), c.eye, c.back);
        gl.uniform3f(g.u('uCamM'), cm.x, cm.y, cm.z);
        gl.uniform2f(g.u('uDepthAB'), ...DEPTH_AB);
        gl.uniform2f(g.u('uHazeAt'), ...GRASS_HAZE);
        if (peaksNow?.behind) gl.uniform2f(g.u('uPaintNear'), 170, 240);
        else gl.uniform2f(g.u('uPaintNear'), 0, 0);
        gl.uniform1i(g.u('uMeadow'), 5);
        gl.uniform1f(g.u('uMeadowA'), meadowShown ? (paintA ?? a) : 0);
        gl.uniform1f(g.u('uGrassT'), windPhase / WIND.speed);
        gl.uniform1f(g.u('uWindA'), motion.matches || frozen ? 0 : 1);
        gl.uniform3fv(g.u('uGrassGround'), rgb01(colours.ground));
        gl.uniform3fv(g.u('uGrassMid'), rgb01(colours.mid));
        gl.uniform3fv(g.u('uGrassTip'), rgb01(colours.tip));
        gl.uniform3fv(g.u('uShade'), rgb01(colours.shade));
        gl.uniform3fv(g.u('uFlower'), rgb01(colours.flower));
        gl.uniform3fv(g.u('uBloom'), rgb01(colours.bloom));
        // (0.3.5) The painted flowers fade in where the grass's own fade out
        // (none fade where those can't be drawn).
        if (g === flowerPass) gl.uniform2fv(g.u('uFlowerNear'), flowers ? FLOWERS.fade : VEC2_NO_FLOWER);
        setPrints(g.u, prints);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        // (M2) Paint the mound lawn mesh right after MEADOW_PAINT_FLAT (before
        // painted flowers!) using gl.LEQUAL against lawn depth (100% Early-Z).
        if (g === paintPass && useMeshLawn) {
          const lg = M.lawn;
          gl.disable(gl.SCISSOR_TEST);
          gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR);
          gl.depthFunc(gl.LEQUAL);
          gl.useProgram(lg.prog);
          gl.uniform4f(lg.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
          gl.uniform2f(lg.u('uYaw'), P.yc, P.ys);
          gl.uniform4f(lg.u('uScreen'), P.sx, P.sy, w, h);
          gl.uniform3f(lg.u('uCam'), cm.x, cm.y, cm.z);
          gl.uniform2f(lg.u('uDepthAB'), ...DEPTH_AB);
          gl.uniform3f(lg.u('uCamM'), cm.x, cm.y, cm.z);
          gl.uniform2f(lg.u('uHazeAt'), ...GRASS_HAZE);
          if (peaksNow?.behind) gl.uniform2f(lg.u('uPaintNear'), 170, 240);
          else gl.uniform2f(lg.u('uPaintNear'), 0, 0);
          gl.uniform1i(lg.u('uMeadow'), 5);
          gl.uniform1f(lg.u('uMeadowA'), meadowShown ? (paintA ?? a) : 0);
          gl.uniform1f(lg.u('uGrassT'), windPhase / WIND.speed);
          gl.uniform1f(lg.u('uWindA'), motion.matches || frozen ? 0 : 1);
          gl.uniform3fv(lg.u('uGrassGround'), rgb01(colours.ground));
          gl.uniform3fv(lg.u('uGrassMid'), rgb01(colours.mid));
          gl.uniform3fv(lg.u('uGrassTip'), rgb01(colours.tip));
          gl.uniform3fv(lg.u('uShade'), rgb01(colours.shade));
          setPrints(lg.u, prints);
          gl.bindVertexArray(house.vao);
          const lc = house.lawnChunk;
          if (house.indexed) gl.drawElements(gl.TRIANGLES, lc.count, gl.UNSIGNED_INT, lc.offset);
          else gl.drawArrays(gl.TRIANGLES, lc.offset / 4, lc.count);
          gl.depthFunc(gl.LESS);
          gl.bindVertexArray(M.vao);
          gl.enable(gl.SCISSOR_TEST);
        }
        if (g === flowerPass && useMeshFlowers) {
          const fl = M.lawnFlowers;
          gl.disable(gl.SCISSOR_TEST);
          gl.blendFunc(gl.ONE, gl.ONE);
          gl.depthFunc(gl.LEQUAL);
          gl.useProgram(fl.prog);
          gl.uniform4f(fl.u('uPitch'), P.cos, P.sin, P.f, P.zoom);
          gl.uniform2f(fl.u('uYaw'), P.yc, P.ys);
          gl.uniform4f(fl.u('uScreen'), P.sx, P.sy, w, h);
          gl.uniform3f(fl.u('uCam'), cm.x, cm.y, cm.z);
          gl.uniform2f(fl.u('uDepthAB'), ...DEPTH_AB);
          gl.uniform3f(fl.u('uCamM'), cm.x, cm.y, cm.z);
          gl.uniform2f(fl.u('uHazeAt'), ...GRASS_HAZE);
          gl.uniform2fv(fl.u('uFlowerNear'), flowers ? FLOWERS.fade : [-2, -1]);
          gl.uniform1i(fl.u('uMeadow'), 5);
          gl.uniform1f(fl.u('uMeadowA'), meadowShown ? (paintA ?? a) : 0);
          gl.uniform3fv(fl.u('uGrassGround'), rgb01(colours.ground));
          gl.uniform3fv(fl.u('uGrassMid'), rgb01(colours.mid));
          gl.uniform3fv(fl.u('uFlower'), rgb01(colours.flower));
          gl.uniform3fv(fl.u('uBloom'), rgb01(colours.bloom));
          gl.bindVertexArray(house.vao);
          const lc = house.lawnChunk;
          if (house.indexed) gl.drawElements(gl.TRIANGLES, lc.count, gl.UNSIGNED_INT, lc.offset);
          else gl.drawArrays(gl.TRIANGLES, lc.offset / 4, lc.count);
          gl.depthFunc(gl.LESS);
          gl.bindVertexArray(M.vao);
          gl.enable(gl.SCISSOR_TEST);
        }
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      gl.useProgram(prog);
    }

    // (0.5.0) The opening in 3D (peaksShader.js), in two passes: the shape
    // (where each pixel meets the ground, and the mist before it) into two
    // float targets, redone only when the camera or the frame's size
    // changes; then the light from those, so a switch only relights. At rest
    // the lit frame is kept too and copied onto the canvas; in the drop it's
    // drawn straight over the 2D scene as it fades (peaks.js). Without float
    // targets one pass does both.
    const PEAKS_G0 = 21;
    const PEAKS_G1 = 22;
    const PEAKS_G2 = 23;
    // (0.5.0) The moon's face (public/moon.jpg), loaded once it's wanted.
    const PEAKS_MOON = 24;
    function peaksMoonFace() {
      if (peaksMoon) return peaksMoon.ready;
      peaksMoon = { ready: false };
      const img = new Image();
      img.decoding = 'async';
      // (0.5.13) Decoded off the main thread before it's uploaded (no hitch
      // on the first night); the same pixels.
      const upload = () => {
        if (stopped) return;
        gl.activeTexture(gl.TEXTURE0 + PEAKS_MOON);
        const t = texture(gl, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.activeTexture(gl.TEXTURE0);
        peaksMoon = { ready: true, tex: t };
        dirty = true;
        kickRef.current();
      };
      img.onload = () => (img.decode ? img.decode().then(upload, upload) : upload());
      img.src = '/moon.jpg';
      return false;
    }
    const PEAKS_FLOW = 26;
    const PEAKS_BASE = 27;
    const PEAKS_MIST = 28;
    // (0.5.10) Each peaks program's uniform locations looked up once, so the
    // uniform cache sees the same location each frame.
    const peaksLocs = new WeakMap();
    function peaksU(p) {
      let f = peaksLocs.get(p);
      if (!f) peaksLocs.set(p, (f = uniformLookup(p)));
      return f;
    }
    let peaksHandles = null;
    let peaksCompiling = false;
    let peaksReadyCount = 0;
    const PEAKS_KEYS = ['geo', 'direct', 'mix', 'coarse', 'hor', 'bake', 'consts'];
    // (0.6.60) The terrain's bake laid over the compiles. Without parallel
    // compiles Chrome runs draws and compiles in the order they were asked
    // for: with all seven programs started first, the bake waited behind
    // every one, the GPU idle meanwhile. Now it's sent right behind its own
    // program and drawn while the rest compile. (Sending the shape ahead of
    // the light's programs too was tried: 0.2 s faster on the Moto G71,
    // 0.3 s slower on the Pixel 10.) A GPU with parallel compiles starts all
    // seven at once, as before. `?overlap=0` off.
    const noOverlap = params.get('overlap') === '0';
    const overlapping = () => !noOverlap && !introHoldOnly && !frozen && !benchN && intro?.phase === 'hold';
    let peaksStaged = false;
    function startPeaksPrograms() {
      if (peaksHandles) return peaksHandles;
      if (!extFloat) return (peaksHandles = {});
      const S = (name, fs) => startProgram(name, PEAKS_VS, fs);
      const bake = S('peaks-bake', PEAKS_BAKE_FS);
      peaksStaged = !extParallel && overlapping();
      if (peaksStaged && readyProgram(bake, true)) peaksBakeStep({ bake: bake.prog });
      peaksHandles = {
        bake,
        coarse: S('peaks-coarse', PEAKS_COARSE_FS),
        geo: S('peaks-shape', PEAKS_GEO_FS),
        hor: S('peaks-horizon', PEAKS_HOR_FS),
        direct: S('peaks-lit', PEAKS_LIT_FS),
        consts: noPeaksConsts ? null : S('peaks-consts', PEAKS_CONSTS_FS),
        mix: S('peaks-mix', PEAKS_MIX_FS),
      };
      return peaksHandles;
    }
    function peaksPrograms(wait = true) {
      if (peaksMode !== undefined) return peaksMode;
      const floats = !!extFloat;
      // (0.5.13) Started together (startPeaksPrograms) so the driver builds
      // them in parallel; during intro hold we poll non-blocking via
      // KHR_parallel_shader_compile and start baking as soon as `bake` links.
      const h = floats ? startPeaksPrograms() : {};
      // (0.6.53) Without parallel compiles too, once each link has a fence
      // (passPreparation.js): all eight had been waited on at once, the
      // page frozen and the bake not started until the last had linked.
      if (floats && !wait && (extParallel || compilePacer.fences)) {
        let ready = 0;
        let pending = 0;
        for (const k of PEAKS_KEYS) {
          const handle = h[k];
          if (!handle) { ready++; continue; }
          if (!handle.ready && !handle.failed) readyProgram(handle, false);
          if (handle.ready || handle.failed) ready++;
          else pending++;
        }
        peaksReadyCount = ready;
        if (pending > 0) {
          peaksCompiling = true;
          if (h.bake?.ready && h.bake.prog) peaksBakeStep({ bake: h.bake.prog });
          return null;
        }
      }
      peaksCompiling = false;
      const take = k => (h[k] ? readyProgram(h[k], true) : null);
      const geo = take('geo');
      const direct = geo && take('direct');
      // (0.6.55) The rest's light (kept once, then the composite moves the
      // mist over it) is `peaks-lit` itself, split in two (`uSplit`).
      const lit = direct;
      const mix = direct && take('mix');
      const coarse = mix && take('coarse');
      const hor = coarse && take('hor');
      const bake = hor && take('bake');
      // (0.6.7) The mountains behind the desk and the house, and the shape on
      // the far plane for the climb's depth test, come later (peaksFar): the
      // opening's first frame no longer waits on two programs it never draws.
      const behind = null;
      const geoFar = null;
      // (0.5.13) The light's per-frame constants, once a frame (`?pconsts=0` off).
      const consts = hor && take('consts');
      if (hor) peaksMode = { geo, lit, mix, direct, coarse, hor, bake, behind, geoFar, consts, all: null };
      else {
        const all = passProgram(gl, 'peaks-all', PEAKS_VS, PEAKS_ALL_FS);
        peaksMode = all ? { geo: null, lit: null, mix: null, direct: null, all } : false;
      }
      if (peaksMode) {
        // The mist's wind field (peaksShader.js flowNoise), once.
        gl.activeTexture(gl.TEXTURE0 + PEAKS_FLOW);
        const t = texture(gl, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, flowNoise(128));
        gl.activeTexture(gl.TEXTURE0);
        peaksMode.flowTex = t;
      }
      return peaksMode;
    }
    // (0.6.7) The far-plane programs (behind, geoFar), started by the
    // preparation queue once the intro is done, polled without blocking; the
    // first frame that draws the mountains behind waits for them if it must.
    let peaksFarHandles = null;
    function peaksFar(wait) {
      const P = peaksMode;
      if (!P || !P.hor || (P.behind && P.geoFar)) return;
      // (0.6.55) The near passes' own programs, on the far plane (`uDepth`).
      if (P.direct && P.geo) {
        P.behind = P.direct;
        P.geoFar = P.geo;
        return;
      }
      peaksFarHandles ??= { behind: null, geoFar: null };
      if (!peaksFarHandles.behind && (wait || canStartCompile())) {
        peaksFarHandles.behind = startProgram('peaks-behind', PEAKS_VS, PEAKS_LIT_FS);
      }
      if (!P.behind && peaksFarHandles.behind) P.behind = readyProgram(peaksFarHandles.behind, wait) || null;
      if (!peaksFarHandles.geoFar && (wait || canStartCompile())) {
        peaksFarHandles.geoFar = startProgram('peaks-shape-far', PEAKS_VS, PEAKS_GEO_FS);
      }
      if (P.behind && !P.geoFar && peaksFarHandles.geoFar) P.geoFar = readyProgram(peaksFarHandles.geoFar, wait) || null;
    }
    // (0.6.65) The shape without the terrain's noise (PEAKS_GEO_LEAN_FS), for
    // a phone GPU measured slow (the tilt, or a motion step down) that has no
    // parallel compiles: the Adreno 619 draws the shape in half the time.
    // Not for every slow one: on a Mali-G52 the second draw costs more than
    // the first saves (15 → 24 ms). It fails alone: the full program goes on
    // by itself. `?lean=0` off, `?lean=1` on.
    const leanParam = params.get('lean');
    const mayLean = leanParam === '1' || (leanParam !== '0' && touchDevice && !extParallel);
    let peaksLeanHandle = null;
    let peaksLean = null;
    let leanDraws = 0;
    // Next in the queue: every glide starts with the mountains.
    function startPeaksLean() {
      if (!mayLean || peaksLeanHandle || !peaksMode?.hor) return;
      peaksLeanHandle = startProgram('peaks-shape-lean', PEAKS_VS, PEAKS_GEO_LEAN_FS);
      scheduleQueue([() => {
        if (peaksLeanHandle.failed) return 'done';
        const p = readyProgram(peaksLeanHandle, false);
        if (!p) return peaksLeanHandle.failed ? 'done' : 'pending';
        // Drawn once, both programs with the depth test, into a scrap of the
        // pass's own formats: drivers build the pipeline on first use.
        const t = floatTarget(4, 4, 2, ['rgba16f', 'rgba8-lin']);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        gl.viewport(0, 0, 4, 4);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        const depth = leanDepthFor(4, 4);
        peaksShape(peaksMode.geo, p, depth, G => gl.useProgram(G));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.deleteRenderbuffer(depth);
        dropTarget(t);
        peaksLean = p;
        return 'done';
      }], true);
    }
    function leanDepthFor(w, h) {
      const rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      return rb;
    }
    // The shape into the bound target. With the small program: it draws the
    // pixels the bakes cover and marks them in a depth buffer; the full one,
    // behind it, is left with the few it discarded (under 1 in 100).
    function peaksShape(full, lean, depth, set) {
      if (!lean) {
        set(full);
        timed('peaks-geo', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
        return;
      }
      leanDraws++;
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      drop(gl.DEPTH_ATTACHMENT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      set(lean);
      timed('peaks-geo-lean', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
      gl.depthMask(false);
      set(full);
      gl.uniform1f(peaksU(full)('uDepth'), 0.5);
      timed('peaks-geo', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
      drop(gl.DEPTH_ATTACHMENT);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
    }
    // Started at once, so they build while the page is still settling.
    if (!noHouse && houseMayLoad()) loadHouseSub(true);
    function peaksFlow(p) {
      const u = peaksU(p);
      gl.uniform1i(u('uFlow'), PEAKS_FLOW);
      gl.uniform1f(u('uT'), skyT);
      gl.uniform1f(u('uLapseMix'), peaksLapse);
    }
    const peaksBearBuf = new Float32Array(8);
    function peaksView(p, pk, far = false) {
      const u = peaksU(p);
      gl.uniform1f(u('uDepth'), far ? 1 : 0);
      gl.uniform2f(u('uRes'), fw(), fh());
      gl.uniform1i(u('uLoop4'), 4);
      gl.uniform3fv(u('uCam'), pk.cam.pos);
      gl.uniform3fv(u('uLook'), pk.cam.look);
      gl.uniform3fv(u('uRight'), pk.cam.right ?? VEC3_NEG_X);
      gl.uniform1f(u('uFov'), pk.cam.fov);
      gl.uniform2fv(u('uShift'), pk.cam.shift ?? VEC2_ZERO);
      gl.uniform1f(u('uNear'), pk.behind ? 0.5 : 0);
      gl.uniform1f(u('uSkipGeo'), pk.skipGeo ? 1 : 0);
      gl.uniform1f(u('uGrade'), pk.light.grade ?? 0);
      const pb = pk.bearings;
      peaksBearBuf[0] = pb[0][0]; peaksBearBuf[1] = pb[0][1];
      peaksBearBuf[2] = pb[1][0]; peaksBearBuf[3] = pb[1][1];
      peaksBearBuf[4] = pb[2][0]; peaksBearBuf[5] = pb[2][1];
      peaksBearBuf[6] = pb[3][0]; peaksBearBuf[7] = pb[3][1];
      gl.uniform2fv(u('uBear'), peaksBearBuf);
      gl.uniform1i(u('uHN'), PEAKS_HN);
      gl.uniform1i(u('uHF'), PEAKS_HF);
      gl.uniform1f(u('uBaked'), peaksBake?.ready ? 1 : 0);
      gl.uniform1i(u('uHO'), PEAKS_HO);
      gl.uniform1f(u('uOuter'), peaksBake?.outerReady ? 1 : 0);
    }
    const PEAKS_HN = 29;
    const PEAKS_HF = 30;
    const PEAKS_HO = 31;
    // `?outer=0`: the march reads the noise past the far box (before 0.5.11).
    const noOuter = params.get('outer') === '0';
    // One band of the bake a frame (the near box in eight, the far in two);
    // true once it's all there. Without the program the shape works the
    // ground out itself. Guarded to at most one call per frame so overlapping
    // baking during async shader compiles never runs twice in one frame.
    let peaksBakeFrame = -1;
    function peaksBakeStep(P) {
      if (!P.bake) return true;
      if (peaksBake?.ready && (peaksBake.outerReady || !peaksBake.outer)) return true;
      if (peaksBakeFrame === peaksFrameNo) return !!peaksBake?.ready;
      peaksBakeFrame = peaksFrameNo;
      if (!peaksBake) {
        const make = (N, unit, rg = false) => {
          gl.activeTexture(gl.TEXTURE0 + unit);
          const t = texture(gl, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          if (rg) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, N, N, 0, gl.RG, gl.HALF_FLOAT, null);
          else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, N, 0, gl.RGBA, gl.HALF_FLOAT, null);
          const fbo = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
          gl.activeTexture(gl.TEXTURE0);
          return { t, fbo, N };
        };
        // Made with their units unbound, so neither is read while drawn.
        // (0.5.11) And the outer box (heights only), baked after the shape
        // shows: past the far box the march read the noise itself.
        if (!introBakeStart) introBakeStart = performance.now();
        peaksBake = { near: make(PEAKS_BAKE.nearN, PEAKS_SPARE), far: make(PEAKS_BAKE.farN, PEAKS_SPARE), outer: noOuter ? null : make(PEAKS_BAKE.outerN, PEAKS_SPARE, true), step: 0, ready: false, outerReady: false };
        gl.activeTexture(gl.TEXTURE0 + PEAKS_SPARE);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
      }
      // During `intro.hold` (canvas hidden behind CSS sky backdrop), batch bake
      // bands within a tight budget instead of waiting 18 sequential rAF frames
      // (desktop: up to 18 bands / 8 ms; touch: 3 near/far bands when fast, 1
      // band/frame for outer or slow GPUs so Adreno never queues multi-second backlogs).
      // (0.6.60) Overlapped, all of them, each its own flush: the GPU draws
      // them under the compiles, and the tilt waits on the fence.
      const batch = intro?.phase === 'hold';
      const burst = overlapping();
      const maxBands = !batch ? 1 : burst || !touchDevice ? 18 : (peaksBake.step >= 10 || lastGap > 50) ? 1 : 3;
      const budgetMs = touchDevice ? 6 : 8;
      const t0 = batch ? performance.now() : 0;
      const uBox = peaksU(P.bake)('uBox');
      gl.useProgram(P.bake);
      gl.enable(gl.SCISSOR_TEST);
      for (let run = 0; run < maxBands; run++) {
        if (peaksBake.ready && (peaksBake.outerReady || !peaksBake.outer)) break;
        const k = peaksBake.step;
        const [box, bands, b] = k < 8 ? [peaksBake.near, 8, k] : k < 10 ? [peaksBake.far, 2, k - 8] : [peaksBake.outer, 8, k - 10];
        const [x0, z0, size] = box === peaksBake.near ? PEAKS_BAKE.near : box === peaksBake.far ? PEAKS_BAKE.far : PEAKS_BAKE.outer;
        gl.bindFramebuffer(gl.FRAMEBUFFER, box.fbo);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
        gl.viewport(0, 0, box.N, box.N);
        const y0 = Math.floor((b * box.N) / bands);
        gl.scissor(0, y0, box.N, Math.floor(((b + 1) * box.N) / bands) - y0);
        gl.uniform4f(uBox, x0, z0, box === peaksBake.outer ? 1 : 0, size / box.N);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (burst) gl.flush();
        peaksBake.step++;
        if (peaksBake.step >= 18 && peaksBake.outer) {
          peaksBake.outerReady = true;
          gl.activeTexture(gl.TEXTURE0 + PEAKS_HO);
          gl.bindTexture(gl.TEXTURE_2D, peaksBake.outer.t);
          gl.activeTexture(gl.TEXTURE0);
        } else if (peaksBake.step === 10) {
          peaksBake.ready = true;
          if (!introBakeMs && introBakeStart) introBakeMs = performance.now() - introBakeStart;
          for (const [unit, x] of [[PEAKS_HN, peaksBake.near], [PEAKS_HF, peaksBake.far]]) {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, x.t);
          }
          gl.activeTexture(gl.TEXTURE0);
        }
        if (peaksBake.ready && (peaksBake.outerReady || !peaksBake.outer)) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          for (const x of [peaksBake.near, peaksBake.far, peaksBake.outer]) {
            if (x?.fbo) {
              gl.deleteFramebuffer(x.fbo);
              x.fbo = null;
            }
          }
        }
        if (batch && !burst && performance.now() - t0 > budgetMs) break;
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, fw(), fh());
      return peaksBake.ready;
    }
    function peaksLight(p, pk, tiltRad = 0, far = false, split = false) {
      const u = peaksU(p);
      peaksView(p, pk, far);
      gl.uniform1f(u('uSplit'), split ? 1 : 0);
      gl.uniform2f(u('uGeoTilt'), Math.cos(tiltRad), Math.sin(tiltRad));
      gl.uniform3fv(u('uSunDir'), pk.sun);
      gl.uniform3fv(u('uMoonDir'), pk.moon);
      gl.uniform3fv(u('uLightDir'), pk.dir);
      gl.uniform1f(u('uGlow'), pk.light.glow);
      gl.uniform1f(u('uLapse'), peaksLapse);
      gl.uniform1f(u('uLightAz'), pk.lightAz);
      gl.uniform4fv(u('uBearAz'), PEAKS_BEARINGS_F32);
      gl.uniform3fv(u('uStops'), pk.stops);
      gl.uniform3fv(u('uBody'), pk.body);
      if (pk.meadow) {
        gl.uniform3fv(u('uGrassGround'), pk.meadow.ground);
        gl.uniform3fv(u('uGrassFar'), pk.meadow.far);
        gl.uniform3fv(u('uGrassSky'), pk.meadow.sky);
      } else {
        gl.uniform3f(u('uGrassGround'), 0.18, 0.28, 0.22);
        gl.uniform3f(u('uGrassFar'), 0.44, 0.56, 0.29);
        gl.uniform3f(u('uGrassSky'), 1, 0.9, 0.8);
      }
      gl.uniform1f(u('uNight'), pk.light.night);
      gl.uniform1f(u('uA'), pk.a);
      gl.uniform1i(u('uFlow'), PEAKS_FLOW);
      const usePrevDisp = !!(peaksGeo?.refining && !peaksGeo.ready && peaksGeo.holdPrev && peaksGeo.prev);
      const dispReady = !!(peaksGeo?.ready || (peaksGeo?.refining && (peaksGeo.holdCurr || (peaksGeo.holdPrev && peaksGeo.prev))));
      const dispScale = usePrevDisp ? peaksGeo.dispScale : (peaksGeo?.scale ?? 1);
      gl.uniform1f(u('uReady'), dispReady ? 1 : 0);
      gl.uniform1f(u('uReveal'), peaksReveal);
      gl.uniform1f(u('uGeoScale'), dispScale / frameScale);
      gl.uniform1f(u('uFrameScale'), frameScale);
      // (0.5.14) At half size the horizons fill a corner of their target:
      // its filtered reads stop half a texel inside it (no seam at the edge).
      if (dispScale < 1) {
        const tw = Math.ceil(peaksGeo.w / 2);
        const th = Math.ceil(peaksGeo.h / 2);
        // (0.5.17) Any scale: the shape GW = ⌈w·s⌉ wide, its horizons ⌈GW/2⌉.
        const gw = Math.ceil(peaksGeo.w * dispScale);
        const gh = Math.ceil(peaksGeo.h * dispScale);
        gl.uniform2f(u('uHorMax'), (Math.ceil(gw / 2) - 0.5) / tw, (Math.ceil(gh / 2) - 0.5) / th);
      } else gl.uniform2f(u('uHorMax'), 1, 1);
      if (p === peaksMode.lit || p === peaksMode.direct || p === peaksMode.behind) {
        gl.uniform1i(u('uG0'), PEAKS_G0);
        gl.uniform1i(u('uG1'), PEAKS_G1);
        gl.uniform1i(u('uG2'), PEAKS_G2);
      }
      gl.uniform1f(u('uByMoon'), pk.light.by === 'moon' ? 1 : 0);
      const haveConsts = !!peaksConsts?.key;
      gl.uniform1f(u('uHaveConsts'), haveConsts ? 1 : 0);
      if (haveConsts) {
        gl.uniform1i(u('uConsts'), PEAKS_SPARE);
        gl.activeTexture(gl.TEXTURE0 + PEAKS_SPARE);
        gl.bindTexture(gl.TEXTURE_2D, peaksConsts.tex);
        gl.activeTexture(gl.TEXTURE0);
      }
      const face = pk.light.night > 0.01 && peaksMoonFace();
      gl.uniform1f(u('uMoonReady'), face ? 1 : 0);
      if (face) {
        gl.activeTexture(gl.TEXTURE0 + PEAKS_MOON);
        gl.bindTexture(gl.TEXTURE_2D, peaksMoon.tex);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(u('uMoonTex'), PEAKS_MOON);
      }
    }
    const PEAKS_SPARE = 25;
    // (0.5.13) The bearings the light pass reads (peaksShader.js `uBearAz`):
    // the pair the light's azimuth falls between, the upper dropped when it
    // sits on the lower exactly. In float32, as the shader compares.
    const BEAR_ALL = new Float32Array([1, 1, 1, 1]);
    const bearOut = new Float32Array(4);
    function bearUse(pk) {
      const B = PEAKS_BEARINGS_F32;
      const a = Math.min(Math.max(Math.fround(pk.lightAz), B[0]), B[3]);
      const lo = a < B[1] ? 0 : a < B[2] ? 1 : 2;
      bearOut.fill(0);
      bearOut[lo] = 1;
      if (a !== B[lo]) bearOut[lo + 1] = 1;
      return bearOut;
    }
    // (0.5.13) The light's per-frame constants (PEAKS_CONSTS_FS), 12 texels.
    let peaksConsts = null;
    const peaksConstsKey = new Float64Array(33);
    let peaksConstsBy = null;
    function peaksConstsStep(P, pk) {
      if (!P.consts) return;
      const s = pk.stops;
      const b = pk.body;
      let same = peaksConsts?.key === true && peaksConstsBy === pk.light.by;
      const check = (i, v) => {
        if (peaksConstsKey[i] !== v) {
          peaksConstsKey[i] = v;
          same = false;
        }
      };
      check(0, pk.cam.pos[1]);
      check(1, pk.sun[0]); check(2, pk.sun[1]); check(3, pk.sun[2]);
      check(4, pk.moon[0]); check(5, pk.moon[1]); check(6, pk.moon[2]);
      check(7, pk.dir[0]); check(8, pk.dir[1]); check(9, pk.dir[2]);
      for (let i = 0; i < 18; i++) check(10 + i, s[i]);
      check(28, b[0]); check(29, b[1]); check(30, b[2]);
      check(31, pk.light.night);
      if (same) return;
      peaksConstsBy = pk.light.by;
      if (!peaksConsts) {
        gl.activeTexture(gl.TEXTURE0 + PEAKS_SPARE);
        const tex = texture(gl, gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 20, 1, 0, gl.RGBA, gl.FLOAT, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          gl.deleteFramebuffer(fbo);
          gl.deleteTexture(tex);
          P.consts = null;
          return;
        }
        peaksConsts = { tex, fbo, key: null };
      }
      // Its own uniforms, without the constants it makes.
      peaksConsts.key = null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, peaksConsts.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, 20, 1);
      gl.useProgram(P.consts);
      peaksLight(P.consts, pk);
      timed('peaks-consts', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
      peaksConsts.key = true;
    }
    // (0.6.19) Letterbox scissor on the two journeys: top & bottom black bars
    // cover up to 34% of the frame, so passes clip strictly inside them.
    let lbShare = 0;
    let lbPadPx = 0; // safety margin inside bars (full-res device px, covers AO/bloom kernels)
    const lbInset = (th, pad = 0) => (lbShare > 0 ? Math.max(0, Math.floor(lbShare * th) - pad) : 0);
    const lbCssPad = (extraPx = 8) => (lbShare > 0 ? lbInset(h, Math.ceil(((lbPadPx + extraPx) * h) / Math.max(fh(), 1))) : 0);
    function floatTarget(W, H, n, fmts = null) {
      gl.activeTexture(gl.TEXTURE0 + PEAKS_SPARE);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      const texs = [];
      for (let i = 0; i < n; i++) {
        const fmt = fmts?.[i] ?? 'rgba16f';
        const t = texture(gl, fmt === 'rgba8-lin' ? gl.LINEAR : gl.NEAREST);
        if (fmt === 'rgba8' || fmt === 'rgba8-lin') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        else if (fmt === 'r16f') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, W, H, 0, gl.RED, gl.HALF_FLOAT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
        texs.push(t);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      return { fbo, texs };
    }
    function dropTarget(t) {
      if (!t) return;
      for (const x of t.texs) gl.deleteTexture(x);
      gl.deleteFramebuffer(t.fbo);
    }
    // (0.5.13) The frame drawPeaks last prepared the shape in (peaksPrepare).
    let peaksPrepped = -1;
    let peaksFrameNo = 0;
    // (0.5.13) On the climb, the shape before the frame's own pass starts
    // (phones' tile GPUs never store and reload the frame mid-way), skipping
    // the pixels the house's solid depth already covers.
    function peaksPrepare() {
      if (!peaksNow?.behind || peaksNow.skipGeo || noPeaksPrep) return;
      const cull = !noPeaksCull && aoReady && aoPass?.frameOk && aoPass.size[0] === canvas.width && aoPass.size[1] === canvas.height;
      drawPeaks(null, cull ? 'cull' : 'prep');
      // The frame's state back as it was (its passes assume the full
      // viewport and the scene's program; the constants pass left 12 × 1).
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, fw(), fh());
      gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(prog);
      gl.bindVertexArray(null);
    }
    // (0.5.30) Camera orthonormal basis matching GLSL viewRay() for temporal
    // mountain reprojection and analytic below-horizon scissor clipping.
    function camBasis(cam) {
      let fx = cam.look[0] - cam.pos[0], fy = cam.look[1] - cam.pos[1], fz = cam.look[2] - cam.pos[2];
      const fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl; fy /= fl; fz /= fl;
      const rr = cam.right ?? VEC3_NEG_X;
      const d = rr[0] * fx + rr[1] * fy + rr[2] * fz;
      let rx = rr[0] - fx * d, ry = rr[1] - fy * d, rz = rr[2] - fz * d;
      const rl = Math.hypot(rx, ry, rz);
      if (rl > 1e-4) { rx /= rl; ry /= rl; rz /= rl; }
      else {
        const up = Math.abs(fy) > 0.99 ? [0, 0, 1] : [0, 1, 0];
        rx = fy * up[2] - fz * up[1]; ry = fz * up[0] - fx * up[2]; rz = fx * up[1] - fy * up[0];
        const l2 = Math.hypot(rx, ry, rz) || 1;
        rx /= l2; ry /= l2; rz /= l2;
      }
      const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
      const lens = 1 / Math.tan(((cam.fov * Math.PI) / 180) * 0.5);
      return { f: [fx, fy, fz], r: [rx, ry, rz], u: [ux, uy, uz], lens, shift: cam.shift ? [cam.shift[0], cam.shift[1]] : [0, 0] };
    }
    // Lowest fragment row where rd.y >= -minSlope on the flat meadow plateau
    // (<= 16 m above shelf, scaled by height so every clipped ray lands strictly
    // inside the plateau rim — never over the valley during the descent!).
    function horizonClipY(pk, GW, GH) {
      const hAbove = pk.cam.pos[1] - PEAKS_SHELF.y;
      if (!pk.behind || hAbove < -0.5 || hAbove > 16) return 0;
      const b = camBasis(pk.cam);
      if (b.u[1] <= 0.15) return 0;
      const aspect = GW / Math.max(GH, 1);
      const slope = Math.max(0.085, (hAbove + 1.5) / 72);
      const uvYMin = (-b.f[1] * b.lens - slope * Math.hypot(b.lens, aspect)) / b.u[1];
      const yMin = Math.floor(((uvYMin + b.shift[1]) * GH + GH) * 0.5) - 12;
      return Math.max(0, Math.min(GH - 1, yMin));
    }
    function drawPeaks(target = null, prepOnly = false) {
      const pk = peaksNow;
      if (!pk) return false;
      if (pk.behind || pk.a < 1) freePeaksKept();
      const canAsync = (!!extParallel || compilePacer.fences) && !prepOnly && intro?.phase === 'hold' && !frozen && !benchN && !requiredPass;
      const P = peaksPrograms(!canAsync);
      if (P === null) {
        setDs(document.documentElement, 'opening', '3d');
        return true;
      }
      if (!P) return false;
      const prepped = !prepOnly && peaksPrepped === peaksFrameNo;
      if (prepOnly) peaksPrepped = peaksFrameNo;
      // The scroll's stops follow the opening (../../scroll/stops.js).
      setDs(document.documentElement, 'opening', '3d');
      const holdBaking = !introHoldOnly && intro?.phase === 'hold';
      if (!holdBaking) showCanvas();
      // (0.5.3) Its own textures on its own units again: on the desk's
      // paths the house's passes may have bound theirs there.
      const bindTo = (unit, t) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
      };
      if (P.flowTex) bindTo(PEAKS_FLOW, P.flowTex);
      if (peaksBake?.ready) {
        bindTo(PEAKS_HN, peaksBake.near.t);
        bindTo(PEAKS_HF, peaksBake.far.t);
        if (peaksBake.outerReady) bindTo(PEAKS_HO, peaksBake.outer.t);
      }
      if (peaksMoon?.ready) bindTo(PEAKS_MOON, peaksMoon.tex);
      gl.activeTexture(gl.TEXTURE0);
      const half = (n, k) => Math.ceil(n / k);
      // (0.5.13) The target the caller draws into, not a synchronous read.
      const prev = target;
      // (Its targets at the canvas's size; the shape drawn at the frame's
      // scale in their corner while the climb moves, 0.5.17.)
      const W = canvas.width;
      const H = canvas.height;
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.SCISSOR_TEST);
      // During `intro.hold` and `intro.tilt`, the camera only rotates in pitch
      // from a fixed world position; marching the landed (lift = 0) view once
      // during `intro.hold` lets `intro.tilt` reproject it via exact pitch
      // homography (`uGeoTilt`) with zero raymarching during the 2.2 s tilt.
      const introGeoMode = !!(intro && !introHoldOnly && !pk.behind && !frozen && P.geo);
      const geoPk = introGeoMode ? { ...pk, cam: peaksCameraAt(0, 0) } : pk;
      const viewKey = [W, H, introGeoMode ? 1 : frameScale, ...geoPk.cam.pos, ...geoPk.cam.look, ...(geoPk.cam.right ?? []), geoPk.cam.fov, ...(geoPk.cam.shift ?? []), ...geoPk.bearings.flat()].join();
      const makeHor = () => {
        const h = floatTarget(half(W, 2), half(H, 2), 1);
        gl.activeTexture(gl.TEXTURE0 + PEAKS_SPARE);
        gl.bindTexture(gl.TEXTURE_2D, h.texs[0]);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
        return h;
      };
      if (P.geo && !pk.skipGeo && !prepped) {
        if (!peaksGeo || peaksGeo.w !== W || peaksGeo.h !== H) {
          if (peaksGeo) for (const t of [peaksGeo.prev, peaksGeo.prevHor, peaksGeo.coarse, peaksGeo.hor]) dropTarget(t);
          dropTarget(peaksGeo);
          if (peaksGeo?.depth) gl.deleteRenderbuffer(peaksGeo.depth);
          // M3: o1 (T, mh, ao, strata) is strictly [0, 1] → RGBA8 (halves VRAM & BW);
          // coarse stores 1 distance float → R16F (4× smaller); `prev` & `prevHor` are
          // allocated lazily on smooth moves/settles so scroll=0 saves VRAM on mobile GPUs.
          peaksGeo = {
            ...floatTarget(W, H, 2, ['rgba16f', 'rgba8-lin']),
            prev: null,
            prevHor: null,
            coarse: floatTarget(half(W, 4), half(H, 4), 1, ['r16f']),
            hor: makeHor(),
            w: W,
            h: H,
            key: null,
            prevCam: null,
            reproj: false,
            reprojDirty: false,
            slowFrames: 0,
            rung: 0,
            rungHold: 0,
            prevMovePx: Infinity,
            refining: false,
            holdPrev: false,
            holdCurr: false,
            dispScale: 1,
          };
        }
        const moved = peaksGeo.key !== viewKey;
        // Each pass that marches them sets which: all four unless the view
        // just moved and the opening is up.
        const use = moved && peaksShown && !noBearUse ? bearUse(pk) : null;
        if (moved) {
          const pc = peaksGeo.prevCam;
          const camJump = pc ? Math.hypot(geoPk.cam.pos[0] - pc.pos[0], geoPk.cam.pos[1] - pc.pos[1], geoPk.cam.pos[2] - pc.pos[2]) : Infinity;
          const cb = pc ? camBasis(geoPk.cam) : null;
          const angDelta = pc ? Math.hypot(cb.f[0] - pc.f[0], cb.f[1] - pc.f[1], cb.f[2] - pc.f[2]) : Infinity;
          // Normalize screen-space mountain speed to px per 60 Hz frame (16.67 ms)
          // so a single longer frame never looks like a sudden scroll acceleration.
          const rawPx = pc ? (angDelta + camJump / (pk.behind ? 2500 : 1500)) * cb.lens * (H * 0.5) : Infinity;
          const movePx = rawPx * (16.67 / Math.max(lastGap, 4));
          // Gradual progressive settle during Lenis's coasting deceleration tail
          // (only after wheel input pauses > 140 ms on 120 Hz-capable GPUs,
          // `emaGap < 12 ms`): steps smoothly through 2 intermediate rungs
          // (base → +30% → +62%, keeping `uMotion = 1`) and lets the TDR-safe
          // banded settle finish `1.0×` once motion stops. Active steady
          // scrolling stays on rung 0 (`baseScale`) at 120 fps.
          if (intro) {
            peaksGeo.rung = 0;
          } else {
            const inTail = peaksGeo.rung > 0;
            const coasting = performance.now() - lastWheelAt > 140;
            const slowing = inTail ? movePx <= peaksGeo.prevMovePx * 1.02 : movePx < peaksGeo.prevMovePx * 0.96;
            const fastEnough = emaGap < 12;
            const canGradual = coasting && fastEnough && (!pk.behind || frameScale === 1);
            if (canGradual && movePx < 10 && slowing) {
              peaksGeo.slowFrames++;
              const want = movePx < 4.5 ? 2 : movePx < 9 ? 1 : 0;
              if (want > peaksGeo.rung && peaksGeo.slowFrames >= 3 && peaksGeo.rungHold >= 3) {
                peaksGeo.rung++;
                peaksGeo.rungHold = 0;
              } else {
                peaksGeo.rungHold++;
              }
            } else {
              peaksGeo.slowFrames = 0;
              peaksGeo.rung = 0;
              peaksGeo.rungHold = 0;
            }
          }
          peaksGeo.prevMovePx = movePx;
          // Jump straight to an unloaded house (e.g. opening → pool while house
          // is still building without aoPass.depth culling): march in bands
          // without allocating `prev` so Adreno 619 never hits GPU TDR.
          // Never during a flight: (0.6.65) at 4–5 fps every frame of one is
          // over 200 m from the last, and each began the bands again, so the
          // mountains stayed out of the frame until the peaks (Adreno 618).
          const teleport = !frozen && peaksShown && !!pk.behind && !houseComplete && camJump > 200 && moveRun < 2;
          // Keep large Retina / 5K / 6K moving frames inside the 120 Hz (8.33 ms)
          // budget alongside full-res `peaks-lit` (~650k px: ~1003×649 on
          // 1728×1117@2, ~1075×605 on 4K-capped 5K/6K@2), while stepping up
          // through deceleration rungs as Lenis coasts to rest.
          const moveScale = budgetGpu || emaGap > 42 ? 0.35 : W * H > 5_200_000 ? Math.min(0.5, Math.sqrt(650_000 / (W * H))) : 0.5;
          const baseScale = !pk.behind ? moveScale : frameScale < 1 ? frameScale : Math.min(0.55, moveScale * 1.1);
          const rungScale = peaksGeo.rung === 0 ? baseScale
            : peaksGeo.rung === 1 ? baseScale + (1 - baseScale) * 0.30
            : baseScale + (1 - baseScale) * 0.62;
          // (0.5.41, 0.5.42, 0.5.43) Draw the intro's tilt at full size and
          // full march (uMotion = 0) on desktops (`intro.full === true`) so
          // moving and landed frames match; touch devices (`intro.full === false`)
          // run hold and tilt at `moveScale` (0.5×) and refine to 1.0× in
          // TDR-safe bands after landing.
          const keepFull = introLand || (!!intro && !!intro.full);
          const nextScale = (peaksShown || (!!intro && !intro.full)) && !noMotionRes && !frozen && !keepFull
            ? rungScale
            : pk.behind && frameScale < 1 ? frameScale : 1;
          const nextGW = nextScale < 1 ? Math.max(1, Math.ceil(W * nextScale)) : W;
          const nextGH = nextScale < 1 ? Math.max(1, Math.ceil(H * nextScale)) : H;
          peaksGeo.scale = nextScale;
          const hadPrev = !!(peaksGeo.refining && !peaksGeo.ready && peaksGeo.holdPrev && peaksGeo.prev);
          peaksGeo.refining = teleport;
          peaksGeo.holdPrev = false;
          peaksGeo.holdCurr = false;
          // (0.5.30, 0.5.33, 0.5.41) Allocate `prev` lazily on the first smooth
          // move and ping-pong swap for temporal reprojection while moving.
          // If a tiny Lenis tick interrupts a banded settle (`hadPrev`), reuse
          // `prev` without swapping. Skip reprojection on the intro's landing
          // frame (`!introLand`) so resting peaks are always a fresh march, and
          // whenever stepping up in resolution (`pc.gw >= nextGW && pc.gh >= nextGH`).
          const canReproj = !teleport && !noReproj && !frozen && !introLand && peaksShown && (peaksGeo.ready || hadPrev) && !!pc && pc.gw >= nextGW && pc.gh >= nextGH;
          introLand = false;
          if (canReproj && !peaksGeo.prev) peaksGeo.prev = floatTarget(W, H, 2, ['rgba16f', 'rgba8-lin']);
          if (canReproj && peaksGeo.prev) {
            if (!hadPrev) {
              const tfbo = peaksGeo.fbo, ttexs = peaksGeo.texs;
              peaksGeo.fbo = peaksGeo.prev.fbo;
              peaksGeo.texs = peaksGeo.prev.texs;
              peaksGeo.prev.fbo = tfbo;
              peaksGeo.prev.texs = ttexs;
            }
            peaksGeo.reproj = true;
            if (nextScale === 1) peaksGeo.reprojDirty = true;
          } else {
            peaksGeo.reproj = false;
            peaksGeo.reprojDirty = false;
          }
          peaksGeo.key = viewKey;
          peaksGeo.step = 0;
          peaksGeo.ready = false;
        } else if (peaksGeo.ready && !intro && (peaksGeo.scale < 1 || peaksGeo.reprojDirty)) {
          peaksGeo.slowFrames = 0;
          peaksGeo.rung = 0;
          peaksGeo.rungHold = 0;
          // (0.5.33) Settled after a reduced-size scroll (or a 1.0× reprojected
          // slow tail): refine cleanly to fresh 1.0× in bands while holding the
          // completed frame visible in `peaksGeo.prev` + `peaksGeo.prevHor`.
          if (!frozen) {
            if (!peaksGeo.prev) peaksGeo.prev = floatTarget(W, H, 2, ['rgba16f', 'rgba8-lin']);
            if (!peaksGeo.prevHor) peaksGeo.prevHor = makeHor();
            if (peaksGeo.prev) {
              const tfbo = peaksGeo.fbo, ttexs = peaksGeo.texs;
              peaksGeo.fbo = peaksGeo.prev.fbo;
              peaksGeo.texs = peaksGeo.prev.texs;
              peaksGeo.prev.fbo = tfbo;
              peaksGeo.prev.texs = ttexs;
            }
            // Also double-buffer `hor` while refining so the 4 HBANDS passes
            // never overwrite the horizon shadows still displayed by `showPrev`.
            if (peaksGeo.prevHor) {
              const th = peaksGeo.hor;
              peaksGeo.hor = peaksGeo.prevHor;
              peaksGeo.prevHor = th;
            }
            peaksGeo.dispScale = peaksGeo.scale;
            peaksGeo.refining = true;
            peaksGeo.holdPrev = !!peaksGeo.prev;
            peaksGeo.holdCurr = false;
          } else {
            peaksGeo.refining = false;
            peaksGeo.holdPrev = false;
            peaksGeo.holdCurr = false;
          }
          peaksGeo.scale = 1;
          peaksGeo.reproj = false;
          peaksGeo.reprojDirty = false;
          peaksGeo.step = 0;
          peaksGeo.ready = false;
        } else if (peaksGeo.ready && peaksGeo.use) {
          peaksGeo.slowFrames = 0;
          peaksGeo.rung = 0;
          peaksGeo.rungHold = 0;
          // Settled: the horizons again, toward all four (banded when live).
          peaksGeo.dispScale = peaksGeo.scale;
          peaksGeo.refining = !frozen;
          peaksGeo.holdPrev = false;
          peaksGeo.holdCurr = !frozen;
          peaksGeo.reproj = false;
          peaksGeo.step = 1 + 8;
          peaksGeo.ready = false;
        } else if (peaksGeo.scale === undefined) {
          peaksGeo.scale = pk.behind && frameScale < 1 ? frameScale : 1;
        }
        const GW = peaksGeo.scale < 1 ? Math.max(1, Math.ceil(W * peaksGeo.scale)) : W;
        const GH = peaksGeo.scale < 1 ? Math.max(1, Math.ceil(H * peaksGeo.scale)) : H;
        const clipY = horizonClipY(geoPk, GW, GH);
        const BANDS = 8;
        const HBANDS = 4;
        const STEPS = 1 + BANDS + HBANDS;
        const all = (peaksShown || (!touchDevice && intro?.phase === 'hold')) && (!peaksGeo.refining || frozen);
        // The bake first, a band a frame; the sky shows meanwhile.
        const baked = peaksBakeStep(P);
        // (0.6.60) Overlapped, every band in one frame, a flush each.
        const burst = !all && overlapping();
        while (baked && !peaksGeo.ready) {
          for (const unit of [PEAKS_G0, PEAKS_G1, PEAKS_G2, PEAKS_BASE, PEAKS_MIST]) {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, null);
          }
          gl.activeTexture(gl.TEXTURE0);
          const k = peaksGeo.step;
          if (k === 0) {
            const cw = half(GW, 4), ch = half(GH, 4);
            const lbC = lbInset(ch, Math.ceil((lbPadPx * ch) / Math.max(H, 1)) + 2);
            const cy0 = Math.max(clipY > 0 ? Math.max(0, Math.floor(clipY / 4) - 1) : 0, lbC);
            const cy1 = ch - lbC;
            gl.bindFramebuffer(gl.FRAMEBUFFER, peaksGeo.coarse.fbo);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
            gl.viewport(0, 0, cw, ch);
            drop(gl.COLOR_ATTACHMENT0);
            if (cy1 > cy0) {
              const sc = cy0 > 0 || cy1 < ch;
              if (sc) {
                gl.enable(gl.SCISSOR_TEST);
                gl.scissor(0, cy0, cw, cy1 - cy0);
              }
              gl.useProgram(P.coarse);
              peaksView(P.coarse, geoPk);
              gl.uniform2f(peaksU(P.coarse)('uFull'), GW, GH);
              timed('peaks-coarse', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
              if (sc) gl.disable(gl.SCISSOR_TEST);
            }
          } else if (k <= BANDS) {
            gl.activeTexture(gl.TEXTURE0 + PEAKS_G2);
            gl.bindTexture(gl.TEXTURE_2D, peaksGeo.coarse.texs[0]);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindFramebuffer(gl.FRAMEBUFFER, peaksGeo.fbo);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
            gl.viewport(0, 0, GW, GH);
            // (0.5.10) Once the opening is shown, a new view is drawn whole
            // in one pass, not in bands.
            const whole = all && k === 1;
            const lbG = lbInset(GH, Math.ceil((lbPadPx * GH) / Math.max(H, 1)) + 10);
            const y0 = Math.max(clipY, lbG, whole ? 0 : Math.floor(((k - 1) * GH) / BANDS));
            const y1 = Math.min(GH - lbG, whole ? GH : Math.floor((k * GH) / BANDS));
            // (0.5.13, 0.5.33) Behind the house: only where its solid depth leaves
            // the far plane (works for both whole draws and banded 1.0× refinement).
            const cull = prepOnly === 'cull' && P.geoFar && peaksGeo.scale === frameScale && !!aoPass?.depth;
            if (whole) peaksGeo.step = BANDS;
            if (cull) {
              gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, aoPass.depth);
              if (k === 1) {
                gl.clearColor(0, 0, 0, 0);
                gl.clear(gl.COLOR_BUFFER_BIT);
              }
            } else if (whole) drop(gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1);
            if (y1 > y0) {
              gl.enable(gl.SCISSOR_TEST);
              gl.scissor(0, y0, GW, y1 - y0);
              if (cull) {
                gl.enable(gl.DEPTH_TEST);
                gl.depthFunc(gl.LEQUAL);
                gl.depthMask(false);
              }
              // (Behind the house the depth buffer is the house's own: the
              // full program alone.)
              if (peaksLean && !cull) peaksGeo.depth ??= leanDepthFor(W, H);
              peaksShape(cull ? P.geoFar : P.geo, cull ? null : peaksLean, peaksGeo.depth, G => {
                gl.useProgram(G);
                peaksView(G, geoPk, cull);
                gl.uniform2f(peaksU(G)('uRes'), GW, GH);
                gl.uniform1f(peaksU(G)('uMotion'), peaksGeo.scale < 1 ? 1 : 0);
                gl.uniform1i(peaksU(G)('uCoarse'), PEAKS_G2);
                // (0.5.28, 0.5.29) When marching at reduced scale behind the house
                // (aoPass.depth cannot attach), cull full-res blocks covered by uPeakAO.
                const aoCull = !cull && prepOnly === 'cull' && peaksGeo.scale < frameScale && !!aoPass?.tex;
                gl.uniform1f(peaksU(G)('uPeakAOOn'), aoCull ? 1 : 0);
                if (aoCull) {
                  gl.activeTexture(gl.TEXTURE13);
                  gl.bindTexture(gl.TEXTURE_2D, aoPass.tex);
                  gl.activeTexture(gl.TEXTURE0);
                  gl.uniform1i(peaksU(G)('uPeakAO'), 13);
                  gl.uniform1f(peaksU(G)('uPeakAOScale'), peaksGeo.scale / frameScale);
                  gl.uniform2i(peaksU(G)('uPeakAOSize'), aoPass.size[0], aoPass.size[1]);
                }
                // (0.5.30) Temporal reprojection from previous frame's G-buffer.
                const reprojOn = !!(peaksGeo.reproj && peaksGeo.prevCam && peaksGeo.prev);
                gl.uniform1f(peaksU(G)('uReprojOn'), reprojOn ? 1 : 0);
                if (reprojOn) {
                  const pc = peaksGeo.prevCam;
                  gl.activeTexture(gl.TEXTURE0 + PEAKS_BASE);
                  gl.bindTexture(gl.TEXTURE_2D, peaksGeo.prev.texs[0]);
                  gl.activeTexture(gl.TEXTURE0 + PEAKS_MIST);
                  gl.bindTexture(gl.TEXTURE_2D, peaksGeo.prev.texs[1]);
                  gl.activeTexture(gl.TEXTURE0);
                  gl.uniform1i(peaksU(G)('uPrevG0'), PEAKS_BASE);
                  gl.uniform1i(peaksU(G)('uPrevG1'), PEAKS_MIST);
                  gl.uniform3fv(peaksU(G)('uPrevCam'), pc.pos);
                  gl.uniform3fv(peaksU(G)('uPrevF'), pc.f);
                  gl.uniform3fv(peaksU(G)('uPrevR'), pc.r);
                  gl.uniform3fv(peaksU(G)('uPrevU'), pc.u);
                  gl.uniform1f(peaksU(G)('uPrevLens'), pc.lens);
                  gl.uniform2fv(peaksU(G)('uPrevShift'), pc.shift);
                  gl.uniform2f(peaksU(G)('uPrevRes'), pc.gw, pc.gh);
                }
              });
              gl.disable(gl.SCISSOR_TEST);
              if (cull) {
                gl.disable(gl.DEPTH_TEST);
                gl.depthMask(true);
                gl.depthFunc(gl.LESS);
              }
            }
            if (cull) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
          } else {
            const hw = half(GW, 2);
            const hh = half(GH, 2);
            const hyMin = clipY > 0 ? Math.max(0, Math.floor(clipY / 2) - 1) : 0;
            const b = k - BANDS - 1;
            gl.activeTexture(gl.TEXTURE0 + PEAKS_G0);
            gl.bindTexture(gl.TEXTURE_2D, peaksGeo.texs[0]);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindFramebuffer(gl.FRAMEBUFFER, peaksGeo.hor.fbo);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
            gl.viewport(0, 0, hw, hh);
            const whole = all && b === 0;
            const lbH = lbInset(hh, Math.ceil((lbPadPx * hh) / Math.max(H, 1)) + 4);
            const y0 = Math.max(hyMin, lbH, whole ? 0 : Math.floor((b * hh) / HBANDS));
            const y1 = Math.min(hh - lbH, whole ? hh : Math.floor(((b + 1) * hh) / HBANDS));
            if (whole) {
              drop(gl.COLOR_ATTACHMENT0);
              peaksGeo.step = STEPS - 1;
            }
            if (y1 > y0) {
              gl.enable(gl.SCISSOR_TEST);
              gl.scissor(0, y0, hw, y1 - y0);
              gl.useProgram(P.hor);
              peaksView(P.hor, geoPk);
              gl.uniform1i(peaksU(P.hor)('uG0'), PEAKS_G0);
              gl.uniform2f(peaksU(P.hor)('uRes'), GW, GH);
              gl.uniform4fv(peaksU(P.hor)('uBearUse'), use ?? BEAR_ALL);
              peaksGeo.use = use;
              timed('peaks-hor', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
              gl.disable(gl.SCISSOR_TEST);
            }
          }
          gl.viewport(0, 0, W, H);
          peaksGeo.step++;
          if (peaksGeo.step >= STEPS) {
            peaksGeo.ready = true;
            peaksGeo.refining = false;
            peaksGeo.holdPrev = false;
            peaksGeo.holdCurr = false;
            peaksGeo.dispScale = peaksGeo.scale;
            const cb = camBasis(geoPk.cam);
            peaksGeo.prevCam = {
              pos: [geoPk.cam.pos[0], geoPk.cam.pos[1], geoPk.cam.pos[2]],
              f: cb.f, r: cb.r, u: cb.u, lens: cb.lens, shift: cb.shift,
              gw: GW, gh: GH, behind: !!geoPk.behind,
            };
            if (!peaksShown) {
              peaksShown = true;
              peaksReadyAt = performance.now();
              if (!intro) preparation.resume();
            }
          }
          if (burst) gl.flush();
          else if (!all) break;
        }
        // (0.5.13) For the harness: the shape's scale (½ while the flight
        // moves, 1 once the 1.0× settle completes; parity checks it after a scroll).
        const showPrev = !!(peaksGeo.refining && !peaksGeo.ready && peaksGeo.holdPrev && peaksGeo.prev);
        setDs(document.documentElement, 'peaksScale', String(showPrev ? peaksGeo.dispScale : peaksGeo.scale));
        peaksReveal = peaksReadyAt ? (frozen || introUsed ? 1 : Math.min(1, (performance.now() - peaksReadyAt) / 550)) : 0;
        const srcGeo = showPrev ? peaksGeo.prev : peaksGeo;
        const srcHor = showPrev && peaksGeo.prevHor ? peaksGeo.prevHor : peaksGeo.hor;
        gl.activeTexture(gl.TEXTURE0 + PEAKS_G0);
        gl.bindTexture(gl.TEXTURE_2D, srcGeo.texs[0]);
        gl.activeTexture(gl.TEXTURE0 + PEAKS_G1);
        gl.bindTexture(gl.TEXTURE_2D, srcGeo.texs[1]);
        gl.activeTexture(gl.TEXTURE0 + PEAKS_G2);
        gl.bindTexture(gl.TEXTURE_2D, srcHor.texs[0]);
        gl.activeTexture(gl.TEXTURE0);
      } else if (prepped && peaksGeo) {
        // Prepared before the frame: its targets back on their units.
        const showPrev = !!(peaksGeo.refining && !peaksGeo.ready && peaksGeo.holdPrev && peaksGeo.prev);
        const srcGeo = showPrev ? peaksGeo.prev : peaksGeo;
        const srcHor = showPrev && peaksGeo.prevHor ? peaksGeo.prevHor : peaksGeo.hor;
        for (const [unit, t] of [[PEAKS_G0, srcGeo.texs[0]], [PEAKS_G1, srcGeo.texs[1]], [PEAKS_G2, srcHor.texs[0]]]) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, t);
        }
        gl.activeTexture(gl.TEXTURE0);
      }
      peaksConstsStep(P, pk);
      if (prepOnly) return true;
      // (0.6.22) While the canvas stays hidden behind the matching CSS sky
      // backdrop during `intro.hold` and baking/marching mountains, skip
      // full-screen `peaks-lit` / `peaks-mix` shading (saves 250–350 ms per
      // hold frame on budget mobile GPUs, slashing 8–12 s holds by 50–75%).
      if (!introHoldOnly && intro?.phase === 'hold') {
        const outerDone = !!peaksBake && (!peaksBake.outer || peaksBake.outerReady);
        // Pre-warm the `peaks-lit` PSO with a 1×1 scissored draw while hidden
        // behind the CSS sky backdrop so frame 1 of `intro.tilt` never pays a
        // synchronous driver pipeline compile spike.
        if (!peaksDirectWarmed && peaksShown && (P.direct || P.all)) {
          peaksDirectWarmed = true;
          const L = P.direct || P.all;
          gl.useProgram(L);
          gl.bindFramebuffer(gl.FRAMEBUFFER, prev);
          gl.viewport(0, 0, W, H);
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(0, 0, 1, 1);
          peaksLight(L, pk, introGeoMode && peaksGeo?.ready ? (introLift * Math.PI) / 180 : 0);
          peaksFlow(L);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.disable(gl.SCISSOR_TEST);
        }
        if (peaksShown && outerDone && !introFence) {
          if (!intro.full && !noMotionRes && !frozen) deskFrameTarget();
          introFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
        }
        gl.useProgram(prog);
        return true;
      }
      showCanvas();
      const tiltRad = introGeoMode && peaksGeo?.ready && intro?.phase === 'tilt' ? (introLift * Math.PI) / 180 : 0;
      // The drop (the camera moving) or no float targets: light and
      // composite in one, straight onto the frame.
      const key = [viewKey, tiltRad, peaksGeo?.ready, peaksReveal, ...pk.sun, ...pk.moon, ...pk.stops, ...pk.body, pk.light.night, pk.light.glow, peaksLapse, !!peaksMoon?.ready].join();
      // While the light is changing (a switch), one pass a frame is cheaper
      // than storing the parts and compositing them; they're stored once it
      // settles.
      const changing = key !== peaksLastKey;
      peaksLastKey = key;
      // (0.5.3) Behind the desk's scene: on the far plane, under its depth.
      if (pk.behind) {
        if (!P.behind) peaksFar(true);
        if (!P.behind) return false;
        gl.useProgram(P.behind);
        gl.bindFramebuffer(gl.FRAMEBUFFER, prev);
        const bw = fw(), bh = fh();
        gl.viewport(0, 0, bw, bh);
        const lbB = lbInset(bh, lbPadPx);
        if (lbB > 0) {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(0, lbB, bw, bh - 2 * lbB);
        }
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(false);
        peaksLight(P.behind, pk, 0, true);
        peaksFlow(P.behind);
        timed('peaks-behind', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
        if (lbB > 0) gl.disable(gl.SCISSOR_TEST);
        gl.depthMask(true);
        gl.depthFunc(gl.LESS);
        gl.useProgram(prog);
        return true;
      }
      if (pk.a < 1 || !P.lit || changing) {
        const L = P.direct || P.all;
        // (0.6.65) The flight down too, at the motion scale (peaksMoveScale):
        // its light is a budget phone's dearest draw (140 ms at full size on
        // an Adreno 619), and was drawn full size however far behind it fell.
        const lowRes = intro ? (intro.phase === 'tilt' && !intro.full ? introTiltScale : 1) : peaksMoveScale;
        const tiltTgt = !prev && lowRes < 1 && pk.a >= 1 ? deskFrameTarget() : null;
        if (tiltTgt) {
          const prevFS = frameScale;
          frameScale = lowRes;
          const sw = fw(), sh = fh();
          gl.useProgram(L);
          gl.bindFramebuffer(gl.FRAMEBUFFER, tiltTgt.fbo);
          drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
          gl.viewport(0, 0, sw, sh);
          // Not under the film bars (their own padding, in this size's px).
          const lbS = Math.floor(lbInset(H, lbPadPx) * (sh / H));
          if (lbS > 0) {
            gl.enable(gl.SCISSOR_TEST);
            gl.scissor(0, lbS, sw, sh - 2 * lbS);
          }
          peaksLight(L, pk, tiltRad);
          peaksFlow(L);
          timed('peaks-lit', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
          if (lbS > 0) gl.disable(gl.SCISSOR_TEST);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tiltTgt.fbo);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
          gl.blitFramebuffer(0, 0, sw, sh, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR);
          gl.bindFramebuffer(gl.FRAMEBUFFER, tiltTgt.fbo);
          drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          frameScale = prevFS;
          gl.viewport(0, 0, W, H);
          gl.useProgram(prog);
          return true;
        }
        gl.useProgram(L);
        gl.bindFramebuffer(gl.FRAMEBUFFER, prev);
        gl.viewport(0, 0, W, H);
        const lbL = lbInset(H, lbPadPx);
        if (lbL > 0) {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(0, lbL, W, H - 2 * lbL);
        }
        if (pk.a < 1) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        }
        peaksLight(L, pk, tiltRad);
        peaksFlow(L);
        timed('peaks-lit', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
        if (lbL > 0) gl.disable(gl.SCISSOR_TEST);
        gl.disable(gl.BLEND);
        gl.useProgram(prog);
        return true;
      }
      // At rest: the light (both parts) only when it changes; then every
      // frame just the composite that moves the mist over them.
      if (!peaksKept || peaksKept.w !== W || peaksKept.h !== H) {
        if (peaksKept) {
          for (const t of peaksKept.texs) gl.deleteTexture(t);
          gl.deleteFramebuffer(peaksKept.fbo);
        }
        gl.activeTexture(gl.TEXTURE0 + PEAKS_SPARE);
        const texs = [0, 1].map(() => {
          const t = texture(gl, gl.NEAREST);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          return t;
        });
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        texs.forEach((t, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, t, 0));
        peaksKept = { texs, fbo, w: W, h: H, key: null };
      }
      if (peaksKept.key !== key) {
        for (const unit of [PEAKS_BASE, PEAKS_MIST]) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, null);
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, peaksKept.fbo);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        drop(gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1);
        gl.viewport(0, 0, W, H);
        gl.useProgram(P.lit);
        peaksLight(P.lit, pk, 0, false, true);
        timed('peaks-kept', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
        peaksKept.key = key;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, prev);
      gl.viewport(0, 0, W, H);
      gl.activeTexture(gl.TEXTURE0 + PEAKS_BASE);
      gl.bindTexture(gl.TEXTURE_2D, peaksKept.texs[0]);
      gl.activeTexture(gl.TEXTURE0 + PEAKS_MIST);
      gl.bindTexture(gl.TEXTURE_2D, peaksKept.texs[1]);
      gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(P.mix);
      peaksView(P.mix, pk);
      peaksFlow(P.mix);
      const um = peaksU(P.mix);
      gl.uniform1i(um('uBase'), PEAKS_BASE);
      gl.uniform1i(um('uMist'), PEAKS_MIST);
      gl.uniform1f(um('uA'), 1);
      timed('peaks-mix', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
      gl.useProgram(prog);
      return true;
    }

    // Adaptive motion-only frame-time EMA + hysteresis scale for struggling GPUs:
    // fast GPUs hitting their display refresh stay at 1.0× even while moving;
    // phones/laptops falling behind vsync step `frameScale` down smoothly while
    // moving (0.84× / 0.72× / 0.55×) and snap straight back to bit-exact 1.0×
    // the instant scrolling settles (`0` changed pixels on settled frames).
    let moveEma = 0;
    let motionTier = 0; // 0: 1.0, 1: 0.84, 2: 0.72, 3: 0.55
    let motionBad = 0;
    let motionGood = 0;
    let motionDire = 0;
    let wasBusyMove = false;
    let lastCausticsAt = 0;
    const MOTION_SCALES = [1, 0.84, 0.72, 0.55];
    let lastCamAt = null;
    function climbScale() {
      const d = getDescent();
      const at = `${d.about},${d.desk},${d.contact}`;
      const moving = lastCamAt !== null && at !== lastCamAt;
      lastCamAt = at;
      moveRun = moving ? moveRun + 1 : 0;
      peaksMoveScale = (moving || !!orbit) && !noMotionRes && !intro && peaksNow && !peaksNow.behind ? MOTION_SCALES[motionTier] : 1;
      if (!moving || noMotionRes || noEarlyZ || frozen || orbit || (peaksNow && !peaksNow.behind)) return 1;
      if (climbRes && !noHouse && !noDesk && !noAO && d.contact > 0 && houseSeen
        && !!aoPass?.frameOk && aoPass.size[0] === canvas.width && aoPass.size[1] === canvas.height) {
        return 0.5;
      }
      if (motionTier > 0 && deskTargetOk() && (houseSeen || deskSeen || !!grassAt || meadowShown)) {
        return MOTION_SCALES[motionTier];
      }
      return 1;
    }
    /**
     * (2026-12-25) Only the laptop's screen, or (2026-12-26) the Duo, over the
     * kept frame: the camera still, nothing else due. Drawn as the live screen is over the still
     * frame (drawLiveDevice): on its own depth, so a blade in front of it
     * stays. False when there's no frame to draw over: draw it all.
     */
    function drawScreenOnly(held = false) {
      const ft = keptFrame;
      if (!ft || !meadowAt || ft.size[0] !== canvas.width || ft.size[1] !== canvas.height) return false;
      const wasRequired = requiredPass;
      requiredPass = true;
      try {
        if (!held && !timed('screen', () => drawDeviceScreen(performance.now()))) return false;
        // Nothing on it moved: the canvas keeps the frame it shows.
        if (screenRedraws === keptScreenGen) return true;
        keptScreenGen = screenRedraws;
        screenOnlyDraws++;
        frameInTarget = ft;
        gl.bindFramebuffer(gl.FRAMEBUFFER, ft.fbo);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.disable(gl.SCISSOR_TEST);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(false);
        timed('screen-only', () => (meadowAt.device === 'tablet' ? drawTablet(true) : drawLaptop(true)));
        gl.depthMask(true);
        gl.depthFunc(gl.LESS);
        gl.disable(gl.DEPTH_TEST);
        keepFrame = true;
        showFrame();
        return true;
      } finally {
        keepFrame = false;
        requiredPass = wasRequired;
      }
    }
    /**
     * Whether something see-through can stand between the camera and the
     * screen (the mug's steam, a firefly close by): drawn over it and not in
     * the depth, it would be wiped by the screen drawn alone.
     */
    function overScreen() {
      const onDuo = meadowAt.device === 'tablet';
      const q = onDuo ? duoQuad : screenQuad;
      if (!q) return true;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i += 2) {
        x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]);
        y0 = Math.min(y0, q[i + 1]); y1 = Math.max(y1, q[i + 1]);
      }
      if (onDuo) {
        // The Duo is redrawn whole, its glass and titanium border too.
        const mx = (x1 - x0) * 0.05;
        const my = (y1 - y0) * 0.05;
        x0 -= mx; x1 += mx; y0 -= my; y1 += my;
      }
      const { pitch: P, cm: c } = meadowAt;
      const hits = (x, y, z, r) => {
        const px = x - c.x, py = y - c.y, pz = z - c.z;
        const qx = px * P.yc - pz * P.ys;
        const qz = px * P.ys + pz * P.yc;
        const d = -py * P.sin + qz * P.cos;
        if (d <= 0.02) return d > -r;
        const f = (P.f * P.zoom) / d;
        const sx = P.sx + qx * f;
        const sy = P.sy + (-py * P.cos - qz * P.sin) * f;
        const m = r * f;
        return sx + m > x0 && sx - m < x1 && sy + m > y0 && sy - m < y1;
      };
      if (steamSeen && !noProps) {
        const [lo, hi] = STEAM_BOX;
        for (let y = lo[1]; y <= hi[1]; y += 0.05) if (hits((lo[0] + hi[0]) / 2, y, (lo[2] + hi[2]) / 2, (hi[0] - lo[0]) / 2)) return true;
      }
      const flies = fliesOn ? birdFlocks.firefly : null;
      if (flies && D) {
        // As far as the screen's own far corner.
        const at = onDuo ? TABLET.at : LAPTOP.at;
        const far = Math.hypot(at[0] - c.x, at[1] - c.y, at[2] - c.z) + 0.3;
        for (let o = 0; o < flies.length; o += D.BIRD_INSTANCE) {
          if (Math.hypot(flies[o] - c.x, flies[o + 1] - c.y, flies[o + 2] - c.z) < far && hits(flies[o], flies[o + 1], flies[o + 2], 0.1)) return true;
        }
      }
      return false;
    }
    function draw(vs) {
      peaksFrameNo++;
      keptFrame = null;
      // (frameScale is decided in the tick, before rebuild() sends the
      // scene's resolution from it.)
      setDs(document.documentElement, 'frameScale', String(frameScale));
      const wasRequired = requiredPass;
      requiredPass = true;
      try {
        const rawLb = frozen || onHouseRoute || restFrame ? 0 : sceneBarShare(w, h, getDescent());
        lbShare = rawLb > 0.005 ? rawLb : 0;
        const dprNow = fw() / Math.max(w, 1);
        lbPadPx = houseSeen && houseNight() > 0.01 && !noBloom ? Math.ceil(24 * dprNow) : Math.ceil(6 * dprNow);
        gl.disable(gl.SCISSOR_TEST);
        // (0.6.65) The first frame back over the peaks: its size was chosen
        // by the last one's view, over the meadow (climbScale). The opening
        // is drawn straight onto the canvas, so at that size it filled only
        // its corner: at full size, its light at the motion scale instead.
        if (frameScale < 1 && peaksNow?.a >= 1 && !peaksNow.behind) {
          frameScale = 1;
          setDs(document.documentElement, 'frameScale', '1');
          if (!intro) peaksMoveScale = MOTION_SCALES[motionTier];
          if (prog) {
            gl.useProgram(prog);
            gl.uniform2f(uniform('uRes'), fw(), fh());
            gl.uniform1f(uniform('uDpr'), fw() / w);
          }
        }
        gl.viewport(0, 0, fw(), fh());
        // (0.5.3) Over the drop the 3D opening is the whole frame.
        if (peaksNow?.a >= 1 && !peaksNow.behind) {
          if (!intro) {
            if (peaksMoveScale >= 1 && (still || stillWorld || deskFrame)) freeStill();
            else if (still || stillWorld) {
              deleteStillBuf(still);
              deleteStillBuf(stillWorld);
              still = null;
              stillWorld = null;
              stillKey = null;
              stillWorldKey = null;
              stillFrameKey = null;
              stillFrameRect = null;
              stillScreenGen = -1;
              stillWorldScreenGen = -1;
              bloomStillKey = null;
              glassCopyKey = null;
            }
          }
          // (0.6.50) Only on touch devices (the memory-tight ones: the M32,
          // the iPhone 13's lost context), and only after 6 s parked at rest,
          // so a quick trip back to the house never pays the rebuild.
          if (touchDevice && restFrame && !orbit && !intro && !houseSeen && !lawnSeen && !meadowAt && housePipelinesWarmed) {
            const nowT = performance.now();
            if (!houseOffSince) houseOffSince = nowT;
            else if (nowT - houseOffSince > 6000) freeHouseTargets();
          } else {
            houseOffSince = 0;
          }
          peaksSkipSince = 0;
          peaksOffSince = 0;
          gl.disable(gl.DEPTH_TEST);
          if (drawPeaks()) {
            lastDrawn = vs;
            return;
          }
        }
        // Release heavy house offscreen targets while parked on the Desk/OS
        // (`!houseSeen && !lawnSeen`) on touch devices so OS apps & WebGL don't
        // share peak VRAM (iPhone 13 sideways context loss).
        if (touchDevice && restFrame && !orbit && !intro && !houseSeen && !lawnSeen && housePipelinesWarmed) {
          const nowT = performance.now();
          if (!houseOffSince) houseOffSince = nowT;
          else if (nowT - houseOffSince > 4000) freeHouseTargets();
        } else {
          houseOffSince = 0;
        }
        // Release reprojection history & main `peaksGeo` targets only when
        // parked at rest (never mid-glide across `deskToScreen → climb`, which
        // previously destroyed and synchronously reallocated `peaksGeo.prev`).
        if (peaksGeo) {
          if (!peaksNow) {
            if (restFrame && !orbit && !intro) {
              const nowT = performance.now();
              if (!peaksOffSince) peaksOffSince = nowT;
              else if (touchDevice && nowT - peaksOffSince > 3500) {
                freePeaksGeo();
              } else if (nowT - peaksOffSince > 1500 && (peaksGeo.prev || peaksGeo.prevHor)) {
                dropTarget(peaksGeo.prev);
                dropTarget(peaksGeo.prevHor);
                peaksGeo.prev = null;
                peaksGeo.prevHor = null;
                peaksGeo.holdPrev = false;
              }
            } else {
              peaksOffSince = 0;
            }
            peaksSkipSince = 0;
          } else if (peaksNow.behind && peaksNow.skipGeo && houseSeen && poolSeen && restFrame && !orbit) {
            peaksOffSince = 0;
            const nowT = performance.now();
            if (!peaksSkipSince) peaksSkipSince = nowT;
            else if (touchDevice && nowT - peaksSkipSince > 8000) {
              // (0.6.50) The peaks' main targets: touch only, after 8 s at rest.
              freePeaksGeo();
            } else if (nowT - peaksSkipSince > 1500 && (peaksGeo.prev || peaksGeo.prevHor)) {
              dropTarget(peaksGeo.prev);
              dropTarget(peaksGeo.prevHor);
              peaksGeo.prev = null;
              peaksGeo.prevHor = null;
              peaksGeo.holdPrev = false;
            }
          } else {
            peaksSkipSince = 0;
            peaksOffSince = 0;
          }
        } else {
          peaksSkipSince = 0;
          peaksOffSince = 0;
        }
        if (!peaksCovers2D() && ensureMistProg()) {
          gl.useProgram(prog);
          gl.uniform1f(uniform('uSkyT'), skyT);
          for (let i = 0; i < vs.length; i++) {
            const v = vs[i];
            const off = i * 4;
            veilPos[off] = v[0];
            veilPos[off + 1] = v[1];
            veilPos[off + 2] = v[2];
            veilPos[off + 3] = v[3];
            veilAlphaBuf[i] = v[4];
          }
          gl.uniform4fv(uniform('uVeil'), veilPos);
          gl.uniform1fv(uniform('uVeilA'), veilAlphaBuf);
        }
        const prints = printsNow();
        // (0.4.18, 0.4.36) Mirror probes: warmed in idle queue; at rest, step if any face is still needed.
        probing = !dirty && settled() && !!meadowAt && !noDesk && !noHouse && houseSeen && probeStep(false);
        const deskOn = !!meadowAt && !noDesk && !!deskProgram(true);
        // (0.5.19) At rest, the kept still frame when its key holds (both at
        // the pool hold via aoPass.frame and at the desk hold via deskFrame).
        // Wait until any banded 1.0× mountain refinement finishes before baking
        // `still`, so `stillHit` can never freeze half-res or unready peaks.
        const peaksSettled = !peaksNow?.behind || peaksNow.skipGeo || !peaksMode?.geo || (!!peaksGeo?.ready && peaksGeo.scale === 1 && !peaksGeo.reprojDirty && !peaksGeo.use && !peaksGeo.refining);
        const stillOk = restFrame && !noStill && !probing && deskOn && !!meadowAt && frameScale === 1 && !noEarlyZ && peaksSettled && (houseSeen ? (!noHouse && !noAO && !!aoPass?.frameOk) : deskSeen);
        if (!stillOk) {
          stillKey = null;
          stillWorldKey = null;
          bloomStillKey = null;
          glassCopyKey = null;
        }
        const stillWorldOk = stillOk && !noStillWorld && prints.n === 0;
        const keyNow = stillOk ? stillKeyNow(stillWorldOk) : null;
        stillHit = stillOk && stillKey !== null && stillKey === keyNow && !!still && still.size[0] === canvas.width && still.size[1] === canvas.height;
        const worldKeyNow = stillWorldOk ? stillWorldKeyNow(keyNow) : null;
        stillWorldHit = stillWorldOk && stillHit && stillWorldKey !== null && stillWorldKey === worldKeyNow && !!stillWorld && stillWorld.size[0] === canvas.width && stillWorld.size[1] === canvas.height;
        // (0.4.2) Offscreen house passes (shadow map, AO depth, pool reflection)
        // run before the default framebuffer pass starts so mobile tile GPUs
        // never spill and reload tile memory mid-frame.
        if (!stillHit && deskOn && !noHouse && (houseSeen || lawnSeen) && meadowAt?.colours) {
          const hg = houseProgram(false);
          const sh = houseShadow(false);
          if (hg && sh) houseShadowMap(hg, sh, meadowAt.colours);
        }
        // (Kept: the AO's texture is the last one drawn, read only by the
        // house, which the kept frame holds.)
        aoReady = (stillHit && houseSeen) || (!!meadowAt && !noDesk && !noHouse && !noAO && houseSeen && timed('house-depth-ao', drawHouseDepth));
        const nowReflect = performance.now();
        const skipReflectMotion = !stillHit && !restFrame && !frozen && !orbit && touchDevice && motionTier >= 2 && poolSeen;
        const reuseReflect = !stillHit && !restFrame && !frozen && !orbit && touchDevice && !skipReflectMotion && reflectKept && poolSeen && !!reflect && deskOn && !noHouse && !noGlass && !noMirror && houseSeen
          && ((reflectScrollTick % 2 === 1) || (nowReflect - lastReflectAt < 1000 / 30 - 2));
        if (restFrame || frozen || orbit || !poolSeen || skipReflectMotion) reflectScrollTick = 0;
        let mirroredPool;
        if (stillHit) {
          mirroredPool = reflectKept;
        } else if (skipReflectMotion) {
          reflectKept = false;
          mirroredPool = false;
        } else if (reuseReflect) {
          reflectScrollTick++;
          gl.activeTexture(gl.TEXTURE12);
          gl.bindTexture(gl.TEXTURE_2D, reflect.tex);
          gl.activeTexture(gl.TEXTURE0);
          mirroredPool = reflectKept;
        } else {
          reflectKept = deskOn && !noHouse && !noGlass && houseSeen && drawPoolReflection();
          if (reflectKept) {
            lastReflectAt = nowReflect;
            if (!restFrame && !frozen && !orbit && touchDevice) reflectScrollTick++;
          } else {
            reflectScrollTick = 0;
          }
          mirroredPool = reflectKept;
        }
        if (!(stillHit && stillHasPeaks && peaksSettled)) peaksPrepare();
        const deviceScreenDrawn = deskOn && deskSeen && !noLaptop && timed('screen', () => drawDeviceScreen(performance.now()));
        const grassOn = !!grassAt && !!grassProgram(true);
        // (0.3.5) The trees show as soon as the meadow's paint does. Let treeWorker
        // finish off-thread on live loads instead of rebuilding 20 MB on main thread.
        const treesOn = !!meadowAt?.mist && meadowShown && meadowAt.a > 0.01 && !noTrees && !!treeProgram(frozen);
        if (!grassOn && !treesOn && !deskOn) {
          if (frameScale < 1) {
            frameScale = 1;
            setDs(document.documentElement, 'frameScale', '1');
            gl.viewport(0, 0, fw(), fh());
            if (prog) {
              gl.useProgram(prog);
              gl.uniform2f(uniform('uRes'), fw(), fh());
              gl.uniform1f(uniform('uDpr'), fw() / w);
            }
          }
          gl.disable(gl.DEPTH_TEST);
          // (0.5.0) Over the clouds the 3D opening covers every pixel.
          if (!(peaksNow?.a >= 1 && drawPeaks())) {
            if (ensureMistProg()) {
              if (crestsStale) rebuild();
              gl.useProgram(prog);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
              drawMeadow(prints);
              if (peaksNow) drawPeaks();
            }
          }
          lastDrawn = vs;
          return;
        }
        // (0.3.7) The solid things first, writing their depth: the desk
        // (0.3.6), the grass, its flowers and the trees (0.3.5). Then the
        // scene, on the far plane, only where none of them stands, so its
        // shader never runs under them; then the shadows multiplied into it.
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        // (0.4.49) Over the house's depth, already drawn for its AO (the
        // lawn, the solid part and the leaves: what the colour pass's own
        // depth pass drew again), where the frame target is there.
        houseDepthIn = !!(aoReady && deskOn && !noHouse && houseSeen && aoPass?.frameOk && aoPass.size[0] === canvas.width && aoPass.size[1] === canvas.height);
        const deskStillTgt = !houseDepthIn && (frameScale < 1 || (stillOk && !houseSeen && deskTargetOk())) ? deskFrameTarget() : null;
        if (!houseDepthIn && !deskStillTgt && frameScale < 1) {
          frameScale = 1;
          setDs(document.documentElement, 'frameScale', '1');
          gl.viewport(0, 0, fw(), fh());
          if (prog) {
            gl.useProgram(prog);
            gl.uniform2f(uniform('uRes'), fw(), fh());
            gl.uniform1f(uniform('uDpr'), fw() / w);
          }
        }
        frameInTarget = houseDepthIn ? { fbo: aoPass.frame.fbo, tex: aoPass.frame.tex, size: aoPass.size } : deskStillTgt;
        // Determine up front whether this `stillWorldHit` tick only touches the
        // pool basin (no grass/birds/steam/fireflies/non-pool glass/screen delta)
        // so we can preserve outer pixels of `aoPass.frame` and restore only the
        // pool dirty rect instead of a full-screen colour blit.
        let poolOnlyStill = false;
        let poolOnlyRect = null;
        if (stillWorldHit && frameInTarget) {
          const liveDeviceChanged = deviceScreenDrawn && screenRedraws !== stillWorldScreenGen;
          const glassMesh = deskOn && !noHouse && !noGlass && houseSeen ? glass?.mesh : null;
          const nonPoolGlass = !!(glassMesh && (
            boxSeen(meadowAt.pitch, meadowAt.cm, w, h, glassMesh.windowsBox[0], glassMesh.windowsBox[1]) ||
            boxSeen(meadowAt.pitch, meadowAt.cm, w, h, glassMesh.railsBox[0], glassMesh.railsBox[1])
          ));
          const needFullDepth = liveDeviceChanged || grassOn || (birdWeight > 0 && !!meadowAt) || (deskOn && steamSeen && !noProps) || (!!meadowAt && !motion.matches && houseNight() > 0.05) || nonPoolGlass;
          if (!needFullDepth && poolSeen) {
            poolOnlyRect = poolRectPx(0, 8);
            poolOnlyStill = !!poolOnlyRect;
          }
        }
        const canPartialColor = poolOnlyStill && !!aoPass?.frame && frameInTarget.fbo === aoPass.frame.fbo && stillFrameKey === stillWorldKey && !!stillFrameRect;
        keepStillColor = poolOnlyStill && !!aoPass?.frame && frameInTarget.fbo === aoPass.frame.fbo;
        if (frameInTarget) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, frameInTarget.fbo);
          // (0.4.57) Invalidate dead attachments before blit or full-screen write.
          if (canPartialColor) drop(gl.DEPTH_ATTACHMENT);
          else if (stillWorldHit || stillHit) drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
          else if (houseDepthIn) {
            if (!skipped.has('scene')) drop(gl.COLOR_ATTACHMENT0);
          } else {
            drop(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
            gl.clear(gl.DEPTH_BUFFER_BIT);
          }
        } else gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.depthFunc(gl.LESS);
        const lbColorY = lbInset(fh(), lbPadPx);
        const applyLbScissor = () => {
          if (lbColorY > 0) {
            gl.enable(gl.SCISSOR_TEST);
            gl.scissor(0, lbColorY, fw(), fh() - 2 * lbColorY);
          }
        };
        applyLbScissor();
        const drawSkyPass = () => {
          gl.bindVertexArray(null);
          gl.depthFunc(gl.LEQUAL);
          gl.depthMask(false);
          if (!peaksIn && !(peaksNow?.behind && drawPeaks(frameTarget()))) {
            if (ensureMistProg()) {
              if (crestsStale) {
                rebuild();
                gl.bindVertexArray(null);
                gl.depthFunc(gl.LEQUAL);
                gl.depthMask(false);
              }
              gl.useProgram(prog);
              ensureMoonTex();
              applyLbScissor();
              timed('scene', () => gl.drawArrays(gl.TRIANGLES, 0, 3));
            }
          }
          applyLbScissor();
          gl.depthMask(true);
          gl.depthFunc(gl.LESS);
        };
        const drawStaticWorld = () => {
          // (0.5.24) Not culled: with the laptop, lamp and props all left out
          // of a frame, iOS 16 Safari (iPhone 13) hangs on the climb.
          if (deskOn) {
            timed('desk-things', () => {
              if (!noLaptop) (meadowAt.device === 'tablet' ? drawTablet : drawLaptop)();
              if (!noLamp) drawLamp();
              if (!noProps) drawProps();
            });
          }
          if (deskOn && !noHouse && houseSeen) {
            timed('house-colour-depth', drawHouse);
          }
          if (deskOn && personAt && houseProgram(true)) drawHouse(false, false, null, true);
          if (deskOn && deskSeen) timed('desk', () => drawDesk(false));
          // (0.5.28) When `stillWorldOk`, also bake the 100% static world
          // passes (tree wood, lawn, sky/peaks, desk & tree shadows) into 0 Hz
          // `still` so 15 Hz `stillWorld` rebuilds only tree leaves + meadow.
          if (stillWorldOk && frameInTarget && stillTarget()) {
            if (treesOn) timed('trees', () => drawTrees(false, 'wood'));
            if (deskOn && !noHouse && lawnSeen) timed('lawn', () => drawHouse(false, true));
            peaksIn = stillHasPeaks = !!peaksNow?.behind && drawPeaks(frameTarget());
            if (!peaksIn) drawSkyPass();
            if (deskOn && deskSeen) timed('shadows', () => drawDesk(true));
            if (treesOn) timed('shadows', () => drawTrees(true));
            copyStill(true);
            stillKey = keyNow;
          } else if (stillOk && frameInTarget && stillTarget()) {
            peaksIn = stillHasPeaks = !!peaksNow?.behind && drawPeaks(frameTarget());
            copyStill(true);
            stillKey = keyNow;
            stillScreenGen = screenRedraws;
          }
        };
        // (0.5.19) What doesn't move first, kept at rest; then what moves.
        const drawLiveDevice = cachedGen => {
          if (!deviceScreenDrawn || screenRedraws === cachedGen) return;
          gl.depthFunc(gl.LEQUAL);
          gl.depthMask(false);
          if (meadowAt.device === 'tablet') drawTablet(true);
          else drawLaptop(true);
          gl.depthMask(true);
          gl.depthFunc(gl.LESS);
        };
        peaksIn = false;
        if (stillWorldHit && frameInTarget) {
          let colorRect = null;
          if (canPartialColor) {
            const [ax, ay, aw, ah] = stillFrameRect;
            const [bx, by, bw, bh] = poolOnlyRect;
            const x0 = Math.min(ax, bx);
            const y0 = Math.min(ay, by);
            const x1 = Math.max(ax + aw, bx + bw);
            const y1 = Math.max(ay + ah, by + bh);
            colorRect = [x0, y0, x1 - x0, y1 - y0];
          }
          copyStillWorld(false, poolOnlyRect, colorRect);
          if (keepStillColor) {
            stillFrameKey = stillWorldKey;
            stillFrameRect = poolOnlyRect;
          } else {
            stillFrameKey = null;
            stillFrameRect = null;
          }
          peaksIn = stillHasPeaks;
          drawLiveDevice(stillWorldScreenGen);
          if (deskOn && !noHouse && houseSeen && causticsReady && poolSeen) timed('house-under', () => drawHouse(false, false, null, false, true));
          if (grassOn) {
            timed('grass', () => drawGrass(prints));
            timed('flowers', () => drawFlowers(prints));
          }
          if (birdWeight > 0 && meadowAt) timed('birds', drawBirds);
          if (deskOn && steamSeen && !noProps) {
            gl.depthMask(false);
            drawSteam();
            gl.depthMask(true);
          }
        } else if (stillWorldOk && frameInTarget && stillWorldTarget()) {
          stillFrameKey = null;
          stillFrameRect = null;
          if (stillHit) {
            copyStill(false);
            peaksIn = stillHasPeaks;
            drawLiveDevice(stillScreenGen);
          } else drawStaticWorld();
          if (treesOn) timed('trees', () => drawTrees(false, 'leaves'));
          gl.depthMask(false);
          timed('meadow', () => drawMeadow(prints));
          gl.depthMask(true);
          copyStillWorld(true);
          stillWorldKey = worldKeyNow;
          stillWorldScreenGen = screenRedraws;
          if (stillHit && deskOn && !noHouse && houseSeen && causticsReady && poolSeen) timed('house-under', () => drawHouse(false, false, null, false, true));
          if (grassOn) {
            timed('grass', () => drawGrass(prints));
            timed('flowers', () => drawFlowers(prints));
          }
          if (birdWeight > 0 && meadowAt) timed('birds', drawBirds);
          if (deskOn && steamSeen && !noProps) {
            gl.depthMask(false);
            drawSteam();
            gl.depthMask(true);
          }
        } else {
          stillFrameKey = null;
          stillFrameRect = null;
          if (stillHit && frameInTarget) {
            copyStill(false);
            peaksIn = stillHasPeaks;
            drawLiveDevice(stillScreenGen);
            // The caustics on the pool's tiles move: those runs again.
            if (deskOn && !noHouse && houseSeen && causticsReady && poolSeen) timed('house-under', () => drawHouse(false, false, null, false, true));
          } else drawStaticWorld();
          if (grassOn) {
            timed('grass', () => drawGrass(prints));
            timed('flowers', () => drawFlowers(prints));
          }
          if (treesOn) timed('trees', () => drawTrees(false));
          if (birdWeight > 0 && meadowAt) timed('birds', drawBirds);
          // (After the grass, every frame: where a blade's foot meets the lawn
          // exactly, the first drawn keeps the pixel.)
          if (deskOn && !noHouse && lawnSeen) timed('lawn', () => drawHouse(false, true));
          drawSkyPass();
          if (deskOn && deskSeen) timed('shadows', () => drawDesk(true));
          if (treesOn) timed('shadows', () => drawTrees(true));
          // Then the meadow over the ground the blades leave uncovered (the
          // depth test skips the rest), writing no depth.
          gl.depthMask(false);
          timed('meadow', () => drawMeadow(prints));
          if (deskOn && steamSeen && !noProps) drawSteam();
          gl.depthMask(true);
        }
        if (deskOn && !noHouse && !noGlass && houseSeen) timed('glass', () => drawGlass(mirroredPool));
        // (0.4.26) The fireflies by night (fireflies.js), added on.
        fliesOn = !!meadowAt && !motion.matches && houseNight() > 0.05;
        if (fliesOn) drawBirds(true);
        // (0.4.6) By night round the house, the bright spills a glow.
        const night = houseNight();
        const glow = deskOn && !noHouse && houseSeen && night > 0.01 && glass && !noBloom;
        if (glow && H) bloom ??= H.makeBloom(gl, 14, fxProgram, !noInvalidate) || false;
        // (0.5.0) The 3D opening fading out over the 2D scene below the clouds.
        if (peaksNow && peaksNow.a < 1 && !peaksNow.behind) drawPeaks(frameTarget());
        gl.disable(gl.SCISSOR_TEST);
        // (0.4.57) By night with the frame in its own target, the bloom's
        // last pass writes the frame and the glow onto the canvas at once
        // (no copy, no blend); else the frame is copied over first.
        const frameTex = glow && bloom && frameInTarget && !noBloomMerge ? takeFrame() : showFrame();
        if (glow && bloom) {
          // (0.4.50) The frame's own texture when it has one (showFrame).
          if (!frameTex) copyFrame(glass, true);
          const src = frameTex || glass.tex;
          const base = mergedFrame ? frameTex : null;
          // Static bright sources (lamps/windows) don't change on 15 Hz meadow/leaf ticks.
          const bloomKeyNow = stillOk ? keyNow : null;
          const reuseBloom = !noBloomCache && !!bloomKeyNow && bloomStillKey === bloomKeyNow && (stillWorldHit || stillHit);
          const bloomLbY = lbInset(canvas.height, Math.ceil(24 * (canvas.height / Math.max(h, 1))));
          bloomScaleScratch[0] = fw() / canvas.width;
          bloomScaleScratch[1] = fh() / canvas.height;
          if (profiler) profiler.measure('bloom', () => bloom.apply(src, canvas.width, canvas.height, 0.7 * night, base, bloomScaleScratch, reuseBloom, bloomLbY));
          else bloom.apply(src, canvas.width, canvas.height, 0.7 * night, base, bloomScaleScratch, reuseBloom, bloomLbY);
          bloomStillKey = bloomKeyNow;
          mergedFrame = false;
          gl.useProgram(prog);
        }
        gl.disable(gl.DEPTH_TEST);
        lastDrawn = vs;
      } finally {
        lbShare = 0;
        gl.disable(gl.SCISSOR_TEST);
        showFrame();
        keepStillColor = false;
        // (0.5.17) A part-size frame is followed by a full one, whether or
        // not the camera moves again.
        if (frameScale < 1) dirty = true;
        frameScale = 1;
        requiredPass = wasRequired;
        keptScreenGen = screenRedraws;
      }
    }

    // Profiling (harness only): `?bench=200` redraws the frame that many
    // times once the scene has settled, each draw followed by a one-pixel
    // read so the GPU has finished it, and puts the median and p90 GPU ms on
    // the scene wrapper (`data-bench`, "median p90"), with the same loop
    // around a bare clear as the read's own overhead (`data-bench-base`).
    const benchN = Number(params.get('bench')) || 0;
    function bench() {
      const host = canvas.parentElement;
      if (!host || !lastDrawn || dirty || (houseSeen && !noHouse && !houseComplete)) return void setTimeout(bench, 250);
      const px = new Uint8Array(4);
      const time = fn => {
        const ms = [];
        for (let i = 0; i < benchN + 10; i++) {
          const t0 = performance.now();
          fn();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          if (i >= 10) ms.push(performance.now() - t0);
        }
        ms.sort((a, b) => a - b);
        return `${ms[ms.length >> 1].toFixed(3)} ${ms[Math.floor(ms.length * 0.9)].toFixed(3)}`;
      };
      host.dataset.benchBase = time(() => gl.clear(gl.COLOR_BUFFER_BIT));
      // (0.5.19) As at rest: the kept still frame where it holds.
      host.dataset.bench = time(() => {
        restFrame = true;
        draw(lastDrawn);
        restFrame = false;
      });
    }
    if (benchN) setTimeout(bench, 2500);
    // (0.5.21) Harness only, `?framegrab=1`: `window.__grab(n)` reads back
    // the next n frames drawn, as they're drawn, and gives for each the
    // milliseconds since the first, the pixels that changed since the last
    // one drawn, and those that changed by more than 2 levels.
    let grabFrame = null;
    if (params.get('framegrab') === '1') window.__grab = n => new Promise(res => {
      let prev = null;
      let t0 = null;
      const out = [];
      grabFrame = now => {
        const px = new Uint8Array(canvas.width * canvas.height * 4);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
        t0 ??= now;
        if (prev) {
          let a = 0;
          let b = 0;
          for (let i = 0; i < px.length; i += 4) {
            const d = Math.max(Math.abs(px[i] - prev[i]), Math.abs(px[i + 1] - prev[i + 1]), Math.abs(px[i + 2] - prev[i + 2]));
            if (d) a++;
            if (d > 2) b++;
          }
          out.push([Math.round(now - t0), a, b]);
        }
        prev = px;
        if (out.length >= n) {
          grabFrame = null;
          res(out);
        }
      };
    });
    // (0.5.19) Harness only, `?stillcheck=1`: the same instant drawn in full
    // and from the kept still frame, read back; `window.__stillCheck()`
    // gives [pixels that differ, the largest difference, whether it hit].
    if (params.get('stillcheck') === '1') window.__stillCheck = () => {
      if (!lastDrawn) return null;
      const read = () => {
        const px = new Uint8Array(canvas.width * canvas.height * 4);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return px;
      };
      draw(lastDrawn);
      const full = read();
      restFrame = true;
      draw(lastDrawn);
      draw(lastDrawn);
      const hit = stillHit;
      restFrame = false;
      const kept = read();
      let n = 0;
      let max = 0;
      for (let i = 0; i < full.length; i += 4) {
        const d = Math.max(Math.abs(full[i] - kept[i]), Math.abs(full[i + 1] - kept[i + 1]), Math.abs(full[i + 2] - kept[i + 2]));
        if (d) n++;
        if (d > max) max = d;
      }
      return [n, max, hit];
    };

    // (2026-12-25) The same for the device's screen drawn alone:
    // `window.__screenCheck()` draws the view whole, then its screen again
    // over the kept frame, and gives [pixels that differ, the largest
    // difference], or null where the screen can't be drawn alone.
    if (params.get('stillcheck') === '1') window.__screenCheck = () => {
      if (!lastDrawn) return null;
      const read = () => {
        const px = new Uint8Array(canvas.width * canvas.height * 4);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return px;
      };
      restFrame = true;
      keepFrame = true;
      draw(lastDrawn);
      keepFrame = false;
      restFrame = false;
      const whole = read();
      if (overScreen()) return null;
      keptScreenGen = -1;
      if (!drawScreenOnly(true)) return null; // (the wallpaper held: the read takes long enough for it to move on)
      const alone = read();
      let n = 0;
      let max = 0;
      for (let i = 0; i < whole.length; i++) {
        const d = Math.abs(whole[i] - alone[i]);
        if (d) n++;
        if (d > max) max = d;
      }
      return [n, max];
    };

    // Redraw at rest only once a veil has moved a visible amount.
    const changed = vs =>
      !lastDrawn ||
      vs.some((v, i) => Math.abs(v[0] - lastDrawn[i][0]) * (canvas.width / w) > 0.2 || Math.abs(v[4] - lastDrawn[i][4]) > 0.002);

    // (2026-12-26) While the device's OS moves (a panel, a window, a scroll in
    // an app), a phone too slow for both holds the view behind it: the wind
    // and the sky's clock wait, the finished frame stays, only the device is
    // redrawn, and all goes on from there 250 ms after. A phone that keeps up
    // never holds: it's told by its own frames (10 late of 40 while the OS
    // moves), once a visit. `?oshold=1` always, `0` never.
    // (0.6.83) One that struggles (4 frames of 40 over 80 ms) holds 2.5 s
    // instead: there one whole frame between two touches is itself the hitch.
    // The refresh is capped at 34 ms: a device that's never fast learns 110 ms
    // or more as its own, and nothing would count as late.
    let osSlow = osHoldParam === '1';
    let osStruggles = false;
    let osUpAt = 0;
    let osFrames = 0;
    let osLate = 0;
    let osSevere = 0;
    let osStruggleHits = 0;
    let restDrawEma = 0;
    let touchRestScale = 1;
    let wasRestDraw = false;
    function osHolding(now, gap) {
      if (osHoldParam === '0' || !touchDevice) return false;
      const inUse = now - screenBusyAt < 250;
      if (screenUi < 0.99) osUpAt = now; // (its first second and a half, still loading, says nothing)
      const ref = Math.min(quality?.refresh > 0 ? quality.refresh : 1000 / 60, 34);
      if ((inUse || now - osUsedAt < 1000) && now - osUpAt > 1500 && now - preparedAt > 30 && !woke && !dirty && gap > 0 && gap < 1000) {
        osFrames++;
        if (gap > Math.max(ref * 2.5, 80)) osSevere++;
        if (gap > ref * 1.5) osLate++;
        if (osSevere >= 8) osStruggles = true;
        if (osStruggles || osLate >= 10) osSlow = true;
        if (osFrames >= 40) {
          if (osSevere >= 4) {
            if (++osStruggleHits >= 2) osStruggles = true;
          } else if (osSevere === 0 && osLate <= 2) {
            osStruggleHits = 0;
            osStruggles = false;
          }
          osFrames = osLate = osSevere = 0;
        }
      }
      if (now < sceneSlidesTill()) return true; // sliding clear of a keyboard
      return osSlow && (inUse || now - osUsedAt < (osStruggles ? 2500 : 250));
    }
    const onOsUse = e => {
      if (e.target?.closest?.('[data-embed-screen]')) osUsedAt = performance.now();
    };
    document.addEventListener('scroll', onOsUse, { capture: true, passive: true });
    document.addEventListener('pointerdown', onOsUse, { capture: true, passive: true });
    document.addEventListener('click', onOsUse, { capture: true, passive: true });
    function frame(now) {
      raf = 0;
      if (stopped) return;
      if (!w) resize();
      if (!w) return;
      // dt exactly as the engine's Wl: seconds, clamped to [.001, .05].
      const gap = now - last;
      const napWake = fromRestNap;
      fromRestNap = false;
      const dt = Math.min(0.05, Math.max(0.001, gap / 1000));
      if (!woke && gap > 0) {
        lastGap = Math.min(gap, 100);
        emaGap = emaGap * 0.85 + lastGap * 0.15;
        if (intro?.phase === 'tilt' && !intro.full && !noMotionRes && !frozen && gap > 60 && gap < 2000) {
          introTiltScale = 0.5;
        }
        if (intro?.phase === 'tilt' && gap < 2000) {
          tiltFrames++;
          tiltMs += gap;
        }
        if (!extParallel && asyncPrograms.size > 0) {
          let pending = false;
          for (const h of asyncPrograms) {
            if (!h.ready && !h.failed && !h.disposed) { pending = true; break; }
          }
          if (pending) compilePacer.noteFrameGap(gap, true);
        }
      }
      last = now;
      const osHeld = osHolding(now, gap);

      startOrbit();
      // The engine's spring (Wl): exponential smoothing at springRate.
      const target = targetNow();
      if (!settled()) {
        if (motion.matches) {
          // Reduced motion: the switch is a cut.
          value = target;
        } else {
          const k = recipeRef.current.transition?.springRate ?? 2;
          const u = 1 - Math.exp(-k * dt);
          let done = true;
          const next = value.map((v, i) => {
            const x = v + (target[i] - v) * u;
            if (Math.abs(target[i] - x) > 8e-4 * Math.max(1, Math.abs(target[i]))) done = false;
            return x;
          });
          value = done ? target : next;
        }
        dirty = true;
      }
      stepOrbit(dt);
      if (stepIntro(now)) dirty = true;

      let crestMoved = false;
      // The idle drift (the ridges' slow breathing) runs at every scroll
      // position, the same as at the top: the scroll itself only moves and
      // scales the ridges.
      if (!orbit && !motion.matches && !frozen && recipeRef.current.idle?.seedDrift && !osHeld) idleT += dt;
      if (groundShown && !motion.matches && !frozen && !osHeld) windPhase += dt * WIND.speed;
      // The closing sky, the meadow and the grass in the wind move every frame, not on
      // the idle tick; so do footprints springing back.
      const walkerLive = !!grassAt && walker.live(now / 1000).length > 0;
      const living = ((lifeShown || !!peaksNow || !!grassAt || meadowShown || poolSeen || fliesOn) && !motion.matches && !frozen) || walkerLive || (!!peaksNow && peaksReveal < 1);
      const peaksAloneNow = living && !!peaksNow && peaksReveal >= 1 && !orbit && !lifeShown && !grassAt && !meadowShown && !poolSeen && !fliesOn;
      // (0.5.13) Under `?freeze=1` the clock stays put even while the
      // mountains fade in (the harnesses' stills repeat exactly).
      if (living && !frozen && !osHeld) {
        skyT += napWake && peaksAloneNow && settled() ? Math.min(0.3, Math.max(0.001, gap / 1000)) : dt;
      }
      // A scroll, a switch or the spring redraws every frame; at rest the
      // drift, the wind and the veils share one IDLE_HZ tick.
      const busy = dirty;
      // (The first frame after a wake is timed from the kick, not a frame.)
      quality?.sample(woke ? -1 : gap, woke ? false : busy, now);
      const refMs = quality?.refresh > 0 ? quality.refresh : 16.7;
      // (0.6.65) A GPU that drew the tilt under 25 fps, its light already at
      // half size, starts its first move on the lowest step: four slow
      // frames a step were most of a 2.8 s glide at 3 fps.
      if (!intro && tiltFrames) {
        if (tiltFrames >= 10 && tiltMs / tiltFrames > 40 && introTiltScale < 1) motionTier = 3;
        if (tiltFrames >= 10 && tiltMs / tiltFrames > 25) startPeaksLean();
        tiltAvg = tiltMs / tiltFrames;
        tiltFrames = 0;
      }
      if (!woke && busy && wasBusyMove && gap > 0 && gap < 1000 && !intro) {
        const clampedGap = Math.min(gap, 250);
        moveEma = moveEma ? moveEma * 0.8 + clampedGap * 0.2 : clampedGap;
        const ratio = moveEma / refMs;
        const gapRatio = gap / refMs;
        const want = ratio > 3.2 ? 3 : ratio > 2.0 ? 2 : ratio > 1.38 ? 1 : 0;
        const gapWant = gapRatio > 3.2 ? 3 : gapRatio > 2.0 ? 2 : gapRatio > 1.38 ? 1 : 0;
        // (0.6.65) Two frames running over 100 ms (six refreshes): the lowest
        // step at once. One alone is a hitch, not the GPU's pace.
        motionDire = gap > Math.max(100, 6 * refMs) ? motionDire + 1 : 0;
        if (motionDire >= 2 && motionTier < 3) {
          motionTier = 3;
          motionBad = 0;
          motionGood = 0;
        } else if (want > motionTier && gapWant > motionTier) {
          motionGood = 0;
          if (++motionBad >= 4) {
            motionTier = Math.min(3, motionTier + 1);
            motionBad = 0;
          }
        } else if (want < motionTier && gapRatio < 1.25) {
          motionBad = 0;
          if (++motionGood >= 12) {
            motionTier = Math.max(want, motionTier - 1);
            motionGood = 0;
          }
        } else {
          motionBad = 0;
          motionGood = 0;
        }
      }
      wasBusyMove = busy && !woke && !intro;
      woke = false;
      if (pendingResize && !busy && settled()) {
        pendingResize = false;
        resize();
      }
      // (0.5.17) The frame's size, before rebuild() sends the scene's
      // resolution: half while the camera moves (climbScale), and always
      // full under `?freeze=1` (a harness's one draw after a jump is its still).
      frameScale = busy && !frozen ? climbScale() : 1;
      if (!busy || frozen) {
        peaksMoveScale = 1;
        moveRun = 0;
      }
      if (motionTier > 0 || (leanParam === '1' && !intro)) startPeaksLean();
      if (busy) rebuild();
      profiler?.frame({ gapMs: gap, poolSeen, houseSeen, ready: houseComplete, ...getDescent() });
      // (0.6.6) Half a refresh's tolerance on the rates that nap (restNap;
      // once the refresh is known): a tick or draw due mid-vsync lands on the
      // nearer vsync, not always the later one, so a nap's wake draws at once
      // instead of a frame later. Faster rates keep their exact checks.
      restTol = quality?.refresh > 0 ? quality.refresh * 0.5 : 0;
      const tolAt = hz => (1000 / hz >= 5 * restTol ? restTol : 0);
      const tick = !busy && now - lastIdleAt >= 1000 / IDLE_HZ - tolAt(IDLE_HZ);
      let windMoved = false;
      if (tick) {
        lastIdleAt = now;
        // Skip 2D ridge drift when the 3D peaks cover the sky/ridges so
        // invisible crest FBO passes don't run at 30 Hz or defeat PEAKS_REST_HZ.
        if (!peaksCovers2D() && Math.abs(seedOffset() - builtOffset) > 1e-5) {
          driftCrests();
          crestMoved = true;
        }
        // The wind over the 2D meadow (only needed when 2D prog is visible).
        if (!peaksCovers2D() && groundShown && !frozen && !motion.matches) {
          setWind();
          windMoved = true;
        }
      }
      const vs = peaksCovers2D() ? [] : veils(dt);
      // (0.5.19) Only the opening's slow mist alive: PEAKS_REST_HZ (4 Hz).
      const peaksAlone = living && !!peaksNow && peaksReveal >= 1 && !orbit && !lifeShown && !grassAt && !meadowShown && !poolSeen && !fliesOn;
      // (0.5.30, 0.6.22) Measured at-rest redraw throttling (respects 0.5 px rule,
      // `?restthrottle=0` off): pool syncs to 60 Hz on desktop / 30 Hz on touch;
      // desk syncs to 30 Hz grass/steam wind ticks (60 Hz when birds are active).
      const bakePending = !!(peaksBake?.outer && !peaksBake.outerReady);
      const peaksWork = !!(peaksCompiling || (peaksGeo && !peaksNow?.skipGeo && (bakePending || !peaksGeo.ready || peaksGeo.scale < 1 || peaksGeo.reprojDirty || peaksGeo.use || peaksGeo.refining)));
      const screenBusy = deskSeen && !noLaptop && (screenFading || screenGlassDirty || screenGlassLiveDirty || screenPtrMoving());
      if (screenBusy) screenBusyAt = now;
      const restBarScreen = !intro && !noRestThrottle && !busy && !crestMoved && !probing && !orbit && settled() && !walkerLive && (!peaksNow || peaksNow.skipGeo || peaksReveal >= 1) && !peaksWork && !grassListPending && !flowerListPending;
      const canThrottleRest = restBarScreen && !screenBusy;
      // (0.4.2) The pool's water steps while it's in view (at 30 Hz on touch
      // devices both at rest and during climb scrolls, accumulating dt so wave
      // physics run at identical speed while halving 448k-tri caustics load;
      // backs off to 15 Hz when rest draws themselves exceed 44 ms, e.g. iPad 9th).
      let waterStepped = false;
      const poolRestHz = touchDevice ? Math.round(POOL_REST_TOUCH_HZ * touchRestScale) : 60;
      const paceWaterTouch = !noRestThrottle && !orbit && poolSeen && touchDevice && causticsReady;
      const skipWaterRest = paceWaterTouch && (now - lastWaterAt < 1000 / poolRestHz - tolAt(poolRestHz));
      if (poolSeen && !motion.matches && !frozen && waterSim()) {
        if (skipWaterRest) {
          waterRestDt += dt;
        } else {
          lastWaterAt = now;
          const wdt = dt + waterRestDt;
          waterRestDt = 0;
          waterStepped = profiler ? profiler.measure('water', () => water.step(wdt)) : water.step(wdt);
          // (0.4.2) And the sun's caustics on its floor from the new surface
          // (synced to the water step rather than redrawn at 120 Hz). Skip the
          // 448k-tri caustics pass (slopeOnly) while the entire pool rect sits
          // hidden behind active letterbox bars during scrolling.
          if (meadowAt && !noCaustics && H) {
            const L = H.lightDir(meadowAt.colours.dir);
            const lKey = `${L[0].toFixed(4)},${L[1].toFixed(4)},${L[2].toFixed(4)}`;
            const lightMoved = lKey !== causticsLightKey;
            if (noCausticsSync || waterStepped || !causticsReady || lightMoved) {
              let slopeOnly = false;
              if (!noCausticsSync && !canThrottleRest && !orbit && !frozen && causticsReady && !lightMoved) {
                if (lbShare > 0) {
                  const pr = poolRect();
                  const lbCss = lbInset(h, Math.ceil((lbPadPx * h) / Math.max(fh(), 1)));
                  if (!pr || pr[3] <= lbCss || pr[1] >= h - lbCss) slopeOnly = true;
                }
                if (!slopeOnly && touchDevice && motionTier >= 2 && (now - lastCausticsAt < 1000 / 15 - 2)) slopeOnly = true;
              }
              causticsReady = profiler
                ? profiler.measure('caustics', () => water.caustics(L, 10, skyT, slopeOnly))
                : water.caustics(L, 10, skyT, slopeOnly);
              if (causticsReady && !slopeOnly) {
                causticsLightKey = lKey;
                lastCausticsAt = now;
              }
            }
          }
          gl.useProgram(prog);
        }
      } else {
        waterRestDt = 0;
      }
      let slowRest = false;
      if (restBarScreen) {
        if (peaksAlone) {
          slowRest = !windMoved && now - lastPeaksAt < 1000 / PEAKS_REST_HZ - tolAt(PEAKS_REST_HZ);
        } else if (poolSeen) {
          // Pool water & caustics update at 60 Hz desktop / 30 Hz touch at rest.
          slowRest = !waterStepped && !windMoved && (now - lastRestDrawAt < 1000 / poolRestHz - tolAt(poolRestHz));
        } else if (grassAt || meadowShown) {
          // Desk wind ticks at IDLE_HZ (30 Hz); bump to 60 Hz only when birds fly.
          const restHz = birdWeight > 0 ? 60 : touchDevice ? Math.round(IDLE_HZ * touchRestScale) : IDLE_HZ;
          slowRest = !windMoved && (now - lastRestDrawAt < 1000 / restHz - tolAt(restHz));
        }
      }
      // (2026-12-25) The OS in use, the view otherwise at rest and not due:
      // its screen alone. (Its first frame, with none kept, is drawn whole.)
      const screenOnlyOk = !noScreenOnly && restBarScreen && !frozen && !motion.matches && !houseSeen && !poolSeen && (noHouse || housePipelinesWarmed || !houseBuilt || osHeld);
      if (osHeld && screenOnlyOk && keptFrame) slowRest = true;
      // (0.6.85) The scene's last strip, for under it (sceneFoot.js): from the
      // kept frame if there is one, or from a whole frame drawn for it.
      const forFoot = footWanted();
      let footDrawn = false;
      if (forFoot && screenOnlyOk && keptFrame) {
        keptScreenGen = -1; // (the canvas itself keeps nothing between frames)
        footDrawn = slowRest = drawScreenOnly(true);
      } else if (forFoot) slowRest = false;
      if (!footDrawn && slowRest && screenBusy) slowRest = screenOnlyOk && !!keptFrame && drawScreenOnly();
      if (rehearsed >= REHEARSE.length && !rehearsedHouse && houseComplete && housePipelinesWarmed) {
        rehearsedHouse = true;
        rehearsed = 0;
      }
      if (rehearsed === 0 && houseComplete && housePipelinesWarmed) rehearsedHouse = true;
      // (0.6.62) The first round as soon as the desk's programs are in, its
      // views on frames of their own back to back: after every other step
      // and at the opening's 4 Hz, it ended about 5 s after the landing, and
      // a first visitor's glide before then met the desk's pipelines unbuilt.
      const rehearse = rehearsalDue() && peaksAlone && !busy && !probing && !!D && (rehearsedHouse ? deskStepsLeft === 0 : deskReady())
        && (now - rehearsedAt > (rehearsedHouse ? 250 : 30) || (!rehearsedHouse && !!canvasWarm?.length));
      if (rehearse && !rehearsedHouse && warmCanvas()) {
        rehearsalFrom = now;
        gl.viewport(0, 0, fw(), fh());
        gl.useProgram(prog);
        lastPeaksAt = now;
        lastRestDrawAt = now;
        draw(vs);
      } else if (rehearse) {
        rehearsedAt = now;
        rehearsalFrom = now;
        descentOverride = REHEARSE[rehearsed++];
        try {
          rebuild();
          promoteVariants();
          draw([]);
        } finally {
          descentOverride = null;
        }
        rebuild();
        lastPeaksAt = now;
        lastRestDrawAt = now;
        draw(vs);
      } else if (!slowRest && (busy || crestMoved || windMoved || living || probing || peaksWork || screenBusy || forFoot || (tick && changed(vs)))) {
        if (touchDevice && !noRestThrottle && !frozen && !busy && !orbit && !intro && (poolSeen || grassAt || meadowShown)) {
          if (wasRestDraw && !napWake && gap > 0 && gap < 500) {
            restDrawEma = restDrawEma ? restDrawEma * 0.8 + gap * 0.2 : gap;
            if (restDrawEma > 48 && touchRestScale > 0.5) touchRestScale = 0.5;
            else if (restDrawEma < 26 && touchRestScale < 1) touchRestScale = 1;
          }
          wasRestDraw = true;
        } else {
          wasRestDraw = false;
        }
        if (peaksAlone) lastPeaksAt = now;
        lastRestDrawAt = now;
        restFrame = !busy && !frozen;
        if (!busy) promoteVariants(); // (frozen harness draws too: they're still)
        keepFrame = screenOnlyOk && (osHeld || now - screenBusyAt < 1000);
        draw(vs);
        keepFrame = false;
        if (keptFrame && overScreen()) keptFrame = null;
        restFrame = false;
        grabFrame?.(now);
      }
      if (forFoot) giveFoot(canvas);

      syncHouseReadiness();
      if (screenOut && !deskSeen && performance.now() - screenDrawnAt > 1500) releaseDeviceScreen();
      if (!noHouse && !H && !houseSubPromise && houseMayLoad()) loadHouseSub(true);
      // (0.6.9) The desk's half once the intro's done, or at once below the top.
      if (!D && !deskSubPromise) {
        const d = getDescent();
        if (!intro || (d.about ?? 0) > 0.001 || (d.desk ?? 0) > 0 || (d.contact ?? 0) > 0 || isDirectHouse) loadDeskSub();
      }
      if (!treeJob && trees === null && houseMayLoad()) startTreeLayout();
      const moving = !settled();
      const drifting = !motion.matches && !frozen;
      // The preparation queue wakes us when a resource finishes. While waiting
      // for CPU work/compilation, frozen and reduced-motion views can sleep.
      const preparingHouse = houseCompletion.pending;
      // (0.4.39) Unless a kick during this frame already asked for the next
      // one: two callbacks a vsync drew the whole scene twice (and stepped the
      // water twice).
      if (!raf && (moving || drifting || living || probing || preparingHouse || peaksWork || (deskSeen && !noLaptop && screenFading)) && visible && onScreen) {
        // (0.6.6) At rest the throttled views draw at 4–60 Hz; between their
        // draws the loop sleeps (≤ 40 ms, under dt's 50 ms clamp, so every
        // clock advances exactly as before) instead of waking every vsync.
        // Only once the display's refresh is known: those wakes aren't sampled.
        const nap = canThrottleRest && !moving && !preparingHouse && restTol > 0 && !rehearsalNow() ? restNap(peaksAlone, performance.now()) : 0;
        restDebug.can = canThrottleRest;
        restDebug.moving = moving;
        restDebug.preparingHouse = preparingHouse;
        restDebug.tol = restTol;
        restDebug.nap = Math.round(nap * 10) / 10;
        restDebug.birds = birdWeight > 0;
        restDebug.pool = poolSeen;
        restDebug.alone = peaksAlone;
        if (nap >= 4) napT = setTimeout(wakeFromNap, nap);
        else raf = requestAnimationFrame(frame);
      }
    }
    // How long to sleep, in ms from now, until the next throttled draw (or
    // idle tick) is due; 0 where the view draws every frame. It wakes half a
    // refresh past due: a frame asked for between vsyncs can run at once,
    // stamped with the vsync before it, and that stamp must reach the due
    // time (less restTol), or the frame skips and a second one follows.
    // Only rates at least 2.5 refreshes apart sleep (the opening's 4 Hz, the
    // desk's 30 on a 120 Hz display): a 60 Hz view's one skipped vsync isn't
    // worth the cadence a timer can cost it.
    function restNap(peaksAlone, now) {
      const r = restTol * 2;
      let due;
      if (peaksAlone) {
        due = lastPeaksAt + 1000 / PEAKS_REST_HZ;
        // On 3D Opening (`peaksCovers2D && !groundShown`) the 30 Hz idle block
        // does zero work, so sleep straight to the next 4 Hz mist frame.
        if (peaksCovers2D() && !groundShown) return Math.min(250, due - now + restTol);
      } else if (poolSeen) {
        if (!touchDevice) return 0;
        const pHz = Math.round(POOL_REST_TOUCH_HZ * touchRestScale);
        if (1000 / pHz < 2.5 * r) return 0;
        due = lastRestDrawAt + 1000 / pHz;
      } else if (grassAt || meadowShown) {
        const hz = birdWeight > 0 ? 60 : touchDevice ? Math.round(IDLE_HZ * touchRestScale) : IDLE_HZ;
        if (1000 / hz < 2.5 * r) return 0;
        due = lastRestDrawAt + 1000 / hz;
      } else return 0;
      if (1000 / IDLE_HZ >= 2.5 * r) due = Math.min(due, lastIdleAt + 1000 / IDLE_HZ);
      return Math.min(40, due - now + restTol);
    }
    function wakeFromNap() {
      napT = 0;
      if (stopped || raf || !visible || !onScreen) return;
      woke = true; // a nap's gap says nothing of the GPU or the refresh
      fromRestNap = true;
      raf = requestAnimationFrame(frame);
    }

    // Like Wl, the clock starts when the loop does, so the first step's dt is
    // the time to the first view.
    const kick = () => {
      // (0.6.6) A kick mid-nap wakes the loop now, its clock running on from
      // the last frame (the nap's time still counts).
      if (napT) {
        clearTimeout(napT);
        napT = 0;
        if (!stopped && !raf && visible && onScreen) {
          woke = true;
          raf = requestAnimationFrame(frame);
        }
        return;
      }
      if (!stopped && !raf && visible && onScreen) {
        last = performance.now();
        woke = true;
        raf = requestAnimationFrame(frame);
      }
    };
    kickRef.current = kick;

    const ro = new ResizeObserver(() => {
      // A new frame size is a new load: every level may be tried again.
      quality?.reset();
      resize();
      kick();
    });
    ro.observe(canvas);
    const io =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([e]) => {
            onScreen = e.isIntersecting;
            kick();
          });
    io?.observe(canvas);
    const onVisibility = () => {
      visible = !document.hidden;
      if (visible) preparation.resume();
      kick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    // Motion preference changes the camera's reach (camera.js REDUCED_CAMERA).
    const onMotion = () => {
      dirty = true;
      kick();
    };
    motion.addEventListener('change', onMotion);
    // The descent: a scroll frame only marks the scene for a rebuild (new
    // uniforms and one crest pass) and asks for a view.
    const unsubscribe = subscribeDescent(() => {
      descentAt = performance.now();
      dirty = true;
      kick();
    });
    // (0.4.2) The /house route's free camera, moved.
    const unsubscribeFree = subscribeFreeCam(() => {
      dirty = true;
      kick();
    });
    if (profiler) window.__houseProfile = () => profiler.snapshot();
    window.__houseCam = setFreeCam;
    window.__pinDescent = pinDescent;
    window.__debugHouse = () => ({ houseBuilt: !!houseBuilt, house: !!house, lightmap: !!house?.lightmap, lightmapCache: lmTimes, meadowAt: !!meadowAt, ready: houseComplete, probesStale: !!probesStale(), times: getHouseTimes(), verticesReleased: !!houseBuilt && !houseBuilt.house.vertices && !houseBuilt.house.indices });
    window.__debugRest = () => restDebug;
    // (0.6.11) For scripts/screen.mjs, startup.mjs and device-profile.mjs.
    window.__debugScreen = () => ({ ready: screenReady, failed: screenFailed, prepared: !!screenWp, prepaint: osPrepainted, live: !!screenOut, device: meadowAt?.device ?? null, lid: meadowAt?.lid ?? 0, redraws: screenRedraws, wpDraws: screenWpDraws, layoutReads: screenLayoutReads, screenOnly: screenOnlyDraws, kept: !!keptFrame });
    window.__debugDesk = () => ({ loaded: !!D, loading: !!deskSubPromise && !D });
    // (0.6.49) For `device-profile`: the adaptive motion scale (0.6.43) and the
    // intro's GPU drain (0.6.44). Read-only.
    window.__debugMotion = () => ({ frameScale, peaksMoveScale, motionTier, introBakeMs: Math.round(introBakeMs), introTiltScale, tiltAvg: Math.round(tiltAvg), osSlow, osStruggles, lean: !!peaksLean, leanDraws, parts: !!house?.parts, mirrorParts: !!house?.mirrorParts });
    window.__debugIntro = () => ({ phase: document.documentElement.dataset.intro ?? null, full: introFull, holdEma: introHoldEma, emaGap: Math.round(emaGap * 10) / 10, touchDevice, scale: peaksGeo?.scale ?? null, refining: !!peaksGeo?.refining, ready: !!peaksGeo?.ready, shown: peaksShown, bakeStep: peaksBake?.step ?? 0, outerReady: !!peaksBake?.outerReady });
    window.__warmAllProbes = () => {
      buildHouse();
      if (!houseBuilt) return false;
      const g = houseProgram(true);
      const sh = houseShadow(true);
      if (g && sh && meadowAt) houseShadowMap(g, sh, meadowAt.colours);
      while (probeStep(true)) {}
      dirty = true;
      kick();
      return true;
    };
    // (0.3.11) A drag of the lamp: its mesh, light and outline follow.
    const unsubscribeLamp = subscribeLampPose(() => {
      dirty = true;
      kick();
    });
    // (0.6.1) OS glass panes (dock, hover pills) asking for a fresh screen pass.
    setFootKick(() => kick());
    const unsubscribeGlass = subscribeGlassKick(liveOnly => {
      if (liveOnly) screenGlassLiveDirty = true;
      else screenGlassDirty = true;
      kick();
    });
    const onLost = e => {
      e.preventDefault();
      stopped = true;
      document.removeEventListener('scroll', onOsUse, { capture: true });
      document.removeEventListener('pointerdown', onOsUse, { capture: true });
      document.removeEventListener('click', onOsUse, { capture: true });
      endIntro();
      if (themeTimer) { window.clearTimeout(themeTimer); themeTimer = 0; }
      document.documentElement.style.backgroundColor = '';
      setHouseReadiness('failed');
      preparation.dispose();
      houseCompletion.reset();
      clearProbeFence();
      if (profiler) { profiler.dispose(); delete window.__houseProfile; }
      for (const id of warmIdles) (window.cancelIdleCallback ?? clearTimeout)(id);
      houseWorker?.terminate();
      treeJob?.worker?.terminate();
      lmReadback?.();
      cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(napT);
      napT = 0;
      const d = getDescent();
      onFail?.(Object.assign(new Error(`webgl context lost (about=${d.about.toFixed(2)},desk=${d.desk.toFixed(2)},contact=${d.contact.toFixed(2)},house=${houseComplete ? 'ready' : houseBuilt ? `mesh:${warmStage}` : 'init'})`), { lost: true }));
    };
    canvas.addEventListener('webglcontextlost', onLost);

    // (0.3.1) Footsteps: the pointer cast onto the ground while the grass
    // shows. A moving mouse walks; a touch taps one step.
    function onPointer(e) {
      // (0.4.2) Over the pool, the pointer stirs the water.
      if (poolSeen && water && meadowAt && !motion.matches && (e.type === 'pointermove' || e.type === 'pointerdown')) {
        const q = planeAt(meadowAt.pitch, meadowAt.cam, e.clientX - canvasRect.left, e.clientY - canvasRect.top, POOL.at[1]);
        if (q && water.drop(q.x, q.z, e.type === 'pointerdown' ? 0.5 : 0.3, e.type === 'pointerdown' ? 0.03 : 0.008)) kick();
      }
      if (!footCam) return;
      // Not while on (or dragging) the lamp.
      // (2026-12-25) Nor over the device's OS: the steps fell on the ground
      // behind the laptop, unseen, and each live print draws the whole meadow
      // at the display's rate.
      if (e.target?.closest?.('[data-lamp-toggle], [data-embed-screen]')) return void walker.lift();
      // Nor over the desk's top, for the same reason.
      const top = deskSeen && planeAt(footCam.pitch, footCam.cam, e.clientX - canvasRect.left, e.clientY - canvasRect.top, DESK_TOP.h);
      if (top && Math.abs(top.x) < DESK_TOP.w / 2 && Math.abs(top.z) < DESK_TOP.d / 2) return void walker.lift();
      const g = groundAt(footCam.pitch, footCam.cam, e.clientX - canvasRect.left, e.clientY - canvasRect.top);
      if (!g || g.d > REACH) return void walker.lift();
      const t = performance.now() / 1000;
      if (e.type === 'pointerdown' && e.pointerType === 'touch') walker.tap(g, cameraMetres(footCam.cam), t);
      else if (e.type === 'pointermove' && e.pointerType !== 'touch') {
        if (!walker.move(g, t)) return;
      } else return;
      kick();
    }
    function onPointerOut() {
      walker.lift();
    }
    const onWheel = () => {
      lastWheelAt = performance.now();
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    window.addEventListener('pointerleave', onPointerOut);
    window.addEventListener('blur', onPointerOut);
    window.addEventListener('wheel', onWheel, { passive: true });

    resize();
    // The opening's programs, started at once, so they build while the page
    // is still settling; (0.6.53) after the canvas is sized: sizing it waits
    // on the GPU side, which by then was busy linking all eight (the page
    // frozen 1–4.8 s on Android before the intro's hold could begin).
    if (!noPeaks) startPeaksPrograms();
    kick();

    return () => {
      stopped = true;
      endIntro();
      if (themeTimer) { window.clearTimeout(themeTimer); themeTimer = 0; }
      document.documentElement.style.backgroundColor = '';
      setHouseReadiness('failed');
      preparation.dispose();
      houseCompletion.reset();
      clearProbeFence();
      if (profiler) { profiler.dispose(); delete window.__houseProfile; }
      cancelAnimationFrame(raf);
      clearTimeout(napT);
      for (const id of warmIdles) (window.cancelIdleCallback ?? clearTimeout)(id);
      houseWorker?.terminate();
      treeJob?.worker?.terminate();
      lmReadback?.();
      kickRef.current = () => {};
      ro.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('scroll', onOsUse, { capture: true });
      document.removeEventListener('pointerdown', onOsUse, { capture: true });
      document.removeEventListener('click', onOsUse, { capture: true });
      motion.removeEventListener('change', onMotion);
      unsubscribe();
      unsubscribeLamp();
      unsubscribeGlass();
      setFootKick(null);
      unsubscribeFree();
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteTexture(skyTex);
      gl.deleteTexture(crestTex);
      dropGpuCrests();
      gl.deleteTexture(grainTex);
      gl.deleteTexture(moonTex);
      if (meadowTex) gl.deleteTexture(meadowTex);
      gl.deleteBuffer(buf);
      if (prog) gl.deleteProgram(prog);
      for (const handle of asyncPrograms) disposePassProgram(gl, handle);
      if (laptop) gl.deleteTexture(laptop.tex);
      if (tablet) gl.deleteTexture(tablet.tex);
      disposeDeviceScreen();
      publishLampSpot(null);
      publishScreenSpot(null);
      water?.dispose();
      if (bloom) bloom.dispose();
      if (probes) probes.dispose();
      // (0.5.10) The opening's targets, textures and programs.
      if (peaksGeo) for (const t of [peaksGeo, peaksGeo.prev, peaksGeo.prevHor, peaksGeo.coarse, peaksGeo.hor]) dropTarget(t);
      if (peaksKept) dropTarget(peaksKept);
      if (peaksGeo?.depth) gl.deleteRenderbuffer(peaksGeo.depth);
      if (peaksBake) for (const x of [peaksBake.near, peaksBake.far, peaksBake.outer]) if (x) { gl.deleteTexture(x.t); if (x.fbo) gl.deleteFramebuffer(x.fbo); }
      if (peaksMoon?.tex) gl.deleteTexture(peaksMoon.tex);
      if (peaksMode) {
        if (peaksMode.flowTex) gl.deleteTexture(peaksMode.flowTex);
        for (const k of ['geo', 'lit', 'mix', 'direct', 'coarse', 'hor', 'bake', 'behind', 'geoFar', 'consts', 'all']) if (peaksMode[k]) gl.deleteProgram(peaksMode[k]);
      }
      if (peaksConsts) {
        gl.deleteTexture(peaksConsts.tex);
        gl.deleteFramebuffer(peaksConsts.fbo);
      }
      if (birdPass) {
        for (const k of birdPass.kinds) {
          gl.deleteVertexArray(k.vao);
          gl.deleteBuffer(k.mb);
          gl.deleteBuffer(k.ib);
        }
      }
      if (shadow) shadow.map.dispose();
      if (glass) {
        if (glass.tex) gl.deleteTexture(glass.tex);
        if (glass.waterVao) gl.deleteVertexArray(glass.waterVao);
        if (glass.waterBuf) gl.deleteBuffer(glass.waterBuf);
        if (glass.waterIbo) gl.deleteBuffer(glass.waterIbo);
      }
      // (0.5.28) Dispose grass & flower transform-feedback live-list GPU resources.
      clearIntroFence();
      if (zeroIdBuf) gl.deleteBuffer(zeroIdBuf);
      if (grassListPending) gl.deleteSync(grassListPending.fence);
      if (grassList) {
        gl.deleteVertexArray(grassList.vao);
        gl.deleteBuffer(grassList.buf);
      }
      if (grassTf) {
        gl.deleteTransformFeedback(grassTf.tf);
        gl.deleteBuffer(grassTf.buf);
      }
      if (flowerListPending) gl.deleteSync(flowerListPending.fence);
      if (flowerList) {
        gl.deleteVertexArray(flowerList.nearVao);
        gl.deleteVertexArray(flowerList.farVao);
        gl.deleteBuffer(flowerList.nearBuf);
        gl.deleteBuffer(flowerList.farBuf);
      }
      if (flowerTf) {
        gl.deleteTransformFeedback(flowerTf.tf);
        gl.deleteBuffer(flowerTf.buf);
      }
      if (house) {
        gl.deleteTexture(house.lightTex);
        gl.deleteTexture(house.vtables.normals);
        gl.deleteTexture(house.vtables.scalars);
        if (house.ubo) gl.deleteBuffer(house.ubo);
        if (house.mirrorUbo) gl.deleteBuffer(house.mirrorUbo);
        house.lightmap?.dispose();
        if (house.ibo) gl.deleteBuffer(house.ibo);
        if (house.underIbo) gl.deleteBuffer(house.underIbo);
        if (house.underVao) gl.deleteVertexArray(house.underVao);
        gl.deleteBuffer(house.curtains.buf);
        if (house.curtains.ibo) gl.deleteBuffer(house.curtains.ibo);
        gl.deleteVertexArray(house.curtains.vao);
        for (const L of house.leaves ?? []) {
          if (L.vaos) for (const v of L.vaos.values()) gl.deleteVertexArray(v);
          else if (L.vao) gl.deleteVertexArray(L.vao);
          if (L.tbuf) gl.deleteBuffer(L.tbuf);
          if (L.ibuf) gl.deleteBuffer(L.ibuf);
          if (L.ebo) gl.deleteBuffer(L.ebo);
        }
      }
      if (aoPass) {
        if (aoPass.tex) gl.deleteTexture(aoPass.tex);
        if (aoPass.depth) gl.deleteRenderbuffer(aoPass.depth);
        if (aoPass.fbo) gl.deleteFramebuffer(aoPass.fbo);
        if (aoPass.frame) {
          gl.deleteTexture(aoPass.frame.tex);
          gl.deleteFramebuffer(aoPass.frame.fbo);
        }
      }
      if (reflect) {
        gl.deleteTexture(reflect.tex);
        gl.deleteRenderbuffer(reflect.depth);
        gl.deleteFramebuffer(reflect.fbo);
      }
      if (deskWarmTgt) { deleteStillBuf(deskWarmTgt); deskWarmTgt = null; }
      freeStill();
      if (meadowVao) gl.deleteVertexArray(meadowVao);
      if (backdrop) {
        gl.deleteVertexArray(backdrop.vao);
      }
      for (const p of [grass, flowers, trees, deskGeo, laptopGeo, tabletGeo, lampGeo, propsGeo, house, glass, steam]) {
        if (!p) continue;
        if (p.vaos) {
          for (const v of p.vaos.values()) gl.deleteVertexArray(v);
        } else {
          for (const v of [p.vao, p.leafVao, p.shadowVao]) if (v) gl.deleteVertexArray(v);
        }
        if (p.buf) gl.deleteBuffer(p.buf);
        if (p.vbo) gl.deleteBuffer(p.vbo);
        if (p.ebo) gl.deleteBuffer(p.ebo);
      }
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('pointerleave', onPointerOut);
      window.removeEventListener('blur', onPointerOut);
      window.removeEventListener('wheel', onWheel);
    };
  }, [onFail]);

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} />
      <div ref={loadingRef} className={styles.loading} aria-hidden="true" />
      <canvas ref={grainRef} className={styles.grain} style={{ display: 'none' }} />
    </>
  );
}
