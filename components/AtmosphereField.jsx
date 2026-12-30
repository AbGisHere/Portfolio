'use client';

import dynamic from 'next/dynamic';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from './ThemeProvider';
import SunToggle from './SunToggle';
import { loadRetry } from './loadRetry';
import { getLampSpot, subscribeLampSpot } from './gradient/lampSpot';
import { getDescent, subscribeDescent } from './scroll/descent';
import { isIntroLocked, subscribeIntro } from './scroll/intro';
import themes from './gradient/themes';
import { SKY_VARS } from './gradient/sky';
import styles from './AtmosphereField.module.css';

// Browser-only and kept out of the initial bundle: the WebGL renderer, and
// (0.6.81) pictures of its scene for where it can't run. The layered 2D scene,
// the fallback until then, stays for the parity checks (`?renderer=layers`).
// (0.6.60) The renderer's files named in the page's HTML, so they download
// beside the first scripts instead of after they've run: RendererPreload is
// rendered on the server only for the preloads next/dynamic writes; it draws
// nothing. (0.6.65) The renderer's one import(): written a second time, the
// bundler made a second 20 KB file for it, and the page preloaded that one,
// not the one the renderer waits for.
let loadMistCanvas;
const preloads = load => {
  loadMistCanvas = load;
  return () => load().then(() => () => null);
};
const RendererPreload = dynamic(loadRetry(preloads(() => import('./gradient/gl/MistCanvas'))));
// (0.6.64) Never arrived: the stills, as when WebGL fails.
function NoRenderer({ onFail }) {
  useEffect(() => {
    onFail?.(new Error('the renderer failed to load'));
  }, [onFail]);
  return null;
}
const MistCanvas = dynamic(loadRetry(() => loadMistCanvas(), NoRenderer), { ssr: false });
const StillScene = dynamic(loadRetry(() => import('./gradient/stills/StillScene')), { ssr: false });
const LayeredScene = dynamic(loadRetry(() => import('./gradient/layers/LayeredScene')), { ssr: false });
// (0.6.1) The OS on the laptop's screen: its own chunk, the OS itself loaded
// only once the laptop wakes (LaptopScreen.jsx).
const LaptopScreen = dynamic(loadRetry(() => import('./mac/LaptopScreen')), { ssr: false });
// (0.6.30) The phone's OS on the Duo (portrait frames), the same way.
const DuoScreen = dynamic(loadRetry(() => import('./mac/DuoScreen')), { ssr: false });
// (0.6.7) The lamp's hit target, with the lamp's, laptop's and Duo's shapes
// it reads, loads once the desk first shows the lamp (it's hidden until
// then): out of the first download.
const LampToggle = dynamic(loadRetry(() => import('./LampToggle')), { ssr: false });
// (0.5.12) The WebGL renderer's chunk asked for as this module loads, not
// after hydration and the renderer pick: the mountains come first.
if (typeof window !== 'undefined' && typeof WebGL2RenderingContext !== 'undefined') loadMistCanvas().catch(() => {});

const RENDERERS = ['gl', 'stills', 'layers'];
// After a lost WebGL context, how long to wait before trying WebGL again, and
// how many times.
const RETRY_MS = 2000;
const RETRIES = 3;
/**
 * (0.6.81) Some phones won't give a page a new context once they've taken one
 * away, until it's loaded again (Chrome on budget Adreno). So when the tries
 * run out the page reloads by itself, once a tab, back to where it was. Never
 * under someone's hands: not while a window is open or a field has the focus.
 */
const BACK = 'abg-back';
const inUse = () =>
  Boolean(document.querySelector('[data-embed-screen] [data-lights]')) || /^(INPUT|TEXTAREA|IFRAME)$/.test(document.activeElement?.tagName ?? '');
function reloadOnce() {
  try {
    if (sessionStorage.getItem(BACK) !== null) return;
    sessionStorage.setItem(BACK, String(Math.round(window.scrollY)));
    if (sessionStorage.getItem(BACK) === null) return;
  } catch {
    return; // nowhere to note it: it could reload for ever
  }
  window.location.reload();
}

