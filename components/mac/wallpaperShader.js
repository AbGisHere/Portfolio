/**
 * (0.6) The laptop/tablet live wallpaper: 5 sculpted 3D obsidian-glass ribbons
 * converging cleanly through a focal pinch.
 *
 * - Night: deep OLED obsidian with silky champagne-gold & cool platinum-silver
 *   sheens and crisp glowing rims.
 * - Day: sunlit champagne-gold backdrop with glossy obsidian-espresso ribbons,
 *   a contrasting smoked-gunmetal titanium blade, and molten-gold rims.
 *
 * Performance architecture (ultra-light, locked 120 Hz on M4):
 * - Single 4× MSAA HDR render pass (zero mid-frame resolves, no depth buffer).
 * - Full opaque back-to-front ribbon hierarchy (clean 3D occlusion, zero bleed).
 * - Shared static indexed grid mesh (140 × 8 segments, smooth 3D camber).
 * - Eighth-resolution separable optical bloom + ACES tonemap + IGN dither.
 * - Subtle damped pointer tilt gently shifts the studio light angles.
 */

const VERT = `#version 300 es
precision highp float;
precision highp int;

in vec2 aUV;

uniform vec3 uP[4];       // cubic Bezier control points (x screen-fraction [-1..1], y [-1..1], z depth)
uniform vec3 uWidth;      // (startW, pinchW, endW)
uniform vec2 uPinch;      // (pinchU, spread)
uniform vec3 uTwist;      // (baseAngle, turnsAlongU, flowAmp)
uniform vec2 uCamber;     // (archDepth, edgeAsym)
uniform float uAspect;
uniform float uTime;
uniform vec2 uPointer;

out vec3 vPos;
out vec3 vN;
out vec3 vT;
out vec2 vUV;

vec3 bez(float u) {
  float a = 1. - u;
  return a * a * a * uP[0] + 3. * a * a * u * uP[1] + 3. * a * u * u * uP[2] + u * u * u * uP[3];
}

vec3 dbez(float u) {
  float a = 1. - u;
  return 3. * a * a * (uP[1] - uP[0]) + 6. * a * u * (uP[2] - uP[1]) + 3. * u * u * (uP[3] - uP[2]);
}

void main() {
  float u = aUV.x;
  float v = aUV.y;

  float ax = max(uAspect, 0.85);
  vec3 c = bez(u);
  vec3 d = dbez(u);
  c.x *= ax;
  d.x *= ax;

  // Whisper of 3D depth parallax on cursor move.
  c.xy += uPointer * (0.015 * c.z);

  vec3 T = normalize(d);
  vec3 S0 = cross(vec3(0., 0., 1.), T);
  float sl = length(S0);
  S0 = sl > 1e-4 ? S0 / sl : vec3(1., 0., 0.);
  vec3 Z1 = cross(T, S0);

  // Smooth glacial macOS-screensaver wave traveling along the ribbon.
  float wave = sin(u * 4.7124 - uTime * 0.13) * uTwist.z;
  float th = uTwist.x + uTwist.y * u + wave + uPointer.x * 0.055;
  vec3 S = cos(th) * S0 + sin(th) * Z1;
  vec3 B = normalize(cross(T, S));

  // Wide sweeping sails toward frame edges, sleek pinch at uPinch.x.
  float du = (u - uPinch.x) / max(uPinch.y, 0.05);
  float pinchEnv = 1. - exp(-du * du);
  float edgeW = mix(uWidth.x, uWidth.z, smoothstep(0., 1., u));
  float w = mix(uWidth.y, edgeW, pinchEnv);

  // Smooth 3D cross-section camber for buttery curved highlights.
  float arch = uCamber.x * w * (1. - v * v);
  float asym = uCamber.y * w * (v * v * v - v);
  vec3 p = c + S * (v * w) + B * (arch + asym);

  float dBdv = uCamber.x * w * (-2. * v) + uCamber.y * w * (3. * v * v - 1.);
  vec3 dPdv = normalize(S * w + B * dBdv);
  vec3 N = normalize(cross(T, dPdv));

  vPos = p;
  vN = N;
  vT = T;
  vUV = vec2(u, v);

  float depth = 4.2 - p.z;
  gl_Position = vec4(p.x * 4.2 / ax, p.y * 4.2, (depth - 4.2) * 0.1, depth);
}
`;

