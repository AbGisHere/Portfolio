import { createHash } from 'node:crypto';

const curly = t => t.replace(/(^|[\s(])"/g, '$1“').replace(/"/g, '”').replace(/'/g, '’');

/**
 * The list the CTF opens to, from EasterEggs.md: every egg (`- **…**`) has
 * the visitor's lines under it, `  > **Title** what to do and what happens`.
 * Returns [[section, [[title, text], …]], …] and its version.
 */
export function eggGuide(md) {
  const eggs = [];
  let section = '';
  let egg = null; // the last egg still without a line
  const missing = () => {
    if (egg) throw new Error(`EasterEggs.md: no visitor's line under "${egg}"`);
  };
  for (const line of md.split('\n')) {
    const h = line.match(/^#{2,3} (.+)/);
    const b = line.match(/^- \*\*(.+)/);
    const q = line.match(/^ {2}> \*\*(.+?)\*\* (.+)$/);
    if (h || b) missing();
    if (h) section = h[1].replace(/\s*\(.*\)\s*$/, '');
    if (b) egg = b[1].slice(0, 40);
    if (!q) continue;
    if (eggs.at(-1)?.[0] !== section) eggs.push([section, []]);
    eggs.at(-1)[1].push([curly(q[1]), curly(q[2])]);
    egg = null;
  }
  missing();
  return { eggs, v: createHash('sha256').update(JSON.stringify(eggs)).digest('hex').slice(0, 12) };
}
