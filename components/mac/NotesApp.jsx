'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTheme } from '../ThemeProvider';
import { DEVLOG, dayText, noteText } from '../../app/devlog';
import { launchApp, setControls } from './appControls';
import { copyText } from './clipStore';
import { deleteLog, deleteNote, leaveNotes, logNote, LONGEST, MOST, newNote, openNote, putBack, titleOf, useNotes, wordsIn, writeNote } from './notesStore';
import { runOpen } from './spotlightRun';
import { plain } from './spotlightSearch';
import { composing } from './typed';
import styles from './NotesApp.module.css';

/**
 * Notes (2026-12-26): the dev log (app/devlog.js), and the visitor's own
 * notes beside it, kept in their browser alone (notesStore.js). The list and
 * the open note side by side; in a narrow window (the Duo) the list first,
 * then the note, as Settings does.
 */
const NARROW_MM = 100;
const TEXT = Object.fromEntries(DEVLOG.map(n => [n.id, noteText(n)]));
const LOG = [...DEVLOG].sort((a, b) => Boolean(b.pinned) - Boolean(a.pinned));

/** What deleting one of the dev log's gets you, the first time and after (EasterEggs.md). */
const CUT = ['Deleted. That’s how this site started, too.', 'Again? It only comes back.'];

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long' });
const whenText = t => (new Date(t).toDateString() === new Date().toDateString() ? clock : day).format(t);

const Icon = ({ d, className }) => (
  <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
    <path d={d} />
  </svg>
);
const PIN = 'M7.5 3.5h5M8.5 3.5v5L6 11.5h8l-2.5-3v-5M10 11.5v5';
const PEN = 'M16 10.5V15a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 15V5.5A1.5 1.5 0 0 1 5 4h4.5M8 12l.6-2.6L15 3l2 2-6.4 6.4z';
const BIN = 'M4 5.5h12M8 5.5v-2h4v2M5.5 5.5l.7 11h7.6l.7-11M8.5 8.5v5M11.5 8.5v5';

function Block({ block }) {
  if (typeof block === 'string') return <p>{block}</p>;
  return (
    <dl className={styles.lines}>
      {block.lines.map(([when, what]) => (
        <div key={when}>
          <dt>{when}</dt>
          <dd>{what}</dd>
        </div>
      ))}
    </dl>
  );
}

function LogNote({ note }) {
  const { toggle } = useTheme();
  return (
    <article className={styles.log}>
      <p className={styles.when}>
        {dayText(note.date)}
        {note.version && ` · ${note.version}`}
      </p>
      <h3>{note.title}</h3>
      {note.body.map((b, i) => (
        <Block key={i} block={b} />
      ))}
      {note.links && (
        <p className={styles.links}>
          {note.links.map(l => (
            <button key={l.label} type="button" onClick={() => runOpen(l.open, { toggleTheme: toggle })}>
              {l.label}
            </button>
          ))}
        </p>
      )}
    </article>
  );
}

/** One of the visitor's. Its foot counts the words, and has opinions (EasterEggs.md). */
function OwnNote({ note, field, unsaved }) {
  const words = wordsIn(note.text);
  return (
    <>
      <textarea
        ref={field}
        className={styles.page}
        value={note.text}
        maxLength={LONGEST}
        dir="auto"
        placeholder="Write something…"
        aria-label="Your note"
        onChange={e => writeNote(note.id, e.target.value)}
      />
      <p className={styles.foot}>
        {/\bhire\b.*\babhinav\b/i.test(note.text) ? (
          <>
            Good note. It works better as an email.{' '}
            <button type="button" onClick={() => launchApp('mail')}>
              Open Mail
            </button>
          </>
        ) : unsaved ? (
          'This browser won’t keep it, so copy it before you go.'
        ) : note.text.length >= LONGEST - 1 ? (
          'That’s as long as a note gets.'
        ) : words === 42 ? (
          '42 words. That’s the answer, so stop there.'
        ) : (
          `${words} ${words === 1 ? 'word' : 'words'} · Kept in this browser, and sent nowhere.`
        )}
      </p>
    </>
  );
}

