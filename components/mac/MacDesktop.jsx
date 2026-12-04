'use client';

import { osReduceMotion } from './motionStore';
import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../ThemeProvider';
import { createWallpaper } from './wallpaperShader';
import { createGlass } from './glassShader';
import { glassPanes, kickGlass, setGlassKick, easeTint } from './glassStore';
import { setEmbedScreenEl, setScreenPointer } from '../gradient/screenSpot';
import { APPS } from './apps';
import { blurAll, openApp, useWindows } from './windowStore';
import { MM } from './screen';
import MenuBar from './MenuBar';
import Dock from './Dock';
import Window from './Window';
import styles from './MacDesktop.module.css';

/** The dock's band at the foot, in mm, that windows open clear of. */
const DOCK_MM = 19;

/**
 * The screen's box in the viewport: the laptop's 302.3 × 197.9 mm panel,
 * as large as fits, centred; `mm` is CSS px per millimetre.
 */
function useScreenBox(fixed) {
  const [box, setBox] = useState(fixed ?? { w: 1440, h: 943, mm: 1440 / MM.w });
  useEffect(() => {
    if (fixed) return undefined;
    const read = () => {
      const s = Math.min(window.innerWidth / MM.w, window.innerHeight / MM.h);
      setBox({ w: MM.w * s, h: MM.h * s, mm: s });
    };
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, [fixed]);
  return fixed ?? box;
}

/**
 * (0.6, dev only) The laptop's OS full screen, for trying it out at /mac:
 * the live wallpaper (0.6.0), and from 0.6.1 the menu bar, the Dynamic
 * Island, the dock and the window manager on top of it, all drawn to the
 * desk laptop's own screen (`screen.js`), with real glass (`glassShader.js`).
 *
 * `embed` ({ w, h, mm }) runs it at a fixed size for the real site, where
 * LaptopScreen.jsx pins it onto the desk laptop's screen; `paused` stops
 * its frames while that screen is out of view.
 */
export default function MacDesktop({ embed = null, paused = false }) {
  const { theme } = useTheme();
  const { windows, focus } = useWindows();
  const box = useScreenBox(embed);
  const pausedRef = useRef(paused);
  const night = theme === 'night';
  const canvasRef = useRef(null);
  const screenRef = useRef(null);
  const nightRef = useRef(theme === 'night' ? 1 : 0);
  const redrawRef = useRef(null);

  const bar = MM.bar * box.mm;
  const area = { x: 0, y: bar, w: box.w, h: Math.max(200, box.h - bar - DOCK_MM * box.mm), gap: 1.6 * box.mm };

  useEffect(() => {
    nightRef.current = theme === 'night' ? 1 : 0;
    redrawRef.current?.();
  }, [theme]);

  // Laid on the laptop (`embed`): no frames while the screen's out of view.
  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) redrawRef.current?.();
  }, [paused]);

  const launch = app => {
    return openApp(app, APPS[app].size, area);
  };

  // Embedded on the 3D laptop: MistCanvas renders the wallpaper & glass
  // directly into laptopShader.js (single WebGL2 context); this tree only
  // provides the transparent interactive OS chrome and registers its container
  // so MistCanvas can measure glass panes (dock, menu hover pills).
  useEffect(() => {
    if (!embed) return undefined;
    setEmbedScreenEl(screenRef.current);
    kickGlass();
    return () => {
      setEmbedScreenEl(null);
      setScreenPointer(0, 0);
      kickGlass();
    };
  }, [embed]);

  useEffect(() => {
    if (embed) return undefined;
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
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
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
      const r = canvas.getBoundingClientRect();
      ptrTarget[0] = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      ptrTarget[1] = Math.max(-1, Math.min(1, 1 - ((e.clientY - r.top) / r.height) * 2));
    };
    const onPointerLeave = () => {
      ptrTarget[0] = 0;
      ptrTarget[1] = 0;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    // The panes' boxes, read off the DOM each frame (they move: the dock
    // magnifies, pills fade), in device px from the canvas's top-left. From
    // layout offsets, not getBoundingClientRect: on the laptop the whole OS
    // sits under a matrix3d, which the boxes must ignore.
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
    const readPanes = (dt, instant) => {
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
        // The radius is the element's own (CSS is the one source of the curves).
        const css = parseFloat(getComputedStyle(pane.el).borderTopLeftRadius) || 0;
        const radius = Math.min(css, r.width / 2, r.height / 2);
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
    let rate = 1; // the wallpaper's clock: eases to 0 under the OS's Reduce Motion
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
      // (0.6.5) The OS's colours at the wallpaper's pace (--os-n).
      const root = screenRef.current?.parentElement;
      const n = Math.round(night * 1000) / 1000;
      if (root && root.__osN !== n) {
        root.__osN = n;
        root.style.setProperty('--os-n', n);
      }
      const ptrAlpha = instant ? 1 : 1 - Math.exp(-dt * 3.2);
      ptr[0] += (ptrTarget[0] - ptr[0]) * ptrAlpha;
      ptr[1] += (ptrTarget[1] - ptr[1]) * ptrAlpha;

      const fading = readPanes(dt, instant);
      wp.draw(elapsed, night, glass.target(canvas.width, canvas.height), canvas.width, canvas.height, ptr);
      glass.draw(list, night, dpr);
      // Frozen: draw only on demand, until a pane's fade settles.
      if ((!frozen || fading) && !pausedRef.current) raf = requestAnimationFrame(frame);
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
  }, [embed]);

  const onEmbedMove = embed
    ? e => {
        const r = screenRef.current?.getBoundingClientRect();
        if (!r || !r.width || !r.height) return;
        const px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
        const py = Math.max(-1, Math.min(1, 1 - ((e.clientY - r.top) / r.height) * 2));
        setScreenPointer(px, py);
      }
    : undefined;
  const onEmbedLeave = embed ? () => setScreenPointer(0, 0) : undefined;

  return (
    <div
      className={embed ? styles.embedded : styles.desktop}
      data-tone={night ? 'night' : 'day'}
      data-embed-screen={embed ? '' : undefined}
    >
      <div
        ref={screenRef}
        data-screen
        className={styles.screen}
        style={{ width: box.w, height: box.h, '--mm': `${box.mm}px`, '--bar': `${bar}px` }}
        onPointerMove={onEmbedMove}
        onPointerLeave={onEmbedLeave}
      >
        {!embed && <canvas ref={canvasRef} className={styles.wallpaper} aria-hidden="true" />}
        <div
          className={styles.surface}
          onPointerDown={e => {
            if (e.target === e.currentTarget) blurAll();
          }}
        >
          {windows.map(w => (
            <Window key={w.app} win={w} focused={focus === w.app} area={area} />
          ))}
        </div>
        <MenuBar embedded={Boolean(embed)} onLaunch={launch} />
        <Dock onLaunch={launch} windows={windows} />
      </div>
    </div>
  );
}
