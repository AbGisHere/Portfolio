'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../ThemeProvider';
import { APPS, DOCK } from './apps';
import { useClips } from './clipStore';
import { glassLiveFor, useGlass, useGlassFlat } from './glassStore';
import { titleOf, useNotes } from './notesStore';
import { answer, TRY } from './spotlightAsk';
import { SpotIcon } from './SpotlightIcons';
import { workOut } from './spotlightMath';
import { MODES, SCOPES } from './spotlightModes';
import { runOpen } from './spotlightRun';
import { actionItems, buildIndex, chipName, find, isQuestion, ownNoteItems } from './spotlightSearch';
import { closeSpotlight, remember, setSpotlight, setSpotlightKeys, useSpotlight } from './spotlightStore';
import { useSystem } from './systemStore';
import { overWindow, useWindows } from './windowStore';
import { composing, cut, oneLine } from './typed';
import styles from './Spotlight.module.css';

/**
 * Spotlight's sheet of glass under the island (2026-12-25), after macOS 27's
 * on the MacBook Pro with a Dynamic Island: the four categories until
 * something is typed, then what it found (spotlightSearch.js), and an answer
 * when it's asked something (spotlightAsk.js), with the island a pill again.
 * Dark by day too, as the island is. The glass is WebGL's; over a window it
 * goes to CSS, as Notification Centre's cards do.
 */
const indexes = {};
const indexFor = duo => (indexes[duo ? 'duo' : 'mac'] ??= buildIndex({ apps: APPS, dock: DOCK, duo }));

// Opened lately, newest first: they come up sooner, this visit only.
let recent = [];
const opened = id => {
  recent = [id, ...recent.filter(x => x !== id)].slice(0, 8);
};

const VERB = { app: 'Open', project: 'Open', file: 'Open', settings: 'Open', resume: 'Show', note: 'Open', action: 'Run' };

