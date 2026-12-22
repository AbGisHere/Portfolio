'use client';

import dynamic from 'next/dynamic';
import { loadRetry } from '../loadRetry';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { APPS, DESKTOP_MENUS } from './apps';
import { closeApp, focusApp, minimiseApp, toggleZoom, useWindows } from './windowStore';
import { useGlass } from './glassStore';
import { getControls } from './appControls';
import { OWN_MENUS } from './appMenus';
import { batteryStage, useCtf } from './ctfStore';
import { zoomItems } from './zoomStore';
import { setOsReduceMotion } from './motionStore';
import { DUO_MORPH_MS, setPanel } from './panelStore';
import DynamicIsland from './DynamicIsland';
import { islandLive } from './islandStore';
import styles from './MenuBar.module.css';

const DUO_INLINE = 3;

const Notifications = dynamic(loadRetry(() => import('./Notifications')), { ssr: false });
const ControlCentre = dynamic(loadRetry(() => import('./ControlCentre')), { ssr: false });

/**
 * (0.6.1) The menu bar: no bar at all (the owner's call), just the front
 * app's name and menus on the wallpaper, the Dynamic Island in the middle,
 * the clock on the right (no day/night switch: the owner's call; the OS
 * follows the site's theme). Hovering or opening a
 * title lifts a pill of clear glass under it, the dock's and the
 * notifications' (`glassShader.js`; 0.6.2, was frosted and matte).
 */

const fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
// (0.6.30) The time as the visitor's own device writes it: 12- or 24-hour
// from their locale's settings (no locale given, so the browser's, which
// follows the system's). Made on first use, in the browser, never on the
// server, whose locale isn't theirs.
let timeFmt = null;
const fmtTime = {
  format(d, short = false) {
    timeFmt ??= new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
    // The Duo's status bar drops AM/PM, as a phone's does; the laptop keeps it.
    if (!short) return timeFmt.format(d);
    return timeFmt
      .formatToParts(d)
      .filter(p => p.type !== 'dayPeriod')
      .map(p => p.value)
      .join('')
      .trim();
  },
};

function useClock() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    let t = 0;
    const tick = () => {
      const d = new Date();
      setNow(d);
      t = setTimeout(tick, 60_000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 20);
    };
    tick();
    return () => clearTimeout(t);
  }, []);
  return now;
}

const MenuClock = memo(function MenuClock({ short = false }) {
  const now = useClock();
  return (
    <time dateTime={now?.toISOString()} suppressHydrationWarning>
      {now ? (short ? fmtTime.format(now, true) : `${fmt.format(now)}  ${fmtTime.format(now)}`) : ''}
    </time>
  );
});

/**
 * (0.6.3) The visitor's own battery where the browser tells it (Chrome's
 * Battery Status API; null elsewhere, and the item shows full).
 */
function useBattery() {
  const [bat, setBat] = useState(null);
  useEffect(() => {
    let cancelled = false;
    let b = null;
    const read = () => setBat({ level: b.level, charging: b.charging });
    navigator.getBattery?.().then(x => {
      if (cancelled) return;
      b = x;
      read();
      b.addEventListener('levelchange', read);
      b.addEventListener('chargingchange', read);
    }).catch(() => {});
    return () => {
      cancelled = true;
      b?.removeEventListener('levelchange', read);
      b?.removeEventListener('chargingchange', read);
    };
  }, []);
  return bat;
}

/** The battery as macOS draws it: a pill with the percentage inside, filled to its level. */
const POWER_SOURCE = process.env.NEXT_PUBLIC_POWER_SOURCE || 'Battery';

