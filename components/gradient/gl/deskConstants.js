/**
 * Small desk/meadow/grass/flower constants shared by MistCanvas.jsx and the
 * desk subsystem shaders. Kept in a zero-dependency module so MistCanvas does
 * not pull grassShader.js, flowerShader.js, meadowShader.js, treeShader.js,
 * treeLayout.js, or deskShader.js into the opening bundle before the first 3D
 * frame.
 */

export const GRASS = {
  // (0.4.16) Six rings, out to 51 m: the house's hill grows as full as the
  // desk's meadow from the approach. (0.5.6) Seven, out to 102 m: on the
  // plateau the blades run all the way to its edge (~90 m in front).
  rings: 7,
  // Cells per ring side, and the innermost ring's cell size (metres).
  side: 32,
  cell: 0.1,
  blades: 32,
  segments: 4,
  // Target blades per m² near the camera, and the fall-off (DENSITY / d²).
  cap: 600,
  density: 5000,
  // Metres from the camera past which the grass has faded out, and the
  // camera's height past which no blade is drawn at all.
  reach: 104,
  over: 32,
};

/** The grass's haze, metres: whole by the time the 0.2 meadow is all there
 * is (the camera starts the descent ~64 m up). */
export const GRASS_HAZE = [8, 58];

export const FLOWERS = {
  // (0.4.16) Six rings, out to 64 m: the flowers run the whole way from the
  // desk to the house (they stopped at 13 m, the bottom of the approach).
  rings: 6,
  // Cells per ring side, and the innermost ring's cell size (metres).
  side: 16,
  cell: 0.5,
  slots: 10,
  // Flowers per m² in a drift, and between drifts.
  drift: 7,
  stray: 0.5,
  // Metres from the camera over which they fade out (the painted flowers
  // fade in over the same).
  fade: [52, 64],
  // The drifts' scale (metres) in the meadow's texture: MEADOW_FLOWERS's.
  driftScale: 30,
};

/** The mist at the mountains' foot (MEADOW_FOOT): its top over the foot, a
 * share of the frame's height (least, plus as much again where it rises),
 * the ground-depth ratio it's thinned out by across the plain, its density. */
export const FOOT_MIST = { up: [0.012, 0.07], plain: 0.4, a: 0.78 };
