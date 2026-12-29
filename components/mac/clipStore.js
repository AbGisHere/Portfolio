'use client';

import { useSyncExternalStore } from 'react';
import { cut } from './typed';

/**
 * (2026-12-25) What's been copied inside the OS, newest first, for
 * Spotlight's Clipboard. Only this OS's own copies, never the visitor's
 * clipboard, and only in memory: it's gone when the page is.
 */
const MAX = 20;
const LONGEST = 4000;
let clips = [];
let seq = 0;
const subs = new Set();
const NONE = [];

export function recordClip(text) {
  const t = cut(String(text ?? ''), LONGEST);
  if (!t.trim()) return;
  clips = [{ id: `clip-${++seq}`, text: t }, ...clips.filter(c => c.text !== t)].slice(0, MAX);
  subs.forEach(fn => fn());
}

/** Copies, and remembers it. Never throws: a refused clipboard is still a copy here. */
export async function copyText(text) {
  recordClip(text);
  try {
    await navigator.clipboard?.writeText(text);
  } catch {
    // Not allowed (no focus, an old browser): it's in Spotlight at least.
  }
}

const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export const useClips = () => useSyncExternalStore(subscribe, () => clips, () => NONE);