export default memo(function NotesApp() {
  const root = useRef(null);
  const field = useRef(null);
  const page = useRef(null);
  const sheet = useRef(null);
  const [narrow, setNarrow] = useState(false);
  const [query, setQuery] = useState('');
  const { open, mine, gone, cut, cuts, unsaved } = useNotes();

  // Narrow is measured in the screen's millimetres, as About's.
  useLayoutEffect(() => {
    const el = root.current;
    const measure = () => {
      const mm = parseFloat(getComputedStyle(el).getPropertyValue('--mm')) || 1;
      setNarrow(el.offsetWidth / mm < NARROW_MM);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const kept = useMemo(() => LOG.filter(n => !cut.includes(n.id)), [cut]);
  const note = mine.find(n => n.id === open) ?? logNote(open) ?? (narrow ? null : (kept[0] ?? mine[0]));
  const own = note && !note.title ? note : null;
  const at = note?.id;

  const words = plain(query).trim().split(/\s+/).filter(Boolean);
  const hit = text => {
    const t = plain(text);
    return words.every(w => t.includes(w));
  };
  const yours = mine.filter(n => hit(n.text));
  const log = kept.filter(n => hit(TEXT[n.id]));
  const all = useMemo(() => [...mine, ...kept], [mine, kept]);

  // A new note is ready to type in. On a phone that brings its keyboard up,
  // which only works inside the tap itself, so it's drawn at once.
  const write = useCallback(() => {
    flushSync(() => {
      setQuery('');
      newNote();
    });
    page.current?.focus();
  }, []);
  const remove = () => {
    if (note) (own ? deleteNote : deleteLog)(note.id);
  };
  const step = useCallback(
    by => {
      const next = all[all.findIndex(n => n.id === at) + by];
      if (next) openNote(next.id);
    },
    [all, at],
  );

  useLayoutEffect(() => {
    sheet.current?.scrollTo({ top: 0 });
  }, [at]);

  useEffect(() => {
    const i = all.findIndex(n => n.id === at);
    setControls('notes', {
      notes: all.map(n => ({ id: n.id, title: titleOf(n), own: !n.title })),
      at,
      full: mine.length >= MOST,
      gone: Boolean(gone),
      show: openNote,
      write,
      remove,
      putBack,
      copy: () => note && copyText(own ? own.text : TEXT[note.id]),
      find: () => {
        if (narrow) flushSync(() => openNote(null));
        field.current?.focus();
      },
      canNext: i >= 0 && i < all.length - 1,
      canPrev: i > 0,
      next: () => step(1),
      prev: () => step(-1),
    });
  });
  useEffect(
    () => () => {
      setControls('notes', null);
      leaveNotes();
    },
    [],
  );

  const row = n => (
    <li key={n.id}>
      <button type="button" className={styles.row} aria-current={at === n.id ? 'true' : undefined} onClick={() => openNote(n.id)}>
        <strong>{titleOf(n)}</strong>
        <span className={styles.sub}>
          {n.pinned && <Icon d={PIN} />}
          {n.title ? (n.pinned ? 'Start here' : dayText(n.date)) : whenText(n.at)}
        </span>
      </button>
    </li>
  );

  const goneLine = gone && (
    <p className={styles.gone} role="status">
      {gone.log ? CUT[Math.min(cuts, CUT.length) - 1] : 'Note deleted.'}
      <button type="button" onClick={putBack}>
        Put it back
      </button>
    </p>
  );
  const list = (
    <div className={styles.side}>
      <div className={styles.tools}>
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
            aria-label="Search notes"
            spellCheck={false}
            onChange={e => setQuery(e.target.value)}
            enterKeyHint="search"
            autoCapitalize="off"
            autoCorrect="off"
            onKeyDown={e => {
              if (composing(e)) return;
              if (e.key === 'Escape') setQuery('');
              const first = yours[0] ?? log[0];
              if (e.key === 'Enter' && first) openNote(first.id);
            }}
          />
        </label>
        <button type="button" className={styles.tool} title={mine.length >= MOST ? `${MOST} notes is the most it holds` : 'New note'} aria-label="New note" disabled={mine.length >= MOST} onClick={write}>
          <Icon d={PEN} />
        </button>
      </div>
      <nav className={styles.lists} aria-label="Notes">
        {yours.length > 0 && (
          <>
            <h4>Yours</h4>
            <ul>{yours.map(row)}</ul>
          </>
        )}
        {log.length > 0 && (
          <>
            <h4>Dev log</h4>
            <ul>{log.map(row)}</ul>
          </>
        )}
        {words.length > 0 && !yours.length && !log.length && <p className={styles.none}>No note mentions “{query.trim()}”.</p>}
      </nav>
      {(narrow || note) && goneLine}
    </div>
  );

  return (
    <div ref={root} className={styles.notes} data-narrow={narrow || undefined}>
      {(!narrow || !note) && list}
      {!narrow && !note && <div className={styles.empty}>{goneLine}</div>}
      {note && (
        <div className={styles.main}>
          <div className={styles.head}>
            {narrow && (
              <button type="button" className={styles.back} onClick={() => openNote(null)}>
                <Icon d="M12 5l-5 5 5 5" />
                Notes
              </button>
            )}
            <button type="button" className={styles.tool} title="Delete this note" aria-label="Delete this note" onClick={remove}>
              <Icon d={BIN} />
            </button>
          </div>
          {own ? (
            <OwnNote key={own.id} note={own} field={page} unsaved={unsaved} />
          ) : (
            <div ref={sheet} className={styles.sheet} tabIndex={0} role="region" aria-label={note.title}>
              <LogNote note={note} />
            </div>
          )}
        </div>
      )}
    </div>
  );
});
