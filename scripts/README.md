# Renderer harness

The harness checks the scene's renderers: WebGL (`gl`) and the layered
DOM one (`layers`, the 2D scene; the fallback until `0.6.81`, now stills). By default parity and perf run `layers` against
`gl`. The owner decides before each push whether they run (`npm run qa`). Parity proves the
look didn't move (and that no page logs an error or scrolls sideways),
`regress` that no part broke against the last release, perf that the frames
hold 120 fps, switch that a day/night switch has no cut, intro that the
opening's tilt lands unchanged, startup that things load when they should,
and screen that the device screen is drawn with its OS over it, on the 3D
scene and on the stills, and that a lost WebGL context comes back. `compare`
(builds side by side), `sharp` and `device-profile` (real phones) run by
hand. They drive Playwright's Chromium only; WebKit is checked by hand. Two
`node --test` suites (`test:adaptive`, `test:unit`) cover the pure maths
without a browser, and `hygiene` checks the served site. Each check lives in
exactly one script; `qa` only runs them.

`node scripts/browser-previews.mjs [ids]` is a tool, not a check: it saves the
Browser's posters, each project's live front page, to `public/browser/previews/`.

## `npm run qa`

Every check before a push, in one command, against one production server:

```bash
npm run build && npx next start -p 3001
npm run qa                                   # --base http://localhost:3001
```

It picks a tier from what changed against `origin/main` (committed,
uncommitted and untracked files):

| Tier | When | Runs | Time (M4) |
|---|---|---|---|
| quick | only docs changed (`*.md`, `*.txt`, `LICENSE`, `.gitignore`, a version-only bump of `package.json` or its lockfile) | `parity --scrolls 0` | ~1 min |
| full | anything else | parity at every scroll, `regress` (GL against the last release), `perf --gate` (with its dropout pass), `switch`, `intro`, `startup` and `screen` | ~55 min on 0.6 (perf ~22) |

**`regress` (0.5.13):** GL against the stills of the last release that
were saved to `scripts/out/baseline/` (local, not committed): the flight's stops
and the desk's (`--desks`, `?desk=`), at a laptop and a phone, mean ≤ 0.5
and p99 ≤ 3. It catches a change that breaks a part outside parity's reach,
such as 0.5.13's vanishing desk. After each push, save the new release's
stills with `npm run baseline` (against `--base`); a case with no baseline
fails (0.5.15). Both draw in software, where the 3D mountains can take 8 to
22 s to appear, so each still up to the desk's first stop waits until
they're drawn in full (`__debugIntro`, at most 90 s) rather than for a fixed
settle, and one where they never appear fails and isn't saved. Before that
(2026-12-23), the opening's stills were saved without its mountains.

**`startup` (0.6.11):** what loads when (0.6.7–0.6.9): first-load JS
within its budget (`--budget`, 160 KB gz), no lamp button at the opening,
the desk's chunk in within 6 s of the intro, the house not fetched while
the visitor stays at the top and fetched within 6 s of a first scroll; and,
entered lower (`?desk=0.6`), the desk's chunk, the lamp button and the
house each within 15 s.

**`screen` (0.6.11):** the device screen on the open laptop (1440×900@2)
and the Duo (393×852@3), by day and night: drawn
(`__debugScreen().ready`), on the right device, not blank, and the OS over
it on both (the menu bar, the dock, Control Centre opening with its
switches, the Duo's from `0.6.30`; Spotlight finding and opening
Settings, `0.6.71`); its redraws a second at
rest are info.

`test:adaptive`, `test:unit` and `hygiene` belong to both tiers but are
left to CI, which runs them on every push (`.github/workflows/ci.yml`; the
owner, 2026-10-23). `--ci` runs them here as well.

| Flag | Meaning |
|---|---|
| `--base` | The production server every check runs against (default `http://localhost:3001`) |
| `--full`, `--quick` | Force a tier |
| `--only a,b`, `--skip a,b` | Run a subset, by the names in the table |
| `--ci` | Also run the checks CI runs (`test:adaptive`, `test:unit`, `hygiene`) |

