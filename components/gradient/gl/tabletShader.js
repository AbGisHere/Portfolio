/**
 * (0.3.10) The tablet on the desk, where the descent ends on a portrait
 * frame (ROADMAP.md, "Portrait viewports get a tablet"), leaning on a stack
 * of cloth hardbacks. (0.6.5) Now an iPhone Duo on its side, in two
 * halves: the top one folds down over the screen until the laptop's lid
 * would open, and opens with it (`uShut`, turned about the fold in the
 * vertex shader); shut, the outer screen on its back shows. Built in code, as the laptop is, from the same
 * rounded slabs (laptopShader.js `slab`), placed once here (nothing on it
 * moves) and drawn under the same camera and against the same depth.
 *
 * - **The finish** is the laptop's: one space black, aluminium (`METAL_GLSL`),
 *   relit by night, never swapped. The logo is on its back, polished, with
 *   the camera island in the corner.
 * - **The screen** is black glass edge to edge, the panel under it a
 *   placeholder glow in the recipe's `screenTop` → `screenFoot`, waking as
 *   the laptop's lid would open (`uWake`).
 * - **The books:** cloth over board, cream page edges, foil on the spines.
 */
import { appleLogo, METAL_GLSL, LAPTOP_STRIDE, SHINE_ONCE_GLSL, slab } from './laptopShader';
import { BOOKS, DUO_POSE_GLSL, REST_AT, TABLET, TABLET_N, TABLET_SHADE_GLSL, TABLET_U } from './tabletShape';

/** The Duo's top half's part (the bottom half is 0, the books 1 …). */
const UP = BOOKS.length + 1;
import { LAPTOP_SHADE_GLSL } from './laptopShape';
import { LAMP_BLOCK_GLSL, LAMP_LIGHT_GLSL } from './lampShape';
import { CAMERA_GLSL, PROJECT_GLSL } from './deskShader';

const { w: W, d: D, t: T, corner: RC, screen: SCREEN, outer: OUTER } = TABLET;
// The fold's corners are square (near enough: a slab needs some round).
const SQ = 0.0008;
const f = x => x.toFixed(5);
const vec3 = v => `vec3(${v.map(f).join(', ')})`;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Floats per vertex: in its part's own frame position (3) and normal
 * (3), the part (0 the tablet, 1 … the books), then placed: position (3)
 * and normal (3), from the tablet's foot. */
export const TABLET_STRIDE = LAPTOP_STRIDE + 6;

/** The tablet and its books, placed: `{ data, count }`. */
export function tabletMesh() {
  const out = [];
  const add = (verts, place) => {
    // (0.6.61) Pushed by index: a copy and four spreads a vertex were most
    // of the build, much of it collecting them.
    for (let i = 0; i < verts.length; i += LAPTOP_STRIDE) {
      const x = verts[i], y = verts[i + 1], z = verts[i + 2];
      const nx = verts[i + 3], ny = verts[i + 4], nz = verts[i + 5];
      const p = place(x, y, z, 1);
      const n = place(nx, ny, nz, 0);
      out.push(x, y, z, nx, ny, nz, verts[i + 6], p[0], p[1], p[2], n[0], n[1], n[2]);
    }
  };
  // The Duo's halves: each its back on the slab's foot (y 0), its screen
  // on top; turned up about the foot edge to lean back at TABLET.lean.
  // The bottom half's fold edge is its +z, the top one's its −z.
  const half = (part, rc, from) =>
    add(slab({ h: T, rt: 0.0009, rb: 0.0009, part, w: W, d: D / 2, rc }), (x, y, z, p) => {
      const s = z + from * p;
      return [x, s * TABLET_U[1] + y * TABLET_N[1], s * TABLET_U[2] + y * TABLET_N[2]];
    });
  half(0, [SQ, SQ, RC, RC], D / 4);
  half(UP, [RC, RC, SQ, SQ], (3 * D) / 4);
  const duoCount = out.length / TABLET_STRIDE;
  BOOKS.forEach((b, i) => {
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    add(slab({ h: b.h, rt: 0.0014, rb: 0.0014, part: i + 1, w: b.w, d: b.d, rc: 0.002 }), (x, y, z, p) => [
      x * c - z * s + b.x * p,
      y + b.y * p,
      x * s + z * c + b.z * p,
    ]);
  });
  const data = new Float32Array(out);
  return { data, count: data.length / TABLET_STRIDE, duoCount };
}

