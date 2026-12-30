import { deviceProfile } from '../gradient/gl/deviceProfile';

/**
 * What Settings says about the visitor's own device and what this site keeps
 * on it. All of it is read in the page, only to show it there.
 */

/** "ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)" → "Apple M4". */
export function gpuName(raw) {
  if (!raw) return null;
  const angle = /^ANGLE \([^,]+, (?:ANGLE \w+ Renderer: )?([^,]+)/.exec(raw);
  const name = (angle ? angle[1] : raw)
    .replace(/\((?:TM|R)\)/gi, '')
    .replace(/ Direct3D.*$| \(0x[0-9a-f]+\).*$|\/PCIe.*$|, or similar$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return name || null;
}

/** The browser and its version, from the name it gives itself. */
export function browserName(ua) {
  const known = [
    [/Edg(?:e|A|iOS)?\/(\d+)/, 'Edge'],
    [/OPR\/(\d+)/, 'Opera'],
    [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
    [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'],
    [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'],
    [/Version\/(\d+(?:\.\d+)?).*Safari/, 'Safari'],
  ];
  for (const [re, name] of known) {
    const m = re.exec(ua);
    if (m) return `${name} ${m[1]}`;
  }
  return null;
}

export function screenText() {
  const dpr = window.devicePixelRatio || 1;
  const px = v => Math.round(v * dpr);
  const { width, height } = window.screen;
  return `${px(width)} × ${px(height)}${dpr === 1 ? '' : `, at ${Math.round(dpr * 100) / 100}×`}`;
}

/** Rows of [name, value], only what the browser tells. */
export function machineFacts() {
  const n = navigator;
  return [
    ['Browser', browserName(n.userAgent)],
    ['Graphics', gpuName(deviceProfile().gpu)],
    ['Processor', n.hardwareConcurrency ? `${n.hardwareConcurrency} ${n.hardwareConcurrency === 1 ? 'thread' : 'threads'}` : null],
    // Browsers round it.
    ['Memory', n.deviceMemory ? `About ${n.deviceMemory} GB` : null],
    ['Screen', screenText()],
  ].filter(([, v]) => v);
}

/** Everything the site keeps in the browser: where, and what it's for. */
const KEPT = [
  { id: 'abg-theme', name: 'Day or night', note: 'So it opens as you left it' },
  { id: 'abg-os', name: 'These settings', note: 'The ones you’ve changed' },
  { id: 'abg-lamp', name: 'The desk lamp’s pose', note: 'Where you dragged it' },
  { id: 'abg-trees', name: 'The trees', note: 'Which ones grow in your meadow' },
  { id: 'abg-notes', name: 'Your notes', note: 'What you’ve written in Notes' },
  { id: 'abg-ctf', name: 'The locked file', note: 'The keys you’ve found' },
  { id: 'abg-intro-seen', name: 'The opening', note: 'That you’ve seen it, until this tab closes', session: true },
  { id: 'abg-back', name: 'A fresh start', note: 'That the page restarted its graphics, until this tab closes', session: true },
  { id: 'portfolio-house', name: 'The house', note: 'Built once, so it loads faster next time', db: true },
  { id: 'portfolio-house-lightmap', name: 'The house’s lamplight', note: 'Worked out once, for the same reason', db: true },
];

export async function keptHere() {
  let dbs = null;
  try {
    dbs = (await indexedDB.databases()).map(d => d.name);
  } catch {
    // An older browser won't list them: leave them out rather than guess.
  }
  const has = k => {
    if (k.db) return Boolean(dbs?.includes(k.id));
    try {
      return (k.session ? sessionStorage : localStorage).getItem(k.id) !== null;
    } catch {
      return false;
    }
  };
  let bytes = null;
  try {
    bytes = (await navigator.storage.estimate()).usage ?? null;
  } catch {
    // Not told.
  }
  return { items: KEPT.filter(has), bytes };
}

export async function forget(item) {
  if (item.db) {
    await new Promise(resolve => {
      const req = indexedDB.deleteDatabase(item.id);
      // Blocked: it goes once the page lets go of it.
      req.onsuccess = req.onerror = req.onblocked = resolve;
    });
    return;
  }
  try {
    (item.session ? sessionStorage : localStorage).removeItem(item.id);
  } catch {
    // Blocked storage holds nothing to remove.
  }
}

export const sizeText = b => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${Math.round(b / 1e6)} MB`);

/** How far India's clock is from the visitor's, in words. */
export function aheadText(offsetMin) {
  const diff = 330 + offsetMin;
  if (!diff) return 'the same time as you';
  const h = Math.floor(Math.abs(diff) / 60);
  const m = Math.abs(diff) % 60;
  return `${[h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ')} ${diff > 0 ? 'ahead of' : 'behind'} you`;
}
