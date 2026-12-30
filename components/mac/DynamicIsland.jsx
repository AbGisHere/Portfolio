'use client';

import { arrived, PANEL_LOADERS } from './appLoaders';
import dynamic from 'next/dynamic';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { loadRetry } from '../loadRetry';
import { AppIcon } from './apps';
import { useArtTint } from './artTint';
import { glassLiveFor, kickGlass, useGlass } from './glassStore';
import { useCtf } from './ctfStore';
import { islandLive, setIslandPillHidden, useIsland, useIslandLive } from './islandStore';
import { hasMusic, seekMusic, setOutput, skip, stopMusic, toggleMusic, trackAt, useMusic } from './musicStore';
import SpotlightBar from './SpotlightBar';
import { closeSpotlight, openSpotlight, refocusSpotlight, useSpotlight } from './spotlightStore';
import TapAway from './TapAway';
import { isTouchScreen } from './touch';
import { getWindows } from './windowStore';
import styles from './DynamicIsland.module.css';

const LazySheet = dynamic(loadRetry(PANEL_LOADERS.sheet), { ssr: false });
/** Drawn straight away once its code is in (appLoaders.js, `arrived`). */
function SpotlightSheet(props) {
  const [Sheet] = useState(() => arrived('sheet') ?? LazySheet);
  return <Sheet {...props} />;
}

/** How far down a pull on the island opens Spotlight, in the screen's mm. */
const PULL_MM = 7;

/**
 * (0.6.1) The Dynamic Island is the laptop's own: at rest exactly the
 * hardware pill on the desk's lid (11.8 × 5.9 mm, its middle 4.8 mm down,
 * `screen.js`), camera and all. The OS only ever grows black around it,
 * as one pill expanding and contracting (0.6.49, after Droppy): live
 * activities (`islandLive`) sideways at its own height, Now Playing
 * compact while music plays (`musicStore.js`), the player card on hover
 * (or "Not Playing"), its foot glass; a second activity at once buds the
 * music off as its own bubble. The camera never moves. Pulled down (or
 * clicked) it becomes Spotlight's field (2026-12-25), as on the MacBook Pro
 * whose island this is, with the results in a sheet of glass under it.
 */
