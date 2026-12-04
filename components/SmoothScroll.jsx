'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { isPinned, setDescent } from './scroll/descent';
import { CONTACT_STOPS, DESK_STOPS, DESK_STOPS_3D, STOP_REACH } from './scroll/stops';
import { getHouseHold, getHouseReadiness, subscribeHouseReadiness } from './scroll/houseReadiness';
import { isIntroLocked, subscribeIntro } from './scroll/intro';
import styles from './SmoothScroll.module.css';

/**
 * The site's scroll layer. Mounted once in the root layout, it renders
 * nothing visible and does two jobs:
 *
 * - Publishes the descent's progress. Each `[data-descent]` track
 *   (DescentTrack) publishes its name's progress, 0 → 1, to the descent
 *   store: the first (`about`) across its scrollable span, each later one
 *   (`desk`, `contact`) from where the one before ends across its whole
 *   height. It's a pure function of scroll position: no easing beyond
 *   Lenis's own smoothing, so scrolling back retraces exactly. A page without tracks
 *   publishes 0. `?scroll=`, `?desk=` and `?contact=` pin the store and
 *   nothing is published.
 * - Rests the scroll on the descent's stops (./scroll/stops.js): when
 *   scrolling comes to rest within STOP_REACH of one, it glides onto it
 *   (Lenis, or a smooth native scroll). A fast scroll passes straight
 *   through; reduced motion never snaps (the camera's holds still pause).
 * - Smooths wheel scrolling with Lenis, loaded after first paint (idle) so it
 *   stays out of first-load JS. Until then, under reduced motion, and on
 *   touch-first devices (no Lenis at all), a passive native scroll listener
 *   publishes instead. Keyboard scrolling stays native: Lenis doesn't touch
 *   keys, and only the stops above snap.
 *
 * Why not Lenis on phones: it only smooths the wheel (syncTouch stays off),
 * so on touch it adds nothing, but it still puts non-passive touchstart/
 * touchmove/wheel listeners on the window. Those make every touch scroll wait
 * on the main thread, which redraws the scene each scroll frame, and the
 * phone's collapsing toolbar juddered in and out while scrolling.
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
    // Touch-first (phones, tablets): native scrolling only. A laptop with a
    // touchscreen still reports a fine pointer and keeps Lenis for its wheel.
    const touch = window.matchMedia('(hover: none) and (pointer: coarse)');
    const native = () => reduce.matches || touch.matches;
    // Each track: { name, start, span }, in page order.
    let tracks = [];
    let lenis = null;
    // (0.6.6) Lenis's frames run only while it animates (Lenis's own
    // autoRaf woke every vsync for good, idle or not).
    let lenisRaf = 0;
    const lenisStep = t => {
      lenisRaf = 0;
      if (!lenis) return;
      if (lenis.time && t < lenis.time) lenis.time = t;
      lenis.raf(t);
      if (lenis.animate.isRunning) lenisRaf = requestAnimationFrame(lenisStep);
    };
    const lenisKick = () => {
      if (!lenis || lenisRaf) return;
      // Its clock from now: a stale one would land the scroll in one step.
      lenis.time = performance.now();
      lenisRaf = requestAnimationFrame(lenisStep);
    };
    let loading = false;
    let dead = false;
    let idleId = null;
    let correctingScroll = false;

    // Wait at the current preparation milestone. Correct the
    // actual scroll as well as its published progress: no hidden travel can
    // accumulate behind the hold, and scrolling back always remains free.
    const holdForHouse = y => {
      const stop = getHouseHold(tracks, getHouseReadiness(), y, isPinned());
      if (stop == null) return y;
      if (!correctingScroll) {
        correctingScroll = true;
        try {
          // Lenis emits synchronously on immediate scrollTo. Its target is
          // reset here too, so it cannot keep pulling forward while held.
          if (lenis) lenis.scrollTo(stop, { immediate: true, force: true });
          else window.scrollTo({ top: stop, behavior: 'auto' });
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

    const measure = () => {
      const vh = probe.current?.offsetHeight || window.innerHeight;
      tracks = [...document.querySelectorAll('[data-descent]')].map((el, i) => {
        const top = el.getBoundingClientRect().top + window.scrollY;
        // The first track starts at its top; a later one where the one
        // before it ended (its top a viewport below the fold).
        return i === 0
          ? { name: el.dataset.descent, start: top, span: Math.max(1, el.offsetHeight - vh) }
          : { name: el.dataset.descent, start: top - vh, span: Math.max(1, el.offsetHeight) };
      });
      publish(lenis ? lenis.animatedScroll : window.scrollY);
    };
    remeasure.current = measure;

    // The stops: once scrolling has rested a moment (and no finger is
    // down), glide onto the nearest one in reach.
    let snapId = 0;
    let touching = false;
    const settle = () => {
      if (pinned || reduce.matches || touching) return;
      if (lenis?.isScrolling) return void schedule();
      const y = lenis ? lenis.animatedScroll : window.scrollY;
      const vh = probe.current?.offsetHeight || window.innerHeight;
      let best = null;
      // (0.5.3) Under the 3D opening the desk's path has no pull-back hold.
      const desk = document.documentElement.dataset.opening === '3d' ? DESK_STOPS_3D : DESK_STOPS;
      for (const [name, stops] of [['desk', desk], ['contact', CONTACT_STOPS]]) {
        const t = tracks.find(k => k.name === name);
        for (const at of t ? stops : []) {
          const s = t.start + at * t.span;
          const d = Math.abs(s - y);
          if (d > 1 && d < STOP_REACH * vh && (best == null || d < Math.abs(best - y))) best = s;
        }
      }
      if (best == null) return;
      if (lenis) {
        lenis.scrollTo(best, { duration: 0.9 });
        lenisKick();
      }
      else window.scrollTo({ top: best, behavior: 'smooth' });
    };
    const schedule = () => {
      window.clearTimeout(snapId);
      snapId = window.setTimeout(settle, 160);
    };
    const onTouch = (e) => {
      touching = e.type === 'touchstart';
      if (!touching) schedule();
    };

    const onNative = () => {
      publish();
      schedule();
    };
    const onLenis = (l) => {
      publish(l.animatedScroll);
      schedule();
    };
    // A status change can arrive between scroll events. Re-read the real
    // position immediately; ready/failed simply release the hold in place.
    const unsubscribeHouse = subscribeHouseReadiness(() => {
      publish(lenis ? lenis.animatedScroll : window.scrollY);
    });

    const startLenis = () => {
      if (dead || lenis || loading || native()) return;
      loading = true;
      import('lenis').then(({ default: Lenis }) => {
        loading = false;
        if (dead || lenis || native()) return;
        lenis = new Lenis({ smoothWheel: true, anchors: false });
        lenis.on('scroll', onLenis);
        lenis.on('virtual-scroll', lenisKick);
        if (isIntroLocked()) lenis.stop();
        window.removeEventListener('scroll', onNative);
        measure();
      }, () => {
        // Chunk failed: stay on native scroll.
        loading = false;
      });
    };

    const stopLenis = () => {
      if (!lenis) return;
      cancelAnimationFrame(lenisRaf);
      lenisRaf = 0;
      lenis.destroy();
      lenis = null;
      window.addEventListener('scroll', onNative, { passive: true });
      measure();
    };

    const onMotionPref = () => (native() ? stopLenis() : startLenis());

    window.addEventListener('scroll', onNative, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('touchend', onTouch, { passive: true });
    reduce.addEventListener('change', onMotionPref);
    touch.addEventListener('change', onMotionPref);
    // Catches the track mounting or unmounting, and content changing height.
    const ro = new ResizeObserver(measure);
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
      if (on) lenis?.stop();
      else lenis?.start();
    };
    const unsubscribeIntro = subscribeIntro(onIntro);
    bindIntroBlock(isIntroLocked());

    if (!native()) {
      if ('requestIdleCallback' in window) {
        idleId = window.requestIdleCallback(startLenis, { timeout: 1500 });
      } else {
        idleId = window.setTimeout(startLenis, 200);
      }
    }

    return () => {
      dead = true;
      unsubscribeHouse();
      unsubscribeIntro();
      bindIntroBlock(false);
      remeasure.current = null;
      if (idleId != null) {
        if ('cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
        else window.clearTimeout(idleId);
      }
      window.removeEventListener('scroll', onNative);
      window.removeEventListener('resize', measure);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('touchend', onTouch);
      window.clearTimeout(snapId);
      reduce.removeEventListener('change', onMotionPref);
      touch.removeEventListener('change', onMotionPref);
      ro.disconnect();
      cancelAnimationFrame(lenisRaf);
      lenis?.destroy();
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
