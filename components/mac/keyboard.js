'use client';

import { useSyncExternalStore } from 'react';
import { askFoot, slideFoot } from '../gradient/sceneFoot';
import { slideScene } from '../gradient/screenSpot';
import { isTouchScreen } from './touch';

/**
 * (2026-12-29) Room for the visitor's own on-screen keyboard. It comes up
 * over the page, and the OS isn't on the page: it's laid on a device in the
 * scene, so the browser can't scroll the field out from under it (Chrome on
 * Android left Mail's message covered, then pushed the Duo's top off the
 * screen). So, while something in the OS is being typed in:
 *
 *  1. the whole scene (`[data-lift]`, AtmosphereField.jsx) slides up until
 *     the device's screen clears the keyboard, or its top reaches the top;
 *  2. whatever the keyboard still covers (most of an iPad's laptop, a small
 *     phone's Duo) is left out of the windows' area (MacDesktop.jsx), so they
 *     end above it, as a phone's apps do;
 *  3. the field, or a note's line being written, is scrolled into what's left.
 *
 * With a real keyboard nothing is covered and none of this runs.
 *
 * (2026-12-30) One move, and only ours. Chrome on Android used to slide the
 * page to the field as well, so the device shot off the top and came back; and
 * its bottom toolbar going away changed `lvh`, which resized the canvas, and
 * a resized canvas is black until it's drawn again. So there:
 *  - the keyboard lies over the page (`overlaysContent`): Chrome moves
 *    nothing, and says where the keyboard is (`navigator.virtualKeyboard`);
 *  - the page's large viewport is held at its size (`--lvh`) while a field is
 *    in use, so nothing of the scene is laid out or drawn again;
 *  - the second time on, the scene sets off with the tap, by the height the
 *    keyboard had last, and not once the keyboard is already up.
 */
const LEAST = 120; // px: a keyboard, not a toolbar coming or going
const EDGE = 12; // px left around the device's screen
const SLIDE_MS = 460; // AtmosphereField.module.css
const NOT_TYPED = /^(range|checkbox|radio|button|submit|reset|color|file)$/;

let cover = 0; // how much of the OS is covered, in its own px
let foot = 0; // the same, by the browser's own bar
const subs = new Set();
const setCover = next => {
  if (next === cover) return;
  cover = next;
  subs.forEach(fn => fn());
};
const setFoot = next => {
  if (next === foot) return;
  foot = next;
  subs.forEach(fn => fn());
};
const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export const useKeyboardCover = () => useSyncExternalStore(subscribe, () => cover, () => 0);
export const useBarCover = () => useSyncExternalStore(subscribe, () => foot, () => 0);

/**
 * (0.6.81) The scene is as tall as the page gets with the browser's bar away
 * (`lvh`), so while the bar shows, its foot is out of view. On a phone on its
 * side that's the bottom of the laptop's screen, with the dock on it: the dock
 * and the windows end above it instead. On Face ID iPhones held sideways, the
 * white home indicator bar also occupies `env(safe-area-inset-bottom)` inside
 * `window.innerHeight`, so the dock clears that too. The Duo's bottom is always in view.
 */
let safeProbe = null;
function safeBottom() {
  if (typeof document === 'undefined' || !document.body) return 0;
  if (!safeProbe || !safeProbe.isConnected) {
    safeProbe = document.createElement('div');
    safeProbe.setAttribute('aria-hidden', 'true');
    safeProbe.style.cssText = 'position:fixed;bottom:0;left:0;width:0;height:env(safe-area-inset-bottom,0px);pointer-events:none;visibility:hidden';
    document.body.appendChild(safeProbe);
  }
  return safeProbe.offsetHeight || 0;
}

function readBar() {
  if ((window.visualViewport?.scale ?? 1) > 1.01) return; // pinched in: as it was
  const os = document.querySelector('[data-embed-screen] > [data-screen]:not([data-duo])');
  const scene = os?.closest('[data-lift]');
  const box = os?.getBoundingClientRect();
  if (!scene || !box.height) return;
  const barOut = Math.min(Math.max(0, box.bottom - window.innerHeight), Math.max(0, scene.offsetHeight - window.innerHeight));
  const safeB = safeBottom();
  const homeOut = safeB > 0 ? Math.max(0, box.bottom - (window.innerHeight - safeB)) : 0;
  const out = Math.max(barOut, homeOut);
  setFoot(out > 2 ? Math.round((out * os.offsetHeight) / box.height) : 0);
}

/** The field being typed in, and the OS it's in; a framed site counts. */
function typing() {
  const el = document.activeElement;
  const os = el?.closest?.('[data-screen]');
  if (!os) return null;
  const field = el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !NOT_TYPED.test(el.type));
  return field || el.tagName === 'IFRAME' ? { el, os } : null;
}

