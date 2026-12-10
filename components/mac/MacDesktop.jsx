'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../ThemeProvider';
import { osReduceMotion } from './motionStore';
import { kickGlass } from './glassStore';
import { setEmbedScreenEl, setScreenPointer } from '../gradient/screenSpot';
import { APPS } from './apps';
import { blurAll, openApp, useWindows } from './windowStore';
import { MM } from './screen';
import MenuBar from './MenuBar';
import Dock from './Dock';
import styles from './MacDesktop.module.css';

// Dev-only standalone WebGL canvas & interactive windows loaded only when needed.
const MacStandaloneCanvas = dynamic(() => import('./MacStandaloneCanvas'), { ssr: false });
const Window = dynamic(() => import('./Window'), { ssr: false });

/** The dock's band at the foot, in mm, that windows open clear of. */
const DOCK_MM = 19;

/**
 * The screen's box in the viewport: the laptop's 302.3 × 197.9 mm panel,
 * as large as fits, centred; `mm` is CSS px per millimetre.
 */
/** (0.6.16) A window's box: zoomed, the desktop inset by the dock's gap (as Window.jsx). */
const boxOf = (w, area) => (w.max ? { x: area.x + area.gap, y: area.y, w: area.w - 2 * area.gap, h: area.fh } : w);

/** (0.6.16) Is `w` over another visible window? Its WebGL glass would sit
 * under that window's content, so it draws its glass as CSS instead. */
function overAnother(windows, w, area) {
  if (w.min) return false;
  const a = boxOf(w, area);
  return windows.some(v => {
    if (v === w || v.min || v.z >= w.z) return false;
    const b = boxOf(v, area);
    return b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y;
  });
}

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
  const night = theme === 'night';
  const screenRef = useRef(null);

  const bar = MM.bar * box.mm;
  const area = useMemo(
    // (0.6.28) fh: a zoomed window's height, down to the screen's bottom gap,
    // since the dock hides while an app is full screen.
    () => ({ x: 0, y: bar, w: box.w, h: Math.max(200, box.h - bar - DOCK_MM * box.mm), fh: Math.max(200, box.h - bar - 1.6 * box.mm), gap: 1.6 * box.mm }),
    [bar, box.w, box.h, box.mm],
  );

  const launch = useCallback(app => openApp(app, APPS[app].size, area), [area]);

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

  const screenRectRef = useRef(null);
  useEffect(() => {
    if (!embed) return undefined;
    const clear = () => { screenRectRef.current = null; };
    window.addEventListener('resize', clear, { passive: true });
    window.addEventListener('scroll', clear, { passive: true });
    return () => {
      window.removeEventListener('resize', clear);
      window.removeEventListener('scroll', clear);
    };
  }, [embed]);

  const onEmbedMove = useMemo(
    () =>
      embed
        ? e => {
            if (osReduceMotion()) return;
            const r = screenRectRef.current || (screenRectRef.current = screenRef.current?.getBoundingClientRect() ?? null);
            if (!r || !r.width || !r.height) return;
            const px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
            const py = Math.max(-1, Math.min(1, 1 - ((e.clientY - r.top) / r.height) * 2));
            setScreenPointer(px, py);
          }
        : undefined,
    [embed],
  );
  const onEmbedLeave = useMemo(
    () => (embed ? () => { screenRectRef.current = null; setScreenPointer(0, 0); } : undefined),
    [embed],
  );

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
        {!embed && <MacStandaloneCanvas theme={theme} paused={paused} screenRef={screenRef} />}
        <div
          className={styles.surface}
          onPointerDown={e => {
            if (e.target === e.currentTarget) blurAll();
          }}
        >
          {windows.map(w => (
            <Window key={w.app} win={w} focused={focus === w.app} area={area} over={overAnother(windows, w, area)} />
          ))}
        </div>
        <MenuBar embedded={Boolean(embed)} onLaunch={launch} />
        <Dock onLaunch={launch} windows={windows} autoHide={windows.some(w => w.max && !w.min)} />
      </div>
    </div>
  );
}
