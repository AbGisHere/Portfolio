// (0.6.9) Every name MistCanvas.jsx reads from the desk's chunk (`D.x`,
// `deskSubProgram(…, 'VS', 'FS')`) is one deskSubsystem.js exports, and is
// no longer imported statically (which would pull it back into the
// opening's chunk).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../components/gradient/gl/deskSubsystem.js';

const src = readFileSync(new URL('../components/gradient/gl/MistCanvas.jsx', import.meta.url), 'utf8');

test('the desk chunk exports all MistCanvas reads from it, and only it', () => {
  const used = new Set([...src.matchAll(/(?<![\w$])D\.(\w+)/g)].map(m => m[1]));
  for (const m of src.matchAll(/deskSubProgram\('[^']*', '(\w+)', '(\w+)'/g)) used.add(m[1]).add(m[2]);
  assert.ok(used.size > 20, `${used.size} names`);
  for (const n of used) assert.ok(n in D, `deskSubsystem.js exports ${n}`);
  const statics = [...src.matchAll(/^import \{([^}]*)\} from/gm)].flatMap(m => m[1].split(',').map(x => x.trim().split(' as ').pop()));
  for (const n of used) assert.ok(!statics.includes(n), `${n} is imported statically too`);
});
