// Every shader program the atmosphere builds, as [name, vertex, fragment]:
// what `npm run devices` compiles and links on real phones. A new pass goes
// here in the same push (the unit test fails on any shader left out).
import { FRAGMENT, VERTEX } from '../../components/gradient/gl/mistShader.js';
import { CREST_FRAGMENT, CREST_VERTEX } from '../../components/gradient/gl/crestShader.js';
import { GRASS_FRAGMENT, GRASS_LIVE_VERTEX, GRASS_VERTEX, LIVE_FRAGMENT } from '../../components/gradient/gl/grassShader.js';
import { FLOWER_FRAGMENT, FLOWER_LIVE_VERTEX, FLOWER_VERTEX } from '../../components/gradient/gl/flowerShader.js';
import { TREE_FRAGMENT, TREE_OPAQUE_FRAGMENT, TREE_VERTEX } from '../../components/gradient/gl/treeShader.js';
import { DESK_FRAGMENT, DESK_VERTEX } from '../../components/gradient/gl/deskShader.js';
import { LAPTOP_FRAGMENT, LAPTOP_VERTEX } from '../../components/gradient/gl/laptopShader.js';
import { TABLET_FRAGMENT, TABLET_VERTEX } from '../../components/gradient/gl/tabletShader.js';
import { LAMP_FRAGMENT, LAMP_VERTEX } from '../../components/gradient/gl/lampShader.js';
import { HOUSE_DEPTH_FRAGMENT, HOUSE_DEPTH_SOLID_FRAGMENT, HOUSE_DEPTH_VERTEX, HOUSE_FRAGMENT, HOUSE_MIRROR_FRAGMENT, HOUSE_VERTEX, houseVariant } from '../../components/gradient/gl/houseShader.js';
import { HOUSE_SPLIT } from '../../components/gradient/gl/houseShape.js';
import { WATER_PROGRAMS } from '../../components/gradient/gl/poolWater.js';
import { BLOOM_PROGRAMS } from '../../components/gradient/gl/bloom.js';
import { BIRD_FRAGMENT, BIRD_VERTEX } from '../../components/gradient/gl/birdShader.js';
import { SHADOW_FRAGMENT, SHADOW_VERTEX } from '../../components/gradient/gl/houseShadow.js';
import { LIGHTMAP_PROGRAMS } from '../../components/gradient/gl/houseLightmap.js';
import { GLASS_PANE_FRAGMENT, GLASS_PANE_VERTEX, GLASS_WATER_FRAGMENT, GLASS_WATER_VERTEX } from '../../components/gradient/gl/houseGlass.js';
import { PROBE_BACKDROP_FRAGMENT, PROBE_BACKDROP_VERTEX } from '../../components/gradient/gl/mirrorProbe.js';
import { PROPS_FRAGMENT, PROPS_VERTEX, STEAM_FRAGMENT, STEAM_VERTEX } from '../../components/gradient/gl/propsShader.js';
import { PEAKS_ALL_FS, PEAKS_BAKE_FS, PEAKS_COARSE_FS, PEAKS_CONSTS_FS, PEAKS_GEO_FS, PEAKS_GEO_LEAN_FS, PEAKS_HOR_FS, PEAKS_LIT_FS, PEAKS_MIX_FS, PEAKS_VS } from '../../components/gradient/gl/peaksShader.js';
import { WALLPAPER_PROGRAMS } from '../../components/mac/wallpaperShader.js';
import { GLASS_PROGRAMS } from '../../components/mac/glassShader.js';
import { MEADOW_FLOWERS, MEADOW_FLOWERS_FLAT, MEADOW_FOOT, MEADOW_LAWN_FLOWERS, MEADOW_LAWN_FRAGMENT, MEADOW_LAWN_VERTEX, MEADOW_PAINT, MEADOW_PAINT_FLAT, MEADOW_VERTEX } from '../../components/gradient/gl/meadowShader.js';

