/**
 * The 0.3 camera: the S from where the 0.2 pull-back leaves the camera down
 * onto the desk in the meadow and round to face it (ROADMAP.md, "The
 * descent"). Pure: a function of `desk` (the stretch's scroll progress, 0 … 1)
 * and the frame, read every frame and never sprung.
 *
 * The 0.2 camera (camera.js) is a camera with a vertical image plane and a
 * lens shift: `back` and `rise` move it, `tilt` shifts the image up. This one
 * keeps that model for everything far away (the ridges, the sky, the bodies
 * are all drawn on that virtual image plane, unchanged) and adds what 0.2
 * never needed: a real **pitch**. Rotating a camera about its centre maps its
 * image by a homography that doesn't depend on depth, so the shader takes
 * each screen pixel back to the virtual plane (`toVirtual`) and paints it as
 * before; rays that leave the plane behind (looking down past the vertical
 * plane's reach) only see the ground. Near things (the ground, the desk) are
 * traced from the ray itself.
 *
 * World units: the rest camera's eye height is 1 (camera.js's ground plane),
 * and one unit is WORLD_M metres, which sizes the desk. The 0.2 camera ends
 * about 64 m up: the descent really is one.
 */

import { depthOf, descentAt, frameAt, skyUnder } from './camera';
import { mix } from './colour';
import { CONTACT_STOPS, DESK_STOPS, DESK_STOPS_3D } from '../scroll/stops';
import { POOL } from './gl/houseShape';

/** Metres per world unit (the rest camera's eye height). */
export const WORLD_M = 40;

/** The desk's top (metres): width (x), height, depth (z); the table itself
 * is gl/deskShader.js (0.3.6). */
export const DESK_BOX = { w: 1.2, h: 0.75, d: 0.7 };

/**
 * The path, as keyframes over `desk` (0 … 1), each channel eased through
 * them on a monotone cubic (no overshoot; a repeated key is a hold):
 * - `d`: metres from the camera to the desk along the view (+: the camera is
 *   on the mountains' side of the desk, −: past it, looking back at it).
 * - `y`: the camera's height over the ground, metres (eased in log space, so
 *   the drop from the sky to the desk reads at an even pace).
 * - `pitch`: degrees down, on top of the 0.2 lens shift.
 * - `centre`: how far the screen's optical centre has moved from the 0.2
 *   horizon row to the frame's middle (0 → 1): the lens shift going away.
 * - `zoom`: focal length over the 0.2 one (narrows at the very end).
 * - `fit` (0 unless given): how far the zoom gives way to fit the laptop's
 *   screen into a narrow frame (`pitchOf`, 0.3.8).
 * - `tablet`: (0.3.10) the key's channels where the path ends on the
 *   tablet (a portrait frame, `deviceFor`), in its place.
 * - `yaw` (0 unless given): (0.4.0) degrees the camera has turned from
 *   facing the mountains (+z), toward +x first; 180 faces the house.
 * Keys without `d` and `y` are where 0.2 ends (filled in from the descent:
 * `d0` is how far the desk is behind that camera). The two holds are the
 * scroll's stops (../scroll/stops.js): the end of the pull-back, the sun half
 * set, and the top-down shot.
 */
// (0.6.5) Closer, for the Duo: its screen most of a phone's width.
const TABLET_END = { y: 1.07, pitch: 28, centre: 0.95, zoom: 2.6 };

/** The reading position (DESK_PATH's last key, held), where 0.4 starts. */
const READ = { d: -0.3, y: 1.0, pitch: 16.5, centre: 0.85, zoom: 3.0, fit: 1, tablet: TABLET_END };