const hasWebGL2 = () => {
  try {
    const probe = document.createElement('canvas').getContext('webgl2');
    probe?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!probe;
  } catch {
    return false;
  }
};

// `?renderer=gl|stills|layers` forces one (parity checks, debugging); otherwise
// WebGL2 when the browser has it, else the stills. (0.5.12) The
// first pick only asks whether the browser knows WebGL2, without making a
// throwaway context (30–100 ms on phones); where the real one then fails,
// the renderer falls back itself (MistCanvas `onFail`).
function pickRenderer() {
  const forced = new URLSearchParams(window.location.search).get('renderer');
  if (RENDERERS.includes(forced)) return forced;
  return typeof WebGL2RenderingContext !== 'undefined' ? 'gl' : 'stills';
}

/**
 * One scene, one clock. Switching theme hands the renderer a new recipe and
 * the sky turns to it (components/gradient/orbit.js): the sun and moon cross
 * on one arc while the palette passes through the in-between skies and the
 * ridges reshape, all on the same ease; at rest the spring holds the scene.
 *
 * The sky used to be two stacked CSS gradients crossfading on opacity, which
 * looked symmetric but wasn't — compositing a dark layer over a light one
 * kills brightness far faster than the reverse, so night arrived early and day
 * arrived in a late rush. Interpolating the stops instead is symmetric by
 * construction, and it's the same animation the ridges are already on.
 */