/** (0.6.3) A line for the levels worth a remark: the battery's easter eggs. */
function batteryNote(pct, charging, over) {
  if (over) return `Overclocked. Please don't tell ${/Mac|iMac/.test(POWER_SOURCE) ? 'Apple' : /^a /.test(POWER_SOURCE) ? 'anyone' : POWER_SOURCE}.`;
  if (pct >= 100 && charging) return 'Fully charged. Unlike the developer.';
  if (pct === 42) return "Don't panic.";
  if (pct === 1) return 'One percent. Living dangerously.';
  if (pct <= 5) return 'Running on fumes and good intentions.';
  if (pct === 100) return 'Full. For now.';
  if (charging) return 'Charging.';
  return null;
}

function BatteryCtfNotes({ over }) {
  const ctf = useCtf();
  return (
    <>
      {over && ctf.notes.battery && <CopyLine text={ctf.notes.battery} />}
      {ctf.notes.lights && <p className={styles.panelDim}>{ctf.notes.lights.split('\n')[0]}</p>}
    </>
  );
}

/** (0.6.46) The CTF's battery line (ctfStore.js): selectable, with a Copy for a decoder. */
function CopyLine({ text }) {
  const [done, setDone] = useState(false);
  return (
    <p className={`${styles.panelDim} ${styles.copyLine}`}>
      <span className={styles.copyText}>{text}</span>
      <button
        type="button"
        className={styles.copy}
        onClick={() => {
          navigator.clipboard?.writeText(text).catch(() => {});
          setDone(true);
        }}
      >
        {done ? 'Copied' : 'Copy'}
      </button>
    </p>
  );
}

/**
 * (0.6.30) The Duo's one status icon, as its status bar draws it: a ring
 * that is the battery, open at the bottom, filling clockwise from its lower
 * left over the top; Wi-Fi centred inside; four cellular dots closing the
 * circle along the bottom. Sized to the clock's text.
 */
// The four dots close the ring's 90° opening with every gap equal: from
// the arc's rounded end to a dot, between dots, and to the other end
// (stroke 1.4, so its cap reaches 0.7 past the arc's end).
const DOT_R = 1.2;
const DUO_DOTS = (() => {
  const r = 9.4;
  const span = (Math.PI / 2) * r; // the opening's length along the circle
  const cap = 0.7;
  const gap = (span - 2 * cap - 8 * DOT_R) / 5;
  const toDeg = len => (len / r) * (180 / Math.PI);
  return [0, 1, 2, 3].map(i => 45 + toDeg(cap + gap + DOT_R + i * (2 * DOT_R + gap)));
})();

/** The Duo's status ring. Its parts carry `data-m` (the Wi-Fi glyph, the
 * ring, the four dots): Control Centre grows out of them and folds back
 * into them, and while it's open (`away`) they're its, so the ring hides. */
function DuoStatus({ bat, saver, over, away }) {
  const pct = over ? 101 : Math.round((bat?.level ?? 1) * 100);
  const low = pct <= 20 && !bat?.charging && !saver;
  const r = 9.4;
  const arc = 2 * Math.PI * r * 0.75; // 270°, from 135° round to 45°
  const fill = (arc * Math.max(4, Math.min(pct, 100))) / 100;
  const dot = deg => [12 + r * Math.cos((deg * Math.PI) / 180), 12 + r * Math.sin((deg * Math.PI) / 180)];
  return (
    <svg viewBox="0 0 24 24" className={styles.duoStatus} data-away={away || undefined} aria-hidden="true">
      <circle cx="12" cy="12" r={r} data-m="ring" className={styles.ringTrack} strokeDasharray={`${arc} 999`} transform="rotate(135 12 12)" />
      <circle
        cx="12"
        cy="12"
        r={r}
        data-m="ringFill"
        className={styles.ring}
        data-low={low || undefined}
        data-saver={saver || undefined}
        data-charging={bat?.charging || undefined}
        data-over={over || undefined}
        strokeDasharray={`${fill} 999`}
        transform="rotate(135 12 12)"
      />
      <g data-m="wifi">
        <path className={styles.wifi} d="M7.1 10.6a6.9 6.9 0 0 1 9.8 0M9.1 12.7a4.1 4.1 0 0 1 5.8 0" />
        <circle cx="12" cy="14.9" r="1.15" className={styles.wifiDot} />
      </g>
      {DUO_DOTS.map((deg, i) => {
        const [x, y] = dot(deg);
        return <circle key={deg} cx={x} cy={y} r={DOT_R} data-m={`dot${i}`} className={styles.wifiDot} />;
      })}
    </svg>
  );
}

