/**
 * (2026-12-29) What people type, made safe to cut, count and compare. Pure,
 * so the mail route uses it too (scripts/typed-test.mjs).
 *
 * A character on screen can be many in JavaScript (a family emoji is 11, a
 * flag 4, "é" sometimes 2), so cutting text by length can leave half of one:
 * "�", or a family short of a child. Phones also swap what's typed for
 * something prettier: “curly quotes”, a — for --, full-width letters.
 */
const JOINER = /^[\p{M}\u200d\ufe0e\ufe0f\u{1f3fb}-\u{1f3ff}\u{e0020}-\u{e007f}]$/u;
const FLAG = /^[\u{1f1e6}-\u{1f1ff}]$/u;
let segmenter;

/** The characters as a reader counts them. */
export function letters(text) {
  segmenter ??= typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  if (segmenter) return Array.from(segmenter.segment(text), s => s.segment);
  // Older Safari and Firefox: near enough for emoji, flags and accents.
  const out = [];
  let flags = 0;
  for (const c of text) {
    const last = out[out.length - 1];
    const flag = FLAG.test(c);
    if (last !== undefined && (JOINER.test(c) || last.endsWith('\u200d') || (flag && flags % 2 === 1) || (c === '\n' && last === '\r'))) out[out.length - 1] += c;
    else out.push(c);
    flags = flag ? flags + 1 : 0;
  }
  return out;
}

/** At most `max` long (as `length` counts), never ending in half a character. */
export function cut(text, max) {
  if (text.length <= max) return text;
  let out = '';
  // A little past the end is enough to see whether the last one is whole.
  for (const c of letters(text.slice(0, max + 64))) {
    if (out.length + c.length > max) break;
    out += c;
  }
  // One "character" longer than all the room (a pile of accents): cut it.
  return out || whole(text.slice(0, max));
}

/** Without halves of characters, which some keyboards and pastes leave. */
export const whole = text => text.replace(/\p{Cs}/gu, '');

// Seen by nobody: control codes, and the marks that turn the text after them
// round. Not the joiners emoji, Hindi and Persian are written with.
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff]/g;
/** What's kept or sent: whole, its line ends all `\n`, nothing hidden in it. */
export const clean = text => whole(text).replace(/\r\n?|\u2028|\u2029/g, '\n').replace(HIDDEN, '');
/** On one line, for a title or a subject. */
export const oneLine = text => clean(text).replace(/\s+/g, ' ').trim();
/** Whether there's anything to see. */
export const shows = text => /[^\s\p{Cc}\p{Cf}\p{M}\u115f\u1160\u2800\u3164\uffa0]/u.test(text);

// Where each script's 0 is; its 9 is nine on.
const ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xe50, 0xed0, 0x1040, 0x17e0];
/** As a plain keyboard has it, for a command, a sum or a PIN: straight
 * quotes, plain digits and letters, ordinary spaces. */
export const asTyped = text =>
  clean(text)
    .replace(/[\uff01-\uff5e]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\u0660-\u17e9]/g, c => {
      const at = c.charCodeAt(0);
      const zero = ZEROS.find(z => at >= z && at < z + 10);
      return zero === undefined ? c : String(at - zero);
    })
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ');

/** A command's words: "in quotes" is one, and —flag is what became of --flag. */
export const wordsOf = line =>
  Array.from(asTyped(line).matchAll(/"([^"]*)"(?=\s|$)|'([^']*)'(?=\s|$)|\S+/g), m => m[1] ?? m[2] ?? m[0].replace(/^—(?=\w)/, '--').replace(/^–(?=\w)/, '-')).filter(Boolean);

const WIDE = /[\u1100-\u115f\u2e80-\u303e\u3041-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Emoji_Presentation}|\ufe0f/u;
/** How many columns a terminal gives it: two for an emoji or a CJK letter. */
export const columns = text => letters(text).reduce((n, c) => n + (WIDE.test(c) ? 2 : shows(c) || /\s/.test(c) ? 1 : 0), 0);

/** Lines no wider than `most`, broken at spaces, and in a word only if it must. */
export function wrap(text, most) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && columns(`${line} ${word}`) <= most) {
      line += ` ${word}`;
      continue;
    }
    if (line) out.push(line);
    line = '';
    for (const c of columns(word) > most ? letters(word) : [word]) {
      if (line && columns(line + c) > most) {
        out.push(line);
        line = '';
      }
      line += c;
    }
  }
  return [...out, line];
}

/** `map[key]`, but only what was put there: not `constructor` or `__proto__`. */
export const own = (map, key) => (Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined);

/** A press that's part of writing a word (Japanese, Chinese, accents), when
 * Return means "this one", not "go". */
export const composing = e => (e.nativeEvent ?? e).isComposing || e.keyCode === 229;
