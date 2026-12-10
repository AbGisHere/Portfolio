'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { DUO_MM, getDuoSpot, subscribeDuoSpot } from '../gradient/screenSpot';
import { getDescent, subscribeDescent } from '../scroll/descent';
import { quadMatrix } from './quadMatrix';
import styles from './LaptopScreen.module.css';

// The phone's OS loads on the way down to the desk, in its own chunk.
const loadPhone = () => import('./MacDesktop');
const MacDesktop = dynamic(loadPhone, { ssr: false });

/** The Duo's inner screen in its own points (626 wide). */
const W = 626;
const MM_PX = W / DUO_MM.w;
const EMBED = { w: W, h: Math.round(DUO_MM.h * MM_PX), mm: MM_PX };

/**
 * (0.6.30) The OS on the desk's iPhone Duo (portrait frames): the laptop's
 * own (MacDesktop, its Duo layout), laid on as LaptopScreen.jsx lays it: pinned onto the inner screen's
 * corners (the renderer's duo spot), fading in over the last of the
 * unfolding with the wallpaper's wake, its colours at the wallpaper's pace.
 */
export default function DuoScreen() {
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
    place(getDuoSpot());
    return subscribeDuoSpot(place);
  }, []);

  useEffect(() => {
    let fetched = false;
    const check = s => {
      if (fetched || !(s.desk > 0)) return;
      fetched = true;
      loadPhone();
    };
    check(getDescent());
    return subscribeDescent(check);
  }, []);

  return (
    <div ref={ref} className={styles.screen} style={{ width: EMBED.w, height: EMBED.h, visibility: 'hidden' }}>
      {seen && <MacDesktop embed={EMBED} paused={!live} duo />}
    </div>
  );
}
