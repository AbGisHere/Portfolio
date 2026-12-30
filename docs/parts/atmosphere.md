# The atmosphere

How the scene behind every page works: recipes, the two renderers, the
switch, the `0.2`, `0.3` and `0.4` cameras, the meadow and desk, and the
hooks the harness relies on. Read this
when changing the atmosphere; work on another part reads only the
interfaces it reaches (`sceneAt`, `sunSpot.js`, the descent store). Rules
for every session are in [`CLAUDE.md`](../../CLAUDE.md); history and
measurements in [`CHANGELOG.md`](../../CHANGELOG.md).

The page is one full-bleed scene. Since `0.5` the WebGL renderer opens on
the hills in 3D: a hero peak and its range, raymarched, in valley mist
under a physically lit sky with the real moon by night
(`components/gradient/peaks.js`, `gl/peaksShader.js`; in `sceneAt` as
`peaks`; `?peaks=0` gives the 2D opening), entered by the intro's tilt down
from the sky (`components/scroll/intro.js`, hooks below), and the same
mountains stand behind the desk and the house. Its switch is a timelapse:
the body going crosses the sky and sets as the other rises. The code is the
record for the 3D opening (`CLAUDE.md`'s release notes, `0.5.0`–`0.5.45`,
say where each piece lives). The device screen's OS (`0.6`) is drawn onto
the laptop and the Duo by the same renderer (`components/mac/`,
`drawDeviceScreen` in `MistCanvas.jsx`).

The rest of this section is the 2D scene, which the layered fallback still
draws whole: mountain ridges under drifting haze, with a
sun in the sky (at night a moon, with seas and craters). Clicking the sun
turns the sky: dusk → night (1.5s), the sun sets down-left behind the ridges
as the moon rises on the right, through a blue hour; night → dusk (4s), the
moon fades with the morning while the sun rises on the right and crosses the
sky, through dawn (.22), day (.58) and late afternoon (.8). The ridges
reshape and are relit the whole way. History and measurements: `CHANGELOG.md`.

**Nothing about the look lives in a renderer.** Each scene is a recipe, and
every value the source gradient studio exposes is a field on it:

| Studio panel            | Recipe field                              |
|-------------------------|-------------------------------------------|
| MOUNTAINS · Ranges      | `size` (3 + size/100 × 6; 33.3 → 5)       |
| MOUNTAINS · Horizon     | `glintHorizon`                            |
| MOUNTAINS · Peaks/Sharp | `mist.height` / `mist.sharp`              |
| ATMOSPHERE · Haze/Drift | `mist.haze` / `mist.drift`                |
| ATMOSPHERE · Sun        | `mist.sun` (% across the frame)           |
| Shuffle                 | `mist.seed` (ridge silhouette)            |
| COLOURS                 | `stops` + `divs`                          |
| FINISH · Noise          | `grain`                                   |
| (canvas, veil speed)    | `aspect` (2048×1494) / `speed`            |

Plus fields that are ours, not the studio's:

```js
body: 'sun',                        // or 'moon': which body this sky holds
idle: { seedDrift: 0.5, period: 60 }, // resting ridge "breathing" (GL)
transition: {                       // how a switch INTO this scene runs
  springRate: 1.25, ms: 4000,       // length; keep ms ≈ 5000 / springRate
  apex: 0.12,                       // top of the sun/moon arc, share of height
  via: [{ at: 0.22, stops: [...] }, ...], // skies passed on the way (six bands, like stops)
},
scroll: {                           // the 0.2 camera's time of day (camera.js)
  keys: [{ at: 0.5, stops: [...] }, ...], // palettes by `about`, like `via`
  body: { dx: -0.03, set: 0.1 },    // by about = 1: `set` radii below the horizon, `dx` left (share of height)
  haze: 32,                         // optional: `mist.haze` by about = 1 (thinner evening air)
  meadow: '#3E4466',                // the meadow's tint at the viewer's feet
  descent: { back, tilt, rise, ranges }, // optional: override DESCENT
},
```

## Renderers

Two renderers draw the same recipe; `AtmosphereField` picks one after mount
(WebGL where WebGL2 exists, else, from `0.6.81`, the stills below; the layered
one only for `?renderer=layers`), with the CSS backdrop covering
the gap. All are dynamically imported, so none is in first-load JS. Each
frame's scene (camera, palette, ridge placement and paint, bodies, ridge
light, meadow, sky, air) comes from one pure `sceneAt` (`scene.js`); a
renderer only maps it to uniforms or CSS. (The studio's SVG engine that GL
was ported from is in git history before `0.1.8`.)

**The WebGL renderer today** (`MistCanvas.jsx`, one WebGL2 context for the
whole site) draws far more than the 2D scene below:

- **The opening** is raymarched (`peaks.js`, `gl/peaksShader.js`): the
  terrain baked into heightmaps at load (the far ranges too, `BAKE.outer`),
  the shape and mist marched into float targets once per view, then lit from
  them, so a switch only relights. While the camera moves the march may run
  at a lower resolution and reproject the last frame (`?reproj=0` off); the
  frame it stops on is full size, refined in bands on slow GPUs.
  Its programs are compiled for phones that build them one at a time on
  the frame's own thread (Android has no parallel compiles), so each one
  counts (`0.6.55`): one shape pass (`peaks-shape`) and one light
  (`peaks-lit`) serve the near and the far plane (`uDepth`) and the rest's
  two parts as well as the one-pass composite (`uSplit`); the heavy
  functions sit at one call site each (`terrain()`'s noise layers in
  loops a never-set uniform keeps rolled, the march's one height call,
  `ground()` once), because GPU compilers inline every call.
- **The meadow, desk, house and pool** are meshes built in code, drawn in
  passes: the sun's shadow map, a depth and AO pass the frame reuses
  (`aoPass`), the frame itself, glass and water, the night's bloom. The
  desk's code is its own chunk (`deskSubsystem.js`, after the intro); the
  house's (`houseSubsystem.js`) and its data load on a first scroll or after
  8 s at the top (`houseMayLoad`). How the house is built, shipped and cached
  is in [`house.md`](house.md).
- **At rest** the opening redraws at 4 Hz (`PEAKS_REST_HZ`); the desk and
  pool keep a still frame of what doesn't move (`still`, `stillWorld`) and
  redraw the wind, water and birds over it, napping between rest draws
  (`restNap`).
- **The device screen** (0.6): the wallpaper and glass drawn into a texture
  on unit 9 for the laptop's or the Duo's screen (`drawDeviceScreen`), only
  on a change; the OS (`components/mac/`) is DOM laid over it, onto the
  corners the renderer publishes (`screenSpot.js`: `laptopScreenQuad` for
  `LaptopScreen.jsx`, `duoScreenQuad` and its own store for
  `DuoScreen.jsx`, `0.6.30`). The glass panes are measured from
  whichever OS is mounted (`getEmbedScreenEl`), at 1512 points wide on the
  laptop and 626 on the Duo; the Duo's wallpaper is its own tall
  composition (`RIBBONS_TALL`).
- **Loading** follows the order things are met: shaders compile in parallel
  and warm in idle time (`passPreparation.js`), paused during the intro
  (with parallel compiles, the desk's start in its tilt; nothing is built).
  At the landing the desk's programs are drawn once on the canvas, in the
  order the glide shows them, then the glide's views are rehearsed, then the
  frame target's pipelines are warmed (`warmCanvas`, `REHEARSE`,
  `warmDeskPipelines`; `0.6.62`), then the grass's and flowers' live
  passes, which first run at the desk (`warmLivePasses`; `0.6.63`).

The 2D scene's path, which the rest of this section describes, draws the
whole frame under `?peaks=0`; with the 3D opening its ridge work is skipped
where the peaks cover the frame (0.5.22).

