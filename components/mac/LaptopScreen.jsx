'use client';

import dynamic from 'next/dynamic';
import { loadRetry } from '../loadRetry';
import { useEffect, useRef, useState } from 'react';
import { getScreenSpot, SCREEN_MM, subscribeScreenSpot, subscribeOsPrepaint } from '../gradient/screenSpot';
import { quadMatrix } from './quadMatrix';
import { setOsLive } from './osLive';
import styles from './LaptopScreen.module.css';

// The OS loads only once the laptop first wakes, in its own chunk.
const loadDesktop = () => import('./MacDesktop');
const MacDesktop = dynamic(loadRetry(loadDesktop), { ssr: false });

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
  const wrapRef = useRef(null);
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
    // The wrapper's opacity, set only for the last step of the unseen paint.
    const unwrap = () => {
      const wr = wrapRef.current;
      if (wr && wr.style.opacity) {
        wr.style.opacity = '';
        wr.style.willChange = '';
      }
    };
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
        if (lastLive !== false) setOsLive('laptop', (lastLive = false));
        if (lastWc !== 'auto') el.style.willChange = (lastWc = 'auto');
        return;
      }
      if (el.inert) el.inert = false;
      unwrap();
      const op = String(spot.ui);
      const pe = spot.ui > 0.4 ? 'auto' : 'none';
      const osOn = spot.ui > 0.4;
      const wc = spot.ui >= 1 ? 'transform' : 'transform, opacity';
      const tf = quadMatrix(EMBED.w, EMBED.h, spot.q);
      if (lastVis !== 'visible') el.style.visibility = (lastVis = 'visible');
      if (lastWc !== wc) el.style.willChange = (lastWc = wc);
      if (lastOp !== op) el.style.opacity = (lastOp = op);
      if (lastPe !== pe) el.style.pointerEvents = (lastPe = pe);
      if (lastLive !== osOn) setOsLive('laptop', (lastLive = osOn));
      if (lastTf !== tf) el.style.transform = (lastTf = tf);
    };
    place(getScreenSpot());
    const off = subscribeScreenSpot(place);
    // (0.6.57) Painted once at rest, unseen (opacity 0.001 changes no pixel;
    // at 0 the browser skips the paint), where the screen viewpoint puts it,
    // then hidden again: its first paint otherwise lands mid-glide.
    let prepaintTimer = null;
    const offPrepaint = subscribeOsPrepaint(req => {
      const el = ref.current;
      if (!el || wasShown || req?.device !== 'laptop' || prepaintTimer !== null) return;
      el.inert = true; // unseen: out of the tab order and the accessibility tree
      el.style.willChange = (lastWc = 'transform, opacity');
      el.style.pointerEvents = (lastPe = 'none');
      el.style.opacity = (lastOp = '0.001');
      el.style.visibility = (lastVis = 'visible');
      // Each size the glide shows it at, 150 ms apiece, then hidden.
      let i = 0;
      const step = () => {
        if (wasShown) {
          prepaintTimer = null;
          el.inert = false;
          unwrap();
          return;
        }
        if (i < req.qs.length) {
          el.style.transform = (lastTf = quadMatrix(EMBED.w, EMBED.h, req.qs[i++]));
          prepaintTimer = setTimeout(step, i < req.qs.length ? 150 : 400);
          return;
        }
        // Then as it rests there at full opacity (drawn straight, tile by
        // tile, not through the fade's layer), the wrapper keeping it unseen.
        const wr = wrapRef.current;
        if (i === req.qs.length && wr) {
          i++;
          wr.style.willChange = 'opacity';
          wr.style.opacity = '0.001';
          el.style.opacity = (lastOp = '1');
          el.style.willChange = (lastWc = 'transform');
          prepaintTimer = setTimeout(step, 400);
          return;
        }
        prepaintTimer = null;
        el.inert = false;
        unwrap();
        place(null);
      };
      step();
    });
    return () => {
      off();
      offPrepaint();
      if (prepaintTimer !== null) clearTimeout(prepaintTimer);
      setOsLive('laptop', false);
    };
  }, []);

  // (0.6.29) Fetch the OS's code on the way down to the desk (LaptopScreen
  // itself mounts once the descent starts on a landscape viewport), so the
  // first time the screen wakes the dock and menu bar are ready with the
  // wallpaper instead of arriving a moment after it.
  // (0.6.53) And mounted, paused and hidden, in idle time once it's here:
  // built as the screen first woke, at the end of the first glide, it cost
  // that glide a 300 ms frame (iPhone 16; the second glide was clean).
  useEffect(() => {
    let off = false;
    let id = null;
    const ric = typeof window.requestIdleCallback === 'function';
    loadDesktop()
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
    <div ref={wrapRef} className={styles.wrap}>
      <div ref={ref} className={styles.screen} style={{ width: EMBED.w, height: EMBED.h, visibility: 'hidden' }}>
        {seen && <MacDesktop embed={EMBED} paused={!live} />}
      </div>
    </div>
  );
}
