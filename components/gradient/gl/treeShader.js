/**
 * (0.3.5) The meadow's trees under the desk camera: one lone tree by the
 * desk, off to the left, framing the closing shot, and a few copses out on
 * the meadow. Drawn after the grass and flowers, against the same depth.
 *
 * - **Layout.** The lone tree is fixed (from a fixed seed): it frames the
 *   closing shot. (0.3.11) The copses are jittered from a per-visitor seed
 *   (`treeLayout(seed)`, ../treeSeed.js: drawn anew on a hard refresh): each
 *   moves a few metres and gains or loses a tree, and grows its own trees,
 *   still keeping clear of the line over the desk, so the mountains behind
 *   it stay open, and short of the mountains' foot. No seed: the copses
 *   where they were first placed (the harness, the unit tests).
 * - **Grown, not shaped.** Each tree grows from its seed (`grow`): a
 *   trunk wandering up and flared at the roots, splitting into a few limbs,
 *   each splitting again into branches and twigs, every split its own angle
 *   and length, a leader carrying on up, everything bending a little toward
 *   the light. Leaves grow only at the twigs, so a crown's outline is
 *   wherever its branches reach, with sky and branches showing through.
 * - **Wood.** Every segment a six-sided tube, fixed in the world like
 *   everything else (never turned to the camera), its radius matching at
 *   every joint, never under about a pixel; the bark ridged and fissured by
 *   noise wrapped round it, lit by its own surface, mossy at the foot.
 * - **Leaves.** Clusters, each a card of five pointed leaves round a stem,
 *   fixed in the world (they never reshuffle as the camera moves),
 *   swaying a little in place in the wind (never turning); lit by their own facing in three cel
 *   tones (shade, leaf, lit), darker underneath, translucent and glowing
 *   when the low light is behind them.
 * - **Shadows.** Each tree lays a long soft oval on the ground away from
 *   the light, multiplied in the meadow's shade colour; the lone tree's
 *   also falls on the grass and flowers (TREE_SHADE_GLSL).
 * - **Distance.** Hazed toward the mist at the mountains' foot. Dithered in
 *   with the meadow's paint (the descent's first frame is the 0.2 meadow),
 *   and out past where the meadow meets the mountains' foot (it would
 *   stand on the ridges).
 */

import { TURNED_HAZE_GLSL } from '../deskCamera';
export { LONE_SHADOW, TREE_STRIDE, treeLayout, treeRanges } from './treeLayout';

/**
 * How far a point on the ground (x, z metres) lies in a tree's shadow
 * (0 … 1): a long soft oval from its foot away from the light (the body is
 * always low, beyond the mountains). `uTreeShadow`: foot x, z, length,
 * half-width; `uSunDir` toward the body.
 */
export const TREE_SHADE_GLSL = `float treeShade(vec2 p, vec4 sh) {
  vec2 s = -normalize(uSunDir + vec2(1e-5));
  vec2 o = p - sh.xy;
  float hl = sh.z * 0.5 + sh.w * 0.3;
  float u = (dot(o, s) - sh.z * 0.5 + sh.w * 0.3) / hl;
  float v = dot(o, vec2(-s.y, s.x)) / sh.w;
  return 1.0 - smoothstep(0.55, 1.0, length(vec2(u, v)));
}
`;

// The camera, shared by both stages: a point's depth.
const CAMERA_GLSL = `uniform vec4 uPitch;    // cos, sin of the pitch, focal length (CSS px), zoom
uniform vec4 uScreen;   // optical centre on screen (xy), frame size (zw), CSS px
uniform vec3 uCam;      // the camera, metres from the desk's centre (y up, z forward)
uniform vec2 uYaw;      // (0.4.0) cos, sin of the camera's yaw
uniform vec2 uDepthAB;
uniform vec2 uSunDir;

// (0.4.0) A world offset in the camera's frame before its pitch: turned
// back by the yaw (uYaw: cos, sin; 0 faces the mountains, +z).
vec3 viewOf(vec3 q) {
  return vec3(q.x * uYaw.x - q.z * uYaw.y, q.y, q.x * uYaw.y + q.z * uYaw.x);
}

// The camera's depth of a world point (metres along the view).
float depthOf(vec3 w) {
  vec3 q = viewOf(w - uCam);
  return -q.y * uPitch.y + q.z * uPitch.x;
}
`;