export const DESK_PATH = {
  d0: 60,
  keys: [
    // Where the pull-back ends, held.
    { at: 0, pitch: 0, centre: 0, zoom: 1 },
    { at: 0.05, pitch: 0, centre: 0, zoom: 1 },
    // Down first, looking ahead: the mountains stay in the frame while the
    // camera drops, then it tips over to look straight down.
    { at: 0.18, d: 34, y: 30, pitch: 18, centre: 0.3, zoom: 1 },
    { at: 0.32, d: 10, y: 10, pitch: 46, centre: 0.7, zoom: 1 },
    { at: 0.4, d: 3, y: 4.5, pitch: 78, centre: 0.95, zoom: 1 },
    // The top-down shot over the closed lid, held.
    { at: 0.46, d: 0, y: 2.6, pitch: 90, centre: 1, zoom: 1 },
    { at: 0.54, d: 0, y: 2.6, pitch: 90, centre: 1, zoom: 1 },
    { at: 0.68, d: -1.3, y: 1.9, pitch: 52, centre: 1, zoom: 1 },
    { at: 0.82, d: -1.0, y: 1.2, pitch: 18, centre: 0.9, zoom: 1.05 },
    // The reading position, held.
    // (0.3.8) In close: the open laptop's screen about 42% of a 16:10
    // frame's width, the mountains over its lid. (0.3.14) Closer, the
    // screen about 57% of the width, from an eye a little lower so the
    // mountains stay over the lid.
    // (0.6.5) In to work at: the screen about 78% of a 16:10 frame's
    // width, a strip of lawn over the lid, half the F-key row below.
    // (0.3.10) A portrait frame looks down onto the tablet's screen, its
    // middle at the frame's, the mountains over its top.
    // (0.6.19) Held from 0.97, not 0.92: the glide from the desk top
    // arrives moving, not early and waiting.
    { at: 0.97, ...READ },
    { at: 1, ...READ },
  ],
};

/**
 * (0.5.3) The path under the 3D opening (../peaks.js): it picks up where
 * the flight down the valley leaves the camera, over the sunlit meadow
 * plateau with the desk 42 m ahead and no lens shift (`centre: 1`), so the
 * entire 3D range stays framed above the trees until the camera tips down
 * onto the desk. No hold at the start: the pull-back's is the 2D opening's
 * (`?peaks=0`, the layered renderer).
 */
export const DESK_PATH_3D = {
  d0: DESK_PATH.d0,
  keys: [
    { at: 0, d: 85, y: 62, pitch: 14, centre: 1, zoom: 1 },
    { at: 0.14, d: 38, y: 30, pitch: 24, centre: 1, zoom: 1 },
    { at: 0.28, d: 14, y: 12, pitch: 48, centre: 1, zoom: 1 },
    { at: 0.38, d: 4, y: 4.8, pitch: 76, centre: 1, zoom: 1 },
    ...DESK_PATH.keys.filter(k => k.at >= 0.46),
  ],
};

/**
 * (0.4.0) The contact path, over `contact` (0 … 1, the stretch after the
 * desk), keyed like DESK_PATH (`d` is the camera's z, metres: negative is
 * toward the house; `x` across).
 *
 * (0.4.10) A crane over the walk from the desk to the house (the owner):
 * the camera rises back over the desk to look straight down at it, and
 * only while it looks straight down does it turn, slowly, the ground
 * turning 180° under it as it drifts back and up toward the house, so the
 * turn never sweeps the meadow's sides past. Facing the house, it tilts
 * up to it, following the path (where the person from the desk will walk,
 * ROADMAP.md "0.4"), comes up to the house, then goes up and over onto the
 * pool and holds looking straight down at it: the contact hold
 * (../scroll/stops.js CONTACT_STOPS).
 */
const POOL_HIGH = { y: POOL.at[1] + 15 };
// (0.4.25) `poolFit`: the hold fits the pool to the frame (pitchOf).
const POOL_HOLD = { d: POOL.at[2], y: POOL.at[1] + 6.5, pitch: 90, centre: 1, zoom: 1, yaw: 180, poolFit: 1, tablet: POOL_HIGH };

export const CONTACT_PATH = {
  keys: [
    // Where the desk's path ends, held.
    { at: 0, ...READ },
    { at: 0.03, ...READ },
    // Back up over the desk, straight down at it.
    // (0.6.19) No lingering here (its 0.17 key went): the scroll glides
    // at one pace between viewpoints (../scroll/viewpoints.js), and a
    // near-still stretch read as a pause.
    { at: 0.13, d: 0, y: 2.8, pitch: 90, centre: 1, zoom: 1 },
    // Still straight down, the ground turning under it as it drifts back
    // and up toward the house, until it faces it.
    { at: 0.32, d: -2.5, y: 9, pitch: 90, centre: 1, zoom: 1, yaw: 180 },
    // Tilting up to the house, along the path.
    { at: 0.45, d: -12, y: 6.5, pitch: 20, centre: 1, zoom: 1, yaw: 180 },
    // The house on the hill, faced, passed through without lingering
    // (0.6.19: its 0.66 key went, for the same reason).
    { at: 0.6, d: -34, y: 5, pitch: 5, centre: 1, zoom: 1, yaw: 180 },
    // Up and over, onto the pool: the contact hold.
    { at: 0.82, d: -52, y: 15, pitch: 50, centre: 1, zoom: 1, yaw: 180 },
    // (A portrait frame from higher up, so the pool fits its width.)
    { at: 0.93, ...POOL_HOLD },
    { at: 1, ...POOL_HOLD },
  ],
};