- **WebGL, the 2D scene**, `components/gradient/gl/`. `mistGeometry.js` ports
  the studio's MIST maths one for one (ridge noise, `layout`, veil
  timings); `mistShader.js` composites sky → sun/moon glow and disc (two
  mid-switch) → per ridge (fill, blurred edge, crest rim, veil) → air →
  grain in one fragment shader; `MistCanvas.jsx` runs the spring and the
  switch clock. DPR is capped at 2 (`MAX_DPR`) and the frame at 4K's pixel
  count (`MAX_PIXELS`). Whenever the canvas is drawn below the device's
  pixels (that cap, a quality step, a DPR over 2), the grain leaves the
  shader for the layered renderer's overlay at device pixels
  (`grainLayer.js`, `0.2.11`): one-CSS-px noise scaled up goes soft, the
  rest of the scene doesn't (`npm run sharp`). Reduced motion freezes the
  veils and makes a switch a cut.
  - **Hidden ridges are skipped:** a front-to-back pre-pass starts the ridge
    loop at the nearest ridge that fully covers the pixel (6σ under its
    crest, where `Phi` clamps and the fill is exactly 1), with exact trims
    for fill, rim and veil. Any change must stay pixel-identical to the
    unskipped loop (`?off=skip`).
  - **Adaptive quality** (`adaptiveQuality.js`, pure, `npm run
    test:adaptive`): steps the DPR through `QUALITY` [1, .875, .75] when
    busy frames' median runs over 1.5× the refresh two windows (of 60) in a
    row, back up after 5 s with the p90 within 1.3×; a level that fails
    within 3 s is locked out until a resize; the first 2 s and 60 busy
    frames don't count. There is no step above the 4K cap: `0.2.11`
    measured native 5K/6K at 2–3× the GPU time, past a 120 Hz frame, for
    no sharper mountains. It learns the refresh at rest, so it's off under
    `?freeze=1` and reduced motion. Hold it with `?adapt=0` (1, capped)
    when comparing builds.
  - **Crests on the GPU:** `crestShader.js` renders the ridge outlines (one
    sample per device column) into an R32F texture. The studio's sin-based
    hash isn't portable in float32, so the shader never hashes:
    `hashTable.js` precomputes every hash in JS doubles, sized once for the
    camera's widest scale (`descentWidest`) and rebuilt only on resize or
    when the noise offset leaves its range. A frame is two draw calls.
    Without `EXT_color_buffer_float` (or with `?crest=cpu`) `layout` +
    `sampleCrest` run on the CPU; both paths must stay pixel-identical,
    also mid-drift (`?driftAt`).
  - **Idle drift:** `idle` breathes the seed ±`seedDrift` on a
    `period`-second sine at rest. Drift, wind and veils share one `IDLE_HZ`
    (30) tick; scroll, switches and the spring redraw every frame. Off
    under reduced motion and `?freeze=1`, and while off screen. For a
    switch the drift is kept per ridge (with its scroll gain) and fades on
    the switch's clock (`seedOffset()` = `orbit.drift × (1 − e)`); never
    fold it into the start seed as a bare offset (distant ranges jump).
    The fade (≤ 1.25) stays below the smallest seed advance (2.25).
  - **Lost context** (`0.6.81`): `AtmosphereField` shows the stills and
    retries WebGL every 2 s, up to 3 times, waiting while the page is hidden
    or the OS is in use (a window open, a field focused). Budget Adreno phones
    refuse a new context until the page is loaded again, so after the last try
    it reloads itself, once a tab, back to the same scroll
    (`sessionStorage['abg-back']`).
- **Stills (the fallback, `0.6.81`)**, `components/gradient/stills/`: pictures
  of the 3D scene itself, one per viewpoint, theme and frame shape (six shapes,
  `shapes.mjs`; the nearest is cropped to fill), crossfading along the scroll
  with a slight push in (none under reduced motion). A visitor fetches four,
  0.8–2 MB, the opening's first. `spots.js` (generated) says where the sun, the
  moon and the device's screen are in each, so the sun stays a button and the
  real OS is laid on the picture. The OS's glass has no WebGL then: its parts
  wear the CSS look they have over a window (`useGlassFlat`), and the few panes
  with none get `data-flat`. Rerun `npm run stills` when the scene's look
  changes; the unit test only knows whether a picture is missing.
- **Layered (the 2D scene, for the checks)**, `components/gradient/layers/`: stacked DOM layers
  in the shader's paint order (sky, glow and disc, per ridge a fill, light
  and rim, veil, then air and grain), composited rather than repainted.
  - **Colour lives in small canvases the compositor stretches** (`0.2.9`):
    vertical gradients 1×512 texels, radial ones 128², rims 1×1. A colour
    change redraws a few hundred texels, so a scroll frame rasters no
    tiles, and colours are exact every frame. Opaque body and sky canvases
    (`alpha: false`) let Chrome skip the tiles they cover. **Keep the
    tiled-layer budget small:** past Chrome's GPU memory, tiles drop out
    mid-scroll (the `0.2.6` regression: ~97 layers, ~537 MB at 1792×1120@2;
    now 20 tiled layers, ~60 MB). `npm run perf -- --gate` checks it under
    a capped GPU memory.
  - Each ridge's silhouette is an alpha mask `ridgeMasks.js` computes with
    the shader's own maths, as a PNG blob. **Decode each mask before CSS
    points at it**: Safari paints a still-loading mask as no mask and never
    repaints.
  - **One silhouette** through every switch (the scene it loaded with; only
    the light changes). Two masks per ridge (fill band and rim), built once
    for all nine ridges over their widest span under the camera, and rebuilt
    120 ms after a resize, never while scrolling. Masked layers keep their
    full mask width (a static crop), so a mask never re-rasters mid-scroll;
    only the opaque body canvases are cut to what's on screen.
  - **Under the camera** each ridge is a masked edge band plus a solid
    body in a camera wrapper (`translateY(foot − base) scale(s)`). At rest
    the world ranges stay in the DOM, posed at the descent's first frame,
    so the first scroll frame reveals nothing at once.
  - **Ridge light, exactly the shader's:** inside the band, the shaded
    fill, the unshaded fill at the light's falloff alpha, and a `screen`
    group of a static falloff canvas (`ridgeMasks.js`, 2 CSS px per texel)
    `multiply`-tinted by a one-row canvas of the light across x, moved by a
    transform: `screen(fill·S(F), L·F·toward)`. A scroll frame is one rAF
    paint: no React renders, no mask rebuilds.
  - Grain is a canvas at device pixels, drawn once per size (a CSS-pixel
    canvas stretched `pixelated` under the overlay blend cost ~50 fps).
  - At rest nothing runs on the main thread: the veils animate on Web
    Animations (compositor).
  - Accepted differences from GL: no idle drift or reshaping, no wind, an
    edge about s× narrower.

**Parity.** The two must look the same at rest, under the camera and
through a switch. `npm run parity` compares `layers` against `gl` over 7
viewports × 2 themes × `--scrolls` 0, .5, 1 (42 cases) and fails above a
mean of 2/255 or a p99 of 24. It held 42/42 from `0.2.9` (worst mean 0.96,
p99 4). Since `0.5.0` the layered scene still draws the 2D opening, so a case where
GL drew the 3D opening and only the mean or p99 fails is reported as a
**gap**, not a failure
([`scripts/README.md`](../../scripts/README.md)); console errors, overflow
and the hit target (within .02 px of the painted body) still fail it.
`npm run switch` checks no frame of a switch jumps (limit ×3). Both run in
`npm run qa`'s full tier.

**Shared, so the two can't drift:** `sceneAt` (`scene.js`), ridge paint
(`ridgePaint`, `rimWidth`, `grainOpacity`, `grainTexels` in
`mistGeometry.js`), colour maths (`colour.js`), the sky ramp (`skyRamp.js`),
the sun's look and `RIDGE_LIGHT` (`sunLook.js`), the moon's face
(`moonFace.js`), the switch (`orbit.js`), the camera and `ridgeLightAt`
(`camera.js`), and the painted body's position (`sunSpot.js`). Change the
look in the shared module, or in `mistShader.js` and the layered renderer
together, then re-run parity. **Keep `tanh`/`exp` arguments bounded in the
shader:** some GPUs (and SwiftShader) return NaN once `exp` overflows, which
blanked every ridge fill.

**Hooks** the page and renderers honour (the harness relies on them):