const RIBBON_FRAG = `#version 300 es
precision highp float;
precision highp int;

in vec3 vPos;
in vec3 vN;
in vec3 vT;
in vec2 vUV;

uniform vec3 uKey;       // primary silky studio strip light direction
uniform vec3 uKeyCol;    // luminous champagne-gold or cool silver tint (night)
uniform vec4 uStyle;     // (gain, bodyOpacity, softSide, rimBoost)
uniform vec4 uEdges;     // (leftRimMul, rightRimMul, hotU, hotSpread)
uniform float uCool;     // 0 = primary ribbon, 1 = contrasting cool blade
uniform float uNight;
uniform float uTime;
uniform vec2 uPointer;

out vec4 outColor;

// Silky broad studio strip reflection (smooth luminous gradients, zero harsh zebra stripes).
float stripLight(vec3 R, vec3 L, float wx, float wy) {
  vec3 up = abs(L.y) < 0.92 ? vec3(0., 1., 0.) : vec3(1., 0., 0.);
  vec3 a = normalize(cross(L, up));
  vec3 b = cross(a, L);
  float x = dot(R, a);
  float y = dot(R, b);
  float front = smoothstep(-0.10, 0.24, dot(R, L));
  return exp(-(x * x / wx + y * y / wy)) * front;
}

void main() {
  vec3 V = normalize(vec3(0., 0., 4.2) - vPos);
  vec3 N = normalize(vN);
  if (dot(N, V) < 0.) N = -N;
  vec3 T = normalize(vT);

  float u = vUV.x;
  float v = vUV.y;
  float gain      = uStyle.x;
  float bodyOp    = uStyle.y;
  float softSide  = uStyle.z;
  float rimBoost  = uStyle.w;
  float leftMul   = uEdges.x;
  float rightMul  = uEdges.y;
  float hotU      = uEdges.z;
  float hotSpread = uEdges.w;

  // Gentle animated light drift + subtle cursor tilt so gold shimmers as pointer moves.
  vec3 L1 = normalize(uKey + vec3(
    uPointer.x * 0.22 + 0.055 * sin(uTime * 0.16),
    uPointer.y * 0.18 + 0.045 * cos(uTime * 0.13),
    0.03 * sin(uTime * 0.11)
  ));
  vec3 L2 = normalize(vec3(-L1.x * 0.70 + 0.18, -L1.y * 0.45 + 0.34, 0.78) + vec3(uPointer.x * 0.10, -uPointer.y * 0.10, 0.));

  float nv = clamp(dot(N, V), 0., 1.);
  float invNv = 1. - nv;
  float invNv2 = invNv * invNv;
  float fresnel = invNv2 * invNv2;
  float graze   = pow(invNv, 7.5);
  vec3 R = reflect(-V, N);

  vec3 up1 = abs(L1.y) < 0.92 ? vec3(0., 1., 0.) : vec3(1., 0., 0.);
  vec3 a1 = normalize(cross(L1, up1));
  vec3 b1 = cross(a1, L1);
  float x1 = dot(R, a1);
  float y1 = dot(R, b1);
  float x1sq = x1 * x1;
  float y1sq = y1 * y1;
  float front1 = smoothstep(-0.10, 0.24, dot(R, L1));
  float core1 = exp(-(x1sq / 0.0085 + y1sq / 0.17)) * front1;
  float wide1 = exp(-(x1sq / 0.046 + y1sq / 0.38)) * front1;
  float core2 = stripLight(R, L2, 0.015, 0.22);

  vec3 H1 = normalize(L1 + V);
  float nh1 = max(dot(N, H1), 0.);
  float th1 = dot(T, H1);
  float aniso = pow(max(0., 1. - th1 * th1), 3.2) * pow(nh1, 26.);

  float hotShift = 0.032 * sin(uTime * 0.18 + uKey.x * 3.0) + uPointer.x * 0.04;
  float hotD = (u - (hotU + hotShift)) / max(hotSpread, 0.09);
  float hot = 0.28 + 1.25 * exp(-(hotD * hotD));

  float av = abs(v);
  float fw = max(fwidth(av), 0.0014);
  float edgeAA = 1. - smoothstep(1. - fw * 1.35, 1.0, av);

  float feather = 1.0;
  // Feather ONLY the far open tail into the void so the lit body stays 100% opaque over sheets behind it.
  if (softSide < -0.5) feather = smoothstep(-1.0, -0.38, v);
  else if (softSide > 0.5) feather = smoothstep(1.0, 0.38, v);

  float rimR = smoothstep(1. - fw * 2.2 - 0.012, 1. - fw * 0.35, v) * rightMul;
  float rimL = smoothstep(1. - fw * 2.2 - 0.012, 1. - fw * 0.35, -v) * leftMul;
  float rimMask = max(rimL, rimR);

  float bdR = (1. - v) / 0.095;
  float bdL = (1. + v) / 0.095;
  float bevelR = exp(-(bdR * bdR)) * rightMul;
  float bevelL = exp(-(bdL * bdL)) * leftMul;
  float innerBevel = bevelR + bevelL;

  float belly = 1. - av * av;
  float rimLit = (0.14 + 1.55 * core1 + 0.88 * wide1 + 0.50 * core2 + 0.45 * pow(nh1, 9.)) * hot;

  float finalA = clamp(bodyOp * feather, 0., 1.) * edgeAA;
  vec3 nightPremul = vec3(0.);
  if (uNight > 0.) {
    // =========================================================================
    // NIGHT: Deep obsidian smoked glass + silky luminous champagne-gold & silver
    // =========================================================================
    vec3 warmDeep = uKeyCol * vec3(0.44, 0.22, 0.08);
    vec3 warmMid  = uKeyCol;
    vec3 warmHot  = mix(uKeyCol, vec3(1.0, 0.96, 0.88), 0.80);

    vec3 nightSpec = warmDeep * (0.012 + 0.045 * wide1 * hot) * (0.35 + 0.65 * belly)
                   + warmDeep * (wide1 * 0.38 * gain * hot) * (0.30 + 0.70 * av)
                   + warmMid  * (wide1 * 0.48 + aniso * 0.75 + core2 * 0.44) * gain * hot * (0.24 + 0.92 * fresnel)
                   + warmHot  * (core1 * 2.35 * (0.38 + 0.82 * fresnel) + graze * 0.38) * gain * hot;
    nightSpec += mix(warmDeep, warmMid, clamp(wide1 * 1.4 + 0.25, 0., 1.)) * innerBevel * (0.16 + 0.72 * hot * (0.30 + wide1)) * gain;
    vec3 nightRim = mix(warmMid, warmHot, clamp(rimLit * 0.55, 0., 1.)) * rimMask * rimLit * rimBoost * gain;
    nightPremul = (nightSpec + nightRim) * feather * edgeAA;
  }

  vec3 dayPremul = vec3(0.);
  if (uNight < 1.) {
    // =========================================================================
    // DAY: Champagne-Gold BG + Glossy Obsidian & Smoked-Gunmetal Titanium
    // =========================================================================
    vec3 dayDeep   = mix(vec3(0.010, 0.007, 0.004), vec3(0.022, 0.026, 0.034), uCool);
    vec3 dayMid    = mix(vec3(0.072, 0.044, 0.020), vec3(0.100, 0.115, 0.145), uCool);
    vec3 daySilk   = mix(vec3(0.380, 0.240, 0.100), vec3(0.380, 0.420, 0.480), uCool);
    vec3 dayHot    = mix(vec3(1.850, 1.540, 0.980), vec3(1.780, 1.820, 1.920), uCool);
    vec3 dayRimDk  = mix(vec3(0.900, 0.600, 0.220), vec3(0.720, 0.760, 0.840), uCool);

    float curve = smoothstep(0.04, 0.90, nv);
    vec3 dayBody = mix(dayDeep, dayMid, 0.28 + 0.72 * curve);
    float daySweep = clamp((wide1 * 1.10 + aniso * 0.90 + core2 * 0.55) * hot * (0.48 + 0.52 * gain), 0., 1.);
    dayBody = mix(dayBody, daySilk, daySweep * 0.88);
    dayBody = mix(dayBody, mix(dayDeep, dayMid, clamp(wide1 * 1.4, 0., 1.)), innerBevel * 0.50);
    vec3 dayCrest = dayHot * (core1 * 1.65 * hot + graze * 0.56) * (0.45 + 0.55 * gain);
    vec3 dayRimCol = mix(dayRimDk, dayHot, clamp(0.20 + rimLit * 0.50, 0., 1.));

    dayPremul = dayBody * finalA + dayCrest * feather * edgeAA;
    dayPremul = mix(dayPremul, dayRimCol * finalA, rimMask * 0.92);
  }

  vec3 finalRgb = uNight >= 1. ? nightPremul : uNight <= 0. ? dayPremul : mix(dayPremul, nightPremul, uNight);
  outColor = vec4(finalRgb, finalA);
}
`;

