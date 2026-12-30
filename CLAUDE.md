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

**0.6.86** (2026-12-31) is current: a swipe on the Duo's wallpaper or dock goes to
the house, with a hint under it; the ring and the dock wait for a panel's code
before they leave; and a lighter scene on touch devices (memory freed at rest, a lower
resolution during the switch where the GPU falls behind). The full `qa` ran: all
passed but one of `regress`'s 39 views, pushed on the owner's word: the
Welcome note, which comes and goes on a timer, was caught at another moment than in the
baseline (the laptop up close, by day). It can fail that way on any run until
the note is kept out of the test's pictures and the baseline retaken.
The same phones are measured before and after this push (`scripts/out/device-ab-0.6.86/`).
Watch the climb after a rest on the OS, which must now build the freed targets again.
Not on a real phone yet: the
keyboard on an iPhone, swiping a notification away, Control Centre folding from
its Wi-Fi page (`0.6.84`), the film bars (`0.6.84`), the new hint. Not seen in real Safari: the two
centres' fades on the laptop (`0.6.85`). One frame of about 130 ms
remains on the G71 as Notification Centre opens. `device-apps` on the live site
(`0.6.83`–`0.6.84`; 39 devices upright, 17 sideways) lost no scene; seven upright steps failed,
five of them typing in the Terminal: the site or the script, not looked into.
Not fixed: the iPhone 13 on its side can lose its 3D scene while the apps are
used (1 of 3 visits on `0.6.82`, 1 of 4 on `0.6.83`; the stills cover and the
apps go on), probably memory, not confirmed; a page that stops answering on
BrowserStack (iPad 9th on both versions, iPhone 13 once on `0.6.82`; the page
or the connection, not known); an iPhone SE on iOS 15 that sometimes runs out
of memory in the first glide (2 of 17 fresh visits live, 0 of 15 with
`?house=0`: the house's preparation is the suspect). The first glide on the
iPad 9th is still 10–15 fps.
From `0.6.80`, not settled: the Browser's posters doubled for a moment as they
slid in the owner's Safari; they were rebuilt so that nothing changes size, but
Playwright's WebKit recordings still showed leftovers now and then on the tilted
laptop, so it needs a look in real Safari. `regress` failed four views at rest
on the device (the welcome, the Duo's larger dock): accepted by the owner, the
baseline retaken on 2026-12-30.
`0.6.79`, `0.6.78` and `0.6.77` went without `qa`. `0.6.77`'s keyboard was tried
live on BrowserStack: Mail stays clear of the real one on a Moto G71, a
Galaxy S25, an iPhone 15 (no zoom into its fields) and an iPad held upright.
Not yet: an iPad on its side, the page scrolled by hand to the desk on an iPhone (Safari scrolls
the page under the keyboard; tested with the scroll pinned), and an iPhone 13
that hung once while loading and not the next time. Waiting on the owner: a "why the
site is like this" note, and which URLs Search Console lists as Soft 404 (its
email of 2026-12-28; likely Product Explorer's, or the home page, whose text
is all visually hidden). `0.6.75` passed the full `qa`, narrowly on perf (118.4 fps,
floor 118) and the switch (×2.9, limit ×3). Still open from `0.6.74`: the first openings on the
Galaxy M32 can still hold a frame for about 230 ms, scrolling on the Moto G71
(36 fps by finger, one short test), and the house is ready later on a slow
phone whose OS is being used (M32 48 → 65 s). Opened on real phones by
script, not yet tried by hand: Spotlight, Settings, About, Notes and `0.6.67`'s
island (a tap opens its card on the Duo). Playwright's WebKit
draws no backdrop blur on the tilted laptop screen, so Control Centre's and
the notifications' glass over a window may be hard to read in Safari (not
checked).
Still open from recent releases: glides are still slow on budget Adreno
phones (618, 619; the Moto G71: 13–21 frames in the first glide's 3 s, 21–39 after) with frames
of 0.5–0.9 s as programs link; after a lost context there Chrome
refuses a new one, so the site shows its stills and reloads itself once
(`0.6.81`, tried only in emulation); a
130–420 ms frame on most phones when a first-time visitor glides within a
second or so of landing; black blobs on the Duo at rest on the Galaxy S26, and one-frame black
specks while its OS animates there (causes not found); the Tab A9+'s
~610 ms opening stall; the S21's day/night switch (58 → 50 fps). Where the
line stands: the `0.6.x` device screen, its shell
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
- **The laptop's screen adds its colour through `face`, not `col`**
  (`0.6.81`, `laptopShader.js`): as one more `else if` writing `col`, Adreno
  740 and 830 drew the whole screen black, and so does a plain `col += face`
  without its `if (isScreen)`. Only real phones showed it, held
  sideways: check a change to that shader on a Galaxy S25 or S23.
- **Texture unit 9** holds the device screen's texture and the sun's
  shadow map: anything that draws with it bound must go through the guards
  (`bindScreenUnit`, `restoreShadowUnit`; `0.6.3`, `0.6.6`, `0.6.14`).
- **Generated files:** rerun `scripts/house-pvs.mjs` when the house's mesh
  changes, and `npm run lightmap-bake` when its lighting or shader does
  (the unit tests fail when either is stale). Production shaders ship
  without comments (`scripts/glsl-strip-loader.cjs`), and the baked
  lightmap is keyed by the stripped text (`glslKey`).
- **The order of the opening's GPU commands** (`0.6.60`,
  `startPeaksPrograms`): without parallel compiles Chrome runs draws and
  compiles in the order asked, so the terrain's bake is sent before the
  other programs start. Starting a program ahead of it puts the wait back.
