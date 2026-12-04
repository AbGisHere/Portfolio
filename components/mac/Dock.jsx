"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { APPS, AppIcon, DOCK } from "./apps";
import { kickGlass, useGlass } from "./glassStore";
import { osReduceMotion } from "./motionStore";
import styles from "./Dock.module.css";

/**
 * (0.6.1) The dock: a slab of real glass (`glassShader.js`: it refracts,
 * splits colour at its rim and reflects the wallpaper), the apps magnified
 * under the pointer, a dot under each running one, a bounce on launch, and
 * the Trash past the divider. Magnification is set straight on the items'
 * style from pointer events (no loop of its own); under reduced motion it's
 * off. The WebGL glass sees only the wallpaper, so while a window runs
 * under the dock it falls back to frosted CSS glass (`data-over`).
 */

const GROW = 0.62; // extra scale right under the pointer
const REACH = 3.2; // icon widths over which the swell falls off

export default function Dock({ onLaunch, windows }) {
  const listRef = useRef(null);
  const [bounce, setBounce] = useState({});
  const [over, setOver] = useState(false);
  const glassRef = useGlass({ shadow: 1, refract: 1 }, !over);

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
          !w.max &&
          w.y + w.h > top &&
          w.x < left + d.width &&
          w.x + w.w > left,
      ),
    );
  }, [windows]);

  const magnify = (e) => {
    if (e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || osReduceMotion()) return settle();
    const items = listRef.current?.querySelectorAll("[data-slot]");
    if (!items?.length) return;
    // (0.6.6) Every box read before any is written: a write between two
    // reads forced a layout per icon on each pointer move.
    const unit = items[0].querySelector("button").getBoundingClientRect().width || 1;
    const centres = Array.from(items, (el) => {
      const r = el.getBoundingClientRect();
      return r.left + r.width / 2;
    });
    items.forEach((el, i) => {
      const d = Math.abs(e.clientX - centres[i]) / (unit * REACH);
      const k = Math.max(0, 1 - d);
      el.style.setProperty("--s", String(1 + GROW * (k * k * (3 - 2 * k))));
    });
    kickGlass();
  };
  const settle = () => {
    listRef.current
      ?.querySelectorAll("[data-slot]")
      .forEach((el) => el.style.setProperty("--s", "1"));
    kickGlass();
  };

  const launch = (app) => {
    const fresh = onLaunch(app);
    if (fresh) setBounce((b) => ({ ...b, [app]: (b[app] ?? 0) + 1 }));
  };

  const slot = (app, label, onClick, running) => (
    <li key={app} className={styles.slot} data-slot={app}>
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
    <nav className={styles.wrap} aria-label="Dock">
      <div className={styles.shell}>
        <div
          ref={glassRef}
          className={styles.glass}
          data-over={over || undefined}
          aria-hidden="true"
        />
        <ul
          ref={listRef}
          className={styles.dock}
          onPointerMove={magnify}
          onPointerLeave={settle}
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