function Battery({ bat, saver, over }) {
  const pct = over ? 101 : Math.round((bat?.level ?? 1) * 100);
  const low = pct <= 20 && !bat?.charging && !saver;
  return (
    <span className={styles.battery} role="img" aria-label={`Battery ${pct}%${bat?.charging ? ', charging' : ''}`}>
      <svg viewBox="0 0 30 14" aria-hidden="true">
        <clipPath id="bat-body">
          <rect x="0" y="0.5" width="26" height="13" rx="4" />
        </clipPath>
        <g clipPath="url(#bat-body)">
          <rect x="0" y="0.5" width="26" height="13" className={styles.batEmpty} />
          <rect x="0" y="0.5" width={26 * Math.min(pct, 100) / 100} height="13" className={styles.batFill} data-low={low || undefined} data-saver={saver || undefined} data-over={over || undefined} />
        </g>
        <path d="M27.4 4.9v4.2a2.1 2.1 0 0 0 0-4.2z" className={styles.batCap} />
        <text x="13.1" y="7.1" textAnchor="middle" dominantBaseline="central" className={styles.batText}>
          {pct}
        </text>
      </svg>
    </span>
  );
}

/**
 * (0.6.3) A status menu of real glass (the dock's and the notifications'),
 * falling back to CSS frost while a window runs under it (WebGL sees only
 * the wallpaper).
 */
/** (0.6.5) Reduce Motion's disc: glass over the menu's, gold glass when on. */
function ModeIcon({ on, children }) {
  const ref = useGlass({ refract: 0.7, frost: 0, layer: 2, tint: on ? 1 : 0 });
  return (
    <span ref={ref} className={styles.modeIcon} data-on={on || undefined} aria-hidden="true">
      {children}
    </span>
  );
}

