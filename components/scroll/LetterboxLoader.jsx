'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { loadRetry } from '../loadRetry';
import { getDescent, subscribeDescent } from './descent';
import { isIntroLocked, subscribeIntro } from './intro';

// Kept out of first-load JS and off the intro's mount path: loads on first
// non-zero scroll/pin, or as soon as the opening intro releases its lock.
const Letterbox = dynamic(loadRetry(() => import('./Letterbox')), { ssr: false });

const moved = d => (d.about ?? 0) > 0 || (d.desk ?? 0) > 0 || (d.contact ?? 0) > 0;

export default function LetterboxLoader() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (on) return undefined;
    if (moved(getDescent())) {
      setOn(true);
      return undefined;
    }
    let sawLock = isIntroLocked();
    const offDescent = subscribeDescent(d => {
      if (moved(d)) setOn(true);
    });
    const offIntro = subscribeIntro(locked => {
      if (locked) sawLock = true;
      else if (sawLock) setOn(true);
    });
    return () => {
      offDescent();
      offIntro();
    };
  }, [on]);

  return on ? <Letterbox /> : null;
}
