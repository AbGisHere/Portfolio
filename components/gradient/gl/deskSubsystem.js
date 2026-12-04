/**
 * (0.6.9) The desk's heavy half, out of the opening's chunk: the shaders
 * and mesh builders of the meadow, grass, flowers, trees, desk, laptop,
 * Duo, lamp and the things on the desk, and the device screen's
 * wallpaper and glass. MistCanvas.jsx loads it (`loadDeskSub`, as `D`)
 * once the opening's intro is done, or at once when it starts lower; every
 * pass that needs it waits (null) until it's in. Small constants stay
 * imported where they're used.
 */
export { GRASS_FRAGMENT, GRASS_VERTEX } from './grassShader';
export { FLOWER_FRAGMENT, FLOWER_VERTEX } from './flowerShader';
export { TREE_FRAGMENT, TREE_OPAQUE_FRAGMENT, TREE_VERTEX } from './treeShader';
export { DESK_FRAGMENT, DESK_VERTEX, deskLayout } from './deskShader';
export { LAPTOP_FRAGMENT, LAPTOP_VERTEX, laptopMesh, laptopTexels } from './laptopShader';
export { TABLET_FRAGMENT, TABLET_VERTEX, tabletMesh, tabletTexels } from './tabletShader';
export { LAMP_FRAGMENT, LAMP_VERTEX, lampMesh } from './lampShader';
export { PROPS_FRAGMENT, PROPS_VERTEX, STEAM_FRAGMENT, STEAM_VERTEX, propsMesh } from './propsShader';
export { MEADOW_FLOWERS, MEADOW_FLOWERS_FLAT, MEADOW_FOOT, MEADOW_LAWN_FRAGMENT, MEADOW_LAWN_VERTEX, MEADOW_PAINT, MEADOW_PAINT_FLAT, MEADOW_VERTEX } from './meadowShader';
export { meadowTexels } from './meadowTexture';
export { createWallpaper } from '../../mac/wallpaperShader';
export { createGlass } from '../../mac/glassShader';