export const TREE_VERTEX = `#version 300 es
precision highp float;
precision highp int;

layout(location = 0) in vec4 aA;
layout(location = 1) in vec4 aB;
layout(location = 2) in vec4 aC;
// (0.6.23) Static per-vertex geometry (divisor=0) for indexed drawElementsInstanced:
// wood tubes (14 verts, 36 indices: aVtx = (sideI, cy)) and leaf/shadow quads
// (4 verts, 6 indices: aVtx = corner (-1..1, -1..1)).
layout(location = 3) in vec2 aVtx;

${CAMERA_GLSL}
uniform float uT;
uniform float uWindA;
uniform float uFarM;    // metres from the camera to the mountains' foot (huge when it's above the frame)
uniform float uA;       // faded in with the meadow's paint

out vec2 vUV;
flat out float vKind;
out float vHaze;
out float vFade;
out float vBack;
out float vSeed;
out float vWy;         // a trunk's height in the world (its bark)
out vec3 vNorm;        // a leaf cluster's facing
out vec3 vView;        // from the camera to it

// Projected as the scene's camera sees it (grassShader.js): clip space
// linear in the camera's coordinates, so a point behind it is clipped.
vec4 project(vec3 w) {
  vec3 q = viewOf(w - uCam);
  float zp = -q.y * uPitch.y + q.z * uPitch.x;
  float vp = -q.y * uPitch.x - q.z * uPitch.y;
  float fz = uPitch.w * uPitch.z;
  return vec4(
    (uScreen.x / uScreen.z * 2.0 - 1.0) * zp + 2.0 * fz * q.x / uScreen.z,
    (1.0 - uScreen.y / uScreen.w * 2.0) * zp - 2.0 * fz * vp / uScreen.w,
    uDepthAB.x * zp + uDepthAB.y,
    zp);
}

${TURNED_HAZE_GLSL}
void main() {
  vec2 cn = aVtx;
  vec2 foot = aC.zw;
  float far = length(foot - uCam.xz);
  // (0.4.16) A tree away from the mountains (behind the house) is hazed as
  // the ground there is (TURNED_HAZE), not toward their foot's mist.
  float away = smoothstep(0.1, -0.3, (foot.y - uCam.z) / max(far, 1e-3));
  vHaze = mix(0.92 * smoothstep(6.0, 130.0, far), turnedHaze(length(vec3(foot.x, aA.y, foot.y) - uCam)), away);
  // A tree standing past where the meadow meets the mountains' foot would
  // stand on the ridges, so it fades out there (dithered, as it fades in
  // with the meadow).
  vFade = uA * (1.0 - smoothstep(uFarM * 0.92, uFarM, far));
  if (vFade <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vKind = aC.x;
  vSeed = aC.y;
  vUV = cn;
  vWy = 0.0;
  vNorm = vec3(0.0, 1.0, 0.0);
  vView = vec3(0.0, 0.0, 1.0);
  vec3 w;
  if (aC.x > 1.5 && aC.x < 2.5) {
    // A shadow: an oval on the ground from the foot, away from the light,
    // in true perspective (it lies flat).
    vec2 sd = -normalize(uSunDir + vec2(1e-5));
    vec2 ac = vec2(-sd.y, sd.x);
    float len = aB.x * 1.4;
    float hl = len * 0.5 + aA.w * 0.3;
    vec2 c = aA.xz + sd * (len * 0.5 - aA.w * 0.3);
    vec2 p = c + sd * cn.x * hl + ac * cn.y * aA.w;
    w = vec3(p.x, 0.0, p.y);
  } else if (aC.x > 2.5) {
    // A leaf cluster: a card fixed in the world at its own angle (seen from
    // above, its top; from the side, its edge), swaying a little in place
    // with the wind, never turning.
    vec3 c = aA.xyz;
    vec3 n = aB.xyz;
    // Fewer, larger clusters where they're small on screen: the crown
    // stays as full, for far less overdraw (half under ~8 px, under a third
    // under ~4 px).
    float pxs = aA.w * uPitch.z * uPitch.w / max(depthOf(c), 0.01);
    float keep = pxs < 4.0 ? 0.3 : pxs < 8.0 ? 0.5 : 1.0;
    if (fract(aC.y * 7.13) >= keep) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float size = aA.w * inversesqrt(keep);
    vec2 wd = normalize(vec2(0.8, -0.6));
    float flt = uWindA * sin(uT * 2.3 + aC.y * 40.0);
    c.xz += wd * uWindA * 0.06 * sin(uT * 0.9 + aC.y * 6.0) + wd * 0.03 * aA.w * flt;
    vec3 t1 = normalize(cross(n, abs(n.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 t2 = cross(n, t1);
    float sp = aB.w;
    vec3 e1 = t1 * cos(sp) + t2 * sin(sp);
    vec3 e2 = -t1 * sin(sp) + t2 * cos(sp);
    w = c + (e1 * cn.x + e2 * cn.y) * size;
    vNorm = n;
    vView = normalize(c - uCam);
  } else if (aC.x < 0.5) {
    // Wood: a six-sided tube from a to b (14 shared vertices, 36 indices),
    // a sliver longer at each end to close the joints.
    vec3 a = aA.xyz;
    vec3 b = aB.xyz;
    vec3 ax = normalize(b - a);
    vec3 e1 = normalize(cross(ax, abs(ax.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 e2 = cross(ax, e1);
    float th = aVtx.x * 1.0471976;
    float cy = aVtx.y;
    float len = max(length(b - a), 1e-3);
    float t = cy > 0.5 ? 1.0 + aB.w * 0.3 / len : -aA.w * 0.3 / len;
    vec3 m = mix(a, b, t);
    vec3 nrm = cos(th) * e1 + sin(th) * e2;
    // Never under about a pixel across (twigs far off would shimmer).
    float px = max(depthOf(m), 0.01) / (uPitch.z * uPitch.w);
    w = m + nrm * max(mix(aA.w, aB.w, clamp(t, 0.0, 1.0)), 0.5 * px);
    vUV = vec2(th, t);
    vNorm = nrm;
    vWy = w.y + length(w.xz - foot) * 0.7;
  }
  gl_Position = project(w);
  vBack = clamp(dot(normalize(foot - uCam.xz + vec2(1e-5)), uSunDir), 0.0, 1.0);
}
`;

