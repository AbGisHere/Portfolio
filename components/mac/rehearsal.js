'use client';

import { useEffect, useState } from 'react';
import { getWindows } from './windowStore';
import { getPanel } from './panelStore';

/**
 * (2026-12-26) Control Centre and a window, painted once unseen when a touch
 * device first comes to rest at its screen: a browser builds what each needs
 * to be painted the first time it is, one frame of 330–660 ms on budget
 * Android phones as the visitor's first tap opened it; every later opening
 * was smooth. As `requestOsPrepaint` (screenSpot.js) does for the OS itself.
 * One after the other, each for its own opening, and dropped at the first
 * touch. Its elements stand under `[data-rehearsal]`, where glassStore.js
 * registers no glass. (0.6.85) Notification Centre too. Returns 'cc',
 * 'notices', 'window' or null.
 */
const STEPS = [['cc', 700], ['notices', 500], ['window', 500]];
const REST_MS = 600;
let done = false;

export function useRehearsal(on) {
  const [step, setStep] = useState(null);
  useEffect(() => {
    if (!on || done || !(navigator.maxTouchPoints > 1)) return undefined;
    let timer = 0;
    let idle = 0;
    const ric = typeof window.requestIdleCallback === 'function';
    const stop = () => {
      clearTimeout(timer);
      if (idle) (ric ? cancelIdleCallback : clearTimeout)(idle);
      window.removeEventListener('pointerdown', stop, true);
      setStep(null);
    };
    const next = i => {
      if (getPanel() || getWindows().windows.length || i >= STEPS.length) {
        done = true;
        return stop();
      }
      setStep(STEPS[i][0]);
      timer = setTimeout(() => {
        setStep(null);
        const go = () => next(i + 1);
        idle = ric ? requestIdleCallback(go, { timeout: 400 }) : setTimeout(go, 60);
      }, STEPS[i][1]);
      return undefined;
    };
    timer = setTimeout(() => next(0), REST_MS);
    window.addEventListener('pointerdown', stop, true);
    return stop;
  }, [on]);
  return step;
}
