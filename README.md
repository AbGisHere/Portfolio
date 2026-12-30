# Abhinav Gupta — Portfolio

Abhinav Gupta's personal site: one continuous, scroll-driven scene rather than a
page of stacked sections.

**Live:** [abgupta.me](https://abgupta.me)

![Version 0.6.83](https://img.shields.io/badge/version-0.6.83-informational)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![License: all rights reserved](https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey)

![Abhinav Gupta — software engineer. Sculpted obsidian, platinum-silver and champagne-gold 3D ribbons weaving across ABHINAV GUPTA](./app/opengraph-image.jpg)

The whole site sits on a single full-bleed scene: real 3D mountains in valley
mist under a sun (or at night, the moon). Every scroll delta stages the next
beat of that scene instead of paging through sections: down a valley onto a
desk in a meadow, to a laptop running an OS of the site's own, then round to
a house on a hill and its pool.

**Where it stands (0.6.83):** the atmosphere, the camera pull-back, the desk,
the house with its pool, and the 3D opening peaks (`0.5.x`) are built. `0.6.x`
(the device screen) is underway: the laptop on the desk runs an OS of the
site's own (live wallpaper, real glass, menu bar, dock, windows, Notification
and Control Centres) with its first apps: Mail, the Browser, the Terminal, the Finder, About
(the résumé, with its PDFs), Settings and Notes (the dev log, and your own), and Spotlight, pulled down out of the
Dynamic Island. On portrait
screens an iPhone Duo takes the laptop's place and, from `0.6.30`,
runs the same OS in the Duo's own layout, with two apps split across its fold from `0.6.41`. Since `0.6.19` the scroll glides at one pace between four
viewpoints (the peaks, the desk top, the laptop, the pool), the journeys
between them letterboxed with speed lines. Its apps, header navigation and real content follow
(see [Versioning](#versioning)). What each release changed and measured is in
[`CHANGELOG.md`](./CHANGELOG.md).

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Configuration](#configuration)
- [Debug and test URL hooks](#debug-and-test-url-hooks)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Performance and accessibility](#performance-and-accessibility)
- [Browser support](#browser-support)
- [Versioning](#versioning)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)
- [Contact](#contact)

## Features

**The opening** (`0.5`)

- The page opens tilted up into the sky while the mountains get ready, then
  eases down onto them: a hero peak and its range, raymarched in 3D, their
  feet in drifting valley mist, under a physically lit sky (cirrus by day;
  stars, the Milky Way and the real moon by night).
- Click the sun or moon to switch day and night as a timelapse: the body
  going crosses the sky and sets as the other rises, the light, mist and
  clouds following.
- Where WebGL2 is missing or fails, stills of the same 3D scene take its
  place, crossfading as you scroll, with the device's OS working on them.
- The theme is remembered across visits and set before first paint, so a
  night visitor never sees a day flash. The browser's toolbar tint follows
  the scene.

**The descent** (`0.2`–`0.3`)

- (`0.6.19`) Wheel, swipe and keys glide at one pace between four
  viewpoints, never resting between them; a pinch, an app's own scrolling
  and a drag on the lamp or a window stay theirs. Reduced motion keeps
  free, native scrolling.
- Scrolling flies the camera back and down a valley through the range, with
  no cut, onto a trestle desk in a meadow on its own mountain, the range
  behind it. Everything is built in 3D in code: the grass blade by blade,
  wildflowers, trees, the desk, a 14-inch MacBook Pro, an anglepoise lamp, a
  notebook and pen, a mug (tea by day, coffee by night), sticky notes,
  glasses. On portrait screens an iPhone Duo lies shut on the desk, then
  turns, unfolds and stands against a stack of books.
- The lamp is a control: click it to switch day and night, drag its head to
  move its light. Your pointer leaves boot prints in the grass.

**The device screen** (`0.6`, in progress)

- The laptop runs an OS of the site's own, drawn by the scene onto its
  screen: a live 3D wallpaper of glass ribbons (white and gold by day, black
  and gold by night), with a menu bar, the laptop's own Dynamic Island, a
  glass dock, windows, Notification Centre, Control Centre and a battery
  menu laid over it as real, interactive DOM. The glass is real: a WebGL
  pass refracts the wallpaper under each pane. Easter eggs throughout.
- Its first apps (`0.6.26`): **Mail**, which really sends (through
  [Resend](https://resend.com), from `app/api/mail`; nothing is stored),
  and the **Browser**, with the owner's deployed projects framed live,
  their GitHub as a page of its own, real menus, tabs and history. Since
  then the **Terminal** and the **Finder** (one home folder between them),
  **About** (the résumé, with two PDFs) and **Settings** (the look, motion,
  text size, clock, dock, and what the site keeps in your browser, each
  item removable).
- On the iPhone Duo (`0.6.30`): the same OS in its layout, the time, the
  Duo's status ring and an upright dock in a column on the right, its own
  tall wallpaper, and the bar's panels on swipes down. Shut, its outer
  screen shows the wallpaper.

**The house** (`0.4`)

- Past the desk the camera rises to look straight down, turns round as the
  ground turns under it, and tilts up to a house on a hill looking back at
  the mountains, then goes over onto the pool on its terrace, where the
  contact form will sit.
- The house is built room by room in 3D, furnished and lit: real glass
  (refraction, dispersion, Fresnel), a pool with simulated water and
  caustics, sun shadows and ambient occlusion, mirrors, lamps and LED
  strips by night (their light baked into a shipped lightmap), swallows,
  kites, geese, butterflies and fireflies in 3D. It ships prebuilt and
  losslessly compressed (1.84 MB with its lightmap), fetched once the
  visitor first scrolls (or after 8 s at the top); a slow or metered connection builds it in a worker
  instead, and both keep it in the browser for return visits.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router) and React 19, in plain JS/JSX
  (no TypeScript)
- A hand-written WebGL2 renderer (its own shaders and meshes built in code,
  no three.js), with stills of its own scene as the fallback
- No scroll or animation library: the glide between viewpoints is the
  site's own (Lenis went in `0.6.20`)
- Two small server routes for the OS's apps: `app/api/mail` (Resend) and
  `app/api/github` (public repos, cached)
- Plain CSS: CSS Modules per component, global tokens and reset in
  `app/globals.css`. No Tailwind.
- Fonts self-hosted through `next/font/local`: Unbounded (display) and
  JetBrains Mono (body and labels)
- [Vercel Web Analytics](https://vercel.com/docs/analytics) (cookieless),
  only on Vercel builds
- [Playwright](https://playwright.dev) (Chromium) for the local GPU harness
  (parity, perf, switch, intro, startup, screen);
  [BrowserStack](https://www.browserstack.com) for real phones; Node's
  built-in test runner for the unit tests

## Getting started

**Prerequisites:** Node.js 20.9.0 or newer (Next.js 16's `engines`
requirement) and npm.

```bash
git clone <this repository>
cd Portfolio
npm install
npm run dev        # http://localhost:3000
```

For a production build:

```bash
npm run build
npm run start      # serves the build on http://localhost:3000
```

The harness scripts drive a real browser through Playwright. If
Chromium isn't installed yet, run `npx playwright install chromium` first.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Starts the Next.js dev server |
| `npm run build` | Builds for production |
| `npm run start` | Serves the production build |
| `npm run qa` | Runs the checks below against a running production server, one line each, when chosen before a push: a quick tier for docs-only changes (parity at the top of the page), the full set otherwise (parity at every scroll, `regress`, perf with its gate, switch, intro, startup, screen) |
| `npm run parity` | Compares the layered renderer against WebGL, pixel by pixel, across viewports, both themes and scroll positions (`--scrolls`). Fails above a mean difference of 2/255 or a p99 of 24. `qa`'s `regress` runs it GL against a saved GL baseline (`npm run baseline`). |
| `npm run perf` | Measures frame timing and main-thread time during sky switches, at rest and through scroll sweeps; with `--gate`, fails under 118 fps or on tiles dropping out; `-- --house` sweeps the house alone |
| `npm run switch` | Steps each day/night switch frame by frame on a fake clock, per renderer and scroll position, and fails on a cut: a frame step over 3× the steps around it |
| `npm run intro` | The opening's intro: the hold, the tilt's frames, and a landing identical to the page at rest |
| `npm run startup` | What loads when: the first-load JS budget, the desk's chunk after the intro, the house after a first scroll |
| `npm run screen` | The device screen: drawn on the laptop and the Duo, with the OS laid over each; the stills in its place; a lost WebGL context recovering |
| `npm run stills` | Retakes the fallback's stills (`public/stills/`) from a running production server, after the scene's look changes |
| `npm run compare` | Builds side by side: downloads, loading on desktop and phone, frames at rest and GPU time per view (`-- --bases label=url,…`) |
| `npm run sharp` | Renders 5K and 6K frames at 2× with the 4K pixel cap and without, and compares the crests and grain for softness (not part of `qa`) |
| `npm run device-profile` | Real phones and tablets through BrowserStack (keys in `.env.local`): load, rests, flight, desk, climb, switch, the device screen and a still per GPU (not part of `qa`; replaces `npm run devices`) |
| `npm run device-apps` | Real phones and tablets again: every app of the OS opened and used on each, with stills, frames, errors and cut-off text (not part of `qa`) |
| `npm run test:adaptive` | Unit tests for the WebGL renderer's adaptive quality, fed synthetic frame timings (no GPU needed) |
| `npm run test:unit` | Unit tests for the pure maths and data: colour, the switch palette, `sceneAt`, the cameras, the house's packing, visible set and lightmap (no GPU needed) |
| `npm run hygiene` | Checks a running production server for the basics: `lang`, titles, descriptions, one `<h1>`, alt text, canonical, OG image, JSON-LD, the 404, the dev routes (`/mac`, `/duo`, `/house`), robots, sitemap, llms.txt and no shipped source maps |
| `npm run lightmap-bake` | Rebakes the house's shipped lightmap (`public/lightmap/`); `npm run build` also builds the prebuilt house (`public/house/`) |

CI (GitHub Actions, `.github/workflows/ci.yml`) runs `test:adaptive`,
`test:unit`, the build and `hygiene` on every push to `main` and every pull
request. The rest need a real GPU, so they run locally.

Run the harness and `hygiene` against a production server, not `next dev`. Flags,
output and how to read the numbers are in
[`scripts/README.md`](./scripts/README.md).

## Configuration

The site's canonical URL (used by metadata, JSON-LD, `robots.txt`,
`sitemap.xml` and `llms.txt`) comes from config, not code. `app/site.js`
resolves it in this order:

| Variable | Meaning |
|---|---|
| `SITE_URL` | Overrides everything, e.g. to pick one of several production domains |
| `VERCEL_PROJECT_PRODUCTION_URL` | Set by Vercel on every build: the project's primary production domain, used as `https://<domain>` |
| *(neither set)* | Falls back to `http://localhost:3000` |

Mail (`app/api/mail`) sends with `RESEND_API_KEY` to `MAIL_TO` from
`MAIL_FROM` (a domain verified in Resend); without a key, Send says Mail
isn't set up. Nothing else is needed to run the site, and none are
required locally. `npm run device-profile` reads `BROWSERSTACK_USERNAME`
and `BROWSERSTACK_ACCESS_KEY` from `.env.local`. To set one, copy [`.env.example`](./.env.example) to
`.env.local`.

## Debug and test URL hooks

The scene honours query parameters for the harness and screenshots, such as
`?renderer=gl|layers` to force a renderer, `?freeze=1` to hold the haze still
and `?scroll=0.5`, `?desk=0.5` or `?contact=0.5` to pin scroll progress, and
exposes `data-*` attributes
for tests (which renderer painted, where the sun is, whether a switch is
running). The full list is the hook table in
[`docs/parts/atmosphere.md`](./docs/parts/atmosphere.md#renderers).

## Project structure

```
app/                 routes, metadata, JSON-LD, robots/sitemap/llms.txt, icons, share image
  layout.jsx         root layout: mounts the atmosphere and the scroll layer once
  page.jsx           home
  api/mail, api/github  the OS's Mail (Resend) and the Browser's GitHub page
  mac/, duo/, house/ dev only: the laptop's OS full screen, the Duo's, a free camera through the house
  fonts/             the self-hosted font files
  site.js            shared site facts (URL, name, role, links)
components/
  AtmosphereField.jsx  the scene behind every page; picks a renderer
  SmoothScroll.jsx     the glide and the scroll progress the scene reads
  SunToggle.jsx        the click target on the painted sun
  LampToggle.jsx       the desk lamp as a switch and a drag
  scroll/              scroll progress store, the intro and the scroll track
  mac/                 the device screen's OS: shell, dock, windows, menus, apps, wallpaper and glass shaders; laid on the laptop and the Duo
  gradient/
    gl/              WebGL2 renderer, shaders and meshes (peaks, desk, house, pool)
    layers/          the 2D scene in DOM layers, for the parity checks
    stills/          the fallback: pictures of the 3D scene, the OS on them
    recipes/         the day and night scenes, as data
styles/              global utilities
docs/parts/          each part's internals (the atmosphere, the house)
scripts/             the GPU harness, real-phone profiling, unit tests, hygiene, the house's build steps
.env.example         optional environment variables
LICENSE              all rights reserved
```

The full, annotated tree is in [`CLAUDE.md`](./CLAUDE.md#project-structure).

## Architecture

**Scenes are data.** Nothing about the look lives in a renderer. Each scene is
a recipe file in `components/gradient/recipes/` (`dusk-ember.js` for day,
`moonlit.js` for night) holding its palette, sky, haze, sun and grain, plus
how a switch into it runs: its length, the arc the sun and moon ride, and
the skies it passes through. Each frame comes from one pure function,
`sceneAt` (`scene.js`), built on the shared camera, switch, colour and sky
maths; a renderer only maps it to shader uniforms or CSS.

**One world, one WebGL2 context.** The default renderer (`MistCanvas.jsx`)
draws the whole site in one canvas, mounted once in the root layout and
fixed behind every page. The opening is raymarched (`peaks.js`,
`peaksShader.js`): the terrain baked once at load, the shape and mist
marched into float targets per view, then lit, so a day/night switch only
relights. The meadow, desk, house and pool are real meshes built in code and
drawn in passes (shadows, depth and AO, the frame, the glass and water, the
night's bloom). Where it can't run, stills of it
(`npm run stills`) take its place. A layered DOM renderer draws the 2D scene
from the same `sceneAt`, and `npm run parity` keeps the two in step where they
share a scene ([`docs/parts/atmosphere.md`](./docs/parts/atmosphere.md#renderers)).

**Loaded in the order it's met.** The first download carries the opening
alone. The desk's shaders and meshes are their own chunk
(`deskSubsystem.js`), loaded after the intro; the house's code
(`houseSubsystem.js`) and its data come on a first scroll, or after 8 s at
the top. A worker (`houseWorker.js`) fetches the house prebuilt at build time
on a fast link, or builds it on a slow or metered one, and the result is kept
in IndexedDB for the next visit. The lighting is baked and shipped
(`public/lightmap/`), and the trees are laid out in their own worker. Shaders
compile in parallel and are warmed in idle time, so a first scroll doesn't
stall on them.

**Drawn only when something changes.** At rest the opening redraws a few
times a second, and the desk and pool keep a still frame of everything that
doesn't move, redrawing only the wind, water and birds over it. While the
camera moves, the mountains may draw at a lower resolution, and the frame
the scroll stops on is always full quality.

**The device screen is real DOM.** The laptop's (and the Duo's) wallpaper and
glass are drawn by the same context into a texture on the screen's mesh. The
OS (`components/mac/`: menu bar, island, dock, windows, Notification and
Control Centres, the apps) is HTML laid over it with a `matrix3d` onto the
screen's corners, so it stays live and clickable; the Duo runs the same
components in its own layout. It redraws its texture only on a change.

**Few clocks.** At rest a smoothing step holds the scene. During a switch,
one eased clock carries the sun and moon along their arc, moves the palette
through its keyframes and relights everything together, so nothing runs
ahead (`npm run switch` checks no frame jumps); the sky interpolates, it
never crossfades. The wind, birds, water, the lamp's flicker and the
intro's tilt all tick inside the renderer's one frame loop.

**Scroll is a store, not state.** The scroll layer publishes three progress
values (`about`, `desk`, `contact`: the pull-back, the descent to the desk,
the house) to a small store outside React (`scroll/descent.js`), so a scroll
frame never re-renders a component. The camera is a pure function of them.

The details are in [`docs/parts/`](./docs/parts/), and the measured numbers
behind these choices in [`CHANGELOG.md`](./CHANGELOG.md).

## Performance and accessibility

- **Loaded in the order it's met.** About 154 KB of first-load JS
  (gzipped); the renderer, the desk's shaders and meshes, and the
  house each load when they're next needed, so the house waits for a first
  scroll or a pause at the top.
- **Cheap at rest.** The scene redraws only what changes: the opening a few
  times a second, the desk and pool over a kept still frame, the laptop's
  screen only when its OS changes. The loop sleeps between rest frames.
- **Full quality on every display.** The frame budget is 120 fps on the
  sweeps in `npm run perf`; anything that runs at lower resolution does so
  only while the camera moves, and every frame the scroll stops on is full
  quality, sharp on 5K and 6K. `npm run parity` catches visual drift.
- **Reduced motion.** With `prefers-reduced-motion`, the intro is
  skipped, a sky switch is a cut, the scroll is free (no glide), and the
  2D pull-back's camera moves only part of the way (the 3D flight and the
  desk's path don't yet). The OS's own Reduce Motion
  stills it too.
- **Semantics.** The home page and the 404 each have one `<h1>` and an intro
  in the server-rendered HTML; the home page also lists the projects (each
  linked, with its line), GitHub and the contact address, from the same list
  the OS's Browser shows (`app/site.js`, `PROJECTS`), visually hidden and out
  of the Tab order.
- **Search.** The title carries the role; the description is under 160
  characters; search engines may show the full snippet and a large image;
  Open Graph's type is `profile`; the JSON-LD is a `ProfilePage` about the
  `Person` (with the public email and GitHub), the `WebSite`, and the
  projects as an `ItemList` of their works; `rel="me"` names the GitHub
  profile. Nothing claimed that the site doesn't show (PRODUCT.md).
  The scene is decorative and hidden from assistive tech, except its
  controls: the sun (or moon) and the desk lamp are real buttons, and the
  device's OS is real, focusable DOM.

## Browser support

| Browser | Version |
|---|---|
| Chrome / Edge (desktop and Android) | 111 or later |
| Safari (macOS and iOS/iPadOS) | 13 or later |
| Firefox | 111 or later |

The build compiles for these (`browserslist` in `package.json`), and
`instrumentation-client.js` fills in the built-ins older Safari lacks. The
scene needs WebGL2 for its full look; `requestIdleCallback` is used where it
exists, with a timer fallback for Safari.

**Renderers.** Any browser with WebGL2 gets the WebGL renderer. Without it, or
if the shader fails to build or the GL context is lost, stills of the scene
take over, with the OS still working on them. After a lost context WebGL is
retried a few times, then the page reloads itself once, back to the same place. The GPU crest
pass needs `EXT_color_buffer_float`, and without it the crests are computed on
the CPU with identical output.

**Tested in** Chromium (the Playwright harness), at phone, tablet, laptop and
ultrawide sizes. WebKit (Safari) is checked by hand; Firefox isn't in the
automated runs. On touch devices the
page glides on a swipe, as the wheel does on desktop.

## Versioning

The site is rebuilt layer by layer, and the version line tracks which layer:
`0.1.x` the atmosphere (done), `0.2.x` the camera pull-back (done),
`0.3.x` the desk (done), `0.4.x` the house and pool (done),
`0.5.x` the opening hills in 3D (done), `0.6.x` the device screen (current), `0.7.x` header navigation, `0.8.x` real content,
and `1.0.0` to ship.
The lines and the plan past the current one (which will change) are in
[`ROADMAP.md`](./ROADMAP.md#version-lines); what each release changed is in
[`CHANGELOG.md`](./CHANGELOG.md).

Commits follow [Conventional Commits](https://www.conventionalcommits.org),
with the version in the scope:

```
<type>(vX.Y.Z): <summary>

feat(v0.2.0): Stage the hero name reveal on first scroll
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`,
`chore`. The version matches `package.json` and the git tag.

## Deployment

The site is deployed on [Vercel](https://vercel.com). It needs no extra
configuration there: Vercel sets `VERCEL_PROJECT_PRODUCTION_URL`, which becomes
the canonical URL. Set `SITE_URL` if the project has more than one production
domain and a different one should be canonical.

Before a push, check a production build (`npm run build && npm run start`)
against the pre-push list in [`CLAUDE.md`](./CLAUDE.md#pre-push-checks).

## Contributing

This is a personal portfolio, so it isn't looking for feature contributions.
Bug reports are welcome as issues. If you open a pull request, keep it small
and follow the commit format above.

## License

Copyright © 2026 Abhinav Gupta. All rights reserved. The source is public to
read, but no license is granted: the code, design and content may not be
copied, modified or redistributed without permission. See [`LICENSE`](./LICENSE).

## Contact

Abhinav Gupta, software engineer. Email:
[hello@abgupta.me](mailto:hello@abgupta.me) (or the laptop's Mail). GitHub:
[@AbGisHere](https://github.com/AbGisHere).
