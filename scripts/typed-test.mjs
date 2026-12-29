/**
 * What people type (components/mac/typed.js) and the room made for their
 * keyboard (keyboard.js): nothing is cut in half, hidden or mistaken for
 * something else, and the field being typed in is never under the keyboard.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { makeRoom } from '../components/mac/keyboard.js';
import { parseNotes, titleOf, LONGEST } from '../components/mac/notesStore.js';
import { calc } from '../components/mac/spotlightMath.js';
import { plain } from '../components/mac/spotlightSearch.js';
import { asTyped, clean, columns, composing, cut, letters, oneLine, own, shows, whole, wordsOf, wrap } from '../components/mac/typed.js';

const FAMILY = '👨‍👩‍👧‍👦';
const NASTY = [FAMILY, '🇮🇳', '👍🏽', '❤️', '1️⃣', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', 'नमस्ते', 'é', 'مرحبا', '日本語', 'Z͑ͫ̓ͪ̂ͫ̽͏̴̙̤'];

test('typed: a cut never leaves half a character', () => {
  for (const c of NASTY) {
    const text = c.repeat(6);
    const of = letters(text);
    assert.equal(of.join(''), text);
    for (let max = 0; max <= text.length; max += 1) {
      const out = cut(text, max);
      assert.ok(out.length <= max && text.startsWith(out));
      assert.equal(whole(out), out, `${c} cut at ${max}`);
      if (max >= of[0].length) assert.deepEqual(letters(out), of.slice(0, letters(out).length), `${c} cut at ${max}`);
    }
  }
  assert.equal(cut('plain', 80), 'plain');
  assert.equal(letters(FAMILY).length, 1);
});

test('typed: the same without Intl.Segmenter (older browsers)', async () => {
  const had = Intl.Segmenter;
  Intl.Segmenter = undefined;
  try {
    const old = await import('../components/mac/typed.js?old');
    for (const c of ['👨‍👩‍👧‍👦', '👍🏽', '❤️', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', 'é']) assert.deepEqual(old.letters(`${c}a${c}`), [c, 'a', c]);
    assert.deepEqual(old.letters('🇮🇳🇫🇷'), ['🇮🇳', '🇫🇷']);
  } finally {
    Intl.Segmenter = had;
  }
});

test('typed: what is hidden goes, what is written stays', () => {
  assert.equal(clean('a\u0000b\u202ec\ufeff\u200bd\r\ne\u2028f\tg'), 'abcd\ne\nf\tg');
  assert.equal(whole('a\ud83d b\ude00\ude00c'), 'a bc');
  for (const c of NASTY) assert.equal(clean(c), c);
  assert.equal(clean('می‌خواهم'), 'می‌خواهم'); // Persian needs its joiner
  assert.equal(oneLine('  a\n\n b\u00a0c '), 'a b c');
  for (const blank of ['', ' \n', '\u200b', '\u2800', '\u3164', '\u200d\ufe0f']) assert.equal(shows(blank), false);
  for (const c of [...NASTY, '.', '0']) assert.ok(shows(c), c);
});

test('typed: a phone’s prettier characters are the plain ones', () => {
  assert.equal(asTyped('“hi” ‘there’ ＬＳ\u00a0１２'), '"hi" \'there\' LS 12');
  assert.equal(asTyped('٠٥٠٩ ०५०९ ۰۵۰۹ ๐๕'), '0509 0509 0509 05');
  assert.deepEqual(wordsOf('cat “about.txt”'), ['cat', 'about.txt']);
  assert.deepEqual(wordsOf('base64 —decode aGk='), ['base64', '--decode', 'aGk=']);
  assert.deepEqual(wordsOf("echo it’s 'two words' \"\" — ok"), ['echo', "it's", 'two words', '—', 'ok']);
  assert.deepEqual(wordsOf('   '), []);
  assert.equal(calc('１２×２'), 24);
  assert.equal(calc('5² + 1'), 26);
  assert.equal(calc('10 — 4'), 6);
  assert.equal(plain('Résumé’s ＡＢ'), 'resumes ab');
});

test('typed: columns, and lines that fit them', () => {
  assert.deepEqual([FAMILY, '🇮🇳', '日本', 'abc', 'é', '❤️'].map(columns), [2, 2, 4, 3, 1, 2]);
  const long = `${'x'.repeat(70)} ${'😀'.repeat(30)} and some words after it`;
  const lines = wrap(long, 32);
  assert.ok(lines.every(l => columns(l) <= 32));
  assert.equal(lines.join('').replace(/ /g, ''), long.replace(/ /g, ''));
  assert.deepEqual(wrap('', 32), ['']);
});

test('typed: a name every object has is not an answer', () => {
  for (const k of ['constructor', '__proto__', 'toString']) assert.equal(own({ a: 1 }, k), undefined);
  assert.equal(own({ a: 1 }, 'a'), 1);
  assert.ok(composing({ nativeEvent: { isComposing: true } }) && composing({ keyCode: 229 }));
  assert.ok(!composing({ nativeEvent: { isComposing: false }, keyCode: 13 }));
});

test('typed: notes’ titles and what a browser kept', () => {
  assert.equal(titleOf({ text: '\u200b\n \n  🎉 Party\u202e time ' }), '🎉 Party time');
  assert.equal(titleOf({ text: '\u200b' }), 'New note');
  const t = titleOf({ text: FAMILY.repeat(20) });
  assert.ok(t.length <= 80 && letters(t).every(c => c === FAMILY));
  const [n] = parseNotes(JSON.stringify([{ id: 'mine-1', text: `${'a'.repeat(LONGEST - 1)}😀`, at: 1 }]));
  assert.equal(n.text, 'a'.repeat(LONGEST - 1));
});

test('keyboard: the screen clears it, or what it covers is counted', () => {
  // A phone's Duo, as measured: all of it fits over the keyboard.
  assert.deepEqual(makeRoom({ top: 266, bottom: 721, from: 0, to: 498, foot: 915 }), { lift: 235, covered: 0 });
  // Chrome has pushed the page up 300 px itself: the top comes back.
  assert.deepEqual(makeRoom({ top: 266, bottom: 721, from: 300, to: 798, foot: 915 }), { lift: -46, covered: 0 });
  // An iPad's laptop: up to the top of the window, and the rest counted.
  assert.deepEqual(makeRoom({ top: 70, bottom: 725, from: 0, to: 420, foot: 820 }), { lift: 58, covered: 247 });
  // A keyboard too short to reach the screen moves nothing.
  assert.deepEqual(makeRoom({ top: 100, bottom: 400, from: 0, to: 600, foot: 900 }), { lift: 0, covered: 0 });
});
