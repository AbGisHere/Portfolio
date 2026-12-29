'use client';

import { useSyncExternalStore } from 'react';
import { SEALED } from './ctfSealed';
import { asTyped } from './typed';

/**
 * (0.6.46) "The locked file": the OS's CTF (EasterEggs.md). Four keys, each
 * from a different corner of the OS, unlock EasterEggs.md and secrets/ in
 * the Finder and the Terminal. Every stage is ciphertext (ctfSealed.js,
 * from scripts/ctf-seal.mjs) opened with the answer before it, so reading
 * the source shows no later stage without solving the one before. Progress
 * is kept in this browser only; nothing is sent anywhere.
 *
 *   1. the battery, overclocked (seven clicks): a line written backwards
 *   2. the Terminal: `cat .lamp-was-here`, base64 for a Wi-Fi password
 *   3. Control Centre: join "Firefly Guest" with it; pair the Tea Mug with
 *      the owner's birthday as its PIN
 *   4. the lights off three times, by any switch (Dark Mode, `lights`, …)
 *   then `unlock <four keys>`, in the Terminal or the Finder.
 */

const STORE = 'abg-ctf';
const EMPTY = { keys: [null, null, null, null], notes: {}, started: 0, done: 0, reward: null };
let state = EMPTY;
let loaded = false;
const subs = new Set();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved?.keys?.length === 4) state = { ...EMPTY, ...saved };
    // (2026-12-26) Solved before eggs were added or reworded: the list again.
    if (state.reward && state.reward.v !== SEALED.v && state.keys.every(Boolean)) {
      open('reward', state.keys.map(norm).join(' ')).then(p => p && state.reward && emit({ ...state, reward: p }));
    }
  } catch {
    // A private window or a cleared store: start fresh.
  }
}

function emit(next) {
  state = next;
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    // Storage full or blocked: progress lasts this visit.
  }
  subs.forEach(fn => fn());
}

const subscribe = fn => {
  load();
  subs.add(fn);
  return () => subs.delete(fn);
};

export function getCtf() {
  load();
  return state;
}

export function useCtf() {
  return useSyncExternalStore(subscribe, getCtf, () => EMPTY);
}

export const keysFound = s => s.keys.filter(Boolean).length;

const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const norm = s => asTyped(String(s ?? '')).trim().toLowerCase();

/** One sealed stage, opened with its answer: the payload, or null if wrong. */
async function open(stage, secret) {
  const box = SEALED[stage];
  if (!box || !globalThis.crypto?.subtle) return null;
  try {
    const { subtle } = globalThis.crypto;
    const base = await subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
    const key = await subtle.deriveKey(
      { name: 'PBKDF2', salt: unb64(box.s), iterations: SEALED.iter, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const pt = await subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.i) }, key, unb64(box.c));
    return JSON.parse(new TextDecoder().decode(pt));
  } catch {
    return null;
  }
}

function found(slot, stage, payload) {
  const keys = [...state.keys];
  if (payload.key) keys[slot] = payload.key;
  emit({ ...state, keys, notes: { ...state.notes, [stage]: payload.text }, started: state.started || Date.now() });
  return payload.text;
}

/** Stage 1: the battery overclocked. The line it shows (reversed). */
export async function batteryStage() {
  if (state.notes.battery) return state.notes.battery;
  const p = await open('battery', '101');
  return p ? found(0, 'battery', p) : null;
}

/** Stage 2: `.lamp-was-here`, once key 1 is found; null before. */
export async function lampNote() {
  if (state.notes.lamp) return state.notes.lamp;
  if (!state.keys[0]) return null;
  const p = await open('lamp', state.keys[0]);
  return p ? found(-1, 'lamp', p) : null;
}

/** Stage 3a: joining "Firefly Guest". The welcome text, or null (wrong password). */
export async function joinFirefly(password) {
  if (state.notes.firefly) return state.notes.firefly;
  const p = await open('firefly', norm(password));
  return p ? found(1, 'firefly', p) : null;
}

/** Stage 3b: pairing the Tea Mug, once key 2 is found. */
export async function pairMug(pin) {
  if (state.notes.mug) return state.notes.mug;
  if (!state.keys[1]) return null;
  const p = await open('mug', `${state.keys[1]}:${norm(pin)}`);
  return p ? found(2, 'mug', p) : null;
}

// Stage 4: the lights off three times, by any switch, once key 3 is found.
// No time limit: a day/night switch takes a while to land on a slow device.
let offs = [];
export async function lightsOff() {
  if (!state.keys[2] || state.notes.lights) return;
  const t = Date.now();
  // One switch seen by two desktops (the laptop's and the Duo's) counts once.
  if (offs.length && t - offs[offs.length - 1] < 400) return;
  offs = [...offs, t];
  if (offs.length < 3) return;
  offs = [];
  const p = await open('lights', state.keys[2]);
  if (p) found(3, 'lights', p);
}

/** The unlock: the reward, or null if the keys are wrong. */
export async function unlock(words) {
  if (state.reward) return state.reward;
  const p = await open('reward', words.map(norm).join(' '));
  if (!p) return null;
  emit({ ...state, keys: words.map(norm), reward: p, done: Date.now(), started: state.started || Date.now() });
  return p;
}

export function resetCtf() {
  offs = [];
  emit(EMPTY);
}

/** How long it took, from the first key to the unlock ("14m 22s"). */
export function ctfTime(s = state) {
  if (!s.done || !s.started) return null;
  const sec = Math.max(1, Math.round((s.done - s.started) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h ? `${h}h ` : ''}${m ? `${m}m ` : ''}${sec % 60}s`;
}

/** The unlocked EasterEggs.md, as the Finder and the Terminal show it. */
export function eggList({ eggs }) {
  // (A list saved by an older version, whose keys weren't kept, is plain lines.)
  if (typeof eggs[0] === 'string') return ['EASTER EGGS', '', ...eggs.map(e => `· ${e}`)].join('\n');
  const n = eggs.reduce((sum, [, list]) => sum + list.length, 0);
  return [
    `EASTER EGGS: all ${n} of them`,
    'You found the four keys, so here’s where everything is hidden.',
    ...eggs.flatMap(([section, list]) => ['', '', section.toUpperCase(), ...list.flatMap(([title, text]) => ['', `◆ ${title}`, text])]),
    '',
    '',
    'And the one you’ve already solved: the four keys that opened this file.',
  ].join('\n');
}
