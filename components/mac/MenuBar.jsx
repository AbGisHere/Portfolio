'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { APPS, DESKTOP_MENUS } from './apps';
import { closeApp, focusApp, minimiseApp, toggleZoom, overWindow, useWindows } from './windowStore';
import { useGlass, useGlassFlat } from './glassStore';
import { getControls } from './appControls';
import { OWN_MENUS } from './appMenus';
import { copyText } from './clipStore';
import { batteryStage, useCtf } from './ctfStore';
import { zoomItems } from './zoomStore';
import { batteryNote, batteryPct, POWER_SOURCE, timeText, useBattery, useClock } from './status';
import { addVeil, flipReduceMotion, setSystem, useSystem } from './systemStore';
import { DUO_MORPH_MS, setPanel } from './panelStore';
import DynamicIsland from './DynamicIsland';
import { usePanelPart } from './appLoaders';
import { openSpotlight, refocusSpotlight, useSpotlight } from './spotlightStore';
import TapAway from './TapAway';
import { islandLive } from './islandStore';
import styles from './MenuBar.module.css';

const DUO_INLINE = 3;
const PANEL_OUT_MS = 200; // ControlCentre's and Notifications' `away`, in their CSS

/**
 * (0.6.1) The menu bar: no bar at all (the owner's call), just the front
 * app's name and menus on the wallpaper, the Dynamic Island in the middle,
 * the clock on the right (no day/night switch: the owner's call; the OS
 * follows the site's theme). Hovering or opening a
 * title lifts a pill of clear glass under it, the dock's and the
 * notifications' (`glassShader.js`; 0.6.2, was frosted and matte).
 */

const fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const MenuClock = memo(function MenuClock({ short = false }) {
  const now = useClock();
  const clock = useSystem('clock');
  const showDate = useSystem('showDate');
  // The Duo's status bar drops AM/PM, as a phone's does; the laptop keeps it.
  const time = now && timeText(now, clock, { short });
  return (
    <time dateTime={now?.toISOString()} suppressHydrationWarning>
      {!now ? '' : short || !showDate ? time : `${fmt.format(now)}  ${time}`}
    </time>
  );
});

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
          copyText(text);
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
function DuoStatus({ bat, saver, over, away, waiting }) {
  const pct = batteryPct(bat, over);
  const low = pct <= 20 && !bat?.charging && !saver;
  const r = 9.4;
  const arc = 2 * Math.PI * r * 0.75; // 270°, from 135° round to 45°
  const fill = (arc * Math.max(4, Math.min(pct, 100))) / 100;
  const dot = deg => [12 + r * Math.cos((deg * Math.PI) / 180), 12 + r * Math.sin((deg * Math.PI) / 180)];
  return (
    <svg viewBox="0 0 24 24" className={styles.duoStatus} data-away={away || undefined} data-waiting={waiting || undefined} aria-hidden="true">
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
  const pct = batteryPct(bat, over);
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
  const [overWin, setOver] = useState(false);
  const flat = useGlassFlat();
  const over = overWin || flat;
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
    setOver(overWindow(box.current, windows));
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

/** The items of one menu; every Help has Spotlight in it, as a Mac's has its search. */
function itemsFor(menu, app, windows) {
  const items = itemsOf(menu, app, windows);
  if (menu !== 'Help') return items;
  const spotlight = { label: 'Search or Ask…', run: openSpotlight };
  return items ? [spotlight, '-', ...items] : [spotlight];
}

/** An app's own items, or the shared ones (app null: the desktop). */
function itemsOf(menu, app, windows) {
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
    case 'Help':
      return null;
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

export default memo(function MenuBar({ embedded = false, onLaunch, duo = false, rehearse = null }) {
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
  const saver = useSystem('reduceMotion');
  const focused = useSystem('focus');
  // Seven quick clicks on the battery overclock it to 101% (an easter egg).
  const over = useSystem('overclock');
  const taps = useRef([]);
  const tapBattery = () => {
    const t = performance.now();
    taps.current = [...taps.current.filter(x => t - x < 1800), t];
    if (taps.current.length >= 7) {
      taps.current = [];
      // The CTF's first stage (ctfStore.js): its line shows with the overclock.
      if (!over) batteryStage();
      setSystem({ overclock: !over });
    }
  };
  const pct = batteryPct(bat, over);
  const note = batteryNote(pct, bat?.charging, over);
  // It really reduces motion: the wallpaper eases to a stop, the dock stops
  // magnifying, and slides and bounces become fades (motionStore.js, CSS).
  useEffect(() => {
    const screen = barRef.current?.closest('[data-screen]');
    if (!screen) return undefined;
    if (saver) screen.dataset.reduceMotion = '';
    else delete screen.dataset.reduceMotion;
    return () => {
      delete screen.dataset.reduceMotion;
    };
  }, [saver]);
  const [open, setOpen] = useState(null);
  // (2026-12-29) A menu opened by a finger has bigger rows, as on the
  // touchscreen MacBook; by a pointer, a Mac's. Settled by the press that
  // opens it: one inside an open menu mustn't move the rows under it.
  const [byTouch, setByTouch] = useState(false);
  const pressed = e => {
    if (!e.target.closest('[role="menu"]')) setByTouch(e.pointerType === 'touch');
  };
  const barRef = useRef(null);
  // (0.6.31) On the Duo, Control Centre stays a moment after it's closed, to
  // fold back into the ring (none with Reduce Motion, the OS's or the
  // visitor's). Worked out as `open` changes, in the same render, so it
  // never unmounts for a frame first.
  // (0.6.85) Notification Centre, and Control Centre on the laptop, fade out.
  const [leaving, setLeaving] = useState(null);
  // (2026-12-30) The ring, the dock and the app's blur wait for the panel's code.
  const ControlCentre = usePanelPart('cc', open === '@cc', () => setOpen(null));
  const Notices = usePanelPart('notices', open === '@notes', () => setOpen(null));
  const isIn = id => (id === '@cc' ? !!ControlCentre : id === '@notes' ? !!Notices : true);
  const shown = isIn(open) ? open : null;
  const ccLeaving = leaving === '@cc';
  const [lastOpen, setLastOpen] = useState(open);
  if (lastOpen !== open) {
    setLastOpen(open);
    const lingers = (duo && lastOpen === '@cc') || (['@cc', '@notes'].includes(lastOpen) && !open);
    const wasIn = isIn(lastOpen);
    setLeaving(lingers && wasIn && !saver && !matchMedia('(prefers-reduced-motion: reduce)').matches ? lastOpen : null);
  }
  useEffect(() => {
    if (!leaving) return undefined;
    const t = setTimeout(() => setLeaving(null), leaving === '@cc' && duo ? DUO_MORPH_MS : PANEL_OUT_MS);
    return () => clearTimeout(t);
  }, [leaving, duo]);
  // Spotlight and the bar's panels take turns.
  const spotlight = useSpotlight('view');
  useEffect(() => {
    if (spotlight) setOpen(null);
  }, [spotlight]);
  // The dock and the app's blur wait for the fold to finish (the Duo's; on the
  // laptop only the welcome note listens, 2026-12-30).
  useLayoutEffect(() => {
    setPanel(shown ?? (duo && ccLeaving ? '@cc' : spotlight ? '@spotlight' : null));
    return () => setPanel(null);
  }, [shown, duo, ccLeaving, spotlight]);
  // (0.6.4) The screen's veil, which Display dims it with (systemStore.js).
  useEffect(() => addVeil(barRef.current?.closest('[data-screen]')?.querySelector('[data-dim-veil]')), []);
  // Settings, open at one of its panes.
  const openSettings = pane => {
    setOpen(null);
    setSystem({ pane });
    onLaunch?.('settings');
  };

  const app = focus;
  // (0.6.30) The Duo's bar carries only the open app's menus (none at
  // home), the first few inline and the rest behind ⋯.
  const all = duo ? (app ? ['@app', ...APPS[app].menus] : []) : ['@app', ...(app ? APPS[app].menus : DESKTOP_MENUS)];
  const fold = duo && all.length > DUO_INLINE + 1;
  const menus = fold ? all.slice(0, DUO_INLINE) : all;
  const more = fold ? all.slice(DUO_INLINE) : [];

  // (0.6.30) On the Duo, a swipe down from the top: the left for Notification
  // Centre, the right for Control Centre, and the middle for Spotlight.
  const swipeEndRef = useRef(null);
  useEffect(() => () => swipeEndRef.current?.(), []);
  const swipe = e => {
    if (!duo || e.button > 0) return;
    const bar = barRef.current;
    if (!bar) return;
    swipeEndRef.current?.();
    const r = bar.getBoundingClientRect();
    const at = (e.clientX - r.left) / r.width;
    const y0 = e.clientY;
    const id = e.pointerId;
    const move = ev => {
      if (ev.pointerId !== id || ev.clientY - y0 < r.height * 0.9) return;
      end();
      if (at > 0.36 && at < 0.64) {
        openSpotlight();
        refocusSpotlight(ev);
      } else setOpen(at < 0.5 ? '@notes' : '@cc');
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
      if (t?.closest('[data-tap-away]')) return; // it shuts it on the click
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
    <header className={styles.bar} ref={barRef} data-duo={duo || undefined} data-away={(duo && spotlight) || undefined} data-touch={byTouch || undefined} onPointerDownCapture={pressed} onPointerDown={duo ? swipe : undefined}>
      {open && (duo || byTouch) && <TapAway onAway={() => setOpen(null)} />}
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
                onPointerEnter={e => open && e.pointerType === 'mouse' && setOpen(menu)}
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
            <DuoStatus bat={bat} saver={saver} over={over} away={shown === '@cc' || ccLeaving} waiting={open === '@cc' && !shown} />
          </GlassButton>
        </div>
      ) : (
      <div className={styles.status}>
        {/* Focus shows its moon while it's on, as on a Mac. */}
        {focused && (
          <GlassButton active={false} className={`${styles.title} ${styles.statusIcon}`} aria-label="Focus is on" onClick={() => openSettings('focus')}>
            <svg viewBox="0 0 20 20" className={styles.moon} aria-hidden="true">
              <path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z" />
            </svg>
          </GlassButton>
        )}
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
            onPointerEnter={e => open && e.pointerType === 'mouse' && open !== '@notes' && open !== '@cc' && setOpen('@battery')}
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
                onClick={flipReduceMotion}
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
              <div role="separator" className={styles.divider} />
              <button type="button" role="menuitem" className={`${styles.item} ${styles.toSettings}`} onClick={() => openSettings('battery')}>
                Battery Settings…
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
      {ControlCentre && (open === '@cc' || ccLeaving) && (
        <ControlCentre
          duo={duo}
          leaving={open !== '@cc'}
          bat={bat}
          onSettings={openSettings}
        />
      )}
      {(rehearse === 'cc' || rehearse === 'notices') && !open && !leaving && (
        <div data-rehearsal inert aria-hidden="true" className={styles.rehearsal}>
          {rehearse === 'cc' ? ControlCentre && <ControlCentre duo={duo} bat={bat} onSettings={openSettings} /> : Notices && <Notices duo={duo} />}
        </div>
      )}
      {Notices && (open === '@notes' || leaving === '@notes') && (
        <Notices
          duo={duo}
          leaving={open !== '@notes'}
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
