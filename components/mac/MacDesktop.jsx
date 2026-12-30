'use client';

import dynamic from 'next/dynamic';
import { loadRetry } from '../loadRetry';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../ThemeProvider';
import { osReduceMotion } from './motionStore';
import { isOsDragging, kickGlass } from './glassStore';
import { getDuoRest, getLaptopRest, setEmbedScreenEl, setScreenPointer, subscribeDuoRest, subscribeLaptopRest } from '../gradient/screenSpot';
import { APPS } from './apps';
import { arrived, loadWindow, PANEL_LOADERS, prefetchAppsIdle, prefetchWindow } from './appLoaders';
import { SITES } from './browserSites.mjs';
import { blurAll, boxIn, layOutAt, openApp, useWindows } from './windowStore';
import { isTouchScreen } from './touch';
import { usePanel } from './panelStore';
import { useRehearsal } from './rehearsal';
import { setLauncher } from './appControls';
import { duoLaunch, isPaired, shownSplit, useSplit } from './splitStore';
import { FoldDivider, HomeBar } from './DuoSplit';
import { getHouseReadiness, subscribeHouseReadiness } from '../scroll/houseReadiness';
import { MM } from './screen';
import MenuBar from './MenuBar';
import Dock from './Dock';
import { fitText, installZoomKeys } from './zoomStore';
import { lightsOff } from './ctfStore';
import { useSystem } from './systemStore';
import { recordClip } from './clipStore';
import { closeSpotlight, installSpotlightKey } from './spotlightStore';
import { deviceShown, installKeyboard, useBarCover, useKeyboardCover } from './keyboard';
import styles from './MacDesktop.module.css';

// Dev-only standalone WebGL canvas & interactive windows loaded only when needed.
const MacStandaloneCanvas = dynamic(loadRetry(() => import('./MacStandaloneCanvas')), { ssr: false });
const Welcome = dynamic(loadRetry(() => import('./Welcome')), { ssr: false });
const LazyWindow = dynamic(loadRetry(loadWindow), { ssr: false });
// Straight away once its code is in (appLoaders.js); chosen once per window.
function Window(props) {
  const [Shell] = useState(() => arrived('window') ?? LazyWindow);
  return <Shell {...props} />;
}

const warmedOrigins = new Set();
let iconsWarmed = false;

/** The dock's band at the foot, in mm, that windows open clear of. */
const DOCK_MM = 19;

/**
 * The screen's box in the viewport: the laptop's 302.3 × 197.9 mm panel,
 * as large as fits, centred; `mm` is CSS px per millimetre.
 */
const shown = w => !w.min && !w.closing;
const contains = (a, b) => a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h;
const overlaps = (a, b) => b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y;

/** (0.6.40) Is `w` wholly behind a window above it? Then it's hidden (kept
 * mounted, so an app's page doesn't reload): the one in front stays on the
 * WebGL glass instead of flipping to CSS, which flashed the bare wallpaper
 * for a frame on every switch between two full-screen apps. */
function coveredBy(windows, w, rectOf) {
  if (!shown(w)) return false;
  const a = rectOf(w);
  return windows.some(v => v !== w && shown(v) && v.z > w.z && contains(rectOf(v), a));
}

/** (0.6.16) Is `w` over another visible window? Its WebGL glass would sit
 * under that window's content, so it draws its glass as CSS instead.
 * Windows wholly covered (hidden) don't count. */
