import { SITE } from '../../app/site';
import { RESUME_PDF, RESUME_SHORT_PDF } from '../../app/resumePdf';
import { copyText } from './clipStore';
import { launchApp } from './appControls';
import { SITES } from './browserSites.mjs';
import { setSystem } from './systemStore';
import { closeApp, minimiseApp, toggleZoom } from './windowStore';
import { zoomItems } from './zoomStore';

/**
 * (0.6.30) The apps' own menus, from what each publishes (appControls.js):
 * read by the menu bar (MenuBar.jsx), on the laptop and the Duo alike.
 * `windows` is the window list (labels such as Enter/Exit Full Screen).
 */
const ago = t => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

/** (0.6.28) The Browser's own menus, from what it publishes (browserStore). */
function browserItems(menu, b, windows) {
  const live = Boolean(b.page.url);
  switch (menu) {
    case 'File':
      return [
        { label: 'New Tab', disabled: b.full, run: b.newTab },
        { label: 'Open Location…', run: b.focusAddress },
        '-',
        { label: 'Open Page in Your Browser', disabled: !live, run: () => window.open(b.page.url, '_blank', 'noopener,noreferrer') },
        '-',
        { label: 'Close Tab', disabled: b.tabs.length < 2, run: b.closeTab },
        { label: 'Close Window', run: () => closeApp('browser') },
      ];
    case 'Edit':
      return [
        { label: 'Copy Address', disabled: !live, run: () => copyText(b.page.url) },
        { label: 'Copy Page Title', run: () => copyText(b.page.title) },
        '-',
        { label: 'Find a Project…', run: b.focusAddress },
      ];
    case 'View':
      return [
        { label: 'Reload Page', disabled: !b.site?.url, run: b.reload },
        '-',
        ...zoomItems('browser'),
        '-',
        { label: b.showBar ? 'Hide Favourites Bar' : 'Show Favourites Bar', run: b.toggleBar },
        '-',
        {
          label: windows.find(w => w.app === 'browser')?.max ? 'Exit Full Screen' : 'Enter Full Screen',
          run: () => toggleZoom('browser'),
        },
      ];
    case 'History':
      return [
        { label: 'Back', disabled: !b.canBack, run: b.back },
        { label: 'Forward', disabled: !b.canForward, run: b.forward },
        { label: 'Start Page', run: b.home },
        '-',
        ...(b.history.length
          ? b.history.map(v => ({ key: `h${v.id}`, label: `${v.title}  ·  ${ago(v.time)}`, run: () => b.open(v.id) }))
          : [{ label: 'No pages visited yet', disabled: true }]),
        '-',
        { label: 'Clear History', disabled: !b.history.length, run: b.clearHistory },
      ];
    case 'Bookmarks':
      return [
        { label: 'Show Favourites', run: b.home },
        { label: 'Open All in Tabs', disabled: b.full, run: () => SITES.filter(s => s.url).forEach(s => b.openInNewTab(s.id)) },
        '-',
        ...SITES.map(s => ({ key: `b${s.id}`, label: s.title, checked: b.site?.id === s.id, run: () => b.open(s.id) })),
      ];
    case 'Window':
      return [
        { label: 'Minimise', run: () => minimiseApp('browser') },
        { label: 'Zoom', run: () => toggleZoom('browser') },
        '-',
        { label: 'Show Next Tab', disabled: b.tabs.length < 2, run: b.nextTab },
        { label: 'Show Previous Tab', disabled: b.tabs.length < 2, run: b.prevTab },
        '-',
        ...b.tabs.map(t => ({ key: `t${t.id}`, label: t.title, checked: t.on, run: () => b.selectTab(t.id) })),
      ];
    case 'Help':
      return [
        { label: 'This browser opens only Abhinav’s projects', disabled: true },
        '-',
        { label: 'Projects on GitHub', run: () => b.open('github') },
      ];
    default:
      return null;
  }
}

