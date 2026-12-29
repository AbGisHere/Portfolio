'use client';

import { useSyncExternalStore } from 'react';
import { DEVLOG } from '../../app/devlog';
import { cut as cutText, oneLine, shows, whole } from './typed';

/**
 * Notes' state (2026-12-26): the note that's open, and the visitor's own,
 * kept in their browser alone (localStorage `abg-notes`, listed in
 * machine.js) and never sent anywhere. `open` is a dev log note's id, one of
 * theirs, or null: the list, in a narrow window.
 */
export const NOTES_STORE = 'abg-notes';
export const MOST = 30;
export const LONGEST = 8000;
/** `unsaved`: the browser wouldn't keep them (full, or blocked).
 * `cut`: the dev log's notes deleted until Notes is closed; `cuts`: how many times (EasterEggs.md). */
const FRESH = { open: null, mine: [], gone: null, cut: [], cuts: 0, unsaved: false };

let state = FRESH;
let read = false;
const subs = new Set();

const isNote = n => n && typeof n.id === 'string' && typeof n.text === 'string' && Number.isFinite(n.at);
/** What was kept, or nothing: anything that isn't a note is dropped. */
export function parseNotes(raw) {
  try {
    const all = JSON.parse(raw);
    return Array.isArray(all) ? all.filter(isNote).slice(0, MOST).map(({ id, text, at }) => ({ id, text: cutText(whole(text), LONGEST), at })) : [];
  } catch {
    return [];
  }
}

function load() {
  if (read || typeof window === 'undefined') return;
  read = true;
  try {
    state = { ...state, mine: parseNotes(localStorage.getItem(NOTES_STORE)) };
  } catch {
    // Storage blocked: the notes last the visit.
  }
  // Another tab wrote to them: take its notes, so this one's next change
  // doesn't put the old ones back over them.
  window.addEventListener('storage', e => {
    if (e.key !== NOTES_STORE && e.key !== null) return;
    const mine = [...state.mine.filter(n => !written(n)), ...parseNotes(e.newValue)].slice(0, MOST);
    state = { ...state, mine, open: state.open?.startsWith('mine-') && !mine.some(n => n.id === state.open) ? null : state.open };
    subs.forEach(fn => fn());
  });
}

const written = n => shows(n.text);
function set(next) {
  const mine = next.mine ?? state.mine;
  let { unsaved } = state;
  if (mine !== state.mine) {
    unsaved = false;
    try {
      const keep = mine.filter(written);
      if (keep.length) localStorage.setItem(NOTES_STORE, JSON.stringify(keep));
      else localStorage.removeItem(NOTES_STORE);
    } catch {
      unsaved = true;
    }
  }
  state = { ...state, ...next, unsaved };
  // Nothing left, and nothing to put back: the dev log returns.
  if (!state.mine.length && !state.gone && state.cut.length === DEVLOG.length) state = { ...state, cut: [] };
  subs.forEach(fn => fn());
}

/** A new note left blank goes when another is opened, or Notes is closed. */
const tidy = keep => (state.mine.some(n => !written(n) && n.id !== keep) ? state.mine.filter(n => written(n) || n.id === keep) : state.mine);

export function openNote(id) {
  load();
  set({ open: id, mine: tidy(id), gone: null, cut: state.cut.filter(c => c !== id) });
}
export const leaveNotes = () => set({ mine: tidy(null), gone: null, cut: [] });

/** Opens a new blank note; false when there's no room for one. */
export function newNote() {
  load();
  const mine = tidy(null);
  if (mine.length >= MOST) return false;
  const now = Date.now();
  const id = `mine-${now.toString(36)}`;
  set({ open: id, mine: [{ id, text: '', at: now }, ...mine], gone: null });
  return true;
}

export function writeNote(id, text) {
  const was = state.mine.find(n => n.id === id);
  if (!was) return;
  // The one being written is the newest, so it goes to the top.
  set({ mine: [{ ...was, text: cutText(text, LONGEST), at: Date.now() }, ...state.mine.filter(n => n.id !== id)], gone: null });
}

/** Deletes one of the visitor's; `gone` holds it until something else is done. */
export function deleteNote(id) {
  const at = state.mine.findIndex(n => n.id === id);
  if (at < 0) return;
  const note = state.mine[at];
  set({ mine: state.mine.filter(n => n.id !== id), open: null, gone: written(note) ? { note, at } : null });
}
/** Deletes one of the dev log's, which only lasts until Notes is closed. */
export function deleteLog(id) {
  if (!logNote(id) || state.cut.includes(id)) return;
  set({ open: null, mine: tidy(null), gone: { log: id }, cut: [...state.cut, id], cuts: state.cuts + 1 });
}
export function putBack() {
  if (!state.gone) return;
  if (state.gone.log) {
    openNote(state.gone.log);
    return;
  }
  const { note, at } = state.gone;
  set({ mine: [...state.mine.slice(0, at), note, ...state.mine.slice(at)], open: note.id, gone: null });
}

/** Settings › Privacy removed them: the ones in memory go too. */
export const resetNotes = () => set({ ...FRESH, mine: [] });

export const titleOf = n => n.title ?? (cutText(oneLine(n.text.split('\n').find(shows) ?? ''), 80) || 'New note');
export const wordsIn = text => text.trim().split(/\s+/).filter(Boolean).length;
export const logNote = id => DEVLOG.find(n => n.id === id);

export function getNotes() {
  load();
  return state;
}
const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export const useNotes = () => useSyncExternalStore(subscribe, getNotes, () => FRESH);
