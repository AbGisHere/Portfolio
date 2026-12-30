'use client';

import dynamic from 'next/dynamic';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { loadRetry } from '../loadRetry';
import { APPS, AppIcon } from './apps';
import { APP_LOADERS, arrived } from './appLoaders';
import { WindowGlass } from './GlassButton';
import { clearGlassLive, glassLiveFor, kickGlass, setGlassDragOffset, setGlassLiveBox, setOsDragging, useGlass, useGlassFlat } from './glassStore';
import { closeApp, focusApp, minimiseApp, moveApp, resizeApp, toggleZoom, boxIn } from './windowStore';
import { fillScreen } from './splitStore';
import { useAppZoom } from './zoomStore';
import styles from './Window.module.css';

/**
 * (0.6.1) One app window: drag by its title bar, resize from its edges and
 * corners, double-click the title bar to zoom, and the three buttons (close,
 * minimise into the dock, zoom). `area` is the desktop between the menu bar
 * and the dock, which windows keep their title bars inside.
 *
 * (0.6.16) A window is one piece of glass (glassShader.js `body`): the
 * wallpaper frosted behind it, a body you read on, a refracting lit rim; the
 * title sits on the glass and the content fades out under it. The WebGL
 * glass sees only the wallpaper, so a window over another (`over`, from the
 * desktop; worked out live while it's dragged) is the same body as CSS.
 */

const MIN_W = 320;
const MIN_H = 200;
const EDGES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'];
const GLASS = { refract: 0.6, body: 1, layer: -1, fixedRadius: true };
// The glass follows the box through the CSS transitions (open 0.26 s,
// place and size 0.3 s, minimise 0.38 s) and a margin.
const SETTLE_MS = 450;

const APP_COMPONENTS = {
  about: dynamic(loadRetry(APP_LOADERS.about), { ssr: false }),
  mail: dynamic(loadRetry(APP_LOADERS.mail), { ssr: false }),
  browser: dynamic(loadRetry(APP_LOADERS.browser), { ssr: false }),
  terminal: dynamic(loadRetry(APP_LOADERS.terminal), { ssr: false }),
  finder: dynamic(loadRetry(APP_LOADERS.finder), { ssr: false }),
  notes: dynamic(loadRetry(APP_LOADERS.notes), { ssr: false }),
  settings: dynamic(loadRetry(APP_LOADERS.settings), { ssr: false }),
};

/** An app's own part. Chosen once: changing it later would start the app over. */
function AppBody({ app, widthPx }) {
  const [Body] = useState(() => arrived(app) ?? APP_COMPONENTS[app] ?? AppPlaceholder);
  return <Body app={app} widthPx={widthPx} />;
}

/** (0.6.20) The visible siblings' layout boxes, read once when a drag
 * starts: the window being dragged is focused, so every one is below it,
 * and none moves during the drag. */
function siblingBoxes(winEl) {
  const boxes = [];
  for (const sib of winEl?.parentElement?.children || []) {
    if (sib === winEl || sib.dataset.min !== undefined) continue;
    boxes.push([sib.offsetLeft, sib.offsetTop, sib.offsetWidth, sib.offsetHeight]);
  }
  return boxes;
}
const overBoxes = (boxes, x, y, w, h) => boxes.some(([l, t, bw, bh]) => l < x + w && l + bw > x && t < y + h && t + bh > y);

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

/**
 * The three window buttons. A click or a key acts. For a finger
 * (2026-12-29) they work as iPadOS's and the touchscreen MacBook's do: too
 * small to hit, so the first tap, anywhere on the three, grows them into
 * buttons with their glyphs showing and the next one acts; a touch anywhere
 * else shrinks them back. On the Duo a mouse over them grows them too.
 */
function Lights({ app, max, filled, duo, onZoom }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  // What pressed last: Safari's click doesn't always say.
  const by = useRef('');
  useEffect(() => {
    if (!open) return undefined;
    const away = e => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    // A touch inside a framed site only shows here as the page losing focus.
    const blur = () => setOpen(false);
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('blur', blur);
    };
  }, [open]);
  const { name } = APPS[app];
  const growing = e => !open && e.detail !== 0 && (duo || by.current === 'touch'); // `detail` 0: a key
  const press = act => e => {
    // The tap that grows them is the group's (below).
    if (growing(e)) return;
    e.stopPropagation();
    setOpen(false);
    act(app);
  };
  const hover = on => e => {
    if (e.pointerType === 'mouse') setOpen(on);
  };
  return (
    <div
      ref={ref}
      className={styles.lights}
      data-lights
      data-duo={duo || undefined}
      data-open={open || undefined}
      onPointerDown={e => {
        by.current = e.pointerType;
      }}
      onClick={e => growing(e) && setOpen(true)}
      onPointerEnter={duo ? hover(true) : undefined}
      onPointerLeave={duo ? hover(false) : undefined}
      // Two quick taps here are the buttons', not the title bar's zoom.
      onDoubleClick={e => e.stopPropagation()}
    >
      <button type="button" className={styles.light} data-kind="close" aria-label={`Close ${name}`} onClick={press(closeApp)}>
        <svg viewBox="-2.35 -2.35 14.7 14.7" aria-hidden="true">
          <path d="M3 3l4 4M7 3l-4 4" />
        </svg>
      </button>
      <button type="button" className={styles.light} data-kind="min" aria-label={`Minimise ${name}`} onClick={press(minimiseApp)}>
        <svg viewBox="-2.35 -2.35 14.7 14.7" aria-hidden="true">
          <path d="M2.5 5h5" />
        </svg>
      </button>
      <button type="button" className={styles.light} data-kind="zoom" aria-label={max && !filled ? `Restore ${name}` : `Zoom ${name}`} onClick={press(onZoom)}>
        <svg viewBox="-2.35 -2.35 14.7 14.7" aria-hidden="true">
          <path d="M3 7V3.6L6.4 7zM7 3v3.4L3.6 3z" />
        </svg>
      </button>
    </div>
  );
}

