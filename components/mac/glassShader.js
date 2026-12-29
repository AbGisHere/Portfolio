/**
 * (0.6.1) Real glass over the live wallpaper: the dock and the hover pills.
 *
 * The wallpaper is composed into a mipmapped texture; this pass copies it to
 * the canvas, and inside each pane (a rounded rectangle from the DOM)
 * treats the pane as a slab of glass with a rounded bevel:
 *   - refraction: the bevel bends what's behind toward the edge, strongest
 *     at the rim, with a slight magnification through the flat middle;
 *   - dispersion: red, green and blue bend by different amounts, so the
 *     rim splits into colour (chromatic aberration);
 *   - frosting: the middle mixes in a softer, lower mip;
 *   - reflection: a Fresnel term mirrors the scene off the bevel, a key
 *     highlight rakes the top-left rim and a fainter one the bottom-right;
 *   - a soft contact shadow under panes that float (the dock);
 *   - `frost` 2 is a blur alone, feathered at its edges, with no glass
 *     (Notification Centre's backdrop, drawn under its cards);
 *   - `frost` (0..1) turns a pane matte: a soft, even blur, a milky body,
 *     and almost no shine or colour split (the menu bar's hover pills);
 *   - (0.6.16) `body` (0..1) makes a window: a near-solid neutral body
 *     (black by night, white by day) over a deep frost, clearing across a
 *     hairline bevel (3.5 px) to a crisp, refracting, lit glass rim.
 * Everything is in device pixels, GL's origin (bottom-left).
 */

