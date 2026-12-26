'use client';

import { useEffect, useRef, useState } from 'react';
import { setOsDragging } from './glassStore';
import { closeSide, goHome, setSplitAt, togglePair } from './splitStore';
import styles from './DuoSplit.module.css';

/** CSS px per client px: the OS may sit under a matrix3d (DuoScreen.jsx). */
function scaleY(el) {
  const sc = el?.closest('[data-screen]');
  const r = sc?.getBoundingClientRect();
  return sc && r?.height ? sc.offsetHeight / r.height : 1;
}

/**
 * (0.6.40) The divider on the Duo's fold, between the two apps of a split.
 * Dragged, it stops wherever it's let go (each side keeps 28 mm); pulled on
 * to within 14 mm of an edge, it closes that side's app. A tap pairs them
 * (opening either opens both) or unpairs them.
 */
export function FoldDivider({ fold, area, height, paired }) {
  const ref = useRef(null);
  const cleanupRef = useRef(null);
  const [drag, setDrag] = useState(null); // { over, side }: past the stops, and the side it would close

  useEffect(() => () => cleanupRef.current?.(), []);

  const down = e => {
    if (e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    cleanupRef.current?.();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const screen = el.closest('[data-screen]');
    const sy = e.clientY;
    const k = scaleY(el);
    const mm = area.gap / 1.6;
    const slop = Math.max(6 * (mm / 5.64), area.gap); // (5.64 px a mm at the Duo's full 626)
    // Each side keeps at least 28 mm; dragged past that toward an edge, to
    // within 14 mm of it, that side closes on release.
    const lo = area.y + area.gap + 28 * mm;
    const hi = height - area.gap - 28 * mm;
    const closeTop = area.y + 14 * mm;
    const closeBottom = height - 14 * mm;
    const start = fold;
    let y = start;
    let moved = false;
    let raf = 0;
    setOsDragging(true);
    screen?.setAttribute('data-fold-drag', '');
    const sideAt = v => (v < closeTop ? 'top' : v > closeBottom ? 'bottom' : null);
    const apply = () => {
      raf = 0;
      const at = Math.min(hi, Math.max(lo, y));
      setSplitAt(at / height);
      const over = y - at;
      setDrag({ over, side: sideAt(y) });
    };
    const move = ev => {
      y = Math.min(height, Math.max(area.y, start + (ev.clientY - sy) * k));
      if (Math.abs(y - start) > slop) moved = true;
      if (moved && !raf) raf = requestAnimationFrame(apply);
    };
    const cleanup = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      screen?.removeAttribute('data-fold-drag');
      setOsDragging(false);
      if (cleanupRef.current === cleanup) cleanupRef.current = null;
    };
    const up = ev => {
      cleanup();
      setDrag(null);
      if (ev.type === 'pointercancel') return;
      if (!moved) return void togglePair();
      const side = sideAt(y);
      if (side) closeSide(side);
      else setSplitAt(Math.min(hi, Math.max(lo, y)) / height);
    };
    cleanupRef.current = cleanup;
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return (
    <div
      ref={ref}
      className={styles.divider}
      data-paired={paired || undefined}
      data-dragging={drag ? '' : undefined}
      data-closes={drag?.side}
      style={{
        left: area.x,
        width: area.w,
        top: fold - area.gap * 2,
        height: area.gap * 4,
        transform: drag?.over ? `translate3d(0, ${drag.over}px, 0)` : undefined,
      }}
    >
      <button
        type="button"
        className={styles.handle}
        aria-label={paired ? 'Unpair these two apps' : 'Pair these two apps: opening one opens both'}
        aria-pressed={paired}
        onPointerDown={down}
        onKeyDown={e => {
          // Arrows move it 5% of the screen; with Shift, close that side.
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          const up = e.key === 'ArrowUp';
          if (e.shiftKey) return void closeSide(up ? 'top' : 'bottom');
          const mm = area.gap / 1.6;
          const at = Math.min(height - area.gap - 28 * mm, Math.max(area.y + area.gap + 28 * mm, fold + (up ? -0.05 : 0.05) * height));
          setSplitAt(at / height);
        }}
        onClick={e => {
          // Keyboard only: a pointer's tap is handled on pointerup.
          if (e.detail === 0) togglePair();
        }}
      >
        <span className={styles.pill} aria-hidden="true" />
      </button>
      {drag?.side && <div className={styles.shade} data-side={drag.side} aria-hidden="true" />}
    </div>
  );
}

/**
 * (0.6.40) The Duo's home bar, under whatever app is open: a swipe up goes
 * home (every app put away into the dock).
 */
export function HomeBar({ area, height }) {
  const endRef = useRef(null);
  useEffect(() => () => endRef.current?.(), []);
  const down = e => {
    if (e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    endRef.current?.();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sy = e.clientY;
    const k = scaleY(el);
    const need = area.gap * 3;
    let done = false;
    const end = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      if (endRef.current === end) endRef.current = null;
    };
    const move = ev => {
      if (done || (sy - ev.clientY) * k < need) return;
      done = true;
      end();
      goHome();
    };
    endRef.current = end;
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };

  return (
    <div
      className={styles.home}
      style={{ left: area.x, width: area.w, top: height - area.gap * 3.5, height: area.gap * 3.5 }}
      onPointerDown={down}
    >
      <button type="button" className={styles.homeKey} aria-label="Go home" onClick={e => e.detail === 0 && goHome()}>
        <span className={styles.bar} aria-hidden="true" />
      </button>
    </div>
  );
}
