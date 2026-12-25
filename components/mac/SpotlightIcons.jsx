import { AppIcon } from './apps';
import styles from './Spotlight.module.css';

/** Spotlight's icons: an app's own, a site's favicon, or a glyph. */
const GLYPHS = {
  search: <><circle cx="8.8" cy="8.8" r="5.3" /><path d="M12.8 12.8l4 4" /></>,
  ask: <><path d="M4 5.5h12v8H9.5L6 16.5v-3H4z" /><path d="M7 9.5h6" /></>,
  apps: <><rect x="3.2" y="3.2" width="5.6" height="5.6" rx="1.6" /><rect x="11.2" y="3.2" width="5.6" height="5.6" rx="1.6" /><rect x="3.2" y="11.2" width="5.6" height="5.6" rx="1.6" /><rect x="11.2" y="11.2" width="5.6" height="5.6" rx="1.6" /></>,
  files: <path d="M2.8 6.2c0-1 .8-1.7 1.7-1.7h3.3l1.7 1.8h6c1 0 1.7.8 1.7 1.7v6c0 1-.8 1.7-1.7 1.7h-11c-1 0-1.7-.8-1.7-1.7zM2.8 8.6h14.4" />,
  actions: <><path d="M10 2.8l6.4 3.7L10 10.2 3.6 6.5z" /><path d="M5.4 9L3.6 10l6.4 3.7 6.4-3.7-1.8-1M5.4 12.5l-1.8 1 6.4 3.7 6.4-3.7-1.8-1" /></>,
  clips: <><path d="M7.4 5.8V4.4c0-.8.6-1.4 1.4-1.4h4.4L17 6.6v6.2c0 .8-.6 1.4-1.4 1.4h-2" /><rect x="3.4" y="5.8" width="9.6" height="11.2" rx="1.4" /></>,
  folder: <path d="M2.8 6.2c0-1 .8-1.7 1.7-1.7h3.3l1.7 1.8h6c1 0 1.7.8 1.7 1.7v6c0 1-.8 1.7-1.7 1.7h-11c-1 0-1.7-.8-1.7-1.7z" />,
  doc: <><path d="M5 3h6.4L15 6.6V17H5z" /><path d="M7.4 9.4h5.2M7.4 12h5.2" /></>,
  lock: <><rect x="4.6" y="9" width="10.8" height="7.6" rx="2" /><path d="M6.8 9V6.8a3.2 3.2 0 0 1 6.4 0V9" /></>,
  math: <><rect x="4.4" y="3" width="11.2" height="14" rx="2" /><path d="M7.4 8.4h5.2M7.4 11.6h5.2" /></>,
  dark: <><circle cx="10" cy="10" r="6.5" /><path d="M10 3.5a6.5 6.5 0 0 1 0 13z" data-fill /></>,
  focus: <path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z" />,
  wifi: <><path d="M2.5 7.5a11 11 0 0 1 15 0M5 10.2a7.4 7.4 0 0 1 10 0M7.5 12.9a3.8 3.8 0 0 1 5 0" /><circle cx="10" cy="15.6" r="1.2" data-fill /></>,
  bluetooth: <path d="M6 6.5l8 7-4 3.5V3l4 3.5-8 7" />,
  motion: <><circle cx="10" cy="10" r="6.5" /><path d="M8.2 7v6M11.8 7v6" /></>,
  copy: <><rect x="6.8" y="6.8" width="9.6" height="9.6" rx="2" /><path d="M13.2 4.4c-.3-.5-.8-.8-1.4-.8H5.4c-1 0-1.8.8-1.8 1.8v6.4c0 .6.3 1.1.8 1.4" /></>,
  download: <path d="M10 3.4v8.8M6.4 8.8l3.6 3.6 3.6-3.6M4 16.4h12" />,
  out: <path d="M7 13L15.6 4.4M9.4 4.4h6.2v6.2M8 5H5.4C4.6 5 4 5.6 4 6.4v8.2c0 .8.6 1.4 1.4 1.4h8.2c.8 0 1.4-.6 1.4-1.4V12" />,
  close: <><circle cx="10" cy="10" r="6.8" /><path d="M7.8 7.8l4.4 4.4M12.2 7.8l-4.4 4.4" /></>,
  text: <path d="M4 5.4h12M4 8.6h12M4 11.8h12M4 15h7" />,
};

export function SpotIcon({ icon, className = '' }) {
  if (icon.app) return <AppIcon app={icon.app} className={className} />;
  if (icon.img) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={icon.img} alt="" className={`${styles.favicon} ${className}`} draggable={false} />;
  }
  return (
    <svg viewBox="0 0 20 20" className={`${styles.glyph} ${className}`} aria-hidden="true">
      {GLYPHS[icon.glyph]}
    </svg>
  );
}
