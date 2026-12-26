/** (2026-12-26) The glass's layout boxes, read back through the device's tilt. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homographyOf, quadMatrix, unprojectBox } from '../components/mac/quadMatrix.js';

const bounds = (H, [l, t, r, b], ox, oy) => {
  const p = [[l, t], [r, t], [r, b], [l, b]].map(([x, y]) => {
    const w = H[6] * x + H[7] * y + 1;
    return [ox + (H[0] * x + H[1] * y + H[2]) / w, oy + (H[3] * x + H[4] * y + H[5]) / w];
  });
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  const left = Math.min(...xs), top = Math.min(...ys);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
};

test('unprojectBox gives back a box from its projected bounds', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const W = 626, HH = 880;
  let worst = 0;
  for (let n = 0; n < 3000; n++) {
    // The device's screen as the desk shows it: turned, leaning, foreshortened.
    const s = 0.4 + rnd(), j = () => (rnd() - 0.5) * 70 * s;
    const q = [40 + j(), 90 + j(), 40 + W * s + j(), 90 + j(), 40 + W * s + j(), 90 + HH * s + j(), 40 + j(), 90 + HH * s + j()];
    const H = homographyOf(quadMatrix(W, HH, q));
    const l = rnd() * (W - 12), t = rnd() * (HH - 12);
    const box = [l, t, l + 4 + rnd() * (W - l - 4), t + 4 + rnd() * (HH - t - 4)];
    const got = unprojectBox(bounds(H, box, 3, -5), H, 3, -5);
    assert.ok(got, `no box for ${q}`);
    worst = Math.max(worst, Math.abs(got.left - box[0]), Math.abs(got.top - box[1]), Math.abs(got.left + got.width - box[2]), Math.abs(got.top + got.height - box[3]));
  }
  assert.ok(worst < 1e-3, `worst ${worst} px`);
});

test('homographyOf refuses what quadMatrix never writes', () => {
  assert.equal(homographyOf('none'), null);
  assert.equal(homographyOf('scale(2)'), null);
  assert.equal(homographyOf(''), null);
});