/** The bottom half's back's texture (texels): its plan, ~4 a mm. */
export const TABLET_TEX = { w: 448, h: Math.round((448 * D) / 2 / W) };

/**
 * The tablet's back, drawn once over its plan (x across, its foot at the
 * top row): r the camera island, g its lenses, b the flash, a the logo,
 * drawn to read upright from behind it. RGBA bytes.
 */
export function tabletTexels() {
  const { w: TW, h: TH } = TABLET_TEX;
  const k = TW / W;
  const HD = D / 2; // the bottom half
  // (0.6.61) The four layers one under another on one canvas, read back
  // once: a canvas and a read each made the GPU finish four times over.
  const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(TW, TH * 4) : Object.assign(document.createElement('canvas'), { width: TW, height: TH * 4 });
  const ctx2d = c.getContext('2d');
  ctx2d.fillStyle = '#000';
  ctx2d.fillRect(0, 0, TW, TH * 4);
  let layers = 0;
  const layer = draw => {
    const at = layers++;
    ctx2d.save();
    ctx2d.beginPath();
    ctx2d.rect(0, at * TH, TW, TH);
    ctx2d.clip();
    // Metres from the middle: x across, then up the tablet.
    ctx2d.setTransform(k, 0, 0, k, (W / 2) * k, at * TH + (HD / 2) * k);
    ctx2d.fillStyle = '#fff';
    draw(ctx2d);
    ctx2d.restore();
    return at * TW * TH * 4; // where it starts in the read-back
  };
  // The Duo on its side: the camera bar, upright on the phone, runs up
  // the half here, in the corner away from the fold (seen from behind,
  // bottom left: down by the foot, and +x).
  const ix = W / 2 - 0.015;
  const iz = -HD / 2 + 0.0265;
  const disc = (ctx, x, z, r) => {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const island = layer(ctx => {
    const [w, h, r] = [0.022, 0.045, 0.011];
    const [x, y] = [ix - w / 2, iz - h / 2];
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  });
  const lenses = layer(ctx => {
    disc(ctx, ix, iz + 0.0115, 0.0072);
    disc(ctx, ix, iz - 0.0115, 0.0072);
  });
  const flash = layer(ctx => disc(ctx, ix - 0.016, iz + 0.012, 0.0018));
  const logo = layer(ctx => {
    // About 20 mm tall in the half's middle, turned with the phone (its
    // leaf toward the camera's side); mirrored, read from behind.
    const s = 0.02 / 104;
    ctx.scale(s, s);
    ctx.rotate(Math.PI / 2);
    ctx.scale(-1, 1);
    appleLogo(ctx);
  });
  const px = ctx2d.getImageData(0, 0, TW, TH * 4).data;
  const out = new Uint8Array(TW * TH * 4);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = px[island + i];
    out[i + 1] = px[lenses + i];
    out[i + 2] = px[flash + i];
    out[i + 3] = px[logo + i];
  }
  return out;
}