/** (0.6.28) Mail's own menus (appControls). */
function mailItems(menu, m) {
  const writing = m.state === 'idle';
  switch (menu) {
    case 'File':
      return [
        { label: 'New Message', run: m.newMessage },
        { label: 'Send', disabled: !writing, run: m.send },
        '-',
        { label: 'Close Window', run: () => closeApp('mail') },
      ];
    case 'Edit':
      return [
        { label: 'Copy Abhinav’s Address', run: () => copyText(MAIL_TO) },
        '-',
        { label: 'Clear Message', disabled: !writing, run: m.clear },
      ];
    case 'Message':
      return [
        { label: 'Send Message', disabled: !writing, run: m.send },
        '-',
        { label: 'Go to Your Address', disabled: !writing, run: m.focusFrom },
        { label: 'Go to Subject', disabled: !writing, run: m.focusSubject },
        { label: 'Go to Message', disabled: !writing, run: m.focusMessage },
        '-',
        { label: 'Discard and Start Again', run: m.newMessage },
      ];
    case 'Help':
      return [
        { label: 'Your email is used only to reply to you', disabled: true },
        { label: 'Nothing you send is stored here', disabled: true },
        '-',
        {
          // Both, in case no mail app is set up: the address is copied first,
          // then mailto: opens whichever app the visitor has.
          label: 'Write from Your Own Mail App',
          run: async () => {
            await copyText(MAIL_TO);
            window.location.href = `mailto:${MAIL_TO}`;
          },
        },
      ];
    default:
      return null;
  }
}

export const MAIL_TO = 'hello@abgupta.me';
/** (0.6.40) The Terminal's own menus (TerminalApp.jsx). */
function terminalItems(menu, t, windows) {
  switch (menu) {
    case 'Shell':
      return [
        { label: 'Show Help', run: () => t.run('help') },
        { label: 'List Projects', run: () => t.run('projects') },
        '-',
        { label: 'Clear Scrollback', run: t.clear },
        '-',
        { label: 'Close Window', run: () => closeApp('terminal') },
      ];
    case 'Edit':
      return [
        { label: 'Copy All Output', run: t.copyAll },
        { label: 'Clear Screen', run: t.clear },
      ];
    case 'View':
      return [
        ...zoomItems('terminal'),
        '-',
        {
          label: windows.find(w => w.app === 'terminal')?.max ? 'Exit Full Screen' : 'Enter Full Screen',
          run: () => toggleZoom('terminal'),
        },
      ];
    case 'Window':
      return [
        { label: 'Minimise', run: () => minimiseApp('terminal') },
        { label: 'Zoom', run: () => toggleZoom('terminal') },
      ];
    case 'Help':
      return [
        { label: 'Type help in the shell', run: () => t.run('help') },
        { label: 'Not every command is in help', disabled: true },
      ];
    default:
      return null;
  }
}

/** (0.6.46) The Finder's own menus (FinderApp.jsx). */
function finderItems(menu, f, windows) {
  const sel = f.selected;
  switch (menu) {
    case 'File':
      return [
        { label: sel?.kind === 'folder' ? 'Open Folder' : 'Open', disabled: !sel || sel.kind === 'locked', run: f.open },
        { label: 'Open in New Tab', disabled: sel?.kind !== 'project', run: f.openNewTab },
        '-',
        { label: 'Close Window', run: f.close },
      ];
    case 'Edit':
      return [
        { label: sel?.kind === 'project' ? 'Copy Address' : 'Copy', disabled: !sel || sel.kind === 'locked' || sel.kind === 'folder', run: f.copy },
        '-',
        { label: 'Find…', run: f.find },
      ];
    case 'View':
      return [
        { label: 'as Icons', checked: f.view === 'icons', run: () => f.setView('icons') },
        { label: 'as List', checked: f.view === 'list', run: () => f.setView('list') },
        '-',
        { label: f.sidebar ? 'Hide Sidebar' : 'Show Sidebar', run: f.toggleSidebar },
        { label: f.preview ? 'Hide Preview' : 'Show Preview', run: f.togglePreview },
        '-',
        ...zoomItems('finder'),
        '-',
        {
          label: windows.find(w => w.app === 'finder')?.max ? 'Exit Full Screen' : 'Enter Full Screen',
          run: () => toggleZoom('finder'),
        },
      ];
    case 'Go':
      return [
        { label: 'Back', disabled: !f.canBack, run: f.back },
        { label: 'Forward', disabled: !f.canForward, run: f.forward },
        { label: 'Enclosing Folder', disabled: !f.canUp, run: f.up },
        '-',
        ...f.places.map(p => ({ label: p.label, run: () => f.go(p.path) })),
      ];
    case 'Help':
      return [
        { label: 'Double-click to open; a tap on a touch screen', disabled: true },
        { label: 'Projects open in the Browser', disabled: true },
        { label: 'The same files are in the Terminal', disabled: true },
      ];
    default:
      return null;
  }
}

