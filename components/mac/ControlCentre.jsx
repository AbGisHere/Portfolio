'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '../ThemeProvider';
import { useGlass } from './glassStore';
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
const WIFI = 'Meadow';
const BLUETOOTH = 'Desk Lamp';

function Module({ over, className = '', wide, children, ...rest }) {
  const ref = useGlass({ refract: 0.7, frost: 0 }, !over);
  return (
    <div
      ref={ref}
      className={`${styles.module} ${className}`}
      data-over={over || undefined}
      data-wide={wide || undefined}
      {...rest}
    >
      {children}
    </div>
  );
}

/** A round toggle with its label beside it (Wi-Fi, Bluetooth, Focus). */
function Toggle({ over, on, onClick, label, sub, children }) {
  // The glyph's disc is glass of its own, over the card's (layer 1).
  const disc = useGlass({ refract: 0.7, frost: 0, layer: 1 }, !over);
  return (
    <button type="button" className={styles.toggle} role="switch" aria-checked={on} onClick={onClick}>
      <span ref={disc} className={styles.disc} data-on={on || undefined} data-over={over || undefined} aria-hidden="true">
        {children}
      </span>
      <span className={styles.label}>
        <span>{label}</span>
        <span className={styles.sub}>{sub}</span>
      </span>
    </button>
  );
}

/**
 * (0.6.4) A slider that is the whole card: a soft wash of light fills it from
 * the left like a level, a bright edge riding its front; the glyph and name
 * on the left, the value on the right. Drag anywhere on the card. Layout
 * offsets, not the projected box (the OS may sit under a matrix3d).
 */
function Slider({ over, label, name, value, onChange, onEnd, icon }) {
  const ref = useGlass({ refract: 0.7, frost: 0 }, !over);
  const set = e => {
    const el = e.currentTarget;
    if (e.target !== el) return;
    const t = (e.nativeEvent.offsetX ?? 0) / el.offsetWidth;
    onChange(Math.min(1, Math.max(0, t)));
  };
  return (
    <div
      ref={ref}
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
        set(e);
      }}
      onPointerMove={e => e.buttons & 1 && set(e)}
      onPointerUp={() => onEnd?.()}
      onKeyDown={e => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.1 : 0;
        if (!d) return;
        e.preventDefault();
        onChange(Math.min(1, Math.max(0, value + d)));
        onEnd?.();
      }}
    >
      <span className={styles.wash} aria-hidden="true" />
      <span className={styles.levelIcon} aria-hidden="true">
        {icon}
      </span>
      <span className={styles.levelName} aria-hidden="true">
        {label}
      </span>
      <span className={styles.levelValue} aria-hidden="true">
        {Math.round(value * 100)}%
      </span>
    </div>
  );
}

/** A round glass button, icon only (Wi-Fi, Bluetooth, Reduce Motion, Night). */
function Round({ over, on, label, onClick, children }) {
  const ref = useGlass({ refract: 0.7, frost: 0 }, !over);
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

export default function ControlCentre({ saver, setSaver, brightness, setBrightness }) {
  const { windows } = useWindows();
  const { theme, toggle: toggleTheme } = useTheme();
  const night = theme === 'night';
  const [wifi, setWifi] = useState(true);
  const [bt, setBt] = useState(true);
  const [focus, setFocus] = useState(false);
  const [volume, setVolume] = useState(0.6);
  const [playing, setPlaying] = useState(false);
  // Sound to 11: push the slider against its end twice and it reads 11.
  const [eleven, setEleven] = useState(false);
  const atMax = useRef(0);
  const [over, setOver] = useState(false);
  const ref = useRef(null);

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
    <section ref={ref} className={styles.panel} aria-label="Control Centre">
      <div className={styles.grid}>
        <Module over={over} className={styles.half}>
          <Toggle over={over} on={wifi} onClick={() => setWifi(v => !v)} label="Wi-Fi" sub={wifi ? WIFI : 'Off'}>
            {ICONS.wifi}
          </Toggle>
        </Module>
        <Module over={over} className={styles.half}>
          <Toggle over={over} on={bt} onClick={() => setBt(v => !v)} label="Bluetooth" sub={bt ? BLUETOOTH : 'Off'}>
            {ICONS.bluetooth}
          </Toggle>
        </Module>
        <Module over={over} className={styles.half}>
          <Toggle over={over} on={focus} onClick={() => setFocus(v => !v)} label="Focus" sub={focus ? 'Do Not Disturb' : 'Off'}>
            {ICONS.focus}
          </Toggle>
        </Module>
        <Round over={over} on={saver} label="Reduce Motion" onClick={() => setSaver(v => !v)}>
          {ICONS.motion}
        </Round>
        <Round over={over} on={night} label="Dark Mode" onClick={toggleTheme}>
          {ICONS.appearance}
        </Round>

        {/* Now Playing, after iOS's player, laid across: the art, the track
            and its progress, the controls. Music comes later. */}
        <Module over={over} wide className={styles.player}>
          <div className={styles.art} aria-hidden="true">
            {ICONS.note}
          </div>
          <div className={styles.now}>
            <p className={styles.song}>Not Playing</p>
            <p className={styles.artist}>Coming soon</p>
            <div className={styles.progress} aria-hidden="true">
              <span className={styles.bar}>
                <span />
              </span>
              <span className={styles.times}>
                <span>0:00</span>
                <span>0:00</span>
              </span>
            </div>
          </div>
          <div className={styles.controls}>
            <button type="button" className={styles.ctl} aria-label="Previous" disabled>
              {ICONS.prev}
            </button>
            <button type="button" className={`${styles.ctl} ${styles.playBtn}`} aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(v => !v)}>
              {playing ? ICONS.pause : ICONS.play}
            </button>
            <button type="button" className={styles.ctl} aria-label="Next" disabled>
              {ICONS.next}
            </button>
          </div>
        </Module>

        <Slider over={over} name="Display" label="Display" value={brightness} onChange={setBrightness} icon={ICONS.sun} />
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
          onChange={v => {
            setVolume(v);
            if (v < 1) setEleven(false);
          }}
          onEnd={() => {
            if (volume < 1) {
              atMax.current = 0;
              return;
            }
            atMax.current += 1;
            if (atMax.current >= 2) setEleven(true);
          }}
          icon={ICONS.speaker}
        />
      </div>
    </section>
  );
}
