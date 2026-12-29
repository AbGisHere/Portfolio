import { memo, useId } from 'react';

/**
 * (0.6.1) The OS's apps: their names, menus, default window sizes and dock
 * icons. Each app's own content lands in later 0.6.x releases; until then a
 * window shows a placeholder (`AppPlaceholder` in Window.jsx).
 *
 * The icons are the site's own original set (no Apple artwork): dimensional
 * layered SVGs on a continuous squircle silhouette (Luminous Glass tiles for
 * Finder, About, Mail, Notes, Browser and Photos; machined aluminum/titanium
 * for Terminal and Settings; a smoked-obsidian & champagne-gold fluted bin
 * for Trash). Shadows are layered geometry rather than SVG `<filter>` passes,
 * keeping 120 fps dock magnification free of offscreen filter rasterization.
 */

// Continuous squircle in a 64×64 viewBox (symmetric C1 corners matching an
// n=4.6 superellipse inside [2, 62]).
function squirclePath(inset = 0) {
  const a = 2 + inset;
  const s = (60 - inset * 2) / 60;
  const p = (x, y) => `${+(a + (x - 2) * s).toFixed(2)} ${+(a + (y - 2) * s).toFixed(2)}`;
  return [
    `M ${p(22, 2)}`,
    `L ${p(42, 2)}`,
    `C ${p(50, 2)}, ${p(54.6, 3.0)}, ${p(57.8, 6.2)}`,
    `C ${p(61.0, 9.4)}, ${p(62, 14)}, ${p(62, 22)}`,
    `L ${p(62, 42)}`,
    `C ${p(62, 50)}, ${p(61.0, 54.6)}, ${p(57.8, 57.8)}`,
    `C ${p(54.6, 61.0)}, ${p(50, 62)}, ${p(42, 62)}`,
    `L ${p(22, 62)}`,
    `C ${p(14, 62)}, ${p(9.4, 61.0)}, ${p(6.2, 57.8)}`,
    `C ${p(3.0, 54.6)}, ${p(2, 50)}, ${p(2, 42)}`,
    `L ${p(2, 22)}`,
    `C ${p(2, 14)}, ${p(3.0, 9.4)}, ${p(6.2, 6.2)}`,
    `C ${p(9.4, 3.0)}, ${p(14, 2)}, ${p(22, 2)}`,
    'Z',
  ].join(' ');
}

function gearPath(cx, cy, rOuter, rRoot, teeth = 10, toothDuty = 0.36) {
  const step = (Math.PI * 2) / teeth;
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a0 = -Math.PI / 2 + i * step;
    const halfTip = step * (toothDuty * 0.42);
    const a1 = a0 - halfTip * 1.45;
    const a2 = a0 - halfTip;
    const a3 = a0 + halfTip;
    const a4 = a0 + halfTip * 1.45;
    const aMid = a0 + step * 0.5;
    pts.push([cx + rRoot * Math.cos(a1), cy + rRoot * Math.sin(a1)]);
    pts.push([cx + rOuter * Math.cos(a2), cy + rOuter * Math.sin(a2)]);
    pts.push([cx + rOuter * Math.cos(a3), cy + rOuter * Math.sin(a3)]);
    pts.push([cx + rRoot * Math.cos(a4), cy + rRoot * Math.sin(a4)]);
    pts.push([cx + rRoot * Math.cos(aMid), cy + rRoot * Math.sin(aMid)]);
  }
  return `M ${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L ')} Z`;
}

const SQ = squirclePath(0);
const SQ_RIM = squirclePath(0.65);
const GEAR_MAIN = gearPath(32, 32, 20.8, 16.0, 10, 0.36);

const COMPASS_TICKS = Array.from({ length: 24 }, (_, i) => {
  const major = i % 6 === 0;
  const mid = !major && i % 3 === 0;
  const len = major ? 3.2 : mid ? 2.45 : 1.7;
  const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
  const r = 19.6;
  return {
    x1: +(32 + r * Math.cos(a)).toFixed(2),
    y1: +(32 + r * Math.sin(a)).toFixed(2),
    x2: +(32 + (r - len) * Math.cos(a)).toFixed(2),
    y2: +(32 + (r - len) * Math.sin(a)).toFixed(2),
    w: major ? 1.5 : 0.9,
    o: major ? 0.94 : 0.48,
  };
});

