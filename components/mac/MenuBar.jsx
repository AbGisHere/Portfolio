'use client';

import dynamic from 'next/dynamic';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { APPS, DESKTOP_MENUS } from './apps';
import { closeApp, focusApp, minimiseApp, toggleZoom, useWindows } from './windowStore';
import { useGlass } from './glassStore';
import { getControls } from './appControls';
import { SITES } from './browserSites.mjs';
import { setOsReduceMotion } from './motionStore';
import DynamicIsland from './DynamicIsland';
import styles from './MenuBar.module.css';

const Notifications = dynamic(() => import('./Notifications'), { ssr: false });
const ControlCentre = dynamic(() => import('./ControlCentre'), { ssr: false });

/**
 * (0.6.1) The menu bar: no bar at all (the owner's call), just the front
 * app's name and menus on the wallpaper, the Dynamic Island in the middle,
 * the clock on the right (no day/night switch: the owner's call; the OS
 * follows the site's theme). Hovering or opening a
 * title lifts a pill of clear glass under it, the dock's and the
 * notifications' (`glassShader.js`; 0.6.2, was frosted and matte).
 */

const fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtTime = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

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

const MenuClock = memo(function MenuClock() {
  const now = useClock();
  return (
    <time dateTime={now?.toISOString()} suppressHydrationWarning>
      {now ? `${fmt.format(now)}  ${fmtTime.format(now)}` : ''}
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

const ago = t => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

/** (0.6.28) The Browser's own menus, from what it publishes (browserStore). */
function browserItems(menu, b, windows) {
  const live = Boolean(b.page.url);
  switch (menu) {
    case 'File':
      return [
        { label: 'New Tab', disabled: b.full, run: b.newTab },
        { label: 'Open Location…', run: b.focusAddress },
        '-',
        { label: 'Open Page in Your Browser', disabled: !live, run: () => window.open(b.page.url, '_blank', 'noopener,noreferrer') },
        '-',
        { label: 'Close Tab', disabled: b.tabs.length < 2, run: b.closeTab },
        { label: 'Close Window', run: () => closeApp('browser') },
      ];
    case 'Edit':
      return [
        { label: 'Copy Address', disabled: !live, run: () => navigator.clipboard?.writeText(b.page.url) },
        { label: 'Copy Page Title', run: () => navigator.clipboard?.writeText(b.page.title) },
        '-',
        { label: 'Find a Project…', run: b.focusAddress },
      ];
    case 'View':
      return [
        { label: 'Reload Page', disabled: !b.site?.url, run: b.reload },
        '-',
        { label: b.showBar ? 'Hide Favourites Bar' : 'Show Favourites Bar', run: b.toggleBar },
        '-',
        {
          label: windows.find(w => w.app === 'browser')?.max ? 'Exit Full Screen' : 'Enter Full Screen',
          run: () => toggleZoom('browser'),
        },
      ];
    case 'History':
      return [
        { label: 'Back', disabled: !b.canBack, run: b.back },
        { label: 'Forward', disabled: !b.canForward, run: b.forward },
        { label: 'Start Page', run: b.home },
        '-',
        ...(b.history.length
          ? b.history.map(v => ({ key: `h${v.id}`, label: `${v.title}  ·  ${ago(v.time)}`, run: () => b.open(v.id) }))
          : [{ label: 'No pages visited yet', disabled: true }]),
        '-',
        { label: 'Clear History', disabled: !b.history.length, run: b.clearHistory },
      ];
    case 'Bookmarks':
      return [
        { label: 'Show Favourites', run: b.home },
        { label: 'Open All in Tabs', disabled: b.full, run: () => SITES.filter(s => s.url).forEach(s => b.openInNewTab(s.id)) },
        '-',
        ...SITES.map(s => ({ key: `b${s.id}`, label: s.title, checked: b.site?.id === s.id, run: () => b.open(s.id) })),
      ];
    case 'Window':
      return [
        { label: 'Minimise', run: () => minimiseApp('browser') },
        { label: 'Zoom', run: () => toggleZoom('browser') },
        '-',
        { label: 'Show Next Tab', disabled: b.tabs.length < 2, run: b.nextTab },
        { label: 'Show Previous Tab', disabled: b.tabs.length < 2, run: b.prevTab },
        '-',
        ...b.tabs.map(t => ({ key: `t${t.id}`, label: t.title, checked: t.on, run: () => b.selectTab(t.id) })),
      ];
    case 'Help':
      return [
        { label: 'This browser opens only Abhinav’s projects', disabled: true },
        '-',
        { label: 'Projects on GitHub', run: () => b.open('github') },
      ];
    default:
      return null;
  }
}

/** (0.6.28) Mail's own menus (appControls). */
function mailItems(menu, m) {
  const writing = m.state === 'idle';
  switch (menu) {
    case 'File':
      return [
        { label: 'New Message', run: m.newMessage },
        { label: 'Send', disabled: !writing, run: m.send },
        '-',
        { label: 'Close Window', run: () => closeApp('mail') },
      ];
    case 'Edit':
      return [
        { label: 'Copy Abhinav’s Address', run: () => navigator.clipboard?.writeText(MAIL_TO) },
        '-',
        { label: 'Clear Message', disabled: !writing, run: m.clear },
      ];
    case 'Message':
      return [
        { label: 'Send Message', disabled: !writing, run: m.send },
        '-',
        { label: 'Go to Your Address', disabled: !writing, run: m.focusFrom },
        { label: 'Go to Subject', disabled: !writing, run: m.focusSubject },
        { label: 'Go to Message', disabled: !writing, run: m.focusMessage },
        '-',
        { label: 'Discard and Start Again', run: m.newMessage },
      ];
    case 'Help':
      return [
        { label: 'Your email is used only to reply to you', disabled: true },
        { label: 'Nothing you send is stored here', disabled: true },
        '-',
        {
          // Both, in case no mail app is set up: the address is copied first,
          // then mailto: opens whichever app the visitor has.
          label: 'Write from Your Own Mail App',
          run: async () => {
            await navigator.clipboard?.writeText(MAIL_TO).catch(() => {});
            window.location.href = `mailto:${MAIL_TO}`;
          },
        },
      ];
    default:
      return null;
  }
}

const MAIL_TO = 'hello@abgupta.me';
const OWN_MENUS = { browser: browserItems, mail: mailItems };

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

export default function MenuBar({ embedded = false, onLaunch }) {
  const { windows, focus } = useWindows();
  const bat = useBattery();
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
      setOver(v => !v);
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
  // (0.6.4) Control Centre's Display: dims the whole screen (a veil drawn by
  // MacDesktop.module.css from --os-dim on the screen). Live drags write the
  // CSS variable directly so dragging doesn't re-render MenuBar every frame.
  const [brightness, setBrightness] = useState(1);
  const previewBrightness = useCallback(v => {
    const screen = barRef.current?.closest('[data-screen]');
    if (screen) screen.style.setProperty('--os-dim', String((1 - v) * 0.85));
  }, []);
  useEffect(() => {
    const screen = barRef.current?.closest('[data-screen]');
    if (!screen) return undefined;
    screen.style.setProperty('--os-dim', String((1 - brightness) * 0.85));
    return () => screen.style.removeProperty('--os-dim');
  }, [brightness]);

  const app = focus;
  const menus = ['@app', ...(app ? APPS[app].menus : DESKTOP_MENUS)];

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
    <header className={styles.bar} ref={barRef}>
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
      </nav>

      <DynamicIsland embedded={embedded} />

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
      {open === '@cc' && (
        <ControlCentre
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
}
