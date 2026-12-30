/** (0.6.82) The windows as the device under them changes (windowStore.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { boxIn, getWindows, layOutAt, moveApp, openApp, toggleZoom } from '../components/mac/windowStore.js';

const POINTS = { about: { w: 740, h: 580 }, browser: { w: 820, h: 540 } };
const at = scale => app => ({ w: POINTS[app].w * scale, h: POINTS[app].h * scale });
const LAPTOP = { x: 0, y: 12, w: 470, h: 250, fh: 290, gap: 3, scale: 0.31 };
const DUO = { x: 0, y: 10, w: 215, h: 360, fh: 360, gap: 3, scale: 0.41 };
const box = app => getWindows().windows.find(w => w.app === app);

test('windows: a phone turned on its side keeps each device its own box', () => {
  layOutAt('duo', DUO.scale, DUO, at(DUO.scale));
  openApp('about', { ...POINTS.about, max: true }, DUO);
  const upright = { ...box('about') };

  // On its side: full screen still, and un-zoomed it's the laptop's own size.
  layOutAt('laptop', LAPTOP.scale, LAPTOP, at(LAPTOP.scale));
  assert.equal(box('about').max, true);
  toggleZoom('about');
  const r = boxIn(box('about'), LAPTOP);
  assert.ok(Math.abs(r.w - 740 * 0.31) < 1, `${r.w} wide`);
  assert.ok(r.x >= 0 && r.x + r.w <= LAPTOP.w && r.y >= LAPTOP.y && r.y + r.h <= LAPTOP.y + LAPTOP.h);
  moveApp('about', 20, 30);

  // Upright and back: both as they were left.
  layOutAt('duo', DUO.scale, DUO, at(DUO.scale));
  for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(box('about')[k] - upright[k]) < 1e-6, k);
  layOutAt('laptop', LAPTOP.scale, LAPTOP, at(LAPTOP.scale));
  assert.ok(Math.abs(box('about').x - 20) < 1e-6 && Math.abs(box('about').y - 30) < 1e-6);

  // The same device shown larger: everything grows with it.
  const w = box('about').w;
  layOutAt('laptop', LAPTOP.scale * 2, { ...LAPTOP, scale: LAPTOP.scale * 2 }, at(LAPTOP.scale * 2));
  assert.ok(Math.abs(box('about').w - 2 * w) < 1e-6);
});