/** Shared squircle tile shell with top-down lighting, gloss and inner rim. */
function Tile({ id, top, mid, bot, rim = 'rgba(255,255,255,0.65)', sheen = 0.36, glossy = true, defs, children }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={top} />
          {mid && <stop offset="52%" stopColor={mid} />}
          <stop offset="100%" stopColor={bot} />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={rim} />
          <stop offset="45%" stopColor="rgba(255,255,255,0.06)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.32)" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="50%" cy="0%" r="75%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={sheen} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <path d={SQ} />
        </clipPath>
        {defs}
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <path d={SQ} fill={`url(#${id}-bg)`} />
        <path d={SQ} fill={`url(#${id}-glow)`} />
        {glossy && <ellipse cx="32" cy="8" rx="34" ry="18" fill="rgba(255,255,255,0.14)" />}
        {children}
      </g>
      <path d={SQ_RIM} fill="none" stroke={`url(#${id}-rim)`} strokeWidth="1.25" />
    </>
  );
}

const FOLDER_BACK = 'M13 21.5c0-2.5 2-4.5 4.5-4.5h9.2c1.6 0 3 .8 3.9 2.1l1.4 1.9h14.5c2.5 0 4.5 2 4.5 4.5v17c0 2.8-2.2 5-5 5H18c-2.8 0-5-2.2-5-5v-21z';
const FOLDER_FRONT = 'M12 27.5c0-2.2 1.8-4 4-4h32c2.2 0 4 1.8 4 4v15.5c0 3-2.4 5.5-5.5 5.5h-29C14.4 48.5 12 46 12 43V27.5z';