It is quiet: it runs each script with `--quiet` and prints one line per
check (its key numbers and time), then a table. A failing check adds only
its failing cases (ten at most) and where the detail is (`scripts/out/<check>/`:
per-case reports, diff PNGs, dropped-tile frames). It keeps going after a
failure and exits 1 if any check failed; a check that needs the server fails
at once if nothing answers at `--base`. A passing full run prints 18
lines.

Every script takes `--quiet` (one summary line, or the failing cases then the
summary); without it, run by hand, each prints its full output as before.

Console errors, warnings and page errors fail parity, perf `--gate` and
switch on every page they load, through one helper (`lib/console.mjs`).
That's Chromium only: WebKit stays a manual check (CLAUDE.md, "Pre-push
checks").

Run them against a production server, not `next dev`. The dev build is
slower, and its overlay and HMR add noise:

```bash
npm run build && npx next start -p 3002
npm run parity -- --base http://localhost:3002
npm run perf   -- --base http://localhost:3002
```

`--base` defaults to `http://localhost:3001`. Output goes to `scripts/out/`
(gitignored).

## Cross-version house checks (`house-parity.mjs`)

`scripts/house-parity.mjs` compares candidate and reference house renders;
normal GL/layered parity cannot validate the house. Example, with matching
servers already running:

```bash
node scripts/house-parity.mjs --base http://127.0.0.1:3107 --reference http://127.0.0.1:3105 --room-base http://127.0.0.1:3106 --reference-room-base http://127.0.0.1:3104 --reference-dir /private/tmp/portfolio-v0435 --quiet
node scripts/house-mesh-stats.mjs
```

The house matrix is 26 views × two themes × two viewports (104 cases), using
v0.4.35 as reference. Root views use production; `/house` requires dev
servers because it is intentionally absent from production. Match source
revisions to builds, keep room-server warnings distinguishable from production
errors, and record actual GPU/browser. The script uses hardware-GPU launch
flags. `--views`, `--themes`, `--viewports`, `--settle` and `--out` select
focused diagnostics. `--candidate-query houseindexed=0` exercises the
expanded reference path only. Results include PNGs, ×32 differences and JSON.

Gate: max channel difference <= 2/255 and mean < 0.2/255, with no threshold
relaxation. It waits for the candidate's readiness and its mirror probes
before capturing. Night passes 52/52 against the prepared reference since
0.5.36; since then releases are also compared against the previous one
(`--reference` at the last tag), where sub-pixel float rounding is
recorded rather than waived (0.6.11: 70/104 exact, the rest one-pixel
moves). `scripts/house-mesh-stats.mjs` attributes raw generated
vertices/bytes by module; it does not measure GPU storage or process RAM.
The packing and readiness tests run in `npm run test:unit`.

The history of the gate and its evidence is in
`docs/optimization-0.4.38.md` (in git at `v0.4.38`) and
`docs/optimization-0.4.39.md` (in git at `v0.4.39`).

## `npm run parity`

This compares the two renderers at rest for each viewport, theme and descent
position (`?scroll=`: the top, halfway and the end of the camera move), and
draws a diff between them.

