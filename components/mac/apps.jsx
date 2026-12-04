/**
 * (0.6.1) The OS's apps: their names, menus, default window sizes and dock
 * icons. Each app's own content lands in later 0.6.x releases; until then a
 * window shows a placeholder (`AppPlaceholder` in Window.jsx).
 *
 * The icons are the site's own set (no Apple artwork): a rounded tile with
 * a gold-on-obsidian or obsidian-on-gold glyph, drawn in SVG. The tile's
 * corner is 18 of 64: the OS's one radius (the screen's 6.6 mm) would
 * make a 10 mm tile a circle.
 */

const G = 'currentColor';

const glyphs = {
  finder: (
    <>
      <rect x="14" y="18" width="36" height="28" rx="4" fill="none" stroke={G} strokeWidth="3" />
      <path d="M14 26h36" stroke={G} strokeWidth="3" />
      <path d="M20 18v-3h10l3 3" fill="none" stroke={G} strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
  about: (
    <>
      <circle cx="32" cy="25" r="8" fill="none" stroke={G} strokeWidth="3" />
      <path d="M17 48c2-8 8-12 15-12s13 4 15 12" fill="none" stroke={G} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  mail: (
    <>
      <rect x="13" y="19" width="38" height="26" rx="4" fill="none" stroke={G} strokeWidth="3" />
      <path d="M14 21l18 14 18-14" fill="none" stroke={G} strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
  notes: (
    <>
      <rect x="17" y="13" width="30" height="38" rx="4" fill="none" stroke={G} strokeWidth="3" />
      <path d="M23 24h18M23 31h18M23 38h11" stroke={G} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  terminal: (
    <>
      <path d="M18 23l9 9-9 9" fill="none" stroke={G} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M31 42h15" stroke={G} strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  browser: (
    <>
      <circle cx="32" cy="32" r="17" fill="none" stroke={G} strokeWidth="3" />
      <path d="M15 32h34M32 15c-6 5-8 11-8 17s2 12 8 17c6-5 8-11 8-17s-2-12-8-17z" fill="none" stroke={G} strokeWidth="2.5" />
    </>
  ),
  photos: (
    <>
      <rect x="13" y="17" width="38" height="30" rx="4" fill="none" stroke={G} strokeWidth="3" />
      <path d="M15 44l11-12 8 8 6-6 10 10" fill="none" stroke={G} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="41" cy="26" r="3.5" fill={G} />
    </>
  ),
  settings: (
    <>
      <circle cx="32" cy="32" r="7" fill="none" stroke={G} strokeWidth="3" />
      <path
        d="M32 13v6M32 45v6M13 32h6M45 32h6M18.6 18.6l4.2 4.2M41.2 41.2l4.2 4.2M18.6 45.4l4.2-4.2M41.2 22.8l4.2-4.2"
        stroke={G}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
  trash: (
    <>
      <path d="M20 22h24l-2.5 26a3 3 0 0 1-3 2.7h-13a3 3 0 0 1-3-2.7z" fill="none" stroke={G} strokeWidth="3" strokeLinejoin="round" />
      <path d="M16 22h32M27 22v-4h10v4M28 29v15M36 29v15" stroke={G} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
};

/** Menus every app shares after its own name menu. */
const COMMON = ['File', 'Edit', 'View', 'Window', 'Help'];

export const APPS = {
  finder: { name: 'Finder', title: 'Projects', size: { w: 760, h: 480 }, menus: ['File', 'Edit', 'View', 'Go', 'Window', 'Help'], tone: 'gold', note: 'Every project as a folder: a readme, screenshots and links.' },
  about: { name: 'About', title: 'About me', size: { w: 640, h: 520 }, menus: COMMON, tone: 'dark', note: 'The résumé as a document, with a download.' },
  mail: { name: 'Mail', title: 'New message', size: { w: 600, h: 460 }, menus: ['File', 'Edit', 'View', 'Message', 'Window', 'Help'], tone: 'gold', note: 'A message that really sends.' },
  notes: { name: 'Notes', title: 'Dev log', size: { w: 640, h: 460 }, menus: COMMON, tone: 'dark', note: "The dev log: the site's own changelog." },
  terminal: { name: 'Terminal', title: 'abg — zsh', size: { w: 620, h: 380 }, menus: ['Shell', 'Edit', 'View', 'Window', 'Help'], tone: 'dark', note: 'Real commands, and most of the easter eggs.' },
  browser: { name: 'Browser', title: 'Browser', size: { w: 820, h: 540 }, menus: ['File', 'Edit', 'View', 'History', 'Bookmarks', 'Window', 'Help'], tone: 'gold', note: 'Live previews of the deployed projects.' },
  photos: { name: 'Photos', title: 'Photos', size: { w: 760, h: 500 }, menus: COMMON, tone: 'dark', note: 'The scene you flew through, as renders.' },
  settings: { name: 'Settings', title: 'Settings', size: { w: 660, h: 480 }, menus: ['Edit', 'View', 'Window', 'Help'], tone: 'gold', note: 'Wallpaper, theme, motion, and this machine.' },
};

/** The dock's order; Trash sits on its own past the divider. */
export const DOCK = ['finder', 'about', 'mail', 'notes', 'terminal', 'browser', 'photos', 'settings'];

/** The menus shown with no window in front: the desktop's (Finder's). */
export const DESKTOP_MENUS = APPS.finder.menus;

export function AppIcon({ app, className }) {
  const tone = APPS[app]?.tone ?? 'dark';
  return (
    <svg viewBox="0 0 64 64" className={className} data-tone={tone} aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="60" height="60" rx="18" className="tile" />
      <rect x="2.5" y="2.5" width="59" height="59" rx="17.5" className="rim" />
      <g className="glyph">{glyphs[app]}</g>
    </svg>
  );
}