- **The preparation queue's `'pending'` and `'again'`** (`0.6.61`): a step
  that did some work and has more returns `'again'` (next idle slot);
  `'pending'` is for one waiting on something, and goes to the back of the
  queue. Twenty small draws returned as `'pending'` took 2.6 s. During the
  intro's tilt the desk's steps only start compiles, never build a mesh.
- **A program is warm only for the surface it was drawn on** (`0.6.62`):
  iPhones (Metal) build it again for the canvas, the frame target and each
  blending. A new desk pass goes in `deskWarmList`, which warms both; and
  test first visits on a cold iPhone (`introBakeMs` over 300), since
  BrowserStack's keep their built programs between sessions.
- **No live-pass warm-up without parallel compiles** (`0.6.65`,
  `warmLivePasses`): the grass's transform feedback, drawn over the opening,
  lost the WebGL context on an Adreno 619 every time; on the desk it's safe.
- **The 3D opening draws at the canvas's full size** (`0.6.65`): `frameScale`
  is chosen from the last frame's view, so a frame back over the peaks must
  reset it, or the scene fills only a corner.
- **The kept frame** (`0.6.70`, the Duo `0.6.72`; `drawScreenOnly`): while
  the device's OS is in use its screen is redrawn over the last whole frame. Anything new drawn
  over the screen without writing depth goes in `overScreen`, or it's wiped
  between whole frames. `window.__screenCheck()` (`?stillcheck=1`) must give
  `[0,0]`. The pointer over the OS or the desk leaves no footprints: a live
  print redraws the whole meadow at the display's rate.
- **Every house material has a group in `HOUSE_SPLIT`** (`0.6.65`,
  `houseShape.js`; the unit test checks): one left out isn't drawn on phones
  without parallel compiles.
- **A lazy part that has loaded is drawn directly** (`0.6.78`, `arrived` in
  `appLoaders.js`): through `dynamic()` React holds it back about 300 ms even
  when its code is in, and each app's first window stood empty that long;
  so did Notification Centre (`0.6.85`, `PANEL_LOADERS`).
- **Fade a frosted card itself, never the box around it** (`0.6.85`,
  `ControlCentre.module.css`): inside a parent below full opacity a backdrop filter
  can't see the app behind, so its blur snaps on when the fade ends.
- **The glass panes' boxes are read again once the camera rests** (`0.6.85`,
  `screenPaneLate`, `MistCanvas.jsx`): read while it moves, one can fail, and
  a window then stands with no body until something else changes.
- **The opening's renderer imports constants from `deskConstants.js`**, never
  from a shader's file: one import brings the whole shader into its download.
- **A lazy part loads through `loadRetry`** (`0.6.64`): a bare
  `dynamic(() => import(…))` whose file fails to arrive replaces the whole
  site with the error page.
