'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { AppIcon } from './apps';
import { glassLiveFor, useGlass } from './glassStore';
import { useWindows } from './windowStore';
import { useCtf } from './ctfStore';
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
 * The notifications are the OS's own (no facts about the owner; content
 * comes last, CLAUDE.md): pointers into the apps until they're built.
 */
const SEED = [
  { id: 'welcome', app: 'finder', title: 'Welcome', body: 'The projects live in Finder. Open it from the dock.', when: 'now' },
  { id: 'notes', app: 'notes', title: 'Dev log', body: 'Every release of this site, written up in Notes.', when: '5m ago' },
  { id: 'terminal', app: 'terminal', title: 'Terminal', body: 'Try a command or two. Some of them do more than you think.', when: '1h ago' },
];

/** A button of clear glass, the cards' and the dock's (refraction, colour at the rim). */
function FrostButton({ over, className, children, ...rest }) {
  const ref = useGlass({ refract: 0.7, frost: 0.35 }, !over);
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

function Card({ n, over, onOpen, onDismiss }) {
  const ref = useGlass({ refract: 0.7, frost: 0.35 }, !over);
  // The × on its corner: clear glass like the card's, over it.
  const [hot, setHot] = useState(false);
  const xRef = useGlass({ refract: 0.7, frost: 0.35, layer: 1 }, hot && !over);
  return (
    <li
      ref={ref}
      className={styles.card}
      data-over={over || undefined}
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

export default function Notifications({ onOpenApp, onClose }) {
  const { windows } = useWindows();
  const [items, setItems] = useState(SEED);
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
  const [over, setOver] = useState(false);
  const blurRef = useGlass({ frost: 2, layer: -1, refract: 0 }, !over);
  const ref = useRef(null);
  const all = [...clues, ...items];
  const dismiss = id => {
    if (id.startsWith('ctf-')) setGone(s => new Set(s).add(id));
    else setItems(list => list.filter(n => n.id !== id));
  };

  // A window under the cards? Layout offsets, not projected boxes (the OS
  // may sit under a matrix3d on the laptop).
  useLayoutEffect(() => {
    const el = ref.current;
    const screen = el?.closest('[data-screen]');
    if (!el || !screen) return;
    let top = 0;
    let left = 0;
    for (let n = el; n && n !== screen; n = n.offsetParent) {
      top += n.offsetTop;
      left += n.offsetLeft;
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    setOver(
      windows.some(v => {
        if (v.min) return false;
        const r = v.max ? { x: 0, y: 0, w: screen.offsetWidth, h: screen.offsetHeight } : v;
        return r.x < left + w && r.x + r.w > left && r.y < top + h && r.y + r.h > top;
      }),
    );
  }, [windows, all.length]);

  const close = (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M3 3l4 4M7 3l-4 4" />
    </svg>
  );

  return (
    <section ref={ref} className={styles.panel} aria-label="Notification Centre" data-owns-scroll>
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
          onClick={all.length ? () => {
            setItems([]);
            setGone(new Set(clues.map(n => n.id).concat([...gone])));
          } : onClose}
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
            {all.map(n => (
              <Card
                key={n.id}
                n={copied === n.id ? { ...n, when: 'Copied' } : n}
                over={over}
                onOpen={
                  // A CTF clue copies itself (for a decoder); the rest open their app.
                  n.id.startsWith('ctf-')
                    ? () => {
                        navigator.clipboard?.writeText(n.body).catch(() => {});
                        setCopied(n.id);
                      }
                    : () => onOpenApp?.(n.app)
                }
                onDismiss={() => dismiss(n.id)}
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