/** About's own menus (AboutApp.jsx). */
function aboutItems(menu, a, windows) {
  const open = pdf => window.open(pdf.href, '_blank', 'noopener,noreferrer');
  const save = pdf => {
    const link = document.createElement('a');
    link.href = pdf.href;
    link.download = pdf.file;
    link.click();
  };
  switch (menu) {
    case 'File':
      return [
        { label: 'Download Résumé', run: () => save(RESUME_PDF) },
        { label: 'Download Condensed Résumé', run: () => save(RESUME_SHORT_PDF) },
        '-',
        { label: 'Open Résumé in a New Tab', run: () => open(RESUME_PDF) },
        { label: 'Open Condensed Résumé in a New Tab', run: () => open(RESUME_SHORT_PDF) },
        '-',
        { label: 'Close Window', run: () => closeApp('about') },
      ];
    case 'Edit':
      return [
        { label: 'Copy Email Address', run: () => copyText(MAIL_TO) },
        { label: 'Copy Link to the Résumé', run: () => copyText(new URL(RESUME_PDF.href.split('?')[0], window.location.href).href) },
      ];
    case 'View':
      return [
        ...a.skills.map(s => ({ label: `Where I’ve Used ${s}`, checked: a.skill === s, run: () => a.find(s) })),
        '-',
        ...zoomItems('about'),
        '-',
        {
          label: windows.find(w => w.app === 'about')?.max ? 'Exit Full Screen' : 'Enter Full Screen',
          run: () => toggleZoom('about'),
        },
      ];
    case 'Go':
      return a.sections.map(s => ({ label: s.title, checked: a.at === s.id, run: () => a.go(s.id) }));
    case 'Help':
      return [
        { label: 'Pick a skill to see where it was used', disabled: true },
        '-',
        { label: 'Write to Abhinav', run: () => launchApp('mail') },
        { label: 'GitHub', run: () => window.open(SITE.github, '_blank', 'noopener,noreferrer') },
        { label: 'LinkedIn', run: () => window.open(SITE.linkedin, '_blank', 'noopener,noreferrer') },
      ];
    default:
      return null;
  }
}

/** Settings' own menus (SettingsApp.jsx). */
function settingsItems(menu, s, windows) {
  switch (menu) {
    case 'Edit':
      return [
        { label: 'Find a Setting…', run: s.find },
        '-',
        { label: 'Copy This Device’s Details', run: s.copyDetails },
        '-',
        { label: 'Put Every Setting Back', disabled: !s.changed, run: s.reset },
      ];
    case 'View':
      return [
        ...s.panes.map(p => ({ label: p.title, checked: s.at === p.id, run: () => s.go(p.id) })),
        '-',
        ...zoomItems('settings'),
        '-',
        {
          label: windows.find(w => w.app === 'settings')?.max ? 'Exit Full Screen' : 'Enter Full Screen',
          run: () => toggleZoom('settings'),
        },
      ];
    case 'Help':
      return [
        { label: 'Every change takes effect at once', disabled: true },
        { label: 'The quick ones are in Control Centre too', disabled: true },
        '-',
        { label: 'What This Site Keeps', run: () => s.go('privacy') },
      ];
    default:
      return null;
  }
}

/** Notes' own menus (NotesApp.jsx). */
function notesItems(menu, n, windows) {
  switch (menu) {
    case 'File':
      return [
        { label: 'New Note', disabled: n.full, run: n.write },
        '-',
        { label: 'Delete Note', disabled: !n.at, run: n.remove },
        { label: 'Put Back Deleted Note', disabled: !n.gone, run: n.putBack },
        '-',
        { label: 'Close Window', run: () => closeApp('notes') },
      ];
    case 'Edit':
      return [
        { label: 'Copy Note', disabled: !n.at, run: n.copy },
        '-',
        { label: 'Find in Notes…', run: n.find },
      ];
    case 'View':
      return [
        ...zoomItems('notes'),
        '-',
        {
          label: windows.find(w => w.app === 'notes')?.max ? 'Exit Full Screen' : 'Enter Full Screen',
          run: () => toggleZoom('notes'),
        },
      ];
    case 'Go':
      return [
        { label: 'Previous Note', disabled: !n.canPrev, run: n.prev },
        { label: 'Next Note', disabled: !n.canNext, run: n.next },
        '-',
        ...n.notes.map(x => ({ key: x.id, label: x.title, checked: n.at === x.id, run: () => n.show(x.id) })),
      ];
    case 'Help':
      return [
        { label: 'The dev log is Abhinav’s', disabled: true },
        { label: 'Your own notes stay in this browser', disabled: true },
        '-',
        { label: 'What This Site Keeps', run: () => runPrivacy() },
        { label: 'Write to Abhinav', run: () => launchApp('mail') },
      ];
    default:
      return null;
  }
}
const runPrivacy = () => {
  setSystem({ pane: 'privacy' });
  launchApp('settings');
};

export const OWN_MENUS = { notes: notesItems, about: aboutItems, settings: settingsItems, browser: browserItems, mail: mailItems, terminal: terminalItems, finder: finderItems };