const icons = {
  finder(id) {
    return (
      <Tile
        id={id}
        top="#52d5ff"
        mid="#1b9bf0"
        bot="#0a4cc4"
        defs={
          <>
            <linearGradient id={`${id}-g1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#c2e9ff" stopOpacity="0.34" />
            </linearGradient>
            <linearGradient id={`${id}-g2`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#d4f0ff" stopOpacity="0.62" />
            </linearGradient>
          </>
        }
      >
        <circle cx="48" cy="48" r="22" fill="#70f0ff" opacity="0.25" />
        <path d={FOLDER_FRONT} fill="rgba(5,32,96,0.16)" transform="translate(0 3)" />
        <path d={FOLDER_FRONT} fill="rgba(5,32,96,0.14)" transform="translate(0 1.4)" />
        <path d={FOLDER_BACK} fill={`url(#${id}-g1)`} stroke="rgba(255,255,255,0.65)" strokeWidth="0.9" />
        <path d={FOLDER_FRONT} fill={`url(#${id}-g2)`} stroke="rgba(255,255,255,0.85)" strokeWidth="1" />
        <path d="M17 26.5h30" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />
      </Tile>
    );
  },

  about(id) {
    return (
      <Tile
        id={id}
        top="#b07cff"
        mid="#7043eb"
        bot="#3b1c9e"
        defs={
          <>
            <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#e5d9ff" stopOpacity="0.58" />
            </linearGradient>
            <clipPath id={`${id}-med`}>
              <circle cx="32" cy="27.5" r="8.6" />
            </clipPath>
          </>
        }
      >
        <circle cx="18" cy="48" r="22" fill="#f08cff" opacity="0.28" />
        <rect x="14.5" y="16" width="35" height="38" rx="7" fill="rgba(24,8,70,0.18)" />
        <rect x="14.5" y="14.4" width="35" height="38" rx="7" fill="rgba(24,8,70,0.14)" />
        <rect x="14.5" y="13" width="35" height="38" rx="7" fill={`url(#${id}-g)`} stroke="rgba(255,255,255,0.85)" strokeWidth="1" />
        <circle cx="32" cy="27.5" r="8.6" fill="rgba(107,62,224,0.16)" />
        <g clipPath={`url(#${id}-med)`}>
          <circle cx="32" cy="24.9" r="3.4" fill="#6336d6" opacity="0.9" />
          <ellipse cx="32" cy="35.0" rx="7.6" ry="5.6" fill="#6336d6" opacity="0.9" />
        </g>
        <rect x="21" y="40.2" width="22" height="2.4" rx="1.2" fill="#5e32cc" opacity="0.58" />
        <rect x="25" y="44.4" width="14" height="2" rx="1" fill="#5e32cc" opacity="0.32" />
      </Tile>
    );
  },

  mail(id) {
    return (
      <Tile
        id={id}
        top="#64b8ff"
        mid="#2a72f0"
        bot="#163ba8"
        defs={
          <>
            <linearGradient id={`${id}-g1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#cfe5ff" stopOpacity="0.52" />
            </linearGradient>
            <linearGradient id={`${id}-g2`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#e4f1ff" stopOpacity="0.78" />
            </linearGradient>
          </>
        }
      >
        <circle cx="50" cy="48" r="22" fill="#70d6ff" opacity="0.28" />
        <rect x="11" y="21" width="42" height="28" rx="5" fill="rgba(10,32,102,0.18)" />
        <rect x="11" y="19.4" width="42" height="28" rx="5" fill="rgba(10,32,102,0.14)" />
        <rect x="11" y="18" width="42" height="28" rx="5" fill={`url(#${id}-g1)`} stroke="rgba(255,255,255,0.85)" strokeWidth="1" />
        <path d="M12.2 20 L32 36 L51.8 20" fill="none" stroke="rgba(16,66,148,0.15)" strokeWidth="2.2" strokeLinejoin="round" />
        <path
          d="M14.2 18 H49.8 C51 18 52 18.6 52.4 19.5 L33.6 34.4 C32.7 35.1 31.3 35.1 30.4 34.4 L11.6 19.5 C12 18.6 13 18 14.2 18 Z"
          fill={`url(#${id}-g2)`}
        />
      </Tile>
    );
  },

  notes(id) {
    return (
      <Tile
        id={id}
        top="#ffd666"
        mid="#f2a422"
        bot="#cc6e0e"
        sheen={0.38}
        defs={
          <>
            <linearGradient id={`${id}-sheet`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#fff1d6" stopOpacity="0.72" />
            </linearGradient>
            <clipPath id={`${id}-card`}>
              <rect x="12" y="12" width="40" height="40" rx="7" />
            </clipPath>
          </>
        }
      >
        <rect x="12" y="15" width="40" height="40" rx="7" fill="rgba(110,48,0,0.18)" />
        <rect x="12" y="13.4" width="40" height="40" rx="7" fill="rgba(110,48,0,0.14)" />
        <g clipPath={`url(#${id}-card)`}>
          <rect x="12" y="12" width="40" height="40" fill={`url(#${id}-sheet)`} />
          <rect x="12" y="12" width="40" height="10" fill="#e89412" opacity="0.9" />
          <rect x="18" y="27.5" width="24" height="2.6" rx="1.3" fill="#7a4406" opacity="0.76" />
          <rect x="18" y="34" width="28" height="2.2" rx="1.1" fill="#7a4406" opacity="0.44" />
          <rect x="18" y="40.5" width="20" height="2.2" rx="1.1" fill="#7a4406" opacity="0.44" />
        </g>
        <rect x="12" y="12" width="40" height="40" rx="7" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1" />
      </Tile>
    );
  },

  terminal(id) {
    return (
      <Tile
        id={id}
        top="#e4e7ec"
        mid="#b7bec9"
        bot="#838b98"
        rim="rgba(255,255,255,0.48)"
        sheen={0.35}
        glossy={false}
        defs={
          <>
            <linearGradient id={`${id}-scr`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e232c" />
              <stop offset="100%" stopColor="#0d1016" />
            </linearGradient>
            <linearGradient id={`${id}-glare`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.14" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </>
        }
      >
        <rect x="6.5" y="6.5" width="51" height="51" rx="10.5" fill={`url(#${id}-scr)`} stroke="rgba(0,0,0,0.45)" strokeWidth="1" />
        <path d="M17 7.2 H47 C52.5 7.2 56.8 11.5 56.8 17 V28 L7.2 44 V17 C7.2 11.5 11.5 7.2 17 7.2 Z" fill={`url(#${id}-glare)`} />
        <circle cx="13.5" cy="13" r="1.4" fill="#ff5f57" opacity="0.85" />
        <circle cx="18" cy="13" r="1.4" fill="#febc2e" opacity="0.85" />
        <circle cx="22.5" cy="13" r="1.4" fill="#28c840" opacity="0.85" />
        <path d="M15.5 25.8 L24.5 33.3 L15.5 40.8" fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15.5 24.5 L24.5 32 L15.5 39.5" fill="none" stroke="#5cf2a7" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="29" y="38.2" width="13.5" height="3.6" rx="1.6" fill="rgba(0,0,0,0.45)" />
        <rect x="29" y="37" width="13.5" height="3.6" rx="1.6" fill="#f2f6ff" />
      </Tile>
    );
  },

  browser(id) {
    return (
      <Tile
        id={id}
        top="#3ae0c4"
        mid="#0e968f"
        bot="#074966"
        rim="rgba(255,255,255,0.68)"
        sheen={0.32}
        defs={
          <radialGradient id={`${id}-dial`} cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#179490" />
            <stop offset="100%" stopColor="#073d57" />
          </radialGradient>
        }
      >
        <circle cx="32" cy="32" r="22" fill={`url(#${id}-dial)`} stroke="rgba(255,255,255,0.8)" strokeWidth="1.3" />
        {COMPASS_TICKS.map((t, i) => (
          <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="#ffffff" strokeWidth={t.w} strokeLinecap="round" opacity={t.o} />
        ))}
        {/* Soft cast shadow under compass needle */}
        <g transform="translate(0 1.8) rotate(42 32 32)" opacity="0.28">
          <polygon points="32,12 36.2,32 32,52 27.8,32" fill="#001a28" />
        </g>
        <g transform="rotate(42 32 32)">
          <polygon points="32,12 36.2,32 32,32" fill="#ff6b57" />
          <polygon points="32,12 27.8,32 32,32" fill="#e03b2f" />
          <polygon points="32,52 36.2,32 32,32" fill="#ffffff" />
          <polygon points="32,52 27.8,32 32,32" fill="#d4eef5" />
          <circle cx="32" cy="32" r="2.3" fill="#ffffff" />
        </g>
      </Tile>
    );
  },

  photos(id) {
    return (
      <Tile
        id={id}
        top="#ff9e7d"
        mid="#c7689e"
        bot="#4f469e"
        rim="rgba(255,255,255,0.68)"
        defs={
          <clipPath id={`${id}-frame`}>
            <rect x="8" y="8" width="48" height="48" rx="10.5" />
          </clipPath>
        }
      >
        <g clipPath={`url(#${id}-frame)`}>
          <circle cx="41" cy="23" r="5" fill="#fff9e6" />
          <circle cx="41" cy="23" r="11" fill="#ffe0a6" opacity="0.32" />
          <path d="M5 42 L19 29 L31 37 L44 27 L59 40 V59 H5 Z" fill="rgba(255,255,255,0.34)" />
          <path d="M5 49 L21 35 L35 44 L48 35 L59 46 V59 H5 Z" fill="rgba(55,30,90,0.48)" />
          <path d="M5 55 L17 44 L29 50 L44 41 L59 53 V59 H5 Z" fill="rgba(28,16,58,0.72)" />
        </g>
        <rect x="8" y="8" width="48" height="48" rx="10.5" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1.2" />
      </Tile>
    );
  },

  settings(id) {
    return (
      <Tile
        id={id}
        top="#d8dee6"
        mid="#aeb6c2"
        bot="#7e8694"
        rim="rgba(255,255,255,0.48)"
        sheen={0.35}
        glossy={false}
        defs={
          <>
            <radialGradient id={`${id}-well`} cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#3a3f4a" />
              <stop offset="100%" stopColor="#1b1e24" />
            </radialGradient>
            <linearGradient id={`${id}-gear`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#d2d8e2" />
              <stop offset="100%" stopColor="#8b94a3" />
            </linearGradient>
          </>
        }
      >
        <circle cx="32" cy="32" r="23" fill={`url(#${id}-well)`} stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
        <path d={GEAR_MAIN} fill="rgba(0,0,0,0.36)" transform="translate(0 1.8)" />
        <path d={GEAR_MAIN} fill={`url(#${id}-gear)`} />
        <circle cx="32" cy="32" r="11.2" fill="#2c313b" />
        <circle cx="32" cy="32" r="8.2" fill={`url(#${id}-gear)`} />
        <circle cx="32" cy="32" r="4.2" fill="#22262f" />
      </Tile>
    );
  },

  trash(id) {
    return (
      <>
        <defs>
          <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2c2824" />
            <stop offset="30%" stopColor="#595046" />
            <stop offset="56%" stopColor="#38322c" />
            <stop offset="82%" stopColor="#61574b" />
            <stop offset="100%" stopColor="#211d1a" />
          </linearGradient>
          <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#b88a3e" />
            <stop offset="50%" stopColor="#f7dfa4" />
            <stop offset="100%" stopColor="#9e7229" />
          </linearGradient>
        </defs>
        <path d="M13 13 L18.5 53.5 C19.1 56.6 25 58.8 32 58.8 C39 58.8 44.9 56.6 45.5 53.5 L51 13 Z" fill={`url(#${id}-body)`} />
        <ellipse cx="32" cy="13" rx="19" ry="5.2" fill="#171411" />
        <ellipse cx="32" cy="13" rx="19" ry="5.2" fill="none" stroke={`url(#${id}-rim)`} strokeWidth="1.8" />
        <path
          d="M19.5 18 L22.5 55 M25.5 18.8 L27.2 56.5 M32 19 L32 57 M38.5 18.8 L36.8 56.5 M44.5 18 L41.5 55"
          stroke="rgba(0,0,0,0.45)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M20.7 18 L23.7 55 M26.7 18.8 L28.4 56.5 M33.2 19 L33.2 57 M39.7 18.8 L38.0 56.5"
          stroke="rgba(245,216,155,0.28)"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      </>
    );
  },
};

/** Menus every app shares after its own name menu. */
const COMMON = ['File', 'Edit', 'View', 'Window', 'Help'];

export const APPS = {
  finder: { name: 'Finder', title: 'Projects', size: { w: 760, h: 480 }, menus: ['File', 'Edit', 'View', 'Go', 'Window', 'Help'], note: 'Every project, file and app in one place.' },
  about: { name: 'About', title: 'About me', size: { w: 740, h: 580 }, menus: ['File', 'Edit', 'View', 'Go', 'Window', 'Help'], note: 'The résumé as a document, with a download.' },
  mail: { name: 'Mail', title: 'New message', size: { w: 600, h: 460 }, menus: ['File', 'Edit', 'View', 'Message', 'Window', 'Help'], note: 'A message that really sends.' },
  notes: { name: 'Notes', title: 'Notes', size: { w: 740, h: 520 }, menus: ['File', 'Edit', 'View', 'Go', 'Window', 'Help'], note: 'The dev log: how this site was built. And room for your own.' },
  terminal: { name: 'Terminal', title: 'abg — zsh', size: { w: 620, h: 380 }, menus: ['Shell', 'Edit', 'View', 'Window', 'Help'], note: 'Real commands, and most of the easter eggs.' },
  browser: { name: 'Browser', title: 'Browser', size: { w: 820, h: 540, max: true }, menus: ['File', 'Edit', 'View', 'History', 'Bookmarks', 'Window', 'Help'], note: 'Live previews of the deployed projects.' },
  photos: { name: 'Photos', title: 'Photos', size: { w: 760, h: 500 }, menus: COMMON, note: 'The scene you flew through, as renders.' },
  settings: { name: 'Settings', title: 'Settings', size: { w: 660, h: 480 }, menus: ['Edit', 'View', 'Window', 'Help'], note: 'Wallpaper, theme, motion, and this machine.' },
};

/** The dock's order; Trash sits on its own past the divider. */
export const DOCK = ['finder', 'about', 'mail', 'notes', 'terminal', 'browser', 'photos', 'settings'];

/** The menus shown with no window in front: the desktop's (Finder's). */
export const DESKTOP_MENUS = APPS.finder.menus;

export const AppIcon = memo(function AppIcon({ app, className }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const render = icons[app];
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      {render ? render(`${app}-${uid}`) : null}
    </svg>
  );
});