const MAX = 24; // (0.6.5) room for menus' gold-glass panes mid-crossfade

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * .5 + .5;
  gl_Position = vec4(aPos, 0., 1.);
}
`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform int uCount;
uniform vec4 uRect[${MAX}];  // x, y (bottom-left), w, h
uniform vec4 uOpt[${MAX}];   // radius, amount (0..1), shadow, refraction scale
uniform vec4 uMat[${MAX}];    // frost (0 clear … 1 matte, 2 blur alone); (0.6.5) gold tint (0 … 1, a control that's on); (0.6.16) window body (0 … 1)
uniform float uNight;
uniform float uDpr;
out vec4 outColor;

float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}

vec3 tap(vec2 px, float lod) {
  return textureLod(uSrc, clamp(px / uRes, vec2(.5) / uRes, 1. - vec2(.5) / uRes), lod).rgb;
}
// Three taps round a texel of the mip, averaged.
vec3 round3(vec2 px, float tx, float lod) {
  return (tap(px + vec2(0., tx), lod) + tap(px + vec2(-.866, -.5) * tx, lod) + tap(px + vec2(.866, -.5) * tx, lod)) / 3.;
}

void main() {
  vec2 p = gl_FragCoord.xy;
  vec3 col = tap(p, 0.);

  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uCount) break;
    vec4 R = uRect[i];
    vec4 o = uOpt[i];
    float amt = o.y;
    vec4 m = uMat[i];
    float fr = m.x;
    float body = m.z;
    if (amt <= .001) continue;
    vec2 c = R.xy + R.zw * .5;
    vec2 hb = R.zw * .5;
    // (0.6.52) A pane collapsed to under a pixel (a menu or panel closed
    // to nothing) made bev and F zero: 0/0 is NaN, drawn black on the
    // Galaxy S26's Xclipse (specks along the Duo's menu bar at rest).
    if (min(hb.x, hb.y) < .5) continue;
    vec2 lp = p - c;
    float pad = o.z > 0. ? 96. * uDpr : 2.;
    if (abs(lp.x) > hb.x + pad || abs(lp.y) > hb.y + pad) continue;
    float r = min(o.x, min(hb.x, hb.y));
    float d = box(lp, hb, r);

    // The contact shadow, under and around a floating pane.
    if (o.z > 0. && d > 0.) {
      float sd = box(lp + vec2(0., 6. * uDpr), hb, r);
      float sh = exp(-max(sd, 0.) / (14. * uDpr)) * (1. - smoothstep(-1., 1., -d));
      col *= 1. - sh * o.z * amt * mix(.22, .5, uNight);
      continue;
    }
    // A blur alone (frost 2): soft, feathered inward from every edge.
    if (fr > 1.5) {
      float F = max(min(hb.x, hb.y) * .45, 1e-3);
      float a = clamp(-d / F, 0., 1.);
      a = a * a * (3. - 2. * a);
      col = mix(col, tap(p, 2.6) * mix(1.01, .9, uNight), a * amt);
      continue;
    }
    if (d > 1.) continue;

    // The bevel: a quarter-round over the outer \`bev\` pixels.
    float bev = min(mix(r * 1.05, 3.5 * uDpr, body), min(hb.x, hb.y)); // (0.6.16) a window's rim is a hairline of glass
    float e = clamp(-d, 0., bev);
    float t = 1. - e / max(bev, 1e-3);            // 1 at the rim, 0 inside
    float slope = t / sqrt(max(1. - t * t, .02)); // circle's dz/dx
    // (0.6.16) A window: one deep-frost tap under its near-solid body
    // (a few percent shows), clearing to the crisp rim across the bevel.
    float clear = body > 0. ? smoothstep(0., .7, t) : 1.;
    // (0.6.20) The rim's normal, only where it bends or splits the light:
    // a window's interior (t and clear both 0) never reads it.
    vec2 n = vec2(0.);
    if (t > 0. || clear > 0.) {
      float ex = .75;
      n = normalize(vec2(
        box(lp + vec2(ex, 0.), hb, r) - box(lp - vec2(ex, 0.), hb, r),
        box(lp + vec2(0., ex), hb, r) - box(lp - vec2(0., ex), hb, r)) + 1e-6);
    }

    float k = o.w;
    float bend = min(slope, 6.) * bev * .3 * k;     // refraction at the rim
    vec2 mag = -lp * .04 * k;                          // the flat middle lifts the scene a touch
    vec2 base = p + mag - n * bend;
    float disp = (2. + 10. * t * t) * uDpr * k * (1. - .85 * fr) * (1. - .65 * body); // dispersion grows to the rim (a window's, long, splits less)
    float lod = mix(mix(1.4, .6, t), 4.2, fr);        // frosted middle, crisper rim; matte all over
    vec3 g = vec3(0.);
    if (clear < 1.) g = tap(base, 4.6);
    if (clear > 0.) {
      // (2026-12-25) A matte pane splits no light to speak of, so its three
      // taps go round a texel of its mip instead, averaged: one alone left
      // stairs along the wallpaper's diagonals on a pane the size of
      // Spotlight's.
      float matte = step(.5, fr);
      float tx = exp2(lod) * .62;
      if (fr > .01 && fr < .5) {
        // (2026-12-26) A little frost (the notifications') still splits the
        // light, so each colour takes its own three taps round a texel: one
        // alone left coloured stairs along the wallpaper's lines.
        float fine = lod - .9; // a finer mip, the taps doing its blur
        vec3 split = vec3(
          round3(base + n * disp * .9, tx, fine).r,
          round3(base, tx, fine).g,
          round3(base - n * disp * 1.1, tx, fine).b);
        g = mix(g, split, clear);
      } else {
      vec3 c0 = tap(base + mix(n * disp * .9, vec2(0., tx), matte), lod);
      vec3 c1 = tap(base + mix(vec2(0.), vec2(-.866, -.5) * tx, matte), lod);
      vec3 c2 = tap(base + mix(-n * disp * 1.1, vec2(.866, -.5) * tx, matte), lod);
      g = mix(g, mix(vec3(c0.r, c1.g, c2.b), (c0 + c1 + c2) / 3., matte), clear);
      }
    }

    // The glass's own body: a whisper of milk by day, smoke by night.
    vec3 tint = mix(vec3(1., .985, .955), vec3(.05, .04, .03), uNight);
    g = mix(g, tint, mix(.05, .14, uNight) * (1. - fr));
    // Frosted: a milky body by day, a warm smoked grey by night (glass
    // frosted over black reads lighter than the black, not darker).
    vec3 milk = mix(vec3(1., .985, .955), vec3(.30, .26, .21), uNight);
    g = mix(g, milk, fr * mix(.26, .5, uNight));
    g *= mix(1.02, .94, uNight);
    // (0.6.16) A window's body: black by night, white by day, over the
    // frost, thinning across the bevel so the rim stays glass.
    if (body > 0.) {
      vec3 bc = mix(vec3(.976), vec3(.112), uNight);
      g = mix(g, bc, body * .965 * (1. - .85 * t * t));
    }
    // (0.6.5) Gold glass: the scene through it filtered gold, a body of
    // gold in it, so it stays glass (bent, dispersed, lit) and reads gold.
    float tn = m.y;
    if (tn > .001) {
      vec3 au = mix(vec3(.80, .58, .25), vec3(.85, .66, .34), uNight);
      vec3 gg = mix(g * au * 1.25, au, .55);
      g = mix(g, gg, tn * .92);
    }

    // Reflection: Fresnel off the bevel, the mirrored scene from above.
    float fres = t * t * t;
    if (fres > 0. && fr < 1.) {
      vec3 env = tap(vec2(p.x, 2. * (R.y + R.w) - p.y + 18. * uDpr), 4.);
      g = mix(g, env * mix(1.08, 1.4, uNight), fres * .3 * (1. - fr));
    }

    // Highlights: the key light up-left on the rim, a kick down-right.
    float spec = 0.;
    float kick = 0.;
    if (t > 0.) {
      vec2 L1 = normalize(vec2(-.55, .83));
      float nd = dot(n, L1);
      float t2 = t * t;
      float t5 = fres * t2;
      spec = nd > 0. ? pow(nd, 6.) * t5 : 0.;
      kick = nd < 0. ? pow(-nd, 10.) * t5 * t : 0.;
    }
    float hair = 1. - smoothstep(0., 1.2 * uDpr, -d);  // the edge's hairline
    vec3 gold = mix(vec3(1., .96, .88), vec3(1., .86, .6), uNight);
    g += gold * ((spec * .55 + kick * .22) * (1. - .9 * fr) + hair * mix(.18, .28, uNight) * (1. - .55 * fr));
    
    float a = (1. - smoothstep(-.5, .5, d)) * amt;
    col = mix(col, g, a);
  }

  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  outColor = vec4(col + (ign - .5) / 255., 1.);
}
`;