- **Sizes in the OS are in `--mm` or `calc(var(--px) * N)`**, never bare px
  (2026-12-26): on phones and tablets the OS is laid out at the size it's
  shown (`DuoScreen.jsx`, `?duolay=1` off; the laptop's from `0.6.82`,
  `LaptopScreen.jsx`, `?laptoplay=1` off), and a bare px would stay large. In
  JS, multiply by the area's `scale` (`windowStore.js`).
  Set the devices' matrix3d through `setQuad`, and never lift it to measure:
  Safari repaints the whole OS (`docs/parts/atmosphere.md`).
- **An app's text size is CSS `zoom` on the window's body** (`zoomStore.js`),
  so everything in it grows, spacing too: what belongs to the window divides
  by `--zoom` (`0.6.79`, `Window.module.css`). A row's label keeps a basis
  and lets its control wrap under it. Check a new app at 150% on the Duo.
- **Text size starts from the screen** (`0.6.80`, `fitText` in `zoomStore.js`):
  `textSize` is `null` until the visitor picks one, then 100–150% by how
  large the device is shown.
- **What moves in the OS slides or is cropped, and never changes size**
  (`0.6.80`, the Browser's `.row`): Safari repaints a surface that shrinks a
  strip at a time, and the old card shows beside the new one.
- **The stills are pictures of the scene** (`0.6.81`, `gradient/stills/`): rerun
  `npm run stills` when the scene's look, its camera or the device's place
  changes, and look at them. No test knows when they're out of date, only when
  one is missing.
- **Anything new on WebGL glass needs a look without it** (`0.6.81`): use
  `useGlassFlat()` as "over a window" is used, or it gets the plain `data-flat`
  frosting. Check it with `?renderer=stills`.
- **Inside a zoomed app, browsers disagree on `getBoundingClientRect`**
  (`0.6.81`): before Chrome 128 it's in the element's own zoomed units.
  `layoutBoxIn` (`glassStore.js`) corrects it; a new measurement there that
  mixes inside and outside must too.
- **A fallback line only works for a value without `var()` or `env()`**
  (`0.6.81`): with one, a browser that lacks the unit after it drops both lines.
  Put the newer value in `@supports` (`DescentTrack.module.css`).
- **`color-mix()` in the OS's CSS has a stand-in** (`0.6.81`, `oldColours.js`,
  Safari before 16.2): mix the OS's tokens or plain colours, never
  `currentcolor`, which it can't work out. `?oldcolours=1` runs it anywhere.
- **Typed text goes through `typed.js`** (`0.6.77`): cut it with `cut`, never
  `slice` (half an emoji is "�"); look a typed word up in an object with `own`
  (`cat __proto__` crashed the Terminal); skip a key press while `composing`.
- **A phone's keyboard** (`0.6.77`, `keyboard.js`) slides the scene up
  (`[data-lift]`, `AtmosphereField.jsx`) and takes what it still covers off
  the windows' area: never `scrollIntoView` in the OS, which moves the page.
- **On Chrome for Android the keyboard lies over the page** (`0.6.84`,
  `overlaysContent` in `keyboard.js`), so nothing resizes and the site makes the
  one move. Use only the `height` of its `boundingRect`: its `top` isn't in the page's
  px. While a field is in use `--lvh` is held on `<html>`; anything sized by the
  large viewport uses `var(--lvh, 1lvh)`.
- **The scene's film bars must end under the page's** (`0.6.84`,
  `sceneBarShare` in `letterbox.js`): the canvas is taller than what shows.
- **On touch, a panel that a tap elsewhere shuts needs a `TapAway` behind it**
  (`0.6.84`): shut on the press, the phone gives the click to what's underneath.
- **Controls side by side in an app's bar take `even`** (`0.6.84`,
  `GlassButton.jsx`), and a search is a `SearchField`: panes in a row never match.
- **The scene is `lvh` tall, so the browser's bar covers its foot** (`0.6.81`):
  on a phone on its side that's the bottom of the laptop's screen. What sits
  there adds `var(--foot)` (`readBar` in `keyboard.js`), as the dock does. It also
  counts an iPhone's home bar (`safe-area-inset-bottom`, `0.6.83`).
- **`overscroll-behavior` goes on boxes that scroll, never on `*`**
  (2026-12-26): newer Chrome applies it to any `overflow: hidden` box, so a
  swipe starting on a name cut off with "…" went nowhere. Sideways strips
  scroll through `SmoothScroll.jsx` (`findScrollableX`), which cancels every
  other sideways swipe on the OS.
