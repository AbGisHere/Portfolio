'use client';

import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../ThemeProvider';
import { TRACK_LVH } from '../../scroll/DescentTrack';
import { getDescent, pinDescent, subscribeDescent } from '../../scroll/descent';
import { setGlassFlat } from '../../mac/glassStore';
import { publishDuoRest, publishDuoSpot, publishLaptopRest, publishScreenSpot } from '../screenSpot';
import { publishSunSpot } from '../sunSpot';
import { cover, shapeFor, stillUrl, VIEWS } from './shapes.mjs';
import { SPOTS } from './spots';
import styles from './StillScene.module.css';

/**
 * (0.6.81) What stands in for the 3D scene where WebGL2 is missing, never
 * started or was lost: pictures of the scene itself, one per viewpoint, the
 * scroll crossfading from each to the next with a slight push in. The sun and
 * moon stay buttons, and the OS is the real one, on the pictured laptop or
 * Duo: it takes its corners from here as it does from the renderer.
 *
 * Only the pictures for this frame's shape and theme are fetched: the
 * opening's first, then the rest.
 */
const SPAN = { about: TRACK_LVH.about - 100, desk: TRACK_LVH.desk, contact: TRACK_LVH.contact };
const along = d => (d.about ?? 0) * SPAN.about + (d.desk ?? 0) * SPAN.desk + (d.contact ?? 0) * SPAN.contact;
const STOPS = VIEWS.map(v => along(v.at));
const SCREEN = VIEWS.findIndex(v => v.id === 'screen');
const PUSH = 0.07;

/** 0 at the first viewpoint, 1 at the second, and so on. */
export function placeOf(d) {
  const y = along(d);
  for (let i = 1; i < STOPS.length; i++) {
    if (y <= STOPS[i]) return i - 1 + Math.max(0, (y - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]));
  }
  return STOPS.length - 1;
}
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export default function StillScene() {
  const { theme } = useTheme();
  const root = useRef(null);
  const [shape, setShape] = useState(null);
  const [rest, setRest] = useState(false); // the other views' pictures, once the first is in
  const [themes, setThemes] = useState([]); // the themes shown so far
  const themeRef = useRef(theme);
  const placeRef = useRef(null);

  useEffect(() => {
    themeRef.current = theme;
    setThemes(t => (t.includes(theme) ? t : [...t, theme]));
    placeRef.current?.();
  }, [theme]);

  useEffect(() => {
    const el = root.current;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    setGlassFlat(true);
    const place = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const s = shapeFor(w, h);
      setShape(was => (was?.id === s.id ? was : s));
      const at = cover(s, w, h);
      const p = placeOf(getDescent());
      [...el.children].forEach((view, i) => {
        // Each fades in over the one before, which goes once it's covered.
        const inn = i ? smooth(0.35, 0.65, p - (i - 1)) : 1;
        const gone = p - i >= 0.65;
        view.style.visibility = inn > 0 && !gone ? 'visible' : 'hidden';
        view.style.opacity = String(inn);
        const push = still.matches ? 0 : PUSH * smooth(0.12, 0.7, p - i);
        view.style.transform = push ? `scale(${1 + push})` : 'none';
      });
      const spots = SPOTS[s.id];
      const sun = spots[themeRef.current];
      if (p < 0.12 && sun) publishSunSpot(...at(...sun));
      else publishSunSpot(-1000, -1000);
      // The OS: on the picture once it's whole, off before it starts to move.
      const q = [];
      for (let i = 0; i < 8; i += 2) q.push(...at(spots.q[i], spots.q[i + 1]));
      const ui = smooth(0.65, 0.85, p - (SCREEN - 1)) * (1 - smooth(0.02, 0.12, p - SCREEN));
      const duo = h > w;
      if (duo) publishDuoRest(q);
      else publishLaptopRest(q);
      publishDuoSpot(duo && ui > 0 ? { q, wake: 1, ui, n: themeRef.current === 'night' ? 1 : 0 } : null);
      publishScreenSpot(!duo && ui > 0 ? { q, wake: 1, ui } : null);
    };
    placeRef.current = place;
    place();
    window.__pinDescent = pinDescent; // the harness's, as the renderer has it
    const off = subscribeDescent(place);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    ro?.observe(el);
    return () => {
      placeRef.current = null;
      if (window.__pinDescent === pinDescent) delete window.__pinDescent;
      off();
      ro?.disconnect();
      setGlassFlat(false);
      publishDuoSpot(null);
      publishScreenSpot(null);
    };
  }, []);

  return (
    <div ref={root} className={styles.scene}>
      {VIEWS.map((v, i) => (
        <div key={v.id} className={styles.view} data-still={v.id}>
          {shape &&
            (i === 0 || rest) &&
            themes.map(t => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${shape.id}-${t}`}
                className={styles.still}
                src={stillUrl(shape.id, v.id, t)}
                alt=""
                draggable={false}
                data-on={t === theme || undefined}
                onLoad={i === 0 ? () => setRest(true) : undefined}
                onError={i === 0 ? () => setRest(true) : undefined}
              />
            ))}
        </div>
      ))}
    </div>
  );
}
