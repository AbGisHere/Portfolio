'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../ThemeProvider';
import { osReduceMotion } from './motionStore';
import { isOsDragging, kickGlass } from './glassStore';
import { setEmbedScreenEl, setScreenPointer } from '../gradient/screenSpot';
import { APPS } from './apps';
import { SITES } from './browserSites.mjs';
import { blurAll, boxIn, openApp, useWindows } from './windowStore';
import { usePanel } from './panelStore';
import { getHouseReadiness, subscribeHouseReadiness } from '../scroll/houseReadiness';
import { MM } from './screen';
import MenuBar from './MenuBar';
import Dock from './Dock';
import styles from './MacDesktop.module.css';

// Dev-only standalone WebGL canvas & interactive windows loaded only when needed.
const MacStandaloneCanvas = dynamic(() => import('./MacStandaloneCanvas'), { ssr: false });
const loadWindow = () => import('./Window');
const Window = dynamic(loadWindow, { ssr: false });

const warmedOrigins = new Set();
let iconsWarmed = false;

/** The dock's band at the foot, in mm, that windows open clear of. */
const DOCK_MM = 19;

/**
 * The screen's box in the viewport: the laptop's 302.3 × 197.9 mm panel,
 * as large as fits, centred; `mm` is CSS px per millimetre.
 */
/** (0.6.16) A window's box: zoomed, the desktop inset by the dock's gap (as Window.jsx). */
const boxOf = boxIn;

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

/** (0.6.30) The Duo's inner screen in mm (tabletShape.js's TABLET.screen). */
const DUO_MM = { w: 111, h: 157.9 };
/** The Duo's right column: the dock's 14.4 mm, 1.6 mm in from the edge, a 1.6 mm gap. */
const DUO_COLUMN_MM = 17.6;

function useScreenBox(fixed, size = MM) {
  const [box, setBox] = useState(fixed ?? { w: 1440, h: (1440 * size.h) / size.w, mm: 1440 / size.w });
  useEffect(() => {
    if (fixed) return undefined;
    const read = () => {
      const s = Math.min(window.innerWidth / size.w, window.innerHeight / size.h);
      setBox({ w: size.w * s, h: size.h * s, mm: s });
    };
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, [fixed, size]);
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
export default function MacDesktop({ embed = null, paused = false, duo = false }) {
  const { theme } = useTheme();
  const { windows, focus } = useWindows();
  const box = useScreenBox(embed, duo ? DUO_MM : MM);
  const panel = usePanel();
  // (0.6.31) On the Duo, Control Centre and Notification Centre blur the
  // whole app behind them, as a phone's do (MacDesktop.module.css).
  const behind = duo && (panel === '@cc' || panel === '@notes');
  const night = theme === 'night';
  const screenRef = useRef(null);

  const bar = MM.bar * box.mm;
  const area = useMemo(
    // (0.6.28) fh: a zoomed window's height, down to the screen's bottom gap,
    // since the dock hides while an app is full screen.
    // (0.6.30) On the Duo the right edge is a column of its own (the clock,
    // the status ring, the dock), so windows fill the screen left of it.
    () =>
      duo
        ? { x: 0, y: bar, w: box.w - DUO_COLUMN_MM * box.mm, h: Math.max(200, box.h - bar - 1.6 * box.mm), fh: Math.max(200, box.h - bar - 1.6 * box.mm), gap: 1.6 * box.mm }
        : { x: 0, y: bar, w: box.w, h: Math.max(200, box.h - bar - DOCK_MM * box.mm), fh: Math.max(200, box.h - bar - 1.6 * box.mm), gap: 1.6 * box.mm },
    [bar, box.w, box.h, box.mm, duo],
  );

  // (0.6.30) On the Duo (DuoScreen.jsx) every app opens full screen, as a
  // phone's do, beside the right column where the dock stands.
  const launch = useCallback(app => openApp(app, duo ? { ...APPS[app].size, max: true } : APPS[app].size, area), [area, duo]);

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

  // Load the Window chunk as soon as MacDesktop mounts (it only mounts once
  // the laptop/Duo screen wakes), so tapping any dock icon opens the window
  // immediately instead of waiting behind requestIdleCallback on slow phones.
  useEffect(() => {
    loadWindow().catch(() => {});
  }, []);

  // In idle time once the OS is up: the Browser's favicons, fetched and
  // decoded, so its start page doesn't open on blank tiles; and deduplicated
  // preconnects to each framed project once the house isn't actively downloading.
  useEffect(() => {
    let done = false;
    let offHouse = null;
    const preconnectSites = () => {
      for (const { url, frame } of SITES) {
        if (!url || !frame) continue;
        const origin = new URL(url).origin;
        if (warmedOrigins.has(origin)) continue;
        warmedOrigins.add(origin);
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = origin;
        document.head.appendChild(link);
      }
    };
    const warm = () => {
      if (done) return;
      done = true;
      if (!iconsWarmed) {
        iconsWarmed = true;
        for (const { icon } of SITES) {
          if (!icon) continue;
          const img = new Image();
          img.src = icon;
          img.decode?.().catch(() => {});
        }
      }
      const st = getHouseReadiness();
      if (st === 'loading' || st === 'mesh-ready') {
        offHouse = subscribeHouseReadiness(next => {
          if (next === 'ready' || next === 'failed') {
            offHouse?.();
            offHouse = null;
            preconnectSites();
          }
        });
      } else {
        preconnectSites();
      }
    };
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(warm, { timeout: 4000 });
      return () => {
        cancelIdleCallback(id);
        offHouse?.();
      };
    }
    const id = setTimeout(warm, 1500);
    return () => {
      clearTimeout(id);
      offHouse?.();
    };
  }, []);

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
            if (osReduceMotion() || isOsDragging()) return;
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
        data-duo={duo ? '' : undefined}
        className={styles.screen}
        style={{ width: box.w, height: box.h, '--mm': `${box.mm}px`, '--bar': `${bar}px` }}
        onPointerMove={onEmbedMove}
        onPointerLeave={onEmbedLeave}
      >
        {!embed && <MacStandaloneCanvas theme={theme} paused={paused} screenRef={screenRef} />}
        <div
          className={styles.surface}
          data-behind={behind ? '' : undefined}
          onPointerDown={e => {
            if (e.target === e.currentTarget) blurAll();
          }}
        >
          {windows.map(w => (
            <Window key={w.app} win={w} focused={focus === w.app} area={area} over={overAnother(windows, w, area)} />
          ))}
        </div>
        <MenuBar embedded={Boolean(embed)} onLaunch={launch} duo={duo} />
        <Dock onLaunch={launch} windows={windows} autoHide={!duo && windows.some(w => w.max && !w.min)} side={duo ? 'right' : 'bottom'} />
        <div data-dim-veil className={styles.dimVeil} aria-hidden="true" />
      </div>
    </div>
  );
}