- **Every egg in `EasterEggs.md` has the visitor's line under it** (`  > **…**`):
  the CTF's list is made of them. Run `npm run ctf-seal` after an edit (the
  unit test fails when it's stale).
- **A touch device is `isTouchScreen()`** (`0.6.82`, `touch.js`), not
  `maxTouchPoints` alone, which Windows laptops with a touchscreen pass too.
- **No backdrop filters in the Duo's OS** (`0.6.31`), nor in the laptop's on
  phones and tablets (`0.6.82`, `.screen[data-touch]`): inside its
  perspective layer, even one at opacity 0 makes Chrome on Android drop
  whole raster tiles of the layer (half the OS blank). `.screen[data-duo]`
  turns them all off; desktop Chromium never shows the bug, so check the
  Duo on a real Android phone (BrowserStack) after OS style changes.
- **Loops kept rolled by a uniform that is never set** (`uTerrZ`, `uTreeZ`,
  `uDuoZ`, `uPropZ`, `uDeskZ`, `uGrassZ`, `uFlowerZ`; `0.6.55`, `0.6.59`)
  are deliberate: unrolled, phones compile a copy of the body per turn.
  Uniform arrays read in a loop fail to link on Adreno under ANGLE; the
  footprints use a texture for that reason (`0.6.56`).
- **The résumé's facts in `app/site.js` and `app/resume.js` are the public
  ones only**: never the phone number, the personal address or the personal
  email (`0.6.37`). After editing `resume.js`, run `npm run resume-pdf`.
- **Spotlight's answers are written by hand** (`spotlightAsk.js`), from
  `app/site.js` and `app/resume.js` alone: the same public facts, tested in
  `scripts/spotlight-test.mjs`. An app it should reach into publishes a
  command with `setControls`, called through `whenOpen`.
- **A new key in the visitor's browser** (`localStorage`, IndexedDB) is
  listed in `machine.js`'s `KEPT`, so Settings › Privacy shows it and can
  remove it.
- **Nothing steps aside for a panel before its code is in** (`0.6.86`,
  `usePanelPart` in `appLoaders.js`): the ring and the dock left at the tap, and the
  Duo stood empty for seconds on a slow phone.
- **`data-home` marks where a swipe on the OS moves the page** (`0.6.86`,
  `SmoothScroll.jsx`: the bare wallpaper itself, and anything in the dock): nothing new in
  the dock may take an up or down drag of its own.
- **The house's targets may be gone at rest on the desk or the device** (`0.6.86`,
  `freeHouseTargets`, touch only): what draws the house allocates them again, and
  never assumes the last frame's are there.
- **Pushes without `qa`** have been the owner's call release by release
  (`0.6.12`–`0.6.67`, `0.6.69`–`0.6.71`, `0.6.73`–`0.6.74`, `0.6.76`–`0.6.79`, `0.6.82`–`0.6.84`); ask before each one ("Pre-push checks").

**Next:** the `0.6.x` device screen goes on (`ROADMAP.md`, "The device
screen"): Photos, the last placeholder. Still open from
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
scroll settles; a GPU that keeps up stays at `1.0`. From `0.6.86` the same steps
apply during the day/night switch at the opening. R4's far-grass LOD stays out. Do not claim the pool jank is fixed.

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
`package-lock.json`, a `CHANGELOG.md` entry, and the note here under "Current
release and follow-up", rewritten for the new release, not added to: the
history is in `CHANGELOG.md`) so nothing drifts from the git tag. Do not add Claude co-author or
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
| `public/stills/` (the fallback, `0.6.81`) | The 3D scene's look, camera and device: `npm run stills`, then look at them. |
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

