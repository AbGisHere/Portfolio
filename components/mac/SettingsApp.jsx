'use client';

import { memo, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SITE } from '../../app/site';
import { useTheme } from '../ThemeProvider';
import { launchApp, setControls } from './appControls';
import Ask from './Ask';
import { copyText } from './clipStore';
import { useConnections } from './connections';
import { resetCtf } from './ctfStore';
import GlassButton, { WindowGlass } from './GlassButton';
import { glassLiveFor, kickGlass } from './glassStore';
import { islandLive } from './islandStore';
import { aheadText, forget, keptHere, machineFacts, screenText, sizeText } from './machine';
import { osReduceMotion } from './motionStore';
import { batteryNote, batteryPct, POWER_SOURCE, timeText, useBattery, useClock } from './status';
import {
  flipBluetooth,
  flipFocus,
  flipReduceMotion,
  flipWifi,
  previewBrightness,
  resetSystem,
  setBrightness,
  setSystem,
  systemChanged,
  useSystem,
} from './systemStore';
import { PANES } from './settingsPanes';
import { resetNotes } from './notesStore';
import { composing } from './typed';
import { useBaseSteps } from './zoomStore';
import styles from './SettingsApp.module.css';

/**
 * Settings (2026-12-25): the OS's own, every one of which does something.
 * They live in systemStore.js, shared with Control Centre and the menu bar,
 * so a switch thrown in one shows in the others. A sidebar of panes beside
 * the one that's open; in a narrow window (the Duo) the list first, then the
 * pane over it, as a phone's. The switches are the real glass
 * (GlassButton.jsx), gold when on.
 */
const NARROW_MM = 112;
const VERSION = process.env.NEXT_PUBLIC_SITE_VERSION;

const ICONS = {
  wifi: <><path d="M2.5 7.5a11 11 0 0 1 15 0M5 10.2a7.4 7.4 0 0 1 10 0M7.5 12.9a3.8 3.8 0 0 1 5 0" /><circle cx="10" cy="15.6" r="1.2" data-fill /></>,
  bluetooth: <path d="M6 6.5l8 7-4 3.5V3l4 3.5-8 7" />,
  focus: <path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z" />,
  appearance: <><circle cx="10" cy="10" r="6.5" /><path d="M10 3.5a6.5 6.5 0 0 1 0 13z" data-fill /></>,
  dock: <><rect x="2.5" y="4" width="15" height="12" rx="2.6" /><path d="M6.5 13h7" /></>,
  display: <><circle cx="10" cy="10" r="3.2" /><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" /></>,
  clock: <><circle cx="10" cy="10" r="6.8" /><path d="M10 6v4.2l2.8 1.6" /></>,
  battery: <><rect x="2.5" y="6" width="13" height="8" rx="2.4" /><path d="M5 9v2M7.5 9v2M10 9v2M17.5 9v2" /></>,
  privacy: <><path d="M10 2.8l5.8 2v4.6c0 3.7-2.4 6.4-5.8 7.8-3.4-1.4-5.8-4.1-5.8-7.8V4.8z" /><path d="M7.6 10l1.7 1.7 3.2-3.4" /></>,
  machine: <><circle cx="10" cy="10" r="6.8" /><path d="M10 9.2v4.2" /><circle cx="10" cy="6.6" r="1" data-fill /></>,
};

const Glyph = ({ id, className }) => (
  <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
    {ICONS[id]}
  </svg>
);

/* ── The pieces a pane is made of ───────────────────────────────────────── */

function Group({ title, note, children }) {
  return (
    <section className={styles.group} aria-label={title}>
      {title && <h4>{title}</h4>}
      <div className={styles.card}>{children}</div>
      {note && <p className={styles.note}>{note}</p>}
    </section>
  );
}

const Row = ({ label, sub, fact, children }) => (
  <div className={styles.row} data-fact={fact || undefined}>
    <div className={styles.what}>
      <span>{label}</span>
      {sub && <span className={styles.sub}>{sub}</span>}
    </div>
    {children}
  </div>
);

