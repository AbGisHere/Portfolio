'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from '../ThemeProvider';
import { createWallpaper } from './wallpaperShader';
import styles from './MacDesktop.module.css';

/**
 * (0.6, dev only) The laptop's OS full screen, for trying it out at /mac.
 * For now just the live wallpaper; the OS grows on top of it.
 */
export default function MacDesktop() {
  const { theme, toggle } = useTheme();
  const canvasRef = useRef(null);
  const nightRef = useRef(theme === 'night' ? 1 : 0);
  const redrawRef = useRef(null);

  useEffect(() => {
    nightRef.current = theme === 'night' ? 1 : 0;
    redrawRef.current?.();
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false });
    if (!gl) return undefined;
    let wp;
    try {
      wp = createWallpaper(gl);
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

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      const k = Math.min(1, 1600 / Math.max(1, canvas.width));
      wp.resize(Math.max(1, Math.round(canvas.width * k)), Math.max(1, Math.round(canvas.height * k)));
    };
    resize();
    window.addEventListener('resize', resize);

    const ptrTarget = [0, 0];
    const ptr = [0, 0];
    const onPointerMove = e => {
      if (motion.matches || frozen) return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      ptrTarget[0] = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
      ptrTarget[1] = Math.max(-1, Math.min(1, 1 - (e.clientY / h) * 2));
    };
    const onPointerLeave = () => {
      ptrTarget[0] = 0;
      ptrTarget[1] = 0;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    let raf = 0;
    let night = nightRef.current;
    let last = performance.now();
    let elapsed = 0;
    const frame = now => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!motion.matches && !frozen) elapsed += dt;
      const instant = motion.matches || frozen;
      const themeAlpha = instant ? 1 : 1 - Math.exp(-dt * 3.5);
      night += (nightRef.current - night) * themeAlpha;
      const ptrAlpha = instant ? 1 : 1 - Math.exp(-dt * 3.2);
      ptr[0] += (ptrTarget[0] - ptr[0]) * ptrAlpha;
      ptr[1] += (ptrTarget[1] - ptr[1]) * ptrAlpha;

      wp.draw(elapsed, night, null, canvas.width, canvas.height, ptr);
      if (!frozen) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    redrawRef.current = kick;
    kick();

    const onVis = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!document.hidden && !frozen) kick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      redrawRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVis);
      wp.dispose();
    };
  }, []);

  return (
    <div className={styles.desktop}>
      <canvas ref={canvasRef} className={styles.wallpaper} aria-hidden="true" />
      <button type="button" className={styles.theme} onClick={toggle}>
        {theme === 'night' ? 'Day' : 'Night'}
      </button>
    </div>
  );
}
