'use client';

import { useEffect, useState } from 'react';

/**
 * (0.6.49) The island's colours from a track's cover, as Droppy does: the
 * art drawn at 24 px, its pixels binned by hue (weighted by saturation, so
 * grey and black don't win), and the two strongest hues, lifted to read on
 * black, become the bars' gradient. Without art, the track's own tint.
 */
const cache = new Map();

function lift([r, g, b]) {
  const max = Math.max(r, g, b) || 1;
  const k = Math.max(1, 190 / max);
  return `rgb(${Math.min(255, r * k) | 0} ${Math.min(255, g * k) | 0} ${Math.min(255, b * k) | 0})`;
}

function analyse(img) {
  const n = 24;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data;
  const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max < 40) continue;
    const sat = (max - min) / max;
    if (sat < 0.18) continue;
    let h = 0;
    if (max === r) h = ((g - b) / (max - min)) % 6;
    else if (max === g) h = (b - r) / (max - min) + 2;
    else h = (r - g) / (max - min) + 4;
    const bin = bins[((Math.floor(h * 2) % 12) + 12) % 12];
    const w = sat * (max / 255);
    bin.w += w;
    bin.r += r * w;
    bin.g += g * w;
    bin.b += b * w;
  }
  const top = bins.filter(x => x.w > 0.4).sort((a, b) => b.w - a.w);
  if (!top.length) return null;
  const col = x => lift([x.r / x.w, x.g / x.w, x.b / x.w]);
  const a = col(top[0]);
  return { a, b: top[1] && top[1].w > top[0].w * 0.2 ? col(top[1]) : a };
}

export function useArtTint(track) {
  const src = track?.art;
  const [got, setGot] = useState(() => (src ? cache.get(src) : null));
  useEffect(() => {
    if (!src) return undefined;
    if (cache.has(src)) {
      setGot(cache.get(src));
      return undefined;
    }
    let live = true;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      let t = null;
      try {
        t = analyse(img);
      } catch {
        t = null;
      }
      cache.set(src, t);
      if (live) setGot(t);
    };
    img.src = src;
    return () => {
      live = false;
    };
  }, [src]);
  const fallback = track?.tint || '#d9ae62';
  const t = src ? got : null;
  return { '--tint': t?.a || fallback, '--tint2': t?.b || fallback };
}