export const TABLET_VERTEX = `#version 300 es
precision highp float;
precision highp int;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in float aPart;
layout(location = 3) in vec3 aWorld;
layout(location = 4) in vec3 aWorldN;

${CAMERA_GLSL}
uniform vec3 uAt;       // the tablet's foot (metres)
uniform float uShut;    // (0.6.5) 1: the Duo's top half folded down
uniform float uLie;     // (0.6.5) 1: lying on the desk, 0: propped up
uniform float uTurn;    // (0.6.5) 1: lying upright as a phone, 0: on its side
out vec3 vLocal;        // in its part's own frame, before it's placed
out vec3 vLocalN;
out vec3 vWorld;
out vec3 vNorm;
flat out int vPart;

${PROJECT_GLSL}
${DUO_POSE_GLSL}
void main() {
  vLocal = aPos;
  vLocalN = aNorm;
  vPart = int(aPart + 0.5);
  vec3 p = aWorld;
  vec3 nrm = aWorldN;
  if (vPart == ${UP} && uShut > 0.0) {
    // Turned about the fold, a line across the screen's face at half
    // height, toward the camera and down over the bottom half.
    const vec3 U = vec3(${TABLET_U.map(f).join(', ')});
    const vec3 N = vec3(${TABLET_N.map(f).join(', ')});
    vec3 hinge = U * ${f(D / 2)} + N * ${f(T)};
    float a = uShut * 3.14159265;
    float c = cos(a);
    float s = sin(a);
    vec3 r = p - hinge;
    float ru = dot(r, U);
    float rn = dot(r, N);
    p = hinge + vec3(r.x, 0.0, 0.0) + U * (ru * c - rn * s) + N * (ru * s + rn * c);
    float nu = dot(nrm, U);
    float nn = dot(nrm, N);
    nrm = vec3(nrm.x, 0.0, 0.0) + U * (nu * c - nn * s) + N * (nu * s + nn * c);
  }
  if ((vPart == 0 || vPart == ${UP}) && (uLie > 0.0 || uTurn > 0.0 || uShut > 0.0)) {
    // Its pose (DUO_POSE_GLSL): lying in the desk's middle, turned, then
    // stood against the books.
    p = duoPlace(p, 1.0, uLie, uTurn, uShut);
    nrm = duoPlace(nrm, 0.0, uLie, uTurn, uShut);
  }
  vWorld = uAt + p;
  vNorm = nrm;
  gl_Position = project(vWorld);
}
`;

export const TABLET_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

${CAMERA_GLSL}
uniform vec2 uLid;      // the laptop's lid; the Duo opens as far (duoShut)
uniform vec3 uAt;
uniform vec3 uMetal;
uniform vec3 uSun;
uniform vec3 uSky;
uniform vec3 uEnvTop;
uniform vec3 uEnvLow;
uniform vec3 uWood;
uniform vec3 uScreenTop;
uniform vec3 uScreenFoot;
uniform float uWake;
uniform float uOuter;   // (0.6.30) the outer screen's light
uniform float uNight;
uniform float uShut;
uniform sampler2D uBack;
uniform sampler2D uScreenTex;
uniform float uScreenReady;
uniform sampler2D uGrain;
uniform float uGrainA;
uniform float uCssPerPx;
uniform float uResY;

in vec3 vLocal;
in vec3 vLocalN;
in vec3 vWorld;
in vec3 vNorm;
flat in int vPart;
out vec4 outColor;

const vec3 CLOTH[${BOOKS.length}] = vec3[](${BOOKS.map(b => vec3(rgb(b.cloth))).join(', ')});
const vec3 BOOK[${BOOKS.length}] = vec3[](${BOOKS.map(b => vec3([b.w, b.d, b.h])).join(', ')});
const float SPINE[${BOOKS.length}] = float[](${BOOKS.map(b => f(b.spine)).join(', ')});

${LAPTOP_SHADE_GLSL}
${TABLET_SHADE_GLSL}
${METAL_GLSL}
${SHINE_ONCE_GLSL}
${LAMP_LIGHT_GLSL}
${LAMP_BLOCK_GLSL}