const FULL_VERT = `#version 300 es
precision highp float;
precision highp int;
in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }
`;

const GROUND_FRAG = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
uniform float uNight;
uniform float uAspect;
uniform vec2 uPointer;
out vec4 outColor;
void main() {
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  vec2 poolPos = vec2(0.16, -0.48) + uPointer * 0.04;
  float bottomPool = exp(-dot(p - poolPos, p - poolPos) * 5.2);
  float centerPool = exp(-dot(p - vec2(0.04, 0.04), p - vec2(0.04, 0.04)) * 2.8);

  // Night: true OLED black void with a faint warm bronze bounce below.
  vec3 night = vec3(0.0002)
             + vec3(0.024, 0.011, 0.0035) * bottomPool
             + vec3(0.003, 0.0014, 0.0005) * centerPool;

  // Day: sunlit champagne-gold gradient with warm cream-gold core glow.
  float skyGrad = smoothstep(-0.65, 0.65, vUv.y - vUv.x * 0.28);
  vec3 day = mix(vec3(0.95, 0.86, 0.68), vec3(0.72, 0.52, 0.24), skyGrad);
  day = mix(day, vec3(0.99, 0.93, 0.78), clamp(bottomPool * 0.68 + centerPool * 0.45, 0., 0.82));

  outColor = vec4(mix(day, night, uNight), 1.);
}
`;

const BRIGHT_FRAG = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
uniform sampler2D uSrc;
uniform float uNight;
out vec4 outColor;
void main() {
  vec3 c = texture(uSrc, vUv).rgb;
  float thresh = mix(1.06, 0.98, uNight);
  vec3 b = max(c - thresh, 0.);
  outColor = vec4(b / (1. + b * 0.42), 1.);
}
`;

