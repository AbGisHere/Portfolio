'use client';

import { memo, useLayoutEffect, useRef, useState } from 'react';
import { APPS, AppIcon } from './apps';
import { closeApp, focusApp, minimiseApp, moveApp, resizeApp, toggleZoom } from './windowStore';
import styles from './Window.module.css';

/**
 * (0.6.1) One app window: drag by its title bar, resize from its edges and
 * corners, double-click the title bar to zoom, and the three buttons (close,
 * minimise into the dock, zoom). `area` is the desktop between the menu bar
 * and the dock, which windows keep their title bars inside.
 */

const MIN_W = 320;
const MIN_H = 200;
const EDGES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'];

function AppPlaceholder({ app }) {
  return (
    <div className={styles.placeholder}>
      <AppIcon app={app} className={styles.placeholderIcon} />
      <p className={styles.placeholderTitle}>{APPS[app].name}</p>
      <p className={styles.placeholderNote}>{APPS[app].note}</p>
      <p className={styles.placeholderSoon}>Coming in a later 0.6 release.</p>
    </div>
  );
}

export default memo(function Window({ win, focused, area }) {
  const { app } = win;
  const ref = useRef(null);
  const [toDock, setToDock] = useState(null);
  const [dragging, setDragging] = useState(false);

  // Where the dock's icon is, so minimising shrinks the window into it.
  useLayoutEffect(() => {
    if (!win.min) return;
    // Layout offsets, not projected boxes (the OS may sit under a matrix3d).
    const screen = ref.current?.closest('[data-screen]');
    const icon = screen?.querySelector(`[data-dock="${app}"]`);
    if (!icon) return;
    let x = icon.offsetWidth / 2;
    let y = icon.offsetHeight / 2;
    for (let n = icon; n && n !== screen; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    setToDock({ x, y });
  }, [win.min, app]);

  // Zoomed: the desktop, inset by the dock's gap so the corners stay concentric.
  const rect = win.max
    ? { x: area.x + area.gap, y: area.y, w: area.w - 2 * area.gap, h: area.h }
    : win;

  const screenScale = () => {
    const sc = ref.current?.closest('[data-screen]');
    const r = sc?.getBoundingClientRect();
    if (!sc || !r || !r.width || !r.height) return [1, 1];
    return [sc.offsetWidth / r.width, sc.offsetHeight / r.height];
  };

  const startDrag = e => {
    if (e.button !== 0 || e.target.closest('button') || win.max) return;
    e.preventDefault();
    focusApp(app);
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = win.x;
    const oy = win.y;
    const [kx, ky] = screenScale();
    const el = e.currentTarget;
    const winEl = ref.current;
    el.setPointerCapture(e.pointerId);
    setDragging(true);
    let lastX = ox;
    let lastY = oy;
    const move = ev => {
      lastX = Math.round(Math.min(area.x + area.w - 80, Math.max(area.x + 80 - win.w, ox + (ev.clientX - sx) * kx)));
      lastY = Math.round(Math.min(area.y + area.h - 40, Math.max(area.y, oy + (ev.clientY - sy) * ky)));
      if (winEl) winEl.style.transform = `translate3d(${lastX - ox}px, ${lastY - oy}px, 0)`;
    };
    const up = () => {
      if (winEl) winEl.style.transform = '';
      if (lastX !== ox || lastY !== oy) moveApp(app, lastX, lastY);
      setDragging(false);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const startResize = edge => e => {
    if (e.button !== 0 || win.max) return;
    e.preventDefault();
    e.stopPropagation();
    focusApp(app);
    const sx = e.clientX;
    const sy = e.clientY;
    const o = { x: win.x, y: win.y, w: win.w, h: win.h };
    const [kx, ky] = screenScale();
    const el = e.currentTarget;
    const winEl = ref.current;
    el.setPointerCapture(e.pointerId);
    setDragging(true);
    let last = { x: o.x, y: o.y, w: o.w, h: o.h };
    const move = ev => {
      const dx = (ev.clientX - sx) * kx;
      const dy = (ev.clientY - sy) * ky;
      const r = { ...o };
      if (edge.includes('e')) r.w = Math.max(MIN_W, o.w + dx);
      if (edge.includes('s')) r.h = Math.max(MIN_H, Math.min(area.y + area.h - o.y, o.h + dy));
      if (edge.includes('w')) {
        r.w = Math.max(MIN_W, o.w - dx);
        r.x = o.x + o.w - r.w;
      }
      if (edge.includes('n')) {
        const top = Math.max(area.y, Math.min(o.y + o.h - MIN_H, o.y + dy));
        r.h = o.h + o.y - top;
        r.y = top;
      }
      last = {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.w),
        h: Math.round(r.h),
      };
      if (winEl) {
        winEl.style.left = `${last.x}px`;
        winEl.style.top = `${last.y}px`;
        winEl.style.width = `${last.w}px`;
        winEl.style.height = `${last.h}px`;
      }
    };
    const up = () => {
      if (last.x !== o.x || last.y !== o.y || last.w !== o.w || last.h !== o.h) {
        resizeApp(app, last);
      }
      setDragging(false);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const minStyle =
    win.min && toDock
      ? {
          transform: `translate(${toDock.x - (rect.x + rect.w / 2)}px, ${toDock.y - (rect.y + rect.h / 2)}px) scale(0.06)`,
        }
      : null;

  return (
    <section
      ref={ref}
      className={styles.window}
      data-focused={focused || undefined}
      data-min={win.min || undefined}
      data-max={win.max || undefined}
      data-dragging={dragging || undefined}
      aria-label={APPS[app].title}
      aria-hidden={win.min || undefined}
      inert={win.min || undefined}
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        zIndex: win.z,
        ...minStyle,
      }}
      onPointerDown={() => focusApp(app)}
    >
      <div className={styles.titlebar} onPointerDown={startDrag} onDoubleClick={() => toggleZoom(app)}>
        <div className={styles.lights}>
          <button type="button" className={styles.light} data-kind="close" aria-label={`Close ${APPS[app].name}`} onClick={() => closeApp(app)}>
            <svg viewBox="0 0 10 10" aria-hidden="true">
              <path d="M3 3l4 4M7 3l-4 4" />
            </svg>
          </button>
          <button type="button" className={styles.light} data-kind="min" aria-label={`Minimise ${APPS[app].name}`} onClick={() => minimiseApp(app)}>
            <svg viewBox="0 0 10 10" aria-hidden="true">
              <path d="M2.5 5h5" />
            </svg>
          </button>
          <button
            type="button"
            className={styles.light}
            data-kind="zoom"
            aria-label={win.max ? `Restore ${APPS[app].name}` : `Zoom ${APPS[app].name}`}
            onClick={() => toggleZoom(app)}
          >
            <svg viewBox="0 0 10 10" aria-hidden="true">
              <path d="M3 7V3.6L6.4 7zM7 3v3.4L3.6 3z" />
            </svg>
          </button>
        </div>
        <h2 className={styles.title}>{APPS[app].title}</h2>
      </div>
      <div className={styles.body}>
        <AppPlaceholder app={app} />
      </div>
      {!win.max &&
        EDGES.map(edge => (
          <div key={edge} className={styles.edge} data-edge={edge} onPointerDown={startResize(edge)} aria-hidden="true" />
        ))}
    </section>
  );
});
