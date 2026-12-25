'use client';

import { memo, useEffect, useRef } from 'react';
import { osReduceMotion, wallpaperCalm } from './motionStore';
import { createWallpaper } from './wallpaperShader';
import { createGlass } from './glassShader';
import { cacheUniforms } from '../gradient/gl/uniformCache';
import { glassPanes, setGlassKick, easeTint, paneRadius, glassLive, beginLayoutReads, layoutBoxIn, endLayoutReads, isOsDragging } from './glassStore';
import styles from './MacDesktop.module.css';

const SCREEN_REST_HZ = 10;

/**
 * Dev-only standalone WebGL2 wallpaper + Liquid Glass canvas for `/mac`.
 * Split into its own dynamic chunk so production embedded `MacDesktop` never
 * downloads `wallpaperShader.js` or `glassShader.js` a second time.
 */
export default memo(function MacStandaloneCanvas({ theme, paused, screenRef }) {
  const canvasRef = useRef(null);
  const nightRef = useRef(theme === 'night' ? 1 : 0);
  const pausedRef = useRef(paused);
  const redrawRef = useRef(null);

  useEffect(() => {
    nightRef.current = theme === 'night' ? 1 : 0;
    redrawRef.current?.();
  }, [theme]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) redrawRef.current?.();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false });
    if (!gl) return undefined;
    const params = new URLSearchParams(window.location.search);
    if (params.get('ucache') !== '0') cacheUniforms(gl);
    const invalidateParam = params.get('invalidate');
    let noInvalidate = invalidateParam === '0';
    if (invalidateParam !== '0' && invalidateParam !== '1') {
      const dbgGpu = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuName = String(dbgGpu ? gl.getParameter(dbgGpu.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      if (/Apple/i.test(gpuName)) noInvalidate = true;
    }

    let wp;
    let glass;
    try {
      wp = createWallpaper(gl, !noInvalidate);
      glass = createGlass(gl, !noInvalidate);
    } catch (e) {
      if (Array.isArray(window.__errors)) window.__errors.push(`[mac] ${e.message}`);
      return undefined;
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const frozen = params.get('freeze') === '1';
    const noRestThrottle = params.get('restthrottle') === '0';

    const domTheme = document.documentElement.dataset.theme;
    if (domTheme === 'night' || domTheme === 'day') {
      nightRef.current = domTheme === 'night' ? 1 : 0;
    }

    let dpr = 1;
    let canvasRect = { left: 0, top: 0, width: 1, height: 1 };
    let glassDirty = true;
    let glassLiveDirty = false;
    let fading = false;
    let drawnOnce = false;
    const lastDraw = { night: NaN, w: 0, h: 0, glass: false, n: -1, panes: new Float64Array(24 * 11) };
    const wpLast = { t: NaN, night: NaN, px: NaN, py: NaN, w: 0, h: 0, inGlass: false };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      canvasRect = { left: r.left, top: r.top, width: Math.max(1, r.width), height: Math.max(1, r.height) };
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      const k = Math.min(1, 1600 / Math.max(1, canvas.width));
      wp.resize(Math.max(1, Math.round(canvas.width * k)), Math.max(1, Math.round(canvas.height * k)));
      glassDirty = true;
      drawnOnce = false;
      wpLast.w = 0;
      lastDraw.w = 0;
    };
    const ro = new ResizeObserver(() => {
      resize();
      kick();
    });

    const ptrTarget = [0, 0];
    const ptr = [0, 0];
    const onPointerMove = e => {
      if (motion.matches || frozen || osReduceMotion() || isOsDragging()) return;
      ptrTarget[0] = Math.max(-1, Math.min(1, ((e.clientX - canvasRect.left) / canvasRect.width) * 2 - 1));
      ptrTarget[1] = Math.max(-1, Math.min(1, 1 - ((e.clientY - canvasRect.top) / canvasRect.height) * 2));
      kick();
    };
    const onPointerLeave = () => {
      ptrTarget[0] = 0;
      ptrTarget[1] = 0;
      kick();
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const screenEl = canvas.parentElement;
    const panePool = Array.from({ length: 24 }, () => ({ x: 0, y: 0, w: 0, h: 0, radius: 0, amt: 0, shadow: 0, refract: 1, frost: 0, tint: 0, body: 0 }));
    const paneKey = { el: null, dpr: 0, w: 0, h: 0 };
    const list = [];

    const readPanes = (dt, instant, now) => {
      let moving = glassLive(performance.now());
      const sameKey = screenEl === paneKey.el && dpr === paneKey.dpr && canvas.width === paneKey.w && canvas.height === paneKey.h;
      const sameScreen = !glassDirty && !glassLiveDirty && !fading && !moving && sameKey;
      paneKey.el = screenEl;
      paneKey.dpr = dpr;
      paneKey.w = canvas.width;
      paneKey.h = canvas.height;
      if (!sameScreen) {
        list.length = 0;
        let usedFast = false;
        if (!glassDirty && !fading && !moving && sameKey && glassLiveDirty) {
          usedFast = true;
          for (const pane of glassPanes().values()) {
            if (!pane.el?.isConnected || pane.amt <= 0.001) continue;
            const base = pane.liveBox || pane.box;
            if (!base || base.width <= 0) {
              usedFast = false;
              list.length = 0;
              break;
            }
            const lx = pane.liveBox ? base.left : base.left + (pane.dragDx || 0);
            const ly = pane.liveBox ? base.top : base.top + (pane.dragDy || 0);
            const radius = paneRadius(pane, base.width, base.height, now);
            if (list.length < 24) {
              const slot = panePool[list.length];
              slot.x = lx * dpr;
              slot.y = ly * dpr;
              slot.w = base.width * dpr;
              slot.h = base.height * dpr;
              slot.radius = radius * dpr;
              slot.amt = pane.amt;
              slot.shadow = pane.shadow || 0;
              slot.refract = pane.refract ?? 1;
              slot.frost = pane.frost || 0;
              slot.tint = pane.tintNow || 0;
              slot.body = pane.body || 0;
              list.push(slot);
            }
          }
        }
        if (!usedFast) {
          const reads = beginLayoutReads(screenEl);
          for (const pane of glassPanes().values()) {
            if (!pane.el?.isConnected) continue;
            const target = pane.on === false ? 0 : 1;
            const a = instant ? 1 : 1 - Math.exp(-dt * 18);
            pane.amt += (target - pane.amt) * a;
            if (Math.abs(target - pane.amt) < 0.002) pane.amt = target;
            else moving = true;
            if (easeTint(pane, dt, instant)) moving = true;
            if (pane.amt <= 0.001) continue;
            const r = layoutBoxIn(pane.el, reads);
            if (!r || r.width <= 0) continue;
            pane.box = pane.liveBox
              ? pane.box || r
              : { left: r.left - (pane.dragDx || 0), top: r.top - (pane.dragDy || 0), width: r.width, height: r.height };
            const radius = paneRadius(pane, r.width, r.height, now);
            if (list.length < 24) {
              const slot = panePool[list.length];
              slot.x = r.left * dpr;
              slot.y = r.top * dpr;
              slot.w = r.width * dpr;
              slot.h = r.height * dpr;
              slot.radius = radius * dpr;
              slot.amt = pane.amt;
              slot.shadow = pane.shadow || 0;
              slot.refract = pane.refract ?? 1;
              slot.frost = pane.frost || 0;
              slot.tint = pane.tintNow || 0;
              slot.body = pane.body || 0;
              list.push(slot);
            }
          }
          endLayoutReads(reads);
        }
      }
      fading = moving;
      glassDirty = false;
      glassLiveDirty = false;
      return moving;
    };

    let raf = 0;
    let night = nightRef.current;
    let last = performance.now();
    let elapsed = 0;
    let pendingDt = 0;
    let wpDrawnAt = 0;
    let rate = 1;
    const frame = now => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const instant = motion.matches || frozen;
      const calm = wallpaperCalm();
      const want = instant || calm ? 0 : 1;
      rate = instant ? want : rate + (want - rate) * (1 - Math.exp(-dt * 2.4));
      if (Math.abs(want - rate) < 0.001) rate = want;
      if (calm) ptrTarget[0] = ptrTarget[1] = 0;
      const themeAlpha = instant ? 1 : 1 - Math.exp(-dt * 3.5);
      night += (nightRef.current - night) * themeAlpha;
      if (Math.abs(nightRef.current - night) < 1e-4) night = nightRef.current;
      const draggingOs = isOsDragging();
      const tx = draggingOs ? ptr[0] : ptrTarget[0];
      const ty = draggingOs ? ptr[1] : ptrTarget[1];
      const ptrAlpha = instant ? 1 : 1 - Math.exp(-dt * 3.2);
      ptr[0] += (tx - ptr[0]) * ptrAlpha;
      ptr[1] += (ty - ptr[1]) * ptrAlpha;
      if (Math.abs(tx - ptr[0]) < 1e-4) ptr[0] = tx;
      if (Math.abs(ty - ptr[1]) < 1e-4) ptr[1] = ty;
      const ptrStill = ptr[0] === tx && ptr[1] === ty;

      // Read layout boxes BEFORE mutating --os-n so theme transitions don't force sync reflow.
      const paneMoving = readPanes(dt, instant, now);
      const root = screenRef.current?.parentElement;
      const n = Math.round(night * 1000) / 1000;
      if (root && root.__osN !== n) {
        root.__osN = n;
        root.style.setProperty('--os-n', n);
      }

      const nPanes = list.length;
      const useGlass = nPanes > 0;
      let panesSame = lastDraw.glass === useGlass && lastDraw.n === nPanes;
      for (let i = 0; i < nPanes; i++) {
        const q = list[i];
        const o = i * 11;
        if (
          lastDraw.panes[o] !== q.x || lastDraw.panes[o + 1] !== q.y || lastDraw.panes[o + 2] !== q.w || lastDraw.panes[o + 3] !== q.h ||
          lastDraw.panes[o + 4] !== q.radius || lastDraw.panes[o + 5] !== q.amt || lastDraw.panes[o + 6] !== q.shadow ||
          lastDraw.panes[o + 7] !== q.refract || lastDraw.panes[o + 8] !== q.frost || lastDraw.panes[o + 9] !== q.tint ||
          lastDraw.panes[o + 10] !== q.body
        ) {
          panesSame = false;
          lastDraw.panes[o] = q.x; lastDraw.panes[o + 1] = q.y; lastDraw.panes[o + 2] = q.w; lastDraw.panes[o + 3] = q.h;
          lastDraw.panes[o + 4] = q.radius; lastDraw.panes[o + 5] = q.amt; lastDraw.panes[o + 6] = q.shadow;
          lastDraw.panes[o + 7] = q.refract; lastDraw.panes[o + 8] = q.frost; lastDraw.panes[o + 9] = q.tint;
          lastDraw.panes[o + 10] = q.body;
        }
      }

      const wpEnvChanged = !drawnOnce || wpLast.night !== night || wpLast.px !== ptr[0] || wpLast.py !== ptr[1] || wpLast.w !== canvas.width || wpLast.h !== canvas.height || wpLast.inGlass !== useGlass;
      const paceWp = !noRestThrottle && !frozen && ptrStill && rate === 1;
      const wpDue = wpEnvChanged || !paceWp || (now - wpDrawnAt >= 1000 / SCREEN_REST_HZ);
      pendingDt += dt * rate;
      if (wpDue && pendingDt > 0) {
        elapsed += pendingDt;
        pendingDt = 0;
      }
      const wpNeedsDraw = wpEnvChanged || (wpDue && wpLast.t !== elapsed);
      const glassNeedsDraw = !panesSame || !drawnOnce || lastDraw.night !== night || lastDraw.w !== canvas.width || lastDraw.h !== canvas.height;

      if (wpNeedsDraw || glassNeedsDraw) {
        lastDraw.night = night;
        lastDraw.w = canvas.width;
        lastDraw.h = canvas.height;
        lastDraw.glass = useGlass;
        lastDraw.n = nPanes;
        if (wpNeedsDraw) {
          wpDrawnAt = now;
          wpLast.t = elapsed;
          wpLast.night = night;
          wpLast.px = ptr[0];
          wpLast.py = ptr[1];
          wpLast.w = canvas.width;
          wpLast.h = canvas.height;
          wpLast.inGlass = useGlass;
        }
        if (useGlass) {
          if (wpNeedsDraw) {
            wp.draw(elapsed, night, glass.target(canvas.width, canvas.height), canvas.width, canvas.height, ptr);
          }
          glass.draw(list, night, dpr, null, wpNeedsDraw);
        } else {
          wp.draw(elapsed, night, null, canvas.width, canvas.height, ptr);
        }
        drawnOnce = true;
      }

      const needMore = rate > 0 || paneMoving || night !== nightRef.current || !ptrStill;
      if (needMore && !pausedRef.current) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    redrawRef.current = kick;
    setGlassKick(liveOnly => {
      if (liveOnly) glassLiveDirty = true;
      else glassDirty = true;
      kick();
    });
    resize();
    ro.observe(canvas);
    kick();

    const onVis = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!document.hidden && !pausedRef.current) kick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      redrawRef.current = null;
      setGlassKick(null);
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVis);
      glass.dispose();
      wp.dispose();
    };
  }, [screenRef]);

  return <canvas ref={canvasRef} className={styles.wallpaper} aria-hidden="true" />;
});