/**
 * Where the scene goes. In px of the window: `top` and `bottom` the device's
 * screen unlifted, `from` and `to` what the keyboard leaves in view, `foot`
 * the scene's own foot. Pure (scripts/typed-test.mjs).
 */
export function makeRoom({ top, bottom, from, to, foot }) {
  const need = Math.max(0, bottom + EDGE - to);
  const most = top - EDGE - from;
  // Down, when the browser has pushed the device's top out of view itself;
  // never so far up or down that the scene's own edge shows.
  const lift = Math.max(-from, Math.min(need, most, Math.max(0, foot - to)));
  return { lift, covered: Math.max(0, bottom - lift - to) };
}

let rest = { w: 0, h: 0 }; // the window with no keyboard up
let lifted = null;
let revealId = 0;

// ---- Chrome's and Samsung Internet's own word on the keyboard
const board = () => (isTouchScreen() && navigator.virtualKeyboard) || null;
const GUESS_MS = 700; // a tapped field with no keyboard by then has a real one
let known = { w: 0, h: 0 }; // the keyboard's last height, at this width
let guessTill = 0;
let guessId = 0;
let tapped = null;
const onTap = e => {
  tapped = { el: e.target, at: performance.now() };
};
const tappedField = el => tapped && performance.now() - tapped.at < 1000 && (el.contains(tapped.el) || tapped.el?.closest?.('label')?.control === el);

/** The part of the window that's in view over the keyboard, or null with none. */
function inView(v) {
  const vk = board();
  if (!vk) return rest.h - v.height * v.scale < LEAST ? null : { from: v.offsetTop, to: v.offsetTop + v.height };
  const r = vk.boundingRect;
  if (r.height >= LEAST) {
    // (Its height alone: Chrome's `top` isn't in the page's own px.)
    known = { w: window.innerWidth, h: r.height };
    return { from: 0, to: window.innerHeight - r.height };
  }
  if (performance.now() < guessTill && known.w === window.innerWidth && known.h >= LEAST) return { from: 0, to: window.innerHeight - known.h };
  return null;
}

// ---- The large viewport, held while a field is in use
let heldW = 0;
let letGoId = 0;
function holdSize() {
  clearTimeout(letGoId);
  letGoId = 0;
  if (heldW === window.innerWidth || !isTouchScreen()) return;
  const root = document.documentElement;
  root.style.removeProperty('--lvh'); // turned with the field in use
  const h = document.querySelector('[data-lift]')?.offsetHeight;
  if (!h) return;
  root.style.setProperty('--lvh', `${h / 100}px`);
  heldW = window.innerWidth;
}
function letGo(ms) {
  if (!heldW || letGoId) return;
  // Once the browser's toolbar is back, when its size is the same again.
  letGoId = setTimeout(() => {
    letGoId = 0;
    heldW = 0;
    document.documentElement.style.removeProperty('--lvh');
  }, ms);
}

/** Slides the scene to `px` up, in one move. */
let at = 0;
function slide(scene, px) {
  if (px === at && (px === 0 || lifted === scene)) return;
  slideScene(SLIDE_MS);
  scene.style.transform = px ? `translateY(${-px}px)` : '';
  slideFoot(px, SLIDE_MS);
  at = px;
  lifted = px ? scene : null;
}

function read() {
  const v = window.visualViewport;
  if (!v) return;
  const now = typing();
  if (now) holdSize();
  if (!now || rest.w !== window.innerWidth) rest = { w: window.innerWidth, h: now ? Math.max(window.innerHeight, rest.w === window.innerWidth ? rest.h : 0) : window.innerHeight };
  const seen = now && inView(v);
  if (!seen) {
    if (lifted) slide(lifted, 0);
    setCover(0);
    if (!now) {
      letGo(SLIDE_MS + 400);
      if (!heldW) readBar();
      else setTimeout(later, SLIDE_MS + 500);
    }
    return;
  }
  const { from, to } = seen;
  const scene = now.os.closest('[data-lift]');
  const box = now.os.getBoundingClientRect();
  const home = scene?.getBoundingClientRect(); // it may still be on its way
  const by = home?.top ?? 0;
  const { lift, covered } = makeRoom({ top: box.top - by, bottom: box.bottom - by, from, to, foot: scene ? home.height : 0 });
  if (scene) slide(scene, Math.round(lift));
  const left = scene ? covered : Math.max(0, box.bottom - to);
  setCover(Math.round((left * now.os.offsetHeight) / box.height));
  clearTimeout(revealId);
  // Once the windows have eased to their new size (0.3 s).
  revealId = setTimeout(() => reveal(now.el, now.os), 360);
}

