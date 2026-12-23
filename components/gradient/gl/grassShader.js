/**
 * (0.3.1) The meadow's grass under the desk camera: instanced blades in the
 * same WebGL2 context, after the scene's fullscreen pass, depth-tested
 * against what it wrote (the desk's box). One draw, no vertex data: every
 * blade comes from its instance number.
 *
 * - **Where.** Six rings (0.4.16; five before) of square cells around the camera's foot, each
 *   ring's cells twice the last's, snapped to the world grid so a blade
 *   never moves when the camera does. Each cell holds BLADES blades, placed
 *   by an integer hash of the cell and blade.
 * - **How many.** A target density falling with distance (DENSITY / d²,
 *   capped), shared between rings by a crossfade at each ring's edge. Each
 *   blade has its own threshold and grows in as the density passes it, so
 *   nothing pops as the camera moves. Farther blades are wider, so the
 *   meadow stays covered on screen. Past REACH there are none (the ground
 *   layer and its haze carry on).
 * - **Shape.** A tapered ribbon of SEGMENTS, bent as one arc of constant
 *   curvature (its length holds however far it bends): its own lean, the
 *   wind (rolling waves and gusts) and the footprints (pressed flat outward
 *   from the foot, then springing back).
 * - **Look.** Anime grass: three flat tone bands, root to tip, a little
 *   variation per blade, wind sheen on the tips, pressed blades in shade,
 *   hazed with distance into the painted meadow, grain on top.
 */

import { BOOT_GLSL } from './bootPrint';
import { TREE_SHADE_GLSL } from './treeShader';
import { DESK_SHADE_GLSL } from './deskShader';
import { MOUND, MOUND_GLSL, moundY } from './houseShape';
import { RIM_GLSL, SHELF } from '../peaks';

const f = v => v.toFixed(6);

export const GRASS = {
  // (0.4.16) Six rings, out to 51 m: the house's hill grows as full as the
  // desk's meadow from the approach. (0.5.6) Seven, out to 102 m: on the
  // plateau the blades run all the way to its edge (~90 m in front).
  rings: 7,
  // Cells per ring side, and the innermost ring's cell size (metres).
  side: 32,
  cell: 0.1,
  blades: 32,
  segments: 4,
  // Target blades per m² near the camera, and the fall-off (DENSITY / d²).
  cap: 600,
  density: 5000,
  // Metres from the camera past which the grass has faded out, and the
  // camera's height past which no blade is drawn at all.
  reach: 104,
  over: 32,
};

export const GRASS_INSTANCES = GRASS.rings * GRASS.side * GRASS.side * GRASS.blades;
export const GRASS_VERTS = GRASS.segments * 2 + 1;

// (0.4.39) The instances of a ring layout (`{ rings, side, cell }`, `each`
// per cell: the grass's blades, the flowers' slots) the camera can see, as
// [first, count] runs of instance ids in their own order: drawing the runs
// one after another draws the same instances as one draw of them all
// (opaque, depth-tested: the same picture). Each ring's rows are tested in
// chunks of CHUNK cells, padded by a cell (the CPU's floor may differ from
// the GPU's at a cell's edge) and by `reach`, the farthest a plant reaches
// from its root (height, and bending keeps its length), from the ground up
// to the top of the house's hill. `seen(lo, hi)` is the camera's box test
// (deskCamera.js boxSeen, which only rejects a box all of whose corners lie
// past one edge of the frame). Gaps under MERGE chunks are drawn through: a
// draw costs more than a few instances that are culled at once.
const CHUNK = 4;
const MERGE = 2;
const HILL_TOP = 3.2;
const chunkUnderHouse = (x0, x1, z0, z1) =>
  x0 > -9.59 && x1 < 9.59 && z0 > -81.09 && (z1 < -57.46 || (x0 > -1.79 && x1 < 1.79 && z1 < -55.76));
