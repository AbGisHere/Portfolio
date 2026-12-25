'use client';

import { useEffect, useState } from 'react';

/**
 * What the menu bar and Settings both report of the visitor's own device:
 * the time as they write it, and their battery.
 */

// (0.6.30) The time as the visitor's own device writes it: 12- or 24-hour
// from their locale's settings (no locale given, so the browser's, which
// follows the system's), unless Settings says which. Made on first use, in
// the browser, never on the server, whose locale isn't theirs.
const CYCLE = { 12: 'h12', 24: 'h23' };
const formats = new Map();
function timeFormat(clock, timeZone) {
  const key = `${clock} ${timeZone ?? ''}`;
  if (!formats.has(key)) {
    formats.set(key, new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', hourCycle: CYCLE[clock], timeZone }));
  }
  return formats.get(key);
}

/** `short` drops AM/PM, as a phone's status bar does. */
export function timeText(d, clock = 'auto', { short = false, timeZone } = {}) {
  const f = timeFormat(clock, timeZone);
  if (!short) return f.format(d);
  return f
    .formatToParts(d)
    .filter(p => p.type !== 'dayPeriod')
    .map(p => p.value)
    .join('')
    .trim();
}

/** Now, on each minute (null on the server). */
export function useClock() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    let t = 0;
    const tick = () => {
      const d = new Date();
      setNow(d);
      t = setTimeout(tick, 60_000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 20);
    };
    tick();
    return () => clearTimeout(t);
  }, []);
  return now;
}

/**
 * (0.6.3) The visitor's own battery where the browser tells it (Chrome's
 * Battery Status API; null elsewhere, and the item shows full).
 */
export function useBattery() {
  const [bat, setBat] = useState(null);
  useEffect(() => {
    let cancelled = false;
    let b = null;
    const read = () => setBat({ level: b.level, charging: b.charging });
    navigator.getBattery?.().then(x => {
      if (cancelled) return;
      b = x;
      read();
      b.addEventListener('levelchange', read);
      b.addEventListener('chargingchange', read);
    }).catch(() => {});
    return () => {
      cancelled = true;
      b?.removeEventListener('levelchange', read);
      b?.removeEventListener('chargingchange', read);
    };
  }, []);
  return bat;
}

export const batteryPct = (bat, over) => (over ? 101 : Math.round((bat?.level ?? 1) * 100));

/** What the site is really running on (next.config.mjs). */
export const POWER_SOURCE = process.env.NEXT_PUBLIC_POWER_SOURCE || 'Battery';

/** (0.6.3) A line for the levels worth a remark: the battery's easter eggs. */
export function batteryNote(pct, charging, over) {
  if (over) return `Overclocked. Please don't tell ${/Mac|iMac/.test(POWER_SOURCE) ? 'Apple' : /^a /.test(POWER_SOURCE) ? 'anyone' : POWER_SOURCE}.`;
  if (pct >= 100 && charging) return 'Fully charged. Unlike the developer.';
  if (pct === 42) return "Don't panic.";
  if (pct === 1) return 'One percent. Living dangerously.';
  if (pct <= 5) return 'Running on fumes and good intentions.';
  if (pct === 100) return 'Full. For now.';
  if (charging) return 'Charging.';
  return null;
}
