/**
 * Settings' panes, in their groups: read by its sidebar (SettingsApp.jsx)
 * and by Spotlight (spotlightSearch.js). `find`: other words for what's in
 * one; `laptop`: not on the Duo.
 */
export const PANES = [
  [
    { id: 'wifi', title: 'Wi-Fi', find: 'network internet password firefly meadow' },
    { id: 'bluetooth', title: 'Bluetooth', find: 'devices pair mug lamp headphones pin' },
    { id: 'focus', title: 'Focus', find: 'do not disturb notifications quiet island' },
  ],
  [
    { id: 'appearance', title: 'Appearance', find: 'dark light mode theme night day wallpaper live reduce motion accessibility' },
    { id: 'dock', title: 'Dock', find: 'magnification hide icons', laptop: true },
    { id: 'display', title: 'Display', find: 'brightness text size zoom resolution colour accessibility' },
    { id: 'clock', title: 'Date & Time', find: 'clock 24-hour 12-hour time zone india menu bar' },
  ],
  [
    { id: 'battery', title: 'Battery', find: 'power energy charge reduce motion' },
    { id: 'privacy', title: 'Privacy', find: 'storage cookies analytics data remove clear cache' },
    { id: 'machine', title: 'About This Device', find: 'version graphics gpu browser memory reset processor' },
  ],
];
