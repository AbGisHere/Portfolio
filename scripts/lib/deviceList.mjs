// The real devices the BrowserStack scripts run on (`device-profile`,
// `device-apps`, `devices`), one list so they can't drift: a spread of GPU
// families and of every OS version from Android 10 and iOS 14 on. Names are
// Automate's own (`npm run devices -- --list`).
//   profile  in device-profile's default ten (`--all` runs the lot)
//   side     also worth running on its side, where the laptop replaces the Duo
//   expect   'stills' where there's no WebGL2: the pictures of the scene, with
//            the OS on them (0.6.81), are right there
export const DEVICES = [
  // Adreno (Snapdragon), old to new: the 730 is the one whose linker
  // rejected the grass (0.3.1–0.3.3).
  { chip: 'Adreno 730 (Snapdragon 8 Gen 1)', deviceName: 'Samsung Galaxy S22 Ultra', osVersion: '12.0', browserName: 'chrome' }, // (0.5.0) replaces the Redmi Note 11 (Adreno 610), retired 2026-11-12; no budget Adreno is left
  { chip: 'Adreno 619 (mid)', deviceName: 'Motorola Moto G71 5G', osVersion: '11.0', browserName: 'chrome', profile: true, side: true },
  { chip: 'Adreno 730', deviceName: 'OnePlus 11R', osVersion: '13.0', browserName: 'chrome', profile: true },
  { chip: 'Adreno 750', deviceName: 'OnePlus 13R', osVersion: '15.0', browserName: 'chrome' },
  { chip: 'Adreno 830', deviceName: 'Samsung Galaxy S25', osVersion: '15.0', browserName: 'chrome', profile: true, side: true },
  { chip: 'Adreno 840 or Xclipse 960', deviceName: 'Samsung Galaxy S26', osVersion: '16.0', browserName: 'chrome' },
  // Mali (most budget phones; Tensor) and Samsung's own Exynos GPUs, old
  // to new. Galaxy flagships ship with Exynos or Snapdragon by region: the
  // run records which one it got.
  { chip: 'Mali-G52 (old budget)', deviceName: 'Samsung Galaxy M32', osVersion: '11.0', browserName: 'chrome', profile: true, side: true },
  { chip: 'Mali-G77 or Adreno 650 (Android 10)', deviceName: 'Samsung Galaxy S20', osVersion: '10.0', browserName: 'chrome' },
  { chip: 'Mali-G78 or Adreno 660', deviceName: 'Samsung Galaxy S21', osVersion: '11.0', browserName: 'chrome', profile: true },
  { chip: 'Mali-G78 (Tensor G1)', deviceName: 'Google Pixel 6', osVersion: '12.0', browserName: 'chrome' },
  { chip: 'Xclipse 920 or Adreno 730', deviceName: 'Samsung Galaxy S22', osVersion: '12.0', browserName: 'chrome', side: true },
  { chip: 'Mali-G710 (Tensor G2)', deviceName: 'Google Pixel 7', osVersion: '13.0', browserName: 'chrome', profile: true, side: true },
  { chip: 'Xclipse 940 or Adreno 750', deviceName: 'Samsung Galaxy S24', osVersion: '14.0', browserName: 'chrome' },
  { chip: 'Mali-G715 (Tensor G4)', deviceName: 'Google Pixel 9', osVersion: '15.0', browserName: 'chrome' },
  // PowerVR: old (budget MediaTek) and new (Tensor G5 on).
  { chip: 'Mali-G715 (Tensor G3)', deviceName: 'Google Pixel 8', osVersion: '14.0', browserName: 'chrome' }, // (0.5.0) replaces the Vivo Y21 (PowerVR), retired 2026-11-12; no PowerVR is left
  { chip: 'PowerVR (Tensor G5)', deviceName: 'Google Pixel 10', osVersion: '16.0', browserName: 'chrome', profile: true, side: true },
  { chip: 'Tensor G6', deviceName: 'Google Pixel 11', osVersion: '17.0', browserName: 'chrome' },
  // Android tablets, old to new.
  { chip: 'Adreno 730 (tablet, Android 12)', deviceName: 'Samsung Galaxy Tab S8', osVersion: '12.0', browserName: 'chrome' }, // (0.5.0) replaces the Tab S7, retired 2026-11-12
  { chip: 'Adreno 619 (budget tablet)', deviceName: 'Samsung Galaxy Tab A9 Plus', osVersion: '14.0', browserName: 'chrome', profile: true, side: true },
  { chip: 'Mali-G925 (tablet)', deviceName: 'Samsung Galaxy Tab S11', osVersion: '16.0', browserName: 'chrome', side: true },
  // Samsung Internet, Samsung's own browser.
  { chip: 'Adreno 740 (Samsung Internet)', deviceName: 'Samsung Galaxy S23', osVersion: '13.0', browserName: 'samsung', side: true },
  // Apple, newest to oldest. WebGL2 arrived in iOS 15: the ones before it
  // must get the layered fallback.
  { chip: 'Apple A20 (iOS 27)', deviceName: 'iPhone 18 Pro', osVersion: '27', browserName: 'safari', side: true },
  { chip: 'Apple A16 (iOS 26)', deviceName: 'iPhone 15', osVersion: '26', browserName: 'safari', profile: true, side: true },
  { chip: 'Apple A15 (iOS 16)', deviceName: 'iPhone 13', osVersion: '16', browserName: 'safari', profile: true, side: true },
  { chip: 'Apple A15 (iOS 15)', deviceName: 'iPhone SE 2022', osVersion: '15', browserName: 'safari', side: true },
  { chip: 'Apple M4 (iPad Pro, iPadOS 26)', deviceName: 'iPad Pro 13 2025', osVersion: '26', browserName: 'safari', side: true },
  { chip: 'Apple A14 (iPad, iPadOS 16)', deviceName: 'iPad 10th', osVersion: '16', browserName: 'safari', side: true },
  { chip: 'Apple A13 (iPad, iPadOS 15)', deviceName: 'iPad 9th', osVersion: '15', browserName: 'safari', side: true },
  { chip: 'Apple A18 (iOS 18)', deviceName: 'iPhone 16e', osVersion: '18', browserName: 'safari' }, // (0.5.0) replaces the iPhone 11 (iOS 13), retired 2026-11-12; nothing under iOS 14 is left
  { chip: 'Apple A14 (iOS 14, no WebGL2)', deviceName: 'iPhone 12', osVersion: '14', browserName: 'safari', expect: 'stills' },
  { chip: 'Apple A12Z (iPad, iPadOS 14, no WebGL2)', deviceName: 'iPad Pro 12.9 2020', osVersion: '14', browserName: 'safari', expect: 'stills' },
  // (0.6.80) What the list left out: iOS 17, Android 17 on a Samsung, the
  // newest tablets, an iPad mini.
  { chip: 'Adreno 740 (Android 14)', deviceName: 'OnePlus 12R', osVersion: '14.0', browserName: 'chrome' },
  { chip: 'Adreno 830 (Android 17)', deviceName: 'Samsung Galaxy S25', osVersion: '17.0', browserName: 'chrome' },
  { chip: 'tablet, Android 15', deviceName: 'Samsung Galaxy Tab S10 Plus', osVersion: '15.0', browserName: 'chrome' },
  { chip: 'tablet, Android 17', deviceName: 'Samsung Galaxy Tab S12 Plus', osVersion: '17.0', browserName: 'chrome' },
  { chip: 'Apple A14 (iOS 17)', deviceName: 'iPhone 12', osVersion: '17', browserName: 'safari' },
  { chip: 'Apple A19 (iOS 26)', deviceName: 'iPhone 17', osVersion: '26', browserName: 'safari' },
  { chip: 'Apple A16 (iOS 27)', deviceName: 'iPhone 15', osVersion: '27', browserName: 'safari' },
  { chip: 'iPad mini (iPadOS 27)', deviceName: 'iPad Mini 2026', osVersion: '27', browserName: 'safari', side: true },
];
