'use client';

import { useEffect, useRef } from 'react';
import { getDescent, subscribeDescent } from './descent';
import { letterboxAt, letterboxShare, seeScreen } from './letterbox';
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
    let w = window.innerWidth;
    let h = window.innerHeight;
    let lastShare = null;
    let lastH = -1;
    const apply = () => {
      const share = letterboxShare(w, h, getDescent());
      const q = share.toFixed(4);
      if (q === lastShare && h === lastH) return;
      lastShare = q;
      lastH = h;
      const t = `scaleY(${q})`;
      if (top.current) top.current.style.transform = t;
      if (bottom.current) bottom.current.style.transform = t;
      // Fully open: the bars leave rendering altogether.
      const vis = share === 0 ? 'hidden' : 'visible';
      if (top.current) top.current.style.visibility = vis;
      if (bottom.current) bottom.current.style.visibility = vis;
    };
    const onResize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      seeScreen(w, h);
      apply();
    };
    seeScreen(w, h);
    apply();
    const off = subscribeDescent(apply);
    window.addEventListener('resize', onResize);
    return () => {
      off();
      window.removeEventListener('resize', onResize);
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