**Quality control is the owner's call, push by push** (the owner,
2026-12-22): before each push, ask whether to run `npm run qa`, and do what
they say. Record in the `CHANGELOG.md` entry when it was skipped. It runs
against the production server, in one of two tiers it picks from the diff
against `origin/main` (`scripts/README.md`):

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
parity; tile dropout and the sharpness report inside perf. When it runs,
report the table with the push; a failure blocks the push until it's fixed
or the owner accepts it (perf's fps gate is already accepted: record its
numbers, it doesn't block). The scripts launch only Chromium; WebKit is checked by hand.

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
   subdomain (not a `vercel.app` address; the one exception is VIT
   Innovations, on VIT's own domain), a one-line `blurb` with no
   claim the site doesn't back up, a `tint`, and `frame`.
2. **A favicon** in `public/browser/` (the CSP serves images from
   `'self'` only). If the site has none, design one in its own palette
   and add it to the project's repo as well, so the site and the tile
   match.
3. **A line and a picture** for its card on the start page: `line` (the
   blurb in a few words), and `node scripts/browser-previews.mjs <id>`, which
   saves its front page to `public/browser/previews/`. Look at it before
   committing. The laptop's rows are five across (`StartPage`): with an
   eleventh project the last row stands mostly empty, so look at it.
4. **Framing:** check the site's `X-Frame-Options` and `frame-ancestors`.
   If it refuses, fix that in the project's repo (allow `'self'` and
   abgupta.me, nothing wider) rather than leaving a card; `FRAME_ORIGINS`
   then puts it in the CSP's `frame-src` by itself.
5. **`llms.txt`, the page's HTML and the JSON-LD** need nothing: they list
   `PROJECTS` (`app/site.js`), built from `SITES` (`llms.txt` takes its
   detail from `app/resume.js`, where the project has an entry).
6. **The repo's GitHub homepage** set to the same URL (the GitHub page's
   Live link reads it).
