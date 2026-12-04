'use client';

import { useEffect, useRef, useState } from 'react';
import { APPS, DESKTOP_MENUS } from './apps';
import { closeApp, focusApp, minimiseApp, toggleZoom, useWindows } from './windowStore';
import { useGlass } from './glassStore';
import DynamicIsland from './DynamicIsland';
import Notifications from './Notifications';
import styles from './MenuBar.module.css';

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

/** The items of one menu, for the app in front (null: the desktop). */
function itemsFor(menu, app, windows) {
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
  const now = useClock();
  const [open, setOpen] = useState(null);
  const barRef = useRef(null);

  const app = focus;
  const menus = ['@app', ...(app ? APPS[app].menus : DESKTOP_MENUS)];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = e => {
      if (!barRef.current?.contains(e.target)) setOpen(null);
    };
    const onKey = e => {
      if (e.key === 'Escape') setOpen(null);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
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
                      <li key={item.label} role="none">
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
        {/* (0.6.2) The clock opens Notification Centre. */}
        <GlassButton
          active={open === '@notes'}
          className={`${styles.title} ${styles.clock}`}
          aria-haspopup="dialog"
          aria-expanded={open === '@notes'}
          onClick={() => setOpen(open === '@notes' ? null : '@notes')}
        >
          <time dateTime={now?.toISOString()} suppressHydrationWarning>
            {now ? `${fmt.format(now)}  ${fmtTime.format(now)}` : ''}
          </time>
        </GlassButton>
      </div>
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
