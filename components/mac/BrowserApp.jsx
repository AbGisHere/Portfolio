'use client';

import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SITES } from './browserSites.mjs';
import { setControls } from './appControls';
import { isOsScrollLocked } from './osLive';
import GlassButton from './GlassButton';
import { Magnifier } from './SearchField';
import { asTyped, oneLine } from './typed';
import { osReduceMotion } from './motionStore';
import styles from './BrowserApp.module.css';

/**
 * (0.6.26) Browser: the projects, live. Tabs, each with its own history; a
 * start page of favourites, a bookmarks bar, back/forward/reload and an
 * address bar. A site that allows framing loads in a sandboxed iframe (kept
 * loaded while its tab is in the background); GitHub, which refuses framing,
 * is a page of its own built from its public API (app/api/github); any
 * other refusal shows a card. It only opens the sites in browserSites.mjs:
 * typing anything else offers a new tab in the visitor's own browser.
 * The address bar is glass drawn in CSS (the WebGL glass sees only the
 * wallpaper, so inside a window it read as a hole through the body).
 */

const START = { kind: 'start' };
const MAX_TABS = 8;
const host = url => new URL(url).host.replace(/^www\./, '');
const siteOf = page => (page.kind === 'site' ? SITES.find(s => s.id === page.id) : null);

function pageFor(input) {
  // A phone's keyboard ends a word with a space, and two with a full stop.
  const raw = oneLine(asTyped(input)).replace(/[\s.]+$/, '');
  const q = raw.toLowerCase();
  if (!q) return START;
  const site = SITES.find(s => s.id === q || s.title.toLowerCase() === q || (s.url && (host(s.url).startsWith(q) || s.url.toLowerCase().startsWith(q))));
  if (site) return { kind: 'site', id: site.id };
  const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    new URL(url);
    return { kind: 'outside', url };
  } catch {
    return { kind: 'outside', url: null };
  }
}

const addressOf = page => {
  const s = siteOf(page);
  if (s) return s.url ? host(s.url) + new URL(s.url).pathname.replace(/\/$/, '') : `${s.id}.soon`;
  return page.kind === 'outside' ? page.url || '' : '';
};
const titleOf = page => siteOf(page)?.title || (page.kind === 'outside' ? (page.url ? host(page.url) : 'Not a site') : 'Start Page');

let nextId = 1;
const newTab = (page = START) => ({ id: nextId++, stack: [page], at: 0, reloads: 0 });

/** A site's favicon on a light tile (any favicon reads on it); its
 * initial on its tint where there's none. */
function Badge({ site, className }) {
  return (
    <span className={className} data-icon={site.icon ? '' : undefined} style={{ '--tint': site.tint }} aria-hidden="true">
      {site.icon ? <img src={site.icon} alt="" draggable={false} /> : site.title[0]}
    </span>
  );
}

function Bookmark({ site, onOpen }) {
  return (
    <button type="button" className={styles.mark} onClick={() => onOpen(site.id)}>
      <Badge site={site} className={styles.badge} />
      <span className={styles.tileTitle}>{site.title}</span>
    </button>
  );
}

/** (2026-12-29) A project on the start page: its site as it looks, with what
 * it is underneath. `open` (StartPage) widens it into a card. */
