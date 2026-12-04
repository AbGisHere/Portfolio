// (0.6.8, 0.6.11) The meshes hold no triangle that can't show: none with
// two corners at one point (meshKit.js `quad`), and in the house no flat
// underside lying wholly inside the flat top it rests on (`dropHidden`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { houseLayout } from '../components/gradient/gl/houseMesh.js';
import { lampMesh } from '../components/gradient/gl/lampShader.js';
import { propsMesh } from '../components/gradient/gl/propsShader.js';
import { laptopMesh } from '../components/gradient/gl/laptopShader.js';
import { LEAF_TEMPLATES, leafTemplate } from '../components/gradient/gl/leafInstances.js';

const S = 9;
/** Triangles (by first number) with two corners at one point. */
function points(d, stride = S) {
  const bad = [];
  const at = (o, k) => [d[o + k * stride], d[o + k * stride + 1], d[o + k * stride + 2]];
  for (let o = 0; o < d.length; o += 3 * stride) {
    const [a, b, c] = [at(o, 0), at(o, 1), at(o, 2)];
    const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
    if (same(a, b) || same(b, c) || same(a, c)) bad.push(o);
  }
  return bad;
}

const house = houseLayout();

test('no triangle with two corners at one point: the house, the lamp, the desk things, the laptop', () => {
  assert.equal(points(house.data).length, 0, 'house');
  assert.equal(points(lampMesh().data).length, 0, 'lamp');
  assert.equal(points(propsMesh().data).length, 0, 'desk things');
  const lap = laptopMesh();
  assert.equal(points(lap.data, lap.data.length / lap.count).length, 0, 'laptop');
});

test('the leaf templates name no triangle twice over one corner', () => {
  for (const t of LEAF_TEMPLATES) {
    const { indices } = leafTemplate(...t);
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
      assert.ok(a !== b && b !== c && a !== c, `${t[0]} ${i / 3}`);
    }
  }
});

test('no flat underside of the house lies wholly inside a flat top at its height', () => {
  const d = house.data;
  const from = house.lawn * S;
  const flat = (o, sgn) => d[o + 1] === d[o + S + 1] && d[o + S + 1] === d[o + 2 * S + 1] && d[o + 4] * sgn > 0.999 && d[o + S + 4] * sgn > 0.999 && d[o + 2 * S + 4] * sgn > 0.999;
  const ups = new Map();
  for (let o = from; o < d.length; o += 3 * S) {
    if (!flat(o, 1)) continue;
    if (!ups.has(d[o + 1])) ups.set(d[o + 1], []);
    ups.get(d[o + 1]).push(o);
  }
  const inside = (px, pz, o) => {
    const s1 = (d[o + S] - d[o]) * (pz - d[o + 2]) - (d[o + S + 2] - d[o + 2]) * (px - d[o]);
    const s2 = (d[o + 2 * S] - d[o + S]) * (pz - d[o + S + 2]) - (d[o + 2 * S + 2] - d[o + S + 2]) * (px - d[o + S]);
    const s3 = (d[o] - d[o + 2 * S]) * (pz - d[o + 2 * S + 2]) - (d[o + 2] - d[o + 2 * S + 2]) * (px - d[o + 2 * S]);
    return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
  };
  let hidden = 0;
  for (let o = from; o < d.length; o += 3 * S) {
    if (!flat(o, -1)) continue;
    const under = ups.get(d[o + 1]);
    if (under?.some(u => inside(d[o], d[o + 2], u) && inside(d[o + S], d[o + S + 2], u) && inside(d[o + 2 * S], d[o + 2 * S + 2], u))) hidden++;
  }
  assert.equal(hidden, 0, 'hidden undersides left');
});
