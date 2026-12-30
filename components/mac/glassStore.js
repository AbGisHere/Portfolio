'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { homographyOf, unprojectBox } from './quadMatrix.js';

/**
 * (0.6.1) Glass, registered by the DOM, drawn by WebGL: each entry is an
 * element whose box (and radius) the wallpaper's glass pass refracts. `on`
 * fades a pane in and out (hover pills); the frame loop eases `amt`.
 */

const panes = new Map();
let primaryKick = null;
const extraKicks = new Set();
let osDragging = false;

export function setOsDragging(on) {
  osDragging = Boolean(on);
}
export function isOsDragging() {
  return osDragging;
}

/**
 * (0.6.81) With no WebGL to draw it (../gradient/stills/StillScene.jsx),
 * every part wears the CSS look it has over a window (`useGlassFlat`: windows,
 * the dock, panels, cards). The few panes with none of their own (the menu
 * bar's pills, the island's foot) get `data-flat` (MacDesktop.module.css).
 */
let flat = false;
const flatSubs = new Set();
const subscribeFlat = fn => {
  flatSubs.add(fn);
  return () => flatSubs.delete(fn);
};
export const useGlassFlat = () => useSyncExternalStore(subscribeFlat, () => flat, () => false);
function paintFlat(p) {
  if (!p?.el) return;
  if (flat && p.on !== false) p.el.setAttribute('data-flat', p.tint > 0.5 ? 'gold' : '');
  else p.el.removeAttribute('data-flat');
}
export function setGlassFlat(on) {
  flat = Boolean(on);
  for (const p of panes.values()) paintFlat(p);
  for (const fn of flatSubs) fn();
}

export function kickGlass(liveOnly = false) {
  primaryKick?.(liveOnly);
  for (const fn of extraKicks) fn(liveOnly);
}

/**
 * Updates a dragged or resized pane's live box in JS, with no layout read
 * (beginLayoutReads()) on every drag frame.
 */
export function setGlassDragOffset(el, dx, dy) {
  if (!el) return;
  let changed = false;
  for (const p of panes.values()) {
    // (2026-12-24) The panes inside it too: a window's glass buttons.
    if (el.contains(p.el)) {
      p.dragDx = dx;
      p.dragDy = dy;
      p.liveBox = null;
      changed = true;
    }
  }
  if (changed) kickGlass(true);
}
export function setGlassLiveBox(el, box) {
  if (!el) return;
  let changed = false;
  let was = null;
  for (const p of panes.values()) {
    if (p.el === el) {
      was = p.box;
      p.liveBox = box;
      p.dragDx = 0;
      p.dragDy = 0;
      changed = true;
    }
  }
  // (2026-12-24) A pane inside it (a window's glass button) keeps its size
  // and its distance to the corner it's nearest, without a layout read; the
  // true boxes are read again when the resize ends (clearGlassLive).
  if (was) {
    for (const p of panes.values()) {
      if (p.el === el || !p.box || !el.contains(p.el)) continue;
      const l = p.box.left - was.left;
      const t = p.box.top - was.top;
      const r = was.width - l - p.box.width;
      const b = was.height - t - p.box.height;
      p.liveBox = {
        left: l <= r ? box.left + l : box.left + box.width - r - p.box.width,
        top: t <= b ? box.top + t : box.top + box.height - b - p.box.height,
        width: p.box.width,
        height: p.box.height,
      };
    }
  }
  if (changed) kickGlass(true);
}
export function clearGlassLive(el) {
  if (!el) return;
  for (const p of panes.values()) {
    if (el.contains(p.el)) {
      p.dragDx = 0;
      p.dragDy = 0;
      p.liveBox = null;
    }
  }
  kickGlass(false);
}

/**
 * (0.6.13) Keeps the glass redrawn every frame for `ms` from now: a pane's
 * box still easing after the last event that moved it (the dock's icons run
 * a CSS transition past the pointer's last move), so the glass follows the
 * DOM to the end instead of freezing on the last kick.
 */
let liveUntil = 0;
export function glassLiveFor(ms) {
  liveUntil = Math.max(liveUntil, performance.now() + ms);
  kickGlass();
}
export function glassLive(now) {
  return now < liveUntil;
}

/**
 * (0.6.13) Panes' layout boxes, exact. offsetLeft/offsetWidth round to whole
 * px, which drew a small pill up to half a px off its button (the icon,
 * placed exactly, read off-centre). getBoundingClientRect is exact but
 * projected by the screen's own transform (the device's matrix3d, set inline
 * on an ancestor): `beginLayoutReads(root)` → `layoutBoxIn(el, ctx)`… →
 * `endLayoutReads(ctx)`.
 *
 * (2026-12-26) The projection is undone in numbers (quadMatrix.js,
 * `unprojectBox`). Until then the transform was lifted for the reads and put
 * back before the paint, and Safari repainted the whole OS for it, every
 * frame the glass was live (iPhone 13: 11 fps opening Control Centre). The
 * lift stays for a transform that can't be undone.
 */
