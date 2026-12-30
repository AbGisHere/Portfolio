'use client';

import dynamic from 'next/dynamic';
import { loadRetry } from '../loadRetry';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DUO_MM, getDuoRest, getDuoSpot, setDuoLayWidth, subscribeDuoRest, subscribeDuoSpot, subscribeOsPrepaint } from '../gradient/screenSpot';
import ScrollCue from '../scroll/ScrollCue';
import { homographyOf, quadMatrix, setQuad } from './quadMatrix';
import { setOsLive } from './osLive';
import styles from './LaptopScreen.module.css';

// The phone's OS loads on the way down to the desk, in its own chunk.
const loadPhone = () => import('./MacDesktop');
const MacDesktop = dynamic(loadRetry(loadPhone), { ssr: false });

/**
 * The Duo's inner screen in its own points, 626 wide, laid out (2026-12-26)
 * at the size it rests at on the page: 259 px on a 390-wide phone (376 on an
 * iPhone, below). A browser
 * paints a 3D layer at its laid-out size, so at 626 a phone painted up to
 * six times the pixels it showed, and every opening and scroll in the OS waited
 * for them (iPhone 13: 17–35 fps, 50 since). Everything in the OS is in mm
 * or `--px`, both scaled here, so only the size changes. `?duolay=` sets the
 * scale (1: as it was).
 */
const POINTS = 626;
function layAt(scale) {
  const w = Math.round(POINTS * scale);
  const mm = w / DUO_MM.w;
  return { w, h: Math.round(DUO_MM.h * mm), mm, scale: w / POINTS };
}
/** The largest scale the resting screen is shown at, over its corners. */
function restScale(q) {
  const forced = Number(new URLSearchParams(window.location.search).get('duolay'));
  if (forced > 0) return Math.min(2, forced);
  // Real touch devices only (they report 5 points or more; a desktop's phone
  // emulation 1, where Chrome paints the layer at one pixel per laid-out px
  // and the smaller size blurred).
  if (!(navigator.maxTouchPoints > 1)) return 1;
  const w = POINTS;
  const h = (POINTS * DUO_MM.h) / DUO_MM.w;
  const H = homographyOf(quadMatrix(w, h, q));
  let s = 0;
  for (const [x, y] of [[0, 0], [w, 0], [w, h], [0, h]]) {
    const d = H[6] * x + H[7] * y + 1;
    const X = (H[0] * x + H[1] * y + H[2]) / d;
    const Y = (H[3] * x + H[4] * y + H[5]) / d;
    s = Math.max(
      s,
      Math.hypot(H[0] - X * H[6], H[3] - Y * H[6]) / d,
      Math.hypot(H[1] - X * H[7], H[4] - Y * H[7]) / d,
    );
  }
  // Apple's system face changes with its size, more the smaller it's set: not
  // under 0.6, where one letter-spacing undoes it (MacDesktop.module.css).
  const least = window.CSS?.supports?.('font', '-apple-system-body') ? 0.6 : 0.2;
  return Math.min(2, Math.max(least, s));
}

/**
 * (0.6.30) The OS on the desk's iPhone Duo (portrait frames): the laptop's
 * own (MacDesktop, its Duo layout), laid on as LaptopScreen.jsx lays it: pinned onto the inner screen's
 * corners (the renderer's duo spot), fading in over the last of the
 * unfolding with the wallpaper's wake, its colours at the wallpaper's pace.
 */