export const TREE_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

${CAMERA_GLSL}
uniform vec3 uShadeC;   // the crown's three tones
uniform vec3 uLeaf;
uniform vec3 uLit;
uniform vec3 uBark;
uniform vec3 uSun;      // the body's light
uniform vec3 uSky;      // the sky's tint overhead
uniform vec3 uHaze;     // the mist at the mountains' foot
uniform vec3 uShadow;   // the meadow's shade (multiplied)
uniform sampler2D uGrain;
uniform float uGrainA;
uniform float uCssPerPx;
uniform float uResY;

in vec2 vUV;
flat in float vKind;
in float vHaze;
in float vFade;
in float vBack;
in float vSeed;
in float vWy;
in vec3 vNorm;
in vec3 vView;
out vec4 outColor;

uint pcg(uint v) {
  uint s = v * 747796405u + 2891336453u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
// (0.6.58) Never set, so 0, but the compiler can't know it: the loops over
// noise3's corners and the bark's two noises stay loops (peaksShader's
// uTerrZ, 0.6.55): about half the trees' compile on phones.
uniform int uTreeZ;
float h3(ivec3 c) { return float(pcg(uint(c.x) * 73856093u ^ uint(c.y) * 19349663u ^ uint(c.z) * 83492791u)) / 4294967295.0; }
float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = x - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec3 c = ivec3(i);
  // (0.6.58) The eight corners' hashes in a loop uTreeZ keeps rolled: one
  // inlined hash, not eight. The same corners, the same mixes.
  float h[8];
  for (int k = 0; k < 8 + uTreeZ; k++) h[k] = h3(c + ivec3(k & 1, (k >> 1) & 1, k >> 2));
  float a = mix(mix(h[0], h[1], f.x), mix(h[2], h[3], f.x), f.y);
  float b = mix(mix(h[4], h[5], f.x), mix(h[6], h[7], f.x), f.y);
  return mix(a, b, f.z);
}

