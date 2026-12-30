'use client';

import { useLayoutEffect, useRef } from 'react';
import GlassButton from './GlassButton';
import { glassLiveFor, kickGlass } from './glassStore';
import { osReduceMotion } from './motionStore';
import styles from './Choice.module.css';

/**
 * One of a few: a piece of gold glass under the picked one, that slides
 * (0.6.79; Settings' own until 2026-12-30). `options`: [[id, what it shows,
 * its name when that's a drawing]]. `bar`: beside other controls in an app's
 * bar, of their glass and height (GlassButton.jsx, `even`).
 */
const SLIDE_MS = 380; // Choice.module.css, `.picked`
export default function Choice({ label, options, value, onPick, bar = false, className = '' }) {
  const at = options.findIndex(([id]) => id === value);
  const was = useRef(at);
  useLayoutEffect(() => {
    if (was.current === at) return;
    was.current = at;
    // The WebGL glass follows it all the way (glassStore.js).
    glassLiveFor(osReduceMotion() ? 0 : SLIDE_MS + 80);
  }, [at]);
  const Box = bar ? GlassButton : 'div';
  return (
    <Box {...(bar ? { as: 'div', even: true } : null)} className={`${styles.choice} ${className}`} data-bar={bar || undefined} role="group" aria-label={label} data-still={osReduceMotion() || undefined} style={{ '--n': options.length, '--at': at }}>
      <GlassButton as="span" gold even={bar} className={styles.picked} aria-hidden="true" onTransitionEnd={() => kickGlass()} />
      {options.map(([id, shown, name]) => (
        <button key={id} type="button" aria-pressed={value === id} aria-label={name} title={name} onClick={() => onPick(id)}>
          {shown}
        </button>
      ))}
    </Box>
  );
}
