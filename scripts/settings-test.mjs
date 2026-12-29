/**
 * The OS's settings (systemStore.js) and what Settings reports of a device
 * (machine.js): what's kept, what a damaged store does, and the names shown.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const store = new Map();
globalThis.localStorage ??= {
  getItem: k => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};

const { aheadText, browserName, gpuName, sizeText } = await import('../components/mac/machine.js');
const { timeText } = await import('../components/mac/status.js');

test('settings: only what should last is kept, and a bad value is dropped', async () => {
  const had = globalThis.window;
  globalThis.window = globalThis.window ?? {};
  try {
    localStorage.setItem('abg-os', JSON.stringify({ clock: '24', magnify: 'huge', textSize: 9, wifi: false }));
    const { getSystem, resetSystem, setSystem, systemChanged } = await import('../components/mac/systemStore.js');
    const { osReduceMotion, wallpaperCalm } = await import('../components/mac/motionStore.js');
    const { appZoom, fitText } = await import('../components/mac/zoomStore.js');
    assert.equal(getSystem().clock, '24');
    assert.equal(getSystem().magnify, 'large');
    assert.equal(getSystem().textSize, null, 'none picked: whatever suits the screen');
    assert.equal(getSystem().wifi, true, 'Wi-Fi lasts the visit only');

    setSystem({ liveWallpaper: false, brightness: 0, textSize: 2 });
    assert.equal(wallpaperCalm(), true);
    assert.equal(osReduceMotion(), false, 'a still wallpaper leaves the OS moving');
    assert.equal(appZoom('mail'), 1.3);
    fitText(2.9);
    assert.equal(appZoom('mail'), 1.3, 'a size picked is kept on any screen');
    fitText(5);
    assert.deepEqual(JSON.parse(localStorage.getItem('abg-os')), { liveWallpaper: false, textSize: 2, clock: '24' }, 'never the brightness: a dark screen must not outlast the visit');

    resetSystem();
    assert.equal(systemChanged(getSystem()), false);
    assert.equal(wallpaperCalm(), false);
    assert.equal(appZoom('mail'), 1);
    assert.equal(localStorage.getItem('abg-os'), null);
  } finally {
    if (had === undefined) delete globalThis.window;
  }
});

test('settings: graphics and browser names, as a person would say them', () => {
  assert.equal(gpuName('ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)'), 'Apple M4');
  assert.equal(gpuName('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002503) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'NVIDIA GeForce RTX 3060');
  assert.equal(gpuName('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'Intel Iris Xe Graphics');
  assert.equal(gpuName('Adreno (TM) 618'), 'Adreno 618');
  assert.equal(gpuName('Mali-G78'), 'Mali-G78');
  assert.equal(gpuName('Apple GPU'), 'Apple GPU');
  assert.equal(gpuName('GeForce GTX 980, or similar'), 'GeForce GTX 980');
  assert.equal(gpuName(null), null);
  const chrome = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36';
  assert.equal(browserName(chrome), 'Chrome 148');
  assert.equal(browserName(`${chrome} Edg/148.0.0.0`), 'Edge 148');
  assert.equal(browserName('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'), 'Safari 26.1');
  assert.equal(browserName('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/148.0 Mobile/15E148 Safari/604.1'), 'Chrome 148');
  assert.equal(browserName('Mozilla/5.0 (X11; Linux; rv:150.0) Gecko/20100101 Firefox/150.0'), 'Firefox 150');
});

test('settings: until a text size is picked, it suits how large the screen is shown', async () => {
  const { appZoom, fitText, setBaseZoom, stepAppZoom } = await import('../components/mac/zoomStore.js');
  setBaseZoom(null);
  // px per mm of the device: a phone, a 1440 × 900 laptop, a large monitor.
  for (const [k, size] of [[2.93, 1.5], [3.71, 1.15], [5, 1], [1.5, 1.5]]) {
    fitText(k);
    assert.equal(appZoom('notes'), size, `${k} px/mm`);
  }
  stepAppZoom('mail', -1);
  fitText(3.71);
  assert.equal(appZoom('mail'), 1.3, "an app's own zoom outlasts a resize");
  assert.equal(appZoom('notes'), 1.15);
});

test('settings: the clock and India’s distance from it', () => {
  const at = new Date('2026-12-25T18:05:00Z');
  assert.match(timeText(at, '24', { timeZone: 'Asia/Kolkata' }), /^23.35$/);
  assert.match(timeText(at, '12', { timeZone: 'Asia/Kolkata' }), /^11.35/);
  assert.match(timeText(at, '12', { timeZone: 'Asia/Kolkata', short: true }), /^11.35$/);
  assert.equal(aheadText(300), '10 h 30 min ahead of you');
  assert.equal(aheadText(-330), 'the same time as you');
  assert.equal(aheadText(-540), '3 h 30 min behind you');
  assert.equal(sizeText(41_200_000), '41 MB');
});
