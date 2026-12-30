'use client';

import { useEffect, useRef, useState } from 'react';
import { Card, WELCOME } from './Notifications';
import { glassLiveFor, useGlassFlat } from './glassStore';
import { osReduceMotion } from './motionStore';
import { usePanel } from './panelStore';
import { getSystem } from './systemStore';
import { useWindows } from './windowStore';
import styles from './Welcome.module.css';

/**
 * (2026-12-29) The first thing the desk's screen says: a notification that
 * comes in once a visitor has arrived, since a bare desktop didn't show that
 * it works, or where to start. It opens About. Once a page load, never over
 * something already open, and not in Focus; it leaves by itself (the pointer
 * or the focus on it holds it) and stays in Notification Centre.
 */
const SLIDE_MS = 480; // Welcome.module.css
const STAY_MS = 9000;
let said = false;

export default function Welcome({ duo, onOpenApp }) {
  const [at, setAt] = useState('off'); // 'off' | 'out' (beyond the edge) | 'in'
  const [held, setHeld] = useState(false);
  const { windows } = useWindows();
  const panel = usePanel();
  // On the laptop the bar's own menus are clear of it; what opens on the right
  // and Spotlight aren't.
  const under = duo ? Boolean(panel) : ['@cc', '@notes', '@battery', '@spotlight'].includes(panel);
  const busy = windows.length > 0 || under;
  const flat = useGlassFlat();
  const busyRef = useRef(busy);
  busyRef.current = busy;

  // After the camera has come to rest; on the Duo, after its first paints too
  // (rehearsal.js).
  useEffect(() => {
    if (said) return undefined;
    let raf = 0;
    const timer = setTimeout(() => {
      if (busyRef.current || getSystem().focus) return;
      said = true;
      setAt('out');
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          glassLiveFor(SLIDE_MS + 80);
          setAt('in');
        });
      });
    }, duo ? 2800 : 1500);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [duo]);

  const leave = () => {
    glassLiveFor(SLIDE_MS + 80);
    setAt(a => (a === 'in' ? 'leaving' : a));
  };
  useEffect(() => {
    if (at !== 'in') return undefined;
    if (busy) {
      leave();
      return undefined;
    }
    if (held) return undefined;
    const timer = setTimeout(leave, STAY_MS);
    return () => clearTimeout(timer);
  }, [at, busy, held]);
  useEffect(() => {
    if (at !== 'leaving') return undefined;
    const timer = setTimeout(() => setAt('off'), osReduceMotion() ? 0 : SLIDE_MS);
    return () => clearTimeout(timer);
  }, [at]);

  return (
    <div className={styles.place} role="status" data-duo={duo || undefined}>
      {at !== 'off' && (
        <ul
          className={styles.banner}
          data-in={at === 'in' || undefined}
          data-under={under || undefined}
          data-still={osReduceMotion() || undefined}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <Card n={WELCOME} over={busy || flat} onOpen={() => onOpenApp('about')} onDismiss={leave} />
        </ul>
      )}
    </div>
  );
}