/** (0.6.6) Its program as [name, vertex, fragment], for `npm run devices`. */
export const GLASS_PROGRAMS = [['os-glass', VERT, FRAG]];

// (0.6.53) `pre`: the program already linked in idle time (a pass handle),
// so the screen's first wake doesn't compile it mid-glide.
const CLEAR = new Float32Array(4);

export function createGlass(gl, invalidate = true, pre = null) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`glass: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  let vs = null;
  let fs = null;
  let prog = pre?.ready ? pre.prog : null;
  if (!prog) {
    vs = sh(gl.VERTEX_SHADER, VERT);
    fs = sh(gl.FRAGMENT_SHADER, FRAG);
    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
  }
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`glass: ${gl.getProgramInfoLog(prog)}`);
  const loc = {};
  for (const n of ['uSrc', 'uRes', 'uCount', 'uRect', 'uOpt', 'uMat', 'uNight', 'uDpr']) loc[n] = gl.getUniformLocation(prog, n);

  const vao = gl.createVertexArray();
  const buf = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  let tex = null;
  let fb = null;
  let W = 0;
  let H = 0;
  let mipped = false;
  const discard = [gl.COLOR_ATTACHMENT0];
  const free = () => {
    if (tex) gl.deleteTexture(tex);
    if (fb) gl.deleteFramebuffer(fb);
    tex = fb = null;
    mipped = false;
  };
  const rects = new Float32Array(MAX * 4);
  const opts = new Float32Array(MAX * 4);
  const mat = new Float32Array(MAX * 4);
  // Up to MAX clamped padded pane AABBs [x0, y0, x1, y1], greedily merged to <= 3 tight scissor rects.
  const scBoxes = new Int32Array(MAX * 4);

  return {
    /** (0.6.6) Frees its target, keeping the program; the next target() remakes it. */
    release: free,
    /** The target the wallpaper composes into, sized to the canvas. */
    target(w, h) {
      if (w !== W || h !== H || !tex) {
        free();
        W = w;
        H = h;
        const levels = 1 + Math.floor(Math.log2(Math.max(w, h)));
        tex = gl.createTexture();
        // Unit 0, not whichever is active (the scene's units hold its own).
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, Math.min(levels, 6), gl.RGBA8, w, h);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, Math.min(levels, 6) - 1);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      return fb;
    },
    /**
     * (0.6.57) Its target made at this size ahead of time, at rest (written
     * once and mipmapped, so the driver has it in memory): made on the
     * first frame the OS's glass showed, it cost the first glide to the
     * screen a 100–300 ms frame on phones; the second glide reused it.
     * Contents don't matter: the first draw through it redraws them.
     */
    prime(w, h) {
      // Only a missing target: one in use holds the wallpaper its
      // glass-only updates reuse.
      if (tex && w === W && h === H) return;
      this.target(w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.clearBufferfv(gl.COLOR, 0, CLEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      mipped = false;
    },
    /**
     * Draws the composed wallpaper to `target` (null = default canvas) through the panes:
     * [{ x, y, w, h (device px, top-left origin), radius, amt, shadow, refract, frost, tint, body }].
     * When `mipmap` is false (glass-only update with unchanged wallpaper), skips
     * regenerating the mipmap chain on `tex` once it has been generated.
     */
    draw(panes, night, dpr, target = null, mipmap = true) {
      const n = Math.min(panes.length, MAX);
      let boxCount = 0;
      for (let i = 0; i < n; i++) {
        const q = panes[i];
        const o = i * 4;
        const gy = H - q.y - q.h;
        rects[o] = q.x;
        rects[o + 1] = gy;
        rects[o + 2] = q.w;
        rects[o + 3] = q.h;
        opts[o] = q.radius;
        opts[o + 1] = q.amt;
        opts[o + 2] = q.shadow || 0;
        opts[o + 3] = q.refract ?? 1;
        mat[o] = q.frost || 0;
        mat[o + 1] = q.tint || 0;
        mat[o + 2] = q.body || 0;
        if (q.amt <= 0.001) continue;
        // (0.6.20) The shadow's reach, as the shader's (96 px a side).
        const pad = q.shadow ? Math.ceil(96 * dpr) : Math.ceil(4 * dpr);
        const x0 = Math.max(0, Math.floor(q.x) - pad);
        const y0 = Math.max(0, Math.floor(gy) - pad);
        const x1 = Math.min(W, Math.ceil(q.x + q.w) + pad);
        const y1 = Math.min(H, Math.ceil(gy + q.h) + pad);
        if (x1 > x0 && y1 > y0) {
          const bo = boxCount * 4;
          scBoxes[bo] = x0;
          scBoxes[bo + 1] = y0;
          scBoxes[bo + 2] = x1;
          scBoxes[bo + 3] = y1;
          boxCount++;
        }
      }
      // Greedily merge pairs that reduce shaded area (overlapping boxes) or until <= 3 tight boxes remain
      // (so top MenuBar + bottom Dock stay two tight bands instead of collapsing to 100% fullscreen).
      while (boxCount > 1) {
        let bestI = -1;
        let bestJ = -1;
        let bestDelta = Infinity;
        for (let i = 0; i < boxCount; i++) {
          const io = i * 4;
          const ax0 = scBoxes[io], ay0 = scBoxes[io + 1], ax1 = scBoxes[io + 2], ay1 = scBoxes[io + 3];
          const areaA = (ax1 - ax0) * (ay1 - ay0);
          for (let j = i + 1; j < boxCount; j++) {
            const jo = j * 4;
            const bx0 = scBoxes[jo], by0 = scBoxes[jo + 1], bx1 = scBoxes[jo + 2], by1 = scBoxes[jo + 3];
            const ux0 = ax0 < bx0 ? ax0 : bx0;
            const uy0 = ay0 < by0 ? ay0 : by0;
            const ux1 = ax1 > bx1 ? ax1 : bx1;
            const uy1 = ay1 > by1 ? ay1 : by1;
            const delta = (ux1 - ux0) * (uy1 - uy0) - areaA - (bx1 - bx0) * (by1 - by0);
            if (delta < bestDelta) {
              bestDelta = delta;
              bestI = i;
              bestJ = j;
            }
          }
        }
        if (boxCount <= 3 && bestDelta > 0) break;
        const io = bestI * 4;
        const jo = bestJ * 4;
        if (scBoxes[jo] < scBoxes[io]) scBoxes[io] = scBoxes[jo];
        if (scBoxes[jo + 1] < scBoxes[io + 1]) scBoxes[io + 1] = scBoxes[jo + 1];
        if (scBoxes[jo + 2] > scBoxes[io + 2]) scBoxes[io + 2] = scBoxes[jo + 2];
        if (scBoxes[jo + 3] > scBoxes[io + 3]) scBoxes[io + 3] = scBoxes[jo + 3];
        boxCount--;
        if (bestJ < boxCount) {
          const lo = boxCount * 4;
          scBoxes[jo] = scBoxes[lo];
          scBoxes[jo + 1] = scBoxes[lo + 1];
          scBoxes[jo + 2] = scBoxes[lo + 2];
          scBoxes[jo + 3] = scBoxes[lo + 3];
        }
      }
      let totalArea = 0;
      for (let i = 0; i < boxCount; i++) {
        const bo = i * 4;
        totalArea += (scBoxes[bo + 2] - scBoxes[bo]) * (scBoxes[bo + 3] - scBoxes[bo + 1]);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      // (0.6.20) Only panes tap the blurred levels; skip regenerating when the
      // underlying wallpaper is unchanged and already mipmapped.
      if (n > 0 && (mipmap || !mipped)) {
        gl.generateMipmap(gl.TEXTURE_2D);
        mipped = true;
      }
      // Onto the page's own canvas (/mac alone) it is drawn whole: Safari drops
      // the copy below on a frame that didn't redraw the wallpaper, leaving black.
      const useScissor = target && n > 0 && boxCount > 0 && totalArea < W * H * 0.75;
      if (useScissor) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target);
        if (target && invalidate) gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, discard);
        gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        if (target && invalidate) gl.invalidateFramebuffer(gl.FRAMEBUFFER, discard);
      }
      gl.viewport(0, 0, W, H);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform1i(loc.uSrc, 0);
      gl.uniform2f(loc.uRes, W, H);
      gl.uniform1i(loc.uCount, n);
      gl.uniform4fv(loc.uRect, rects);
      gl.uniform4fv(loc.uOpt, opts);
      gl.uniform4fv(loc.uMat, mat);
      gl.uniform1f(loc.uNight, night);
      gl.uniform1f(loc.uDpr, dpr);
      if (useScissor) {
        gl.enable(gl.SCISSOR_TEST);
        for (let i = 0; i < boxCount; i++) {
          const bo = i * 4;
          gl.scissor(scBoxes[bo], scBoxes[bo + 1], scBoxes[bo + 2] - scBoxes[bo], scBoxes[bo + 3] - scBoxes[bo + 1]);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.disable(gl.SCISSOR_TEST);
      } else {
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      free();
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
    },
  };
}
