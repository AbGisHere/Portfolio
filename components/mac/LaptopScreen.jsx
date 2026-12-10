'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { getScreenSpot, SCREEN_MM, subscribeScreenSpot } from '../gradient/screenSpot';
import { getDescent, subscribeDescent } from '../scroll/descent';
import styles from './LaptopScreen.module.css';

// The OS loads only once the laptop first wakes, in its own chunk.
const loadDesktop = () => import('./MacDesktop');
const MacDesktop = dynamic(loadDesktop, { ssr: false });

/**
 * The OS at the 14-inch MacBook Pro's own size in points (1512 wide), so
 * its type and controls are real-Mac sized before the camera's projection.
 */
const W = 1512;
const MM_PX = W / SCREEN_MM.w;
const EMBED = { w: W, h: Math.round(SCREEN_MM.h * MM_PX), mm: MM_PX };

/**
 * The CSS matrix3d taking the box (0,0)–(w,h) onto the quad `q`
 * ([x0,y0, x1,y1, x2,y2, x3,y3]: top-left, top-right, bottom-right,
 * bottom-left): the projective map of the unit square onto the quad,
 * after a scale from the box to the unit square.
 */
function quadMatrix(w, h, q) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const hh = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + hh * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + hh * y3;
  // Columns of the 4×4, the unit square's u, v scaled by the box's size.
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
}

/**
 * (0.6.1) The OS on the real site: MacDesktop at the laptop's own size,
 * pinned onto the desk laptop's screen as the camera sees it (corners from
 * ../gradient/screenSpot.js, published by the renderer each rebuild), real
 * DOM so its text is crawlable and clickable. It fades in as the lid lifts
 * and the screen wakes, and pauses its frames while the laptop's out of view.
 */
export default function LaptopScreen() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let wasShown = false;
    let wasSeen = false;
    const place = spot => {
      const el = ref.current;
      const show = Boolean(spot && spot.ui > 0.001);
      if (show !== wasShown) {
        wasShown = show;
        setLive(show);
      }
      if (show && !wasSeen) {
        wasSeen = true;
        setSeen(true);
      }
      if (!el) return;
      if (!show) {
        el.style.visibility = 'hidden';
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        el.style.willChange = 'auto';
        return;
      }
      el.style.visibility = 'visible';
      el.style.willChange = 'transform, opacity';
      el.style.opacity = String(spot.ui);
      el.style.pointerEvents = spot.ui > 0.4 ? 'auto' : 'none';
      el.style.transform = quadMatrix(EMBED.w, EMBED.h, spot.q);
    };
    place(getScreenSpot());
    return subscribeScreenSpot(place);
  }, []);

  // (0.6.29) Fetch the OS's code on the way down to the desk, so the first
  // time the screen wakes the dock and menu bar are ready with the wallpaper
  // instead of arriving a moment after it.
  useEffect(() => {
    let fetched = false;
    const check = s => {
      if (fetched || !(s.desk > 0)) return;
      fetched = true;
      loadDesktop();
    };
    check(getDescent());
    const off = subscribeDescent(check);
    return off;
  }, []);

  return (
    <div ref={ref} className={styles.screen} style={{ width: EMBED.w, height: EMBED.h, visibility: 'hidden' }}>
      {seen && <MacDesktop embed={EMBED} paused={!live} />}
    </div>
  );
}
