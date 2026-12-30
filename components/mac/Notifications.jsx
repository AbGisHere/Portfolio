'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppIcon } from './apps';
import { copyText } from './clipStore';
import { glassLiveFor, useGlass, useGlassFlat } from './glassStore';
import { osReduceMotion } from './motionStore';
import { overWindow, useWindows } from './windowStore';
import { useCtf } from './ctfStore';
import { isTouchScreen } from './touch';
import styles from './Notifications.module.css';

/**
 * (0.6.2) Notification Centre: opens from the clock in the menu bar, as
 * macOS draws it. No panel and no date: under the menu bar (which stays
 * clear), a subtle blur behind just this area, feathered at its edges (a
 * blur-only pane in glassShader.js, under the cards); a
 * "Notification Centre" heading with a round close; the notifications as
 * cards of real glass, the dock's (`glassShader.js`: refraction, colour at
 * the rim, a little frost), one below another, each dismissable; the ×
 * grows into "Clear all" on hover.
 *
 * The WebGL glass sees only the wallpaper, so while a window runs under the
 * cards they fall back to frosted CSS glass (`data-over`), as the dock does.
 *
 * (0.6.85) The cards slide in one after another; cleared, they leave the same
 * way, off the nearest edge, and by touch the centre shuts behind them. By
 * touch one is thrown off with a finger, and those under it close up. What's
 * cleared stays so for the visit.
 *
 * The notifications are the OS's own (no facts about the owner; content
 * comes last, CLAUDE.md): pointers into the apps until they're built.
 */
export const WELCOME = { id: 'welcome', app: 'about', title: 'Welcome', body: 'Yes, this screen works. Open About for my résumé, or look around.', when: 'now' };
const SEED = [
  WELCOME,
  { id: 'projects', app: 'browser', title: 'Projects', body: 'Every one of them runs, live, in the Browser.', when: 'now' },
  { id: 'notes', app: 'notes', title: 'Dev log', body: 'How this site was built, layer by layer. It’s in Notes.', when: '5m ago' },
  { id: 'terminal', app: 'terminal', title: 'Terminal', body: 'Try a command or two. Some of them do more than you think.', when: '1h ago' },
];

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const STEP_MS = 45; // from one card to the next
const cleared = new Set();
const still = () => osReduceMotion() || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A button of clear glass, the cards' and the dock's (refraction, colour at the rim). */
function FrostButton({ over, leaving, className, children, ...rest }) {
  const ref = useGlass({ refract: 0.7, frost: 0.35 }, !over && !leaving);
  // While the pill changes shape, keep the WebGL glass re-reading its box
  // each frame (the GL loop only redraws when kicked).
  // (0.6.20) The glass redraws on GL's own frame loop while it follows.
  const follow = () => glassLiveFor(560);
  return (
    <button
      type="button"
      ref={ref}
      className={className}
      data-over={over || undefined}
      onPointerEnter={follow}
      onPointerLeave={follow}
      onFocus={follow}
      onBlur={follow}
      {...rest}
    >
      {children}
    </button>
  );
}

