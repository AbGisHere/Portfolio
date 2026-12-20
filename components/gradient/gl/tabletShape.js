/**
 * (0.3.10) The device on portrait frames (deskCamera.js `deviceFor`): its
 * size, how it leans on a stack of books, and the shadow and light they
 * throw on the desk. Shared by its own shader (tabletShader.js) and the
 * desk's (deskShader.js). Metres.
 *
 * (0.6.5) An iPhone Duo in place of the 13-inch tablet (Apple's specs:
 * 164.6 × 117.8 × 5.2 mm open, the inner screen 7.6", 1878 × 2670),
 * stood on its side so its inner screen is tall, and folding along the
 * middle: shut (the top half down over the screen, the 5.4" outer screen
 * showing) until the laptop's lid would open, then unfolding with it
 * (`duoShut`, from `uLid`). The names stay the tablet's.
 */
import { DESK_BOX } from '../deskCamera';
import { LAPTOP } from './laptopShape';

const LEAN = (72 * Math.PI) / 180; // from the desk: the laptop's screen at 108° open

export const TABLET = {
  w: 0.1178, // across (x)
  d: 0.1646, // tall open, foot to top, along the lean; the fold at half
  t: 0.0052, // thick open (shut, twice)
  corner: 0.0095,
  lean: LEAN,
  // Its foot's middle, the edge it stands on, on the planks: where its
  // screen's middle lands near the laptop's, so the path's end frames it.
  at: [0, DESK_BOX.h + 0.0004, 0.07],
  // The inner screen under the glass, centred, a thin black border round
  // it (7.6" at 1878 × 2670); the outer one on the top half's back (5.4",
  // 1398 × 2034, across while it lies on its side).
  screen: { w: 0.111, h: 0.1579, r: 0.0068 },
  outer: { w: 0.1131, h: 0.0777, r: 0.0078 },
  // Night Sky titanium.
  metal: '#2a2d35',
  /** The lid's angle, fully open (deskCamera.js LID.open), in radians: the
   * Duo is open as far as the lid is. */
  open: (108 * Math.PI) / 180,
};

const { w: TW, d: TD, t: TT } = TABLET;

/**
 * (0.6.5) The Duo's pose from the lid's angle (degrees), in two steps:
 * lying shut in the middle of the desk (the top-down view), upright as a
 * phone, it turns a quarter onto its side as it unfolds, still lying
 * (`turn`, `shut` 1 → 0); then it stands up against the books (`lie`
 * 1 → 0), its foot sliding back to them. Lying, its middle is at `LIE_Z`
 * from its standing foot. The same in GLSL (DUO_POSE_GLSL).
 */
export const LIE_Z = -0.075;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// (0.6.58) Three movements, each long enough to feel (the owner, after the
// real Duo's unfold): it opens as a book does, then turns its quarter, then
// stands up against the books, each eased and overlapping the next a little.
// Unfolding and turning had run together over the first 22% of the lid's
// quick-lift curve, 160 ms of the glide; `p` now follows the camera
// (duoLidAt in deskCamera.js).
const UNFOLD = [0, 0.5];
const TURN = [0.3, 0.7];
const STAND = [0.6, 1];
export function duoPose(lidDeg) {
  const p = Math.min(1, Math.max(0, (lidDeg * Math.PI) / 180 / TABLET.open));
  return { turn: 1 - smooth(TURN[0], TURN[1], p), shut: 1 - smooth(UNFOLD[0], UNFOLD[1], p), lie: 1 - smooth(STAND[0], STAND[1], p) };
}

const COS = Math.cos(LEAN);
const SIN = Math.sin(LEAN);
/** Along the tablet, foot to top (`u`), and out of its screen (`n`). */
export const TABLET_U = [0, SIN, COS];
export const TABLET_N = [0, COS, -SIN];

/**
 * (0.6.5) GLSL: the Duo's pose. `duoPlace` takes a point (or, `pt` 0, a
 * direction) of the Duo leaning at TABLET.lean about its foot to where it
 * is: leaned back toward flat by `lie`, turned about its middle by `turn`
 * (a quarter), its middle moved to LIE_Z while lying; `duoUnplace` the
 * other way, to the frame of the Duo leaning at its present angle.
 */
