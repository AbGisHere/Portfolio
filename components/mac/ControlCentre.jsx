'use client';

import { createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '../ThemeProvider';
import { joinFirefly, pairMug, useCtf } from './ctfStore';
import { beginLayoutReads, endLayoutReads, glassLiveFor, layoutBoxIn, setOsDragging, useGlass } from './glassStore';
import GlassButton, { WindowGlass } from './GlassButton';
import { islandLive } from './islandStore';
import { hasMusic, seekMusic, skip, toggleMusic, trackAt, useMusic } from './musicStore';
import { DUO_MORPH_MS } from './panelStore';
import { osReduceMotion } from './motionStore';
import { useWindows } from './windowStore';
import styles from './ControlCentre.module.css';

/**
 * (0.6.4) Control Centre: opens from its icon in the menu bar. Laid out as
 * Notification Centre is, not as the battery's menu: no panel and no
 * backdrop, each module its own card of real glass (the dock's:
 * refraction, colour at the rim; clear, no frost), on a four-column grid as
 * macOS lays them out.
 *
 * Over a window the WebGL glass can't see it, so the modules fall back to
 * frosted CSS glass (`data-over`), as the cards and dock do.
 */

// The networks and devices are the scene's own (no Apple names: no AirDrop).
// (0.6.5) Their menus list the rest: the other networks in range, and the
// things on the desk to pair with (EasterEggs.md).
const KNOWN = ['Meadow'];
const NETWORKS = ['Pool House', 'Firefly Guest', 'Birdsong 5G', 'FBI Surveillance Van'];
const DEVICES = ['Desk Lamp', 'Tea Mug', 'Reading Glasses', "The Developer's Headphones"];
const FIREFLY = 'Firefly Guest';
const MUG = 'Tea Mug';
// Always busy.
const HEADPHONES = "The Developer's Headphones";

// (0.6.5) While a menu is open, the grid's glass is off (it's faded out).
const Away = createContext(false);
function useCCGlass(opts, on) {
  const away = useContext(Away); // always called: hooks keep their order
  return useGlass(opts, on && !away);
}

function Module({ over, className = '', wide, children, ...rest }) {
  const ref = useCCGlass({ refract: 0.7, frost: 0 }, !over);
  return (
    <div ref={ref} className={`${styles.module} ${className}`} data-over={over || undefined} data-wide={wide || undefined} {...rest}>
      {children}
    </div>
  );
}

/**
 * A round toggle with its label beside it (Wi-Fi, Bluetooth, Focus). (0.6.5)
 * As macOS: the disc switches it; the rest of the card opens its menu
 * (`onOpen`), a chevron showing on hover. Without a menu (Focus), the
 * card switches it too.
 */
function Toggle({ over, on, onClick, onOpen, label, sub, children }) {
  // The glyph's disc is glass of its own, over the card's (layer 1).
  // (0.6.5) On, it's gold glass (the glass pass tints it), not paint.
  const disc = useCCGlass({ refract: 0.7, frost: 0, layer: 1, tint: on ? 1 : 0 }, !over);
  return (
    <div className={styles.toggle}>
      <button
        type="button"
        ref={disc}
        className={styles.disc}
        role="switch"
        aria-checked={on}
        aria-label={label}
        data-on={on || undefined}
        data-over={over || undefined}
        onClick={onClick}
      >
        {children}
      </button>
      <button type="button" className={styles.more} onClick={onOpen ?? onClick} aria-haspopup={onOpen ? 'true' : undefined} tabIndex={onOpen ? 0 : -1}>
        <span className={styles.label}>
          <span>{label}</span>
          <span className={styles.sub}>{sub}</span>
        </span>
        {onOpen && (
          <svg viewBox="0 0 20 20" className={styles.chev} aria-hidden="true">
            <path d="M8 5l5 5-5 5" />
          </svg>
        )}
      </button>
    </div>
  );
}

/**
 * (0.6.5) A toggle's menu, in Control Centre's place: its name and switch,
 * then its list (networks, devices), each a row to join or connect.
 * `sections`: [{ name, items: [{ id, label, on, note }] }].
 */
/** (0.6.5) A switch's track and a row's disc: glass over the menu's
 * (layer 1), gold glass when on. */
function GoldGlass({ as: Tag = 'span', over, on, show = true, className, children, ...rest }) {
  const ref = useCCGlass({ refract: 0.7, frost: 0, layer: 1, tint: on ? 1 : 0 }, !over && show);
  return (
    <Tag ref={ref} className={className} data-on={on || undefined} data-over={over || undefined} {...rest}>
      {children}
    </Tag>
  );
}

function Detail({ over, from, to, closing, title, on, onToggle, onBack, off, sections, onPick, icon, ask = null }) {
  const ref = useCCGlass({ refract: 0.7, frost: 0 }, !over);
  const box = useRef(null);
  const inner = useRef(null);
  // (0.6.5) It grows out of the card that opened it: its box starts on the
  // card's and moves to the grid's, its height the list's; closing, back.
  // Its real box moves (not a transform), so the glass follows it.
  const [grown, setGrown] = useState(false);
  const [h, setH] = useState(from.height);
  // Measured only when what sets its height changes: on/off, the rows.
  const rows = sections.reduce((n, sec) => n + sec.items.length, 0);
  useLayoutEffect(() => {
    const el = box.current;
    const cs = getComputedStyle(el);
    setH(inner.current.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom));
  }, [on, rows, ask?.id, ask?.error, ask?.text]);
  // (0.6.46) The box grows or shrinks (0.36 s) when a prompt or its message
  // comes and goes: the WebGL glass (the card, the discs) follows it live.
  useLayoutEffect(() => {
    glassLiveFor(500);
  }, [h]);
  useLayoutEffect(() => {
    if (closing) return setGrown(false);
    const f = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(f);
  }, [closing]);
  // The rows' glass (the gold discs, the switch) once it's grown, not
  // while it grows: WebGL panes don't fade with the CSS.
  const [settled, setSettled] = useState(false);
  useLayoutEffect(() => {
    if (!grown) return setSettled(false);
    // Under Reduce Motion (the OS's or the visitor's) the box snaps open,
    // so the glass needn't wait.
    const still = osReduceMotion() || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) return setSettled(true);
    const t = setTimeout(() => setSettled(true), 300);
    return () => clearTimeout(t);
  }, [grown]);
  const at = grown ? { ...to, height: h } : from;
  const attach = useCallback(
    el => {
      box.current = el;
      ref(el);
    },
    [ref],
  );
  return (
    <div
      ref={attach}
      className={`${styles.module} ${styles.detail}`}
      data-over={over || undefined}
      data-grown={grown || undefined}
      style={{ left: at.left, top: at.top, width: at.width, height: at.height }}
    >
      <div ref={inner} className={styles.detailInner} style={{ '--to-w': `${to.width}px` }}>
        <div className={styles.detailHead}>
          <button type="button" className={styles.back} onClick={onBack} aria-label="Back to Control Centre">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M12 5l-5 5 5 5" />
            </svg>
          </button>
          <span className={styles.detailTitle}>{title}</span>
          <GoldGlass as="button" type="button" over={over} show={settled} on={on} className={styles.switch} role="switch" aria-checked={on} aria-label={title} onClick={onToggle}>
            <span />
          </GoldGlass>
        </div>
        {on ? (
          sections.map(sec => (
            <div key={sec.name} className={styles.section}>
              <p className={styles.sectionName}>{sec.name}</p>
              {sec.items.map(it => (
                <button key={it.id} type="button" className={styles.row} aria-pressed={it.on} onClick={() => onPick(it.id)}>
                  <GoldGlass over={over} show={settled} on={it.on} className={styles.rowDisc} aria-hidden="true">
                    {icon}
                  </GoldGlass>
                  <span className={styles.rowLabel}>{it.label}</span>
                  {it.note && <span className={styles.rowNote}>{it.note}</span>}
                </button>
              )).flatMap((row, i) => (ask && sec.items[i].id === ask.id ? [row, <Ask key={`${ask.id}-ask`} ask={ask} glass={!over && settled} />] : [row]))}
            </div>
          ))
        ) : (
          <p className={styles.offNote}>{off}</p>
        )}
      </div>
    </div>
  );
}

