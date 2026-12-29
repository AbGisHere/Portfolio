'use client';

import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { APPS, AppIcon, DOCK } from './apps';
import { launchApp, setControls } from './appControls';
import { HOME, openProject, projectBy } from './homeFolder';
import { copyText } from './clipStore';
import { closeApp } from './windowStore';
import { ctfTime, eggList, keysFound, unlock, useCtf } from './ctfStore';
import { DRAG_TYPE, dropProps, onDropped, setDragging } from './dragStore';
import GlassButton, { WindowGlass } from './GlassButton';
import { osScale } from './screen';
import { clean, composing } from './typed';
import styles from './FinderApp.module.css';

/**
 * (0.6.46) Finder: the home folder the Terminal shows (homeFolder.js), as
 * icons or a list, with a sidebar, a preview of what's selected, search
 * across everything, and its own menus (appMenus.js). A project opens in
 * the Browser, an app launches, a folder opens in place. Click selects and
 * double-click opens with a mouse; one tap opens on a touch screen, as a
 * phone's Files does.
 */

const APPS_LOC = 'apps';
const PLACES = [
  { id: 'home', label: 'Home', path: [] },
  { id: 'projects', label: 'Projects', path: ['projects/'] },
  { id: APPS_LOC, label: 'Applications', path: APPS_LOC },
];

const sameLoc = (a, b) => (a === APPS_LOC || b === APPS_LOC ? a === b : a.join('/') === b.join('/'));
const nameOf = key => key.replace(/\/$/, '');

// (0.6.46) Once the CTF is solved (ctfStore.js), the locked items open.
let reward = null;
let rewardTime = null;

function itemFor(key, node, path) {
  const name = nameOf(key);
  const at = [...path, key];
  if (node === null && reward && key === 'EasterEggs.md') {
    return { key, name, kind: 'text', at, text: eggList(reward) };
  }
  if (node === null && reward && key === 'secrets/') return { key, name, kind: 'folder', at, count: 1 };
  if (node === null) return { key, name, kind: 'locked', at };
  if (key.endsWith('/')) return { key, name, kind: 'folder', at, count: Object.keys(node).length };
  const site = path.at(-1) === 'projects/' ? projectBy(key) : null;
  if (site) return { key, name: site.title, kind: 'project', at, site, text: node };
  return { key, name, kind: 'text', at, text: node };
}

function itemsAt(path) {
  if (path === APPS_LOC) {
    return DOCK.map(app => ({ key: app, name: APPS[app].name, kind: 'app', app, at: APPS_LOC, text: APPS[app].note }));
  }
  if (reward && path.at(-1) === 'secrets/') {
    return [{ key: 'you-got-in.txt', name: 'you-got-in.txt', kind: 'text', at: [...path, 'you-got-in.txt'], text: `${reward.secret}\n\ntime: ${rewardTime}` }];
  }
  let node = HOME;
  for (const p of path) node = node?.[p];
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node).map(([k, v]) => itemFor(k, v, path));
}

/** Every file, folder and app whose name (or a file's text) has the query. */
function search(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out = [];
  const walk = (node, path) => {
    for (const [k, v] of Object.entries(node)) {
      const it = itemFor(k, v, path);
      if (it.name.toLowerCase().includes(q) || (typeof v === 'string' && v.toLowerCase().includes(q))) out.push(it);
      if (k.endsWith('/') && v) walk(v, [...path, k]);
    }
  };
  walk(HOME, []);
  for (const it of itemsAt(APPS_LOC)) if (it.name.toLowerCase().includes(q)) out.push(it);
  return out;
}

/** (0.6.48) Why a dropped file stays put: a folder or a place, or the Trash. */
function dropMessage({ target, into, item }) {
  const name = item.name;
  if (target === 'trash') {
    if (item.kind === 'locked') return { title: 'Nice try.', body: `“${name}” is locked. Locked things don’t go in the Bin either.` };
    if (item.kind === 'project') return { title: `${name} is still live.`, body: `It runs at ${new URL(item.site.url).host}. It stays.` };
    if (item.kind === 'app') return { title: `${name} can’t be moved to the Bin.`, body: 'It’s needed by this Mac. And by the developer’s ego.' };
    if (item.key === 'resume.txt') return { title: 'Bin the résumé?', body: 'The developer worked hard on that. It stays.' };
    if (item.kind === 'folder') return { title: `“${name}” can’t be moved to the Bin.`, body: 'Everything in it is still in use.' };
    return { title: `“${name}” can’t be moved to the Bin.`, body: 'Only the developer can throw things away on this Mac.' };
  }
  return {
    title: 'The operation can’t be completed.',
    body: `You don’t have permission to move “${name}”${into ? ` into “${into}”` : ''}. Only the developer can rearrange this Mac. (Admin access only.)`,
  };
}

