'use client';

import { useSyncExternalStore } from 'react';
import { TRACKS } from './music';

/**
 * (0.6.49) One audio element for the whole OS: Control Centre's player and
 * the Dynamic Island both read it. `playing` is the element's own state,
 * so the island only shows Now Playing while something really plays.
 */

let audio = null;
let lastTick = -1;
let state = { index: -1, playing: false, time: 0, dur: 0, lastPlayed: 0, output: 'speakers' };
const subs = new Set();
const emit = () => subs.forEach(fn => fn());
const set = next => {
  state = { ...state, ...next };
  emit();
};

function el() {
  if (audio || typeof Audio === 'undefined') return audio;
  audio = new Audio();
  audio.preload = 'metadata';
  audio.addEventListener('play', () => {
    if (graph && (state.output === 'mug' || graph.ctx.state === 'suspended')) graph.ctx.resume?.().catch?.(() => {});
    set({ playing: true, lastPlayed: Date.now() });
  });
  audio.addEventListener('pause', () => {
    graph?.ctx.suspend?.().catch?.(() => {});
    set({ playing: false, lastPlayed: Date.now() });
  });
  audio.addEventListener('loadedmetadata', () => set({ dur: audio.duration || 0 }));
  audio.addEventListener('timeupdate', () => {
    const t = Math.floor(audio.currentTime);
    if (t === lastTick) return;
    lastTick = t;
    set({ time: audio.currentTime });
  });
  audio.addEventListener('ended', () => skip(1));
  return audio;
}

const subscribe = fn => {
  subs.add(fn);
  return () => subs.delete(fn);
};
const SERVER = { index: -1, playing: false, time: 0, dur: 0, lastPlayed: 0, output: 'speakers' };

export function useMusic() {
  return useSyncExternalStore(subscribe, () => state, () => SERVER);
}

export const hasMusic = () => TRACKS.length > 0;
export const trackAt = i => TRACKS[i] ?? null;

export function playTrack(i) {
  const a = el();
  if (!a || !TRACKS.length) return;
  const index = (i + TRACKS.length) % TRACKS.length;
  if (index !== state.index) {
    lastTick = -1;
    a.src = TRACKS[index].src;
    set({ index, time: 0, dur: 0 });
  }
  a.play().catch(() => set({ playing: false }));
}

export function toggleMusic() {
  const a = el();
  if (!a || !TRACKS.length) return;
  if (state.index < 0) return playTrack(0);
  if (a.paused) a.play().catch(() => {});
  else a.pause();
}

export function skip(d) {
  if (!TRACKS.length) return;
  // Back within the first 3 s goes to the track before; after, restarts.
  if (d < 0 && audio && audio.currentTime > 3) return seekMusic(0);
  playTrack((state.index < 0 ? 0 : state.index) + d);
}

export function seekMusic(t) {
  if (!audio || !state.dur) return;
  lastTick = -1;
  audio.currentTime = Math.max(0, Math.min(state.dur, t));
  set({ time: audio.currentTime });
}

/** Stops the music when the OS goes away (the page scrolls off the desk). */
export function stopMusic() {
  audio?.pause();
  graph?.ctx.suspend?.().catch?.(() => {});
}

/**
 * (0.6.49) The output: the device's speakers, or (once paired, the CTF's
 * key 2) the Tea Mug, which really plays the music as if from inside a
 * mug: a low-pass and a hollow resonance through Web Audio, built on the
 * first switch (a click, so the AudioContext may start).
 */
let graph = null;

function build() {
  const a = el();
  const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!a || !Ctx) return null;
  const ctx = new Ctx();
  const src = ctx.createMediaElementSource(a);
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  const body = ctx.createBiquadFilter();
  body.type = 'peaking';
  body.frequency.value = 820;
  body.Q.value = 4;
  const gain = ctx.createGain();
  src.connect(low).connect(body).connect(gain).connect(ctx.destination);
  return { ctx, low, body, gain };
}

function shape(id) {
  if (!graph) return;
  const t = graph.ctx.currentTime;
  const mug = id === 'mug';
  graph.low.frequency.setTargetAtTime(mug ? 1100 : 22000, t, 0.05);
  graph.body.gain.setTargetAtTime(mug ? 9 : 0, t, 0.05);
  graph.gain.gain.setTargetAtTime(mug ? 0.7 : 1, t, 0.05);
}

export function setOutput(id) {
  if (id === state.output) return;
  if (id !== 'speakers' && !graph) graph = build();
  graph?.ctx.resume?.();
  shape(id);
  set({ output: id });
}