| Flag | Default | Meaning |
|---|---|---|
| `--a`, `--b` | `layers`, `gl` | Renderers to compare |
| `--viewports` | `393x852@2,320x568@1,852x393@1,820x1180@1,1440x900@2,3440x1440@1,1600x300@1` | `WxH@dpr`, comma-separated |
| `--themes` | `day,night` | |
| `--scrolls` | `0,0.5,1` | Descent positions (`about`), each pinned with `?scroll=`. Case ids end in `-s<about>` |
| `--threshold` | `2` | Max **mean** absolute channel difference, on the 0–255 scale |
| `--p99` | `24` | Max **99th-percentile** per-pixel difference (the largest channel), 0–255. Catches a localised defect, like a misplaced sun or ridge, that the mean would dilute |
| `--sun-tolerance` | `1` | Max CSS px between the sun hit target's centre and the painted sun (at every `scroll`: the target follows the painted sun), and between the two renderers' painted suns (every case) |
| `--settle` | `2500` | ms to wait after load before capturing |
| `--grain` | off | Include grain in the comparison. It's off by default because grain is random noise that no two renderers can match pixel for pixel. Judge grain by eye in the report instead. |
| `--base-b` | `--base` | Side b from another server: one build against another (0.5.10), e.g. `--a gl --b gl --base-b http://localhost:3172`. |
| `--query`, `--query-a`, `--query-b` | none | Extra URL params (`k=v&k=v`) for both sides or one side. For example, `--a gl --b gl --query driftAt=0.25 --query-b crest=cpu` compares the GL crest paths mid-drift. `perf.mjs` takes `--query` too. |

Before the cases it loads home and the 404 with each renderer at 1440×900,
switches the sky once and waits for `data-busy` to clear. Every load, there
and in the cases, fails on a console error or warning, a page error, or
sideways overflow (`scrollWidth > innerWidth`). The default viewports
already span a phone both ways, an iPad, a laptop, a 3440×1440 ultrawide
and an odd 1600×300 strip, so parity is also the viewport sweep.

How it works:
1. Each case loads `?renderer=<a>&freeze=1&grain=0&scroll=<about>` and the same for `<b>`,
   with the theme already in localStorage and `Math.random` seeded, so each
   renderer is repeatable.
2. It disables CSS animations and transitions, waits for the scene to
   settle, then screenshots.
3. The two screenshots are diffed in a blank page's canvas, so no image
   library is needed.

Output in `scripts/out/parity/`: `index.html` shows a | b | diff for every case
(the diff heatmap is amplified ×8, so faint drift still shows). There are also
per-case PNGs and `results.json`. The script exits with 1 if any case or page
breaks a threshold, logs a console error or warning, or overflows, and 2 if
the script itself crashes.

**Known gap (0.5.13):** with `layers` against `gl`, a case where the GL
side drew the 3D opening (`data-opening="3d"`) and only the mean or p99
fails is reported as `gap`, not as a failure: the fallback's stills are
still the 2D opening's until they're redone. The summary counts the gaps.