/**
 * (0.6.46) A row's password or PIN, asked under it (the CTF, ctfStore.js):
 * a field and a button, a line when it's wrong, and once it's right, what
 * the network or the device says.
 */
function Ask({ ask, glass }) {
  const [value, setValue] = useState('');
  if (ask.text) return <p className={styles.askText}>{ask.text}</p>;
  return (
    <form
      className={styles.ask}
      onSubmit={e => {
        e.preventDefault();
        if (value.trim()) ask.onSubmit(value);
      }}
    >
      <input
        className={styles.askField}
        type={ask.pin ? 'text' : 'password'}
        inputMode={ask.pin ? 'numeric' : undefined}
        maxLength={ask.pin ? 4 : 64}
        value={value}
        onChange={e => setValue(e.target.value)}
        placeholder={ask.placeholder}
        aria-label={ask.placeholder}
        aria-invalid={ask.error ? true : undefined}
        autoComplete="off"
        spellCheck={false}
        autoFocus
      />
      <WindowGlass.Provider value={glass}>
        <GlassButton gold type="submit" className={styles.askGo} disabled={ask.busy}>
          {ask.pin ? 'Pair' : 'Join'}
        </GlassButton>
      </WindowGlass.Provider>
      {ask.error && <p className={styles.askError}>{ask.error}</p>}
    </form>
  );
}

