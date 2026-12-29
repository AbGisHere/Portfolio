import { DEVLOG, dayText, noteText } from '../../app/devlog';
import { RESUME, RESUME_SKILLS } from '../../app/resume';
import { SITES } from './browserSites.mjs';
import { HOME } from './homeFolder';
import { PANES } from './settingsPanes';
import { SCOPES } from './spotlightModes';
import { asTyped } from './typed';

/**
 * (2026-12-25) What Spotlight finds: the OS's apps, the projects, the files
 * of the home folder, Settings' panes, the résumé and the actions. Plain
 * data and a pure search over it, so it's tested without a browser
 * (scripts/spotlight-test.mjs); what each `open` does is spotlightRun.js.
 *
 * An item: { id, kind, title, sub, icon, words, open, app, quick }
 *   icon  { app } | { img } | { glyph }
 *   open  [what, …args], run by spotlightRun.js
 *   app   the app it belongs to, for searching within one
 *   quick its quick keys (actions)
 */
const CHIP = { app: 'Applications', project: 'Projects', file: 'Files', settings: 'Settings', resume: 'Résumé', note: 'Notes', action: 'Actions' };
export const chipName = kind => CHIP[kind];

const bare = key => key.replace(/\/$/, '');
const short = title => title.split(',')[0];

function appItems(apps, dock) {
  return dock.map(app => ({
    id: `app-${app}`,
    kind: 'app',
    title: apps[app].name,
    sub: apps[app].note,
    icon: { app },
    words: `${apps[app].title} application`,
    open: ['app', app],
    scope: SCOPES[app] ? app : null,
  }));
}

/** Every project once: those with a site of their own open in the Browser,
 * the rest at their place on the résumé. */
function projectItems() {
  const entries = RESUME.sections.filter(s => s.named).flatMap(s => s.entries.map(e => ({ ...e, section: s.id })));
  const sites = SITES.filter(s => s.url).map(s => {
    const e = entries.find(x => x.site === s.id);
    return {
      id: `site-${s.id}`,
      kind: 'project',
      title: s.title,
      sub: e?.line || s.blurb,
      icon: { img: s.icon },
      words: [s.blurb, e?.title, e?.line, e?.aside, e?.tech?.join(' '), new URL(s.url).host].filter(Boolean).join(' '),
      open: ['project', s.id],
      app: 'browser',
    };
  });
  const rest = entries
    .filter(e => !SITES.some(s => s.id === e.site))
    .map(e => ({
      id: `entry-${short(e.title)}`,
      kind: 'project',
      title: short(e.title),
      sub: e.line || e.aside,
      icon: { app: 'about' },
      words: [e.title, e.line, e.aside, e.tech?.join(' '), e.note].filter(Boolean).join(' '),
      open: ['entry', e.title],
      app: 'about',
    }));
  return [...sites, ...rest];
}

function fileItems() {
  const out = [];
  const walk = (node, path) => {
    for (const [key, v] of Object.entries(node)) {
      const at = [...path, key];
      // The projects' files are the projects, already listed.
      if (path.at(-1) !== 'projects/') {
        const folder = key.endsWith('/');
        out.push({
          id: `file-${at.join('')}`,
          kind: 'file',
          title: bare(key),
          sub: `${v === null ? 'Locked' : folder ? 'Folder' : 'Text document'} · ${path.length ? bare(path.at(-1)) : 'Home'}`,
          icon: { glyph: v === null ? 'lock' : folder ? 'folder' : 'doc' },
          words: typeof v === 'string' ? v : '',
          open: ['file', at],
          app: 'finder',
        });
      }
      if (v && typeof v === 'object') walk(v, at);
    }
  };
  walk(HOME, []);
  return out;
}

const paneItems = duo =>
  PANES.flat()
    .filter(p => !(duo && p.laptop))
    .map(p => ({ id: `pane-${p.id}`, kind: 'settings', title: p.title, sub: 'Settings', icon: { app: 'settings' }, words: p.find, open: ['pane', p.id], app: 'settings' }));

const resumeItems = () => [
  ...RESUME.sections.map(s => ({
    id: `resume-${s.id}`,
    kind: 'resume',
    title: s.title,
    sub: 'On the résumé',
    icon: { app: 'about' },
    words: `résumé resume cv ${s.named ? '' : s.entries.map(e => `${e.title} ${e.line || ''}`).join(' ')}`,
    open: ['section', s.id],
    app: 'about',
  })),
  ...RESUME_SKILLS.map(skill => {
    const n = RESUME.sections.flatMap(s => s.entries).filter(e => e.tech?.includes(skill)).length;
    return {
      id: `skill-${skill}`,
      kind: 'resume',
      title: skill,
      sub: `Built with it: ${n} on the résumé`,
      icon: { app: 'about' },
      words: 'skill technology stack',
      open: ['skill', skill],
      app: 'about',
    };
  }),
];

const noteItems = () =>
  DEVLOG.map(n => ({ id: `note-${n.id}`, kind: 'note', title: n.title, sub: `Dev log · ${dayText(n.date)}`, icon: { app: 'notes' }, words: `dev log ${noteText(n)}`, open: ['note', n.id], app: 'notes' }));

/** The visitor's own notes (notesStore.js), as they are when it's asked. */
export const ownNoteItems = (mine, titleOf) =>
  mine.filter(n => n.text.trim()).map(n => ({ id: `note-${n.id}`, kind: 'note', title: titleOf(n), sub: 'Your note', icon: { app: 'notes' }, words: n.text, open: ['note', n.id], app: 'notes' }));