export default memo(function DynamicIsland({ embedded = false, duo = false }) {
  const ctf = useCtf();
  const [outputs, setOutputs] = useState(false);
  const activity = useIsland();
  const live = useIslandLive();
  const music = useMusic();
  const track = trackAt(music.index);
  const tint = useArtTint(track);
  const [hover, setHover] = useState(false);
  // (0.6.49) Now Playing shows only while something plays; once the card
  // is open, it stays while the pointer is on it, so a pause can be undone.
  const [held, setHeld] = useState(false);
  const musicOn = !!track && (music.playing || (hover && held));
  if (held && !hover) setHeld(false);
  if (!held && hover && music.playing && track) setHeld(true);

  // The music stops when the OS goes (scrolled off the desk).
  useEffect(() => stopMusic, []);

  // Caps Lock, as macOS shows it: on and off, while the OS is up.
  useEffect(() => {
    let caps = null;
    const onKey = e => {
      if (e.key !== 'CapsLock' || !e.getModifierState) return;
      const now = e.getModifierState('CapsLock');
      if (now === caps) return;
      caps = now;
      islandLive('caps', { text: now ? 'On' : 'Off', on: now });
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  }, []);

  // The last capsule stays a moment after it ends, fading, so the pill
  // folds back smoothly rather than emptying first.
  const [prev, setPrev] = useState(live);
  const [fading, setFading] = useState(null);
  if (live !== prev) {
    setPrev(live);
    setFading(live ? null : prev);
  }
  useEffect(() => {
    if (!fading) return undefined;
    const t = setTimeout(() => setFading(null), 560);
    return () => clearTimeout(t);
  }, [fading]);

  // Hover always opens the card: Now Playing, or "Not Playing" (0.6.49).
  const spotlight = useSpotlight('view');
  const searching = spotlight === 'search';
  const field = useLinger(searching);
  const sheet = useLinger(!!spotlight, 240);
  const [under, setUnder] = useState(false);
  useLayoutEffect(() => {
    if (!searching) return;
    setHover(false);
    // A window up behind the field would show through its glass, unblurred.
    const mm = parseFloat(getComputedStyle(islandRef.current).getPropertyValue('--mm')) || 1;
    setUnder(getWindows().windows.some(w => !w.min && (w.max || w.y < 19 * mm)));
  }, [searching]);
  // Anywhere else shuts it, a framed site included (the page only loses the
  // focus to it).
  useEffect(() => {
    if (!spotlight) return undefined;
    const onDown = e => {
      if (!(e.target instanceof Element && e.target.closest('[data-spotlight], [data-tap-away]'))) closeSpotlight();
    };
    const onBlur = () => {
      if (document.activeElement?.tagName === 'IFRAME') closeSpotlight();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [spotlight]);
  // The pull: the island gives a little under the hand, then opens.
  const pullEnd = useRef(null);
  const pressed = useRef('mouse');
  useEffect(() => () => pullEnd.current?.(), []);
  const onPull = e => {
    pressed.current = e.pointerType;
    if (e.button > 0 || spotlight || e.target.closest('button, [role="slider"]')) return;
    // The Duo's bar has swipes of its own under this.
    e.stopPropagation();
    pullEnd.current?.();
    const isl = islandRef.current;
    const box = isl.closest('[data-screen]');
    const need = Math.max(10, (box.getBoundingClientRect().height / box.offsetHeight) * PULL_MM * (parseFloat(getComputedStyle(isl).getPropertyValue('--mm')) || 1));
    const { pointerId, clientY } = e;
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      isl.style.removeProperty('--pull');
      delete isl.dataset.pulling;
      pullEnd.current = null;
    };
    const move = ev => {
      if (ev.pointerId !== pointerId) return;
      const far = Math.max(0, ev.clientY - clientY) / need;
      if (far >= 1) {
        end();
        openSpotlight();
        refocusSpotlight(ev);
        return;
      }
      isl.dataset.pulling = '';
      isl.style.setProperty('--pull', far.toFixed(3));
      kickGlass();
    };
    pullEnd.current = end;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };
  const onClick = e => {
    if (pressed.current !== 'touch' && !e.target.closest('button, input, [role="slider"]')) openSpotlight();
  };
  const mode = searching ? 'spotlight' : activity ? 'activity' : live ? 'live' : hover ? 'player' : musicOn ? 'music' : 'rest';
  if (outputs && mode !== 'player') setOutputs(false);
  // (0.6.51) The lid's pill (laptopShader.js) steps aside while the island
  // is grown, and through most of its 0.55 s fold back (the DOM pill, still black, already covers it at 0.48 s), so it never peeks over.
  const grown = mode !== 'rest';
  useEffect(() => {
    if (!embedded || duo) return undefined;
    if (grown) {
      setIslandPillHidden(true, kickGlass);
      return undefined;
    }
    const t = setTimeout(() => setIslandPillHidden(false, kickGlass), 480);
    return () => clearTimeout(t);
  }, [grown, embedded, duo]);
  useEffect(() => () => setIslandPillHidden(false, kickGlass), []);
  // (2026-12-23) The Duo has no pill on its screen to fold back to: the
  // island folds to one all the same, then shrinks away (`data-fold`). Over
  // when its fade has ended, not on a clock: on a slow phone the clock ran
  // out before the frames did. The timer is only for a fade that never runs.
  const fold = useLinger(grown, 1800);
  const OUTPUTS = [
    { id: 'speakers', name: duo ? 'iPhone Duo Speaker' : 'MacBook Speakers', icon: duo ? CTL.phone : CTL.laptop },
    ...(ctf.notes?.mug ? [{ id: 'mug', name: 'Tea Mug', icon: CTL.mug }] : []),
  ];
  // The card's height fits what's in it: the camera's row, the content and
  // the same 4.5 mm margin as its sides (0.6.49), set before paint.
  const islandRef = useRef(null);
  const playerRef = useRef(null);
  // (2026-12-23) A finger lifted "leaves" at once, so a tap closed the card
  // as it opened. By touch a tap opens it and a tap elsewhere closes it; a
  // swipe that only started here doesn't open it.
  const touchFrom = useRef(null);
  const onEnter = e => {
    touchFrom.current = e.pointerType === 'touch' && !hover ? { x: e.clientX, y: e.clientY } : null;
    setHover(true);
  };
  const onLeave = e => {
    const from = touchFrom.current;
    touchFrom.current = null;
    const swiped = from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 12;
    if (e.pointerType !== 'touch' || swiped) setHover(false);
  };
  useEffect(() => {
    if (!hover) return undefined;
    const away = e => {
      if (e.pointerType === 'touch' && !islandRef.current?.contains(e.target) && !e.target.closest?.('[data-tap-away]')) setHover(false);
    };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [hover]);
  const [cardH, setCardH] = useState(null);
  useLayoutEffect(() => {
    const isl = islandRef.current;
    const pl = playerRef.current;
    if (mode !== 'player' || !isl || !pl) return;
    const mm = parseFloat(getComputedStyle(isl).getPropertyValue('--mm')) || 1;
    const h = Math.round((pl.offsetHeight / mm + 6.4 + 4.5) * 10) / 10;
    setCardH(prev => (h === prev ? prev : h));
  }, [mode, outputs, OUTPUTS.length, track?.id]);
  const compact = useLinger(mode === 'music');
  const card = useLinger(mode === 'player');
  const shown = live ?? fading;
  // A second activity at once: the music splits off into its own bubble.
  const bubble = useLinger(!!track && music.playing && (mode === 'live' || mode === 'activity'));
  // The card's foot is glass: the WebGL glass behind, the black fading into it.
  const open = mode === 'player' || mode === 'activity' || mode === 'spotlight';
  const glassy = open || card.leaving || field.leaving;
  // The WebGL glass lives on a foot below the camera's row (never over the
  // hardware pill, which the laptop's own shader draws) and fades from the
  // moment the card starts closing.
  const glassRef = useGlass({ refract: 1.15, frost: 0, shadow: 1, layer: 3 }, open);
  const prevOpen = useRef(open);
  const prevCardH = useRef(cardH);
  useEffect(() => {
    const openChanged = open !== prevOpen.current;
    const cardHChanged = open && cardH !== prevCardH.current;
    prevOpen.current = open;
    prevCardH.current = cardH;
    if (openChanged || cardHChanged) glassLiveFor(700);
  }, [open, cardH]);

  return (
    <>
    {/* A finger's way in: the pill is a few pixels wide on a phone's laptop. */}
    {!duo && <div className={styles.grab} onPointerDown={onPull} aria-hidden="true" />}
    <div
      ref={islandRef}
      className={styles.island}
      style={mode === 'player' && cardH ? { '--h': cardH } : undefined}
      data-mode={mode}
      data-embed={(embedded && !duo) || undefined}
      data-duo={duo || undefined}
      data-fold={(duo && fold.leaving) || undefined}
      data-glass={glassy || undefined}
      data-outputs={outputs ? OUTPUTS.length : undefined}
      data-spotlight=""
      data-under={(field.show && under) || undefined}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onPointerDown={onPull}
      onClick={onClick}
      onTransitionEnd={e => {
        if (fold.leaving && e.target === e.currentTarget && e.propertyName === 'opacity') fold.end();
      }}
      role={searching ? undefined : 'status'}
      aria-live={searching ? undefined : 'polite'}
    >
      {field.show && <SpotlightBar leaving={field.leaving} duo={duo} />}
      {shown && !activity && !searching && (
        <div key={shown.id} className={`${styles.live} ${live ? '' : styles.leaving}`} data-kind={shown.kind} data-off={!shown.on || undefined}>
          <span className={styles.wing}>
            <span className={styles.liveGlyph} aria-hidden="true">
              {LIVE_GLYPHS[shown.kind]}
            </span>
            <span className={styles.liveName}>{LIVE_NAMES[shown.kind]}</span>
          </span>
          {shown.value != null ? (
            <span className={styles.wing}>
              <span className={styles.liveBar} role="meter" aria-label={LIVE_NAMES[shown.kind]} aria-valuemin={0} aria-valuemax={shown.full ?? 100} aria-valuenow={shown.value < 1 ? Math.round(shown.value * 100) : (shown.full ?? 100)}>
                <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, shown.value))})` }} />
              </span>
              <span className={styles.liveNum} data-gold={(shown.value >= 1 && shown.full > 100) || undefined}>{shown.value < 1 ? Math.round(Math.max(0, shown.value) * 100) : (shown.full ?? 100)}</span>
            </span>
          ) : (
            <span className={styles.wing}>
              <span className={styles.liveText}>{shown.text}</span>
            </span>
          )}
        </div>
      )}
      {compact.show && track && (
        <div className={`${styles.music} ${compact.leaving ? styles.leaving : ''}`} style={tint}>
          <Art track={track} className={styles.musicArt} />
          <Bars playing={music.playing} />
        </div>
      )}
      {card.show && (
        <div ref={playerRef} className={`${styles.player} ${card.leaving ? styles.leaving : ''}`} style={tint} data-empty={!track || undefined}>
          <div className={styles.playerTop}>
            <Art track={track} className={styles.playerArt} />
            <span className={styles.playerText}>
              <span className={styles.playerTitle}>{track ? track.title : 'Not Playing'}</span>
              <span className={styles.playerArtist}>{track ? track.artist : 'Drag down to search'}</span>
            </span>
            <Bars playing={music.playing} />
          </div>
          <Scrubber time={music.time} dur={music.dur} />
          <div className={styles.playerCtl}>
            <button type="button" aria-label="Previous" disabled={!hasMusic()} onClick={() => skip(-1)}>
              {CTL.prev}
            </button>
            <button type="button" aria-label={music.playing ? 'Pause' : 'Play'} className={styles.playBig} disabled={!hasMusic()} onClick={toggleMusic}>
              {music.playing ? CTL.pause : CTL.play}
            </button>
            <button type="button" aria-label="Next" disabled={!hasMusic()} onClick={() => skip(1)}>
              {CTL.next}
            </button>
            <button
              type="button"
              className={styles.outBtn}
              aria-label="Output"
              aria-expanded={outputs}
              data-on={outputs || undefined}
              onClick={() => setOutputs(v => !v)}
            >
              {CTL.output}
            </button>
          </div>
          {outputs && (
            <ul className={styles.outputs} aria-label="Output">
              {OUTPUTS.map(o => (
                <li key={o.id}>
                  <button type="button" aria-pressed={music.output === o.id} onClick={() => setOutput(o.id)}>
                    <span className={styles.outIcon} aria-hidden="true">
                      {o.icon}
                    </span>
                    <span className={styles.outName}>{o.name}</span>
                    <span className={styles.outCheck} aria-hidden="true">
                      {music.output === o.id && CTL.check}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {activity && !searching && (
        <div key={activity.id} className={styles.activity}>
          {activity.app ? (
            <AppIcon app={activity.app} className={styles.icon} />
          ) : (
            <span className={styles.glyph} aria-hidden="true">
              {activity.glyph}
            </span>
          )}
          <span className={styles.text}>
            <span className={styles.title}>{activity.title}</span>
            {activity.sub && <span className={styles.sub}>{activity.sub}</span>}
          </span>
          <span className={styles.pulse} aria-hidden="true" />
        </div>
      )}
      <span ref={glassRef} className={styles.glassFoot} aria-hidden="true" />
      <span className={styles.camera} aria-hidden="true" />
    </div>
    {(spotlight || hover) && (duo || isTouchScreen()) && (
      <TapAway
        onAway={() => {
          setHover(false);
          if (spotlight) closeSpotlight();
        }}
      />
    )}
    {sheet.show && <SpotlightSheet leaving={sheet.leaving} duo={duo} />}
    {bubble.show && (
      <div
        className={`${styles.bubble} ${bubble.leaving ? styles.bubbleOut : ''}`}
          data-wide={mode === 'activity' || undefined}
        style={tint}
        aria-hidden="true"
      >
        {track && <Art track={track} className={styles.bubbleArt} />}
      </div>
    )}
    </>
  );
});

/** Content that stays `ms` after it's no longer wanted, so the pill
 * closes on it (one pill contracting) instead of emptying first. */
function useLinger(on, ms = 560) {
  const [was, setWas] = useState(on);
  const [leaving, setLeaving] = useState(false);
  if (on !== was) {
    setWas(on);
    setLeaving(!on);
  }
  useEffect(() => {
    if (!leaving) return undefined;
    const t = setTimeout(() => setLeaving(false), ms);
    return () => clearTimeout(t);
  }, [leaving, ms]);
  return { show: on || leaving, leaving: !on && leaving, end: () => setLeaving(false) };
}

function Art({ track, className }) {
  return track?.art ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className} src={track.art} alt="" draggable={false} />
  ) : (
    <span className={`${className} ${styles.artBlank}`} aria-hidden="true">
      {CTL.note}
    </span>
  );
}

/** The audio bars: five, in the track's tint, still while paused. */
function Bars({ playing }) {
  return (
    <span className={styles.bars} data-playing={playing || undefined} aria-hidden="true">
      {[0, 1, 2, 3, 4].map(i => (
        <span key={i} style={{ '--i': i }} />
      ))}
    </span>
  );
}

const clock = s => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

function Scrubber({ time, dur }) {
  const f = dur ? Math.min(1, time / dur) : 0;
  const seekAt = e => {
    const r = e.currentTarget.getBoundingClientRect();
    seekMusic(((e.clientX - r.left) / r.width) * dur);
  };
  return (
    <div className={styles.scrub}>
      <span>{clock(time)}</span>
      <span
        className={styles.scrubBar}
        role="slider"
        tabIndex={0}
        aria-label="Position"
        aria-valuemin={0}
        aria-valuemax={Math.round(dur)}
        aria-valuenow={Math.round(time)}
        aria-valuetext={`${clock(time)} of ${clock(dur)}`}
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          seekAt(e);
        }}
        onPointerMove={e => e.buttons & 1 && seekAt(e)}
        onKeyDown={e => {
          const d = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0;
          if (!d) return;
          e.preventDefault();
          seekMusic(time + d);
        }}
      >
        <span style={{ transform: `scaleX(${f})` }} />
      </span>
      <span>−{clock(dur - time)}</span>
    </div>
  );
}

const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' };

const CTL = {
  output: (
    <svg viewBox="0 0 20 20" {...STROKE}>
      <path d="M4 13v-2.5a6 6 0 0 1 12 0V13" />
      <rect x="3" y="11.5" width="3.2" height="5" rx="1.2" />
      <rect x="13.8" y="11.5" width="3.2" height="5" rx="1.2" />
    </svg>
  ),
  laptop: (
    <svg viewBox="0 0 20 20" {...STROKE}>
      <rect x="4" y="5" width="12" height="8" rx="1" />
      <path d="M2.5 15.5h15" />
    </svg>
  ),
  phone: (
    <svg viewBox="0 0 20 20" {...STROKE}>
      <rect x="6" y="2.5" width="8" height="15" rx="2" />
      <path d="M9 15h2" />
    </svg>
  ),
  mug: (
    <svg viewBox="0 0 20 20" {...STROKE}>
      <path d="M4 7h9v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" />
      <path d="M13 9h1.5a2 2 0 0 1 0 4H13M7 3.5c0 1 1 1 1 2M10 3.5c0 1 1 1 1 2" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="8" />
      <path d="M6.5 10.2l2.4 2.4 4.6-5" fill="none" stroke="#000" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  prev: (
    <svg viewBox="0 0 20 20">
      <path d="M10 5.5v9L3.5 10zM17 5.5v9L10.5 10z" />
    </svg>
  ),
  next: (
    <svg viewBox="0 0 20 20">
      <path d="M3 5.5v9L9.5 10zM10 5.5v9l6.5-4.5z" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 20 20">
      <path d="M6 4l10 6-10 6z" />
    </svg>
  ),
  pause: (
    <svg viewBox="0 0 20 20">
      <path d="M5.5 4h3v12h-3zM11.5 4h3v12h-3z" />
    </svg>
  ),
  note: (
    <svg viewBox="0 0 20 20">
      <path d="M8 14.5V4.5l8-1.5v10" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="6" cy="14.5" r="2" />
      <circle cx="14" cy="13" r="2" />
    </svg>
  ),
};

const LIVE_NAMES = {
  volume: 'Sound',
  brightness: 'Display',
  wifi: 'Wi-Fi',
  bluetooth: 'Bluetooth',
  focus: 'Focus',
  caps: 'Caps Lock',
  charging: 'Battery',
  theme: 'Appearance',
  motion: 'Reduce Motion',
};

/* The capsules' glyphs: strokes in currentColor, 20-unit boxes. */
const LIVE_GLYPHS = {
  volume: (
    <svg viewBox="0 0 20 20">
      <path d="M3.5 8h3l4-3.5v11l-4-3.5h-3z" data-fill />
      <path d="M13.5 7.5a3.5 3.5 0 0 1 0 5M15.6 5.4a6.5 6.5 0 0 1 0 9.2" />
    </svg>
  ),
  brightness: (
    <svg viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="3.2" data-fill />
      <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
    </svg>
  ),
  wifi: (
    <svg viewBox="0 0 20 20">
      <path d="M2.5 7.5a11 11 0 0 1 15 0M5 10.2a7.4 7.4 0 0 1 10 0M7.5 12.9a3.8 3.8 0 0 1 5 0" />
      <circle cx="10" cy="15.6" r="1.2" data-fill />
    </svg>
  ),
  bluetooth: (
    <svg viewBox="0 0 20 20">
      <path d="M6 6.5l8 7-4 3.5V3l4 3.5-8 7" />
    </svg>
  ),
  focus: (
    <svg viewBox="0 0 20 20">
      <path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z" data-fill />
    </svg>
  ),
  caps: (
    <svg viewBox="0 0 20 20">
      <path d="M10 3l6.5 7H13v4H7v-4H3.5z" />
      <path d="M7 16.5h6" />
    </svg>
  ),
  charging: (
    <svg viewBox="0 0 20 20">
      <rect x="2.5" y="6" width="13" height="8" rx="2" />
      <path d="M17.5 8.5v3" />
      <path d="M9.6 7.2 7.4 10.4h3.2l-2.2 3.2" />
    </svg>
  ),
  theme: (
    <svg viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="6.5" />
      <path d="M10 3.5a6.5 6.5 0 0 1 0 13z" data-fill />
    </svg>
  ),
  motion: (
    <svg viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="6.5" />
      <path d="M8.2 7v6M11.8 7v6" />
    </svg>
  ),
};