function GlassPanel({ windows, className, children, ...rest }) {
  const [over, setOver] = useState(false);
  // (0.6.5) Clear, as Control Centre's cards: no frost.
  const glassRef = useGlass({ refract: 0.7, frost: 0, layer: 1 }, !over);
  const box = useRef(null);
  // (0.6.6) One ref callback for the panel's life: an inline one is new each
  // render, so React detached and re-registered the pane every render.
  const panelRef = useCallback(
    el => {
      box.current = el;
      glassRef(el);
    },
    [glassRef],
  );
  useLayoutEffect(() => {
    const el = box.current;
    const screen = el?.closest('[data-screen]');
    if (!el || !screen) return;
    let top = 0;
    let left = 0;
    for (let n = el; n && n !== screen; n = n.offsetParent) {
      top += n.offsetTop;
      left += n.offsetLeft;
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    setOver(
      windows.some(v => {
        if (v.min) return false;
        const r = v.max ? { x: 0, y: 0, w: screen.offsetWidth, h: screen.offsetHeight } : v;
        return r.x < left + w && r.x + r.w > left && r.y < top + h && r.y + r.h > top;
      }),
    );
  }, [windows]);
  return (
    <div
      ref={panelRef}
      className={className}
      data-glass={!over || undefined}
      {...rest}
    >
      {children}
    </div>
  );
}

/** The items of one menu, for the app in front (null: the desktop). */
function itemsFor(menu, app, windows) {
  const c = OWN_MENUS[app] && getControls(app);
  const own = c && OWN_MENUS[app](menu, c, windows);
  if (own) return own;
  const name = app ? APPS[app].name : 'Finder';
  const has = Boolean(app);
  switch (menu) {
    case '@app':
      return [
        { label: `About ${name}`, disabled: true },
        '-',
        { label: `Hide ${name}`, disabled: !has, run: () => minimiseApp(app) },
        { label: `Quit ${name}`, disabled: !has, run: () => closeApp(app) },
      ];
    case 'File':
    case 'Shell':
      return [{ label: 'Close Window', disabled: !has, run: () => closeApp(app) }];
    case 'View':
      return [
        ...zoomItems(app, !has),
        '-',
        {
          label: windows.find(w => w.app === app)?.max ? 'Exit Full Screen' : 'Enter Full Screen',
          disabled: !has,
          run: () => toggleZoom(app),
        },
      ];
    case 'Window': {
      const open = windows.map(w => ({
        label: APPS[w.app].title,
        checked: w.app === app,
        run: () => focusApp(w.app),
      }));
      return [
        { label: 'Minimise', disabled: !has, run: () => minimiseApp(app) },
        { label: 'Zoom', disabled: !has, run: () => toggleZoom(app) },
        ...(open.length ? ['-', ...open] : []),
      ];
    }
    default:
      return [{ label: 'Nothing here yet', disabled: true }];
  }
}

/** A menu-bar button with a glass pill under it while hovered or open. */
function GlassButton({ active, className, children, ...rest }) {
  const [hover, setHover] = useState(false);
  const ref = useGlass({ refract: 0.7, frost: 0.35 }, hover || active);
  return (
    <button
      type="button"
      ref={ref}
      className={className}
      data-lit={hover || active || undefined}
      onPointerEnter={e => {
        setHover(true);
        rest.onPointerEnter?.(e);
      }}
      onPointerLeave={() => setHover(false)}
      onClick={rest.onClick}
      aria-label={rest['aria-label']}
      aria-haspopup={rest['aria-haspopup']}
      aria-expanded={rest['aria-expanded']}
    >
      {children}
    </button>
  );
}

export default memo(function MenuBar({ embedded = false, onLaunch, duo = false }) {
  const { windows, focus } = useWindows();
  const bat = useBattery();
  // (0.6.49) Plugging in shows in the Dynamic Island, as on a Mac.
  const wasCharging = useRef(null);
  const mountedAt = useRef(0);
  useEffect(() => {
    mountedAt.current = performance.now();
  }, []);
  useEffect(() => {
    const now = bat?.charging;
    if (now == null) return;
    // Not in the first seconds: the Battery API settles after load.
    if (wasCharging.current != null && now !== wasCharging.current && performance.now() - mountedAt.current > 4000) {
      islandLive('charging', { text: now ? `${Math.round(bat.level * 100)}%` : 'On battery', on: now });
    }
    wasCharging.current = now;
  }, [bat]);
  // (0.6.3) The OS's energy mode: Reduce Motion, in place of Low Power.
  const [saver, setSaver] = useState(false);
  // Seven quick clicks on the battery overclock it to 101% (an easter egg).
  const [over, setOver] = useState(false);
  const taps = useRef([]);
  const tapBattery = () => {
    const t = performance.now();
    taps.current = [...taps.current.filter(x => t - x < 1800), t];
    if (taps.current.length >= 7) {
      taps.current = [];
      setOver(v => {
        // The CTF's first stage (ctfStore.js): its line shows with the overclock.
        if (!v) batteryStage();
        return !v;
      });
    }
  };
  const pct = over ? 101 : Math.round((bat?.level ?? 1) * 100);
  const note = batteryNote(pct, bat?.charging, over);
  // It really reduces motion: the wallpaper eases to a stop, the dock stops
  // magnifying, and slides and bounces become fades (motionStore.js, CSS).
  useEffect(() => {
    setOsReduceMotion(saver);
    const screen = barRef.current?.closest('[data-screen]');
    if (!screen) return () => setOsReduceMotion(false);
    if (saver) screen.dataset.reduceMotion = '';
    else delete screen.dataset.reduceMotion;
    return () => {
      setOsReduceMotion(false);
      delete screen.dataset.reduceMotion;
    };
  }, [saver]);
  const [open, setOpen] = useState(null);
  const barRef = useRef(null);
  // (0.6.31) On the Duo, Control Centre stays a moment after it's closed, to
  // fold back into the ring (none with Reduce Motion, the OS's or the
  // visitor's). Worked out as `open` changes, in the same render, so it
  // never unmounts for a frame first.
  const [ccLeaving, setCcLeaving] = useState(false);
  const [lastOpen, setLastOpen] = useState(open);
  if (lastOpen !== open) {
    setLastOpen(open);
    const fold = duo && lastOpen === '@cc' && !saver && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    setCcLeaving(fold && open !== '@cc');
  }
  useEffect(() => {
    if (!ccLeaving) return undefined;
    const t = setTimeout(() => setCcLeaving(false), DUO_MORPH_MS);
    return () => clearTimeout(t);
  }, [ccLeaving]);
  // The dock and the app's blur wait for the fold to finish.
  useEffect(() => {
    if (!duo) return undefined;
    setPanel(open ?? (ccLeaving ? '@cc' : null));
    return () => setPanel(null);
  }, [duo, open, ccLeaving]);
  // (0.6.4) Control Centre's Display: dims the whole screen via a dedicated
  // leaf veil element mutated through style.opacity (0 CSS-var recalc).
  const [brightness, setBrightness] = useState(1);
  const dimVeilRef = useRef(null);
  const getDimVeil = useCallback(() => {
    if (dimVeilRef.current?.isConnected) return dimVeilRef.current;
    dimVeilRef.current = barRef.current?.closest('[data-screen]')?.querySelector('[data-dim-veil]') ?? null;
    return dimVeilRef.current;
  }, []);
  const previewBrightness = useCallback(
    v => {
      const veil = getDimVeil();
      if (veil) veil.style.opacity = String((1 - v) * 0.85);
      islandLive('brightness', { value: v });
    },
    [getDimVeil],
  );
  useEffect(() => {
    const veil = getDimVeil();
    if (!veil) return undefined;
    veil.style.opacity = String((1 - brightness) * 0.85);
    return () => {
      veil.style.opacity = '0';
    };
  }, [brightness, getDimVeil]);

  const app = focus;
  // (0.6.30) The Duo's bar carries only the open app's menus (none at
  // home), the first few inline and the rest behind ⋯.
  const all = duo ? (app ? ['@app', ...APPS[app].menus] : []) : ['@app', ...(app ? APPS[app].menus : DESKTOP_MENUS)];
  const fold = duo && all.length > DUO_INLINE + 1;
  const menus = fold ? all.slice(0, DUO_INLINE) : all;
  const more = fold ? all.slice(DUO_INLINE) : [];

  // (0.6.30) On the Duo, a swipe down from the top: the left half for
  // Notification Centre, the right for Control Centre.
  const swipeEndRef = useRef(null);
  useEffect(() => () => swipeEndRef.current?.(), []);
  const swipe = e => {
    if (!duo || e.button > 0) return;
    const bar = barRef.current;
    if (!bar) return;
    swipeEndRef.current?.();
    const r = bar.getBoundingClientRect();
    const left = e.clientX < r.left + r.width / 2;
    const y0 = e.clientY;
    const id = e.pointerId;
    const move = ev => {
      if (ev.pointerId !== id || ev.clientY - y0 < r.height * 0.9) return;
      end();
      setOpen(left ? '@notes' : '@cc');
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (swipeEndRef.current === end) swipeEndRef.current = null;
    };
    swipeEndRef.current = end;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  useEffect(() => {
    if (!open) return undefined;
    // (0.6.27) Inside means the open panel or a control in the bar, not the
    // bar's empty stretch, so a click anywhere else closes it. Captured,
    // so a window that stops the event can't keep the panel open.
    const onDown = e => {
      const t = e.target instanceof Element ? e.target : null;
      const inside = barRef.current?.contains(t) && t.closest('button, a, input, [role=menu], section[aria-label]');
      if (!inside) setOpen(null);
    };
    // A click on a framed site never reaches this page; the page losing
    // focus to the frame is the sign of it.
    const onBlur = () => {
      if (document.activeElement?.tagName === 'IFRAME') setOpen(null);
    };
    const onKey = e => {
      if (e.key === 'Escape') setOpen(null);
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [open]);

  return (
    <header className={styles.bar} ref={barRef} data-duo={duo || undefined} onPointerDown={duo ? swipe : undefined}>
      {duo && <div className={styles.swipe} aria-hidden="true" />}
      <nav className={styles.menus} aria-label="Menu bar">
        {menus.map(menu => {
          const label = menu === '@app' ? (app ? APPS[app].name : 'Finder') : menu;
          const isOpen = open === menu;
          return (
            <div key={menu} className={styles.menu}>
              <GlassButton
                active={isOpen}
                className={`${styles.title} ${menu === '@app' ? styles.appName : ''}`}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : menu)}
                onPointerEnter={() => open && setOpen(menu)}
              >
                {label}
              </GlassButton>
              {isOpen && (
                <ul className={styles.dropdown} role="menu">
                  {itemsFor(menu, app, windows).map((item, i) =>
                    item === '-' ? (
                      <li key={`d${i}`} role="separator" className={styles.divider} />
                    ) : (
                      <li key={item.key || item.label} role="none">
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.item}
                          disabled={item.disabled}
                          onClick={() => {
                            setOpen(null);
                            item.run?.();
                          }}
                        >
                          <span className={styles.check} aria-hidden="true">
                            {item.checked ? '✓' : ''}
                          </span>
                          {item.label}
                        </button>
                      </li>
                    ),
                  )}
                </ul>
              )}
            </div>
          );
        })}
        {more.length > 0 && (
          <div className={styles.menu}>
            <GlassButton
              active={open === '@more' || more.includes(open)}
              className={styles.title}
              aria-label="More menus"
              aria-haspopup="menu"
              aria-expanded={open === '@more' || more.includes(open)}
              onClick={() => setOpen(open === '@more' || more.includes(open) ? null : '@more')}
            >
              ⋯
            </GlassButton>
            {(open === '@more' || more.includes(open)) && (
              <ul className={styles.dropdown} role="menu">
                {open === '@more'
                  ? more.map(m => (
                      <li key={m} role="none">
                        <button type="button" role="menuitem" className={styles.item} onClick={() => setOpen(m)}>
                          <span className={styles.check} aria-hidden="true" />
                          {m}
                          <span className={styles.more} aria-hidden="true">
                            ›
                          </span>
                        </button>
                      </li>
                    ))
                  : itemsFor(open, app, windows).map((item, i) =>
                      item === '-' ? (
                        <li key={`d${i}`} role="separator" className={styles.divider} />
                      ) : (
                        <li key={item.key || item.label} role="none">
                          <button
                            type="button"
                            role="menuitem"
                            className={styles.item}
                            disabled={item.disabled}
                            onClick={() => {
                              setOpen(null);
                              item.run?.();
                            }}
                          >
                            <span className={styles.check} aria-hidden="true">
                              {item.checked ? '✓' : ''}
                            </span>
                            {item.label}
                          </button>
                        </li>
                      ),
                    )}
              </ul>
            )}
          </div>
        )}
      </nav>

      <DynamicIsland embedded={embedded} duo={duo} />

      {duo ? (
        <div className={styles.status}>
          {/* As on the Duo: the time above the ring, both on the dock's axis. */}
          <GlassButton
            active={open === '@notes'}
            className={`${styles.title} ${styles.clock}`}
            aria-haspopup="dialog"
            aria-expanded={open === '@notes'}
            aria-label="Notification Centre"
            onClick={() => setOpen(open === '@notes' ? null : '@notes')}
          >
            <MenuClock short />
          </GlassButton>
          <GlassButton
            active={false}
            className={`${styles.title} ${styles.statusIcon}`}
            aria-label={`Control Centre. Battery ${pct}%`}
            aria-haspopup="dialog"
            aria-expanded={open === '@cc'}
            onClick={() => {
              tapBattery();
              setOpen(open === '@cc' ? null : '@cc');
            }}
          >
            <DuoStatus bat={bat} saver={saver} over={over} away={open === '@cc' || ccLeaving} />
          </GlassButton>
        </div>
      ) : (
      <div className={styles.status}>
        {/* (0.6.3) The battery and Control Centre, left of the clock. */}
        <div className={styles.menu}>
          <GlassButton
            active={open === '@battery'}
            className={`${styles.title} ${styles.statusIcon}`}
            aria-label="Battery"
            aria-haspopup="menu"
            aria-expanded={open === '@battery'}
            onClick={() => {
              tapBattery();
              setOpen(open === '@battery' ? null : '@battery');
            }}
            onPointerEnter={() => open && open !== '@notes' && open !== '@cc' && setOpen('@battery')}
          >
            <Battery bat={bat} saver={saver} over={over} />
          </GlassButton>
          {open === '@battery' && (
            <GlassPanel windows={windows} className={`${styles.dropdown} ${styles.panelRight}`} role="menu" aria-label="Battery">
              {/* As macOS lays it out: the title with the level on its right,
                  then the status lines; a remark reads as one more of them. */}
              <p className={styles.panelTitle}>
                Battery
                <span className={styles.panelLevel} data-over={over || undefined}>
                  {pct}%
                </span>
              </p>
              <p className={styles.panelDim}>Power Source: {POWER_SOURCE}</p>
              {note && <p className={styles.panelDim}>{note}</p>}
              <BatteryCtfNotes over={over} />
              <div role="separator" className={styles.divider} />
              <p className={styles.panelHead}>Energy Mode</p>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={saver}
                className={styles.mode}
                onClick={() => setSaver(v => !v)}
              >
                {/* (0.6.5) Control Centre's Reduce Motion mark, the same
                    switch in both places. */}
                <ModeIcon on={saver}>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <circle cx="10" cy="10" r="6.5" />
                    <path d="M8.2 7v6M11.8 7v6" />
                  </svg>
                </ModeIcon>
                Reduce Motion
              </button>
            </GlassPanel>
          )}
        </div>
        <GlassButton
          active={open === '@cc'}
          className={`${styles.title} ${styles.statusIcon}`}
          aria-label="Control Centre"
          aria-haspopup="dialog"
          aria-expanded={open === '@cc'}
          onClick={() => setOpen(open === '@cc' ? null : '@cc')}
        >
          <svg viewBox="0 0 20 20" className={styles.ccIcon} aria-hidden="true">
            <rect x="2" y="3" width="16" height="6" rx="3" />
            <circle cx="15" cy="6" r="2.1" className={styles.ccKnob} />
            <rect x="2" y="11" width="16" height="6" rx="3" />
            <circle cx="5" cy="14" r="2.1" className={styles.ccKnob} />
          </svg>
        </GlassButton>
        {/* (0.6.2) The clock opens Notification Centre. */}
        <GlassButton
          active={open === '@notes'}
          className={`${styles.title} ${styles.clock}`}
          aria-haspopup="dialog"
          aria-expanded={open === '@notes'}
          onClick={() => setOpen(open === '@notes' ? null : '@notes')}
        >
          <MenuClock />
        </GlassButton>
      </div>
      )}
      {(open === '@cc' || ccLeaving) && (
        <ControlCentre
          duo={duo}
          leaving={open !== '@cc'}
          bat={bat}
          over={over}
          saver={saver}
          setSaver={setSaver}
          brightness={brightness}
          setBrightness={setBrightness}
          previewBrightness={previewBrightness}
        />
      )}
      {open === '@notes' && (
        <Notifications
          onClose={() => setOpen(null)}
          onOpenApp={a => {
            setOpen(null);
            onLaunch?.(a);
          }}
        />
      )}
    </header>
  );
});