**Settle after a scroll (0.5.13):** parity also wheels into the flight and
checks that the 3D shape is back at full size once the scroll stops
(`data-peaks-scale` 1; it's drawn at half size only while moving).

**Clocks under `?freeze=1`:** since 0.5.13 the sky's clock doesn't run under
`freeze` even while the mountains fade in, so the pool's waves and the
stars' twinkle repeat between captures. Before that a build differed from
itself in `house-parity` (0.5.12 against itself failed 8 of 8 house views).

What the numbers mean: a renderer against itself comes out at exactly 0. A
mean under 2 with a p99 under 24 means two renderers look the same. A
higher p99 with a low mean points at one local defect, and the `worst 32px
block` coordinates say where to look. The current `layers`-against-`gl`
result is under "Parity" in [`docs/parts/atmosphere.md`](../docs/parts/atmosphere.md#renderers); past
runs are in [`CHANGELOG.md`](../CHANGELOG.md).

## `npm run perf`

This measures, per renderer and viewport:
- **Switch:** the theme is toggled `--switches` times (default 4). Every
  `requestAnimationFrame` interval is recorded from the click until the
  switch has run its course (the sun button's `data-busy` clears: ~1.5s into
  night, ~4s into dusk), or for a fixed `--window` ms if given. The summary
  is fps, p50/p95/max frame time, the count of
  frames over 20 ms (dropped at 60 Hz), and long tasks.
- **Idle:** `--idle` ms (default 3000) with nothing clicked. The number to
  watch is `task ms/s`: main-thread time per second at rest. Anything that
  repaints every frame at rest shows up here.
- **Scroll:** the mouse wheel runs down the page's descent track and back up
  (`--scroll` sweeps, default 1; `0` skips it), with every frame recorded:
  fps, p95/max and frames over 20 ms. `sun y` is the painted sun's centre at
  the top, the bottom and back at the top, which confirms `about` moved the
  camera (and came back to rest). Known gap: the headless sweep doesn't
  quite reach the bottom of the track, so `about` stops a little short of 1.
- **House** (`--house`, GL only; `0.4.15`): the contact stretch alone, from
  its top down to the pool and back, reported apart, since the whole-page
  sweep averages the house's frames in with the sky's and the desk's. For
  information: never gated, and `qa` doesn't run it for now (the owner,
  2026-10-25). `npm run perf -- --renderers gl --viewports 1728x1117@2
  --house`.
- **Main-thread time:** CDP `Performance.getMetrics` deltas (`TaskDuration`,
  `ScriptDuration`, `LayoutDuration`, `RecalcStyleDuration`) for each phase.

Default viewports: `1440x900@2,1728x1117@2,393x852@2,3440x1440@1`. The run
prints a table, the GPU string Chromium reported, and writes
`scripts/out/perf/perf-<timestamp>.json`. Headless Chromium may rasterise on
the CPU (SwiftShader). Compare renderers **within one run** rather than trusting
absolute fps, or pass `--headed` for the real GPU.

### `--gate`

`npm run qa` runs `perf --gate`, which makes perf pass/fail:

| Flag | Default | Meaning |
|---|---|---|
| `--min-fps` | `118` | Floor for each scroll sweep's fps |
| `--max-long` | `3` | Most frames over 20 ms a sweep may have |
| `--retries` | `1` | Re-measure a failing case this many times; the last try counts |
| `--dropout` | on | `--dropout 0` skips the dropout pass |

It gates GL at 1440×900@2, 1728×1117@2 and 393×852@2, and layers at
1440×900@2, 1792×1120@2 and 393×852@2 (`--renderers`/`--viewports`, if
given, replace that with their product), with one switch and 1 s of idle
per case, and fails on any console error. A clean sweep here holds 120 fps
with 0–1 frames over 20 ms, so the floor leaves ~2 fps of noise; the
retry absorbs a sweep that a busy machine (another build, another browser)
stalls. It then prints, for information, GL's drawing buffer against native
at 5K@2 (2560×1440) and 6K@2 (3008×1692): `MAX_PIXELS` holds both to
3840×2160 (75% and 64% per axis). `0.2.11` turns that into a rule.

Last comes the **dropout pass** (`lib/dropout.mjs`): the layered renderer
under a capped GPU memory budget (`--force-gpu-mem-available-mb`, one
browser per cap), day and night, taken down the track and back, one wheel
gesture per viewpoint, while a screencast records every frame to a
temporary folder (`0.6.72`; held in memory before, which ran it out). The
glide's film bars are hidden for it: at the same scroll they're at another
height in each run, which read as dropped tiles. A sweep that doesn't reach
the end of the track is an error. A frame where a block of the scene
shows the clear colour or sits at the wrong height, briefly or held, is a
dropped tile, and any one fails the gate. The caps (`DROPOUT_CASES`: 384 MB
at 1792×1120@2 and 1440×900@2, 768 MB at 3440×1440@1) are the tightest the
`0.2.5`-style layering survives; bad frames are saved, outlined in red, to
`scripts/out/perf/dropout/<case>/`. On `0.2.8` it fails 1792 and 3440 (the
`0.2.9` bug). It takes most of the gate's 22 minutes.

GL steps its resolution down when busy frames run long (adaptive quality,
`0.2.4`), which would flatter a slow build. For a comparison between builds,
hold it off with `--query adapt=0`.

`npm run test:adaptive` (`adaptive-test.mjs`, `node --test`) checks adaptive
quality's decisions without a GPU, by feeding `adaptiveQuality.js` synthetic
frame intervals: smooth scrolls, bunched hitches, the first scroll after a
load, a GPU at half the refresh (120 and 60 Hz), stepping back up, the
lock-out and a resize.

### Profiling the shader (GL)

`perf` times whole frames. To see where a frame's GPU time goes, load a
pinned frame with `?bench=N` and read the scene wrapper's `data-bench` and
`data-bench-base`, then repeat with features compiled out by `?off=`:

```
/?renderer=gl&freeze=1&scroll=1&adapt=0&bench=200&off=rim,veil
```

Subtract `data-bench-base` (the sync's own overhead) from `data-bench`; the
drop against a run without `off` is that feature's cost. Run builds
interleaved and take the median of a few, since the GPU's clocks drift.

## `npm run sharp`

Not part of `qa`: the `0.2.11` measurement (`ROADMAP.md`). GL caps its
drawing buffer at 4K's pixel count (`MAX_PIXELS`), so a 5K@2 frame is drawn
at about .75 per axis and a 6K@2 one at about .64, then scaled up. `sharp`
loads each case twice, capped and with `?cap=0` (native, still at most
`MAX_DPR`), always `?freeze=1&adapt=0` with one seeded `Math.random`:

- **Cases:** `2560x1440@2` and `3008x1692@2` × day and night × scrolls
  `0,0.5,1` × with and without grain (`--viewports`, `--themes`,
  `--scrolls`, `--grain on|off|both`).
- **Crops** (`--crop 256` device px): the far and front crest lines, found
  in the uncapped frame as the topmost and bottommost strong rows of
  vertical contrast in a narrow column band away from the sun (rows
  averaged across the band first, so grain cancels), and a sky
  patch near the top for the grain. Each is saved capped | uncapped,
  `--zoom 2`× nearest, as `scripts/out/sharp/<case>-<crop>.png`.
- **Numbers** per crop: mean gradient magnitude and Laplacian variance as
  capped / uncapped (1 is as sharp; below 1 is softer), and the pixel diff
  mean and p99 (also for the whole frame). Grain-on loads also run
  `?bench=200` (`--bench 0` skips it): GPU ms per frame, capped → uncapped,
  net of the sync's overhead.

A case reads `soft` when a crop's gradient ratio is under `--min-ratio`
(0.9). It's information (exit 0) unless `--gate`. Detail goes to
`scripts/out/sharp/results.json`; `--quiet` prints only soft or broken
cases and the summary. Judge softness by eye on the crops too: the ratio
says how much, not whether it shows.

## `npm run device-profile`

Real phones and tablets (BrowserStack Automate, the keys in `.env.local`),
one session each: the refresh rate, the load (the house timed from its own
start since 0.6.7), the rests (the opening, the desk, the pool, and from
0.6.11 the open device's screen, with the rest's own state, the desk's
chunk and the lamp's button), the moves, the switch, the errors the page
logged, and (0.6.11) stills of the front garden, the pool and the device
screen, `shot-*`, one set per device beside the results, to judge by eye. It
replaces `devices` for checking phones (the owner, 2026-12-04).

```bash
npm run device-profile -- --base http://localhost:3001 [--only moto,oneplus] [--theme night|day] [--all] [--landscape]
```

It runs ten devices; `--all` runs every one in `lib/deviceList.mjs` (39, shared
by the three BrowserStack scripts), `--landscape` those worth holding sideways.

## `npm run device-apps`

(0.6.81) Every app of the OS, opened and used on those 39 real devices, twice:
by night at the text size the screen gives, then by day at the largest. It
types a mail (never sent), reads a note, uses the Terminal, goes through
Settings, Control Centre, the notifications and Spotlight, and opens four
windows at once. For each step: how long it took to open, its frames, page
errors, a lost context, words cut off or outside their window, broken
pictures and targets under 24 px, with a still to look at. About 3–4 minutes a
device, one at a time.

```bash
npm run device-apps -- --base http://localhost:3001 [--only "iphone 12:14,g71"] [--landscape] [--emulate] [--out DIR]
```

## `npm run stills`

(0.6.81) Takes the fallback's stills from a running production server into
`public/stills/` and writes `components/gradient/stills/spots.js`. Run it when
the scene's look changes, look at the pictures, and commit both.

## `npm run devices` (superseded by `device-profile`)

Every shader program the atmosphere builds, compiled and linked on real
phones and tablets (BrowserStack Automate): 31 devices, old and new in
each GPU family (Adreno, Mali, Exynos Xclipse, PowerVR, Tensor, Apple from
iOS 13 to 27, Android tablets and iPads, Samsung Internet). Those without
WebGL2 (iOS before 15) must get the stills. Desktop GPUs and emulators
don't show driver bugs; the grass that Adreno's linker rejected (0.3.1 to
0.3.3) only showed on a real phone.

```bash
npm run devices                       # against http://localhost:3001, via a BrowserStack Local tunnel
npm run devices -- --base https://abgupta.me
npm run devices -- --only pixel,iphone
npm run devices -- --list             # Automate's real devices (exact names for DEVICES)
npm run devices -- --climb --only oneplus,pixel\ 7,moto   # the pool climb's frame times (0.4.39), and the house's load holds (0.4.40)
npm run devices -- --climb --query dpr=1                   # …with a profiling flag
npm run devices -- --climb --costs peaks-behind,house-colour-depth --only moto,oneplus   # each pass's cost (fps without it)
```

(0.5.13) The programs are compiled on a blank page first, before the site
loads: with the site holding its GPU memory, iOS and old Malis refused the
probe a second WebGL2 context. Each run's results are also kept as
`results-<time>.json`, so a retry doesn't overwrite a run's compile logs.

Per device: the site at the desk's end (`?desk=0.6`), then, in the page,
each program from the repo's shader sources (`lib/programs.mjs`: scene,
crest, grass, flowers, trees, meadow paint, painted flowers, foot mist)
compiled and linked with its log, the GPU's name, WebGL2, the renderer the
site picked and any errors the page caught (`window.__errors`, from the
head script: thrown, failed loads, rejected promises, React's reports);
and a screenshot. It passes with WebGL2, every program linked, the site
on GL and no page errors. A new shader goes in `lib/programs.mjs` in the
same push: `test:unit` fails on any exported shader missing from it. A device
Automate doesn't offer reads `n/a` (fix its name with `--list`); it isn't a
failure. Keys: `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY` in
the environment or `.env.local` (never committed). Without them it skips.
One device at a time (one parallel): about 1–2 min each, ~45 min for all. Not in `qa`,
and superseded by `device-profile` since 2026-12-04; kept for its compile sweep.
Detail: `scripts/out/devices/` (results.json, screenshots).

## `npm run switch`

A switch is one sky turn, so no frame of it may jump against its neighbours
(a "cut"). `switch.mjs` (`0.2.7`) runs each renderer × descent position
(`?scroll=`) × direction (day → night, night → day) on Playwright's
`page.clock`, paused and stepped in 16 ms rAF frames, with
`?freeze=1&grain=0`: two frames at rest, a click on the sun, then a frame
every 1/`fps` s through the switch and `after` ms past its landing.

```bash
npm run build && npx next start -p 3001
npm run switch -- --base http://localhost:3001
```

| Option | Default | Meaning |
|---|---|---|
| `--base` | `http://localhost:3001` | Production server |
| `--renderers` | `layers,gl` | Renderers to run |
| `--scrolls` | `0,0.5,1` | Descent positions (`about`) |
| `--viewport` | `1440x900@1` | One viewport, `WxH@dpr` |
| `--fps` | `30` | Frames captured per second of switch |
| `--after` | `1500` | ms captured past the landing |
| `--limit` | `3` | Ratio above which a step is a cut |
| `--live` | off | Drop `?freeze=1`: veils drift, wind runs |
| `--steps` | off | Print every case's ridge steps |
| `--save` | off | Write the frames to `scripts/out/switch/` |

Each consecutive pair of frames is scored as a mean absolute difference
(0–255) over the ridge area (below 45% of the height), the whole frame and
the worst 64 px block. A step's ratio is its size over the median of the
six steps around it, floored at .25; a **cut** is a ratio over `--limit`.
It then reloads on the landed theme and reports the distance to the landed
frame (`reload`), for information only: neither renderer lands on a fresh
load's scene by design. Exits 1 on a cut or a console error or warning.
The default 12 cases take about ten minutes.

The limit is tight: a clean switch peaks at ×2.9 (1440×900@1, the palette
ticking through 8-bit levels in both renderers alike), and the smallest cut
it has caught was ×3.2. Raise it if it flakes on other hardware. The
`0.2.7` before/after numbers are in [`CHANGELOG.md`](../CHANGELOG.md).

Caveats: layered `--live` runs are noisier (its veils run on the
compositor's real clock, not the fake one). It doesn't judge GL's
intended gradual reshape, only steps against their neighbours. It needs a
GPU, so it's local, like parity and perf.

## `npm run intro`

The opening's intro (0.5.40), on a fresh context per theme × viewport
(default `1440x900@2,393x852@2`): the hold ends before its cap; the tilt's
frame times (info); and the landing: the frame at `data-intro=done`, 600 ms
later and 600 ms after that, where the first step may not exceed the mist's
own drift by more than a slack. No console errors, and the scroll held
through the tilt. In `qa`'s full tier.

## `npm run compare`

Builds side by side (0.6.15): point it at one production server per build
(a worktree each, its own `NEXT_DIST_DIR` and port):

```bash
npm run compare -- --bases 0.6.14=http://localhost:3192,now=http://localhost:3191 [--runs 3] [--only downloads,loading,rest,gpu] [--json out.json]
```

It prints four tables, a column a build: downloads (the prebuilt house, the
lightmap, the icon, first-load JS, all JS by the time the house is ready);
loading (median of `--runs`: the house ready entered at the pool, desktop
and phone size; the intro done; the JS heap); frames drawn a second at rest
and draw calls a frame; GPU ms per full redraw (`?bench=60&still=0`). Never
run it beside another GPU benchmark. Not in `qa`.

## `npm run test:unit`

`unit-test.mjs` (`node --test`) checks the scene's pure maths without a
browser or a GPU: the colour module's round trips (`colour.js`: hex ↔ RGB,
hex ↔ oklab, `mix` landing on its ends, every recipe colour a 6-digit hex),
`paletteAt` hitting every keyframe exactly with no overshoot (`skyKeys.js`),
and `sceneAt` (`scene.js`) at rest, at `about` 1, under reduced motion and
mid-switch; the cameras (`peaks.js`, `deskCamera.js`), the desk's layouts,
the lamp and every shader's presence in `lib/programs.mjs`. It imports the
other `*-test.mjs` files: the house's packing, blob codec, visible set,
light cells and fittings, the leaf instances, the lightmap cache and its
staleness, mesh waste, readiness, pass preparation and profiling, GPU
completion, the grass ranges and the desk's chunk. The components import each other without file extensions, as
the bundler allows, so the script runs under a resolve hook,
`lib/resolve-js.mjs` (`node --import ./scripts/lib/resolve-js.mjs`). CI runs
it beside `test:adaptive`.

## `npm run hygiene`

(0.6.11) It also checks the dev-only routes (`/mac`, `/duo`, `/house`) are
404 in production.

`hygiene.mjs` runs the machine-checkable half of CLAUDE.md's pre-push checks
against a production server, with no browser. It reads the served HTML and
text routes, and the build output on disk: every sitemap route resolves and
has `lang="en"`, a unique title, a description, a canonical link, an
`og:image`, at most one `<h1>` and alt on every `<img>`; the 404 is the custom
page; robots.txt blocks nothing and points at the sitemap; llms.txt and the
favicon resolve; and `.next/static` holds no `.map` files. It exits 1 on any
failure.

```bash
npm run build && npx next start -p 3002
npm run hygiene -- --base http://localhost:3002   # default http://localhost:3000
```

CI (`.github/workflows/ci.yml`) runs it on every push to `main` and every PR,
after `npm run test:adaptive`, `npm run test:unit` and `npm run build`. The runners have no GPU,
so parity, perf and switch (and with them the console and overflow checks)
aren't part of CI: `npm run qa` runs them locally.

## Contract a renderer honours

The URL parameters and `data-*` attributes the scripts rely on (the
renderer, freeze, scroll, grain and crest switches; the painted sun's centre;
`data-busy`, `data-seed`, `data-ready`, `data-quality`, `?bench` and
`?adapt=0`; the theme key in localStorage) are one table: "Hooks" under
"Renderers" in [`docs/parts/atmosphere.md`](../docs/parts/atmosphere.md#renderers). Change a hook there
and in the scripts together. What the harness assumes on top of it:

- `?freeze=1` freezes both renderers the same way (veil drift 0 at full
  opacity; GL also no idle drift or wind), or parity can't compare them.
- Without `data-sun-cx`/`data-sun-cy` the hit-target check reports "none"
  and doesn't fail.
- The sun button is found by `button[data-sun-toggle]` (or by role and the
  name `/switch to/i`), and `perf` times each switch until `data-busy`
  clears.
- `data-renderer` is reported with every result, so a silent fallback to
  `layers` shows.


## House diagnostics (0.4.38–0.4.39)

`node scripts/pool-profile.mjs --base URL --gpu 0` records opt-in CPU pass
submission times and frame markers. Omit `--gpu 0` for sparsely sampled
asynchronous GPU timer queries, where supported. No GPU result is waited
on synchronously; disjoint results are discarded and pending queries are
bounded. GPU instrumentation perturbs performance: use it to investigate
passes, not to claim an FPS improvement. Normal visits do not create it.

`node scripts/pool-sweep.mjs --base CANDIDATE --reference BASELINE` runs
three sequential/interleaved production pairs without profiling enabled,
with first/reverse/repeat camera sweeps from contact .35 to .80. Options:
`--theme day|night`, `--viewport 1440x900@2`, `--candidate-query k=v`,
`--out PATH`. Reports include per-frame gaps, p95/p99/max, long tasks,
GPU identity, drawing-buffer size and console failures. These are pinned
camera sweeps, not tests of native scrolling or the complete journey.
Record the exact source/build identities of both servers separately.
Never run GPU benchmarks concurrently.

`node scripts/house-readiness-browser.mjs URL` exercises actual wheel,
native touch-emulated and reduced-motion scrolling: house deferred at the
hero, reverse travel allowed, GPU readiness reached and laptop hold
released. The contact track snaps before the absolute document bottom,
so release is verified by progressing beyond its halfway point.

The house-parity harness now waits for candidate readiness and completed
mirror probes before capture. It retains the strict max 2/255, mean
<0.2/255 gate against 0.4.35; passing candidate-to-candidate controls does
not waive inherited failures against that reference.

### Prepared 0.4.35 house reference (0.4.39)

The owner approved preparing all reference mirrors before strict comparisons
(2026-10-29). In a separate worktree at `v0.4.35`, run
`node scripts/prepare-house-reference.mjs /path/to/reference` from the current
checkout. The helper refuses unrelated renderer edits and changes only
query-gated probe preparation plus a readiness observer. Build/start that
reference separately; use `--prepared-reference --settle 0` with
`house-parity.mjs`. Production serves root views; dev servers serve `/house`.
The reference geometry, shaders, resolution and strict pixel limits stay
unchanged. Raw-reference differences remain documented in
`docs/optimization-0.4.39.md` (in git at `v0.4.39`). Arbitrary `--candidate-query`/`--reference-query`
overrides are diagnostic and cannot label a report as a full acceptance matrix.
