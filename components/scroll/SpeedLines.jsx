'use client';

import { useEffect, useRef } from 'react';
import { subscribeDescent } from './descent';
import { letterboxAt } from './Letterbox';

// (0.6.19) Cartoon speed lines: thin wedges pointing in from the
// frame's edges, shown while the camera moves fast on the two journeys.
// Strength comes from how fast the page moves (screens a second, the
// same measure on every stretch, so both journeys draw the same), times how
// closed the letterbox is, so they never show at the desk or the pool. No
// loop of its own: it updates on scroll frames, the fade out is a CSS
// transition, and the flicker is a CSS animation swapping two line sets.

const COUNT = 48;
// Screen heights a second for full strength: just under the glide's
// cruising speed (./viewpoints.js), so a glide shows them in full.
const FULL_SPEED = 1.2;
const MAX_OPACITY = 0.45;
// Smoothing of the strength between scroll frames (0 none, 1 frozen), for a
// frame of up to FRAME_MS; a longer one eases by as many frames as it took.
const EASE = 0.85;
const FRAME_MS = 1000 / 60;
// Stopped once no scroll frame has come for this long, or for three times
// the last frame where frames are slow. (0.6.65: at under 8 fps every frame
// came after the 120 ms, so a budget phone never saw the lines.)
const IDLE_MS = 120;
const IDLE_MAX_MS = 1200;

function wedges(w, h, seed) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.hypot(cx, cy) * 1.05;
  let d = '';
  for (let i = 0; i < COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const half = (0.002 + rand() * 0.006) * Math.PI;
    // Ellipse-ish inner edge, so lines stay near the frame's edges.
    const inner = 0.62 + rand() * 0.25;
    const ix = cx + Math.cos(a) * cx * inner * 1.1;
    const iy = cy + Math.sin(a) * cy * inner * 1.1;
    const p = t => `${(cx + Math.cos(t) * R).toFixed(1)},${(cy + Math.sin(t) * R).toFixed(1)}`;
    d += `M${ix.toFixed(1)},${iy.toFixed(1)}L${p(a - half)}L${p(a + half)}Z`;
  }
  return d;
}

export default function SpeedLines({ styles }) {
  const root = useRef(null);
  const svg = useRef(null);
  const a = useRef(null);
  const b = useRef(null);

  useEffect(() => {
    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      svg.current.setAttribute('viewBox', `0 0 ${w} ${h}`);
      a.current.setAttribute('d', wedges(w, h, 7));
      b.current.setAttribute('d', wedges(w, h, 1913));
    };
    draw();

    const total = () => window.scrollY / window.innerHeight;
    let last = total();
    let lastT = performance.now();
    let idle = 0;
    let off = 0;
    let strength = 0;
    let shown = 0;
    // At 0 the lines are hidden and their animation paused (`data-on` goes
    // once the fade out has run), so they cost nothing at rest.
    const FADE_MS = 400;
    const set = o => {
      if (o === shown) return;
      shown = o;
      const el = root.current;
      el.style.opacity = o.toFixed(3);
      clearTimeout(off);
      if (o > 0) el.dataset.on = '';
      else off = setTimeout(() => delete el.dataset.on, FADE_MS);
    };
    const onScroll = st => {
      const now = performance.now();
      const p = total();
      const ms = Math.max(1, now - lastT);
      const speed = (Math.abs(p - last) * 1000) / ms;
      last = p;
      lastT = now;
      // Outside the two journeys, nothing to do.
      const box = letterboxAt(st);
      if (box === 0 && shown === 0) {
        strength = 0;
        return;
      }
      const k = Math.min(1, speed / FULL_SPEED);
      const ease = EASE ** Math.max(1, Math.min(ms, IDLE_MAX_MS) / FRAME_MS);
      strength = strength * ease + k * k * (1 - ease);
      set(strength * box * MAX_OPACITY);
      clearTimeout(idle);
      idle = setTimeout(() => {
        strength = 0;
        set(0);
      }, Math.max(IDLE_MS, Math.min(3 * ms, IDLE_MAX_MS)));
    };
    const unsubscribe = subscribeDescent(onScroll);
    window.addEventListener('resize', draw);
    return () => {
      unsubscribe();
      clearTimeout(idle);
      clearTimeout(off);
      window.removeEventListener('resize', draw);
    };
  }, []);

  return (
    <div ref={root} className={styles.speed} aria-hidden="true">
      <svg ref={svg} className={styles.lines} preserveAspectRatio="none">
        <path ref={a} className={styles.setA} />
        <path ref={b} className={styles.setB} />
      </svg>
    </div>
  );
}