// Exact conservative lower bound on rimDm(pos) over [x0, x1] × [z0, z1]:
// rimNoise ∈ [0, 1] → min scale 0.915; grass want is 0 past SHELF.r * 1.03
// (1.03 / 0.915 = 1.1257 → 1.13 with margin).
const RIM_CULL_R2 = (SHELF.r * 1.13) ** 2;
const chunkPastRim = (x0, x1, z0, z1) => {
  const cx = x0 > 0 ? x0 : x1 < 0 ? x1 : 0;
  const cz = z0 > 0 ? z0 : z1 < 0 ? z1 : 0;
  const sy = cz > 0 ? cz * (SHELF.r / SHELF.lip) : cz * (SHELF.r / SHELF.back);
  return cx * cx + sy * sy > RIM_CULL_R2;
};
const _lo = [0, -0.2, 0];
const _hi = [0, 0, 0];
export function ringRanges({ rings, side, cell }, each, reach, cam, seen, cull = false, maxD = Infinity, rim = false) {
  const per = side * side * each;
  const runs = [];
  let open = null;
  let gap = 0;
  const close = () => {
    if (open) runs.push(open);
    open = null;
  };
  const half = side / 2;
  const maxGap = MERGE * CHUNK * each;
  const maxD2 = maxD < Infinity ? maxD * maxD : Infinity;
  for (let ring = 0; ring < rings; ring++) {
    const c = cell * 2 ** ring;
    const bx = Math.floor(cam.x / c) - half;
    const bz = Math.floor(cam.z / c) - half;
    const innerHole = ring > 0 ? half * 0.5 * 0.9 * c - 1e-3 : -1;
    const rowX0 = (bx - 1) * c - reach;
    const rowX1 = (bx + side + 1) * c + reach;
    for (let row = 0; row < side; row++) {
      const z0 = (bz + row - 1) * c;
      const z1 = (bz + row + 2) * c;
      // Row-level frustum early reject: skips all 8 chunks in a row when
      // the whole row lies outside the camera frustum (~50-65% of rows).
      _lo[0] = rowX0; _lo[1] = -0.2; _lo[2] = z0 - reach;
      _hi[0] = rowX1; _hi[1] = HILL_TOP + reach; _hi[2] = z1 + reach;
      if (!seen(_lo, _hi)) {
        if (open) {
          gap += side * each;
          if (gap > maxGap) {
            close();
            gap = 0;
          }
        }
        continue;
      }
      const maxAz = Math.max(Math.abs(row - half - 1), Math.abs(row + 2 - half)) * c;
      for (let col = 0; col < side; col += CHUNK) {
        const cols = Math.min(CHUNK, side - col);
        const x0 = (bx + col - 1) * c;
        const x1 = (bx + col + cols + 1) * c;
        const first = ring * per + (row * side + col) * each;
        const count = cols * each;
        let dead = false;
        let topY = HILL_TOP;
        if (cull) {
          const maxAx = Math.max(Math.abs(col - half - 1), Math.abs(col + cols + 1 - half)) * c;
          if ((ring > 0 && maxAx <= innerHole && maxAz <= innerHole) || chunkUnderHouse(x0, x1, z0, z1) || (rim && chunkPastRim(x0, x1, z0, z1))) {
            dead = true;
          } else {
            const mx = Math.max(x0, Math.min(x1, MOUND.at[0]));
            const mz = Math.max(z0, Math.min(z1, MOUND.at[1]));
            topY = moundY(mx, mz);
            if (maxD2 < Infinity) {
              const dx = cam.x < x0 ? x0 - cam.x : cam.x > x1 ? cam.x - x1 : 0;
              const dz = cam.z < z0 ? z0 - cam.z : cam.z > z1 ? cam.z - z1 : 0;
              const dy = cam.y < 0 ? -cam.y : cam.y > topY ? cam.y - topY : 0;
              if (dx * dx + dy * dy + dz * dz >= maxD2) dead = true;
            }
          }
        }
        if (!dead) {
          _lo[0] = x0 - reach; _lo[1] = -0.2; _lo[2] = z0 - reach;
          _hi[0] = x1 + reach; _hi[1] = topY + reach; _hi[2] = z1 + reach;
        }
        if (!dead && seen(_lo, _hi)) {
          if (open && first === open[0] + open[1] + gap) open[1] += gap + count;
          else {
            close();
            open = [first, count];
          }
          gap = 0;
        } else if (open) {
          gap += count;
          if (gap > maxGap) {
            close();
            gap = 0;
          }
        }
      }
    }
  }
  close();
  return runs;
}
// A blade is at most 0.42 m tall.
export const grassRanges = (cam, seen, cull = false, rim = false) => ringRanges(GRASS, GRASS.blades, 0.6, cam, seen, cull, GRASS.reach, rim);