export const DUO_POSE_GLSL = `
vec3 duoYaw(vec3 v, float turn) {
  // Turned so that, shut and upright, its fold is on its left (as the
  // camera looks down) and it opens as a book does, right to left.
  float a = -turn * 1.5707963;
  float c = cos(a);
  float s = sin(a);
  return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
}
vec3 duoU(float lie) { float a = ${(LEAN).toFixed(5)} * (1.0 - lie); return vec3(0.0, sin(a), cos(a)); }
vec3 duoN(float lie) { float a = ${(LEAN).toFixed(5)} * (1.0 - lie); return vec3(0.0, cos(a), -sin(a)); }
float duoLen(float shut) { return ${(0.1646).toFixed(5)} * (1.0 - 0.5 * shut); }
vec3 duoPlace(vec3 p, float pt, float lie, float turn, float shut) {
  vec3 U = duoU(lie);
  vec3 N = duoN(lie);
  vec3 q = vec3(p.x, 0.0, 0.0) + U * dot(p, vec3(${[0, SIN, COS].map(v => v.toFixed(5)).join(', ')})) + N * dot(p, vec3(${[0, COS, -SIN].map(v => v.toFixed(5)).join(', ')}));
  if (pt < 0.5) return duoYaw(q, turn);
  float len = duoLen(shut);
  vec3 cl = U * (len * 0.5);
  return duoYaw(q - cl, turn) + cl + vec3(0.0, 0.0, ${LIE_Z.toFixed(5)} - len * 0.5) * lie;
}
vec3 duoUnplace(vec3 q, float lie, float turn, float shut) {
  float len = duoLen(shut);
  vec3 cl = duoU(lie) * (len * 0.5);
  return duoYaw(q - cl - vec3(0.0, 0.0, ${LIE_Z.toFixed(5)} - len * 0.5) * lie, -turn) + cl;
}
`;

/**
 * The books it leans on, bottom to top, in the desk's frame from the
 * tablet's foot: cloth hardbacks, long side across, each turned a little
 * (`yaw`), spines alternately to the camera (`spine` −1) and away, the
 * stack off to the right so it shows past the tablet's side. The top
 * one's front edge is where the tablet's back rests: above the tablet's
 * middle, so it can't tip back over them.
 */
// (0.6.5) Three, 76 mm: the Duo's back rests on them just below its fold,
// so it stands shut as well as open.
const STACK = [
  { w: 0.205, d: 0.142, h: 0.03, yaw: 0.06, x: 0.05, back: 0.01, spine: -1, cloth: '#2f4a3a' },
  { w: 0.19, d: 0.13, h: 0.022, yaw: -0.08, x: 0.036, back: 0.005, spine: 1, cloth: '#6b2a26' },
  { w: 0.178, d: 0.12, h: 0.024, yaw: 0.1, x: 0.044, back: 0, spine: -1, cloth: '#d6ccb4' },
];

/** Each book with where it lies: `y` its foot, `z` its middle (from the
 * tablet's foot). */
export const BOOKS = (() => {
  const top = STACK.reduce((a, b) => a + b.h, 0);
  // The tablet's back face at the stack's top.
  const rest = top * (COS / SIN);
  let y = 0;
  return STACK.map(b => {
    // How far its nearest corner sits in front of its middle, turned.
    const reach = (Math.abs(Math.sin(b.yaw)) * b.w + Math.cos(b.yaw) * b.d) / 2;
    const book = { ...b, y, z: rest + b.back + reach };
    y += b.h;
    return book;
  });
})();

/** The top of the stack, and how far up the tablet its back rests on it. */
export const STACK_H = BOOKS.at(-1).y + BOOKS.at(-1).h;
export const REST_AT = STACK_H / SIN;

const f = x => x.toFixed(5);

/**
 * GLSL: how far a point (metres, from the tablet's foot) lies in the
 * tablet's and the books' shadow (0 … 1), from the light the laptop's
 * comes from (`laptopLight`), with the dark where they meet the desk; and
 * `tabletGlow`, its lit screen as a soft panel light, as `laptopGlow`;
 * `tabletAlong`, (0.3.11) the tablet's alone along any light L, up to `far`.
 * Needs LAPTOP_SHADE_GLSL (`laptopBox`, `laptopLight`).
 */