const KIND = { folder: 'Folder', text: 'Text document', project: 'Project', app: 'Application', locked: 'Locked' };
const placeLabel = path => (path === APPS_LOC ? 'Applications' : path.length ? nameOf(path.at(-1)) : 'Home');
const pathLabel = at => (at === APPS_LOC ? 'Applications' : ['~', ...at.slice(0, -1).map(nameOf)].join(' › '));

function FolderGlyph({ className }) {
  return (
    <svg className={className} viewBox="0 0 64 52" aria-hidden="true">
      <path className={styles.folderBack} d="M4 9c0-2.8 2.2-5 5-5h14c1.6 0 3 .7 4 2l3 4h25c2.8 0 5 2.2 5 5v28c0 2.8-2.2 5-5 5H9c-2.8 0-5-2.2-5-5V9z" />
      <path className={styles.folderFront} d="M2 19c0-2.8 2.2-5 5-5h50c2.8 0 5 2.2 5 5v24c0 3.3-2.7 6-6 6H8c-3.3 0-6-2.7-6-6V19z" />
    </svg>
  );
}

function DocGlyph({ className, locked }) {
  return (
    <svg className={className} viewBox="0 0 52 64" aria-hidden="true">
      <path className={styles.docPage} d="M8 2h24l14 14v42c0 2.2-1.8 4-4 4H8c-2.2 0-4-1.8-4-4V6c0-2.2 1.8-4 4-4z" />
      <path className={styles.docFold} d="M32 2v10c0 2.2 1.8 4 4 4h10" />
      {locked ? (
        <g className={styles.docLock}>
          <rect x="16" y="33" width="20" height="15" rx="3" />
          <path d="M20 33v-4a6 6 0 0 1 12 0v4" fill="none" strokeWidth="3" />
        </g>
      ) : (
        <g className={styles.docLines}>
          <path d="M12 26h28M12 33h28M12 40h28M12 47h18" />
        </g>
      )}
    </svg>
  );
}

function ItemIcon({ it, className }) {
  if (it.kind === 'folder') return <FolderGlyph className={className} />;
  if (it.kind === 'app') return <AppIcon app={it.app} className={className} />;
  if (it.kind === 'project') {
    return (
      <span className={`${className} ${styles.projectIcon}`} style={{ '--tint': it.site.tint }} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={it.site.icon} alt="" draggable={false} />
      </span>
    );
  }
  return <DocGlyph className={className} locked={it.kind === 'locked'} />;
}

/**
 * (0.6.46) A locked item's door: the keys found so far, and four fields,
 * one per key (0.6.48). Space or Return moves to the next; Return on the
 * last unlocks; the eye shows or hides them all.
 */