/** How far down `el` is in the OS, laid out (nothing here reads the 3D). */
function topIn(el, os) {
  let y = 0;
  for (let n = el; n && n !== os; n = n.offsetParent) y += n.offsetTop;
  return y;
}

/** Where a textarea's caret is, down its text: from a copy of it. */
function caretIn(area) {
  const s = getComputedStyle(area);
  const copy = document.createElement('div');
  for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight', 'paddingTop', 'paddingLeft', 'paddingRight', 'tabSize']) copy.style[k] = s[k];
  copy.style.cssText += ';position:absolute;top:0;left:0;visibility:hidden;box-sizing:border-box;white-space:pre-wrap;overflow-wrap:break-word';
  copy.style.width = `${area.clientWidth}px`;
  copy.textContent = area.value.slice(0, area.selectionEnd);
  const end = copy.appendChild(document.createElement('span'));
  end.textContent = '\u200b';
  document.body.append(copy);
  const at = [end.offsetTop, end.offsetHeight];
  copy.remove();
  return at;
}

/** Scrolls the OS's own boxes, never the page (scrollIntoView moves both). */
function reveal(el, os) {
  if (document.activeElement !== el || el.tagName === 'IFRAME') return;
  let top = 0;
  let tall = el.offsetHeight;
  if (el.tagName === 'TEXTAREA') {
    [top, tall] = caretIn(el);
    const end = top + tall * 1.5;
    if (end > el.scrollTop + el.clientHeight) el.scrollTop = end - el.clientHeight;
    else if (top < el.scrollTop) el.scrollTop = top;
    top -= el.scrollTop;
  }
  let y = topIn(el, os) + top;
  for (let n = el.parentElement; n && n !== os; n = n.parentElement) {
    if (n.scrollHeight <= n.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(n).overflowY)) continue;
    const at = y - topIn(n, os);
    const pad = parseFloat(getComputedStyle(n).paddingTop) || 0; // a window's title sits over its first lines
    if (at + tall * 1.4 > n.scrollTop + n.clientHeight) n.scrollTop = at + tall * 1.4 - n.clientHeight;
    else if (at < n.scrollTop + pad) n.scrollTop = at - pad;
    y -= n.scrollTop;
  }
}

let installs = 0;
let soon = 0;
const later = () => {
  // From one field to the next it's a blur, then a focus: once, after both.
  clearTimeout(soon);
  soon = setTimeout(read, 60);
};
const onBoard = () => {
  // It has said for itself: up, or gone (a tap's guess ends with it).
  guessTill = 0;
  later();
};
const onFocus = e => {
  if (board() && tappedField(e.target) && typing()) {
    guessTill = performance.now() + GUESS_MS;
    clearTimeout(guessId);
    guessId = setTimeout(read, GUESS_MS + 20);
  }
  if (typing()) {
    holdSize(); // before the browser's toolbar goes
    if (isTouchScreen()) askFoot();
  }
  later();
};
/** The device has come to rest in view. */
export function deviceShown() {
  later();
  const t = setTimeout(later, 700); // once more, when it has settled
  return () => clearTimeout(t);
}
export function installKeyboard() {
  const v = window.visualViewport;
  if (installs++ === 0) {
    rest = { w: window.innerWidth, h: window.innerHeight };
    // Safari on iPhone zooms the page into any field with type under 16 px,
    // and stays there. Only there: it lets people pinch whatever this says.
    const meta = document.querySelector('meta[name="viewport"]');
    if (meta && window.CSS?.supports?.('-webkit-touch-callout', 'none') && !/maximum-scale/.test(meta.content)) meta.content += ', maximum-scale=1';
    const vk = board();
    if (vk) {
      vk.overlaysContent = true;
      vk.addEventListener('geometrychange', onBoard);
    }
    document.addEventListener('pointerdown', onTap, { capture: true, passive: true });
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', later);
    window.addEventListener('resize', later);
    v?.addEventListener('resize', later);
    v?.addEventListener('scroll', later);
  }
  return () => {
    if (--installs > 0) return;
    const vk = board();
    if (vk) {
      vk.overlaysContent = false;
      vk.removeEventListener('geometrychange', onBoard);
    }
    document.removeEventListener('pointerdown', onTap, { capture: true });
    document.removeEventListener('focusin', onFocus);
    document.removeEventListener('focusout', later);
    window.removeEventListener('resize', later);
    v?.removeEventListener('resize', later);
    v?.removeEventListener('scroll', later);
    clearTimeout(soon);
    clearTimeout(revealId);
    if (safeProbe) {
      safeProbe.remove();
      safeProbe = null;
    }
    clearTimeout(guessId);
    if (lifted) slide(lifted, 0);
    letGo(0);
    setCover(0);
  };
}