| Hook | Meaning |
|---|---|
| `?renderer=gl` / `stills` / `layers` | Force a renderer (default: GL where supported, else the stills) |
| `data-renderer` on the scene wrapper | Which one actually painted (a silent fallback shows here) |
| `?freeze=1` | Veils at rest phase (drift 0, full opacity); GL: no idle drift, no wind over the meadow |
| `?scroll=0.5` | Pin the descent's `about` (`components/scroll/descent.js`); the scroll layer then publishes nothing |
| `?grain=0` | No grain layer (grain is random per load) |
| `?desk=0.5` / `?contact=0.5` | Pin the descent's `desk` or `contact` stretch (the `0.3` and `0.4` cameras), as `?scroll` pins `about` |
| `?person=x,z,yaw,pose` | (`0.4.24`) Stand the walker (`personMesh.js`) at x, z (metres, on the ground or the hill), facing yaw (degrees), in `stand`, `stride` or `pass`, to judge its design in place; off without it (the walk isn't built) |
| `data-sun-cx` / `data-sun-cy` | Painted sun centre, CSS px |
| `data-sun-toggle` on the sun button | Stable selector for the harness (not `aria-pressed`: the button has none; its accessible name matches `/switch to/i`) |
| `data-busy` on the sun button | Set while a switch runs (clicks are ignored) |
| `data-lamp-toggle` on the lamp button | The desk lamp's control (0.3.11): hidden unless the lamp is in the frame; `data-busy` as the sun's, `data-dragging` while its top half is dragged |
| `?intro=0` | No opening intro (0.5.38): the page opens on the mountains, not tilting down from the sky. Also skipped under `?freeze=1`, a pinned scroll, reduced motion, `?peaks=0`, or a load below the top. `data-intro` on `<html>` reads `hold`, `tilt`, `done`; the harnesses' `sceneUrl` sets it. How the intro and a scroll pick their resolution is under "Resolution while moving" below |
| `?introhold=1` | The intro holds in the sky for good (0.5.40; `scripts/intro-backdrop.mjs` renders the backdrop stills from it). `--intro-p` on `<html>` is the loading line's progress, 0–1 |
| `sessionStorage['abg-intro-seen']` | A return visit in the same tab: the tilt runs 0.9 s, not 2.2 s |
| `localStorage['abg-trees']` | The copses' seed (0.3.11, `treeSeed.js`): kept across refreshes, drawn anew on a hard refresh; none under `?freeze=1` (the copses as placed) |
| `localStorage['abg-lamp']` | The lamp's dragged pose (`{ yaw, s, y }`); ignored under `?freeze=1` |
| `localStorage['abg-theme']` | `day` or `night`, read before first paint (a reload keeps it, but starts at the top: `history.scrollRestoration = 'manual'`, 0.3.11) |
| `data-seed` on the scene wrapper | The seed last painted (GL: drift included; only increases across switches) |
| `data-ready` on the layered scene | Set once its ridge masks are painted |
| `?crest=cpu` (GL) | Force the CPU crest path |
| `data-crest` on the scene wrapper (GL) | Which crest path ran: `gpu` or `cpu` |
| `?driftAt=0.25` (GL) | Pin the idle seed-drift offset, even with `?freeze=1`, to compare crest paths mid-drift |
| `?off=rim,veil` (GL) | Compile shader features out, for profiling (`OFF_FLAGS` in `mistShader.js`: `skip`, `wash`, `bodies`, `ridges`, `slope`, `light`, `rim`, `meadow`, `veil`, `air`, `grain`); `#define`s at the `// @defines` marker, no cost without the flag |
| `?bench=200` (GL) | Redraw the settled frame that many times, synced by a 1-px `readPixels`; writes `data-bench` and `data-bench-base` (a bare clear) on the scene wrapper, as "median p90" ms |
| `?adapt=0` (GL) | Hold full resolution (no adaptive quality) |
| `?cap=0` (GL) | Lift the 4K pixel cap (`MAX_PIXELS`): draw at native, still at most `MAX_DPR`. For `npm run sharp` |
| `?houseindexed=0` (GL, diagnostic) | Expand the indexed house for a drawArrays comparison; normal visitors use indexed drawing |
| `data-house-ready` on the scene wrapper (GL) | `true` once the house is built, uploaded and warmed (its programs, shadows and mirror probes); `window.__debugHouse()` gives the stage |
| `?peaks=0` (GL) | The 2D opening in place of the 3D one (no intro) |
| `data-opening`, `data-peaks-scale`, `data-frame-scale` on `<html>` (GL) | Which opening drew (`3d` or not); the scale the peaks and the frame drew at (1 at rest) |
| `data-grass-list`, `data-flower-list` on the scene wrapper (GL) | How many blades and flowers the desk's transform-feedback lists hold at rest (0.5.26, 0.5.28) |
| `?skyt=12` (GL) | Start the closing sky's clock (birds, clouds) there; with `?freeze=1`, stills at a given moment |
| `?dpr=1` (GL) | Cap the device pixel ratio, to cost a view on phones |
| `?profile=1` (GL) | Time each pass (`createPassProfiler`; `?profilegpu=0` CPU only, `?profileevery=` the sampling) |
| `?skip=<pass,…>`, `?hskip=<part,…>` (GL) | Skip whole passes (`scene`, `meadow`, `peaks-geo`, …) or parts of the house's shading, to cost them on phones; the picture is wrong on purpose |
| `?<part>=0` (GL) | Leave a part out, to cost it: `grass`, `trees`, `table`, `laptop`, `lamp`, `props`, `house`, `glass`, `mirror`, `caustics`, `bloom`, `hao` |
| `?<optimisation>=0` (GL) | Turn one optimisation off for an A/B, same picture expected (each is named in its `CHANGELOG.md` entry): `prebuilt`, `housecache`, `lightmap`, `lmbaked`, `lmcache`, `pvs`, `housecull`, `earlyz`, `variants`, `ucache`, `invalidate`, `bloommerge`, `bloomcache`, `still`, `stillworld`, `screenonly`, `restthrottle`, `poolruns`, `poolcopy`, `causticssync`, `meadowmesh`, `grasslist`, `flowerlist`, `deskcull`, `reproj`, `motionres`, `outer`, `lean`, `split`, `peaksprep`, `peakscull`, `pconsts`, `bearuse`; `?climbres=1` turns the climb's half-size frame back on, `?stillcheck=1` compares the still frame, and the laptop's screen drawn alone, with a full draw, `?framegrab=1` measures change per frame, `?oldcolours=1` works the OS's `color-mix()` colours out in JavaScript, as Safari before 16.2 does |
| `data-quality` on the scene wrapper (GL) | The current resolution step (1, .875 or .75 of the capped DPR) |

**Resolution while moving** (GL, the owner's exception to full quality:
lower resolution only while the camera moves, never on the frame it stops
on). During a scroll the 3D peaks march at `moveScale` (`0.5×`, capped at
`650k px` above `5.2M px`); on fast GPUs (`emaGap < 12 ms`) the scroll's coasting
tail (wheel paused `> 140 ms`) sharpens through `+30% → +62%`, and a banded
`1.0×` settle finishes at rest; slower phones refine in bands once motion
stops (0.5.39, 0.5.45). Through the intro, desktops (`!touchDevice`) draw
full `1.0×` with reprojection and land on a fresh `1.0×` march (0.5.41–0.5.43);
touch devices hold and tilt at `moveScale` and refine to `1.0×` in
TDR-safe bands (`prev` + `prevHor`) after landing. A GPU behind vsync steps
the moving frame down (`climbScale`); the 3D opening is drawn straight onto
the canvas, so its frame is always full size and only its light takes the
step (`peaksMoveScale`, `0.6.65`): at the frame's own step it filled just the
canvas's corner. There those GPUs also draw the mountains with a small
program that uses the baked terrain and leaves the pixels needing its noise
to the full one behind it, by depth (`LEAN`, `?lean=0`). The hold waits up to
12 s (`INTRO_HOLD_MS`) so slow GPUs finish compiling and baking first. The
climb's half-size frame has been off since 0.5.20 (`?climbres=1`).

**Framing** (`layout`, both renderers). **Aspect lock:** ridge noise is
sampled per unit of `height × aspect` around the frame centre, so a viewport
crops or extends the range rather than squashing it; ridge paths run 3% of
the height past each edge; veil width is `max(width, height × aspect)`.
**Sun clamp:** the sun's x stays 1.5 radii (0.078 × height) clear of either
edge, or centred on a frame too narrow for that; `SunToggle.module.css`
mirrors it with `cqh` units — keep the two in step.

**Sun and moon.** The sun (`sunLook.js`) is a near-white opaque disc
(`DISC_LIFT`, `DISC_ALPHA`) with a warm limb and a two-layer glow as
piecewise-linear stops the shader and CSS both trace; low in a switch it
deepens toward `SUNSET_COLOUR` and flattens by up to `SQUASH`. The moon
(`moonFace.js`) multiplies a fixed-seed shade map of seas, craters and
Tycho's rays into its disc (`.85` opacity); its glow fades to 3.4r on a
smoothstep (`MOON_GLOW`), since a linear fade left a visible edge.

## How the transition works

Two clocks here, each with one job; the third, from `0.3.1`, is the
footprints' (see "The meadow (0.3.1)"). Don't add another animation loop.

- **At rest, the spring** (GL only; the layered renderer paints the recipe).
  The studio's `Wl` is **exponential smoothing**, not a spring:
  `value += (target - value) * (1 - e^(-rate * dt))`, dt clamped to
  [.001, .05] s, settled at 8e-4 × max(1, |target|), in about `5 / rate`
  seconds. It holds the geometry dials, the sun colour and every stop's
  RGB. **Keep `ms ≈ 5000 / springRate`** so it has settled when a switch
  lands. The sun colour is sprung, not derived per frame (`STOPS_AT`): the
  studio's `sunColour` pops on in-between stops. A landing sets the spring
  to the target, so the landing frame doesn't step.
- **In a switch, the sky's turn** (`orbit.js`, both renderers). One sine
  ease-in-out over the target's `transition.ms` carries everything, from
  what was last painted (captured before the spring steps), so nothing runs
  ahead and the first frame never jumps. Reduced motion: a cut.
  - **Bodies.** One arc (an ellipse through both resting spots, peaking
    `apex` from the top) turns right to left, the viewer facing north: the
    outgoing body sets behind the far ridge on the left as the incoming one
    rises on the right, through the same angle. It meets the ridges at
    `SET_ANGLE` (0.3 rad), sideways travel is stretched by `SET_SPREAD`
    (1.3), narrowed on portrait frames (`spreadAt`, `REACH_ASPECT` 1.2).
    Glows fade as discs go under; each body leans toward the sky behind it
    (`wash`). The moon fades over the first ~30% of a morning rather than
    setting.
  - **Palette.** The sky passes the target's `via` keyframes on a monotone
    cubic in oklab (`paletteAt`, `skyKeys.js`), hitting each exactly. Ridge
    colours derive from the palette, so they're relit every frame. Keep a
    keyframe's near ridges (`stops[4]`, `stops[5]`) dark, or the front ridge
    vanishes in a pale palette. The veils' swing (`mist.drift`) blends on
    `e`.
  - **Geometry (GL).** The dials (ranges, horizon, haze, peaks, sharp, sun,
    seed) ease from what was painted to the target's. About one silhouette
    change per seed × .73: keep day and night seeds close. **The seed only
    increases** (`beginOrbit(…, { forward: true })`, `SEED_RATE` 1.5/s: +6
    into dusk, +2.25 into night), so the ridges drift the way the sky
    turns; `MistCanvas` carries the offset (`seedShift`), and a reload
    starts from the recipe's seed.
- **The hit target follows the painted body.** The painting renderer
  publishes the body's centre to `sunSpot.js` (outside React) and
  `SunToggle` writes it to `--spot-x` / `--spot-y` (before any paint, CSS
  places it from the recipe). Mid-switch it jumps to where the incoming
  body lands and ignores clicks (`data-busy`) for the switch's `ms`.
- **The sky interpolates its stops; never crossfade layers.** Two stacked
  opaque layers fading on opacity are asymmetric: dark over light kills
  brightness far faster than the reverse.
- **Sky ramp** (`skyRamp.js`) for every sky path (GL texture, layered sky,
  CSS backdrop): a monotone cubic (Fritsch–Carlson) in oklab through the
  stops at `divs`, sampled with `rampAt`. A deliberate departure from the
  studio's straight segments, which read as Mach bands; every stop still
  lands exactly, with no overshoot.
- **One scene for the whole site.** `AtmosphereField` is mounted in the root
  layout, so navigating keeps the running scene (sky, theme, seed, veils).
  It's `position: fixed`, sized `100% × 100lvh` from `top/left: 0` (not
  `inset: 0`) so a phone toolbar never resizes it; `Stage` uses
  `min-height: 100svh`. It comes after the pages in the DOM, click-through
  except for the sun button, so **page content over it needs a z-index**
  (the error copy uses 3). `global-error` has no layout and paints the
  static sky.