const BLUR_FRAG = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
uniform sampler2D uSrc;
uniform vec2 uDir;
out vec4 outColor;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * .227027;
  c += (texture(uSrc, vUv + uDir * 1.384615).rgb + texture(uSrc, vUv - uDir * 1.384615).rgb) * .316216;
  c += (texture(uSrc, vUv + uDir * 3.230769).rgb + texture(uSrc, vUv - uDir * 3.230769).rgb) * .070270;
  outColor = vec4(c, 1.);
}
`;

const COMPOSE_FRAG = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
uniform sampler2D uSrc;
uniform sampler2D uGlow;
uniform float uNight;
out vec4 outColor;

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
}

void main() {
  vec3 src = texture(uSrc, vUv).rgb;
  vec3 glow = texture(uGlow, vUv).rgb;
  vec3 c = src + glow * mix(0.24, 0.56, uNight);

  vec3 night = pow(aces(c * 1.06), vec3(1. / 2.2));
  vec3 day   = pow(clamp(c / (1. + max(c - 0.92, 0.) * 0.65), 0., 1.), vec3(1. / 2.2));

  vec3 col = mix(day, night, uNight);
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  outColor = vec4(col + (ign - .5) / 255., 1.);
}
`;

/**
 * 5 bold, uncluttered sculptural glass ribbons (back-to-front hierarchy):
 * 0 cool blade < 1 far-right wing < 2 upper-center sail < 3 lower-left arch < 4 front-right dome.
 */