/** `now`: what's on, so an action says what it will do. */
export function actionItems(now = {}) {
  const flip = (id, name, on, quick, words) => ({ id: `act-${id}`, title: `Turn ${name} ${on ? 'Off' : 'On'}`, icon: { glyph: id }, quick, words, open: ['do', id] });
  return [
    flip('dark', 'Dark Mode', now.night, 'dm', 'night day light theme appearance lamp sky'),
    flip('focus', 'Focus', now.focus, 'dnd', 'do not disturb quiet notifications'),
    flip('wifi', 'Wi-Fi', now.wifi, 'wf', 'network internet'),
    flip('bluetooth', 'Bluetooth', now.bluetooth, 'bt', 'devices'),
    flip('motion', 'Reduce Motion', now.reduceMotion, 'rm', 'animation still battery energy'),
    { id: 'act-write', title: 'Write to Abhinav', icon: { app: 'mail' }, quick: 'em', words: 'email mail contact message hire send', open: ['app', 'mail'] },
    { id: 'act-address', title: 'Copy Email Address', icon: { glyph: 'copy' }, quick: 'ce', words: 'contact mail hello', open: ['do', 'address'] },
    { id: 'act-resume', title: 'Download Résumé', icon: { glyph: 'download' }, quick: 'cv', words: 'resume pdf cv full', open: ['do', 'resume'] },
    { id: 'act-condensed', title: 'Download Condensed Résumé', icon: { glyph: 'download' }, quick: 'cv1', words: 'resume pdf cv one page short', open: ['do', 'condensed'] },
    { id: 'act-github', title: 'Open GitHub in a New Tab', icon: { img: '/browser/github.svg' }, quick: 'gh', words: 'code repositories', open: ['do', 'github'] },
    { id: 'act-linkedin', title: 'Open LinkedIn in a New Tab', icon: { glyph: 'out' }, quick: 'li', words: 'profile contact', open: ['do', 'linkedin'] },
    now.windows > 0 && { id: 'act-close', title: now.windows > 1 ? `Close All ${now.windows} Windows` : 'Close the Window', icon: { glyph: 'close' }, quick: 'cw', words: 'quit apps clear desktop', open: ['do', 'close'] },
  ]
    .filter(Boolean)
    .map(a => ({ kind: 'action', sub: 'Action', ...a }));
}

/** Everything that doesn't change while the page is open. */
export function buildIndex({ apps, dock, duo = false }) {
  return [...appItems(apps, dock), ...projectItems(), ...paneItems(duo), ...resumeItems(), ...noteItems(), ...fileItems()];
}

/** Lower case, no accents: "resume" finds the résumé. */
export const plain = s =>
  asTyped(String(s))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
    .toLowerCase();

const KIND_LIFT = { app: 9, project: 6, action: 3, settings: 2, resume: 1, note: 0, file: 0 };

/** How well one word of the query fits an item: 0 is not at all. */
function fit(word, title, words) {
  if (title.startsWith(word)) return 90;
  if (title.split(/[^a-z0-9+#.]+/).some(w => w.startsWith(word))) return 74;
  if (word.length > 1 && title.includes(word)) return 52;
  const inWords = words.split(/[^a-z0-9+#.]+/);
  if (inWords.includes(word)) return 42;
  if (word.length > 1 && inWords.some(w => w.startsWith(word))) return 34;
  return 0;
}

/** Letters in order, for a name half remembered or half typed ("gclc"). */
function loose(q, title) {
  if (q.length < 3 || title[0] !== q[0]) return 0;
  let at = 0;
  for (const c of title) if (c === q[at]) at += 1;
  return at === q.length ? 18 * (q.length / title.length) + 6 : 0;
}

export function score(item, q) {
  const s = plain(q).trim();
  if (!s) return 1;
  if (item.quick === s) return 200;
  const title = plain(item.title);
  if (title === s) return 120 + KIND_LIFT[item.kind];
  const words = plain(item.words || '');
  const parts = s.split(/\s+/);
  let sum = 0;
  for (const p of parts) {
    const f = fit(p, title, words);
    if (!f) return parts.length === 1 ? loose(s, title) : 0;
    sum += f;
  }
  return sum / parts.length + (parts.length > 1 && title.startsWith(s) ? 14 : 0) + KIND_LIFT[item.kind];
}

const IN_MODE = { apps: i => i.kind === 'app', files: i => i.kind === 'file' || i.kind === 'project', actions: i => i.kind === 'action' };

/** The items for a search, best first. `recent`: ids opened lately, newest first. */
export function find(items, q, { mode = null, scope = null, recent = [], limit = 24 } = {}) {
  const lift = id => {
    const at = recent.indexOf(id);
    return at < 0 ? 0 : 6 - Math.min(at, 5);
  };
  return items
    .filter(i => (mode ? IN_MODE[mode]?.(i) : true) && (scope ? i.app === scope : true))
    .map((item, at) => ({ item, at, s: score(item, q) }))
    .filter(x => x.s > 0)
    .map(x => ({ ...x, s: x.s + lift(x.item.id) }))
    .sort((a, b) => b.s - a.s || a.at - b.at)
    .slice(0, limit)
    .map(x => x.item);
}

/** Worded as a question, so asking comes first; else it's a search, asking last. */
export const isQuestion = q =>
  /\?\s*$/.test(q) || /^\s*(who|what|whats|what's|where|when|why|how|which|whose|is|are|does|do|did|can|could|has|have|tell me|show me|list|should|will)\b.*\s\S/i.test(q);