export default memo(function Window({ win, focused, area, over, slot = null, covered = false, duo = false }) {
  const { app } = win;
  const zoom = useAppZoom(app);
  const ref = useRef(null);
  const draggingRef = useRef(false);
  const [toDock, setToDock] = useState(null);
  const [dragging, setDragging] = useState(false);
  useEffect(() => () => {
    if (draggingRef.current) {
      draggingRef.current = false;
      setOsDragging(false);
      if (ref.current) clearGlassLive(ref.current);
    }
  }, []);
  // While dragged, whether it's over another window (null: use `over`).
  const [liveOver, setLiveOver] = useState(null);
  // (0.6.28) Off the moment a close starts too, so the GL rim leaves with
  // the window instead of lingering where it was.
  const flat = useGlassFlat();
  const onGlass = !flat && !win.min && !win.closing && !covered && !(liveOver ?? over);
  const glassRef = useGlass(GLASS, onGlass);
  const setRef = useCallback(
    el => {
      ref.current = el;
      glassRef(el);
    },
    [glassRef],
  );

  // Keep the glass on the box while it eases somewhere new.
  useEffect(() => {
    glassLiveFor(SETTLE_MS);
  }, [win.x, win.y, win.w, win.h, win.max, win.min, onGlass, slot?.y, slot?.h, area.h, area.fh, area.snug]);

  // Where the dock's icon is, so opening grows the window out of it and
  // minimising or closing (0.6.28) shrinks it back in.
  useLayoutEffect(() => {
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
  }, [win.min, win.closing, app]);

  // Zoomed: the desktop down to the screen's bottom (the dock hides, 0.6.28),
  // inset by the dock's gap so the corners stay concentric.
  // Unzoomed, the box is kept inside the area (boxIn).
  // (0.6.40) On the Duo's split view, its half of the screen.
  const rect = slot ?? boxIn(win, area);
  // There, zooming fills the screen: the other side goes into the dock.
  const zoomIt = slot ? fillScreen : toggleZoom;

  const screenScale = () => {
    const sc = ref.current?.closest('[data-screen]');
    const r = sc?.getBoundingClientRect();
    if (!sc || !r || !r.width || !r.height) return [1, 1];
    return [sc.offsetWidth / r.width, sc.offsetHeight / r.height];
  };

  const startDrag = e => {
    if (e.button !== 0 || e.target.closest('button, [data-lights]') || win.max) return;
    e.preventDefault();
    focusApp(app);
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = rect.x;
    const oy = rect.y;
    const [kx, ky] = screenScale();
    const el = e.currentTarget;
    const winEl = ref.current;
    el.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setOsDragging(true);
    setDragging(true);
    let lastX = ox;
    let lastY = oy;
    let lastOver = null;
    let rafId = 0;
    // Read before any write: no layout read per pointer move.
    const boxes = siblingBoxes(winEl);
    const apply = () => {
      rafId = 0;
      if (!winEl) return;
      const dx = lastX - ox;
      const dy = lastY - oy;
      winEl.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      const o = overBoxes(boxes, lastX, lastY, rect.w, rect.h);
      if (o !== lastOver) setLiveOver((lastOver = o));
      setGlassDragOffset(winEl, dx, dy);
    };
    const move = ev => {
      const s = area.scale ?? 1;
      lastX = Math.round(Math.min(area.x + area.w - 80 * s, Math.max(area.x + 80 * s - rect.w, ox + (ev.clientX - sx) * kx)));
      lastY = Math.round(Math.min(area.y + area.h - 40 * s, Math.max(area.y, oy + (ev.clientY - sy) * ky)));
      if (!rafId) rafId = requestAnimationFrame(apply);
    };
    const up = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      draggingRef.current = false;
      setOsDragging(false);
      // The new place goes in with the transform's removal, resolved while
      // transitions are still off: committed after them, the transform eased
      // back as left/top eased forward, on other curves (the drop shook).
      if (winEl) {
        winEl.style.left = `${lastX}px`;
        winEl.style.top = `${lastY}px`;
        winEl.style.transform = '';
        void winEl.offsetLeft;
        clearGlassLive(winEl);
      }
      if (lastX !== ox || lastY !== oy) moveApp(app, lastX, lastY);
      setLiveOver(null);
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
    const o = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
    const [kx, ky] = screenScale();
    const el = e.currentTarget;
    const winEl = ref.current;
    el.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setOsDragging(true);
    setDragging(true);
    let last = { x: o.x, y: o.y, w: o.w, h: o.h };
    let lastOver = null;
    let rafId = 0;
    const boxes = siblingBoxes(winEl);
    const apply = () => {
      rafId = 0;
      if (!winEl) return;
      winEl.style.left = `${last.x}px`;
      winEl.style.top = `${last.y}px`;
      winEl.style.width = `${last.w}px`;
      winEl.style.height = `${last.h}px`;
      const ov = overBoxes(boxes, last.x, last.y, last.w, last.h);
      if (ov !== lastOver) setLiveOver((lastOver = ov));
      setGlassLiveBox(winEl, { left: last.x, top: last.y, width: last.w, height: last.h });
    };
    const move = ev => {
      const s = area.scale ?? 1;
      const minW = MIN_W * s;
      const minH = MIN_H * s;
      const dx = (ev.clientX - sx) * kx;
      const dy = (ev.clientY - sy) * ky;
      const r = { ...o };
      if (edge.includes('e')) r.w = Math.max(minW, o.w + dx);
      if (edge.includes('s')) r.h = Math.max(minH, Math.min(area.y + area.h - o.y, o.h + dy));
      if (edge.includes('w')) {
        r.w = Math.max(minW, o.w - dx);
        r.x = o.x + o.w - r.w;
      }
      if (edge.includes('n')) {
        const top = Math.max(area.y, Math.min(o.y + o.h - minH, o.y + dy));
        r.h = o.h + o.y - top;
        r.y = top;
      }
      last = {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.w),
        h: Math.round(r.h),
      };
      if (!rafId) rafId = requestAnimationFrame(apply);
    };
    const up = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        apply();
      }
      draggingRef.current = false;
      setOsDragging(false);
      if (winEl) clearGlassLive(winEl);
      if (last.x !== o.x || last.y !== o.y || last.w !== o.w || last.h !== o.h) {
        resizeApp(app, last);
      }
      setLiveOver(null);
      setDragging(false);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const toIcon = toDock && `translate(${toDock.x - (rect.x + rect.w / 2)}px, ${toDock.y - (rect.y + rect.h / 2)}px) scale(0.06)`;
  const minStyle = win.min && toIcon ? { transform: toIcon } : null;

  // (0.6.28) Open out of the dock's icon and close back into it, with the
  // Web Animations API: a CSS animation holding transform blocked the
  // minimise transition, and a closing window has no later state to
  // transition to.
  const opened = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !toIcon || opened.current) return;
    opened.current = true;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // (0.6.58) The glass under it read again once it's grown: its box was
    // cached mid-animation, so the window's body (the GL pane) could stay
    // the size of the icon, the wallpaper showing through the window.
    glassLiveFor(480);
    el.animate(
      [
        { transform: toIcon, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 380, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
    ).onfinish = () => {
      glassLiveFor(120);
      kickGlass();
    };
  }, [toIcon]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !win.closing || !toIcon) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.style.opacity = '0';
      return;
    }
    el.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: toIcon, opacity: 0 },
      ],
      { duration: 280, easing: 'cubic-bezier(0.4, 0, 0.7, 0.2)', fill: 'forwards' },
    );
  }, [win.closing]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section
      ref={setRef}
      className={styles.window}
      data-glass={onGlass ? 'gl' : 'css'}
      data-focused={focused || undefined}
      data-min={win.min || undefined}
      data-closing={win.closing || undefined}
      data-max={win.max || undefined}
      data-covered={covered || undefined}
      // (0.6.40) A wheel or trackpad scroll over an app stays in it: it
      // scrolls the app's content or does nothing, never glides the page
      // to the house (SmoothScroll.jsx, `OWNS_SCROLL`).
      data-owns-scroll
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
      <div className={styles.titlebar} onPointerDown={startDrag} onDoubleClick={() => zoomIt(app)}>
        <Lights app={app} max={win.max} filled={Boolean(slot)} duo={duo} onZoom={zoomIt} />
        <h2 className={styles.title}>{APPS[app].title}</h2>
      </div>
      <div className={styles.body} style={zoom !== 1 ? { zoom, '--zoom': zoom } : undefined}>
        <WindowGlass.Provider value={onGlass}>
          <AppBody app={app} widthPx={rect.w / zoom} />
        </WindowGlass.Provider>
      </div>
      {!win.max &&
        EDGES.map(edge => (
          <div key={edge} className={styles.edge} data-edge={edge} onPointerDown={startResize(edge)} aria-hidden="true" />
        ))}
    </section>
  );
});
