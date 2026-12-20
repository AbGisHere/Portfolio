# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with
code in this repository.

## Project

Abhinav Gupta's ("AbG") personal portfolio — a single continuous, scroll-driven
experience where every scroll delta stages a reveal, rather than a page of
static stacked sections. Next.js (App Router).

See `PRODUCT.md` for the product record and `DESIGN.md` for the design
system (tokens, type, rules); the impeccable skill's files (`.impeccable/`,
`.claude/skills/`, `.claude/agents/impeccable-*`) stay local. An earlier fake-desktop-OS build (boot →
login → windows/dock/terminal) was retired and its branding dropped; do not
resurrect that metaphor or its name unasked. `ROADMAP.md` holds agreed future
plans: the ship-hygiene gate for `1.0.0`, and "the descent" (`0.2.x`–`0.3.x`):
one continuous scroll-driven camera move that pulls back from the mountains
(`0.2`, live from `0.2.0`), then comes down onto a desk in a meadow, ending
on an open laptop (an iPhone Duo on portrait viewports, from `0.6.5`) with
the mountains behind it (`0.3`); since `0.5` it opens on the hills in 3D. The device screen runs an OS of the site's own (`0.6.x`,
`ROADMAP.md`, "The device screen"; the retired OS's name and branding stay
dropped). `CHANGELOG.md` holds what each release changed and measured.

## Current release and follow-up