void main() {
  vec3 N = normalize(vNorm);
  vec3 V = normalize(uCam - vWorld);
  if (dot(N, V) < 0.0) N = -N;
  vec3 L = laptopLight();
  float lam = dot(N, L);
  vec3 lit = mix(0.5, 1.15, smoothstep(-0.45, 0.65, lam)) * mix(vec3(1.0), uSky, 0.12 + 0.08 * max(N.y, 0.0) + 0.25 * uNight) * mix(1.0, 0.42, uNight);
  float lightLvl = mix(1.0, 0.42, uNight);
  float low = vWorld.y - uAt.y;
  vec3 col;
  vec3 kd = uMetal; // what the lamp's light shows (0.3.11)
  vec3 envR = envAt(reflect(-V, N)); // (0.6.58) for shineE, once
  bool duo = vPart == 0 || vPart == ${UP};
  if (duo) {
    // The Duo: Night Sky titanium, lit as the laptop's metal (0.3.9), off
    // its faces (they're glass, and most of what's seen of it).
    // Where the face is on the whole open screen: across, and up from the
    // fold; the halves' rounded edges at the fold read as the screen.
    vec2 s = vec2(vLocal.x, vLocal.z + (vPart == 0 ? ${f(-D / 4)} : ${f(D / 4)}));
    bool face = vLocalN.y > 0.9 || (vLocalN.y > 0.0 && abs(s.y) < 0.0012);
    bool outerFace = vLocalN.y < -0.9 && vPart == ${UP};
    if (!face && !outerFace) {
      float edge = smoothstep(0.98, 0.9, abs(vLocalN.y)) * smoothstep(0.05, 0.25, abs(vLocalN.y));
      vec2 mp = abs(vLocalN.y) > 0.5 ? vLocal.xz : vec2(vLocal.x + vLocal.z, vLocal.y);
      float mot = noise2(mp * 60.0) * 0.6 + noise2(mp * 260.0) * 0.4;
      float rough = mix(0.3 + 0.08 * mot, 0.12, edge);
      vec3 tint = mix(vec3(1.0), uMetal / max(max(uMetal.r, uMetal.g), max(uMetal.b, 1e-3)), 0.5);
      gSat = 0.5;
      gSpec = 0.3;
      col = uMetal * lit * (0.5 + 0.06 * mot) + tint * shineE(envR, N, V, L, rough, mix(0.22, 0.55, edge));
      gSat = 1.0;
      gSpec = 0.12;
      vec3 Hs = normalize(L + V);
      col += uSun * tint * ggx(max(dot(N, Hs), 0.0), 0.7) * 0.35 * max(dot(N, L), 0.0) * (0.85 + 0.3 * mot);
      col += edge * (uEnvLow * 0.3 + uSun * 0.12) * lightLvl * 0.5;
      if (abs(vLocalN.y) < 0.3) col += uMetal * 0.35 * lightLvl * mix(vec3(1.0), uEnvLow, 0.3);
    }
    vec2 uv = vec2(vLocal.x / ${f(W)} + 0.5, vLocal.z / ${f(D / 2)} + 0.5);
    if (outerFace) {
      // The top half's back: the outer screen, black glass; upright when folded down, so its up
      // is toward the fold (−z), sampling the inner screen's middle band.
      vec2 o = vec2(vLocal.x, -vLocal.z);
      float oDist = laptopBox(o, vec2(${f(OUTER.w / 2)}, ${f(OUTER.h / 2)}), ${f(OUTER.r)});
      float oIn = 1.0 - smoothstep(-0.0003, 0.0003, oDist);
      vec2 ouv = clamp(vec2(0.5 + o.x / ${f(OUTER.w)}, 0.5 + (o.y / ${f(OUTER.h)}) * ${f((SCREEN.w / SCREEN.h) / (OUTER.w / OUTER.h))}), vec2(0.001), vec2(0.999));
      // (0.6.58) Soft as it starts to open, as the real one's cover does.
      vec3 panel = uScreenReady > 0.5 ? texture(uScreenTex, ouv, 4.0 * smoothstep(1.0, 0.6, uShut)).rgb : vec3(0.0);
      panel *= mix(0.86, 1.0, smoothstep(0.0, 0.0022, -oDist));
      panel *= mix(0.78, 1.0, smoothstep(0.12, 0.65, max(dot(N, V), 0.0)));
      // (0.6.58) Its camera, as the real one's cover screen has: a round
      // hole in the top right corner (it had a Dynamic Island at the foot).
      float isl = 1.0 - smoothstep(-0.0002, 0.0002, length(o - vec2(${f(OUTER.w / 2 - 0.0052)}, ${f(-(OUTER.h / 2 - 0.0052))})) - 0.0019);
      // (0.6.30) Lit while shut (uOuter): the wallpaper, nothing on it, as
      // the owner asked; drawDeviceScreen keeps the picture drawn on the Duo.
      float on = uOuter * oIn * (1.0 - isl);
      float rim = smoothstep(-0.0006, -0.0002, laptopBox(vLocal.xz, vec2(${f(W / 2)}, ${f(D / 4)}), 0.004));
      col = mix(vec3(0.008) + panel * on + shineE(envR, N, V, L, 0.045, 0.038) * mix(1.0, 0.72, on), uMetal * lit * 0.6, rim);
    } else if (vLocalN.y < -0.9) {
      // The bottom half's back: the logo, polished; the camera bar, its
      // lenses dark glass; a shade where it rests on the books.
      vec4 t = texture(uBack, uv);
      if (t.a > 0.0 || t.r > 0.0) {
        gSat = 0.15;
        if (t.a > 0.0) col = mix(col, uMetal * 0.9 * lit + shineE(envR, N, V, L, 0.08, 0.45) * 1.15, t.a);
        if (t.r > 0.0) col = mix(col, uMetal * 0.8 * lit + shineE(envR, N, V, L, 0.18, 0.3), t.r);
        gSat = 1.0;
      }
      if (t.g > 0.0) col = mix(col, vec3(0.01) + shineE(envR, N, V, L, 0.04, 0.06), t.g);
      col = mix(col, vec3(0.55, 0.5, 0.4) * lit * 0.4, t.b);
      col *= 1.0 - 0.45 * exp(-abs(vLocal.z - ${f(REST_AT - D / 4)}) / 0.012);
    } else if (face) {
      // The face: black glass to the edge, the screen under it with a
      // thin black border round it (its camera is under the screen), and
      // the fold across the middle, a soft crease.
      float sDist = laptopBox(s, vec2(${f(SCREEN.w / 2)}, ${f(SCREEN.h / 2)}), ${f(SCREEN.r)});
      float in_ = 1.0 - smoothstep(-0.0003, 0.0003, sDist);
      vec2 suv = clamp(vec2(0.5 + s.x / ${f(SCREEN.w)}, 0.5 + s.y / ${f(SCREEN.h)}), vec2(0.001), vec2(0.999));
      // (0.6.58) One picture through the unfold, as the real Duo's: lit from
      // the moment it opens (no black between the outer screen and this),
      // blurred while folded and sharp as it lands, the folding half dimmed
      // the more it's closed.
      vec3 panel = uScreenReady > 0.5 ? texture(uScreenTex, suv, 4.0 * smoothstep(0.0, 0.6, uShut)).rgb : vec3(0.0);
      if (vPart == ${UP}) panel *= mix(1.0, 0.3, smoothstep(0.0, 0.9, uShut));
      vec2 ed = abs(s) / vec2(${f(SCREEN.w / 2)}, ${f(SCREEN.h / 2)});
      panel *= 1.0 - 0.07 * smoothstep(0.72, 1.0, max(ed.x, ed.y));
      panel *= mix(0.86, 1.0, smoothstep(0.0, 0.0022, -sDist));
      panel *= mix(0.78, 1.0, smoothstep(0.12, 0.65, max(dot(N, V), 0.0)));
      panel *= mix(0.93, 0.98, uNight);
      float crease = exp(-abs(s.y) / 0.0014);
      panel *= 1.0 - 0.035 * crease;
      // Where the glass meets the titanium, a hairline (not at the fold).
      float rim = smoothstep(-0.0006, -0.0002, laptopBox(s, vec2(${f(W / 2)}, ${f(D / 2)}), ${f(RC)}));
      vec3 glass = vec3(0.008) + panel * uWake * in_;
      vec3 glassRefl = shineE(envR, N, V, L, 0.045, 0.038) * (1.0 + 0.25 * crease);
      col = mix(glass + glassRefl * mix(1.0, 0.72, in_ * uWake), uMetal * lit * 0.6, rim);
    }
    // Its foot, in against the desk.
    col *= mix(0.55, 1.0, smoothstep(0.0, 0.006, low));
  } else {
    // A book: cloth over board, the pages' edges between the boards.
    int i = vPart - 1;
    vec3 b = BOOK[i];
    vec3 cloth = CLOTH[i];
    float weave = 0.92 + 0.08 * noise2(vLocal.xz * 900.0 + vLocal.y * 700.0);
    vec3 clothCol = cloth * lit * weave + shineE(envR, N, V, L, 0.75, 0.04) * 0.35;
    kd = cloth * weave;
    float spine = step(0.5, vLocalN.z * SPINE[i]) * step(abs(vLocalN.y), 0.5);
    float side = step(abs(vLocalN.y), 0.5) * (1.0 - spine);
    col = clothCol;
    if (vLocalN.y > 0.5) {
      // The cover: the hinge's groove, a little in from the spine.
      float g = abs(vLocal.z * SPINE[i] - (b.y / 2.0 - 0.009));
      col *= 1.0 - 0.25 * (1.0 - smoothstep(0.0004, 0.001, g));
    }
    if (side > 0.5) {
      // The pages: cream, finely lined, shaded in under the boards.
      float cb = 0.0026;
      float y = vLocal.y;
      float pg = smoothstep(cb - 0.0003, cb, y) * (1.0 - smoothstep(b.z - cb, b.z - cb + 0.0003, y));
      float lines = 0.9 + 0.1 * noise2(vec2(y * 4000.0, (vLocal.x + vLocal.z) * 30.0));
      float tuck = smoothstep(cb, cb + 0.0025, y) * (1.0 - smoothstep(b.z - cb - 0.0025, b.z - cb, y));
      vec3 pages = vec3(0.95, 0.88, 0.74) * (lit + uSky * 0.12 * (1.0 - uNight)) * lines * mix(0.7, 1.0, tuck);
      col = mix(clothCol * 0.85, pages, pg);
      kd = mix(cloth, vec3(0.95, 0.88, 0.74), pg);
    } else if (spine > 0.5) {
      // The spine: foil bands near each end and the title in the middle;
      // gold on dark cloth, dark ink on light.
      float x = abs(vLocal.x);
      float band = step(abs(x - (b.x / 2.0 - 0.02)), 0.0012);
      float title = step(x, 0.038) * step(abs(vLocal.y - b.z / 2.0), b.z * 0.18);
      float mark = max(band, title);
      if (mark > 0.0) {
        float light = step(0.5, dot(cloth, vec3(0.299, 0.587, 0.114)));
        vec3 foil = light > 0.5 ? vec3(0.12, 0.1, 0.08) * lit : vec3(0.62, 0.48, 0.22) * lit * 0.6 + shineE(envR, N, V, L, 0.25, 0.6) * vec3(1.0, 0.8, 0.45);
        col = mix(col, foil, mark);
      }
    }
    // In against the desk, and where the books meet.
    float meet = min(vLocal.y, b.z - vLocal.y);
    if (abs(vLocalN.y) < 0.9) col *= mix(i == 0 ? 0.55 : 0.75, 1.0, smoothstep(0.0, 0.004, i == 0 ? vLocal.y : meet));
  }
  // (0.3.11) The lamp's light, and the bulb caught as a highlight; the
  // tablet shades the books behind it, the books the tablet.
  if (uLamp.r > 0.0) {
    vec3 ll = lampLight(vWorld, N);
    if (ll.r > 0.0) {
      vec3 Lb = lampFrom(vWorld);
      float occ = duo ? lampBlockBooks(vWorld) : tabletAlong(vWorld - uAt, Lb, lampFar(vWorld));
      col += ll * (1.0 - occ) * (kd * 0.9 + ggx(max(dot(N, normalize(Lb + V)), 0.0), duo ? 0.25 : 0.6) * 0.05);
    }
  }
  if (uGrainA > 0.0) {
    ivec2 g = ivec2(mod(floor(vec2(gl_FragCoord.x, uResY - gl_FragCoord.y) * uCssPerPx), 256.0));
    float gn = texelFetch(uGrain, g, 0).r;
    vec3 ov = mix(2.0 * col * gn, 1.0 - 2.0 * (1.0 - col) * (1.0 - gn), step(0.5, col));
    col = mix(col, ov, uGrainA);
  }
  outColor = vec4(col, 1.0);
}
`;
