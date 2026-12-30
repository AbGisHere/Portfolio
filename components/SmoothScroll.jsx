'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { isPinned, setDescent, setGliding } from './scroll/descent';
import { glideEase, glideSeconds, nearestViewpoint, nextViewpoint, viewpointYs } from './scroll/viewpoints';
import { setStep, tellHeld } from './scroll/cue';
import { getHouseHold, getHouseReadiness, subscribeHouseReadiness } from './scroll/houseReadiness';
import { isIntroLocked, subscribeIntro } from './scroll/intro';
import styles from './SmoothScroll.module.css';

/**
 * The site's scroll layer. Mounted once in the root layout, it renders
 * nothing visible and does three jobs:
 * - Publishes the descent's progress. Each `[data-descent]` track
 *   (DescentTrack) publishes its name's progress, 0 → 1, to the descent
 *   store: the first (`about`) across its scrollable span, each later one
 *   (`desk`, `contact`) from where the one before ends across its whole
 *   height. It's a pure function of scroll position, so scrolling back
 *   retraces exactly. A page without tracks publishes 0. `?scroll=`,
 *   `?desk=` and `?contact=` pin the store and nothing is published.
 * - (0.6.19) Glides between the four viewpoints (./scroll/viewpoints.js):
 *   a wheel, swipe or key glides all the way to the next one at one pace,
 *   never resting between them. Input during a glide (and a trackpad's
 *   inertia after it) is swallowed; a scroll left between them (the
 *   scrollbar dragged) glides to the nearest. What a gesture means to
 *   something else stays its own: a pinch, a wheel over a box that can
 *   still scroll that way, a drag on anything with `touch-action: none`
 *   (the lamp, the OS's windows), keys on a control.
 * - Under reduced motion there's no glide and no snapping: free, native
 *   scrolling (the camera's holds still pause).
 *
 * (0.6.20) Lenis is gone: with the glide it only ever animated glides,
 * which a frame loop that runs only while gliding does the same; so are
 * the old stops' snapping (./scroll/stops.js still places viewpoints B-D
 * and the house's holds).
 *
 * The span is the track's height less the *large* viewport height (the probe
 * below, 100lvh), not innerHeight, so a mobile URL bar collapsing or
 * expanding doesn't change the denominator and progress doesn't jump.
 */