**0.6.59** (2026-12-20) is current (less to compile for the first glide to the desk, the same pictures (cold, Moto G71): the metal's mirrored sky worked out once a pixel (`shineE`, `SHINE_ONCE_GLSL` in `laptopShader.js`, kept out of `METAL_GLSL` so the house's text and lightmap key stay put; the Duo 247 → 147 ms, the props 222 → 105 ms, calling `shine` once), loops kept rolled by never-set uniforms (`uTreeZ`, `uDuoZ`, `uPropZ`, `uDeskZ`, `uGrassZ`, `uFlowerZ`, after `uTerrZ`) over the trees' and the desk's noise corners, the books' and the flat things' shadow casts and the grass's and flowers' `vnoise`; the desk and the props built for the device on the desk (`deskDev`, `forDev`: `uTablet` a constant), the other device's after the house, at rest; the desk's things' buffers, vertex arrays and textures made at rest before their programs (`deskGeometry` and the rest, one a turn); first glide to the desk, worst frame, OnePlus 11R 555 → 211 ms, Moto G71 1,570 → 1,337 ms, the S25, Pixel 10 and iPhone 16 within noise; the copyright line on every surface (`SITE.copyright`: llms.txt, robots.txt now `app/robots.txt/route.js`, the JSON-LD, a copyright meta tag, the page's HTML), and "Before 1.0.0" gains the repo private and the shaders renamed at build time; open: the Moto G71's 1.3 s first desk frame, the mountains' and the house's compiles; pushed without `qa`, on the owner's call; 0.6.58 before it: (the Duo opens as one piece, as the real one does: its inner screen lit from the first degree of the unfold, blurred and dimmed by the fold (it had been black from shut to 20° and woke on the laptop's lid curve); the unfold, the turn and the stand as three overlapping movements on the Duo's own lid curve (`duoLidAt`, `DUO_SPAN` in `deskCamera.js`; `UNFOLD`/`TURN`/`STAND` in `tabletShape.js`), about 1.1 s of the glide instead of 0.4 s; its cover's camera a round punch-hole top right (the Dynamic Island at its foot gone); the house's code and programs not started while a glide is under way on GPUs without parallel compiles (`isGliding()` in `descent.js`, `camMoving`; the house compiled mid-glide to the screen: Pixel 10 1.3 s → 83 ms, Moto G71 2.4 s → 317 ms); the screen's programs compiled beside the device's (`startScreenCompiles`); no 0.9 s calm after the landing (`INTRO_CALM_MS` gone; the laptop's screen ready 42 ms after it on the Mac, the cost: a 166–299 ms frame in the first second at rest on the Pixel and iPhone); Notification and Control Centres own their wheel (`data-owns-scroll`); a window's glass re-measured when its open animation ends (the Browser's body had stayed icon-sized); VIT Innovations first in the Browser (on VIT's own domain, the one exception to `abgupta.me`; out of More work); a loading bar in the Browser's address field; open: the first glide to the desk on Android (props, lamp, trees compiled as the desk comes into view: Pixel 10 up to 781 ms, Moto G71 ~2 s); pushed without `qa`, on the owner's call; 0.6.57 before it: (the first glide from the desk to the device's screen as smooth as the second (worst frame, first glide, BrowserStack: Galaxy S25 233 → 33 ms, Pixel 10 ~330 → 83 ms, OnePlus 11R up to 456 → 78 ms, iPhone 16 90 → 75 ms): the OS's glass drawn once at rest in both its paths and its full-size target made there (`prime()` in `glassShader.js`); the OS's DOM painted once at rest at opacity 0.001 along the glide's quads, then at full opacity in a wrapper at 0.001 (`prepaintDeviceOs`, the last desk step, `requestOsPrepaint` in `screenSpot.js`), no pixel changed; open: the Moto G71 and Tab A9+ slow on every frame of it; pushed without `qa`, on the owner's call; 0.6.56 before it: (less to compile, round two (cold, per program, BrowserStack): the grass's and flowers' footprints read from a 24×2 float texture in one loop (`PUSH_SUM`, `PRINT_UNIT` 30; uniform arrays in a loop fail to link on Adreno under ANGLE, so it was 24 copies of `printPush`), Moto G71 grass and flowers 1.36 → 0.34 s, OnePlus 11R 0.45 → 0.13 s, Pixel 10 0.53 → 0.14 s; the house's two light loops in `lampsAt` one (`lampAt` compiled once), Moto 2.82 → 2.41 s, every room 0 pixels changed (house-parity); a `peaks-shape` normals change (Pixel −0.42 s) dropped: the night mountains came late at the descent's end on the Mac and snow specks flipped; pushed without `qa`, on the owner's call; 0.6.55 before it: (less to compile, the same pictures (phones build programs one at a time on the frame's thread, so compile time is what the sky wait and the first glide wait on; per program, cold, BrowserStack): `peaks-shape` and `peaks-lit` serve the far plane too (`uDepth`) and `peaks-lit` the rest's two parts (`uSplit`), three programs gone; `terrain()`'s noise in loops a never-set uniform keeps rolled (`uTerrZ`), the march with one height call (`marchH`), `ground()` once; the house's six variants off (`?variants=1` on; no faster frame on four phones); in all, Moto G71 −7.3 s, Pixel 10 −2.7 s, Galaxy S25 −1.5 s of compiling; the desktop opening within 1 level of 255 of 0.6.54, the phone's the same; open: `peaks-shape` on the Pixel (850 ms, `rimD()`), the house's full shader (Moto 2.9 s), the in-site sky wait and first glide not yet re-measured; VIT Innovations (innovations.vit.ac.in) in More work; pushed without `qa`, on the owner's call; 0.6.54 before it: (a visitor who scrolls 2 s after the landing: nothing new compiled while the camera moves (the preparation queue pauses for the scroll, `camMoving()`); the device screen stays dark, its OS hidden, until the camera stops if its programs aren't ready (the owner's rule: only the screen may wake late, never an object); the house's variants linked but drawn only from a still frame on (`variantsCold`); on GPUs with parallel compiles the desk's compiles start during the intro's tilt (`?tiltprep=0` off; mid-tilt stalls of 40–200 ms on the iPhone 16, shipped on the owner's call); the sky wait without the opening's rest pair (`peaks`, `peaks-mix` after the landing, `?peaksrest=0` keeps the one-pass path; Pixel 10 hold 4.0 → 3.1 s); open: the iPhone's first tilt frame (334–415 ms, older), Android's first glide soon after the landing (S25 367 ms, Pixel 10 448 ms, Moto G71 3 s: compiles that can't run off the frame thread), the total compile time itself; pushed without `qa`, on the owner's call; 0.6.53 before it: (the first glide from the peaks to the desk as smooth as the second (iPhone 16 455 → 28 ms, S25 333 → 33 ms, Moto G71 1,186 → 67 ms, BrowserStack): links without parallel compiles polled by a fence (`passPreparation.js`), the first glide's programs before the house's (`deskFirst`), the device screen's programs and the OS's DOM prepared at rest, the grass's transform feedback warmed, the glide rehearsed at rest (`?rehearse=0` off); the opening's programs started after the canvas is sized; the Duo's dock glass kept live across its slide; open: a half-built house builds its variants mid-glide (Pixel 10, Moto G71); pushed without `qa`, on the owner's call; 0.6.52 before it: (Control Centre's Display and Sound sliders clipped by a rounded `clip-path` (their wash and edge are GPU layers, which Chrome on Android clipped square inside the Duo's matrix3d layer, Galaxy S26); the glass shader skips panes under a pixel and guards its two divisions (0/0 drew black); open: black blobs on the Duo at rest on the S26, real (not the stream, not the OS DOM, not a NaN, not `invalidateFramebuffer`), cause not yet found; pushed without `qa`, on the owner's call; 0.6.51 before it: (the laptop's Dynamic Island: the lid's own pill (laptopShader.js, `uPillOff`) no longer drawn while the island is grown or folding (`islandPillHidden` in `islandStore.js`; its top peeked over the grown card), the fold back one piece: the content shrinks toward the camera on the pill's own curve and fades in 0.32 s (`.leaving` had lost to each block's entry animation, so it never ran), the island black to the end of the fold (its rest style had wiped the glass at once), the curve balanced (`0.45, 0, 0.2, 1`); open: one-frame black specks on the Duo's OS while it animates on the Galaxy S26 (Xclipse 960, Chrome), cause not yet found; pushed without `qa`, on the owner's call; 0.6.50 before it: (a speed pass measured on ten real phones (BrowserStack, `live-0.6.49.json` → `opt*-0.6.50.json`): first-load JS 154.4 → 146.6 KB gz (the 2D mist fallback in its own chunk, `mistFallback.js`, fetched only when 3D is off or fails; while the canvas waits hidden for its first 3D frame, now on every load at the opening, not only the intro, `allow2D()` builds nothing), slimmer house and tree workers (`houseLightData.js`, `treeLayout.js`), mirror probes frustum-culled by their own camera (house-parity 104/104, 0 pixels), idle GPU targets freed on touch devices only, at rest (the house's after 6 s on the peaks, the peaks' after 8 s parked at the pool: the M32 whole descent 19 → 33 fps, the iPhone 13's lost context gone in 3 runs), Control Centre's chunk fetched in idle time; the iPhone 15's and Pixel 10's opening stalls (330 ms, 1.4 s) from the first cut of this pass fixed; open: the Tab A9+'s ~610 ms opening stall (Adreno 619), the S21's switch 58 → 50 fps; pushed without `qa`, on the owner's call; 0.6.49 before it: (the Dynamic Island grown out, after Droppy, as one pill that expands and contracts around the permanent hardware pill: live activities (`islandLive` in `islandStore.js`) for Sound, Display, Wi-Fi, Bluetooth, Focus, Reduce Motion, Dark Mode, Caps Lock and charging, laid out as a Mac notch HUD; Now Playing from one shared player (`musicStore.js`, tracks in `music.js`, royalty-free only, empty for now) compact while something plays and as a card on hover (or "Not Playing"), its foot WebGL glass on a box below the camera's row, its bars coloured from the cover art (`artTint.js`), an output picker with the Tea Mug (once paired) muffling the music through Web Audio; a second activity buds the music off as a bubble; content stays while the pill closes on it; pushed without `qa`, on the owner's call; 0.6.48 before it: (the OS's WebGL glass follows its DOM wherever a container resizes: `glassStore.js` watches each pane's ancestors up to the screen with one `ResizeObserver` and keeps the glass live 0.4 s (a battery panel gaining lines, a menu growing a prompt); the Finder: four key fields with an eye on a locked item, macOS selection (a plate behind the icon, a pill hugging the name), double-click opens a text file in a reader and a locked item at its first key, and files drag onto folders, places and the dock's Trash, ending in an alert (`dragStore.js`; mouse only); key 1's line points to `ls -a`; pushed without `qa`, on the owner's call; 0.6.47 before it: (the CTF's fixes: Control Centre's WebGL glass (the card, the discs) follows a menu live as a prompt grows it; the Tea Mug says it doesn't trust you yet before key 2; `cal` in the Terminal marks the developer's birthday (the PIN's clue, "Calendars remember"); the last clue names Dark Mode as a switch for the whole scene; pushed without `qa`, on the owner's call; 0.6.46 before it: (the Finder (`FinderApp.jsx`): the home folder the Terminal shows, moved to `homeFolder.js` so the two can't disagree, as icons or a list with a sidebar, a preview, search across everything, keyboard navigation and its own menus; on the Duo its places as chips and the preview as a sheet; the Terminal copies what's selected in it; "The locked file", a CTF across the OS (`ctfStore.js`, `EasterEggs.md`): four keys from the battery, the Terminal, Control Centre and the lights unlock `EasterEggs.md` and `secrets/`, every stage AES-GCM ciphertext under the answer before it (`ctfSealed.js`, from the gitignored `scripts/ctf/plain.json` by `npm run ctf-seal`); pushed without `qa`, on the owner's call; 0.6.45 before it: (each app zoomed on its own: while a device's OS is up, Ctrl or Cmd with `+`, `-` or `0` zooms the focused app's window body (CSS `zoom`, `zoomStore.js`, `0.67`–`2×`, per app, for the visit) instead of the browser zooming the page; Zoom In, Zoom Out and Actual Size in every View menu, the Terminal's Bigger/Smaller folded into it; pushed without `qa`, on the owner's call; 0.6.44 before it: (zero-raymarch `intro.tilt` homography, `gl.fenceSync` GPU drain, `650 ms` compile grace floor, and far-distance-only indoor house detail LOD — zero pixel change on settled stills, zero close-up pop-in: marched the landed `0°` mountain G-buffer once during `intro.hold` and reprojected it via pure pitch homography (`uGeoTilt` in `peaksShader.js`) across the 2.2 s tilt so `intro.tilt` skips `peaks-coarse`/`peaks-geo`/`peaks-hor` completely, gated hold→tilt transition on a non-blocking `gl.fenceSync` GPU drain so Adreno 619 finishes queued offscreen bake/march passes behind the CSS sky backdrop (with `1`-band/frame `outer` bake pacing on touch and `0.5×` offscreen `peaks-lit` scaling only on ultra-slow GPUs with `introBakeMs > 2.5 s`) — Desktop Retina `71.5/70.3 → 120.0 fps` (`0` frames > 20 ms, max `9.4 ms`), iPhone 13 `58.1 (max 85 ms) → 60.0 fps` (`0` frames > 20 ms, max `19 ms`), Pixel 10 `36.9 → 56.1 fps` (+52%), Tab A9+ `1.8 (max 871 ms) → 9.1 fps` (5.1×, max `179 ms`), Moto G71 `1.5 (p50 618 ms, max 1,771 ms) → 5.9 fps` (4×, `p50 50.2 ms`, max `653 ms`); raised `createCompilePacer`'s non-parallel idle grace floor `500 → 650 ms` in `passPreparation.js`, cutting Pixel 10 opening long tasks `1,181 → 0 ms` while keeping Moto G71 `52.6 fps / 0 ms LT` and Tab A9+ `78.7 fps / 0 ms LT`; added far-distance-only (`> 40 m` from house center) motion indoor detail LOD in `houseLights.js`/`MistCanvas.jsx` skipping sub-pixel indoor non-lamp clutter on `motionTier ≥ 1` while keeping 100% of the mesh up close and at rest; 0.6.43 before it: (universal GPU-adaptive opening, intro, and scroll performance pass — zero GPU regex for compile/motion pacing, bit-exact `0` changed pixels on settled stills: replaced hardcoded GPU-tier compile budgets with TCP slow-start `createCompilePacer` in `passPreparation.js` (`1 → 2 → 3` slots, `LINK_STATUS` block + `rAF` compositor-stall backoff) and staggered `peaksFar` launches so slow GPU processes never freeze on cold compiles — Moto G71 `rest.opening 15.6 → 52.2 fps / 0 ms LT`, Galaxy S21 `59.6 fps / 100%@60Hz / 0 ms LT`, OnePlus 12R `77 fps`, Pixel 8 `50–53 fps`; added hidden `1×1` `peaks-lit` PSO warm-up during `intro.hold` — Moto G71 `intro.tilt 1.9/1403 → 5.4/267 ms` (2.8×), S21 `intro max 134 → 33.6 ms`; added vertical letterbox frustum culling (`boxSeen(..., yPad)` in `deskCamera.js`) across grass, flowers, trees, house depth/solid/leaves, glass `copyFrame`, pool reflection, and `bloom-add`; added spike-guarded adaptive motion `frameScale` (`1.0 / 0.84 / 0.72 / 0.55` only while moving on GPUs falling behind vsync across `aoPass.frame` and `deskFrameTarget`, snapping back to bit-exact `1.0×` at rest), skipped 22k invisible houseplant leaf instances during mirror/struggling-GPU scroll, and paced touch pool reflection & caustics on struggling GPUs — Moto G71 `climb +76% / climbHouse +71%`, S21 `climb +26% / climbHouse +23% / climbAlt +40%`, iPhone 13 `climb +39% / climbHouse +38%`; 0.6.42 before it: (real-phone regression fixes from `profile-0.6.41-night.json`, bit-exact `0` changed pixels on settled house/pool frames: split `!extParallel` compile budget so flagship/standard phones keep `3` slots + `600 ms` grace while `budgetGpu` (`Adreno 619` / `Mali-G5x`) returns to `2` slots + `200 ms`, fixing Moto G71 / Tab A9+ / M32 cold-load opening stalls while keeping Pixel 10 / OnePlus 11R / S25 wins; reverted `copyFrame` from `gl.blitFramebuffer` back to `gl.copyTexSubImage2D` after `0.8–0.9` mid-frame blits/draw regressed Mali-G78 on Galaxy S21 and doubled iPhone 13 `climbHouse` worst frame; reverted `budgetGpu` `1`-band `intro.hold` bake cap so M32 and Tab A9+ finish baking during the intro; dropped `15 Hz` caustics scroll timer while keeping letterbox `poolClipped` `slopeOnly` skip; kept off-thread `underIndices` and `mirrorUbo`; 0.6.41 before it: (the OS: the Duo's split view, two apps either side of a divider that drags anywhere (to an edge closes that side; a tap pairs them, so opening one opens both) and a home bar whose swipe up goes home (`splitStore.js`, `DuoSplit.jsx`); a window wholly covered by another hidden, still mounted, so switching apps no longer flashes the wallpaper; a scroll or swipe on the OS no longer glides the page to the house (windows own their wheel, an unfocused app's frame takes no touches, the page doesn't scroll natively on a touch screen while a device's OS is up: `osLive.js`); Control Centre's toggles gold over an app on the Duo; the Terminal (`TerminalApp.jsx`): a home folder from `app/site.js`, real commands, `open` for apps and projects, its own menus and eggs; pushed without `qa`, on the owner's call; 0.6.40 before it: (probe-backed phone polish pass, bit-exact `0` changed pixels on settled house/pool frames: raised `!extParallel` idle `LINK_STATUS` grace window `200 → 600 ms` with `3` in-flight compile slots across Android Chrome; moved 1.55M-index `underIndices` filtering off main thread into `houseWorker.js`; switched `copyFrame` from `gl.copyTexSubImage2D` to hardware `gl.blitFramebuffer` via `glass.copyFbo` and gave `drawPoolReflection` its own `mirrorUbo`; added `slopeOnly` mode in `poolWater.caustics` to skip 448k-tri caustics refraction while the pool sits under active letterbox bars and pace it to `15 Hz` during active touch climb scrolls while keeping the 1-tri slope live; capped `peaksBakeStep` `intro.hold` batching to `1` band/frame on `budgetGpu`; 0.6.39 before it: real-device polish & OS drag smoothness pass: disabled `gl.invalidateFramebuffer` on `/Apple/i` GPUs across `MistCanvas.jsx`, `bloom.js`, `poolWater.js`, `wallpaperShader.js` and `glassShader.js` — applies to both iOS Safari and macOS ANGLE Metal including M4 perf baselines, `+53%` FPS / `-90%` max frame on iPhone 15 `climbHouse` with `0` changed pixels; added 200 ms `minAgeMs` grace window and 1-link-per-32 ms idle cap in `passPreparation.js`/`MistCanvas.jsx` when `KHR_parallel_shader_compile` is absent, verified absent on Pixel 7 Android Chrome; fixed Adreno 830's FMA-distributed `noise()`/`rimNoise()` vertical cliff seam down the hero peak on Galaxy S25 using integer `ivec2` lattice offsets; eliminated window/slider drag jank via pure-JS `glassStore` drag/resize fast-path bypassing `beginLayoutReads`, frozen wallpaper pointer tilt while dragging with unmount cleanup, cached slider width + GPU-composited `scaleX`/`translate3d` wash, and leaf `[data-dim-veil]` opacity instead of root `--os-dim`; loaded `Window` eagerly on `MacDesktop` mount so Duo apps open immediately; 0.6.38 before it: real-phone GPU & rest-throttling pass, zero pixel diff on settled frames: gated `screenFading`/`screenGlassDirty` on `deskSeen` so `house`/`pool` rest throttling & `restNap` stay active; decoupled `screenWpLast` from `screenLast` + skipped glass mipmap on glass-only updates + paced glacial wallpaper drift to `restScreenHz` during scrolls; paced touch `poolWater`/448k-tri caustics to `30 Hz` during climb scrolls; added `gl.invalidateFramebuffer` on wallpaper, glass, pool water/caustics and `peaksKept` FBOs; split `warmDeskPipelines`/`warmHousePipelines` to 1 PSO per idle turn and pipelined `scheduleQueue` shader compiles; coalesced contiguous same-program runs in `drawSolid` and early-rejected outdoor front-room lamps against front glass openings before `L_K`/`L_W` fetches; 0.6.37 before it: search: the résumé's public facts in the page's HTML, the JSON-LD and llms.txt, all from `app/site.js` (education, Mumbai, the internship, more work, awards, skills, LinkedIn in `sameAs`); a title with the stack and a description naming VIT Vellore; never the phone or the personal address; pushed without `qa`, on the owner's call; 0.6.36 before it: zero-pixel-diff optimization pass: `LMB3` `R11F_G11F_B10F` lightmap encoding cutting `lightmap.bin.gz` 541.9 → 278.9 KB with bit-identical GPU bits; lazy 2D `mistShader` compile with explicit `layout(location = 0) in vec2 aPos;` and non-blocking `KHR_parallel_shader_compile` polling for `peaksPrograms()` during `intro.hold` with once-per-frame `peaksBakeFrame` guard; `LaptopScreen`/`DuoScreen` gated by active device and descent start; `:path+` cache-header fix for `/house` 404, `poweredByHeader: false`, `/api/github` `Cache-Control`, `houseWorker.js` `AbortController` on IDB lightmap hit, deduplicated/deferred `MacDesktop` preconnects, and scoped `BrowserApp` `setControls` deps; 0.6.35 before it: a window kept inside the screen it is drawn on, so one opened at the laptop's size fits the Duo; the dock's icons drawn once at full size and scaled, so their gradients no longer flicker as it magnifies; pushed without `qa`, on the owner's call; 0.6.34 before it: every app's window code, the Browser's icons and connections to its framed projects fetched in idle time, so an app opens with its content and a project starts loading sooner; Control Centre's sliders and song in the OS's ink over an app on the laptop too; pushed without `qa`, on the owner's call; 0.6.33 before it: the Browser's icons fetched in idle time once the OS is up and kept a day, so its start page doesn't open on blank tiles; pushed without `qa`, on the owner's call; 0.6.32 before it: a touch that starts on the device's OS is the OS's: a swipe for Control Centre or in an app never glides the page; search: the title with the role, a `ProfilePage` JSON-LD with the projects as an `ItemList`, and the projects, GitHub and contact as real HTML, all from `PROJECTS` in `app/site.js`; pushed without `qa`, on the owner's call; 0.6.31 before it drew the Duo's OS whole on Chrome for Android, with no backdrop filters in it (they made Android drop its layer's tiles) and the app blurring behind Control Centre and Notification Centre instead; Control Centre grows out of the Duo's status ring and folds back into it (`useDuoMorph`: the Wi-Fi glyph into its card, the dots into signal bars, the ring into a battery); the time sits evenly in the corner; pushed without `qa`, on the owner's call; 0.6.30 before it ran the OS on the iPhone Duo: the laptop's own `MacDesktop` in the Duo's layout (`DuoScreen.jsx`, `/duo`), the dock as a column beside the window, the status ring and clock above it, its own tall wallpaper, glass, the outer screen showing the wallpaper while shut, and a clock that follows the visitor's 12/24-hour setting; pushed without `qa`, on the owner's call; 0.6.29 before it faded the OS's DOM with the wallpaper's own wake curve and fetched its code on the way down to the desk; 0.6.28 before it brought real menus for the Browser and Mail through `appControls.js`, windows opening out of and closing into their dock icons, the dock hiding over full-screen apps; 0.6.27 before it put the Browser in Safari's compact layout, opening zoomed, with eight framed projects; framed sites keep their scroll; panels close on any outside click; 0.6.26 before it brought the OS's first apps: Mail, which really sends through Resend (`app/api/mail`, honeypot, time and per-IP limits, nothing stored), and the Browser (tabs, the owner's six deployed projects framed live under a `frame-src` allowlist built from `components/mac/browserSites.mjs`, GitHub as its own page from `app/api/github`); pushed without `qa`, on the owner's call; 0.6.25 before it redesigned the OS's app and dock icons in `components/mac/apps.jsx` as original dimensional colour SVGs on continuous squircles — luminous-glass tiles for Finder, About, Mail, Notes, Browser and Photos, machined aluminum/titanium for Terminal and Settings, and an obsidian/champagne-gold fluted bin for Trash — with `useId()`-scoped defs, zero SVG `<filter>` passes, and `-95` lines of duplicated icon CSS removed; pushed without `qa`, on the owner's call; 0.6.24 before it fixed slow-GPU adaptive quality and updated crawler/manifest files): the `0.6.x` device screen, its shell
built (menu bar, the laptop's Dynamic Island, a glass dock, windows with
solid bodies in a glass rim, Notification and Control Centres, the battery,
easter eggs in every control: `EasterEggs.md`), on the desk's laptop, with
an iPhone Duo in its place on portrait frames. Behind it, done: the 3D
opening and its intro (`0.5`), the flight down the valley onto the desk
(`0.3`, `0.5.3`), the house and pool (`0.4`), and the speed work from
`0.4.38` to `0.6.15` (the house prebuilt, cached and culled, the lighting
baked, the page drawn only when something changes). What each release
changed and measured is in `CHANGELOG.md`; the plan is `ROADMAP.md`.

Things the code relies on that are easy to break:

- **Every shader declares `precision highp int`** (`0.4.41`, `0.5.44`):
  phone GPUs run ints at mediump by default, which overflowed the house's
  light cells (the dark garden on Adreno and Mali) and the trees' hashes.
  Check shader changes on real phones (`npm run device-profile`); the M4
  doesn't show these bugs.
- **Texture unit 9** holds the device screen's texture and the sun's
  shadow map: anything that draws with it bound must go through the guards
  (`bindScreenUnit`, `restoreShadowUnit`; `0.6.3`, `0.6.6`, `0.6.14`).
- **Generated files:** rerun `scripts/house-pvs.mjs` when the house's mesh
  changes, and `npm run lightmap-bake` when its lighting or shader does
  (the unit tests fail when either is stale). Production shaders ship
  without comments (`scripts/glsl-strip-loader.cjs`), and the baked
  lightmap is keyed by the stripped text (`glslKey`).
- **No backdrop filters in the Duo's OS** (`0.6.31`): inside its
  perspective layer, even one at opacity 0 makes Chrome on Android drop
  whole raster tiles of the layer (half the OS blank). `.screen[data-duo]`
  turns them all off; desktop Chromium never shows the bug, so check the
  Duo on a real Android phone (BrowserStack) after OS style changes.
- **Pushes without `qa`** have been the owner's call release by release
  (`0.6.12`–`0.6.59`); the rule below still stands unless they say so.

**Next:** the `0.6.x` device screen goes on (`ROADMAP.md`, "The device
screen"): the apps (About, Spotlight and Settings), then the Dynamic Island grown out (`ROADMAP.md`, Later). Still open from
before: the owner's next steps on the valley flight, the cliffs' own detail
and the fallback's stills; the pool climb at the screen's rate (60 fps on
60 Hz phones, 120 on 120 Hz, 120 on the M4 with headroom; `ROADMAP.md`,
Planned). Measure real phones with `npm run device-profile` (BrowserStack,
authorised by the owner; keys in `.env.local`); phone GPU timers aren't
available to web pages, so isolate costs with URL flags (`?dpr=`,
`?grass=0`, `?hao=0`, `?housecull=0`, `?earlyz=0`, `?skip=scene,meadow`,
`?pvs=0`, …).

On 2026-10-29 the owner approved fully preparing the 0.4.35 reference
mirrors before strict comparisons. Use `scripts/prepare-house-reference.mjs`
in a separate reference worktree and `house-parity.mjs --prepared-reference`.
Keep original pixel limits and document untouched-reference differences.
This does not authorize other reference geometry/shader changes.

Full quality remains mandatory: retain all intended geometry and plant
variation; no reduced precision, resolution, samples or
detail to meet performance targets. One exception (the owner, 2026-11-20):
while the camera is moving, a pass may render at lower resolution (0.5.13's
P5/T2), as long as the frame the scroll stops on is full quality; parity
checks still frames. Not the whole frame on the desk-to-pool climb, though
(0.5.17's half size, off since 0.5.20 on the owner's call: too soft), except
the adaptive motion scale (`0.6.43`, the owner's OK): only on a GPU that falls
behind vsync while moving, stepping `1.0 → 0.84 → 0.72 → 0.55` (the floor)
on measured frame times, never by GPU name, and back to `1.0` the moment the
scroll settles; a GPU that keeps up stays at `1.0`. R4's far-grass LOD stays out. Do not claim the pool jank is fixed.

## Versioning

The rebuild goes layer by layer, and the version line tracks which layer:
`0.1.x` the atmosphere (done), `0.2.x` about me (the camera pull-back,
done), `0.3.x` projects (the desk, done), `0.4.x` contact (the house and
pool, done to `0.4.69`), `0.5.x` the opening hills in 3D (done to
`0.5.45`), `0.6.x` the device screen (current, from `0.6.0`), `0.7.x`
header navigation, `0.8.x` real content, `1.0.0` ship. The table, with where the
current line stands, is "Version lines" in `ROADMAP.md`; it's the user's
current thinking and will change.

**Before every commit, ask which version to bump to** — never pick one
unilaterally — then update `package.json` and any other file carrying a
version (the README badge and "Where it stands", PRODUCT.md's current version,
`package-lock.json`, a `CHANGELOG.md` entry and a note here under "Current
release and follow-up") so nothing drifts from the git tag. Do not add Claude co-author or
attribution trailers to commits or PRs.

### Commit messages

Conventional Commits, with the version in the scope slot:

```
<type>(vX.Y.Z): <summary>
```

```
feat(v0.2.0): Stage the hero name reveal on first scroll
fix(v0.1.2): Keep the sun hit target in step on resize
docs(v0.1.2): Drop AbG OS branding and align the direction contract
```

(Commits up to `v0.1.2` used the older `<type>: vX.Y.Z <summary>` form.)

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`,
`chore`. The version is the one the user confirmed for this commit and must
match `package.json` and the tag.

### Derived surfaces follow the site

Several files reflect the site's look or content but aren't the site itself.
They drift quietly as UI decisions pile up. **Whenever the version line moves
(`0.1.x` → `0.2.0`, and so on), re-check each one against the current site and
update it in the same release.** Do the same sooner if a change clearly
affects one of them, such as a new palette, font, route or real content.

| Surface | Must match |
|---|---|
| `components/ErrorScreen` (404, `error.jsx`, `global-error.jsx`) | The current scene, type and palette. The live pages sit on the real atmosphere (from the root layout); `global-error` paints the opening's sky as a still (`public/intro/`, as the intro's backdrop). A new layer style belongs here too. |
| `app/opengraph-image.jpg` (+ `.alt.txt`) | The current brand mark / share card (ribbons mark since `0.6.5`). Next fills `twitter:image` and its alt from it: there's no separate Twitter card file. |
| `app/icon.svg` / `apple-icon.png` | The current palette and mark |
| `app/site.js` / metadata | Real role and description. No claims beyond PRODUCT.md's evidence. |
| JSON-LD (`app/layout.jsx`) | The same facts, plus links that actually exist |
| `app/sitemap.js` | Every live route, nothing dead |
| `app/llms.txt/route.js` | Current content, projects and links |

### Pre-push checks

Before every push, verify against a production build (`npm run build &&
npm run start`), not the dev server. Report what fails. Don't push around it
silently. Items marked *(once built)* start applying when the matching
`ROADMAP.md` "Before 1.0.0" item lands. Until then, note them as known gaps.

`npm run hygiene` (`scripts/hygiene.mjs`) checks the machine-checkable items
against a running production server: `lang`, titles and descriptions, the
`<h1>` count, `<img>` alt, source maps, the 404, robots, sitemap, llms.txt,
favicon, canonical, OG image and JSON-LD. CI (`.github/workflows/ci.yml`)
runs `npm run test:adaptive`, `npm run test:unit`, the build and hygiene on
every push to `main` and every PR. CI has no GPU, so the rest runs locally.

**Quality control runs before every push** (the owner's rule, from
`0.2.9`): `npm run qa` against the production server, in one of two tiers
it picks from the diff against `origin/main` (`scripts/README.md`):

| Push | Tier | Runs |
|---|---|---|
| Only docs (`*.md`, `*.txt`, `LICENSE`, a version-only bump) | quick | parity at scroll 0 |
| Anything else | full | parity at every scroll, `regress`, perf with its gate, switch, intro, startup, screen |

The checks CI already runs (both test suites, hygiene) are left to CI and
not run locally (the owner, 2026-10-23); `npm run qa -- --ci` adds them.

Planned, not built: the full tier narrowing to the parts a change reaches,
found through the import graph plus declared links, with a full sweep when
a line closes and before `1.0.0` (`ROADMAP.md`, "Testing: only what a
change touches"). Today the full tier runs everything.

`qa` only runs the other scripts and prints one table; no check lives in
two places. Console errors, overflow and the hit target are checked inside
parity; tile dropout and the sharpness report inside perf. Report the table
with the push; a failure blocks the push until it's fixed or the owner
accepts it. The scripts launch only Chromium; WebKit is checked by hand.

- [ ] `<html lang="en">` present.
- [ ] Every route has its own `<title>` and meta description. No duplicates, and
      no framework or boilerplate defaults ("Create Next App", "Vite + React").
- [ ] At most one `<h1>` per page *(exactly one, once built)*.
- [ ] Every `<img>` / `next/image` has meaningful `alt`. Decorative ones use
      `alt=""`. Decorative SVG/canvas is `aria-hidden`.
- [ ] Zero console errors or warnings on load and on the day/night toggle, in
      Chromium and WebKit (Safari or Playwright's WebKit, by hand).
- [ ] No browser source maps shipped (`productionBrowserSourceMaps` stays
      off). No `.map` files served from `/_next/static`.
- [ ] Bundle: Next 16's `next build` no longer prints route sizes, so
      compare the gzip sizes of `.next/static` (the first-load chunks
      especially) against the previous push. Flag any jump, and anything new
      in the first-load JS.
- [ ] Favicon, custom 404, canonical, OG image and JSON-LD all resolve.
      `robots.txt` doesn't block AI crawlers. `sitemap.xml` lists every route
      and nothing dead. `llms.txt` matches the current content.
- [ ] *(once built)* View source shows real text content, not an empty shell.
- [ ] The atmosphere still adapts: phone portrait/landscape, iPad, laptop,
      ultrawide, and one odd aspect. No squashed ridges, no horizontal
      overflow, and the sun hit target sits on the painted sun.
- [ ] Quality holds on every display (the standing rule from `0.2.11`,
      `ROADMAP.md`): no visible softening on large high-DPI frames (5K@2,
      6K@2), and nothing tied to 120 Hz. Any new resolution cap or quality
      step is measured there before it ships.

## The OS's apps and the Browser's projects

The owner's rules (2026-12-10).

**Adding a project to the Browser** (`components/mac/browserSites.mjs`)
takes all of these in the same change, not just the entry:

1. **The entry:** `id`, `title`, the live `url` on its own `abgupta.me`
   subdomain (not a `vercel.app` address), a one-line `blurb` with no
   claim the site doesn't back up, a `tint`, and `frame`.
2. **A favicon** in `public/browser/` (the CSP serves images from
   `'self'` only). If the site has none, design one in its own palette
   and add it to the project's repo as well, so the site and the tile
   match.
3. **Framing:** check the site's `X-Frame-Options` and `frame-ancestors`.
   If it refuses, fix that in the project's repo (allow `'self'` and
   abgupta.me, nothing wider) rather than leaving a card; `FRAME_ORIGINS`
   then puts it in the CSP's `frame-src` by itself.
4. **`llms.txt`** (`app/llms.txt/route.js`), the "Projects" list.
5. **The repo's GitHub homepage** set to the same URL (the GitHub page's
   Live link reads it).
6. The menus need nothing: Bookmarks and History read `SITES`.

**Every app gets real menus.** An app publishes its state and commands
with `setControls(app, …)` (`components/mac/appControls.js`), and
`MenuBar.jsx` gives it its own items (`OWN_MENUS`); a menu an app doesn't
fill falls back to the shared ones. No menu says "Nothing here yet" once
an app is built, and no item is a dud: if it can't work, leave it out.

## Reading the repo (keep context lean)

A project rule, for every session and every subagent brief:

- **Search, then slice.** `grep -n` for the symbol, then read only that range
  (`offset`/`limit`, or `sed -n 'a,bp'`). Read a file whole only if it's
  short (under ~100 lines) or you are rewriting it.
- **Never re-read** a file already in context, or one you just edited.
- **Trim tool output.** Pipe test, build and harness runs through
  `tail`/`grep` for the summary lines. Write long reports to a file and read
  back only what's needed. Look at a screenshot only when you need to judge
  something visually, and crop it to the region first.
- **Subagents sparingly** (the owner, 2026-10-01: each one reloads the
  whole context, which costs more than it saves). Spawn one only when the
  owner asks, or when a job is too big to do inline in about ten steps;
  never for speculative work. Otherwise do the work inline with batched
  tool calls. A subagent's brief names the exact files and the one or two
  rules it needs (never "read CLAUDE.md").
- **Passing checks cost one line.** Harnesses print a single summary line
  per check when it passes; detail (per-case tables, diff images, frame
  dumps) is written to their out dir and printed only for what failed.
  Read only the failures, never a passing check's detail.
- **Images only to judge a failure,** cropped to the region in question,
  and never again once it's fixed. Nothing already verified gets re-read,
  re-run or re-screenshotted to "double-check".
- **Read only the part you're changing.** Working on one part (say the
  grass) means reading its files and the interfaces of what it reaches (the
  same reach `qa` uses, `ROADMAP.md`, "Testing: only what a change
  touches"), not the code, docs or renders of parts that already work (the
  desk). Subagent briefs name exactly those files.
- **Subagents report short:** a final message of a few lines with the
  numbers and the paths to their notes; no pasted logs, no images unless
  asked.

## Commands

```bash
npm run dev            # next dev
npm run build          # next build
npm run start          # next start
npm run test:adaptive  # adaptive-quality unit tests (no GPU; CI)
npm run test:unit      # colour, paletteAt and sceneAt unit tests (no GPU; CI)
npm run hygiene        # pre-push checks against a running prod server (CI)
npm run parity         # layered vs GL, pixel by pixel (local, GPU)
npm run perf           # frame timing, fps gate, tile dropout (local, GPU); `-- --house` sweeps the house alone (info, not in qa)
npm run switch         # no cut in a day/night switch, frame by frame (local, GPU)
npm run qa             # runs the checks above, one table; before every push (local, GPU)
npm run intro          # the opening's intro: hold, tilt, landing unchanged at rest (local, GPU; in qa)
npm run startup        # what loads when: first-load JS budget, the desk chunk, the house after a first scroll (local, GPU; in qa)
npm run screen         # the device screen: drawn on the laptop and the Duo, the OS over each (local, GPU; in qa)
npm run device-profile # real phones (BrowserStack): rests, moves, switch, the device screen, stills per GPU; replaces `devices` (on the owner's call)
npm run intro-backdrop # renders public/intro/sky-{day,night}.jpg from a running prod server
npm run sharp          # 5K/6K crest and grain crops, capped vs uncapped (local, GPU; not in qa)
npm run compare        # builds side by side: downloads, loading, rests, GPU ms per view (`-- --bases label=url,…`)
npm run lightmap-bake  # rebake public/lightmap/ (the unit test fails when it's stale)
npm run ctf-seal       # reseal the OS's CTF (components/mac/ctfSealed.js) from the gitignored scripts/ctf/plain.json
npm run baseline       # save regress's GL baseline (scripts/out/baseline)
npm run devices        # superseded by device-profile (2026-12-04): every shader on 31 real phones and tablets
```

## Tech Stack

- **Next.js 16** (App Router), React 19, plain JS/JSX (no TypeScript).
  Compiled for Safari and iOS 13 on (`browserslist`, `0.3.5`; Next's own
  floor is 16.4), with `instrumentation-client.js` filling in the built-ins
  older Safari lacks. A newer API goes there too, or behind a check.
- The atmosphere: a WebGL2 renderer (`components/gradient/gl/`) drawing the
  whole scene (the 3D opening peaks, the meadow and desk, the house and
  pool, the device screen's wallpaper and glass) with the palette from
  recipe files, and a layered DOM renderer (`components/gradient/layers/`)
  as the fallback (the 2D scene).
- **The glide** (`components/SmoothScroll.jsx`, `scroll/viewpoints.js`,
  0.6.19): wheel, swipe and keys glide at one pace between four
  viewpoints, on a frame loop that runs only while gliding; reduced motion
  scrolls natively. No scroll or animation library (Lenis went in 0.6.20).
- Plain CSS, structured rather than monolithic: **CSS Modules** beside each
  component (`Component.module.css`), with `app/globals.css` limited to
  tokens, reset and base type, and `styles/utilities.css` for global helpers
  like `.visually-hidden`. No Tailwind. New component styles go in the
  component's own module, never in `globals.css`.
- Fonts via `next/font/local` in `app/fonts.js`, self-hosted from
  `app/fonts/` (0.5.32; Google's latin files): **Unbounded** (display,
  weight 800 only, the `h1`'s; 0.5.12) + **JetBrains Mono** (body/labels),
  neither preloaded (0.5.17), exposed as
  `--font-display` / `--font-mono` on `<html>`. The device screen's OS
  uses the system UI face, as an OS would. Don't redefine those
  variables in CSS, because that bypasses next/font's size-adjusted
  fallbacks.
- Tests: Node's `node --test` for the pure maths (`scripts/`), Playwright
  (Chromium) for the local GPU harness. There are no e2e specs.

## Project Structure

```
app/
  layout.jsx       — metadata, JSON-LD, theme script, ThemeProvider; mounts the atmosphere and
                     the scroll layer once, so they persist across routes
  page.jsx         — home: server-rendered h1/intro (visually hidden), the `about`, `desk` and `contact` scroll tracks
  mac/page.jsx     — dev only (404 in production): the laptop's OS full screen (components/mac/MacDesktop.jsx)
  duo/page.jsx     — dev only (404 in production): the same OS in the Duo's layout (`<MacDesktop duo />`)
  house/page.jsx   — dev only (404 in production): a free camera through the house (components/HouseExplorer.jsx)
  not-found.jsx, error.jsx — render components/ErrorScreen
  global-error.jsx — root-layout failure: own <html>, static sky, no renderer
  fonts.js, fonts/ — next/font/local instances (layout and global-error) and their self-hosted files
  site.js          — site facts; url from SITE_URL, else Vercel's production domain, else localhost; PROJECTS (from browserSites.mjs) for the page's HTML, the JSON-LD and llms.txt
  robots.txt/route.js, sitemap.js, manifest.js, llms.txt/route.js — generated crawler & manifest files (robots.txt and llms.txt carry the copyright line, SITE.copyright)
  api/mail, api/github — (0.6.26) Mail's send (Resend; RESEND_API_KEY, MAIL_TO, MAIL_FROM) and the Browser's GitHub page (public repos, cached 10 min)
  icon.svg, apple-icon.png, opengraph-image.jpg (+ .alt.txt; also twitter:image)
  globals.css      — tokens, reset, base type only
styles/utilities.css — global helpers (.visually-hidden)
components/
  Stage.jsx            — full-viewport shell for every scene
  AtmosphereField.jsx  — the scene behind every page: backdrop sky, renderer pick, sun toggle
  SunToggle.jsx        — hit target on the painted sun or moon (follows sunSpot.js)
  LampToggle.jsx       — the desk lamp as a control: click to switch day/night, drag its top half (0.3.11)
  SmoothScroll.jsx     — the scroll layer: the glide between viewpoints, publishes the descent's progress
  HouseExplorer.jsx    — the /house route's free camera view (dev only)
  mac/                 — (0.6) the device's OS: MacDesktop (also /mac and /duo, dev only; MacStandaloneCanvas draws its wallpaper there; `duo` its Duo layout), LaptopScreen and DuoScreen (laid on the desk laptop and the Duo, through quadMatrix.js), MenuBar, DynamicIsland, Dock (`side="right"` on the Duo), Window, Notifications, ControlCentre; apps.jsx (the apps' names, menus, icons); MailApp, BrowserApp and browserSites.mjs (0.6.26: the Browser's sites, also read by next.config.mjs for the CSP); appControls.js and appMenus.js (each app's state and its own menus, 0.6.28); stores (window, island, glass, motion, panel); wallpaperShader (RIBBONS for the laptop, RIBBONS_TALL for the Duo), glassShader; screen.js (the laptop's mm)
  scroll/descent.js    — the progress store (`about`, `desk`, `contact`), outside React; `?scroll=`, `?desk=`, `?contact=` pin it
  scroll/intro.js      — the opening's intro: hold in the sky, tilt down, the scroll lock (0.5.38)
  scroll/houseReadiness.js — the house's preparation status and the scroll's holds for it (0.4.37)
  scroll/DescentTrack.jsx — an empty block giving a stretch its scroll length (TRACK_LVH)
  scroll/stops.js      — where the scroll comes to rest (the snap targets, inside the camera's holds)
  scroll/viewpoints.js — (0.6.19) the four viewpoints the scroll glides between, at one pace
  scroll/Letterbox.jsx, SpeedLines.jsx — (0.6.19) film bars and speed lines on the two journeys, from scroll alone
  ErrorScreen.jsx      — shared 404/error layout, palette-tinted scrim
  ThemeProvider.jsx    — day/night state, localStorage, `data-theme`
  gradient/
    gl/MistCanvas.jsx  — WebGL renderer (default): canvas, clocks, every pass, loading and warm-up, the device screen
    gl/deskSubsystem.js, houseSubsystem.js — the desk's and the house's code, each its own chunk (0.6.9; 0.5.22)
    gl/passPreparation.js, gpuCompletion.js, passProfiler.js, uniformCache.js — compiling and warming in idle time; GPU fences; the `?profile=1` pass timer; uniforms sent only on change
    gl/deviceProfile.js — where loading choices per device live (0.5.16)
    gl/mistGeometry.js — the studio's MIST maths (layout, ridge paint); MAX_DPR, GRAIN_SIZE, grainTexels
    gl/mistShader.js, crestShader.js, hashTable.js — the 2D scene's shader, the GPU crest pass, its hashes
    gl/adaptiveQuality.js — the resolution step from frame intervals (pure)
    layers/LayeredScene.jsx, ridgeMasks.js — fallback renderer: CSS layers, ridge alpha masks
    scene.js    — `sceneAt`: one frame of the scene, pure, for both renderers
    peaks.js, gl/peaksShader.js — the opening in 3D (0.5.0): its camera, the sun's and moon's paths; the terrain, mist, sky and bodies
    camera.js   — the descent (0.2): ridges, sky, ranges, meadow, palette, bodies, `ridgeLightAt`
    deskCamera.js — the 0.3 camera: the S path's keyframes, its pitch, the closing sky, the grass's light; the 0.4 one (CONTACT_PATH, the yaw, TURNED_HAZE, boxSeen)
    gl/grassShader.js, gl/footsteps.js — the meadow's instanced grass; the footprints (0.3.1)
    gl/bootPrint.js — the boot each print is, drawn fresh per load (0.3.2)
    gl/flowerShader.js, gl/treeShader.js — the wildflowers in the grass; the lone tree and copses, their shadows (0.3.5)
    gl/treeWorker.js — the trees' layout off the main thread (0.6.7)
    gl/deskShader.js — the desk: a trestle table built in code, its grain and shadow (0.3.6)
    gl/laptopShader.js, gl/laptopShape.js — the laptop: meshed in code, its lid, keys, logo and screen, its shine (0.3.9); its size, finish, shadow and screen light (0.3.8)
    gl/tabletShader.js, gl/tabletShape.js — the device on portrait frames (0.3.10; an iPhone Duo from 0.6.5), its books; its pose, shadow and screen light
    gl/lampShader.js, gl/lampShape.js — the desk lamp: its mesh from a pose; its light, shadow, flicker, on-screen outline and drag (0.3.11)
    lampSpot.js, lampPose.js — the lamp's outline on screen and its dragged pose, outside React (0.3.11)
    treeSeed.js — the copses' seed: kept per browser, new on a hard refresh (0.3.11)
    gl/propsShader.js, gl/propsShape.js — the things on the desk: notebook and pen, mug and steam, sticky notes, glasses; their places, shadows and the lamp's keep-out (0.3.12)
    gl/meshKit.js — the primitives the lamp, the things on the desk and the house are built from (0.3.12)
    gl/houseShape.js, houseMesh.js, houseRooms.js, furniture.js, plantMesh.js — the house on its hill (0.4): its plan and zones; its shell; its rooms (the curtains empty since 0.4.47); its furniture; its plants
    gl/leafInstances.js — leaves and the lavender's whorls and stems as instances of templates (0.4.48, 0.6.10–0.6.11)
    gl/houseBuild.js — the house's meshes built, shared by the worker and the build-time prebuild (0.4.56)
    gl/houseBlob.js, houseVertices.js — the house's wire format (packed vertices, oct16 normals, lossless filters) and the vertex tables (0.4.60, 0.6.12, 0.6.15)
    gl/housePvs.js — the visible set from the contact path (generated by scripts/house-pvs.mjs, 0.4.43)
    gl/houseLightmap.js, lightmapBaked.js, lightmapCache.js — the lamps' light on the lawn and roof deck: the bake, the shipped one (public/lightmap/, 0.5.16), its IndexedDB copy
    gl/houseLightPlan.js, houseLights.js, lightFixtures.js — the house's lighting (0.4.28): the brief as data; its lights by room, packed into a texture for the shader (0.4.30); their fittings
    gl/houseShader.js, houseShadow.js, houseGlass.js, poolWater.js, bloom.js — its surfaces and lamps; the sun's shadow map; the glass and the water; the pool's waves and caustics; the night's bloom
    gl/houseWorker.js — fetches the prebuilt house (public/house/) and decodes it as it streams, or builds it on a slow link; keeps it in IndexedDB (0.4.37, 0.6.7, 0.6.15)
    gl/mirrorProbe.js — the mirrors' reflections: a probe of each one's room, box-projected (0.4.18)
    gl/garments.js — the terrace's towels and robe hook (the clothes taken out in 0.4.47)
    gl/homeDetails.js — sockets, switches, the Home display, the terrace's bar (0.4.22)
    gl/washrooms.js — the marble washrooms' cladding, toilet, vanity and walk-in shower (0.4.23)
    gl/butterflies.js — the butterflies, a fourth kind in the birds' pass (0.4.24)
    gl/fireflies.js — the fireflies by night, a fifth kind, glows added on (0.4.26)
    gl/personMesh.js — the walker's design: a figure built on a pose's joints (0.4.24; `?person=`)
    gl/birdShape.js, birdFlight.js, birdShader.js — the birds in 3D: swallows, kites, geese (0.4.4)
    freeCam.js — the /house route's free camera
    gl/meadowShader.js, gl/meadowTexture.js — the meadow pass: the ground painted as grass, prints, flowers (0.3.2), the mist at the mountains' foot (0.3.3); each extra pass fails alone (`passProgram`, 0.3.4)
    orbit.js    — a switch: the sky's turn, the bodies' arc, palette keys
    colour.js   — hex/RGB, gamma-encoded `mixRgb`, oklab `mix`
    skyRamp.js  — the sky ramp every sky path uses; `rampAt`
    skyKeys.js  — a palette partway through keyframes (`paletteAt`)
    sky.js      — a recipe's sky as CSS; `SKY_VARS` (backdrop, static sky)
    sunLook.js, moonFace.js — the sun's look and RIDGE_LIGHT; the moon's face
    sunSpot.js  — where the body is painted, outside React (renderers publish, SunToggle follows)
    screenSpot.js — the laptop screen's four corners on the page, for the OS's matrix3d (0.6.1); the Duo's, its own store (duoScreenQuad)
    grainLayer.js — the grain as an overlay at device pixels (layered; GL when drawn below them)
    themes.js   — theme id -> { recipe, next }
    recipes/dusk-ember.js, moonlit.js — the day and night scenes
  (each component's styles sit beside it as Component.module.css)
docs/parts/       — one doc per part's internals (atmosphere.md, house.md); see "Parts"
public/           — moon.jpg, intro/ (the pre-WebGL sky backdrops); house/ (built by `npm run build`, not committed) and lightmap/ (by `npm run lightmap-bake`, committed)
.github/workflows/ci.yml — test:adaptive, test:unit, build, hygiene (no GPU checks)
scripts/          — qa (runs the rest), parity, perf, switch, intro, startup, screen, sharp, compare, hygiene,
                    device-profile (real phones; devices before it), adaptive-test, unit-test and the other *-test files;
                    the house's offline steps: house-prebuild (run by build), house-pvs, lightmap-bake, house-parity;
                    glsl-strip-loader (shaders without comments in production); strip-empty-maps (postbuild: the worker's empty source maps);
                    diagnostics: house-mesh-stats, pool-profile, pool-sweep, house-readiness-browser, prepare-house-reference;
                    lib/: console (shared console check), dropout (tile dropout), programs (every shader), harness, resolve-js
instrumentation-client.js — polyfills for older Safari (iOS 13 on; `browserslist` in package.json)
.env.example      — optional config (SITE_URL); `.env.local` also holds the BrowserStack keys; LICENSE — all rights reserved
EasterEggs.md     — every easter egg in the OS, with where it lives
```

## Parts

Each part's internals live in its own doc, read only when that part is
being changed (`ROADMAP.md`, "Testing: only what a change touches"):

| Part | Doc | Covers |
|---|---|---|
| The atmosphere | [`docs/parts/atmosphere.md`](docs/parts/atmosphere.md) | Recipes, both renderers (what the WebGL one draws today, the 2D scene), parity, the switch, resolution while moving, the `0.2`, `0.3` and `0.4` cameras and the 3D flight, the meadow, grass and desk, the URL and `data-` hooks |
| The house | [`docs/parts/house.md`](docs/parts/house.md) | The house on the hill and its pool: its modules, the plan room by room, glass, finishes, lighting, outside, how it's built, shipped and cached |

The invariants any change must keep, whatever part it touches:

- **Nothing about the look lives in a renderer.** Each scene is a recipe;
  each frame comes from one pure `sceneAt` (`scene.js`), which WebGL and
  the layered fallback only map to uniforms or CSS. They must match
  (`npm run parity`).
- **One scene for the whole site,** mounted once in the root layout,
  `position: fixed`, click-through except its controls (the sun and lamp
  buttons, the laptop's OS). Page content over
  it needs a z-index.
- **Three clocks only:** the spring at rest, the switch clock and, from
  `0.3.1`, the footprint clock (the grass's footsteps fading, ticked inside
  GL's frame loop, `ROADMAP.md` "0.3"). The wind (and the meadow's cloud
  shadows), the closing sky's birds, clouds and stars, the lamp's flicker, the mug's steam and (0.5.38, the owner's OK) the
  opening's one-shot intro tilt run on GL's frame loop too, not a loop of their
  own. Don't add another animation loop. The camera is a pure function of
  scroll, never sprung; the scroll itself only snaps onto the stops.
- **Frame budget:** 120 fps on the sweeps in `npm run perf`, and sharp on
  every display (Pre-push checks).


## Open Tasks

| Task |
|---|
| Content layers: real projects, resume, dev log, contact (the descent and the desk: see `ROADMAP.md`) |
| The about-me content on the pull-back: sky lanterns are the favourite, not final (`ROADMAP.md`, "0.2") |
| `0.6.x` (current): the device screen (`ROADMAP.md`, "The device screen"): the shell is built (menu bar, island, dock, windows, Notification and Control Centres, battery); the apps carrying the content come next |
| The house and pool's remaining work: the contact form over the pool, the walker, new curtains and clothes (`ROADMAP.md`, "0.4"); the pool climb at the screen's rate on phones (`ROADMAP.md`, Planned) |
| Carried over from `0.3`: the fallback's stills under the desk camera and the 3D opening (it holds the 2D pull-back's end; parity reports the opening as a gap), reduced motion on the 3D flight and the desk path (only the 2D pull-back shortens), and parity over those stretches |
| Ship hygiene before `1.0.0`: see `ROADMAP.md` (H1, SSR content, bundle) |
| Trust, privacy and accessibility (`ROADMAP.md`): analytics (Vercel, cookieless: shipped), `/privacy` (not built yet), form consent, keyboard, contrast, third-party audit; no fabricated facts |
| Decide whether an admin surface is still wanted |

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
