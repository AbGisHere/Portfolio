import { LAPTOP } from '../gradient/gl/laptopShape';

/**
 * (0.6.1) The OS's geometry, in the laptop's own millimetres, so the /mac
 * preview is the desk's screen and nothing is drawn to its own measure.
 *
 * The screen (laptopShape.js, 0.4.54): 302.3 × 197.9 mm, corners 6.6 mm.
 * The Dynamic Island (laptopShader.js, 0.4.54): a pill 11.8 × 5.9 mm, its
 * middle 4.8 mm under the screen's top edge, the camera 2.8 mm right of
 * its middle. Every other curve in the OS is concentric with the screen's
 * corner: a shape inset `d` from an edge gets radius `R - d`, floored at a
 * full pill for small things.
 */
export const MM = {
  w: LAPTOP.screen.w * 1000,
  h: LAPTOP.screen.h * 1000,
  r: LAPTOP.screen.r * 1000,
  island: { w: 11.8, h: 5.9, cy: 4.8, cam: 2.8, lens: 0.8 },
};

/** The menu bar: as tall as the island, with the island's top gap below it too. */
MM.bar = MM.island.cy * 2;

/** (2026-12-26) What one of the OS's px measures (MacDesktop.module.css, `--os-scale`). */
export const osScale = el => parseFloat(getComputedStyle(el).getPropertyValue('--os-scale')) || 1;