- **Backdrop.** `.atmosphere-field` paints each recipe's sky as CSS
  (`SKY_VARS`, `sky.js`) behind the renderer, so nothing flashes black
  before the renderer loads; an inline script in `app/layout.jsx` sets
  `data-theme` from localStorage before first paint.

## The camera (0.2)

**Under the 3D opening** (the default since `0.5`) `about` flies a camera
down the valley instead (`peaksCameraAt` in `peaks.js`, keyed on `about`;
`lift` is the intro's tilt), and from `about` .85 (`FLIGHT_JOIN` in
`scene.js`) it eases into the desk path's first camera, so there's no cut.
What follows is the 2D pull-back, which `?peaks=0` and the layered
renderer still draw.

Scrolling the home page's `about` track pulls the camera back from the
mountains, tilting down slightly and rising a little, while the sky turns
toward evening. The maths (`camera.js`, composed by `sceneAt`) is a **pure
function of `about` and the recipe**, read every frame and **never sprung**,
so scrolling back retraces exactly. At `about` = 0 every function is the
identity.

- **Progress.** `SmoothScroll` publishes `about = (scrollY − trackTop) /
  (trackHeight − 100lvh)` to `components/scroll/descent.js`, measured
  against a 100lvh probe so a collapsing URL bar doesn't move it; the track
  is `TRACK_LVH` (`about: 200`, one screen of scroll); a page without a
  track publishes 0. A passive scroll listener publishes; the glide
  between viewpoints (0.6.19, `scroll/viewpoints.js`) moves the page on a
  frame loop that runs only while gliding (Lenis went in 0.6.20). Readers
  subscribe outside React.
- **Camera.** `DESCENT = { back: .4, tilt: .28, rise: .59, ranges }`
  (`scroll.descent` overrides), scaled by `k`, the cosine ease of `about`
  (× `REDUCED_CAMERA` .3 under reduced motion; colour always in full).
  `layout`'s horizon `c` and ridge feet `base_b` imply a ground plane: ridge
  b stands at depth `z_b = (h − c) / (base_b − c)`, is drawn at
  `s_b = z_b / (z_b + back)` about (w/2, base_b), with its foot at
  `c − tilt·h + (1 + rise)·s_b·(base_b − c)`; sky and bodies shift up by
  `tilt·h`. **A silhouette is fixed terrain**: scroll only moves and scales
  it (`frameAt`), so ridges ride a conveyor toward the back.
- **Ranges enter by geometry, never alpha.** `ranges` add world ridges
  (depth `z`, world `height`, `noise` index 5–8, all opaque): one in front
  (z .78, `stretch` 1.6, `drop` .5·h, in by `until` .85) sliding up from the
  bottom edge, and three far ones (z 13, 20, 32, dropped .3·h, in by .6)
  rising from behind the far ridge. Each ridge's `t` (colour, blur, rim,
  veil) follows its foot's slot on the frame (`slotT`). Nine ridges, so no
  crest row is recycled (`uCrestRow` orders them by `noise`).
- **Depth as air.** Far ranges step into the haze (`FAR_HAZE` .4 per
  doubling of depth past the far ridge, via a per-ridge `flat`; `FAR_FOOT`,
  `FAR_VEIL` .5). `SKY { top: .08, horizon: .24 }`, `skyUnder` and
  `uSkyScale` redraw the ramp so the frame ends with `stops[0]` at the top
  and `stops[1]` on the horizon; the haze thins toward `scroll.haze`
  (`scrollHaze`).