let hostKey = '';
let hostMap = null;
export function beginLayoutReads(root) {
  let host = null;
  for (let n = root; n && n.style; n = n.parentElement) {
    if (n.style.transform) {
      host = n;
      break;
    }
  }
  const lifted = host ? host.style.transform : '';
  if (host) {
    const written = host.__quad ?? lifted;
    if (written !== hostKey) {
      hostKey = written;
      hostMap = homographyOf(written);
    }
    // The host sits at its parent's corner (LaptopScreen.module.css).
    const o = hostMap && host.parentElement?.getBoundingClientRect();
    const at = o && unprojectBox(root.getBoundingClientRect(), hostMap, o.left, o.top);
    if (at) return { root, host: null, map: hostMap, ox: o.left, oy: o.top, x: at.left + root.clientLeft, y: at.top + root.clientTop };
    host.style.transform = 'none';
  }
  const R = root.getBoundingClientRect();
  return { root, host, lifted, map: null, x: R.left + root.clientLeft, y: R.top + root.clientTop };
}
/**
 * (0.6.81) Inside CSS `zoom` (an app's text size, Window.jsx), browsers from
 * before zoom was a standard (Chrome under 128, older Safari) give an
 * element's box in its own zoomed units: Mail's Send, at 115%, had its glass
 * drawn up in the message. Asked of the browser once, from a box.
 */
let oldZoom = null;
function zoomOver(el, root) {
  if (oldZoom === null) {
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;top:0;left:0;width:10px;height:10px;visibility:hidden;zoom:2';
    document.body.append(box);
    oldZoom = box.getBoundingClientRect().width < 15;
    box.remove();
  }
  let by = 1;
  if (oldZoom) for (let n = el; n && n !== root; n = n.parentElement) by *= parseFloat(n.style.zoom) || 1;
  return by;
}

export function layoutBoxIn(el, ctx) {
  if (!ctx.root.contains(el)) return null;
  let b = el.getBoundingClientRect();
  const by = zoomOver(el, ctx.root);
  if (by !== 1) b = new DOMRect(b.left * by, b.top * by, b.width * by, b.height * by);
  const r = ctx.map ? unprojectBox(b, ctx.map, ctx.ox, ctx.oy) : b;
  if (!r) return null;
  return { left: r.left - ctx.x, top: r.top - ctx.y, width: r.width, height: r.height };
}
export function endLayoutReads(ctx) {
  if (ctx?.host) ctx.host.style.transform = ctx.lifted;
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

/**
 * (0.6.47) A pane moves when what's around it changes size (a battery panel
 * gaining a line, a menu growing a prompt), and the glass only re-reads the
 * boxes when told to. So each pane's containers, up to the device's screen,
 * are watched: one resizing keeps the glass live for a moment, and the
 * WebGL glass follows its DOM wherever it moves. Counted per element, so an
 * ancestor shared by many panes is watched once and let go with the last.
 */
const watched = new Map();
const settledOnce = new WeakSet();
let ro = null;

function ancestorsOf(el) {
  const out = [];
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    if (n.hasAttribute('data-screen')) break;
    out.push(n);
  }
  return out;
}

function watch(el) {
  if (typeof ResizeObserver === 'undefined') return [];
  ro ??= new ResizeObserver(entries => {
    if (osDragging) return;
    let moved = false;
    for (const e of entries) {
      // The first report of each element is just its size on observe.
      if (settledOnce.has(e.target)) moved = true;
      else settledOnce.add(e.target);
    }
    if (moved) glassLiveFor(400);
  });
  const els = ancestorsOf(el);
  for (const n of els) {
    const c = watched.get(n) || 0;
    if (!c) ro.observe(n);
    watched.set(n, c + 1);
  }
  return els;
}

function unwatch(els) {
  for (const n of els || []) {
    const c = (watched.get(n) || 1) - 1;
    if (c) watched.set(n, c);
    else {
      watched.delete(n);
      ro?.unobserve(n);
    }
  }
}

/** Registers (or updates) a pane; its radius is the element's CSS border-radius. */
export function glassSet(id, el, opts) {
  if (el.closest('[data-rehearsal]')) return; // painted unseen (rehearsal.js)
  const prev = panes.get(id);
  let watching = prev?.watching;
  if (prev?.el !== el) {
    unwatch(watching);
    watching = watch(el);
  }
  panes.set(id, { amt: prev?.amt ?? (opts.on === false ? 0 : 1), ...prev, el, ...opts, watching });
  if (flat) paintFlat(panes.get(id));
  ordered = null;
  kickGlass();
}

/** `snap`: at once, for a pane taking another's place (no fade between). */
export function glassOn(id, on, snap = false) {
  const p = panes.get(id);
  if (p && p.on !== on) {
    p.on = on;
    if (snap) p.amt = on ? 1 : 0;
    if (flat) paintFlat(p);
    kickGlass();
  }
}

/** (0.6.5) A pane's gold tint (0 clear … 1 gold glass), eased in the frame loop. */
export function glassTint(id, tint) {
  const p = panes.get(id);
  if (p && p.tint !== tint) {
    p.tint = tint;
    if (flat) paintFlat(p);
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
  if (pane.fixedRadius) {
    if (pane.rCss == null || pane.rEl !== el || pane.rCls !== cls) {
      pane.rEl = el;
      pane.rCls = cls;
      pane.rCss = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    }
    return Math.min(pane.rCss, w / 2, h / 2);
  }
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
  const was = panes.get(id);
  unwatch(was?.watching);
  if (flat) was?.el?.removeAttribute('data-flat');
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
  // (0.6.28) Before paint: a panel that finds a window behind it on mount
  // turns its glass off in the same frame, not one frame late (a flash of
  // wallpaper over a full-screen app).
  useLayoutEffect(() => {
    glassOn(id, on, optsRef.current.snap);
  }, [id, on]);
  const tint = opts.tint || 0;
  useEffect(() => {
    glassTint(id, tint);
  }, [id, tint]);
  return ref;
}