/**
 * The footprints' push on whatever grows from the meadow (the grass, and
 * from 0.3.5 the flowers): the prints' uniforms, the boot (bootPrint.js),
 * and `printPush`, one print's push on a stem rooted at `pos`.
 */
export const PRINTS_GLSL = `// (0.6.56) The live prints, one a texel (MistCanvas.jsx, PRINT_UNIT): row 0
// x, z (metres), heading, age (s); row 1's x 1 for a right boot, -1 a left.
uniform highp sampler2D uPrintTex;
uniform int uPrintN;
uniform float uRebound; // 1: prints spring back past upright; 0: they just ease back

${BOOT_GLSL}
// A print's push on its blades over its life: pressed at once, held, then
// springing back (past upright and settling) or, under reduced motion,
// easing back.
float footStrength(float a) {
  if (a < 0.06) return a / 0.06;
  float b = a - 0.7;
  if (b < 0.0) return 1.0;
  if (uRebound < 0.5) return max(0.0, 1.0 - b / 2.0);
  return exp(-1.8 * b) * cos(4.2 * b);
}

// One print's push on a blade rooted at pos: its bend away (xy), how hard
// it's pressed (z) and squashed flat (w).
vec4 printPush(vec4 pr, float foot, vec2 pos, vec2 face) {
  vec2 o = pos - pr.xy;
  if (dot(o, o) > 0.09) return vec4(0.0);
  vec2 fwd = vec2(sin(pr.z), cos(pr.z));
  vec2 lr = vec2(dot(o, vec2(fwd.y, -fwd.x)) * foot, dot(o, fwd) + uBoot[0].x * 0.5);
  float sd = bootOutline(lr);
  float str = footStrength(pr.w);
  float k = (1.0 - smoothstep(-0.01, 0.06, sd)) * str;
  vec2 away = length(o) > 1e-4 ? normalize(o) : face;
  return vec4(away * k * 1.6, k, (1.0 - smoothstep(-0.012, 0.004, sd)) * max(str, 0.0));
}
`;

/**
 * Every live print's push summed into \`vec4 push\` (bend xy, press, squash),
 * for a stem at \`pos\` facing \`face\`, in the prints' order. (0.6.56) A
 * loop over a texture: Adreno's linker under ANGLE (a 619, a 730) fails,
 * with no log, on a loop indexing uniform arrays here, so until 0.6.55 it
 * was written out print by print, 24 copies of printPush (0.5 s of the
 * Moto G71's link for each of the grass and the flowers).
 */
export const PUSH_SUM = `  vec4 push = vec4(0.0); // bend (xy), press, squash
  for (int i = 0; i < uPrintN; i++) {
    vec4 e = printPush(texelFetch(uPrintTex, ivec2(i, 0), 0), texelFetch(uPrintTex, ivec2(i, 1), 0).x, pos, face);
    push = vec4(push.xy + e.xy, max(push.zw, e.zw));
  }`;

