"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { APPS, AppIcon, DOCK } from "./apps";
import { prefetchApp, warmBrowserPreviews } from "./appLoaders";
import { glassLiveFor, kickGlass, useGlass, useGlassFlat } from "./glassStore";
import { osReduceMotion } from "./motionStore";
import { usePanel } from "./panelStore";
import { getSystem } from "./systemStore";
import { dropProps } from "./dragStore";
import styles from "./Dock.module.css";

/**
 * (0.6.1) The dock: a slab of real glass (`glassShader.js`: it refracts,
 * splits colour at its rim and reflects the wallpaper), the apps magnified
 * under the pointer, a dot under each running one, a bounce on launch, and
 * the Trash past the divider. Magnification is set straight on the items'
 * style from pointer events (no loop of its own); under reduced motion it's
 * off. (0.6.13) The swell is worked out from where the icons sit at rest,
 * not where they are mid-swell (which moved under the pointer and fed back
 * into it). Once the pointer is in, the icons follow it frame for frame
 * (`data-track`: no transition, as macOS; a transition restarted on every
 * move trailed the cursor); only coming in and leaving ease, with the glass
 * kept redrawn while they do. The WebGL glass sees only the wallpaper, so while a window runs
 * under the dock it falls back to frosted CSS glass (`data-over`).
 */

// Extra scale right under the pointer, by Settings' Magnification.
const GROW = { off: 0, small: 0.3, large: 0.62 };
const REACH = 3.2; // icon widths over which the swell falls off
const EASE_MS = 240; // the slots' width transition (0.18 s) and a margin
const ENTER_MS = 150; // the swell eases in for this long, then tracks

/**
 * Each child's centre at rest, in layout px from the list's centre. The
 * list is centred in the dock's row, so its centre doesn't move as it
 * grows; the rest layout is the padding, the gap, the slots at the base
 * size (a slot's height) and the divider, none of which the swell changes.
 */
function restCentres(list) {
  const cs = getComputedStyle(list);
  const pad = parseFloat(cs.paddingLeft) || 0;
  const gap = parseFloat(cs.columnGap) || 0;
  const out = [];
  let x = pad;
  let base = 0;
  for (const el of list.children) {
    let w;
    if (el.hasAttribute("data-slot")) {
      w = el.offsetHeight;
      base = w;
    } else {
      const ec = getComputedStyle(el);
      x += parseFloat(ec.marginLeft) || 0;
      w = el.offsetWidth;
      x += w + (parseFloat(ec.marginRight) || 0) + gap;
      continue;
    }
    out.push({ el, c: x + w / 2 });
    x += w + gap;
  }
  const half = (x - gap + pad) / 2;
  for (const o of out) o.c -= half;
  return { slots: out, base };
}

function sameDockWindows(a, b) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x.app !== y.app || x.min !== y.min || x.max !== y.max || x.x !== y.x || x.y !== y.y || x.w !== y.w || x.h !== y.h) {
      return false;
    }
  }
  return true;
}