const STACK_C = [BOOKS.reduce((a, b) => a + b.x, 0) / BOOKS.length, BOOKS.reduce((a, b) => a + b.z, 0) / BOOKS.length];
// Round the stack: its widest book's half diagonal, and how far the books
// sit off their middle.
const STACK_R = Math.max(...BOOKS.map(b => Math.hypot(b.w, b.d) / 2 + Math.hypot(b.x - STACK_C[0], b.z - STACK_C[1])));

export const TABLET_SHADE_GLSL = `// (0.6.58) Never set, so 0, but the compiler can't know it: tabletShade's
// loop over the books stays a loop (peaksShader's uTerrZ, 0.6.55).
uniform int uDuoZ;
${BOOKS.map(
  (b, i) => `float book${i}(vec2 p) {
  p -= vec2(${f(b.x)}, ${f(b.z)});
  return laptopBox(vec2(p.x * ${f(Math.cos(b.yaw))} + p.y * ${f(Math.sin(b.yaw))}, p.y * ${f(Math.cos(b.yaw))} - p.x * ${f(Math.sin(b.yaw))}), vec2(${f(b.w / 2)}, ${f(b.d / 2)}), 0.002);
}`,
).join('\n')}
// (0.6.5) The Duo's pose from the lid (uLid), as duoPose.
${DUO_POSE_GLSL}
float duoP() { return clamp(atan(uLid.y, uLid.x) / ${f(TABLET.open)}, 0.0, 1.0); }
float duoShutAt(float p) { return 1.0 - smoothstep(${f(UNFOLD[0])}, ${f(UNFOLD[1])}, p); }
float duoTurnAt(float p) { return 1.0 - smoothstep(${f(TURN[0])}, ${f(TURN[1])}, p); }
float duoLieAt(float p) { return 1.0 - smoothstep(${f(STAND[0])}, ${f(STAND[1])}, p); }
float tabletAlongPose(vec3 q, vec3 L, float far, float lie, float turn, float shut) {
  // Into the Duo's own frame, as it leans now: its plane, its box.
  vec3 u = duoU(lie);
  vec3 n = duoN(lie);
  q = duoUnplace(q, lie, turn, shut);
  L = duoYaw(L, -turn);
  // Shut, half as tall and twice as thick.
  float len = duoLen(shut);
  vec3 h = n * ${f(TT / 2)} * (1.0 + shut) + u * (len * 0.5);
  float den = dot(L, n);
  if (abs(den) < 1e-4) return 0.0;
  float t = dot(h - q, n) / den;
  if (t <= 0.0 || t >= far) return 0.0;
  vec3 c = q + L * t - h;
  float s = 0.0015 + t * 0.025;
  return 1.0 - smoothstep(-s, s, laptopBox(vec2(c.x, dot(c, u)), vec2(${f(TW / 2)}, len * 0.5), ${f(TABLET.corner)}));
}
float tabletAlong(vec3 q, vec3 L, float far) {
  float p = duoP();
  return tabletAlongPose(q, L, far, duoLieAt(p), duoTurnAt(p), duoShutAt(p));
}
float tabletShade(vec3 q) {
  vec3 L = laptopLight();
  vec2 run = L.xz / L.y;
  float sh = 0.0;
  float halo = 0.0;
  // Each book's footprint at its top, middle and foot, cast along the
  // light, softening as it runs; only near the stack and its shadow (a
  // capsule from the stack along the light, as wide as the stack).
  vec2 pa = q.xz - vec2(${f(STACK_C[0])}, ${f(STACK_C[1])});
  vec2 ba = -run * ${f(STACK_H)};
  float near = length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
  if (near < ${f(STACK_R + 0.002 + STACK_H * 0.35)}) {
    // (0.6.58) The nine casts (three books, three heights) in a loop uDuoZ
    // keeps rolled: one inlined box, not nine. The same books, the same maths.
    const vec2 BC[9] = vec2[9](${BOOKS.flatMap(b => [0, 1, 2].map(() => `vec2(${f(b.x)}, ${f(b.z)})`)).join(', ')});
    const vec2 BR[9] = vec2[9](${BOOKS.flatMap(b => [0, 1, 2].map(() => `vec2(${f(Math.cos(b.yaw))}, ${f(Math.sin(b.yaw))})`)).join(', ')});
    const vec2 BH[9] = vec2[9](${BOOKS.flatMap(b => [0, 1, 2].map(() => `vec2(${f(b.w / 2)}, ${f(b.d / 2)})`)).join(', ')});
    const float BY[9] = float[9](${BOOKS.flatMap(b => [0, 1, 2].map(k => f(b.y + b.h - (k * b.h) / 2))).join(', ')});
    for (int j = 0; j < 9 + uDuoZ; j++) {
      float up = BY[j] - q.y;
      vec2 bp = q.xz + run * up - BC[j];
      float d = laptopBox(vec2(bp.x * BR[j].x + bp.y * BR[j].y, bp.y * BR[j].x - bp.x * BR[j].y), BH[j], 0.002);
      sh = max(sh, 1.0 - smoothstep(-0.002 - up * 0.35, 0.002 + up * 0.35, d));
    }
  }
  // And the dark round the bottom one, where it meets the desk.
  float out_ = max(book0(q.xz), 0.0);
  halo = exp(-out_ / 0.012) * 0.8 + exp(-out_ / 0.04) * 0.25;
  // The tablet: a plane through its middle, along the light to it.
  float p = duoP();
  float lie = duoLieAt(p);
  float dshut = duoShutAt(p);
  float dturn = duoTurnAt(p);
  sh = max(sh, tabletAlongPose(q, L, 1e9, lie, dturn, dshut));
  // Where its foot stands, a thin dark line; lying, the dark all round
  // where it meets the desk.
  vec3 pf = duoUnplace(q, lie, dturn, dshut);
  float dlen = duoLen(dshut);
  float foot = laptopBox(vec2(pf.x, pf.z + ${f(TT * SIN / 2)}), vec2(${f(TW / 2 - 0.004)}, ${f(TT * SIN / 2)}), 0.002);
  halo = max(halo, exp(-max(foot, 0.0) / 0.004) * 0.75 * (1.0 - lie));
  float flat_ = laptopBox(vec2(pf.x, pf.z - dlen * 0.5), vec2(${f(TW / 2)}, dlen * 0.5), ${f(TABLET.corner)});
  halo = max(halo, (exp(-max(flat_, 0.0) / 0.003) * 0.8 + exp(-max(flat_, 0.0) / 0.012) * 0.25) * lie);
  return max(sh, halo);
}
float tabletGlow(vec3 q, vec3 N) {
  vec3 ns = vec3(${TABLET_N.map(f).join(', ')});
  // Shut, the outer screen is the light: lower, and smaller.
  float p = duoP();
  float shut = duoShutAt(p);
  float k = 1.0 - 0.5 * shut;
  vec3 c = vec3(0.0, ${f(TABLET_U[1] * TD / 2)} * k + ${f(TABLET_N[1] * TT)} * (1.0 + shut), ${f(TABLET_U[2] * TD / 2)} * k + ${f(TABLET_N[2] * TT)} * (1.0 + shut));
  // (0.6.5) Carried with the Duo as it turns, unfolds and stands, so the
  // light stays on it rather than reaching from where it will be propped.
  float lie = duoLieAt(p);
  float turn = duoTurnAt(p);
  c = duoPlace(c, 1.0, lie, turn, shut);
  ns = duoPlace(ns, 0.0, lie, turn, shut);
  vec3 d = c - q;
  float r2 = dot(d, d);
  vec3 dn = d * inversesqrt(r2);
  float a = mix(${f(TABLET.screen.w * TABLET.screen.h)}, ${f(TABLET.outer.w * TABLET.outer.h)}, shut);
  return max(dot(ns, -dn), 0.0) * max(dot(N, dn), 0.0) * a / (3.14159 * r2 + a);
}
`;
