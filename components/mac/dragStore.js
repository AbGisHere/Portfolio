'use client';

/**
 * (0.6.48) A file dragged out of the Finder, and where it was dropped: the
 * Finder's folders and places, or the Trash in the dock. Nothing really
 * moves (the files are the site's own facts): every drop ends in an alert,
 * which the Finder shows (FinderApp.jsx). Kept apart from the Finder so the
 * dock can take a drop without loading it.
 */
export const DRAG_TYPE = 'application/x-abg-file';

let dragging = null;
const subs = new Set();

export const setDragging = item => {
  dragging = item;
};
export const getDragging = () => dragging;

/** Something was dropped on `target` ('folder' or 'trash'). */
export function dropped(target, into = null) {
  const item = dragging;
  dragging = null;
  if (item) subs.forEach(fn => fn({ target, into, item }));
}

export function onDropped(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

/** Drop-target props for an element that takes a dragged file. */
export function dropProps(target, into = null, onOver) {
  return {
    onDragOver: e => {
      if (!dragging) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      onOver?.(true);
    },
    onDragLeave: () => onOver?.(false),
    onDrop: e => {
      if (!dragging) return;
      e.preventDefault();
      onOver?.(false);
      dropped(target, into);
    },
  };
}