export default memo(function Dock({ onLaunch, windows, autoHide = false, side = 'bottom', foot = 0 }) {
  const upright = side === 'right';
  // (0.6.30) On the Duo it steps aside for Control and Notification Centre, and Spotlight.
  const panel = usePanel();
  const covered = upright && (panel === '@cc' || panel === '@notes' || panel === '@spotlight');
  const listRef = useRef(null);
  // (0.6.28) While an app is full screen the dock hides below the screen and
  // comes back over the app when the pointer reaches the bottom edge.
  const [peek, setPeek] = useState(false);
  const hideTimer = useRef(0);
  useEffect(() => () => clearTimeout(hideTimer.current), []);
  useEffect(() => {
    if (!autoHide) setPeek(false);
  }, [autoHide]);
  const show = () => {
    clearTimeout(hideTimer.current);
    setPeek(true);
  };
  const hideSoon = () => {
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setPeek(false), 350);
  };
  const hidden = (autoHide && !peek) || covered;
  const [bounce, setBounce] = useState({});
  const [overWin, setOver] = useState(false);
  const flat = useGlassFlat();
  const over = overWin || flat;
  // Hidden, the dock's GL glass goes too (it would stay as an empty pill).
  const glassRef = useGlass({ shadow: 1, refract: 1 }, !over && !hidden);
  // (0.6.53) The dock slides in and out by a transform, which no
  // ResizeObserver sees: its glass, measured mid-slide, stayed stuck part
  // way out past the screen. Keep the glass live across the slide.
  useEffect(() => {
    glassLiveFor(450);
  }, [hidden, foot]);

  const dockBoxRef = useRef(null);
  const windowsRef = useRef(windows);
  windowsRef.current = windows;

  const restRef = useRef(null);
  const metricRef = useRef(null);
  const magRaf = useRef(0);
  const lastClientX = useRef(0);
  const trackT = useRef(0);
  // (0.6.20) Whether every slot is at rest: under reduced motion a
  // pointer move settles once, not on every pixel (each woke the glass).
  const atRest = useRef(true);
  useEffect(
    () => () => {
      clearTimeout(trackT.current);
      if (magRaf.current) cancelAnimationFrame(magRaf.current);
    },
    [],
  );

  const computeOver = useCallback((ws, box) => {
    if (!box) return false;
    return ws.some(
      (w) =>
        !w.min &&
        // (0.6.28) A full-screen window now reaches under the dock.
        (w.max ||
          (w.y + w.h > box.top &&
            w.x < box.left + box.width &&
            w.x + w.w > box.left)),
    );
  }, []);

  // Cache the dock's layout box via ResizeObserver instead of walking
  // offsetParent on every windows update.
  useLayoutEffect(() => {
    const el = listRef.current;
    const parent = el?.closest("[data-screen]");
    if (!el || !parent) return undefined;
    const measure = () => {
      // Layout offsets, not projected boxes (the OS may sit under a matrix3d).
      let top = 0;
      let left = 0;
      for (let n = el; n && n !== parent; n = n.offsetParent) {
        top += n.offsetTop;
        left += n.offsetLeft;
      }
      const box = { top, left, width: el.offsetWidth };
      dockBoxRef.current = box;
      metricRef.current = null;
      restRef.current = null;
      setOver(computeOver(windowsRef.current, box));
    };
    measure();
    const clearMetric = () => {
      metricRef.current = null;
    };
    window.addEventListener("resize", clearMetric, { passive: true });
    window.addEventListener("scroll", clearMetric, { passive: true });
    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(parent);
    }
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", clearMetric);
      window.removeEventListener("scroll", clearMetric);
    };
  }, [side, computeOver, foot]); // foot: it sits higher over the browser's bar

  // Pure JS overlap check against the cached dock box (zero DOM layout reads).
  useLayoutEffect(() => {
    if (dockBoxRef.current) setOver(computeOver(windows, dockBoxRef.current));
  }, [windows, computeOver]);

  const rmMql = useRef(null);
  const readMetrics = (list) => {
    // The pointer in layout px from the list's centre: the projected box's
    // centre is fixed, and its width over the layout width is the screen's
    // scale (the OS may sit under a matrix3d).
    const r = list.getBoundingClientRect();
    const scale = r.width / (list.offsetWidth || 1) || 1;
    metricRef.current = { midX: r.left + r.width / 2, scale };
    const baseH = list.firstElementChild?.offsetHeight;
    if (!restRef.current || restRef.current.base !== baseH) {
      restRef.current = restCentres(list);
    }
  };
  const enter = (e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(trackT.current);
    const list = listRef.current;
    if (list) readMetrics(list);
    trackT.current = setTimeout(() => {
      if (list) list.dataset.track = "";
    }, ENTER_MS);
  };
  const settle = () => {
    clearTimeout(trackT.current);
    if (magRaf.current) {
      cancelAnimationFrame(magRaf.current);
      magRaf.current = 0;
    }
    metricRef.current = null;
    const list = listRef.current;
    if (!list) return;
    delete list.dataset.track;
    list.querySelectorAll("[data-slot]").forEach((el) => el.style.setProperty("--s", "1"));
    atRest.current = true;
    glassLiveFor(EASE_MS);
  };
  const applyMagnify = () => {
    magRaf.current = 0;
    const mql = rmMql.current || (rmMql.current = window.matchMedia("(prefers-reduced-motion: reduce)"));
    const grow = GROW[getSystem().magnify];
    if (!grow || mql.matches || osReduceMotion()) return void (atRest.current || settle());
    const list = listRef.current;
    if (!list) return;
    if (!metricRef.current || !restRef.current) readMetrics(list);
    const rest = restRef.current;
    const m = metricRef.current;
    if (!rest?.slots.length || !rest.base || !m) return;
    const px = (lastClientX.current - m.midX) / m.scale;
    for (const { el, c } of rest.slots) {
      const d = Math.abs(px - c) / (rest.base * REACH);
      const k = Math.max(0, 1 - d);
      const s = String(Math.round((1 + grow * (k * k * (3 - 2 * k))) * 1e4) / 1e4);
      if (el.style.getPropertyValue("--s") !== s) el.style.setProperty("--s", s);
    }
    atRest.current = false;
    glassLiveFor(list.hasAttribute("data-track") ? 0 : EASE_MS);
  };
  const magnify = (e) => {
    if (e.pointerType !== "mouse") return;
    lastClientX.current = e.clientX;
    if (!magRaf.current) magRaf.current = requestAnimationFrame(applyMagnify);
  };

  const launch = (app) => {
    const fresh = onLaunch(app);
    if (fresh) setBounce((b) => ({ ...b, [app]: (b[app] ?? 0) + 1 }));
  };

  const warm = (app) => {
    prefetchApp(app);
    if (app === "browser") warmBrowserPreviews();
  };
  // (0.6.48) The Trash takes a file dragged from the Finder (dragStore.js),
  // which then explains why it can't go.
  const [trashOver, setTrashOver] = useState(false);
  const slot = (app, label, onClick, running) => (
    <li
      key={app}
      className={styles.slot}
      data-slot={app}
      data-drop={app === "trash" && trashOver ? "" : undefined}
      {...(app === "trash" ? dropProps("trash", null, setTrashOver) : null)}
    >
      <button
        type="button"
        className={styles.button}
        onClick={onClick}
        onPointerEnter={app !== "trash" ? () => warm(app) : undefined}
        onPointerDown={app !== "trash" ? () => warm(app) : undefined}
        onFocus={app !== "trash" ? () => warm(app) : undefined}
        aria-label={label}
        data-dock={app}
      >
        <span
          key={bounce[app] ?? 0}
          className={styles.lift}
          data-bounce={bounce[app] ? "" : undefined}
        >
          <AppIcon app={app} className={styles.icon} />
        </span>
        <span className={styles.label} aria-hidden="true">
          {label}
        </span>
      </button>
      <span
        className={styles.dot}
        data-on={running || undefined}
        aria-hidden="true"
      />
    </li>
  );

  return (
    <nav
      className={styles.wrap}
      aria-label="Dock"
      data-home=""
      data-side={side}
      data-hide={hidden || undefined}
      onPointerLeave={autoHide ? hideSoon : undefined}
      onFocus={autoHide ? show : undefined}
      onBlur={autoHide ? hideSoon : undefined}
    >
      {autoHide && <div className={styles.edge} aria-hidden="true" onPointerEnter={show} />}
      <div
        className={styles.shell}
        onPointerEnter={autoHide ? show : undefined}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === "transform") kickGlass();
        }}
      >
        <div
          ref={glassRef}
          className={styles.glass}
          data-over={over || undefined}
          aria-hidden="true"
        />
        <ul
          ref={listRef}
          className={styles.dock}
          onPointerEnter={upright ? undefined : enter}
          onPointerMove={upright ? undefined : magnify}
          onPointerLeave={upright ? undefined : settle}
        >
          {DOCK.map((app) =>
            slot(
              app,
              APPS[app].name,
              () => launch(app),
              windows.some((w) => w.app === app),
            ),
          )}
          <li className={styles.divider} aria-hidden="true" />
          {slot("trash", "Trash", () => {}, false)}
        </ul>
      </div>
    </nav>
  );
}, (prev, next) =>
  prev.onLaunch === next.onLaunch &&
  prev.autoHide === next.autoHide &&
  prev.side === next.side &&
  sameDockWindows(prev.windows, next.windows),
);
