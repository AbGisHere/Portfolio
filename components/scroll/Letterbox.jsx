'use client';

import { useEffect, useRef } from 'react';
import { getDescent, subscribeDescent } from './descent';
import styles from './Letterbox.module.css';
import SpeedLines from './SpeedLines';

// (0.6.19) Film bars on the two journeys: the mountain tops down
// onto the desk, and the laptop round to the house. A pure function of the
// scroll's progress, like the camera: no clock of its own, and it reverses
// when scrolling back. The bars are open before each rest (desk .5,
// contact .96) so the desk and the pool always sit at full frame.

const FILM = 2.39;
// On portrait frames 2.39:1 would leave a strip: cap each bar's share.
const MAX_BAR = 0.17;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How closed the bars are, 0 (full frame) to 1 (film), at a progress. */
export function letterboxAt({ about = 0, desk = 0, contact = 0 }) {
  if (contact > 0) {
    return smooth(0.03, 0.12, contact) * (1 - smooth(0.84, 0.94, contact));
  }
  if (desk > 0) return 1 - smooth(0.36, 0.48, desk);
  return smooth(0, 0.1, about);
}

export default function Letterbox() {
  const top = useRef(null);
  const bottom = useRef(null);

  useEffect(() => {
    const apply = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const film = Math.max(0, (h - w / FILM) / 2 / h);
      const share = Math.min(film, MAX_BAR) * letterboxAt(getDescent());
      const t = `scaleY(${share.toFixed(4)})`;
      if (top.current) top.current.style.transform = t;
      if (bottom.current) bottom.current.style.transform = t;
    };
    apply();
    const off = subscribeDescent(apply);
    window.addEventListener('resize', apply);
    return () => {
      off();
      window.removeEventListener('resize', apply);
    };
  }, []);

  return (
    <div className={styles.letterbox} aria-hidden="true">
      <SpeedLines styles={styles} />
      <div ref={top} className={`${styles.bar} ${styles.top}`} />
      <div ref={bottom} className={`${styles.bar} ${styles.bottom}`} />
    </div>
  );
}
