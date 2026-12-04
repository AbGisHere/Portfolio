'use client';

import { useEffect, useRef, useState } from 'react';
import { useTheme } from './ThemeProvider';
import { getSunSpot, subscribeSunSpot } from './gradient/sunSpot';
import styles from './SunToggle.module.css';

/**
 * Hit target over the sun the MIST recipe paints into the scene.
 *
 * The renderers place it at:
 *   x = mist.sun%  of width, kept 1.5r clear of either edge
 *   y = max(0.10, clamp(glintHorizon, 0.14, 0.62) - 0.11)  of height
 *   r = 0.052  of height
 * so the same numbers position this button (the edge clamp lives in
 * SunToggle.module.css, in container units). Clicking swaps day/night, which
 * also moves the sun — Dusk ember puts it at 28%, Moonlit at 76%.
 *
 * The button doesn't follow the sun's arc: it jumps straight to where the sun
 * will land and ignores clicks until the switch has finished
 * (`transition.ms`).
 *
 * It works at any scroll (0.2.3). Once a renderer has painted, it sits on the
 * painted body, which the descent moves as it sets (gradient/sunSpot.js):
 * written straight to the element as CSS variables, not through React state,
 * so scrolling never re-renders it. The recipe's numbers above only place it
 * before then. Off the frame, it's hidden (0.3.11).
 */
export default function SunToggle({ recipe }) {
  const { theme, toggle } = useTheme();
  const night = theme === 'night';
  const [busy, setBusy] = useState(false);
  const first = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    const el = button.current;
    const box = el.parentElement;
    // (0.5.10) The box's size kept from a ResizeObserver, so a frame never
    // reads layout right after writing it; unchanged spots write nothing.
    let size = box ? [box.clientWidth, box.clientHeight] : null;
    let last = null;
    const apply = spot => {
      if (!spot) return;
      // (0.3.11) Where the descent has taken the body off the frame, the
      // target leaves the page (and the tab order) with it. Check hidden
      // before touching style properties so off-screen scroll frames do zero
      // CSS variable writes or style recalculations.
      const hidden = !!size && (spot.x < 0 || spot.y < 0 || spot.x > size[0] || spot.y > size[1]);
      if (el.hidden !== hidden) el.hidden = hidden;
      if (hidden) return;
      const qx = Math.round(spot.x * 4) / 4;
      const qy = Math.round(spot.y * 4) / 4;
      if (last && last.x === qx && last.y === qy) return;
      last = { x: qx, y: qy };
      if (!('spotted' in el.dataset)) el.dataset.spotted = '';
      el.style.setProperty('--spot-x', `${spot.x}px`);
      el.style.setProperty('--spot-y', `${spot.y}px`);
    };
    const ro = box && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          size = [box.clientWidth, box.clientHeight];
          last = null;
          apply(getSunSpot());
        })
      : null;
    ro?.observe(box);
    apply(getSunSpot());
    const off = subscribeSunSpot(apply);
    return () => {
      off();
      ro?.disconnect();
    };
  }, []);

  useEffect(() => {
    // Only a real switch, not the stored theme read on load (nor Strict
    // Mode's second run).
    if (first.current === theme) return undefined;
    const was = first.current;
    first.current = theme;
    if (was === null) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    setBusy(true);
    const id = setTimeout(() => setBusy(false), recipe.transition?.ms ?? 1250);
    return () => clearTimeout(id);
  }, [theme, recipe]);

  const horizon = Math.max(0.14, Math.min(0.62, recipe.glintHorizon ?? 0.42));

  const style = {
    '--sun-x': `${recipe.mist?.sun ?? 50}%`,
    '--sun-top': `${Math.max(0.1, horizon - 0.11) * 100}%`,
  };

  return (
    <button
      ref={button}
      type="button"
      className={styles.toggle}
      style={style}
      onClick={busy ? undefined : toggle}
      aria-disabled={busy || undefined}
      data-busy={busy || undefined}
      data-sun-toggle=""
      aria-label={night ? 'Moon — switch to day' : 'Sun — switch to night'}
    />
  );
}