export default function AtmosphereField() {
  const { theme } = useTheme();
  const { recipe } = themes[theme];
  // Decided after mount (it needs the browser); the CSS backdrop covers the gap.
  // Once only: a browser's WebGL support doesn't change mid-visit, and a lost
  // context is handled on its own below.
  const [renderer, setRenderer] = useState(null);
  const [lampSeen, setLampSeen] = useState(false);
  const [device, setDevice] = useState(null);
  const descended = useRef(false);
  useEffect(() => {
    if (lampSeen) return undefined;
    if (getLampSpot()) {
      setLampSeen(true);
      return undefined;
    }
    return subscribeLampSpot(spot => {
      if (spot) setLampSeen(true);
    });
  }, [lampSeen]);
  // Gate LaptopScreen and DuoScreen on the active device and on descent
  // starting, so scroll=0 downloads neither and only the matching device's
  // OS stays mounted across landscape ↔ portrait rotations (0.6.29).
  const hasDevice = renderer === 'gl' || renderer === 'stills';
  useEffect(() => {
    if (!hasDevice) return undefined;
    let offDescent = null;
    const pick = () => {
      import('./mac/MacDesktop').catch(() => {});
      setDevice(window.innerHeight > window.innerWidth ? 'duo' : 'laptop');
    };
    const onDescent = () => {
      const d = getDescent();
      if (!((d.about ?? 0) > 0.001 || (d.desk ?? 0) > 0 || (d.contact ?? 0) > 0)) return;
      descended.current = true;
      offDescent?.();
      offDescent = null;
      pick();
    };
    const onResize = () => {
      if (descended.current) pick();
    };
    if (descended.current) pick();
    else {
      onDescent();
      if (!descended.current) offDescent = subscribeDescent(onDescent);
    }
    // (0.6.53) Or 3 s at rest on the opening after the intro, in idle
    // time: the OS's code fetched and its DOM built before the first glide,
    // not during it (the descent starting is the glide itself).
    let restId = null;
    let idleId = null;
    const ric = typeof window.requestIdleCallback === 'function';
    const introOver = () => {
      const phase = document.documentElement.dataset.intro;
      return !isIntroLocked() && (phase === 'done' || phase === 'off');
    };
    const early = () => {
      clearTimeout(restId);
      if (descended.current) return;
      restId = setTimeout(() => {
        if (!introOver()) return early();
        idleId = (ric ? window.requestIdleCallback : setTimeout)(() => {
          idleId = null;
          if (descended.current) return;
          descended.current = true;
          offDescent?.();
          offDescent = null;
          pick();
        });
      }, 3000);
    };
    const offIntro = subscribeIntro(early);
    early();
    window.addEventListener('resize', onResize);
    return () => {
      offDescent?.();
      offIntro();
      clearTimeout(restId);
      if (idleId !== null) (ric ? window.cancelIdleCallback(idleId) : clearTimeout(idleId));
      window.removeEventListener('resize', onResize);
    };
  }, [hasDevice]);
  useEffect(() => {
    // Back from its own reload: where it was, before the renderer looks (the
    // intro runs only at the top).
    try {
      const y = Number(sessionStorage.getItem(BACK));
      if (y > 0) {
        sessionStorage.setItem(BACK, '0');
        window.scrollTo(0, y);
      }
    } catch {}
    setRenderer(pickRenderer());
  }, []);
  // (0.5.40) The intro runs only in the GL renderer; the fallback ends its
  // wait (and the loading line) at once.
  useEffect(() => {
    if (renderer && renderer !== 'gl' && !document.documentElement.dataset.intro) document.documentElement.dataset.intro = 'off';
  }, [renderer]);
  // WebGL failed. If it never built, the stills stay. If the context was lost
  // (a GPU reset, a backgrounded tab), they cover while WebGL gets a few more
  // tries, then a reload; each waits for the OS to be out of use, which goes
  // on working on the picture.
  const retries = useRef(0);
  const retry = useRef(0);
  const fallBack = useCallback(err => {
    if (typeof window !== 'undefined' && Array.isArray(window.__errors) && window.__errors.length < 20) {
      window.__errors.push(`[gl-fallback] ${err?.message || 'unknown'}${err?.lost ? ` (retry ${retries.current + 1}/${RETRIES})` : ''}`);
    }
    setRenderer('stills');
    if (!err?.lost) return;
    const again = () => {
      if (document.hidden || inUse()) {
        retry.current = setTimeout(again, RETRY_MS);
        return;
      }
      if (retries.current >= RETRIES) return void reloadOnce();
      retries.current += 1;
      if (hasWebGL2()) setRenderer('gl');
      else retry.current = setTimeout(again, RETRY_MS);
    };
    clearTimeout(retry.current);
    retry.current = setTimeout(again, RETRY_MS);
  }, []);
  useEffect(() => () => clearTimeout(retry.current), []);

  return (
    <>
    {/* Under the scene's foot, while a keyboard has it slid up (sceneFoot.js). */}
    <canvas className={styles.foot} data-foot="" width="48" height="24" aria-hidden="true" />
    {/* The backdrop (SKY_VARS) is painted behind the renderer: what shows
        before its chunk arrives, and in any frame it drops, instead of the
        page's near-black. */}
    <aside className={styles.field} style={SKY_VARS} data-lift="" aria-label="Time of day">
      <Suspense fallback={null}>
        <RendererPreload />
      </Suspense>
      <div className={styles.scene} aria-hidden="true" data-renderer={renderer ?? undefined}>
        {renderer === 'gl' && <MistCanvas recipe={recipe} onFail={fallBack} />}
        {renderer === 'stills' && <StillScene />}
        {renderer === 'layers' && <LayeredScene recipe={recipe} />}
      </div>

      {/* (0.5.40) The intro's loading line: fills as the mountains load
          (MistCanvas sets --intro-p), gone once the tilt starts. */}
      <div className={styles.loading} aria-hidden="true">
        <span className={styles.loadingFill} data-intro-fill="" />
      </div>

      <SunToggle recipe={recipe} />
      {lampSeen && <LampToggle recipe={recipe} />}
      {hasDevice && device === 'laptop' && <LaptopScreen />}
      {hasDevice && device === 'duo' && <DuoScreen />}
    </aside>
    </>
  );
}