void main() {
  // Fading in or out: dithered (4×4 ordered), the tree being opaque.
  if (vFade < 1.0) {
    const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    ivec2 bq = ivec2(gl_FragCoord.xy) & 3;
    if (vFade * 16.0 <= BAYER[bq.y * 4 + bq.x] + 0.5) discard;
  }
  vec3 L = normalize(vec3(uSunDir.x, 0.55, uSunDir.y));
  vec3 col;
  if (vKind > 1.5 && vKind < 2.5) {
    // A shadow, multiplied into the ground: soft, its edge a little uneven.
    float ang = atan(vUV.y, vUV.x);
    float d = length(vUV) + 0.06 * sin(ang * 5.0 + vSeed * 30.0);
    float k = (1.0 - smoothstep(0.55, 1.0, d)) * (1.0 - vHaze) * 0.8 * vFade;
    outColor = vec4(mix(vec3(1.0), uShadow, k), 1.0);
    return;
  }
  if (vKind > 2.5) {
    // A leaf cluster: five pointed leaves fanned from a stem at the card's
    // foot, each its own tone and tilt, a midrib down it.
    vec2 q = vUV;
    float hit = -1.0;
    float across = 0.0;
    // (The fan is fixed; each card's own spin turns it in the world.)
    const vec2 FAN[5] = vec2[5](vec2(0.9458, 0.3248), vec2(0.5810, 0.8139), vec2(-0.0000, 1.0000), vec2(-0.5810, 0.8139), vec2(-0.9458, 0.3248));
    const float REACH[5] = float[5](1.25, 1.5, 1.75, 1.5, 1.25);
    vec2 r = q - vec2(0.0, -0.95);
    // Max leaf reach is 1.75 (1.75² = 3.0625) and all 5 fan axes point +y: skip corners & below stem.
    if (r.y <= 0.0 || dot(r, r) > 3.07) discard;
    for (int i = 0; i < 5; i++) {
      vec2 ax = FAN[i];
      float along = dot(r, ax) / REACH[i];
      if (along <= 0.08 || along >= 1.0) continue;
      float side = dot(r, vec2(-ax.y, ax.x));
      float u = (along - 0.08) / 0.92;
      float wdt = 0.96 * u * (1.0 - u) * (1.0 + 0.3 * (0.5 - u));
      if (abs(side) < wdt) {
        hit = float(i);
        across = side / max(wdt, 1e-3);
      }
    }
    if (hit < 0.0) discard;
    float lv = fract(vSeed * 91.0 + hit * 0.53);
    vec3 N = normalize(vNorm + 0.35 * vec3(lv - 0.5, 0.0, fract(lv * 7.0) - 0.5));
    float l = dot(N, L) + (lv - 0.5) * 0.25;
    col = mix(uShadeC, uLeaf, smoothstep(-0.25, -0.12, l));
    col = mix(col, uLit, smoothstep(0.3, 0.42, l));
    col = mix(col, col * (1.0 + 0.3 * uSky), smoothstep(0.2, 0.8, N.y) * 0.5);
    col *= mix(0.72, 1.0, smoothstep(-0.8, 0.4, vNorm.y));
    // Translucent: the low light through a leaf seen against it.
    float tv = max(dot(vView, L), 0.0);
    float through = tv * tv * smoothstep(-0.1, 0.5, dot(N, vView) + 0.3);
    col = mix(col, mix(uLit, uSun, 0.35) * 1.15, through * 0.5);
    col *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.12, abs(across)));
    col *= 0.9 + 0.2 * lv;
    col *= mix(vec3(1.0), uSky, 0.22);
  } else if (vKind < 0.5) {
    // Bark: lit by the tube's own surface, ridged and fissured up its
    // length (noise wrapped round it, so no seam), mossy at the foot.
    vec3 bn = normalize(vNorm);
    float lam = dot(bn, L);
    col = uBark * mix(0.5, 1.15, smoothstep(-0.45, 0.65, lam));
    vec2 ring = vec2(cos(vUV.x), sin(vUV.x));
    // (0.6.58) The two noises in a loop uTreeZ keeps rolled: one inlined noise3.
    float nz[2];
    for (int k = 0; k < 2 + uTreeZ; k++) nz[k] = noise3(k == 0 ? vec3(ring * 1.3 + vSeed * 40.0, vWy * 0.9) : vec3(ring * 3.4 + vSeed * 17.0, vWy * 3.5));
    float ridge = nz[0];
    float fine = nz[1];
    col *= 0.82 + 0.3 * smoothstep(0.35, 0.7, ridge * 0.7 + fine * 0.3);
    col *= 1.0 - 0.35 * smoothstep(0.62, 0.75, fine);
    col = mix(col, uShadeC * 1.15, (1.0 - smoothstep(0.0, 0.6, vWy)) * 0.45);
    col *= mix(vec3(1.0), uSky, 0.25);
  }
  col = mix(col, uHaze, vHaze);
  if (uGrainA > 0.0) {
    ivec2 g = ivec2(mod(floor(vec2(gl_FragCoord.x, uResY - gl_FragCoord.y) * uCssPerPx), 256.0));
    float gn = texelFetch(uGrain, g, 0).r;
    vec3 ov = mix(2.0 * col * gn, 1.0 - 2.0 * (1.0 - col) * (1.0 - gn), step(0.5, col));
    col = mix(col, ov, uGrainA);
  }
  outColor = vec4(col, 1.0);
}
`;

// Opaque bark & shadow variant with zero `discard` so solid trunks and ground
// shadows keep hardware Early-Z whenever fully faded in (uA >= 1, farM >= 1e4).
export const TREE_OPAQUE_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

uniform vec2 uSunDir;
uniform vec3 uShadeC;
uniform vec3 uBark;
uniform vec3 uSky;
uniform vec3 uHaze;
uniform vec3 uShadow;
uniform sampler2D uGrain;
uniform float uGrainA;
uniform float uCssPerPx;
uniform float uResY;

flat in float vKind;
in float vHaze;
in float vSeed;
in float vFade;
in float vWy;
in vec2 vUV;
in vec3 vNorm;
out vec4 outColor;

uniform int uTreeZ; // (0.6.58) never set: see TREE_FRAGMENT
float h3(ivec3 p) {
  uint n = uint(p.x) * 374761393u + uint(p.y) * 668265263u + uint(p.z) * 2147483647u;
  n = (n ^ (n >> 13u)) * 1274126177u;
  return float(n ^ (n >> 16u)) / 4294967295.0;
}
float noise3(vec3 p) {
  ivec3 c = ivec3(floor(p));
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  // (0.6.58) The eight corners' hashes in a loop uTreeZ keeps rolled: one
  // inlined hash, not eight. The same corners, the same mixes.
  float h[8];
  for (int k = 0; k < 8 + uTreeZ; k++) h[k] = h3(c + ivec3(k & 1, (k >> 1) & 1, k >> 2));
  float a = mix(mix(h[0], h[1], f.x), mix(h[2], h[3], f.x), f.y);
  float b = mix(mix(h[4], h[5], f.x), mix(h[6], h[7], f.x), f.y);
  return mix(a, b, f.z);
}

void main() {
  if (vKind > 1.5 && vKind < 2.5) {
    float ang = atan(vUV.y, vUV.x);
    float d = length(vUV) + 0.06 * sin(ang * 5.0 + vSeed * 30.0);
    float k = (1.0 - smoothstep(0.55, 1.0, d)) * (1.0 - vHaze) * 0.8 * vFade;
    outColor = vec4(mix(vec3(1.0), uShadow, k), 1.0);
    return;
  }
  vec3 L = normalize(vec3(uSunDir.x, 0.55, uSunDir.y));
  vec3 bn = normalize(vNorm);
  float lam = dot(bn, L);
  vec3 col = uBark * mix(0.5, 1.15, smoothstep(-0.45, 0.65, lam));
  vec2 ring = vec2(cos(vUV.x), sin(vUV.x));
  // (0.6.58) The two noises in a loop uTreeZ keeps rolled: one inlined noise3.
  float nz[2];
  for (int k = 0; k < 2 + uTreeZ; k++) nz[k] = noise3(k == 0 ? vec3(ring * 1.3 + vSeed * 40.0, vWy * 0.9) : vec3(ring * 3.4 + vSeed * 17.0, vWy * 3.5));
  float ridge = nz[0];
  float fine = nz[1];
  col *= 0.82 + 0.3 * smoothstep(0.35, 0.7, ridge * 0.7 + fine * 0.3);
  col *= 1.0 - 0.35 * smoothstep(0.62, 0.75, fine);
  col = mix(col, uShadeC * 1.15, (1.0 - smoothstep(0.0, 0.6, vWy)) * 0.45);
  col *= mix(vec3(1.0), uSky, 0.25);
  col = mix(col, uHaze, vHaze);
  if (uGrainA > 0.0) {
    ivec2 g = ivec2(mod(floor(vec2(gl_FragCoord.x, uResY - gl_FragCoord.y) * uCssPerPx), 256.0));
    float gn = texelFetch(uGrain, g, 0).r;
    vec3 ov = mix(2.0 * col * gn, 1.0 - 2.0 * (1.0 - col) * (1.0 - gn), step(0.5, col));
    col = mix(col, ov, uGrainA);
  }
  outColor = vec4(col, 1.0);
}
`;
