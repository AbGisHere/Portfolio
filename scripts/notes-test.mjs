/**
 * Notes (app/devlog.js, components/mac/notesStore.js): the dev log is whole
 * and names only real releases, what's kept in a browser is read safely, and
 * Spotlight finds both.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DEVLOG, dayText, noteText } from '../app/devlog.js';
import { deleteLog, getNotes, leaveNotes, LONGEST, MOST, parseNotes, putBack, titleOf, wordsIn } from '../components/mac/notesStore.js';
import { answer } from '../components/mac/spotlightAsk.js';
import { buildIndex, find, ownNoteItems } from '../components/mac/spotlightSearch.js';

const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');

test('notes: every dev log note is whole, and dated as its release was', () => {
  assert.equal(new Set(DEVLOG.map(n => n.id)).size, DEVLOG.length);
  for (const n of DEVLOG) {
    assert.ok(n.title && n.body.length > 1, n.id);
    assert.match(dayText(n.date), /^\d+ \w+ 2026$/);
    if (n.version) assert.ok(changelog.includes(`## ${n.version} — ${n.date}`), `${n.id}: ${n.version} on ${n.date}`);
    assert.doesNotMatch(noteText(n), /undefined|\[object/);
  }
});

test('notes: what a browser kept is read safely', () => {
  for (const bad of [null, '', 'x', '{}', '[1,null,{"id":1}]']) assert.deepEqual(parseNotes(bad), []);
  const many = Array.from({ length: MOST + 5 }, (_, i) => ({ id: `mine-${i}`, text: 'a'.repeat(LONGEST + 5), at: i, more: 1 }));
  const out = parseNotes(JSON.stringify(many));
  assert.equal(out.length, MOST);
  assert.deepEqual(Object.keys(out[0]), ['id', 'text', 'at']);
  assert.equal(out[0].text.length, LONGEST);
  assert.equal(titleOf({ text: '\n  Milk \nEggs' }), 'Milk');
  assert.equal(titleOf({ text: ' ' }), 'New note');
  assert.equal(wordsIn(' one  two\nthree '), 3);
});

test('notes: a deleted dev log note can be put back, and returns by itself', () => {
  const { id } = DEVLOG[0];
  deleteLog(id);
  assert.deepEqual(getNotes().cut, [id]);
  putBack();
  assert.deepEqual([getNotes().cut, getNotes().open, getNotes().gone], [[], id, null]);
  deleteLog(id);
  leaveNotes();
  assert.deepEqual([getNotes().cut, getNotes().gone, getNotes().cuts], [[], null, 2]);
});

test('notes: Spotlight finds the dev log and the visitor’s own', () => {
  const apps = { notes: { name: 'Notes', title: 'Notes', note: '' } };
  const items = [...buildIndex({ apps, dock: ['notes'] }), ...ownNoteItems([{ id: 'mine-1', text: 'Buy tangerines\nand limes', at: 1 }, { id: 'mine-2', text: ' ', at: 2 }], titleOf)];
  assert.equal(find(items, 'how the versions work')[0].id, 'note-versions');
  assert.equal(find(items, 'limes')[0].id, 'note-mine-1');
  assert.ok(!items.some(i => i.id === 'note-mine-2'));
  assert.ok(find(items, '', { scope: 'notes' }).every(i => i.open[0] === 'note'));
  assert.match(answer('is there a dev log').text[0], /Notes/);
});
