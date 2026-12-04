'use client';

import { useCallback, useEffect, useId, useRef } from 'react';

/**
 * (0.6.1) Glass, registered by the DOM, drawn by WebGL: each entry is an
 * element whose box (and radius) the wallpaper's glass pass refracts. `on`
 * fades a pane in and out (hover pills); the frame loop eases `amt`.
 */

const panes = new Map();
let primaryKick = null;
const extraKicks = new Set();

export function kickGlass() {
  primaryKick?.();
  for (const fn of extraKicks) fn();
}

export function setGlassKick(fn) {
  primaryKick = fn || null;
}

export function subscribeGlassKick(fn) {
  extraKicks.add(fn);
  return () => extraKicks.delete(fn);
}

export function glassPanes() {
  return panes;
}

/** Registers (or updates) a pane; its radius is the element's CSS border-radius. */
export function glassSet(id, el, opts) {
  const prev = panes.get(id);
  panes.set(id, { amt: prev?.amt ?? (opts.on === false ? 0 : 1), ...prev, el, ...opts });
  kickGlass();
}

export function glassOn(id, on) {
  const p = panes.get(id);
  if (p && p.on !== on) {
    p.on = on;
    kickGlass();
  }
}

export function glassRemove(id) {
  panes.delete(id);
  kickGlass();
}

/**
 * A ref callback that registers its element as a pane while mounted.
 * `on` toggles it (hover pills); the options stay as given.
 */
export function useGlass(opts, on = true) {
  const id = useId();
  const optsRef = useRef(opts);
  const onRef = useRef(on);
  optsRef.current = opts;
  onRef.current = on;
  const ref = useCallback(
    el => {
      if (el) glassSet(id, el, { ...optsRef.current, on: onRef.current });
      else glassRemove(id);
    },
    [id],
  );
  useEffect(() => {
    glassOn(id, on);
  }, [id, on]);
  return ref;
}