const RIBBONS = [
  // 0 (Back top-right): COOL PLATINUM-SILVER (night) / SMOKED GUNMETAL (day) blade
  {
    p: [[0.76, 1.44, -0.36], [0.56, 0.46, -0.16], [0.08, 0.08, -0.10], [-1.44, -0.34, -0.30]],
    width: [0.46, 0.055, 0.14],
    pinch: [0.58, 0.28],
    twist: [0.22, 0.55, 0.08],
    camber: [0.20, -0.05],
    key: [-0.26, 0.46, 0.85],
    col: [0.80, 0.85, 0.94],
    cool: 1.0,
    style: [0.95, 1.0, 0, 1.25],
    edges: [0.90, 0.40, 0.26, 0.30],
    pinchWeight: [0.05, 0.45, 0.95, 0.05],
  },
  // 1 (Above silver, far-right): FAR-RIGHT LUMINOUS FLARE WING
  {
    p: [[1.40, 0.98, -0.18], [0.86, 0.44, -0.02], [0.16, 0.08, 0.02], [-1.44, -0.46, -0.18]],
    width: [0.36, 0.045, 0.10],
    pinch: [0.60, 0.28],
    twist: [0.12, 0.72, 0.10],
    camber: [0.22, 0.06],
    key: [0.48, 0.34, 0.81],
    col: [1.0, 0.66, 0.30],
    cool: 0.0,
    style: [1.65, 1.0, 0, 1.50],
    edges: [0.30, 1.05, 0.16, 0.26],
    pinchWeight: [0.05, 0.40, 1.0, 0.05],
  },
  // 2 (Above silver & far-right wing): ICONIC VERTICAL-CURVING SAIL
  {
    p: [[0.18, 1.44, 0.08], [0.36, 0.52, 0.26], [-0.04, 0.09, 0.20], [-1.44, -0.26, -0.04]],
    width: [0.54, 0.11, 0.26],
    pinch: [0.56, 0.28],
    twist: [-0.20, 0.68, 0.10],
    camber: [0.24, -0.08],
    key: [0.44, 0.22, 0.87],
    col: [1.0, 0.68, 0.34],
    cool: 0.0,
    style: [1.60, 1.0, -1, 1.85],
    edges: [0.0, 1.15, 0.34, 0.28],
    pinchWeight: [0.05, 0.55, 1.0, 0.05],
  },
  // 3 (Below front-right dome, above upper sheets): LOWER-LEFT SWEEPING C-ARCH
  {
    p: [[-0.48, -1.44, 0.22], [-0.56, -0.24, 0.38], [-0.06, 0.04, 0.34], [1.44, -0.82, 0.10]],
    width: [0.56, 0.10, 0.22],
    pinch: [0.54, 0.30],
    twist: [0.24, 0.62, 0.10],
    camber: [0.24, 0.08],
    key: [-0.26, 0.38, 0.89],
    col: [0.98, 0.74, 0.48],
    cool: 0.22,
    style: [1.38, 1.0, 0, 1.65],
    edges: [0.28, 1.10, 0.44, 0.32],
    pinchWeight: [0.05, 0.55, 1.0, 0.05],
  },
  // 4 (Front-most hero): SCULPTURAL RIGHT DOME / WAVE
  {
    p: [[-1.44, -0.68, 0.34], [-0.14, 0.01, 0.48], [0.62, 0.06, 0.54], [1.48, -0.54, 0.26]],
    width: [0.11, 0.068, 0.58],
    pinch: [0.36, 0.24],
    twist: [0.12, 0.72, 0.11],
    camber: [0.26, 0.06],
    key: [0.32, 0.44, 0.84],
    col: [1.0, 0.64, 0.28],
    cool: 0.0,
    style: [1.72, 1.0, 0, 1.75],
    edges: [1.05, 1.05, 0.58, 0.32],
    pinchWeight: [0.05, 0.95, 0.60, 0.05],
  },
];

/** (0.6.6) Its programs as [name, vertex, fragment], for `npm run devices`. */
export const WALLPAPER_PROGRAMS = [
  ['wallpaper-ribbon', VERT, RIBBON_FRAG],
  ['wallpaper-ground', FULL_VERT, GROUND_FRAG],
  ['wallpaper-bright', FULL_VERT, BRIGHT_FRAG],
  ['wallpaper-blur', FULL_VERT, BLUR_FRAG],
  ['wallpaper-compose', FULL_VERT, COMPOSE_FRAG],
];

const SEGS_U = 140;
const SEGS_V = 8;

