'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { clearGlassLive, setGlassDragOffset, useGlass } from './glassStore';
import styles from './GlassButton.module.css';

/**
 * A button of real glass in a window (2026-12-24): a pane of the WebGL
 * glass, as Notification Centre's cards are, drawn over the window's own
 * (layer 1), so it bends the live wallpaper and follows the window as it's
 * dragged or resized (glassStore.js). `gold` is the glass tinted, for the
 * one main action. While the window itself is CSS (over another window, or
 * covered) the pane is off and the button is frosted in CSS, as the cards
 * are. A pane is drawn under the page, so on a solid sheet (Finder's alert,
 * its preview on the Duo) wrap it in `<WindowGlass.Provider value={false}>`.
 *
 * `even` (2026-12-30): for the controls of an app's bar, side by side. One
 * height and one frosting for all of them, with no pane: each pane picks up
 * its own bit of wallpaper, so in a row they never matched (the owner).
 */
export const WindowGlass = createContext(false);

// Small, with words on it: frosted right through, so the wallpaper reaches
// it as soft light. Any clearer and a ribbon's edge behind the label read as
// a smudge on the button (the owner, 2026-12-24).
const GOLD = { refract: 0.3, frost: 1, tint: 1, layer: 1 };
const CLEAR = { refract: 0.3, frost: 1, layer: 1 };

/** The nearest thing that scrolls around `el`, inside its window. */
function scrollerOf(el) {
  for (let n = el.parentElement; n && !n.hasAttribute('data-screen') && n.tagName !== 'SECTION'; n = n.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
  }
  return null;
}

/**
 * Inside something that scrolls: a pane isn't clipped, so it's glass only
 * while all of it shows (`inView`), and it moves with the scroll by the
 * distance scrolled, as a dragged window's does, with no layout read until
 * the scroll stops.
 */
function useScrolledGlass(elRef) {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = elRef.current;
    const box = el && scrollerOf(el);
    if (!box || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(es => setInView(es[es.length - 1].intersectionRatio > 0.98), { root: box, threshold: [0, 0.98, 1] });
    io.observe(el);
    let from = [box.scrollLeft, box.scrollTop];
    let timer = 0;
    const settle = () => {
      timer = 0;
      from = [box.scrollLeft, box.scrollTop];
      clearGlassLive(el);
    };
    const onScroll = () => {
      setGlassDragOffset(el, from[0] - box.scrollLeft, from[1] - box.scrollTop);
      clearTimeout(timer);
      timer = setTimeout(settle, 140);
    };
    box.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      io.disconnect();
      clearTimeout(timer);
      box.removeEventListener('scroll', onScroll);
    };
  }, [elRef]);
  return inView;
}

export default function GlassButton({ as: Tag = 'button', gold = false, even = false, className = '', children, ...rest }) {
  const elRef = useRef(null);
  const inView = useScrolledGlass(elRef);
  const live = useContext(WindowGlass) && inView && !even;
  const glassRef = useGlass(gold ? GOLD : CLEAR, live);
  const ref = useCallback(
    el => {
      elRef.current = el;
      glassRef(el);
    },
    [glassRef],
  );
  return (
    <Tag
      ref={ref}
      type={Tag === 'button' ? 'button' : undefined}
      {...rest}
      className={`${styles.button} ${className}`}
      data-gold={gold || undefined}
      data-over={(!live && !even) || undefined}
      data-even={even || undefined}
    >
      {children}
    </Tag>
  );
}