7. The menus need nothing: Bookmarks and History read `SITES`.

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
npm run qa             # runs the checks above, one table; ask before each push whether to run it (local, GPU)
npm run intro          # the opening's intro: hold, tilt, landing unchanged at rest (local, GPU; in qa)
npm run startup        # what loads when: first-load JS budget, the desk chunk, the house after a first scroll (local, GPU; in qa)
npm run screen         # the device screen: drawn on the laptop and the Duo, the OS over each (local, GPU; in qa)
npm run device-profile # real phones (BrowserStack): rests, moves, switch, the device screen, stills per GPU; replaces `devices` (on the owner's call)
npm run intro-backdrop # renders public/intro/sky-{day,night}.jpg from a running prod server
npm run sharp          # 5K/6K crest and grain crops, capped vs uncapped (local, GPU; not in qa)
npm run compare        # builds side by side: downloads, loading, rests, GPU ms per view (`-- --bases label=url,…`)
npm run lightmap-bake  # rebake public/lightmap/ (the unit test fails when it's stale)
npm run stills         # retake the fallback's stills (public/stills/) from a running prod server, after the scene's look changes
npm run device-apps    # every app of the OS opened and used on 39 real devices (BrowserStack; on the owner's call)
npm run resume-pdf     # reprint the résumé's two PDFs after editing app/resume.js (the unit test fails when they're stale)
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
  recipe files; stills of it (`components/gradient/stills/`, `0.6.81`) as the
  fallback; and a layered DOM renderer (`components/gradient/layers/`, the 2D
  scene) kept for the parity checks.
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
  resume.js, resumePdf.js — the résumé's public facts, read by the OS's About app and its two PDFs (full, and `condensed` to one page from each entry's `short` or `note`); the PDFs' names and hashes (generated)
  devlog.js        — the dev log in the owner's voice, read by the OS's Notes and Spotlight; its numbers are CHANGELOG.md's, its words the owner's to approve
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
  mac/                 — (0.6) the device's OS: MacDesktop (also /mac and /duo, dev only; MacStandaloneCanvas draws its wallpaper there; `duo` its Duo layout), LaptopScreen and DuoScreen (laid on the desk laptop and the Duo, through quadMatrix.js), MenuBar, DynamicIsland, Dock (`side="right"` on the Duo), Window, Notifications, ControlCentre; apps.jsx (the apps' names, menus, icons); SpotlightBar (the search field the island turns into) and SpotlightSheet (its results and answers), on spotlightStore.js, with spotlightSearch.js (what it finds; pure), spotlightAsk.js (its answers, written from the résumé), spotlightMath.js (sums and units; pure) and spotlightRun.js (what a result does); rehearsal.js (the first openings painted unseen, 0.6.73); AboutApp (the résumé, from app/resume.js); Welcome (0.6.80: a notification that opens About, once per load); SettingsApp, on systemStore.js (the OS's settings, one copy for it, Control Centre, the menu bar and the dock) with connections.js (networks and devices, Ask.jsx their password and PIN), status.js (clock, battery) and machine.js (the visitor's device, what the site keeps in their browser); GlassButton (a button of the real glass in a window; `even` for an app's bar), SearchField (the OS's one search field), Choice (one of a few, sliding) and TapAway (0.6.84: a tap that shuts a panel goes no further); NotesApp (the dev log, from app/devlog.js, and the visitor's own notes), on notesStore.js; keyboard.js (room for a phone's keyboard) and touch.js (whether it's a phone or a tablet) and typed.js (what's typed, cut and cleaned safely; pure, also used by api/mail); oldColours.js (0.6.81: the OS's `color-mix()` for Safari before 16.2); MailApp, BrowserApp and browserSites.mjs (0.6.26: the Browser's sites, also read by next.config.mjs for the CSP); appControls.js and appMenus.js (each app's state and its own menus, 0.6.28); stores (window, island, glass, motion, panel); wallpaperShader (RIBBONS for the laptop, RIBBONS_TALL for the Duo), glassShader; screen.js (the laptop's mm)
  scroll/descent.js    — the progress store (`about`, `desk`, `contact`), outside React; `?scroll=`, `?desk=`, `?contact=` pin it
  scroll/intro.js      — the opening's intro: hold in the sky, tilt down, the scroll lock (0.5.38)
  scroll/houseReadiness.js — the house's preparation status and the scroll's holds for it (0.4.37)
  scroll/DescentTrack.jsx — an empty block giving a stretch its scroll length (TRACK_LVH)
  scroll/stops.js      — where the scroll comes to rest (the snap targets, inside the camera's holds)
  scroll/viewpoints.js — (0.6.19) the four viewpoints the scroll glides between, at one pace
  scroll/ScrollCue.jsx, cue.js — (0.6.86) "Swipe up to the house" under the Duo, and what a held swipe says
  scroll/Letterbox.jsx, SpeedLines.jsx — (0.6.19) film bars and speed lines on the two journeys, from scroll alone
  loadRetry.js         — (0.6.64) a lazy part's import, retried, then left out: every `dynamic()` goes through it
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
    stills/StillScene.jsx, shapes.mjs, spots.js — (0.6.81) the fallback: pictures of the 3D scene by viewpoint, theme and frame shape; spots.js generated by scripts/stills.mjs
    layers/LayeredScene.jsx, ridgeMasks.js — the 2D scene for the parity checks: CSS layers, ridge alpha masks
    sceneFoot.js — (0.6.85) a soft copy of the scene's last strip, under it while a phone's keyboard has it lifted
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
                    device-profile and device-apps (real phones; devices before them; lib/deviceList.mjs is their list), stills, adaptive-test, unit-test and the other *-test files;
                    the house's offline steps: house-prebuild (run by build), house-pvs, lightmap-bake, house-parity;
                    glsl-strip-loader (shaders without comments in production); strip-empty-maps (postbuild: the worker's empty source maps);
                    browser-previews (the Browser's posters, into public/browser/previews/);
                    diagnostics: house-mesh-stats, pool-profile, pool-sweep, house-readiness-browser, prepare-house-reference;
                    lib/: console (shared console check), dropout (tile dropout), programs (every shader), harness, resolve-js
instrumentation-client.js — polyfills for older Safari (iOS 13 on; `browserslist` in package.json); its text decoder is components/utf8.js (0.6.81)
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
  the layered scene only map to uniforms or CSS. They must match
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
| `0.6.x` (current): the device screen (`ROADMAP.md`, "The device screen"): the shell is built (menu bar, island, dock, windows, Notification and Control Centres, battery) and so are Mail, the Browser, the Terminal, the Finder, About, Settings, Spotlight and Notes; Photos comes next |
| The house and pool's remaining work: the contact form over the pool, the walker, new curtains and clothes (`ROADMAP.md`, "0.4"); the pool climb at the screen's rate on phones (`ROADMAP.md`, Planned) |
| Carried over from `0.3`: reduced motion on the 3D flight and the desk path (only the 2D pull-back shortens), and parity over those stretches |
| Ship hygiene before `1.0.0`: see `ROADMAP.md` (H1, SSR content, bundle) |
| Trust, privacy and accessibility (`ROADMAP.md`): analytics (Vercel, cookieless: shipped), `/privacy` (not built yet), form consent, keyboard, contrast, third-party audit; no fabricated facts |
| Decide whether an admin surface is still wanted |

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.
