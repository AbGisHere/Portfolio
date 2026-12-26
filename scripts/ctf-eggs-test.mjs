// The CTF's list of eggs (EasterEggs.md → components/mac/ctfSealed.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eggGuide } from './lib/ctf-eggs.mjs';
import { SEALED } from '../components/mac/ctfSealed.js';

const md = readFileSync(new URL('../EasterEggs.md', import.meta.url), 'utf8');

test('every easter egg has a line for the visitor, and the sealed list is current', () => {
  const { eggs, v } = eggGuide(md);
  assert.ok(eggs.length >= 8);
  for (const [, list] of eggs) for (const [title, text] of list) assert.ok(/[^:]$/.test(title) && text.length > 15, title);
  assert.equal(SEALED.v, v, 'EasterEggs.md changed: run npm run ctf-seal');
});
