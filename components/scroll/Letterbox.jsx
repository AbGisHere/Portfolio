'use client';

import { useEffect, useRef } from 'react';
import { getDescent, subscribeDescent } from './descent';
import { letterboxAt, letterboxShare } from './letterbox';
import styles from './Letterbox.module.css';
import SpeedLines from './SpeedLines';

// (0.6.19) Film bars on the two journeys: the mountain tops down
// onto the desk, and the laptop round to the house. A pure function of the
// scroll's progress, like the camera: no clock of its own, and it reverses
// when scrolling back. The bars are open before each rest (desk .5,
// contact .96) so the desk and the pool always sit at full frame.

export { letterboxAt };

export default function Letterbox() {
  const top = useRef(null);
  const bottom = useRef(null);

  useEffect(() => {
    const apply = () => {
      const share = letterboxShare(window.innerWidth, window.innerHeight, getDescent());
      const t = `scaleY(${share.toFixed(4)})`;
      if (top.current) top.current.style.transform = t;
      if (bottom.current) bottom.current.style.transform = t;
      // Fully open: the bars leave rendering altogether.
      const vis = share === 0 ? 'hidden' : 'visible';
      if (top.current) top.current.style.visibility = bottom.current.style.visibility = vis;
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