/** Precompute Fritsch–Carlson monotone cubic tangents (flat at the end;
 * the start keeps its first segment's slope, 0.6.19). */
function compileMonotone(xs, ys) {
  const n = xs.length;
  const dk = new Float64Array(n - 1);
  for (let i = 0; i < n - 1; i++) dk[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  const m = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) m[i] = dk[i - 1] * dk[i] <= 0 ? 0 : (dk[i - 1] + dk[i]) / 2;
  // (0.6.19) A path's start keeps its first segment's speed. Only
  // DESK_PATH_3D starts unheld (it picks up the flight from the peaks,
  // still moving: peaks.js slopes); a held start's first segment is flat,
  // so its tangent stays 0.
  m[0] = dk[0];
  for (let i = 0; i < n - 1; i++) {
    if (dk[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / dk[i];
    const b = m[i + 1] / dk[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * dk[i];
      m[i + 1] = t * b * dk[i];
    }
  }
  return { ys, m };
}

/** Evaluate a compiled monotone spline at `x` with pre-located segment `i, h, t, t2, t3`. */
function evalMonotone(xs, sp, x, i, h, t, t2, t3) {
  const { ys, m } = sp;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[xs.length - 1];
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
}

/** A path's keys, any without `d` and `y` filled in from where 0.2 leaves
 * the camera. */
function keysFrom(path, end, device) {
  const y = (1 + end.rise) * WORLD_M;
  return path.keys.map(k => ({ fit: 0, yaw: 0, x: 0, poolFit: 0, ...(k.d == null ? { ...k, d: DESK_PATH.d0, y } : k), ...(device === 'tablet' ? k.tablet : null) }));
}

const splineCache = new WeakMap();
function compiledPath(path, end, device) {
  let map = splineCache.get(path);
  if (!map) {
    map = new Map();
    splineCache.set(path, map);
  }
  const cacheKey = `${device === 'tablet' ? 't' : 'l'}:${end.rise}`;
  let compiled = map.get(cacheKey);
  if (!compiled) {
    const keys = keysFrom(path, end, device);
    const xs = Float64Array.from(keys, k => k.at);
    const ch = key => compileMonotone(xs, Float64Array.from(keys, k => k[key]));
    compiled = {
      xs,
      d: ch('d'),
      logY: compileMonotone(xs, Float64Array.from(keys, k => Math.log(k.y))),
      pitch: ch('pitch'),
      yaw: ch('yaw'),
      centre: ch('centre'),
      zoom: ch('zoom'),
      fit: ch('fit'),
      poolFit: ch('poolFit'),
      x: ch('x'),
    };
    if (map.size >= 8) map.clear();
    map.set(cacheKey, compiled);
  }
  return compiled;
}

/** The camera at `x` along a path (deskCameraAt's fields). */
function cameraOn(path, x, end, device) {
  const sp = compiledPath(path, end, device);
  const xs = sp.xs;
  let i = 0;
  let h = 1;
  let t = 0;
  let t2 = 0;
  let t3 = 0;
  if (x > xs[0] && x < xs[xs.length - 1]) {
    while (x > xs[i + 1]) i++;
    h = xs[i + 1] - xs[i];
    t = (x - xs[i]) / h;
    t2 = t * t;
    t3 = t2 * t;
  }
  const d = evalMonotone(xs, sp.d, x, i, h, t, t2, t3);
  const y = Math.exp(evalMonotone(xs, sp.logY, x, i, h, t, t2, t3));
  const deskBack = end.back + DESK_PATH.d0 / WORLD_M;
  return {
    ...end,
    back: deskBack - d / WORLD_M,
    rise: y / WORLD_M - 1,
    pitch: (evalMonotone(xs, sp.pitch, x, i, h, t, t2, t3) * Math.PI) / 180,
    yaw: (evalMonotone(xs, sp.yaw, x, i, h, t, t2, t3) * Math.PI) / 180,
    centre: evalMonotone(xs, sp.centre, x, i, h, t, t2, t3),
    zoom: evalMonotone(xs, sp.zoom, x, i, h, t, t2, t3),
    fit: evalMonotone(xs, sp.fit, x, i, h, t, t2, t3),
    poolFit: evalMonotone(xs, sp.poolFit, x, i, h, t, t2, t3),
    eye: y / WORLD_M,
    // How far ahead of the camera the desk is (toward the mountains).
    ahead: -d / WORLD_M,
    // (0.4.10) Across, metres.
    x: evalMonotone(xs, sp.x, x, i, h, t, t2, t3),
    end,
  };
}

/**
 * The camera at `desk` (> 0): the 0.2 camera's fields (`back`, `rise`,
 * `tilt`, `k`, `ranges`, for frameAt and the rest of sceneAt) plus `pitch`
 * and `yaw` (radians), `centre`, `zoom`, `eye` (height) and `ahead` (the
 * desk's distance in front of the camera), both in world units.
 * `opts.device`: the tablet's end in place of the laptop's (0.3.10).
 */
export function deskCameraAt(desk, recipe, opts = {}) {
  return cameraOn(opts.peaks ? DESK_PATH_3D : DESK_PATH, desk, descentAt(1, recipe, opts), opts.device);
}

/**
 * (0.4.2) The free camera (freeCam.js: metres, radians) as the scene's
 * camera, for the dev-only /house route: anywhere, looking anywhere.
 */
export function freeCameraAt(free, recipe, opts = {}) {
  const end = descentAt(1, recipe, opts);
  const deskBack = end.back + DESK_PATH.d0 / WORLD_M;
  const y = Math.max(0.05, free.y);
  return {
    ...end,
    back: deskBack - free.z / WORLD_M,
    rise: y / WORLD_M - 1,
    pitch: free.pitch,
    yaw: free.yaw,
    centre: 1,
    zoom: free.zoom,
    fit: 0,
    eye: y / WORLD_M,
    ahead: -free.z / WORLD_M,
    x: free.x,
    end,
  };
}

/** (0.4.0) The camera at `contact` (> 0), past the desk: CONTACT_PATH. */
export function contactCameraAt(contact, recipe, opts = {}) {
  return cameraOn(CONTACT_PATH, contact, descentAt(1, recipe, opts), opts.device);
}

/**
 * The frame under the 0.3 camera: frameAt with the camera's back and rise,
 * but each ridge keeps the look it had where 0.2 ended (its `t`, `flat`).
 * frameAt reads a ridge's look from its foot's slot on the frame, and coming
 * down to the ground every foot slides to the horizon: every range would
 * turn to haze.
 */
export function deskFrameAt(layout, h, cam) {
  const view = frameAt(layout, h, cam);
  const was = frameAt(layout, h, cam.end);
  view.ridges.forEach((rc, i) => {
    rc.t = was.ridges[i].t;
    rc.flat = was.ridges[i].flat;
  });
  view.desk = true;
  return view;
}

/**
 * (0.3.10) Which device the path ends on, by the frame's shape, not the
 * device: a portrait frame gets the tablet (a 3:4 screen that fits a
 * phone's width), anything else the laptop. Only one stands on the desk.
 */
export const deviceFor = (w, h) => (h > w ? 'tablet' : 'laptop');

/** How wide each device's screen is at the reading position (`span`, of the
 * frame's height per unit of zoom) and how much of a narrow frame's width
 * it may take (`most`). */
const SCREEN_FIT = { laptop: { span: 0.39, most: 0.8 }, tablet: { span: 0.155, most: 0.86 } };

/** (0.4.25) The pool's share of the frame at the hold: across (a narrow
 * frame's, a wide one's), and down at most. */
const POOL_FRAME = { narrow: 0.88, wide: 0.6, down: 0.5 };

/**
 * The pitch as the shader takes it: the optical centre on screen (`sx`,
 * `sy`) and on the virtual plane (`vx`, `vy`, the 0.2 frame's horizon), the
 * focal length `f` (CSS px, the frame's: ground at depth 1 lands on its
 * foot), the zoom, and cos/sin of the pitch. Null at no pitch.
 */
export function pitchOf(cam, view, w, h) {
  if (!cam?.end) return null;
  // (0.3.8) At the reading position the device's screen spans `span` of
  // the frame's height across per unit of zoom; a narrow frame zooms out
  // until it spans `most` of the width at most.
  const fit = cam.fit ?? 0;
  const { span, most } = SCREEN_FIT[deviceFor(w, h)];
  let zoom = cam.zoom * (1 - fit) + Math.min(cam.zoom, ((most / span) * w) / h) * fit;
  // A very wide, short frame (a phone on its side, ~2.2:1) has room
  // either side of the laptop's screen and none above: closer, so the
  // screen takes ~92% of the height, not ~76% (cropping the lid's top and
  // the keys); a 16:10 or 16:9 frame is unchanged.
  const wide = Math.min(1, Math.max(0, (w / h - 1.85) / 0.3));
  if (deviceFor(w, h) === 'laptop') zoom *= 1 + 0.21 * fit * wide * wide * (3 - 2 * wide);
  const f = h - (view.horizon + cam.tilt * h);
  // (0.4.25) Over the pool, zoomed so the pool and its coping fit the
  // frame by its shape (they were one framing for every frame, small on a
  // short or a narrow one): across up to POOL_FRAME's share of the width
  // (more of a narrow frame's, less of a wide one's), down at most its
  // share of the height, so a contact form has room round it; the share
  // runs smoothly with the aspect, no step.
  const pf = cam.poolFit ?? 0;
  if (pf > 0 && f > 0) {
    const Y = Math.max(1, cam.eye * WORLD_M - POOL.at[1]);
    const a = w / h;
    const t = Math.min(1, Math.max(0, (a - 0.5) / 1.3));
    const across = POOL_FRAME.narrow + (POOL_FRAME.wide - POOL_FRAME.narrow) * t * t * (3 - 2 * t);
    const fitZ = Math.min((across * w * Y) / ((POOL.w + 0.7) * f), (POOL_FRAME.down * h * Y) / ((POOL.d + 0.7) * f));
    zoom = zoom * (1 - pf) + Math.min(3, Math.max(0.5, fitZ)) * pf;
  }
  const vy = view.horizon;
  return {
    sx: w / 2,
    sy: vy + (h / 2 - vy) * cam.centre,
    vx: w / 2,
    vy,
    f,
    zoom,
    cos: Math.cos(cam.pitch),
    sin: Math.sin(cam.pitch),
    // (0.4.0) The yaw's cos and sin.
    yc: Math.cos(cam.yaw ?? 0),
    ys: Math.sin(cam.yaw ?? 0),
  };
}

/**
 * (0.4.0) A screen point's ray in the world (y down, z toward the
 * mountains): the pitch, then the yaw.
 */
function worldRay(P, x, y) {
  const u = (x - P.sx) / P.zoom;
  const v = (y - P.sy) / P.zoom;
  const yv = v * P.cos + P.f * P.sin;
  const zv = P.f * P.cos - v * P.sin;
  const yc = P.yc ?? 1;
  const ys = P.ys ?? 0;
  return { x: u * yc + zv * ys, y: yv, z: zv * yc - u * ys };
}

/**
 * (0.4.0) The depth a ray is divided by to land on the virtual plane:
 * its z facing the mountains, its length across the ground facing away,
 * blended on the yaw. The far scene is painted on a plane only the
 * mountains' side has; turned away, the sky there is the sky at the same
 * height (a function of how high the ray points), so nothing behind the
 * camera tears. Ridges and bodies fade out off the plane (mistShader.js).
 */
export function planeDepth(P, r) {
  const k = 0.5 - 0.5 * (P.yc ?? 1);
  return r.z + (Math.hypot(r.x, r.z) - r.z) * k;
}

/** (0.4.0) How far the camera may turn (1 − cos of the yaw) before the
 * body is off the plane's painting and its hit target goes: the shaders
 * fade the plane over the same turn. */
export const YAW_OFF = 0.02;

/** (0.4.12) Turned off the mountains' plane, the ground's haze: where it
 * starts and the distance over which it thickens (metres; the air's share
 * 1 − e^(−(d − start) / scale)). The meadow runs on to the horizon
 * (mistShader.js), and the hill's lawn hazes the same (houseShader.js), so
 * it sits in it. */
export const TURNED_HAZE = [60, 350];
export const TURNED_HAZE_GLSL = `float turnedHaze(float d) { return 1.0 - exp(-max(d - ${TURNED_HAZE[0].toFixed(1)}, 0.0) / ${TURNED_HAZE[1].toFixed(1)}); }`;

/** A screen point on the virtual plane (null: the ray leaves it behind). */
export function toVirtual(P, x, y) {
  const r = worldRay(P, x, y);
  const zv = planeDepth(P, r);
  if (zv <= 1e-3 * P.f) return null;
  return { x: P.vx + (P.f * r.x) / zv, y: P.vy + (P.f * r.y) / zv };
}

/** A virtual-plane point on screen (null: behind the camera, or the camera
 * turned off the plane, 0.4.0), and how much a length there is scaled on
 * screen (`k`). */
export function toScreen(P, x, y) {
  if (1 - (P.yc ?? 1) > YAW_OFF) return null;
  const yc = P.yc ?? 1;
  const ys = P.ys ?? 0;
  const u = (x - P.vx) * yc - P.f * ys;
  const fz = (x - P.vx) * ys + P.f * yc;
  const yv = y - P.vy;
  const v = yv * P.cos - fz * P.sin;
  const z = yv * P.sin + fz * P.cos;
  if (z <= 1e-3 * P.f) return null;
  const k = (P.zoom * P.f) / z;
  return { x: P.sx + k * u, y: P.sy + k * v, k };
}

/**
 * How much wider than the frame the virtual plane's ridge band reaches
 * across the screen (≥ 1): the crest texture covers that much (crestShader's
 * `uM`). Looked for along the screen's edges, wherever the ray still meets
 * the plane above `front` (the meadow's top: below it there are no ridges).
 */
export function pitchSpan(P, w, h, front) {
  if (!P) return 1;
  let m = 1;
  for (let i = 0; i <= 32; i++) {
    const y = (h * i) / 32;
    for (const x of [0, w]) {
      const q = toVirtual(P, x, y);
      if (q && q.y < front) m = Math.max(m, Math.abs(q.x - w / 2) / (w / 2));
    }
  }
  return Math.min(4, m);
}

/**
 * The smallest a ridge's crest is sampled at under the 0.3 camera (its scale
 * over the widest pitch span): what the crest noise's range must cover
 * there, like camera.js descentWidest for the pull-back.
 */
export function deskWidest(scene, h, recipe) {
  const end = descentAt(1, recipe);
  const deskBack = end.back + DESK_PATH.d0 / WORLD_M;
  const back = Math.max(...DESK_PATH.keys.filter(k => k.d != null).map(k => deskBack - k.d / WORLD_M));
  const zs = [...scene.ridges.map(rd => rd.z ?? depthOf(rd.base, scene.horizon, h)), ...end.ranges.map(g => g.z)];
  return Math.min(1, ...zs.map(z => z / (z + back))) / 4;
}

/** Where the scroll comes to rest (../scroll/stops.js), checked against the
 * path's holds: each must sit inside one. */
export const deskHolds = () =>
  [
    ...DESK_STOPS.map(at => [DESK_PATH.keys, at]),
    ...DESK_STOPS_3D.map(at => [DESK_PATH_3D.keys, at]),
    ...CONTACT_STOPS.map(at => [CONTACT_PATH.keys, at]),
  ].map(([ks, at]) => {
    const i = ks.findIndex((k, j) => j + 1 < ks.length && k.at <= at && ks[j + 1].at >= at);
    return i >= 0 && ['d', 'x', 'y', 'pitch', 'centre', 'zoom', 'yaw'].every(c => ks[i][c] === ks[i + 1][c]);
  });

/**
 * (0.3) The sky's life in the closing shot: as the sky comes back behind
 * the desk it fills out, with a fuller gradient (more of the ramp between the
 * frame's top and the horizon), clouds, birds by day and stars at night.
 * `amount` fades it in over arc 2 (LIFE_IN).
 */
export const LIFE_IN = [0.62, 0.86];
export const DESK_SKY = { top: 0.03, horizon: 0.4 };

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * (0.3.8) The laptop's lid, degrees open, over `desk`: shut through the
 * top-down hold, then opening from 15% to 90% of arc 2 (the hold's end to
 * the reading position, DESK_PATH), to `open`. It eases out, leading the
 * camera, so the screen faces it before it gets low.
 */
export const LID = { arc: [0.54, 0.92], over: [0.15, 0.9], open: 108 };

export function lidAt(desk) {
  const [a, b] = LID.arc;
  const t = Math.min(1, Math.max(0, ((desk - a) / (b - a) - LID.over[0]) / (LID.over[1] - LID.over[0])));
  // Smoothstep's start, then an ease-out: quick to lift, slow to settle.
  return LID.open * (1 - (1 - t) ** 2.4) * Math.min(1, t * 6);
}

/**
 * (0.6.58) The Duo's own "lid" on portrait frames, degrees (its pose reads
 * it as the laptop's, duoPose): straight along the desk from just after the
 * top-down hold to the reading position, so its unfold, turn and stand-up
 * (each eased in duoPose) take most of the glide, landing as the camera
 * settles. The laptop's lid leads the camera and is done halfway.
 */
export const DUO_SPAN = [0.58, 0.99];
export function duoLidAt(desk) {
  return LID.open * Math.min(1, Math.max(0, (desk - DUO_SPAN[0]) / (DUO_SPAN[1] - DUO_SPAN[0])));
}

/** How dark the scene is: 1 for a moon recipe. */
const nightOf = r => (r?.body === 'moon' ? 1 : 0);

/**
 * The sky's life at `desk`: { amount, birds, stars, cloud: [lit, shade],
 * bird } (colours as hex), or null where there's none. Mid-switch `prev`
 * and `e` blend the scenes' birds and stars.
 */
export function skyLifeAt(desk, recipe, stops, { prev = null, e = 1 } = {}) {
  const amount = smooth(LIFE_IN[0], LIFE_IN[1], desk);
  if (amount <= 0) return null;
  const night = prev ? nightOf(prev) + (nightOf(recipe) - nightOf(prev)) * e : nightOf(recipe);
  return {
    amount,
    birds: 1 - night,
    stars: night,
    cloud: [mix(stops[1], '#ffffff', 0.3 - 0.22 * night), mix(stops[3], stops[1], 0.45)],
    bird: mix(stops[5], '#000000', 0.35),
  };
}

/**
 * The sky under the 0.3 camera: camera.js skyUnder's, moved toward
 * DESK_SKY by the sky's life, measured from the frame's top (on the virtual
 * plane) to the horizon, so the sky behind the desk shows more of the ramp
 * than a plain top colour.
 */
export function deskSkyAt(view, h, pitch, life) {
  const base = skyUnder(view, h);
  if (!life || !pitch) return base;
  const top = toVirtual(pitch, pitch.sx, 0);
  if (!top || top.y >= view.horizon - 1) return base;
  const scale = ((DESK_SKY.horizon - DESK_SKY.top) * h) / (view.horizon - top.y);
  const shift = DESK_SKY.top * h - top.y * scale;
  const k = life.amount;
  return { scale: base.scale + (scale - base.scale) * k, shift: base.shift + (shift - base.shift) * k };
}

/**
 * (0.3.1) The grass's colours under the desk camera (the recipe's
 * `desk.grass`: root, mid, tip, ground), blended mid-switch on `e`.
 */
export function grassOf(recipe, { prev = null, e = 1 } = {}) {
  const b = recipe?.desk?.grass;
  const a = prev?.desk?.grass;
  if (!b) return null;
  const g = a ? Object.fromEntries(Object.keys(b).map(k => [k, mix(a[k], b[k], e)])) : b;
  // `far`: the colour a field of blades reads as from afar (the ground
  // takes it where the blades get too small to see).
  return { ...g, far: mix(g.mid, g.tip, 0.35) };
}

/** The camera in metres, the desk's centre on the ground at the origin: y
 * up, z forward (toward the mountains). */
/**
 * (0.4.13) Whether any of a box (lo, hi: metres) can be in the frame: the
 * camera at `cm` (metres) looking as `P` (pitchOf) has it, the frame w × h
 * (CSS px). False only when all eight corners are outside one side of the
 * view (or behind it), so it never drops what shows; it lets the house's
 * passes rest while the camera looks away from it (straight down at the
 * desk, turning).
 */
export function boxSeen(P, cm, w, h, lo, hi, yPad = 0) {
  const fx = P.ys * P.cos;
  const fy = -P.sin;
  const fz = P.yc * P.cos;
  const rx = P.yc;
  const rz = -P.ys;
  const ux = P.sin * P.ys;
  const uy = P.cos;
  const uz = P.sin * P.yc;
  const f = P.f * P.zoom;
  const sx = P.sx;
  const sy = P.sy;
  const wsx = w - sx;
  const syTop = sy - yPad;
  const hsy = h - sy - yPad;
  const lx = lo[0] - cm.x;
  const ly = lo[1] - cm.y;
  const lz = lo[2] - cm.z;
  const hx = hi[0] - cm.x;
  const hy = hi[1] - cm.y;
  const hz = hi[2] - cm.z;
  let o0 = 0, o1 = 0, o2 = 0, o3 = 0, o4 = 0;
  for (let k = 0; k < 8; k++) {
    const vx = k & 1 ? hx : lx;
    const vy = k & 2 ? hy : ly;
    const vz = k & 4 ? hz : lz;
    const x = vx * rx + vz * rz;
    const y = vx * ux + vy * uy + vz * uz;
    const z = vx * fx + vy * fy + vz * fz;
    if (z < 0.05) o0++;
    if (x * f + sx * z < 0) o1++;
    if (wsx * z - x * f < 0) o2++;
    if (syTop * z - y * f < 0) o3++;
    if (hsy * z + y * f < 0) o4++;
  }
  return o0 < 8 && o1 < 8 && o2 < 8 && o3 < 8 && o4 < 8;
}

export const cameraMetres = cam => ({ x: cam.x ?? 0, y: cam.eye * WORLD_M, z: -cam.ahead * WORLD_M });

/** The near and far planes for depth (world units): the grass, the desk's
 * things and the trees (the far copses, 0.3.5) lie between. */
export const DEPTH = { near: 0.04 / WORLD_M, far: 400 / WORLD_M };

/**
 * Where a screen point (CSS px) meets the ground, in metres from the desk's
 * centre ({ x, z, d }: d the distance from the camera's foot), or null when
 * it points at the sky.
 */
export function groundAt(P, cam, x, y) {
  return planeAt(P, cam, x, y, 0);
}

/** (0.4.2) Where a screen point meets the level plane `at` metres up
 * (groundAt's fields), or null when it points away from it. */
export function planeAt(P, cam, x, y, at) {
  if (!P) return null;
  // The ray (y down), then y up.
  const r = worldRay(P, x, y);
  const c = cameraMetres(cam);
  if (r.y <= 1e-6 || c.y <= at) return null;
  const t = (c.y - at) / r.y;
  const dx = r.x * t;
  const dz = r.z * t;
  return { x: c.x + dx, z: c.z + dz, d: Math.hypot(dx, dz) };
}

/**
 * (0.3.1) The grass lit by the scene, like the ridges: `sun` the body's
 * light (warm and low by evening, the moon's cool light at night; the
 * ridges' crest light when it's up, else the air's glow), `sky` the tint of
 * the sky overhead (max channel 1), and `dir` where the light comes from
 * across the ground (x, z: toward the body, beyond the mountains).
 */
export function grassLit(g, { stops, light, body, pitch, w }) {
  if (!g) return null;
  const sun = light.st > 0 ? light.col : light.mist;
  const [r, gr, b] = [0, 2, 4].map(i => parseInt(mix(stops[0], stops[1], 0.5).slice(1 + i, 3 + i), 16));
  const top = Math.max(r, gr, b, 1);
  const az = pitch ? Math.atan((body.x - w / 2) / pitch.f) : 0;
  // `env`: the sky as a polished surface mirrors it, overhead and toward
  // the horizon (the laptop, 0.3.8).
  return { ...g, sun, sky: [r / top, gr / top, b / top], dir: [Math.sin(az), Math.cos(az)], env: [stops[0], mix(stops[1], stops[2], 0.5)] };
}