export function createWallpaper(gl) {
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'wallpaper shader');
    return s;
  };
  const shaders = [];
  const program = (vs, fs, attrib) => {
    const p = gl.createProgram();
    const a = compile(gl.VERTEX_SHADER, vs);
    const b = compile(gl.FRAGMENT_SHADER, fs);
    shaders.push(a, b);
    gl.attachShader(p, a);
    gl.attachShader(p, b);
    gl.bindAttribLocation(p, 0, attrib);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'wallpaper link');
    const loc = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
      loc[name] = gl.getUniformLocation(p, name);
    }
    return { p, loc };
  };

  const ribbon = program(VERT, RIBBON_FRAG, 'aUV');
  const ground = program(FULL_VERT, GROUND_FRAG, 'aPos');
  const bright = program(FULL_VERT, BRIGHT_FRAG, 'aPos');
  const blur = program(FULL_VERT, BLUR_FRAG, 'aPos');
  const compose = program(FULL_VERT, COMPOSE_FRAG, 'aPos');

  const cols = SEGS_V + 1;
  const rows = SEGS_U + 1;
  const verts = new Float32Array(rows * cols * 2);
  let vi = 0;
  for (let i = 0; i < rows; i++) {
    const u = i / SEGS_U;
    for (let j = 0; j < cols; j++) {
      const v = (j / SEGS_V) * 2 - 1;
      verts[vi++] = u;
      verts[vi++] = v;
    }
  }
  const indices = new Uint16Array(SEGS_U * SEGS_V * 6);
  let ii = 0;
  for (let i = 0; i < SEGS_U; i++) {
    for (let j = 0; j < SEGS_V; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices[ii++] = a;
      indices[ii++] = c;
      indices[ii++] = b;
      indices[ii++] = b;
      indices[ii++] = c;
      indices[ii++] = d;
    }
  }
  const indexCount = indices.length;

  const stripBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, stripBuf);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  const stripIdx = gl.createBuffer();
  const stripVao = gl.createVertexArray();
  gl.bindVertexArray(stripVao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, stripIdx);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const triBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, triBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const triVao = gl.createVertexArray();
  gl.bindVertexArray(triVao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  const fmt = hdr ? gl.RGBA16F : gl.RGBA8;
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 1);
  let W = 0;
  let H = 0;
  let res = null;

  const tex = (w, h) => {
    const t = gl.createTexture();
    // Unit 0, never whichever is active: on the site this shares the
    // scene's context, whose units hold its own textures (the laptop's
    // keys and logo on 6, 0.6.3).
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb };
  };

  const free = () => {
    if (!res) return;
    for (const x of [res.copy, res.ba, res.bb]) {
      gl.deleteTexture(x.t);
      gl.deleteFramebuffer(x.fb);
    }
    gl.deleteRenderbuffer(res.color);
    gl.deleteFramebuffer(res.msaa);
    res = null;
  };

  const resize = (w, h) => {
    if (w === W && h === H && res) return;
    free();
    W = w;
    H = h;
    const msaa = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, msaa);
    const color = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, W, H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    const bw = Math.max(1, W >> 3);
    const bh = Math.max(1, H >> 3);
    res = { msaa, color, copy: tex(W, H), ba: tex(bw, bh), bb: tex(bw, bh), bw, bh };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  const full = (prog, fb, w, h) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog.p);
    gl.bindVertexArray(triVao);
  };

  const pts = new Float32Array(12);
  // Each ribbon's key light, normalised once.
  const keys = RIBBONS.map(r => {
    const kl = Math.hypot(r.key[0], r.key[1], r.key[2]);
    return new Float32Array([r.key[0] / kl, r.key[1] / kl, r.key[2] / kl]);
  });
  const discard = [gl.COLOR_ATTACHMENT0];

  return {
    resize,
    /** (0.6.6) Frees its targets, keeping the programs; the next resize() remakes them. */
    release: free,
    /**
     * Draws one frame into `target` (null = default canvas) of size outW×outH.
     * `pointer` is an optional damped [px, py] in [-1..1] for subtle studio light shift.
     */
    draw(time, night, target, outW, outH, pointer = [0, 0]) {
      if (!res) return;
      const aspect = W / H;
      const px = pointer[0] || 0;
      const py = pointer[1] || 0;

      // Single 4× MSAA render pass: ground + 5 ribbons back-to-front (zero mid-pass resolves).
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      full(ground, res.msaa, W, H);
      gl.uniform1f(ground.loc.uNight, night);
      gl.uniform1f(ground.loc.uAspect, aspect);
      gl.uniform2f(ground.loc.uPointer, px, py);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(ribbon.p);
      gl.bindVertexArray(stripVao);
      gl.uniform1f(ribbon.loc.uAspect, aspect);
      gl.uniform1f(ribbon.loc.uTime, time);
      gl.uniform1f(ribbon.loc.uNight, night);
      gl.uniform2f(ribbon.loc.uPointer, px, py);

      const pinchDx = 0.024 * Math.sin(time * 0.13);
      const pinchDy = 0.018 * Math.cos(time * 0.11);

      for (let i = 0; i < RIBBONS.length; i++) {
        const r = RIBBONS[i];
        for (let k = 0; k < 4; k++) {
          const ph = i * 1.7 + k * 2.1;
          const pw = r.pinchWeight[k];
          const freeAmp = 1 - pw * 0.72;
          pts[k * 3]     = r.p[k][0] + pinchDx * pw + 0.026 * freeAmp * Math.sin(time * 0.09 + ph);
          pts[k * 3 + 1] = r.p[k][1] + pinchDy * pw + 0.022 * freeAmp * Math.cos(time * 0.08 + ph * 1.2);
          pts[k * 3 + 2] = r.p[k][2] + 0.032 * Math.sin(time * 0.07 + ph * 0.8);
        }
        gl.uniform3fv(ribbon.loc.uP, pts);
        gl.uniform3f(ribbon.loc.uWidth, r.width[0], r.width[1], r.width[2]);
        gl.uniform2f(ribbon.loc.uPinch, r.pinch[0], r.pinch[1]);
        gl.uniform3f(ribbon.loc.uTwist, r.twist[0] + 0.11 * Math.sin(time * 0.06 + i * 1.3), r.twist[1], r.twist[2]);
        gl.uniform2f(ribbon.loc.uCamber, r.camber[0], r.camber[1]);
        gl.uniform3fv(ribbon.loc.uKey, keys[i]);
        gl.uniform3f(ribbon.loc.uKeyCol, r.col[0], r.col[1], r.col[2]);
        gl.uniform1f(ribbon.loc.uCool, r.cool);
        gl.uniform4f(ribbon.loc.uStyle, r.style[0], r.style[1], r.style[2], r.style[3]);
        gl.uniform4f(ribbon.loc.uEdges, r.edges[0], r.edges[1], r.edges[2], r.edges[3]);
        gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
      }

      gl.disable(gl.BLEND);

      // Single MSAA resolve for the frame.
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, res.msaa);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, res.copy.fb);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      // (0.6.6) The multisampled samples are done with once resolved: a
      // tiled GPU needn't write them back to memory.
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, discard);

      // Eighth-res soft optical bloom.
      full(bright, res.ba.fb, res.bw, res.bh);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, res.copy.t);
      gl.uniform1i(bright.loc.uSrc, 0);
      gl.uniform1f(bright.loc.uNight, night);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      for (let pass = 0; pass < 2; pass++) {
        const step = 1 + pass * 0.85;
        full(blur, res.bb.fb, res.bw, res.bh);
        gl.bindTexture(gl.TEXTURE_2D, res.ba.t);
        gl.uniform1i(blur.loc.uSrc, 0);
        gl.uniform2f(blur.loc.uDir, step / res.bw, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        full(blur, res.ba.fb, res.bw, res.bh);
        gl.bindTexture(gl.TEXTURE_2D, res.bb.t);
        gl.uniform2f(blur.loc.uDir, 0, step / res.bh);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      // Final filmic tonemap + IGN dither.
      full(compose, target, outW, outH);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, res.copy.t);
      gl.uniform1i(compose.loc.uSrc, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, res.ba.t);
      gl.uniform1i(compose.loc.uGlow, 1);
      gl.uniform1f(compose.loc.uNight, night);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(null);
    },
    dispose() {
      free();
      for (const x of [ribbon, ground, bright, blur, compose]) gl.deleteProgram(x.p);
      for (const s of shaders) gl.deleteShader(s);
      gl.deleteBuffer(stripBuf);
      gl.deleteBuffer(stripIdx);
      gl.deleteVertexArray(stripVao);
      gl.deleteBuffer(triBuf);
      gl.deleteVertexArray(triVao);
    },
  };
}
