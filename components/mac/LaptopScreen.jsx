'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { getScreenSpot, SCREEN_MM, subscribeScreenSpot } from '../gradient/screenSpot';
import { quadMatrix } from './quadMatrix';
import { setOsLive } from './osLive';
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
        setOsLive('laptop', false);
        el.style.willChange = 'auto';
        return;
      }
      el.style.visibility = 'visible';
      el.style.willChange = 'transform, opacity';
      el.style.opacity = String(spot.ui);
      el.style.pointerEvents = spot.ui > 0.4 ? 'auto' : 'none';
      setOsLive('laptop', spot.ui > 0.4);
      el.style.transform = quadMatrix(EMBED.w, EMBED.h, spot.q);
    };
    place(getScreenSpot());
    const off = subscribeScreenSpot(place);
    return () => {
      off();
      setOsLive('laptop', false);
    };
  }, []);

  // (0.6.29) Fetch the OS's code on the way down to the desk (LaptopScreen
  // itself mounts once the descent starts on a landscape viewport), so the
  // first time the screen wakes the dock and menu bar are ready with the
  // wallpaper instead of arriving a moment after it.
  useEffect(() => {
    loadDesktop();
  }, []);

  return (
    <div ref={ref} className={styles.screen} style={{ width: EMBED.w, height: EMBED.h, visibility: 'hidden' }}>
      {seen && <MacDesktop embed={EMBED} paused={!live} />}
    </div>
  );
}
