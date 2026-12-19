'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { DUO_MM, getDuoSpot, subscribeDuoSpot } from '../gradient/screenSpot';
import { quadMatrix } from './quadMatrix';
import { setOsLive } from './osLive';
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
    let lastVis = '';
    let lastOp = '';
    let lastPe = '';
    let lastWc = '';
    let lastLive = null;
    let lastTf = '';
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
        if (lastVis !== 'hidden') el.style.visibility = (lastVis = 'hidden');
        if (lastOp !== '0') el.style.opacity = (lastOp = '0');
        if (lastPe !== 'none') el.style.pointerEvents = (lastPe = 'none');
        if (lastLive !== false) setOsLive('duo', (lastLive = false));
        if (lastWc !== 'auto') el.style.willChange = (lastWc = 'auto');
        return;
      }
      const op = String(spot.ui);
      const pe = spot.ui > 0.4 ? 'auto' : 'none';
      const osOn = spot.ui > 0.4;
      const wc = spot.ui >= 1 ? 'transform' : 'transform, opacity';
      const tf = quadMatrix(EMBED.w, EMBED.h, spot.q);
      if (lastVis !== 'visible') el.style.visibility = (lastVis = 'visible');
      if (lastWc !== wc) el.style.willChange = (lastWc = wc);
      if (lastOp !== op) el.style.opacity = (lastOp = op);
      if (lastPe !== pe) el.style.pointerEvents = (lastPe = pe);
      if (lastLive !== osOn) setOsLive('duo', (lastLive = osOn));
      if (lastTf !== tf) el.style.transform = (lastTf = tf);
    };
    place(getDuoSpot());
    const off = subscribeDuoSpot(place);
    return () => {
      off();
      setOsLive('duo', false);
    };
  }, []);

  // (0.6.53) And mounted, paused and hidden, in idle time once it's here:
  // built as the screen first woke, at the end of the first glide, it cost
  // that glide a 300 ms frame (iPhone 16; the second glide was clean).
  useEffect(() => {
    let off = false;
    let id = null;
    const ric = typeof window.requestIdleCallback === 'function';
    loadPhone()
      .then(() => {
        if (off) return;
        id = ric ? window.requestIdleCallback(() => setSeen(true)) : setTimeout(() => setSeen(true), 300);
      })
      .catch(() => {});
    return () => {
      off = true;
      if (id !== null) (ric ? window.cancelIdleCallback(id) : clearTimeout(id));
    };
  }, []);

  return (
    <div ref={ref} className={styles.screen} style={{ width: EMBED.w, height: EMBED.h, visibility: 'hidden' }}>
      {seen && <MacDesktop embed={EMBED} paused={!live} duo />}
    </div>
  );
}
