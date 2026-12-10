import { SITES } from './browserSites.mjs';
import { closeApp, minimiseApp, toggleZoom } from './windowStore';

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
        { label: 'Copy Address', disabled: !live, run: () => navigator.clipboard?.writeText(b.page.url) },
        { label: 'Copy Page Title', run: () => navigator.clipboard?.writeText(b.page.title) },
        '-',
        { label: 'Find a Project…', run: b.focusAddress },
      ];
    case 'View':
      return [
        { label: 'Reload Page', disabled: !b.site?.url, run: b.reload },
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
        { label: 'Copy Abhinav’s Address', run: () => navigator.clipboard?.writeText(MAIL_TO) },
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
            await navigator.clipboard?.writeText(MAIL_TO).catch(() => {});
            window.location.href = `mailto:${MAIL_TO}`;
          },
        },
      ];
    default:
      return null;
  }
}

export const MAIL_TO = 'hello@abgupta.me';
export const OWN_MENUS = { browser: browserItems, mail: mailItems };