function Project({ site, open, eager = false, x = 0, onOpen, ...rest }) {
  const words = useRef(null);
  const [grow, setGrow] = useState(1);
  // In large text the longest blurb needs more than the poster's height: the
  // card grows into the room under it. A ratio, so the text's zoom is no matter.
  useLayoutEffect(() => {
    if (!open) return;
    const box = words.current;
    const [more, address] = [box.querySelector('[data-more]'), box.querySelector('[data-host]')];
    const poster = box.parentElement.querySelector('[data-shot]').offsetHeight;
    const need = more.offsetTop + more.offsetHeight + address.offsetHeight * 1.6;
    if (poster) setGrow(Math.max(1, Math.ceil((need / poster) * 100) / 100));
  }, [open]);
  return (
    <button type="button" style={{ '--grow': grow, '--x': `calc(var(--mm) * ${x})` }} className={styles.project} data-open={open || undefined} onClick={() => onOpen(site.id)} {...rest}>
      <span className={styles.stage}>
        <span className={styles.panel} aria-hidden="true" />
        <span className={styles.shot} data-shot="" style={{ '--tint': site.tint }} aria-hidden="true">
          {site.native ? (
            <Badge site={site} className={styles.badgeLarge} />
          ) : (
            <img
              src={`/browser/previews/${site.id}.jpg`}
              srcSet={`/browser/previews/${site.id}-400.jpg 400w, /browser/previews/${site.id}.jpg 800w`}
              sizes="(hover: none) and (pointer: coarse) 180px, 320px"
              width={800}
              height={600}
              alt=""
              loading={eager ? 'eager' : 'lazy'}
              fetchPriority={eager ? 'high' : 'low'}
              decoding="async"
              draggable={false}
            />
          )}
        </span>
        <span ref={words} className={styles.words}>
          <span className={styles.name}>
            <Badge site={site} className={styles.badge} />
            <span className={styles.tileTitle}>{site.title}</span>
          </span>
          <span className={styles.line}>{site.line}</span>
          <span className={styles.more} data-more="" aria-hidden="true">
            {site.blurb}
          </span>
          <span className={styles.host} data-host="" aria-hidden="true">
            {host(site.url)}
          </span>
        </span>
      </span>
    </button>
  );
}

function Card({ site, note, href }) {
  return (
    <div className={styles.card}>
      <Badge site={site} className={styles.badgeLarge} />
      <p className={styles.cardTitle}>{site.title}</p>
      <p className={styles.cardNote}>{note}</p>
      {href && (
        <GlassButton as="a" gold className={styles.open} href={href} target="_blank" rel="noopener noreferrer">
          Open in new tab
        </GlassButton>
      )}
    </div>
  );
}

/**
 * (0.6.26) While the pointer is over a frame, the page itself can't scroll:
 * a framed site that runs out of scroll hands the rest to the page around
 * it (scroll chaining), and its wheel events never reach this document, so
 * the scroll layer would glide the camera on to the house. The gutter stays
 * reserved so nothing shifts.
 */
function lockPage(on) {
  const s = document.documentElement.style;
  if (on) {
    s.overflow = 'hidden';
    s.scrollbarGutter = 'stable';
  } else {
    if (!isOsScrollLocked()) s.overflow = '';
    s.scrollbarGutter = '';
  }
}

/**
 * (0.6.58) Loading progress along the address field's foot, as Safari's:
 * a framed site from another origin tells us only when it starts and when
 * it's done, so the bar runs quickly, slows toward 90%, then fills and
 * fades once the site has loaded.
 */
function Progress({ loading }) {
  const [state, setState] = useState('idle');
  useEffect(() => {
    if (loading) {
      setState('start');
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setState('loading')));
      return () => cancelAnimationFrame(id);
    }
    setState(s => (s === 'idle' ? s : 'done'));
    const t = setTimeout(() => setState('idle'), 600);
    return () => clearTimeout(t);
  }, [loading]);
  return (
    <span className={styles.progress} data-state={state} aria-hidden="true">
      <span />
    </span>
  );
}

/** A live site in a frame, with a loading veil until it has loaded. */
function Frame({ site, reloads, onLoading }) {
  const [loaded, setLoaded] = useState(false);
  // Defer mounting the cross-origin iframe by two animation frames so the tap
  // and loading veil paint smoothly before the browser spins up an OOPIF.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setLoaded(false);
    setMounted(false);
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setMounted(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
    };
  }, [site.id, reloads]);
  // (0.6.58) The address field's progress bar (Progress) follows it.
  useEffect(() => {
    onLoading?.(!loaded);
  }, [loaded, onLoading]);
  useEffect(() => () => onLoading?.(false), [onLoading]);
  useEffect(() => () => lockPage(false), []);
  return (
    <div className={styles.frameBox} onPointerEnter={() => lockPage(true)} onPointerLeave={() => lockPage(false)}>
      {mounted && (
        <iframe
          key={`${site.id}-${reloads}`}
          className={styles.frame}
          src={site.url}
          title={site.title}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => setLoaded(true)}
        />
      )}
      {!loaded && (
        <div className={styles.loading} role="status">
          <Badge site={site} className={styles.badgeLarge} />
          <span className={styles.loadingText}>Loading {host(site.url)}…</span>
        </div>
      )}
    </div>
  );
}