const grassVertex = live => `#version 300 es
precision highp float;
precision highp int;

uniform vec4 uPitch;    // cos, sin of the pitch, focal length (CSS px), zoom
uniform vec4 uScreen;   // optical centre on screen (xy), frame size (zw), CSS px
uniform vec3 uCam;      // the camera, metres from the desk's centre (y up, z forward)
uniform int uFirst;     // (0.4.39) the first blade of this draw (grassRanges)
uniform vec2 uYaw;      // (0.4.0) cos, sin of the camera's yaw
uniform vec2 uDepthAB;  // perspective depth: A, B (metres)
uniform float uT;       // the wind's clock, seconds
uniform float uWindA;   // the wind's strength (0: still)
uniform vec2 uSunDir;   // where the light comes from across the ground (x, z)
uniform float uPxCss;   // one device pixel, CSS px
uniform float uRim;     // (0.5.6) 1: on the plateau under the 3D mountains, grown to its rim
uniform vec4 uTreeShadow; // the lone tree's shadow (treeShader.js)
// (0.5.26) At rest the camera holds, so which blades grow holds too: one
// pass (GRASS_LIVE_VERTEX, transform feedback, the rasterizer off) writes
// vLive per blade from the very culls below; then each frame draws only the blades
// that grow, by number (uList 1: aId), in the same order.
${live ? 'const int uList = 0;' : 'uniform int uList;'}
// (0.6.23) Static per-vertex ribbon coords (t, side) at location 0 (divisor=0)
// for indexed drawElementsInstanced(TRIANGLES) instead of attributeless TRIANGLE_STRIP.
layout(location = 0) in vec2 aVtx;
layout(location = 1) in uint aId;
${live ? 'flat out uint vLive;' : ''}

// (0.4.0) A world offset in the camera's frame before its pitch: turned
// back by the yaw (uYaw: cos, sin; 0 faces the mountains, +z).
vec3 viewOf(vec3 q) {
  return vec3(q.x * uYaw.x - q.z * uYaw.y, q.y, q.x * uYaw.y + q.z * uYaw.x);
}

uniform vec3 uSky;
uniform vec3 uShade;
uniform vec2 uHazeAt;

out float vT;
flat out vec4 vBase;   // rgb: per-blade base multiplier, a: 1 - press
flat out vec4 vPost;   // rgb: post-sun shade*press multiplier, a: haze factor
flat out vec2 vTipK;   // x: (0.25 + 0.45 * back) * (1 - press), y: sheen * uWindA * 0.4

uint pcg(uint v) {
  uint s = v * 747796405u + 2891336453u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
float rnd(inout uint s) {
  s = pcg(s);
  return float(s) / 4294967295.0;
}
float h2(vec2 c) { return float(pcg(uint(int(c.x)) * 1973u ^ pcg(uint(int(c.y)) + 40503u))) / 4294967295.0; }
// (0.6.58) Never set, so 0: vnoise's corners stay a loop, one inlined hash
// (two pcg) instead of four (peaksShader's uTerrZ, 0.6.55). The same maths.
uniform int uGrassZ;
float vnoise(vec2 x) {
  vec2 i = floor(x);
  vec2 f = x - i;
  f = f * f * (3.0 - 2.0 * f);
  // (0.6.65) Summed by weight, not kept in an array: 4–7% quicker on phones. (The desk's and trees' noise3 keeps its array: 5% slower without, Adreno 619.)
  float s = 0.0;
  for (int k = 0; k < 4 + uGrassZ; k++) {
    vec2 o = vec2(float(k & 1), float(k >> 1));
    vec2 w = mix(1.0 - f, f, o);
    s += h2(i + o) * (w.x * w.y);
  }
  return s;
}

${PRINTS_GLSL}
${TREE_SHADE_GLSL}${DESK_SHADE_GLSL}
${MOUND_GLSL}
${RIM_GLSL}
void main() {
  int per = ${GRASS.side * GRASS.side * GRASS.blades};
  int id = uList == 1 ? int(aId) : gl_InstanceID + uFirst;
  int ring = id / per;
  int r = id - ring * per;
  int cell = r / ${GRASS.blades};
  int bi = r - cell * ${GRASS.blades};
  float c = ${f(GRASS.cell)} * exp2(float(ring));
  ivec2 at = ivec2(floor(uCam.xz / c)) - ${GRASS.side / 2} + ivec2(cell % ${GRASS.side}, cell / ${GRASS.side});
  uint s = pcg(uint(at.x) * 9781u ^ pcg(uint(at.y) * 6271u ^ pcg(uint(ring * 16 + bi))));
  vec2 pos = (vec2(at) + vec2(rnd(s), rnd(s))) * c;
  // (0.4.2) The ground rises under the house's lawn (none grows under its
  // stone base).
  if (uList == 0 && underHouse(pos)) {
    ${live ? 'vLive = 0u;' : ''}
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float gy = moundY(pos);

  // Which ring owns this spot (a crossfade at each edge), and the density.
  float m = max(abs(pos.x - uCam.x), abs(pos.y - uCam.z));
  float edge = ${f(GRASS.cell * GRASS.side / 2)} * exp2(float(ring));
  float inner = ring == 0 ? 0.0 : edge * 0.5;
  float own = (ring == 0 ? 1.0 : smoothstep(inner * 0.9, inner, m)) - smoothstep(edge * 0.9, edge, m);
  vec2 rel = pos - uCam.xz;
  float d = length(vec3(rel.x, uCam.y - gy, rel.y));
  // Looking down, a blade shows only its curl, not its height: the meadow
  // grows thicker under a steeper camera (×3 straight down), so the ground
  // doesn't show through from above.
  float down = 1.0 + 2.0 * uPitch.y * uPitch.y;
  float want = min(${f(GRASS.cap)} * down, ${f(GRASS.density)} * down / (d * d)) * (1.0 - smoothstep(${f(GRASS.reach * 0.6)}, ${f(GRASS.reach)}, d));
  // (0.5.6) Thick right up to the plateau's rim, none past it.
  if (uRim > 0.5) want *= 1.0 - smoothstep(${f(SHELF.r * 0.99)}, ${f(SHELF.r * 1.03)}, rimDm(pos));
  float p = own * want * c * c / ${f(GRASS.blades)};
  float grow = clamp((p - rnd(s)) / 0.08, 0.0, 1.0);
  if (grow <= 0.0) {
    ${live ? 'vLive = 0u;' : ''}
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float widen = clamp(sqrt(${f(GRASS.cap)} / max(want, 1.0)), 1.0, 3.0);
  // A blade under about a pixel tall on screen is left out: it would only
  // shimmer, and the ground's far colour already reads as grass there.
  if (uList == 0) {
    vec3 q0 = viewOf(vec3(rel.x, gy - uCam.y, rel.y));
    float z0 = -q0.y * uPitch.y + q0.z * uPitch.x;
    // (0.4.64) And one wholly behind the eye (a blade is at most 0.42 m).
    if (z0 < -0.5 || (z0 > 0.0 && 0.16 * uPitch.w * uPitch.z / z0 < uPxCss)) {
      ${live ? 'vLive = 0u;' : ''}
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    if (${live} && z0 > 0.5) {
      float fz0 = uPitch.w * uPitch.z;
      float vp0 = -q0.y * uPitch.x - q0.z * uPitch.y;
      float cx0 = (uScreen.x / uScreen.z * 2.0 - 1.0) * z0 + 2.0 * fz0 * q0.x / uScreen.z;
      float cy0 = (1.0 - uScreen.y / uScreen.w * 2.0) * z0 - 2.0 * fz0 * vp0 / uScreen.w;
      float pad = 0.5 * fz0 * 2.0 / min(uScreen.z, uScreen.w) + z0 * 1.05;
      if (abs(cx0) > pad || abs(cy0) > pad) {
        ${live ? 'vLive = 0u;' : ''}
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        return;
      }
    }
  }

${live ? `  vLive = 1u;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
` : `  // The blade: height in tufts, its own lean and facing.
  // Short, even grass (a gentle swell in height across the meadow only),
  // every blade its own: a kind (mostly ordinary blades, some broad leaves,
  // some tall thin wisps), then its own height, width, taper (pointed to
  // blunt), curl, a tip that may lean off its centre line, and a twist.
  float swell = 0.9 + 0.2 * vnoise(pos * 0.6);
  float kind = rnd(s);
  float tall = kind > 0.92 ? 1.6 : kind < 0.1 ? 0.7 : 1.0;
  float broad = kind > 0.92 ? 0.6 : kind < 0.1 ? 1.7 : 1.0;
  float r1 = rnd(s);
  // (0.4.16) The hill's grass grows as the meadow's does (it was mown short).
  float h = (0.07 + 0.17 * r1 * r1) * tall * swell * grow;
  float yaw = rnd(s) * 6.2831853;
  vec2 face = vec2(sin(yaw), cos(yaw));
  vec2 bend = face * (0.1 + 0.5 * rnd(s));
  float var = rnd(s);
  float wide = (0.6 + 0.9 * rnd(s)) * broad;
  float taper = 0.4 + 0.8 * rnd(s);
  float skew = (rnd(s) - 0.5) * 0.6;
  float twist = (rnd(s) - 0.5) * 1.2;
  float hue = rnd(s) * 2.0 - 1.0;

  // The wind: waves rolling across the meadow, in gusts, and a flutter.
  vec2 wd = normalize(vec2(0.8, -0.6));
  float wave = 0.5 + 0.5 * sin(dot(pos, wd) * 1.3 - uT * 1.6);
  float gust = vnoise(pos * 0.25 - wd * uT * 0.4);
  float sheen = wave * gust;
  bend += uWindA * (wd * (0.2 + 0.7 * sheen) + face * 0.05 * sin(uT * 7.0 + var * 40.0));

  // The footprints: a boot's sole (bootPrint.js) laid on the grass. Blades
  // rooted under it are squashed flat into it, so the tread pressed into
  // the ground shows (mistShader.js); those just round it lean away. All
  // spring back as the print ages (PUSH_SUM).