export const PROGRAMS = [
  ['scene', VERTEX, FRAGMENT],
  ['peaks-shape', PEAKS_VS, PEAKS_GEO_FS],
  ['peaks-coarse', PEAKS_VS, PEAKS_COARSE_FS],
  ['peaks-horizon', PEAKS_VS, PEAKS_HOR_FS],
  ['peaks-shape-lean', PEAKS_VS, PEAKS_GEO_LEAN_FS],
  ['peaks-mix', PEAKS_VS, PEAKS_MIX_FS],
  ['peaks-lit', PEAKS_VS, PEAKS_LIT_FS],
  ['peaks-all', PEAKS_VS, PEAKS_ALL_FS],
  ['peaks-bake', PEAKS_VS, PEAKS_BAKE_FS],
  ['peaks-consts', PEAKS_VS, PEAKS_CONSTS_FS],
  ['crest', CREST_VERTEX, CREST_FRAGMENT],
  // (0.5.26, 0.5.28) Linked as the site does: vLive read back by transform feedback.
  ['grass', GRASS_VERTEX, GRASS_FRAGMENT],
  ['flowers', FLOWER_VERTEX, FLOWER_FRAGMENT],
  ['grass live', GRASS_LIVE_VERTEX, LIVE_FRAGMENT, ['vLive']],
  ['flowers live', FLOWER_LIVE_VERTEX, LIVE_FRAGMENT, ['vLive']],
  ['trees', TREE_VERTEX, TREE_FRAGMENT],
  ['trees-opaque', TREE_VERTEX, TREE_OPAQUE_FRAGMENT],
  ['desk', DESK_VERTEX, DESK_FRAGMENT],
  ['laptop', LAPTOP_VERTEX, LAPTOP_FRAGMENT],
  ['tablet', TABLET_VERTEX, TABLET_FRAGMENT],
  ['lamp', LAMP_VERTEX, LAMP_FRAGMENT],
  ['props', PROPS_VERTEX, PROPS_FRAGMENT],
  ['house', HOUSE_VERTEX, HOUSE_FRAGMENT],
  ['house-mirror', HOUSE_VERTEX, HOUSE_MIRROR_FRAGMENT],
  // (0.6.65) The same two by material, where programs link one at a time.
  ...HOUSE_SPLIT.map((parts, k) => [`house-part-${k}`, HOUSE_VERTEX, houseVariant(HOUSE_FRAGMENT, parts)]),
  ...HOUSE_SPLIT.map((parts, k) => [`house-mirror-part-${k}`, HOUSE_VERTEX, houseVariant(HOUSE_MIRROR_FRAGMENT, parts)]),
  ['house-depth', HOUSE_DEPTH_VERTEX, HOUSE_DEPTH_FRAGMENT],
  ['house-depth-solid', HOUSE_DEPTH_VERTEX, HOUSE_DEPTH_SOLID_FRAGMENT],
  ['house-shadow', SHADOW_VERTEX, SHADOW_FRAGMENT],
  ...LIGHTMAP_PROGRAMS,
  ['house-glass-pane', GLASS_PANE_VERTEX, GLASS_PANE_FRAGMENT],
  ['house-glass-water', GLASS_WATER_VERTEX, GLASS_WATER_FRAGMENT],
  ['probe-backdrop', PROBE_BACKDROP_VERTEX, PROBE_BACKDROP_FRAGMENT],
  ...WATER_PROGRAMS,
  ...BLOOM_PROGRAMS,
  ['birds', BIRD_VERTEX, BIRD_FRAGMENT],
  ['steam', STEAM_VERTEX, STEAM_FRAGMENT],
  ['meadow paint', MEADOW_VERTEX, MEADOW_PAINT],
  ['meadow paint flat', MEADOW_VERTEX, MEADOW_PAINT_FLAT],
  ['meadow lawn', MEADOW_LAWN_VERTEX, MEADOW_LAWN_FRAGMENT],
  ['meadow lawn flowers', MEADOW_LAWN_VERTEX, MEADOW_LAWN_FLOWERS],
  ['painted flowers', MEADOW_VERTEX, MEADOW_FLOWERS],
  ['painted flowers flat', MEADOW_VERTEX, MEADOW_FLOWERS_FLAT],
  ['foot mist', MEADOW_VERTEX, MEADOW_FOOT],
  // (0.6.6) The device screen's OS: the laptop's and the Duo's wallpaper, the glass.
  ...WALLPAPER_PROGRAMS,
  ...GLASS_PROGRAMS,
];