- **Idle drift under the camera** is scaled per ridge by
  `g = min(DRIFT_GAIN_MAX 2.5, max(1/s, far lift / drawn lift))`
  (`driftGains`; crest pass `uN[]`, `layout`'s `drift: { offset, gains }`),
  so small ranges still breathe; a drifted ridge reshapes slightly while
  scrolling but retraces exactly.
- **Painted ridge colours.** `PAINT { crest: .1, foot: [.2, .55], rim: .3,
  rimA: .5 }` (`paintTone`, `descentPaint`, `blendPaint`): a clean ramp
  `stops[5]` → `[1]` blended over the studio's colours as the camera moves;
  veils thin by up to `DESCENT_VEIL` .5, the air by `DESCENT_AIR` .5.
- **Ridge light.** `RIDGE_LIGHT` (`sunLook.js`) via one pure
  `ridgeLightAt({ lit, orbit, stops, M, ts, w, h })` (GL uniforms `uLitA`,
  `uShadeA`, `uLitCol`, `uShadeCol`, `uLitAt`, `uLitBase`): warm crest light
  strongest in the body's column, slanted per depth, over a cool multiplied
  shadow. At rest `rest.a` .4 of the light and `rest.shade` .15 of the
  shadow, the sun's colour `rest.warm` .5 toward `SET_COLOUR`, the moon's
  `rest.moon` .7 × the sun's; full strength on the body's `low`. Mid-switch
  it follows the outgoing body out and the incoming one in (zero at
  e = .5), keyed on `orbit` and `e = orbit.e ?? 0`, never on GL-only orbit
  fields.
- **Sun and moon set** (`bodyAt(b, recipe, frame, { w, h, restY, look })`).
  The gap to the horizon closes on `k^SET_EASE` (1.6) to `scroll.body.set`
  radii below it, leaning `dx` left; round and the same size. `look`
  (0…1) weights the edge clamp and the setting look: mid-switch the orbit
  is computed unscrolled then offset, the outgoing body carrying 1 − e,
  the incoming e. `hiddenAt` gives the arc's "fully hidden" line: the far
  ridge's moved foot + 1.25r, back in the unscrolled sky, never above
  restY + r. Setting layers (none at rest): `SET_COLOUR` `#F8B45E` at
  `SET_MIX` .5, `SET_CORE` .8, `SET_LIFT` .18, `SET_BLOOM`, `SET_HALO`,
  `SET_WASH` (sky, rims, crests); the moon warms to `MOONSET` amber.
- **Meadow and time of day.** `groundPaint` (4 stops, `GROUND_AT`) fills
  below the front ridge's foot, between its rim and veil; the air ends at
  that foot; wind (`WIND`) is GL-only, off under `?freeze=1`. `scroll.keys`
  are palettes by `about`; mid-switch `scrollPaletteSwitch` blends both
  recipes' overlays, and the camera amounts blend too.
- **Budget.** A GL scroll frame sets uniforms and runs one crest pass;
  sweeps hold ~118–120 fps at 1728×1117@2 (the tightest, ~5–6 ms GPU of
  8.33), 1440×900@2 and 393×852@2 (M4, `?adapt=0`). Perf's headless wheel
  sweep stops a little short of `about` 1.

## The camera (0.3)

Past the pull-back, the `desk` track (`TRACK_LVH.desk` 400, four screens)
carries the camera down onto the desk and round to face it
(`deskCamera.js`, composed by `sceneAt` when `desk` > 0). Like `0.2`'s, it's
a **pure function of `desk`**, never sprung. At `desk` 0 it is `0.2`'s
camera at `about` 1 exactly (unit-tested). Under the 3D opening it runs
`DESK_PATH_3D` instead of `DESK_PATH`: it picks up over the meadow where
the flight leaves the camera, the desk 42 m ahead, and has one stop
(`DESK_STOPS_3D`, the top-down shot at .5); the keys, stops and holds
below are the 2D path's.

- **Progress.** A later track starts where the one before ends (its start a
  viewport above its top) and runs its whole height, so `about` 1 and
  `desk` 0 are the same scroll position. `?desk=` pins it (with `about` 1).
- **The path** is `DESK_PATH`: keyframes over `desk` of `d` (metres to the
  desk along the view, + on the mountains' side), `y` (height, metres,
  eased in log space), `pitch` (degrees down), `centre` (the screen's
  optical centre moving from `0.2`'s horizon row to the frame's middle),
  `zoom` and `fit` (`0.3.8`: how far the zoom gives way so a narrow frame
  still holds the device's screen, at most 80% of its width for the
  laptop, 74% for the tablet; `pitchOf`, `SCREEN_FIT`), and per key a
  `tablet` override (`0.3.10`; since `0.6.5` the Duo's `TABLET_END`,
  pitch 28°, zoom 2.6),
  each through a monotone cubic, flat at both ends and wherever two
  keys repeat (a hold). One world unit is the rest eye height, `WORLD_M` 40
  m; the desk (`DESK_BOX`, its top's size; the table is `gl/deskShader.js`) sits `d0` 60 m behind where
  `0.2` leaves the camera, about 64 m up.
- **Pitch as a homography.** The `0.2` camera has a vertical image plane and
  a lens shift, which can't look down. Rotating a camera about its centre
  maps its image by a homography that doesn't depend on depth, so the
  shader takes each screen pixel back to the `0.2` plane (`toVirtual`;
  `uPitch`, `uPrin`) and paints it exactly as before. A ray that leaves the
  plane behind sees only the ground, traced from the ray (`uEye`); the
  scene's triangle lies on the far plane, its depth (`0.3.6`), and is drawn after the
  desk, the grass, the flowers and the trees, only where none of them stands, so its
  shader never runs under them (`0.3.7`). `toScreen` takes the body
  back, so the hit target follows (off the frame looking down).
  `deskFrameAt` keeps each ridge's `t` and `flat` as `0.2` left them:
  coming down, every foot slides to the horizon and would turn to haze.
- **The crests under the pitch.** The plane's ridge band reaches wider than
  the frame (`pitchSpan`, up to 4×), so the crest texture spans `uM`
  (crest pass) / `m` (`sampleCrest`) × the frame, read between columns
  (`crestAt`; whole columns read exactly, so `0.2` frames are unchanged),
  and the hash table covers `deskWidest` (rebuilt once on the way in).
- **Stops** (`scroll/stops.js`): desk .025 (the pull-back's end, the sun
  half set) and .5 (the top-down shot), each inside a hold. Since 0.6.19
  they place the viewpoints (`scroll/viewpoints.js`: the peaks, desk .5,
  contact .02 and .96), which the scroll glides between; the old snap
  within `STOP_REACH` went in 0.6.20. Reduced motion scrolls freely.
- **The closing sky** (`skyLifeAt`, fading in over `LIFE_IN` .62–.86): the
  sky ramp spread from the frame's top to the horizon (`DESK_SKY`,
  `deskSkyAt`), two cloud banks (far and near, drifting at their own pace,
  slowly changing shape, patchy, hazed toward the sky's colour), and
  twinkling stars at night. Mid-switch they blend on `e`, running on
  `skyT`, seconds on GL's frame loop while the sky shows. Integer hashing
  (`pcg`) keeps the sky consistent across GPUs. Reduced motion holds it
  still; `?skyt=` starts the clock at a given second (stills, with
  `?freeze=1`). The old painted bird flocks were removed in `0.4.7`.
  Birds now use the instanced 3D pass (`birdShape.js`, `birdFlight.js`,
  `birdShader.js`): swallows around the meadow, desk and house, red kites
  circling high, and passing geese. Their flight runs on the same `skyT`
  clock, without another animation loop. From `0.4.24` butterflies are a
  fourth kind in the same pass (`butterflies.js`): 36 of them, four
  species by seed (painted lady, cabbage white, common blue, brimstone),
  each on its own low wandering path round the desk's drifts, along the
  way and by the house, beating at 8–11 Hz out of step, resting now and
  then on a flower, wings slowly opening and closing. By day only, and
  none under reduced motion (the birds' weight). From `0.4.26` fireflies
  are a fifth (`fireflies.js`, `uKind` 4): 108 of them round the desk,
  along the way and in the house's garden, each a soft glow facing the
  camera (3 cm, never under 5 CSS px, so never a sparkle), added on after
  the sky's pass, wandering 0.3–1.6 m up and flashing on its own rhythm
  of a few seconds; by night only (`houseNight`), none under reduced
  motion. While they show, the pool redraws on 60 Hz ticks.
- **Known gaps:** the layered scene ignores `desk` and `contact` (it
  holds the pull-back's end), and reduced motion runs the full desk path.
  Parity and switch still cover the `0.2` stretch. From `0.4.15`, perf also
  offers a house-only sweep (`--house`), informational and outside `qa`.

## The meadow (0.3.1)

Under the desk camera the meadow is real: a ground layer in the scene's
fullscreen pass and instanced grass in a second pass in the same context
(`gl/grassShader.js`), depth-tested against the depth the first pass writes
(the canvas has a depth buffer from `0.3.1`; the fullscreen pass only writes
it while there's grass, so `0.2` frames are untouched).

- **Colours** are the recipe's (`desk.grass`: root, mid, tip, ground),
  blended mid-switch (`grassOf`), and lit like the ridges (`grassLit`): the
  body's light (`sun`: the crest light, else the air's glow), the sky's
  tint overhead (`sky`) and where the body is across the ground (`dir`).
  `far` is what a field of blades reads as from afar.
- **The ground** (`uGrassGround` → `uGrassFar` by 24 m, tinted by the sky)
  hazes into the painted `0.2` meadow over `GRASS_HAZE` (8–58 m): the
  descent starts ~64 m up, so there it is that meadow exactly.
- **The blades** (`GRASS`): six rings of world-snapped cells (0.1 m, then
  doubling; six from `0.4.16`, so the house's hill is as full as the desk's
  meadow) around the camera's foot, 32 blades a cell, placed by an
  integer hash (`pcg`): nothing moves when the camera does. A target
  density `min(cap 600, 5000 / d²)` per m² is shared between rings by a
  crossfade at each edge; each blade has its own threshold and grows in as
  the density passes it (no pops). Past `reach` (56 m) none, and none at all with the camera over `over`
  (32 m) up; a blade under
  ~1 px tall on screen is culled (no shimmer, and the cost). Each blade is a
  tapered ribbon bent as one arc of constant curvature (its length holds),
  with its own kind (ordinary, broad leaf, tall wisp), height, width, taper,
  curl, off-centre tip, twist and a slight lean in value and warmth.
- **Shading:** root to tip in one soft run (the root is the ground's
  colour), the sky's tint, the side toward the body a little brighter, the
  tips glowing in the body's light when it's behind them, wind sheen, the
  grain. Hazed into the painted meadow like the ground.
- **Wind:** rolling waves and gusts across the meadow plus a flutter, on
  the wind's clock (`windPhase`; still under reduced motion and `?freeze`).
  While the camera moves, GL redraws every frame; at rest the desk redraws
  on 30 Hz wind ticks over its kept still frame (60 Hz while birds fly;
  0.5.30, `?restthrottle=0` off). With the device's OS in use, only its
  screen (the laptop's from 0.6.70, the whole Duo from 0.6.72) is redrawn
  between those ticks, over the last whole frame (`drawScreenOnly`,
  `?screenonly=0` off).
- **The Duo's OS is laid out at the size it's shown** (2026-12-26,
  `DuoScreen.jsx`): the renderer works out where the screen rests for each
  frame size (`publishDuoRest`), and on a real touch device the OS's 626
  points are laid out at that scale (0.41 on a 390-wide phone; not under 0.6
  on Apple's browsers, whose system face changes with its size). A browser
  paints a 3D layer at its laid-out size, so at 626 it painted up to six
  times the pixels shown. Sizes in the OS are in `--mm` or `--px`, never bare
  px. `?duolay=` sets the scale (1: as before). A desktop, and a desktop's
  phone emulation, keep 626. The laptop's OS is too (0.6.82, `LaptopScreen.jsx`,
  `publishLaptopRest`, `?laptoplay=`), on phones and tablets held sideways; a
  desktop keeps its 1512, with or without a touchscreen (`mac/touch.js`). Each
  window keeps a box per device, so turning the phone keeps both (`layOutAt`).
- **The glass's boxes** are read through the device's transform and undone in
  numbers (`quadMatrix.js` `unprojectBox`): lifting the transform for the
  read made Safari repaint the OS every frame.
- **The view holds while the OS moves** (2026-12-26, `osHolding`), on a phone
  whose own frames show it can't do both: the wind and the sky's clock wait,
  and go on 250 ms after, or 2.5 s after on one that struggles (0.6.83: 4
  frames of 40 over 80 ms), where one whole frame between two touches is itself
  the hitch. Late is told against the learned refresh, capped at 34 ms: a
  device that's never fast learns 110 ms or more as its own. `?oshold=1`
  always, `0` never; `__debugMotion()`'s `osSlow` and `osStruggles` say which
  is on. The preparation queue waits
  for the OS too (`osUsed`): until 2.5 s after the last touch or movement
  there, half a second once that has gone on for 15 s, not at all past 25 s;
  and while the OS is up it builds one program at a time. A program built
  between two taps froze the next one's frames for 200–560 ms.
- **First openings** (`components/mac/rehearsal.js`): Control Centre and a
  window are painted once unseen when a touch device comes to rest at its
  screen, dropped at the first touch.
- **At rest, only the blades that show** (`0.5.26`): when the camera holds,
  a transform-feedback pass lists the blades that grow (`?grasslist=0`
  off), and the flowers likewise, near ones whole and far ones as heads
  (`0.5.28`, `?flowerlist=0` off): desk 87k → 47k blades. Counts in
  `data-grass-list` and `data-flower-list`.
- **Footsteps** (`gl/footsteps.js`, the third clock: seconds since a print
  landed): the pointer is cast onto the ground (`groundAt`), except over the lamp,
  the device's OS and the desk's top (0.6.70); a moving mouse
  lays alternating prints `STRIDE` (.36 m) apart, `GAIT` (.09 m) either side
  of its path, turned along it; a touch taps one. Up to `MAX_PRINTS` (24)
  live for `LIFE` (3.4 s): blades within ~2.3 foot-radii are pressed flat
  outward and into shade (`footStrength`: pressed at once, held .7 s, then
  springing back past upright and settling; under reduced motion, easing
  back). Only in GL, only while grass shows.
- **Boot prints** (`0.3.2`, `gl/bootPrint.js`): each print is a hiking
  boot's sole, `foot` 1 right / -1 left (mirrored). `bootOf` draws one boot
  per load into `uBoot` (16 floats: outline, forefoot lugs, heel, toe cap,
  arch gap, groove, stagger, speckle, depth); `BOOT_GLSL` is the sole as
  signed distances, metres (`bootOutline`, `bootTread`), shared by the
  grass and the meadow pass. The meadow pass (`boots`) dents the sole and presses the
  tread deep, roughened and speckled by a 6 mm hash where a pixel is finer
  than ~9 mm, faded over `LIFE`; the grass squashes blades rooted under the
  sole and leans those round it away. Prints are bounded at 0.2 m (ground)
  and 0.3 m (grass) before any distance is taken.
- **The meadow pass** (`0.3.2`, `gl/meadowShader.js`): what the ground
  gains under the desk camera, drawn after the grass in two small
  fullscreen passes, never in `mistShader.js` (everything added there slows
  every pixel of the scene, used or not). Each casts the same ray as the
  scene, skips the sky and the ridges (the desk's depth hides it there), and is scissored to
  the rows that can be ground (`groundAt` down the optical centre's
  column); its triangle sits just short of the far plane, so the depth test
  skips every pixel a blade covers. `MEADOW_PAINT` multiplies the ground
  (`DST_COLOR, SRC_COLOR`: ×2·src, lightening and darkening): the broad
  layers near and far (fields, three clump sizes and strokes, cloud
  shadows and wind on `uGrassT`, the wind's clock), the undergrowth within
  ~30 m, the boot prints; it fades in from 64 m down to 42 m (`uMeadowA`)
  so the descent's first frame is the `0.2` meadow, and hazes with the
  ground (`GRASS_HAZE`). `MEADOW_FLOWERS` adds wildflowers within
  `FLOWER_M` (45 m) where they're over a pixel. The texture
  (`gl/meadowTexture.js`, 256², RGBA, built once from a fixed seed in
  ~20–30 ms, in idle time after load or on the meadow pass's first draw;
  repeat and mipmapped, anisotropic ×4) is read in world space with the ground
  point's own derivatives: R soft patches, G tufts, B brush strokes, A
  finer patches. Colours in `desk.grass` (`flower`, `bloom`, `shade`).
- **The mountains' foot** (`0.3.3`): the pull-back's new front ridge
  (`DESCENT.ranges[0]`) sits at z 0.66, so at the stretch's end its foot is
  just under the frame's: no strip of meadow under it. Its `height` (0.36)
  and `haze` (0.079: how much lighter its look is than its slot's `t`) keep
  the size and shade it had at z 0.78. The meadow opens as the `0.3` camera
  comes down, and there `MEADOW_FOOT` (`FOOT_MIST`, blended over) lays a
  bank of mist across the ridges' foot in the far plain's colour leaned to
  the haze: its top rises and dips along the range and drifts on the wind's
  clock, it thins up the ridges and across the plain toward the camera, and
  it fades in with the paint (`uMeadowA`). The paint's pattern thins out
  toward the foot too (`footQ`, the ground's depth over the foot's), so the
  far meadow lies smooth into the mist.
- **Phones' GPUs** (`0.3.4`): Adreno's linker under ANGLE (a 619, a 730,
  Chrome on Android) fails, with an empty log, on a vertex-shader loop
  over uniform arrays whose result moves the vertex, so until `0.6.55` the
  grass's footprints were written out print by print (`printPush` ×
  `MAX_PRINTS`, the Moto G71's link 0.5 s for each of the grass and the
  flowers). From `0.6.56` the prints are a 24×2 float texture on unit 30
  (`PRINT_UNIT` in `MistCanvas.jsx`, uploaded only while prints are live)
  and `PUSH_SUM` loops over it with `texelFetch`, which links everywhere
  (Moto 1.36 → 0.34 s for the two). The meadow's paint keeps its uniform
  arrays (fragment-shader loops never failed). Each
  extra pass (grass, flowers, trees, meadow paint, painted flowers, foot
  mist) is built through
  `passProgram`: a GPU that can't build one leaves that pass out with a
  console warning, never the frame. Desktop and emulated phones don't show
  driver bugs like this one; GPU changes are checked on real phones.
- **Denser from above:** the grass's density is ×(1 + 2 sin² pitch), up to
  ×3 straight down, where a blade shows only its curl.
- **Flowers** (`0.3.5`, `gl/flowerShader.js`): instanced like the blades
  (six rings of world-snapped cells, `FLOWERS`, from `0.4.16`; they stopped
  at 13 m, the bottom of the approach's frame) and drawn just after them
  against their depth, within `FLOWERS.fade` (52–64 m) of the camera (far
  off a ring's cells hold more than their slots, so the drifts set the share
  that grow, and a stem thinner than a pixel is left out, the head kept), where
  the painted flowers (`MEADOW_FLOWERS`, `uFlowerNear`) fade in. They grow
  in the same drifts (the meadow texture's A at 30 m, read in the vertex
  shader), with strays between: daisies and buttercups in patches of their
  own, pom-poms (`petal`) through both. A stem bent as one arc (the wind,
  the prints through the shared `PRINTS_GLSL`/`PUSH_SUM`) and a head: a
  disc facing up along the stem, turned partly toward the eye, or for the
  pom-pom a camera-facing ball. Stems and heads never go under a pixel.
- **Trees** (`0.3.5`, `gl/treeShader.js`): a layout (`treeLayout(seed)`,
  worked out in `treeWorker.js` off the main thread since `0.6.7`):
  the lone tree at (-6.4, 9.5) m, fixed, its crown overhanging the
  closing shot, and five copses 34–72 m out, all inside that shot and
  short of where its mountains' foot lies (~85 m; a unit test keeps the
  line over the desk open for any seed). (`0.3.11`) The copses are
  jittered from the visitor's seed (`treeSeed.js`: up to 5 m each way, at
  least 18 m off the line, a tree more or less, grown from it), kept per
  browser and drawn anew on a hard refresh; with no seed (`?freeze=1`)
  they stand as first placed. Each tree is grown from the seed (`grow`): a trunk
  (flared, wandering) splits into 3–5 limbs, each into a leader and one or
  two side branches, down to `depth` (4 for the lone tree, 3 for the
  copses), every segment bending a little toward the light; leaf clusters
  grow round the twigs and, fewer, along the branches below them, so the
  crown closes (`0.3.6`). Instance data (12 floats each), one draw:
  - **wood**: six-sided tubes (36 vertices each), the trunk one smooth
    curve whose radius matches at every joint, flared at the roots; never
    under ~a pixel across; the bark ridged and fissured by noise wrapped
    round the tube, lit by its own surface, mossy at the foot;
  - **leaf clusters** (~13,600 in all; where one is under ~8 px on screen
    only half are drawn, a little larger, and under ~4 px under a third):
    cards of five pointed leaves round a stem, fixed in the world (never turned to the camera, so nothing
    reshuffles as it moves), swaying in place on the wind's clock, lit by their
    own facing in three cel tones (`leafShade`, `leaf`, `leafLit`),
    darker underneath, translucent with the body's light behind them;
  - then one **shadow** per tree (a soft oval on the ground away from the
    light, multiplied in the meadow's `shade`, in its own blended draw
    after the scene, pinned to the far plane so it lands only on the scene's
    ground, never on a blade or the wood (`0.3.7`);
    the lone tree's also on the grass and flowers, `TREE_SHADE_GLSL`).
  Everything is fixed in the world and projected like the grass (nothing
  turns to the camera, nothing writes `gl_FragDepth`), stored nearest
  first from the closing shot so the depth test skips what's behind. Hazed toward
  the foot's mist with distance; dithered in with the meadow's paint (none
  on the pull-back's frames) and out past `farM`, where the meadow meets
  the mountains' foot down the centre (unbounded while the foot is above
  the frame). The depth's far plane is 400 m (`DEPTH`).
- **The desk** (`0.3.6`, `gl/deskShader.js`): a trestle table built in
  code, not modelled: five top planks with gaps, two A-frame trestles
  (splayed legs, a cleat under the top, a foot) and a stretcher, each a
  box (`deskLayout`, seeded, 12 floats each, 36 vertices) drawn first,
  writing depth, so the blades, flowers and trees stand behind it and the
  scene isn't shaded under it (`0.3.7`). Lit live like the bark (the body's low light, the sky from
  above, darker under the top), the colour the recipe's `wood`; the grain
  is in the shader: growth rings round a pith off the board, drifting
  along it (arches on the faces), streaks, each board its own tone, worn
  edges. Its shadow (the top's, thrown away from the light, and a soft
  dark under it) is one ground quad multiplied in before it, and shades
  the blades and flowers too (`DESK_SHADE_GLSL`). No lightmaps: the
  sky's light is the day and the night.
- **The laptop** (`0.3.8`, `gl/laptopShader.js`; its size, place and
  shadow in `gl/laptopShape.js`): built in code like the desk. The base and
  the lid are rounded slabs (`slab`: a rounded-rectangle outline, its top
  and bottom edges rounded over), meshed once, ~1.8 k triangles, drawn
  before the desk (`0.3.10`: so the desk isn't shaded behind it), writing
  depth. The lid turns on its hinge in the
  vertex stage by `lidAt(desk)` (`deskCamera.js`, carried as the frame's
  `lid`): shut to the end of the top-down hold, then open to 108° over
  15–90% of arc 2, easing out. The finish is one space black
  (`LAPTOP.metal`, `0.3.9`; no recipe colour, so no swap on a switch),
  lit like the wood, dimmer and bluer by night (`uNight`, from how dark the
  sky overhead is), shaded as a metal under a dye: little of its own
  colour, mostly what it mirrors (`shine`: GGX, Schlick Fresnel, F0 0.22,
  0.55 on the polished edges), tinted by the dye, plus a broad satin sheen
  round the body's light. The mirrored sky (`envAt`, from `grassLit`'s
  `env`) has a metal's cues: the bright band above the horizon, the glow
  round the body, a sky uneven round the compass; half greyed, rougher over
  the bead blast's mottle. The base also mirrors the lit screen
  (`screenIn`, a ray to the lid's face). The rounded edges catch a line of
  the horizon's light. The shut lid's outline rolls over (its normal bent
  over ~3.5 mm) and a dark seam runs between lid and base. One texture
  (`laptopTexels`, 1024×724, drawn once on a 2D canvas, on unit 6): r the
  keycaps, ramped over 0.7 mm so the shader reads their bevels from its
  slope; g the dark of the keys' well, the grilles and the trackpad's
  edge; b the trackpad, and the keys' legends on the caps; a the logo (a
  dark grey mirror, upright from behind the open lid). The screen is a
  glow from `screenTop` to `screenFoot` under black glass with a rubber
  rim and the camera's Dynamic Island (`0.4.52`, the notch before), waking
  over 20–80° of lid. Since `0.6.1` the screen shows the device screen's
  texture (`uScreenTex`, unit 9: the OS's wallpaper and glass,
  `drawDeviceScreen`), with the OS's DOM laid over it. Its size is the
  14-inch MacBook Pro's (`0.4.52`–`0.4.54`, measured off Apple's images). As a light
  (`laptopGlow`, a soft panel, cosine at both ends over distance squared;
  `uGlow`, faint by day, strong by night), it lights the deck and the desk
  in front. By night the keyboard's backlight (`uBacklight`) shines
  through the legends and round the keys. Shadows: the lid's on the deck
  (`laptopLid`, a ray to the lid's plane), and on the desk's top
  (`laptopBase`, in the desk's shader) the lid's, the base's (from the
  shut lid's top, softening away from it) and a contact halo all round.
- **The device** (`0.3.10`, `deviceFor` in `deskCamera.js`, the frame's
  `device`): a portrait frame (taller than wide) gets the tablet (an
  iPhone Duo since `0.6.5`) in the laptop's place, anything else the
  laptop; never both. Chosen per frame,
  so a rotation swaps it at once; `deskCameraAt` takes it for the
  path's end.
- **The Duo** (`0.6.5`, in place of `0.3.10`'s 13-inch tablet;
  `gl/tabletShader.js`, its size, pose, books, shadow and light in
  `gl/tabletShape.js`; the names stay the tablet's): an iPhone Duo to
  Apple's specs (164.6 × 117.8 × 5.2 mm open, the inner screen 7.6", the
  outer 5.4") in Night Sky titanium, two halves meeting at a soft crease,
  its camera bar and logo on the back. Its pose follows the laptop's lid
  (`duoPose`, `DUO_POSE_GLSL`, from `uLid`): in the top-down view it lies
  shut in the middle of the desk, upright as a phone, its fold on the
  left; it turns a quarter onto its side as it unfolds like a book, then
  stands at 72° (the laptop screen's tilt) against three cloth hardbacks
  (`BOOKS`, 76 mm, so it rests just under the fold). The finish and its
  light are the laptop's (`METAL_GLSL`, shared from `laptopShader.js`).
  Shut, the outer screen shows the OS's wallpaper alone (`0.6.30`; its
  own `uOuter`, and `drawDeviceScreen` draws the picture on portrait frames
  from the top view on; both were dark before). Open, the inner one shows
  the OS: its wallpaper and glass from the renderer, the OS's DOM laid on
  once the fold is under 11° (`duoScreenQuad`, which follows the turn and
  the standing up; the OS fades in with the screen's wake). On the desk (`tabletShade`, with
  `uTablet`): the books' footprints, the Duo's shadow through every step
  of its pose, a halo round the stack; its screen's light (`tabletGlow`)
  moves with it. At 393×852 its screen is ~85% of the frame's width
  (`TABLET_END`, `SCREEN_FIT.tablet`).
- **The lamp** (`0.3.11`, `gl/lampShader.js`; its size, pose, light,
  shadow, flicker and on-screen outline in `gl/lampShape.js`): an
  anglepoise at the desk's back right corner (`LAMP.at`), on every frame
  shape. Its top half has a pose (`{ yaw, s, y }`: the arms' plane turned
  about the base, the head's joint out and up; `LAMP_POSE` at first,
  aimed at `LAMP.aim`), and `lampAt(pose)` gives the joints (the elbow by
  two equal arms, above the line and back toward the base), the shade's
  axis (a fixed tilt down the arms' plane), its neck and the bulb. The
  mesh (`lampMesh(pose)`: lathed profiles and capped rods in world
  positions; parts 0 enamel, 1 the shade's inside, 2 steel, 3 the bulb,
  4 a spring, 5 the shade's outside) is rebuilt only when the pose
  changes. Its light (`LAMP_LIGHT_GLSL`, `uLamp` the bulb's colour × power,
  `uLampBulb`, `uLampAxis`) is a cone (full inside 18°, none past 52°)
  over the distance squared, in the desk's, the laptop's, the tablet's
  and its own shaders; on the desk it lights `LAMP_WOOD` (the wood's own
  colour) and the lid or the tablet shades it (`laptopLidAlong`,
  `tabletAlong`, the planes' shadows along any light), and the laptop's
  base or the stack of books (`LAMP_BLOCK_GLSL`: the ray to the bulb
  against their boxes in `LAMP_KEEP_OUT`), so no light passes through the
  device. Its shadow on the
  desk (`lampShade`, `uLampSeg`): the turret, both arms and the shade as
  capsules cast along the scene's light, softening and fading with
  height, and a contact halo. Power: the recipe's `lamp` (on in
  `moonlit.js`); mid-switch it follows the switch's `e` (rising as night
  falls, fading as day comes back); at rest by night, `makeFlicker` on
  the frame loop's clock (none under reduced motion, `?freeze=1` or a
  switch).
- **The things on the desk** (`0.3.12`, `gl/propsShader.js`; their
  places, sizes and colours in `gl/propsShape.js` `PROPS`): an open
  notebook and pen, a mug, a pad of sticky notes and one torn off, and
  folded glasses, each built in its own frame from `meshKit.js` primitives
  (lathe, rods, swept tubes, boxes, surfaces from a function) and turned
  and placed on the desk (`place`), standing `PROPS_LIFT` over
  `DESK_BOX.h` (the planks sit up to 1.5 mm proud). One static mesh
  (`propsMesh`, `PROPS_STRIDE` 9: position, normal, part, s, t; the parts
  listed in the shader), drawn after the lamp and before the desk. Paper
  is ruled and written on in the shader (`hand`: strokes, never words),
  the derivative taken once outside the branches. Lit as the lamp is,
  darker by night, plus the lamp's light with the device blocking it as
  on the desk. **The swap:** the recipes' `tea` flag (`dusk-ember.js`
  sets it): tea by day, coffee by night since `0.4.0`. `uTea` is 0 for
  coffee, 1 for tea, following the switch's `e` like the lamp; the drink's
  colour mixes and the tag and string dissolve (discarded on a noise
  threshold). **The steam** (`STEAM_*`, no buffer: `STEAM_WISPS` quads from
  `gl_VertexID`, turned to the camera about the vertical) is drawn after
  the meadow pass, depth-tested, blended, writing no depth, on `skyT`.
  **Shadows on the desk** (`PROPS_SHADE_GLSL`, in the desk's shader): the
  mug as an upright capsule (`lampCast`), each flat thing's outline swept
  up the light in six steps (`propRect`, so a low light's long shadow
  stays whole), contact dark round each; the mug blocks the lamp's light
  on the wood (`PROPS_BLOCK_GLSL`). `PROPS_KEEP_OUT` (each thing's box)
  joins both devices' `LAMP_KEEP_OUT`, so a drag of the lamp stops at them.
- **The lamp as a control** (`0.3.11`, `components/LampToggle.jsx`): every
  rebuild the renderer projects the lamp's parts (`lampHitOn`: each a
  convex hull on screen, a 22 px disc round a small shade) and publishes
  the box and its outline, with the camera, to `lampSpot.js`; the button
  takes the box and clips itself to the outline (`clip-path: path()`),
  hidden off the frame or under 4 px. A click switches the theme; a press
  that moves 5 px is a drag instead: the pointer is cast onto the plane
  through the head square to the view (`screenToWorld`), and
  `poseToward` turns that into a pose within the arms' reach and over the
  desk, `poseFree` stops it where the arms or the shade would meet the
  device's boxes or the desk (`lampClear`; a kept pose that isn't clear of
  this frame's device draws as `LAMP_POSE`), published to `lampPose.js` (kept in `localStorage['abg-lamp']`,
  ignored under `?freeze=1`), which marks the scene for a rebuild. The
  arrow keys turn it and raise or lower the head. Footsteps pause over it.
- **The light's direction through a switch** (`0.3.11`, `scene.js`
  `litFrom`): the grass colours' `dir`, which every desk pass shades and
  casts shadows by, swings from the outgoing body's resting spot to the
  incoming one's on the switch's `e` (it used to take the incoming one's
  at once).
- **Flags:** `?grass=0` leaves the blades out (profiling); `?trees=0` the
  trees; `?table=0` the desk; `?laptop=0` the laptop or the Duo; `?lamp=0` the lamp; `?props=0` the things on the desk, their shadows and the steam; `?boot=<n>` draws boot n instead of a random one (stills).
- **Budget** (M4, `perf --query desk=…`, measured in `0.3.x`): 118–120 fps
  at 1728×1117@2 from the top-down shot to the closing one; at 3008×1692@2, 116–120 at rest,
  a day/night switch on the low shots 107–108.

## The camera (0.4)

Past the desk, `contact` (0 … 1, its own scroll track, 500 lvh) carries
the camera to the house on the hill (`docs/parts/house.md`) and over its
pool: `CONTACT_PATH` in `deskCamera.js`, keyed like the `0.3` path plus
`yaw` (degrees from facing the mountains, toward +x first; 180 faces the
house) and `x` (metres across).

- **Preparation holds** (`0.4.37`): `components/scroll/houseReadiness.js`
  publishes idle/loading/mesh-ready/ready/failed, which the renderer sets.
  Forward travel stops at the desk's last stop (`DESK_STOPS`, .5) while the
  house is still loading, and at contact's first (`CONTACT_STOPS`, .02)
  while its graphics are prepared (`getHouseHold`). The holds wait on
  readiness, never on a timer; travel back is free, and pinned scrolls skip
  them. Since 0.5.31 and 0.6.7 the house usually finishes long before
  either: it starts on a first scroll (or 8 s at the top) and is prepared
  in idle time.
- **The turn happens looking straight down** (the owner, `0.4.11`): it
  rises back over the desk to its top-down view and only then turns, the
  ground turning 180° under it as it drifts back and up, so the meadow's
  sides never sweep past. Facing the house it tilts up along the path,
  comes up to the house, and goes up and over onto the pool: the contact
  hold (`CONTACT_STOPS` .96). A unit test checks it turns only at a pitch
  of 90°.
- **The pool fits the frame** (`0.4.25`): the hold's keys carry `poolFit`
  (1 at the hold, 0 elsewhere, so it eases in over the approach), and
  `pitchOf` zooms so the pool and its coping span up to `POOL_FRAME`'s
  share of the width (88 % of a narrow frame's, 60 % of a wide one's,
  smoothly with the aspect) and at most half the height, leaving the
  contact form room round it. A portrait frame still holds from higher up
  (`POOL_HIGH`), as its device does at the desk.
- **Turned off the mountains' plane** the painted far scene (ridges,
  bodies, veils) fades out by `face` (`YAW_OFF`), and the ground runs on to
  the horizon, hazing into the air as distance thickens
  (`TURNED_HAZE_GLSL`: from 60 m, 1 − e^(−d/350)); facing the plane,
  nothing changes.
- **The hill is meadow:** its lawn (`houseMesh.js`, drawn after the grass
  and the ground) takes the ground's colours, and the meadow pass marches
  each ray over the hill's foot onto it (`groundHit`) and writes the
  hill's depth there, so the paint, prints and painted flowers go up it.
  The blades and flowers grow on it at its height (`MOUND_GLSL`), and stop
  only at the stone base and its steps (`underHouse`). Since `0.5.22` the
  paint and painted flowers are drawn on the lawn's own mesh where it's in
  view (`MEADOW_LAWN_FRAGMENT`, `MEADOW_LAWN_FLOWERS`, depth-tested early; `?meadowmesh=0` goes back
  to the ray march).
- **The house's passes run only when it's in the frame** (`boxSeen`, by
  its box, the pool's and the hill's), not merely turned toward.
- **Flags:** `?house=0` leaves the house and pool out; `?hao=0`,
  `?glass=0`, `?mirror=0`, `?caustics=0`, `?bloom=0` their passes (profiling).
  (0.4.39) `?dpr=1` caps the pixel ratio, to tell pixel cost from geometry;
  `?profile=1&profileevery=1` samples every pass in the pass profiler.
  (0.4.40) `?housecull=0` draws all of the house in every view and
  `?earlyz=0` has its colour pass write depth again: 0.4.39's drawing.
  `?skip=<pass,…>` (0.4.42) leaves named passes out of the frame, to cost
  them on phones: `scene`, `meadow`, `house-colour-depth`, `house-depth-ao`,
  `pool-reflection`, `lawn`, `glass`, `trees`, `shadows`, `desk`,
  `desk-things` (the device and the house), `grass`, `flowers`, `birds`.
  `?pvs=0` (0.4.43) draws the whole house on the contact path, not only
  the runs in its visible set (`housePvs.js`, from `scripts/house-pvs.mjs`).
  `?hskip=<part,…>` (0.4.44, profiling) compiles the house's shader
  without parts of its shading, to cost them on phones: `lamps`, `shadow`
  (the sun's shadow map), `ao` (the corner shading), `env` (what surfaces
  reflect), `mat` (every material's pattern; all flat grey) and `lspec`
  (only the lamps' highlights).
  `?housecache=0` (0.4.44) builds the house afresh instead of reading the
  copy the worker keeps in IndexedDB after the first visit (keyed by the
  worker's content-hashed URL, so any change to the house rebuilds it).
  The house draws everything with its full shader; `?variants=1` turns
  on 0.4.47's variants (`HOUSE_VARIANTS`, the full shader compiled again
  per group of materials), off since 0.6.55: six more compiles for no
  faster frame on the phones measured.
  `?lightmap=0` (0.4.45) lights the lawn and the roof's deck live instead
  of from the lightmap (shipped baked since 0.5.16, `?lmbaked=0` bakes it on
  the device; `houseLightmap.js`). Later flags are in the hooks table under
  "Renderers".
  `/house` (dev only) flies a free camera through it.

## Adding a scene

1. Add a recipe under `components/gradient/recipes/`, with its `body`
   (`'sun'` or `'moon'`), `aspect`, a `transition` (`springRate`/`ms`,
   `apex`, and any `via` skies on the way into it), and a `scroll` (`keys`,
   `body`, `meadow`, optionally `haze` and `descent`) for the `0.2` stretch.
   Under the camera `stops[0]` is the sky overhead, `stops[1]` the horizon
   glow and the haze the distant ranges fade into, and `stops[2]`–`[5]` the
   ridges far to near. Run `npm run test:unit` (it checks every recipe
   colour) and parity.
2. Register it in `components/gradient/themes.js` under its theme id, with
   `recipe` and `next` (the cycle is defined by the themes, not the
   provider).
