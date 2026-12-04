'use client';

import { useEffect, useRef } from 'react';
import { osReduceMotion } from './motionStore';
import { createWallpaper } from './wallpaperShader';
import { createGlass } from './glassShader';
import { glassPanes, setGlassKick, easeTint, paneRadius } from './glassStore';
import styles from './MacDesktop.module.css';

/**
 * Dev-only standalone WebGL2 wallpaper + Liquid Glass canvas for `/mac`.
 * Split into its own dynamic chunk so production embedded `MacDesktop` never
 * downloads `wallpaperShader.js` or `glassShader.js` a second time.
 */
export default function MacStandaloneCanvas({ theme, paused, screenRef }) {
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
    let wp;
    let glass;
    try {
      wp = createWallpaper(gl);
      glass = createGlass(gl);
    } catch (e) {
      if (Array.isArray(window.__errors)) window.__errors.push(`[mac] ${e.message}`);
      return undefined;
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const frozen = new URLSearchParams(window.location.search).get('freeze') === '1';

    const domTheme = document.documentElement.dataset.theme;
    if (domTheme === 'night' || domTheme === 'day') {
      nightRef.current = domTheme === 'night' ? 1 : 0;
    }

    let dpr = 1;
    let canvasRect = { left: 0, top: 0, width: 1, height: 1 };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      canvasRect = { left: r.left, top: r.top, width: Math.max(1, r.width), height: Math.max(1, r.height) };
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      const k = Math.min(1, 1600 / Math.max(1, canvas.width));
      wp.resize(Math.max(1, Math.round(canvas.width * k)), Math.max(1, Math.round(canvas.height * k)));
    };
    const ro = new ResizeObserver(() => {
      resize();
      kick();
    });

    const ptrTarget = [0, 0];
    const ptr = [0, 0];
    const onPointerMove = e => {
      if (motion.matches || frozen || osReduceMotion()) return;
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
    const layoutBox = el => {
      let x = 0;
      let y = 0;
      let n = el;
      while (n && n !== screenEl) {
        x += n.offsetLeft;
        y += n.offsetTop;
        n = n.offsetParent;
      }
      return n === screenEl ? { left: x, top: y, width: el.offsetWidth, height: el.offsetHeight } : null;
    };
    const list = [];
    const readPanes = (dt, instant, now) => {
      list.length = 0;
      let moving = false;
      for (const pane of glassPanes().values()) {
        const target = pane.on === false ? 0 : 1;
        const a = instant ? 1 : 1 - Math.exp(-dt * 18);
        pane.amt += (target - pane.amt) * a;
        if (Math.abs(target - pane.amt) < 0.002) pane.amt = target;
        else moving = true;
        if (easeTint(pane, dt, instant)) moving = true;
        if (pane.amt <= 0 || !pane.el?.isConnected) continue;
        const r = layoutBox(pane.el);
        if (!r || r.width <= 0) continue;
        const radius = paneRadius(pane, r.width, r.height, now);
        list.push({
          x: r.left * dpr,
          y: r.top * dpr,
          w: r.width * dpr,
          h: r.height * dpr,
          radius: radius * dpr,
          amt: pane.amt,
          shadow: pane.shadow || 0,
          refract: pane.refract ?? 1,
          frost: pane.frost || 0,
          tint: pane.tintNow || 0,
        });
      }
      return moving;
    };

    let raf = 0;
    let night = nightRef.current;
    let last = performance.now();
    let elapsed = 0;
    let rate = 1;
    const frame = now => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const instant = motion.matches || frozen;
      const calm = osReduceMotion();
      const want = instant || calm ? 0 : 1;
      rate = instant ? want : rate + (want - rate) * (1 - Math.exp(-dt * 2.4));
      if (Math.abs(want - rate) < 0.001) rate = want;
      elapsed += dt * rate;
      if (calm) ptrTarget[0] = ptrTarget[1] = 0;
      const themeAlpha = instant ? 1 : 1 - Math.exp(-dt * 3.5);
      night += (nightRef.current - night) * themeAlpha;
      if (Math.abs(nightRef.current - night) < 1e-4) night = nightRef.current;
      const ptrAlpha = instant ? 1 : 1 - Math.exp(-dt * 3.2);
      ptr[0] += (ptrTarget[0] - ptr[0]) * ptrAlpha;
      ptr[1] += (ptrTarget[1] - ptr[1]) * ptrAlpha;
      if (Math.abs(ptrTarget[0] - ptr[0]) < 1e-4) ptr[0] = ptrTarget[0];
      if (Math.abs(ptrTarget[1] - ptr[1]) < 1e-4) ptr[1] = ptrTarget[1];

      // Read layout boxes BEFORE mutating --os-n so theme transitions don't force sync reflow.
      const fading = readPanes(dt, instant, now);
      const root = screenRef.current?.parentElement;
      const n = Math.round(night * 1000) / 1000;
      if (root && root.__osN !== n) {
        root.__osN = n;
        root.style.setProperty('--os-n', n);
      }

      if (list.length > 0) {
        wp.draw(elapsed, night, glass.target(canvas.width, canvas.height), canvas.width, canvas.height, ptr);
        glass.draw(list, night, dpr);
      } else {
        wp.draw(elapsed, night, null, canvas.width, canvas.height, ptr);
      }
      const needMore = rate > 0 || fading || night !== nightRef.current || ptr[0] !== ptrTarget[0] || ptr[1] !== ptrTarget[1];
      if (needMore && !pausedRef.current) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    redrawRef.current = kick;
    setGlassKick(kick);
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
}