export default function DuoScreen() {
  const ref = useRef(null);
  const wrapRef = useRef(null);
  const [seen, setSeen] = useState(false);
  const [live, setLive] = useState(false);
  // Null until the renderer knows the frame; laid out again only when a new
  // frame shows the screen over 2% larger or smaller.
  const [embed, setEmbed] = useState(null);
  const embedRef = useRef(null);
  const placeRef = useRef(null);
  useEffect(() => {
    const lay = () => {
      const q = getDuoRest();
      if (!q) return;
      const next = layAt(restScale(q));
      const was = embedRef.current;
      if (was && Math.abs(next.w / was.w - 1) < 0.02) return;
      embedRef.current = next;
      setEmbed(next);
    };
    lay();
    return subscribeDuoRest(lay);
  }, []);
  useLayoutEffect(() => {
    if (!embed) return;
    setDuoLayWidth(embed.w);
    placeRef.current?.(getDuoSpot());
  }, [embed]);

  useEffect(() => {
    let wasShown = false;
    let wasSeen = false;
    let lastVis = '';
    let lastOp = '';
    let lastPe = '';
    let lastWc = '';
    let lastLive = null;
    let lastTf = '';
    // The wrapper's opacity, set only for the last step of the unseen paint.
    const unwrap = () => {
      const wr = wrapRef.current;
      if (wr && wr.style.opacity) {
        wr.style.opacity = '';
        wr.style.willChange = '';
      }
    };
    const place = spot => {
      const el = ref.current;
      const EMBED = embedRef.current;
      if (!EMBED) return;
      const show = Boolean(spot && spot.ui > 0.001);
      if (show !== wasShown) {
        wasShown = show;
        setLive(show);
      }
      if (show && !wasSeen) {
        wasSeen = true;
        setSeen(true);
      }
      if (!el) return;
      if (!show) {
        if (lastVis !== 'hidden') el.style.visibility = (lastVis = 'hidden');
        if (lastOp !== '0') el.style.opacity = (lastOp = '0');
        if (lastPe !== 'none') el.style.pointerEvents = (lastPe = 'none');
        if (lastLive !== false) setOsLive('duo', (lastLive = false));
        if (lastWc !== 'auto') el.style.willChange = (lastWc = 'auto');
        return;
      }
      if (el.inert) el.inert = false;
      unwrap();
      const op = String(spot.ui);
      const pe = spot.ui > 0.4 ? 'auto' : 'none';
      const osOn = spot.ui > 0.4;
      const wc = spot.ui >= 1 ? 'transform' : 'transform, opacity';
      const tf = quadMatrix(EMBED.w, EMBED.h, spot.q);
      if (lastVis !== 'visible') el.style.visibility = (lastVis = 'visible');
      if (lastWc !== wc) el.style.willChange = (lastWc = wc);
      if (lastOp !== op) el.style.opacity = (lastOp = op);
      if (lastPe !== pe) el.style.pointerEvents = (lastPe = pe);
      if (lastLive !== osOn) setOsLive('duo', (lastLive = osOn));
      if (lastTf !== tf) setQuad(el, (lastTf = tf));
    };
    placeRef.current = place;
    place(getDuoSpot());
    const off = subscribeDuoSpot(place);
    // (0.6.57) Painted once at rest, unseen (opacity 0.001 changes no pixel;
    // at 0 the browser skips the paint), where the screen viewpoint puts it,
    // then hidden again: its first paint otherwise lands mid-glide.
    let prepaintTimer = null;
    const offPrepaint = subscribeOsPrepaint(req => {
      const el = ref.current;
      const EMBED = embedRef.current;
      if (!el || !EMBED || wasShown || req?.device !== 'duo' || prepaintTimer !== null) return;
      el.inert = true; // unseen: out of the tab order and the accessibility tree
      el.style.willChange = (lastWc = 'transform, opacity');
      el.style.pointerEvents = (lastPe = 'none');
      el.style.opacity = (lastOp = '0.001');
      el.style.visibility = (lastVis = 'visible');
      // Each size the glide shows it at, 150 ms apiece, then hidden.
      let i = 0;
      const step = () => {
        if (wasShown) {
          prepaintTimer = null;
          el.inert = false;
          unwrap();
          return;
        }
        if (i < req.qs.length) {
          setQuad(el, (lastTf = quadMatrix(EMBED.w, EMBED.h, req.qs[i++])));
          prepaintTimer = setTimeout(step, i < req.qs.length ? 150 : 400);
          return;
        }
        // Then as it rests there at full opacity (drawn straight, tile by
        // tile, not through the fade's layer), the wrapper keeping it unseen.
        const wr = wrapRef.current;
        if (i === req.qs.length && wr) {
          i++;
          wr.style.willChange = 'opacity';
          wr.style.opacity = '0.001';
          el.style.opacity = (lastOp = '1');
          el.style.willChange = (lastWc = 'transform');
          prepaintTimer = setTimeout(step, 400);
          return;
        }
        prepaintTimer = null;
        el.inert = false;
        unwrap();
        place(null);
      };
      step();
    });
    return () => {
      off();
      offPrepaint();
      if (prepaintTimer !== null) clearTimeout(prepaintTimer);
      setOsLive('duo', false);
    };
  }, []);

  // (0.6.53) And mounted, paused and hidden, in idle time once it's here:
  // built as the screen first woke, at the end of the first glide, it cost
  // that glide a 300 ms frame (iPhone 16; the second glide was clean).
  useEffect(() => {
    let off = false;
    let id = null;
    const ric = typeof window.requestIdleCallback === 'function';
    loadPhone()
      .then(() => {
        if (off) return;
        id = ric ? window.requestIdleCallback(() => setSeen(true)) : setTimeout(() => setSeen(true), 300);
      })
      .catch(() => {});
    return () => {
      off = true;
      if (id !== null) (ric ? window.cancelIdleCallback(id) : clearTimeout(id));
    };
  }, []);

  return (
    <>
      <div ref={wrapRef} className={styles.wrap}>
        <div ref={ref} className={styles.screen} style={{ width: embed?.w, height: embed?.h, visibility: 'hidden' }}>
          {seen && embed && <MacDesktop embed={embed} paused={!live} duo />}
        </div>
      </div>
      <ScrollCue />
    </>
  );
}
