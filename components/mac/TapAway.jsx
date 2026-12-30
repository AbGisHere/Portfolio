'use client';

import { useRef } from 'react';

/**
 * (2026-12-30) Behind an open panel on a touch screen: a tap elsewhere only
 * shuts the panel, and never reaches what's under it (a file, the dock, a
 * framed site). It shuts on the click, not on the press: with the cover gone
 * by then, a phone would give the click to what's underneath. Drawn inside the
 * menu bar (its stacking keeps it over the windows and the dock, under the
 * panels); `[data-tap-away]` tells the bar's own listeners to leave it be.
 */
const MOVED = 24; // px: a drag, which no click follows

export default function TapAway({ onAway }) {
  const from = useRef(null);
  return (
    <div
      data-tap-away
      aria-hidden="true"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: -2, height: 'calc(var(--mm) * 500)', pointerEvents: 'auto', touchAction: 'none' }}
      onPointerDown={e => {
        from.current = [e.clientX, e.clientY];
      }}
      onPointerUp={e => {
        const p = from.current;
        if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) > MOVED) onAway();
      }}
      onPointerCancel={onAway}
      onClick={onAway}
    />
  );
}
