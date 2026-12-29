'use client';

import { RESUME_PDF, RESUME_SHORT_PDF } from '../../app/resumePdf';
import { SITE } from '../../app/site';
import { launchApp, whenOpen } from './appControls';
import { copyText } from './clipStore';
import { openProject } from './homeFolder';
import { openNote } from './notesStore';
import { islandShow } from './islandStore';
import { flipBluetooth, flipFocus, flipReduceMotion, flipWifi, setSystem } from './systemStore';
import { cut, oneLine } from './typed';
import { closeApp, getWindows } from './windowStore';

/** What a Spotlight result does when it's opened (`open`, spotlightSearch.js). */
const newTab = url => window.open(url, '_blank', 'noopener,noreferrer');

function download({ href, file }) {
  const a = document.createElement('a');
  a.href = href;
  a.download = file;
  document.body.append(a);
  a.click();
  a.remove();
}

const DO = {
  dark: ({ toggleTheme }) => toggleTheme(),
  focus: flipFocus,
  wifi: flipWifi,
  bluetooth: flipBluetooth,
  motion: flipReduceMotion,
  address: () => copied(SITE.email),
  resume: () => download(RESUME_PDF),
  condensed: () => download(RESUME_SHORT_PDF),
  github: () => newTab(SITE.github),
  linkedin: () => newTab(SITE.linkedin),
  close: () => getWindows().windows.forEach(w => closeApp(w.app)),
};

function copied(text) {
  copyText(text);
  islandShow({ glyph: '⧉', title: 'Copied', sub: cut(oneLine(text), 48) }, 1800);
}

const OPEN = {
  // Hands are on the keyboard already, so a terminal is ready to type in.
  app: id => (id === 'terminal' ? whenOpen(id, c => c.focus()) : launchApp(id)),
  project: id => openProject(id),
  entry: title => whenOpen('about', c => c.entry(title)),
  section: id => whenOpen('about', c => c.go(id)),
  skill: name => whenOpen('about', c => c.skill !== name && c.find(name)),
  file: at => whenOpen('finder', c => c.show(at)),
  pane: id => {
    setSystem({ pane: id });
    launchApp('settings');
  },
  note: id => {
    openNote(id);
    launchApp('notes');
  },
  copy: text => copied(text),
  do: (what, env) => DO[what](env),
};

export const runOpen = ([what, arg], env) => OPEN[what]?.(arg, env);