function overAnother(windows, w, rectOf, covered) {
  if (w.min) return false;
  const a = rectOf(w);
  return windows.some(v => v !== w && !v.min && v.z < w.z && !covered.has(v.app) && overlaps(a, rectOf(v)));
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

const onSurfaceDown = e => {
  if (e.target === e.currentTarget) blurAll();
};

const LaptopSurface = memo(function LaptopSurface({ area, rehearse }) {
  const { windows, focus } = useWindows();
  const rectOf = w => boxIn(w, area);
  const covered = new Set(windows.filter(w => coveredBy(windows, w, rectOf)).map(w => w.app));
  return (
    <div className={styles.surface} onPointerDown={onSurfaceDown}>
      {windows.map(w => (
        <Window
          key={w.app}
          win={w}
          focused={focus === w.app}
          area={area}
          covered={covered.has(w.app)}
          over={overAnother(windows, w, rectOf, covered)}
        />
      ))}
      {rehearse && (
        <div data-rehearsal inert aria-hidden="true" className={styles.rehearsal}>
          <Window win={REHEARSED} focused area={area} over={false} />
        </div>
      )}
    </div>
  );
});

const DuoWindows = memo(function DuoWindows({ area, height }) {
  const { windows, focus } = useWindows();
  // (0.6.40) The split's two halves, either side of the divider (on the
  // fold, the screen's middle, until it's dragged), the dock's gap from it
  // and from the screen's edges.
  const { split, pair, at } = useSplit();
  const both = shownSplit(windows, split);
  const fold = Math.round(height * at);
  const slots = useMemo(() => {
    if (!both) return null;
    const x = area.x + area.gap;
    const w = area.w - 2 * area.gap;
    return {
      [both.top]: { x, y: area.y, w, h: fold - area.gap - area.y },
      [both.bottom]: { x, y: fold + area.gap, w, h: height - 2 * area.gap - fold },
    };
  }, [both, area, fold, height]);
  const rectOf = w => slots?.[w.app] ?? boxIn(w, area);
  const covered = new Set(windows.filter(w => coveredBy(windows, w, rectOf)).map(w => w.app));
  return (
    <>
      {windows.map(w => (
        <Window
          key={w.app}
          win={w}
          focused={focus === w.app}
          area={area}
          duo
          slot={slots?.[w.app]}
          covered={covered.has(w.app)}
          over={overAnother(windows, w, rectOf, covered)}
        />
      ))}
      {both && <FoldDivider fold={fold} area={area} height={height} paired={isPaired(pair, both)} />}
      {windows.some(shown) && <HomeBar area={area} height={height} />}
    </>
  );
});

/** An app's opening size, in the px the OS is laid out in. */
const sizeAt = (app, scale) => {
  const { size } = APPS[app];
  return scale === 1 ? size : { ...size, w: Math.round(size.w * scale), h: Math.round(size.h * scale) };
};

const REHEARSED = { app: 'about', x: 0, y: 0, w: 0, h: 0, z: 0, max: true };

const DuoSurface = memo(function DuoSurface({ area, height, rehearse }) {
  const panel = usePanel();
  // (0.6.31) On the Duo, Control Centre and Notification Centre blur the
  // whole app behind them, as a phone's do (MacDesktop.module.css).
  const behind = panel === '@cc' || panel === '@notes' || panel === '@spotlight';
  return (
    <div className={styles.surface} data-behind={behind ? '' : undefined} onPointerDown={onSurfaceDown}>
      <DuoWindows area={area} height={height} />
      {rehearse && (
        <div data-rehearsal inert aria-hidden="true" className={styles.rehearsal}>
          <Window win={REHEARSED} focused area={area} over={false} duo />
        </div>
      )}
    </div>
  );
});

const DesktopDock = memo(function DesktopDock({ onLaunch, duo, foot }) {
  const { windows } = useWindows();
  const hideDock = useSystem('hideDock');
  const autoHide = !duo && (hideDock || windows.some(w => w.max && !w.min));
  return <Dock onLaunch={onLaunch} windows={windows} autoHide={autoHide} side={duo ? 'right' : 'bottom'} foot={foot} />;
});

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
  const box = useScreenBox(embed, duo ? DUO_MM : MM);
  const night = theme === 'night';
  const screenRef = useRef(null);
  useEffect(() => installZoomKeys(!embed), [embed]);
  useEffect(() => installSpotlightKey(!embed), [embed]);
  useEffect(() => installKeyboard(), []);
  // (2026-12-29) What a phone's or an iPad's keyboard covers of the screen
  // (keyboard.js): the windows end above it.
  const cover = useKeyboardCover();
  // (0.6.81) And what the browser's own bar covers, on a phone on its side.
  const barred = useBarCover();
  const foot = embed && !duo ? barred : 0;
  useEffect(() => (embed && !paused ? deviceShown() : undefined), [embed, paused]);
  const tall = box.h - Math.max(cover, foot);
  // Scrolled off the desk: Spotlight shuts, and a copy made in here is kept
  // for its Clipboard.
  useEffect(() => {
    if (paused) closeSpotlight();
  }, [paused]);
  useEffect(() => {
    const el = screenRef.current;
    const onCopy = () => recordClip(window.getSelection()?.toString());
    el?.addEventListener('copy', onCopy);
    return () => el?.removeEventListener('copy', onCopy);
  }, []);
  // (0.6.46) The CTF's last stage: the lights off three times, by any
  // switch (Dark Mode, the Terminal's `lights`, the lamp, the sun).
  const lastTheme = useRef(theme);
  useEffect(() => {
    if (lastTheme.current !== theme && theme === 'night') lightsOff();
    lastTheme.current = theme;
  }, [theme]);

  const bar = MM.bar * box.mm;
  const scale = box.scale ?? 1; // (2026-12-26) DuoScreen.jsx & touch LaptopScreen.jsx
  const touch = isTouchScreen();
  const area = useMemo(
    // (0.6.28) fh: a zoomed window's height, down to the screen's bottom gap,
    // since the dock hides while an app is full screen.
    // (0.6.30) On the Duo the right edge is a column of its own (the clock,
    // the status ring, the dock), so windows fill the screen left of it.
    () =>
      duo
        ? { x: 0, y: bar, w: box.w - DUO_COLUMN_MM * box.mm, h: Math.max(200 * scale, tall - bar - 1.6 * box.mm), fh: Math.max(200 * scale, tall - bar - 1.6 * box.mm), gap: 1.6 * box.mm, snug: cover > 0, scale }
        : { x: 0, y: bar, w: box.w, h: Math.max(200 * scale, Math.min(box.h - foot - DOCK_MM * box.mm, tall - 1.6 * box.mm) - bar), fh: Math.max(200 * scale, tall - bar - 1.6 * box.mm), gap: 1.6 * box.mm, snug: cover > 0, scale },
    [bar, box.w, box.h, box.mm, duo, scale, tall, cover, foot],
  );

  // (0.6.81) Safari before 16.2 has no `color-mix()`, which most of the OS's
  // fills are written with (`?oldcolours=1` tries its stand-in anywhere).
  useEffect(() => {
    if (window.CSS?.supports?.('color', 'color-mix(in srgb, red, blue)') && !/[?&]oldcolours=1/.test(window.location.search)) return undefined;
    let stop = null;
    let gone = false;
    import('./oldColours').then(
      m => {
        if (!gone) stop = m.mixColours(screenRef.current.parentElement);
      },
      () => {}, // the tokens alone, then
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  // (2026-12-29) How large the screen is really shown sets the apps' text
  // size, until the visitor picks one (zoomStore.js). On the Duo and on phones
  // and tablets it's known before it's reached; elsewhere the laptop's is read
  // as an app opens, at rest.
  const known = Boolean(embed) && (duo || touch);
  const fit = useCallback(() => {
    const q = known ? (duo ? getDuoRest() : getLaptopRest()) : null;
    const mm = duo ? DUO_MM.w : MM.w;
    if (q) fitText((Math.hypot(q[2] - q[0], q[3] - q[1]) + Math.hypot(q[4] - q[6], q[5] - q[7])) / 2 / mm);
    else fitText((screenRef.current?.getBoundingClientRect().width ?? 0) / mm);
  }, [duo, known]);
  useEffect(() => {
    if (known) {
      fit();
      return duo ? subscribeDuoRest(fit) : subscribeLaptopRest(fit);
    }
    if (paused) return undefined;
    let timer = 0;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(fit, 500);
    };
    window.addEventListener('resize', later);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', later);
    };
  }, [duo, known, paused, fit]);

  // (0.6.30) On the Duo (DuoScreen.jsx) every app opens full screen, as a
  // phone's do, beside the right column where the dock stands.
  // (0.6.40) There a second app takes the other side of the fold
  // (splitStore.js).
  const launch = useCallback(
    app => {
      fit();
      if (duo) return duoLaunch(app, a => openApp(a, { ...APPS[a].size, max: true }, area));
      return openApp(app, sizeAt(app, scale), area);
    },
    [area, duo, fit, scale],
  );
  useLayoutEffect(() => layOutAt(duo ? 'duo' : 'laptop', scale, area, app => sizeAt(app, scale)), [duo, scale, area]);

  // (0.6.40) Apps opened from inside another (the Terminal's `open`).
  useEffect(() => {
    setLauncher(launch);
    return () => setLauncher(null);
  }, [launch]);

  // Embedded on the 3D laptop: MistCanvas renders the wallpaper & glass
  // directly into laptopShader.js (single WebGL2 context); this tree only
  // provides the transparent interactive OS chrome and registers its container
  // so MistCanvas can measure glass panes (dock, menu hover pills).
  useEffect(() => {
    if (!embed) return undefined;
    setEmbedScreenEl(paused ? null : screenRef.current);
    if (paused) setScreenPointer(0, 0);
    kickGlass();
    return () => {
      setEmbedScreenEl(null);
      setScreenPointer(0, 0);
      kickGlass();
    };
  }, [embed, paused]);

  // Load the Window shell as soon as MacDesktop mounts (it only mounts once
  // the laptop/Duo screen wakes), then warm each app one by one in idle time
  // so phones never wait on the network for a first tap or parse all seven at once.
  useEffect(() => {
    let stop = null;
    let alive = true;
    prefetchWindow()
      .then(() => {
        if (alive) stop = prefetchAppsIdle();
      })
      .catch(() => {});
    return () => {
      alive = false;
      stop?.();
    };
  }, []);

  // In idle time once the OS is up: Control Centre, Notification Centre, Spotlight, and the
  // Browser's favicons so its start page doesn't open on blank tiles.
  useEffect(() => {
    let done = false;
    const warm = () => {
      if (done) return;
      done = true;
      // (0.6.50) Control Centre's chunk (MenuBar loads it lazily), so its
      // first open doesn't wait on the network: the S21's slower switch.
      for (const load of Object.values(PANEL_LOADERS)) load().catch(() => {});
      if (!iconsWarmed) {
        iconsWarmed = true;
        for (const { icon } of SITES) {
          if (!icon) continue;
          const img = new Image();
          img.src = icon;
          img.decode?.().catch(() => {});
        }
      }
    };
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(warm, { timeout: 4000 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(warm, 1500);
    return () => clearTimeout(id);
  }, []);

  // Preconnect to framed project origins only once the OS is actually visible
  // (!paused) and the house isn't actively downloading, avoiding 9 external TLS
  // handshakes while parked at scroll 0.
  useEffect(() => {
    if (paused) return undefined;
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
    return () => offHouse?.();
  }, [paused]);

  // (2026-12-26) What the first taps open, painted once before them (touch devices only).
  const rehearsal = useRehearsal(known && !paused);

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
      style={scale === 1 ? undefined : { '--os-scale': scale }}
    >
      <div
        ref={screenRef}
        data-screen
        data-duo={duo ? '' : undefined}
        data-scaled={scale < 1 ? '' : undefined}
        data-touch={embed && touch ? '' : undefined}
        className={styles.screen}
        style={{ width: box.w, height: box.h, '--mm': `${box.mm}px`, '--bar': `${bar}px`, '--foot': `${foot}px` }}
        onPointerMove={onEmbedMove}
        onPointerLeave={onEmbedLeave}
      >
        {!embed && <MacStandaloneCanvas theme={theme} paused={paused} screenRef={screenRef} />}
        {duo ? <DuoSurface area={area} height={tall} rehearse={rehearsal === 'window'} /> : <LaptopSurface area={area} rehearse={rehearsal === 'window'} />}
        <MenuBar embedded={Boolean(embed)} onLaunch={launch} duo={duo} rehearse={rehearsal} />
        <DesktopDock onLaunch={launch} duo={duo} foot={foot} />
        {!paused && <Welcome duo={duo} onOpenApp={launch} />}
        <div data-dim-veil className={styles.dimVeil} aria-hidden="true" />
      </div>
    </div>
  );
}