/**
 * (0.6.4) A slider that is the whole card: a soft wash of light fills it from
 * the left like a level, a bright edge riding its front; the glyph and name
 * on the left, the value on the right. Drag anywhere on the card. Layout
 * offsets, not the projected box (the OS may sit under a matrix3d).
 *
 * (0.6.5) A drag moves the wash itself, straight away (its --v and the
 * value's text, no transition), and hands the value on once a frame, so
 * nothing waits on a render.
 */
function Slider({ over, label, name, value, onChange, onPreview, onEnd, icon }) {
  const ref = useCCGlass({ refract: 0.7, frost: 0 }, !over);
  const box = useRef(null);
  const num = useRef(null);
  const live = useRef(value);
  const widthRef = useRef(0);
  const raf = useRef(0);
  const dragging = useRef(false);
  useEffect(() => () => {
    cancelAnimationFrame(raf.current);
    if (dragging.current) setOsDragging(false);
  }, []);
  // At rest, follow the value (keys, or another change).
  useLayoutEffect(() => {
    if (dragging.current) return;
    live.current = value;
    box.current?.style.setProperty('--v', value);
    if (num.current) num.current.textContent = `${Math.round(value * 100)}%`;
  }, [value]);
  const show = v => {
    live.current = v;
    box.current.style.setProperty('--v', v);
    num.current.textContent = `${Math.round(v * 100)}%`;
    box.current.setAttribute('aria-valuenow', Math.round(v * 100));
    if (!raf.current)
      raf.current = requestAnimationFrame(() => {
        raf.current = 0;
        (onPreview ?? onChange)(live.current);
      });
  };
  const set = e => {
    const el = box.current;
    const w = widthRef.current || el?.offsetWidth || 0;
    // Layout offsets of the pointer in the card, wherever it's captured.
    const t = e.target === el && w > 0 ? e.nativeEvent.offsetX / w : null;
    if (t == null || !Number.isFinite(t)) return;
    show(Math.min(1, Math.max(0, t)));
  };
  const attach = useCallback(
    el => {
      box.current = el;
      ref(el);
    },
    [ref],
  );
  return (
    <div
      ref={attach}
      className={`${styles.module} ${styles.level}`}
      data-over={over || undefined}
      role="slider"
      tabIndex={0}
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      style={{ '--v': value }}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        widthRef.current = box.current?.offsetWidth || 0;
        dragging.current = true;
        setOsDragging(true);
        set(e);
      }}
      onPointerMove={e => dragging.current && set(e)}
      onPointerUp={() => {
        dragging.current = false;
        setOsDragging(false);
        cancelAnimationFrame(raf.current);
        raf.current = 0;
        onChange(live.current);
        onEnd?.(live.current);
      }}
      onPointerCancel={() => {
        dragging.current = false;
        setOsDragging(false);
        cancelAnimationFrame(raf.current);
        raf.current = 0;
      }}
      onKeyDown={e => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.1 : 0;
        if (!d) return;
        e.preventDefault();
        const v = Math.min(1, Math.max(0, value + d));
        onChange(v);
        onEnd?.(v);
      }}
    >
      <span className={styles.wash} aria-hidden="true" />
      <span className={styles.washEdge} aria-hidden="true" />
      <span className={styles.levelIcon} aria-hidden="true">
        {icon}
      </span>
      <span className={styles.levelName} aria-hidden="true">
        {label}
      </span>
      <span ref={num} className={styles.levelValue} aria-hidden="true">
        {Math.round(value * 100)}%
      </span>
    </div>
  );
}