${PUSH_SUM}
  bend += push.xy;
  float press = push.z;
  float squash = push.w;
  h *= 1.0 - 0.88 * squash;

  // Along the blade: one arc of constant curvature, length h.
  float t = aVtx.x;
  float side = aVtx.y;
  float phi = min(length(bend) * 1.4, 1.5);
  vec2 bd = length(bend) > 1e-5 ? normalize(bend) : face;
  float ang = phi * t;
  float off = phi < 1e-3 ? h * phi * t * t * 0.5 : h * (1.0 - cos(ang)) / phi;
  float y = phi < 1e-3 ? h * t : h * sin(ang) / phi;
  // The ribbon turns partly toward the camera, so no blade goes edge-on.
  vec2 toCam = normalize(-rel + vec2(1e-5));
  vec2 across = normalize(mix(vec2(face.y, -face.x), vec2(toCam.y, -toCam.x), 0.6));
  // The twist turns the ribbon along its length.
  float tw = twist * t;
  across = vec2(across.x * cos(tw) - across.y * sin(tw), across.x * sin(tw) + across.y * cos(tw));
  float wdt = side == 0.0 ? 0.0 : 0.022 * widen * wide * pow(1.0 - t, taper);
  // The tip leans off the centre line (skew), so no two points match.
  float lean = skew * 0.022 * widen * wide * t * t;
  vec3 w = vec3(pos.x + bd.x * off + across.x * (side * wdt + lean), gy + y, pos.y + bd.y * off + across.y * (side * wdt + lean));

  // Projected as the scene's pitched camera sees it (deskCamera.js toScreen).
  vec3 q = viewOf(w - uCam);
  float yd = -q.y;
  float zp = yd * uPitch.y + q.z * uPitch.x;
  float vp = yd * uPitch.x - q.z * uPitch.y;
  // Clip space, linear in the camera's coordinates (no divide here), so a
  // blade reaching behind the camera is clipped, not flung across the frame.
  float fz = uPitch.w * uPitch.z;
  gl_Position = vec4(
    (uScreen.x / uScreen.z * 2.0 - 1.0) * zp + 2.0 * fz * q.x / uScreen.z,
    (1.0 - uScreen.y / uScreen.w * 2.0) * zp - 2.0 * fz * vp / uScreen.w,
    uDepthAB.x * zp + uDepthAB.y,
    zp);

  vT = t;
  float pressC = clamp(press, 0.0, 1.0);
  float oneMinusPress = 1.0 - pressC;
  float faceDot = dot(bd, -uSunDir);
  float backDot = clamp(dot(normalize(rel + vec2(1e-5)), uSunDir), 0.0, 1.0);
  float treeSh = max(treeShade(pos, uTreeShadow), deskShade(pos));
  vec3 hueCol = hue > 0.0 ? mix(vec3(1.0), vec3(1.07, 1.05, 0.86), hue) : mix(vec3(1.0), vec3(0.93, 1.0, 1.08), -hue);
  vec3 baseMul = (0.9 + 0.2 * var) * hueCol * mix(vec3(1.0), uSky, 0.25) * (0.9 + 0.1 * faceDot);
  vec3 postMul = (1.0 - 0.45 * pressC) * mix(vec3(1.0), uShade, treeSh * 0.8);
  vBase = vec4(baseMul, oneMinusPress);
  vPost = vec4(postMul, smoothstep(uHazeAt.x, uHazeAt.y, d));
  vTipK = vec2((0.25 + 0.45 * backDot) * oneMinusPress, sheen * uWindA * 0.4);
