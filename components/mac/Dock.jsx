"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { APPS, AppIcon, DOCK } from "./apps";
import { glassLiveFor, useGlass } from "./glassStore";
import { osReduceMotion } from "./motionStore";
import { usePanel } from "./panelStore";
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

const GROW = 0.62; // extra scale right under the pointer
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

export default function Dock({ onLaunch, windows, autoHide = false, side = 'bottom' }) {
  const upright = side === 'right';
  // (0.6.30) On the Duo it steps aside for Control and Notification Centre.
  const panel = usePanel();
  const covered = upright && (panel === '@cc' || panel === '@notes');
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
  const [over, setOver] = useState(false);
  // Hidden, the dock's GL glass goes too (it would stay as an empty pill).
  const glassRef = useGlass({ shadow: 1, refract: 1 }, !over && !hidden);

  useLayoutEffect(() => {
    const el = listRef.current;
    const parent = el?.closest("[data-screen]");
    if (!el || !parent) return;
    // Layout offsets, not projected boxes (the OS may sit under a matrix3d).
    let top = 0;
    let left = 0;
    for (let n = el; n && n !== parent; n = n.offsetParent) {
      top += n.offsetTop;
      left += n.offsetLeft;
    }
    const d = { width: el.offsetWidth };
    setOver(
      windows.some(
        (w) =>
          !w.min &&
          // (0.6.28) A full-screen window now reaches under the dock.
          (w.max ||
            (w.y + w.h > top &&
          w.x < left + d.width &&
          w.x + w.w > left)),
      ),
    );
  }, [windows]);

  const restRef = useRef(null);
  const trackT = useRef(0);
  // (0.6.20) Whether every slot is at rest: under reduced motion a
  // pointer move settles once, not on every pixel (each woke the glass).
  const atRest = useRef(true);
  useEffect(() => () => clearTimeout(trackT.current), []);
  const rmMql = useRef(null);
  const enter = (e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(trackT.current);
    const list = listRef.current;
    trackT.current = setTimeout(() => {
      if (list) list.dataset.track = "";
    }, ENTER_MS);
  };
  const magnify = (e) => {
    if (e.pointerType !== "mouse") return;
    const mql = rmMql.current || (rmMql.current = window.matchMedia("(prefers-reduced-motion: reduce)"));
    if (mql.matches || osReduceMotion()) return void (atRest.current || settle());
    const list = listRef.current;
    if (!list) return;
    // The rest layout, kept until the OS's size (a slot's height) changes.
    // (0.6.6) Every box read before any is written.
    let rest = restRef.current;
    if (!rest || rest.base !== list.firstElementChild?.offsetHeight) {
      rest = restRef.current = restCentres(list);
    }
    if (!rest.slots.length || !rest.base) return;
    // The pointer in layout px from the list's centre: the projected box's
    // centre is fixed, and its width over the layout width is the screen's
    // scale (the OS may sit under a matrix3d).
    const r = list.getBoundingClientRect();
    const scale = r.width / (list.offsetWidth || 1) || 1;
    const px = (e.clientX - (r.left + r.width / 2)) / scale;
    for (const { el, c } of rest.slots) {
      const d = Math.abs(px - c) / (rest.base * REACH);
      const k = Math.max(0, 1 - d);
      const s = String(Math.round((1 + GROW * (k * k * (3 - 2 * k))) * 1e4) / 1e4);
      if (el.style.getPropertyValue("--s") !== s) el.style.setProperty("--s", s);
    }
    atRest.current = false;
    glassLiveFor(list.hasAttribute("data-track") ? 0 : EASE_MS);
  };
  const settle = () => {
    clearTimeout(trackT.current);
    const list = listRef.current;
    if (!list) return;
    delete list.dataset.track;
    list.querySelectorAll("[data-slot]").forEach((el) => el.style.setProperty("--s", "1"));
    atRest.current = true;
    glassLiveFor(EASE_MS);
  };

  const launch = (app) => {
    const fresh = onLaunch(app);
    if (fresh) setBounce((b) => ({ ...b, [app]: (b[app] ?? 0) + 1 }));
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
      data-side={side}
      data-hide={hidden || undefined}
      onPointerLeave={autoHide ? hideSoon : undefined}
      onFocus={autoHide ? show : undefined}
      onBlur={autoHide ? hideSoon : undefined}
    >
      {autoHide && <div className={styles.edge} aria-hidden="true" onPointerEnter={show} />}
      <div className={styles.shell} onPointerEnter={autoHide ? show : undefined}>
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
}
