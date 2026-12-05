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
// Smoothing of the strength between scroll frames (0 none, 1 frozen).
const EASE = 0.85;
const IDLE_MS = 120;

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
    let strength = 0;
    const set = o => {
      root.current.style.opacity = o.toFixed(3);
    };
    const onScroll = st => {
      const now = performance.now();
      const p = total();
      const dt = Math.max(1, now - lastT) / 1000;
      const speed = Math.abs(p - last) / dt;
      last = p;
      lastT = now;
      const k = Math.min(1, speed / FULL_SPEED);
      strength = strength * EASE + k * k * (1 - EASE);
      set(strength * letterboxAt(st) * MAX_OPACITY);
      clearTimeout(idle);
      idle = setTimeout(() => {
        strength = 0;
        set(0);
      }, IDLE_MS);
    };
    const off = subscribeDescent(onScroll);
    window.addEventListener('resize', draw);
    return () => {
      off();
      clearTimeout(idle);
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