export default function SmoothScroll() {
  const pathname = usePathname();
  const probe = useRef(null);
  const remeasure = useRef(null);

  useEffect(() => {
    const pinned = isPinned();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Each track: { name, start, span }, in page order.
    let tracks = [];
    let correctingScroll = false;

    // The glide between viewpoints. Its frames run only while it moves.
    const glides = () => !pinned && !reduce.matches && tracks.length > 0;
    let gliding = false;
    let glideRaf = 0;
    let lastInput = 0;
    const GESTURE_GAP = 200;
    const endGlide = () => {
      gliding = false;
      setGliding(false);
      cancelAnimationFrame(glideRaf);
      glideRaf = 0;
    };

    // Wait at the current preparation milestone. Correct the
    // actual scroll as well as its published progress: no hidden travel can
    // accumulate behind the hold, and scrolling back always remains free.
    const holdForHouse = y => {
      const stop = getHouseHold(tracks, getHouseReadiness(), y, isPinned());
      if (stop == null) return y;
      endGlide();
      if (!correctingScroll) {
        correctingScroll = true;
        try {
          window.scrollTo({ top: stop, behavior: 'auto' });
        } finally {
          correctingScroll = false;
        }
      }
      return stop;
    };

    const publish = (y = window.scrollY) => {
      if (pinned) return;
      y = holdForHouse(y);
      const next = { about: 0, desk: 0, contact: 0 };
      for (const t of tracks) next[t.name] = (y - t.start) / t.span;
      setDescent(next);
    };

    let measureRaf = 0;
    const measure = () => {
      if (measureRaf) {
        cancelAnimationFrame(measureRaf);
        measureRaf = 0;
      }
      const vh = probe.current?.offsetHeight || window.innerHeight;
      tracks = [...document.querySelectorAll('[data-descent]')].map((el, i) => {
        const top = el.getBoundingClientRect().top + window.scrollY;
        // The first track starts at its top; a later one where the one
        // before it ended (its top a viewport below the fold).
        return i === 0
          ? { name: el.dataset.descent, start: top, span: Math.max(1, el.offsetHeight - vh) }
          : { name: el.dataset.descent, start: top - vh, span: Math.max(1, el.offsetHeight) };
      });
      publish();
    };
    const scheduleMeasure = () => {
      if (measureRaf) return;
      measureRaf = requestAnimationFrame(() => {
        measureRaf = 0;
        measure();
      });
    };
    remeasure.current = measure;

    const glideTo = target => {
      const from = window.scrollY;
      const vh = probe.current?.offsetHeight || window.innerHeight;
      const seconds = glideSeconds(Math.abs(target - from), vh);
      endGlide();
      gliding = true;
      setGliding(true);
      const t0 = performance.now();
      const step = now => {
        glideRaf = 0;
        if (!gliding) return;
        const k = Math.min(1, (now - t0) / (seconds * 1000));
        window.scrollTo(0, from + (target - from) * glideEase(k));
        if (k < 1 && gliding) glideRaf = requestAnimationFrame(step);
        else endGlide();
      };
      glideRaf = requestAnimationFrame(step);
    };
    // One gesture, one glide: input counts only after a quiet gap, so a
    // trackpad's inertia can't carry on past the viewpoint it reached.
    const intent = (dir, to = null) => {
      const now = performance.now();
      const fresh = now - lastInput > GESTURE_GAP;
      lastInput = now;
      if (gliding || !fresh || isIntroLocked()) return;
      const ys = viewpointYs(tracks);
      const y = window.scrollY;
      const target = to === 'first' ? ys[0] : to === 'last' ? ys[ys.length - 1] : nextViewpoint(ys, y, dir);
      if (target == null || Math.abs(target - y) <= 2) return;
      // (2026-12-31) Held for the house where it stands: said so, not silent.
      const stop = getHouseHold(tracks, getHouseReadiness(), target, isPinned());
      if (stop != null && Math.abs(stop - y) <= 2) return void tellHeld();
      glideTo(target);
    };
    // The cue under the Duo, tapped (scroll/ScrollCue.jsx).
    setStep(dir => {
      if (glides()) {
        lastInput = 0;
        return void intent(dir);
      }
      const target = pinned ? null : nextViewpoint(viewpointYs(tracks), window.scrollY, dir);
      if (target != null) window.scrollTo(0, target);
    });

    // (0.6.26) What always owns its scroll: a framed site, and anything marked
    // data-owns-scroll (the OS Browser's page). A wheel or swipe there scrolls
    // it or does nothing; it never carries on into a glide (to the house).
    const OWNS_SCROLL = 'iframe, [data-owns-scroll]';
    const ownsScroll = el => el instanceof Element && !!el.closest(OWNS_SCROLL);

    const canScroll = (n, dy) =>
      !!n && n.scrollHeight > n.clientHeight + 1 && (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0);

    // Nearest scrollable ancestor inside `screen` (an app's content).
    const findScrollable = (el, screen) => {
      for (let n = el instanceof Element ? el : null; n && n !== screen && n !== document.body; n = n.parentElement) {
        if (n.scrollHeight <= n.clientHeight + 1) continue;
        const oy = getComputedStyle(n).overflowY;
        if (oy === 'auto' || oy === 'scroll') return n;
      }
      return null;
    };

    // (2026-12-26) The same for a box that scrolls sideways (About's sections
    // and the Browser's bookmarks on the Duo).
    const canScrollX = (n, dx) =>
      !!n && n.scrollWidth > n.clientWidth + 1 && (dx > 0 ? n.scrollLeft + n.clientWidth < n.scrollWidth - 1 : n.scrollLeft > 0);
    const findScrollableX = (el, screen) => {
      for (let n = el instanceof Element ? el : null; n && n !== screen && n !== document.body; n = n.parentElement) {
        if (n.scrollWidth <= n.clientWidth + 1) continue;
        const ox = getComputedStyle(n).overflowX;
        if (ox === 'auto' || ox === 'scroll') return n;
      }
      return null;
    };

    // Whether a wheel over `el` inside `[data-screen]` belongs to a box that
    // can still scroll that way (an app's content), not to the page. Cached
    // briefly (~200 ms) per target so 120 Hz trackpad gestures skip walking
    // ancestors and calling getComputedStyle on every event.
    let wheelCacheTarget = null;
    let wheelCacheEl = null;
    let wheelCacheX = null;
    let wheelCacheAt = 0;
    const scrollsItself = (e, screen) => {
      const el = e.target;
      const now = performance.now();
      if (el !== wheelCacheTarget || now - wheelCacheAt >= 200 || wheelCacheEl?.isConnected === false || wheelCacheX?.isConnected === false) {
        wheelCacheTarget = el;
        wheelCacheEl = findScrollable(el, screen);
        wheelCacheX = findScrollableX(el, screen);
        wheelCacheAt = now;
      }
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return canScrollX(wheelCacheX, e.deltaX);
      // A plain mouse wheel over a strip that only scrolls sideways moves it.
      if (!wheelCacheEl && wheelCacheX) wheelCacheX.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      return canScroll(wheelCacheEl, e.deltaY);
    };

    // Whether a touch on `el` is handled by something itself: anything
    // with `touch-action: none` (the lamp, the OS's windows and panels).
    const ownsTouch = (el, screen) => {
      if (!(el instanceof Element)) return false;
      if (ownsScroll(el) || el.closest('[data-lamp-toggle]')) return true;
      if (!screen) return false;
      for (let n = el; n && n !== screen && n !== document.body; n = n.parentElement) {
        if (getComputedStyle(n).touchAction === 'none') return true;
      }
      return false;
    };

    const onWheel = e => {
      // A pinch on a trackpad arrives as a wheel with ctrlKey: the browser's.
      if (!glides() || isIntroLocked() || e.ctrlKey) return;
      if (gliding) {
        e.preventDefault();
        if (Math.abs(e.deltaY) >= 2) lastInput = performance.now();
        return;
      }
      const target = e.target;
      const screen = target instanceof Element ? target.closest('[data-screen]') : null;
      if (screen && scrollsItself(e, screen)) return;
      if (ownsScroll(target)) return void e.preventDefault();
      e.preventDefault();
      if (Math.abs(e.deltaY) < 2) return;
      intent(Math.sign(e.deltaY));
    };

    // Touch: one finger's swipe of 24 px glides; a second finger (a pinch)
    // or a touch something else owns is left alone.
    // (0.6.32) A touch that starts on the device's OS (`[data-screen]`: the
    // Duo's, the laptop's) is the OS's, as a framed site's is: a swipe down
    // for Control Centre or Notification Centre, or through an app, never
    // glides the page (to the house). It scrolls the app's own box if that
    // can still scroll that way; otherwise the page holds still. Off the
    // device (the grass, the desk), swipes glide as ever.
    // (2026-12-31) So do they on its bare wallpaper and its dock
    // (`[data-home]`), which have no use for one: the Duo fills the frame's
    // width, and the strips around it were hard to find with a thumb.
    const HOME_SWIPE = 32; // px, over a tap's or a held icon's drift
    let touchY = null;
    let osY = null;
    let osX = 0;
    let osScrollEl = null;
    let osScrollX = null;
    let osHome = false;
    let touching = false;
    const onTouchStart = e => {
      touching = true;
      const one = e.touches.length === 1;
      const target = e.target;
      const screen = one && target instanceof Element ? target.closest('[data-screen]') : null;
      if (screen) {
        osY = e.touches[0].clientY;
        osX = e.touches[0].clientX;
        osScrollEl = findScrollable(target, screen);
        osScrollX = findScrollableX(target, screen);
        osHome = target.matches('[data-home]') || !!target.closest('nav[data-home]');
        touchY = null;
      } else {
        osY = null;
        osScrollEl = osScrollX = null;
        touchY = one && !ownsTouch(target, null) ? e.touches[0].clientY : null;
      }
    };
    const onTouchMove = e => {
      if (osY != null) {
        if (e.touches.length > 1) {
          osY = null;
          osScrollEl = osScrollX = null;
          return;
        }
        const dx = osX - e.touches[0].clientX;
        const dy = osY - e.touches[0].clientY;
        const scrolls = Math.abs(dx) > Math.abs(dy) ? canScrollX(osScrollX, dx) : canScroll(osScrollEl, dy);
        if (osHome && !scrolls) {
          if (!glides()) return; // reduced motion: the page's own scrolling
          if (e.cancelable) e.preventDefault();
          if (isIntroLocked() || Math.abs(dy) < HOME_SWIPE || Math.abs(dy) < Math.abs(dx) * 1.2) return;
          osHome = false;
          lastInput = 0;
          intent(Math.sign(dy));
          return;
        }
        if (e.cancelable && !scrolls) e.preventDefault();
        return;
      }
      if (e.touches.length > 1) touchY = null;
      if (!glides() || isIntroLocked() || touchY == null) return;
      e.preventDefault();
      const dy = touchY - e.touches[0].clientY;
      if (Math.abs(dy) < 24) return;
      touchY = null;
      lastInput = 0;
      intent(Math.sign(dy));
    };
    const onTouchEnd = e => {
      if (e.touches.length > 0) return;
      touching = false;
      touchY = null;
      osY = null;
      osScrollEl = osScrollX = null;
      schedule();
    };

    const GLIDE_KEYS = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1, Home: -1, End: 1 };
    const onKey = e => {
      if (!glides() || isIntroLocked() || e.altKey || e.ctrlKey || e.metaKey) return;
      let dir = GLIDE_KEYS[e.key];
      if (e.key === ' ' && e.shiftKey) dir = -1;
      if (!dir) return;
      // Used already: the lamp's arrows, a list in the OS.
      if (e.defaultPrevented) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t && (t.isContentEditable || t.closest('input, textarea, select, [role="slider"]'))) return;
      // (2026-12-29) A button keeps only the key that presses it. The rest used
      // to scroll the page natively, which then snapped back: after a click on
      // the sun, Page Down and the arrows went nowhere.
      if (t?.closest('button, a[href], [role="button"]')) {
        if (e.key === ' ') return;
        const screen = t.closest('[data-screen]');
        if (screen) {
          // In the OS they scroll the app's own box, or do nothing.
          if (!canScroll(findScrollable(t, screen), dir)) e.preventDefault();
          return;
        }
      }
      e.preventDefault();
      lastInput = 0;
      intent(dir, e.key === 'Home' ? 'first' : e.key === 'End' ? 'last' : null);
    };

    // At rest off a viewpoint (the scrollbar was dragged): glide to the
    // nearest.
    let snapId = 0;
    const settle = () => {
      if (!glides() || touching || gliding) return;
      const y = window.scrollY;
      const v = nearestViewpoint(viewpointYs(tracks), y);
      if (v != null && Math.abs(v - y) > 2) glideTo(v);
    };
    const schedule = () => {
      window.clearTimeout(snapId);
      snapId = window.setTimeout(settle, 160);
    };

    const onScroll = () => {
      publish();
      schedule();
    };
    // A status change can arrive between scroll events. Re-read the real
    // position immediately; ready/failed simply release the hold in place.
    const unsubscribeHouse = subscribeHouseReadiness(() => publish());
    // Turning reduced motion on mid-glide stops it where it is.
    const onMotionPref = () => {
      endGlide();
      schedule();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKey);
    reduce.addEventListener('change', onMotionPref);
    // Catches the track mounting or unmounting, and content changing height.
    const ro = new ResizeObserver(scheduleMeasure);
    ro.observe(document.body);
    measure();

    // (0.5.38) The opening's intro (scroll/intro.js): the page holds still
    // while the camera tilts down from the sky. Input is swallowed rather
    // than `overflow: hidden`, which would drop the scrollbar and resize
    // the canvas mid-intro.
    const SCROLL_KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);
    const blockInput = e => {
      if (!isIntroLocked() || reduce.matches) return;
      if (e.type === 'keydown') {
        if (!SCROLL_KEYS.has(e.key)) return;
        // Keys on a control keep their own meaning (Space on a button).
        const t = e.target;
        if (t instanceof Element && (t.isContentEditable || t.closest('button, a[href], input, textarea, select, [role="button"], [role="slider"]'))) return;
      }
      e.preventDefault();
    };
    let introBound = false;
    const bindIntroBlock = on => {
      if (on === introBound) return;
      introBound = on;
      if (on) {
        window.addEventListener('wheel', blockInput, { passive: false });
        window.addEventListener('touchmove', blockInput, { passive: false });
        window.addEventListener('keydown', blockInput);
      } else {
        window.removeEventListener('wheel', blockInput);
        window.removeEventListener('touchmove', blockInput);
        window.removeEventListener('keydown', blockInput);
      }
    };
    const onIntro = on => {
      bindIntroBlock(on);
      if (on) endGlide();
    };
    const unsubscribeIntro = subscribeIntro(onIntro);
    bindIntroBlock(isIntroLocked());

    return () => {
      unsubscribeHouse();
      setStep(null);
      unsubscribeIntro();
      bindIntroBlock(false);
      setGliding(false);
      remeasure.current = null;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(snapId);
      cancelAnimationFrame(measureRaf);
      endGlide();
      reduce.removeEventListener('change', onMotionPref);
      ro.disconnect();
    };
  }, []);

  // A route change swaps the page (and its track, or lack of one).
  const prevPath = useRef(pathname);
  useEffect(() => {
    if (prevPath.current === pathname) return;
    prevPath.current = pathname;
    remeasure.current?.();
  }, [pathname]);

  return <div ref={probe} className={styles.probe} aria-hidden="true" />;
}