/** A round glass button, icon only (Wi-Fi, Bluetooth, Reduce Motion, Night). */
function Round({ over, on, label, onClick, children }) {
  const ref = useCCGlass({ refract: 0.7, frost: 0, tint: on ? 1 : 0 }, !over);
  return (
    <button
      type="button"
      ref={ref}
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={label}
      className={styles.round}
      data-on={on || undefined}
      data-over={over || undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

const clock = t => {
  const s = Number.isFinite(t) && t > 0 ? t : 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

const ICONS = {
  wifi: (
    <svg viewBox="0 0 20 20">
      <path d="M2.5 7.5a11 11 0 0 1 15 0M5 10.2a7.4 7.4 0 0 1 10 0M7.5 12.9a3.8 3.8 0 0 1 5 0" />
      <circle cx="10" cy="15.6" r="1.2" className={styles.solid} />
    </svg>
  ),
  bluetooth: (
    <svg viewBox="0 0 20 20">
      <path d="M6 6.5l8 7-4 3.5V3l4 3.5-8 7" />
    </svg>
  ),
  focus: (
    <svg viewBox="0 0 20 20">
      <path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z" className={styles.solid} />
    </svg>
  ),
  motion: (
    <svg viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="6.5" />
      <path d="M8.2 7v6M11.8 7v6" />
    </svg>
  ),
  sun: (
    <svg viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="3.2" className={styles.solid} />
      <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
    </svg>
  ),
  // Dark Mode's own mark (a half-filled disc, centred), so it doesn't read
  // as Focus's moon.
  appearance: (
    <svg viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="6.5" />
      <path d="M10 3.5a6.5 6.5 0 0 1 0 13z" className={styles.solid} />
    </svg>
  ),
  speaker: (
    <svg viewBox="0 0 20 20">
      <path d="M3.5 8h3l4-3.5v11l-4-3.5h-3z" className={styles.solid} />
      <path d="M13.5 7.5a3.5 3.5 0 0 1 0 5" />
    </svg>
  ),
  prev: (
    <svg viewBox="0 0 20 20">
      <path d="M10 5.5v9L3.5 10zM17 5.5v9L10.5 10z" className={styles.solid} />
    </svg>
  ),
  next: (
    <svg viewBox="0 0 20 20">
      <path d="M3 5.5v9L9.5 10zM10 5.5v9l6.5-4.5z" className={styles.solid} />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 20 20">
      <path d="M6 4l10 6-10 6z" className={styles.solid} />
    </svg>
  ),
  pause: (
    <svg viewBox="0 0 20 20">
      <path d="M5.5 4h3v12h-3zM11.5 4h3v12h-3z" className={styles.solid} />
    </svg>
  ),
  note: (
    <svg viewBox="0 0 20 20">
      <path d="M8 14.5V4.5l8-1.5v10" />
      <circle cx="6" cy="14.5" r="2" className={styles.solid} />
      <circle cx="14" cy="13" r="2" className={styles.solid} />
    </svg>
  ),
};

/**
 * (0.6.31) The Duo's Control Centre grows out of its status ring, as a
 * phone's status bar opens into its Control Centre, and folds back into it:
 * the Wi-Fi glyph grows into the Wi-Fi card (the card around it, its glass
 * with it), the four dots fly into the network row, and the ring opens out
 * into the battery (a circle in the ring's colour stretching into the pill,
 * its charge filling in). The rest fades in behind. Each `[data-m-to]` piece
 * flies from the ring's `[data-m]` part of the same name (MenuBar.jsx),
 * measured in the screen's own pixels (`beginLayoutReads`, the matrix3d
 * lifted); `[data-m-pin]` names the part of a piece that lands on its source
 * (the card's glyph). Web Animations, no frame loop; none with Reduce Motion.
 */
const MORPH_EASE = 'cubic-bezier(0.22, 0.9, 0.24, 1)';
const centre = b => [b.left + b.width / 2, b.top + b.height / 2];

function useDuoMorph(ref, on, leaving) {
  const running = useRef([]);
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!on || !panel) return undefined;
    if (osReduceMotion() || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const screen = panel.closest('[data-screen]');
    const header = panel.closest('header');
    if (!screen || !header) return undefined;
    for (const a of running.current) a.cancel();
    running.current = [];
    const reads = beginLayoutReads(screen);
    const box = el => (el ? layoutBoxIn(el, reads) : null);
    // Batch all layout & computed style reads before calling el.animate() so
    // animations never trigger interleaved style/layout flushes.
    const pieces = [...panel.querySelectorAll('[data-m-to]')].map(el => {
      const kind = el.dataset.mTo;
      const pinEl = el.dataset.mPin ? el.querySelector(el.dataset.mPin) : null;
      let style = null;
      if (kind === 'ring' || kind.startsWith('dot')) {
        const cs = getComputedStyle(el);
        style = {
          x0: parseFloat(cs.left) || 0,
          y0: parseFloat(cs.top) || 0,
          borderRadius: cs.borderRadius,
          borderTopWidth: cs.borderTopWidth,
          borderTopColor: cs.borderTopColor,
        };
      }
      return { el, kind, pinEl, style, to: box(el), pin: box(pinEl), src: box(header.querySelector(`[data-m="${kind}"]`)) };
    });
    const ringFill = header.querySelector('[data-m="ringFill"]');
    const ringColour = ringFill ? getComputedStyle(ringFill).stroke : 'currentcolor';
    endLayoutReads(reads);

    const dur = leaving ? DUO_MORPH_MS - 40 : DUO_MORPH_MS;
    const play = (el, frames, opts = {}) => {
      const a = el.animate(leaving ? [...frames].reverse() : frames, {
        duration: dur,
        easing: leaving ? 'cubic-bezier(0.5, 0, 0.75, 0.2)' : MORPH_EASE,
        fill: leaving ? 'forwards' : 'backwards',
        ...opts,
      });
      running.current.push(a);
    };
    for (const { el, kind, style, to, pin, pinEl, src } of pieces) {
      if (!to || !src || !to.width || !src.width) continue;
      const delay = kind.startsWith('dot') && !leaving ? Number(kind.slice(3)) * 18 : 0;
      if (kind === 'ring' || kind.startsWith('dot')) {
        // One shape becoming another, in its own absolutely placed slot:
        // box and corners at once (a dot into a signal bar; the ring, its
        // stroke outside the geometry's box, into the battery's outline).
        const { x0, y0, borderRadius, borderTopWidth, borderTopColor } = style;
        const ring = kind === 'ring';
        const sw = ring ? (src.width / (2 * 9.4)) * 1.4 : 0;
        const d = src.width + sw;
        const from = { left: `${x0 + src.left - sw / 2 - to.left}px`, top: `${y0 + src.top - sw / 2 - to.top}px`, width: `${d}px`, height: `${d}px`, borderRadius: `${d / 2}px` };
        const end = { left: `${x0}px`, top: `${y0}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius };
        if (ring) {
          Object.assign(from, { borderWidth: `${sw}px`, borderColor: ringColour });
          Object.assign(end, { borderWidth: borderTopWidth, borderColor: borderTopColor });
        }
        play(el, [from, end], { delay });
        continue;
      }
      // The Wi-Fi card grows out of the glyph, from about the glyph's
      // height; its own glyph is held at the ring's size by a counter-scale
      // (the two compound), so the handoff from the ring is seamless.
      const p = pin ?? to;
      const [sx, sy] = centre(src);
      const [px, py] = centre(p);
      const s = Math.min(1, (src.height * 1.25) / to.height);
      const origin = `${px - to.left}px ${py - to.top}px`;
      play(el, [
        { transformOrigin: origin, transform: `translate(${sx - px}px, ${sy - py}px) scale(${s})` },
        { transformOrigin: origin, transform: 'none' },
      ]);
      if (pinEl && pin) {
        play(pinEl, [
          { transformOrigin: 'center', transform: `scale(${src.width / pin.width / s})` },
          { transformOrigin: 'center', transform: 'none' },
        ]);
      }
    }
    // The rest: in behind the flight, out ahead of it.
    for (const el of panel.querySelectorAll('[data-m-fade], [data-cc-grid] > :not([data-m-to])')) {
      play(el, [{ opacity: 0 }, { opacity: 1 }], leaving ? { duration: dur * 0.55, easing: 'ease-in' } : { duration: dur * 0.7, delay: dur * 0.3, easing: 'ease-out', fill: 'backwards' });
    }
    glassLiveFor(DUO_MORPH_MS + 120);
    return undefined;
  }, [ref, on, leaving]);
  useEffect(() => () => running.current.forEach(a => a.cancel()), []);
}

const NowPlayingModule = memo(function NowPlayingModule({ over }) {
  const music = useMusic();
  const track = trackAt(music.index) ?? (hasMusic() ? trackAt(0) : null);
  const playing = music.playing;
  const progress = music.dur ? Math.max(0, Math.min(1, music.time / music.dur)) : 0;
  return (
    <Module over={over} wide className={styles.player}>
      <div className={styles.art} aria-hidden="true">
        {track?.art ? <img src={track.art} alt="" draggable={false} /> : ICONS.note}
      </div>
      <div className={styles.now}>
        <p className={styles.song}>{track ? track.title : 'Not Playing'}</p>
        <p className={styles.artist}>{track ? track.artist : 'Music soon'}</p>
        <div className={styles.progress}>
          <span
            className={styles.bar}
            onPointerDown={e => {
              if (!music.dur) return;
              const r = e.currentTarget.getBoundingClientRect();
              seekMusic(((e.clientX - r.left) / r.width) * music.dur);
            }}
          >
            <span style={{ transform: `scaleX(${progress})` }} />
          </span>
          <span className={styles.times} aria-hidden="true">
            <span>{clock(music.time)}</span>
            <span>{clock(music.dur)}</span>
          </span>
        </div>
      </div>
      <div className={styles.controls}>
        <button type="button" className={styles.ctl} aria-label="Previous" disabled={!track} onClick={() => skip(-1)}>
          {ICONS.prev}
        </button>
        <button type="button" className={`${styles.ctl} ${styles.playBtn}`} aria-label={playing ? 'Pause' : 'Play'} disabled={!track} onClick={toggleMusic}>
          {playing ? ICONS.pause : ICONS.play}
        </button>
        <button type="button" className={styles.ctl} aria-label="Next" disabled={!track} onClick={() => skip(1)}>
          {ICONS.next}
        </button>
      </div>
    </Module>
  );
});

export default function ControlCentre({ saver, setSaver, brightness, setBrightness, previewBrightness, duo = false, leaving = false, bat, over: overclock }) {
  const { windows } = useWindows();
  const { theme, toggle: toggleTheme } = useTheme();
  const night = theme === 'night';
  const [wifi, setWifi] = useState(true);
  const [bt, setBt] = useState(true);
  const [network, setNetwork] = useState(KNOWN[0]);
  const [paired, setPaired] = useState(() => new Set(['Desk Lamp']));
  // (0.6.46) The CTF's two prompts: Firefly Guest's password, the Tea Mug's PIN.
  const ctf = useCtf();
  const [ask, setAsk] = useState(null);
  const tryAsk = async (kind, value) => {
    setAsk(a => ({ ...a, busy: true, error: null }));
    const text = kind === 'wifi' ? await joinFirefly(value) : await pairMug(value);
    if (!text) {
      const error = kind === 'wifi' ? 'Incorrect password.' : !ctf.keys[1] ? 'The Tea Mug doesn’t trust you yet.' : 'Pairing failed. Wrong PIN?';
      return setAsk(a => ({ ...a, busy: false, error }));
    }
    if (kind === 'wifi') setNetwork(FIREFLY);
    else setPaired(prev => new Set(prev).add(MUG));
    setAsk(a => ({ ...a, busy: false, text }));
  };
  const [busy, setBusy] = useState(false);
  // (0.6.5) Which toggle's menu is open in Control Centre's place, and
  // the boxes it grows between: the card that opened it, and the grid.
  const [view, setView] = useState(null);
  const [morph, setMorph] = useState(null);
  const grid = useRef(null);
  const closeTimer = useRef(0);
  useEffect(
    () => () => {
      clearTimeout(closeTimer.current);
    },
    [],
  );
  // The glass reads the boxes when kicked: kick it every frame of a morph.
  // (0.6.20) The glass reads the boxes every frame of a morph, on GL's own
  // frame loop (glassLiveFor), not one of the panel's.
  const kickFor = ms => glassLiveFor(ms);
  const openMenu = (id, e) => {
    clearTimeout(closeTimer.current);
    const card = e.currentTarget.closest(`.${styles.module}`);
    const g = grid.current;
    if (!card || !g) return setView(id);
    setMorph({
      from: { left: card.offsetLeft, top: card.offsetTop, width: card.offsetWidth, height: card.offsetHeight },
      to: { left: g.offsetLeft, top: g.offsetTop, width: g.offsetWidth },
      closing: false,
    });
    setView(id);
    kickFor(600);
  };
  const closeMenu = () => {
    setAsk(null);
    setMorph(m => m && { ...m, closing: true });
    kickFor(600);
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      setView(null);
      setMorph(null);
    }, 380);
  };
  const [focus, setFocus] = useState(false);
  const [volume, setVolume] = useState(0.6);
  // Sound to 11: push the slider against its end twice and it reads 11.
  const [eleven, setEleven] = useState(false);
  const atMax = useRef(0);
  const [over, setOver] = useState(false);
  const ref = useRef(null);
  useDuoMorph(ref, duo, leaving);
  // (0.6.31) The cards' glass waits on the Duo until their contents start
  // to fade in (useDuoMorph), so no empty plates come first.
  const [entering, setEntering] = useState(() => duo && !osReduceMotion() && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!entering) return undefined;
    const t = setTimeout(() => setEntering(false), DUO_MORPH_MS * 0.3);
    return () => clearTimeout(t);
  }, [entering]);
  // (0.6.49) Each switch shows in the Dynamic Island as it flips.
  const flipWifi = () => {
    setWifi(!wifi);
    islandLive('wifi', { text: wifi ? 'Off' : network, on: !wifi });
  };
  const flipBt = () => {
    setBt(!bt);
    islandLive('bluetooth', { text: bt ? 'Off' : 'Connected', on: !bt });
  };
  const flipFocus = () => {
    setFocus(!focus);
    islandLive('focus', { text: focus ? 'Off' : 'Do Not Disturb', on: !focus });
  };
  const flipSaver = () => {
    setSaver(!saver);
    islandLive('motion', { text: saver ? 'Off' : 'On', on: !saver });
  };
  const flipTheme = () => {
    toggleTheme();
    islandLive('theme', { text: night ? 'Light' : 'Dark' });
  };
  const pct = overclock ? 101 : Math.round((bat?.level ?? 1) * 100);
  const low = pct <= 20 && !bat?.charging && !saver;

  // A window under the modules? Layout offsets, as Notification Centre.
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
  }, [windows]);

  return (
    <section ref={ref} className={styles.panel} data-leaving={leaving || undefined} aria-label="Control Centre" data-owns-scroll>
      {duo && (
        // (0.6.31) As a phone's: the network and the battery, which the
        // status ring opens into (useDuoMorph).
        <div className={styles.duoBar} role="img" aria-label={`5G, battery ${pct}%`}>
          <span className={styles.net}>
            <span className={styles.signal}>
              {/* The ring's four dots, as signal bars. */}
              {[0, 1, 2, 3].map(i => (
                <i key={i} data-m-to={`dot${i}`} style={{ left: `calc(var(--mm) * ${i * 1.4})`, height: `${40 + i * 20}%` }} />
              ))}
            </span>
            <span data-m-fade>5G</span>
          </span>
          <span className={styles.charge}>
            <span data-m-fade>{pct}%</span>
            <span className={styles.slot}>
              <span className={styles.pill} data-m-to="ring">
                <span
                  className={styles.pillFill}
                  style={{ width: `${Math.max(4, Math.min(pct, 100))}%` }}
                  data-low={low || undefined}
                  data-saver={saver || undefined}
                  data-charging={bat?.charging || undefined}
                  data-over={overclock || undefined}
                  data-m-fade
                />
              </span>
              <span className={styles.cap} data-m-fade />
            </span>
          </span>
        </div>
      )}
      {view === 'wifi' && morph && (
        <Detail
          from={morph.from}
          to={morph.to}
          closing={morph.closing}
          over={over}
          title="Wi-Fi"
          on={wifi}
          onToggle={() => flipWifi()}
          onBack={closeMenu}
          off="Wi-Fi is off."
          icon={ICONS.wifi}
          sections={[
            {
              name: 'Known Network',
              items: KNOWN.map(n => ({ id: n, label: n, on: network === n })),
            },
            {
              name: 'Other Networks',
              items: NETWORKS.map(n => ({
                id: n,
                label: n,
                on: network === n,
                note: n === FIREFLY && !ctf.notes.firefly && network !== n ? 'Password' : null,
              })),
            },
          ]}
          ask={ask?.kind === 'wifi' ? { ...ask, id: FIREFLY, placeholder: 'Password', onSubmit: v => tryAsk('wifi', v) } : null}
          onPick={n => {
            if (n === FIREFLY && !ctf.notes.firefly) return setAsk(a => (a?.kind === 'wifi' && !a.text ? null : { kind: 'wifi' }));
            setAsk(null);
            setNetwork(n);
          }}
        />
      )}
      {view === 'bt' && morph && (
        <Detail
          from={morph.from}
          to={morph.to}
          closing={morph.closing}
          over={over}
          title="Bluetooth"
          on={bt}
          onToggle={() => flipBt()}
          onBack={closeMenu}
          off="Bluetooth is off."
          icon={ICONS.bluetooth}
          sections={[
            {
              name: 'Devices',
              items: DEVICES.map(d => ({
                id: d,
                label: d,
                on: paired.has(d),
                note: d === HEADPHONES && busy ? 'In use. Always.' : paired.has(d) ? 'Connected' : null,
              })),
            },
          ]}
          ask={ask?.kind === 'bt' ? { ...ask, id: MUG, pin: true, placeholder: 'PIN', onSubmit: v => tryAsk('bt', v) } : null}
          onPick={d => {
            if (d === HEADPHONES) return setBusy(true);
            if (d === MUG && !ctf.notes.mug && !paired.has(MUG)) return setAsk(a => (a?.kind === 'bt' && !a.text ? null : { kind: 'bt' }));
            setPaired(prev => {
              const next = new Set(prev);
              next.has(d) ? next.delete(d) : next.add(d);
              return next;
            });
          }}
        />
      )}
      {
        <Away.Provider value={(!!view && !morph?.closing) || leaving || entering}>
          <div ref={grid} className={styles.grid} data-cc-grid data-away={(view && !morph?.closing) || undefined}>
            <Module over={over} className={styles.half} data-m-to={duo ? 'wifi' : undefined} data-m-pin={duo ? 'svg' : undefined}>
              <Toggle over={over} on={wifi} onClick={() => flipWifi()} onOpen={e => openMenu('wifi', e)} label="Wi-Fi" sub={wifi ? network : 'Off'}>
                {ICONS.wifi}
              </Toggle>
            </Module>
            <Module over={over} className={styles.half}>
              <Toggle
                over={over}
                on={bt}
                onClick={() => flipBt()}
                onOpen={e => openMenu('bt', e)}
                label="Bluetooth"
                sub={!bt ? 'Off' : paired.size === 1 ? [...paired][0] : paired.size ? `${paired.size} connected` : 'On'}
              >
                {ICONS.bluetooth}
              </Toggle>
            </Module>
            <Module over={over} className={styles.half}>
              <Toggle over={over} on={focus} onClick={flipFocus} label="Focus" sub={focus ? 'Do Not Disturb' : 'Off'}>
                {ICONS.focus}
              </Toggle>
            </Module>
            <Round over={over} on={saver} label="Reduce Motion" onClick={flipSaver}>
              {ICONS.motion}
            </Round>
            <Round over={over} on={night} label="Dark Mode" onClick={flipTheme}>
              {ICONS.appearance}
            </Round>

            {/* Now Playing, after iOS's player, laid across: the art, the track
            and its progress, the controls (0.6.49: musicStore, shared with
            the Dynamic Island; "Not Playing" until music.js has tracks). */}
            <NowPlayingModule over={over} />

            <Slider over={over} name="Display" label="Display" value={brightness} onPreview={previewBrightness} onChange={v => {
                setBrightness(v);
                islandLive('brightness', { value: v });
              }} icon={ICONS.sun} />
            <Slider
              over={over}
              name="Sound"
              label={
                <>
                  Sound
                  {eleven && <span className={styles.eleven}>11</span>}
                </>
              }
              value={volume}
              onPreview={v => {
                islandLive('volume', { value: v });
                if (v < 1) setEleven(prev => (prev ? false : prev));
              }}
              onChange={v => {
                setVolume(v);
                islandLive('volume', { value: v });
                if (v < 1) setEleven(false);
              }}
              onEnd={v => {
                if (v < 1) {
                  atMax.current = 0;
                  return;
                }
                atMax.current += 1;
                if (atMax.current >= 2) setEleven(true);
              }}
              icon={ICONS.speaker}
            />
          </div>
        </Away.Provider>
      }
    </section>
  );
}