`}}
`;
export const GRASS_VERTEX = grassVertex(false);
/** (0.6.63) Which of them grow, alone (vLive, by transform feedback at rest):
 * the same text up to the culls. As a switch in the whole program, its first
 * run made an iPhone build all of that a second time (135 ms; 45–75 now). */
export const GRASS_LIVE_VERTEX = grassVertex(true);

export const GRASS_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

uniform vec3 uRoot;
uniform vec3 uMid;
uniform vec3 uTip;
uniform vec3 uSun;       // the body's light on the grass
uniform vec3 uSky;       // the sky's tint overhead (max channel 1)
uniform vec3 uShade;     // the meadow's shade (the tree's shadow, multiplied)
uniform vec3 uHaze;      // the painted meadow far off
uniform vec2 uHazeAt;    // metres: haze starts, haze is whole
uniform sampler2D uGrain;
uniform float uGrainA;
uniform float uCssPerPx;  // CSS px per device px (the grain's texels)
uniform float uResY;      // canvas height, device px (the grain runs y down)

in float vT;
flat in vec4 vBase;
flat in vec4 vPost;
flat in vec2 vTipK;
out vec4 outColor;

void main() {
  // Root to tip in one soft run, so the blades merge into the ground (the
  // root's colour) and into each other. A pressed blade loses its tip's
  // light: it lies in the foot's shade.
  vec3 col = mix(uRoot, uMid, smoothstep(0.0, 0.55, vT));
  col = mix(col, uTip, smoothstep(0.45, 1.0, vT) * vBase.a);
  col *= vBase.rgb;
  float t2 = vT * vT;
  col = mix(col, col * uSun * 1.7, t2 * vTipK.x);
  // Wind sheen on the tips; pressed blades in shade.
  col = mix(col, min(col * 1.25, vec3(1.0)), t2 * vTipK.y);
  col *= vPost.rgb;
  col = mix(col, uHaze, vPost.a);
  // The scene's grain (mistShader.js), when it's drawn in GL.
  if (uGrainA > 0.0) {
    ivec2 g = ivec2(mod(floor(vec2(gl_FragCoord.x, uResY - gl_FragCoord.y) * uCssPerPx), 256.0));
    float n = texelFetch(uGrain, g, 0).r;
    vec3 ov = mix(2.0 * col * n, 1.0 - 2.0 * (1.0 - col) * (1.0 - n), step(0.5, col));
    col = mix(col, ov, uGrainA);
  }
  outColor = vec4(col, 1.0);
}
`;

/** The grass's haze, metres: whole by the time the 0.2 meadow is all there
 * is (the camera starts the descent ~64 m up). */
export const GRASS_HAZE = [8, 58];

/** The live passes' fragment stage: never run (the rasterizer is off). */
export const LIVE_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
out vec4 outColor;
void main() { outColor = vec4(0.0); }
`;
