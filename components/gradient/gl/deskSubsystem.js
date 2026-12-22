/**
 * (0.6.9) The desk's heavy half, out of the opening's chunk: the shaders
 * and mesh builders of the meadow, grass, flowers, trees, desk, laptop,
 * Duo, lamp and the things on the desk, and the device screen's
 * wallpaper and glass. MistCanvas.jsx loads it (`loadDeskSub`, as `D`)
 * once the opening's intro is done, or at once when it starts lower; every
 * pass that needs it waits (null) until it's in. Small constants stay
 * imported where they're used.
 */
export { GRASS_FRAGMENT, GRASS_LIVE_VERTEX, GRASS_VERTEX, GRASS_VERTS, grassRanges, LIVE_FRAGMENT } from './grassShader';
export { FLOWER_FRAGMENT, FLOWER_LIVE_VERTEX, FLOWER_VERTEX, FLOWER_VERTS, flowerRanges } from './flowerShader';
export { LONE_SHADOW, TREE_FRAGMENT, TREE_OPAQUE_FRAGMENT, TREE_STRIDE, TREE_VERTEX, treeLayout, treeRanges } from './treeShader';
export { DESK_FRAGMENT, DESK_STRIDE, DESK_VERTEX, deskLayout } from './deskShader';
export { LAPTOP_FRAGMENT, LAPTOP_STRIDE, LAPTOP_TEX, LAPTOP_VERTEX, laptopMesh, laptopTexels } from './laptopShader';
export { TABLET_FRAGMENT, TABLET_STRIDE, TABLET_TEX, TABLET_VERTEX, tabletMesh, tabletTexels } from './tabletShader';
export { LAMP_FRAGMENT, LAMP_STRIDE, LAMP_VERTEX, lampMesh } from './lampShader';
export { PROPS_FRAGMENT, PROPS_STRIDE, PROPS_VERTEX, STEAM_FRAGMENT, STEAM_VERTEX, STEAM_WISPS, propsMesh } from './propsShader';
export { MEADOW_FLOWERS, MEADOW_FLOWERS_FLAT, MEADOW_FOOT, MEADOW_LAWN_FLOWERS, MEADOW_LAWN_FRAGMENT, MEADOW_LAWN_VERTEX, MEADOW_PAINT, MEADOW_PAINT_FLAT, MEADOW_VERTEX } from './meadowShader';
export { MEADOW_SIZE, meadowTexels } from './meadowTexture';
export { BIRD_FRAGMENT, BIRD_VERTEX, jointsOf } from './birdShader';
export { BIRD_STRIDE, birdMesh } from './birdShape';
export { BIRD_BOUNDS, BIRD_INSTANCE, birdsAt } from './birdFlight';
export { butterfliesAt, butterflyMesh } from './butterflies';
export { firefliesAt, fireflyMesh } from './fireflies';
export { createWallpaper, WALLPAPER_PROGRAMS } from '../../mac/wallpaperShader';
export { createGlass, GLASS_PROGRAMS } from '../../mac/glassShader';
