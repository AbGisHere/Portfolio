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

/** (0.6.5) A pane's gold tint (0 clear … 1 gold glass), eased in the frame loop. */
export function glassTint(id, tint) {
  const p = panes.get(id);
  if (p && p.tint !== tint) {
    p.tint = tint;
    kickGlass();
  }
}
/** Eases a pane's shown tint toward its own; true while it's still moving. */
export function easeTint(pane, dt, instant) {
  const want = pane.tint || 0;
  const now = pane.tintNow ?? want;
  pane.tintNow = instant ? want : now + (want - now) * (1 - Math.exp(-dt * 14));
  if (Math.abs(want - pane.tintNow) < 0.003) {
    pane.tintNow = want;
    return false;
  }
  return true;
}
/**
 * (0.6.6) A pane's corner radius in CSS px, clamped to its half-size: the
 * element's own border-radius (CSS is the one source of the curves), read
 * when its size or class changes and for 0.6 s after (a radius that
 * transitions with the size, as a Control Centre card growing into its
 * menu), not every frame: getComputedStyle each frame forced a style
 * recalculation over the OS.
 */
export function paneRadius(pane, w, h, now) {
  const el = pane.el;
  const cls = el.className;
  if (pane.rW !== w || pane.rH !== h || pane.rCls !== cls || pane.rEl !== el) {
    pane.rW = w;
    pane.rH = h;
    pane.rCls = cls;
    pane.rEl = el;
    pane.rUntil = now + 600;
    pane.rCss = null;
  }
  if (pane.rCss == null || now < pane.rUntil) pane.rCss = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  return Math.min(pane.rCss, w / 2, h / 2);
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
  const tint = opts.tint || 0;
  useEffect(() => {
    glassTint(id, tint);
  }, [id, tint]);
  return ref;
}
