'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getDuoRest, subscribeDuoRest } from '../gradient/screenSpot';
import { useKeyboardCover } from '../mac/keyboard';
import { goOn, subscribeHeld } from './cue';
import { getDescent, isGliding, isPinned, subscribeDescent } from './descent';
import { getHouseReadiness, subscribeHouseReadiness } from './houseReadiness';
import { CONTACT_STOPS } from './stops';
import styles from './ScrollCue.module.css';

/**
 * (2026-12-31) Under the Duo, on the desk: that there's a house to go on to.
 * The phone fills most of the frame and its apps keep their own swipes, so
 * nothing told a visitor the page went on. It comes once the house is ready
 * (a swipe before that is held, and gets told so here), goes with the glide,
 * and for good once the house has been seen. A tap goes there too.
 */
const REST_MS = 900;
const HELD_MS = 4000;
const RIM = 0.035; // the device's edge under its screen, in screen widths

const waiting = s => s === 'loading' || s === 'mesh-ready';
const atDevice = d => (d.desk ?? 0) >= 1 && Math.abs((d.contact ?? 0) - CONTACT_STOPS[0]) < 0.004;

export default function ScrollCue() {
  const status = useSyncExternalStore(subscribeHouseReadiness, getHouseReadiness, () => 'idle');
  const typing = useKeyboardCover() > 0;
  const [rested, setRested] = useState(false);
  const [seen, setSeen] = useState(false);
  const [held, setHeld] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (isPinned()) return undefined;
    let timer = 0;
    const look = () => {
      const d = getDescent();
      if (d.contact > 0.8) setSeen(true);
      clearTimeout(timer);
      if (!atDevice(d)) return void setRested(false);
      const settle = () => {
        if (isGliding()) timer = setTimeout(settle, 200);
        else setRested(true);
      };
      timer = setTimeout(settle, REST_MS);
    };
    look();
    const off = subscribeDescent(look);
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    let timer = 0;
    const off = subscribeHeld(() => {
      setHeld(true);
      clearTimeout(timer);
      timer = setTimeout(() => setHeld(false), HELD_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  // Halfway between the device and the foot of what shows.
  useEffect(() => {
    const place = () => {
      const q = getDuoRest();
      const el = ref.current;
      if (!el || !q) return;
      const foot = Math.max(q[5], q[7]) + (q[4] - q[6]) * RIM;
      el.style.top = `${Math.round(Math.min((foot + window.innerHeight) / 2, window.innerHeight - 30))}px`;
    };
    place();
    const off = subscribeDuoRest(place);
    window.addEventListener('resize', place);
    return () => {
      off();
      window.removeEventListener('resize', place);
    };
  }, []);

  const wait = waiting(status);
  // Held over the desk too, a stop earlier, while the house's shape loads.
  const on = !typing && (wait ? held : rested && !seen);
  return (
    <div ref={ref} className={styles.cue} data-scroll-cue={on ? (wait ? 'wait' : 'go') : 'off'} inert={!on || undefined}>
      <span className={styles.wait} role="status">
        {on && wait ? (rested ? 'Getting the house ready…' : 'Still loading…') : ''}
      </span>
      <button type="button" className={styles.go} onClick={goOn} tabIndex={wait ? -1 : undefined} aria-hidden={wait || undefined}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.5 10 8 5.5l4.5 4.5" />
        </svg>
        Swipe up to the house
      </button>
    </div>
  );
}
