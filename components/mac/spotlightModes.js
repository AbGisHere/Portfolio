/** Spotlight's four categories, and the apps it can search within (type an
 * app's name, then Tab). On their own: the field needs only these, and the
 * search itself (spotlightSearch.js) loads with the results. */
export const MODES = [
  { id: 'apps', title: 'Applications', glyph: 'apps', key: '1' },
  { id: 'files', title: 'Files', glyph: 'files', key: '2' },
  { id: 'actions', title: 'Actions', glyph: 'actions', key: '3' },
  { id: 'clips', title: 'Clipboard', glyph: 'clips', key: '4' },
];

export const SCOPES = { browser: 'Browser', finder: 'Finder', settings: 'Settings', about: 'About', notes: 'Notes' };