export default function SpotlightSheet({ leaving, duo }) {
  const now = useSpotlight();
  const last = useRef(now);
  if (!leaving) last.current = now;
  const { view } = last.current;
  const { windows } = useWindows();
  const { theme, toggle } = useTheme();
  const env = useMemo(() => ({ toggleTheme: toggle }), [toggle]);

  // Shut first: what it opens comes up behind nothing.
  const run = useCallback(
    open => {
      closeSpotlight();
      runOpen(open, env);
    },
    [env],
  );
  const ask = useCallback(q => {
    remember(q);
    const { thread } = last.current;
    setSpotlight({ view: 'ask', q: '', mode: null, scope: null, hit: null, thread: [...thread, { q: q.trim(), ...answer(q) }] });
  }, []);

  // The sheet is as tall as what's in it, and grows and shrinks to it.
  const box = useRef(null);
  const inner = useRef(null);
  const [h, setH] = useState(null);
  useLayoutEffect(() => {
    const el = inner.current;
    const measure = () => setH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [overWin, setOver] = useState(false);
  const flat = useGlassFlat();
  const over = overWin || flat;
  useLayoutEffect(() => {
    setOver(overWindow(box.current, windows));
  }, [windows, h, view]);
  const glassRef = useGlass({ refract: 0.6, frost: 0.7, shadow: 1, layer: 3 }, !over && !leaving);
  const setBox = useCallback(
    el => {
      box.current = el;
      glassRef(el);
    },
    [glassRef],
  );
  useEffect(() => {
    glassLiveFor(700);
  }, [view, h, leaving]);

  return (
    <div
      ref={setBox}
      className={styles.sheet}
      style={h ? { height: h } : undefined}
      data-view={view}
      data-over={over || undefined}
      data-duo={duo || undefined}
      data-leaving={leaving || undefined}
      data-spotlight=""
      data-owns-scroll
      // The field keeps the focus (and a phone its keyboard) while a row is picked.
      onMouseDown={e => !e.target.closest('input') && e.preventDefault()}
    >
      <div ref={inner} className={styles.inner}>
        {view === 'ask' ? <Asked thread={last.current.thread} ask={ask} run={run} /> : <Results at={last.current} duo={duo} night={theme === 'night'} windows={windows} run={run} ask={ask} live={!leaving} />}
      </div>
    </div>
  );
}

function Results({ at, duo, night, windows, run, ask, live }) {
  const { q, mode, scope } = at;
  const { focus, wifi, bluetooth, reduceMotion } = useSystem();
  const clips = useClips();
  const { mine } = useNotes();
  const [sel, setSel] = useState(0);
  const [chip, setChip] = useState(null);
  const text = q.trim();

  // A new search starts from the top.
  const [was, setWas] = useState(at);
  if (was.q !== q || was.mode !== mode || was.scope !== scope) {
    setWas(at);
    setSel(0);
    if (was.mode !== mode || was.scope !== scope || !text) setChip(null);
  }

  const open = windows.filter(w => !w.closing).length;
  const items = useMemo(
    () => [...indexFor(duo), ...ownNoteItems(mine, titleOf), ...actionItems({ night, focus, wifi, bluetooth, reduceMotion, windows: open })],
    [duo, night, focus, wifi, bluetooth, reduceMotion, open],
  );

  const { rows, kinds } = useMemo(() => {
    const modes = (list = MODES) => list.map(m => ({ id: `mode-${m.id}`, title: m.title, icon: { glyph: m.glyph }, mode: m.id, key: m.key }));
    if (!mode && !scope && !text) return { rows: modes(), kinds: [] };
    // A slash lists the categories, to pick one without a ⌘.
    if (!mode && !scope && text[0] === '/') return { rows: modes(MODES.filter(m => m.title.toLowerCase().startsWith(text.slice(1).toLowerCase()))), kinds: [] };
    if (mode === 'clips') {
      const some = clips.filter(c => c.text.toLowerCase().includes(text.toLowerCase()));
      return { rows: some.map(c => ({ id: c.id, title: cut(oneLine(c.text), 120), sub: 'Copied here', icon: { glyph: 'text' }, open: ['copy', c.text], verb: 'Copy' })), kinds: [] };
    }
    const found = find(items, text, { mode, scope, recent });
    if (mode || scope) return { rows: found, kinds: [] };
    const of = [...new Set(found.map(i => i.kind))];
    const list = chip && of.includes(chip) ? found.filter(i => i.kind === chip) : found.slice(0, 14);
    const sum = workOut(text);
    if (sum) list.unshift({ id: 'sum', title: sum.value, sub: sum.of, icon: { glyph: 'math' }, open: ['copy', sum.value], verb: 'Copy', tail: ` = ${sum.value}` });
    const asking = { id: 'ask', title: text, sub: 'Ask about Abhinav and this site', icon: { glyph: 'ask' }, ask: true, verb: 'Ask' };
    if (isQuestion(text)) list.unshift(asking);
    else list.push(asking);
    return { rows: list, kinds: of.length > 1 ? of : [] };
  }, [items, clips, text, mode, scope, chip]);

  const on = Math.min(sel, rows.length - 1);
  const row = rows[on];

  // The field shows what Return would do (SpotlightBar.jsx).
  useLayoutEffect(() => {
    if (!live) return;
    setSpotlight({ hit: row && !row.mode ? { title: row.title, icon: row.icon, verb: row.verb ?? VERB[row.kind], tail: row.ask ? ' — Ask' : row.tail } : null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row?.id, row?.title, live]);

  const pick = r => {
    if (!r) return;
    if (r.mode) return void setSpotlight({ mode: r.mode, q: '' });
    if (r.ask) return void ask(text);
    remember(text);
    opened(r.id);
    run(r.open);
  };

  const list = useRef(null);
  const move = d => {
    const next = Math.max(0, Math.min(rows.length - 1, on + d));
    setSel(next);
    // By hand: scrollIntoView would move the page under the laptop as well.
    const el = list.current?.children[next];
    const s = list.current;
    if (!el) return;
    if (el.offsetTop < s.scrollTop) s.scrollTop = next === 0 ? 0 : el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > s.scrollTop + s.clientHeight) s.scrollTop = el.offsetTop + el.offsetHeight - s.clientHeight + 4;
  };

  const onKey = useRef(null);
  onKey.current = e => {
    if (e.key === 'ArrowDown') move(1);
    else if (e.key === 'ArrowUp' && on > 0) move(-1);
    else if (e.key === 'Enter') pick(row);
    else if (e.key === 'Tab' && !e.shiftKey && row?.scope && text) setSpotlight({ scope: row.scope, q: '' });
    else return false;
    return true;
  };
  useEffect(() => {
    if (!live) return undefined;
    setSpotlightKeys(e => onKey.current(e));
    return () => setSpotlightKeys(null);
  }, [live]);

  return (
    <>
      {kinds.length > 0 && (
        <div className={styles.chips} role="group" aria-label="Show only">
          {kinds.map(k => (
            <button
              key={k}
              type="button"
              tabIndex={-1}
              aria-pressed={chip === k}
              onClick={() => {
                setChip(c => (c === k ? null : k));
                setSel(0);
              }}
            >
              {chipName(k)}
            </button>
          ))}
        </div>
      )}
      <ul ref={list} className={styles.list} id="spotlight-list" role="listbox" aria-label={scope ? SCOPES[scope] : 'Results'} data-chips={kinds.length > 0 || undefined}>
        {rows.map((r, i) => (
          <li
            key={r.id}
            id={i === on ? 'spotlight-on' : undefined}
            role="option"
            aria-selected={i === on}
            className={styles.row}
            data-plain={r.mode ? '' : undefined}
            onPointerMove={e => e.pointerType === 'mouse' && (e.movementX || e.movementY) && i !== on && setSel(i)}
            onClick={() => pick(r)}
          >
            <SpotIcon icon={r.icon} className={styles.rowIcon} />
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>{r.ask ? `Ask “${r.title}”` : r.title}</span>
              {r.sub && <span className={styles.rowSub}>{r.sub}</span>}
            </span>
            {r.mode && <span className={styles.keys}>⌘{r.key}</span>}
            {r.quick && <span className={styles.quick}>{r.quick}</span>}
            {i === on && r.scope && text && (
              <span className={styles.hint}>
                Search {r.title} <kbd>tab</kbd>
              </span>
            )}
          </li>
        ))}
      </ul>
      {rows.length === 0 && (
        <p className={styles.none}>{mode === 'clips' && !text ? 'Nothing yet. What’s copied on this laptop shows up here.' : 'No results'}</p>
      )}
    </>
  );
}

function Asked({ thread, ask, run }) {
  const [text, setText] = useState('');
  const body = useRef(null);
  const field = useRef(null);
  useLayoutEffect(() => {
    // A mouse means a keyboard; on a phone its keyboard would cover the answer.
    if (window.matchMedia('(pointer: fine)').matches) field.current?.focus({ preventScroll: true });
    // The newest question at the top, its answer under it.
    const el = body.current;
    const newest = el.lastElementChild;
    if (newest) el.scrollTop = thread.length > 1 ? newest.offsetTop - parseFloat(getComputedStyle(el).paddingTop) : 0;
  }, [thread.length]);
  return (
    <>
      <button type="button" className={styles.shut} aria-label="Close" onClick={closeSpotlight}>
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2.8 2.8l4.4 4.4M7.2 2.8L2.8 7.2" />
        </svg>
      </button>
      <div ref={body} className={styles.thread} data-more={thread.length > 1 || undefined} aria-live="polite">
        {thread.map((t, i) => (
          <article key={i} className={styles.turn}>
            <p className={styles.asked}>{t.q}</p>
            <div className={styles.said}>
              {t.text.map((p, j) => (
                <p key={j} style={{ '--i': j }} data-bullet={p.startsWith('• ') || undefined}>
                  {p.replace(/^• /, '')}
                </p>
              ))}
              {(t.links?.length > 0 || t.tries) && (
                <div className={styles.links} style={{ '--i': t.text.length }}>
                  {t.tries && TRY.map(x => <button key={x} type="button" onClick={() => ask(x)}>{x}</button>)}
                  {t.links?.map(l => <button key={l.label} type="button" onClick={() => run(l.open)}>{l.label}</button>)}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
      <form
        className={styles.again}
        onSubmit={e => {
          e.preventDefault();
          if (!text.trim()) return;
          ask(text);
          setText('');
        }}
      >
        <input
          ref={field}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (composing(e) || e.key !== 'Escape') return;
            e.preventDefault();
            closeSpotlight();
          }}
          placeholder="Ask something else"
          aria-label="Ask something else"
          enterKeyHint="send"
          autoComplete="off"
          maxLength={200}
        />
        <button type="submit" aria-label="Ask" disabled={!text.trim()}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 15.5v-11M5.4 9L10 4.4 14.6 9" />
          </svg>
        </button>
      </form>
      <p className={styles.fine}>From the résumé and this site. Nothing you type leaves this page.</p>
    </>
  );
}