const LANG = { TypeScript: '#3178c6', JavaScript: '#e8c33a', Python: '#3d7ab0', Kotlin: '#a97bff', Shell: '#89e051', Swift: '#f05138', HTML: '#e34c26', CSS: '#663399', Java: '#b07219', Go: '#00add8', Rust: '#dea584' };

let dateFmt = null;
const formatDate = iso => {
  dateFmt ??= new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return dateFmt.format(new Date(iso));
};

const GH_CACHE_MS = 5 * 60_000;
let ghCache = null;

/** GitHub, as a page of its own: the public repos, newest push first. */
function GitHubPage({ site, fresh = false }) {
  const cached = !fresh && ghCache && Date.now() - ghCache.at < GH_CACHE_MS ? ghCache.data : null;
  const [data, setData] = useState(cached);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (cached) return undefined;
    const ctrl = new AbortController();
    fetch('/api/github', { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => {
        ghCache = { data: d, at: Date.now() };
        setData(d);
      })
      .catch(err => {
        if (err?.name !== 'AbortError') setFailed(true);
      });
    return () => ctrl.abort();
  }, [cached]);
  if (failed) return <Card site={site} note="GitHub didn’t answer. Try again in a moment." href={site.url} />;
  return (
    <div className={styles.gh}>
      <div className={styles.ghHead}>
        <Badge site={site} className={styles.badgeLarge} />
        <div>
          <p className={styles.ghName}>{data?.login || 'GitHub'}</p>
          <p className={styles.ghMeta}>{data ? `${data.repos.length} public repositories` : 'Loading repositories…'}</p>
        </div>
        <GlassButton as="a" gold className={styles.open} href={site.url} target="_blank" rel="noopener noreferrer">
          Open on GitHub
        </GlassButton>
      </div>
      <ul className={styles.repos}>
        {data?.repos.map(r => (
          <li key={r.name} className={styles.repoItem}>
            <a className={styles.repo} href={r.url} target="_blank" rel="noopener noreferrer">
              <span className={styles.repoName}>{r.name}</span>
              {r.description && <span className={styles.repoDesc}>{r.description}</span>}
              <span className={styles.repoMeta}>
                {r.language && (
                  <span>
                    <i style={{ background: LANG[r.language] || '#9a8f80' }} aria-hidden="true" />
                    {r.language}
                  </span>
                )}
                {r.stars > 0 && <span>★ {r.stars}</span>}
                <span>Updated {formatDate(r.pushed)}</span>
              </span>
            </a>
            {r.homepage && (
              <a className={styles.live} href={r.homepage} target="_blank" rel="noopener noreferrer" aria-label={`${r.name}: live site`}>
                Live ↗
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The projects as posters, after Netflix's rows: with a mouse (or the Tab key)
 * the one pointed at widens, its poster on the left, and its words move from
 * underneath to beside it. The rest of its row narrows to make the room, so
 * none is ever covered and the pointer can go straight on to the next. Under
 * a finger, or in a window too narrow for three, they're a plain grid.
 */
const INTENT_MS = 110; // so crossing the page doesn't open every one passed
const SWITCH_MS = 50; // from one that's open to the next
const LEAVE_MS = 140; // longer than both: the row goes straight to the next, not shut first
const GAP = 4; // mm; BrowserApp.module.css, `.row`
const LEAST = 34; // mm: a poster, at rest
function StartPage({ onOpen }) {
  const ref = useRef(null);
  const ruler = useRef(null);
  const [row, setRow] = useState(null); // { n, w }: posters in a row, their width in mm
  const [open, setOpen] = useState(null);
  const timer = useRef(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el.closest('[data-duo]') || !window.matchMedia('(hover: hover)').matches || typeof ResizeObserver === 'undefined') return undefined;
    // In mm, against a box of 100: the text size zooms both alike.
    const measure = () => {
      const all = (el.clientWidth / (ruler.current.offsetWidth || 1)) * 100;
      if (!all) return; // in a tab that isn't showing
      const n = Math.min(5, Math.floor((all + GAP) / (LEAST + GAP)));
      setRow(n < 3 ? null : { n, w: Math.round(((all - GAP * (n - 1)) / n) * 100) / 100 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      clearTimeout(timer.current);
    };
  }, []);
  const widen = (id, wait) => {
    clearTimeout(timer.current);
    if (wait) timer.current = setTimeout(() => setOpen(id), wait);
    else setOpen(id);
  };
  const close = (id, wait) => {
    clearTimeout(timer.current);
    const shut = () => setOpen(o => (o === id || wait ? null : o));
    if (wait) timer.current = setTimeout(shut, wait);
    else shut();
  };
  const project = (s, x, idx = 0) => (
    <Project
      key={s.id}
      site={s}
      open={Boolean(row) && open === s.id}
      eager={idx < 4}
      x={x}
      onOpen={onOpen}
      onPointerEnter={row ? e => e.pointerType === 'mouse' && widen(s.id, open ? SWITCH_MS : INTENT_MS) : undefined}
      onPointerLeave={row ? () => close(s.id, LEAVE_MS) : undefined}
      onFocus={row ? e => e.currentTarget.matches(':focus-visible') && widen(s.id, 0) : undefined}
      onBlur={row ? () => close(s.id, 0) : undefined}
    />
  );
  let body = <div className={styles.grid}>{SITES.map((s, idx) => project(s, 0, idx))}</div>;
  if (row) {
    const { n, w } = row;
    // The open one takes two posters and the gap between; the others share the
    // rest, each cropped by `crop` at either side.
    const crop = (w - ((n - 2) * w - GAP) / (n - 1)) / 2;
    body = Array.from({ length: Math.ceil(SITES.length / n) }, (_, r) => {
      const sites = SITES.slice(r * n, (r + 1) * n);
      const at = sites.findIndex(s => s.id === open);
      // How far each slides (mm), for its visible part to stand in its new place.
      const slide = i => {
        if (at < 0) return 0;
        if (i === at) return -2 * crop * i;
        return i < at ? -crop * (2 * i + 1) : w + GAP - crop * (2 * i - 1);
      };
      return (
        <div key={r} className={styles.row} data-busy={at >= 0 || undefined} data-still={osReduceMotion() || undefined} style={{ '--w': `calc(var(--mm) * ${w})`, '--crop': `calc(var(--mm) * ${crop.toFixed(3)})` }}>
          {sites.map((s, i) => project(s, Number(slide(i).toFixed(3)), r * n + i))}
        </div>
      );
    });
  }
  return (
    <div className={styles.start}>
      <p className={styles.startTitle}>Projects</p>
      <div ref={ref}>
        <span ref={ruler} className={styles.ruler} aria-hidden="true" />
        {body}
      </div>
    </div>
  );
}

function View({ page, reloads, onOpen, onLoading }) {
  if (page.kind === 'start') return <StartPage onOpen={onOpen} />;
  if (page.kind === 'outside') {
    return <Card site={{ title: page.url ? host(page.url) : 'Not a site', tint: '#5a5248' }} note="This browser only opens Abhinav’s projects." href={page.url} />;
  }
  const site = siteOf(page);
  if (site.native === 'github') return <GitHubPage key={reloads} site={site} fresh={reloads > 0} />;
  if (!site.url) return <Card site={site} note={`${site.blurb} Coming soon.`} />;
  if (!site.frame) return <Card site={site} note={`${site.blurb} It can’t be shown in a frame here.`} href={site.url} />;
  return <Frame site={site} reloads={reloads} onLoading={onLoading} />;
}

export default memo(function BrowserApp() {
  const [tabs, setTabs] = useState(() => [newTab()]);
  const [active, setActive] = useState(() => tabs[0].id);
  const [typed, setTyped] = useState(null); // null: show the page's address
  // (0.6.28) For the menus: the sites visited (newest first, across tabs)
  // and whether the favourites bar shows.
  const [history, setHistory] = useState([]);
  const [showBar, setShowBar] = useState(true);
  // (0.6.58) Which tabs' framed sites are still loading (Progress), with a
  // stable callback per tab so the frames don't re-run their effects.
  const [loading, setLoading] = useState({});
  const loadingFns = useRef(new Map());
  const loadingFor = id => {
    let fn = loadingFns.current.get(id);
    if (!fn) {
      fn = on => setLoading(l => (!!l[id] === on ? l : { ...l, [id]: on }));
      loadingFns.current.set(id, fn);
    }
    return fn;
  };
  // The press that focuses the address selects it; Safari's mouse-up undid that.
  const fresh = useRef(false);
  const address = useRef(null);
  const tab = tabs.find(t => t.id === active) || tabs[0];
  const page = tab.stack[tab.at];
  const site = siteOf(page);

  const update = fn => setTabs(ts => ts.map(t => (t.id === tab.id ? fn(t) : t)));
  const go = next => {
    setTyped(null);
    if (next.kind === 'site') setHistory(h => [{ id: next.id, time: Date.now() }, ...h.filter(v => v.id !== next.id)].slice(0, 12));
    update(t => ({ ...t, stack: [...t.stack.slice(0, t.at + 1), next], at: t.at + 1 }));
  };
  const step = d => {
    setTyped(null);
    update(t => ({ ...t, at: Math.min(t.stack.length - 1, Math.max(0, t.at + d)) }));
  };
  const open = id => go({ kind: 'site', id });
  const addTab = () => {
    if (tabs.length >= MAX_TABS) return;
    const t = newTab();
    setTabs(ts => [...ts, t]);
    setActive(t.id);
    setTyped(null);
  };
  const closeTab = id => {
    setTyped(null);
    if (tabs.length === 1) {
      const t = newTab();
      setTabs([t]);
      setActive(t.id);
      return;
    }
    const i = tabs.findIndex(t => t.id === id);
    const rest = tabs.filter(t => t.id !== id);
    setTabs(rest);
    if (id === tab.id) setActive(rest[Math.min(i, rest.length - 1)].id);
  };

  const switchBy = d => {
    const i = tabs.findIndex(t => t.id === tab.id);
    setActive(tabs[(i + d + tabs.length) % tabs.length].id);
    setTyped(null);
  };
  const openInNewTab = page => {
    if (tabs.length >= MAX_TABS) return go(page);
    const t = newTab(page);
    if (page.kind === 'site') setHistory(h => [{ id: page.id, time: Date.now() }, ...h.filter(v => v.id !== page.id)].slice(0, 12));
    setTabs(ts => [...ts, t]);
    setActive(t.id);
    setTyped(null);
  };

  // (0.6.28) What the menu bar's File, Edit, View, History, Bookmarks and
  // Window menus read and run (appControls).
  useEffect(() => {
    setControls('browser', {
      site,
      page: { title: titleOf(page), url: site?.url || (page.kind === 'outside' ? page.url : '') },
      canBack: tab.at > 0,
      canForward: tab.at < tab.stack.length - 1,
      tabs: tabs.map(t => ({ id: t.id, title: titleOf(t.stack[t.at]), on: t.id === tab.id })),
      full: tabs.length >= MAX_TABS,
      history: history.map(v => ({ ...v, title: SITES.find(s => s.id === v.id)?.title || v.id })),
      showBar,
      newTab: addTab,
      openInNewTab: id => openInNewTab({ kind: 'site', id }),
      closeTab: () => closeTab(tab.id),
      focusAddress: () => {
        address.current?.focus();
        address.current?.select();
      },
      back: () => step(-1),
      forward: () => step(1),
      home: () => page.kind !== 'start' && go(START),
      reload: () => update(t => ({ ...t, reloads: t.reloads + 1 })),
      open,
      toggleBar: () => setShowBar(v => !v),
      clearHistory: () => setHistory([]),
      selectTab: id => {
        setActive(id);
        setTyped(null);
      },
      nextTab: () => switchBy(1),
      prevTab: () => switchBy(-1),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs, active, history, showBar]);
  useEffect(() => () => setControls('browser', null), []);

  return (
    <div className={styles.browser}>
      {/* Safari's compact layout: one row, the tabs in the toolbar, and the
          active tab is the address field (its site's icon and reload inside). */}
      <div className={styles.toolbar}>
        <GlassButton as="div" even className={styles.navs}>
          <button type="button" className={styles.nav} aria-label="Back" disabled={tab.at === 0} onClick={() => step(-1)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" /></svg>
          </button>
          <button type="button" className={styles.nav} aria-label="Forward" disabled={tab.at === tab.stack.length - 1} onClick={() => step(1)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
          </button>
        </GlassButton>
        <div className={styles.tabs} role="tablist" aria-label="Tabs">
          {tabs.map(t => {
            const p = t.stack[t.at];
            const s = siteOf(p);
            const on = t.id === tab.id;
            if (on) {
              return (
                <div key={t.id} className={styles.tab} data-on role="tab" aria-selected="true" aria-label={titleOf(p)}>
                  <GlassButton
                    as="form"
                    even
                    className={styles.address}
                    data-search={(!s && page.kind === 'start') || undefined}
                    role="search"
                    onSubmit={e => {
                      e.preventDefault();
                      go(pageFor(typed ?? ''));
                      e.currentTarget.querySelector('input')?.blur();
                    }}
                  >
                    {s && typed == null && <Badge site={s} className={styles.addressIcon} />}
                    {(typed != null || page.kind === 'start') && <Magnifier className={styles.lens} />}
                    <input
                      ref={address}
                      aria-label="Address"
                      value={typed ?? addressOf(page)}
                      placeholder="Search projects"
                      spellCheck={false}
                      autoComplete="off"
                      autoCapitalize="off"
                      autoCorrect="off"
                      enterKeyHint="go"
                      onFocus={e => {
                        setTyped(addressOf(page));
                        e.currentTarget.select();
                        fresh.current = true;
                      }}
                      onMouseUp={e => {
                        if (fresh.current) e.preventDefault();
                        fresh.current = false;
                      }}
                      onBlur={() => setTyped(null)}
                      onChange={e => setTyped(e.target.value)}
                    />
                    <Progress loading={!!loading[t.id]} />
                    <button type="button" className={styles.reload} aria-label="Reload" hidden={page.kind === 'start'} disabled={!site?.url} onClick={() => update(t => ({ ...t, reloads: t.reloads + 1 }))}>
                      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v2.8h-2.8" /></svg>
                    </button>
                  </GlassButton>
                  {tabs.length > 1 && (
                    <button type="button" className={`${styles.tabClose} ${styles.activeClose}`} aria-label={`Close ${titleOf(p)}`} onClick={() => closeTab(t.id)}>
                      <svg viewBox="0 0 10 10" aria-hidden="true"><path d="m2.5 2.5 5 5m0-5-5 5" /></svg>
                    </button>
                  )}
                </div>
              );
            }
            return (
              <div key={t.id} className={styles.tab}>
                <button type="button" className={styles.tabClose} aria-label={`Close ${titleOf(p)}`} onClick={() => closeTab(t.id)}>
                  <svg viewBox="0 0 10 10" aria-hidden="true"><path d="m2.5 2.5 5 5m0-5-5 5" /></svg>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  className={styles.tabMain}
                  onClick={() => {
                    setActive(t.id);
                    setTyped(null);
                  }}
                >
                  {s && <Badge site={s} className={styles.tabIcon} />}
                  <span className={styles.tabTitle}>{titleOf(p)}</span>
                </button>
              </div>
            );
          })}
        </div>
        <GlassButton as="div" even className={styles.navs}>
          <button type="button" className={styles.nav} aria-label="Start page" onClick={() => page.kind !== 'start' && go(START)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 7.5 8 3l5.5 4.5M4 6.5V13h8V6.5" /></svg>
          </button>
          <button type="button" className={styles.nav} aria-label="New tab" disabled={tabs.length >= MAX_TABS} onClick={addTab}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
          </button>
        </GlassButton>
      </div>
      {showBar && (
        <nav className={styles.bookmarks} aria-label="Bookmarks">
          {SITES.map(s => (
            <Bookmark key={s.id} site={s} onOpen={open} />
          ))}
        </nav>
      )}
      {tabs.map(t => (
        <div key={t.id} className={styles.view} hidden={t.id !== tab.id} data-owns-scroll>
          <View page={t.stack[t.at]} reloads={t.reloads} onOpen={open} onLoading={loadingFor(t.id)} />
        </div>
      ))}
    </div>
  );
});