/** `place`: where it comes in the list, sliding in after those above it. */
export function Card({ n, over, onOpen, onDismiss, place = null, away = false, liRef, onThrown }) {
  // Its glass comes with it, not ahead.
  const [up, setUp] = useState(place === null);
  useEffect(() => {
    if (up) return undefined;
    const t = setTimeout(() => setUp(true), place * STEP_MS);
    return () => clearTimeout(t);
  }, [up, place]);
  const glassRef = useGlass({ refract: 0.7, frost: 0.35 }, up && !away && !over);
  const el = useRef(null);
  const ref = useCallback(
    node => {
      el.current = node;
      glassRef(node);
      liRef?.(n.id, node);
    },
    [glassRef, liRef, n.id],
  );
  // By touch: dragged sideways with the finger, and thrown off.
  const dragged = useRef(false);
  const endRef = useRef(null);
  useEffect(() => () => endRef.current?.(), []);
  const drag = e => {
    dragged.current = false;
    if (!onThrown || e.pointerType === 'mouse') return;
    e.stopPropagation(); // not the bar's swipe down
    const node = el.current;
    const wide = node.offsetWidth;
    const k = wide / (node.getBoundingClientRect().width || wide); // the device's own px for the page's
    const { pointerId, clientX: x0, clientY: y0 } = e;
    let x = 0;
    let speed = 0;
    let at = e.timeStamp;
    const move = ev => {
      if (ev.pointerId !== pointerId) return;
      const dx = ev.clientX - x0;
      const dy = ev.clientY - y0;
      if (!dragged.current) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return end();
        if (Math.abs(dx) < 8) return undefined;
        dragged.current = true;
      }
      const to = dx * k;
      speed = speed * 0.4 + ((to - x) / Math.max(1, ev.timeStamp - at)) * 0.6;
      at = ev.timeStamp;
      x = to;
      node.style.transform = `translateX(${x}px)`;
      glassLiveFor(80);
      return undefined;
    };
    const drop = ev => {
      if (ev.pointerId !== pointerId) return;
      end();
      if (!dragged.current) return;
      const flung = Math.abs(speed) > wide / 700 && speed * x > 0 && ev.timeStamp - at < 90;
      if (ev.type === 'pointerup' && (flung || Math.abs(x) > wide * 0.4)) {
        onThrown(Math.sign(x), x);
        return;
      }
      node.style.transform = '';
      if (still()) return;
      node.animate([{ transform: `translateX(${x}px)` }, { transform: 'none' }], { duration: 320, easing: EASE });
      glassLiveFor(380);
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
      endRef.current = null;
    };
    endRef.current?.();
    endRef.current = end;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
  };
  // The × on its corner: clear glass like the card's, over it.
  const [hot, setHot] = useState(false);
  const xRef = useGlass({ refract: 0.7, frost: 0.35, layer: 1 }, hot && !over);
  return (
    <li
      ref={ref}
      className={styles.card}
      style={place === null ? undefined : { '--at': `${place * STEP_MS}ms` }}
      data-in={place === null ? undefined : ''}
      data-over={over || undefined}
      onPointerDown={drag}
      onClickCapture={e => {
        if (!dragged.current) return;
        dragged.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
      onPointerEnter={() => setHot(true)}
      onPointerLeave={() => setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
    >
      <button type="button" className={styles.open} onClick={onOpen}>
        <AppIcon app={n.app} className={styles.icon} />
        <span className={styles.text}>
          <span className={styles.row}>
            <span className={styles.title}>{n.title}</span>
            <span className={styles.when}>{n.when}</span>
          </span>
          <span className={styles.body}>{n.body}</span>
        </span>
      </button>
      <button type="button" ref={xRef} className={styles.dismiss} data-over={over || undefined} aria-label={`Dismiss ${n.title}`} onClick={onDismiss}>
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <path d="M3 3l4 4M7 3l-4 4" />
        </svg>
      </button>
    </li>
  );
}

export default function Notifications({ onOpenApp, onClose, duo = false, leaving = false }) {
  const { windows } = useWindows();
  const [items, setItems] = useState(() => SEED.filter(n => !cleared.has(n.id)));
  // (0.6.46) The CTF's clues (ctfStore.js) as they're found, newest first,
  // so every stage can be played on the Duo too, where the battery has no panel.
  const ctf = useCtf();
  const [gone, setGone] = useState(() => new Set());
  const [copied, setCopied] = useState(null);
  const clues = [
    ctf.notes.lights && { id: 'ctf-lights', app: 'settings', title: 'Lights', body: ctf.notes.lights.split('\n')[0], when: 'now' },
    ctf.notes.mug && { id: 'ctf-mug', app: 'settings', title: 'Tea Mug', body: ctf.notes.mug, when: 'now' },
    ctf.notes.firefly && { id: 'ctf-firefly', app: 'settings', title: 'Firefly Guest', body: ctf.notes.firefly, when: 'now' },
    ctf.notes.battery && { id: 'ctf-battery', app: 'settings', title: 'Battery', body: ctf.notes.battery, when: 'tap to copy' },
  ].filter(n => n && !gone.has(n.id));
  // (0.6.85) Taken to be over any open window until it's measured: its WebGL
  // glass, on for one frame, showed the wallpaper through the app.
  const [overWin, setOver] = useState(() => windows.some(w => !w.min));
  const flat = useGlassFlat();
  const over = overWin || flat;
  const blurRef = useGlass({ frost: 2, layer: -1, refract: 0 }, !over && !leaving);
  const ref = useRef(null);
  const all = [...clues, ...items];
  const drop = ids => {
    // (The CTF's clues come back with the centre: on the Duo they're only here.)
    for (const id of ids) if (!id.startsWith('ctf-')) cleared.add(id);
    setGone(s => new Set([...s, ...ids.filter(id => id.startsWith('ctf-'))]));
    setItems(list => list.filter(n => !ids.includes(n.id)));
  };
  // Sent off the side, one after another: `dir` 1 to the right, −1 to the left.
  const lis = useRef(new Map());
  const [setLi] = useState(() => (id, el) => (el ? lis.current.set(id, el) : lis.current.delete(id)));
  const off = useRef(new Set());
  const timers = useRef(new Set());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);
  const send = (ids, { dir = duo ? -1 : 1, from = 0, then } = {}) => {
    const going = ids.filter(id => !off.current.has(id));
    if (!going.length) return;
    if (still()) {
      drop(going);
      then?.();
      return;
    }
    const thrown = from !== 0;
    const ms = thrown ? 240 : 320;
    going.forEach((id, i) => {
      off.current.add(id);
      const el = lis.current.get(id);
      if (!el) return;
      el.style.pointerEvents = 'none';
      el.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${dir * el.offsetWidth * 1.3}px)` }], {
        duration: ms,
        delay: i * STEP_MS,
        easing: thrown ? 'cubic-bezier(0.25, 0.6, 0.5, 1)' : 'cubic-bezier(0.55, 0, 0.8, 0.45)',
        fill: 'both',
      });
    });
    const whole = ms + (going.length - 1) * STEP_MS;
    glassLiveFor(whole + 60);
    const t = setTimeout(() => {
      timers.current.delete(t);
      going.forEach(id => off.current.delete(id));
      drop(going);
      then?.();
    }, whole);
    timers.current.add(t);
  };
  // One gone, those under it close up.
  const tops = useRef(new Map());
  const ids = all.map(n => n.id).join();
  useLayoutEffect(() => {
    const was = tops.current;
    const now = new Map();
    let moved = false;
    for (const [id, el] of lis.current) {
      const top = el.offsetTop;
      now.set(id, top);
      if (was.has(id) && was.get(id) !== top && !still()) {
        el.animate([{ transform: `translateY(${was.get(id) - top}px)` }, { transform: 'none' }], { duration: 360, easing: EASE });
        moved = true;
      }
    }
    tops.current = now;
    if (moved) glassLiveFor(420);
  }, [ids]);
  // While they come in, their glass with them.
  useEffect(() => glassLiveFor(900), []);

  // A window under the cards? Layout offsets, not projected boxes (the OS
  // may sit under a matrix3d on the laptop).
  useLayoutEffect(() => {
    setOver(overWindow(ref.current, windows));
  }, [windows, all.length]);

  const close = (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M3 3l4 4M7 3l-4 4" />
    </svg>
  );

  return (
    <section ref={ref} className={styles.panel} aria-label="Notification Centre" data-leaving={leaving || undefined} inert={leaving || undefined} data-owns-scroll>
      <div ref={blurRef} className={styles.blur} data-over={over || undefined} aria-hidden="true" />
      <div className={styles.head}>
        <h2 className={styles.heading}>Notification Centre</h2>
        {/* As on macOS: the × grows into "Clear all" under the pointer, and
            clears; with nothing left it closes the centre. */}
        <FrostButton
          over={over}
          className={styles.round}
          data-clear={all.length > 0 || undefined}
          aria-label={all.length ? 'Clear all notifications' : 'Close Notification Centre'}
          leaving={leaving}
          onClick={all.length ? () => send(all.map(n => n.id), { then: duo || isTouchScreen() ? onClose : undefined }) : onClose}
        >
          {close}
          {all.length > 0 && (
            <span className={styles.clearLabel} aria-hidden="true">
              <span>Clear all</span>
            </span>
          )}
        </FrostButton>
      </div>

      {all.length > 0 ? (
        <>
          <ul className={styles.list}>
            {all.map((n, i) => (
              <Card
                key={n.id}
                n={copied === n.id ? { ...n, when: 'Copied' } : n}
                over={over}
                away={leaving}
                place={i}
                liRef={setLi}
                onThrown={(dir, from) => send([n.id], { dir, from })}
                onOpen={
                  // A CTF clue copies itself (for a decoder); the rest open their app.
                  n.id.startsWith('ctf-')
                    ? () => {
                        copyText(n.body);
                        setCopied(n.id);
                      }
                    : () => onOpenApp?.(n.app)
                }
                onDismiss={() => send([n.id])}
              />
            ))}
          </ul>
        </>
      ) : (
        <p className={styles.empty}>No recent notifications</p>
      )}
    </section>
  );
}