const Fact = ({ label, children }) => (
  <Row label={label} fact>
    <span className={styles.value}>{children}</span>
  </Row>
);

const Switch = ({ label, on, onFlip }) => (
  <GlassButton gold={on} role="switch" aria-checked={on} aria-label={label} className={styles.switch} onClick={onFlip}>
    <span />
  </GlassButton>
);

/** One of a few: a piece of gold glass under the picked one, that slides. */
const SLIDE_MS = 380; // SettingsApp.module.css, `.picked`
function Choice({ label, options, value, onPick }) {
  const at = options.findIndex(([id]) => id === value);
  const was = useRef(at);
  useLayoutEffect(() => {
    if (was.current === at) return;
    was.current = at;
    // The WebGL glass follows it all the way (glassStore.js).
    glassLiveFor(osReduceMotion() ? 0 : SLIDE_MS + 80);
  }, [at]);
  return (
    <div className={styles.choice} role="group" aria-label={label} data-still={osReduceMotion() || undefined} style={{ '--n': options.length, '--at': at }}>
      <GlassButton as="span" gold className={styles.picked} aria-hidden="true" onTransitionEnd={() => kickGlass()} />
      {options.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** Networks or devices: a row each, a tick on the ones in use. */
function Picks({ sections, onPick, ask }) {
  const glass = useContext(WindowGlass);
  return sections.map(sec => (
    <Group key={sec.name} title={sec.name}>
      {sec.items.map(it => (
        <div key={it.id} className={styles.pickRow}>
          <button type="button" className={styles.pick} aria-pressed={it.on} onClick={() => onPick(it.id)}>
            <svg viewBox="0 0 20 20" className={styles.tick} aria-hidden="true">
              {it.on && <path d="M4.5 10.5l3.7 3.7 7.3-8" />}
            </svg>
            <span className={styles.what}>{it.label}</span>
            {it.note && <span className={styles.value}>{it.note}</span>}
          </button>
          {ask?.id === it.id && <Ask ask={ask} glass={glass} />}
        </div>
      ))}
    </Group>
  ));
}

/* ── The panes ──────────────────────────────────────────────────────────── */

function WifiPane() {
  const on = useSystem('wifi');
  const network = useSystem('network');
  const links = useConnections();
  return (
    <>
      <Group>
        <Row label="Wi-Fi" sub={on ? `Joined to ${network}` : 'Off. You’re still online, but don’t tell the laptop.'}>
          <Switch label="Wi-Fi" on={on} onFlip={flipWifi} />
        </Row>
      </Group>
      {on && <Picks sections={links.networks} onPick={links.pickNetwork} ask={links.networkAsk} />}
    </>
  );
}

function BluetoothPane() {
  const on = useSystem('bluetooth');
  const links = useConnections();
  return (
    <>
      <Group>
        <Row label="Bluetooth" sub={on ? 'Pairs with the things on the desk' : 'Off'}>
          <Switch label="Bluetooth" on={on} onFlip={flipBluetooth} />
        </Row>
      </Group>
      {on && <Picks sections={links.devices} onPick={links.pickDevice} ask={links.deviceAsk} />}
    </>
  );
}

function FocusPane() {
  const on = useSystem('focus');
  return (
    <Group note="While it’s on, nothing pops out of the Dynamic Island except your music.">
      <Row label="Do Not Disturb" sub={on ? 'On until you turn it off' : 'Off'}>
        <Switch label="Do Not Disturb" on={on} onFlip={flipFocus} />
      </Row>
    </Group>
  );
}

/** The wallpaper's ribbons in small, by day or by night, with a window on it. */
function Look({ night }) {
  const id = night ? 'look-n' : 'look-d';
  return (
    <svg viewBox="0 0 96 62" className={styles.look} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={night ? '#171310' : '#fffdf8'} />
          <stop offset="1" stopColor={night ? '#050403' : '#ecdfc6'} />
        </linearGradient>
        <linearGradient id={`${id}-r`} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" stopColor={night ? '#4a3716' : '#f3dfb4'} />
          <stop offset="0.55" stopColor={night ? '#d9ae62' : '#d5a552'} />
          <stop offset="1" stopColor={night ? '#6b4c1c' : '#f7ead0'} />
        </linearGradient>
      </defs>
      <rect width="96" height="62" fill={`url(#${id}-bg)`} />
      <path d="M-4 46C18 20 36 62 58 34S88 12 102 18v14C84 24 74 44 56 52S14 44-4 62z" fill={`url(#${id}-r)`} opacity="0.92" />
      <path d="M-4 30C16 12 34 44 56 22S86 4 102 8v5C84 10 72 26 55 33S14 26-4 40z" fill={`url(#${id}-r)`} opacity="0.5" />
      <rect x="15" y="13" width="42" height="28" rx="3.5" fill={night ? '#1d1d1d' : '#fbfbfb'} stroke={night ? 'rgb(255 255 255 / 20%)' : 'rgb(0 0 0 / 12%)'} strokeWidth="0.6" />
      <circle cx="19.5" cy="17.2" r="1.2" fill="#d9ae62" />
      <path d="M20 24h24M20 29h30M20 34h17" stroke={night ? '#f3e9d6' : '#1d170f'} strokeWidth="1.5" strokeLinecap="round" opacity="0.32" />
      <rect x="29" y="51" width="38" height="7" rx="2.6" fill={night ? 'rgb(255 255 255 / 20%)' : 'rgb(255 255 255 / 72%)'} />
    </svg>
  );
}

function AppearancePane() {
  const { theme, toggle } = useTheme();
  const live = useSystem('liveWallpaper');
  const calm = useSystem('reduceMotion');
  const pick = id => {
    if (id === theme) return;
    toggle();
    islandLive('theme', { text: id === 'night' ? 'Dark' : 'Light' });
  };
  return (
    <>
      <Group title="Look" note="Dark brings the night down outside the screen too: the sky, the hills and the lamp on the desk.">
        <div className={styles.looks} role="group" aria-label="Look">
          {[['day', 'Light'], ['night', 'Dark']].map(([id, name]) => (
            <button key={id} type="button" aria-pressed={theme === id} onClick={() => pick(id)}>
              <Look night={id === 'night'} />
              {name}
            </button>
          ))}
        </div>
      </Group>
      <Group title="Motion">
        <Row label="Live wallpaper" sub={calm ? 'Reduce Motion is holding it still' : live ? 'The ribbons drift, and lean toward your pointer' : 'Held still'}>
          <Switch label="Live wallpaper" on={live} onFlip={() => setSystem({ liveWallpaper: !live })} />
        </Row>
        <ReduceMotionRow />
      </Group>
    </>
  );
}

function ReduceMotionRow() {
  const on = useSystem('reduceMotion');
  const asked = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <Row label="Reduce Motion" sub={asked ? 'Your device asks for this too, so it’s already in effect' : 'Slides and bounces become fades'}>
      <Switch label="Reduce Motion" on={on} onFlip={flipReduceMotion} />
    </Row>
  );
}

function DockPane() {
  const magnify = useSystem('magnify');
  const hide = useSystem('hideDock');
  return (
    <Group note="It always steps aside for an app in full screen. Move the pointer to the bottom edge to bring it back.">
      <Row label="Magnification" sub="How far icons swell under the pointer">
        <Choice label="Magnification" value={magnify} onPick={v => setSystem({ magnify: v })} options={[['off', 'Off'], ['small', 'Small'], ['large', 'Large']]} />
      </Row>
      <Row label="Hide the dock until it’s needed">
        <Switch label="Hide the dock until it’s needed" on={hide} onFlip={() => setSystem({ hideDock: !hide })} />
      </Row>
    </Group>
  );
}

function Brightness() {
  const value = useSystem('brightness');
  // A drag dims the screen itself; the store hears of it once it ends.
  const [live, setLive] = useState(value);
  useEffect(() => setLive(value), [value]);
  const done = () => setBrightness(live);
  return (
    <input
      type="range"
      className={styles.range}
      min="0"
      max="100"
      value={Math.round(live * 100)}
      aria-label="Brightness"
      style={{ '--v': live }}
      onChange={e => {
        const v = e.target.value / 100;
        setLive(v);
        previewBrightness(v);
      }}
      onPointerUp={done}
      onKeyUp={done}
      onBlur={done}
    />
  );
}

function DisplayPane({ duo }) {
  const text = useBaseSteps();
  return (
    <>
      <Group>
        <Row label="Brightness">
          <Brightness />
        </Row>
        <Row label="Text size" sub={duo ? 'In every app' : 'In every app. Ctrl or ⌘ with + and − changes just the one in front.'}>
          <Choice label="Text size" value={text} onPick={v => setSystem({ textSize: v })} options={[[-1, '85%'], [0, '100%'], [1, '115%'], [2, '130%'], [3, '150%']]} />
        </Row>
      </Group>
      <Group title="The screen you’re really looking at">
        <Fact label="Resolution">{screenText()}</Fact>
        <Fact label="Colour">{window.matchMedia('(color-gamut: p3)').matches ? 'Wide (P3)' : 'Standard (sRGB)'}</Fact>
      </Group>
    </>
  );
}

function ClockPane({ duo }) {
  const clock = useSystem('clock');
  const showDate = useSystem('showDate');
  const now = useClock();
  // "India Standard Time", not the zone's file name (Asia/Calcutta).
  const zone = now && new Intl.DateTimeFormat(undefined, { timeZoneName: 'long' }).formatToParts(now).find(p => p.type === 'timeZoneName')?.value;
  return (
    <>
      <Group title="Menu bar">
        <Row label="Clock" sub={clock === 'auto' ? 'As your device writes it' : null}>
          <Choice label="Clock" value={clock} onPick={v => setSystem({ clock: v })} options={[['auto', 'Automatic'], ['12', '12-hour'], ['24', '24-hour']]} />
        </Row>
        {!duo && (
          <Row label="Show the date">
            <Switch label="Show the date" on={showDate} onFlip={() => setSystem({ showDate: !showDate })} />
          </Row>
        )}
      </Group>
      {now && (
        <Group title="Two clocks">
          <Row label="You" sub={zone}>
            <span className={styles.time}>{timeText(now, clock)}</span>
          </Row>
          <Row label={SITE.givenName} sub={`In India, ${aheadText(now.getTimezoneOffset())}`}>
            <span className={styles.time}>{timeText(now, clock, { timeZone: 'Asia/Kolkata' })}</span>
          </Row>
        </Group>
      )}
    </>
  );
}

function BatteryPane() {
  const bat = useBattery();
  const over = useSystem('overclock');
  const saver = useSystem('reduceMotion');
  const pct = batteryPct(bat, over);
  const low = pct <= 20 && !bat?.charging && !saver;
  return (
    <>
      <Group note={bat ? null : 'Your browser doesn’t share your battery’s level, so this one is always full.'}>
        <div className={styles.level}>
          <div className={styles.levelTop}>
            <span className={styles.pct}>{pct}%</span>
            <span className={styles.value}>{batteryNote(pct, bat?.charging, over) ?? 'On battery.'}</span>
          </div>
          <div className={styles.gauge} data-low={low || undefined} data-saver={saver || undefined}>
            <span style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
        </div>
        <Fact label="Power source">{POWER_SOURCE}</Fact>
      </Group>
      <Group title="Energy mode">
        <ReduceMotionRow />
      </Group>
    </>
  );
}

function PrivacyPane() {
  const [kept, setKept] = useState(null);
  const [sure, setSure] = useState(false);
  const read = useCallback(() => keptHere().then(setKept), []);
  useEffect(() => {
    read();
  }, [read]);
  const remove = async items => {
    for (const it of items) {
      // These are held in memory as well, and would write themselves back.
      if (it.id === 'abg-os') resetSystem();
      if (it.id === 'abg-ctf') resetCtf();
      if (it.id === 'abg-notes') resetNotes();
      await forget(it);
    }
    setSure(false);
    read();
  };
  const items = kept?.items ?? [];
  return (
    <>
      <Group title="What this site knows">
        <p className={styles.prose}>
          It sets no cookies. Visits are counted without them, by Vercel Web Analytics. A message you send from Mail goes to {SITE.givenName}’s inbox and isn’t kept here.
        </p>
      </Group>
      <Group
        title="Kept in this browser"
        note={items.length ? `${kept.bytes ? `About ${sizeText(kept.bytes)} in all. ` : ''}None of it leaves your device. What you remove is gone from your next visit.` : null}
      >
        {items.map(it => (
          <Row key={it.id} label={it.name} sub={it.note}>
            <button type="button" className={styles.plain} aria-label={`Remove ${it.name}`} onClick={() => remove([it])}>
              Remove
            </button>
          </Row>
        ))}
        {kept && !items.length && <p className={styles.prose}>Nothing. The site will start fresh next time.</p>}
      </Group>
      {items.length > 1 && (
        <div className={styles.actions}>
          {sure ? (
            <>
              <span>Remove all {items.length}, your settings included?</span>
              <GlassButton onClick={() => setSure(false)}>Cancel</GlassButton>
              <GlassButton gold onClick={() => remove(items)}>Remove all</GlassButton>
            </>
          ) : (
            <GlassButton onClick={() => setSure(true)}>Remove everything…</GlassButton>
          )}
        </div>
      )}
    </>
  );
}

const Machine = ({ duo }) =>
  duo ? (
    <svg viewBox="0 0 96 72" className={styles.machine} aria-hidden="true">
      <rect x="25" y="3" width="46" height="66" rx="7" data-body />
      <rect x="27.5" y="5.5" width="41" height="61" rx="5" data-glass />
      <path d="M27.5 36h41" data-line />
      <path d="M27.5 48c12-13 18 7 28-6s9-8 13-8v14c-8 0-12 9-20 11s-15-4-21 1z" data-ribbon />
    </svg>
  ) : (
    <svg viewBox="0 0 96 72" className={styles.machine} aria-hidden="true">
      <rect x="15" y="9" width="66" height="45" rx="5" data-body />
      <rect x="17.5" y="11.5" width="61" height="40" rx="3.2" data-glass />
      <path d="M17.5 40c16-17 26 10 40-7s14-12 21-13v14c-9 0-15 10-25 13s-24-6-36 3z" data-ribbon />
      <rect x="44" y="13" width="8" height="2.2" rx="1.1" data-island />
      <path d="M7 55h82v1.5c0 2.5-2 4.5-4.5 4.5h-73C9 61 7 59 7 56.5z" data-body />
    </svg>
  );

function MachinePane({ duo }) {
  // Seven taps on the version, as an Android phone has it (EasterEggs.md).
  const [taps, setTaps] = useState(0);
  const changed = systemChanged(useSystem());
  const left = 7 - taps;
  return (
    <>
      <div className={styles.hero}>
        <Machine duo={duo} />
        <h4>{duo ? 'The iPhone Duo' : 'The laptop'} on {SITE.givenName}’s desk</h4>
        <p>Drawn live by your own device, in WebGL</p>
      </div>
      <Group>
        <Row label="Version" sub={left <= 0 ? 'You are now a developer. My condolences.' : left <= 3 ? `${left} more and you’ll be a developer` : null}>
          <button type="button" className={styles.version} aria-label={`Version ${VERSION}`} onClick={() => setTaps(n => n + 1)}>
            {VERSION}
          </button>
        </Row>
        <Fact label="Made by">{SITE.name}</Fact>
      </Group>
      <Group title="Behind the glass, your own device" note="As your browser describes it. This page reads it only to show you.">
        {machineFacts().map(([name, value]) => (
          <Fact key={name} label={name}>{value}</Fact>
        ))}
      </Group>
      <div className={styles.actions}>
        <GlassButton disabled={!changed} onClick={resetSystem}>Put every setting back</GlassButton>
      </div>
    </>
  );
}

/** `find`: what else someone might type for it. */
const VIEWS = {
  wifi: WifiPane,
  bluetooth: BluetoothPane,
  focus: FocusPane,
  appearance: AppearancePane,
  dock: DockPane,
  display: DisplayPane,
  clock: ClockPane,
  battery: BatteryPane,
  privacy: PrivacyPane,
  machine: MachinePane,
};

export default memo(function SettingsApp() {
  const root = useRef(null);
  const body = useRef(null);
  const field = useRef(null);
  const [narrow, setNarrow] = useState(false);
  const [duo, setDuo] = useState(false);
  const [query, setQuery] = useState('');
  const system = useSystem();

  // Narrow is measured in the screen's millimetres, as About's.
  useLayoutEffect(() => {
    const el = root.current;
    setDuo(Boolean(el.closest('[data-duo]')));
    const measure = () => {
      const mm = parseFloat(getComputedStyle(el).getPropertyValue('--mm')) || 1;
      setNarrow(el.offsetWidth / mm < NARROW_MM);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const groups = PANES.map(g => g.filter(p => !(duo && p.laptop)));
  const panes = groups.flat();
  const chosen = panes.find(p => p.id === system.pane);
  const pane = chosen ?? (narrow ? null : panes.find(p => p.id === 'appearance'));
  const View = pane && VIEWS[pane.id];
  const q = query.trim().toLowerCase();
  const shown = q ? [panes.filter(p => `${p.title} ${p.find}`.toLowerCase().includes(q))] : groups;

  const go = useCallback(id => setSystem({ pane: id }), []);
  useLayoutEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [pane?.id]);

  useEffect(() => {
    setControls('settings', {
      panes,
      at: pane?.id,
      go,
      changed: systemChanged(system),
      reset: resetSystem,
      find: () => {
        if (narrow) go(null);
        requestAnimationFrame(() => field.current?.focus());
      },
      copyDetails: () =>
        copyText([['Version', VERSION], ...machineFacts()].map(r => r.join(': ')).join('\n')),
    });
  });
  useEffect(() => () => setControls('settings', null), []);

  const list = (
    <div className={styles.side}>
      <label className={styles.search}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="9" cy="9" r="5" />
          <path d="M13 13l4 4" />
        </svg>
        <input
          ref={field}
          type="search"
          value={query}
          placeholder="Search"
          aria-label="Search settings"
          spellCheck={false}
          onChange={e => setQuery(e.target.value)}
          enterKeyHint="search"
          autoCapitalize="off"
          autoCorrect="off"
          onKeyDown={e => {
            if (composing(e)) return;
            if (e.key === 'Escape') setQuery('');
            if (e.key === 'Enter' && shown[0]?.[0]) go(shown[0][0].id);
          }}
        />
      </label>
      <div className={styles.lists}>
        {!q && (
          <button type="button" className={styles.me} onClick={() => launchApp('about')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/apple-icon.png" alt="" draggable={false} />
            <span className={styles.what}>
              <strong>{SITE.name}</strong>
              <span className={styles.sub}>Résumé, in About</span>
            </span>
          </button>
        )}
        <nav aria-label="Settings">
          {shown.map((g, i) => (
            <div key={i} className={styles.places}>
              {g.map(p => (
                <button key={p.id} type="button" className={styles.place} aria-current={pane?.id === p.id ? 'page' : undefined} onClick={() => go(p.id)}>
                  <Glyph id={p.id} className={styles.glyph} />
                  <span>{p.title}</span>
                  {narrow && (
                    <svg viewBox="0 0 20 20" className={styles.chev} aria-hidden="true">
                      <path d="M8 5l5 5-5 5" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>
        {q && !shown[0].length && <p className={styles.none}>No setting called “{query.trim()}”.</p>}
      </div>
    </div>
  );

  return (
    <div ref={root} className={styles.settings} data-narrow={narrow || undefined}>
      {(!narrow || !pane) && list}
      {pane && (
        <div ref={body} className={styles.pane} tabIndex={0} role="region" aria-label={pane.title}>
          <div className={styles.head}>
            {narrow && (
              <button type="button" className={styles.back} onClick={() => go(null)}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M12 5l-5 5 5 5" />
                </svg>
                Settings
              </button>
            )}
            <h3>{pane.title}</h3>
          </div>
          <View key={pane.id} duo={duo} />
        </div>
      )}
    </div>
  );
});
