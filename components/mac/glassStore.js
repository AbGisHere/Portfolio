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

/**
 * The panes in draw order: by `layer` (−1 under everything, 0 by default,
 * 1 over its parent, e.g. a card's ×), then by registration. React attaches
 * a child's ref before its parent's, so order alone can't say who's on top.
 */
let ordered = null;
export function glassPanes() {
  if (!ordered) {
    const list = [...panes.values()];
    ordered = list.map((p, i) => [p, i]).sort((a, b) => (a[0].layer || 0) - (b[0].layer || 0) || a[1] - b[1]).map(x => x[0]);
  }
  return { values: () => ordered };
}

/** Registers (or updates) a pane; its radius is the element's CSS border-radius. */
export function glassSet(id, el, opts) {
  const prev = panes.get(id);
  panes.set(id, { amt: prev?.amt ?? (opts.on === false ? 0 : 1), ...prev, el, ...opts });
  ordered = null;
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
  ordered = null;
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