function Unlock() {
  const ctf = useCtf();
  const [vals, setVals] = useState(['', '', '', '']);
  const [show, setShow] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const fields = useRef([]);
  const n = keysFound(ctf);
  const submit = async () => {
    const words = vals.map(v => v.trim());
    const empty = words.findIndex(w => !w);
    if (empty >= 0) {
      setError(`Key ${empty + 1} is missing.`);
      fields.current[empty]?.focus();
      return;
    }
    setBusy(true);
    const ok = await unlock(words);
    setBusy(false);
    setError(ok ? null : 'Those keys don’t fit.');
  };
  return (
    <>
      <p className={styles.keys} aria-label={`${n} of 4 keys found`}>
        {ctf.keys.map((k, i) => (
          <span key={i} className={styles.key} data-on={k ? '' : undefined} aria-hidden="true" />
        ))}
        <span>{n} of 4 keys</span>
      </p>
      <p className={styles.previewBlurb}>{n ? 'Four keys open it, in order. Keep going.' : 'Four keys open it. Start with the battery.'}</p>
      <form
        className={styles.unlock}
        onSubmit={e => {
          e.preventDefault();
          submit();
        }}
      >
        {vals.map((v, i) => (
          <label key={i} className={styles.unlockRow}>
            <span className={styles.unlockNum}>{i + 1}</span>
            <input
              ref={el => {
                fields.current[i] = el;
              }}
              className={styles.unlockField}
              type={show ? 'text' : 'password'}
              value={v}
              onChange={e => {
                const next = [...vals];
                // A space ends a key: on a phone it only shows up here, and
                // the four pasted together fill the four.
                const words = clean(e.target.value).trim().split(/\s+/);
                const last = Math.min(3, i + words.length - 1);
                for (let k = i; k <= last; k += 1) next[k] = words[k - i];
                setVals(next);
                setError(null);
                const go = words[0] && /\s$/.test(e.target.value) ? Math.min(3, last + 1) : last;
                if (go !== i) fields.current[go]?.focus();
              }}
              enterKeyHint={i < 3 ? 'next' : 'go'}
              onKeyDown={e => {
                if (composing(e)) return;
                if ((e.key === ' ' || e.key === 'Enter') && i < 3) {
                  e.preventDefault();
                  fields.current[i + 1]?.focus();
                }
              }}
              placeholder={`Key ${i + 1}`}
              aria-label={`Key ${i + 1}`}
              aria-invalid={error ? true : undefined}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
        ))}
        <div className={styles.unlockActions}>
          <button
            type="button"
            className={styles.eye}
            aria-pressed={show}
            aria-label={show ? 'Hide the keys' : 'Show the keys'}
            title={show ? 'Hide the keys' : 'Show the keys'}
            onClick={() => setShow(s => !s)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M1.8 10S5 4.5 10 4.5 18.2 10 18.2 10 15 15.5 10 15.5 1.8 10 1.8 10z" />
              <circle cx="10" cy="10" r="2.6" />
              {!show && <path d="M3.5 16.5 16.5 3.5" />}
            </svg>
          </button>
          <GlassButton gold type="submit" className={styles.act} disabled={busy}>
            Unlock
          </GlassButton>
        </div>
      </form>
      {error && <p className={styles.unlockError}>{error}</p>}
    </>
  );
}

function Preview({ it, onOpen, onClose }) {
  if (!it) {
    return (
      <div className={styles.previewEmpty}>
        <p>Select an item to see it here.</p>
      </div>
    );
  }
  const locked = it.kind === 'locked';
  return (
    <div className={styles.preview}>
      <button type="button" className={styles.sheetClose} onClick={onClose} aria-label="Close preview">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" /></svg>
      </button>
      <ItemIcon it={it} className={styles.previewIcon} />
      <p className={styles.previewName}>{it.name}</p>
      <p className={styles.previewKind}>
        {KIND[it.kind]}
        {it.kind === 'folder' ? ` · ${it.count} item${it.count === 1 ? '' : 's'}` : ''}
      </p>
      {it.kind === 'project' && <p className={styles.previewBlurb}>{it.site.blurb}</p>}
      {it.kind === 'text' && <pre className={styles.previewText}>{it.text}</pre>}
      {it.kind === 'app' && <p className={styles.previewBlurb}>{it.text}</p>}
      {locked && <Unlock />}
      <div className={styles.previewActions}>
        {it.kind === 'project' && (
          <>
            <GlassButton gold type="button" className={styles.act} onClick={() => onOpen(it)}>
              Open in Browser
            </GlassButton>
            <GlassButton as="a" className={styles.act} href={it.site.url} target="_blank" rel="noopener noreferrer">
              New tab ↗
            </GlassButton>
          </>
        )}
        {it.kind === 'app' && (
          <GlassButton gold type="button" className={styles.act} onClick={() => onOpen(it)}>
            Open {it.name}
          </GlassButton>
        )}
        {it.kind === 'folder' && (
          <GlassButton gold type="button" className={styles.act} onClick={() => onOpen(it)}>
            Open folder
          </GlassButton>
        )}
      </div>

    </div>
  );
}

export default memo(function FinderApp() {
  const [hist, setHist] = useState({ list: [PLACES[1].path], at: 0 });
  const [selKey, setSelKey] = useState(null);
  const [view, setView] = useState('icons');
  const [query, setQuery] = useState('');
  const [sidebar, setSidebar] = useState(true);
  const [preview, setPreview] = useState(true);
  // (0.6.48) A text file opened (double-click): read in place of the folder.
  const [doc, setDoc] = useState(null);
  // (0.6.48) A drop's alert, and the folder or place a file is held over.
  const [alertMsg, setAlertMsg] = useState(null);
  // (2026-12-24) Narrow, the preview is a solid sheet over the folder (the
  // module's 50.2em container query, 640 of the OS's px), so its buttons can't be WebGL glass.
  const onGlass = useContext(WindowGlass);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setNarrow(el.offsetWidth <= 640 * osScale(el)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [over, setOver] = useState(null);
  useEffect(() => onDropped(d => setAlertMsg(dropMessage(d))), []);
  const rootRef = useRef(null);
  const gridRef = useRef(null);
  const searchRef = useRef(null);
  const touch = useRef(false);

  const ctf = useCtf();
  reward = ctf.reward;
  rewardTime = ctfTime(ctf);
  const loc = hist.list[hist.at];
  const searching = query.trim().length > 0;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const items = useMemo(() => (searching ? search(query) : itemsAt(loc)), [searching, query, loc, ctf.reward]);
  const selected = items.find(it => it.key + String(it.at) === selKey) || null;
  const idOf = it => it.key + String(it.at);

  const go = useCallback(path => {
    setQuery('');
    setSelKey(null);
    setHist(h => {
      if (sameLoc(h.list[h.at], path)) return h;
      const list = [...h.list.slice(0, h.at + 1), path];
      return { list, at: list.length - 1 };
    });
  }, []);
  const back = useCallback(() => {
    setSelKey(null);
    setHist(h => (h.at > 0 ? { ...h, at: h.at - 1 } : h));
  }, []);
  const forward = useCallback(() => {
    setSelKey(null);
    setHist(h => (h.at < h.list.length - 1 ? { ...h, at: h.at + 1 } : h));
  }, []);
  const up = useCallback(() => {
    if (loc !== APPS_LOC && loc.length) go(loc.slice(0, -1));
  }, [loc, go]);

  const open = useCallback(
    it => {
      if (!it) return;
      if (it.kind === 'folder') go(it.at);
      else if (it.kind === 'project') openProject(it.site.id);
      else if (it.kind === 'app' && it.app !== 'finder') launchApp(it.app);
      else if (it.kind === 'text') {
        setSelKey(idOf(it));
        setDoc(it);
      } else {
        // Locked: its door, the first key's field (the preview shown).
        setSelKey(idOf(it));
        setPreview(true);
        requestAnimationFrame(() => rootRef.current?.querySelector('input[aria-label="Key 1"]')?.focus());
      }
    },
    [go],
  );

  const copy = useCallback(() => {
    if (!selected) return;
    const text = selected.kind === 'project' ? selected.site.url : selected.text || selected.name;
    copyText(text);
  }, [selected]);

  // The menus (appMenus.js) read this when they open.
  useEffect(() => {
    setControls('finder', {
      selected,
      view,
      sidebar,
      preview,
      canBack: hist.at > 0,
      canForward: hist.at < hist.list.length - 1,
      canUp: !searching && loc !== APPS_LOC && loc.length > 0,
      loc,
      places: PLACES,
      open: () => open(selected),
      openNewTab: () => selected?.site && window.open(selected.site.url, '_blank', 'noopener,noreferrer'),
      copy,
      find: () => searchRef.current?.focus(),
      setView,
      toggleSidebar: () => setSidebar(s => !s),
      togglePreview: () => setPreview(s => !s),
      back,
      forward,
      up,
      go,
      // Something in it by its path, for Spotlight (spotlightRun.js).
      show: at => {
        if (at.at(-1).endsWith('/') && itemsAt(at).length) return void go(at);
        const parent = at.slice(0, -1);
        go(parent);
        const it = itemsAt(parent).find(i => i.key === at.at(-1));
        // After the folder's own change has closed whatever was being read.
        requestAnimationFrame(() => requestAnimationFrame(() => open(it)));
      },
      close: () => closeApp('finder'),
    });
  });
  useEffect(() => () => setControls('finder', null), []);

  // Arrows move the selection (by rows in the icon grid), Return opens,
  // ⌘↑ goes to the enclosing folder, ⌘[ and ⌘] back and forward.
  const onKey = e => {
    // Keys typed in a field (the unlock's) are the field's, not the Finder's.
    const tag = e.target?.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && e.target !== searchRef.current) return;
    if (alertMsg) {
      if (e.key === 'Escape' || e.key === 'Enter') setAlertMsg(null);
      return;
    }
    if (doc && e.key === 'Escape') {
      e.preventDefault();
      setDoc(null);
      return;
    }
    if (e.target === searchRef.current) {
      if (e.key === 'Escape') setQuery('');
      if (e.key !== 'ArrowDown' && e.key !== 'Enter') return;
    }
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key === 'ArrowUp') return void (e.preventDefault(), up());
    if (mod && e.key === '[') return void (e.preventDefault(), back());
    if (mod && e.key === ']') return void (e.preventDefault(), forward());
    if (e.key === 'Enter' || (mod && e.key === 'ArrowDown')) {
      if (selected) {
        e.preventDefault();
        open(selected);
      }
      return;
    }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step || !items.length) return;
    e.preventDefault();
    let cols = 1;
    if (view === 'icons' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const kids = [...(gridRef.current?.children || [])];
      const top = kids[0]?.offsetTop;
      cols = Math.max(1, kids.filter(k => k.offsetTop === top).length);
    }
    const i = selected ? items.indexOf(selected) : -1;
    const next = i < 0 ? 0 : Math.max(0, Math.min(items.length - 1, i + step * cols));
    setSelKey(idOf(items[next]));
    if (e.target === searchRef.current) rootRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    gridRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selKey]);
  // A folder change or a search closes an open file.
  useEffect(() => setDoc(null), [loc, query]);

  const title = searching ? `Searching “${query.trim()}”` : placeLabel(loc);

  return (
    <div
      ref={rootRef}
      className={styles.finder}
      data-sidebar={sidebar || undefined}
      data-preview={preview || undefined}
      data-sel={selected ? '' : undefined}
      tabIndex={-1}
      onKeyDown={onKey}
      onPointerDown={e => {
        touch.current = e.pointerType === 'touch';
      }}
    >
      {sidebar && (
        <nav className={styles.sidebar} aria-label="Places">
          <p className={styles.sideHead}>Favourites</p>
          {PLACES.map(p => (
            <button
              key={p.id}
              type="button"
              className={styles.place}
              aria-current={!searching && sameLoc(loc, p.path) ? 'page' : undefined}
              onClick={() => go(p.path)}
              data-drop={over === p.id ? '' : undefined}
              {...dropProps('folder', p.label, on => setOver(on ? p.id : null))}
            >
              {p.id === APPS_LOC ? <AppIcon app="finder" className={styles.placeIcon} /> : <FolderGlyph className={styles.placeIcon} />}
              {p.label}
            </button>
          ))}
        </nav>
      )}

      <div className={styles.main}>
        <div className={styles.toolbar}>
          <div className={styles.nav}>
            <button type="button" className={styles.tool} onClick={back} disabled={hist.at === 0} aria-label="Back">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" /></svg>
            </button>
            <button type="button" className={styles.tool} onClick={forward} disabled={hist.at >= hist.list.length - 1} aria-label="Forward">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
            </button>
          </div>
          <h3 className={styles.where}>{title}</h3>
          <div className={styles.views} role="group" aria-label="View">
            <button type="button" className={styles.tool} aria-pressed={view === 'icons'} onClick={() => setView('icons')} aria-label="as Icons">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z" /></svg>
            </button>
            <button type="button" className={styles.tool} aria-pressed={view === 'list'} onClick={() => setView('list')} aria-label="as List">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" /></svg>
            </button>
          </div>
          <label className={styles.search}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={e => {
                setQuery(e.target.value);
                setSelKey(null);
              }}
              placeholder="Search"
              aria-label="Search files, projects and apps"
              enterKeyHint="search"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
        </div>

        <nav className={styles.chips} aria-label="Places">
          {PLACES.map(p => (
            <button
              key={p.id}
              type="button"
              className={styles.chip}
              aria-current={!searching && sameLoc(loc, p.path) ? 'page' : undefined}
              onClick={() => go(p.path)}
            >
              {p.label}
            </button>
          ))}
        </nav>

        <div className={styles.content}>
          {items.length === 0 ? (
            <p className={styles.empty}>{searching ? 'No results.' : 'This folder is empty.'}</p>
          ) : (
            <div
              ref={gridRef}
              className={view === 'icons' ? styles.grid : styles.list}
              role="listbox"
              aria-label={title}
              onClick={e => {
                if (e.target === e.currentTarget) setSelKey(null);
              }}
            >
              {view === 'list' && (
                <div className={styles.listHead} aria-hidden="true">
                  <span>Name</span>
                  <span>Kind</span>
                  {searching && <span>Where</span>}
                </div>
              )}
              {items.map(it => (
                <div
                  key={idOf(it)}
                  role="option"
                  aria-selected={selected === it}
                  className={view === 'icons' ? styles.cell : styles.row}
                  onClick={() => (touch.current && it.kind !== 'text' && it.kind !== 'locked' ? open(it) : setSelKey(idOf(it)))}
                  onDoubleClick={() => open(it)}
                  title={it.kind === 'project' ? it.site.blurb : undefined}
                  draggable
                  onDragStart={e => {
                    setDragging(it);
                    setSelKey(idOf(it));
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData(DRAG_TYPE, it.name);
                  }}
                  onDragEnd={() => {
                    setDragging(null);
                    setOver(null);
                  }}
                  data-drop={over === idOf(it) ? '' : undefined}
                  {...(it.kind === 'folder' || it.kind === 'locked' ? dropProps('folder', it.name, on => setOver(on ? idOf(it) : null)) : null)}
                >
                  {view === 'icons' ? (
                    <span className={styles.iconWrap}>
                      <ItemIcon it={it} className={styles.icon} />
                    </span>
                  ) : (
                    <ItemIcon it={it} className={styles.rowIcon} />
                  )}
                  <span className={styles.label}>{it.name}</span>
                  {view === 'list' && <span className={styles.kind}>{KIND[it.kind]}</span>}
                  {view === 'list' && searching && <span className={styles.kind}>{pathLabel(it.at)}</span>}
                </div>
              ))}
            </div>
          )}
          {doc && (
            <article className={styles.reader} aria-label={doc.name}>
              <header className={styles.readerHead}>
                <DocGlyph className={styles.readerIcon} />
                <h4 className={styles.readerName}>{doc.name}</h4>
                <button type="button" className={styles.tool} onClick={() => setDoc(null)} aria-label={`Close ${doc.name}`}>
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" /></svg>
                </button>
              </header>
              <pre className={styles.readerText}>{doc.text}</pre>
            </article>
          )}
          {preview && (
            <aside className={styles.side} aria-label="Preview">
              <WindowGlass.Provider value={onGlass && !narrow}>
                <Preview it={selected} onOpen={open} onClose={() => setSelKey(null)} />
              </WindowGlass.Provider>
            </aside>
          )}
        </div>
      </div>
      {alertMsg && (
        <div className={styles.alertBack} onPointerDown={e => e.target === e.currentTarget && setAlertMsg(null)}>
          <div className={styles.alert} role="alertdialog" aria-modal="true" aria-labelledby="finder-alert-title">
            <svg className={styles.alertIcon} viewBox="0 0 48 48" aria-hidden="true">
              <path d="M24 5 45 42H3z" />
              <path className={styles.alertMark} d="M24 18v11M24 34.5v.5" />
            </svg>
            <p id="finder-alert-title" className={styles.alertTitle}>{alertMsg.title}</p>
            <p className={styles.alertBody}>{alertMsg.body}</p>
            <WindowGlass.Provider value={false}>
              {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
              <GlassButton gold type="button" className={styles.act} autoFocus onClick={() => setAlertMsg(null)}>
                OK
              </GlassButton>
            </WindowGlass.Provider>
          </div>
        </div>
      )}

    </div>
  );
});
